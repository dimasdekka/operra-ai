/** Stable color for letter avatars, derived from the name. */
export function nameColor(name: string): string {
    const palette = ["#f7d774", "#9fd3f7", "#f7a8c4", "#b7e4a1", "#c9b8f5", "#f8c08f", "#8fe0d4"];
    let h = 0;
    for (const ch of name)
        h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return palette[h % palette.length];
}
