use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::Arc;
use tokio::sync::{Mutex, Notify};
use tracing::{error, info};

use crate::application::repository::MapRepository;
use crate::domain::{MapOp, MAX_ENTRIES};

struct FileMapInner {
    entries: HashMap<String, (usize, MapOp)>,
    order_seq: usize,
    file_path: PathBuf,
}

pub struct FileMapRepository {
    inner: Arc<Mutex<FileMapInner>>,
    save_notify: Arc<Notify>,
}

impl FileMapRepository {
    pub fn new(file_path: PathBuf) -> Self {
        let mut entries = HashMap::new();
        let mut order_seq = 0;

        if let Ok(content) = fs::read_to_string(&file_path) {
            if let Ok(raw_ops) = serde_json::from_str::<Vec<MapOp>>(&content) {
                for op in raw_ops {
                    if let Some(c) = op.sanitize() {
                        if !matches!(c, MapOp::Reset) {
                            let k = c.deduplication_key();
                            entries.insert(k, (order_seq, c));
                            order_seq += 1;
                        }
                    }
                }
                info!("Loaded {} map edits from {:?}", entries.len(), file_path);
            }
        }

        let inner = Arc::new(Mutex::new(FileMapInner {
            entries,
            order_seq,
            file_path,
        }));
        let save_notify = Arc::new(Notify::new());

        // Spawn background debounced file persistence worker
        let worker_inner = inner.clone();
        let worker_notify = save_notify.clone();
        tokio::spawn(async move {
            loop {
                worker_notify.notified().await;
                // Debounce for 1 second
                tokio::time::sleep(tokio::time::Duration::from_millis(1000)).await;

                let (snapshot, path) = {
                    let guard = worker_inner.lock().await;
                    let mut all: Vec<_> = guard.entries.values().cloned().collect();
                    all.sort_by(|a, b| {
                        a.1.execution_rank()
                            .cmp(&b.1.execution_rank())
                            .then_with(|| a.0.cmp(&b.0))
                    });
                    let ops: Vec<MapOp> = all.into_iter().map(|(_, op)| op).collect();
                    (ops, guard.file_path.clone())
                };

                if let Some(parent) = path.parent() {
                    let _ = fs::create_dir_all(parent);
                }
                if let Ok(json) = serde_json::to_string_pretty(&snapshot) {
                    if let Err(e) = fs::write(&path, json) {
                        error!("Failed to persist map state to {:?}: {}", path, e);
                    } else {
                        info!("Persisted {} map edits to {:?}", snapshot.len(), path);
                    }
                }
            }
        });

        Self { inner, save_notify }
    }
}

impl MapRepository for FileMapRepository {
    async fn apply(&self, ops: Vec<MapOp>) -> Vec<MapOp> {
        let mut guard = self.inner.lock().await;
        let mut applied = Vec::new();
        // Two clients can upgrade the same legacy snapshot concurrently. Only
        // the first installs a full snapshot; later clients apply their delta.
        let start = if guard.entries.contains_key("mapVersion") {
            ops.iter()
                .position(|op| matches!(op, MapOp::MigrationPatch))
                .map(|i| i + 1)
                .unwrap_or(0)
        } else {
            0
        };

        for op in ops.into_iter().skip(start) {
            if matches!(op, MapOp::MigrationPatch) {
                continue;
            }
            if matches!(op, MapOp::Reset) {
                guard.entries.clear();
                applied.push(op);
                continue;
            }

            let k = op.deduplication_key();
            if !guard.entries.contains_key(&k) && guard.entries.len() >= MAX_ENTRIES {
                break;
            }

            guard.order_seq += 1;
            let seq = guard.order_seq;
            guard.entries.insert(k, (seq, op.clone()));
            applied.push(op);
        }

        if !applied.is_empty() {
            self.save_notify.notify_one();
        }

        applied
    }

    async fn snapshot(&self) -> Vec<MapOp> {
        let guard = self.inner.lock().await;
        let mut all: Vec<_> = guard.entries.values().cloned().collect();
        all.sort_by(|a, b| {
            a.1.execution_rank()
                .cmp(&b.1.execution_rank())
                .then_with(|| a.0.cmp(&b.0))
        });
        all.into_iter().map(|(_, op)| op).collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn edge_snapshot_persists_and_replays_in_schema_order() {
        let path = std::env::temp_dir().join(format!("operra-edges-{}.json", uuid::Uuid::new_v4()));
        fs::write(
            &path,
            r#"[{"k":"floor","x":3,"y":4,"f":"wall"},{"k":"obj","x":5,"y":6,"o":"bookshelf"}]"#,
        )
        .unwrap();
        let repo = FileMapRepository::new(path.clone());
        assert_eq!(repo.snapshot().await.len(), 2);
        let ops: Vec<MapOp> = serde_json::from_value(serde_json::json!([
            {"k":"reset"}, {"k":"mapVersion","version":2},
            {"k":"floor","x":3,"y":4,"f":"wood"},
            {"k":"obj","x":5,"y":6,"o":"bookshelf"},
            {"k":"wall","axis":"h","x":3,"y":4,"w":"window"},
            {"k":"wall","axis":"v","x":3,"y":4,"w":null}
        ]))
        .unwrap();
        repo.apply(ops).await;
        let racing: Vec<MapOp> = serde_json::from_value(serde_json::json!([
            {"k":"reset"}, {"k":"mapVersion","version":2},
            {"k":"floor","x":3,"y":4,"f":"grass"},
            {"k":"migrationPatch"},
            {"k":"wall","axis":"v","x":8,"y":9,"w":"door"}
        ]))
        .unwrap();
        let applied = repo.apply(racing).await;
        assert_eq!(
            applied.len(),
            1,
            "A second upgrading client must only apply its patch"
        );
        let expected = serde_json::to_value(repo.snapshot().await).unwrap();
        assert!(expected
            .as_array()
            .unwrap()
            .iter()
            .any(|op| op["k"] == "obj" && op["o"] == "bookshelf"));
        assert!(expected
            .as_array()
            .unwrap()
            .iter()
            .any(|op| op["w"] == "window"));
        assert_eq!(expected[0]["k"], "mapVersion");
        assert_eq!(expected[1]["f"], "wood");
        tokio::time::sleep(std::time::Duration::from_millis(1200)).await;
        let replay = FileMapRepository::new(path.clone());
        assert_eq!(
            serde_json::to_value(replay.snapshot().await).unwrap(),
            expected
        );
        assert!(expected
            .as_array()
            .unwrap()
            .iter()
            .any(|op| op["k"] == "wall" && op["w"].is_null()));
        fs::remove_file(path).unwrap();
    }
}
