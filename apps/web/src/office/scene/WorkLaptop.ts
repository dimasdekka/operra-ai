import type { DeskDef } from '../world/deskClaims';
import { ScreenDevice } from './ScreenDevice';

/** Desk interaction adapter. Display resources are shared with meeting devices. */
export class WorkLaptop extends ScreenDevice {
    constructor(){super('laptop')}
    place(desk:DeskDef){
        const x=desk.deskTiles.reduce((sum,p)=>sum+p[0],0)/desk.deskTiles.length;
        const y=desk.deskTiles.reduce((sum,p)=>sum+p[1],0)/desk.deskTiles.length;
        this.placeAt({x,y,height:.84,rotation:Math.atan2(desk.chairTile[0]-x,desk.chairTile[1]-y)});
    }
}
