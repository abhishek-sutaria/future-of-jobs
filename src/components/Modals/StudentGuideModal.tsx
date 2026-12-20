import React from 'react';
import { Modal } from '../ui/Modal';
import { FEATURES } from './studentGuideFeatures';

interface Props {
    isOpen: boolean;
    onClose: () => void;
}

const colorMap: Record<string, { border: string; badge: string; tip: string }> = {
    cyan:    { border: 'border-accent-ink/30',    badge: 'bg-accent-ink/10 text-accent-ink',    tip: 'bg-accent-ink/5 border-accent-ink/20 text-accent-ink/70' },
    purple:  { border: 'border-accent-ink/30',  badge: 'bg-accent-ink/10 text-accent-ink', tip: 'bg-accent-ink/5 border-accent-ink/20 text-accent-ink/70' },
    blue:    { border: 'border-accent-ink/30',    badge: 'bg-accent-ink/10 text-accent-ink',    tip: 'bg-accent-ink/5 border-accent-ink/20 text-accent-ink/70' },
    indigo:  { border: 'border-accent-ink/30',  badge: 'bg-accent-ink/10 text-accent-ink', tip: 'bg-accent-ink/5 border-accent-ink/20 text-accent-ink/70' },
    red:     { border: 'border-exposure-high/30',     badge: 'bg-exposure-high/10 text-exposure-high',      tip: 'bg-exposure-high/5 border-exposure-high/20 text-exposure-high/70' },
    violet:  { border: 'border-accent-ink/30',  badge: 'bg-accent-ink/10 text-accent-ink', tip: 'bg-accent-ink/5 border-accent-ink/20 text-accent-ink/70' },
    orange:  { border: 'border-exposure-mid/30',  badge: 'bg-exposure-mid/10 text-exposure-mid', tip: 'bg-exposure-mid/5 border-exposure-mid/20 text-exposure-mid/70' },
    emerald: { border: 'border-exposure-low/30', badge: 'bg-exposure-low/10 text-exposure-low', tip: 'bg-exposure-low/5 border-exposure-low/20 text-exposure-low/70' },
    teal:    { border: 'border-teal-500/30',    badge: 'bg-teal-500/10 text-teal-300',    tip: 'bg-teal-500/5 border-teal-500/20 text-teal-200/70' },
    green:   { border: 'border-exposure-low/30',   badge: 'bg-exposure-low/10 text-exposure-low',  tip: 'bg-exposure-low/5 border-exposure-low/20 text-exposure-low/70' },
    gray:    { border: 'border-glass-edge-strong',       badge: 'bg-white/5 text-ink-secondary',        tip: 'bg-surface-tint border-glass-edge-strong text-ink-muted' },
};

export const StudentGuideModal: React.FC<Props> = ({ isOpen, onClose }) => {
    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title="Student Feature Guide"
            size="lg"
            layer="top"
            footer={
                <div className="flex items-center justify-between gap-4">
                    <p className="text-ink-muted text-caption-2-regular">
                        futureofjobs.vercel.app &nbsp;·&nbsp; BLS EP &amp; OEWS, O*NET 30.1, Anthropic Claude
                    </p>
                    <a
                        href="/student-guide.pdf"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 px-4 py-2 bg-accent hover:bg-accent-deep text-on-accent text-sm font-semibold rounded-lg transition-colors"
                    >
                        📄 Download PDF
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

            {/* Intro */}
            <div className="mb-5 p-4 rounded-xl bg-surface-tint border border-glass-edge print:bg-gray-50 print:border-gray-200">
                <p className="text-ink-secondary text-sm leading-relaxed print:text-gray-700">
                    This guide explains every feature of the <strong className="text-ink print:text-gray-900">AI & Future of Work</strong> visualisation tool.
                    It covers all 830 BLS occupations, in every field, to help you analyse how artificial intelligence is reshaping work, so you can make strategic decisions about your career or studies.
                </p>
            </div>

            {/* Feature grid */}
            <div className="space-y-3 print:space-y-4">
                {FEATURES.map((f, i) => {
                    const c = colorMap[f.color];
                    return (
                        <div
                            key={i}
                            data-print-card
                            className={`rounded-xl border ${c.border} bg-surface-tint p-4 print:border-gray-200 print:bg-white print:rounded-lg print:p-3`}
                        >
                            <div className="flex items-start gap-3">
                                {/* Number + emoji */}
                                <div className={`shrink-0 w-9 h-9 rounded-lg flex items-center justify-center text-lg ${c.badge} print:bg-gray-100 print:text-gray-700`}>
                                    {f.emoji}
                                </div>

                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1.5">
                                        <span className={`text-caption-2-regular font-bold uppercase tracking-widest ${c.badge} px-1.5 py-0.5 rounded print:bg-gray-200 print:text-gray-600`}>
                                            {String(i + 1).padStart(2, '0')}
                                        </span>
                                        <h3 className="text-ink font-semibold text-sm print:text-gray-900">{f.title}</h3>
                                    </div>

                                    <p className="text-ink-muted text-sm leading-relaxed mb-2.5 print:text-gray-700">
                                        {f.description}
                                    </p>

                                    {/* Student tip */}
                                    <div className={`flex items-start gap-2 rounded-lg border px-3 py-2 ${c.tip} print:bg-amber-50 print:border-exposure-mid`}>
                                        <span className="text-xs print:hidden">💡</span>
                                        <span className="text-caption-2-regular leading-relaxed print:text-exposure-mid">
                                            <strong className="print:text-exposure-mid">Student tip: </strong>{f.tip}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

        </Modal>
    );
};
