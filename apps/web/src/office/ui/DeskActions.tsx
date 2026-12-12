import { useEffect, useState, useCallback } from 'react';
import { registerMapOverlay } from './overlayPositions';
import { useOffice } from '../store';
import { seatAt } from '../world/map';
import { OFFICE_DESKS, getDeskClaim, claimDesk, unclaimDesk, deskClaimLabel, subscribeDeskChanges } from '../world/deskClaims';
import { walkTo } from '../session';

/** Scene-projected action stays attached to the selected desk as the camera moves. */
export function DeskActions(){
    const office=useOffice(),me=office.me;
    const [,refresh]=useState(0);
    const bind=useCallback((node:HTMLDivElement|null)=>registerMapOverlay('desk-actions',node),[]);
    useEffect(()=>{
        const update=()=>refresh(value=>value+1),off=subscribeDeskChanges(update);
        window.addEventListener('storage',update);
        return ()=>{off();window.removeEventListener('storage',update)};
    },[]);
    if(!me||office.build.open||office.meetingViewOpen||['chat','calendar','docs'].includes(office.sidebar))return null;
    const available=OFFICE_DESKS.filter(d=>d.active!==false),hover=office.hoverTile;
    const hovered=hover?available.find(d=>d.deskTiles.some(([x,y])=>x===hover.tx&&y===hover.ty)):undefined;
    if(!hovered&&(office.zoom<=.65||seatAt(me.x,me.y)))return null;
    const nearby=available.filter(d=>Math.hypot(me.x-d.chairTile[0],me.y-d.chairTile[1])<=2)
        .sort((a,b)=>Math.hypot(me.x-a.chairTile[0],me.y-a.chairTile[1])-Math.hypot(me.x-b.chairTile[0],me.y-b.chairTile[1]))[0];
    const desk=hovered??nearby;if(!desk)return null;
    const aiOccupant=[...office.players.values()].find(p=>p.id.startsWith('ai:')&&p.x===desk.chairTile[0]&&p.y===desk.chairTile[1]);
    const claim=getDeskClaim(desk.id),own=!!claim&&(claim.userId===me.id||claim.userName.toLowerCase()===me.name.toLowerCase());
    if(claim&&!own&&!hovered)return null;
    return <div ref={bind} data-desk-id={desk.id} className="desk-action-anchor"><section className="desk-context-actions" aria-label="Desk actions">
        <div><strong>{aiOccupant?`${aiOccupant.name} · AI`:claim?`${claim.userName}'s desk`:desk.displayName}</strong><span>{aiOccupant?'AI workspace':claim?own?'Your workspace':'In use':'Available workspace'}</span></div>
        {!claim&&!aiOccupant&&<button className="btn btn-primary" onClick={()=>{
            if(!claimDesk(desk.id,me)){office.toast('This desk is already claimed.');return}
            office.toast('Desk selected. Choose Start work to take a seat.');
        }}>{deskClaimLabel(me)}</button>}
        {own&&<>
            <button className="btn btn-primary" onClick={()=>walkTo(...desk.chairTile)}>Start work</button>
            <button className="btn btn-ghost" onClick={()=>unclaimDesk(desk.id)}>Release</button>
        </>}
    </section></div>;
}
