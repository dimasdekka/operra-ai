import * as T from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Character } from './characters';
import { OfficeDevices } from './OfficeDevices';
import { centreOnGrid } from './tableDimensions';
import { avatarPose } from './pose';
import { Furniture, palette } from './furniture';
import { facing, floorColors as FLOOR_COLORS, officeCamera, installProjection, tilePoint, worldPoint } from './coordinates';
import { MAP_H, MAP_W, FOOTPRINT, WALL_DECOR, floor, objects, areaAt, onMapChange, seatAt, isObj, walkableNeighbor, type Floor } from '../world/map';
import { edgeGeometry, WALL_THICKNESS, fitFootprint, nearestGridEdge, wallDecorationTransform } from './architecture';
import { wallEdges } from '../world/walls';
import { wallGeometryPlan, doorLeafGeometry, DOOR_JAMB_WIDTH, DOOR_OPENING_HEIGHT, DOOR_LEAF_BOTTOM, DOOR_LEAF_TOP, DOOR_HEAD_HEIGHT, DOOR_HEAD_STOP_HEIGHT } from './wallGeometry';
import { getMapDoors } from '../world/doors';
import { positionAt } from '../world/motion';
import { clearMapOverlayPositions, positionMapOverlay } from '../ui/overlayPositions';
import { getDeskForTile, subscribeDeskChanges, OFFICE_DESKS } from '../world/deskClaims';
import { STEP_MS, store } from '../store';
import { advancePath, cancelPath, editMap, redoEdit, tryStep, undoEdit, updateProximity, walkTo } from '../session';
import { deleteSelectionOps, eraseOps, floorOps, moveError, moveOps, placeError, placeOps, roomOps, rotateObj, selectionAt, wallLineOps, wallPlacementTarget, type ObjectSelection } from '../editor/operations';
import { VoiceActivity } from '../voiceActivity';
import type { Dir, MapOp } from '../../shared/protocol';
const inputFocused = () => { const el = document.activeElement as HTMLElement | null; return store.inviteOpen || store.aiOpen || !!el && (el.matches('input,textarea,select') || el.isContentEditable); };
type Actor = {
    character: Character;
    key: string;
    last: T.Vector3;
    ring: T.Mesh;
    headHeight: number;
};
type Pick = {
    edge: {
        axis: "h" | "v";
        x: number;
        y: number;
    };
    x: number;
    y: number;
    selection: ObjectSelection | null;
};
export class OfficeScene {
    voice = new VoiceActivity();
    renderer: T.WebGLRenderer;
    scene = new T.Scene();
    camera = new T.PerspectiveCamera(38, 1, .1, 180);
    controls: OrbitControls;
    f = new Furniture();
    root = new T.Group();
    walls: T.Mesh[] = [];
    actors = new Map<string, Actor>();
    private devices = new OfficeDevices(this.scene,this.f);
    proxies: T.Mesh[] = [];
    private deskHoverMeshes:T.Mesh[]=[];
    doors: {
        root: T.Group;
        leaf: T.Group;
        x: number;
        z: number;
        angle: number;
        direction: number;
    }[] = [];
    private staticGeometries: T.BufferGeometry[] = [];
    private privateMaterials: T.Material[] = [];
    private raf = 0;
    private dirty = true;
    private keys = new Set<string>();
    private listeners: (() => void)[] = [];
    private last = performance.now();
    private lastEmit = 0;
    private lastProximity = 0;
    private zoom = 1;
    private follow = true;
    private initial = false;
    private ray = new T.Raycaster();
    private pointer = new T.Vector2();
    private ground = new T.Plane(new T.Vector3(0, 1, 0), 0);
    private hit = new T.Vector3();
    private hover: Pick | null = null;
    private down: {
        x: number;
        y: number;
        tile: Pick;
        selection: ObjectSelection | null;
        dragged: boolean;
    } | null = null;
    private cursor = new T.Group();
    private preview: T.Group | null = null;
    private previewKey = '';
    private roomHighlight: T.Mesh;
    private frameCount = 0;
    constructor(private host: HTMLDivElement) {
        this.renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
        this.renderer.outputColorSpace = T.SRGBColorSpace;
        this.renderer.toneMapping = T.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.02;
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = T.PCFSoftShadowMap;
        const canvas = this.renderer.domElement;
        canvas.tabIndex = 0;
        canvas.setAttribute('aria-label', 'OPERRA 3D office. WASD to walk, right drag to orbit, wheel to zoom.');
        canvas.dataset.office3d = 'true';
        this.host.append(canvas);
        this.scene.background = new T.Color('#e9ebdf');
        this.scene.fog = new T.Fog('#e9ebdf', 75, 135);
        this.scene.add(new T.HemisphereLight('#fff5df', '#82977d', 2.1));
        const sun = new T.DirectionalLight('#fff0d0', 2.5);
        sun.position.set(-18, 38, 20);
        sun.castShadow = true;
        sun.shadow.mapSize.set(2048, 2048);
        Object.assign(sun.shadow.camera, { left: -33, right: 33, top: 33, bottom: -33, near: .5, far: 100 });
        sun.shadow.bias = -.0005;
        sun.shadow.normalBias = .035;
        this.scene.add(sun);
        this.camera.position.set(19, 29, 32);
        this.controls = new OrbitControls(this.camera, canvas);
        this.controls.target.set(0, 0, 0);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = .12;
        this.controls.minDistance = 7;
        this.controls.maxDistance = 82;
        this.controls.minPolarAngle = .2;
        this.controls.maxPolarAngle = Math.PI * .46;
        this.controls.mouseButtons = { LEFT: -1 as T.MOUSE, MIDDLE: T.MOUSE.PAN, RIGHT: T.MOUSE.ROTATE };
        this.controls.touches = { ONE: T.TOUCH.PAN, TWO: T.TOUCH.DOLLY_ROTATE };
        this.controls.addEventListener('start', () => { this.follow = false; });
        this.controls.addEventListener('end', () => { const distance = this.camera.position.distanceTo(this.controls.target); this.zoom = store.zoom = Math.max(.35, Math.min(3, 26 / distance)); store.emit(); });
        this.scene.add(this.root, this.cursor);
        this.f.box(this.cursor, .98, .025, .03, 0, .04, -.49, '#faf6e8');
        this.f.box(this.cursor, .98, .025, .03, 0, .04, .49, '#faf6e8');
        this.f.box(this.cursor, .03, .025, .98, -.49, .04, 0, '#faf6e8');
        this.f.box(this.cursor, .03, .025, .98, .49, .04, 0, '#faf6e8');
        this.cursor.visible = false;
        this.roomHighlight = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: '#fff5b6', transparent: true, opacity: .16, depthWrite: false }));
        this.roomHighlight.rotation.x = -Math.PI / 2;
        this.roomHighlight.position.y = .018;
        this.roomHighlight.visible = false;
        this.scene.add(this.roomHighlight);
        const resize = new ResizeObserver(() => {
            const w = host.clientWidth, h = host.clientHeight;
            if (!w || !h)
                return;
            this.renderer.setSize(w, h, false);
            this.camera.aspect = w / h;
            this.camera.updateProjectionMatrix();
            store.view = { x: 0, y: 0, w: MAP_W, h: MAP_H };
            store.emit();
        });
        resize.observe(host);
        this.listeners.push(() => resize.disconnect(), onMapChange(() => { this.dirty = true; }), subscribeDeskChanges(() => store.emit()));
        const listen = (target: EventTarget, name: string, fn: EventListener, opts?: AddEventListenerOptions) => { target.addEventListener(name, fn, opts); this.listeners.push(() => target.removeEventListener(name, fn, opts)); };
        listen(canvas, 'contextmenu', e => e.preventDefault());
        listen(canvas, 'pointermove', e => this.pointerMove(e as PointerEvent));
        listen(canvas, 'pointerdown', e => this.pointerDown(e as PointerEvent));
        listen(canvas, 'pointerup', e => this.pointerUp(e as PointerEvent));
        listen(canvas, 'pointercancel', () => { this.down = null; this.clearHover(); });
        listen(canvas, 'pointerleave', event => {
            const next=(event as PointerEvent).relatedTarget;
            if (!this.down&&!(next instanceof Element&&next.closest('.desk-action-anchor')))
                this.clearHover();
        });
        listen(window,'pointermove',event=>{
            const target=event.target;
            if(target!==canvas&&target instanceof Element&&!target.closest('.desk-action-anchor')&&!this.down&&this.hover)this.clearHover();
        });
        listen(canvas, 'dragover', e => { e.preventDefault(); this.pointerMove(e as DragEvent); });
        listen(canvas, 'drop', e => {
            const event = e as DragEvent;
            event.preventDefault();
            const o = event.dataTransfer?.getData('application/x-oppera-object'), p = this.pick(event.clientX, event.clientY);
            if (o && isObj(o) && p)
                this.commit(placeOps(o, p.x, p.y), placeError(o, p.x, p.y));
        });
        listen(window, 'keydown', e => this.keyDown(e as KeyboardEvent));
        listen(window, 'keyup', e => this.keys.delete((e as KeyboardEvent).code));
        listen(window, 'blur', () => { this.keys.clear(); this.down = null; cancelPath(); });
        officeCamera.overview = () => { this.follow = false; this.controls.target.set(0, 0, 0); this.camera.position.set(24, 45, 49); store.zoom = 26 / this.camera.position.length(); this.zoom = store.zoom; store.emit(); };
        officeCamera.rotate = () => { const delta = this.camera.position.clone().sub(this.controls.target).applyAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 4); this.camera.position.copy(this.controls.target).add(delta); store.emit(); };
        installProjection((x, y, height = 0) => this.project(x, y, height));
        this.raf = requestAnimationFrame(this.tick);
    }
    private project(x: number, y: number, height = 0) { const point = worldPoint(x, y), p = new T.Vector3(point.x, height, point.z).project(this.camera); return { x: (p.x * .5 + .5) * this.host.clientWidth, y: (-.5 * p.y + .5) * this.host.clientHeight }; }
    private meshGround(x: number, y: number) { const rect = this.renderer.domElement.getBoundingClientRect(); this.pointer.set((x - rect.left) / rect.width * 2 - 1, -(y - rect.top) / rect.height * 2 + 1); this.ray.setFromCamera(this.pointer, this.camera); return this.ray.ray.intersectPlane(this.ground, this.hit); }
    private pick(x: number, y: number): Pick | null {
        if (!this.meshGround(x, y))
            return null;
        const intersects = this.ray.intersectObjects(this.proxies, false);
        const groundTool = store.build.open && (store.build.tool !== 'select' || this.down?.dragged);
        const deskHit=store.build.open?undefined:this.ray.intersectObjects(this.deskHoverMeshes,false)[0];
        const proxy = groundTool ? undefined : (deskHit?.object??intersects[0]?.object)?.userData.selection as ObjectSelection | undefined;
        const [tx, ty] = tilePoint(this.hit.x, this.hit.z);
        if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H)
            return null;
        return { x: proxy?.x ?? tx, y: proxy?.y ?? ty, selection: proxy ?? selectionAt(tx, ty), edge: nearestGridEdge(this.hit.x + MAP_W / 2, this.hit.z + MAP_H / 2) };
    }
    private pointerMove(e: {
        clientX: number;
        clientY: number;
    }) {
        const p = this.pick(e.clientX, e.clientY);
        this.hover = p;
        if (this.down && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 5)
            this.down.dragged = true;
        if (!p) {
            this.clearHover();
            return;
        }
        if (p) {
            const b = store.build;
            b.hover = [p.x, p.y];
            store.hoverTile = { tx: p.x, ty: p.y, areaName: areaAt(p.x, p.y)?.name ?? null };
            const wp = worldPoint(p.x, p.y);
            this.cursor.position.set(wp.x, 0, wp.z);
            this.cursor.visible = true;
            const area = areaAt(p.x, p.y);
            this.roomHighlight.visible = !!area && !b.open;
            if (area) {
                const center = worldPoint(area.x + (area.w - 1) / 2, area.y + (area.h - 1) / 2);
                this.roomHighlight.position.set(center.x, .018, center.z);
                this.roomHighlight.scale.set(area.w, area.h, 1);
            }
            store.emit();
        }
    }
    private clearHover() {
        this.hover = null;
        this.cursor.visible = false;
        this.roomHighlight.visible = false;
        store.hoverTile = null;
        store.build.hover = null;
        store.emit();
    }
    private pointerDown(e: PointerEvent) {
        if (e.button !== 0)
            return;
        const p = this.pick(e.clientX, e.clientY);
        if (!p)
            return;
        this.renderer.domElement.focus({ preventScroll: true });
        this.renderer.domElement.setPointerCapture(e.pointerId);
        this.down = { x: e.clientX, y: e.clientY, tile: p, selection: p.selection, dragged: false };
        if (store.build.open && store.build.tool === 'select') {
            store.build.selection = p.selection;
            store.emit();
        }
    }
    private commit(ops: MapOp[] | null, error?: string | null) {
        if (ops?.length)
            editMap(ops);
        else if (error)
            store.toast(error);
    }
    private pointerUp(e: PointerEvent) {
        if (e.button !== 0 || !this.down)
            return;
        const start = this.down, p = this.pick(e.clientX, e.clientY);
        this.down = null;
        if (!p)
            return;
        const b = store.build;
        if (b.open) {
            cancelPath();
            if (b.tool === 'select') {
                if (start.selection && start.dragged) {
                    const ops = moveOps(start.selection, p.x, p.y);
                    this.commit(ops, moveError(start.selection, p.x, p.y));
                    b.selection = ops ? selectionAt(p.x, p.y) : start.selection;
                    store.emit();
                }
            }
            else if (b.tool === 'object')
                this.commit(placeOps(b.obj, p.x, p.y, b.stamp ?? undefined), placeError(b.obj, p.x, p.y, new Set(), b.stamp ?? undefined));
            else if (b.tool === 'floor') {
                if (b.floorMode && b.floorMode !== 'surface')
                    this.commit(wallLineOps(start.tile.edge, p.edge, b.floorMode), 'Tembok tidak boleh menembus aset yang ada');
                else
                    this.commit(floorOps(b.floor, start.tile.x, start.tile.y, p.x, p.y));
            }
            else if (b.tool === 'erase')
                this.commit(eraseOps(start.tile.x, start.tile.y, p.x, p.y));
            else if (b.tool === 'room')
                this.commit(roomOps(start.tile.x, start.tile.y, p.x, p.y, b.room), 'Drag a room at least 3 × 3 tiles.');
            return;
        }
        if (start.dragged)
            return;
        const actorHit = this.ray.intersectObjects([...this.actors.values()].map(a => a.character.root), true)[0];
        if (actorHit) {
            let n: T.Object3D | null = actorHit.object;
            while (n && !n.userData.player)
                n = n.parent;
            if (n?.userData.player) {
                store.selected = n.userData.player;
                store.emit();
                return;
            }
        }
        const desk = p.selection?.o === 'workDesk' ? getDeskForTile(p.x, p.y) : null;
        const dest = desk ? desk.chairTile : seatAt(p.x, p.y) ? [p.x, p.y] : p.selection ? walkableNeighbor(p.x, p.y) : [p.x, p.y];
        if (dest)
            walkTo(dest[0], dest[1]);
        this.follow = true;
    }
    private keyDown(e: KeyboardEvent) {
        if (inputFocused())
            return;
        const b = store.build;
        if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') {
            e.preventDefault();
            e.shiftKey ? redoEdit() : undoEdit();
            return;
        }
        if ((e.ctrlKey || e.metaKey) && e.code === 'KeyY') {
            e.preventDefault();
            redoEdit();
            return;
        }
        if (e.code === 'Escape') {
            b.open = false;
            b.selection = null;
            cancelPath();
            store.emit();
        }
        if (b.open) {
            if (e.code === 'KeyR') {
                if (b.tool === 'select' && b.selection) {
                    const o = rotateObj(b.selection.o);
                    const s = b.selection;
                    this.commit(moveOps(s, s.x, s.y, o), moveError(s, s.x, s.y, o));
                    b.selection = selectionAt(s.x, s.y);
                }
                else
                    b.obj = rotateObj(b.obj);
                store.emit();
            }
            if (e.code === 'Delete' && b.selection) {
                this.commit(deleteSelectionOps(b.selection));
                b.selection = null;
                store.emit();
            }
            const tool = ({ KeyV: 'select', Digit1: 'object', Digit2: 'floor', Digit3: 'erase', Digit4: 'room' } as const)[e.code as 'KeyV'];
            if (tool) {
                b.tool = tool;
                store.emit();
            }
            return;
        }
        if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
            e.preventDefault();
            this.keys.add(e.code);
            cancelPath();
            this.follow = true;
        }
    }
    private rebuild() {
        for (const g of this.staticGeometries)
            g.dispose();
        this.staticGeometries = [];
        for (const m of this.privateMaterials)
            m.dispose();
        this.privateMaterials = [];
        this.root.clear();
        this.proxies = [];
        this.deskHoverMeshes=[];
        this.walls = [];
        this.doors = [];
        const statics = new T.Group(), opaque = new T.Group();
        this.root.add(statics, opaque);
        this.f.box(statics, MAP_W + .5, .45, MAP_H + .5, 0, -.3, 0, '#c9c4ae');
        this.f.box(statics, MAP_W, .05, MAP_H, 0, -.04, 0, FLOOR_COLORS.grass, 0);
        const floorGroups = new Map<string, [
            number,
            number
        ][]>();
        for (let y = 0; y < MAP_H; y++)
            for (let x = 0; x < MAP_W; x++) {
                const f = floor[y][x];
                if (f === 'grass' || f === 'wall')
                    continue;
                const color = FLOOR_COLORS[f];
                const key = (x + y) % 2 === 0 ? color : new T.Color(color).multiplyScalar(.985).getStyle();
                if (!floorGroups.has(key))
                    floorGroups.set(key, []);
                floorGroups.get(key)!.push([x, y]);
            }
        for (const [color, tiles] of floorGroups) {
            const geometry = new T.BoxGeometry(.995, .06, .995);
            this.staticGeometries.push(geometry);
            const mesh = new T.InstancedMesh(geometry, this.f.material(color), tiles.length), matrix = new T.Matrix4();
            tiles.forEach(([x, y], i) => { const p = worldPoint(x, y); matrix.makeTranslation(p.x, -.03, p.z); mesh.setMatrixAt(i, matrix); });
            mesh.receiveShadow = true;
            this.root.add(mesh);
        }
        const seen = new Set<string>();
        for (let y = 0; y < MAP_H; y++)
            for (let x = 0; x < MAP_W; x++) {
                const p = worldPoint(x, y);
                if (objects[y][x] && !seen.has(`${x},${y}`)) {
                    const s = selectionAt(x, y);
                    if (!s)
                        continue;
                    for (let dy = 0; dy < s.h; dy++)
                        for (let dx = 0; dx < s.w; dx++)
                            seen.add(`${s.x + dx},${s.y + dy}`);
                    const item = this.f.create(s.o, [s.w, s.h], {liveDevices:true}), origin = worldPoint(s.x + (s.w - 1) / 2, s.y + (s.h - 1) / 2);
                    const bounds = new T.Box3().setFromObject(item), fit = fitFootprint(s.x, s.y, s.w, s.h, { minX: bounds.min.x, maxX: bounds.max.x, minZ: bounds.min.z, maxZ: bounds.max.z }, /shelf|cabinet|pantry|counter|fridge|coffee|vending|reception/i.test(s.o), floor[s.y]?.[s.x]!=='grass', centreOnGrid(s.o));
                    item.scale.x *= fit.scaleX;
                    item.scale.z *= fit.scaleZ;
                    item.position.set(origin.x + fit.offsetX, 0, origin.z + fit.offsetZ);
                    statics.add(item);
                    const geo = new T.BoxGeometry(s.w * .98, /tree|pine/.test(s.o) ? 3 : 1.35, s.h * .98);
                    this.staticGeometries.push(geo);
                    const proxy = new T.Mesh(geo, new T.MeshBasicMaterial({ visible: false }));
                    this.privateMaterials.push(proxy.material as T.Material);
                    proxy.position.set(origin.x, .65, origin.z);
                    proxy.userData.selection = s;
                    this.proxies.push(proxy);
                    this.root.add(proxy);
                    if(s.o==='workDesk'){
                        // Claiming follows the visible tabletop, not the tall editor box
                        // or the floor tile projected behind its raised surface.
                        const topGeo=new T.BoxGeometry(s.w-.16,.06,s.h-.16);
                        this.staticGeometries.push(topGeo);
                        const top=new T.Mesh(topGeo,proxy.material);
                        top.position.set(origin.x,.81,origin.z);top.userData.selection=s;
                        this.deskHoverMeshes.push(top);this.root.add(top);
                    }
                }
            }
        const wallPlan = wallGeometryPlan(wallEdges.values());
        for (const shape of [...wallPlan.runs, ...wallPlan.corners]) {
            const p = worldPoint(shape.x - .5, shape.y - .5), section = new T.Group();
            section.position.set(p.x, 0, p.z);
            this.root.add(section);
            const wallBox = (height: number, y: number) => {
                const m = this.f.box(section, shape.width, height, shape.depth, 0, y, 0, palette.cream, 0);
                m.material = (m.material as T.MeshStandardMaterial).clone();
                this.privateMaterials.push(m.material as T.Material); this.walls.push(m);
            };
            if ('kind' in shape && shape.kind === 'window') {
                wallBox(.53, .345); wallBox(.14, 2.27);
                const item = this.f.create('wallWindow', [shape.edges.length, 1], { wallDepth: WALL_THICKNESS });
                const size = new T.Box3().setFromObject(item).getSize(new T.Vector3());
                item.scale.x = (shape.axis === 'h' ? shape.width : shape.depth) / size.x;
                item.rotation.y = shape.axis === 'h' ? 0 : Math.PI / 2;
                item.position.set(p.x, 0, p.z); statics.add(item);
                item.traverse(n => { if (n instanceof T.Mesh && !Array.isArray(n.material) && n.material.transparent) this.privateMaterials.push(n.material); });
            } else wallBox(2.26, 1.21);
            this.f.box(statics, shape.width, .08, shape.depth, p.x, .04, p.z, '#c2c5b4', 0);
            this.f.box(statics, shape.width, .055, shape.depth, p.x, 2.3675, p.z, '#d1d3c3', 0);
        }
        // Keep unit selection targets even though adjacent windows render as one run.
        for (const edge of wallEdges.values()) {
            if (edge.kind === 'door') continue;
            const shape = edgeGeometry(edge), p = worldPoint(shape.x - .5, shape.y - .5);
            if (edge.kind === 'window') {
                const geo = new T.BoxGeometry(edge.axis === 'h' ? 1 : WALL_THICKNESS, 1.6, edge.axis === 'v' ? 1 : WALL_THICKNESS);
                const proxy = new T.Mesh(geo, new T.MeshBasicMaterial({ visible: false }));
                proxy.position.set(p.x, 1.4, p.z);
                proxy.userData.selection = { x: edge.x, y: edge.y, o: 'wallWindow', w: 1, h: 1, edge: { axis: edge.axis, x: edge.x, y: edge.y } };
                this.staticGeometries.push(geo); this.privateMaterials.push(proxy.material as T.Material);
                this.proxies.push(proxy); this.root.add(proxy); continue;
            }
            const object = edge.decor;
            if (object && isObj(object)) {
                const item = this.f.create(object, FOOTPRINT[object] ?? [1, 1], { wallDepth: WALL_THICKNESS });
                item.position.set(p.x, 0, p.z);
                item.rotation.y = edge.axis === 'h' ? 0 : Math.PI / 2;
                {
                    item.rotation.y = 0;
                    item.position.set(0, 0, 0);
                    const depth = new T.Box3().setFromObject(item).getSize(new T.Vector3()).z;
                    const mount = wallDecorationTransform(edge, depth, (x, y) => floor[y]?.[x], (FOOTPRINT[object] ?? [1, 1])[0]), point = worldPoint(mount.x - .5, mount.y - .5);
                    item.position.set(point.x, 0, point.z);
                    item.rotation.y = mount.rotation;
                }
                statics.add(item);
                item.traverse(n => {
                    if (n instanceof T.Mesh && !Array.isArray(n.material) && !Array.from(this.f.materials.values()).includes(n.material as T.MeshStandardMaterial))
                        this.privateMaterials.push(n.material);
                });
                const bounds = new T.Box3().setFromObject(item), size = bounds.getSize(new T.Vector3()), geo = new T.BoxGeometry(size.x, size.y, size.z), proxy = new T.Mesh(geo, new T.MeshBasicMaterial({ visible: false }));
                bounds.getCenter(proxy.position);
                proxy.userData.selection = { x: edge.x, y: edge.y, o: object, w: 1, h: 1, edge: { axis: edge.axis, x: edge.x, y: edge.y } };
                this.staticGeometries.push(geo);
                this.privateMaterials.push(proxy.material as T.Material);
                this.proxies.push(proxy);
                this.root.add(proxy);
            }
        }
        for (const door of getMapDoors()) {
            const p = worldPoint(door.center.x - .5, door.center.y - .5), g = new T.Group();
            g.position.set(p.x, 0, p.z);
            if (door.orientation === 'vertical')
                g.rotation.y = Math.PI / 2;
            this.root.add(g);
            const width = door.tiles.length;
            for (const x of [-width / 2, width / 2])
                this.f.box(g, DOOR_JAMB_WIDTH, DOOR_OPENING_HEIGHT, WALL_THICKNESS, x, DOOR_OPENING_HEIGHT/2, 0, palette.oak);
            this.f.box(g, width + DOOR_JAMB_WIDTH, DOOR_HEAD_HEIGHT, WALL_THICKNESS, 0, DOOR_OPENING_HEIGHT+DOOR_HEAD_HEIGHT/2, 0, palette.oak);
            // The recessed stop covers the working clearance without coplanar
            // surfaces or a visible slit through the closed doorway.
            this.f.box(g,width-DOOR_JAMB_WIDTH,DOOR_HEAD_STOP_HEIGHT,.035,0,DOOR_OPENING_HEIGHT-DOOR_HEAD_STOP_HEIGHT/2,.005,palette.oak);
            const leaves = door.double ? 2 : 1;
            for (let i = 0; i < leaves; i++) {
                const layout = doorLeafGeometry(width, door.double, i), { direction, width: leafWidth } = layout;
                const leaf = new T.Group();
                leaf.position.set(layout.hingeX, 0, layout.hingeZ);
                g.add(leaf);
                this.f.box(leaf, leafWidth, DOOR_LEAF_TOP-DOOR_LEAF_BOTTOM, .055, direction * leafWidth / 2, (DOOR_LEAF_TOP+DOOR_LEAF_BOTTOM)/2, layout.bodyZ, '#afc2b0');
                this.f.box(leaf, leafWidth - .12, 1.2, .018, direction * leafWidth / 2, 1.36, .012, '#bad9cf');
                this.f.box(leaf, .035, .15, .06, direction * (leafWidth - .1), 1, .055, palette.dark);
                this.doors.push({ root: g, leaf, x: p.x, z: p.z, angle: 0, direction });
            }
        }
        // Merge only opaque, immutable furnishings. Walls and doors retain their own materials.
        statics.updateMatrixWorld(true);
        const transparent: T.Mesh[] = [];
        statics.traverse(n => {
            if (n instanceof T.Mesh && !Array.isArray(n.material) && n.material.transparent)
                transparent.push(n);
        });
        for (const n of transparent)
            this.root.attach(n);
        const batches = new Map<T.Material, T.BufferGeometry[]>();
        statics.traverse(n => {
            if (!(n instanceof T.Mesh) || Array.isArray(n.material))
                return;
            const copy = n.geometry.index ? n.geometry.toNonIndexed() : n.geometry.clone();
            const geo = copy.applyMatrix4(n.matrixWorld);
            if (!batches.has(n.material))
                batches.set(n.material, []);
            batches.get(n.material)!.push(geo);
        });
        for (const [material, geos] of batches) {
            const merged = mergeGeometries(geos, false);
            for (const g of geos)
                g.dispose();
            if (merged) {
                this.staticGeometries.push(merged);
                const m = new T.Mesh(merged, material);
                m.castShadow = true;
                m.receiveShadow = true;
                opaque.add(m);
            }
        }
        this.root.remove(statics);
        const wallGroups = new Map<string, T.Mesh[]>();
        this.root.updateMatrixWorld(true);
        for (const m of this.walls) {
            const b = new T.Box3().setFromObject(m), size = b.getSize(new T.Vector3()), p = b.getCenter(new T.Vector3());
            const key = size.z < .3 ? 'h:' + p.z + ':' + p.y + ':' + size.y : 'v:' + p.x + ':' + p.y + ':' + size.y;
            if (!wallGroups.has(key))
                wallGroups.set(key, []);
            wallGroups.get(key)!.push(m);
        }
        this.walls = [];
        for (const meshes of wallGroups.values()) {
            const parts = meshes.map(m => { const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); g.applyMatrix4(m.matrixWorld); m.removeFromParent(); return g; });
            const geo = mergeGeometries(parts, false);
            parts.forEach(g => g.dispose());
            if (geo) {
                this.staticGeometries.push(geo);
                const mesh = new T.Mesh(geo, meshes[0].material);
                mesh.castShadow = true;
                mesh.receiveShadow = true;
                this.root.add(mesh);
                this.walls.push(mesh);
            }
        }
        this.root.updateMatrixWorld(true);
        this.devices.rebuild();
        this.dirty = false;
    }
    private updatePreview() {
        const b = store.build, p = this.hover, s = this.down?.selection ?? b.selection, o = b.tool === 'select' ? s?.o : b.obj;
        const active = b.open && p && o && (b.tool === 'object' || (b.tool === 'select' && this.down?.dragged));
        const key = active ? `${o}:${s?.w ?? 0}:${s?.h ?? 0}:${b.stamp}` : '';
        if (this.previewKey !== key) {
            this.preview?.traverse(n => {
                if (n instanceof T.Mesh)
                    (n.material as T.Material).dispose();
            });
            this.preview?.removeFromParent();
            this.preview = null;
            this.previewKey = key;
            if (active && o) {
                this.preview = this.f.create(o, b.tool === 'select' && s ? [s.w, s.h] : b.stamp ?? FOOTPRINT[o] ?? [1, 1]);
                this.preview.userData.bounds = new T.Box3().setFromObject(this.preview);
                this.preview.traverse(n => {
                    if (n instanceof T.Mesh) {
                        n.material = (n.material as T.MeshStandardMaterial).clone();
                        (n.material as T.MeshStandardMaterial).transparent = true;
                        (n.material as T.MeshStandardMaterial).opacity = .48;
                        n.castShadow = false;
                    }
                });
                this.scene.add(this.preview);
            }
        }
        if (this.preview && p && o) {
            const [w, h] = b.tool === 'select' && s ? [s.w, s.h] : b.stamp ?? FOOTPRINT[o] ?? [1, 1], pos = worldPoint(p.x + (w - 1) / 2, p.y + (h - 1) / 2), error = b.tool === 'select' && s ? moveError(s, p.x, p.y) : placeError(o, p.x, p.y, new Set(), [w, h]);
            this.preview.position.set(pos.x, .04, pos.z);
            this.preview.rotation.y = 0;
            this.preview.scale.set(1, 1, 1);
            if (WALL_DECOR.has(o) || o === 'window') {
                const edge = wallPlacementTarget(o, p.x, p.y, [w, h]);
                if (edge) {
                    let gx = edge.x + (edge.axis === 'h' ? w / 2 : 0), gy = edge.y + (edge.axis === 'v' ? w / 2 : 0), rotation = edge.axis === 'h' ? 0 : Math.PI / 2;
                    if (o !== 'wallWindow' && o !== 'window') {
                        const bounds = this.preview.userData.bounds as T.Box3, mount = wallDecorationTransform(edge, bounds.max.z - bounds.min.z, (x, y) => floor[y]?.[x], w);
                        gx = mount.x;
                        gy = mount.y;
                        rotation = mount.rotation;
                    }
                    const point = worldPoint(gx - .5, gy - .5);
                    this.preview.position.set(point.x, .04, point.z);
                    this.preview.rotation.y = rotation;
                }
            }
            else {
                const bounds = this.preview.userData.bounds as T.Box3, fit = fitFootprint(p.x, p.y, w, h, { minX: bounds.min.x, maxX: bounds.max.x, minZ: bounds.min.z, maxZ: bounds.max.z }, /shelf|cabinet|pantry|counter|fridge|coffee|vending|reception/i.test(o), floor[p.y]?.[p.x]!=='grass', centreOnGrid(o));
                this.preview.scale.set(fit.scaleX, 1, fit.scaleZ);
                this.preview.position.x += fit.offsetX;
                this.preview.position.z += fit.offsetZ;
            }
            this.preview.traverse(n => {
                if (n instanceof T.Mesh)
                    (n.material as T.MeshStandardMaterial).color.set(error ? '#cf8177' : '#93b795');
            });
        }
    }
    private tick = (now: number) => {
        this.voice.update(now);
        const dt = Math.min(.06, (now - this.last) / 1000);
        this.last = now;
        if (this.dirty)
            this.rebuild();
        if (store.build.open) {
            cancelPath();
            this.keys.clear();
        }
        else if (!inputFocused() && !store.meetingViewOpen) {
            let dir: Dir | null = null;
            const keys = this.keys;
            const dx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0), dy = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
            if (dx || dy) {
                const forward = this.controls.target.clone().sub(this.camera.position);
                forward.y = 0;
                forward.normalize();
                const right = new T.Vector3(-forward.z, 0, forward.x), v = right.multiplyScalar(dx).addScaledVector(forward, -dy);
                dir = Math.abs(v.x) > Math.abs(v.z) ? v.x > 0 ? 'right' : 'left' : v.z > 0 ? 'down' : 'up';
            }
            if (dir) {
                cancelPath();
                tryStep(dir, now);
            }
            else
                advancePath(now);
        }
        const seated = new Set<string>();
        for (const [id, a] of store.players) {
            const key = JSON.stringify(a.look);
            let render = this.actors.get(id);
            if (!render || render.key !== key) {
                render?.character.dispose();
                const character = new Character(a.look);
                const ring = new T.Mesh(this.f.geometry('actor-ring', () => new T.TorusGeometry(.32, .012, 5, 32)), this.f.material('#a5b498'));
                ring.rotation.x = -Math.PI / 2;
                ring.position.y = .025;
                character.root.add(ring);
                character.root.userData.player = id;
                this.scene.add(character.root);
                render = { character, key, last: new T.Vector3(), ring, headHeight: 1.95 };
                this.actors.set(id, render);
            }
            const m = positionAt(a, now, STEP_MS);
            a.rx = m.x;
            a.ry = m.y;
            const p = worldPoint(m.x, m.y), pose = avatarPose(a.x, a.y, m.walking, a.dir);
            render.character.root.position.set(p.x, pose.lift, p.z);
            render.headHeight = pose.headHeight;
            const target = facing[pose.facing], current = render.character.root.rotation.y;
            render.character.root.rotation.y = pose.seated ? target : current + Math.atan2(Math.sin(target - current), Math.cos(target - current)) * Math.min(1, dt * 16);
            const typing=this.devices.typingTarget(a,pose.seated&&!m.walking&&(!a.id.startsWith('ai:')||a.status==='busy'));
            render.character.update(dt, m.walking, pose.seated,pose.support,typing);
            render.character.root.userData.typing=!!typing;
            if(pose.seated && !m.walking) seated.add(id);
            render.headHeight=render.character.root.userData.headHeight??pose.headHeight;
            render.ring.position.y = .025 - pose.lift;
            render.ring.material = this.f.material(this.voice.isSpeaking(id, now) ? '#6bc890' : id === store.meId ? '#e9d9a7' : '#a5b498');
        }
        for (const [id, a] of this.actors)
            if (!store.players.has(id)) {
                a.character.dispose();
                this.actors.delete(id);
            }
        this.devices.update(seated);
        const me = store.me, p = me ? worldPoint(me.rx, me.ry) : null;
        if (p && (!this.initial || store.recenter)) {
            const offset = this.camera.position.clone().sub(this.controls.target);
            this.controls.target.set(p.x, .1, p.z);
            this.camera.position.copy(this.controls.target).add(offset.normalize().multiplyScalar(26 / store.zoom));
            this.follow = true;
            this.initial = true;
            store.recenter = false;
        }
        if (p && this.follow && !store.build.open) {
            const target = new T.Vector3(p.x, .1, p.z), delta = target.sub(this.controls.target).multiplyScalar(1 - Math.exp(-dt * 8));
            this.controls.target.add(delta);
            this.camera.position.add(delta);
        }
        if (store.zoom !== this.zoom) {
            const direction = this.camera.position.clone().sub(this.controls.target).normalize();
            this.camera.position.copy(this.controls.target).addScaledVector(direction, 26 / store.zoom);
            this.zoom = store.zoom;
        }
        this.controls.update();
        this.camera.updateMatrixWorld();
        for (const d of this.doors) {
            const near = [...store.players.values()].some(a => { const p = worldPoint(a.rx, a.ry); return Math.hypot(p.x - d.x, p.z - d.z) < 2.3; });
            const target = near ? -Math.PI * .48 * d.direction : 0;
            d.angle += (target - d.angle) * Math.min(1, dt * 9);
            d.leaf.rotation.y = d.angle;
        }
        if (p) {
            const start = this.camera.position, head = new T.Vector3(p.x, 1.1, p.z), v = head.clone().sub(start);
            this.ray.set(start, v.clone().normalize());
            this.ray.far = v.length();
            const occluded = new Set(this.ray.intersectObjects(this.walls, false).map(i => i.object));
            for (const wall of this.walls) {
                const m = wall.material as T.MeshStandardMaterial;
                m.transparent = occluded.has(wall);
                m.opacity = m.transparent ? .18 : 1;
                m.depthWrite = !m.transparent;
            }
            this.ray.far = Infinity;
        }
        if (this.down && this.hover && store.build.open && ['room', 'floor', 'erase'].includes(store.build.tool)) {
            const start = this.down.tile, end = this.hover;
            const center = worldPoint((start.x + end.x) / 2, (start.y + end.y) / 2);
            this.cursor.position.set(center.x, 0, center.z);
            this.cursor.scale.set(Math.abs(start.x - end.x) + 1, 1, Math.abs(start.y - end.y) + 1);
        }
        else
            this.cursor.scale.set(1, 1, 1);
        if (store.build.open && store.build.tool === 'floor' && store.build.floorMode && store.build.floorMode !== 'surface' && this.hover) {
            const start = this.down?.tile.edge ?? this.hover.edge, end = this.hover.edge, h = start.axis === 'h', lo = Math.min(h ? start.x : start.y, h ? end.x : end.y), hi = Math.max(h ? start.x : start.y, h ? end.x : end.y), center = worldPoint(h ? (lo + hi + 1) / 2 - .5 : start.x - .5, h ? start.y - .5 : (lo + hi + 1) / 2 - .5);
            this.cursor.position.set(center.x, .02, center.z);
            this.cursor.scale.set(h ? hi - lo + 1 : WALL_THICKNESS, 1, h ? WALL_THICKNESS : hi - lo + 1);
        }
        this.updatePreview();
        // The outline and ghost use the same full footprint and centre.
        if(store.build.open&&this.hover&&['object','select'].includes(store.build.tool)){
            const selected=this.down?.selection??store.build.selection;
            const object=store.build.tool==='select'?selected?.o:store.build.obj;
            if(object&&!WALL_DECOR.has(object)){
                const [w,h]=store.build.tool==='select'&&selected?[selected.w,selected.h]:store.build.stamp??FOOTPRINT[object]??[1,1];
                const origin=store.build.tool==='select'&&selected&&!this.down?.dragged?selected:this.hover;
                const point=worldPoint(origin.x+(w-1)/2,origin.y+(h-1)/2);
                this.cursor.position.set(point.x,.005,point.z);this.cursor.scale.set(w,1,h);
            }
        }
        const deskAnchor=this.host.parentElement?.querySelector<HTMLElement>('.desk-action-anchor');
        const actionDesk=OFFICE_DESKS.find(d=>d.id===deskAnchor?.dataset.deskId);
        if(actionDesk){
            const tiles=actionDesk.deskTiles,center=tiles.reduce((p,[x,y])=>({x:p.x+x/tiles.length,y:p.y+y/tiles.length}),{x:0,y:0});
            const p=this.project(center.x,center.y,1.08);
            positionMapOverlay('desk-actions',{...p,visible:p.x>24&&p.x<this.host.clientWidth-24&&p.y>24&&p.y<this.host.clientHeight-24});
        }
        for (const [id, a] of this.actors) {
            const v = a.character.root.position.clone();
            v.y = a.headHeight;
            v.project(this.camera);
            positionMapOverlay('head:' + id, { x: (v.x * .5 + .5) * this.host.clientWidth, y: (-.5 * v.y + .5) * this.host.clientHeight, visible: (store.players.get(id)?.cam || store.preferences.nameLabels) && v.z > -1 && v.z < 1 && Math.abs(v.x) < 1.3 && Math.abs(v.y) < 1.3 });
        }
        if (now - this.lastProximity > 100) {
            updateProximity();
            this.lastProximity = now;
        }
        if (now - this.lastEmit > 150) {
            store.emit();
            this.lastEmit = now;
        }
        this.renderer.render(this.scene, this.camera);
        if (++this.frameCount % 15 === 0) {
            this.renderer.domElement.dataset.drawCalls = String(this.renderer.info.render.calls);
            this.renderer.domElement.dataset.characters = String(this.actors.size);
            this.renderer.domElement.dataset.modelsLoaded = String([...this.actors.values()].filter(a => a.character.loaded).length);
            this.renderer.domElement.dataset.localPose = this.actors.get(store.meId ?? '')?.character.state ?? '';
        }
        this.raf = requestAnimationFrame(this.tick);
    };
    dispose() {
        this.devices.dispose();
        this.voice.dispose();
        officeCamera.overview = () => { };
        officeCamera.rotate = () => { };
        cancelAnimationFrame(this.raf);
        cancelPath();
        for (const off of this.listeners)
            off();
        for (const a of this.actors.values())
            a.character.dispose();
        for (const g of this.staticGeometries)
            g.dispose();
        for (const m of this.privateMaterials)
            m.dispose();
        this.preview?.traverse(n => {
            if (n instanceof T.Mesh)
                (n.material as T.Material).dispose();
        });
        this.roomHighlight.geometry.dispose();
        (this.roomHighlight.material as T.Material).dispose();
        this.f.dispose();
        this.controls.dispose();
        installProjection(null);
        clearMapOverlayPositions();
        this.renderer.dispose();
        this.renderer.forceContextLoss();
        this.renderer.domElement.remove();
    }
}
