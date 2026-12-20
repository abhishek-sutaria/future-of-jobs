/**
 * Vitest setup (revamp Step 2). jsdom has no ResizeObserver or
 * IntersectionObserver, and the kit components copied from their libraries
 * (Glass Surface, Segmented Control, Combobox, Time Scrubber, ...) create them
 * unguarded, as published, and Glass Surface asks CSS.supports, which jsdom
 * also lacks (answered "no", so it takes its plain frosted look). The observer stand-ins observe nothing: layout is not
 * measured in jsdom anyway. Tests that need their own (kitPage.test.tsx) still
 * stub over them.
 */
if (typeof window !== 'undefined') {
    class NoopObserver {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
        takeRecords(): [] {
            return [];
        }
    }
    const g = globalThis as Record<string, unknown>;
    if (typeof g.ResizeObserver === 'undefined') g.ResizeObserver = NoopObserver;
    if (typeof g.IntersectionObserver === 'undefined') g.IntersectionObserver = NoopObserver;
    const css = (g.CSS ?? {}) as { supports?: unknown };
    if (typeof css.supports !== 'function') g.CSS = { ...css, supports: () => false };
}
