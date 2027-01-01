import React, { useMemo, useState, useCallback, useEffect, useRef, lazy, Suspense } from 'react';
import { ComposableMap, Geographies, Geography, Marker, ZoomableGroup, useMapContext } from 'react-simple-maps';
import { scaleLinear } from 'd3-scale';
import { useStore } from '../store';
import { useWorldStore } from '../worldStore';
import { useMapRolesInScope, mapRoleRows, type MapRole } from '../hooks/useMapRoles';
import { useIsCompact } from '../hooks/useIsMobile';
import { aggregateByState, type StateAggregate } from '../utils/mapAggregation';
import { MAP_SIDEBAR } from '../config/constants';
import { circleRadius, fitUsMap, MAP_BOX, placeStateLabels, STATE_LABEL_PX, US_MAP_CENTER, type LabelPoint } from '../utils/stateLabels';
import { IconInfo, IconRotateCcw } from './ui/Icons';
import { color } from '../design/tokens';

/** The hover card (kit Warm Tooltip), loaded with the map. */
const loadHoverCard = () => import('./MapHoverCard');
const MapHoverCard = lazy(loadHoverCard);

// Low-res US state boundaries from the public us-atlas CDN
const GEO_URL = 'https://cdn.jsdelivr.net/npm/us-atlas@3/states-10m.json';

/**
 * A state where BLS publishes no number for any selected job (it marks the
 * estimate "**" or lists no row): a flat neutral grey, apart from the
 * slate-to-cyan employment scale, so "no data" never reads as "few workers".
 */
export const NO_DATA_FILL = color.map.noData;

// Maximum number of states that receive a circle marker (top by employment).
// States beyond this still receive choropleth fill — only the marker labels are capped.
const MARKER_CAP = 15;

/**
 * The circle labels, drawn inside the map so they follow zoom and pan. The map
 * is drawn one unit to the pixel (iteration 2), so a label's size in map units
 * is its pixel size over the zoom: it reads the same on a phone as on a desktop.
 */
const StateLabels: React.FC<{
    markers: ReadonlyArray<[string, StateAggregate]>;
    zoom: number;
    center: [number, number];
    frame: { width: number; height: number; top: number };
    /** Circle size against d3's default scale (fitUsMap). */
    circleUnit: number;
}> = ({ markers, zoom, center, frame, circleUnit }) => {
    const { projection } = useMapContext();
    const pxPerUnit = zoom;
    const labels = useMemo(() => {
        const middle = projection(center);
        if (!middle) return [];
        const points: LabelPoint[] = [];
        for (const [name, data] of markers) {
            const xy = projection(data.coordinates);
            if (!xy) continue;
            points.push({
                name,
                x: frame.width / 2 + (xy[0] - middle[0]) * pxPerUnit,
                y: frame.height / 2 + (xy[1] - middle[1]) * pxPerUnit,
                radius: circleRadius(data.totalEmployment) * circleUnit * pxPerUnit,
            });
        }
        return placeStateLabels(points, frame);
    }, [markers, projection, center, frame, pxPerUnit, circleUnit]);
    const unit = 1 / pxPerUnit;
    return (
        <>
            {labels.map((l) => (
                <Marker key={l.name} coordinates={markers.find(([n]) => n === l.name)![1].coordinates}>
                    <text
                        textAnchor="middle"
                        y={-(l.radius + 3) * unit}
                        data-state-label
                        style={{
                            fill: color.map.label, fontSize: STATE_LABEL_PX * unit, fontWeight: 600, pointerEvents: 'none',
                            stroke: color.map.ground, strokeWidth: 3 * unit, paintOrder: 'stroke', strokeLinejoin: 'round',
                        }}
                    >
                        {l.text}
                    </text>
                </Marker>
            ))}
        </>
    );
};

/** The mouse and touch handlers of one state, shared by its shape and its circle's hit area. */
type StateHandlers = (name: string) => Pick<React.SVGProps<SVGElement>, 'onMouseEnter' | 'onMouseMove' | 'onMouseLeave' | 'onPointerUp'>;

/**
 * The circles' hit areas, drawn UNDER the states (the circles you see sit on top
 * and take no pointer): over land the state under the pointer answers, and where a
 * circle hangs over water that circle's own state does.
 */
const CircleHitAreas: React.FC<{
    markers: ReadonlyArray<[string, StateAggregate]>;
    circleUnit: number;
    handlers: StateHandlers;
}> = ({ markers, circleUnit, handlers }) => {
    const { projection } = useMapContext();
    return (
        <>
            {markers.map(([name, data]) => {
                const xy = projection(data.coordinates);
                return xy && (
                    <circle
                        key={name}
                        data-state-hit={name}
                        cx={xy[0]}
                        cy={xy[1]}
                        r={circleRadius(data.totalEmployment) * circleUnit}
                        fill="transparent"
                        style={{ cursor: 'pointer' }}
                        {...handlers(name)}
                    />
                );
            })}
        </>
    );
};

/** Which state the card is for, and where. Its numbers are read when it draws, so rows that arrive while it is open show. */
interface TooltipState {
    x: number;
    y: number;
    name: string;
}

export const MapView: React.FC = () => {
    const selectedRoleIds = useStore((state) => state.selectedRoleIds);
    // Every job in the open field, family or (at the world) all fields, Kelley
    // or not; each field's BLS state rows load as the map needs them.
    const { roles, loading, failed } = useMapRolesInScope();
    const stateMapFields = useWorldStore((s) => s.stateMapFields);
    const [tooltip, setTooltip] = useState<TooltipState | null>(null);
    // The last card shown, so the Warm Tooltip can fade it out after the pointer leaves.
    const lastTooltip = useRef<TooltipState | null>(null);
    if (tooltip) lastTooltip.current = tooltip;
    // Escape hid the card: it stays hidden until the pointer enters a state again.
    const dismissed = useRef(false);
    useEffect(() => { void loadHoverCard(); }, []);
    // How many screen pixels one map unit is, from the size the svg is drawn at.
    const [frame, setFrame] = useState<HTMLDivElement | null>(null);
    // Null until the frame is measured: the map is drawn at the frame's own size.
    const [measured, setFrameSize] = useState<{ width: number; height: number; top: number } | null>(null);
    const frameSize = measured ?? { width: MAP_BOX.width, height: MAP_BOX.height, top: 0 };
    useEffect(() => {
        const el = frame;
        if (!el) return;
        // The frame is the free area (below the dock, right of the Role Selector, above the
        // legend). `top`: where the header ends, in the frame's pixels, in case it ever
        // reaches into the frame: no state label is placed there.
        const header = document.querySelector('[data-header]');
        const measure = () => {
            const { width, height, top: frameTop } = el.getBoundingClientRect();
            const top = header ? Math.max(0, Math.round(header.getBoundingClientRect().bottom - frameTop)) : 0;
            // No layout (a test's DOM): the map's default 800 x 600 box.
            const size = width > 0 && height > 0 ? { width, height } : { width: MAP_BOX.width, height: MAP_BOX.height };
            setFrameSize((was) => (was && was.width === size.width && was.height === size.height && was.top === top ? was : { ...size, top }));
        };
        measure();
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        if (header) observer.observe(header);
        return () => observer.disconnect();
    }, [frame]);
    const [position, setPosition] = useState<{ coordinates: [number, number]; zoom: number }>({
        coordinates: [US_MAP_CENTER[0], US_MAP_CENTER[1]],
        zoom: 1,
    });

    // Same filter contract as the task view: an empty selection, or one made
    // for roles outside this scope, means every role in scope.
    const activeRoles = useMemo(() => {
        const picked = roles.filter((r) => selectedRoleIds.has(r.id));
        return picked.length === 0 ? roles : picked;
    }, [roles, selectedRoleIds]);

    // Build per-state employment totals, de-duped by SOC code so alias titles
    // (e.g. Marketing Manager + Brand Manager → 11-2021) don't double-count.
    const { stateData, maxEmployment, regionMarkers, pending, noData } = useMemo(() => {
        const items = activeRoles.map((r) => ({ title: r.title, soc: r.soc, locations: mapRoleRows(r) }));
        const { stateData: sd, maxEmployment: maxEmp } = aggregateByState(items);

        // Top MARKER_CAP states by employment get circle labels
        const markers = Object.entries(sd)
            .sort((a, b) => b[1].totalEmployment - a[1].totalEmployment)
            .slice(0, MARKER_CAP);

        const waiting = items.some((i) => i.locations === undefined);
        return {
            stateData: sd,
            maxEmployment: maxEmp,
            regionMarkers: markers,
            pending: waiting,
            // Every active job is loaded and BLS publishes no state row for any of them.
            noData: !waiting && items.length > 0 && items.every((i) => i.locations!.length === 0),
        };
        // stateMapFields: a field's rows arriving changes what mapRoleRows returns.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeRoles, stateMapFields]);

    // Cyan-tinted fill scale: dark slate → deep cyan
    const fillScale = useMemo(
        () => scaleLinear<string>().domain([0, maxEmployment]).range([color.map.low, color.map.high]).clamp(true),
        [maxEmployment]
    );

    const handleMoveEnd = useCallback(
        (pos: { coordinates: [number, number]; zoom: number }) => setPosition(pos),
        []
    );

    const showStateInfo = useCallback((e: React.MouseEvent, name: string) => {
        dismissed.current = false;
        setTooltip({ x: e.clientX, y: e.clientY, name });
    }, []);

    const stateHandlers = useCallback<StateHandlers>((name) => ({
        onMouseEnter: (e) => showStateInfo(e, name),
        // Moving inside a state also brings back a card the window's blur cleared.
        onMouseMove: (e) => { if (!dismissed.current) showStateInfo(e, name); },
        onMouseLeave: () => setTooltip(null),
        onPointerUp: (e) => {
            // Touch / pen: mouseenter often never fires on mobile Chrome.
            if (e.pointerType !== 'mouse') showStateInfo(e, name);
        },
    }), [showStateInfo]);

    // Clear stuck tooltip: blur/visibility (mouseleave can drop mid-hover),
    // Escape, and any pointer on the map that is not a state Geography
    // (touch tooltips otherwise linger after the finger lifts).
    useEffect(() => {
        const clear = () => setTooltip(null);
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Escape') return;
            dismissed.current = true;
            clear();
        };
        window.addEventListener('blur', clear);
        document.addEventListener('visibilitychange', clear);
        window.addEventListener('keydown', onKey);
        return () => {
            window.removeEventListener('blur', clear);
            document.removeEventListener('visibilitychange', clear);
            window.removeEventListener('keydown', onKey);
        };
    }, []);

    const handleMapBackgroundPointerDown = useCallback((e: React.PointerEvent) => {
        // State Geographies are <path>, a circle over water its state's hit area;
        // anything else (ocean, chrome) dismisses a sticky touch tooltip.
        const el = e.target as Element | null;
        if (el?.tagName === 'path' || el?.hasAttribute('data-state-hit')) return;
        setTooltip(null);
    }, []);

    // The Role Selector sits on the left only on tall screens (RoleSelector, UI.tsx).
    const tall = !useIsCompact();
    // One map unit to the pixel, the projection scaled so the whole US fits the frame.
    const fit = useMemo(() => fitUsMap(frameSize.width, frameSize.height), [frameSize.width, frameSize.height]);
    // Kept stable so hover re-renders do not rebuild the projection and every state's path.
    const projectionConfig = useMemo(() => ({ scale: fit.scale }), [fit.scale]);

    const defaultCenter: [number, number] = [US_MAP_CENTER[0], US_MAP_CENTER[1]];
    const panMoved =
        Math.hypot(position.coordinates[0] - defaultCenter[0], position.coordinates[1] - defaultCenter[1]) > 0.35;
    const isDefault = position.zoom === 1 && !panMoved;

    // BLS publishes no state data for the selected job(s): say so, not a blank map.
    if (noData && failed.length === 0) return <NoStateDataNote roles={activeRoles} />;

    return (
        <div
            className="w-full h-full bg-map-ground relative overflow-hidden"
            onPointerDown={handleMapBackgroundPointerDown}
        >
            {/* Reset view — small, conditional, only appears when zoomed/panned */}
            {!isDefault && (
                <div className="absolute top-[calc(var(--header-h,4rem)+4.25rem)] tall:top-[calc(var(--header-h,4rem)+1rem)] [@media(max-height:480px)]:!top-[calc(var(--header-h,3rem)+0.5rem)] right-[calc(1rem+var(--safe-right))] tall:right-[calc(1.5rem+var(--safe-right))] z-50">
                    <button
                        type="button"
                        onClick={() => setPosition({ coordinates: defaultCenter, zoom: 1 })}
                        className="glass-control inline-flex items-center gap-2 px-3.5"
                    >
                        <IconRotateCcw size={14} aria-hidden />
                        Reset view
                    </button>
                </div>
            )}

            {/* Legend. Hidden below md, matching Legend.tsx's own precedent for
                the 3D view: at 390px there's no room left in the bottom band
                once the Sources/Methodology button (visible in every view,
                UI.tsx) is accounted for, and colour/circle size are already
                explained in the Methodology modal that button opens.
                Offset by MAP_SIDEBAR.CLEARANCE_PX so RoleSelector's desktop
                sidebar (only ever rendered at the same md+ widths this is
                visible at) doesn't cover it — confirmed live it always has,
                on every desktop width, until now. */}
            <div
                className="hidden tall:flex absolute bottom-[calc(5.75rem+var(--safe-bottom))] z-10 flex-col gap-2"
                style={{ left: MAP_SIDEBAR.CLEARANCE_PX }}
            >
                <p className="text-xs text-ink-secondary font-semibold">Employment volume</p>
                <div className="flex items-center gap-2 text-xs text-ink-muted">
                    <span>Low</span>
                    <div className="w-28 h-2.5 rounded-full bg-linear-to-r from-map-low to-map-high" aria-hidden="true" />
                    <span>High</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-sm bg-map-no-data" aria-hidden="true" />
                    <span className="text-xs text-ink-muted">No data from BLS</span>
                </div>
                <p className="text-xs text-ink-muted mt-1">
                    Circle labels: top {MARKER_CAP} states
                </p>
            </div>

            {/* A field's BLS state rows are still on their way (or failed). */}
            {(pending || failed.length > 0) && <StateDataStatus loading={pending && loading} failed={failed} />}

            {/* Source attribution — decorative, and redundant with the
                interactive Sources button (UI.tsx) which the legend above
                also defers to; hidden on mobile for the same reason. */}
            <div className="hidden tall:block absolute bottom-6 right-6 z-10 text-xs text-ink-muted">
                BLS OEWS May 2025
            </div>

            {/* Composable US Map, fitted inside the free area: below the dock, right of the
                Role Selector on desktops, above the legend and the source line (iteration 2;
                it used to fill the screen, so California sat under the Role Selector). The
                svg draws past its box when zoomed or panned. */}
            <div
                ref={setFrame}
                data-map-frame
                className="absolute left-3 right-3 top-[calc(var(--header-h,4rem)+4.5rem)] bottom-[calc(1rem+var(--safe-bottom))] [@media(max-height:480px)]:!top-[calc(var(--header-h,3rem)+0.5rem)] [@media(max-height:480px)]:!right-40 tall:right-6 tall:top-[calc(var(--header-h,4rem)+1rem)] tall:bottom-[calc(12rem+var(--safe-bottom))]"
                style={tall ? { left: MAP_SIDEBAR.CLEARANCE_PX } : undefined}
            >
            {/* Keyed on the frame's size: react-simple-maps centres its view only when the
                centre or zoom changes, so a new size needs a fresh map to stay centred. */}
            {measured && (
            <ComposableMap
                key={`${measured.width}x${measured.height}`}
                projection="geoAlbersUsa"
                width={frameSize.width}
                height={frameSize.height}
                projectionConfig={projectionConfig}
                style={{ width: '100%', height: '100%', overflow: 'visible' }}
            >
                <ZoomableGroup
                    zoom={position.zoom}
                    center={position.coordinates}
                    onMoveEnd={handleMoveEnd}
                    minZoom={0.8}
                    maxZoom={10}
                >
                    <CircleHitAreas markers={regionMarkers} circleUnit={fit.unit} handlers={stateHandlers} />
                    <Geographies geography={GEO_URL}>
                        {({ geographies }) =>
                            geographies.map((geo) => {
                                const stateName: string = geo.properties.name;
                                const data = stateData[stateName];
                                // Grey only once every selected job's rows are in: while a
                                // field is still loading, "no data yet" is not "no data".
                                const fill = data ? fillScale(data.totalEmployment) : pending ? color.map.low : NO_DATA_FILL;

                                return (
                                    <Geography
                                        key={geo.rsmKey}
                                        geography={geo}
                                        fill={fill}
                                        stroke={color.map.edge}
                                        strokeWidth={0.6}
                                        style={{
                                            default: { outline: 'none', transition: 'fill 150ms' },
                                            hover: { fill: color.map.hover, outline: 'none', cursor: 'pointer' },
                                            pressed: { outline: 'none' },
                                        }}
                                        {...stateHandlers(stateName)}
                                    />
                                );
                            })
                        }
                    </Geographies>

                    {/* Circle markers for top MARKER_CAP states. They take no pointer (CircleHitAreas). */}
                    {regionMarkers.map(([name, data]) => (
                        <Marker key={name} coordinates={data.coordinates}>
                            <circle
                                r={circleRadius(data.totalEmployment) * fit.unit}
                                fill={color.map.marker}
                                stroke={color.map.markerEdge}
                                strokeWidth={0.8}
                                pointerEvents="none"
                            />
                        </Marker>
                    ))}
                    {/* Labels last, so a circle never covers one; only those that fit are drawn. */}
                    <StateLabels markers={regionMarkers} zoom={position.zoom} center={position.coordinates} frame={frameSize} circleUnit={fit.unit} />
                </ZoomableGroup>
            </ComposableMap>
            )}
            </div>

            {/* Hover card: kit Warm Tooltip beside the pointer (MapHoverCard), the same content as before. */}
            {lastTooltip.current && (
                <Suspense fallback={null}>
                    <MapHoverCard
                        open={!!tooltip}
                        x={lastTooltip.current.x}
                        y={lastTooltip.current.y}
                        itemKey={lastTooltip.current.name}
                    >
                        <StateCard name={lastTooltip.current.name} data={stateData[lastTooltip.current.name]} pending={pending} />
                    </MapHoverCard>
                </Suspense>
            )}
        </div>
    );
};

/** Jobs the state card lists. It takes no pointer, so it cannot scroll: the rest are a count. */
const CARD_ROWS = 4;

/** What the hover card says about one state (the Warm Tooltip draws the box). */
function StateCard({ name, data, pending }: { name: string; data: StateAggregate | undefined; pending: boolean }) {
    return (
        <div className="w-60 whitespace-normal text-left font-normal leading-normal py-1" data-testid="state-card">
            <div className="flex justify-between items-baseline border-b border-white/[0.06] pb-2 mb-2">
                <span className="text-white text-xs font-bold truncate">{name}</span>
                {data ? (
                    <span className="text-cyan-400 text-xs font-mono ml-2 shrink-0">
                        {data.totalEmployment.toLocaleString()}
                    </span>
                ) : (
                    <span className="text-gray-400 text-xs ml-2 shrink-0">no data</span>
                )}
            </div>

            {data ? (
                <div className="space-y-2">
                    <TooltipRows bySoc={data.bySoc} />
                    {data.bySoc.length > CARD_ROWS && (
                        <p className="text-xs text-gray-400" data-testid="state-card-more">
                            +{(data.bySoc.length - CARD_ROWS).toLocaleString()} more {data.bySoc.length - CARD_ROWS === 1 ? 'job' : 'jobs'}
                        </p>
                    )}
                    <p className="text-xs text-gray-400 border-t border-white/[0.04] pt-1.5 mt-1.5">
                        BLS OEWS May 2025 · TOT_EMP by SOC
                    </p>
                </div>
            ) : (
                <p className="text-xs text-gray-400 italic">
                    {pending ? 'Loading BLS state data…' : 'No data from BLS for the selected roles in this state.'}
                </p>
            )}
        </div>
    );
}

/**
 * The tooltip's per-occupation rows, the state's largest jobs. Memoised on its
 * bySoc list, so following the cursor (which only moves the box) does not re-render them.
 */
const TooltipRows = React.memo(function TooltipRows({ bySoc }: { bySoc: StateAggregate['bySoc'] }) {
    return (
        <>
            {bySoc.slice(0, CARD_ROWS).map((entry) => (
                <div key={entry.soc} className="space-y-0.5">
                    <div className="flex justify-between items-baseline">
                        <span className="text-xs text-gray-300 truncate max-w-[140px]">
                            {entry.titles.length > 1
                                ? `${entry.titles[0]} +${entry.titles.length - 1}`
                                : entry.titles[0]}
                        </span>
                        <span className="text-xs text-gray-400 font-mono ml-2 shrink-0">
                            {entry.employment.toLocaleString()}
                        </span>
                    </div>
                    <div className="flex items-center gap-2 pl-0.5">
                        <span className="text-xs text-gray-400 font-mono">{entry.soc}</span>
                        {entry.lq !== null && entry.lq > 0 && (
                            <span
                                className={`text-xs font-mono ${
                                    entry.lq >= 1.5
                                        ? 'text-cyan-500'
                                        : entry.lq >= 1.0
                                        ? 'text-gray-400'
                                        : 'text-gray-400'
                                }`}
                                title="BLS Location Quotient: ratio of this occupation's share of state employment to its national share. >1 = concentration above national average."
                            >
                                LQ {entry.lq.toFixed(2)}
                            </span>
                        )}
                    </div>
                </div>
            ))}
        </>
    );
});

/** Small status line while a field's state rows load, or if they could not. */
function StateDataStatus({ loading, failed }: { loading: boolean; failed: string[] }) {
    const retry = () => {
        useWorldStore.setState((s) => {
            const errors = { ...s.stateMapErrors };
            for (const code of failed) delete errors[code];
            return { stateMapErrors: errors };
        });
    };
    return (
        <div className="absolute left-1/2 -translate-x-1/2 bottom-[calc(6rem+var(--safe-bottom))] md:bottom-[calc(1.5rem+var(--safe-bottom))] z-20" role="status" data-testid="state-data-status">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-900/90 border border-white/[0.08] text-xs text-gray-400 shadow-lg">
                {failed.length > 0 ? (
                    <>
                        <span>Could not load some BLS state data.</span>
                        <button type="button" onClick={retry} className="text-cyan-400 hover:text-cyan-300 font-semibold">Retry</button>
                    </>
                ) : (
                    <span>{loading ? 'Loading BLS state data…' : 'Loading…'}</span>
                )}
            </div>
        </div>
    );
}

/**
 * Shown instead of the map when every selected job is one BLS publishes no
 * state data for (5 of the 830, docs/state-map.md): a clear message, not a
 * blank map.
 */
function NoStateDataNote({ roles }: { roles: MapRole[] }) {
    const clearAllRoles = useStore((s) => s.clearAllRoles);
    const one = roles.length === 1;
    const names = roles.map((r) => r.title).join(', ');
    return (
        <div className="absolute inset-0 flex items-center justify-center p-5" style={{ background: 'radial-gradient(circle at 50% 0%, var(--color-ground-inner) 0%, var(--color-ground) 70%)' }} data-testid="no-state-data">
            <div className="max-w-md w-full bg-gray-900/80 backdrop-blur-xl border border-cyan-400/25 rounded-2xl p-5 md:p-6 shadow-lg" role="status">
                <div className="flex items-center gap-2 mb-2">
                    <IconInfo size={16} className="text-cyan-400" />
                    <h2 className="text-white font-semibold">BLS publishes no state data for {one ? 'this job' : 'these jobs'}</h2>
                </div>
                <p className="text-sm text-gray-300 leading-relaxed">
                    {names}: the BLS state file (OEWS May 2025) gives no employment for {one ? 'it' : 'them'} in any state, so there is nothing to draw. The national figures are on {one ? 'its' : 'each'} role page.
                </p>
                <div className="flex flex-wrap gap-2 mt-4">
                    <button
                        type="button"
                        onClick={clearAllRoles}
                        className="glass-control glass-primary px-4"
                    >
                        Show all roles
                    </button>
                </div>
            </div>
        </div>
    );
}
