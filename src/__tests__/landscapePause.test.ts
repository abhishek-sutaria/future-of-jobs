import { describe, expect, it } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';

/**
 * Guards Ray's Chrome/Android freeze path: the GL loop must pause under the
 * role panel (not only dashboard / US map / tab-hidden / mobile-idle), and
 * phones must drop the second fill light.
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

    it('wakes the loop when Paths mode draws or changes its lines', () => {
        expect(src).toMatch(/const pathsSelection = useWorldStore\(\(s\) => s\.pathsSelection\);/);
        expect(src).toMatch(/careerPathsOpen,\s*pathsSelection,\s*pathsCardKey\]\);/);
    });

    it('pauses while the Career Paths page covers the screen, and wakes when it closes', () => {
        expect(src).toMatch(/const careerPathsOpen = useWorldStore\(\(s\) => s\.careerPathsOpen\);/);
        expect(src).toMatch(/\|\|\s*careerPathsOpen\s*\n\s*\|\|\s*tabHidden/);
    });

    it('skips the second fill light on mobile', () => {
        expect(src).toMatch(/!isMobile\s*&&\s*<pointLight/);
    });
});
