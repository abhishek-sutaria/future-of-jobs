import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { useWorldStore } from '../worldStore';
import { useStore } from '../store';
import { loadIuSchools, schoolFilterOf, schoolRoleCount, type IuSchool } from '../utils/iuSchools';
import { getRoleEntries } from '../utils/roles';
import { prefersReducedMotion } from './world/worldCamera';
import { useMedia } from '../hooks/useIsMobile';
import { IconGraduationCap } from './ui/Icons';
import GlideSelect, { type GlideSelectOption } from './kit/GlideSelect';

/** Entrance: slide, shimmer and sparks all done (index.css .iu-school--enter and its parts). */
export const SCHOOL_ENTER_MS = 640;
/** Exit: a quicker, quieter slide back. */
export const SCHOOL_LEAVE_MS = 220;
/** Either way with reduced motion: a plain fade. */
export const SCHOOL_FADE_MS = 180;

type Phase = 'hidden' | 'enter' | 'shown' | 'leave';

/** IU crimson: the picked school's row and the list's pointer pill. */
const CRIMSON = '#990000';
/** Blush: the picked school's check, and a colour of the entrance sparks. */
const BLUSH = '#ffd9d9';

/** The trail of sparks, from where the two pickers meet out along the slide. */
const SPARKS_BESIDE = [
    { dx: 16, dy: -13, size: 8, delay: 0, color: CRIMSON },
    { dx: 34, dy: 11, size: 6, delay: 25, color: BLUSH },
    { dx: 52, dy: -8, size: 9, delay: 50, color: CRIMSON },
    { dx: 72, dy: 14, size: 6, delay: 75, color: CRIMSON },
    { dx: 92, dy: -12, size: 7, delay: 95, color: BLUSH },
    { dx: 112, dy: 7, size: 8, delay: 110, color: CRIMSON },
    { dx: 132, dy: -4, size: 5, delay: 120, color: BLUSH },
];
const SPARKS_UNDER = [
    { dx: -12, dy: 10, size: 8, delay: 0, color: CRIMSON },
    { dx: 14, dy: 18, size: 6, delay: 25, color: BLUSH },
    { dx: -6, dy: 28, size: 9, delay: 50, color: CRIMSON },
    { dx: 20, dy: 38, size: 6, delay: 75, color: CRIMSON },
    { dx: -16, dy: 46, size: 7, delay: 95, color: BLUSH },
    { dx: 8, dy: 54, size: 5, delay: 120, color: BLUSH },
];

const Spark: React.FC<{ dx: number; dy: number; size: number; delay: number; color: string }> = ({ dx, dy, size, delay, color }) => (
    <svg
        aria-hidden="true"
        className="iu-school__spark"
        viewBox="0 0 10 10"
        style={{ '--dx': `${dx}px`, '--dy': `${dy}px`, '--size': `${size}px`, '--delay': `${delay}ms` } as React.CSSProperties}
    >
        <path d="M5 0 6.1 3.9 10 5 6.1 6.1 5 10 3.9 6.1 0 5 3.9 3.9Z" fill={color} />
    </svg>
);

const fieldPicker = () => document.querySelector<HTMLElement>('[data-field-picker]');
/** The list's "no filter" row and its placeholder while the schools load. */
const NO_SCHOOL = 'none';
const LOADING = 'loading';


/**
 * The hidden IU school filter, beside the field picker (under it on a narrow
 * screen). Nothing on screen points to it: Cmd+S on a Mac, Ctrl+S elsewhere
 * (hooks/useSchoolShortcut) or a long press on the field picker shows it, and
 * the same again, or Esc on it, hides it and drops the school. A school dims
 * every job its degree programs do not lead to, at every level, together with
 * the field you are in. Never saved: a reload starts hidden.
 *
 * Always mounted, for its polite live region, which tells screen reader users
 * when it appears and goes, and what a school matches.
 */
export const SchoolPicker: React.FC<{ onOpenChange?: (open: boolean) => void }> = ({ onOpenChange }) => {
    const revealed = useWorldStore((s) => s.schoolsRevealed);
    const school = useWorldStore((s) => s.school);
    const setSchool = useWorldStore((s) => s.setSchool);
    const hideSchools = useWorldStore((s) => s.hideSchools);
    const coarse = useMedia('(pointer: coarse)');

    const [phase, setPhase] = useState<Phase>(revealed ? 'shown' : 'hidden');
    const [motion, setMotion] = useState<{ reduced: boolean; narrow: boolean }>({ reduced: false, narrow: false });
    // Follow the store during render (not from an effect), so the frame that
    // shows the picker is the frame its entrance starts.
    const [wasRevealed, setWasRevealed] = useState(revealed);
    if (revealed !== wasRevealed) {
        setWasRevealed(revealed);
        setPhase(revealed ? 'enter' : 'leave');
        setMotion({
            reduced: prefersReducedMotion(),
            narrow: typeof window !== 'undefined' && window.matchMedia?.('(max-width: 767px)').matches === true,
        });
    }

    useEffect(() => {
        if (phase !== 'enter' && phase !== 'leave') return;
        const ms = motion.reduced ? SCHOOL_FADE_MS : phase === 'enter' ? SCHOOL_ENTER_MS : SCHOOL_LEAVE_MS;
        const t = setTimeout(() => setPhase(phase === 'enter' ? 'shown' : 'hidden'), ms);
        return () => clearTimeout(t);
    }, [phase, motion.reduced]);

    const [schools, setSchools] = useState<IuSchool[] | null>(null);
    const [loadFailed, setLoadFailed] = useState(false);
    useEffect(() => {
        if (!revealed || schools) return;
        let live = true;
        loadIuSchools()
            .then((list) => { if (live) { setSchools(list); setLoadFailed(false); } })
            .catch(() => { if (live) setLoadFailed(true); });
        return () => { live = false; };
    }, [revealed, schools]);

    const [open, setOpen] = useState(false);
    const [wasShown, setWasShown] = useState(phase !== 'hidden');
    if ((phase !== 'hidden') !== wasShown) {
        setWasShown(phase !== 'hidden');
        if (phase === 'hidden') setOpen(false);
    }
    useEffect(() => {
        onOpenChange?.(open);
    }, [open, onOpenChange]);

    const wrapRef = useRef<HTMLDivElement>(null);
    const button = () => wrapRef.current?.querySelector<HTMLButtonElement>('[data-school-button]') ?? null;

    // Keyboard focus goes into the picker as it appears.
    useLayoutEffect(() => {
        if (phase === 'enter') button()?.focus({ preventScroll: true });
    }, [phase]);

    // ...and back to the field picker when it goes, from whichever way it was hidden.
    useEffect(() => useWorldStore.subscribe((s, prev) => {
        if (prev.schoolsRevealed && !s.schoolsRevealed) fieldPicker()?.focus({ preventScroll: true });
    }), []);

    // The count each school row shows: the same role rows its chip lists at the world.
    const roles = getRoleEntries(useStore((s) => s.jobs));
    const [announcement, setAnnouncement] = useState('');
    useEffect(() => useWorldStore.subscribe((s, prev) => {
        if (s.schoolsRevealed && !prev.schoolsRevealed) setAnnouncement('IU school filter shown. Pick a school to see only the jobs its majors lead to.');
        else if (!s.schoolsRevealed && prev.schoolsRevealed) setAnnouncement('IU school filter hidden. Showing every job.');
        else if (s.school !== prev.school) {
            setAnnouncement(s.school ? `${s.school.name}: ${schoolRoleCount(s.school, getRoleEntries(useStore.getState().jobs))} jobs stand out.` : 'No school picked. Showing every job.');
        }
    }), []);

    // Esc on the closed picker hides it (an open list closes itself first).
    const onKeyDownCapture = (e: React.KeyboardEvent) => {
        if (e.key === 'Escape' && !open && (e.target as Element).closest('[data-school-button]')) {
            e.preventDefault();
            hideSchools();
        }
    };

    const options: GlideSelectOption[] = [
        { value: NO_SCHOOL, text: 'All IU schools', label: <>All IU schools <span className="text-ink-muted">· no filter</span></> },
        ...(schools ?? []).map((sc) => ({ value: sc.id, text: sc.name, label: sc.name, tag: `${schoolRoleCount(sc, roles)} jobs` })),
        ...(schools ? [] : [{ value: LOADING, label: <span className="text-ink-muted">{loadFailed ? 'Could not load the IU schools. Close and try again.' : 'Loading IU schools…'}</span>, text: '' }]),
    ];
    const onChange = (value: string) => {
        if (value === LOADING) return;
        const picked = schools?.find((sc) => sc.id === value);
        setSchool(picked ? schoolFilterOf(picked) : null);
    };

    const labelId = useId();
    const valueId = useId();
    const animating = phase === 'enter' || phase === 'leave';
    const motionClass = phase === 'enter'
        ? (motion.reduced ? 'iu-school--fade-in' : 'iu-school--enter')
        : phase === 'leave'
            ? (motion.reduced ? 'iu-school--fade-out' : 'iu-school--leave')
            : '';

    return (
        <>
            <p className="sr-only" aria-live="polite" data-testid="school-announcer">{announcement}</p>
            {phase !== 'hidden' && (
                <div
                    ref={wrapRef}
                    data-school-picker
                    data-phase={phase}
                    onKeyDownCapture={onKeyDownCapture}
                    // Open, the picker and its list lie over the rows under it (the school's chip and the info line).
                    className={`iu-school ${motionClass} relative ${open ? 'z-30' : ''} shrink-0 min-w-0 max-md:self-start pointer-events-auto`}
                    // Leaving: no longer a control, though it is still on screen for a moment.
                    inert={phase === 'leave' ? true : undefined}
                >
                    <span id={labelId} className="sr-only">IU school</span>
                    <GlideSelect
                        ariaLabel="IU schools"
                        options={options}
                        value={school?.id ?? NO_SCHOOL}
                        onChange={onChange}
                        isOpen={open}
                        onOpenChange={setOpen}
                        size={coarse ? 'lg' : 'md'}
                        radius={10}
                        menuWidth={352}
                        accentColor={BLUSH}
                        highlightColor={CRIMSON}
                        menuClassName="max-h-[min(60vh,26rem)] overflow-y-auto custom-scrollbar"
                        triggerClassName={`!rounded-full overflow-hidden max-w-[min(18rem,calc(100vw-2rem))] whitespace-nowrap ${animating ? '' : 'backdrop-blur-sm'} [box-shadow:inset_0_0_0_1px_rgba(153,0,0,0.7)]`}
                        triggerLabel={
                            <span className="flex items-center gap-1.5 min-w-0 text-xs font-semibold text-rose-50">
                                <IconGraduationCap size={13} className="shrink-0 text-[#ff6b6b]" />
                                <span id={valueId} className="truncate">{school ? school.name : 'All IU schools'}</span>
                                {phase === 'enter' && !motion.reduced && <span aria-hidden="true" className="iu-school__shimmer" />}
                            </span>
                        }
                        triggerProps={{ 'data-school-button': true, 'aria-labelledby': `${labelId} ${valueId}` }}
                    />
                    {phase === 'enter' && !motion.reduced && (
                        <span aria-hidden="true" className="absolute pointer-events-none" style={motion.narrow ? { left: 24, top: 0 } : { left: 0, top: '50%' }}>
                            {(motion.narrow ? SPARKS_UNDER : SPARKS_BESIDE).map((sp, i) => <Spark key={i} {...sp} />)}
                        </span>
                    )}
                </div>
            )}
        </>
    );
};
