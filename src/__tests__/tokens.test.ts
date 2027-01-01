/**
 * Design tokens (revamp Step 1): one source of truth.
 * - AI Exposure and path colours are today's values, taken from theme.ts / mapPaths.ts.
 * - index.css declares exactly the variables tokens.ts lists, with the same values.
 * - The shader colours equal SHADER_COLORS, so a later switch changes nothing.
 * - Readable text tiers and the AI Exposure chips meet 4.5:1.
 * - The BoardUI bridge only points at FOJ tokens and overrides no Tailwind default.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { cubicBezier as motionCubicBezier } from 'motion/react';
import { RISK_BAND_COLORS, RISK_UNSCORED_HEX } from '../config/theme';
import { PATH_COLORS } from '../utils/mapPaths';
import { SHADER_COLORS } from '../config/constants';
import { color, cssVariables, duration, ease, EASE_POINTS, seconds, shader } from '../design/tokens';

const root = join(__dirname, '..');
const indexCss = readFileSync(join(root, 'index.css'), 'utf8');
const bridgeCss = readFileSync(join(root, 'design/boardui-bridge.css'), 'utf8');

/** The `--name: value;` pairs inside the Design tokens block of index.css. */
function tokenBlockVars(): Record<string, string> {
    const start = indexCss.indexOf('/* ── Design tokens');
    const end = indexCss.indexOf('\nbody,', start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const block = indexCss.slice(start, end).replace(/\/\*[\s\S]*?\*\//g, '');
    const out: Record<string, string> = {};
    for (const m of block.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
    return out;
}

// sRGB contrast (WCAG 2.x).
const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const lum = ([r, g, b]: number[]) => 0.2126 * channel(r / 255) + 0.7152 * channel(g / 255) + 0.0722 * channel(b / 255);
const contrast = (a: number[], b: number[]) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
};
/** color-mix(in srgb, fg p%, bg) as the bridge writes the chip backgrounds. */
const mix = (fg: string, p: number, bg: string) => rgb(fg).map((c, i) => c * p + rgb(bg)[i] * (1 - p));

describe('AI Exposure and path colours', () => {
    it('are imported from theme.ts and mapPaths.ts, unchanged', () => {
        expect(color.exposure.low).toBe(RISK_BAND_COLORS.safe);
        expect(color.exposure.mid).toBe(RISK_BAND_COLORS.hybrid);
        expect(color.exposure.high).toBe(RISK_BAND_COLORS.high);
        expect(color.exposure.unscored).toBe(RISK_UNSCORED_HEX);
        expect(color.path).toEqual(PATH_COLORS);
    });

    it('keep their exact values', () => {
        expect([color.exposure.low, color.exposure.mid, color.exposure.high, color.exposure.unscored])
            .toEqual(['#22c55e', '#f59e0b', '#ef4444', '#596b80']);
    });

    it('are not written as literals in tokens.ts', () => {
        const src = readFileSync(join(root, 'design/tokens.ts'), 'utf8');
        for (const hex of ['#22c55e', '#f59e0b', '#ef4444', '#596b80', '#38bdf8', '#a78bfa', '#f472b6', '#94a3b8']) {
            expect(src.toLowerCase()).not.toContain(hex);
        }
    });
});

describe('CSS variables mirror tokens.ts', () => {
    it('index.css declares every token with the same value', () => {
        const css = tokenBlockVars();
        for (const [name, value] of Object.entries(cssVariables())) {
            expect(css[name], name).toBe(value);
        }
    });

    it('index.css declares no token that tokens.ts does not list', () => {
        const expected = cssVariables();
        for (const name of Object.keys(tokenBlockVars())) expect(expected[name], name).toBeDefined();
    });

    it('the token block uses @theme static, so every variable reaches :root', () => {
        expect(indexCss).toMatch(/@theme static \{/);
    });
});

describe('shader colours', () => {
    it('equal today\'s SHADER_COLORS for every key SHADER_COLORS has', () => {
        for (const [key, value] of Object.entries(SHADER_COLORS)) {
            expect(shader[key as keyof typeof shader], key).toBe(value);
        }
    });

    it('carry the AI Exposure colours as GLSL vec3 literals', () => {
        expect(shader.EXPOSURE_LOW).toBe('vec3(0.133, 0.773, 0.369)');
        expect(shader.EXPOSURE_HIGH).toBe('vec3(0.937, 0.267, 0.267)');
        expect(shader.EXPOSURE_UNSCORED).toBe('vec3(0.35, 0.42, 0.5)');
    });
});

describe('motion', () => {
    it('one easing in three forms', () => {
        expect(ease.css).toBe('cubic-bezier(0.23, 1, 0.32, 1)');
        expect(ease.motion).toEqual([...EASE_POINTS]);
        const reference = motionCubicBezier(...EASE_POINTS);
        for (const t of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) expect(ease.fn(t)).toBeCloseTo(reference(t), 3);
    });

    it('durations in ms for CSS and seconds for GSAP / Motion', () => {
        expect(duration.base).toBe(200);
        expect(seconds('base')).toBe(0.2);
    });
});

describe('contrast (4.5:1 for readable text)', () => {
    const grounds = [color.ground.deep, color.ground.base, color.ground.inner, color.surface.raised];
    it.each(['primary', 'secondary', 'muted'] as const)('ink-%s on every ground', (tier) => {
        for (const g of grounds) expect(contrast(rgb(color.ink[tier]), rgb(g))).toBeGreaterThanOrEqual(4.5);
    });

    it('accent ink on every ground, and navy text on a solid cyan fill', () => {
        for (const g of grounds) expect(contrast(rgb(color.accent.ink), rgb(g))).toBeGreaterThanOrEqual(4.5);
        expect(contrast(rgb(color.accent.on), rgb(color.accent.base))).toBeGreaterThanOrEqual(4.5);
        expect(contrast(rgb(color.accent.on), rgb(color.accent.ink))).toBeGreaterThanOrEqual(4.5);
    });

    it('the AI Exposure chips (text in the band colour on its 14% tint)', () => {
        for (const c of [color.exposure.low, color.exposure.mid, color.exposure.high]) {
            expect(contrast(rgb(c), mix(c, 0.14, color.ground.deep))).toBeGreaterThanOrEqual(4.5);
        }
        expect(bridgeCss).toContain('--color-status-rose-background: color-mix(in srgb, var(--color-exposure-high) 14%, var(--color-ground));');
    });
});

describe('BoardUI bridge', () => {
    const defined = new Set([
        ...Object.keys(cssVariables()),
        ...[...bridgeCss.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]),
    ]);

    it('points only at variables that exist', () => {
        for (const m of bridgeCss.matchAll(/var\((--[\w-]+)\)/g)) expect(defined.has(m[1]), m[1]).toBe(true);
    });

    it('uses no raw colour: every colour is an FOJ token', () => {
        const body = bridgeCss.replace(/\/\*[\s\S]*?\*\//g, '');
        expect(body).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    });

    it('overrides no Tailwind default name, so no existing class changes', () => {
        const names = [...bridgeCss.matchAll(/^\s*(--[\w-]+)\s*:/gm)].map((m) => m[1]);
        const palette = /^--color-(slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white)(-\d+)?$/;
        const defaults = /^--(radius|shadow|text|font|blur|ease)-(xs|sm|md|lg|xl|2xl|3xl|4xl|2xs|base|sans|serif|mono|in|out|in-out|none|inner)$/;
        for (const n of names) {
            expect(palette.test(n), n).toBe(false);
            expect(defaults.test(n), n).toBe(false);
        }
        expect(names).not.toContain('--font-sans');
        expect(names).not.toContain('--spacing');
    });
});
