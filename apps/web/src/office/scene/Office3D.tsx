import { useEffect, useRef, useState } from 'react';
import { useOffice } from '../store';
import { areaAt } from '../world/map';
import { OfficeScene } from './OfficeScene';
export function Office3D() {
    const office = useOffice();
    const hoverArea = office.hoverTile ? areaAt(office.hoverTile.tx, office.hoverTile.ty) : null;
    const host = useRef<HTMLDivElement>(null), [error, setError] = useState<string | null>(null);
    useEffect(() => {
        let scene: OfficeScene;
        try {
            scene = new OfficeScene(host.current!);
        }
        catch (e) {
            setError(e instanceof Error ? e.message : 'WebGL unavailable');
            return;
        }
        return () => scene.dispose();
    }, []);
    return <><div className="office-3d" ref={host}/>{hoverArea && hoverArea.label !== false && !office.build.open && <div className="office-area-name">{hoverArea.name}<small>{({ work: "Ruang kerja", meeting: "Meeting", garden: "Taman", lounge: "Lounge", cafe: "Kafe", custom: "Area" })[hoverArea.kind ?? "custom"]}</small></div>}{error && <div className="office-3d-error" role="alert"><strong>Office 3D belum bisa dibuka</strong><p>{error}</p><p>Aktifkan akselerasi grafis browser, lalu muat ulang.</p></div>}</>;
}
