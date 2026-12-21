/**
 * The red band's label is "High AI Exposure" (renamed from "High Automation
 * Risk", 2026-11-13): red means a job is in the top third most exposed to AI
 * of all scored jobs, not that it will disappear. Every place that shows it.
 */

import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { renderToStaticMarkup } from 'react-dom/server';
import { Legend } from '../components/Legend';
import { FEATURES } from '../components/Modals/studentGuideFeatures';
import { ActivityTable } from '../components/dashboard/ActivityTable';
import type { EnrichedRow } from '../utils/dashboardSelectors';

const ROOT = path.resolve(__dirname, '../..');
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf-8');

describe('red band label', () => {
    it('the legend shows High AI Exposure', () => {
        const html = renderToStaticMarkup(<Legend />);
        expect(html).toContain('>High AI Exposure<');
        expect(html).not.toContain('Automation Risk');
    });

    // Iteration 2, Step 3: the guide names the colours in the legend's words; green
    // is Human-Centric, never "Safe" (the app says green is not immune).
    it('the in-app and printable Student Guide name the bands as the legend does', () => {
        const bands = 'red (High), amber (Hybrid), green (Human-Centric)';
        expect(FEATURES.some((f) => f.description.includes(bands))).toBe(true);
        expect(read('public/student-guide.html')).toContain(bands);
        for (const f of FEATURES) expect(`${f.title} ${f.description} ${f.tip ?? ''}`, f.title).not.toMatch(/\bSafe\b/);
        expect(FEATURES.some((f) => (f.tip ?? '').includes('not immune'))).toBe(true);
    });

    it('the old label is gone from every file that showed it', () => {
        for (const f of [
            'src/components/Legend.tsx',
            'src/components/dashboard/FilterBar.tsx',
            'src/components/Modals/studentGuideFeatures.ts',
            'public/student-guide.html',
        ]) {
            expect(read(f), f).not.toContain('High Automation Risk');
        }
    });

    // Iteration 2, Step 3: the "AI & Future of Work" window is deleted; the legend,
    // the slider caption, the tour and the guide already say all it said.
    it('the intro window is gone', () => {
        expect(fs.existsSync(path.join(ROOT, 'src/components/IntroModal.tsx'))).toBe(false);
        expect(fs.existsSync(path.join(ROOT, 'src/components/introCopy.ts'))).toBe(false);
    });

    it('the dashboard table badge reads High AI exposure', () => {
        const row: EnrichedRow = {
            jobId: 'x', jobTitle: 'Financial Analysts', job: null, cluster: null,
            automationCostIndex: 0.73, projectedGrowth: 3, riskBand: 'high', createdAt: '2026-11-13T00:00:00Z',
        };
        const html = renderToStaticMarkup(
            <ActivityTable rows={[row]} variant="saved" onOpenJob={() => {}} onRemove={() => {}} emptyMessage="" />,
        );
        expect(html).toContain('73% · High AI exposure');
        expect(html).not.toContain('High risk');
    });

    // 2026-11-13: one name for the score everywhere. "Automation Risk" and the
    // red band "High AI Exposure" were the same score under two names.
    it('the score is called AI Exposure in every place a user sees it', () => {
        const files = [
            'src/components/JobDetailPanel.tsx', 'src/components/MethodologyModal.tsx', 'src/components/UpskillModal.tsx',
            'src/components/GuidedTour.tsx', 'src/components/Modals/RoadmapModal.tsx', 'src/components/Modals/studentGuideFeatures.ts',
            'src/components/dashboard/ActivityTable.tsx', 'src/components/dashboard/FilterBar.tsx', 'src/components/dashboard/StatTiles.tsx',
            'src/utils/schoolLook.ts', 'src/utils/provenance.ts', 'src/utils/taskPartition.ts', 'public/student-guide.html',
        ];
        // Comments are allowed to keep the old name; shown text is not.
        const shown = (f: string) => read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
        for (const f of files) {
            expect(shown(f), f).not.toMatch(/Automation Risk|Automation risk|automation risk|% RISK|% risk`|Portfolio Risk|AI risk|risk score|high-risk|highest-risk|risk colours|risk numbers|>Risk</);
        }
    });
});
