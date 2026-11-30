use serde::{Deserialize, Serialize};

pub const HISTORY_PER_CHANNEL: usize = 300;
pub const MAX_TEXT: usize = 4000;
pub const MAX_IMAGE: usize = 600_000;
pub const MAX_CHANNELS: usize = 50;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatArchive {
    pub channels: Vec<Channel>,
    pub messages: Vec<ChatMsg>,
}

impl ChatArchive {
    pub fn bounded(mut self) -> Self {
        let mut names = std::collections::HashSet::new();
        self.channels.retain(|c| {
            !c.name.is_empty()
                && Channel::sanitize_name(&c.name) == c.name
                && names.insert(c.name.clone())
        });
        self.channels.truncate(MAX_CHANNELS);
        let names: std::collections::HashSet<_> =
            self.channels.iter().map(|c| c.name.as_str()).collect();
        let mut counts = std::collections::HashMap::new();
        let mut bytes = 0;
        self.messages.sort_by_key(|m| m.ts);
        self.messages = self
            .messages
            .into_iter()
            .rev()
            .filter(|m| {
                if m.scope != ChatScope::Channel
                    || !m.channel.as_deref().is_some_and(|c| names.contains(c))
                {
                    return false;
                }
                let count = counts.entry(m.channel.clone()).or_insert(0);
                let size = m.text.len() + m.image.as_ref().map_or(0, String::len) + 256;
                if *count >= HISTORY_PER_CHANNEL || bytes + size > 8_000_000 {
                    return false;
                }
                *count += 1;
                bytes += size;
                true
            })
            .collect();
        self.messages.reverse();
        self
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ChatScope {
    Channel,
    Nearby,
    Dm,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatMsg {
    pub id: String,
    pub from: String,
    #[serde(rename = "fromName")]
    pub from_name: String,
    pub text: String,
    pub scope: ChatScope,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub channel: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub to: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub image: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub system: Option<bool>,
    pub ts: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Channel {
    pub name: String,
    pub topic: String,
}

impl Channel {
    pub fn sanitize_name(raw: &str) -> String {
        let lower = raw.chars().take(40).collect::<String>().to_lowercase();
        let trimmed = lower.trim();
        let mut result = String::new();
        let mut prev_space = false;
        for c in trimmed.chars() {
            if c.is_ascii_alphanumeric() || c == '_' || c == '-' {
                result.push(c);
                prev_space = false;
            } else if c.is_whitespace() {
                if !prev_space {
                    result.push('-');
                    prev_space = true;
                }
            }
        }
        result
    }
}
