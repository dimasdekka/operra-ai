import { useEffect, useRef, useState } from 'react';
import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { AvatarLook } from '../../shared/protocol';
import { Character } from './characters';
import { Furniture } from './furniture';
export function CharacterStage({ look, walking = false, diorama = false }: {
    look: AvatarLook;
    walking?: boolean;
    diorama?: boolean;
}) {
    const host = useRef<HTMLDivElement>(null), actor = useRef<Character | null>(null), [error, setError] = useState(false);
    const lookRef = useRef(look);
    lookRef.current = look;
    const walkingRef = useRef(walking);
    walkingRef.current = walking;
    useEffect(() => {
        const el = host.current!;
        let renderer: T.WebGLRenderer;
        try {
            renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
        }
        catch {
            setError(true);
            return;
        }
        renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = T.PCFSoftShadowMap;
        renderer.outputColorSpace = T.SRGBColorSpace;
        renderer.toneMapping = T.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.2;
        el.append(renderer.domElement);
        renderer.domElement.setAttribute('aria-label', 'Interactive 3D character preview');
        const scene = new T.Scene(), camera = new T.PerspectiveCamera(33, 1, .1, 100);
        camera.position.set(1.9, 1.8, 3.6);
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.target.set(0, .9, 0);
        controls.enablePan = false;
        controls.enableDamping = true;
        controls.minDistance = 2.8;
        controls.maxDistance = 7;
        controls.maxPolarAngle = Math.PI * .49;
        scene.add(new T.HemisphereLight('#fff6df', '#8a9b88', 2.5));
        const sun = new T.DirectionalLight('#fff2d8', 3);
        sun.position.set(3, 7, 4);
        sun.castShadow = true;
        sun.shadow.mapSize.set(1024, 1024);
        scene.add(sun);
        const f = new Furniture();
        f.cylinder(scene, 1.15, .14, 0, -.08, 0, '#e6e1ce');
        const a = new Character(lookRef.current);
        actor.current = a;
        scene.add(a.root);
        if (diorama) {
            f.box(scene, 6, .28, 4.5, 0, -.18, -.65, '#d7c9ad');
            f.box(scene, 6, 2.4, .14, 0, 1.1, -2.8, '#e5e7da', 0);
            f.box(scene, .14, 2.4, 4.5, -3, 1.1, -.65, '#e5e7da', 0);
            const win = f.create('wallWindow', [3, 1]);
            win.position.set(.5, 0, -2.7);
            scene.add(win);
            const desk = f.create('furnishedDesk');
            desk.position.set(-1.05, 0, -1.4);
            desk.scale.setScalar(.85);
            scene.add(desk);
            const chair = f.create('officeChairUp');
            chair.position.set(-1, 0, -.35);
            scene.add(chair);
            f.plant(scene, 2, -1.8, 1.4);
            a.root.position.set(.9, 0, .5);
            camera.position.set(6.3, 4.3, 7.5);
            controls.target.set(0, .6, -.5);
            controls.maxDistance = 14;
        }
        const resize = new ResizeObserver(() => {
            const w = el.clientWidth, h = el.clientHeight;
            if (!w || !h)
                return;
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h, false);
        });
        resize.observe(el);
        let last = performance.now(), frame = 0;
        const tick = (now: number) => { const dt = Math.min((now - last) / 1000, .06); last = now; actor.current?.update(dt, walkingRef.current, false); renderer.domElement.dataset.characterReady = String(!!actor.current?.loaded); renderer.domElement.dataset.outfit = actor.current?.root.userData.outfit ?? ''; controls.update(); renderer.render(scene, camera); frame = requestAnimationFrame(tick); };
        frame = requestAnimationFrame(tick);
        return () => {
            cancelAnimationFrame(frame);
            resize.disconnect();
            controls.dispose();
            actor.current?.dispose();
            actor.current = null;
            scene.traverse(n => {
                if (n instanceof T.Mesh && !a.root.getObjectById(n.id)) {
                    if (!Array.from(f.materials.values()).includes(n.material as T.MeshStandardMaterial))
                        (n.material as T.Material).dispose();
                    if (![...f.geometries.values()].includes(n.geometry))
                        n.geometry.dispose();
                }
            });
            f.dispose();
            renderer.dispose();
            renderer.forceContextLoss();
            renderer.domElement.remove();
        };
    }, [diorama]);
    useEffect(() => {
        const current = actor.current;
        if (!current)
            return;
        if (current.lookKey === JSON.stringify(look))
            return;
        const parent = current.root.parent;
        const position = current.root.position.clone(), rotation = current.root.rotation.clone();
        current.dispose();
        const next = new Character(look);
        next.root.position.copy(position);
        next.root.rotation.copy(rotation);
        actor.current = next;
        parent?.add(next.root);
    }, [look]);
    return <div className="character-stage" ref={host}>{error && <p role="alert">WebGL belum tersedia. Aktifkan akselerasi grafis browser untuk melihat karakter 3D.</p>}</div>;
}
