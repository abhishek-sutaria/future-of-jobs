import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Key } from 'react-aria-components';
import { useStore } from '../../store';
import { getRoleEntries, searchRoles, type RoleEntry } from '../../utils/roles';
import { Z } from '../../config/layers';
import { prefersReducedMotion } from '../../design/tokens';
import SplitText from '../kit/SplitText';
import CountUp from '../kit/CountUp';
import StatusMark from '../kit/StatusMark';
import TextType from '../kit/TextType';
import { Button } from '../kit/Button';
import { ComboBox, ComboBoxItem } from '../kit/Combobox';
import { RiSearchLine } from '../kit/support/icons';
import { lookUniforms } from '../world/sceneLook';
import { landingStats, useLandingStore } from './landingStore';

/** The header search's own copy (Header.tsx SearchBar), reused here. */
const SEARCH_LABEL = 'Search jobs';
const SEARCH_HINT = 'Search 830 jobs...';
const SEARCH_EMPTY = 'No jobs found';
/** IntroModal's title and its button's label, now the landing's. */
const TITLE = 'AI & Future of Work';
const EXPLORE = 'Explore the Landscape';

/**
 * The first screen (revamp Step 2), over the real 3D scene in its lines-only
 * look (LandingDirector holds the camera and the shader blend). Loaded in its
 * own chunk: nothing here is in the main bundle.
 *
 * - The title and the stats line are IntroModal's, the numbers counted from data.
 * - The status mark spins until the scene has drawn, then Explore appears (the
 *   one glass control, as the primary action).
 * - The title stays centred over the lines until the colour sweep ends, on a
 *   first visit and a returning one (iteration 2).
 * - Picking a job in the search dissolves the landing and opens it through
 *   the usual selection (worldStore.openRole). Esc skips straight to the map.
 * - Iteration 2 took out the split-flap row of job titles, the star border and the magnet pull.
 */
const Landing: React.FC = () => {
    const phase = useLandingStore((s) => s.phase);
    const ready = useLandingStore((s) => s.ready);
    const exit = useLandingStore((s) => s.exit);
    // A returning visitor: the landing dissolves on its own once the scene is ready, so it
    // shows the title alone over the lines (no search or Explore to flash past).
    const auto = useLandingStore((s) => s.auto);
    const [reduced] = useState(prefersReducedMotion);
    const leaving = phase === 'leaving';
    const titleRef = useRef<HTMLDivElement>(null);

    // The hero's moving parts are built once, so the Explore press (a phase change: only
    // the fades below) does not render the split title and the counters again on the frame
    // the camera starts to move.
    const hero = useMemo(() => {
        const stats = landingStats();
        return {
            title: (
                <SplitText
                    text={TITLE.replace(' of Work', ' of\u00a0Work')}
                    tag="h1"
                    trigger="load"
                    splitType="chars"
                    className="font-heading text-[clamp(36px,6.4vw,76px)] leading-[1.02] font-semibold tracking-[-0.02em] text-ink [text-wrap:balance] lg:whitespace-nowrap [text-shadow:0_2px_24px_color-mix(in_srgb,var(--color-ground)_85%,transparent)]"
                    textAlign="center"
                />
            ),
            stats: (
                <>
                    <CountUp to={stats.jobs} trigger="load" duration={1.6} delay={0.4} /> jobs ·{' '}
                    <CountUp to={stats.fields} trigger="load" duration={1.6} delay={0.4} /> fields · {stats.from}–{stats.to}
                </>
            ),
        };
    }, []);

    // The title stays over the lines until the colour sweep ends, on every visit: full
    // until the colours are nine tenths in, gone as they finish (the scene's own blend,
    // lookUniforms.uLook, so a slow device's shorter move and Esc or a picked job, which
    // end at once, are followed exactly).
    useEffect(() => {
        if (!leaving) return;
        let raf = 0;
        const tick = () => {
            const look = lookUniforms.uLook.value;
            if (titleRef.current) titleRef.current.style.opacity = String(Math.max(0, Math.min(1, (1 - look) / 0.1)));
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [leaving]);

    // Esc skips the landing (a list that is open closes first: it handles its own Esc).
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape' || e.defaultPrevented) return;
            useLandingStore.getState().skip();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    // The parts leave one after another, as in the look test; a picked job or Esc goes at once.
    const fade = (i: number): React.CSSProperties => {
        const quick = reduced || exit !== 'explore';
        return {
            opacity: leaving ? 0 : 1,
            transform: leaving && !reduced ? 'translateY(-14px)' : 'none',
            transitionProperty: 'opacity, transform',
            transitionDuration: `${quick ? 200 : 500}ms`,
            transitionTimingFunction: 'var(--ease-foj)',
            transitionDelay: leaving && !quick ? `${i * 50}ms` : '0ms',
        };
    };

    return (
        <section
            data-landing
            aria-label={TITLE}
            className="fixed inset-0 grid place-items-center overflow-y-auto px-6 py-10 text-center"
            style={{ zIndex: Z.modal, pointerEvents: 'none' }}
        >
            {/* A soft pool of ground behind the text, clear at the edges so the map shows. */}
            <div
                aria-hidden="true"
                className="absolute inset-0"
                style={{
                    background: 'radial-gradient(ellipse 56% 46% at 50% 50%, color-mix(in srgb, var(--color-ground) 90%, transparent), color-mix(in srgb, var(--color-ground) 55%, transparent) 55%, transparent 82%)',
                    opacity: leaving ? 0 : 1,
                    transition: `opacity ${reduced ? 300 : 900}ms var(--ease-foj) ${leaving && !reduced && exit === 'explore' ? 300 : 0}ms`,
                }}
            />
            <div className="relative flex w-full max-w-[min(92vw,640px)] flex-col items-center gap-4" style={{ pointerEvents: leaving ? 'none' : 'auto' }}>
                {/* One line from 1024px (wider than the column, so it may reach past it); below that a
                    balanced wrap, with "of Work" held together so "Work" never stands alone. */}
                <div ref={titleRef} className="max-w-[92vw]" data-landing-title>
                    {hero.title}
                </div>

                {!auto && (
                    <>
                        <p className="m-0 text-lg text-ink-muted tabular-nums" style={fade(1)} data-landing-stats>
                            {hero.stats}
                        </p>

                        <div className="w-full max-w-[360px]" style={fade(2)}>
                            <LandingSearch />
                        </div>

                        <div className="relative grid h-16 w-[280px] place-items-center" style={fade(3)}>
                            <div
                                className="absolute"
                                aria-hidden="true"
                                style={{ opacity: ready ? 0 : 1, transition: 'opacity 350ms ease', pointerEvents: 'none' }}
                            >
                                <StatusMark status={ready ? 'done' : 'running'} size={40} />
                            </div>
                            <div
                                style={{
                                    opacity: ready ? 1 : 0,
                                    transform: ready || reduced ? 'none' : 'scale(0.96)',
                                    transition: 'opacity 500ms var(--ease-foj) 150ms, transform 500ms var(--ease-foj) 150ms',
                                    pointerEvents: ready ? 'auto' : 'none',
                                }}
                            >
                                {/* The one glass control, as the screen's one main action. */}
                                <Button
                                    data-landing-explore
                                    disabled={!ready}
                                    onClick={() => useLandingStore.getState().explore()}
                                    className="glass-control glass-primary px-6"
                                >
                                    {EXPLORE}
                                </Button>
                            </div>
                        </div>
                    </>
                )}
            </div>
        </section>
    );
};

/** BoardUI Combobox over the store's roles, with a Text Type hint while it is empty. */
const LandingSearch: React.FC = () => {
    const jobs = useStore((s) => s.jobs);
    const entries = useMemo(() => getRoleEntries(jobs), [jobs]);
    const [query, setQuery] = useState('');
    const results = useMemo(() => searchRoles(entries, query, 8), [entries, query]);
    const byKey = useMemo(() => new Map(results.map((r) => [r.key, r])), [results]);
    const [reduced] = useState(prefersReducedMotion);

    const choose = (key: Key | null) => {
        const role: RoleEntry | undefined = key == null ? undefined : byKey.get(String(key));
        if (role) useLandingStore.getState().chooseRole(role);
    };

    return (
        <div className="relative text-left" data-landing-search>
            <ComboBox
                aria-label={SEARCH_LABEL}
                items={results}
                inputValue={query}
                onInputChange={setQuery}
                onSelectionChange={choose}
                menuTrigger="input"
                leadingIcon={RiSearchLine}
                emptyMessage={SEARCH_EMPTY}
                allowsEmptyCollection={query.trim().length >= 2}
            >
                {(role: RoleEntry) => (
                    <ComboBoxItem id={role.key} textValue={role.title}>
                        {role.title}
                    </ComboBoxItem>
                )}
            </ComboBox>
            {query === '' && (
                <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-9 flex items-center text-body-medium text-ink-muted">
                    {reduced ? SEARCH_HINT : (
                        <TextType text={[SEARCH_HINT]} typingSpeed={55} loop={false} showCursor cursorCharacter="|" />
                    )}
                </div>
            )}
        </div>
    );
};

export default Landing;
