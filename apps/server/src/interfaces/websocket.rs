use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Query, State,
    },
    response::IntoResponse,
};
use futures_util::{SinkExt, StreamExt};
use std::sync::Arc;
use tokio::sync::mpsc;
use tracing::info;

use crate::application::{MapRepository, OfficeHub};
use crate::interfaces::protocol::{ClientWireMessage, ServerWireMessage};

pub async fn ws_handler<R: MapRepository>(
    ws: WebSocketUpgrade,
    State(hub): State<Arc<OfficeHub<R>>>,
    Query(query): Query<std::collections::HashMap<String, String>>,
) -> impl IntoResponse {
    let player_id = hub
        .session_player(query.get("session").map(String::as_str))
        .await;
    ws.on_upgrade(move |socket| handle_socket(socket, hub, player_id))
}

async fn handle_socket<R: MapRepository>(
    socket: WebSocket,
    hub: Arc<OfficeHub<R>>,
    player_id: String,
) {
    let (mut ws_sender, mut ws_receiver) = socket.split();
    let (tx, mut rx) = mpsc::unbounded_channel();

    hub.register_peer(player_id.clone(), tx.clone()).await;
    info!("Peer connected: {}", player_id);

    // Outgoing messages task
    let send_task = tokio::spawn(async move {
        while let Some(msg) = rx.recv().await {
            let wire_msg: ServerWireMessage = msg.into();
            if let Ok(json) = serde_json::to_string(&wire_msg) {
                if ws_sender.send(Message::Text(json.into())).await.is_err() {
                    break;
                }
            }
        }
    });

    // Incoming messages loop
    let mut joined = false;
    while let Some(Ok(msg)) = ws_receiver.next().await {
        match msg {
            Message::Text(text) => {
                if let Ok(client_msg) = serde_json::from_str::<ClientWireMessage>(&text) {
                    match client_msg {
                        ClientWireMessage::Join {
                            name,
                            role,
                            look,
                            x,
                            y,
                        } => {
                            if !joined {
                                joined = true;
                                hub.handle_join(&player_id, name, role, look, x, y).await;
                            }
                        }
                        ClientWireMessage::Move { x, y, dir } => {
                            if joined {
                                hub.handle_move(&player_id, x, y, dir).await;
                            }
                        }
                        ClientWireMessage::Update { patch } => {
                            if joined {
                                hub.handle_update(&player_id, patch).await;
                            }
                        }
                        ClientWireMessage::Chat {
                            text,
                            scope,
                            channel,
                            recipients,
                            to,
                            image,
                        } => {
                            if joined {
                                let ai_target =
                                    if matches!(scope, Some(crate::domain::ChatScope::Dm)) {
                                        to.clone().filter(|id| id.starts_with("ai:"))
                                    } else {
                                        None
                                    };
                                let ai_image = image.is_some();
                                hub.handle_chat(
                                    &player_id, text, scope, channel, recipients, to, image,
                                )
                                .await;
                                if let Some(target) = ai_target {
                                    let hub = hub.clone();
                                    let user = player_id.clone();
                                    tokio::spawn(async move {
                                        if ai_image {
                                            hub.ai_reply(&target,&user,"AI employees currently accept text only. Please describe the image in a message.".into(),true).await;
                                        } else {
                                            hub.respond_ai(user, target).await;
                                        }
                                    });
                                }
                            }
                        }
                        ClientWireMessage::ChannelCreate { name, topic } => {
                            if joined {
                                hub.handle_channel_create(name, topic).await;
                            }
                        }
                        ClientWireMessage::React { emoji } => {
                            if joined {
                                hub.handle_react(&player_id, emoji).await;
                            }
                        }
                        ClientWireMessage::MapEdit { ops } => {
                            if joined {
                                hub.handle_map_edit(&player_id, ops).await;
                            }
                        }
                        ClientWireMessage::Signal { to, data } => {
                            if joined {
                                hub.handle_signal(&player_id, to, data).await;
                            }
                        }
                        ClientWireMessage::Wave { to } => {
                            if joined {
                                hub.handle_wave(&player_id, to).await;
                            }
                        }
                        ClientWireMessage::MeetingCreate { meeting } => {
                            if joined {
                                hub.handle_meeting_create(&player_id, meeting).await;
                            }
                        }
                        ClientWireMessage::MeetingDelete { id } => {
                            if joined {
                                hub.handle_meeting_delete(&player_id, id).await;
                            }
                        }
                    }
                }
            }
            Message::Close(_) => break,
            _ => {}
        }
    }

    send_task.abort();
    hub.unregister_peer(&player_id, joined, &tx).await;
}
