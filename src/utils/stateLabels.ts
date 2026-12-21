/**
 * Circle labels on the state map (MapView): which ones fit. Pure, so it is
 * tested without a browser.
 */

/** A state label's text size on screen, in pixels, at any width and zoom. */
export const STATE_LABEL_PX = 11;
/** ComposableMap's default drawing box, which the svg scales to fit its container. */
export const MAP_BOX = { width: 800, height: 600 } as const;

/** What a circle's label says: a long state name keeps its first word. */
export const labelText = (name: string): string => (name.length > 12 ? name.split(' ')[0] : name);
/** A circle's radius in map units, as drawn. */
export const circleRadius = (totalEmployment: number): number => Math.max(3, Math.log(totalEmployment / 1000 + 1) * 3);

interface LabelBox { x0: number; x1: number; y0: number; y1: number }
export interface LabelPoint { name: string; x: number; y: number; radius: number }
export interface PlacedLabel extends LabelPoint { text: string }

/**
 * Which circle labels fit. Labels are STATE_LABEL_PX tall on screen whatever the
 * zoom or the screen's width, so on a small screen they would run into each
 * other or hang off an edge: going down the list (most workers first), a label
 * is drawn only if its box clears the boxes already placed and stays inside the
 * map's frame. Every number is in screen pixels (x, y the circle's centre in the
 * frame, radius its size). Pure, so it is tested.
 */
export function placeStateLabels(
    markers: ReadonlyArray<LabelPoint>,
    frame: { width: number; height: number; top?: number },
    fontPx: number = STATE_LABEL_PX,
): PlacedLabel[] {
    const placed: LabelBox[] = [];
    const shown: PlacedLabel[] = [];
    for (const m of markers) {
        const text = labelText(m.name);
        const w = text.length * fontPx * 0.62 + 4;
        const h = fontPx * 1.25;
        const bottom = m.y - m.radius - 3;
        const box: LabelBox = { x0: m.x - w / 2, x1: m.x + w / 2, y0: bottom - h, y1: bottom };
        // `top`: the band the header covers (the map runs on under its glass); none is placed there.
        if (box.x0 < 2 || box.x1 > frame.width - 2 || box.y0 < (frame.top ?? 0) + 2) continue;
        if (placed.some((o) => box.x0 < o.x1 && box.x1 > o.x0 && box.y0 < o.y1 && box.y1 > o.y0)) continue;
        placed.push(box);
        shown.push({ ...m, text });
    }
    return shown;
}

