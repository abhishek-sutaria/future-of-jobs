import React, { useMemo } from 'react';
import { Tour, type TourStep } from './kit/ProductTour';
import { INDEX_CONTINENTS } from '../utils/occupationIndex';

interface Step {
    target: string | null; // data-tour="…" name, or null for a centred card
    title: string;
    description: string;
    padding?: number;
}

const ALL_STEPS: Step[] = [
    {
        target: null,
        title: 'Quick tour',
        description: `Every BLS occupation in ${INDEX_CONTINENTS.length} fields, 2025 to 2035.`,
    },
    {
        target: 'tour-fields',
        title: 'Fields',
        description: 'Click a job family, then a field. Back or Esc takes you back up. A field’s size is its number of workers.',
        padding: 8,
    },
    {
        target: 'tour-slider',
        title: 'Timeline Slider',
        description: 'Drag from 2025 to 2035. Peak height is the number of jobs (BLS).',
        padding: 14,
    },
    {
        target: 'tour-tasks',
        title: 'Tasks view',
        description: 'Every scored role, split into AI-capable and human-needed tasks.',
        padding: 10,
    },
    {
        target: 'tour-search',
        title: 'Search',
        description: 'Type any job title to fly to it and open its panel.',
        padding: 10,
    },
    {
        target: 'tour-skills',
        title: 'My Skills',
        description: 'Paste your CV or skills list here.',
        padding: 10,
    },
    {
        target: 'tour-toggle',
        title: 'Switch view',
        description: '3D terrain, US map or Tasks.',
        padding: 10,
    },
    {
        target: 'tour-methodology',
        title: 'Data & sources',
        description: 'Jobs from BLS, tasks from O*NET, AI scores from Claude. Click for the full methodology.',
        padding: 10,
    },
];

interface Props {
    isActive: boolean;
    onClose: () => void;
}

/** The buttons' words (iteration 2: no arrows or tick in the words). */
const LABELS = { back: 'Back', next: 'Next', done: 'Done', close: 'Close tour', dialog: 'Guided tour' };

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
 * Help > Take the tour (revamp Step 5): the same steps and order (words cut in iteration 2), shown by the kit's Product Tour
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
