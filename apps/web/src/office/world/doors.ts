import { areas, onMapChange, OX, OY } from "./map";
import { LAYOUT_DOORS } from "./layout";
import { wallEdges, wallKey, type WallEdge } from "./walls";
export interface MapDoor {
    id: string;
    roomName: string;
    tiles: [
        number,
        number
    ][];
    orientation: 'horizontal' | 'vertical';
    swingDir: 'up' | 'down' | 'left' | 'right';
    double: boolean;
    center: {
        x: number;
        y: number;
    };
    edges: WallEdge[];
}
let cache: MapDoor[] | null = null, approaches = new Set<string>(), vertical = new Set<string>();
onMapChange(() => { cache = null; });
export function getMapDoors(): MapDoor[] {
    if (cache)
        return cache;
    const result: MapDoor[] = [], seen = new Set<string>();
    approaches = new Set();
    vertical = new Set();
    const doors = [...wallEdges.values()].filter(e => e.kind === 'door').sort((a, b) => a.axis.localeCompare(b.axis) || (a.axis === 'h' ? a.y - b.y || a.x - b.x : a.x - b.x || a.y - b.y));
    for (const start of doors) {
        if (seen.has(wallKey(start.axis, start.x, start.y)))
            continue;
        const edges: WallEdge[] = [];
        let edge: WallEdge | undefined = start;
        while (edge?.kind === 'door') {
            edges.push(edge);
            seen.add(wallKey(edge.axis, edge.x, edge.y));
            edge = wallEdges.get(wallKey(start.axis, edge.x + (start.axis === 'h' ? 1 : 0), edge.y + (start.axis === 'v' ? 1 : 0)));
        }
        const h = start.axis === 'h', known = LAYOUT_DOORS.find(d => (d.orientation === 'horizontal') === h && (h ? start.x === OX + d.x && Math.abs(start.y - OY - d.y) <= 1 : start.y === OY + d.y && Math.abs(start.x - OX - d.x) <= 1));
        const cx = start.x + (h ? edges.length / 2 : 0), cy = start.y + (h ? 0 : edges.length / 2);
        const nearby = areas.filter(a => a.walled && cx >= a.x - .01 && cx <= a.x + a.w + .01 && cy >= a.y - .01 && cy <= a.y + a.h + .01).sort((a, b) => Number(b.private) - Number(a.private) || a.w * a.h - b.w * b.h);
        const room = nearby[0], tiles: [
            number,
            number
        ][] = edges.map(e => h ? [e.x, e.y - 1] : [e.x - 1, e.y]);
        const door: MapDoor = { id: known?.id ?? wallKey(start.axis, start.x, start.y), roomName: room?.name ?? known?.roomName ?? 'Door', tiles, orientation: h ? 'horizontal' : 'vertical', swingDir: known?.swingDir ?? (h ? 'down' : 'right'), double: edges.length > 1, center: { x: cx, y: cy }, edges };
        for (const e of edges) {
            const cells = h ? [[e.x, e.y - 1], [e.x, e.y]] : [[e.x - 1, e.y], [e.x, e.y]];
            for (const [x, y] of cells) {
                approaches.add(`${x},${y}`);
                if (!h)
                    vertical.add(`${x},${y}`);
            }
        }
        result.push(door);
    }
    return cache = result;
}
export function getDoorApproaches() { getMapDoors(); return approaches; }
export function isVerticalDoorTile(x: number, y: number) { getMapDoors(); return vertical.has(`${x},${y}`); }
