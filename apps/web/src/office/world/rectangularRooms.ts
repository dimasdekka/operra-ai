import type { Area, Floor } from "./map";
import { wallEdges, setWall } from "./walls";
/** Legacy interior bounds become straight shared wall lines, independent of
 * furniture and flood-fill ownership. The east/south border cells are reclaimed. */
export function rectangularLegacyRooms(floor: Floor[][], old: Floor[][], areas: Area[], sources: Area[], doors: Map<number, 'h' | 'v'>) {
    const height = floor.length, width = floor[0].length;
    const originals = [...new Map(sources.map(a => [a.name, { ...a }])).values()];
    const rooms = originals.filter(a => {
        if (a.walled === false || a.geometry === 'edges')
            return false;
        let walls = 0;
        for (let x = a.x - 1; x <= a.x + a.w; x++)
            for (const y of [a.y - 1, a.y + a.h])
                if (old[y]?.[x] === 'wall')
                    walls++;
        for (let y = a.y; y < a.y + a.h; y++)
            for (const x of [a.x - 1, a.x + a.w])
                if (old[y]?.[x] === 'wall')
                    walls++;
        return walls > 0;
    }).map(original => {
        const counts = new Map<Floor, number>();
        for (let y = original.y; y < original.y + original.h; y++)
            for (let x = original.x; x < original.x + original.w; x++) {
                const f = old[y]?.[x];
                if (f && f !== 'wall')
                    counts.set(f, (counts.get(f) ?? 0) + 1);
            }
        return {
            original,
            x: Math.max(0, original.x), y: Math.max(0, original.y),
            right: Math.min(width, original.x + original.w + 1),
            bottom: Math.min(height, original.y + original.h + 1),
            surface: [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'hall' as Floor,
        };
    });
    const contains = (r: typeof rooms[number], x: number, y: number) => x >= r.x && x < r.right && y >= r.y && y < r.bottom;
    // Discard stair-step fragments around the old envelope before drawing the
    // complete four sides. Shared sides are stored once by their edge key.
    for (const [key, edge] of wallEdges) {
        const x = edge.x + (edge.axis === 'h' ? .5 : 0), y = edge.y + (edge.axis === 'v' ? .5 : 0);
        if (rooms.some(r => x >= r.original.x - 1 && x <= r.right && y >= r.original.y - 1 && y <= r.bottom))
            wallEdges.delete(key);
    }
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            if (old[y][x] !== 'wall')
                continue;
            const owner = rooms.find(r => contains(r, x, y));
            if (owner) {
                floor[y][x] = owner.surface;
                continue;
            }
            if (!rooms.some(r => x >= r.original.x - 1 && x < r.right && y >= r.original.y - 1 && y < r.bottom))
                continue;
            let surface: Floor | undefined;
            for (let distance = 1; distance <= 3 && !surface; distance++)
                for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) {
                    const nx = x + dx * distance, ny = y + dy * distance, f = old[ny]?.[nx];
                    if (f && f !== 'wall' && f !== 'water' && !rooms.some(r => contains(r, nx, ny))) {
                        surface = f;
                        break;
                    }
                }
            floor[y][x] = surface ?? 'grass';
        }
    for (const r of rooms) {
        for (let x = r.x; x < r.right; x++) {
            setWall('h', x, r.y, 'wall');
            setWall('h', x, r.bottom, 'wall');
        }
        for (let y = r.y; y < r.bottom; y++) {
            setWall('v', r.x, y, 'wall');
            setWall('v', r.right, y, 'wall');
        }
        const area = areas.find(a => a.name === r.original.name);
        if (area && area.geometry !== 'edges')
            Object.assign(area, { x: r.x, y: r.y, w: r.right - r.x, h: r.bottom - r.y, geometry: 'edges' });
    }
    // Apply openings after all perimeters so a shared wall cannot close them.
    for (const r of rooms)
        for (const [key, axis] of doors) {
            const x = key % width, y = Math.floor(key / width), a = r.original;
            if (axis === 'h' && x >= r.x && x < r.right) {
                if (y === a.y - 1)
                    setWall('h', x, r.y, 'door');
                if (y === a.y + a.h)
                    setWall('h', x, r.bottom, 'door');
            }
            if (axis === 'v' && y >= r.y && y < r.bottom) {
                if (x === a.x - 1)
                    setWall('v', r.x, y, 'door');
                if (x === a.x + a.w)
                    setWall('v', r.right, y, 'door');
            }
        }
    return rooms.length;
}
