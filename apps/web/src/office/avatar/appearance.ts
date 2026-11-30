import type { AvatarLook } from '@/shared/protocol';
import { chooseOutfit, outfitFor, OUTFITS } from './outfits';
export function cleanColor(value: unknown, fallback: string) { return typeof value === 'string' && /^#[\da-f]{6}$/i.test(value) ? value : fallback; }
export function appearance(raw: AvatarLook) {
    const look = OUTFITS.some(o => o.id === raw.outfit) ? raw : chooseOutfit(raw, 'executive'), outfit = outfitFor(look.outfit);
    return { ...look, outfit: outfit.id, jacket: outfit.jacket ? 1 : 0, jacketColor: cleanColor(look.jacketColor, outfit.coat), skin: cleanColor(look.skin, '#d5a177'), hair: cleanColor(look.hair, '#43342b'), shirt: cleanColor(look.shirt, outfit.shirt), pants: cleanColor(look.pants, outfit.pants), shoes: cleanColor(look.shoes, outfit.shoes), model: look.model === 'studio-woman' ? 'studio-woman' : 'studio-man' } as AvatarLook;
}
