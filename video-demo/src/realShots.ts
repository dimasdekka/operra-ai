// Browser captures of the real localhost application. No recreated interface fallback.
import {capturedDimensions} from './capturedDimensions';
export type Shot={file:string; y:number; endY:number; width:number; maxY:number; nativeWidth:number; nativeHeight:number};
const fullDimensions:Record<string,[number,number]>={
 'care-inbox-full':[1909,1080], 'collect-accepted-full':[1909,2219],
 'collect-outcome-full':[1909,1656], 'sales-discovery-full':[1909,1890],
 'sales-followup-full':[1909,1265], 'sales-activity-full':[1909,1088],
 'invoice-outcome-full':[1269,1459], 'knowledge-live-full':[1909,1080],
};
const shot=(file:string,y=0,endY=y):Shot=>{
 const dimensions=capturedDimensions[file]??fullDimensions[file];
 const width=dimensions?1920:940*16/9;
 const maxY=dimensions?Math.max(0,dimensions[1]*width/dimensions[0]-940):0;
 return {file,y,endY,width,maxY,nativeWidth:dimensions?.[0]??1920,nativeHeight:dimensions?.[1]??1080};
};
export const realShots:Record<string,Shot[]>={
 '01':[shot('landing-motion')], '02':[shot('landing-motion',0,120)],
 '03':[shot('landing-motion'),shot('demo-entry')],
 '04':[shot('demo-entry'),shot('demo-chat')],
 '05':[shot('demo-collect-loading'),shot('demo-collect')], '06':[shot('demo-collect')],
 '07':[shot('login'),shot('login-filled'),shot('overview')], '08':[shot('overview')],
 '09':[shot('knowledge'),shot('knowledge-filled')],
 '10':[shot('knowledge-saved'),shot('knowledge-live-full')],
 '11':[shot('settings-saved'),shot('settings-published')],
 '12':[shot('care-entry'),shot('care-name')],
 '13':[shot('care-identity'),shot('care-matched')],
 '14':[shot('care-matched'),shot('care-refund')],
 '15':[shot('care-refund'),shot('care-inbox-full')],
 '16':[shot('care-inbox-full')], '17':[shot('care-inbox-full')],
 '18':[shot('collect-list')], '19':[shot('collect-invoice-screen')],
 '20':[shot('collect-accepted-screen')], '21':[shot('invoice')],
 '22':[shot('invoice-promise-filled'),shot('invoice-review'),shot('invoice-submitted')],
 '23':[shot('collect-review-full',1750,1850),shot('collect-accepted-screen')], '24':[shot('invoice-outcome-full',600,650)],
 '25':[shot('collect-outcome-screen')], '26':[shot('sales-list')],
 '27':[shot('sales-discovery-full',450,1100)],
 '28':[shot('sales-followup-full',380,500)], '29':[shot('sales-activity-full',250,350)],
 '30':[shot('members'),shot('members-history')], '31':[shot('overview')], '32':[shot('landing-motion')],
};
