import type { Dir } from '../../shared/protocol';
import { objects, seatAt } from '../world/map';
import { seatSupport } from './seating';
/** Rendering poses never change the authoritative path/collision coordinates. */
export function avatarPose(x: number, y: number, walking: boolean, dir: Dir) {
    const seat = walking ? null : seatAt(x, y);
    const object = objects[y]?.[x] ?? '';
    const lift = 0;
    return {
        seated: !!seat,
        facing: seat && seat.dir !== 'any' ? seat.dir : dir,
        lift,
        support:seatSupport(object),
        headHeight: (seat ? 1.55 : 1.95) + lift,
    };
}
