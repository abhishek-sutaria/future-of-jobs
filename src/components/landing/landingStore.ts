import { create } from 'zustand';
import { UI, YEAR_MAX, YEAR_MIN } from '../../config/constants';
import { INTRO_CLOSED_EVENT } from '../../utils/installTip';
import { INDEX_CONTINENTS, OCCUPATION_INDEX } from '../../utils/occupationIndex';
import type { Job } from '../../types';
import { getRoleEntries, type RoleEntry } from '../../utils/roles';
import { lookUniforms, resetLook } from '../world/sceneLook';
import { useWorldStore } from '../../worldStore';

/**
 * The landing (revamp Step 2): the first screen, over the real 3D scene in its
 * lines-only look. It replaces IntroModal as the first screen and does what
 * closing IntroModal did: remembers the visit (UI.INTRO_STORAGE_KEY) and fires
 * INTRO_CLOSED_EVENT, which the iPhone install tip waits for.
 *
 * - intro:   the landing is up; the scene is held top-down in lines only.
 * - leaving: Explore was pressed (or a returning visitor's scene got ready):
 *            the camera glides to the home framing while the colour comes in.
 * - off:     the plain landscape.
 */
export type LandingPhase = 'intro' | 'leaving' | 'off';

export interface LandingStart {
    phase: 'intro' | 'off';
    /** A returning visitor: dissolve on its own once the scene is ready. */
    auto: boolean;
}

/**
 * Who sees the landing. A first visit to the map does. A returning visitor
 * sees it only until the scene is ready, then it dissolves on its own. A
 * shared link (any page but the map, or a sign-in link coming back with its
 * token in the hash) skips it.
 */
export function initialLandingPhase(opts: { seen: boolean; route: string; hash: string }): LandingStart {
    if (opts.route !== 'map') return { phase: 'off', auto: false };
    if (/access_token=|error_description=/.test(opts.hash)) return { phase: 'off', auto: false };
    return { phase: 'intro', auto: opts.seen };
}

/** The landing's numbers, all counted from the data: occupations, fields, and the year range. */
export function landingStats(): { jobs: number; fields: number; from: number; to: number } {
    return {
        jobs: OCCUPATION_INDEX._meta.counts.occupations,
        fields: INDEX_CONTINENTS.length,
        from: YEAR_MIN,
        to: YEAR_MAX,
    };
}

/**
 * The titles the split-flap hero cycles through: the largest jobs by BLS
 * employment (2025), from the store's roles. Titles longer than the board is
 * wide are passed over, so none is cut off.
 */
export function landingTitles(jobs: readonly Job[], count = 8, maxLength = 22): RoleEntry[] {
    return getRoleEntries(jobs)
        .filter((e) => e.ep2025 != null && e.title.length <= maxLength)
        .sort((a, b) => (b.ep2025 ?? 0) - (a.ep2025 ?? 0))
        .slice(0, count);
}

// ── Timeline ───────────────────────────────────────────────────────────────

/** Seconds, after the look test's timeline (foj-look-test/index.html `enter`). */
export const LANDING_TIMELINE = {
    /** The camera glides from top-down to the home framing. */
    camera: { start: 0.15, length: 2.6 },
    /** The AI Exposure colours come in. */
    colour: { start: 0.7, length: 2.0 },
    /** The scan band crosses the map, back to front, while they do. */
    scan: { start: 0.7, length: 1.9 },
    total: 2.9,
} as const;

/**
 * Slow devices get the same move, shorter. While the landing waits, the scene
 * keeps the last frame times; if their median is above SLOW_FRAME_MS (under
 * ~50 fps), the Explore move plays at 1/SLOW_TIME_SCALE speed: 2.9s becomes
 * about 1.6s, so fewer frames can drop. Same path and keyframes, never skipped.
 */
export const SLOW_FRAME_MS = 20;
export const SLOW_TIME_SCALE = 0.55;
/** Frames needed before the median is trusted. */
export const SLOW_MIN_SAMPLES = 30;

/** 1 for a normal device, SLOW_TIME_SCALE when the landing's frames ran slow. */
export function exploreTimeScale(frameMs: readonly number[]): number {
    if (frameMs.length < SLOW_MIN_SAMPLES) return 1;
    const sorted = [...frameMs].sort((a, b) => a - b);
    const mid = sorted.length >> 1;
    const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    return median > SLOW_FRAME_MS ? SLOW_TIME_SCALE : 1;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const span = (t: number, s: { start: number; length: number }) => clamp01((t - s.start) / s.length);
/** power3.inOut, as the look test's camera. */
export const ease3 = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
/** power2.inOut, as the look test's colour fade. */
const ease2 = (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2);

export interface LandingFrame {
    /** 0 = top-down, 1 = home framing, eased. */
    camera: number;
    /** The blend uniform: 0 = lines only, 1 = full colour. */
    look: number;
    /** The scan band's screen z. */
    scanZ: number;
    /** How strongly the band draws. */
    scanAmt: number;
    done: boolean;
}

/**
 * Where the Explore move is `t` seconds in, over a map spanning z0 to z1.
 * `reduced`: no move at all, the end state at once (the overlay just fades).
 */
export function landingFrame(t: number, z0: number, z1: number, reduced: boolean): LandingFrame {
    if (reduced || t >= LANDING_TIMELINE.total) return { camera: 1, look: 1, scanZ: z1 + 4, scanAmt: 0, done: true };
    const L = LANDING_TIMELINE;
    const scan = span(t, L.scan);
    return {
        camera: ease3(span(t, L.camera)),
        look: ease2(span(t, L.colour)),
        scanZ: z0 - 4 + (z1 - z0 + 8) * scan,
        // In over the first tenth of the sweep, out over the last.
        scanAmt: t < L.scan.start ? 0 : Math.min(clamp01(scan / 0.1), clamp01((1 - scan) / 0.1)),
        done: false,
    };
}

// ── Store ──────────────────────────────────────────────────────────────────

export type LandingExit = 'explore' | 'job' | 'skip';

interface LandingState {
    phase: LandingPhase;
    auto: boolean;
    /** The 3D scene has drawn its first frames (LandingDirector). */
    ready: boolean;
    exit: LandingExit | null;
    /** The job picked on the landing, opened once the landing has gone. */
    pendingRole: RoleEntry | null;
    setReady: () => void;
    /** Explore: the full move (or a plain fade under reduced motion). */
    explore: () => void;
    /** A job picked in the landing's search: dissolve, then open it through the usual selection. */
    chooseRole: (role: RoleEntry) => void;
    /** Esc: straight to the landscape. */
    skip: () => void;
    /** The director has finished the move. */
    finish: () => void;
}

function readSeen(): boolean {
    try {
        return typeof localStorage !== 'undefined' && localStorage.getItem(UI.INTRO_STORAGE_KEY) != null;
    } catch {
        return false;
    }
}

function rememberVisit(): void {
    try {
        localStorage.setItem(UI.INTRO_STORAGE_KEY, '1');
    } catch {
        // Private mode: the landing shows again next time, nothing else changes.
    }
    // The iPhone install tip waits for this, as it waited for IntroModal.
    if (typeof window !== 'undefined') window.dispatchEvent(new Event(INTRO_CLOSED_EVENT));
}

function bootState(): Pick<LandingState, 'phase' | 'auto'> {
    if (typeof window === 'undefined') return { phase: 'off', auto: false };
    const path = window.location.pathname.replace(/\/+$/, '');
    const start = initialLandingPhase({
        seen: readSeen(),
        route: path === '/dashboard' ? 'dashboard' : 'map',
        hash: window.location.hash,
    });
    return start;
}

export const useLandingStore = create<LandingState>((set, get) => ({
    ...bootState(),
    ready: false,
    exit: null,
    pendingRole: null,
    setReady: () => {
        if (!get().ready) set({ ready: true });
    },
    explore: () => {
        if (get().phase !== 'intro') return;
        set({ phase: 'leaving', exit: 'explore' });
    },
    chooseRole: (role) => {
        if (get().phase === 'off') {
            useWorldStore.getState().openRole(role);
            return;
        }
        set({ phase: 'leaving', exit: 'job', pendingRole: role });
    },
    skip: () => {
        if (get().phase === 'off') return;
        set({ phase: 'leaving', exit: 'skip' });
    },
    finish: () => {
        if (get().phase === 'off') return;
        const role = get().pendingRole;
        resetLook();
        set({ phase: 'off', pendingRole: null });
        rememberVisit();
        if (role) {
            // One frame of the plain landscape first, so the canvas behind the panel is the landscape.
            const open = () => useWorldStore.getState().openRole(role);
            if (typeof requestAnimationFrame === 'function') requestAnimationFrame(open);
            else open();
        }
    },
}));

// The scene starts in the landing's look when the landing is up.
if (useLandingStore.getState().phase !== 'off') lookUniforms.uLook.value = 0;
