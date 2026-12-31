import React, { useState, useRef, useLayoutEffect } from 'react';
import { useStore } from '../store';
import { IconZap, IconGlobe, IconMap, IconRocket, IconUser, IconMenu, IconLayers, IconCareerPaths, IconSearch } from './ui/Icons';
import { SegmentedControl, SegmentedControlItem } from './kit/SegmentedControl';
import { ButtonGroup, ButtonGroupItem } from './kit/ButtonGroup';
import { MobileMoreSheet } from './MobileMoreSheet';
import { HelpMenuButton } from './HelpMenuButton';
import { ResetViewButton } from './ResetViewButton';
import { prefetchCareerPaths } from './careerPaths/careerPathsChunk';
import { useIsCompact } from '../hooks/useIsMobile';
import { useUserStore } from '../userStore';
import { Z } from '../config/layers';
import { useWorldStore } from '../worldStore';
import { requestJobPalette } from '../utils/jobPalette';
import { SCORES_BADGE_MONTHS } from '../utils/scoreDates';

interface HeaderProps {
    onOpenSkillsModal: () => void;
    onOpenStartupIdeasModal: () => void;
    onStartTour: () => void;
    onOpenStudentGuide: () => void;
    onOpenHealthCheck: () => void;
    onShowMethodology: () => void;
    onOpenAbout: () => void;
}

/**
 * Iteration 2: the header is the title as plain text and one glass dock (AUDIT.md
 * Section C). The dock is a BoardUI Button Group holding the BoardUI Segmented
 * Control for the three views, then the three pages that open over the map, then
 * Search (the Cmd/Ctrl+K job palette), Reset view, Help (coss Menu) and Saved.
 * On phone chrome it holds the views, Search, Career Paths and the More button,
 * whose coss Drawer has everything else; Reset view sits by the field picker
 * there (WorldBar). Re-score and the scores' dates are in the Help menu and the
 * More sheet (and under Sources). Every button is the one glass control
 * (index.css .glass-item inside the .glass-group dock).
 */
export const Header: React.FC<HeaderProps> = ({ onOpenSkillsModal, onOpenStartupIdeasModal, onStartTour, onOpenStudentGuide, onOpenHealthCheck, onShowMethodology, onOpenAbout }) => {
    const mapView = useStore((state) => state.mapView);
    const setMapView = useStore((state) => state.setMapView);
    const openCareerPaths = useWorldStore((state) => state.openCareerPaths);
    const isScoring = useStore((state) => state.isScoring);
    const hasAIScores = useStore((state) => state.hasAIScores);
    const scoringProgress = useStore((state) => state.scoringProgress);
    const openRescoreModal = useStore((state) => state.openRescoreModal);
    const navigate = useStore((state) => state.navigate);

    // Account state. Deliberately read from the separate user store — identity
    // is not part of the visualisation store and must stay decoupled from the
    // Claude API-key mechanism above.
    const authStatus = useUserStore((state) => state.authStatus);
    const savedCount = useUserStore((state) => state.activity.savedRoles.length);

    const [showMoreSheet, setShowMoreSheet] = useState(false);
    // Phone chrome: a narrow screen, or a short one (a phone on its side).
    const compact = useIsCompact();

    // One header in every view. The Role Selector (Tasks and Map), the fields bar
    // and the 3D framing start under it: this is the line it ends on.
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

    // Re-score with your own key: in the Help menu on a desktop, in the More sheet on a phone.
    const canRescore = hasAIScores && !isScoring;

    return (
        <>
        <header
            ref={headerRef}
            data-header
            className={`absolute top-[var(--safe-top)] left-[var(--safe-left)] right-[var(--safe-right)] px-4 pt-2 tall:px-6 tall:pt-4 [@media(max-height:480px)]:!pt-1.5 ${HEADER_GRID} pointer-events-none`}
            style={{ zIndex: Z.header }}
        >
            {/* Plain text on the ground, no box. A phone held upright has no room beside
                the dock: the title is on the loading screen, and here for screen readers.
                Its right padding is the dock's least gap to it (HEADER_GRID). */}
            <div className={HEADER_TITLE}>
                <h1 className="font-heading text-lg tall:text-xl font-semibold text-ink whitespace-nowrap tracking-wide [text-shadow:0_1px_12px_color-mix(in_srgb,var(--color-ground)_85%,transparent)]">
                    AI &amp; Future of Work
                </h1>
                {/* Only while your own re-score runs (Help > Re-score AI). From 1280px,
                    where it fits beside the title without pushing the dock off centre. */}
                {isScoring && (
                    <span className="hidden xl:inline-flex items-center gap-1.5 px-2.5 h-7 rounded-full border border-glass-edge-accent bg-accent-soft text-accent-ink text-xs font-medium whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-accent-ink animate-pulse motion-reduce:animate-none" />
                        {scoringProgress
                            ? `Scoring ${scoringProgress.done}/${scoringProgress.total}`
                            : 'Scoring tasks with AI...'}
                    </span>
                )}
            </div>

            {/* The dock: one glass pill, one row (BoardUI Button Group), in the middle column. */}
            <ButtonGroup className={`glass-group pointer-events-auto ${HEADER_DOCK} !overflow-visible !divide-x-0 flex flex-nowrap items-center gap-0.5 p-1 max-[359px]:px-0.5`}>
                <ViewSwitcher view={mapView} onChange={setMapView} />
                <span className={DOCK_SEP} aria-hidden="true" />

                {!compact && (
                    <>
                        {/* Still one group for screen readers, laid out as part of the dock's row. */}
                        <div role="group" aria-label="Tools" className="contents">
                        <ButtonGroupItem data-tour="tour-skills" onClick={onOpenSkillsModal} aria-label="My Skills" title="My Skills" className={DOCK_BUTTON}>
                            <IconZap size={15} aria-hidden="true" /> <span className={TOOL_LABEL}>My Skills</span>
                        </ButtonGroupItem>
                        <ButtonGroupItem
                            data-tour="tour-startup-ideas"
                            onClick={onOpenStartupIdeasModal}
                            title="Startup ideas from your resume"
                            aria-label="Startup Ideas"
                            className={DOCK_BUTTON}
                        >
                            <IconRocket size={15} aria-hidden="true" /> <span className={TOOL_LABEL}>Startup Ideas</span>
                        </ButtonGroupItem>
                        <CareerPathsButton onClick={() => openCareerPaths()} />
                        </div>
                        <span className={DOCK_SEP} aria-hidden="true" />
                    </>
                )}

                <ButtonGroupItem
                    data-tour="tour-search"
                    data-testid="dock-search"
                    onClick={(e) => requestJobPalette(e.currentTarget)}
                    aria-label="Search jobs"
                    title="Search jobs"
                    aria-haspopup="dialog"
                    className={DOCK_ICON}
                >
                    <IconSearch size={16} aria-hidden="true" />
                </ButtonGroupItem>

                {compact ? (
                    <>
                        <CareerPathsButton onClick={() => openCareerPaths()} />
                        {/* Everything else on a phone: the More sheet (coss Drawer). */}
                        <ButtonGroupItem
                            onClick={() => setShowMoreSheet(true)}
                            title="More"
                            aria-label="More"
                            aria-haspopup="dialog"
                            data-testid="more-button"
                            className={DOCK_ICON}
                        >
                            <IconMenu size={16} aria-hidden="true" />
                        </ButtonGroupItem>
                    </>
                ) : (
                    <>
                        {/* Always in this slot; greyed out when the view is already at its start. */}
                        <ResetViewButton className={DOCK_ICON} />
                        <HelpMenuButton
                            onOpenStudentGuide={onOpenStudentGuide}
                            onStartTour={onStartTour}
                            onOpenAbout={onOpenAbout}
                            onOpenRescore={canRescore ? () => openRescoreModal() : undefined}
                            scoresAgeLabel={SCORES_BADGE_MONTHS}
                            buttonClassName={DOCK_ICON}
                        />
                        {/* Hidden entirely when this build has no account backend, so
                            an unconfigured deploy shows no dead control. */}
                        {authStatus !== 'disabled' && (
                            <ButtonGroupItem
                                onClick={() => navigate('dashboard')}
                                aria-label={authStatus === 'identified' ? 'Account' : 'Saved'}
                                title={
                                    authStatus === 'identified'
                                        ? 'Saved roles, history and reports'
                                        : 'Saved to this browser. Add an email to keep it.'
                                }
                                className={savedCount > 0 ? DOCK_COUNT : DOCK_ICON}
                            >
                                <IconUser size={16} aria-hidden="true" />
                                {savedCount > 0 && <span className="tabular-nums text-xs">{savedCount}</span>}
                            </ButtonGroupItem>
                        )}
                    </>
                )}
            </ButtonGroup>
        </header>
        <MobileMoreSheet
            isOpen={showMoreSheet}
            onClose={() => setShowMoreSheet(false)}
            onOpenSkillsModal={onOpenSkillsModal}
            onOpenStartupIdeasModal={onOpenStartupIdeasModal}
            onOpenStudentGuide={onOpenStudentGuide}
            onStartTour={onStartTour}
            onShowMethodology={onShowMethodology}
            onOpenHealthCheck={onOpenHealthCheck}
            onOpenAbout={onOpenAbout}
            onOpenRescore={canRescore ? () => openRescoreModal() : undefined}
            onOpenSaved={authStatus !== 'disabled' ? () => navigate('dashboard') : undefined}
            savedLabel={authStatus === 'identified' ? 'Account' : 'Saved'}
            scoresAgeLabel={SCORES_BADGE_MONTHS}
        />
        </>
    );
};

/** The dock's Career Paths button: words from 1024px on a desktop, the icon alone (named by aria-label) below and on a phone. */
const CareerPathsButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
    <ButtonGroupItem
        onClick={onClick}
        onPointerEnter={prefetchCareerPaths}
        onFocus={prefetchCareerPaths}
        title="Career Paths: similar jobs you could move to (O*NET)"
        aria-label="Career Paths"
        data-testid="header-career-paths"
        data-tour="tour-career-paths"
        className={DOCK_BUTTON}
    >
        <IconCareerPaths size={15} aria-hidden="true" /> <span className={TOOL_LABEL}>Career Paths</span>
    </ButtonGroupItem>
);

/**
 * Iteration 2, Step 6: the header is three columns, the title, the dock and an empty one
 * as wide as the title's. The two outer columns share the room equally, so the dock sits
 * on the window's centre line, the same axis as the year slider. The title's column never
 * gets narrower than the title plus its 24px right padding (HEADER_TITLE), so when the
 * window is too narrow for that the dock moves right only as far as it must, and never
 * past the right margin (the empty column only shrinks to nothing). Below 640px the title
 * is for screen readers only, out of the grid, so the dock is simply centred.
 * justify-center only acts if the dock alone is wider than the row: it overflows evenly.
 */
const HEADER_GRID = 'grid grid-cols-[1fr_auto_1fr] items-center justify-center';
const HEADER_TITLE = 'col-start-1 row-start-1 justify-self-start flex items-center gap-3 pr-6 max-sm:sr-only';
const HEADER_DOCK = 'col-start-2 row-start-1';

/**
 * My Skills, Startup Ideas and Career Paths show their words from 1024px (a tablet on its
 * side has no hover, so no tooltip); below it the icon stands alone, with its tooltip and
 * aria-label. From 1024 to 1279px the dock makes the room by layout alone (COMPACT_DOCK).
 * The three views do the same (ViewSwitcher), so below 1024px the dock is icons only.
 */
const TOOL_LABEL = 'hidden lg:inline';
/**
 * 1024 to 1279px (Step 5): the buttons with words, the three views included, take 8px
 * padding and a 6px gap between icon and word, and the hairlines 2px either side, so the
 * whole dock fits beside the title with the three words, Saved and touch-size buttons.
 */
const COMPACT_DOCK = 'lg:max-xl:px-2';
const COMPACT_GAP = 'lg:max-xl:gap-1.5';
/** A dock button with words (the one glass control, inside the dock). */
const DOCK_BUTTON = `glass-item gap-2 px-3 max-lg:px-0 ${COMPACT_DOCK} [&>span]:inline-flex [&>span]:items-center [&>span]:gap-2 lg:max-xl:[&>span]:gap-1.5`;
/** The hairline between the dock's groups (2px either side on a phone under 360px, so the dock fits a 320px screen). */
const DOCK_SEP = 'glass-sep lg:max-xl:!mx-0.5 max-[359px]:!mx-0.5';
/** A dock button that is an icon alone. */
const DOCK_ICON = 'glass-item inline-flex items-center justify-center px-0';
/**
 * Saved with a count (Step 6): the icon and the number side by side in one row, at the
 * dock's one button height. ButtonGroupItem wraps its children in a span, where the svg
 * is a block (Tailwind preflight) and pushed the number under it.
 */
const DOCK_COUNT = `glass-item inline-flex items-center justify-center px-3 ${COMPACT_DOCK} [&>span]:inline-flex [&>span]:items-center [&>span]:gap-1.5`;

type View = 'globe' | 'map' | 'tasks';

const VIEWS: { id: View; label: string; title: string; icon: React.ReactNode; tour?: string }[] = [
    { id: 'globe', label: '3D', title: '3D landscape of jobs', icon: <IconGlobe size={15} aria-hidden="true" /> },
    { id: 'map', label: 'Map', title: '2D US map by state', icon: <IconMap size={15} aria-hidden="true" /> },
    { id: 'tasks', label: 'Tasks', title: 'Every role split into its tasks', icon: <IconLayers size={15} aria-hidden="true" />, tour: 'tour-tasks' },
];

/**
 * The three views are one control in one fixed place: the current view is
 * highlighted and you leave it by picking another — never by hunting for a
 * "Close map" / "Globe" / click-Tasks-again button that moves between modes.
 * Labels show from 1024px, like the tools' words (Step 6: below it a centred dock with
 * Saved has no room for them beside the title on a 768px iPad); from 1024 to 1279px the
 * segments are compact (COMPACT_DOCK) so the tools keep their words.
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
        className="glass-segments shrink-0 flex items-center"
    >
        {VIEWS.map((v) => (
            <SegmentedControlItem
                key={v.id}
                id={v.id}
                data-tour={v.tour}
                aria-label={v.label}
                className={`glass-item gap-2 px-3 max-lg:px-0 ${COMPACT_DOCK} [@media(max-height:480px)]:!px-0`}
            >
                <span title={v.title} className={`flex items-center gap-2 ${COMPACT_GAP}`}>
                    {v.icon}
                    <span className="hidden lg:inline [@media(max-height:480px)]:!hidden">{v.label}</span>
                </span>
            </SegmentedControlItem>
        ))}
    </SegmentedControl>
);
