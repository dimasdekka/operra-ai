use super::hub::{OfficeHub, OutgoingMessage};
use super::repository::MapRepository;
use crate::domain::*;
use std::sync::Arc;
use tokio::sync::mpsc;

struct MemoryMap;
impl MapRepository for MemoryMap {
    async fn apply(&self, ops: Vec<MapOp>) -> Vec<MapOp> {
        ops
    }
    async fn snapshot(&self) -> Vec<MapOp> {
        vec![]
    }
}
fn look() -> AvatarLook {
    serde_json::from_value(serde_json::json!({"skin":"#dfb58e","hair":"#292b2b","hairStyle":0,"shirt":"#ffffff","pants":"#39494a"})).unwrap()
}
fn drain(rx: &mut mpsc::UnboundedReceiver<OutgoingMessage>) {
    while rx.try_recv().is_ok() {}
}
fn chats(rx: &mut mpsc::UnboundedReceiver<OutgoingMessage>) -> Vec<ChatMsg> {
    let mut out = vec![];
    while let Ok(m) = rx.try_recv() {
        if let OutgoingMessage::Chat { msg } = m {
            out.push(msg)
        }
    }
    out
}

#[tokio::test]
async fn ai_employee_responds_privately_with_isolated_context_and_survives_restart() {
    use super::ai::{Employee, Provider, ProviderKind, Workforce};
    use axum::{
        extract::State,
        routing::{get, post},
        Json, Router,
    };
    use serde_json::{json, Value};
    let requests = Arc::new(tokio::sync::Mutex::new(Vec::<Value>::new()));
    let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
    let address = listener.local_addr().unwrap();
    let mock = Router::new()
        .route(
            "/v1/models",
            get(|| async { Json(json!({"data":[{"id":"test-model"}]})) }),
        )
        .route(
            "/v1/chat/completions",
            post(
                |State(requests): State<Arc<tokio::sync::Mutex<Vec<Value>>>>,
                 Json(body): Json<Value>| async move {
                    requests.lock().await.push(body);
                    Json(json!({"choices":[{"message":{"content":"Model-generated test answer"}}]}))
                },
            ),
        )
        .with_state(requests.clone());
    let server = tokio::spawn(async move { axum::serve(listener, mock).await.unwrap() });
    let path = std::env::temp_dir().join(format!(
        "oppera-ai-integration-{}.json",
        uuid::Uuid::new_v4()
    ));
    let ai = Workforce::open(path.clone()).await.unwrap();
    let provider = ai
        .put_provider(Provider {
            id: String::new(),
            name: "Local mock".into(),
            kind: ProviderKind::Openai,
            base_url: format!("http://{address}/v1"),
            api_key_env: String::new(),
        })
        .await
        .unwrap();
    assert_eq!(ai.models(&provider.id).await.unwrap(), vec!["test-model"]);
    let employee = ai
        .put_employee(Employee {
            id: String::new(),
            name: "Nara".into(),
            role: "Researcher".into(),
            instructions: "Use the provided context".into(),
            provider_id: provider.id.clone(),
            model: "test-model".into(),
            look: look(),
            x: 24,
            y: 38,
            enabled: true,
            revision: String::new(),
        })
        .await
        .unwrap();
    let hub = Arc::new(OfficeHub::new(Arc::new(MemoryMap)).with_workforce(ai.clone()));
    hub.sync_ai().await;
    let (a, mut ar) = mpsc::unbounded_channel();
    let (b, mut br) = mpsc::unbounded_channel();
    for (id, tx) in [("ana", a), ("budi", b)] {
        hub.register_peer(id.into(), tx).await;
        hub.handle_join(id, id.into(), String::new(), look(), 24., 39.)
            .await;
    }
    drain(&mut ar);
    drain(&mut br);
    hub.handle_chat(
        "ana",
        Some("Private Ana context".into()),
        Some(ChatScope::Dm),
        None,
        None,
        Some(employee.id.clone()),
        None,
    )
    .await;
    hub.clone()
        .respond_ai("ana".into(), employee.id.clone())
        .await;
    assert!(chats(&mut ar)
        .iter()
        .any(|m| m.from == employee.id && m.text == "Model-generated test answer"));
    assert!(chats(&mut br).is_empty());
    hub.handle_chat(
        "budi",
        Some("Private Budi context".into()),
        Some(ChatScope::Dm),
        None,
        None,
        Some(employee.id.clone()),
        None,
    )
    .await;
    hub.clone()
        .respond_ai("budi".into(), employee.id.clone())
        .await;
    let captured = requests.lock().await;
    assert_eq!(captured.len(), 2);
    assert!(captured[0].to_string().contains("Private Ana context"));
    assert!(!captured[1].to_string().contains("Private Ana context"));
    assert!(captured[1].to_string().contains("Private Budi context"));
    drop(captured);
    assert!(Workforce::open(path.clone())
        .await
        .unwrap()
        .assignment(&employee.id)
        .await
        .is_some());
    ai.delete_employee(&employee.id).await.unwrap();
    hub.sync_ai().await;
    assert!(br.try_recv().is_ok());
    server.abort();
    let _ = tokio::fs::remove_file(path).await;
}

#[tokio::test]
async fn routes_channel_dm_nearby_wave_and_replays_only_owned_messages() {
    let hub = OfficeHub::new(Arc::new(MemoryMap));
    let (a, mut ar) = mpsc::unbounded_channel();
    let (b, mut br) = mpsc::unbounded_channel();
    let (c, mut cr) = mpsc::unbounded_channel();
    for (id, tx) in [("ana", a.clone()), ("budi", b.clone()), ("cici", c.clone())] {
        hub.register_peer(id.into(), tx).await;
        hub.handle_join(id, id.into(), "".into(), look(), 1., 1.)
            .await;
    }
    drain(&mut ar);
    drain(&mut br);
    drain(&mut cr);
    hub.handle_chat(
        "ana",
        Some("hello office".into()),
        Some(ChatScope::Channel),
        Some("general".into()),
        None,
        None,
        None,
    )
    .await;
    let am = chats(&mut ar);
    let bm = chats(&mut br);
    let cm = chats(&mut cr);
    assert_eq!(am.len(), 1);
    assert_eq!(am[0].id, bm[0].id);
    assert_eq!(am[0].id, cm[0].id);
    hub.handle_chat(
        "ana",
        Some("private".into()),
        Some(ChatScope::Dm),
        None,
        None,
        Some("budi".into()),
        None,
    )
    .await;
    assert_eq!(chats(&mut ar).len(), 1);
    assert_eq!(chats(&mut br)[0].text, "private");
    assert!(chats(&mut cr).is_empty());
    hub.handle_chat(
        "ana",
        Some("nearby".into()),
        Some(ChatScope::Nearby),
        None,
        Some(vec!["budi".into(), "budi".into(), "unknown".into()]),
        None,
        None,
    )
    .await;
    assert_eq!(chats(&mut ar).len(), 1);
    assert_eq!(chats(&mut br).len(), 1);
    assert!(chats(&mut cr).is_empty());
    hub.handle_wave("ana", "budi".into()).await;
    assert!(matches!(br.try_recv(),Ok(OutgoingMessage::Wave{from}) if from=="ana"));
    assert!(ar.try_recv().is_err());
    assert!(cr.try_recv().is_err());
    hub.handle_join("cici", "Cici".into(), "".into(), look(), 1., 1.)
        .await;
    let mut cici_history = vec![];
    while let Ok(m) = cr.try_recv() {
        if let OutgoingMessage::Welcome { history, .. } = m {
            cici_history = history;
        }
    }
    assert!(!cici_history.iter().any(|m| m.scope == ChatScope::Dm));
    drain(&mut ar);
    drain(&mut br);
    hub.handle_join("budi", "Budi".into(), "".into(), look(), 1., 1.)
        .await;
    let mut history = vec![];
    while let Ok(m) = br.try_recv() {
        if let OutgoingMessage::Welcome { history: h, .. } = m {
            history = h;
        }
    }
    assert!(history
        .iter()
        .any(|m| m.scope == ChatScope::Dm && m.text == "private"));
    drain(&mut ar);
    drain(&mut br);
    drain(&mut cr);
    hub.handle_channel_create("Design Team".into(), "Project notes".into())
        .await;
    for rx in [&mut ar, &mut br, &mut cr] {
        assert!(
            matches!(rx.try_recv(),Ok(OutgoingMessage::Channels{channels}) if channels.iter().any(|c|c.name=="design-team"))
        );
    }
}

#[tokio::test]
async fn resuming_identity_and_stale_socket_cleanup_do_not_remove_new_connection() {
    let hub = OfficeHub::new(Arc::new(MemoryMap));
    let secret = "a".repeat(64);
    let id = hub.session_player(Some(&secret)).await;
    assert_eq!(id, hub.session_player(Some(&secret)).await);
    assert_ne!(id, hub.session_player(Some(&"b".repeat(64))).await);
    assert_ne!(id, hub.session_player(Some(&id)).await);
    let (old, _) = mpsc::unbounded_channel();
    let (new, mut receiver) = mpsc::unbounded_channel();
    hub.register_peer(id.clone(), old.clone()).await;
    hub.handle_join(&id, "Ana".into(), "".into(), look(), 1., 1.)
        .await;
    hub.register_peer(id.clone(), new.clone()).await;
    hub.unregister_peer(&id, true, &old).await;
    hub.handle_chat(
        &id,
        Some("still online".into()),
        Some(ChatScope::Channel),
        Some("general".into()),
        None,
        None,
        None,
    )
    .await;
    assert_eq!(chats(&mut receiver)[0].text, "still online");
}

#[tokio::test]
async fn channel_history_is_restored_from_file_without_private_messages() {
    use super::repository::ChatRepository;
    use crate::infrastructure::FileChatRepository;
    let path = std::env::temp_dir().join(format!("operra-chat-{}.json", uuid::Uuid::new_v4()));
    let repo = Arc::new(FileChatRepository { path: path.clone() });
    let hub = OfficeHub::new(Arc::new(MemoryMap))
        .with_chat_repository(repo.clone())
        .await;
    let (tx, mut rx) = mpsc::unbounded_channel();
    hub.register_peer("ana".into(), tx).await;
    hub.handle_join("ana", "Ana".into(), "".into(), look(), 1., 1.)
        .await;
    hub.handle_channel_create("design".into(), "Notes".into())
        .await;
    hub.handle_chat(
        "ana",
        Some("persistent".into()),
        Some(ChatScope::Channel),
        Some("design".into()),
        None,
        None,
        None,
    )
    .await;
    hub.handle_chat(
        "ana",
        Some("private note".into()),
        Some(ChatScope::Dm),
        None,
        None,
        Some("ana".into()),
        None,
    )
    .await;
    let archive = repo.load().await.unwrap().unwrap();
    assert!(archive.messages.iter().any(|m| m.text == "persistent"));
    assert!(!archive
        .messages
        .iter()
        .any(|m| m.scope != ChatScope::Channel));
    drop(hub);
    let restored = OfficeHub::new(Arc::new(MemoryMap))
        .with_chat_repository(repo)
        .await;
    let (tx, mut rx2) = mpsc::unbounded_channel();
    restored.register_peer("budi".into(), tx).await;
    restored
        .handle_join("budi", "Budi".into(), "".into(), look(), 1., 1.)
        .await;
    assert!(
        matches!(rx2.try_recv(),Ok(OutgoingMessage::Welcome{history,channels,..}) if history.iter().any(|m|m.text=="persistent")&&channels.iter().any(|c|c.name=="design"))
    );
    drain(&mut rx);
    tokio::fs::remove_file(path).await.unwrap();
}
