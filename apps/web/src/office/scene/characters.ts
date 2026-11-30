import * as T from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { AvatarLook } from '../../shared/protocol';
import { appearance } from '../avatar/appearance';
import { FormalWear } from './FormalWear';
import { CharacterRig } from './CharacterRig';
import { seatSupport } from './seating';
import type { TypingTarget } from './TypingRig';
const sources = new Map<string, Promise<GLTF>>();
const loader = new GLTFLoader();
function source(model: string) {
    let s = sources.get(model);
    if (!s) {
        s = loader.loadAsync(`/assets/3d/characters/${model}.glb`);
        sources.set(model, s);
        s.catch(() => sources.delete(model));
    }
    return s;
}
export class Character {
    readonly lookKey: string;
    root = new T.Group();
    mixer: T.AnimationMixer | null = null;
    actions = new Map<string, T.AnimationAction>();
    state = '';
    disposed = false;
    loaded = false;
    private materials: T.Material[] = [];
    private textures: T.Texture[] = [];
    private fallback: T.Group;
    private tailoring: FormalWear | null = null;
    private rig: CharacterRig | null = null;
    readonly ready: Promise<void>;
    constructor(raw: AvatarLook) {
        this.lookKey = JSON.stringify(raw);
        const look = appearance(raw);
        this.root.name = 'character';
        this.fallback = new T.Group();
        this.root.add(this.fallback);
        const torso = new T.Mesh(new T.CapsuleGeometry(.2, .42, 3, 7), new T.MeshStandardMaterial({ color: look.shirt }));
        torso.position.y = .9;
        this.fallback.add(torso);
        const head = new T.Mesh(new T.SphereGeometry(.21, 10, 8), new T.MeshStandardMaterial({ color: look.skin }));
        head.position.y = 1.47;
        this.fallback.add(head);
        for (const x of [-.12, .12]) {
            const leg = new T.Mesh(new T.CapsuleGeometry(.09, .5, 3, 6), new T.MeshStandardMaterial({ color: look.pants }));
            leg.position.set(x, .36, 0);
            this.fallback.add(leg);
        }
        this.ready = source(look.model!).then(asset => {
            if (this.disposed)
                return;
            const model = clone(asset.scene);
            model.traverse(node => {
                if (!(node instanceof T.Mesh))
                    return;
                node.castShadow = true;
                node.receiveShadow = true;
                const original = Array.isArray(node.material) ? node.material : [node.material];
                const materials = original.map(base => {
                    const m = (base as T.MeshStandardMaterial).clone();
                    this.materials.push(m);
                    const name = m.name.toLowerCase();
                    if (look.model === 'studio-woman') {
                        if (/hair|eyebrow/.test(name))
                            m.color.set(look.hair);
                        else if (name.includes('skin'))
                            m.color.set(look.skin);
                        else if (name.includes('shirt'))
                            m.color.set(look.shirt);
                        else if (name.includes('jacket'))
                            m.color.set(look.jacket ? look.jacketColor! : look.shirt);
                        else if (name.includes('dress'))
                            m.color.set(look.pants);
                        else if (name.includes('shoes'))
                            m.color.set(look.shoes!);
                    }
                    else if (m.map) {
                        const img = m.map.image as HTMLImageElement;
                        const c = document.createElement('canvas');
                        c.width = img.width;
                        c.height = img.height;
                        const ctx = c.getContext('2d')!;
                        ctx.drawImage(img, 0, 0);
                        const pixels = ctx.getImageData(0, 0, c.width, c.height);
                        for (let i = 0; i < pixels.data.length; i += 4) {
                            // This CC0 output has a documented five-band 32px palette atlas.
                            const row = Math.floor(i / 4 / c.width) * 32 / c.height;
                            const color = row < 6 ? look.skin : row < 11 ? look.shoes! : row < 17 ? look.hair : row < 23 ? (look.jacket ? look.jacketColor! : look.shirt) : look.pants;
                            const rgb = new T.Color(color).convertLinearToSRGB();
                            pixels.data[i] = Math.round(rgb.r * 255);
                            pixels.data[i + 1] = Math.round(rgb.g * 255);
                            pixels.data[i + 2] = Math.round(rgb.b * 255);
                        }
                        ctx.putImageData(pixels, 0, 0);
                        const tex = new T.CanvasTexture(c);
                        tex.colorSpace = T.SRGBColorSpace;
                        tex.flipY = m.map.flipY;
                        tex.magFilter = T.NearestFilter;
                        tex.minFilter = T.NearestFilter;
                        m.map = tex;
                        this.textures.push(tex);
                        m.color.set('#ffffff');
                    }
                    return m;
                });
                node.material = Array.isArray(node.material) ? materials : materials[0];
            });
            this.mixer = new T.AnimationMixer(model);
            for (const clip of asset.animations)
                this.actions.set(clip.name.toLowerCase(), this.mixer.clipAction(clip));
            // Pose before measuring: imported skinned meshes can have uninitialised bone matrices.
            // Normalisation lives on a separate parent so animation scale tracks cannot overwrite it.
            this.state = '';
            this.play('idle');
            this.mixer.update(0);
            model.updateMatrixWorld(true);
            const bounds = new T.Box3().setFromObject(model, true), height = bounds.max.y - bounds.min.y, scale = 1.68 / Math.max(height, .01);
            const visual = new T.Group();
            visual.scale.setScalar(scale);
            model.position.y -= bounds.min.y;
            visual.add(model);
            this.root.remove(this.fallback);
            this.disposeFallback();
            this.root.add(visual);
            this.rig = new CharacterRig(this.root,visual,model);
            for(let sample=0;sample<4;sample++){this.mixer.update(1/60);this.rig.apply(0,'idle');}
            const standing=new T.Box3().setFromObject(model,true);
            const correction=1.68/standing.getSize(new T.Vector3()).y;
            visual.scale.multiplyScalar(correction);
            this.rig.recalibrate(correction);
            this.mixer.update(0);
            this.rig.apply(0,'idle');
            this.tailoring = new FormalWear(this.root, model, look);
            this.loaded = true;
        }).catch(error => { console.warn('Character model unavailable; using geometric character.', error); });
    }
    private disposeFallback() {
        this.fallback.traverse(n => {
            if (n instanceof T.Mesh) {
                n.geometry.dispose();
                (n.material as T.Material).dispose();
            }
        });
    }
    play(state: 'idle' | 'walk' | 'sit') {
        if (this.state === state)
            return;
        const old = this.actions.get(this.state), next = this.actions.get(state);
        if (old && next) {
            old.fadeOut(.16);
            next.reset().fadeIn(.16).play();
        }
        else
            next?.reset().setEffectiveWeight(1).play();
        this.state = state;
    }
    update(dt: number, moving: boolean, seated: boolean, support=seatSupport('chair'),typing:TypingTarget|null=null) { const state=seated?'sit':moving?'walk':'idle';this.play(state);this.mixer?.update(dt);this.rig?.apply(dt,state,support,typing);this.tailoring?.update(); }
    dispose() {
        if (this.disposed)
            return;
        this.disposed = true;
        this.tailoring?.dispose();
        const skeletons = new Set<T.Skeleton>();
        this.root.traverse(node => { if (node instanceof T.SkinnedMesh)
            skeletons.add(node.skeleton); });
        for (const skeleton of skeletons)
            skeleton.dispose();
        this.mixer?.stopAllAction();
        if (this.mixer)
            this.mixer.uncacheRoot(this.mixer.getRoot());
        for (const m of this.materials)
            m.dispose();
        for (const t of this.textures)
            t.dispose();
        if (!this.loaded)
            this.disposeFallback();
        this.root.removeFromParent();
    }
}
