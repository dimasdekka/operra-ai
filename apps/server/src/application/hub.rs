use std::collections::{HashMap, HashSet};
use std::sync::Arc;
use tokio::sync::{mpsc, RwLock};
use tracing::info;
use uuid::Uuid;

use crate::application::repository::{ChatRepository, MapRepository};
use crate::domain::*;

fn current_time_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as i64
}

#[derive(Clone)]
pub enum OutgoingMessage {
    Welcome {
        id: String,
        players: Vec<PlayerState>,
        history: Vec<ChatMsg>,
        meetings: Vec<Meeting>,
        channels: Vec<Channel>,
        map_ops: Vec<MapOp>,
    },
    Joined {
        player: PlayerState,
    },
    Left {
        id: String,
    },
    Moved {
        id: String,
        x: i32,
        y: i32,
        dir: Dir,
    },
    Updated {
        id: String,
        patch: PlayerPatch,
    },
    Chat {
        msg: ChatMsg,
    },
    React {
        id: String,
        emoji: String,
    },
    MapEdit {
        ops: Vec<MapOp>,
        by: String,
    },
    Signal {
        from: String,
        data: serde_json::Value,
    },
    Wave {
        from: String,
    },
    Meetings {
        meetings: Vec<Meeting>,
    },
    Channels {
        channels: Vec<Channel>,
    },
}

pub struct HubData {
    sessions: HashMap<String, (String, std::time::Instant)>,
    direct_history: HashMap<(String, String), Vec<ChatMsg>>,
    pub players: HashMap<String, PlayerState>,
    pub sockets: HashMap<String, mpsc::UnboundedSender<OutgoingMessage>>,
    pub channels: Vec<Channel>,
    pub history: HashMap<String, Vec<ChatMsg>>,
    pub meetings: Vec<Meeting>,
}

pub struct OfficeHub<R: MapRepository> {
    data: RwLock<HubData>,
    map_repo: Arc<R>,
    chat_repo: Option<Arc<dyn ChatRepository>>,
    pub workforce: Option<Arc<super::ai::Workforce>>,
    ai_sync: tokio::sync::Mutex<()>,
}

impl<R: MapRepository> OfficeHub<R> {
    pub fn new(map_repo: Arc<R>) -> Self {
        let channels = vec![
            Channel {
                name: "general".to_string(),
                topic: "Share company-wide updates, wins, announcements".to_string(),
            },
            Channel {
                name: "social".to_string(),
                topic: "Hang out, share photos, and get to know each other".to_string(),
            },
        ];
        let mut history = HashMap::new();
        for c in &channels {
            history.insert(c.name.clone(), Vec::new());
        }

        Self {
            data: RwLock::new(HubData {
                sessions: HashMap::new(),
                direct_history: HashMap::new(),
                players: HashMap::new(),
                sockets: HashMap::new(),
                channels,
                history,
                meetings: Vec::new(),
            }),
            map_repo,
            chat_repo: None,
            workforce: None,
            ai_sync: tokio::sync::Mutex::new(()),
        }
    }

    pub fn with_workforce(mut self, workforce: Arc<super::ai::Workforce>) -> Self {
        self.workforce = Some(workforce);
        self
    }

    pub async fn sync_ai(&self) {
        let _sync = self.ai_sync.lock().await;
        let Some(workforce) = &self.workforce else {
            return;
        };
        let archive = workforce.snapshot().await;
        let enabled: Vec<_> = archive
            .employees
            .into_iter()
            .filter(|e| e.enabled)
            .collect();
        let ids: HashSet<_> = enabled.iter().map(|e| e.id.clone()).collect();
        let mut data = self.data.write().await;
        let stale: Vec<_> = data
            .players
            .keys()
            .filter(|id| id.starts_with("ai:") && !ids.contains(*id))
            .cloned()
            .collect();
        for id in stale {
            data.players.remove(&id);
            Self::broadcast_internal(&data, OutgoingMessage::Left { id }, None);
        }
        for e in enabled {
            let role = format!("{} · AI", e.role);
            if let Some(existing) = data.players.get_mut(&e.id) {
                existing.name = e.name.clone();
                existing.role = role.clone();
                existing.look = e.look.clone();
                existing.x = e.x;
                existing.y = e.y;
                Self::broadcast_internal(
                    &data,
                    OutgoingMessage::Updated {
                        id: e.id.clone(),
                        patch: PlayerPatch {
                            name: Some(e.name),
                            role: Some(role),
                            look: Some(e.look),
                            ..Default::default()
                        },
                    },
                    None,
                );
                Self::broadcast_internal(
                    &data,
                    OutgoingMessage::Moved {
                        id: e.id,
                        x: e.x,
                        y: e.y,
                        dir: Dir::Up,
                    },
                    None,
                );
            } else {
                let mut player =
                    PlayerState::new(e.id.clone(), e.name, e.look, e.x as f64, e.y as f64);
                player.role = role;
                player.dir = Dir::Up;
                player.status_text = "AI employee · ready for a direct message".into();
                data.players.insert(e.id, player.clone());
                Self::broadcast_internal(&data, OutgoingMessage::Joined { player }, None);
            }
        }
    }

    pub(crate) async fn ai_reply(&self, id: &str, user: &str, text: String, error: bool) {
        let mut data = self.data.write().await;
        let Some(name) = data.players.get(id).map(|p| p.name.clone()) else {
            return;
        };
        let msg = ChatMsg {
            id: Uuid::new_v4().to_string(),
            from: id.into(),
            from_name: name,
            text,
            scope: ChatScope::Dm,
            channel: None,
            to: Some(user.into()),
            image: None,
            system: if error { Some(true) } else { None },
            ts: current_time_ms(),
        };
        let pair = if id < user {
            (id.into(), user.into())
        } else {
            (user.into(), id.into())
        };
        let history = data.direct_history.entry(pair).or_default();
        history.push(msg.clone());
        if history.len() > HISTORY_PER_CHANNEL {
            history.remove(0);
        }
        Self::send_internal(&data, user, OutgoingMessage::Chat { msg });
    }

    pub async fn respond_ai(self: Arc<Self>, user: String, target: String) {
        let Some(workforce) = &self.workforce else {
            return;
        };
        let Some((employee, provider)) = workforce.assignment(&target).await else {
            return;
        };
        let _lease = match workforce.begin(&target) {
            Ok(lease) => lease,
            Err(e) => {
                self.ai_reply(&target, &user, e, true).await;
                return;
            }
        };
        let pair = if user < target {
            (user.clone(), target.clone())
        } else {
            (target.clone(), user.clone())
        };
        let turns = {
            let data = self.data.read().await;
            let mut remaining = 32000usize;
            let mut turns: Vec<_> = data
                .direct_history
                .get(&pair)
                .into_iter()
                .flatten()
                .rev()
                .filter(|m| m.system != Some(true) && !m.text.is_empty())
                .take(20)
                .filter_map(|m| {
                    if m.text.len() > remaining {
                        return None;
                    }
                    remaining -= m.text.len();
                    Some(super::ai::Turn {
                        role: if m.from == target {
                            "assistant".into()
                        } else {
                            "user".into()
                        },
                        content: m.text.clone(),
                    })
                })
                .collect();
            turns.reverse();
            turns
        };
        if turns.is_empty() {
            return;
        }
        self.handle_update(
            &target,
            PlayerPatch {
                status: Some(Status::Busy),
                status_text: Some("AI · thinking".into()),
                ..Default::default()
            },
        )
        .await;
        let result = workforce.complete(&provider, &employee, &turns).await;
        if workforce
            .assignment(&target)
            .await
            .is_some_and(|(e, _)| e.revision == employee.revision)
        {
            let (text, error) = match result {
                Ok(text) => (text, false),
                Err(error) => (error, true),
            };
            self.ai_reply(&target, &user, text, error).await;
        }
        self.handle_update(
            &target,
            PlayerPatch {
                status: Some(Status::Available),
                status_text: Some("AI employee · ready for a direct message".into()),
                ..Default::default()
            },
        )
        .await;
    }

    pub async fn with_chat_repository(mut self, repo: Arc<dyn ChatRepository>) -> Self {
        match repo.load().await {
            Ok(Some(archive)) => {
                let data = self.data.get_mut();
                for channel in archive.channels {
                    if !data.channels.iter().any(|c| c.name == channel.name) {
                        data.channels.push(channel.clone());
                    }
                    data.history.entry(channel.name).or_default();
                }
                for message in archive.messages {
                    if let Some(channel) = &message.channel {
                        data.history
                            .entry(channel.clone())
                            .or_default()
                            .push(message);
                    }
                }
            }
            Err(e) => tracing::error!("Unable to load channel history: {}", e),
            _ => {}
        }
        self.chat_repo = Some(repo);
        self
    }

    async fn persist_channels(&self, data: &mut HubData) {
        let archive = ChatArchive {
            channels: data.channels.clone(),
            messages: data.history.values().flatten().cloned().collect(),
        }
        .bounded();
        for history in data.history.values_mut() {
            history.clear();
        }
        for message in &archive.messages {
            if let Some(channel) = &message.channel {
                data.history
                    .entry(channel.clone())
                    .or_default()
                    .push(message.clone());
            }
        }
        if let Some(repo) = &self.chat_repo {
            if let Err(e) = repo.save(archive).await {
                tracing::error!("Unable to save channel history: {}", e);
            }
        }
    }

    pub async fn register_peer(&self, id: String, tx: mpsc::UnboundedSender<OutgoingMessage>) {
        let mut guard = self.data.write().await;
        guard.sockets.insert(id, tx);
    }

    /// The secret is never broadcast as a player id. It only resumes this browser connection.
    pub async fn session_player(&self, secret: Option<&str>) -> String {
        let Some(secret) =
            secret.filter(|s| s.len() == 64 && s.bytes().all(|b| b.is_ascii_hexdigit()))
        else {
            return Uuid::new_v4().to_string();
        };
        let mut guard = self.data.write().await;
        guard
            .sessions
            .retain(|_, (_, seen)| seen.elapsed().as_secs() < 86400);
        if let Some((id, seen)) = guard.sessions.get_mut(secret) {
            *seen = std::time::Instant::now();
            return id.clone();
        }
        let id = Uuid::new_v4().to_string();
        if guard.sessions.len() < 10000 {
            guard
                .sessions
                .insert(secret.to_string(), (id.clone(), std::time::Instant::now()));
        }
        id
    }

    pub async fn unregister_peer(
        &self,
        id: &str,
        joined: bool,
        owner: &mpsc::UnboundedSender<OutgoingMessage>,
    ) {
        let mut guard = self.data.write().await;
        if !guard
            .sockets
            .get(id)
            .is_some_and(|tx| tx.same_channel(owner))
        {
            return;
        }
        guard.sockets.remove(id);
        if joined {
            guard.players.remove(id);
            Self::broadcast_internal(&guard, OutgoingMessage::Left { id: id.to_string() }, None);
            info!("Player {} left the office", id);
        }
    }

    pub async fn handle_join(
        &self,
        player_id: &str,
        name: String,
        role: String,
        look: AvatarLook,
        x: f64,
        y: f64,
    ) {
        let mut player = PlayerState::new(player_id.to_string(), name, look, x, y);
        player.apply_patch(PlayerPatch {
            role: Some(role),
            ..Default::default()
        });
        let join_msg = ChatMsg {
            id: Uuid::new_v4().to_string(),
            from: player_id.to_string(),
            from_name: player.name.clone(),
            text: format!("{} joined", player.name),
            scope: ChatScope::Channel,
            channel: Some("general".to_string()),
            to: None,
            image: None,
            system: Some(true),
            ts: current_time_ms(),
        };

        let map_ops = self.map_repo.snapshot().await;

        {
            let mut guard = self.data.write().await;
            guard.players.insert(player_id.to_string(), player.clone());

            // Prune meetings
            let now = current_time_ms() as f64;
            let cutoff = now - 24.0 * 3600_000.0;
            guard
                .meetings
                .retain(|m| m.start + (m.duration_min as f64 * 60_000.0) > cutoff);
            guard.meetings.sort_by(|a, b| {
                a.start
                    .partial_cmp(&b.start)
                    .unwrap_or(std::cmp::Ordering::Equal)
            });

            // Push join message to general history
            if let Some(list) = guard.history.get_mut("general") {
                list.push(join_msg.clone());
                if list.len() > HISTORY_PER_CHANNEL {
                    list.remove(0);
                }
            }

            let mut all_hist: Vec<ChatMsg> = guard.history.values().flatten().cloned().collect();
            all_hist.extend(
                guard
                    .direct_history
                    .values()
                    .flatten()
                    .filter(|m| m.from == player_id || m.to.as_deref() == Some(player_id))
                    .cloned(),
            );
            all_hist.sort_by_key(|m| m.ts);

            let welcome = OutgoingMessage::Welcome {
                id: player_id.to_string(),
                players: guard.players.values().cloned().collect(),
                history: all_hist,
                meetings: guard.meetings.clone(),
                channels: guard.channels.clone(),
                map_ops,
            };

            // Queue welcome under the same lock as history capture: a live chat
            // cannot arrive ahead of it and then disappear during client replay.
            Self::send_internal(&guard, player_id, welcome);
            Self::broadcast_internal(&guard, OutgoingMessage::Joined { player }, Some(player_id));
            Self::broadcast_internal(
                &guard,
                OutgoingMessage::Chat { msg: join_msg },
                Some(player_id),
            );
        }
    }

    pub async fn handle_move(&self, player_id: &str, x: f64, y: f64, dir: Dir) {
        let msg = {
            let mut guard = self.data.write().await;
            if let Some(player) = guard.players.get_mut(player_id) {
                player.set_position(x, y, dir);
                Some(OutgoingMessage::Moved {
                    id: player_id.to_string(),
                    x: player.x,
                    y: player.y,
                    dir,
                })
            } else {
                None
            }
        };

        if let Some(msg) = msg {
            let guard = self.data.read().await;
            Self::broadcast_internal(&guard, msg, Some(player_id));
        }
    }

    pub async fn handle_update(&self, player_id: &str, patch: PlayerPatch) {
        let msg = {
            let mut guard = self.data.write().await;
            if let Some(player) = guard.players.get_mut(player_id) {
                let sanitized_patch = player.apply_patch(patch);
                Some(OutgoingMessage::Updated {
                    id: player_id.to_string(),
                    patch: sanitized_patch,
                })
            } else {
                None
            }
        };

        if let Some(msg) = msg {
            let guard = self.data.read().await;
            Self::broadcast_internal(&guard, msg, Some(player_id));
        }
    }

    pub async fn handle_chat(
        &self,
        player_id: &str,
        text: Option<String>,
        scope: Option<ChatScope>,
        channel: Option<String>,
        recipients: Option<Vec<String>>,
        to: Option<String>,
        image: Option<String>,
    ) {
        let clean_text = text
            .unwrap_or_default()
            .chars()
            .take(MAX_TEXT)
            .collect::<String>()
            .trim()
            .to_string();

        let clean_image = image.and_then(|img| {
            if img.starts_with("data:image/") && img.len() <= MAX_IMAGE {
                Some(img)
            } else {
                None
            }
        });

        if clean_text.is_empty() && clean_image.is_none() {
            return;
        }

        let chat_scope = match scope {
            Some(ChatScope::Nearby) => ChatScope::Nearby,
            Some(ChatScope::Dm) => ChatScope::Dm,
            _ => ChatScope::Channel,
        };

        let guard = self.data.read().await;
        let sender_name = match guard.players.get(player_id) {
            Some(p) => p.name.clone(),
            None => return,
        };
        drop(guard);

        let mut chat = ChatMsg {
            id: Uuid::new_v4().to_string(),
            from: player_id.to_string(),
            from_name: sender_name,
            text: clean_text,
            scope: chat_scope,
            channel: None,
            to: None,
            image: clean_image,
            system: None,
            ts: current_time_ms(),
        };

        match chat_scope {
            ChatScope::Channel => {
                let ch_name = Channel::sanitize_name(&channel.unwrap_or_default());
                let mut guard = self.data.write().await;
                if !guard.history.contains_key(&ch_name) {
                    return;
                }
                chat.channel = Some(ch_name.clone());
                if let Some(list) = guard.history.get_mut(&ch_name) {
                    list.push(chat.clone());
                    if list.len() > HISTORY_PER_CHANNEL {
                        list.remove(0);
                    }
                }
                self.persist_channels(&mut guard).await;
                Self::broadcast_internal(&guard, OutgoingMessage::Chat { msg: chat }, None);
            }
            ChatScope::Dm => {
                if let Some(target_id) = to {
                    let mut guard = self.data.write().await;
                    if guard.players.contains_key(&target_id) {
                        chat.to = Some(target_id.clone());
                        let pair = if player_id < target_id.as_str() {
                            (player_id.to_string(), target_id.clone())
                        } else {
                            (target_id.clone(), player_id.to_string())
                        };
                        // Limit conversations as well as per-conversation history.
                        if guard.direct_history.contains_key(&pair)
                            || guard.direct_history.len() < 1000
                        {
                            let history = guard.direct_history.entry(pair).or_default();
                            history.push(chat.clone());
                            if history.len() > HISTORY_PER_CHANNEL {
                                history.remove(0);
                            }
                        }
                        let mut bytes: usize = guard
                            .direct_history
                            .values()
                            .flatten()
                            .map(|m| m.text.len() + m.image.as_ref().map_or(0, String::len) + 256)
                            .sum();
                        while bytes > 8_000_000 {
                            let Some(oldest) = guard
                                .direct_history
                                .iter()
                                .filter_map(|(k, v)| v.first().map(|m| (k.clone(), m.ts)))
                                .min_by_key(|(_, ts)| *ts)
                                .map(|(k, _)| k)
                            else {
                                break;
                            };
                            let history = guard.direct_history.get_mut(&oldest).unwrap();
                            let removed = history.remove(0);
                            bytes = bytes.saturating_sub(
                                removed.text.len()
                                    + removed.image.as_ref().map_or(0, String::len)
                                    + 256,
                            );
                        }
                        let msg = OutgoingMessage::Chat { msg: chat };
                        Self::send_internal(&guard, player_id, msg.clone());
                        if target_id != player_id {
                            Self::send_internal(&guard, &target_id, msg);
                        }
                    }
                }
            }
            ChatScope::Nearby => {
                let mut targets: HashSet<String> =
                    recipients.unwrap_or_default().into_iter().collect();
                targets.insert(player_id.to_string());
                let guard = self.data.read().await;
                let msg = OutgoingMessage::Chat { msg: chat };
                for t in targets {
                    Self::send_internal(&guard, &t, msg.clone());
                }
            }
        }
    }

    pub async fn handle_channel_create(&self, name: String, topic: String) {
        let clean_name = Channel::sanitize_name(&name);
        let mut guard = self.data.write().await;
        if clean_name.is_empty()
            || guard.history.contains_key(&clean_name)
            || guard.channels.len() >= MAX_CHANNELS
        {
            return;
        }
        let clean_topic = topic.chars().take(140).collect::<String>();
        guard.channels.push(Channel {
            name: clean_name.clone(),
            topic: clean_topic,
        });
        guard.history.insert(clean_name, Vec::new());
        self.persist_channels(&mut guard).await;
        let channels_clone = guard.channels.clone();
        Self::broadcast_internal(
            &guard,
            OutgoingMessage::Channels {
                channels: channels_clone,
            },
            None,
        );
    }

    pub async fn handle_react(&self, player_id: &str, emoji: String) {
        let clean_emoji = emoji.chars().take(8).collect::<String>();
        let guard = self.data.read().await;
        Self::broadcast_internal(
            &guard,
            OutgoingMessage::React {
                id: player_id.to_string(),
                emoji: clean_emoji,
            },
            None,
        );
    }

    pub async fn handle_map_edit(&self, player_id: &str, ops: Vec<MapOp>) {
        let limit = if ops
            .iter()
            .any(|op| matches!(op, MapOp::MapVersion { version: 2 }))
        {
            MAX_ENTRIES
        } else {
            5000
        };
        let cleaned: Vec<MapOp> = ops
            .into_iter()
            .take(limit)
            .filter_map(|o| o.sanitize())
            .collect();
        let applied = self.map_repo.apply(cleaned).await;
        if !applied.is_empty() {
            let guard = self.data.read().await;
            Self::broadcast_internal(
                &guard,
                OutgoingMessage::MapEdit {
                    ops: applied,
                    by: player_id.to_string(),
                },
                None,
            );
        }
    }

    pub async fn handle_signal(&self, player_id: &str, to: String, data: serde_json::Value) {
        let guard = self.data.read().await;
        Self::send_internal(
            &guard,
            &to,
            OutgoingMessage::Signal {
                from: player_id.to_string(),
                data,
            },
        );
    }

    pub async fn handle_wave(&self, player_id: &str, to: String) {
        let guard = self.data.read().await;
        Self::send_internal(
            &guard,
            &to,
            OutgoingMessage::Wave {
                from: player_id.to_string(),
            },
        );
    }

    pub async fn handle_meeting_create(&self, player_id: &str, new_meeting: NewMeeting) {
        let mut guard = self.data.write().await;
        if guard.meetings.len() >= MAX_MEETINGS {
            return;
        }
        let creator_name = guard
            .players
            .get(player_id)
            .map(|p| p.name.clone())
            .unwrap_or_else(|| "Guest".to_string());

        if let Some(meeting) = new_meeting.sanitize(player_id.to_string(), creator_name) {
            guard.meetings.push(meeting);
            let meetings_clone = guard.meetings.clone();
            Self::broadcast_internal(
                &guard,
                OutgoingMessage::Meetings {
                    meetings: meetings_clone,
                },
                None,
            );
        }
    }

    pub async fn handle_meeting_delete(&self, player_id: &str, meeting_id: String) {
        let mut guard = self.data.write().await;
        let before = guard.meetings.len();
        guard
            .meetings
            .retain(|m| !(m.id == meeting_id && m.created_by == player_id));
        if guard.meetings.len() != before {
            let meetings_clone = guard.meetings.clone();
            Self::broadcast_internal(
                &guard,
                OutgoingMessage::Meetings {
                    meetings: meetings_clone,
                },
                None,
            );
        }
    }

    fn send_internal(guard: &HubData, id: &str, msg: OutgoingMessage) {
        if let Some(tx) = guard.sockets.get(id) {
            let _ = tx.send(msg);
        }
    }

    fn broadcast_internal(guard: &HubData, msg: OutgoingMessage, except: Option<&str>) {
        for (id, tx) in &guard.sockets {
            if !guard.players.contains_key(id) {
                continue;
            }
            if except != Some(id.as_str()) {
                let _ = tx.send(msg.clone());
            }
        }
    }
}
