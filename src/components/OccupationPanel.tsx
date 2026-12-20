import React from 'react';
import { useWorldStore } from '../worldStore';
import { DATA_SOURCES, YEAR_MAX, YEAR_MIN } from '../config/constants';
import { CONTINENT_DISPLAY_NAMES } from '../config/continents';
import { continentOf, INDEX_CONTINENT_BY_CODE, type OccupationEntry } from '../utils/occupationIndex';
import { blsEpGrowthPathPoints } from '../utils/terrainMath';
import { AI_SOON_TITLE, formatCount, formatGrowth, NO_TASKS_NOTE, NOT_SCORED_TITLE, WORKERS_NOTE, noOwnTaskListNote } from '../utils/roleFormat';
import { payBaseNote } from '../utils/wages';
import { PayLine } from './RolePay';
import { PanelScroll, PanelShell } from './panel/PanelShell';
import { SourceBadges, type SourceChip } from './panel/PanelKit';
import { StatTile } from './kit/StatCards';
import { CloseButton } from './ui/CloseButton';
import { OpenCareerPathsButton } from './careerPaths/OpenCareerPathsButton';
import { IconInfo, IconSparkles } from './ui/Icons';
import { SCORE_COVERAGE } from '../utils/blsScores';
import { windowOpen } from './ui/windowOpen';

/**
 * Panel for a BLS occupation with NO published AI scores (the "All Other"
 * groups O*NET lists no tasks for), and the loading state of any occupation
 * panel. A scored occupation opens the common role panel instead
 * (JobDetailPanel via utils/blsRoleJob, chosen in UI.tsx), with every feature
 * a Kelley role has. This one shows published BLS / O*NET numbers only and
 * makes no Claude call of any kind.
 */
export const OccupationPanel: React.FC<{ soc: string; onClose: () => void }> = ({ soc, onClose }) => {
    const code = continentOf(soc);
    const file = useWorldStore((s) => s.continentFiles[code]);
    const error = useWorldStore((s) => s.continentErrors[code]);
    const loadContinent = useWorldStore((s) => s.loadContinent);

    React.useEffect(() => {
        if (!file) void loadContinent(code);
    }, [file, code, loadContinent]);

    React.useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && !windowOpen()) onClose();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);

    const occupation = file?.occupations[soc];

    return (
        <PanelShell
            onClose={onClose}
            dialog
            label={occupation?.title ?? 'Occupation'}
            padClass="[--pad:0.5rem] md:[--pad:2rem] safe-pad"
            panelClass="max-w-5xl max-h-[calc(92vh-var(--safe-top)-var(--safe-bottom))]"
        >
            {occupation ? (
                <OccupationBody occupation={occupation} onClose={onClose} />
            ) : (
                <div className="flex items-start justify-between gap-4 p-6">
                    <p className="text-body-medium text-ink-muted" role="status">
                        {error ?? 'Loading this occupation…'}
                    </p>
                    <div className="flex items-center gap-2">
                        {error && (
                            <button
                                type="button"
                                onClick={() => void loadContinent(code)}
                                className="px-3 py-2 min-h-[44px] bg-accent hover:bg-accent-deep text-on-accent rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors motion-reduce:transition-none"
                            >
                                Try again
                            </button>
                        )}
                        <CloseButton onClick={onClose} label="Close panel" />
                    </div>
                </div>
            )}
        </PanelShell>
    );
};

export const OccupationBody: React.FC<{ occupation: OccupationEntry; onClose: () => void }> = ({ occupation: o, onClose }) => {
    const [showWorkersNote, setShowWorkersNote] = React.useState(false);
    const [showPayNote, setShowPayNote] = React.useState(false);
    const continent = INDEX_CONTINENT_BY_CODE.get(continentOf(o.soc));
    const ep = o.ep;
    const baseNote = payBaseNote(o.employment);
    const sourceChips: SourceChip[] = [
        ...(ep ? [{ key: 'ep', label: 'EP', provenance: 'BLS_EP' as const }] : []),
        { key: 'pay', label: 'Pay', provenance: 'BLS_OES_WAGES' as const },
        ...(o.description ? [{ key: 'onet', label: 'O*NET', provenance: 'ONET' as const }] : []),
    ];

    return (
        <>
            <div className="flex-none px-4 py-3 md:px-6 md:py-4 border-b border-glass-edge flex justify-between items-start gap-4">
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span
                            className="px-2 py-0.5 rounded text-caption-2-regular font-semibold uppercase tracking-wider bg-accent-soft text-accent-ink border border-glass-edge-accent"
                            title={continent?.title}
                        >
                            {CONTINENT_DISPLAY_NAMES[continentOf(o.soc)]}
                        </span>
                        <span className="text-caption-2-regular text-ink-muted font-mono">BLS {o.soc}</span>
                        <OpenCareerPathsButton soc={o.soc} />
                    </div>
                    <h2 className="text-title-2-semibold md:text-title-1-semibold font-heading text-ink tracking-tight">{o.title}</h2>
                    <div className="flex items-start gap-1.5">
                        <PayLine entry={o} baseNote={baseNote} />
                        <button
                            type="button"
                            onClick={() => setShowPayNote((v) => !v)}
                            aria-expanded={showPayNote}
                            aria-label="Where the pay figure comes from"
                            title={baseNote}
                            className="mt-1 w-7 h-7 [@media(pointer:coarse)]:w-9 [@media(pointer:coarse)]:h-9 -my-1 flex items-center justify-center rounded text-ink-muted hover:text-accent-ink"
                        >
                            <IconInfo size={12} />
                        </button>
                    </div>
                    {showPayNote && <p className="text-caption-2-regular text-ink-muted mt-1">{baseNote}</p>}
                    <SourceBadges chips={sourceChips} label="Data sources for this occupation" />
                </div>
                <CloseButton onClick={onClose} label="Close panel" />
            </div>

            <PanelScroll>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2 md:gap-3 px-4 md:px-6 py-3 border-b border-glass-edge">
                    {/* Workers: BLS EP 2025, all workers including self-employed */}
                    <StatTile className="px-3 py-2">
                        {ep ? (
                            <>
                                <button
                                    type="button"
                                    onClick={() => setShowWorkersNote((v) => !v)}
                                    aria-expanded={showWorkersNote}
                                    title={WORKERS_NOTE}
                                    className="text-left flex items-baseline gap-1.5"
                                >
                                    <span className="text-title-3-semibold max-md:text-headline-semibold tabular-nums leading-tight text-ink" data-testid="workers">
                                        {formatCount(ep.employment2025)} workers
                                    </span>
                                    <IconInfo size={11} className="text-ink-muted shrink-0" />
                                </button>
                                <p className="text-caption-2-regular uppercase text-ink-muted font-semibold tracking-wider">Workers, {YEAR_MIN}</p>
                                {showWorkersNote && <p className="text-caption-2-regular text-ink-muted mt-1 leading-snug">{WORKERS_NOTE}</p>}
                            </>
                        ) : (
                            <p className="text-caption-1-regular text-ink-muted" title={o.nullReasons.ep}>BLS publishes no {YEAR_MIN} projection for this occupation.</p>
                        )}
                    </StatTile>

                    {/* Growth: BLS EP percent change 2025–35, with its straight-line path */}
                    <StatTile className="px-3 py-2 flex items-center gap-3">
                        {ep ? <GrowthTile pct={ep.percentChange} employment2035={ep.employment2035} /> : (
                            <p className="text-caption-1-regular text-ink-muted">No BLS projection.</p>
                        )}
                    </StatTile>

                    {(
                        /* No AI scores: an honest state, never a placeholder number */
                        <div className="col-span-2 md:col-span-1 rounded-xl px-3 py-2 border border-dashed border-glass-edge-strong bg-surface-tint min-w-0" data-testid="ai-soon">
                            <div className="flex items-center gap-1.5 text-ink-secondary text-body-semibold">
                                <IconSparkles size={13} className="text-ink-muted" /> {o.tasks.length === 0 ? NOT_SCORED_TITLE : AI_SOON_TITLE}
                            </div>
                            <p className="text-caption-2-regular text-ink-muted leading-snug mt-0.5">
                                {o.tasks.length === 0
                                    ? `O*NET lists no tasks for this ${o.title.includes('All Other') ? '“All Other” group' : 'occupation'}, so there is nothing to score. `
                                    : ''}
                                {SCORE_COVERAGE.sentence}
                                {o.tasks.length > 0 && ' This occupation’s tasks are not rated yet.'}
                            </p>
                        </div>
                    )}
                </div>

                <div className="px-4 py-4 md:px-6 space-y-4">
                    {o.description && (
                        <section>
                            <h3 className="text-caption-2-regular uppercase tracking-widest text-ink-muted font-semibold mb-1">What they do</h3>
                            <p className="text-body-medium text-ink-secondary leading-relaxed" data-testid="description">{o.description}</p>
                        </section>
                    )}

                    <section>
                        <h3 className="text-caption-2-regular uppercase tracking-widest text-ink-muted font-semibold mb-2">
                            Day-to-day tasks <span className="normal-case tracking-normal text-ink-muted">· O*NET 30.1</span>
                        </h3>
                        {o.tasks.length > 0 ? (
                            <ul className="space-y-1.5" data-testid="task-list">
                                {o.tasks.map((t) => (
                                    <li key={`${t.onetCode}-${t.id}`} className="flex items-start gap-2 text-body-medium text-ink-secondary leading-snug">
                                        <span className="mt-1.5 w-1 h-1 rounded-full bg-accent-ink/70 shrink-0" aria-hidden="true" />
                                        <span className="min-w-0">
                                            <span data-testid="task-text">{t.text}</span>
                                            {t.type === 'Supplemental' && (
                                                <span className="ml-1.5 text-caption-2-regular uppercase tracking-wider text-ink-muted">Supplemental</span>
                                            )}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="text-body-medium text-ink-muted" data-testid="no-tasks">{NO_TASKS_NOTE}</p>
                        )}
                    </section>
                </div>
            </PanelScroll>

            <div
                className="flex-none p-3 border-t border-glass-edge flex justify-end text-caption-2-regular text-ink-muted font-mono uppercase tracking-wider"
                style={{ paddingBottom: 'max(0.75rem, calc(env(safe-area-inset-bottom) - var(--safe-bottom)))' }}
            >
                <span>
                    Sources: {[ep && DATA_SOURCES.BLS_EP, DATA_SOURCES.BLS_OES_WAGES, o.description && DATA_SOURCES.ONET].filter(Boolean).join(', ')}
                </span>
            </div>
        </>
    );
};

/**
 * The role's BLS occupation as published, under the role panel's tasks: its
 * workers, O*NET description and full O*NET task list. For a Kelley title the
 * occupation can be wider than the title (Brand Manager is in 11-2021
 * Marketing Managers), so the heading names it. With no list of its own (the
 * combined jobs), it names the O*NET codes the scored tasks come from.
 */
export const OccupationAbout: React.FC<{ occupation: OccupationEntry; roleTitle: string; scoredFrom?: readonly string[] }> = ({ occupation: o, roleTitle, scoredFrom = [] }) => (
    <section className="rounded-xl border border-glass-edge bg-surface-tint p-4 space-y-3" data-testid="occupation-about">
        <div>
            <h3 className="text-caption-2-regular uppercase tracking-widest text-ink-muted font-semibold">
                {o.title === roleTitle ? 'About this occupation' : `About the BLS occupation: ${o.title}`}
                <span className="normal-case tracking-normal text-ink-muted"> · BLS {o.soc}</span>
            </h3>
            {o.ep && (
                <p className="text-caption-2-regular text-ink-muted mt-1 tabular-nums" data-testid="about-workers">
                    {formatCount(o.ep.employment2025)} workers in {YEAR_MIN}, {formatCount(o.ep.employment2035)} projected for {YEAR_MAX} ({formatGrowth(o.ep.percentChange)}). {WORKERS_NOTE}
                </p>
            )}
        </div>
        {o.description && <p className="text-body-medium text-ink-secondary leading-relaxed" data-testid="description">{o.description}</p>}
        {o.tasks.length === 0 ? (
            <p className="text-caption-2-regular text-ink-muted leading-snug" data-testid="task-source-note">{noOwnTaskListNote(o.soc, scoredFrom)}</p>
        ) : (
            <details>
                <summary className="cursor-pointer text-caption-2-regular text-accent-ink hover:text-ink min-h-[32px] flex items-center">
                    All {o.tasks.length} O*NET tasks for this occupation
                </summary>
                <ul className="space-y-1.5 mt-2" data-testid="task-list">
                    {o.tasks.map((t) => (
                        <li key={`${t.onetCode}-${t.id}`} className="flex items-start gap-2 text-body-medium text-ink-secondary leading-snug">
                            <span className="mt-1.5 w-1 h-1 rounded-full bg-accent-ink/70 shrink-0" aria-hidden="true" />
                            <span className="min-w-0">
                                <span data-testid="task-text">{t.text}</span>
                                {t.type === 'Supplemental' && (
                                    <span className="ml-1.5 text-caption-2-regular uppercase tracking-wider text-ink-muted">Supplemental</span>
                                )}
                            </span>
                        </li>
                    ))}
                </ul>
            </details>
        )}
    </section>
);

const GrowthTile: React.FC<{ pct: number; employment2035: number }> = ({ pct, employment2035 }) => {
    const points = blsEpGrowthPathPoints(pct);
    const color = pct < 0 ? 'var(--color-exposure-high)' : pct > 0 ? 'var(--color-exposure-low)' : 'var(--color-ink-muted)';
    const lo = Math.min(0, ...points);
    const span = Math.max(0, ...points) - lo || 1;
    const y = (v: number) => 22 - ((v - lo) / span) * 20;
    return (
        <>
            <div className="min-w-0">
                <div className="text-title-3-semibold tabular-nums leading-tight" style={{ color }} data-testid="growth">{formatGrowth(pct)}</div>
                <p className="text-caption-2-regular uppercase text-ink-muted font-semibold tracking-wider">Growth Outlook</p>
                <p className="text-caption-2-regular text-ink-muted">
                    BLS outlook, {YEAR_MIN}–{String(YEAR_MAX).slice(2)} · <span className="tabular-nums">{formatCount(employment2035)}</span> in {YEAR_MAX}
                </p>
            </div>
            <svg width="56" height="24" className="overflow-visible shrink-0 ml-auto max-md:hidden" aria-hidden="true">
                <line x1="0" y1={y(0)} x2="56" y2={y(0)} stroke="var(--color-glass-edge)" strokeWidth="1" strokeDasharray="3 2" />
                <polyline
                    fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
                    points={points.map((v, i) => `${i * (56 / (points.length - 1))},${y(v)}`).join(' ')}
                />
                <circle cx="56" cy={y(pct)} r="2.5" fill={color} />
            </svg>
        </>
    );
};
