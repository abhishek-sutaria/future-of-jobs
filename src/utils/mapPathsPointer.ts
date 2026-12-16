/**
 * Paths mode's pointer hit test (docs/plans/map-paths.md): which target is under
 * the pointer. Pure; components/world/WorldMarkers feeds it the screen points
 * PathArcs writes each frame.
 */

/** Screen px around a target's peak top, and around its line. A finger gets more room on the line. */
export const PATH_HIT = {
    mouse: { peak: 28, line: 10 },
    touch: { peak: 28, line: 16 },
} as const;

/** The end dot itself is drawn over the job labels, so it wins over a label under it. */
export const DOT_HIT_PX = 10;

/** Screen px around a numbered pin's centre: its 10px radius, and a finger's extra reach. */
export const PIN_HIT = { mouse: 11, touch: 14 } as const;

/** Where each line ends on screen: its target's peak top, where the end dot is drawn. */
export function arcEnds(arcs: ReadonlyMap<string, Float32Array>): Map<string, { x: number; y: number }> {
    const ends = new Map<string, { x: number; y: number }>();
    for (const [key, points] of arcs) ends.set(key, { x: points[points.length - 2], y: points[points.length - 1] });
    return ends;
}

/** Distance from (x, y) to the segment a-b. */
function segmentDistance(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
    const dx = bx - ax;
    const dy = by - ay;
    const length = dx * dx + dy * dy;
    const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length));
    return Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
}

/**
 * The target under the pointer: a peak anchor within radius, else an arc within
 * lineRadius. Null for empty map. Only keys in `targetKeys` count, so the
 * origin is never returned. A point behind the camera (NaN) is never hit.
 */
export function hitPathTarget(
    x: number,
    y: number,
    anchors: ReadonlyMap<string, { x: number; y: number }>,
    arcs: ReadonlyMap<string, Float32Array>,
    targetKeys: ReadonlySet<string>,
    peakRadius: number = PATH_HIT.mouse.peak,
    lineRadius: number = PATH_HIT.mouse.line,
): string | null {
    let best: string | null = null;
    let bestDistance = peakRadius;
    for (const [key, a] of anchors) {
        if (!targetKeys.has(key)) continue;
        const d = Math.hypot(x - a.x, y - a.y);
        if (d <= bestDistance) {
            best = key;
            bestDistance = d;
        }
    }
    if (best !== null) return best;

    bestDistance = lineRadius;
    for (const [key, p] of arcs) {
        if (!targetKeys.has(key)) continue;
        for (let i = 0; i + 3 < p.length; i += 2) {
            const d = segmentDistance(x, y, p[i], p[i + 1], p[i + 2], p[i + 3]);
            if (d <= bestDistance) {
                best = key;
                bestDistance = d;
            }
        }
    }
    return best;
}
