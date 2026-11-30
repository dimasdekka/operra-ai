import { useEffect, useState } from 'react';
import type { AvatarLook, Dir } from '../../../shared/protocol';
import { characterThumbnail } from '../../scene/thumbnails';
/** Roster images share one offscreen renderer instead of a WebGL context per person. */
export function AvatarPreview({ look, size = 64, crop = 'full', className }: {
    look: AvatarLook;
    size?: number;
    dir?: Dir;
    animate?: boolean;
    crop?: 'full' | 'head';
    pose?: 'stand' | 'sit';
    className?: string;
}) {
    const [url, setUrl] = useState('');
    useEffect(() => { let active = true; characterThumbnail(look, crop === 'head').then(value => { if (active)
        setUrl(value); }).catch(() => { }); return () => { active = false; }; }, [look, crop]);
    return url ? <img src={url} alt="" className={className} style={{ width: size, height: size, objectFit: 'contain', imageRendering: 'auto' }}/> : <span className={className} aria-hidden style={{ display: 'inline-block', width: size, height: size, borderRadius: '50%', background: look.shirt }}/>;
}
