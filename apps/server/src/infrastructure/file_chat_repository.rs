use crate::application::repository::ChatRepository;
use crate::domain::ChatArchive;
use std::path::PathBuf;

pub struct FileChatRepository {
    pub path: PathBuf,
}

impl ChatRepository for FileChatRepository {
    fn load(
        &self,
    ) -> std::pin::Pin<
        Box<dyn std::future::Future<Output = Result<Option<ChatArchive>, String>> + Send + '_>,
    > {
        Box::pin(async move {
            match tokio::fs::metadata(&self.path).await {
                Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(None),
                Err(e) => return Err(e.to_string()),
                Ok(meta) if meta.len() > 16_000_000 => {
                    return Err("Chat archive exceeds size limit".into())
                }
                _ => {}
            }
            let bytes = tokio::fs::read(&self.path)
                .await
                .map_err(|e| e.to_string())?;
            let archive: ChatArchive = serde_json::from_slice(&bytes).map_err(|e| e.to_string())?;
            Ok(Some(archive.bounded()))
        })
    }
    fn save(
        &self,
        archive: ChatArchive,
    ) -> std::pin::Pin<Box<dyn std::future::Future<Output = Result<(), String>> + Send + '_>> {
        Box::pin(async move {
            if let Some(parent) = self.path.parent() {
                tokio::fs::create_dir_all(parent)
                    .await
                    .map_err(|e| e.to_string())?;
            }
            let bytes = serde_json::to_vec(&archive.bounded()).map_err(|e| e.to_string())?;
            let temp = self.path.with_extension("json.tmp");
            tokio::fs::write(&temp, bytes)
                .await
                .map_err(|e| e.to_string())?;
            tokio::fs::rename(&temp, &self.path)
                .await
                .map_err(|e| e.to_string())
        })
    }
}
