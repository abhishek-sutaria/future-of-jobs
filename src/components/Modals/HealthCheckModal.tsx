import React, { useCallback, useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { Meter, type MeterTone } from '../kit/Meter';
import { runAllChecks, makePendingResults, type CheckResult, type CheckStatus } from '../../utils/healthCheck';

interface Props {
    isOpen: boolean;
    onClose: () => void;
}

const STATUS_STYLE: Record<CheckStatus, { bg: string; ring: string; text: string; icon: string; label: string }> = {
    pending: { bg: 'bg-surface-hover',        ring: 'ring-glass-edge-strong',   text: 'text-ink-muted',      icon: '…', label: 'Checking' },
    pass:    { bg: 'bg-exposure-low/15',  ring: 'ring-exposure-low/40',  text: 'text-exposure-low',  icon: '✓', label: 'All good' },
    fail:    { bg: 'bg-exposure-high/15', ring: 'ring-exposure-high/40', text: 'text-exposure-high', icon: '✕', label: 'Not working' },
    warn:    { bg: 'bg-exposure-mid/15',  ring: 'ring-exposure-mid/40',  text: 'text-exposure-mid',  icon: '!', label: 'Heads up' },
};

/** The BoardUI Meter's fill in the window's own green / yellow / red. */
const METER_TONE: Record<CheckStatus, MeterTone> = { pending: 'accent', pass: 'success', warn: 'warning', fail: 'error' };

function deriveOverall(results: CheckResult[]): CheckStatus {
    if (results.length === 0 || results.some((r) => r.status === 'pending')) return 'pending';
    if (results.some((r) => r.status === 'fail')) return 'fail';
    if (results.some((r) => r.status === 'warn')) return 'warn';
    return 'pass';
}

const OVERALL_HEADLINE: Record<CheckStatus, string> = {
    pending: 'Checking everything…',
    pass:    'Everything is working perfectly.',
    fail:    'Something is not working right now.',
    warn:    'A few things need your attention.',
};

export const HealthCheckModal: React.FC<Props> = ({ isOpen, onClose }) => {
    const [results, setResults] = useState<CheckResult[]>(() => makePendingResults());
    const [isRunning, setIsRunning] = useState(false);
    const [lastRunAt, setLastRunAt] = useState<Date | null>(null);

    const start = useCallback(async () => {
        setIsRunning(true);
        setResults(makePendingResults());
        await runAllChecks((next) => setResults(next));
        setIsRunning(false);
        setLastRunAt(new Date());
    }, []);

    useEffect(() => {
        if (isOpen) {
            start();
        }
    }, [isOpen, start]);

    const overall = deriveOverall(results);
    const overallStyle = STATUS_STYLE[overall];

    const counts = {
        pass: results.filter((r) => r.status === 'pass').length,
        fail: results.filter((r) => r.status === 'fail').length,
        warn: results.filter((r) => r.status === 'warn').length,
    };

    const lastCheckedTime = lastRunAt
        ? lastRunAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
        : null;

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Is the app working?" size="md" layer="top">
            <div className="space-y-4">
                {/* Overall summary banner */}
                <div className={`p-4 rounded-xl ${overallStyle.bg} ring-1 ${overallStyle.ring}`}>
                    <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center text-lg font-bold ${overallStyle.bg} ring-1 ${overallStyle.ring} ${overallStyle.text}`}>
                            {overallStyle.icon}
                        </div>
                        <div className="flex-1">
                            <div className="text-body-semibold text-ink">{OVERALL_HEADLINE[overall]}</div>
                            <div className="text-caption-2-regular text-ink-muted mt-0.5">
                                {counts.pass} of {results.length} things working
                                {counts.warn > 0 && <> · {counts.warn} need{counts.warn === 1 ? 's' : ''} attention</>}
                                {counts.fail > 0 && <> · {counts.fail} not working</>}
                                {lastCheckedTime && <> · last checked at {lastCheckedTime}</>}
                            </div>
                        </div>
                    </div>
                    {/* The same count as the line above: checks working out of all checks. */}
                    <Meter
                        value={counts.pass}
                        minValue={0}
                        maxValue={Math.max(1, results.length)}
                        tone={METER_TONE[overall]}
                        showValueLabel={false}
                        size="sm"
                        aria-label={`${counts.pass} of ${results.length} things working`}
                        className="mt-3"
                    />
                </div>

                <p className="text-caption-1-regular text-ink-muted leading-relaxed">
                    This checks AI features, the live US unemployment rate, bundled job/map data, and your browser.{' '}
                    <span className="text-ink-secondary">“Live Unemployment”</span> is only the national CPS rate
                    (for example “June 2026”) — not individual BLS employment by occupation/SOC. Occupation
                    headcounts on the 3D map come from the bundled OES extract under <span className="text-ink-secondary">App Data</span>.{' '}
                    <span className="text-exposure-low">Green</span> means good,{' '}
                    <span className="text-exposure-mid">yellow</span> means a minor issue, and{' '}
                    <span className="text-exposure-high">red</span> means something needs fixing.
                </p>

                {/* Per-check rows */}
                <div className="space-y-2">
                    {results.map((r) => {
                        const style = STATUS_STYLE[r.status];
                        return (
                            <div
                                key={r.id}
                                className="flex items-start gap-3 p-3 rounded-lg bg-surface-tint border border-glass-edge"
                            >
                                <div
                                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${style.bg} ring-1 ${style.ring} ${style.text} ${r.status === 'pending' ? 'animate-pulse motion-reduce:animate-none' : ''}`}
                                >
                                    {style.icon}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-baseline justify-between gap-2 flex-wrap">
                                        <h3 className="text-body-semibold text-ink">{r.name}</h3>
                                        <span className={`text-caption-2-semibold uppercase tracking-wider ${style.text}`}>
                                            {style.label}
                                        </span>
                                    </div>
                                    <p className="text-caption-1-regular text-ink-muted mt-0.5">{r.description}</p>
                                    <p className="text-caption-1-regular text-ink-secondary mt-1.5">{r.message}</p>
                                    {r.detail && (
                                        <p className="text-caption-2-regular text-ink-muted mt-1 italic break-words">{r.detail}</p>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>

                <button
                    onClick={start}
                    disabled={isRunning}
                    className="w-full py-2.5 rounded-lg bg-accent-soft hover:bg-accent/25 disabled:opacity-50 disabled:cursor-not-allowed text-accent-ink text-xs font-semibold uppercase tracking-wider border border-glass-edge-accent transition-colors motion-reduce:transition-none"
                >
                    {isRunning ? 'Checking…' : 'Check again'}
                </button>
            </div>
        </Modal>
    );
};
