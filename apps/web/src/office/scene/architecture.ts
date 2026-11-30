import { edgeAt, edgeCenter, type WallEdge } from '../world/walls';
export const WALL_THICKNESS = .16;
export function edgeGeometry(edge: WallEdge) { return { width: edge.axis === 'h' ? 1 + WALL_THICKNESS : WALL_THICKNESS, depth: edge.axis === 'v' ? 1 + WALL_THICKNESS : WALL_THICKNESS, x: edge.x + (edge.axis === 'h' ? .5 : 0), y: edge.y + (edge.axis === 'v' ? .5 : 0) }; }
export function nearestGridEdge(x: number, y: number) { return Math.abs(y - Math.round(y)) <= Math.abs(x - Math.round(x)) ? { axis: 'h' as const, x: Math.floor(x), y: Math.round(y) } : { axis: 'v' as const, x: Math.round(x), y: Math.floor(y) }; }
/** Fit real geometry inside its floor footprint, including thin boundary intrusions. */
export function fitFootprint(x: number, y: number, w: number, h: number, b: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
}, snap = false, confine = false, centered = false) {
    const solid = (axis: 'h' | 'v', x: number, y: number) => { const e = edgeAt(axis, x, y); return !!e && e.kind !== 'door'; };
    const left = Array.from({ length: h }, (_, i) => solid('v', x, y + i)).some(Boolean), right = Array.from({ length: h }, (_, i) => solid('v', x + w, y + i)).some(Boolean);
    const north = Array.from({ length: w }, (_, i) => solid('h', x + i, y)).some(Boolean), south = Array.from({ length: w }, (_, i) => solid('h', x + i, y + h)).some(Boolean);
    const half = WALL_THICKNESS / 2 + .005, minX = -w / 2 + (left ? half : 0), maxX = w / 2 - (right ? half : 0), minZ = -h / 2 + (north ? half : 0), maxZ = h / 2 - (south ? half : 0);
    if(centered){
        const scaleX=Math.min(1,Math.min(-minX,maxX)/Math.max(.001,Math.abs(b.minX),Math.abs(b.maxX)));
        const scaleZ=Math.min(1,Math.min(-minZ,maxZ)/Math.max(.001,Math.abs(b.minZ),Math.abs(b.maxZ)));
        return {scaleX,scaleZ,offsetX:0,offsetZ:0};
    }
    const scaleX = confine || left || right ? Math.min(1, (maxX - minX) / Math.max(.001, b.maxX - b.minX)) : 1, scaleZ = confine || north || south ? Math.min(1, (maxZ - minZ) / Math.max(.001, b.maxZ - b.minZ)) : 1;
    const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
    let offsetX = confine || left || right ? clamp(0, minX - b.minX * scaleX, maxX - b.maxX * scaleX) : 0, offsetZ = confine || north || south ? clamp(0, minZ - b.minZ * scaleZ, maxZ - b.maxZ * scaleZ) : 0;
    if (snap) {
        if (north && !south)
            offsetZ = minZ - b.minZ * scaleZ;
        else if (south && !north)
            offsetZ = maxZ - b.maxZ * scaleZ;
        if (left && !right)
            offsetX = minX - b.minX * scaleX;
        else if (right && !left)
            offsetX = maxX - b.maxX * scaleX;
    }
    return { scaleX, scaleZ, offsetX, offsetZ };
}
/** The placement ghost and final mounted model share one transform. */
export function wallDecorationTransform(edge: WallEdge, depth: number, read: (x: number, y: number) => string | undefined, span = 1) {
    const center = edgeCenter(edge), positive = read(edge.x, edge.y), negative = edge.axis === 'h' ? read(edge.x, edge.y - 1) : read(edge.x - 1, edge.y);
    const sign = (!positive || positive === 'grass') && negative && negative !== 'grass' ? -1 : 1, offset = WALL_THICKNESS / 2 + depth / 2 + .005;
    return { x: center.x + (edge.axis === 'h' ? (span - 1) / 2 : sign * offset), y: center.y + (edge.axis === 'v' ? (span - 1) / 2 : sign * offset), rotation: (edge.axis === 'h' ? 0 : Math.PI / 2) + (sign < 0 ? Math.PI : 0) };
}
