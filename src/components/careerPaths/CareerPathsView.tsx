/**
 * The Career Paths screen: a full-screen page, separate from the 3D landscape,
 * showing the jobs O*NET 30.1 lists as related to one job ("Similar jobs you
 * could move to"), sorted by level from O*NET Job Zones: step down on the
 * left, same level under the centre job, step up on the right, and "Level not
 * available" when either job has no single Job Zone. A group with no job is
 * left out, and a muted line on the centre card says so. Click a related job
 * and it becomes the centre; the trail at the top walks back. With no job
 * picked, the page is one search box.
 *
 * NOTHING INVENTED, AND NO CLAUDE CALL. Every card and arrow is one stored
 * O*NET link (utils/careerPaths), in O*NET's order; pay is the BLS OEWS May
 * 2025 median annual wage, AI Exposure this site's published score. Missing
 * data says "no data" / "not scored". "Open job details" hands over to the
 * normal role panel (worldStore.openRole), which behaves as it always has.
 *
 * Loaded lazily by CareerPathsHost, with utils/careerPaths and its data.
 * Desktop (content width >= DESKTOP_MIN_WIDTH): the lane picture from
 * utils/careerPathsLayout, arrows in one SVG; every card is as tall as its
 * full title needs, measured with the page's own fonts. Narrower (phones,
 * landscape phones, tablets): the groups stacked under the centre card with
 * short vertical connectors.
 *
 * Revamp Step 4 (looks only; same content, order and rules): the background is
 * one still picture of the landscape in its lines-only look, dimmed
 * (world/CareerBackdropCapture; no render loop runs); the centre card's three
 * figures sit in kit Stat Card tiles; each group is a kit Animated List (plain
 * list semantics, each card still its own button, desktop cards at the
 * layout's places); the trail is the kit Breadcrumb; the search is the kit
 * Search Field, still a combobox with the same list.
 */

import React, { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../../store';
import { useWorldStore } from '../../worldStore';
import { Z } from '../../config/layers';
import { CONTINENT_DISPLAY_NAMES } from '../../config/continents';
import { aiExposureFor, CAREER_PATHS_NO_LINKS, CAREER_PATHS_SOURCE, getCareerPaths, type CareerPaths } from '../../utils/careerPaths';
import { roleScaleFor } from '../../utils/allRoleScale';
import { continentOf } from '../../utils/occupationIndex';
import type { RoleScale } from '../../utils/roleScale';
import { getRoleEntries, searchRoles, type RoleEntry } from '../../utils/roles';
import { isChunkLoadError, reloadForNewBuild } from '../../utils/staleBuild';
import {
    absentLines,
    aiView,
    CAREER_PATHS_HERO_LINE,
    CAREER_PATHS_SOURCE_LINE,
    CAREER_PATHS_SUBTITLE,
    CAREER_PATHS_TITLE,
    centreView,
    DEFAULT_SHOWN,
    GROUP_HINT,
    GROUP_LABEL,
    groupCards,
    NO_DATA,
    NO_LINKS_NOTE,
    NO_MATCH_TEXT,
    NO_RELATED_TEXT,
    PHONE_GROUP_ORDER,
    SHOW_MORE_STEP,
    titleOf,
    visibleCards,
    type CareerCard,
    type CareerGroupId,
    type CentreView,
} from '../../utils/careerPathsView';
import {
    cardHeightFor,
    centreHeightFor,
    DESKTOP_MIN_WIDTH,
    desktopLayout,
    HEADING_H,
    roughMeasure,
    type DesktopLayout,
    type LaidArrow,
    type MeasureText,
} from '../../utils/careerPathsLayout';
import { PATHS_TEXT } from '../../utils/mapPaths';
import { CloseButton } from '../ui/CloseButton';
import { IconArrowRight, IconCareerPaths } from '../ui/Icons';
import { SearchField } from '../kit/SearchField';
import { Breadcrumb as KitBreadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from '../kit/Breadcrumb';
import { StatTile } from '../kit/StatCards';
import AnimatedList, { type AnimatedListItem } from '../kit/AnimatedList';
import { useCareerBackdrop } from '../world/careerBackdrop';

interface Props {
    /** Tests only: the content width to lay out for (jsdom measures nothing). */
    layoutWidth?: number;
}

const DESKTOP_ORDER: readonly CareerGroupId[] = ['down', 'same', 'up', 'none'];

const prefersReducedMotion = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A desktop: a fine pointer and room for the lanes' header. Phones and tablets get no autofocus, so no keyboard jumps up. */
const isDesktopPointer = () =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function' && !window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(max-width: 767px)').matches;

/** The text shown in a card's pay chip (the layout measures it beside the title). */
const chipText = (card: CareerCard) => (card.pay.short === NO_DATA ? 'pay: no data' : card.pay.short);

/** The three title styles, measured on a canvas in the page's own fonts, once they have loaded. */
const FONTS: Record<Parameters<MeasureText>[1], string> = {
    card: '500 13px Inter, sans-serif',
    chip: '600 12px Inter, sans-serif',
    centre: '600 20px Outfit, sans-serif',
};

function useTextMeasure(): MeasureText {
    const [fontsReady, setFontsReady] = useState(0);
    useEffect(() => {
        const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
        if (!fonts?.load) return;
        let live = true;
        Promise.all(Object.values(FONTS).map((f) => fonts.load(f))).then(
            () => live && setFontsReady((n) => n + 1),
            () => {},
        );
        return () => {
            live = false;
        };
    }, []);
    return useMemo<MeasureText>(() => {
        // jsdom has no canvas: the generous per-character estimate.
        if (typeof document === 'undefined' || /jsdom/i.test(navigator.userAgent)) return roughMeasure;
        const ctx = document.createElement('canvas').getContext('2d');
        if (!ctx) return roughMeasure;
        const cache = new Map<string, number>();
        const stamp = fontsReady; // re-measure once the web fonts are in
        return (text, style) => {
            const key = `${stamp}|${style}|${text}`;
            let w = cache.get(key);
            if (w === undefined) {
                ctx.font = FONTS[style];
                w = ctx.measureText(text).width;
                cache.set(key, w);
            }
            return w;
        };
    }, [fontsReady]);
}

type Loaded = { soc: string; paths: CareerPaths | null };

export default function CareerPathsView({ layoutWidth }: Props) {
    const trail = useWorldStore((s) => s.careerTrail);
    const setTrail = useWorldStore((s) => s.setCareerTrail);
    const close = useWorldStore((s) => s.closeCareerPaths);
    const roleKey = useWorldStore((s) => s.careerRoleKey);
    const openRole = useWorldStore((s) => s.openRole);
    const jobs = useStore((s) => s.jobs);
    const scale = roleScaleFor(jobs);
    const centreSoc = trail.length > 0 ? trail[trail.length - 1] : null;
    const titleId = useId();
    const subtitleId = useId();
    const measure = useTextMeasure();
    const backdrop = useCareerBackdrop();

    // ── Data: the centre job's stored links (lazy chunk) ──
    const [loaded, setLoaded] = useState<Loaded | null>(null);
    const [failedSoc, setFailedSoc] = useState<string | null>(null);
    const [attempt, setAttempt] = useState(0);
    const [said, setSaid] = useState('');
    useEffect(() => {
        if (!centreSoc) return;
        let live = true;
        getCareerPaths(centreSoc).then(
            (paths) => {
                if (!live) return;
                setLoaded({ soc: centreSoc, paths });
                setFailedSoc(null);
                setSaid(paths ? `${titleOf(centreSoc)}: ${paths.links.length} related jobs from O*NET.` : `${titleOf(centreSoc)}: ${NO_RELATED_TEXT}`);
            },
            (err: unknown) => {
                if (!live) return;
                if (isChunkLoadError(err) && reloadForNewBuild()) return;
                console.error('[Career paths] could not load', err);
                setFailedSoc(centreSoc);
            },
        );
        return () => {
            live = false;
        };
    }, [centreSoc, attempt]);
    const ready = loaded && loaded.soc === centreSoc ? loaded : null;
    const failed = !ready && failedSoc === centreSoc;

    const [more, setMore] = useState<{ soc: string | null; n: number }>({ soc: null, n: DEFAULT_SHOWN });
    const shown = more.soc === centreSoc ? more.n : DEFAULT_SHOWN;
    const paths = ready?.paths ?? null;
    const cards = useMemo(() => (paths ? visibleCards(paths, shown, scale) : []), [paths, shown, scale]);
    const groups = useMemo(() => groupCards(cards), [cards]);
    const centre = centreSoc ? centreView(centreSoc, ready ? ready.paths : undefined, scale) : null;
    const levels = paths?.jobZone != null;
    const remaining = paths ? paths.links.length - cards.length : 0;
    const absent = useMemo(() => (paths ? absentLines(paths, shown) : []), [paths, shown]);

    // ── Width: lanes on a wide screen, stacked otherwise ──
    const mainRef = useRef<HTMLDivElement>(null);
    const [measured, setMeasured] = useState(() => (typeof window !== 'undefined' ? window.innerWidth - 64 : 0));
    useEffect(() => {
        const el = mainRef.current;
        if (!el || typeof ResizeObserver === 'undefined') return;
        const ro = new ResizeObserver(([entry]) => setMeasured(Math.floor(entry.contentRect.width)));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    // The footer never covers content: the page ends with room as tall as the footer.
    const footerRef = useRef<HTMLElement>(null);
    const [footerH, setFooterH] = useState(0);
    useEffect(() => {
        const el = footerRef.current;
        if (!el || typeof ResizeObserver === 'undefined') return;
        const ro = new ResizeObserver(() => setFooterH(Math.ceil(el.getBoundingClientRect().height)));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    const width = layoutWidth ?? measured;
    const desktop = width >= DESKTOP_MIN_WIDTH;
    const centreTitle = centre?.title ?? null;
    const hasAbsent = absent.length > 0;
    // The centre card's top line, as it shows it: the layout gives it a second row when it wraps.
    const centreSocForMeta = centre?.soc ?? null;
    const centreMeta = useMemo(
        () => (centreSocForMeta ? ['CHOSEN JOB', CONTINENT_DISPLAY_NAMES[continentOf(centreSocForMeta)] ?? '', `BLS ${centreSocForMeta}`] : []),
        [centreSocForMeta],
    );
    const layout = useMemo<DesktopLayout | null>(() => {
        if (!desktop || !paths || centreTitle == null) return null;
        const bySoc = new Map(cards.map((c) => [c.soc, c]));
        return desktopLayout(
            { up: groups.up.map((c) => c.soc), same: groups.same.map((c) => c.soc), down: groups.down.map((c) => c.soc), none: groups.none.map((c) => c.soc) },
            width,
            {
                levels,
                cardHeight: (soc, w) => {
                    const card = bySoc.get(soc)!;
                    return cardHeightFor(card.title, chipText(card), w, measure);
                },
                centreHeight: (w) => centreHeightFor(centreTitle, w, hasAbsent, measure, centreMeta),
            },
        );
    }, [desktop, paths, centreTitle, centreMeta, cards, groups, width, levels, hasAbsent, measure]);

    // ── Walking ──
    const flipFrom = useRef<DOMRect | null>(null);
    const focusCentre = useRef(centreSoc != null);
    const walkTo = (soc: string, from: HTMLElement | null) => {
        flipFrom.current = from?.getBoundingClientRect() ?? null;
        focusCentre.current = true;
        setTrail([...trail, soc]);
    };
    const stepBack = (i: number) => {
        flipFrom.current = null;
        focusCentre.current = true;
        setTrail(trail.slice(0, i + 1));
    };
    /** A new path from a search result. `roleKey`: the Kelley title picked, for "Open job details". */
    const startAt = (entry: RoleEntry) => {
        flipFrom.current = null;
        focusCentre.current = true;
        setTrail([entry.soc], entry.kind === 'kelley' ? entry.key : null);
    };
    const openDetails = () => {
        if (!centreSoc) return;
        const entries = getRoleEntries(jobs).filter((e) => e.soc === centreSoc);
        const entry = entries.find((e) => e.key === roleKey) ?? entries[0];
        if (!entry) return;
        close({ restoreFocus: false });
        openRole(entry);
    };

    const enterPaths = useWorldStore((s) => s.enterPaths);
    const seeOnMap = centreSoc && paths && paths.links.length > 0
        ? () => {
              close({ restoreFocus: false });
              enterPaths(centreSoc, roleKey);
          }
        : undefined;

    // With no job picked on a phone or tablet, focus starts on the dialog (not the search: no keyboard pops up).
    const dialogRef = useRef<HTMLDivElement>(null);
    const [heroAutoFocus] = useState(isDesktopPointer);
    const openedEmpty = useRef(centreSoc == null);
    useEffect(() => {
        if (openedEmpty.current && !heroAutoFocus) dialogRef.current?.focus({ preventScroll: true });
    }, [heroAutoFocus]);

    // The new centre comes from where its card was; the rest fades in. None with reduced motion.
    const centreRef = useRef<HTMLElement>(null);
    const stageRef = useRef<HTMLDivElement>(null);
    const readySoc = ready?.soc ?? null;
    useLayoutEffect(() => {
        if (!readySoc) return;
        const from = flipFrom.current;
        flipFrom.current = null;
        if (focusCentre.current) {
            focusCentre.current = false;
            centreRef.current?.focus({ preventScroll: true });
        }
        if (prefersReducedMotion()) return;
        const el = centreRef.current;
        if (from && el && typeof el.animate === 'function') {
            const to = el.getBoundingClientRect();
            el.animate(
                [
                    { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(0.94)`, opacity: 0.4 },
                    { transform: 'none', opacity: 1 },
                ],
                { duration: 380, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
            );
        }
        const stage = stageRef.current;
        if (stage && typeof stage.animate === 'function') {
            stage.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: from ? 100 : 0, easing: 'ease-out', fill: 'backwards' });
        }
    }, [readySoc]);

    // ── Esc closes (the search list first). Capture, so a role panel underneath never sees it. ──
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            const t = e.target as HTMLElement | null;
            if (t?.closest?.('[data-career-search]') && t.getAttribute('aria-expanded') === 'true') return;
            e.stopPropagation();
            close();
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [close]);

    const [hot, setHot] = useState<string | null>(null);
    const cardProps = { hot, onHot: setHot, onWalk: walkTo };
    const padX = 'pl-[calc(1rem+var(--safe-left))] pr-[calc(1rem+var(--safe-right))] md:pl-[calc(2rem+var(--safe-left))] md:pr-[calc(2rem+var(--safe-right))]';

    return (
        <div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={subtitleId}
            tabIndex={-1}
            data-career-paths
            data-layout={desktop ? 'desktop' : 'stacked'}
            className="fixed inset-0 flex flex-col bg-gray-950 text-gray-200 focus:outline-none"
            style={{ zIndex: Z.page }}
        >
            {backdrop && (
                // The landscape in lines only, still and dimmed behind everything.
                <img
                    src={backdrop}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    data-testid="career-backdrop"
                    className="pointer-events-none select-none absolute inset-0 h-full w-full object-cover opacity-25 transition-opacity duration-500 ease-out starting:opacity-0 motion-reduce:transition-none"
                />
            )}
            {centre ? (
                <header className={`relative flex-none border-b border-white/[0.06] pt-[calc(0.75rem+var(--safe-top))] pb-3 ${padX}`}>
                    <div className="flex flex-wrap md:flex-nowrap items-center gap-x-3 gap-y-2">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                            <span className="hidden sm:flex w-9 h-9 shrink-0 items-center justify-center rounded-lg bg-cyan-500/10 border border-cyan-400/20 text-cyan-300" aria-hidden="true">
                                <IconCareerPaths size={18} />
                            </span>
                            <div className="min-w-0">
                                <h2 id={titleId} className="text-base md:text-lg font-semibold text-white tracking-tight leading-tight">{CAREER_PATHS_TITLE}</h2>
                                <p id={subtitleId} className="text-xs text-gray-400 leading-snug">{CAREER_PATHS_SUBTITLE}</p>
                            </div>
                        </div>
                        <div className="order-last basis-full md:order-none md:basis-auto md:w-[320px]">
                            <SearchBox variant="bar" onPick={startAt} scale={scale} />
                        </div>
                        <CloseButton onClick={() => close()} label="Close Career Paths" />
                    </div>
                    <Trail trail={trail} onStep={stepBack} />
                </header>
            ) : (
                // Nothing chosen yet: only the close button up here; the title and the one search box are the page.
                <header className={`relative flex-none flex justify-end pt-[calc(0.75rem+var(--safe-top))] ${padX}`}>
                    <CloseButton onClick={() => close()} label="Close Career Paths" />
                </header>
            )}

            <main
                ref={mainRef}
                className={`relative flex-1 min-h-0 overflow-y-auto overflow-x-hidden custom-scrollbar pt-5 md:pt-6 ${padX}`}
                style={{ paddingBottom: Math.max(20, footerH) }}
                aria-busy={centreSoc != null && !ready && !failed}
            >
                <p className="sr-only" aria-live="polite">{said}</p>
                {!centre ? (
                    <div className="mx-auto w-full max-w-[640px] pt-2 md:pt-[12vh]" data-testid="career-empty">
                        <h2 id={titleId} className="text-2xl md:text-4xl font-semibold text-white tracking-tight text-center">{CAREER_PATHS_TITLE}</h2>
                        <p id={subtitleId} className="mt-2 md:mt-3 text-sm md:text-base text-gray-400 text-center">{CAREER_PATHS_HERO_LINE}</p>
                        <div className="mt-5 md:mt-8">
                            <SearchBox variant="hero" onPick={startAt} scale={scale} autoFocus={heroAutoFocus} />
                        </div>
                    </div>
                ) : (
                    <>
                        {layout ? (
                            <div ref={stageRef} className="relative mx-auto" style={{ width: layout.width, height: layout.height }} data-testid="career-stage">
                                <Arrows layout={layout} hot={hot} />
                                <CentreCard ref={centreRef} centre={centre} ready={!!ready} absent={absent} onOpen={openDetails} onMap={seeOnMap} style={{ position: 'absolute', left: layout.centre.x, top: layout.centre.y, width: layout.centre.w, height: layout.centre.h }} />
                                <DesktopLists layout={layout} groups={groups} levels={levels} {...cardProps} />
                            </div>
                        ) : (
                            <div className="mx-auto w-full max-w-[640px]">
                                <CentreCard ref={centreRef} centre={centre} ready={!!ready} absent={absent} onOpen={openDetails} onMap={seeOnMap} />
                                <div ref={stageRef}>{paths && <StackedLists groups={groups} levels={levels} {...cardProps} />}</div>
                            </div>
                        )}
                        <div className={`mx-auto mt-5 ${layout ? '' : 'max-w-[640px]'}`} style={layout ? { width: layout.width } : undefined}>
                            {!ready && !failed && <p role="status" className="text-sm text-gray-400">Loading related jobs…</p>}
                            {failed && (
                                <p role="alert" className="text-sm text-amber-300 flex items-center gap-3">
                                    Could not load the related jobs.
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setFailedSoc(null);
                                            setAttempt((a) => a + 1);
                                        }}
                                        className="px-3 min-h-[44px] rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-white text-xs font-semibold"
                                    >
                                        Try again
                                    </button>
                                </p>
                            )}
                            {ready && !paths && (
                                <p className="text-sm text-gray-400" data-testid="career-no-links">
                                    {NO_RELATED_TEXT}
                                </p>
                            )}
                            {paths && !levels && (
                                <p className="text-xs text-gray-400 mb-2" data-testid="career-no-level">
                                    O*NET gives this job no single Job Zone (its O*NET codes have different ones), so its related jobs show no step up or down.
                                </p>
                            )}
                            {paths && (
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-gray-400">
                                    <span data-testid="career-count">
                                        Showing {cards.length} of {paths.links.length} related jobs, most related first (O*NET&apos;s order).
                                    </span>
                                    {remaining > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => setMore({ soc: centreSoc, n: shown + SHOW_MORE_STEP })}
                                            title="Adds the next jobs in O*NET's order (its Supplemental tier: less closely related)"
                                            className="px-3.5 min-h-[44px] md:min-h-[36px] [@media(pointer:coarse)]:min-h-[44px] rounded-lg border border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.07] text-gray-200 font-semibold"
                                            data-testid="career-show-more"
                                        >
                                            Show {Math.min(SHOW_MORE_STEP, remaining)} more
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>
                    </>
                )}
                {!desktop && <Attribution className="mx-auto max-w-[640px] mt-8 text-[11px] text-gray-400 leading-relaxed" />}
            </main>

            <footer ref={footerRef} className={`relative flex-none border-t border-white/[0.06] pt-2.5 pb-[calc(0.625rem+var(--safe-bottom))] ${padX}`}>
                <p className="text-[11px] text-gray-400 leading-snug" data-testid="career-source-line">
                    {CAREER_PATHS_SOURCE_LINE}
                </p>
                {desktop && <Attribution className="mt-1 text-[11px] text-gray-400 leading-snug" />}
            </footer>
        </div>
    );
}

// ---------------------------------------------------------------- pieces

/** O*NET's own credit line (docs/career-paths.md says where it was copied from), with O*NET's two links. */
function Attribution({ className }: { className: string }) {
    const s = CAREER_PATHS_SOURCE;
    const db = `${s.version} Database`;
    const a = s.attribution;
    const i = a.indexOf(db);
    const j = a.indexOf(s.license, i + db.length);
    const link = 'underline decoration-white/20 underline-offset-2 hover:text-gray-300';
    return (
        <p className={className} data-testid="onet-attribution">
            {i < 0 || j < 0 ? (
                a
            ) : (
                <>
                    {a.slice(0, i)}
                    <a href={s.databaseUrl} target="_blank" rel="noopener noreferrer" className={link}>{db}</a>
                    {a.slice(i + db.length, j)}
                    <a href={s.licenseDeedUrl} target="_blank" rel="noopener noreferrer" className={link}>{s.license}</a>
                    {a.slice(j + s.license.length)}
                </>
            )}
        </p>
    );
}

function Trail({ trail, onStep }: { trail: readonly string[]; onStep: (i: number) => void }) {
    const listRef = useRef<HTMLOListElement>(null);
    useEffect(() => {
        const el = listRef.current;
        if (el) el.scrollLeft = el.scrollWidth;
    }, [trail]);
    return (
        <KitBreadcrumb aria-label="Your path" className="mt-3" data-testid="career-trail">
            <BreadcrumbList
                ref={listRef}
                maxItems={Infinity}
                className="gap-1 text-xs flex-nowrap overflow-x-auto md:flex-wrap md:overflow-visible [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
                {trail.map((soc, i) => {
                    const last = i === trail.length - 1;
                    return (
                        <BreadcrumbItem key={`${i}-${soc}`} className="shrink-0">
                            {i > 0 && <BreadcrumbSeparator className="text-gray-400 [&>svg]:size-3" />}
                            {last ? (
                                <BreadcrumbPage aria-current="step" className="min-h-0 px-2.5 py-1.5 rounded-md bg-white/[0.07] text-white font-medium">
                                    {titleOf(soc)}
                                </BreadcrumbPage>
                            ) : (
                                <BreadcrumbLink
                                    className="px-2.5 py-1.5 min-h-[32px] [@media(pointer:coarse)]:min-h-[44px] rounded-md text-gray-400 hover:text-white hover:bg-white/[0.06]"
                                    render={(p) => (
                                        <button {...(p as unknown as React.ButtonHTMLAttributes<HTMLButtonElement>)} type="button" onClick={() => onStep(i)}>
                                            {titleOf(soc)}
                                        </button>
                                    )}
                                />
                            )}
                        </BreadcrumbItem>
                    );
                })}
            </BreadcrumbList>
        </KitBreadcrumb>
    );
}

/** The typed letters marked in a title (case-insensitive, every occurrence). */
function Highlight({ text, query }: { text: string; query: string }) {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return <>{text}</>;
    const lower = text.toLowerCase();
    const parts: React.ReactNode[] = [];
    let i = 0;
    for (let k = lower.indexOf(q); k !== -1; k = lower.indexOf(q, i)) {
        if (k > i) parts.push(text.slice(i, k));
        parts.push(
            <mark key={k} className="bg-transparent text-cyan-200 font-semibold">
                {text.slice(k, k + q.length)}
            </mark>,
        );
        i = k + q.length;
    }
    parts.push(text.slice(i));
    return <>{parts}</>;
}

type SearchInputProps = NonNullable<React.ComponentProps<typeof SearchField>['inputProps']>;

/** About eight results show at once; the rest scroll. */
const LIST_MAX_H = 440;

function SearchBox({ onPick, variant, scale, autoFocus = false }: { onPick: (e: RoleEntry) => void; variant: 'hero' | 'bar'; scale: RoleScale; autoFocus?: boolean }) {
    const jobs = useStore((s) => s.jobs);
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const [room, setRoom] = useState<number | null>(null);
    const listId = useId();
    const boxRef = useRef<HTMLDivElement>(null);
    const listRef = useRef<HTMLUListElement>(null);
    const escClosing = useRef(false);
    const matches = useMemo(() => (query.trim().length > 1 ? searchRoles(getRoleEntries(jobs), query) : []), [query, jobs]);
    const expanded = open && query.trim().length > 1;
    const hero = variant === 'hero';

    // The list fits above a phone's keyboard: the room under the box in the visible part of the page.
    const measureRoom = () => {
        const el = boxRef.current;
        const vv = typeof window !== 'undefined' ? window.visualViewport : null;
        if (!el || !vv) return;
        setRoom(Math.floor(vv.offsetTop + vv.height - el.getBoundingClientRect().bottom - 16));
    };
    useEffect(() => {
        const vv = window.visualViewport;
        const el = boxRef.current;
        if (!vv || !el) return;
        const onResize = () => setRoom(Math.floor(vv.offsetTop + vv.height - el.getBoundingClientRect().bottom - 16));
        vv.addEventListener('resize', onResize);
        vv.addEventListener('scroll', onResize);
        return () => {
            vv.removeEventListener('resize', onResize);
            vv.removeEventListener('scroll', onResize);
        };
    }, []);
    useEffect(() => {
        listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' });
    }, [active]);

    const choose = (e: RoleEntry) => {
        onPick(e);
        setQuery('');
        setOpen(false);
    };
    const maxH = room == null ? LIST_MAX_H : Math.max(140, Math.min(LIST_MAX_H, room));
    return (
        <div
            ref={boxRef}
            className="relative"
            data-career-search-box={variant}
            // The kit field clears its text on Esc; here Esc with the list open only closes the list (as before).
            onKeyDownCapture={(e) => {
                escClosing.current = e.key === 'Escape' && expanded;
            }}
        >
            <SearchField
                aria-label="Search 830 jobs for career paths"
                placeholder="Search 830 jobs…"
                shape="rounded"
                value={query}
                onChange={(v) => {
                    if (v === '' && escClosing.current) return;
                    setQuery(v);
                    setActive(0);
                    setOpen(true);
                }}
                fieldClassName={
                    hero
                        ? 'h-14 rounded-2xl px-3 shadow-[0_8px_30px_-12px_rgba(0,0,0,0.6)]'
                        : 'min-h-[44px] rounded-lg'
                }
                inputClassName={hero ? 'text-base md:text-lg' : 'text-base md:text-sm'}
                inputProps={{
                    role: 'combobox',
                    // React's own autofocus, on mount (desktop only, see heroAutoFocus).
                    autoFocus,
                    'data-career-search': '',
                    'aria-expanded': expanded,
                    'aria-controls': listId,
                    'aria-autocomplete': 'list',
                    'aria-activedescendant': expanded && matches[active] ? `${listId}-${active}` : undefined,
                    autoComplete: 'off',
                    spellCheck: false,
                    enterKeyHint: 'search',
                    onFocus: () => {
                        setOpen(true);
                        measureRoom();
                    },
                    onBlur: () => setOpen(false),
                    onKeyDown: (e) => {
                        escClosing.current = false;
                        if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            setOpen(true);
                            setActive((a) => Math.min(a + 1, Math.max(0, matches.length - 1)));
                        } else if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            setActive((a) => Math.max(0, a - 1));
                        } else if (e.key === 'Enter' && expanded && matches[active]) {
                            e.preventDefault();
                            choose(matches[active]);
                        } else if (e.key === 'Escape' && expanded) {
                            e.stopPropagation();
                            setOpen(false);
                        }
                    },
                } as SearchInputProps}
            />
            {expanded && (
                <ul
                    ref={listRef}
                    id={listId}
                    role="listbox"
                    aria-label="Matching jobs"
                    style={{ maxHeight: maxH }}
                    className={`absolute z-10 mt-2 w-full overflow-y-auto overscroll-contain custom-scrollbar rounded-xl border border-white/10 bg-gray-900/95 backdrop-blur-xl shadow-2xl text-sm ${hero ? '' : 'md:w-[400px] md:right-0'}`}
                >
                    {matches.length === 0 && (
                        <li className="px-4 py-3 text-sm text-gray-400" data-testid="career-no-match">
                            {NO_MATCH_TEXT}
                        </li>
                    )}
                    {matches.map((r, i) => {
                        const ai = aiView(aiExposureFor(r.soc, scale));
                        const noLinks = CAREER_PATHS_NO_LINKS.has(r.soc);
                        return (
                            <li
                                key={r.key}
                                id={`${listId}-${i}`}
                                role="option"
                                aria-selected={i === active}
                                data-soc={r.soc}
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    choose(r);
                                }}
                                onMouseEnter={() => setActive(i)}
                                className={`flex items-start gap-3 px-4 py-2.5 min-h-[48px] cursor-pointer border-b border-white/[0.04] last:border-0 ${i === active ? 'bg-white/[0.07]' : ''}`}
                            >
                                <span className="mt-[7px] w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: ai.color }} aria-hidden="true" />
                                <span className="min-w-0">
                                    <span className="block text-gray-100 leading-snug">
                                        <Highlight text={r.title} query={query} />
                                    </span>
                                    <span className="block text-[11px] text-gray-400 leading-snug mt-0.5">
                                        {CONTINENT_DISPLAY_NAMES[r.continent]}
                                        {r.kind === 'kelley' && r.blsTitle !== r.title && (
                                            <>
                                                {' · BLS: '}
                                                <Highlight text={r.blsTitle} query={query} />
                                            </>
                                        )}
                                        {noLinks && (
                                            <span className="text-gray-400" data-testid="career-no-links-note">
                                                {' · '}
                                                {NO_LINKS_NOTE}
                                            </span>
                                        )}
                                        <span className="sr-only">, AI Exposure {ai.band}</span>
                                    </span>
                                </span>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}

const CentreCard = React.forwardRef<HTMLElement, { centre: CentreView; ready: boolean; absent: readonly string[]; onOpen: () => void; onMap?: () => void; style?: React.CSSProperties }>(function CentreCard(
    { centre, ready, absent, onOpen, onMap, style },
    ref,
) {
    const fixed = style != null;
    return (
        <section
            ref={ref}
            tabIndex={-1}
            aria-label={`Chosen job: ${centre.title}`}
            data-testid="career-centre"
            data-soc={centre.soc}
            style={style}
            className="rounded-2xl border border-cyan-400/25 bg-gray-950 bg-gradient-to-b from-cyan-500/[0.07] to-white/[0.02] shadow-[0_0_0_1px_rgba(34,211,238,0.05),0_12px_40px_-12px_rgba(0,0,0,0.6)] px-5 py-4 md:px-6 flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/60"
        >
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
                        <span className="px-2 py-0.5 rounded bg-cyan-500/10 text-cyan-300 border border-cyan-400/20">Chosen job</span>
                        <span className="text-gray-400 normal-case tracking-normal font-normal">{CONTINENT_DISPLAY_NAMES[continentOf(centre.soc)]}</span>
                        <span className="text-gray-400 font-mono normal-case tracking-normal font-normal">BLS {centre.soc}</span>
                    </div>
                    <h3 className="mt-2 text-lg md:text-xl font-semibold text-white tracking-tight leading-snug break-words" data-testid="career-centre-title">
                        {centre.title}
                    </h3>
                </div>
                {fixed && (
                    // Stacked, so the title keeps the room the layout measured it in.
                    <div className="shrink-0 flex flex-col gap-1.5">
                        <OpenDetails onOpen={onOpen} />
                        {onMap && <SeeOnMap onOpen={onMap} />}
                    </div>
                )}
            </div>
            {/* The three figures in kit Stat Card tiles (same text; the card's height is the layout's). */}
            <dl className="mt-auto pt-2 grid grid-cols-3 gap-2 md:gap-3">
                <StatTile className="px-2.5 py-1.5">
                    <dt className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">Median pay</dt>
                    <dd className="text-sm md:text-base font-semibold text-gray-100 tabular-nums" data-testid="career-centre-pay">{centre.median}</dd>
                    <dd className="text-[11px] text-gray-400">{centre.median === NO_DATA ? 'BLS publishes none' : 'a year, BLS May 2025'}</dd>
                </StatTile>
                <StatTile className="px-2.5 py-1.5">
                    <dt className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">AI Exposure</dt>
                    <dd className="text-sm md:text-base font-semibold tabular-nums flex items-center gap-1.5" style={{ color: centre.ai.color }} data-testid="career-centre-ai" data-band={centre.ai.band}>
                        <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: centre.ai.color }} aria-hidden="true" />
                        {centre.ai.percentText}
                    </dd>
                    <dd className="text-[11px] text-gray-400">{centre.ai.band === 'not scored' ? 'no published score' : `${centre.ai.band} on the map`}</dd>
                </StatTile>
                <StatTile className="px-2.5 py-1.5">
                    <dt className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">Level</dt>
                    <dd className="text-sm md:text-base font-semibold text-gray-100" data-testid="career-centre-zone">
                        {ready ? (centre.zone != null ? `Job Zone ${centre.zone}` : centre.zoneText.replace('Job Zone: ', '')) : '…'}
                    </dd>
                    <dd className="text-[11px] text-gray-400 leading-snug" title={ready ? centre.zoneText : undefined}>
                        {ready ? (centre.zone != null ? centre.zoneText.replace(/^Job Zone \d: /, '') : 'O*NET Job Zone') : 'loading'}
                    </dd>
                </StatTile>
            </dl>
            {absent.length > 0 && (
                <p className="mt-2 text-[11px] leading-4 text-gray-400" data-testid="career-absent">
                    {absent.join(' · ')}
                </p>
            )}
            {!fixed && <OpenDetails onOpen={onOpen} wide />}
            {!fixed && onMap && <SeeOnMap onOpen={onMap} wide />}
        </section>
    );
});

const centreButtonClass = (wide: boolean | undefined, gap: string) =>
    `shrink-0 inline-flex items-center justify-center gap-1.5 px-3 rounded-lg border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.09] text-xs font-semibold text-gray-100 transition-colors ${wide ? `${gap} w-full min-h-[44px]` : 'min-h-[36px] [@media(pointer:coarse)]:min-h-[44px]'}`;

/** Into Paths mode on the 3D map, from the chosen job. */
function SeeOnMap({ onOpen, wide }: { onOpen: () => void; wide?: boolean }) {
    return (
        <button type="button" onClick={onOpen} className={centreButtonClass(wide, 'mt-2')} data-testid="career-see-on-map">
            {PATHS_TEXT.seeOnMap}
        </button>
    );
}

function OpenDetails({ onOpen, wide }: { onOpen: () => void; wide?: boolean }) {
    return (
        <button
            type="button"
            onClick={onOpen}
            className={centreButtonClass(wide, 'mt-4')}
            data-testid="career-open-details"
        >
            Open job details <IconArrowRight size={12} aria-hidden="true" />
        </button>
    );
}

interface CardProps {
    hot: string | null;
    onHot: (soc: string | null) => void;
    onWalk: (soc: string, from: HTMLElement | null) => void;
}

function CardButton({ card, style, onHot, onWalk, hot }: CardProps & { card: CareerCard; style?: React.CSSProperties }) {
    const c = card.pay.change;
    const payColor = c?.kind === 'change' && c.difference > 0 ? 'text-emerald-300' : c?.kind === 'change' && c.difference < 0 ? 'text-rose-300' : 'text-gray-400';
    return (
        <button
            type="button"
            aria-label={card.ariaLabel}
            data-career-card={card.soc}
            data-group={card.group}
            onClick={(e) => onWalk(card.soc, e.currentTarget)}
            onMouseEnter={() => onHot(card.soc)}
            onMouseLeave={() => onHot(null)}
            onFocus={() => onHot(card.soc)}
            onBlur={() => onHot(null)}
            style={style}
            // The kit Animated List item under it is the tile; the button keeps the hover edge.
            className={`group w-full text-left rounded-xl border px-3 py-2 flex flex-col justify-between gap-0.5 transition-colors motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/60 ${
                hot === card.soc ? 'border-white/25 bg-white/[0.04]' : 'border-transparent'
            } ${style ? '' : 'min-h-[60px]'}`}
        >
            <span className="flex items-start gap-2 min-w-0">
                <span className="mt-[5px] w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: card.ai.color }} aria-hidden="true" />
                {/* The full title, wrapped to as many lines as it needs (the desktop layout measures it). */}
                <span className="flex-1 min-w-0 text-[13px] leading-4 font-medium text-gray-100 break-words" data-testid="career-card-title">
                    {card.title}
                </span>
                <span className={`shrink-0 text-[12px] leading-4 font-semibold tabular-nums ${payColor}`} title={card.pay.title} data-pay={card.pay.exact}>
                    {chipText(card)}
                </span>
            </span>
            <span className="pl-4 text-[11px] leading-4 text-gray-400 tabular-nums truncate">
                {card.median === NO_DATA ? 'Median pay: no data' : `${card.median} median`}
                <span aria-hidden="true"> · </span>
                <span data-ai={card.ai.band}>{card.ai.band === 'not scored' ? 'AI: not scored' : `AI ${card.ai.percentText}`}</span>
            </span>
        </button>
    );
}

const arrowHead = (a: LaidArrow) => `M${a.end.x} ${a.end.y} l${-a.dir * 7} -3.6 v7.2 z`;

function Arrows({ layout, hot }: { layout: DesktopLayout; hot: string | null }) {
    return (
        <svg className="absolute inset-0 pointer-events-none overflow-visible" width={layout.width} height={layout.height} aria-hidden="true" data-testid="career-arrows">
            {layout.arrows.map((a) => {
                const on = hot === a.soc;
                const stroke = on ? 'rgba(103,232,249,0.9)' : a.group === 'none' ? 'rgba(148,163,184,0.35)' : 'rgba(255,255,255,0.17)';
                return (
                    <g key={a.soc} data-career-arrow={a.soc} data-group={a.group}>
                        <path d={a.d} fill="none" stroke={stroke} strokeWidth={on ? 1.75 : 1.25} strokeDasharray={a.group === 'none' ? '4 4' : undefined} style={{ transition: 'stroke 150ms ease' }} />
                        <path d={arrowHead(a)} fill={stroke} style={{ transition: 'fill 150ms ease' }} />
                    </g>
                );
            })}
        </svg>
    );
}

function GroupHeading({ group, count, levels, id, hidden }: { group: CareerGroupId; count: number; levels: boolean; id?: string; hidden?: boolean }) {
    return (
        <div aria-hidden={hidden || undefined}>
            <h3 id={id} className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-gray-300">
                <GroupGlyph group={group} />
                {GROUP_LABEL[group]}
                <span className="px-1.5 py-px rounded bg-white/[0.06] text-gray-400 tabular-nums normal-case tracking-normal font-medium">{count}</span>
            </h3>
            <p className="text-[11px] text-gray-400 mt-0.5 truncate">{group === 'none' && !levels ? 'This job has no single O*NET Job Zone' : GROUP_HINT[group]}</p>
        </div>
    );
}

function GroupGlyph({ group }: { group: CareerGroupId }) {
    const path = group === 'up' ? 'M6 9.5V2.5M3 5.5l3-3 3 3' : group === 'down' ? 'M6 2.5v7M3 6.5l3 3 3-3' : group === 'same' ? 'M2 6h8M7 3l3 3-3 3' : 'M2 6h8';
    return (
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-gray-400" aria-hidden="true" strokeDasharray={group === 'none' ? '2 2' : undefined}>
            <path d={path} />
        </svg>
    );
}

/** Kit Animated List settings shared by both layouts: a plain list of buttons, no frame, no scroll of its own. */
const LIST_KIT = {
    semantics: 'list',
    frame: false,
    showGradients: false,
    displayScrollbar: false,
    maxHeight: 'none',
    width: '100%',
    radius: 12,
    gap: 8,
    animation: 'pop',
    animateOnce: true,
    stagger: 0.035,
    viewportClassName: '!p-0 !overflow-visible',
    itemClassName: '!p-0 !gap-0 cursor-default',
} as const;

const listItems = (cards: readonly CareerCard[]): AnimatedListItem[] => cards.map((c) => ({ id: c.soc, title: c.title }));

function DesktopLists({ layout, groups, levels, ...cardProps }: CardProps & { layout: DesktopLayout; groups: Record<CareerGroupId, CareerCard[]>; levels: boolean }) {
    const rectOf = new Map(layout.cards.map((c) => [c.soc, c.rect]));
    const seen = new Set<CareerGroupId>();
    return (
        <>
            {layout.headings.map((h) => {
                const dup = seen.has(h.group);
                seen.add(h.group);
                return (
                    <div key={`${h.group}-${h.x}`} className="absolute" style={{ left: h.x, top: h.y, width: h.w, height: HEADING_H }}>
                        <GroupHeading group={h.group} count={h.count} levels={levels} hidden={dup} />
                    </div>
                );
            })}
            {DESKTOP_ORDER.filter((g) => groups[g].length > 0).map((g) => {
                const list = groups[g];
                return (
                    // One kit list per group over the whole stage; each card sits at its layout place.
                    <div key={g} role="group" aria-label={`${GROUP_LABEL[g]}, ${list.length} ${list.length === 1 ? 'job' : 'jobs'}`} data-career-list={g} className="contents">
                        <AnimatedList
                            {...LIST_KIT}
                            items={listItems(list)}
                            className="!absolute inset-0 pointer-events-none"
                            trackClassName="!block"
                            trackStyle={{ height: layout.height }}
                            itemClassName={`${LIST_KIT.itemClassName} pointer-events-auto`}
                            itemStyle={(_item, i) => {
                                const r = rectOf.get(list[i].soc)!;
                                return { position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h };
                            }}
                            renderItem={(_item, i) => {
                                const card = list[i];
                                return <CardButton card={card} style={{ height: rectOf.get(card.soc)!.h }} {...cardProps} />;
                            }}
                        />
                    </div>
                );
            })}
        </>
    );
}

function StackedLists({ groups, levels, ...cardProps }: CardProps & { groups: Record<CareerGroupId, CareerCard[]>; levels: boolean }) {
    // Only groups with a job: an empty level is stated on the centre card instead.
    const order = PHONE_GROUP_ORDER.filter((g) => groups[g].length > 0 && (levels || g === 'none'));
    const baseId = useId();
    return (
        <div className="relative">
            {order.map((g) => {
                const id = `${baseId}-${g}`;
                const list = groups[g];
                return (
                    <section key={g} aria-labelledby={id} className="relative mt-5 pl-6">
                        {/* A short vertical connector from the card above down to this group. */}
                        <span className="absolute left-[11px] -top-5 h-[26px] w-px bg-white/15" aria-hidden="true" />
                        <span className="absolute left-[8px] top-[5px] w-[7px] h-[7px] rounded-full border border-white/25 bg-gray-950" aria-hidden="true" />
                        <GroupHeading group={g} count={list.length} levels={levels} id={id} />
                        <div role="group" aria-labelledby={id} className="relative mt-2" data-career-list={g}>
                            <span className="absolute -left-[13px] -top-1 bottom-[30px] w-px bg-white/15" aria-hidden="true" />
                            <AnimatedList
                                {...LIST_KIT}
                                items={listItems(list)}
                                renderItem={(_item, i) => (
                                    <>
                                        <span className="absolute -left-[13px] top-1/2 w-[9px] h-px bg-white/15" aria-hidden="true" />
                                        <span className={`absolute -left-[6px] top-1/2 -translate-y-1/2 border-y-[3.5px] border-y-transparent border-l-[5px] ${g === 'none' ? 'border-l-slate-500/60' : 'border-l-white/30'}`} aria-hidden="true" />
                                        <CardButton card={list[i]} {...cardProps} />
                                    </>
                                )}
                            />
                        </div>
                    </section>
                );
            })}
        </div>
    );
}
