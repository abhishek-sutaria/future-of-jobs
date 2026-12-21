/**
 * public/student-guide.html (and the PDF printed from it) must say what the
 * in-app Student Guide says, word for word, so its coverage counts come from
 * the data (studentGuideFeatures → utils/blsScores) and cannot drift.
 */

import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { JSDOM } from 'jsdom';
import { FEATURES, GUIDE_INTRO } from '../components/Modals/studentGuideFeatures';
import { SCORE_COUNTS } from '../utils/blsScores';
import { STATE_MAP_COVERAGE } from '../utils/stateMapData';

const ROOT = path.resolve(__dirname, '../..');
const doc = new JSDOM(fs.readFileSync(path.join(ROOT, 'public/student-guide.html'), 'utf-8')).window.document;
const cards = [...doc.querySelectorAll('.feature')];

describe('public/student-guide.html', () => {
    it('has every feature card of the in-app guide, in order, word for word', () => {
        expect(cards).toHaveLength(FEATURES.length);
        FEATURES.forEach((f, i) => {
            const card = cards[i];
            expect(card.querySelector('.num')!.textContent).toBe(String(i + 1).padStart(2, '0'));
            expect(card.querySelector('h2')!.textContent).toBe(f.title);
            expect(card.querySelector('p')!.textContent, f.title).toBe(f.description);
            // Iteration 2, Step 3: a tip only where it adds something, and no emoji icon.
            if (f.tip) expect(card.querySelector('.tip')!.textContent, f.title).toBe(`Tip: ${f.tip}`);
            else expect(card.querySelector('.tip'), f.title).toBeNull();
            expect(card.querySelector('.icon'), f.title).toBeNull();
        });
        expect(doc.querySelector('.intro')!.textContent).toBe(GUIDE_INTRO);
    });

    it('uses no emoji, arrows, ticks or em dashes', () => {
        const text = doc.body.textContent!;
        expect(text).not.toMatch(/\p{Extended_Pictographic}/u);
        expect(text).not.toMatch(/[→←✓—]/);
        for (const f of FEATURES) expect(`${f.title} ${f.description} ${f.tip ?? ''}`, f.title).not.toMatch(/\p{Extended_Pictographic}|[→←✓—]/u);
    });

    it('states the coverage from the data and says why the rest are not scored', () => {
        const text = doc.body.textContent!;
        const n = (v: number) => v.toLocaleString('en-US');
        expect(text).toContain(`AI scores cover ${n(SCORE_COUNTS.scored)} of the ${n(SCORE_COUNTS.total)} occupations, the ${n(SCORE_COUNTS.kelleyTitles)} Kelley roles included.`);
        expect(text).toContain(`Slate peaks are the ${n(SCORE_COUNTS.unscored)} “All Other” groups with no O*NET tasks, so they are not scored.`);
        expect(text).toContain(`Colours rank the ${n(SCORE_COUNTS.ranked)} scored occupations in thirds`);
        expect(text).not.toMatch(/Business & Finance occupation|coming soon/);
    });

    // Iteration 2, Step 3 (B49): the card says what the map shows and what grey means;
    // the map's source (OEWS May 2025) sits in the Data Sources card and under Sources.
    it('says what the state map shows, for the jobs open, and what grey means', () => {
        const card = cards.find((c) => c.querySelector('h2')!.textContent === 'US Map View')!;
        const text = card.querySelector('p')!.textContent!;
        expect(STATE_MAP_COVERAGE.jobs).toBe(830);
        expect(text).toContain('A 2D US map of the jobs you have open.');
        expect(text).toContain('Grey means BLS publishes no number.');
        expect(doc.body.textContent).toContain('BLS OEWS May 2025');
        expect(doc.body.textContent).not.toMatch(/state data for their occupations only|map of the \d+ Kelley roles/);
    });

    it('is set in Inter, from font files in public/, so the PDF does not fall back to a system font', () => {
        const css = doc.querySelector('style')!.textContent!;
        const faces = [...css.matchAll(/@font-face\s*{[^}]*}/g)].map((m) => m[0]);
        expect(faces.length).toBeGreaterThan(0);
        for (const face of faces) {
            expect(face).toContain('font-family: "Inter"');
            const url = face.match(/url\("([^"]+)"\)/)![1];
            expect(fs.existsSync(path.join(ROOT, 'public', url)), url).toBe(true);
        }
        expect(css).toMatch(/body\s*{[^}]*font-family: "Inter"/);
    });
});
