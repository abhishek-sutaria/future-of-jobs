import { describe, it, expect } from 'vitest';
import { labelReachHalfHeight, pickLabel, NAME_HIT_HALF_HEIGHT_MOUSE_PX, NAME_HIT_HALF_HEIGHT_TOUCH_PX, type LabelHitBox } from '../components/world/labelHit';

/** Step 5 (WCAG 2.5.8): family and field names on the 3D map take a pointer 44px tall on touch, 24px with a mouse, unseen. */
const box = (kind: LabelHitBox['kind'], x: number, y: number, halfX = 30, halfY = 9): LabelHitBox => ({ kind, x, y, halfX, halfY });

describe('3D map label hit test', () => {
    it('a field name (18px tall) takes a pointer 44px tall on touch and 24px with a mouse', () => {
        const field = box('region', 100, 100);
        expect(2 * labelReachHalfHeight(field, true)).toBe(44);
        expect(2 * labelReachHalfHeight(field, false)).toBe(24);
        expect(pickLabel([['f', field]], 100, 100 + NAME_HIT_HALF_HEIGHT_TOUCH_PX, true)).toBe('f');
        expect(pickLabel([['f', field]], 100, 100 + NAME_HIT_HALF_HEIGHT_TOUCH_PX + 1, true)).toBeNull();
        expect(pickLabel([['f', field]], 100, 100 - NAME_HIT_HALF_HEIGHT_MOUSE_PX, false)).toBe('f');
        expect(pickLabel([['f', field]], 100, 100 - NAME_HIT_HALF_HEIGHT_MOUSE_PX - 1, false)).toBeNull();
        // Never wider than its box.
        expect(pickLabel([['f', field]], 131, 100, true)).toBeNull();
    });

    it('a family name keeps its 44px with any pointer; a job label is its own box; a tall label keeps its height', () => {
        expect(2 * labelReachHalfHeight(box('family', 0, 0), false)).toBe(44);
        expect(2 * labelReachHalfHeight(box('peak', 0, 0), true)).toBe(18);
        expect(2 * labelReachHalfHeight(box('region', 0, 0, 30, 25), true)).toBe(50);
    });

    it("a drawn box always wins over a neighbour's unseen reach", () => {
        // A field name's reach covers the job label just under it; the job label's own box wins.
        const field = box('region', 100, 100);
        const job = box('peak', 100, 118);
        expect(pickLabel([['field', field], ['job', job]], 100, 116, true)).toBe('job');
        expect(pickLabel([['job', job], ['field', field]], 100, 108, true)).toBe('field');
    });

    it("two neighbours' reaches never share a point: the nearer box wins", () => {
        // 30px apart centre to centre, 18px boxes: a 12px gap, both reaches (22px) span it.
        const a = box('region', 100, 100);
        const b = box('region', 100, 130);
        for (let y = 110; y <= 120; y++) {
            const hit = pickLabel([['a', a], ['b', b]], 100, y, true);
            const hitRev = pickLabel([['b', b], ['a', a]], 100, y, true);
            expect(hit).toBe(y < 115 ? 'a' : y > 115 ? 'b' : hit);
            if (y !== 115) expect(hitRev).toBe(hit);
        }
    });
});
