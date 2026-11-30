import type { AvatarLook } from "../../shared/protocol"
import { appearance } from "../avatar/appearance"

export const PROFILE_KEY = 'oppera.profile'
export interface StoredProfile {
  name?: string
  role?: string
  look?: AvatarLook
  timeZone?: string
  setupComplete?: boolean
}
export interface ReturningProfile { name:string; role:string; look:AvatarLook }

export function readProfile(): StoredProfile {
  try {
    const value:unknown=JSON.parse(localStorage.getItem(PROFILE_KEY)??'null')
    return value && typeof value==='object' && !Array.isArray(value) ? value as StoredProfile : {}
  } catch { return {} }
}

export function saveProfile(patch:StoredProfile): boolean {
  try { localStorage.setItem(PROFILE_KEY,JSON.stringify({...readProfile(),...patch}));return true }
  catch { return false }
}

/** Profiles saved by the previous completed join flow have no completion flag. */
export function returningProfile(): ReturningProfile | null {
  const saved=readProfile(),look=saved.look
  if(saved.setupComplete===false || typeof saved.name!=='string' || !saved.name.trim())return null
  if(!look || typeof look!=='object' || Array.isArray(look))return null
  if(!['skin','hair','shirt','pants'].every(key=>typeof look[key as keyof AvatarLook]==='string'))return null
  if(typeof look.hairStyle!=='number' || !Number.isFinite(look.hairStyle))return null
  return {name:saved.name.trim().slice(0,32),role:typeof saved.role==='string'?saved.role.trim().slice(0,48):'',look:appearance(look)}
}
