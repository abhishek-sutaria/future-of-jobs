/**
 * Paths mode's numbered pins: where each target's pin sits on screen.
 *
 * A pin is a 20px circle centred exactly on its line's end. Pins that would
 * overlap are spread apart horizontally, PIN_GAP px apart, around their shared
 * centre, and each moved pin keeps a leader line to its exact line end. Pure
 * and deterministic: the same ends give the same pins, whatever the order the
 * frames come in. All buffers belong to a PinLayout made once per set of lines,
 * so laying pins out each frame allocates nothing.
 */

export const PIN_SIZE = 20;
export const PIN_GAP = 2;
/** Centre to centre of two neighbours in a spread row. */
export const PIN_PITCH = PIN_SIZE + PIN_GAP;
/**
 * The most pins in one row of a spread group. A bigger group takes more rows,
 * one pitch apart, so a cluster of lines ending at one spot stays a block, not
 * a strip wider than the screen.
 */
export const PIN_ROW_MAX = 10;
/** A pin this far (px) from its line end gets a leader line. */
export const LEADER_MIN_PX = 0.75;

/** The pin shown for the target at `index` in shown (O*NET) order: 1, 2, 3... */
export const pinNumber = (index: number): number => index + 1;

export interface PinLayout {
    /** How many pins (targets) the buffers hold. */
    readonly count: number;
    /** Line ends on screen, written by the caller (NaN: not on screen, no pin). */
    readonly endX: Float32Array;
    readonly endY: Float32Array;
    /** Pin centres. */
    readonly x: Float32Array;
    readonly y: Float32Array;
    /** 1 when the pin was moved off its end and needs a leader line. */
    readonly leader: Uint8Array;
    /** Scratch: union-find parents and the members of one group, in order. */
    readonly parent: Int32Array;
    readonly order: Int32Array;
}

export function createPinLayout(count: number): PinLayout {
    return {
        count,
        endX: new Float32Array(count),
        endY: new Float32Array(count),
        x: new Float32Array(count),
        y: new Float32Array(count),
        leader: new Uint8Array(count),
        parent: new Int32Array(count),
        order: new Int32Array(count),
    };
}

function find(parent: Int32Array, i: number): number {
    let root = i;
    while (parent[root] !== root) root = parent[root];
    while (parent[i] !== root) {
        const next = parent[i];
        parent[i] = root;
        i = next;
    }
    return root;
}

/** Whether pin `a` sorts after pin `b`: by end y then x then index (`byY`), or by end x then y then index. */
function after(layout: PinLayout, a: number, b: number, byY: boolean): boolean {
    const { endX, endY } = layout;
    const pa = byY ? endY[a] : endX[a];
    const pb = byY ? endY[b] : endX[b];
    if (pa !== pb) return pa > pb;
    const qa = byY ? endX[a] : endY[a];
    const qb = byY ? endX[b] : endY[b];
    if (qa !== qb) return qa > qb;
    return a > b;
}

/**
 * Fills layout.x / y / leader from layout.endX / endY.
 *
 * Pins closer than PIN_PITCH join one group (and stay in it). A group of m pins
 * becomes a row centred on the mean of its ends (PIN_ROW_MAX to a row, more
 * rows one pitch apart for a bigger group): left to right in the ends' own
 * left-to-right order (ties by index), PIN_PITCH apart. That row can touch a
 * neighbour, which then joins the group, so it repeats until no two pins of
 * different groups are closer than PIN_PITCH. A group only ever grows, so it
 * ends.
 */
export function layoutPins(layout: PinLayout): void {
    const { count, endX, endY, x, y, leader, parent, order } = layout;
    for (let i = 0; i < count; i++) {
        parent[i] = i;
        x[i] = endX[i];
        y[i] = endY[i];
    }
    const limit = PIN_PITCH - 1e-4;
    for (let pass = 0; pass <= count; pass++) {
        let joined = false;
        for (let i = 0; i < count; i++) {
            if (Number.isNaN(x[i])) continue;
            for (let j = i + 1; j < count; j++) {
                if (Number.isNaN(x[j])) continue;
                const a = find(parent, i);
                const b = find(parent, j);
                if (a === b || Math.hypot(x[i] - x[j], y[i] - y[j]) >= limit) continue;
                // The lower index is the root, so a group is named by its first pin.
                if (a < b) parent[b] = a;
                else parent[a] = b;
                joined = true;
            }
        }
        if (!joined) break;
        for (let root = 0; root < count; root++) {
            if (parent[root] !== root || Number.isNaN(endX[root])) continue;
            // This group's members, by end y then x then index (an insertion sort: groups are small).
            let m = 0;
            for (let i = root; i < count; i++) {
                if (Number.isNaN(endX[i]) || find(parent, i) !== root) continue;
                let k = m++;
                while (k > 0 && after(layout, order[k - 1], i, true)) {
                    order[k] = order[k - 1];
                    k--;
                }
                order[k] = i;
            }
            if (m < 2) continue;
            let cx = 0;
            let cy = 0;
            for (let k = 0; k < m; k++) {
                cx += endX[order[k]];
                cy += endY[order[k]];
            }
            cx /= m;
            cy /= m;
            // Rows of an even size, top to bottom by end y; inside a row, left to right by end x.
            const rows = Math.ceil(m / PIN_ROW_MAX);
            const per = Math.ceil(m / rows);
            for (let r = 0; r < rows; r++) {
                const from = r * per;
                const to = Math.min(m, from + per);
                for (let a = from + 1; a < to; a++) {
                    const id = order[a];
                    let k = a;
                    while (k > from && after(layout, order[k - 1], id, false)) {
                        order[k] = order[k - 1];
                        k--;
                    }
                    order[k] = id;
                }
                for (let a = from; a < to; a++) {
                    x[order[a]] = cx + (a - from - (to - from - 1) / 2) * PIN_PITCH;
                    y[order[a]] = cy + (r - (rows - 1) / 2) * PIN_PITCH;
                }
            }
        }
    }
    for (let i = 0; i < count; i++) {
        leader[i] = Math.hypot(x[i] - endX[i], y[i] - endY[i]) > LEADER_MIN_PX ? 1 : 0;
    }
}
