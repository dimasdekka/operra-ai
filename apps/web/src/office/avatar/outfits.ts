import type { AvatarLook } from '../../shared/protocol';
export type OutfitId = 'executive' | 'charcoal' | 'oxford' | 'sand';
export const OUTFITS = [
    { id: 'executive', name: 'Navy suit', description: 'Blazer, white shirt & tie', coat: '#25334b', shirt: '#f3f5f8', pants: '#28364d', shoes: '#232735', tie: '#8eabc0', jacket: true },
    { id: 'charcoal', name: 'Charcoal suit', description: 'Tailored charcoal & burgundy', coat: '#464953', shirt: '#fbfaf7', pants: '#363b46', shoes: '#252731', tie: '#865363', jacket: true },
    { id: 'oxford', name: 'Oxford shirt', description: 'Collared shirt & tailored bottoms', coat: '#dce6f1', shirt: '#e5edf7', pants: '#3e4f68', shoes: '#624a3e', tie: '#526b87', jacket: false },
    { id: 'sand', name: 'Sand blazer', description: 'Warm tailoring, open collar', coat: '#b8a78e', shirt: '#fcf8ee', pants: '#998974', shoes: '#675044', tie: null, jacket: true },
] as const;
export const outfitFor = (id: unknown) => OUTFITS.find(o => o.id === id) ?? OUTFITS[0];
export function chooseOutfit(look: AvatarLook, id: OutfitId): AvatarLook {
    const outfit = outfitFor(id);
    return { ...look, outfit: outfit.id, shirt: outfit.shirt, jacketColor: outfit.coat, pants: outfit.pants, shoes: outfit.shoes, jacket: outfit.jacket ? 1 : 0 };
}
