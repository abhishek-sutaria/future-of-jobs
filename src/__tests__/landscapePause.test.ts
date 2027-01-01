import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * Guards Ray's Chrome/Android freeze path: the GL loop must pause under the
 * role panel (not only dashboard / US map / tab-hidden / mobile-idle), and
 * there is no second fill light (phones never paid for one; since revamp Step 2 nobody does).
 */
describe('Landscape GL pause hardening', () => {
    const src = readFileSync(
        join(__dirname, '../components/Landscape.tsx'),
        'utf8',
    );

    it('pauses the frame loop while a role panel is open (Kelley or unscored)', () => {
        expect(src).toMatch(/selectedJob\s*!=\s*null/);
        expect(src).toMatch(/selectedOccupationSoc\s*!=\s*null/);
        expect(src).toMatch(/frameloop=\{pauseLoop \? 'never' : 'always'\}/);
    });

    it('wakes the mobile idle timer when a panel, level change, the Kelley filter or the IU school filter changes', () => {
        // A level change that left the loop asleep would freeze its fades partway.
        expect(src).toMatch(/bumpInteraction,\s*year,\s*mapView,\s*selectedJob,\s*route,\s*canvasKey,\s*selectedOccupationSoc,\s*focusedContinent,\s*focusedFamily,\s*drawnStage,\s*kelleyOnly,\s*school,\s*focusRequestId,\s*careerPathsOpen,\s*pathsSelection,\s*pathsCardKey\]/);
    });

    it('draws a paused map again for a moment after a resize: an idle phone turned on its side, a panel open', () => {
        // In real WebKit and Chromium: docs/final-phone-check/NOTES.md.
        expect(src).toMatch(/window\.addEventListener\('resize', onResize\)/);
        expect(src).toMatch(/setTimeout\(\(\) => setResized\(false\), RESIZE_REDRAW_MS\)/);
        expect(src).toMatch(/selectedJob != null && !resized/);
        expect(src).toMatch(/selectedOccupationSoc != null && !resized/);
        expect(src).toMatch(/isMobile && mobileIdle && !landingOn && !resized/);
        // Hidden views stay paused.
        expect(src).not.toMatch(/tabHidden && !resized|careerPathsOpen && !resized/);
    });

    it('wakes the loop when Paths mode draws or changes its lines', () => {
        expect(src).toMatch(/const pathsSelection = useWorldStore\(\(s\) => s\.pathsSelection\);/);
        expect(src).toMatch(/careerPathsOpen,\s*pathsSelection,\s*pathsCardKey\]\);/);
    });

    it('pauses while the Career Paths page covers the screen, and wakes when it closes', () => {
        expect(src).toMatch(/const careerPathsOpen = useWorldStore\(\(s\) => s\.careerPathsOpen\);/);
        expect(src).toMatch(/\|\|\s*careerPathsOpen\s*\n\s*\|\|\s*tabHidden/);
    });

    it('has no second (blue side) fill light at all: the terrain lights itself in its shaders', () => {
        // Revamp Step 2 removed the blue side light on every screen, which is stricter than
        // skipping it on phones. Its look (key light, accent rim) is in the shaders, not a light.
        expect(src).not.toMatch(/color="blue"/);
        expect(src.match(/<pointLight/g) ?? []).toHaveLength(1);
        const shaders = readFileSync(join(__dirname, '../components/world/worldShaders.ts'), 'utf8');
        expect(shaders).toContain('float keyLight(vec3 n)');
        expect(shaders).toContain('RIM_ACCENT * fresnel');
    });
});
