/** Walls are unit edges on the floor grid, never occupied floor cells. */
export type WallAxis = 'h' | 'v';
export type WallKind = 'wall' | 'window' | 'door';
export interface WallEdge {
    axis: WallAxis;
    x: number;
    y: number;
    kind: WallKind;
    decor?: string | null;
}
export const wallEdges = new Map<string, WallEdge>();
export const wallKey = (axis: WallAxis, x: number, y: number) => `${axis}:${x}:${y}`;
export const edgeAt = (axis: WallAxis, x: number, y: number) => wallEdges.get(wallKey(axis, x, y));
export function setWall(axis: WallAxis, x: number, y: number, kind: WallKind | null, decor?: string | null) {
    const key = wallKey(axis, x, y);
    if (kind === null)
        wallEdges.delete(key);
    else
        wallEdges.set(key, { axis, x, y, kind, ...(decor ? { decor } : {}) });
}
export function edgeBetween(x: number, y: number, nx: number, ny: number) {
    if (Math.abs(x - nx) + Math.abs(y - ny) !== 1)
        return undefined;
    return x !== nx ? edgeAt('v', Math.max(x, nx), y) : edgeAt('h', x, Math.max(y, ny));
}
export function canCross(x: number, y: number, nx: number, ny: number) {
    if (Math.abs(x - nx) + Math.abs(y - ny) !== 1)
        return false;
    const edge = edgeBetween(x, y, nx, ny);
    return !edge || edge.kind === 'door';
}
export function tileEdges(x: number, y: number) {
    return [edgeAt('h', x, y), edgeAt('h', x, y + 1), edgeAt('v', x, y), edgeAt('v', x + 1, y)].filter((e): e is WallEdge => !!e);
}
export function edgeCenter(edge: Pick<WallEdge, 'axis' | 'x' | 'y'>) { return { x: edge.x + (edge.axis === 'h' ? .5 : 0), y: edge.y + (edge.axis === 'v' ? .5 : 0) }; }
export function nearestEdge(x: number, y: number) {
    return tileEdges(x, y).filter(e => e.kind !== 'door')[0];
}
