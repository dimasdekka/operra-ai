import { wallKey, type WallEdge } from '../world/walls';
import { WALL_THICKNESS } from './architecture';

export const DOOR_JAMB_WIDTH = .09;
export const DOOR_OPENING_HEIGHT=2.22;
export const DOOR_LEAF_BOTTOM=.025;
export const DOOR_LEAF_TOP=DOOR_OPENING_HEIGHT-.004;
export const DOOR_HEAD_HEIGHT=.12;
export const DOOR_HEAD_STOP_HEIGHT=.045;
type Piece = { x: number; y: number; width: number; depth: number };
/** Each junction owns its footprint. Neighbouring runs meet it without overlapping. */
export function wallGeometryPlan(input: Iterable<WallEdge>) {
    const edges = [...input], nodes = new Map<string, WallEdge[]>();
    const endpoints = (e: WallEdge) => [[e.x, e.y], [e.x + (e.axis === 'h' ? 1 : 0), e.y + (e.axis === 'v' ? 1 : 0)]];
    for (const e of edges) for (const p of endpoints(e)) {
        const key = p.join(','); nodes.set(key, [...nodes.get(key) ?? [], e]);
    }
    type Run = Piece & { axis: WallEdge['axis']; kind: WallEdge['kind']; edges: WallEdge[] };
    const corners: Run[] = [];
    const trim = (key: string, axis: WallEdge['axis']) => {
        const incident = nodes.get(key) ?? [], doors = incident.filter(e => e.kind === 'door');
        if (doors.length === 1) return doors[0].axis === axis ? DOOR_JAMB_WIDTH / 2 : WALL_THICKNESS / 2;
        return new Set(incident.filter(e => e.kind !== 'door').map(e => e.axis)).size > 1 ? WALL_THICKNESS / 2 : 0;
    };
    for (const [key, incident] of nodes) if (!incident.some(e => e.kind === 'door') && new Set(incident.map(e => e.axis)).size > 1) {
        const [x, y] = key.split(',').map(Number); corners.push({ x, y, width: WALL_THICKNESS, depth: WALL_THICKNESS, axis: 'h', kind: 'wall', edges: [] });
    }
    const byKey = new Map(edges.map(e => [wallKey(e.axis, e.x, e.y), e])), used = new Set<string>();
    const runs: Run[] = [];
    for (const e of edges.sort((a, b) => a.axis.localeCompare(b.axis) || (a.axis === 'h' ? a.y - b.y || a.x - b.x : a.x - b.x || a.y - b.y))) {
        if (e.kind === 'door' || used.has(wallKey(e.axis, e.x, e.y))) continue;
        const run = [e]; let last = e;
        while (true) {
            const end = endpoints(last)[1], key = end.join(',');
            if (trim(key, e.axis)) break;
            const next = byKey.get(wallKey(e.axis, end[0], end[1]));
            if (!next || next.kind !== e.kind) break;
            run.push(next); last = next;
        }
        for (const part of run) used.add(wallKey(part.axis, part.x, part.y));
        const before = trim(endpoints(e)[0].join(','), e.axis), after = trim(endpoints(last)[1].join(','), e.axis);
        const length = run.length - before - after, center = before + length / 2;
        runs.push({ axis: e.axis, kind: e.kind, edges: run, x: e.x + (e.axis === 'h' ? center : 0), y: e.y + (e.axis === 'v' ? center : 0), width: e.axis === 'h' ? length : WALL_THICKNESS, depth: e.axis === 'v' ? length : WALL_THICKNESS });
    }
    return { runs, corners };
}

export function doorLeafGeometry(width: number, double: boolean, index: number) {
    const direction = index === 0 ? 1 : -1, inset = DOOR_JAMB_WIDTH / 2 + .003;
    return { direction, hingeX: direction * (-width / 2 + inset), hingeZ: WALL_THICKNESS / 2,
        width: double ? width / 2 - inset - .007 : width - 2 * inset, bodyZ: -.0275 };
}
