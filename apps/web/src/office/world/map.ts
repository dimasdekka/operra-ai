// Office map: tile grid with floor + object layers and named areas.
import type { MapOp } from "../../shared/protocol";
import { OFFICE_ORIGIN, OFFICE_SIZE } from "./layout";
import { buildDefaultOffice } from "./defaultOffice";
import { migrateLegacyWalls } from "./legacyWalls";
import { wallEdges, setWall, edgeAt, canCross } from "./walls";
export { wallEdges, canCross } from "./walls";
export const OX = OFFICE_ORIGIN.x;
export const OY = OFFICE_ORIGIN.y;
export const MAP_W = OX + OFFICE_SIZE.w + 8;
export const MAP_H = OY + OFFICE_SIZE.h + 8;
export const FLOORS = [
    "grass", "path", "wall", "hall", "lavender", "slate", "rug", "kitchen", "game",
    "wood", "carpet", "marble", "deck", "water", "rugWarm", "rugBlue", "stripe", "huddle", "diamond",
] as const;
export type Floor = (typeof FLOORS)[number];
export const OBJS = [
    "loungeTableLarge", "loungeTableWide", "huddleTable", "compactReception",
    "standingDesk", "dualMonitorDesk", "glassMeetingTable", "leatherArmchair", "acousticPanel", "lowPartition", "planterDivider", "gardenPicnicTable", "parkBench", "pergola", "fountain", "firepit", "bikeRack", "lockerBank", "serverRack", "shoeRack", "kitchenIsland", "waterStation", "rollingCart", "wallSign", "woodFence", "hedgeDivider", "taskLamp", "sculpture",
    "conferenceTable",
    "gardenChairSouth", "gardenChairNorth", "gardenChairWest", "gardenChairEast", "gardenBenchSouth", "gardenBenchNorth", "gardenBenchWest", "gardenBenchEast", "gardenFlowers", "gardenLavender", "gardenFern", "gardenShrub", "gardenLamp", "gardenBirdbath", "gardenTable", "gardenPot",
    "blueSofaLeft", "cognacSofaLeft", "cognacSofaRight", "officeChairL", "officeChairR", "oakCoffeeRect",
    "flowerPink", "flowerBlue", "trailingShelf", "snakePlant", "monstera", "oakSideTable", "recycleStation", "snackVending", "landscapePoster", "airConditioner", "coatRack", "firstAid", "magazineRack",
    "furnishedDesk", "chartEasel", "studyShelf", "filingLaptop", "pantryUnit", "meetingRound",
    "desk", "deskMonitor", "chair", "chairUp", "plant", "plantBig", "sofa", "sofaUp", "table", "roundTable",
    "whiteboard", "counter", "fridge", "coffee", "bookshelf", "tv", "arcade", "beanbag", "beanbagPink", "lamp",
    "pine", "tree", "bush", "window", "printer", "chairL", "chairR", "officeChairUp", "officeChair", "painting",
    "cabinet", "cabinetPlant", "waterCooler", "flowers", "rock", "bench", "hedge", "lampPost", "wallWindow",
    "poster", "clock", "coffeeTable", "vending", "pingpong", "trash", "stool", "lily", "cafeTable", "parasol",
    "redChair", "redChairUp", "redChairL", "redChairR",
    "workDesk", "reception", "roundSmall", "fishTank", "displayShelf", "blueSofa", "blueSofaSide", "loungeTable",
    "beanbagPurple", "bamboo", "terracottaPlant", "sideTablePlant", "sideTableMug", "monitor", "laptop", "deskPhone", "notebooks", "blueSofaBack", "blueArmchairBack", "koiPond",
] as const;
export type Obj = (typeof OBJS)[number];
const FLOOR_SET: ReadonlySet<string> = new Set(FLOORS);
const OBJ_SET: ReadonlySet<string> = new Set(OBJS);
export interface Area {
    geometry?: "edges";
    kind?: "work" | "meeting" | "garden" | "lounge" | "cafe" | "custom";
    walled?: boolean;
    name: string;
    x: number;
    y: number;
    w: number;
    h: number;
    /** Private areas connect everyone inside them regardless of distance. */
    private: boolean;
    /** Meeting areas open the full-screen meeting layout. */
    meeting?: boolean;
    /** Shown as a floating label on the map. */
    label?: boolean;
}
// Seats are walkable; standing still on one makes the avatar sit.
const BLOCKING: ReadonlySet<Obj> = new Set<Obj>([
    "loungeTableLarge", "loungeTableWide", "huddleTable", "compactReception",
    "standingDesk", "dualMonitorDesk", "glassMeetingTable", "acousticPanel", "lowPartition", "planterDivider", "gardenPicnicTable", "fountain", "firepit", "bikeRack", "lockerBank", "serverRack", "shoeRack", "kitchenIsland", "waterStation", "rollingCart", "wallSign", "woodFence", "hedgeDivider", "taskLamp", "sculpture",
    "conferenceTable",
    "gardenFlowers", "gardenLavender", "gardenFern", "gardenShrub", "gardenLamp", "gardenBirdbath", "gardenTable", "gardenPot",
    "oakCoffeeRect",
    "flowerPink", "flowerBlue", "trailingShelf", "snakePlant", "monstera", "oakSideTable", "recycleStation", "snackVending", "landscapePoster", "airConditioner", "coatRack", "firstAid", "magazineRack",
    "furnishedDesk", "chartEasel", "studyShelf", "filingLaptop", "pantryUnit", "meetingRound",
    "desk", "deskMonitor", "plant", "plantBig", "table", "roundTable", "whiteboard",
    "counter", "fridge", "coffee", "bookshelf", "tv", "arcade", "lamp", "pine", "tree", "bush", "window", "printer",
    "painting", "cabinet", "cabinetPlant", "waterCooler", "rock", "hedge", "lampPost", "wallWindow",
    "poster", "clock", "coffeeTable", "vending", "pingpong", "trash", "cafeTable", "parasol",
    "workDesk", "reception", "roundSmall", "fishTank", "displayShelf", "loungeTable",
    "bamboo", "terracottaPlant", "sideTablePlant", "sideTableMug", "monitor", "laptop", "deskPhone", "notebooks", "koiPond",
]);
export type SeatDir = "up" | "down" | "left" | "right" | "any";
export interface Seat {
    /** Direction the sitter faces ("any" keeps the avatar's own facing). */
    dir: SeatDir;
}
export const SEATS: Partial<Record<Obj, Seat>> = {
    parkBench: { dir: "down" }, leatherArmchair: { dir: "down" },
    gardenChairSouth: { dir: "down" }, gardenChairNorth: { dir: "up" }, gardenChairWest: { dir: "left" }, gardenChairEast: { dir: "right" },
    gardenBenchSouth: { dir: "down" }, gardenBenchNorth: { dir: "up" }, gardenBenchWest: { dir: "left" }, gardenBenchEast: { dir: "right" },
    chair: { dir: "down" },
    chairUp: { dir: "up" },
    chairL: { dir: "left" },
    chairR: { dir: "right" },
    officeChair: { dir: "down" },
    officeChairUp: { dir: "up" },
    redChair: { dir: "down" },
    redChairUp: { dir: "up" },
    redChairL: { dir: "left" },
    redChairR: { dir: "right" },
    blueSofa: { dir: "down" },
    blueSofaSide: { dir: "right" },
    blueSofaLeft: { dir: "left" },
    cognacSofaLeft: { dir: "left" },
    cognacSofaRight: { dir: "right" },
    officeChairL: { dir: "left" },
    officeChairR: { dir: "right" },
    sofa: { dir: "down" },
    sofaUp: { dir: "up" },
    bench: { dir: "down" },
    stool: { dir: "any" },
    beanbag: { dir: "down" },
    beanbagPink: { dir: "down" },
    beanbagPurple: { dir: "down" },
    blueSofaBack: { dir: "up" },
    blueArmchairBack: { dir: "up" },
};
export function seatAt(x: number, y: number): Seat | null {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H)
        return null;
    const o = objects[y][x];
    return (o && SEATS[o]) ?? null;
}
/** Objects that cover more than one tile, as [width, height] from the top-left tile. */
export const FOOTPRINT: Partial<Record<Obj, [
    number,
    number
]>> = { huddleTable: [2, 2], compactReception: [3, 1], loungeTableLarge: [3, 2], loungeTableWide: [4, 2], standingDesk: [3, 1], dualMonitorDesk: [3, 1], glassMeetingTable: [3, 2], acousticPanel: [2, 1], lowPartition: [2, 1], planterDivider: [2, 1], gardenPicnicTable: [3, 2], parkBench: [2, 1], pergola: [3, 3], fountain: [3, 3], firepit: [2, 2], bikeRack: [2, 1], lockerBank: [2, 1], shoeRack: [2, 1], kitchenIsland: [3, 2], wallSign: [2, 1], woodFence: [2, 1], hedgeDivider: [2, 1], conferenceTable: [3, 2], tv: [2, 1], whiteboard: [2, 1], painting: [2, 1], sofa: [3, 1], sofaUp: [3, 1], blueSofa: [3, 1], blueSofaBack: [3, 1], wallWindow: [4, 1], gardenBenchSouth: [2, 1], gardenBenchNorth: [2, 1], gardenBenchWest: [1, 2], gardenBenchEast: [1, 2], blueSofaLeft: [1, 3], cognacSofaLeft: [1, 3], cognacSofaRight: [1, 3], oakCoffeeRect: [2, 1], blueSofaSide: [1, 3], coffee: [2, 1], flowerPink: [2, 1], flowerBlue: [2, 1], trailingShelf: [2, 1], recycleStation: [2, 1], airConditioner: [2, 1], koiPond: [4, 4], furnishedDesk: [3, 1], studyShelf: [2, 1], pantryUnit: [3, 1], roundTable: [2, 2], pingpong: [2, 1], workDesk: [3, 1], reception: [4, 2], displayShelf: [2, 1], fishTank: [2, 2], roundSmall: [1, 1], loungeTable: [2, 1] };
/** Objects that hang on a wall tile instead of standing on the floor. */
export const WALL_DECOR: ReadonlySet<Obj> = new Set<Obj>(["painting", "poster", "clock", "wallWindow", "landscapePoster", "airConditioner", "firstAid"]);
/** Objects that only go on water. */
export const WATER_ONLY: ReadonlySet<Obj> = new Set<Obj>(["lily"]);
export const floor: Floor[][] = Array.from({ length: MAP_H }, () => Array.from({ length: MAP_W }, () => "grass" as Floor));
export const objects: (Obj | null)[][] = Array.from({ length: MAP_H }, () => Array.from({ length: MAP_W }, () => null));
export const areas: Area[] = [];
// ── building-local helpers ──
function setF(x: number, y: number, f: Floor) {
    floor[y + OY][x + OX] = f;
}
function fill(x0: number, y0: number, x1: number, y1: number, f: Floor) {
    for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++)
            setF(x, y, f);
}
function walls(x0: number, y0: number, x1: number, y1: number) {
    for (let x = x0; x <= x1; x++) {
        setF(x, y0, "wall");
        setF(x, y1, "wall");
    }
    for (let y = y0; y <= y1; y++) {
        setF(x0, y, "wall");
        setF(x1, y, "wall");
    }
}
function room(x0: number, y0: number, x1: number, y1: number, inside: Floor, doors: [
    number,
    number
][], doorFloor: Floor = inside) {
    fill(x0 + 1, y0 + 1, x1 - 1, y1 - 1, inside);
    walls(x0, y0, x1, y1);
    for (const [x, y] of doors)
        setF(x, y, doorFloor);
}
function put(x: number, y: number, o: Obj) {
    objects[y + OY][x + OX] = o;
}
function area(a: Area) {
    areas.push({ ...a, kind: a.kind ?? (a.meeting ? "meeting" : a.name === "Koi Pond" ? "garden" : a.name === "Team" || a.name.startsWith("Focus") ? "work" : "lounge"), walled: a.walled ?? (a.name.startsWith("Focus") || a.name.endsWith("Huddle") || a.name === "Lobby" || a.name === "Media Room"), x: a.x + OX, y: a.y + OY });
}
/** Places the complete footprint so collisions agree with the artwork. */
function furnish(x: number, y: number, o: Obj) {
    const [w, h] = FOOTPRINT[o] ?? [1, 1];
    for (let dy = 0; dy < h; dy++)
        for (let dx = 0; dx < w; dx++)
            put(x + dx, y + dy, o);
}
const inMap = (x: number, y: number) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
function build() {
    buildDefaultOffice({ fill, room, put, area, furnish });
}
build();
migrateLegacyWalls(floor, objects, areas, WALL_DECOR, undefined, BLOCKING);
// ───────── Live edits (build mode) ─────────
/** Tiles touched by a change, or "all" after a reset / area change that needs a full redraw. */
export type MapChange = {
    tiles: [
        number,
        number
    ][];
    areas: boolean;
    all: boolean;
};
const listeners = new Set<(c: MapChange) => void>();
export function onMapChange(fn: (c: MapChange) => void) {
    listeners.add(fn);
    return () => {
        listeners.delete(fn);
    };
}
/** Restores the default office (before any build-mode edits). */
let compactedShelves=false;
export const needsCanonicalSnapshot=()=>compactedShelves;
function resetRawMap() {
    compactedShelves=false;
    for (const row of floor)
        row.fill("grass");
    for (const row of objects)
        row.fill(null);
    areas.length = 0;
    wallEdges.clear();
    build();
}
export function resetMap() { resetRawMap(); migrateLegacyWalls(floor, objects, areas, WALL_DECOR, undefined, BLOCKING); }
export const isFloor = (f: unknown): f is Floor => typeof f === "string" && FLOOR_SET.has(f);
export const isObj = (o: unknown): o is Obj => typeof o === "string" && OBJ_SET.has(o);
/** Applies edits to the live map and notifies listeners. Unknown ids are ignored. */
export function applyOps(ops: MapOp[]) {
    const change: MapChange = { tiles: [], areas: false, all: false };
    let rawReplay = false;
    let legacyAreas: Area[] = [];
    const edgeReplay: Extract<MapOp, {
        k: 'wall';
    }>[] = [];
    for (const op of ops) {
        switch (op.k) {
            case "migrationPatch": break;
            case "reset":
                resetRawMap();
                legacyAreas = areas.map(a => ({ ...a }));
                rawReplay = true;
                edgeReplay.length = 0;
                change.all = true;
                change.areas = true;
                break;
            case "mapVersion":
                if (op.version !== 2)
                    break;
                for (const row of floor)
                    row.fill('grass');
                for (const row of objects)
                    row.fill(null);
                areas.length = 0;
                wallEdges.clear();
                edgeReplay.length = 0;
                rawReplay = false;
                change.all = true;
                change.areas = true;
                break;
            case "obj":
                if (!inMap(op.x, op.y) || (op.o !== null && !isObj(op.o)))
                    break;
                if (objects[op.y][op.x] === op.o)
                    break;
                objects[op.y][op.x] = op.o;
                change.tiles.push([op.x, op.y]);
                break;
            case "floor":
                if (!inMap(op.x, op.y) || !isFloor(op.f))
                    break;
                if (op.f === 'wall' && !rawReplay)
                    break;
                if (floor[op.y][op.x] === op.f)
                    break;
                floor[op.y][op.x] = op.f;
                change.tiles.push([op.x, op.y]);
                break;
            case "wall":
                if ((op.axis !== 'h' && op.axis !== 'v') || !Number.isInteger(op.x) || !Number.isInteger(op.y) || op.x < 0 || op.y < 0 || op.x > (op.axis === 'h' ? MAP_W - 1 : MAP_W) || op.y > (op.axis === 'v' ? MAP_H - 1 : MAP_H) || !['wall', 'window', 'door', null].includes(op.w))
                    break;
                edgeReplay.push(op);
                break;
            case "area": {
                const i = areas.findIndex((a) => a.name === op.area.name);
                if (i >= 0) {
                    const before = areas[i], after = op.area;
                    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
                    if ([...keys].every(k => (before as unknown as Record<string, unknown>)[k] === (after as unknown as Record<string, unknown>)[k]))
                        break;
                }
                if (i >= 0)
                    areas.splice(i, 1);
                areas.push({ ...op.area });
                change.areas = true;
                break;
            }
            case "areaDel": {
                const i = areas.findIndex((a) => a.name === op.name);
                if (i >= 0)
                    areas.splice(i, 1);
                change.areas = true;
                break;
            }
        }
    }
    if (rawReplay)
        migrateLegacyWalls(floor, objects, areas, WALL_DECOR, [...legacyAreas, ...areas.filter(a => a.geometry !== 'edges')], BLOCKING);
    if(change.all){
        // Saved offices used 3x2 display shelves. Compact shelves occupy 2x1;
        // release the old cells rather than leaving invisible blocked floor.
        for(let y=0;y<MAP_H-1;y++)for(let x=0;x<MAP_W-2;x++){
            if(![0,1].every(dy=>[0,1,2].every(dx=>objects[y+dy][x+dx]==='displayShelf')))continue;
            compactedShelves=true;
            objects[y][x+2]=null;
            for(let dx=0;dx<3;dx++)objects[y+1][x+dx]=null;
        }
    }
    for (const op of edgeReplay) {
        const old = edgeAt(op.axis, op.x, op.y);
        if ((old?.kind ?? null) === op.w && (old?.decor ?? null) === (op.decor ?? null))
            continue;
        setWall(op.axis, op.x, op.y, op.w, op.decor);
        change.tiles.push([Math.min(op.x, MAP_W - 1), Math.min(op.y, MAP_H - 1)]);
    }
    if (change.tiles.length || change.areas || change.all)
        for (const fn of listeners)
            fn(change);
}
/** The op that would undo `op` given the current map (call before applying it). */
export function inverseOf(op: MapOp): MapOp | null {
    switch (op.k) {
        case "migrationPatch": return null;
        case "mapVersion": return null;
        case "wall": {
            const edge = edgeAt(op.axis, op.x, op.y);
            return { k: 'wall', axis: op.axis, x: op.x, y: op.y, w: edge?.kind ?? null, decor: edge?.decor ?? null };
        }
        case "obj":
            return inMap(op.x, op.y) ? { k: "obj", x: op.x, y: op.y, o: objects[op.y][op.x] } : null;
        case "floor":
            return inMap(op.x, op.y) ? { k: "floor", x: op.x, y: op.y, f: floor[op.y][op.x] } : null;
        case "area": {
            const prev = areas.find((a) => a.name === op.area.name);
            return prev ? { k: "area", area: { ...prev } } : { k: "areaDel", name: op.area.name };
        }
        case "areaDel": {
            const prev = areas.find((a) => a.name === op.name);
            return prev ? { k: "area", area: { ...prev } } : null;
        }
        case "reset":
            return null;
    }
}
/** Complete v2 state for the first edit of a legacy office; subsequent edits stay incremental. */
export function canonicalSnapshot(): MapOp[] {
    const ops: MapOp[] = [{ k: 'reset' }, { k: 'mapVersion', version: 2 }];
    for (let y = 0; y < MAP_H; y++)
        for (let x = 0; x < MAP_W; x++) {
            ops.push({ k: 'floor', x, y, f: floor[y][x] });
            if (objects[y][x])
                ops.push({ k: 'obj', x, y, o: objects[y][x] });
        }
    for (const area of areas)
        ops.push({ k: 'area', area: { ...area } });
    for (const edge of wallEdges.values())
        ops.push({ k: 'wall', axis: edge.axis, x: edge.x, y: edge.y, w: edge.kind, decor: edge.decor ?? null });
    return ops;
}
/** Top-left tile of the multi-tile object covering (x,y), if any. */
export function objectOrigin(x: number, y: number): [
    number,
    number
] | null {
    if (!inMap(x, y))
        return null;
    const o = objects[y][x];
    if (!o)
        return null;
    const fp = FOOTPRINT[o];
    if (!fp)
        return [x, y];
    let ox = x, oy = y;
    while (ox > 0 && objects[y][ox - 1] === o)
        ox--;
    while (oy > 0 && objects[oy - 1][x] === o)
        oy--;
    return [ox + Math.floor((x - ox) / fp[0]) * fp[0], oy + Math.floor((y - oy) / fp[1]) * fp[1]];
}
export const SPAWN = { x: OX + 16, y: OY + 30 };
export function isBlocked(x: number, y: number): boolean {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H)
        return true;
    const f = floor[y][x];
    if (f === "water")
        return true;
    const o = objects[y][x];
    return o !== null && BLOCKING.has(o);
}
let deskNameResolver: ((x: number, y: number) => string | null) | null = null;
export function setDeskNameResolver(fn: (x: number, y: number) => string | null) {
    deskNameResolver = fn;
}
export function areaAt(x: number, y: number): Area | null {
    const a = areas.filter(a => x >= a.x && x < a.x + a.w && y >= a.y && y < a.y + a.h).sort((a, b) => a.w * a.h - b.w * b.h)[0];
    if (!a)
        return null;
    const custom = deskNameResolver?.(x, y);
    return custom ? { ...a, name: custom } : a;
}
export const meetingRooms = () => areas.filter((a) => a.meeting);
/** Walkable tile at the centre of an area (used to walk into a room). */
export function areaCenter(a: Area): [
    number,
    number
] | null {
    const cx = Math.floor(a.x + a.w / 2);
    const cy = Math.floor(a.y + a.h / 2);
    for (let r = 0; r < Math.max(a.w, a.h); r++) {
        for (let dy = -r; dy <= r; dy++) {
            for (let dx = -r; dx <= r; dx++) {
                const x = cx + dx;
                const y = cy + dy;
                if (x >= a.x && x < a.x + a.w && y >= a.y && y < a.y + a.h && !isBlocked(x, y))
                    return [x, y];
            }
        }
    }
    return null;
}
/** BFS path from (sx,sy) to (tx,ty); returns steps excluding the start, or null. */
export function findPath(sx: number, sy: number, tx: number, ty: number): [
    number,
    number
][] | null {
    if (isBlocked(tx, ty))
        return null;
    const key = (x: number, y: number) => y * MAP_W + x;
    const prev = new Map<number, number>();
    const queue: number[] = [key(sx, sy)];
    let head = 0;
    prev.set(key(sx, sy), -1);
    const target = key(tx, ty);
    while (head < queue.length) {
        const cur = queue[head++];
        if (cur === target)
            break;
        const cx = cur % MAP_W;
        const cy = Math.floor(cur / MAP_W);
        for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
            const nx = cx + dx;
            const ny = cy + dy;
            const k = key(nx, ny);
            if (!prev.has(k) && !isBlocked(nx, ny) && canCross(cx, cy, nx, ny)) {
                prev.set(k, cur);
                queue.push(k);
            }
        }
    }
    if (!prev.has(target))
        return null;
    const out: [
        number,
        number
    ][] = [];
    for (let k = target; k !== key(sx, sy); k = prev.get(k)!)
        out.push([k % MAP_W, Math.floor(k / MAP_W)]);
    return out.reverse();
}
/** Nearest walkable tile next to (x,y), used for "walk to person". */
export function walkableNeighbor(x: number, y: number): [
    number,
    number
] | null {
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
        if (!isBlocked(x + dx, y + dy))
            return [x + dx, y + dy];
    }
    return null;
}
