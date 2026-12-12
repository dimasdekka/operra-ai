import type { AvatarLook } from '../../shared/protocol'
export type ProviderKind='openai'|'anthropic'|'gemini'
export interface AiProvider { id:string;name:string;kind:ProviderKind;baseUrl:string;apiKeyEnv:string }
export interface AiEmployee { id:string;name:string;role:string;instructions:string;providerId:string;model:string;look:AvatarLook;x:number;y:number;enabled:boolean;revision?:string }
export interface AiDirectory { providers:AiProvider[];employees:AiEmployee[];managementEnabled:boolean }
export async function aiRequest<T>(path='',token='',method='GET',body?:unknown,signal?:AbortSignal):Promise<T>{
  const response=await fetch('/api/ai'+path,{method,signal,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})})
  const result=await response.json().catch(()=>null)
  if(!response.ok)throw Error(result?.error??(response.status===404?'Backend AI belum tersedia. Restart server dengan versi terbaru.':'Layanan AI tidak dapat dihubungi.'))
  if(!result||typeof result!=='object')throw Error('Backend AI belum tersedia. Restart server dengan versi terbaru.')
  return result as T
}
