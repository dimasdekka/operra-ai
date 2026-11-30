import * as T from 'three';
import type { AvatarLook } from '../../shared/protocol';
import { outfitFor } from '../avatar/outfits';
/** Original tailoring attached to the CC0 skeleton, shared by preview and office. */
export class FormalWear {
    private owned: T.Object3D[] = [];
    private geometries: T.BufferGeometry[] = [];
    private materials: T.Material[] = [];
    private segments: {
        mesh: T.Mesh;
        from: T.Object3D;
        to: T.Object3D;
        start: number;
        end: number;
    }[] = [];
    private trim: T.Group | null = null;
    private neck: T.Object3D | null = null;
    private chest: T.Object3D | null = null;
    private initialRotation = new T.Quaternion();
    private relativeRotation = new T.Quaternion();
    private rootRotation = new T.Quaternion();
    private up = new T.Vector3(0, 1, 0);
    private a = new T.Vector3();
    private b = new T.Vector3();
    private delta = new T.Vector3();
    constructor(private root: T.Group, model: T.Object3D, look: AvatarLook) {
        const outfit = outfitFor(look.outfit), coat = this.material(look.jacket ? look.jacketColor! : look.shirt), white = this.material(look.shirt), lapel = this.material(new T.Color(look.jacketColor!).multiplyScalar(1.16));
        root.updateWorldMatrix(true, true);
        const neck = model.getObjectByName('Neck'), chest = model.getObjectByName('Spine2') ?? model.getObjectByName('Torso');
        if (neck && chest) {
            const n = root.worldToLocal(neck.getWorldPosition(new T.Vector3()));
            const inverse = root.matrixWorld.clone().invert();
            let front = .105;
            model.traverse(node => { if (!(node instanceof T.Mesh))
                return; const position = node.geometry.getAttribute('position'); if (!position)
                return; const point = new T.Vector3(); for (let i = 0; i < position.count; i += 2) {
                node.getVertexPosition(i, point).applyMatrix4(node.matrixWorld).applyMatrix4(inverse);
                if (Math.abs(point.x) < .12 && point.y < n.y - .07 && point.y > n.y - .33)
                    front = Math.max(front, point.z + .013);
            } });
            front = Math.min(front, .24);
            const trim = new T.Group();
            trim.name = 'formal-collar-and-lapels';
            root.add(trim);
            this.owned.push(trim);
            this.trim = trim;
            this.neck = neck;
            this.chest = chest;
            root.getWorldQuaternion(this.rootRotation).invert();
            chest.getWorldQuaternion(this.initialRotation).premultiply(this.rootRotation).invert();
            trim.position.copy(n);
            const patch = (points: [
                number,
                number
            ][], material: T.Material, z: number) => { const shape = new T.Shape(); points.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y)); shape.closePath(); const geometry = new T.ShapeGeometry(shape); this.geometries.push(geometry); const mesh = new T.Mesh(geometry, material); mesh.position.set(0, 0, z - n.z); trim.add(mesh); return mesh; };
            patch([[-.06, -.025], [.06, -.025], [.035, -.32], [-.035, -.32]], white, front);
            patch([[-.018, .008], [-.107, -.005], [-.07, -.105], [0, -.04]], white, front + .008);
            patch([[.018, .008], [.107, -.005], [.07, -.105], [0, -.04]], white, front + .008);
            if (look.jacket) {
                patch([[-.075, -.02], [-.13, -.1], [-.1, -.15], [-.035, -.32]], lapel, front + .012);
                patch([[.075, -.02], [.13, -.1], [.1, -.15], [.035, -.32]], lapel, front + .012);
            }
            if (outfit.tie) {
                const tie = this.material(outfit.tie);
                patch([[-.026, -.05], [.026, -.05], [.018, -.09], [.032, -.32], [0, -.36], [-.032, -.32], [-.018, -.09]], tie, front + .02);
            }
            root.updateWorldMatrix(true, true);
        }
        const female = look.model === 'studio-woman';
        for (const side of ['L', 'R']) {
            const upper = model.getObjectByName(female ? 'UpperArm.' + side : side === 'L' ? 'LeftArm' : 'RightArm');
            const lower = model.getObjectByName(female ? 'LowerArm.' + side : side === 'L' ? 'LeftForeArm' : 'RightForeArm');
            const hand = model.getObjectByName(female ? 'MiddleHand.' + side : side === 'L' ? 'LeftHand' : 'RightHand');
            if (upper && lower && hand) {
                if (!female) {
                    this.sleeve(upper, lower, .079, .071, coat, 0, 1);
                    this.sleeve(lower, hand, .068, .055, coat, 0, .9);
                }
                this.sleeve(lower, hand, female ? .043 : .057, female ? .041 : .055, white, .86, .99);
            }
        }
        root.userData.outfit = outfit.id;
        this.update();
    }
    private material(color: T.ColorRepresentation) { const m = new T.MeshStandardMaterial({ color, roughness: .87, side: T.DoubleSide }); this.materials.push(m); return m; }
    private sleeve(from: T.Object3D, to: T.Object3D, startRadius: number, endRadius: number, material: T.Material, start: number, end: number) { const geometry = new T.CylinderGeometry(endRadius, startRadius, 1, 10); this.geometries.push(geometry); const mesh = new T.Mesh(geometry, material); mesh.name = 'formal-sleeve'; mesh.castShadow = true; this.root.add(mesh); this.owned.push(mesh); this.segments.push({ mesh, from, to, start, end }); }
    update() {
        this.root.updateWorldMatrix(true, true);
        if (this.trim && this.neck && this.chest) {
            this.root.worldToLocal(this.neck.getWorldPosition(this.a));
            this.trim.position.copy(this.a);
            this.root.getWorldQuaternion(this.rootRotation).invert();
            this.chest.getWorldQuaternion(this.relativeRotation).premultiply(this.rootRotation).multiply(this.initialRotation);
            this.trim.quaternion.copy(this.relativeRotation);
        }
        for (const s of this.segments) {
            this.root.worldToLocal(s.from.getWorldPosition(this.a));
            this.root.worldToLocal(s.to.getWorldPosition(this.b));
            this.delta.subVectors(this.b, this.a);
            const length = this.delta.length();
            if (length < .001) {
                s.mesh.visible = false;
                continue;
            }
            s.mesh.visible = true;
            s.mesh.position.copy(this.a).addScaledVector(this.delta, (s.start + s.end) / 2);
            s.mesh.scale.y = length * (s.end - s.start);
            s.mesh.quaternion.setFromUnitVectors(this.up, this.delta.normalize());
        }
    }
    dispose() { this.owned.forEach(n => n.removeFromParent()); this.geometries.forEach(g => g.dispose()); this.materials.forEach(m => m.dispose()); }
}
