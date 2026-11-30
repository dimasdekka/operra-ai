import { MAP_W, MAP_H, type Floor } from '../world/map';
export const worldPoint = (x: number, y: number) => ({ x: x + .5 - MAP_W / 2, z: y + .5 - MAP_H / 2 });
export const tilePoint = (x: number, z: number) => [Math.floor(x + MAP_W / 2), Math.floor(z + MAP_H / 2)] as [
    number,
    number
];
export const facing = { down: 0, up: Math.PI, left: -Math.PI / 2, right: Math.PI / 2 };
export const floorColors: Record<Floor, string> = { grass: '#a5bb92', path: '#c7c9bb', wall: '#e6e2d6', hall: '#ddc5a2', wood: '#c6a27a', lavender: '#b5b3c4', slate: '#99a5a0', rug: '#abb5a3', kitchen: '#d4d7c8', game: '#8f9e91', carpet: '#92a59b', marble: '#e0dfd4', deck: '#b7a17e', water: '#6da9ac', rugWarm: '#c8ac92', rugBlue: '#96aebb', stripe: '#b0b9a5', huddle: '#ccd1c5', diamond: '#d9d6c7' };
type Projection = (x: number, y: number, height?: number) => {
    x: number;
    y: number;
};
let project: Projection | null = null;
export function installProjection(value: Projection | null) { project = value; }
export function projectOffice(x: number, y: number, height = 0) { return project?.(x, y, height) ?? { x: -10000, y: -10000 }; }
export const officeCamera: {
    overview: () => void;
    rotate: () => void;
} = { overview: () => { }, rotate: () => { } };
