use serde::{Deserialize, Serialize};

pub const MAX_COORD: i32 = 500;
pub const MAX_ENTRIES: usize = 60_000;

fn is_valid_id(s: &str) -> bool {
    !s.is_empty() && s.len() <= 24 && s.chars().all(|c| c.is_ascii_alphabetic())
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AreaDef {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub geometry: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub kind: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub walled: Option<bool>,
    pub name: String,
    pub x: i32,
    pub y: i32,
    pub w: i32,
    pub h: i32,
    pub r#private: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub meeting: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub label: Option<bool>,
}

impl AreaDef {
    pub fn sanitize(mut self) -> Option<Self> {
        if !matches!(
            self.kind.as_deref(),
            None | Some("work" | "meeting" | "garden" | "lounge" | "cafe" | "custom")
        ) {
            self.kind = Some("custom".into());
        }
        if !matches!(self.geometry.as_deref(), None | Some("edges")) {
            self.geometry = None;
        }
        let name = self.name.trim();
        if name.is_empty() {
            return None;
        }
        self.name = name.chars().take(40).collect();
        if self.x < 0 || self.x >= MAX_COORD || self.y < 0 || self.y >= MAX_COORD {
            return None;
        }
        if self.w <= 0 || self.w > 120 || self.h <= 0 || self.h > 120 {
            return None;
        }
        if self.label.is_none() {
            self.label = Some(true);
        }
        Some(self)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "k")]
pub enum MapOp {
    #[serde(rename = "migrationPatch")]
    MigrationPatch,
    #[serde(rename = "mapVersion")]
    MapVersion { version: u8 },
    #[serde(rename = "wall")]
    Wall {
        axis: String,
        x: i32,
        y: i32,
        w: Option<String>,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        decor: Option<String>,
    },
    #[serde(rename = "obj")]
    Obj { x: i32, y: i32, o: Option<String> },
    #[serde(rename = "floor")]
    Floor { x: i32, y: i32, f: String },
    #[serde(rename = "area")]
    Area { area: AreaDef },
    #[serde(rename = "areaDel")]
    AreaDel { name: String },
    #[serde(rename = "reset")]
    Reset,
}

impl MapOp {
    pub fn sanitize(self) -> Option<Self> {
        match self {
            MapOp::MigrationPatch => Some(MapOp::MigrationPatch),
            MapOp::MapVersion { version } => {
                if version == 2 {
                    Some(MapOp::MapVersion { version })
                } else {
                    None
                }
            }
            MapOp::Wall {
                axis,
                x,
                y,
                w,
                decor,
            } => {
                if !matches!(axis.as_str(), "h" | "v")
                    || x < 0
                    || x >= MAX_COORD
                    || y < 0
                    || y >= MAX_COORD
                    || !matches!(w.as_deref(), None | Some("wall" | "window" | "door"))
                    || decor.as_ref().is_some_and(|o| !is_valid_id(o))
                {
                    return None;
                }
                Some(MapOp::Wall {
                    axis,
                    x,
                    y,
                    w,
                    decor,
                })
            }
            MapOp::Obj { x, y, o } => {
                if x < 0 || x >= MAX_COORD || y < 0 || y >= MAX_COORD {
                    return None;
                }
                if let Some(ref obj_id) = o {
                    if !is_valid_id(obj_id) {
                        return None;
                    }
                }
                Some(MapOp::Obj { x, y, o })
            }
            MapOp::Floor { x, y, f } => {
                if x < 0 || x >= MAX_COORD || y < 0 || y >= MAX_COORD {
                    return None;
                }
                if !is_valid_id(&f) {
                    return None;
                }
                Some(MapOp::Floor { x, y, f })
            }
            MapOp::Area { area } => area.sanitize().map(|a| MapOp::Area { area: a }),
            MapOp::AreaDel { name } => {
                let trimmed = name.trim();
                if trimmed.is_empty() {
                    None
                } else {
                    Some(MapOp::AreaDel {
                        name: trimmed.chars().take(40).collect(),
                    })
                }
            }
            MapOp::Reset => Some(MapOp::Reset),
        }
    }

    pub fn deduplication_key(&self) -> String {
        match self {
            MapOp::MigrationPatch => "migrationPatch".into(),
            MapOp::MapVersion { .. } => "mapVersion".into(),
            MapOp::Wall { axis, x, y, .. } => format!("w:{}:{},{}", axis, x, y),
            MapOp::Obj { x, y, .. } => format!("o:{},{}", x, y),
            MapOp::Floor { x, y, .. } => format!("f:{},{}", x, y),
            MapOp::Area { area } => format!("a:{}", area.name),
            MapOp::AreaDel { name } => format!("a:{}", name),
            MapOp::Reset => "reset".to_string(),
        }
    }

    pub fn execution_rank(&self) -> u8 {
        match self {
            MapOp::MapVersion { .. } => 0,
            MapOp::Floor { .. } => 1,
            MapOp::Obj { .. } => 2,
            MapOp::Wall { .. } => 4,
            _ => 3,
        }
    }
}

#[cfg(test)]
mod edge_tests {
    use super::*;

    #[test]
    fn edge_protocol_roundtrips_with_explicit_removal() {
        let ops: Vec<MapOp> = serde_json::from_value(serde_json::json!([
            {"k":"floor","x":4,"y":5,"f":"wood"},
            {"k":"wall","axis":"h","x":4,"y":5,"w":"window"},
            {"k":"wall","axis":"v","x":4,"y":5,"w":"wall","decor":"clock"},
            {"k":"wall","axis":"h","x":4,"y":5,"w":null}
        ]))
        .unwrap();
        let sanitized: Vec<_> = ops.into_iter().map(|op| op.sanitize().unwrap()).collect();
        assert_ne!(
            sanitized[0].deduplication_key(),
            sanitized[1].deduplication_key()
        );
        assert_ne!(
            sanitized[1].deduplication_key(),
            sanitized[2].deduplication_key()
        );
        assert_eq!(
            sanitized[1].deduplication_key(),
            sanitized[3].deduplication_key()
        );
        let replay = serde_json::to_value(&sanitized).unwrap();
        assert!(replay[3]["w"].is_null());
        assert_eq!(replay[2]["decor"], "clock");
        assert!(sanitized[1].execution_rank() > sanitized[0].execution_rank());
    }

    #[test]
    fn invalid_edges_are_rejected_without_breaking_legacy_floor_ops() {
        for json in [
            serde_json::json!({"k":"wall","axis":"z","x":1,"y":2,"w":"wall"}),
            serde_json::json!({"k":"wall","axis":"h","x":-1,"y":2,"w":"wall"}),
            serde_json::json!({"k":"wall","axis":"h","x":1,"y":2,"w":"unknown"}),
        ] {
            assert!(serde_json::from_value::<MapOp>(json)
                .unwrap()
                .sanitize()
                .is_none());
        }
        let legacy = serde_json::from_value::<MapOp>(
            serde_json::json!({"k":"floor","x":1,"y":2,"f":"wall"}),
        )
        .unwrap();
        assert!(legacy.sanitize().is_some());
    }
}
