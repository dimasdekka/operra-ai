use crate::domain::AvatarLook;
use reqwest::{Client, RequestBuilder, Url};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::{
    collections::HashSet,
    path::PathBuf,
    sync::{Arc, Mutex as SyncMutex},
    time::Duration,
};
use tokio::sync::{Mutex, OwnedSemaphorePermit, Semaphore};
use uuid::Uuid;

#[derive(Clone, Serialize, Deserialize, PartialEq, Debug)]
#[serde(rename_all = "lowercase")]
pub enum ProviderKind {
    Openai,
    Anthropic,
    Gemini,
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Provider {
    #[serde(default)]
    pub id: String,
    pub name: String,
    pub kind: ProviderKind,
    pub base_url: String,
    #[serde(default)]
    pub api_key_env: String,
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Employee {
    #[serde(default)]
    pub id: String,
    pub name: String,
    pub role: String,
    pub instructions: String,
    pub provider_id: String,
    pub model: String,
    pub look: AvatarLook,
    pub x: i32,
    pub y: i32,
    pub enabled: bool,
    #[serde(default)]
    pub revision: String,
}

#[derive(Clone, Default, Serialize, Deserialize)]
pub struct Archive {
    pub providers: Vec<Provider>,
    pub employees: Vec<Employee>,
}
#[derive(Clone, Serialize)]
pub struct Turn {
    pub role: String,
    pub content: String,
}

pub struct Workforce {
    path: PathBuf,
    data: Mutex<Archive>,
    client: Client,
    admin_token: Option<String>,
    busy: SyncMutex<HashSet<String>>,
    slots: Arc<Semaphore>,
}
pub struct Lease {
    workforce: Arc<Workforce>,
    id: String,
    _permit: OwnedSemaphorePermit,
}
impl Drop for Lease {
    fn drop(&mut self) {
        if let Ok(mut busy) = self.workforce.busy.lock() {
            busy.remove(&self.id);
        }
    }
}

impl Workforce {
    pub async fn open(path: PathBuf) -> Result<Arc<Self>, String> {
        let data = match tokio::fs::read(&path).await {
            Ok(bytes) => serde_json::from_slice(&bytes)
                .map_err(|_| "AI configuration is invalid; existing file retained.")?,
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => Archive::default(),
            Err(_) => return Err("Cannot read AI configuration.".into()),
        };
        let admin_token = std::env::var("OPERRA_AI_ADMIN_TOKEN")
            .ok()
            .filter(|s| s.len() >= 20);
        let client = Client::builder()
            .connect_timeout(Duration::from_secs(8))
            .timeout(Duration::from_secs(75))
            .redirect(reqwest::redirect::Policy::none())
            .build()
            .map_err(|_| "Cannot initialize AI HTTP client.")?;
        Ok(Arc::new(Self {
            path,
            data: Mutex::new(data),
            client,
            admin_token,
            busy: SyncMutex::new(HashSet::new()),
            slots: Arc::new(Semaphore::new(4)),
        }))
    }
    pub fn management_enabled(&self) -> bool {
        self.admin_token.is_some()
    }
    pub fn authorized(&self, token: &str) -> bool {
        self.admin_token.as_ref().is_some_and(|expected| {
            expected.len() == token.len()
                && expected
                    .bytes()
                    .zip(token.bytes())
                    .fold(0u8, |n, (a, b)| n | (a ^ b))
                    == 0
        })
    }
    pub async fn snapshot(&self) -> Archive {
        self.data.lock().await.clone()
    }
    async fn save(&self, next: &Archive) -> Result<(), String> {
        if let Some(parent) = self.path.parent() {
            tokio::fs::create_dir_all(parent)
                .await
                .map_err(|_| "Cannot create AI storage directory.")?;
        }
        let tmp = self.path.with_extension(format!("{}.tmp", Uuid::new_v4()));
        let bytes =
            serde_json::to_vec_pretty(next).map_err(|_| "Cannot encode AI configuration.")?;
        tokio::fs::write(&tmp, bytes)
            .await
            .map_err(|_| "Cannot save AI configuration.")?;
        if tokio::fs::rename(&tmp, &self.path).await.is_err() {
            let _ = tokio::fs::remove_file(tmp).await;
            return Err("Cannot replace AI configuration.".into());
        }
        Ok(())
    }
    pub async fn put_provider(&self, mut provider: Provider) -> Result<Provider, String> {
        validate_provider(&mut provider)?;
        let mut data = self.data.lock().await;
        let mut next = data.clone();
        if provider.id.is_empty() {
            if next.providers.len() >= 32 {
                return Err("Maximum 32 providers.".into());
            }
            provider.id = Uuid::new_v4().to_string();
        }
        match next.providers.iter().position(|p| p.id == provider.id) {
            Some(i) => next.providers[i] = provider.clone(),
            None => {
                if next.providers.len() >= 32 {
                    return Err("Maximum 32 providers.".into());
                }
                next.providers.push(provider.clone())
            }
        }
        self.save(&next).await?;
        *data = next;
        Ok(provider)
    }
    pub async fn delete_provider(&self, id: &str) -> Result<(), String> {
        let mut data = self.data.lock().await;
        let mut next = data.clone();
        if next.employees.iter().any(|e| e.provider_id == id) {
            return Err("Move or remove employees assigned to this provider first.".into());
        }
        next.providers.retain(|p| p.id != id);
        self.save(&next).await?;
        *data = next;
        Ok(())
    }
    pub async fn put_employee(&self, mut employee: Employee) -> Result<Employee, String> {
        employee.name = employee.name.trim().to_string();
        employee.role = employee.role.trim().to_string();
        employee.model = employee.model.trim().to_string();
        if employee.name.is_empty()
            || employee.name.chars().count() > 32
            || employee.role.chars().count() > 64
            || employee.instructions.len() > 16000
            || employee.model.is_empty()
            || employee.model.len() > 200
            || employee.model.chars().any(char::is_control)
        {
            return Err("Check employee name, role, instructions and model.".into());
        }
        if employee.x < 0 || employee.x >= 57 || employee.y < 0 || employee.y >= 51 {
            return Err("Employee position is outside the office.".into());
        }
        employee.look.sanitize_model();
        let mut data = self.data.lock().await;
        let mut next = data.clone();
        if !next.providers.iter().any(|p| p.id == employee.provider_id) {
            return Err("Choose an existing provider.".into());
        }
        if employee.id.is_empty() {
            if next.employees.len() >= 32 {
                return Err("Maximum 32 AI employees.".into());
            }
            employee.id = format!("ai:{}", Uuid::new_v4());
        }
        if !employee.id.starts_with("ai:") {
            return Err("Invalid AI employee ID.".into());
        }
        if employee.enabled
            && next
                .employees
                .iter()
                .any(|e| e.id != employee.id && e.enabled && e.x == employee.x && e.y == employee.y)
        {
            return Err("Another AI employee already occupies this position.".into());
        }
        employee.revision = Uuid::new_v4().to_string();
        match next.employees.iter().position(|e| e.id == employee.id) {
            Some(i) => next.employees[i] = employee.clone(),
            None => {
                if next.employees.len() >= 32 {
                    return Err("Maximum 32 AI employees.".into());
                }
                next.employees.push(employee.clone())
            }
        }
        self.save(&next).await?;
        *data = next;
        Ok(employee)
    }
    pub async fn delete_employee(&self, id: &str) -> Result<(), String> {
        let mut data = self.data.lock().await;
        let mut next = data.clone();
        next.employees.retain(|e| e.id != id);
        self.save(&next).await?;
        *data = next;
        Ok(())
    }
    pub async fn assignment(&self, id: &str) -> Option<(Employee, Provider)> {
        let data = self.data.lock().await;
        let e = data
            .employees
            .iter()
            .find(|e| e.id == id && e.enabled)?
            .clone();
        let p = data
            .providers
            .iter()
            .find(|p| p.id == e.provider_id)?
            .clone();
        Some((e, p))
    }
    pub fn begin(self: &Arc<Self>, id: &str) -> Result<Lease, String> {
        let permit = self
            .slots
            .clone()
            .try_acquire_owned()
            .map_err(|_| "All AI slots are busy. Please try again shortly.")?;
        let mut busy = self.busy.lock().map_err(|_| "AI service unavailable.")?;
        if !busy.insert(id.into()) {
            return Err(
                "This AI employee is finishing another request. Please try again shortly.".into(),
            );
        }
        Ok(Lease {
            workforce: self.clone(),
            id: id.into(),
            _permit: permit,
        })
    }
    fn key(&self, p: &Provider) -> Result<Option<String>, String> {
        if p.api_key_env.is_empty() {
            return Ok(None);
        }
        std::env::var(&p.api_key_env)
            .ok()
            .filter(|s| !s.is_empty())
            .map(Some)
            .ok_or_else(|| {
                format!(
                    "Provider key is not configured in {} on the server.",
                    p.api_key_env
                )
            })
    }
    fn authenticate(
        &self,
        p: &Provider,
        request: RequestBuilder,
    ) -> Result<RequestBuilder, String> {
        let Some(key) = self.key(p)? else {
            return Ok(request);
        };
        Ok(match p.kind {
            ProviderKind::Openai => request.bearer_auth(key),
            ProviderKind::Anthropic => request.header("x-api-key", key),
            ProviderKind::Gemini => request.header("x-goog-api-key", key),
        })
    }
    async fn response(&self, request: RequestBuilder) -> Result<Value, String> {
        let mut response = request
            .send()
            .await
            .map_err(|_| "Cannot reach the AI provider. Check its address and connection.")?;
        if !response.status().is_success() {
            return Err(format!(
                "AI provider returned HTTP {}. Check model, API key and provider quota.",
                response.status().as_u16()
            ));
        }
        let mut bytes = Vec::new();
        while let Some(chunk) = response
            .chunk()
            .await
            .map_err(|_| "AI response was interrupted.")?
        {
            if bytes.len() + chunk.len() > 2_000_000 {
                return Err("AI response exceeded the size limit.".into());
            }
            bytes.extend_from_slice(&chunk);
        }
        serde_json::from_slice(&bytes)
            .map_err(|_| "AI provider returned an invalid JSON response.".into())
    }
    pub async fn models(&self, id: &str) -> Result<Vec<String>, String> {
        let p = self
            .data
            .lock()
            .await
            .providers
            .iter()
            .find(|p| p.id == id)
            .cloned()
            .ok_or("Provider not found.")?;
        let request = self
            .client
            .get(format!("{}/models", p.base_url))
            .header("anthropic-version", "2023-06-01");
        // Local 9Router can publish its catalog separately from paid inference.
        let public_catalog = matches!(
            p.base_url.as_str(),
            "http://127.0.0.1:20128/v1" | "http://localhost:20128/v1"
        ) && self.key(&p).is_err();
        let request = if public_catalog {
            request
        } else {
            self.authenticate(&p, request)?
        };
        let body = self.response(request).await?;
        let list = if p.kind == ProviderKind::Gemini {
            body["models"].as_array()
        } else {
            body["data"].as_array()
        }
        .ok_or("Provider did not return a model list. Enter the model ID manually.")?;
        let mut models: Vec<String> = list
            .iter()
            .filter_map(|m| m["id"].as_str().or_else(|| m["name"].as_str()))
            .map(|s| s.strip_prefix("models/").unwrap_or(s).to_string())
            .take(5000)
            .collect();
        models.sort();
        models.dedup();
        Ok(models)
    }
    pub async fn complete(
        &self,
        p: &Provider,
        e: &Employee,
        turns: &[Turn],
    ) -> Result<String, String> {
        let system=format!("You are {}, an AI employee working as {} in OPERRA. Be clear that you are AI. Reply in the user's language. You can draft, explain and reason in chat. You have no tools, file access, browsing or external execution in this version. Never claim to have executed or changed external systems.\n\n{}",e.name,e.role,e.instructions);
        let (path, body) = inference_payload(p, e, &system, turns);
        let request = self
            .client
            .post(format!("{}{}", p.base_url, path))
            .header("anthropic-version", "2023-06-01")
            .json(&body);
        let response = self.response(self.authenticate(p, request)?).await?;
        parse_reply(&p.kind, &response)
    }
}

fn validate_provider(p: &mut Provider) -> Result<(), String> {
    p.name = p.name.trim().into();
    p.base_url = p.base_url.trim().trim_end_matches('/').into();
    p.api_key_env = p.api_key_env.trim().into();
    let url = Url::parse(&p.base_url).map_err(|_| "Enter a valid provider base URL.")?;
    let local = matches!(
        url.host_str(),
        Some("localhost" | "127.0.0.1" | "[::1]" | "::1")
    );
    if p.name.is_empty()
        || p.name.len() > 80
        || !url.username().is_empty()
        || url.password().is_some()
        || url.query().is_some()
        || url.fragment().is_some()
        || !(url.scheme() == "https" || url.scheme() == "http" && local)
    {
        return Err("Use an HTTPS base URL, or HTTP on localhost for a local gateway. Do not put credentials in the URL.".into());
    }
    if p.api_key_env.len() > 100
        || !p
            .api_key_env
            .chars()
            .all(|c| c.is_ascii_uppercase() || c.is_ascii_digit() || c == '_')
    {
        return Err(
            "API key environment variable must use uppercase letters, numbers and underscores."
                .into(),
        );
    }
    Ok(())
}

pub fn inference_payload(
    p: &Provider,
    e: &Employee,
    system: &str,
    turns: &[Turn],
) -> (String, Value) {
    match p.kind {
        ProviderKind::Openai => {
            let mut messages = vec![json!({"role":"system","content":system})];
            messages.extend(
                turns
                    .iter()
                    .map(|m| json!({"role":m.role,"content":m.content})),
            );
            let mut body = json!({"model":e.model,"messages":messages,"stream":false});
            body[if e.model.starts_with("gpt-5")
                || e.model.starts_with("o1")
                || e.model.starts_with("o3")
            {
                "max_completion_tokens"
            } else {
                "max_tokens"
            }] = json!(2048);
            ("/chat/completions".into(), body)
        }
        ProviderKind::Anthropic => (
            "/messages".into(),
            json!({"model":e.model,"system":system,"max_tokens":2048,"messages":turns}),
        ),
        ProviderKind::Gemini => {
            let model = e.model.strip_prefix("models/").unwrap_or(&e.model);
            let mut url = Url::parse("https://placeholder.invalid/").unwrap();
            url.path_segments_mut()
                .unwrap()
                .push("models")
                .push(&format!("{model}:generateContent"));
            (
                url.path().to_string(),
                json!({"systemInstruction":{"parts":[{"text":system}]},"contents":turns.iter().map(|m|json!({"role":if m.role=="assistant"{"model"}else{"user"},"parts":[{"text":m.content}]})).collect::<Vec<_>>(),"generationConfig":{"maxOutputTokens":2048}}),
            )
        }
    }
}
pub fn parse_reply(kind: &ProviderKind, value: &Value) -> Result<String, String> {
    let text = match kind {
        ProviderKind::Openai => value["choices"][0]["message"]["content"]
            .as_str()
            .map(String::from)
            .unwrap_or_default(),
        ProviderKind::Anthropic => value["content"]
            .as_array()
            .map(|a| {
                a.iter()
                    .filter(|p| p["type"] == "text")
                    .filter_map(|p| p["text"].as_str())
                    .collect::<Vec<_>>()
                    .join("\n")
            })
            .unwrap_or_default(),
        ProviderKind::Gemini => value["candidates"][0]["content"]["parts"]
            .as_array()
            .map(|a| {
                a.iter()
                    .filter(|p| p["thought"] != true)
                    .filter_map(|p| p["text"].as_str())
                    .collect::<Vec<_>>()
                    .join("\n")
            })
            .unwrap_or_default(),
    };
    if text.trim().is_empty() {
        Err("The model returned no text. Try another model or check its response mode.".into())
    } else {
        Ok(text.chars().take(16000).collect())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn employee() -> Employee {
        Employee{id:"ai:test".into(),name:"Nara".into(),role:"Researcher".into(),instructions:"Be concise".into(),provider_id:"gateway".into(),model:"sample-model".into(),look:serde_json::from_value(json!({"skin":"#edc9af","hair":"#292726","hairStyle":0,"shirt":"#ffffff","pants":"#334455"})).unwrap(),x:24,y:38,enabled:true,revision:String::new()}
    }
    fn provider(kind: ProviderKind) -> Provider {
        Provider {
            id: String::new(),
            name: "Test gateway".into(),
            kind,
            base_url: "http://127.0.0.1:20128/v1".into(),
            api_key_env: String::new(),
        }
    }
    #[test]
    fn adapters_preserve_instructions_and_roles_and_extract_only_visible_text() {
        let employee = employee();
        let turns = vec![
            Turn {
                role: "user".into(),
                content: "Help me plan".into(),
            },
            Turn {
                role: "assistant".into(),
                content: "Here is a plan".into(),
            },
        ];
        let (path, body) = inference_payload(
            &provider(ProviderKind::Openai),
            &employee,
            "Role instructions",
            &turns,
        );
        assert_eq!(path, "/chat/completions");
        assert_eq!(body["messages"][0]["role"], "system");
        assert_eq!(body["messages"][1]["content"], "Help me plan");
        assert_eq!(body["max_tokens"], 2048);
        let (_, body) = inference_payload(
            &provider(ProviderKind::Anthropic),
            &employee,
            "Role instructions",
            &turns,
        );
        assert_eq!(body["system"], "Role instructions");
        assert_eq!(body["messages"][1]["role"], "assistant");
        let (path, body) = inference_payload(
            &provider(ProviderKind::Gemini),
            &employee,
            "Role instructions",
            &turns,
        );
        assert_eq!(path, "/models/sample-model:generateContent");
        assert_eq!(body["contents"][1]["role"], "model");
        assert_eq!(
            parse_reply(
                &ProviderKind::Openai,
                &json!({"choices":[{"message":{"content":"Done"}}]})
            )
            .unwrap(),
            "Done"
        );
        assert_eq!(parse_reply(&ProviderKind::Anthropic,&json!({"content":[{"type":"thinking","thinking":"private"},{"type":"text","text":"Visible"}]})).unwrap(),"Visible");
        assert_eq!(parse_reply(&ProviderKind::Gemini,&json!({"candidates":[{"content":{"parts":[{"thought":true,"text":"private"},{"text":"Visible"}]}}]})).unwrap(),"Visible");
        assert!(parse_reply(&ProviderKind::Openai, &json!({"error":"not a completion"})).is_err());
    }
    #[test]
    fn validates_local_gateway_and_rejects_credentials_in_urls() {
        assert!(validate_provider(&mut provider(ProviderKind::Openai)).is_ok());
        for url in [
            "file:///etc/passwd",
            "http://example.com/v1",
            "https://user:password@example.com/v1",
            "https://example.com/v1?key=secret",
        ] {
            let mut p = provider(ProviderKind::Openai);
            p.base_url = url.into();
            assert!(validate_provider(&mut p).is_err());
        }
        let mut p = provider(ProviderKind::Openai);
        p.api_key_env = "actual-api-key-not-a-variable".into();
        assert!(validate_provider(&mut p).is_err());
    }
    #[tokio::test]
    async fn persisted_assignments_singleflight_and_provider_failures() {
        let path = std::env::temp_dir().join(format!("oppera-ai-{}.json", Uuid::new_v4()));
        let ai = Workforce::open(path.clone()).await.unwrap();
        let p = ai
            .put_provider(provider(ProviderKind::Openai))
            .await
            .unwrap();
        let mut e = employee();
        e.id = String::new();
        e.provider_id = p.id.clone();
        let e = ai.put_employee(e).await.unwrap();
        assert!(ai.delete_provider(&p.id).await.is_err());
        let lease = ai.begin(&e.id).unwrap();
        assert!(ai.begin(&e.id).is_err());
        drop(lease);
        assert!(ai.begin(&e.id).is_ok());
        let reopened = Workforce::open(path.clone()).await.unwrap();
        assert!(reopened.assignment(&e.id).await.is_some());
        let mut other = e.clone();
        other.id = String::new();
        assert!(ai.put_employee(other).await.is_err());
        ai.delete_employee(&e.id).await.unwrap();
        ai.delete_provider(&p.id).await.unwrap();
        assert!(ai.assignment(&e.id).await.is_none());
        assert!(!ai.authorized("not-an-admin-token"));
        let _ = tokio::fs::remove_file(path).await;
    }
}
