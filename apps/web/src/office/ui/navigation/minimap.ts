import { MAP_H, MAP_W, floor } from '../../world/map';
import { floorColors } from '../../scene/coordinates';
/** Schematic floor plan, independent of the WebGL scene and asset catalog. */
export function renderMinimap(scale = 2) {
    const canvas = document.createElement('canvas');
    canvas.width = MAP_W * scale;
    canvas.height = MAP_H * scale;
    const ctx = canvas.getContext('2d')!;
    for (let y = 0; y < MAP_H; y++)
        for (let x = 0; x < MAP_W; x++) {
            ctx.fillStyle = floorColors[floor[y][x]];
            ctx.fillRect(x * scale, y * scale, scale, scale);
        }
    return canvas;
}
