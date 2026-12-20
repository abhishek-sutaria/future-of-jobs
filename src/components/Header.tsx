import React, { Suspense, lazy, useState, useRef, useMemo, useLayoutEffect } from 'react';
import type { Key } from 'react-aria-components';
import { useStore } from '../store';
import { IconZap, IconGlobe, IconMap, IconInfo, IconRocket, IconUser, IconMenu, IconLayers, IconCareerPaths } from './ui/Icons';
import { SegmentedControl, SegmentedControlItem } from './kit/SegmentedControl';
import { ButtonGroup, ButtonGroupItem } from './kit/ButtonGroup';
import { ComboBox, ComboBoxItem } from './kit/Combobox';
import { Chip } from './kit/Chip';
import { RiSearchLine } from './kit/support/icons';
import { MobileMoreSheet } from './MobileMoreSheet';
import { HelpMenu } from './HelpMenu';
import { useIsCompact } from '../hooks/useIsMobile';
import { useUserStore } from '../userStore';
import { Z } from '../config/layers';
import { YEAR_MIN, YEAR_MAX } from '../config/constants';
import { useWorldStore } from '../worldStore';
import { resetViewVisible } from '../utils/resetView';
import { getRoleEntries, searchRoles, type RoleEntry } from '../utils/roles';
import { CONTINENT_DISPLAY_NAMES } from '../config/continents';
import { SCORE_COUNTS } from '../utils/blsScores';
import { SCORES_BADGE_MONTHS, SCORES_DATE_RANGE } from '../utils/scoreDates';

/** Decorative, so it loads after the header itself (it is a large piece of the kit). */
const GlassSurface = lazy(() => import('./kit/GlassSurface'));

interface HeaderProps {
    economyData: { value: string; period: string; color: string } | null;
    loadingEconomy: boolean;
    onOpenSkillsModal: () => void;
    onOpenStartupIdeasModal: () => void;
    onStartTour: () => void;
    onOpenStudentGuide: () => void;
    onOpenHealthCheck: () => void;
    onShowMethodology: () => void;
    /** Reopens IntroModal (what the map shows), from the title; the landing replaced it as the first screen. */
    onOpenIntro?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ economyData, loadingEconomy, onOpenSkillsModal, onOpenStartupIdeasModal, onStartTour, onOpenStudentGuide, onOpenHealthCheck, onShowMethodology, onOpenIntro }) => {
    const mapView = useStore((state) => state.mapView);
    const setMapView = useStore((state) => state.setMapView);
    const openRole = useWorldStore((state) => state.openRole);
    const openCareerPaths = useWorldStore((state) => state.openCareerPaths);
    const isScoring = useStore((state) => state.isScoring);
    const hasAIScores = useStore((state) => state.hasAIScores);
    const scoringProgress = useStore((state) => state.scoringProgress);
    const scoresGeneratedAt = useStore((state) => state.scoresGeneratedAt);
    const scoresSource = useStore((state) => state.scoresSource);
    const openRescoreModal = useStore((state) => state.openRescoreModal);
    const navigate = useStore((state) => state.navigate);
    const isDefaultView = useStore((state) => state.isDefaultView);
    const zoomedToFields = useWorldStore((state) => state.labels.fields);
    const onStage = useWorldStore((state) => state.focusedFamily != null);
    const triggerResetView = useStore((state) => state.triggerResetView);

    // Account state. Deliberately read from the separate user store — identity
    // is not part of the visualisation store and must stay decoupled from the
    // Claude API-key mechanism above.
    const authStatus = useUserStore((state) => state.authStatus);
    const savedCount = useUserStore((state) => state.activity.savedRoles.length);

    // The badge's date is the published scores' own dates (utils/scoreDates),
    // never the build or a browser cache. A user's own re-score is only named
    // in the tooltip, since it changes the Kelley roles in that browser only.
    const ownRescore = (scoresSource === 'cache' || scoresSource === 'live') && scoresGeneratedAt
        ? new Date(scoresGeneratedAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
        : null;
    const scoresBadgeTitle =
        (SCORES_DATE_RANGE ? `Published AI scores, made ${SCORES_DATE_RANGE}, the same for every visitor.` : 'Published AI scores, the same for every visitor.') +
        (ownRescore ? ` This browser shows your own re-score of the Kelley roles from ${ownRescore}.` : '') +
        ` Click to re-score the ${SCORE_COUNTS.kelleyTitles} Kelley roles with your own Claude key (changes only this browser).`;

    const [showMoreSheet, setShowMoreSheet] = useState(false);
    // Phone chrome: a narrow screen, or a short one (a phone on its side).
    const compact = useIsCompact();

    // One header in every view. The Role Selector (Tasks and Map) starts under
    // it, so it never takes room from the header: this is the line it starts on.
    const headerRef = useRef<HTMLElement>(null);
    useLayoutEffect(() => {
        const el = headerRef.current;
        if (!el) return;
        const root = document.documentElement;
        const publish = () => root.style.setProperty('--header-h', `${Math.ceil(el.getBoundingClientRect().bottom)}px`);
        publish();
        const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(publish) : null;
        observer?.observe(el);
        window.addEventListener('resize', publish);
        return () => {
            observer?.disconnect();
            window.removeEventListener('resize', publish);
            root.style.removeProperty('--header-h');
        };
    }, []);

    // Reset view: in the search row on a desktop or tablet, so it never widens
    // the row of buttons or the title column (it used to push into the AI Scores
    // badge); on phone chrome it leads the one row of icons, as it always did.
    const resetButton = resetViewVisible({ mapView, isDefaultView, zoomedToFields, onStage, isMobile: compact }) && (
        <button
            onClick={triggerResetView}
            title="Return the 3D view to its starting position"
            aria-label="Reset view"
            className="shrink-0 px-3 py-2.5 rounded-lg border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-gray-300 hover:text-white text-xs font-semibold uppercase tracking-wider transition-colors min-h-[44px] compact:min-w-[44px] compact:justify-center"
        >
            {/* One word on a phone, or this row takes room from the map. */}
            Reset<span className="compact:hidden"> view</span>
        </button>
    );

    return (
        <>
        <header ref={headerRef} data-header className="absolute top-[var(--safe-top)] left-[var(--safe-left)] right-[var(--safe-right)] px-5 tall:px-8 py-2.5 tall:py-5 [@media(max-height:480px)]:!py-1.5 flex flex-col tall:flex-row [@media(max-height:480px)]:!flex-row justify-between items-start [@media(max-height:480px)]:!items-center pointer-events-none gap-2 tall:gap-4 [@media(max-height:480px)]:!gap-2" style={{ zIndex: Z.header }}>
            {/* The glass bar behind the header (React Bits Glass Surface). It takes no
                pointer: the map under the header's gaps stays reachable, as before. */}
            <Suspense fallback={null}>
                <GlassSurface
                    width="auto"
                    height="auto"
                    borderRadius={16}
                    backgroundOpacity={0.1}
                    className="pointer-events-none"
                    style={{ position: 'absolute', inset: compact ? '4px 6px' : '8px 12px', zIndex: -1 }}
                />
            </Suspense>
            {/* The title column takes what the buttons leave and never pushes them:
                its badges wrap onto more lines instead. */}
            <div className="flex flex-col ml-0 min-w-0 tall:flex-1 tall:pt-[9px] tall:-mb-[9px]">
                <h1 className="text-lg tall:text-xl font-semibold whitespace-nowrap text-white tracking-wide flex items-center gap-2.5">
                    {/* The title reopens IntroModal (what height and colour mean), which no longer opens on its own. */}
                    <button
                        type="button"
                        onClick={onOpenIntro}
                        aria-haspopup="dialog"
                        className="pointer-events-auto flex items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-accent-ink"
                    >
                        <span className="bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-cyan-300 font-bold">AI</span>
                        <span className="text-white/80 font-light">&</span>
                        <span>Future of Work</span>
                    </button>
                </h1>
                <div className="hidden tall:flex items-center gap-3 mt-1.5 flex-wrap">
                    <div className="flex items-center gap-2">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        <p className="text-[11px] md:text-xs text-gray-400 font-medium tracking-wider uppercase">
                            Workforce Intel {YEAR_MIN}–{YEAR_MAX}
                        </p>
                    </div>

                    {isScoring && (
                        <Chip color="cyan" variant="caption" className="hidden md:inline-flex gap-1.5 font-semibold uppercase tracking-wider">
                            <span className="w-1.5 h-1.5 rounded-full bg-accent-ink animate-pulse motion-reduce:animate-none" />
                            {scoringProgress
                                ? `Scoring ${scoringProgress.done}/${scoringProgress.total}`
                                : 'Scoring tasks with AI...'}
                        </Chip>
                    )}

                    {!isScoring && hasAIScores && (
                        <Chip
                            color="lime"
                            variant="caption"
                            className="hidden md:inline-flex gap-1.5 font-semibold uppercase tracking-wider pointer-events-auto cursor-pointer hover:brightness-125 transition-[filter]"
                            title={scoresBadgeTitle}
                            onClick={() => openRescoreModal()}
                            data-testid="scores-badge"
                        >
                            <span className="w-1.5 h-1.5 rounded-full bg-exposure-low" />
                            {SCORES_BADGE_MONTHS ? `AI Scores · ${SCORES_BADGE_MONTHS}` : 'AI Scores'}
                        </Chip>
                    )}

                    {(economyData || loadingEconomy) && (
                        <Chip color="neutral" variant="caption" className="hidden md:inline-flex gap-2 pointer-events-auto" title="Live Data from Bureau of Labor Statistics">
                            <span className="text-[11px] text-gray-400 font-semibold uppercase tracking-wider">US Unemployment</span>
                            {loadingEconomy ? (
                                <span className="text-[11px] text-gray-400 animate-pulse motion-reduce:animate-none">Loading...</span>
                            ) : (
                                <>
                                    <span className={`text-xs font-mono font-bold ${economyData?.color}`}>{economyData?.value}</span>
                                    <span className="text-[11px] text-gray-400">({economyData?.period})</span>
                                </>
                            )}
                        </Chip>
                    )}
                </div>
            </div>

            <div className="flex flex-col items-end gap-2 pointer-events-auto w-full tall:w-auto tall:shrink-0 min-w-0 [@media(max-height:480px)]:!flex-row [@media(max-height:480px)]:!items-center [@media(max-height:480px)]:!w-auto [@media(max-height:480px)]:flex-1 [@media(max-height:480px)]:justify-end">
                {/* One rule for every view and every width: the buttons are one
                    row, never wrapped, in the same place in 3D, Map and Tasks
                    (the Role Selector starts under this header, and the title
                    column gives way, not the buttons). Row 1 is the view
                    switcher, the tools, Help and Saved; row 2 is the search,
                    with Reset view (3D only) to its left. Below 1400px My Skills and
                    Startup Ideas show their icons alone (Career Paths its words
                    from 1024px), so the row fits at 1024px with Saved in it. Phone chrome (a narrow or a
                    short screen) is the icon header with the More sheet; on a
                    short screen it is one row of icons with the search. The
                    Saved/Account button resolves asynchronously (authStatus),
                    so re-verify empirically with it rendered if this row's
                    content changes again, don't trust one quick pass. */}
                <div className="flex items-center gap-1.5 sm:gap-2 justify-end flex-nowrap shrink-0">
                    {/* Mirrors MapView's own "Reset view" (same conditional-only-
                        when-not-default pattern, same plain-text style). The 3D
                        view has no bottom-line "am I at the default framing"
                        signal the way the 2D map's `zoom === 1` does, so
                        Landscape.tsx derives isDefaultView from pan-target
                        distance and reports it here via the store — reported
                        directly: a two-finger touch gesture panned the camera
                        far enough to lose the terrain entirely with no way back
                        short of reloading the page. It also always shows
                        inside a family or field, and zoomed in with no pan
                        (the Kelley toggle's zoom), as the way straight back
                        to the five families. Not on a phone inside a family or
                        field, though: it would wrap this header onto a second
                        row, and Back, the breadcrumb and Esc are right there.
                        On a desktop or tablet it is in the search row (resetButton),
                        so appearing/disappearing never shifts any other button. */}
                    {compact && resetButton}

                    <ViewSwitcher view={mapView} onChange={setMapView} />

                    {/* Same segmented style as the view switcher: one neutral surface,
                        colour only on the icon, so the row reads as three groups
                        (view, tools, help) rather than a strip of coloured pills. */}
                    {/* BoardUI Button Group. */}
                    <ButtonGroup aria-label="Tools" className={`hidden tall:flex ${GROUP_SHELL}`}>
                        <ButtonGroupItem data-tour="tour-skills" onClick={onOpenSkillsModal} aria-label="My Skills" title="My Skills" className={GROUP_BUTTON_CLASS}>
                            <IconZap size={14} className="text-cyan-400" /> <span className={TOOL_LABEL}>My Skills</span>
                        </ButtonGroupItem>
                        <ButtonGroupItem
                            data-tour="tour-startup-ideas"
                            onClick={onOpenStartupIdeasModal}
                            title="Startup Ideas — personalized startup opportunities from your resume"
                            aria-label="Startup Ideas"
                            className={GROUP_BUTTON_CLASS}
                        >
                            <IconRocket size={14} className="text-violet-300" /> <span className={TOOL_LABEL}>Startup Ideas</span>
                        </ButtonGroupItem>
                        {/* The planning group: skills, startup ideas, then career paths. */}
                        {!compact && <CareerPathsButton grouped onClick={() => openCareerPaths()} />}
                    </ButtonGroup>

                    {/* One Help button on a desktop or tablet (the guide and the tour in a small menu);
                        on a phone the guide is in the More sheet and the tour keeps its icon. */}
                    {compact ? (
                        <div role="group" aria-label="Help" className={`flex ${GROUP_CLASS}`}>
                            <button
                                onClick={onStartTour}
                                title="Take a guided tour"
                                aria-label="Take a guided tour"
                                className={`flex items-center justify-center rounded-md ${GROUP_BUTTON_CLASS}`}
                            >
                                <IconInfo size={14} />
                            </button>
                        </div>
                    ) : (
                        <div className={`hidden tall:flex ${GROUP_CLASS}`}>
                            <HelpMenu onOpenStudentGuide={onOpenStudentGuide} onStartTour={onStartTour} buttonClassName={`flex items-center justify-center rounded-md ${GROUP_BUTTON_CLASS}`} />
                        </div>
                    )}

                    {/* My Skills, Startup Ideas, and Guide above are desktop-only —
                        this is their only way in on a phone. */}
                    <button
                        onClick={() => setShowMoreSheet(true)}
                        title="More"
                        className="tall:hidden shrink-0 w-11 h-11 flex items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-gray-300 transition-colors"
                    >
                        <IconMenu size={16} />
                    </button>

                    {/* Hidden entirely when this build has no account backend, so
                        an unconfigured deploy shows no dead control. */}
                    {authStatus !== 'disabled' && (
                        <button
                            onClick={() => navigate('dashboard')}
                            title={
                                authStatus === 'identified'
                                    ? 'Your activity — saved roles, history and reports'
                                    : 'Your activity — saved to this browser; add an email to keep it'
                            }
                            className="shrink-0 flex items-center gap-2 px-3 py-2.5 rounded-lg border border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.08] text-gray-300 hover:text-white text-xs font-semibold uppercase tracking-wider transition-colors min-h-[44px] compact:min-w-[44px] compact:justify-center"
                        >
                            <IconUser size={14} className="text-indigo-300" />
                            <span className="hidden tall:inline">
                                {authStatus === 'identified' ? 'Account' : 'Saved'}
                            </span>
                            {savedCount > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-indigo-500/20 text-indigo-200 text-[11px] leading-none">
                                    {savedCount}
                                </span>
                            )}
                        </button>
                    )}
                </div>

                <div className="flex tall:flex-wrap items-center gap-2 w-full tall:w-auto [@media(max-height:480px)]:!w-auto [@media(max-height:480px)]:min-w-0 [@media(max-height:480px)]:flex-1 [@media(max-height:480px)]:max-w-[260px] justify-end">
                    {/* Career Paths: its own full-screen page (components/careerPaths), not a
                        fourth view of the map. On a desktop or tablet it is the last button of the
                        planning group above (My Skills, Startup Ideas, Career Paths), so search sits
                        alone on this row; a phone has no such group, so its one-tap button stays
                        after the search box. Its label shows from 1024px, the icon alone (named by
                        aria-label) below. Opens with no job, or the path walked last. */}
                    {!compact && resetButton}
                    {compact && <CareerPathsButton onClick={() => openCareerPaths()} />}
                    <div data-tour="tour-search" className="w-full tall:w-auto min-w-0 [@media(max-height:480px)]:flex-1">
                        <SearchBar onSelectRole={openRole} />
                    </div>
                </div>
            </div>
        </header>
        <MobileMoreSheet
            isOpen={showMoreSheet}
            onClose={() => setShowMoreSheet(false)}
            onOpenSkillsModal={onOpenSkillsModal}
            onOpenStartupIdeasModal={onOpenStartupIdeasModal}
            onOpenStudentGuide={onOpenStudentGuide}
            onShowMethodology={onShowMethodology}
            onOpenHealthCheck={onOpenHealthCheck}
            onOpenRescore={() => openRescoreModal()}
            scoresAgeLabel={SCORES_BADGE_MONTHS}
        />
        </>
    );
};

/** The header's Career Paths button: in the planning group (`grouped`, a Button Group item), or on its own on a phone. */
const CareerPathsButton: React.FC<{ onClick: () => void; grouped?: boolean }> = ({ onClick, grouped }) => {
    const props = {
        type: 'button' as const,
        onClick,
        title: 'Career Paths: similar jobs you could move to (O*NET)',
        'aria-label': 'Career Paths',
        'data-testid': 'header-career-paths',
        'data-tour': 'tour-career-paths',
    };
    const content = (
        <>
            <IconCareerPaths size={14} className="text-cyan-300" aria-hidden="true" />
            <span className="hidden lg:inline">Career Paths</span>
        </>
    );
    return grouped ? (
        <ButtonGroupItem {...props} className={GROUP_BUTTON_CLASS}>{content}</ButtonGroupItem>
    ) : (
        <button {...props} className="shrink-0 compact:order-last flex items-center justify-center gap-2 h-11 min-w-[44px] px-3 rounded-lg border border-glass-edge bg-surface-tint hover:bg-surface-hover text-gray-300 hover:text-white text-xs font-semibold uppercase tracking-wider transition-colors">
            {content}
        </button>
    );
};

/** My Skills and Startup Ideas show their words from 1400px; below it the icon stands alone (each has an aria-label). Career Paths keeps its own rule: its label shows from 1024px. */
const TOOL_LABEL = 'hidden min-[1400px]:inline';
/** The outline every header group shares (view switcher, tools, Help): one hairline, no fill. */
const GROUP_SHELL = 'shrink-0 items-center rounded-lg border border-glass-edge overflow-hidden';
const GROUP_CLASS = 'shrink-0 items-center gap-0.5 p-0.5 rounded-lg border border-glass-edge bg-surface-tint';
/** Button Group items keep the header's sizes: 40px tall (44px on touch), caps labels. */
const GROUP_BUTTON_CLASS = 'gap-1.5 h-10 min-w-[44px] px-2.5 sm:px-3 bg-transparent text-xs font-semibold uppercase tracking-wider text-gray-300 hover:text-white hover:bg-surface-hover [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1.5';

type View = 'globe' | 'map' | 'tasks';

const VIEWS: { id: View; label: string; title: string; icon: React.ReactNode; tour?: string }[] = [
    { id: 'globe', label: '3D', title: '3D landscape of jobs', icon: <IconGlobe size={14} /> },
    { id: 'map', label: 'Map', title: '2D US map by state', icon: <IconMap size={14} /> },
    { id: 'tasks', label: 'Tasks', title: 'Every role split into its tasks', icon: <IconLayers size={14} />, tour: 'tour-tasks' },
];

/**
 * The three views are one control in one fixed place: the current view is
 * highlighted and you leave it by picking another — never by hunting for a
 * "Close map" / "Globe" / click-Tasks-again button that moves between modes.
 * Labels collapse to icons below 640px so the row fits a 320px phone.
 * BoardUI Segmented Control (one selection that cannot be emptied; arrow keys move between views).
 */
const ViewSwitcher: React.FC<{ view: View; onChange: (v: View) => void }> = ({ view, onChange }) => (
    <SegmentedControl
        data-tour="tour-toggle"
        aria-label="View"
        selectedKeys={[view]}
        onSelectionChange={(keys) => {
            const next = [...keys][0] as View | undefined;
            if (next && next !== view) onChange(next);
        }}
        className="shrink-0 flex items-center border border-glass-edge"
    >
        {VIEWS.map((v) => (
            <SegmentedControlItem
                key={v.id}
                id={v.id}
                data-tour={v.tour}
                aria-label={v.label}
                className={({ isSelected }) => `gap-1.5 h-9 min-w-[44px] px-2.5 sm:px-3 text-xs font-semibold uppercase tracking-wider ${isSelected ? '!text-accent-ink' : ''}`}
            >
                <span title={v.title} className="flex items-center gap-1.5">
                    {v.icon}
                    <span className="hidden sm:inline [@media(max-height:480px)]:!hidden">{v.label}</span>
                </span>
            </SegmentedControlItem>
        ))}
    </SegmentedControl>
);

/**
 * BoardUI Combobox over every role: the 50 Kelley titles plus every other BLS
 * occupation. Same copy, same rows (Kelley tag, field) and Enter still opens
 * the first match.
 */
const SearchBar: React.FC<{ onSelectRole: (role: RoleEntry) => void }> = ({ onSelectRole }) => {
    const jobs = useStore((s) => s.jobs);
    const entries = useMemo(() => getRoleEntries(jobs), [jobs]);
    const [query, setQuery] = useState('');
    const matches = useMemo(() => (query.trim().length > 1 ? searchRoles(entries, query) : []), [entries, query]);

    const select = (role: RoleEntry | undefined) => {
        if (!role) return;
        onSelectRole(role);
        setQuery('');
    };

    return (
        <div
            className="relative w-full tall:w-[260px]"
            onKeyDownCapture={(e) => {
                // Enter with no row picked out opens the first match, as it always has.
                const input = e.target as HTMLElement;
                if (e.key === 'Enter' && matches.length > 0 && !input.getAttribute('aria-activedescendant')) {
                    e.preventDefault();
                    select(matches[0]);
                }
            }}
        >
            <ComboBox
                aria-label="Search jobs"
                placeholder="Search 830 jobs..."
                items={matches}
                inputValue={query}
                onInputChange={setQuery}
                selectedKey={null}
                onSelectionChange={(key: Key | null) => select(matches.find((m) => m.key === key))}
                menuTrigger="input"
                allowsEmptyCollection={query.trim().length > 1}
                leadingIcon={RiSearchLine}
                emptyMessage="No jobs found"
                className="[&_input]:text-sm [&_[data-slot=input-group]]:min-h-[44px]"
                popoverClassName="z-[150] !w-[min(340px,calc(100vw-2rem))] max-h-[340px]"
            >
                {(r: RoleEntry) => (
                    <ComboBoxItem id={r.key} textValue={r.title} className="!h-auto py-2">
                        <span className="min-w-0 flex-1">
                            <span className="block font-medium text-ink text-sm leading-snug line-clamp-2">{r.title}</span>
                            {r.kind === 'kelley' && r.blsTitle !== r.title && (
                                <span className="block text-[11px] text-ink-muted truncate">BLS: {r.blsTitle}</span>
                            )}
                        </span>
                        <span className="flex items-center gap-1 shrink-0">
                            {r.kind === 'kelley' && (
                                <Chip color="yellow" variant="caption" className="text-[11px] uppercase tracking-wider" title="One of the 50 Kelley business roles. Every scored job has published AI scores and the same panel; this tag only marks the Kelley list.">Kelley</Chip>
                            )}
                            <Chip color="neutral" variant="caption" className="text-[11px] uppercase tracking-wider max-w-[7.5rem] whitespace-normal text-right leading-tight">{CONTINENT_DISPLAY_NAMES[r.continent]}</Chip>
                        </span>
                    </ComboBoxItem>
                )}
            </ComboBox>
        </div>
    );
};
