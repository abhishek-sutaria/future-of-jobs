import React, { useMemo } from 'react';
import { Tour, type TourStep } from './kit/ProductTour';
import { SCORE_COUNTS, SCORE_COVERAGE } from '../utils/blsScores';

interface Step {
    target: string | null; // data-tour="…" name, or null for a centred card
    title: string;
    description: string;
    padding?: number;
}

const ALL_STEPS: Step[] = [
    {
        target: null,
        title: 'Welcome — quick tour',
        description: 'This map shows every BLS occupation, grouped into 22 fields, with BLS Employment Projections from 2025 to 2035. Click Next to walk through each feature.',
    },
    {
        target: 'tour-fields',
        title: 'Fields',
        description: 'Click a job family on the map to see it on its own, then a field to see its occupations, or pick any field from All 22 fields. Back, Esc or the trail next to that button takes you back up, and the line under it gives the numbers for what you have open. A field’s size is its number of workers. ' + SCORE_COVERAGE.sentence + ` Colours and Human Resilience rank each role among all ${SCORE_COUNTS.ranked.toLocaleString('en-US')} scored occupations.`,
        padding: 8,
    },
    {
        target: 'tour-slider',
        title: 'AI Timeline',
        description: 'Drag the slider from 2025 → 2035. Peak height is the number of jobs from BLS Employment Projections — a straight line between the official 2025 and 2035 levels.',
        padding: 14,
    },
    {
        target: 'tour-tasks',
        title: 'Tasks view',
        description: 'See every scored role in the open field (or the whole map) broken into AI-capable vs human-needed tasks. Same score, different jobs makes the contrast concrete. Scores are capability judgments, not guaranteed adoption.',
        padding: 10,
    },
    {
        target: 'tour-search',
        title: 'Search any role',
        description: 'Type any job title, from Actors to Electricians, to fly to it on the map and open its panel. Every scored job has the same panel: Strategic Insight, Roadmap, Scenario and Defend / Build.',
        padding: 10,
    },
    {
        target: 'tour-skills',
        title: 'My Skills',
        description: "Paste your CV or skills list here. You'll get a personalised AI exposure score, skill gaps, and a 6-month upskilling roadmap.",
        padding: 10,
    },
    {
        target: 'tour-toggle',
        title: 'Switch view',
        description: 'Switch between the 3D terrain, a 2D US map, and the Tasks list here. The highlighted button always shows which view you are in — click another to switch.',
        padding: 10,
    },
    {
        target: 'tour-methodology',
        title: 'Data & sources',
        description: 'Employment and outlook come from BLS; task lists from O*NET; AI Exposure scores from Claude (judgment, not official stats). Claude writes each role’s insight, roadmap and scenario the first time it is asked for; when saving is on, it is saved so everyone sees the same answer. Click to read the full methodology.',
        padding: 10,
    },
];

interface Props {
    isActive: boolean;
    onClose: () => void;
}

/** The buttons' words, as before. */
const LABELS = { back: '← Back', next: 'Next →', done: 'Done ✓', close: 'Close tour', dialog: 'Guided tour' };

/**
 * A step's target is on screen now: drawn (a `hidden md:flex` header button is still found by
 * querySelector, but has no box) and not scrolled or slid out of the viewport.
 */
function targetVisible(name: string): boolean {
    const el = document.querySelector<HTMLElement>(`[data-tour="${name}"]`);
    if (!el || el.getClientRects().length === 0) return false;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    return r.bottom > 0 && r.right > 0 && r.top < window.innerHeight && r.left < window.innerWidth;
}

/**
 * Help > Take the tour (revamp Step 5): the same steps, words and order, shown by the kit's Product Tour
 * (`kit/ProductTour`, 21st.dev @laziekiki). A step whose target is not on screen at this size is left out,
 * as before. Esc, the close button and a click on the dimmed page end it; arrow keys step through it.
 */
export const GuidedTour: React.FC<Props> = ({ isActive, onClose }) => {
    // Worked out when the tour opens (and again on the next open), as before.
    const steps: TourStep[] = useMemo(() => {
        if (!isActive) return [];
        return ALL_STEPS
            .filter((s) => !s.target || targetVisible(s.target))
            .map((s) => ({
                target: s.target ? `[data-tour="${s.target}"]` : undefined,
                title: s.title,
                content: s.description,
                padding: s.padding,
            }));
    }, [isActive]);

    return (
        <Tour
            steps={steps}
            open={isActive && steps.length > 0}
            onOpenChange={(open) => { if (!open) onClose(); }}
            labels={LABELS}
        />
    );
};
