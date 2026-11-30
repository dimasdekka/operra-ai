import * as T from 'three';
import type { AvatarLook } from '../../shared/protocol';
import type { Obj, Floor } from '../world/map';
import { floorColors } from './coordinates';
import { Furniture } from './furniture';
import { Character } from './characters';
let renderer: T.WebGLRenderer | null = null;
const cache = new Map<string, string>(), f = new Furniture();
const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 1, .05, 100);
scene.add(new T.HemisphereLight('#fff7e2', '#81977d', 2.8));
const light = new T.DirectionalLight('#ffffff', 3);
light.position.set(-3, 6, 5);
scene.add(light);
function draw(object: T.Object3D, head = false) {
    if (!renderer) {
        renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
        renderer.setSize(192, 192);
        renderer.outputColorSpace = T.SRGBColorSpace;
        renderer.toneMapping = T.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.2;
    }
    scene.add(object);
    const bounds = new T.Box3().setFromObject(object), size = bounds.getSize(new T.Vector3()), center = bounds.getCenter(new T.Vector3());
    const scale = Math.max(size.x, size.y, size.z);
    const target = head ? new T.Vector3(center.x, bounds.max.y - .25, center.z) : center;
    camera.position.copy(target).add(new T.Vector3(.85, .6, 1.35).normalize().multiplyScalar(head ? 1.45 : scale * 2.35));
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    scene.remove(object);
    return renderer.domElement.toDataURL('image/png');
}
export function objectThumbnail(o: Obj) {
    const key = 'object:' + o;
    let value = cache.get(key);
    if (value)
        return value;
    const g = f.create(o);
    try {
        value = draw(g);
        cache.set(key, value);
    }
    catch {
        scene.remove(g);
        value = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" rx="15" fill="#e0e4d8"/><text x="48" y="54" text-anchor="middle" font-size="12" fill="#425b48">3D asset</text></svg>');
    }
    g.traverse(n => {
        if (n instanceof T.Mesh && !Array.from(f.materials.values()).includes(n.material as T.MeshStandardMaterial))
            (n.material as T.Material).dispose();
    });
    return value;
}
let queue = Promise.resolve();
export function floorThumbnail(floor: Floor) {
    const key = 'floor:' + floor;
    if (cache.has(key))
        return cache.get(key)!;
    const g = new T.Group();
    f.box(g, 2, .12, 2, 0, 0, 0, floorColors[floor]);
    try {
        const value = draw(g);
        cache.set(key, value);
        return value;
    }
    catch {
        scene.remove(g);
        return '';
    }
}
export function characterThumbnail(look: AvatarLook, head = false): Promise<string> {
    const key = 'avatar:' + JSON.stringify(look) + head;
    if (cache.has(key))
        return Promise.resolve(cache.get(key)!);
    let result = '';
    const work = queue.then(async () => {
        if (cache.has(key)) {
            result = cache.get(key)!;
            return;
        }
        const actor = new Character(look);
        try {
            await actor.ready;
            actor.update(0, false, false);
            result = draw(actor.root, head);
            cache.set(key, result);
        }
        finally {
            scene.remove(actor.root);
            actor.dispose();
        }
    });
    queue = work.catch(() => { });
    return work.then(() => result);
}
if (typeof window !== 'undefined')
    window.addEventListener('pagehide', () => { renderer?.dispose(); renderer?.forceContextLoss(); renderer = null; f.dispose(); cache.clear(); });
