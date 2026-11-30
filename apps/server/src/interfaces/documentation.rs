use axum::{
    extract::{DefaultBodyLimit, Path, State},
    http::{header, HeaderMap, HeaderValue, StatusCode},
    response::{IntoResponse, Response},
    routing::get,
    Json, Router,
};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    path::PathBuf,
    sync::Arc,
    time::{SystemTime, UNIX_EPOCH},
};
use tokio::sync::Mutex;
use uuid::Uuid;

fn now() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64
}
fn id() -> String {
    Uuid::new_v4().to_string()
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Version {
    id: String,
    title: String,
    content: Value,
    at: u64,
    author: String,
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct Page {
    id: String,
    parent_id: Option<String>,
    title: String,
    content: Value,
    created_at: u64,
    updated_at: u64,
    deleted_at: Option<u64>,
    revision: u64,
    #[serde(default)]
    versions: Vec<Version>,
    #[serde(default)]
    icon: Option<String>,
    #[serde(default)]
    cover: Option<String>,
    #[serde(default = "normal_width")]
    page_width: String,
}
impl Page {
    fn public(&self) -> Value {
        json!({"id":self.id,"parentId":self.parent_id,"title":self.title,"content":self.content,
            "createdAt":self.created_at,"updatedAt":self.updated_at,"deletedAt":self.deleted_at,
            "revision":self.revision,"icon":self.icon,"cover":self.cover,"pageWidth":self.page_width})
    }
}
#[derive(Clone, Default, Serialize, Deserialize)]
struct Archive {
    pages: Vec<Page>,
}
fn normal_width() -> String {
    "normal".into()
}

pub struct Documentation {
    path: PathBuf,
    data: Mutex<Archive>,
}
type App = State<Arc<Documentation>>;
type ApiResult = Result<Response, ApiError>;
struct ApiError(StatusCode, String);
impl IntoResponse for ApiError {
    fn into_response(self) -> Response {
        (self.0, Json(json!({"error":self.1}))).into_response()
    }
}
fn bad(message: &str) -> ApiError {
    ApiError(StatusCode::BAD_REQUEST, message.into())
}
fn missing() -> ApiError {
    ApiError(StatusCode::NOT_FOUND, "Page not found".into())
}
fn internal(error: impl std::fmt::Display) -> ApiError {
    tracing::error!("Documentation storage: {error}");
    ApiError(
        StatusCode::INTERNAL_SERVER_ERROR,
        "Could not save your changes. Please retry.".into(),
    )
}
impl Documentation {
    pub async fn open(path: PathBuf) -> Result<Arc<Self>, String> {
        let data = match tokio::fs::read(&path).await {
            Ok(bytes) => serde_json::from_slice(&bytes)
                .map_err(|e| format!("Invalid documentation archive: {e}"))?,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Archive::default(),
            Err(e) => return Err(e.to_string()),
        };
        Ok(Arc::new(Self {
            path,
            data: Mutex::new(data),
        }))
    }
    // Publish the new in-memory state only after the atomic file replacement succeeds.
    async fn commit(&self, target: &mut Archive, next: Archive) -> Result<(), ApiError> {
        if let Some(parent) = self.path.parent() {
            tokio::fs::create_dir_all(parent).await.map_err(internal)?;
        }
        let temp = self.path.with_extension("json.tmp");
        tokio::fs::write(&temp, serde_json::to_vec(&next).map_err(internal)?)
            .await
            .map_err(internal)?;
        tokio::fs::rename(&temp, &self.path)
            .await
            .map_err(internal)?;
        *target = next;
        Ok(())
    }
}

fn same_origin(headers: &HeaderMap) -> Result<(), ApiError> {
    if let Some(origin) = headers.get(header::ORIGIN) {
        let origin = origin.to_str().map_err(|_| bad("Invalid origin"))?;
        let host = headers
            .get(header::HOST)
            .and_then(|h| h.to_str().ok())
            .unwrap_or("");
        if origin != format!("http://{host}") && origin != format!("https://{host}") {
            return Err(ApiError(
                StatusCode::FORBIDDEN,
                "Cross-origin requests are not allowed".into(),
            ));
        }
    }
    Ok(())
}
async fn pages(State(app): App) -> ApiResult {
    let data = app.data.lock().await;
    Ok(
        Json(json!({"pages":data.pages.iter().map(Page::public).collect::<Vec<_>>()}))
            .into_response(),
    )
}
fn validate_content(content: &Value) -> Result<(), ApiError> {
    if content.get("type").and_then(Value::as_str) != Some("doc")
        || serde_json::to_vec(content).map_err(internal)?.len() > 500_000
    {
        return Err(bad("Document must be valid editor JSON under 500 KB"));
    }
    fn walk(node: &Value, depth: usize) -> Result<(), ApiError> {
        if depth > 40 || !node.is_object() || node.get("type").and_then(Value::as_str).is_none() {
            return Err(bad("Invalid document structure"));
        }
        if let Some(content) = node.get("content") {
            for child in content
                .as_array()
                .ok_or_else(|| bad("Invalid document content"))?
            {
                walk(child, depth + 1)?;
            }
        }
        if node.get("text").is_some_and(|v| !v.is_string()) {
            return Err(bad("Invalid document text"));
        }
        Ok(())
    }
    walk(content, 0)
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct NewPage {
    title: String,
    parent_id: Option<String>,
    content: Value,
    icon: Option<String>,
}
async fn create(State(app): App, headers: HeaderMap, Json(input): Json<NewPage>) -> ApiResult {
    same_origin(&headers)?;
    validate_content(&input.content)?;
    if input.title.trim().is_empty() || input.title.len() > 300 {
        return Err(bad("Enter a title under 300 characters"));
    }
    let mut data = app.data.lock().await;
    let mut next = data.clone();
    if let Some(parent) = &input.parent_id {
        next.pages
            .iter()
            .find(|p| &p.id == parent && p.deleted_at.is_none())
            .ok_or_else(missing)?;
        let mut depth = 1;
        let mut ancestor = input.parent_id.clone();
        while let Some(parent) = ancestor {
            depth += 1;
            if depth > 30 {
                return Err(bad("Page nesting is limited to 30 levels"));
            }
            ancestor = next
                .pages
                .iter()
                .find(|p| p.id == parent)
                .and_then(|p| p.parent_id.clone());
        }
    }
    if input.icon.as_ref().is_some_and(|s| s.len() > 64) {
        return Err(bad("Page icon is too long"));
    }
    let page = Page {
        id: id(),
        parent_id: input.parent_id,
        title: input.title.trim().into(),
        content: input.content,
        created_at: now(),
        updated_at: now(),
        deleted_at: None,
        revision: 1,
        versions: vec![],
        icon: input.icon,
        cover: None,
        page_width: normal_width(),
    };
    let result = page.public();
    next.pages.push(page);
    app.commit(&mut data, next).await?;
    Ok((StatusCode::CREATED, Json(result)).into_response())
}
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct PatchPage {
    revision: u64,
    title: Option<String>,
    content: Option<Value>,
    deleted: Option<bool>,
    author: Option<String>,
    icon: Option<String>,
    cover: Option<String>,
    page_width: Option<String>,
}
fn descendants(pages: &[Page], root: &str) -> Vec<String> {
    let mut ids = vec![root.to_string()];
    let mut cursor = 0;
    while cursor < ids.len() {
        let parent = ids[cursor].clone();
        for page in pages {
            if page.parent_id.as_deref() == Some(&parent) && !ids.contains(&page.id) {
                ids.push(page.id.clone());
            }
        }
        cursor += 1;
    }
    ids
}
async fn patch(
    State(app): App,
    headers: HeaderMap,
    Path(page_id): Path<String>,
    Json(input): Json<PatchPage>,
) -> ApiResult {
    same_origin(&headers)?;
    if let Some(content) = &input.content {
        validate_content(content)?;
    }
    if let Some(title) = &input.title {
        if title.trim().is_empty() || title.len() > 300 {
            return Err(bad("Enter a title under 300 characters"));
        }
    }
    if input.icon.as_ref().is_some_and(|s| s.len() > 64) {
        return Err(bad("Page icon is too long"));
    }
    if input.cover.as_ref().is_some_and(|s| {
        !matches!(
            s.as_str(),
            "" | "sky" | "sage" | "sand" | "rose" | "plum" | "stone"
        )
    }) {
        return Err(bad("Unknown cover"));
    }
    if input
        .page_width
        .as_ref()
        .is_some_and(|s| !matches!(s.as_str(), "normal" | "center" | "full"))
    {
        return Err(bad("Unknown page width"));
    }
    let mut data = app.data.lock().await;
    let mut next = data.clone();
    let index = next
        .pages
        .iter()
        .position(|p| p.id == page_id)
        .ok_or_else(missing)?;
    let original = next.pages[index].clone();
    if original.revision != input.revision {
        return Err(ApiError(
            StatusCode::CONFLICT,
            "This page changed in another session. Reload it before saving.".into(),
        ));
    }
    if original.deleted_at.is_some()
        && input.deleted != Some(false)
        && (input.title.is_some() || input.content.is_some())
    {
        return Err(bad("Restore this page before editing"));
    }
    if input.deleted == Some(false) {
        if let Some(parent) = original
            .parent_id
            .as_ref()
            .and_then(|id| next.pages.iter().find(|p| &p.id == id))
        {
            if parent.deleted_at.is_some() {
                return Err(bad("Restore the parent page first"));
            }
        }
    }
    if let Some(deleted) = input.deleted {
        let ids = descendants(&next.pages, &page_id);
        for page in next.pages.iter_mut().filter(|p| ids.contains(&p.id)) {
            page.deleted_at = if deleted { Some(now()) } else { None };
            if page.id != page_id {
                page.revision += 1;
                page.updated_at = now();
            }
        }
    }
    let page = &mut next.pages[index];
    if input.content.is_some() || input.title.is_some() {
        page.versions.push(Version {
            id: id(),
            title: page.title.clone(),
            content: page.content.clone(),
            at: now(),
            author: input
                .author
                .unwrap_or_else(|| "Guest".into())
                .chars()
                .take(100)
                .collect(),
        });
        if page.versions.len() > 40 {
            page.versions.remove(0);
        }
    }
    if let Some(title) = input.title {
        page.title = title.trim().into();
    }
    if let Some(content) = input.content {
        page.content = content;
    }
    if let Some(icon) = input.icon {
        page.icon = if icon.is_empty() { None } else { Some(icon) };
    }
    if let Some(cover) = input.cover {
        page.cover = if cover.is_empty() { None } else { Some(cover) };
    }
    if let Some(width) = input.page_width {
        page.page_width = width;
    }
    page.updated_at = now();
    page.revision += 1;
    let result = page.public();
    app.commit(&mut data, next).await?;
    Ok(Json(result).into_response())
}
async fn history(State(app): App, Path(page_id): Path<String>) -> ApiResult {
    let data = app.data.lock().await;
    let page = data
        .pages
        .iter()
        .find(|p| p.id == page_id)
        .ok_or_else(missing)?;
    Ok(Json(json!({"versions":page.versions})).into_response())
}
pub fn router(app: Arc<Documentation>) -> Router {
    Router::new()
        .route("/api/docs/pages", get(pages).post(create))
        .route("/api/docs/pages/{id}", axum::routing::patch(patch))
        .route("/api/docs/pages/{id}/history", get(history))
        .layer(DefaultBodyLimit::max(600_000))
        .layer(axum::middleware::map_response(
            |mut response: Response| async move {
                response
                    .headers_mut()
                    .insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
                response
            },
        ))
        .with_state(app)
}
