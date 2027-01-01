import React from 'react';
import { Modal } from '../ui/Modal';
import { FEATURES, GUIDE_INTRO } from './studentGuideFeatures';

interface Props {
    isOpen: boolean;
    onClose: () => void;
}

/**
 * The Student Guide (iteration 2, Step 3): one short list, read top to bottom.
 * Each feature is its section number, title and a line or two, with a tip only
 * where it adds something. One neutral style for every section: the exposure
 * colours keep their one meaning (DESIGN.md), and there are no emoji icons.
 * public/student-guide.html says the same words (studentGuide.test.ts).
 */
export const StudentGuideModal: React.FC<Props> = ({ isOpen, onClose }) => {
    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Student Guide"
            size="lg"
            layer="top"
            footer={
                <div className="flex items-center justify-between gap-4">
                    <p className="text-ink-muted text-xs">
                        futureofjobs.vercel.app &nbsp;·&nbsp; BLS EP &amp; OEWS, O*NET 30.1, Anthropic Claude
                    </p>
                    <a
                        href="/student-guide.pdf"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="glass-control glass-primary inline-flex shrink-0 items-center px-4 text-sm"
                    >
                        Download PDF
                    </a>
                </div>
            }
        >
            {/* Print-only header */}
            <div className="hidden print:block mb-6 pb-4 border-b border-gray-300">
                <h1 className="text-2xl font-bold text-gray-900">AI & Future of Work: Feature Guide</h1>
                <p className="text-ink-muted text-sm mt-1">
                    futureofjobs.vercel.app &nbsp;·&nbsp; All data: BLS EP &amp; OEWS, O*NET 30.1, Anthropic Claude
                </p>
            </div>

            <p className="text-ink-secondary text-sm leading-relaxed mb-4 print:text-gray-700" data-testid="guide-intro">
                {GUIDE_INTRO}
            </p>

            <ol className="divide-y divide-glass-edge border-y border-glass-edge print:divide-gray-200 print:border-gray-200">
                {FEATURES.map((f, i) => (
                    <li key={f.title} data-print-card className="grid grid-cols-[2rem_1fr] gap-x-3 py-3.5">
                        <span className="text-xs font-semibold tabular-nums text-accent-ink leading-5 print:text-gray-500" aria-hidden="true">
                            {String(i + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0">
                            <h3 className="text-ink font-semibold text-sm leading-5 print:text-gray-900">{f.title}</h3>
                            <p className="text-ink-secondary text-sm leading-relaxed mt-1 max-w-[68ch] print:text-gray-700">{f.description}</p>
                            {f.tip && (
                                <p className="text-ink-muted text-xs leading-relaxed mt-1.5 max-w-[68ch] print:text-gray-600">
                                    <strong className="font-semibold text-ink-secondary print:text-gray-700">Tip:</strong> {f.tip}
                                </p>
                            )}
                        </div>
                    </li>
                ))}
            </ol>
        </Modal>
    );
};
