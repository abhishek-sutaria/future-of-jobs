// @vitest-environment jsdom
/**
 * Revamp kit page (Step 1): reachable only with ?kit=1 through a lazy import,
 * renders every copied component, marks sample numbers, and honours
 * prefers-reduced-motion in every animated piece.
 */
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync, readdirSync } from 'fs';
import { join } from 'path';
import { SCORE_COUNTS } from '../utils/blsScores';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const src = join(__dirname, '..');
const kitDir = join(src, 'components/kit');

let host: HTMLDivElement;
let root: Root;

function stubBrowser(reduce: boolean) {
    const mm = (query: string) => ({
        matches: reduce && query.includes('prefers-reduced-motion: reduce'),
        media: query,
        onchange: null,
        addEventListener() {},
        removeEventListener() {},
        addListener() {},
        removeListener() {},
        dispatchEvent: () => false,
    });
    vi.stubGlobal('matchMedia', mm);
    window.matchMedia = mm as unknown as typeof window.matchMedia;
    class Observer {
        observe() {}
        unobserve() {}
        disconnect() {}
        takeRecords() { return []; }
    }
    vi.stubGlobal('ResizeObserver', Observer);
    // jsdom has no CSS.supports (GlassSurface asks it about backdrop-filter).
    vi.stubGlobal('CSS', { supports: () => false, escape: (s: string) => s });
    // In view at once, so CountUp starts (motion's useInView).
    vi.stubGlobal('IntersectionObserver', class extends Observer {
        constructor(private cb: (e: { isIntersecting: boolean; target: Element }[]) => void) { super(); }
        observe(target: Element) { this.cb([{ isIntersecting: true, target }]); }
    });
}

async function renderKit(reduce = false) {
    stubBrowser(reduce);
    const { default: KitPage } = await import('../kit/KitPage');
    await act(async () => {
        root.render(<KitPage />);
    });
    return host;
}

beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
});
afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('kit page route', () => {
    it('is loaded lazily, only with ?kit=1, so it is not in the main bundle', () => {
        const main = readFileSync(join(src, 'main.tsx'), 'utf8');
        expect(main).toMatch(/lazy\(\(\) => import\('\.\/kit\/KitPage'\)\)/);
        expect(main).toMatch(/get\('kit'\) === '1'/);
        expect(main).not.toMatch(/^import .*kit\/KitPage/m);
    });

    it('nothing in the app links to it', () => {
        const hits: string[] = [];
        const walk = (dir: string) => {
            for (const e of readdirSync(dir, { withFileTypes: true })) {
                const p = join(dir, e.name);
                if (e.isDirectory()) { if (!['__tests__', 'kit'].includes(e.name)) walk(p); continue; }
                if (!/\.(tsx?|css)$/.test(e.name) || p.endsWith('main.tsx')) continue;
                if (/kit=1|KitPage/.test(readFileSync(p, 'utf8'))) hits.push(p);
            }
        };
        walk(src);
        expect(hits).toEqual([]);
    });
});

describe('kit page renders every component', () => {
    it('one section per component, plus the tokens', async () => {
        const el = await renderKit();
        const sections = [...el.querySelectorAll('[data-kit]')].map((s) => (s as HTMLElement).dataset.kit);
        expect(sections).toEqual([
            'tokens', 'glass-surface', 'typography', 'button', 'segmented-control', 'button-group',
            'chip', 'tabs', 'stat-cards', 'link-button', 'search-field', 'checkbox', 'warm-tooltip', 'count-up',
        ]);
    });

    it('each component shows its app labels and states', async () => {
        const el = await renderKit();
        const sec = (id: string) => el.querySelector(`[data-kit="${id}"]`) as HTMLElement;
        const text = (id: string) => sec(id).textContent ?? '';

        // AI Exposure: the legend's words, the exact colours.
        expect(text('tokens')).toContain('Safe / Human-Centric');
        expect(text('tokens')).toContain('#22c55e');
        expect(text('tokens')).toContain('#f59e0b');
        expect(text('tokens')).toContain('#ef4444');
        expect(text('glass-surface')).toContain('High AI Exposure');

        const buttons = [...sec('button').querySelectorAll('button')];
        expect(buttons.map((b) => b.textContent)).toContain('Career Paths');
        expect(buttons.some((b) => b.disabled)).toBe(true);
        expect(sec('button').querySelector('button[aria-label="Search 830 jobs..."]')).not.toBeNull();

        const segments = [...sec('segmented-control').querySelectorAll('button')].slice(0, 3);
        expect(segments.map((b) => b.textContent)).toEqual(['3D', 'Map', 'Tasks']);
        expect(segments[0].getAttribute('aria-checked') ?? segments[0].getAttribute('aria-pressed')).toBe('true');

        expect(sec('button-group').querySelector('[role="group"]')).not.toBeNull();
        expect(sec('button-group').querySelector('button[aria-pressed="true"]')?.textContent).toBe('Career Paths');

        expect(text('chip')).toContain('Hybrid / Augmented');
        expect([...sec('tabs').querySelectorAll('[role="tab"]')].map((t) => t.textContent?.replace('sample', ''))).toEqual(
            ['AI Exposure', 'Human Criticality', 'Growth Outlook', 'Human Resilience'],
        );
        expect(sec('tabs').querySelector('[role="tabpanel"]')).not.toBeNull();

        for (const label of ['AI Exposure', 'Human Criticality', 'Growth Outlook', 'Human Resilience']) {
            expect(text('stat-cards')).toContain(label);
        }
        expect(sec('link-button').textContent).toContain('Sources');
        expect(sec('search-field').querySelectorAll('input[type="search"]').length).toBe(3);
        expect((sec('search-field').querySelector('input[placeholder="Search 830 jobs..."]'))).not.toBeNull();
        expect(sec('checkbox').querySelectorAll('input[type="checkbox"]').length).toBe(4);
        expect([...sec('warm-tooltip').querySelectorAll('button')].map((b) => b.textContent)).toEqual(['3D', 'Map', 'Tasks']);
        expect(text('count-up')).toContain('Scored');
    });

    it('every stat value is marked sample', async () => {
        const el = await renderKit();
        const cards = [...el.querySelectorAll('[data-kit="stat-cards"] section')];
        expect(cards.length).toBe(6);
        for (const c of cards) expect(c.textContent).toContain('sample');
    });

    it('interactive controls are reachable and focus shows a ring', () => {
        for (const f of ['Button.tsx', 'ButtonGroup.tsx', 'LinkButton.tsx', 'SegmentedControl.tsx', 'Tabs.tsx', 'support/close-button.tsx']) {
            expect(readFileSync(join(kitDir, f), 'utf8'), f).toMatch(/focus-visible:ring-2/);
        }
    });

    it('touch targets reach 44px on coarse pointers', () => {
        for (const f of ['Button.tsx', 'ButtonGroup.tsx', 'LinkButton.tsx', 'SegmentedControl.tsx', 'Tabs.tsx', 'Checkbox.tsx', 'SearchField.tsx']) {
            expect(readFileSync(join(kitDir, f), 'utf8'), f).toContain('pointer-coarse:min-h-11');
        }
    });
});

describe('reduced motion', () => {
    it('Count Up shows the final number at once', async () => {
        const el = await renderKit(true);
        const count = el.querySelector('[data-kit="count-up"]') as HTMLElement;
        expect(count.textContent).toContain(SCORE_COUNTS.scored.toLocaleString('en-US'));
        expect(count.textContent).toContain(SCORE_COUNTS.total.toLocaleString('en-US'));
    });

    it('without reduced motion, Count Up starts from 0', async () => {
        const el = await renderKit(false);
        const first = el.querySelector('[data-kit="count-up"] span.tabular-nums') as HTMLElement;
        expect(first.textContent).not.toBe(SCORE_COUNTS.scored.toLocaleString('en-US'));
    });

    it('every CSS transition in the BoardUI components turns off under reduced motion', () => {
        const files = readdirSync(kitDir).filter((f) => f.endsWith('.tsx')).map((f) => join(kitDir, f))
            .concat(readdirSync(join(kitDir, 'support')).filter((f) => f.endsWith('.tsx')).map((f) => join(kitDir, 'support', f)));
        for (const f of files) {
            if (/GlassSurface|WarmTooltip|CountUp/.test(f)) continue;
            for (const s of readFileSync(f, 'utf8').match(/"[^"\n]*"/g) ?? []) {
                const transitions = s.match(/(?<![\w:[\-/])transition(?:-[a-z]+|-\[[^\]\s"]+\])?(?=[\s"])/g) ?? [];
                if (transitions.length) expect(s, `${f}: ${s}`).toContain('motion-reduce:transition-none');
            }
        }
    });

    it('React Bits pieces check the setting themselves', () => {
        expect(readFileSync(join(kitDir, 'CountUp.tsx'), 'utf8')).toContain("matchMedia?.('(prefers-reduced-motion: reduce)')");
        expect(readFileSync(join(kitDir, 'WarmTooltip.tsx'), 'utf8')).toContain('useReducedMotion()');
        expect(readFileSync(join(kitDir, 'GlassSurface.tsx'), 'utf8')).toContain('motion-reduce:transition-none');
        expect(readFileSync(join(kitDir, 'support/use-count-up.ts'), 'utf8')).toContain('prefers-reduced-motion: reduce');
    });

    it('the CSS animations stop under reduced motion', () => {
        const bridge = readFileSync(join(src, 'design/boardui-bridge.css'), 'utf8');
        const reduced = bridge.slice(bridge.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
        expect(reduced).toContain('.animate-check-draw');
        expect(reduced).toContain('.animate-number-fade');
        expect(bridge).toMatch(/@utility button-press-motion[\s\S]*prefers-reduced-motion: reduce/);
    });
});
