import type { Area, Floor, Obj } from "./map";
import { wallEdges, setWall, edgeAt } from "./walls";
import { rectangularLegacyRooms } from "./rectangularRooms";
/** Import diagnostics: these cells must become usable floor, not new sealed strips. */
export const legacyWallCells = new Set<string>();
/** Deterministic import of old wall tiles. The saved file itself is never rewritten.
 * Flood closed rooms first, then give every former wall tile a real floor owner.
 * Interfaces between owners become thin edges, with original openings retained. */
export function migrateLegacyWalls(floor: Floor[][], objects: (Obj | null)[][], areas: Area[], decor: ReadonlySet<Obj>, doorAreas = areas, blocking: ReadonlySet<Obj> = new Set()) {
    const height = floor.length, width = floor[0].length, key = (x: number, y: number) => y * width + x;
    const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < width && y < height;
    const old = floor.map(row => row.slice()), raw = (x: number, y: number) => old[y]?.[x] === 'wall';
    legacyWallCells.clear();
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++)
            if (raw(x, y))
                legacyWallCells.add(`${x},${y}`);
    const doorCells = new Map<number, 'h' | 'v'>();
    // Import both original doors and rooms created by the previous tile editor.
    for (const area of doorAreas)
        for (const side of ['n', 's', 'w', 'e']) {
            const h = side === 'n' || side === 's', length = h ? area.w : area.h;
            const at = (i: number): [
                number,
                number
            ] => h ? [area.x + i, side === 'n' ? area.y - 1 : area.y + area.h] : [side === 'w' ? area.x - 1 : area.x + area.w, area.y + i];
            const ground = (x: number, y: number) => inside(x, y) && !raw(x, y) && old[y][x] !== 'grass' && old[y][x] !== 'water';
            let i = 0;
            while (i < length) {
                if (!ground(...at(i))) {
                    i++;
                    continue;
                }
                const start = i;
                while (i < length && ground(...at(i)))
                    i++;
                if (i - start <= 3 && raw(...at(start - 1)) && raw(...at(i)))
                    for (let n = start; n < i; n++) {
                        const [x, y] = at(n);
                        doorCells.set(key(x, y), h ? 'h' : 'v');
                    }
            }
        }
    const barrier = (x: number, y: number) => raw(x, y) || doorCells.has(key(x, y));
    const labels = new Int32Array(width * height).fill(-1), dirs = [[0, -1], [-1, 0], [1, 0], [0, 1]];
    let region = 0;
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++)
            if (!barrier(x, y) && labels[key(x, y)] < 0) {
                const queue: [
                    [
                        number,
                        number
                    ]
                ] = [[x, y]];
                labels[key(x, y)] = region;
                for (let head = 0; head < queue.length; head++) {
                    const [cx, cy] = queue[head];
                    for (const [dx, dy] of dirs) {
                        const nx = cx + dx, ny = cy + dy;
                        if (inside(nx, ny) && !barrier(nx, ny) && labels[key(nx, ny)] < 0) {
                            labels[key(nx, ny)] = region;
                            queue.push([nx, ny]);
                        }
                    }
                }
                region++;
            }
    // Existing furniture can already enclose a tiny empty recess. Do not use
    // such a recess as the owner of newly reclaimed wall floor.
    const usable = (x: number, y: number) => inside(x, y) && !raw(x, y) && old[y][x] !== 'water' && (!objects[y][x] || !blocking.has(objects[y][x]!) || decor.has(objects[y][x]!));
    const visited = new Set<number>();
    let accessible = new Set<number>();
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++)
            if (usable(x, y) && !visited.has(key(x, y))) {
                const component: [
                    number,
                    number
                ][] = [[x, y]], cells = new Set([key(x, y)]);
                visited.add(key(x, y));
                for (let i = 0; i < component.length; i++) {
                    const [cx, cy] = component[i];
                    for (const [dx, dy] of dirs) {
                        const nx = cx + dx, ny = cy + dy, n = key(nx, ny);
                        if (usable(nx, ny) && !visited.has(n)) {
                            visited.add(n);
                            cells.add(n);
                            component.push([nx, ny]);
                        }
                    }
                }
                if (cells.size > accessible.size)
                    accessible = cells;
            }
    const queue: [
        number,
        number
    ][] = [], outdoors: [
        number,
        number
    ][] = [];
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++)
            if (!barrier(x, y)) {
                if (!accessible.has(key(x, y)))
                    continue;
                if (old[y][x] === 'grass' || old[y][x] === 'water')
                    outdoors.push([x, y]);
                else
                    queue.push([x, y]);
            }
    queue.push(...outdoors);
    // A reclaimed tile must connect to genuinely usable floor, not to a cabinet
    // or water cell that would seal it behind the new boundary.
    for (let head = 0; head < queue.length; head++) {
        const [x, y] = queue[head];
        for (const [dx, dy] of dirs) {
            const nx = x + dx, ny = y + dy;
            if (!inside(nx, ny) || labels[key(nx, ny)] >= 0)
                continue;
            labels[key(nx, ny)] = labels[key(x, y)];
            if (raw(nx, ny))
                floor[ny][nx] = floor[y][x] === 'water' ? 'grass' : floor[y][x];
            const object = objects[ny][nx];
            if (!object || !blocking.has(object) || decor.has(object) || object === 'window')
                queue.push([nx, ny]);
        }
    }
    // An obstructed legacy island may have no usable neighbour. Its floor
    // still becomes a normal surface; furniture remains the obstruction.
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++)
            if (floor[y][x] === 'wall')
                floor[y][x] = 'hall';
    wallEdges.clear();
    const boundary = (axis: 'h' | 'v', x: number, y: number, ax: number, ay: number, bx: number, by: number) => {
        if (!inside(ax, ay) || !inside(bx, by))
            return;
        if (!barrier(ax, ay) && !barrier(bx, by))
            return;
        if (labels[key(ax, ay)] === labels[key(bx, by)])
            return;
        const doorway = doorCells.get(key(ax, ay)) === axis || doorCells.get(key(bx, by)) === axis;
        setWall(axis, x, y, doorway ? 'door' : 'wall');
    };
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            if (x > 0)
                boundary('v', x, y, x - 1, y, x, y);
            if (y > 0)
                boundary('h', x, y, x, y - 1, x, y);
        }
    // A free-standing legacy partition can have the same room on both sides.
    // Collapse its band to one edge, without recreating a blocked floor strip.
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++)
            if (raw(x, y)) {
                const h = raw(x - 1, y) || raw(x + 1, y), axis = h ? 'h' : 'v';
                let lo = h ? y : x, hi = lo;
                const occupied = (n: number) => h ? raw(x, n) : raw(n, y);
                while (occupied(lo - 1))
                    lo--;
                while (occupied(hi + 1))
                    hi++;
                let found = false;
                for (let n = lo; n <= hi + 1; n++)
                    if (h ? edgeAt('h', x, n) : edgeAt('v', n, y)) {
                        found = true;
                        break;
                    }
                if (!found && (h ? !raw(x, y + 1) : !raw(x + 1, y)))
                    setWall(axis, h ? x : hi + 1, h ? hi + 1 : y, 'wall');
            }
    rectangularLegacyRooms(floor, old, areas, doorAreas, doorCells);
    // Wall-mounted assets belong to edges, leaving the floor/object slot available.
    const done = new Set<string>();
    const mountedObjects = objects.map(row => row.slice());
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            const object = objects[y][x];
            if (!object || !decor.has(object) && object !== 'window')
                continue;
            const horizontal = mountedObjects[y]?.[x - 1] === object || mountedObjects[y]?.[x + 1] === object;
            const vertical = mountedObjects[y - 1]?.[x] === object || mountedObjects[y + 1]?.[x] === object;
            const preferredAxis = horizontal ? 'h' : vertical ? 'v' : raw(x - 1, y) || raw(x + 1, y) ? 'h' : 'v';
            const candidates = [...wallEdges.values()].filter(e => e.kind !== 'door').map(e => {
                const cx = e.x + (e.axis === 'h' ? .5 : 0), cy = e.y + (e.axis === 'v' ? .5 : 0);
                return { e, d: Math.abs(cx - x - .5) + Math.abs(cy - y - .5) };
            }).filter(candidate => candidate.d <= 3).sort((a, b) => (a.e.axis === preferredAxis ? 0 : 10) + a.d - ((b.e.axis === preferredAxis ? 0 : 10) + b.d));
            const edge = candidates[0]?.d <= 3 ? candidates[0].e : undefined;
            if (edge) {
                const window = object === 'wallWindow' || object === 'window';
                if (window)
                    setWall(edge.axis, edge.x, edge.y, 'window');
                else if ((object !== 'painting' && object !== 'airConditioner') || !done.has(object + ':' + (x - 1) + ':' + y)) {
                    setWall(edge.axis, edge.x, edge.y, edge.kind, object);
                    done.add(object + ':' + x + ':' + y);
                }
            }
            objects[y][x] = null;
        }
    // Region labels also give the reclaimed border floor its room identity.
    for (const area of areas) {
        if (!area.walled || area.geometry === 'edges')
            continue;
        const counts = new Map<number, number>();
        for (let y = area.y; y < area.y + area.h; y++)
            for (let x = area.x; x < area.x + area.w; x++)
                if (inside(x, y) && !barrier(x, y)) {
                    const id = labels[key(x, y)];
                    counts.set(id, (counts.get(id) ?? 0) + 1);
                }
        const id = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
        if (id === undefined)
            continue;
        const cells = queue.filter(([x, y]) => labels[key(x, y)] === id), xs = cells.map(p => p[0]), ys = cells.map(p => p[1]);
        if (!cells.length)
            continue;
        const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...ys), bottom = Math.max(...ys);
        if (left >= area.x - 2 && top >= area.y - 2 && right < area.x + area.w + 2 && bottom < area.y + area.h + 2)
            Object.assign(area, { x: left, y: top, w: right - left + 1, h: bottom - top + 1 });
        area.geometry = 'edges';
    }
    return { reclaimed: old.flat().filter(f => f === 'wall').length, edges: wallEdges.size };
}
