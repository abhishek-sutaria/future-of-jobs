/**
 * Design tokens: the one source of truth for colour, glass, type, radii,
 * spacing and motion across the revamp (docs: DESIGN.md).
 *
 * src/index.css mirrors these as CSS variables (the "Design tokens" block);
 * src/__tests__/tokens.test.ts fails if the two ever differ, so change a value
 * here and in index.css together.
 *
 * Meaning colours are imported, never copied: AI Exposure from config/theme.ts,
 * path steps from utils/mapPaths.ts. Their values do not change in the revamp.
 *
 * Foundation only (revamp Step 1): no existing screen reads this file yet.
 */
import { RISK_BAND_COLORS, RISK_UNSCORED_HEX, RISK_UNSCORED_RGB } from '../config/theme';
import { PATH_COLORS } from '../utils/mapPaths';

// ── Colour ──────────────────────────────────────────────────────────────────

export const color = {
  /** The navy ground behind everything: today's radial page ground and app ground. */
  ground: {
    deep: '#0a0e17',
    base: '#101828',
    inner: '#111b2b',
  },
  /** Surfaces that sit on the ground. */
  surface: {
    /** Dialogs and the role panel: the ground navy at 95% (Iteration 2, Step 4c: one dark, slightly blue colour for every window; was gray-900). */
    panel: 'rgba(10, 14, 23, 0.95)',
    /** Opaque raised surface: tooltips, the selected segment, menus. */
    raised: '#1b2436',
    /** A faint tint for tracks and grouped controls (white at 3%). */
    tint: 'rgba(255, 255, 255, 0.03)',
    hover: 'rgba(255, 255, 255, 0.06)',
    active: 'rgba(255, 255, 255, 0.09)',
  },
  /** Glass chrome floating over the 3D scene (year slider, legend). */
  glass: {
    fill: 'rgba(10, 14, 23, 0.6)',
    /** The 1px hairline edge every glass surface carries. */
    edge: 'rgba(255, 255, 255, 0.08)',
    edgeStrong: 'rgba(255, 255, 255, 0.14)',
    /** Cyan hairline for chrome that belongs to the map. */
    edgeAccent: 'rgba(34, 211, 238, 0.25)',
  },
  /** Text. Every readable tier meets 4.5:1 on ground and raised surfaces (tokens.test.ts). */
  ink: {
    primary: '#ffffff',
    secondary: '#d1d5db',
    muted: '#9ca3af',
    /** Disabled text and icons only (3.7:1); never for readable text. */
    disabled: '#6b7280',
  },
  /** The one accent: Signal Cyan. */
  accent: {
    base: '#06b6d4',
    /** Cyan for text and focus rings on the dark ground (9.8:1). */
    ink: '#22d3ee',
    deep: '#0891b2',
    /** Selected tint behind cyan text. */
    soft: 'rgba(6, 182, 212, 0.16)',
    /** Text on a solid cyan fill (navy, 7.9:1 on #06b6d4). */
    on: '#0a0e17',
  },
  /** AI Exposure: imported from config/theme.ts, unchanged. Green, amber and red mean this and nothing else. */
  exposure: {
    low: RISK_BAND_COLORS.safe,
    mid: RISK_BAND_COLORS.hybrid,
    high: RISK_BAND_COLORS.high,
    unscored: RISK_UNSCORED_HEX,
  },
  /** Career path steps: imported from utils/mapPaths.ts, unchanged. */
  path: {
    up: PATH_COLORS.up,
    same: PATH_COLORS.same,
    down: PATH_COLORS.down,
    none: PATH_COLORS.none,
  },
  /**
   * The 2D US map (MapView), values as shipped (iteration 2 moved them here): the
   * ground, the employment ramp from slate to cyan, grey for a state with no BLS
   * number, state edges and hover, the state markers and their labels.
   */
  map: {
    ground: '#0f172a',
    low: '#1e293b',
    high: '#0e7490',
    noData: '#3f3f46',
    edge: '#334155',
    hover: '#0891b2',
    marker: 'rgba(8, 145, 178, 0.25)',
    markerEdge: 'rgba(8, 145, 178, 0.6)',
    label: '#cbd5e1',
  },
} as const;

// ── Glass ───────────────────────────────────────────────────────────────────

export const glass = {
  fill: color.glass.fill,
  /** backdrop-filter blur (Tailwind backdrop-blur-xl, as the slider and legend use today). */
  blur: '24px',
  edge: color.glass.edge,
  /** A soft light along the top edge, drawn as an inset shadow. */
  sheen: 'inset 0 1px 0 0 rgba(255, 255, 255, 0.06)',
  /** The drop under floating glass. */
  shadow: '0 12px 32px -12px rgba(0, 0, 0, 0.6)',
} as const;

/**
 * Iteration 2: the one glass button. Every control in the chrome (the dock, the
 * fields bar, Reset view, the Sources / Status pill, the Role Selector, the phone
 * More sheet rows, the role panel's actions) is this height, radius, fill and
 * hairline, with the same blur; the one that is on (the current view, a pressed
 * toggle) takes the accent tint. Icons take the text colour. index.css draws it
 * as `.glass-control` (a button on its own) and `.glass-item` (a button inside a
 * glass group, which shares the group's fill instead of stacking a second one).
 */
export const control = {
  height: '40px',
  /** On a touch screen (pointer: coarse). */
  heightTouch: '44px',
  /** A capsule: the dock is a pill, so every button in and beside it is one too. */
  radius: '9999px',
  fill: 'rgba(255, 255, 255, 0.06)',
  fillHover: 'rgba(255, 255, 255, 0.1)',
  edge: 'rgba(255, 255, 255, 0.1)',
  /** The accent tint of the control that is on. */
  activeFill: 'rgba(6, 182, 212, 0.16)',
  activeFillHover: 'rgba(6, 182, 212, 0.26)',
  activeEdge: 'rgba(34, 211, 238, 0.35)',
  blur: '16px',
} as const;

// ── Type ────────────────────────────────────────────────────────────────────

export const font = {
  /** Headings (h1 to h6, brand line). Loaded in index.css. */
  heading: "'Outfit', sans-serif",
  /** Everything else. Loaded in index.css. */
  body: "'Inter', sans-serif",
} as const;

export interface TypeStyle {
  size: string;
  lineHeight: string;
  weight: number;
  letterSpacing: string;
}

/** The type scale as shipped today (DESIGN.md, Typography). */
export const type = {
  display: { size: '2.25rem', lineHeight: '1.1', weight: 600, letterSpacing: '-0.025em' },
  headline: { size: '1.5rem', lineHeight: '1.2', weight: 700, letterSpacing: '0em' },
  title: { size: '1.125rem', lineHeight: '1.3', weight: 600, letterSpacing: '0.025em' },
  body: { size: '0.875rem', lineHeight: '1.5', weight: 400, letterSpacing: '0em' },
  label: { size: '0.75rem', lineHeight: '1', weight: 600, letterSpacing: '0.05em' },
  micro: { size: '0.625rem', lineHeight: '1.3', weight: 600, letterSpacing: '0.05em' },
} as const satisfies Record<string, TypeStyle>;

// ── Shape and space ─────────────────────────────────────────────────────────

export const radius = {
  /** Chips and buttons inside a group. */
  chip: '6px',
  /** Standalone buttons and inputs. */
  control: '8px',
  /** Cards and the paths box. */
  card: '12px',
  /** Dialogs, the slider and the legend. */
  panel: '16px',
  pill: '9999px',
} as const;

/** A 4px rhythm. `touch` is the minimum target on touch screens. */
export const space = {
  xs: '4px',
  sm: '8px',
  md: '12px',
  lg: '16px',
  xl: '24px',
  '2xl': '32px',
  touch: '44px',
} as const;

// ── Motion ──────────────────────────────────────────────────────────────────

/** The one easing curve (a strong ease-out), as cubic-bezier control points. */
export const EASE_POINTS = [0.23, 1, 0.32, 1] as const;

/** Durations in milliseconds (CSS). Use `seconds()` for GSAP and Motion. */
export const duration = {
  fast: 150,
  base: 200,
  slow: 300,
  slower: 500,
} as const;

export type DurationName = keyof typeof duration;

/** A duration in seconds, the unit GSAP and Motion take. */
export const seconds = (name: DurationName): number => duration[name] / 1000;

/**
 * The easing curve as a function of t in 0..1, for GSAP (`ease: easeFn`) and
 * anything else that takes a timing function. Same curve as `ease.css`.
 */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const ax = 3 * x1 - 3 * x2 + 1, bx = 3 * x2 - 6 * x1, cx = 3 * x1;
  const ay = 3 * y1 - 3 * y2 + 1, by = 3 * y2 - 6 * y1, cy = 3 * y1;
  const sampleX = (s: number) => ((ax * s + bx) * s + cx) * s;
  const sampleY = (s: number) => ((ay * s + by) * s + cy) * s;
  const slopeX = (s: number) => (3 * ax * s + 2 * bx) * s + cx;
  return (t: number) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    // Newton-Raphson, then bisection if the slope is too flat to trust.
    let s = t;
    for (let i = 0; i < 8; i++) {
      const err = sampleX(s) - t;
      if (Math.abs(err) < 1e-6) return sampleY(s);
      const d = slopeX(s);
      if (Math.abs(d) < 1e-6) break;
      s -= err / d;
    }
    let lo = 0, hi = 1;
    s = t;
    for (let i = 0; i < 40; i++) {
      const x = sampleX(s);
      if (Math.abs(x - t) < 1e-6) break;
      if (x < t) lo = s; else hi = s;
      s = (lo + hi) / 2;
    }
    return sampleY(s);
  };
}

export const ease = {
  /** For CSS `transition-timing-function` / `animation-timing-function`. */
  css: `cubic-bezier(${EASE_POINTS.join(', ')})`,
  /** For Motion (`transition={{ ease: ease.motion }}`). */
  motion: [...EASE_POINTS] as [number, number, number, number],
  /** For GSAP (`gsap.to(el, { ease: ease.fn })`). */
  fn: cubicBezier(...EASE_POINTS),
} as const;

/** True when the visitor asked the system for less motion. */
export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── 3D shaders ──────────────────────────────────────────────────────────────

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** A GLSL vec3 literal from 0..1 channels, in the same form as SHADER_COLORS. */
export function glslVec3(rgb: readonly [number, number, number]): string {
  return `vec3(${rgb.map((c) => formatGlsl(round3(c))).join(', ')})`;
}
function formatGlsl(n: number): string {
  return Number.isInteger(n) ? n.toFixed(1) : String(n);
}

/** 0..1 channels from a #rrggbb colour. */
export function hexToRgb01(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
}

/**
 * The colours the 3D shaders need, in the form config/constants.ts
 * SHADER_COLORS uses (GLSL vec3 literals), keyed the same way. The values equal
 * today's SHADER_COLORS (tokens.test.ts), so pointing SHADER_COLORS at these in
 * a later step changes nothing on screen until a value here is changed on purpose.
 */
export const shader = {
  TERRAIN_DEFAULT: 'vec3(0.05, 0.1, 0.2)',
  TERRAIN_BASE: 'vec3(0.06, 0.09, 0.13)',
  GRID: 'vec3(0.2, 0.25, 0.35)',
  ISOLINE_DARK: 'vec3(0.3, 0.4, 0.5)',
  ISOLINE_BRIGHT: 'vec3(1.0)',
  CURSOR: 'vec3(0.3, 0.5, 0.7)',
  RIM_LIGHTING: 'vec3(0.2, 0.3, 0.4)',
  /** AI Exposure as 0..1 channels for a uniform (terrain ramp stops), from config/theme.ts. */
  EXPOSURE_LOW: glslVec3(hexToRgb01(RISK_BAND_COLORS.safe)),
  EXPOSURE_MID: glslVec3(hexToRgb01(RISK_BAND_COLORS.hybrid)),
  EXPOSURE_HIGH: glslVec3(hexToRgb01(RISK_BAND_COLORS.high)),
  EXPOSURE_UNSCORED: glslVec3(RISK_UNSCORED_RGB),
  /** Revamp Step 2 look. The cool rim on every peak: the UI accent. */
  RIM_ACCENT: glslVec3(hexToRgb01(color.accent.base)),
  /** The landing's contour lines (the look test's line colour, foj-look-test/index.html). */
  LANDING_LINE: glslVec3(hexToRgb01('#a9c3dc')),
  /** The scan band that sweeps the terrain as the colours come in: accent ink. */
  SCAN: glslVec3(hexToRgb01(color.accent.ink)),
  /** What fog and the landing fade into: the page ground behind the canvas. */
  GROUND: glslVec3(hexToRgb01(color.ground.deep)),
} as const;

// ── CSS mirror ──────────────────────────────────────────────────────────────

/**
 * Every token as the CSS variable index.css declares for it. tokens.test.ts
 * reads index.css and checks the two match exactly, both ways.
 */
export function cssVariables(): Record<string, string> {
  const v: Record<string, string> = {
    '--color-ground': color.ground.deep,
    '--color-ground-base': color.ground.base,
    '--color-ground-inner': color.ground.inner,
    '--color-surface-panel': color.surface.panel,
    '--color-surface-raised': color.surface.raised,
    '--color-surface-tint': color.surface.tint,
    '--color-surface-hover': color.surface.hover,
    '--color-surface-active': color.surface.active,
    '--color-glass-fill': color.glass.fill,
    '--color-glass-edge': color.glass.edge,
    '--color-glass-edge-strong': color.glass.edgeStrong,
    '--color-glass-edge-accent': color.glass.edgeAccent,
    '--color-ink': color.ink.primary,
    '--color-ink-secondary': color.ink.secondary,
    '--color-ink-muted': color.ink.muted,
    '--color-ink-disabled': color.ink.disabled,
    '--color-accent': color.accent.base,
    '--color-accent-ink': color.accent.ink,
    '--color-accent-deep': color.accent.deep,
    '--color-accent-soft': color.accent.soft,
    '--color-on-accent': color.accent.on,
    '--color-exposure-low': color.exposure.low,
    '--color-exposure-mid': color.exposure.mid,
    '--color-exposure-high': color.exposure.high,
    '--color-exposure-unscored': color.exposure.unscored,
    '--color-path-up': color.path.up,
    '--color-path-same': color.path.same,
    '--color-path-down': color.path.down,
    '--color-path-none': color.path.none,
    '--color-map-ground': color.map.ground,
    '--color-map-low': color.map.low,
    '--color-map-high': color.map.high,
    '--color-map-no-data': color.map.noData,
    '--color-map-edge': color.map.edge,
    '--color-map-hover': color.map.hover,
    '--color-map-marker': color.map.marker,
    '--color-map-marker-edge': color.map.markerEdge,
    '--color-map-label': color.map.label,
    '--font-heading': font.heading,
    '--font-body': font.body,
    '--radius-chip': radius.chip,
    '--radius-control': radius.control,
    '--radius-card': radius.card,
    '--radius-panel': radius.panel,
    '--radius-pill': radius.pill,
    '--blur-glass': glass.blur,
    '--shadow-glass': `${glass.sheen}, ${glass.shadow}`,
    '--ease-foj': ease.css,
    '--spacing-touch': space.touch,
    '--glass-sheen': glass.sheen,
    '--glass-shadow': glass.shadow,
    '--control-h': control.height,
    '--control-h-touch': control.heightTouch,
    '--control-radius': control.radius,
    '--control-fill': control.fill,
    '--control-fill-hover': control.fillHover,
    '--control-edge': control.edge,
    '--control-active-fill': control.activeFill,
    '--control-active-fill-hover': control.activeFillHover,
    '--control-active-edge': control.activeEdge,
    '--control-blur': control.blur,
  };
  for (const [name, s] of Object.entries(type)) {
    v[`--text-foj-${name}`] = s.size;
    v[`--text-foj-${name}--line-height`] = s.lineHeight;
    v[`--text-foj-${name}--font-weight`] = String(s.weight);
    v[`--text-foj-${name}--letter-spacing`] = s.letterSpacing;
  }
  for (const [name, value] of Object.entries(space)) v[`--space-${name}`] = value;
  for (const [name, ms] of Object.entries(duration)) v[`--duration-${name}`] = `${ms}ms`;
  return v;
}
