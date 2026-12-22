/**
 * Which 3D map label a pointer is on (WorldMarkers' canvas hit test). The labels
 * are pointer-events:none, so this test, not their box, is their tap target.
 *
 * Step 5 (WCAG 2.5.8): a family or field name reaches at least 44px tall on touch
 * and 24px with a mouse, unseen (a family name has reached 44px since the zoom
 * labels; that stays). A job label is its own box. A label's drawn box always
 * wins; where only the unseen reach is hit, the label whose box edge is nearest
 * wins, so neighbouring names never share a point.
 */

/** Half the tap height a family name always has, and a field name has on touch (44px in all). */
export const NAME_HIT_HALF_HEIGHT_TOUCH_PX = 22;
/** Half the height a field name reaches with a mouse or pen (24px in all). */
export const NAME_HIT_HALF_HEIGHT_MOUSE_PX = 12;

export type LabelHitKind = 'family' | 'region' | 'peak';

export interface LabelHitBox {
    kind: LabelHitKind;
    /** Centre on screen, canvas pixels. */
    x: number;
    y: number;
    /** Half the drawn box. */
    halfX: number;
    halfY: number;
}

/** How far above and below its centre a label takes a pointer. */
export function labelReachHalfHeight(box: LabelHitBox, touch: boolean): number {
    if (box.kind === 'family') return Math.max(box.halfY, NAME_HIT_HALF_HEIGHT_TOUCH_PX);
    if (box.kind === 'region') return Math.max(box.halfY, touch ? NAME_HIT_HALF_HEIGHT_TOUCH_PX : NAME_HIT_HALF_HEIGHT_MOUSE_PX);
    return box.halfY;
}

/** The label under (x, y): the first whose drawn box holds it, else the one whose unseen reach holds it and whose box is nearest. */
export function pickLabel<T>(labels: Iterable<[T, LabelHitBox]>, x: number, y: number, touch: boolean): T | null {
    let best: T | null = null;
    let bestGap = Infinity;
    for (const [item, box] of labels) {
        if (Math.abs(x - box.x) > box.halfX) continue;
        const dy = Math.abs(y - box.y);
        if (dy <= box.halfY) return item;
        const gap = dy - box.halfY;
        if (dy <= labelReachHalfHeight(box, touch) && gap < bestGap) {
            best = item;
            bestGap = gap;
        }
    }
    return best;
}
