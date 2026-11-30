use crate::domain::ChatArchive;
use crate::domain::MapOp;

pub trait ChatRepository: Send + Sync + 'static {
    fn load(
        &self,
    ) -> std::pin::Pin<
        Box<dyn std::future::Future<Output = Result<Option<ChatArchive>, String>> + Send + '_>,
    >;
    fn save(
        &self,
        archive: ChatArchive,
    ) -> std::pin::Pin<Box<dyn std::future::Future<Output = Result<(), String>> + Send + '_>>;
}

pub trait MapRepository: Send + Sync + 'static {
    fn apply(&self, ops: Vec<MapOp>) -> impl std::future::Future<Output = Vec<MapOp>> + Send;
    fn snapshot(&self) -> impl std::future::Future<Output = Vec<MapOp>> + Send;
}
