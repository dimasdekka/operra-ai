import { setDeskNameResolver, objects, objectOrigin, onMapChange, isBlocked, MAP_W, MAP_H } from "./map";
import { OFFICE_ORIGIN, PRIVATE_OFFICES, TEAM_DESKS } from "./layout";
export const OX = OFFICE_ORIGIN.x;
export const OY = OFFICE_ORIGIN.y;
export interface DeskDef {
    active?: boolean;
    id: string;
    roomName: string;
    displayName: string;
    // Koordinat kursi dalam world tile [x, y]
    chairTile: [
        number,
        number
    ];
    // Koordinat permukaan meja [x, y]
    deskTiles: [
        number,
        number
    ][];
    // Label anchor in logical map coordinates, projected by the 3D scene.
    labelAnchor: {
        x: number;
        y: number;
    };
    doorId: string;
    // Batas ruangan (room bounds) untuk pencahayaan gelap sekitar
    roomBounds: {
        x: number;
        y: number;
        w: number;
        h: number;
    };
}
export interface DeskClaim {
    deskId: string;
    userId: string;
    userName: string;
    userInitial: string;
    userColor?: string;
    claimedAt: number;
}
/**
 * Daftar meja kerja private di kantor virtual OPPERA.
 * Focus Booth 1 & 2 adalah kantor pribadi 1 orang dengan pintu ganda dan jendela kaca.
 */
export const OFFICE_DESKS: DeskDef[] = [...PRIVATE_OFFICES.map((r, i): DeskDef => ({
        id: r.id, roomName: r.name, displayName: r.name,
        chairTile: [OX + r.chair.x, OY + r.chair.y],
        deskTiles: Array.from({ length: 3 }, (_, dx): [
            number,
            number
        ] => [OX + r.desk.x + dx, OY + r.desk.y]),
        labelAnchor: { x: OX + r.desk.x + 1, y: OY + r.desk.y - .375 },
        doorId: "focus-" + (i + 1),
        roomBounds: { x: OX + r.x + 1, y: OY + 1, w: r.w - 2, h: r.h - 2 },
    })), ...TEAM_DESKS.map((r, i): DeskDef => ({
        id: 'team-desk-' + (i + 1), roomName: 'Team desk ' + (i + 1), displayName: 'Team desk ' + (i + 1),
        chairTile: [OX + r.x + 1, OY + r.y + 1],
        deskTiles: Array.from({ length: 3 }, (_, dx): [
            number,
            number
        ] => [OX + r.x + dx, OY + r.y]),
        labelAnchor: { x: OX + r.x + 1, y: OY + r.y - .375 },
        doorId: '', roomBounds: { x: OX + r.x, y: OY + r.y, w: 3, h: 3 },
    }))];
const STORAGE_KEY = "oppera_claimed_desks";
const listeners = new Set<() => void>();
const originalDesks = structuredClone(OFFICE_DESKS);
/** Keep desk interaction targets attached to the actual furniture after build edits. */
function refreshDeskPositions(reset = false) {
    if (reset)
        for (const d of OFFICE_DESKS) {
            const original = originalDesks.find(o => o.id === d.id);
            if (original)
                Object.assign(d, structuredClone(original), { active: true });
            else
                d.active = false;
        }
    const positions: [
        number,
        number
    ][] = [];
    for (let y = 0; y < MAP_H; y++)
        for (let x = 0; x < MAP_W; x++)
            if (objects[y][x] === 'workDesk') {
                const origin = objectOrigin(x, y);
                if (origin?.[0] === x && origin[1] === y && [0, 1, 2].every(dx => objects[y]?.[x + dx] === 'workDesk'))
                    positions.push([x, y]);
            }
    const used = new Set<string>(), pending: DeskDef[] = [];
    for (const d of OFFICE_DESKS) {
        const [x, y] = d.deskTiles[0], key = `${x},${y}`;
        d.active = !used.has(key) && positions.some(p => p[0] === x && p[1] === y);
        if (d.active)
            used.add(key);
        else
            pending.push(d);
    }
    for (const d of pending) {
        const [ox, oy] = d.deskTiles[0], next = positions.filter(p => !used.has(p.join(','))).sort((a, b) => Math.hypot(a[0] - ox, a[1] - oy) - Math.hypot(b[0] - ox, b[1] - oy))[0];
        if (next) {
            d.active = true;
            d.deskTiles = Array.from({ length: 3 }, (_, i) => [next[0] + i, next[1]]);
            used.add(next.join(','));
        }
    }
    for (const [x, y] of positions)
        if (!used.has(`${x},${y}`)) {
            OFFICE_DESKS.push({ id: `custom-desk-${x}-${y}`, active: true, roomName: 'Custom desk', displayName: 'Custom desk', chairTile: [x + 1, y + 1], deskTiles: [[x, y], [x + 1, y], [x + 2, y]], labelAnchor: { x: x + 1, y: y - .375 }, doorId: '', roomBounds: { x, y, w: 3, h: 2 } });
        }
    for (const d of OFFICE_DESKS)
        if (d.active) {
            const [x, y] = d.deskTiles[0], seats: [
                number,
                number
            ][] = [];
            for (let dy = -1; dy <= 2; dy++)
                for (let dx = -1; dx <= 3; dx++)
                    if (objects[y + dy]?.[x + dx]?.startsWith('officeChair'))
                        seats.push([x + dx, y + dy]);
            const chair = seats.sort((a, b) => Math.hypot(a[0] - x - 1, a[1] - y - 1) - Math.hypot(b[0] - x - 1, b[1] - y - 1))[0];
            d.chairTile = chair ?? [[x + 1, y + 1], [x - 1, y], [x + 3, y], [x + 1, y - 1]].find(([tx, ty]) => !isBlocked(tx, ty)) as [
                number,
                number
            ] ?? [x + 1, y + 1];
            d.labelAnchor = { x: x + 1, y: y - .375 };
            const original = originalDesks.find(o => o.id === d.id), r = original?.roomBounds;
            if (!r || x < r.x || x >= r.x + r.w || y < r.y || y >= r.y + r.h || !d.doorId)
                d.roomBounds = { x, y, w: 3, h: 2 };
            else
                d.roomBounds = { ...r };
        }
    for (const fn of listeners)
        fn();
}
onMapChange(c => refreshDeskPositions(c.all));
export function loadDeskClaims(): Record<string, DeskClaim> {
    if (typeof window === "undefined")
        return {};
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw)
            return {};
        return JSON.parse(raw) as Record<string, DeskClaim>;
    }
    catch {
        return {};
    }
}
export function saveDeskClaims(claims: Record<string, DeskClaim>) {
    if (typeof window === "undefined")
        return;
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(claims));
    }
    catch {
        // Ignore storage quota errors
    }
    for (const fn of listeners)
        fn();
}
export function getDeskClaim(deskId: string): DeskClaim | null {
    const claims = loadDeskClaims();
    return claims[deskId] ?? null;
}
export function getUserDesk(user: { id: string; name: string }, claims = loadDeskClaims()): DeskDef | undefined {
    return OFFICE_DESKS.find(d => d.active !== false && claims[d.id] &&
        (claims[d.id].userId === user.id || claims[d.id].userName.toLowerCase() === user.name.toLowerCase()));
}
export function deskClaimLabel(user: { id: string; name: string } | null): string {
    return user && getUserDesk(user) ? 'Move desk here' : 'Claim this desk';
}
export function getWorkingDesk(user: { id: string; name: string; x: number; y: number }, walking: boolean, claims?: Record<string, DeskClaim>): DeskDef | undefined {
    if (walking) return undefined;
    const desk = getUserDesk(user, claims);
    return desk && desk.chairTile[0] === user.x && desk.chairTile[1] === user.y ? desk : undefined;
}
export function getDeskForChair(x: number, y: number): DeskDef | undefined {
    return OFFICE_DESKS.find((d) => d.active !== false && d.chairTile[0] === x && d.chairTile[1] === y);
}
export function getDeskForTile(x: number, y: number): DeskDef | undefined {
    return OFFICE_DESKS.find((d) => d.active !== false && x >= d.roomBounds.x &&
        x < d.roomBounds.x + d.roomBounds.w &&
        y >= d.roomBounds.y &&
        y < d.roomBounds.y + d.roomBounds.h);
}
export function getDeskForRoom(roomName: string): DeskDef | undefined {
    return OFFICE_DESKS.find((d) => d.active !== false && d.roomName === roomName);
}
export function subscribeDeskChanges(fn: () => void): () => void {
    listeners.add(fn);
    return () => listeners.delete(fn);
}
// Daftarkan resolver nama ruangan otomatis berdasarkan status klaim meja
setDeskNameResolver((x, y) => {
    const desk = getDeskForTile(x, y);
    if (!desk)
        return null;
    const claim = getDeskClaim(desk.id);
    return claim ? `${claim.userName}'s desk` : null;
});
/**
 * Klaim meja untuk pengguna saat ini.
 * Jika pengguna sudah mengklaim meja lain sebelumnya, meja lama otomatis dilepas ("Move Desk Here").
 */
export function claimDesk(deskId: string, user: {
    id: string;
    name: string;
    color?: string;
}): boolean {
    const desk = OFFICE_DESKS.find((d) => d.id === deskId);
    if (!desk || desk.active === false)
        return false;
    const claims = loadDeskClaims();
    const existing = claims[deskId];
    if (existing && existing.userId !== user.id && existing.userName.toLowerCase() !== user.name.toLowerCase())
        return false;
    // Lepaskan meja lama yang mungkin sudah diklaim pengguna ini sebelumnya
    for (const id of Object.keys(claims)) {
        if (claims[id].userId === user.id || claims[id].userName.toLowerCase() === user.name.toLowerCase()) {
            delete claims[id];
        }
    }
    // Daftarkan meja baru
    claims[deskId] = {
        deskId,
        userId: user.id,
        userName: user.name,
        userInitial: (user.name.trim()[0] || "U").toUpperCase(),
        userColor: user.color || "#6366f1",
        claimedAt: Date.now(),
    };
    saveDeskClaims(claims);
    return true;
}
/**
 * Lepas klaim meja (kembali menjadi Unclaimed desk).
 */
export function unclaimDesk(deskId: string) {
    const claims = loadDeskClaims();
    if (claims[deskId]) {
        delete claims[deskId];
        saveDeskClaims(claims);
    }
}
