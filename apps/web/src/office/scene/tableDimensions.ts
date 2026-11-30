/** Physical tabletop bounds, shared by furniture and keyboard/laptop placement. */
export function tableDimensions(object:string,w:number,d:number){
    if(object==='huddleTable')return {width:w-.14,depth:d-.14,top:.84};
    if(object==='roundSmall'||object==='meetingRound')return {width:Math.min(w,d)-.14,depth:Math.min(w,d)-.14,top:.8375};
    if(object==='conferenceTable')return {width:w-.12,depth:d-.12,top:.8325};
    if(object==='loungeTableLarge'||object==='loungeTableWide')return {width:Math.min(w-.3,object==='loungeTableWide'?2.8:2.35),depth:1.2,top:.6325};
    return {width:w-.16,depth:d-.16,top:object==='standingDesk'?.84*1.32:.84};
}
export const centreOnGrid=(object:string)=>/desk|table|round|reception/i.test(object);
