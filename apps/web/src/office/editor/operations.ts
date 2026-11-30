"use client";
// Build-mode edit builders: each returns the MapOps for one user action.
import type { MapOp } from "../../shared/protocol";
import { getDoorApproaches } from "../world/doors";
import { FOOTPRINT, MAP_H, MAP_W, WALL_DECOR, WATER_ONLY, areas, floor, objectOrigin, objects, type Area, type Floor, type Obj, } from "../world/map";
import { edgeAt, nearestEdge, tileEdges, wallEdges, wallKey, type WallAxis, type WallEdge, type WallKind } from "../world/walls";
const inMap = (x: number, y: number) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
export interface ObjectSelection {
    x: number;
    y: number;
    o: Obj;
    w: number;
    h: number;
    edge?: {
        axis: WallAxis;
        x: number;
        y: number;
    };
}
export function selectionAt(x: number, y: number): ObjectSelection | null {
    if (!inMap(x, y))
        return null;
    if (!objects[y][x]) {
        const e = nearestEdge(x, y);
        if (e && (e.decor || e.kind === 'window'))
            return { x, y, o: (e.decor ?? 'wallWindow') as Obj, w: 1, h: 1, edge: { axis: e.axis, x: e.x, y: e.y } };
        return null;
    }
    const o = objects[y][x]!;
    if (o === 'wallWindow' || o === 'table' || o === 'painting') {
        let left = x, top = y;
        while (left > 0 && objects[y][left - 1] === o)
            left--;
        if (o === 'table')
            while (top > 0 && objects[top - 1][left] === o)
                top--;
        let w = 1, h = 1;
        while (objects[top]?.[left + w] === o)
            w++;
        if (o === 'table')
            while (objects[top + h]?.slice(left, left + w).every(v => v === o))
                h++;
        return { x: left, y: top, o, w, h };
    }
    const [ox, oy] = objectOrigin(x, y)!, [w, h] = FOOTPRINT[o] ?? [1, 1];
    return { x: ox, y: oy, o, w, h };
}
export function selectionCells(s: ObjectSelection) {
    return Array.from({ length: s.w * s.h }, (_, i) => [s.x + i % s.w, s.y + Math.floor(i / s.w)] as [
        number,
        number
    ]);
}
export const selectionExists = (s: ObjectSelection) => {
    if (s.edge) {
        const edge = edgeAt(s.edge.axis, s.edge.x, s.edge.y);
        return s.o === 'wallWindow' || s.o === 'window' ? edge?.kind === 'window' : edge?.decor === s.o;
    }
    return selectionCells(s).every(([x, y]) => objects[y]?.[x] === s.o);
};
export function deleteSelectionOps(s: ObjectSelection): MapOp[] {
    if (s.edge) {
        if (!selectionExists(s))
            return [];
        const edge = edgeAt(s.edge.axis, s.edge.x, s.edge.y);
        return edge ? [{ k: 'wall', axis: edge.axis, x: edge.x, y: edge.y, w: edge.kind === 'window' ? 'wall' : edge.kind, decor: null }] : [];
    }
    return selectionExists(s) ? selectionCells(s).map(([x, y]) => ({ k: 'obj', x, y, o: null })) : [];
}
export function moveError(s: ObjectSelection, x: number, y: number, o = s.o): string | null {
    if (!selectionExists(s))
        return 'Aset sudah berubah. Pilih kembali asetnya.';
    const dims = o === s.o ? [s.w, s.h] as [
        number,
        number
    ] : FOOTPRINT[o] ?? [1, 1];
    return placeError(o, x, y, new Set(selectionCells(s).map(p => p.join(','))), dims);
}
export function moveOps(s: ObjectSelection, x: number, y: number, o = s.o): MapOp[] | null {
    if (moveError(s, x, y, o))
        return null;
    const [w, h] = o === s.o ? [s.w, s.h] : FOOTPRINT[o] ?? [1, 1];
    if (WALL_DECOR.has(o) || o === 'window')
        return dedupe([...deleteSelectionOps(s), ...wallDecorOps(o, x, y, [w, h])]);
    const ops = deleteSelectionOps(s);
    for (let dy = 0; dy < h; dy++)
        for (let dx = 0; dx < w; dx++)
            ops.push({ k: 'obj', x: x + dx, y: y + dy, o });
    return dedupe(ops);
}
/** Palette groups shown in the build panel. */
export const OBJECT_GROUPS: {
    name: string;
    items: Obj[];
}[] = [
    { name: "Lounge collection", items: ["loungeTableLarge", "loungeTableWide", "blueSofa", "blueSofaBack", "blueSofaSide", "beanbag"] },
    { name: "Shared workspaces", items: ["huddleTable", "compactReception"] },
    { name: "New 3D collection", items: ["standingDesk", "dualMonitorDesk", "glassMeetingTable", "leatherArmchair", "acousticPanel", "lowPartition", "planterDivider", "gardenPicnicTable", "parkBench", "pergola", "fountain", "firepit", "bikeRack", "lockerBank", "serverRack", "shoeRack", "kitchenIsland", "waterStation", "rollingCart", "wallSign", "woodFence", "hedgeDivider", "taskLamp", "sculpture"] },
    { name: "Conference furniture", items: ["conferenceTable", "redChair", "redChairUp", "redChairL", "redChairR"] },
    { name: "Garden furniture", items: ["gardenChairSouth", "gardenChairNorth", "gardenChairWest", "gardenChairEast", "gardenBenchSouth", "gardenBenchNorth", "gardenBenchWest", "gardenBenchEast", "gardenFlowers", "gardenLavender", "gardenFern", "gardenShrub", "gardenLamp", "gardenBirdbath", "gardenTable", "gardenPot"] },
    { name: "Garden & office details", items: ["flowerPink", "flowerBlue", "trailingShelf", "snakePlant", "monstera", "oakSideTable", "recycleStation", "snackVending", "landscapePoster", "airConditioner", "coatRack", "firstAid", "magazineRack"] },
    { name: "Desks & meeting furniture", items: ["workDesk", "furnishedDesk", "roundSmall", "meetingRound", "chartEasel", "whiteboard", "studyShelf", "filingLaptop", "pantryUnit"] },
    { name: "New furniture & accessories", items: ["beanbagPurple", "bamboo", "terracottaPlant", "sideTablePlant", "sideTableMug", "monitor", "laptop", "deskPhone", "notebooks", "blueSofaBack", "blueArmchairBack", "koiPond", "loungeTable", "roundSmall"] },
    { name: "Work", items: ["workDesk", "reception", "displayShelf", "deskMonitor", "desk", "officeChairUp", "officeChair", "whiteboard", "printer", "cabinet", "cabinetPlant", "bookshelf", "tv", "table", "roundTable"] },
    { name: "Seating", items: ["chair", "chairUp", "chairL", "chairR", "sofa", "sofaUp", "blueSofa", "blueSofaSide", "blueSofaLeft", "cognacSofaLeft", "cognacSofaRight", "officeChairL", "officeChairR", "bench", "stool", "beanbag", "beanbagPink"] },
    { name: "Hangout & pantry", items: ["oakCoffeeRect", "coffeeTable", "cafeTable", "parasol", "counter", "coffee", "fridge", "vending", "waterCooler", "arcade", "pingpong", "lamp", "trash"] },
    { name: "Decor", items: ["plant", "plantBig", "flowers", "painting", "poster", "clock", "wallWindow", "fishTank", "rock"] },
    { name: "Outdoor", items: ["tree", "pine", "bush", "hedge", "lampPost", "lily"] },
];
export const OBJECT_LABEL: Partial<Record<Obj, string>> = {
    loungeTableLarge: "Large lounge table", loungeTableWide: "Wide lounge table",
    huddleTable: "Four-person meeting table", compactReception: "Compact reception desk",
    redChair: "Conference chair ↓", redChairUp: "Conference chair ↑", redChairL: "Conference chair ←", redChairR: "Conference chair →",
    standingDesk: "Standing desk", dualMonitorDesk: "Dual monitor desk", glassMeetingTable: "Glass meeting table", leatherArmchair: "Leather armchair", acousticPanel: "Acoustic panel", lowPartition: "Low divider", planterDivider: "Planter divider", gardenPicnicTable: "Picnic table", parkBench: "Park bench", pergola: "Garden pergola", fountain: "Tiered fountain", firepit: "Fire pit", bikeRack: "Bicycle rack", lockerBank: "Locker bank", serverRack: "Server rack", shoeRack: "Shoe rack", kitchenIsland: "Kitchen island", waterStation: "Water station", rollingCart: "Rolling cart", wallSign: "Area sign", woodFence: "Wood fence", hedgeDivider: "Hedge divider", taskLamp: "Task lamp", sculpture: "Garden sculpture",
    conferenceTable: "White conference table",
    gardenChairSouth: "Garden chair · south", gardenChairNorth: "Garden chair · north", gardenChairWest: "Garden chair · west", gardenChairEast: "Garden chair · east", gardenBenchSouth: "Garden bench · south", gardenBenchNorth: "Garden bench · north", gardenBenchWest: "Garden bench · west", gardenBenchEast: "Garden bench · east", gardenFlowers: "White flower planter", gardenLavender: "Lavender planter", gardenFern: "Garden fern", gardenShrub: "Low garden shrub", gardenLamp: "Garden bollard lamp", gardenBirdbath: "Stone birdbath", gardenTable: "Garden tea table", gardenPot: "Flowering terracotta pot",
    blueSofaLeft: "Blue sofa · facing left", cognacSofaLeft: "Cognac sofa · facing left", cognacSofaRight: "Cognac sofa · facing right",
    officeChairL: "Office chair · facing left", officeChairR: "Office chair · facing right", oakCoffeeRect: "Oak coffee table",
    flowerPink: "Flower Pink", flowerBlue: "Flower Blue", trailingShelf: "Trailing Shelf", snakePlant: "Snake Plant", monstera: "Monstera", oakSideTable: "Oak Side Table", recycleStation: "Recycle Station", snackVending: "Snack Vending", landscapePoster: "Landscape Poster", airConditioner: "Air Conditioner", coatRack: "Coat Rack", firstAid: "First Aid", magazineRack: "Magazine Rack",
    furnishedDesk: "White desk + computer", chartEasel: "Chart easel", studyShelf: "Bookcase + snake plant", filingLaptop: "Filing cabinet + laptop", pantryUnit: "Espresso pantry", meetingRound: "Round meeting table",
    beanbagPurple: "Upholstered ottoman", bamboo: "Potted bamboo", terracottaPlant: "Terracotta plant", sideTablePlant: "Side table + plant", sideTableMug: "Side table + mug", deskPhone: "Desk phone", blueSofaBack: "Blue sofa (back)", blueArmchairBack: "Blue armchair (back)", koiPond: "Koi pond",
    workDesk: "White work desk", reception: "Reception desk", displayShelf: "Display shelves", loungeTable: "Lounge coffee table",
    roundSmall: "Huddle table", fishTank: "Fish tank", blueSofa: "Blue sofa", blueSofaSide: "Blue sofa (side)",
    deskMonitor: "Desk + monitor", desk: "Desk", officeChairUp: "Office chair ↑", officeChair: "Office chair ↓",
    cabinetPlant: "Cabinet + plant", roundTable: "Round table", chair: "Chair ↓", chairUp: "Chair ↑", chairL: "Chair ←",
    chairR: "Chair →", sofa: "Sofa ↓", sofaUp: "Sofa ↑", beanbag: "Upholstered ottoman", beanbagPink: "Upholstered ottoman",
    coffeeTable: "Coffee table", cafeTable: "Café table", parasol: "Parasol table", coffee: "Coffee machine",
    vending: "Vending machine", waterCooler: "Water cooler", pingpong: "Ping-pong", plantBig: "Big plant",
    wallWindow: "Window (wall)", painting: "Painting (wall)", poster: "Poster (wall)", clock: "Clock (wall)",
    pine: "Pine", lampPost: "Lamp post", lily: "Lily pad (water)", tv: "TV", lamp: "Floor lamp",
};
export const labelOf = (o: Obj) => OBJECT_LABEL[o] ?? o.charAt(0).toUpperCase() + o.slice(1);
export const FLOOR_LABEL: Record<Floor, string> = {
    stripe: "Striped carpet", huddle: "Huddle carpet", diamond: "Diamond rug",
    grass: "Grass", path: "Stone path", wall: "Wall", hall: "Light wood", lavender: "Purple carpet", slate: "Grey chevron",
    rug: "Grey rug", kitchen: "Kitchen tile", game: "Dark tile", wood: "Parquet", carpet: "Teal carpet",
    marble: "Marble", deck: "Deck", water: "Water", rugWarm: "Warm rug", rugBlue: "Blue rug",
};
const ROTATIONS: Obj[][] = [
    ["gardenChairSouth", "gardenChairEast", "gardenChairNorth", "gardenChairWest"],
    ["gardenBenchSouth", "gardenBenchEast", "gardenBenchNorth", "gardenBenchWest"],
    ["chair", "chairR", "chairUp", "chairL"],
    ["officeChair", "officeChairR", "officeChairUp", "officeChairL"],
    ["sofa", "cognacSofaRight", "sofaUp", "cognacSofaLeft"],
    ["blueSofa", "blueSofaSide", "blueSofaBack", "blueSofaLeft"],
    ["redChair", "redChairR", "redChairUp", "redChairL"],
    ["beanbag", "beanbagPink"],
    ["plant", "plantBig"],
    ["tree", "pine"],
    ["cabinet", "cabinetPlant"],
    ["desk", "deskMonitor"],
];
/** Next variant/orientation of an object (R key). */
export function rotateObj(o: Obj): Obj {
    for (const g of ROTATIONS) {
        const i = g.indexOf(o);
        if (i >= 0)
            return g[(i + 1) % g.length];
    }
    return o;
}
/** Ops that clear the whole object (all footprint tiles) covering (x,y). */
function clearAt(x: number, y: number, out: MapOp[]) {
    if (!objects[y]?.[x])
        return;
    const s = selectionAt(x, y);
    if (s)
        out.push(...deleteSelectionOps(s));
}
/** Why `o` can't go at (x,y), or null when it fits. */
export function placeError(o: Obj, x: number, y: number, ignore = new Set<string>(), dims?: [
    number,
    number
]): string | null {
    const [w, h] = dims ?? FOOTPRINT[o] ?? [1, 1];
    if (WALL_DECOR.has(o) || o === 'window')
        return wallDecorError(o, x, y, [w, h]);
    for (let yy = y; yy < y + h; yy++)
        for (let xx = x; xx < x + w; xx++) {
            if (xx > x && edgeAt('v', xx, yy) || yy > y && edgeAt('h', xx, yy))
                return 'Aset tidak boleh melewati tembok atau bukaan pintu';
        }
    for (let dy = 0; dy < h; dy++)
        for (let dx = 0; dx < w; dx++) {
            const tx = x + dx, ty = y + dy;
            if (!inMap(tx, ty))
                return "Outside the map";
            const f = floor[ty][tx];
            if (WALL_DECOR.has(o)) {
                if (f !== "wall")
                    return "Wall decor goes on a wall";
            }
            else if (WATER_ONLY.has(o)) {
                if (f !== "water")
                    return "Lily pads go on water";
            }
            else if (f === "wall" && o !== 'tv')
                return "Can't place on a wall";
            else if (f === "water")
                return "Can't place on water";
            if (!WALL_DECOR.has(o) && getDoorApproaches().has(`${tx},${ty}`))
                return 'Bukaan pintu dan akses masuk harus tetap kosong';
            if (objects[ty][tx] && !ignore.has(`${tx},${ty}`))
                return 'Tempat ini sudah terisi. Gunakan Pindah untuk memilih aset yang ada.';
        }
    return null;
}
export function placeOps(o: Obj, x: number, y: number, dims?: [
    number,
    number
]): MapOp[] | null {
    if (placeError(o, x, y, new Set(), dims))
        return null;
    if (WALL_DECOR.has(o) || o === 'window')
        return wallDecorOps(o, x, y, dims);
    const [w, h] = dims ?? FOOTPRINT[o] ?? [1, 1];
    const ops: MapOp[] = [];
    for (let dy = 0; dy < h; dy++)
        for (let dx = 0; dx < w; dx++)
            clearAt(x + dx, y + dy, ops);
    for (let dy = 0; dy < h; dy++)
        for (let dx = 0; dx < w; dx++)
            ops.push({ k: "obj", x: x + dx, y: y + dy, o });
    return dedupe(ops);
}
const norm = (x0: number, y0: number, x1: number, y1: number) => [Math.max(0, Math.min(x0, x1)), Math.max(0, Math.min(y0, y1)), Math.min(MAP_W - 1, Math.max(x0, x1)), Math.min(MAP_H - 1, Math.max(y0, y1))] as const;
export function eraseOps(ax: number, ay: number, bx: number, by: number): MapOp[] {
    const [x0, y0, x1, y1] = norm(ax, ay, bx, by);
    const ops: MapOp[] = [];
    for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
            const selected = selectionAt(x, y);
            if (selected)
                ops.push(...deleteSelectionOps(selected));
        }
    return dedupe(ops);
}
export function floorOps(f: Floor, ax: number, ay: number, bx: number, by: number): MapOp[] {
    const [x0, y0, x1, y1] = norm(ax, ay, bx, by);
    if (f === 'wall')
        return wallLineOps({ axis: 'h', x: x0, y: y0 }, { x: x1, y: y0 }, 'wall') ?? [];
    const ops: MapOp[] = [];
    for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
            const o = objects[y][x];
            // Keep objects only where they still fit on the new floor.
            if (o) {
                const fits = WATER_ONLY.has(o) ? f === "water" : f !== "water";
                if (!fits)
                    clearAt(x, y, ops);
            }
            ops.push({ k: "floor", x, y, f });
        }
    }
    return dedupe(ops);
}
function uniqueName(base: string) {
    const name = base.trim() || "New Room";
    if (!areas.some((a) => a.name === name))
        return name;
    for (let i = 2;; i++)
        if (!areas.some((a) => a.name === `${name} ${i}`))
            return `${name} ${i}`;
}
/** A walled room over the dragged rectangle with a door in the bottom wall, plus its named area. */
export function roomOps(ax: number, ay: number, bx: number, by: number, opts: {
    name: string;
    floor: Floor;
    private: boolean;
    meeting: boolean;
    kind?: Area['kind'];
    walled?: boolean;
}): MapOp[] | null {
    const [x0, y0, x1, y1] = norm(ax, ay, bx, by);
    if (opts.walled === false) {
        if (x1 - x0 < 1 || y1 - y0 < 1 || areas.some(a => x0 < a.x + a.w && x1 >= a.x && y0 < a.y + a.h && y1 >= a.y))
            return null;
        for (let y = y0; y <= y1; y++)
            for (let x = x0; x <= x1; x++)
                if (floor[y][x] === 'wall')
                    return null;
        return [...floorOps(opts.floor, x0, y0, x1, y1), { k: 'area', area: { name: uniqueName(opts.name || 'New land'), x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, private: opts.private, meeting: opts.meeting, label: true, kind: opts.kind ?? 'custom', walled: false } }];
    }
    if (x1 - x0 < 2 || y1 - y0 < 2)
        return null;
    const ops = floorOps(opts.floor, x0, y0, x1, y1), mid = Math.floor((x0 + x1) / 2);
    const sides = [wallLineOps({ axis: 'h', x: x0, y: y0 }, { x: x1, y: y0 }, 'wall'), wallLineOps({ axis: 'h', x: x0, y: y1 + 1 }, { x: x1, y: y1 + 1 }, 'wall'), wallLineOps({ axis: 'v', x: x0, y: y0 }, { x: x0, y: y1 }, 'wall'), wallLineOps({ axis: 'v', x: x1 + 1, y: y0 }, { x: x1 + 1, y: y1 }, 'wall')];
    if (sides.some(side => !side))
        return null;
    for (const side of sides)
        ops.push(...side!);
    const doorway = wallLineOps({ axis: 'h', x: mid, y: y1 + 1 }, { x: x1 - x0 >= 5 ? mid + 1 : mid, y: y1 + 1 }, 'door');
    if (!doorway)
        return null;
    ops.push(...doorway);
    ops.push({ k: 'area', area: { name: uniqueName(opts.name), x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, private: opts.private, meeting: opts.meeting, label: true, kind: opts.kind ?? 'custom', walled: true, geometry: 'edges' } });
    return dedupe(ops);
}
const inside = (a: Area, x: number, y: number) => x >= a.x && x < a.x + a.w && y >= a.y && y < a.y + a.h;
/**
 * Removes a room: its area, the furniture inside, and its walls, except wall
 * tiles shared with a neighbouring room. The floor becomes light wood.
 */
export function demolishOps(name: string): MapOp[] {
    const a = areas.find((r) => r.name === name);
    if (!a)
        return [];
    const ops: MapOp[] = [];
    for (let y = a.y; y < a.y + a.h; y++)
        for (let x = a.x; x < a.x + a.w; x++) {
            if (objects[y]?.[x])
                clearAt(x, y, ops);
            ops.push({ k: 'floor', x, y, f: 'hall' });
        }
    for (const edge of wallEdges.values()) {
        const boundary = edge.axis === 'h' ? (edge.y === a.y || edge.y === a.y + a.h) && edge.x >= a.x && edge.x < a.x + a.w : (edge.x === a.x || edge.x === a.x + a.w) && edge.y >= a.y && edge.y < a.y + a.h;
        const shared = areas.some(other => other !== a && other.walled && (edge.axis === 'h' ? (edge.y === other.y || edge.y === other.y + other.h) && edge.x >= other.x && edge.x < other.x + other.w : (edge.x === other.x || edge.x === other.x + other.w) && edge.y >= other.y && edge.y < other.y + other.h));
        if (boundary && !shared)
            ops.push({ k: 'wall', axis: edge.axis, x: edge.x, y: edge.y, w: null });
    }
    ops.push({ k: 'areaDel', name });
    return dedupe(ops);
}
export function renameAreaOps(name: string, patch: Partial<Area>): MapOp[] {
    const a = areas.find((r) => r.name === name);
    if (!a)
        return [];
    const next = { ...a, ...patch };
    next.name = next.name.trim();
    if (!next.name || areas.some(other => other !== a && other.name === next.name))
        return [];
    const ops: MapOp[] = [];
    if (next.name !== a.name)
        ops.push({ k: "areaDel", name: a.name });
    ops.push({ k: "area", area: next });
    return ops;
}
/** Reconfigure an existing zone without replacing its furniture or other zones. */
export function configureAreaOps(name: string, patch: Partial<Area>, surface?: Floor): MapOp[] | null {
    const a = areas.find(r => r.name === name);
    if (!a)
        return null;
    const next = { ...a, ...patch };
    if (!next.name.trim() || areas.some(other => other !== a && other.name === next.name.trim()))
        return null;
    if (!Number.isInteger(next.x) || !Number.isInteger(next.y) || !Number.isInteger(next.w) || !Number.isInteger(next.h) || next.w < (a.walled === false ? 2 : 1) || next.h < (a.walled === false ? 2 : 1) || !inMap(next.x, next.y) || !inMap(next.x + next.w - 1, next.y + next.h - 1))
        return null;
    const resized = next.x !== a.x || next.y !== a.y || next.w !== a.w || next.h !== a.h;
    // Named zone bounds are independent of physical walls, which use the wall brush.
    const contains = (outer: Area, inner: Area) => inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.w <= outer.x + outer.w && inner.y + inner.h <= outer.y + outer.h;
    if (resized && areas.some(other => other !== a && next.x < other.x + other.w && next.x + next.w > other.x && next.y < other.y + other.h && next.y + next.h > other.y && !(contains(other, a) && contains(other, next)) && !(contains(a, other) && contains(next, other))))
        return null;
    const ops = surface ? floorOps(surface, next.x, next.y, next.x + next.w - 1, next.y + next.h - 1) : [];
    return [...ops, ...renameAreaOps(name, patch)];
}
/** Drops repeated ops on the same tile/key, keeping the last. */
function dedupe(ops: MapOp[]): MapOp[] {
    const seen = new Map<string, number>();
    ops.forEach((op, i) => {
        const k = op.k === "wall" ? `w${op.axis}${op.x},${op.y}` : op.k === "obj" ? `o${op.x},${op.y}` : op.k === "floor" ? `f${op.x},${op.y}` : `${op.k}${i}`;
        seen.set(k, i);
    });
    return ops.filter((op, i) => {
        const k = op.k === "wall" ? `w${op.axis}${op.x},${op.y}` : op.k === "obj" ? `o${op.x},${op.y}` : op.k === "floor" ? `f${op.x},${op.y}` : `${op.k}${i}`;
        return seen.get(k) === i;
    });
}
export type WallPaint = 'wall' | 'door' | 'window' | 'removeWall';
export function wallLineOps(start: {
    axis: WallAxis;
    x: number;
    y: number;
}, end: {
    x: number;
    y: number;
}, kind: WallPaint): MapOp[] | null {
    const h = start.axis === 'h', lo = Math.min(h ? start.x : start.y, h ? end.x : end.y), hi = Math.max(h ? start.x : start.y, h ? end.x : end.y), ops: MapOp[] = [];
    for (let n = lo; n <= hi; n++) {
        const x = h ? n : start.x, y = h ? start.y : n;
        if (x < 0 || y < 0 || x > (h ? MAP_W - 1 : MAP_W) || y > (h ? MAP_H - 1 : MAP_H))
            return null;
        const a = h ? objects[y - 1]?.[x] : objects[y]?.[x - 1], b = objects[y]?.[x];
        if (kind === 'door' && (a || b || h && (y === 0 || y === MAP_H) || !h && (x === 0 || x === MAP_W)))
            return null;
        if (kind !== 'removeWall' && a && b && a === b) {
            const p = objectOrigin(h ? x : x - 1, h ? y - 1 : y), q = objectOrigin(x, y);
            if (p && q && p[0] === q[0] && p[1] === q[1])
                return null;
        }
        ops.push({ k: 'wall', axis: start.axis, x, y, w: kind === 'removeWall' ? null : kind });
    }
    return ops;
}
function wallTargets(o: Obj, x: number, y: number, dims?: [
    number,
    number
]) {
    const first = tileEdges(x, y).find(e => e.kind !== 'door' && (o === 'wallWindow' || o === 'window' || e.kind === 'wall'));
    if (!first)
        return [];
    const count = (dims ?? FOOTPRINT[o] ?? [1, 1])[0], edges: WallEdge[] = [];
    for (let n = 0; n < count; n++) {
        const edge = edgeAt(first.axis, first.x + (first.axis === 'h' ? n : 0), first.y + (first.axis === 'v' ? n : 0));
        if (!edge || edge.kind === 'door')
            return [];
        edges.push(edge);
    }
    return edges;
}
function wallDecorError(o: Obj, x: number, y: number, dims: [
    number,
    number
]) { return wallTargets(o, x, y, dims).length ? null : 'Pilih sisi lantai yang memiliki tembok, dengan bentang yang cukup'; }
function wallDecorOps(o: Obj, x: number, y: number, dims?: [
    number,
    number
]): MapOp[] {
    const edges = wallTargets(o, x, y, dims), window = o === 'wallWindow' || o === 'window';
    return (window ? edges : edges.slice(0, 1)).map(e => ({ k: 'wall', axis: e.axis, x: e.x, y: e.y, w: window ? 'window' : e.kind, decor: window ? null : o }));
}
export function wallPlacementTarget(o: Obj, x: number, y: number, dims?: [
    number,
    number
]) { return wallTargets(o, x, y, dims)[0] ?? null; }
