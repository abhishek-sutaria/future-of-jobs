import React from 'react';
import type { ScenarioResult } from '../../utils/analysis';

/**
 * Presentational only: takes a stored payload and renders it. Shared by
 * ScenarioModal (live generation) and the dashboard's saved-report viewer, so
 * the two can't drift the way the dashboard's old inline copies did.
 */
export const ScenarioReport: React.FC<{ result: ScenarioResult }> = ({ result }) => (
    <div className="space-y-6">
        <div data-print-card className="border-l-2 border-accent-ink/50 pl-4 py-1">
            <p className="text-ink-secondary text-body-regular leading-relaxed italic print:text-black">"{result.story}"</p>
        </div>

        {result.keyChanges?.length > 0 && (
            <div className="space-y-3">
                <h4 className="text-caption-1-semibold text-accent-ink uppercase tracking-wider print:text-black">Key Shifts</h4>
                <div className="space-y-2">
                    {result.keyChanges.map((change, i) => (
                        <div key={i} data-print-card className="flex items-center gap-3 p-3 rounded-lg bg-surface-tint border border-glass-edge">
                            <span className="text-accent-ink text-body-bold tabular-nums w-6 print:text-black">{String(i + 1).padStart(2, '0')}</span>
                            <span className="text-ink-secondary text-body-medium print:text-black">{change}</span>
                        </div>
                    ))}
                </div>
            </div>
        )}
    </div>
);
