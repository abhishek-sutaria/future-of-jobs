/**
 * The Student Guide's feature cards: shown by StudentGuideModal and copied
 * word for word into public/student-guide.html (and its PDF), which
 * studentGuide.test.ts checks. Coverage wording comes from the data
 * (utils/blsScores), never typed in.
 *
 * Iteration 2 (Step 3) cut every card to a few lines (AUDIT.md Section B, B27
 * to B55): no emoji, section numbers alone, a tip only where it adds something.
 * The full sourcing and method stay in Methodology (Sources).
 *
 * The printed guide cannot change by itself, so every sentence here is true
 * both before and after the Kelley SOCs are re-scored (--batch kelley): the
 * counts it quotes are the same in both.
 */

import { SCORE_COUNTS } from '../../utils/blsScores';

const MORE_SCORED = SCORE_COUNTS.bls > 0;
const n = (v: number) => v.toLocaleString('en-US');
const KELLEY = n(SCORE_COUNTS.kelleyTitles);
/** Every unscored job is an "All Other" group with no O*NET tasks: the slate sentence can say so. */
const SLATE_ALL_OTHER =
    SCORE_COUNTS.unscored > 0 &&
    SCORE_COUNTS.unscoredNoTasks === SCORE_COUNTS.unscored &&
    SCORE_COUNTS.unscoredAllOther === SCORE_COUNTS.unscored;

/** The guide's one line under its title. */
export const GUIDE_INTRO = `What each feature does, for all ${n(SCORE_COUNTS.total)} BLS occupations.`;

export interface Feature {
    title: string;
    description: string;
    /** Shown as "Tip: …"; most cards have none. */
    tip?: string;
}

export const FEATURES: Feature[] = [
    {
        title: '3D Terrain Map',
        description:
            'Each peak is one occupation. Its height is its number of jobs (BLS Employment Projections). A field\'s area is its share of all U.S. workers. Compare heights within what you have open.',
        tip: 'Click a job family, then a field. Back or Esc takes you back up.',
    },
    {
        title: 'Timeline Slider',
        description:
            'Drag from 2025 to 2035. Height moves in a straight line between the official BLS 2025 and 2035 levels. No AI forecast.',
        tip: 'Compare Registered Nurses with Retail Salespersons at 2035.',
    },
    {
        title: 'Fields & Kelley Roles',
        description:
            MORE_SCORED
                ? `AI scores cover ${n(SCORE_COUNTS.scored)} of the ${n(SCORE_COUNTS.total)} occupations, the ${KELLEY} Kelley roles included.` +
                  (SLATE_ALL_OTHER ? ` Slate peaks are the ${n(SCORE_COUNTS.unscored)} “All Other” groups with no O*NET tasks, so they are not scored.` : '')
                : `AI scores currently cover the ${KELLEY} Kelley business roles, drawn in their AI exposure colours. Every other occupation is drawn in slate: its AI scores are coming soon, and nothing is shown in their place.`,
    },
    {
        title: 'Job Detail Panel',
        description:
            'Click any peak to open its panel: what the job involves, workers, pay, growth and its O*NET tasks. Scored roles also show AI Exposure (the average of the task scores), Human Criticality and Human Resilience.',
        tip: 'Two worker counts are normal: pay counts payroll employees only.',
    },
    {
        title: 'Tasks View',
        description: 'Every scored role in the open field, split into AI-capable and human-needed work.',
    },
    {
        title: 'AI Analysis',
        description:
            'Claude explains each scored role\'s published scores. It never changes the numbers. When saving is on, every visitor sees the same answer.',
    },
    {
        title: 'Scenario Planning',
        description: 'Scenario writes a day in the life of the job in 2030.',
    },
    {
        title: 'Career Roadmap',
        description: 'A 6-month plan: defend the task most exposed to AI and deepen a human-critical one.',
    },
    {
        title: 'Career Paths',
        description:
            'Similar jobs you could move to (O*NET): step up, same level or step down, with the pay change and AI Exposure. "Show paths on map" draws the top 5 on the map.',
        tip: '"Paths from here" walks from job to job.',
    },
    {
        title: 'My Skills',
        description: 'Paste your CV or skills to see which roles fit and where you are most exposed to AI.',
    },
    {
        title: 'US Map View',
        description:
            'A 2D US map of the jobs you have open. Colour and circle size show BLS employment by state. Grey means BLS publishes no number.',
    },
    {
        title: 'AI Exposure',
        description: `Colours rank the ${n(SCORE_COUNTS.ranked)} scored occupations in thirds: red (High), amber (Hybrid), green (Human-Centric).`,
        tip: 'Green means safer than most here, not immune.',
    },
    {
        title: 'Data Sources',
        description:
            'Workers and growth: BLS Employment Projections 2025–35. Pay: BLS OEWS May 2025. Tasks: O*NET 30.1. AI Exposure: Claude\'s ratings. Full details under Sources.',
    },
];
