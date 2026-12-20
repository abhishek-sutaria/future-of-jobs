import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useWorldStore } from '../worldStore';
import { useStore } from '../store';
import { Z } from '../config/layers';
import { YEAR_MAX, YEAR_MIN } from '../config/constants';
import { CONTINENT_DISPLAY_NAMES } from '../config/continents';
import { SOC_FAMILIES } from '../config/socFamilies';
import { INDEX_CONTINENTS, INDEX_CONTINENT_BY_CODE } from '../utils/occupationIndex';
import { familyOf } from '../config/socFamilies';
import { createLongPress } from '../utils/schoolShortcut';
import { SchoolPicker } from './SchoolPicker';
import { SchoolJobs } from './SchoolJobs';
import { PathsBarHost } from './mapPaths/PathsHosts';
import { highlightedRoles } from '../utils/iuSchools';
import { getRoleEntries } from '../utils/roles';
import { useIsMobile, useIsShort, useMedia } from '../hooks/useIsMobile';
import { formatCount, formatGrowth, formatWorkersShort, growthColor } from '../utils/roleFormat';
import { breadcrumbs, escapeGoesUp, familySummary, levelAnnouncement, levelKind, type Crumb, type WorldLevel } from '../utils/worldLevel';
import { IconLayers } from './ui/Icons';
import GlideSelect, { type GlideSelectOption } from './kit/GlideSelect';
import { Breadcrumb as KitBreadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from './kit/Breadcrumb';


/**
 * The right edge the bar may run to across a band of rows: the frame's own,
 * or 8px short of anything marked `data-bar-obstacle` that sits beside those
 * rows (the legend reaches up there on a short landscape phone).
 */
function barRight(frameRight: number, left: number, top: number, bottom: number): number {
    let right = frameRight;
    for (const el of document.querySelectorAll('[data-bar-obstacle]')) {
        const box = el.getBoundingClientRect();
        if (box.width > 0 && box.left > left && box.top < bottom && box.bottom > top) right = Math.min(right, box.left - 8);
    }
    return right;
}

/** The narrowest room the paths bar takes under the title on a short screen: its three chips and Show all in one row. */
const SHORT_BAR_MIN_WIDTH = 420;

/**
 * On a short screen (a phone on its side) the header is tall only on its right,
 * where the search sits under the buttons, and the paths bar needs the height:
 * it goes under the title, stopping short of the search row. Null when there is
 * not that much room, and the bar stays under the whole header.
 */
function underTitle(left: number): { top: number; width: number } | null {
    const search = document.querySelector('[data-tour="tour-search"]')?.getBoundingClientRect();
    const right = (search?.width ? search.left : 0) - 8;
    if (right - left < SHORT_BAR_MIN_WIDTH) return null;
    let bottom = 0;
    for (const el of document.querySelectorAll('header h1, header button, header input')) {
        const box = el.getBoundingClientRect();
        if (box.width > 0 && box.left < right && box.right > left) bottom = Math.max(bottom, box.bottom);
    }
    return bottom > 0 ? { top: Math.round(bottom) + 4, width: Math.floor(right - left) } : null;
}

const CHROME_BUTTON = 'h-9 [@media(pointer:coarse)]:h-11 rounded-lg border bg-glass-fill backdrop-blur-sm text-xs font-semibold transition-colors motion-reduce:transition-none';

/** The field picker's "whole map" row (no field code is empty). */
const WHOLE_MAP = 'world';

/**
 * Where you are and the way back up: Back, then each level above this one as a
 * button and the current one as plain text. When the whole trail does not fit
 * (a long family name on a phone) it is Back and the current name. Whether it
 * fits is measured on an invisible copy, so the answer holds at any width.
 *
 * `fitWithin` is the box the trail may run to the right edge of. In the bar the
 * trail sits after the field picker in a row that is only as wide as what it
 * holds, so the trail's own width says nothing about the room: the room is from
 * where the trail starts to that box's right edge, or to the left edge of
 * anything marked `data-bar-obstacle` beside it (the legend reaches up there on
 * a short landscape phone). Without it, the trail's own width is the room.
 */
export const Breadcrumb: React.FC<{
    crumbs: Crumb[];
    onGo: (level: WorldLevel) => void;
    onBack: () => void;
    fitWithin?: React.RefObject<HTMLElement | null>;
}> = ({ crumbs, onGo, onBack, fitWithin }) => {
    const navRef = useRef<HTMLElement>(null);
    const backRef = useRef<HTMLButtonElement>(null);
    const fullRef = useRef<HTMLSpanElement>(null);
    const [compact, setCompact] = useState(false);
    const trail = crumbs.map((c) => c.label).join('|');

    useLayoutEffect(() => {
        const nav = navRef.current;
        if (!nav) return;
        const measure = () => {
            const frame = fitWithin?.current;
            let width = nav.clientWidth;
            if (frame) {
                const row = nav.getBoundingClientRect();
                width = barRight(frame.getBoundingClientRect().right, row.left, row.top, row.bottom) - row.left;
            }
            const room = width - (backRef.current?.offsetWidth ?? 0) - 8;
            // No width at all means it is not laid out, which says nothing about the fit.
            setCompact(width > 0 && (fullRef.current?.offsetWidth ?? 0) > room);
        };
        measure();
        const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
        observer?.observe(nav);
        if (fitWithin?.current) observer?.observe(fitWithin.current);
        document.querySelectorAll('[data-bar-obstacle]').forEach((el) => observer?.observe(el));
        return () => observer?.disconnect();
    }, [trail, fitWithin]);

    const current = crumbs[crumbs.length - 1];
    return (
        <KitBreadcrumb ref={navRef} data-breadcrumb aria-label="Map level" className="relative pointer-events-auto flex items-center gap-2 min-w-0">
            <button
                ref={backRef}
                type="button"
                data-world-back
                onClick={onBack}
                className={`${CHROME_BUTTON} shrink-0 px-3 border-glass-edge text-ink hover:bg-surface-hover`}
            >
                ← Back
            </button>
            {/* Laid out like the trail below, padding and bold included, so its width is the trail's. */}
            <span ref={fullRef} aria-hidden="true" className="absolute invisible flex whitespace-nowrap text-xs">
                {crumbs.map((c, i) => (
                    <span key={c.key} className="flex">
                        {i > 0 && <span className="px-1">›</span>}
                        <span className={`px-2 ${c.current ? 'font-semibold' : 'font-medium'}`}>{c.label}</span>
                    </span>
                ))}
            </span>
            {compact ? (
                <BreadcrumbPage aria-current="location" className="min-h-0 px-1 text-xs font-semibold leading-tight text-accent-ink">{current.label}</BreadcrumbPage>
            ) : (
                <BreadcrumbList maxItems={Infinity} className="flex-nowrap gap-x-0 min-w-0 whitespace-nowrap text-xs">
                    {crumbs.map((c, i) => (
                        <BreadcrumbItem key={c.key} className="flex items-center">
                            {i > 0 && <BreadcrumbSeparator />}
                            {c.current ? (
                                <BreadcrumbPage aria-current="location" className="min-h-8 px-2 font-semibold text-accent-ink">{c.label}</BreadcrumbPage>
                            ) : (
                                <BreadcrumbLink
                                    className="px-2 [@media(pointer:coarse)]:min-h-11"
                                    render={(p) => (
                                        <button {...(p as unknown as React.ButtonHTMLAttributes<HTMLButtonElement>)} type="button" onClick={() => onGo(c.level)}>
                                            {c.label}
                                        </button>
                                    )}
                                />
                            )}
                        </BreadcrumbItem>
                    ))}
                </BreadcrumbList>
            )}
        </KitBreadcrumb>
    );
};

/**
 * Navigation for the 22-continent world, under the header on the 3D view. The
 * first row is the field picker (every field by name, so none depends on a tap
 * target) and, inside a family or field, Back and the breadcrumb right after
 * it; the second row is the level's info line and scale note. The picker is on
 * screen at every level, so it is also how keyboard and screen reader users
 * reach all 22 fields: their names on the map come and go. Esc is handled here
 * too, as one more way up.
 *
 * The Kelley roles filter (worldStore.kelleyOnly) has no button here for now,
 * so it stays off; the rest of the map still honours it if it comes back.
 */
export const WorldBar: React.FC = () => {
    const focused = useWorldStore((s) => s.focusedContinent);
    const focusedFamily = useWorldStore((s) => s.focusedFamily);
    const showingFields = useWorldStore((s) => s.labels.fields);
    const focusContinent = useWorldStore((s) => s.focusContinent);
    const goToLevel = useWorldStore((s) => s.goToLevel);
    const goUp = useWorldStore((s) => s.goUp);
    const school = useWorldStore((s) => s.school);
    const kelleyOnly = useWorldStore((s) => s.kelleyOnly);
    const jobs = useStore((s) => s.jobs);
    // Paths mode's own bar stands in for the picker and everything under it.
    const pathsOn = useWorldStore((s) => s.pathsFrom != null);
    const setFieldPickerMounted = useWorldStore((s) => s.setFieldPickerMounted);
    const [open, setOpen] = useState(false);
    const [schoolOpen, setSchoolOpen] = useState(false);
    // The last press on the field picker was a finger (its tap opens the list on click).
    const touchTap = useRef(false);
    const coarse = useMedia('(pointer: coarse)');
    // Beside the field picker, or on a narrow screen on its own row right under
    // it, so the Back button and trail keep their place beside the field picker.
    const narrow = useIsMobile();
    const [top, setTop] = useState(112);
    // Paths mode on a short screen: the room under the title (underTitle).
    const short = useIsShort();
    const [besideWidth, setBesideWidth] = useState<number | undefined>(undefined);
    // The frame is the room the bar may use; the bar inside it is only as wide
    // as what it shows, so the map's labels can use the rest.
    const frameRef = useRef<HTMLDivElement>(null);
    const rootRef = useRef<HTMLDivElement>(null);
    // Narrower than the frame only when something stands beside the bar.
    const [maxWidth, setMaxWidth] = useState<number | undefined>(undefined);

    // The Cmd/Ctrl+S shortcut (hooks/useSchoolShortcut) only opens the school
    // picker where the field picker is.
    useEffect(() => {
        setFieldPickerMounted(true);
        return () => setFieldPickerMounted(false);
    }, [setFieldPickerMounted]);

    // A long press on the field picker shows or hides the school picker on a
    // touch screen; a short tap still opens the field list.
    const [longPress] = useState(() => createLongPress({
        onLongPress: () => {
            setOpen(false);
            navigator.vibrate?.(12);
            useWorldStore.getState().toggleSchools();
        },
    }));
    useEffect(() => () => longPress.cancel(), [longPress]);

    // One list open at a time: the school list opening closes the field list.
    const onSchoolOpenChange = useCallback((o: boolean) => {
        setSchoolOpen(o);
        if (o) setOpen(false);
    }, []);

    // Sit just under the header, measured rather than hard-coded: it wraps to
    // different heights across widths.
    useEffect(() => {
        const measure = () => {
            const spot = short && pathsOn ? underTitle(frameRef.current?.getBoundingClientRect().left ?? 0) : null;
            const header = document.querySelector('header')?.getBoundingClientRect().bottom ?? 100;
            setTop(spot?.top ?? Math.round(header) + 4);
            setBesideWidth(spot?.width);
        };
        measure();
        // The header grows when it wraps (e.g. "Reset view" appearing on a
        // phone), which no window event reports.
        const header = document.querySelector('header');
        const observer = typeof ResizeObserver !== 'undefined' && header ? new ResizeObserver(measure) : null;
        if (observer && header) observer.observe(header);
        window.addEventListener('resize', measure);
        window.addEventListener('orientationchange', measure);
        return () => {
            observer?.disconnect();
            window.removeEventListener('resize', measure);
            window.removeEventListener('orientationchange', measure);
        };
    }, [short, pathsOn]);

    useEffect(() => {
        if (!open) return;
        const onDown = (e: PointerEvent) => {
            if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        document.addEventListener('pointerdown', onDown);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('pointerdown', onDown);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    // Esc goes up one level. Capture, so it runs before a panel or modal
    // closes itself on this same key and only then looks like nothing was open.
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape' || e.repeat) return;
            // The header's Help menu closes itself on Esc; nothing underneath sees the key.
            if (document.querySelector('[data-help-menu]')) return;
            const main = useStore.getState();
            const world = useWorldStore.getState();
            // Paths mode: Esc closes its card, then leaves it. Nothing underneath sees the key.
            if (world.pathsFrom) {
                e.stopPropagation();
                // On a short screen the bar's notes are a sheet of their own.
                const notes = document.querySelector<HTMLButtonElement>('[data-paths-notes-close]');
                if (world.pathsCard) world.setPathsCard(null);
                else if (notes) notes.click();
                else world.exitPaths();
                return;
            }
            // The school picker handles its own Esc (close its list, or hide it), and so does the school's job list.
            if (main.route === 'dashboard' || (e.target as Element | null)?.closest?.('input, textarea, select, [data-school-picker], [data-school-jobs]')) return;
            if (document.querySelector('[data-school-jobs-list]')) return;
            const layers = {
                panel: !!main.selectedJob || !!world.selectedOccupationSoc,
                modal: !!document.querySelector('[aria-modal="true"]'),
                picker: open,
            };
            if (escapeGoesUp(world, layers)) world.goUp();
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [open]);

    // A crumb turns into text, and Back goes at the world: a keyboard user on
    // either carries on from Back or the picker, not from the top of the page.
    // The store tells us before React removes the button.
    const refocus = useRef(false);
    useEffect(() => useWorldStore.subscribe((s, prev) => {
        if (s.focusedFamily === prev.focusedFamily && s.focusedContinent === prev.focusedContinent) return;
        refocus.current = !!document.activeElement?.closest('[data-breadcrumb]');
    }), []);
    useLayoutEffect(() => {
        if (!refocus.current) return;
        refocus.current = false;
        if (document.activeElement && document.activeElement !== document.body) return;
        // Back comes after the picker on screen, but it is the one to land on.
        const root = rootRef.current;
        (root?.querySelector<HTMLElement>('[data-world-back]') ?? root?.querySelector<HTMLElement>('[data-field-picker]'))?.focus();
    }, [focused, focusedFamily]);

    useLayoutEffect(() => {
        const frame = frameRef.current;
        const bar = rootRef.current;
        if (!frame || !bar) return;
        const measure = () => {
            const f = frame.getBoundingClientRect();
            const b = bar.getBoundingClientRect();
            const right = barRight(f.right, b.left, b.top, b.bottom);
            setMaxWidth(right < f.right ? Math.max(0, Math.floor(right - f.left)) : undefined);
        };
        measure();
        const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
        observer?.observe(frame);
        observer?.observe(bar);
        document.querySelectorAll('[data-bar-obstacle]').forEach((el) => observer?.observe(el));
        return () => observer?.disconnect();
    }, [focused, focusedFamily]);

    const level: WorldLevel = { focusedFamily, focusedContinent: focused };
    const kind = levelKind(level);
    const region = focused ? INDEX_CONTINENT_BY_CODE.get(focused) : undefined;
    const family = kind === 'family' ? SOC_FAMILIES.find((f) => f.id === focusedFamily) : undefined;
    const familyInfo = family ? familySummary(family.id) : null;

    const pick = (code: string | null) => {
        setOpen(false);
        focusContinent(code);
    };


    // With a school picked: the roles it lights, one per peak on the map, in
    // each field and in the scope on screen (so every count is what is drawn).
    const schoolRoles = useMemo(() => (school ? highlightedRoles(getRoleEntries(jobs), { kelleyOnly, school }) : null), [jobs, kelleyOnly, school]);
    const schoolByField = useMemo(() => {
        if (!schoolRoles) return null;
        const counts = new Map<string, number>();
        for (const r of schoolRoles) counts.set(r.continent, (counts.get(r.continent) ?? 0) + 1);
        return counts;
    }, [schoolRoles]);
    // Every field by name, with its workers and, with a school picked, how many of its jobs light up.
    const fieldOptions: GlideSelectOption[] = [
        { value: WHOLE_MAP, text: 'All families', label: <>All families <span className="text-ink-muted">· whole map</span></> },
        ...INDEX_CONTINENTS.map((c) => ({
            value: c.code,
            text: CONTINENT_DISPLAY_NAMES[c.code],
            tag: `${formatWorkersShort(c.ep.employment2025)} workers`,
            label: (
                <span className="flex items-center justify-between gap-2 min-w-0" title={c.title}>
                    <span className="truncate">{CONTINENT_DISPLAY_NAMES[c.code]}</span>
                    {schoolByField && (
                        <span data-testid="field-school-count" className={`shrink-0 text-[11px] tabular-nums rounded px-1.5 ${schoolByField.get(c.code) ? 'text-rose-100 bg-[#990000]/30' : 'text-ink-muted'}`}>
                            {schoolByField.get(c.code) ?? 0}<span className="sr-only"> matching occupations</span>
                        </span>
                    )}
                </span>
            ),
        })),
    ];

    const scopeRoles = useMemo(() => schoolRoles?.filter((r) => (focused ? r.continent === focused : focusedFamily != null ? familyOf(r.continent).id === focusedFamily : true)) ?? [],
        [schoolRoles, focused, focusedFamily]);
    const scopeName = region ? CONTINENT_DISPLAY_NAMES[region.code] : family ? family.shortName : null;
    const schoolJobs = school && (
        <SchoolJobs school={school} roles={scopeRoles} atWorld={kind === 'world'} scopeName={scopeName} narrow={narrow} />
    );

    return (
        <div
            ref={frameRef}
            className="absolute left-[calc(1rem+var(--safe-left))] right-[calc(1rem+var(--safe-right))] md:left-[calc(2rem+var(--safe-left))] md:right-[calc(2rem+var(--safe-right))] md:max-w-[66rem] pointer-events-none"
            // Open, the list must lie over the year slider, which outranks the bar.
            // Beside the header it must lie over it: the header's right column takes taps across its whole box.
            style={{ top, zIndex: open || schoolOpen ? Z.sidebar : besideWidth ? Z.header + 1 : Z.base }}
        >
            <div ref={rootRef} data-world-bar data-tour="tour-fields" className="w-fit max-w-full flex flex-col gap-1.5" style={{ maxWidth: besideWidth ?? maxWidth }}>
                <p className="sr-only" aria-live="polite">{levelAnnouncement(level, showingFields)}</p>
                {pathsOn ? <PathsBarHost /> : (
                    <>
                    <div data-testid="world-bar-nav" className="flex items-center gap-1.5 min-w-0">
                        <div className="relative shrink-0 pointer-events-auto" style={open ? { zIndex: 1 } : undefined}>
                            <GlideSelect
                                ariaLabel="Fields"
                                options={fieldOptions}
                                value={kind === 'world' ? WHOLE_MAP : focused ?? ''}
                                onChange={(v) => pick(v === WHOLE_MAP ? null : v)}
                                isOpen={open}
                                onOpenChange={setOpen}
                                size={coarse ? 'lg' : 'md'}
                                radius={10}
                                menuWidth={320}
                                menuClassName="max-h-[min(60vh,26rem)] overflow-y-auto custom-scrollbar"
                                triggerLabel={
                                    <span className="flex items-center gap-1.5 text-xs font-semibold text-accent-ink">
                                        <IconLayers size={13} className="text-accent-ink" />
                                        All 22 fields
                                    </span>
                                }
                                triggerClassName="whitespace-nowrap select-none [-webkit-touch-callout:none] [-webkit-user-select:none] touch-manipulation"
                                triggerProps={{
                                    'data-field-picker': true,
                                    title: 'Pick one of the 22 fields (BLS major occupation groups)',
                                    onPointerDown: (e) => {
                                        longPress.down(e);
                                        // A finger opens the list on its tap (below), so a long press never shows it.
                                        if (e.pointerType !== 'mouse') e.preventDefault();
                                    },
                                    onClick: (e) => {
                                        if (longPress.consumeClick()) {
                                            e.preventDefault();
                                            return;
                                        }
                                        if (e.detail !== 0 && touchTap.current) {
                                            e.preventDefault();
                                            setOpen((o) => !o);
                                        }
                                    },
                                    onPointerMove: (e) => longPress.move(e),
                                    onPointerUp: (e) => {
                                        touchTap.current = e.pointerType !== 'mouse';
                                        longPress.up();
                                    },
                                    onPointerCancel: () => longPress.cancel(),
                                    onPointerLeave: () => longPress.cancel(),
                                    // No callout, text selection or context menu while a finger rests on it.
                                    onContextMenu: (e) => {
                                        if (longPress.pending || (e.nativeEvent as PointerEvent).pointerType === 'touch') e.preventDefault();
                                    },
                                }}
                            />
                        </div>
                        {!narrow && <SchoolPicker onOpenChange={onSchoolOpenChange} />}
                        {!narrow && schoolJobs}
                        {kind !== 'world' && <Breadcrumb crumbs={breadcrumbs(level)} onGo={goToLevel} onBack={goUp} fitWithin={frameRef} />}
                    </div>
                    {narrow && <SchoolPicker onOpenChange={onSchoolOpenChange} />}
                    {narrow && schoolJobs && <div data-testid="world-bar-school" className="flex">{schoolJobs}</div>}
                    {kind !== 'world' && (
                        <div data-testid="world-bar-info" className="flex flex-wrap items-center gap-1.5">
                            {region && (
                                <p className="pointer-events-auto text-[11px] text-gray-400 bg-gray-900/60 backdrop-blur-sm rounded-md px-2 py-1 leading-snug max-w-full">
                                    <span className="text-gray-200 font-medium tabular-nums" title={`All workers in ${YEAR_MIN}, including self-employed. BLS Employment Projections.`}>
                                        {formatCount(region.ep.employment2025)} workers
                                    </span>
                                    <span className="tabular-nums" style={{ color: growthColor(region.ep.percentChange) }}> · {formatGrowth(region.ep.percentChange)} by {YEAR_MAX}</span>
                                    <span> · {region.occupationCount} occupations</span>
                                </p>
                            )}
                            {region && (
                                <p
                                    className="pointer-events-auto text-[11px] text-gray-400 bg-gray-900/60 backdrop-blur-sm rounded-md px-2 py-0.5"
                                    title="Inside a field, the largest job count any of its occupations reaches from 2025 to 2035 is drawn full height and every hill is in proportion to that one scale, so each rises or falls with its own BLS number as the slider moves. The whole-map view uses one national scale."
                                    data-testid="field-scale-note"
                                >
                                    Peak heights scaled within this field.
                                </p>
                            )}
                            {family && familyInfo && (
                                <p data-testid="family-info" className="pointer-events-auto text-[11px] text-gray-400 bg-gray-900/60 backdrop-blur-sm rounded-md px-2 py-1 leading-snug max-w-full">
                                    {/* On a phone, upright or on its side, the family's name is right above, in the breadcrumb. */}
                                    <span className="max-md:hidden [@media(max-height:500px)]:hidden text-gray-200 font-medium" title={family.title}>{family.shortName} · </span>
                                    <span className="text-gray-200 font-medium tabular-nums" title={`All workers in ${YEAR_MIN}, including self-employed. BLS Employment Projections.`}>{formatCount(familyInfo.workers)} workers</span>
                                    <span> · {familyInfo.fields} fields · {familyInfo.occupations} occupations</span>
                                </p>
                            )}
                            {family && (
                                <p
                                    className="pointer-events-auto text-[11px] text-gray-400 bg-gray-900/60 backdrop-blur-sm rounded-md px-2 py-0.5"
                                    title="Inside a family, the largest job count any of its occupations reaches from 2025 to 2035 is drawn full height and every hill is in proportion to that one scale, so each rises or falls with its own BLS number as the slider moves. The whole-map view uses one national scale."
                                    data-testid="family-scale-note"
                                >
                                    Peak heights scaled within this family.
                                </p>
                            )}
                        </div>
                    )}
                    </>
                )}
            </div>
        </div>
    );
};
