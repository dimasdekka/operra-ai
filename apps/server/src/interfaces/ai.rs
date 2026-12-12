use crate::application::{
    ai::{Employee, Provider, Turn, Workforce},
    MapRepository, OfficeHub,
};
use axum::{
    extract::{DefaultBodyLimit, Path, State},
    http::{HeaderMap, StatusCode},
    routing::{get, post},
    Json, Router,
};
use serde_json::{json, Value};
use std::sync::Arc;

type ApiError = (StatusCode, Json<Value>);
fn error(status: StatusCode, message: impl Into<String>) -> ApiError {
    (status, Json(json!({"error":message.into()})))
}
fn workforce<R: MapRepository>(hub: &OfficeHub<R>) -> Result<Arc<Workforce>, ApiError> {
    hub.workforce.clone().ok_or_else(|| {
        error(
            StatusCode::SERVICE_UNAVAILABLE,
            "AI workforce is not initialized.",
        )
    })
}
fn authorize(workforce: &Workforce, headers: &HeaderMap) -> Result<(), ApiError> {
    if !workforce.management_enabled() {
        return Err(error(StatusCode::SERVICE_UNAVAILABLE,"Set OPERRA_AI_ADMIN_TOKEN to a secret of at least 20 characters in the server environment, then restart the server."));
    }
    let token = headers
        .get("authorization")
        .and_then(|h| h.to_str().ok())
        .and_then(|h| h.strip_prefix("Bearer "))
        .unwrap_or("");
    if workforce.authorized(token) {
        Ok(())
    } else {
        Err(error(
            StatusCode::UNAUTHORIZED,
            "Enter the AI administrator token to manage employees and providers.",
        ))
    }
}
async fn index<R: MapRepository>(
    State(hub): State<Arc<OfficeHub<R>>>,
) -> Result<Json<Value>, ApiError> {
    let ai = workforce(&hub)?;
    let snapshot = ai.snapshot().await;
    Ok(Json(
        json!({"providers":snapshot.providers,"employees":snapshot.employees,"managementEnabled":ai.management_enabled()}),
    ))
}
async fn provider_save<R: MapRepository>(
    State(hub): State<Arc<OfficeHub<R>>>,
    headers: HeaderMap,
    Json(provider): Json<Provider>,
) -> Result<Json<Provider>, ApiError> {
    let ai = workforce(&hub)?;
    authorize(&ai, &headers)?;
    ai.put_provider(provider)
        .await
        .map(Json)
        .map_err(|e| error(StatusCode::BAD_REQUEST, e))
}
async fn provider_delete<R: MapRepository>(
    State(hub): State<Arc<OfficeHub<R>>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<Json<Value>, ApiError> {
    let ai = workforce(&hub)?;
    authorize(&ai, &headers)?;
    ai.delete_provider(&id)
        .await
        .map_err(|e| error(StatusCode::BAD_REQUEST, e))?;
    Ok(Json(json!({"ok":true})))
}
async fn models<R: MapRepository>(
    State(hub): State<Arc<OfficeHub<R>>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<Json<Value>, ApiError> {
    let ai = workforce(&hub)?;
    authorize(&ai, &headers)?;
    let models = ai
        .models(&id)
        .await
        .map_err(|e| error(StatusCode::BAD_GATEWAY, e))?;
    Ok(Json(json!({"models":models})))
}
async fn employee_save<R: MapRepository>(
    State(hub): State<Arc<OfficeHub<R>>>,
    headers: HeaderMap,
    Json(employee): Json<Employee>,
) -> Result<Json<Employee>, ApiError> {
    let ai = workforce(&hub)?;
    authorize(&ai, &headers)?;
    let employee = ai
        .put_employee(employee)
        .await
        .map_err(|e| error(StatusCode::BAD_REQUEST, e))?;
    hub.sync_ai().await;
    Ok(Json(employee))
}
async fn employee_delete<R: MapRepository>(
    State(hub): State<Arc<OfficeHub<R>>>,
    headers: HeaderMap,
    Path(id): Path<String>,
) -> Result<Json<Value>, ApiError> {
    let ai = workforce(&hub)?;
    authorize(&ai, &headers)?;
    ai.delete_employee(&id)
        .await
        .map_err(|e| error(StatusCode::BAD_REQUEST, e))?;
    hub.sync_ai().await;
    Ok(Json(json!({"ok":true})))
}
#[derive(serde::Deserialize)]
struct Task {
    brief: String,
    sector: String,
}

async fn task<R: MapRepository>(
    State(hub): State<Arc<OfficeHub<R>>>,
    headers: HeaderMap,
    Path(id): Path<String>,
    Json(input): Json<Task>,
) -> Result<Json<Value>, ApiError> {
    let ai = workforce(&hub)?;
    authorize(&ai, &headers)?;
    let brief = input.brief.trim();
    if brief.is_empty() || brief.chars().count() > 8000 {
        return Err(error(
            StatusCode::BAD_REQUEST,
            "Isi tugas dengan 1–8000 karakter.",
        ));
    }
    let format = match input.sector.as_str() {
        "video" => "Tulis 4 hingga 6 adegan untuk video vertikal. Satu baris per adegan, maksimal 70 karakter per baris. Mulai dengan perhatian audiens, akhiri dengan ajakan. Hanya teks layar tanpa nomor, judul, atau markdown.",
        "promo" => "Siapkan tiga variasi promosi dengan hook, manfaat, caption dan ajakan bertindak untuk kanal yang dituju.",
        "sales" => "Buat pendekatan penjualan, jawaban untuk keberatan dan pesan tindak lanjut.",
        "support" => "Susun balasan pelanggan, langkah penyelesaian dan kondisi eskalasi.",
        "operations" => "Susun SOP, penanggung jawab, risiko dan daftar pemeriksaan.",
        "analysis" => "Analisis data yang diberikan. Pisahkan temuan, asumsi, dan rekomendasi.",
        "custom" => "Kerjakan sesuai bidang dan format keluaran dalam permintaan.",
        _ => return Err(error(StatusCode::BAD_REQUEST, "Jenis tugas tidak dikenal.")),
    };
    let (employee, provider) = ai
        .assignment(&id)
        .await
        .ok_or_else(|| error(StatusCode::NOT_FOUND, "Pilih karyawan yang aktif."))?;
    let _lease = ai
        .begin(&id)
        .map_err(|e| error(StatusCode::TOO_MANY_REQUESTS, e))?;
    let turn = Turn {
        role: "user".into(),
        content: format!(
            "{format} Jangan mengarang fakta, harga atau testimoni.\n\nBrief:\n{brief}"
        ),
    };
    let output = ai
        .complete(&provider, &employee, &[turn])
        .await
        .map_err(|e| error(StatusCode::BAD_GATEWAY, e))?;
    if !matches!(ai.assignment(&id).await, Some((current, _)) if current.revision == employee.revision)
    {
        return Err(error(StatusCode::CONFLICT, "Profil berubah. Ulangi tugas."));
    }
    Ok(Json(json!({"output": output})))
}

pub fn router<R: MapRepository>() -> Router<Arc<OfficeHub<R>>> {
    Router::new()
        .route("/api/ai", get(index::<R>))
        .route("/api/ai/providers", post(provider_save::<R>))
        .route(
            "/api/ai/providers/{id}",
            axum::routing::delete(provider_delete::<R>),
        )
        .route("/api/ai/providers/{id}/models", get(models::<R>))
        .route("/api/ai/employees", post(employee_save::<R>))
        .route("/api/ai/employees/{id}/tasks", post(task::<R>))
        .route(
            "/api/ai/employees/{id}",
            axum::routing::delete(employee_delete::<R>),
        )
        .layer(DefaultBodyLimit::max(48_000))
}
