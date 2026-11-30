export type IslandState={connected:boolean;sharing:boolean;recording:boolean;room:{name:string;private:boolean;meeting?:boolean}|null;nearby:number};
export function islandStatus(state:IslandState){
    if(!state.connected)return {kind:'connecting',title:'Reconnecting',detail:'Your office session is reconnecting.'};
    if(state.recording)return {kind:'recording',title:'Recording',detail:'Your meeting recording is in progress.'};
    if(state.sharing)return {kind:'sharing',title:'Sharing your screen',detail:'Your selected screen is visible to people in this conversation.'};
    if(state.room?.private)return {kind:'private',title:state.room.name,detail:`Only people in ${state.room.name} can hear you.`};
    if(state.nearby)return {kind:'conversation',title:`${state.nearby+1} people nearby`,detail:'Nearby people can hear this conversation.'};
    return {kind:'ready',title:state.room?.name??'Your office',detail:'Walk up to someone to start a conversation.'};
}
