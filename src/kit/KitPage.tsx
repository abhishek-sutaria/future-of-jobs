/**
 * Revamp kit review page (Step 1). Open the app with ?kit=1; nothing links
 * here. main.tsx loads this file lazily, so it is its own chunk and adds
 * nothing to the main bundle.
 *
 * Every component from src/components/kit is shown in FOJ tokens on the navy
 * ground, with its hover, focus and disabled states. Labels are the app's own
 * ("3D", "Map", "Tasks", "Career Paths", "AI Exposure" ...). Numbers that are
 * not real app data are marked "sample". The 830 / 783 counts come from the
 * live SCORE_COUNTS.
 */
import { useState, type ReactNode } from 'react';
import { LazyMotion, domAnimation } from 'motion/react';
import { color, duration, ease, font, radius, space, type } from '../design/tokens';
import { PATH_GROUP_LABEL } from '../utils/mapPaths';
import { SCORE_COUNTS } from '../utils/blsScores';
import GlassSurface from '../components/kit/GlassSurface';
import CountUp from '../components/kit/CountUp';
import WarmTooltip, { WarmTooltipGroup } from '../components/kit/WarmTooltip';
import { Button } from '../components/kit/Button';
import { ButtonGroup, ButtonGroupItem } from '../components/kit/ButtonGroup';
import { LinkButton } from '../components/kit/LinkButton';
import { Chip } from '../components/kit/Chip';
import { SegmentedControl, SegmentedControlItem } from '../components/kit/SegmentedControl';
import { PillTab, PillTabList, Tab, TabList, TabPanel, Tabs } from '../components/kit/Tabs';
import { Checkbox } from '../components/kit/Checkbox';
import { SearchField } from '../components/kit/SearchField';
import { StatCards, type Stat } from '../components/kit/StatCards';
import { RiArrowRightSLine, RiGroupLine, RiInformationFill, RiSearchLine } from '../components/kit/support/icons';

/** The legend's own words for the three thirds and the unscored slate (Legend.tsx). */
const EXPOSURE_LABELS = {
    low: 'Safe / Human-Centric',
    mid: 'Hybrid / Augmented',
    high: 'High AI Exposure',
    unscored: 'Not scored',
} as const;

/** Header.tsx view switcher: label and title. */
const VIEWS = [
    { id: 'globe', label: '3D', title: '3D landscape of jobs' },
    { id: 'map', label: 'Map', title: '2D US map by state' },
    { id: 'tasks', label: 'Tasks', title: 'Every role split into its tasks' },
] as const;

const SAMPLE = 'sample';

/** Role-panel tiles with sample values (the labels are the panel's). */
const SAMPLE_STATS: Stat[] = [
    { icon: RiInformationFill, label: 'AI Exposure', value: '48%', delta: SAMPLE, deltaColor: 'neutral' },
    { icon: RiGroupLine, label: 'Human Criticality', value: '62%', delta: SAMPLE, deltaColor: 'neutral' },
    { icon: RiArrowRightSLine, label: 'Growth Outlook', value: '+4%', delta: SAMPLE, deltaColor: 'neutral' },
    { icon: RiGroupLine, label: 'Human Resilience', value: '71%', delta: SAMPLE, deltaColor: 'neutral' },
];

const FOOTER_STATS: Stat[] = [
    {
        ...SAMPLE_STATS[0],
        caption: SAMPLE,
        // JobDetailPanel.tsx, under the Human Resilience tile.
        hint: 'AI Exposure and Human Criticality are rated separately, on the role and on each task, so they are not meant to add up to 100%.',
    },
    { ...SAMPLE_STATS[1], caption: SAMPLE },
];

function Section({ id, title, note, children }: { id: string; title: string; note?: string; children: ReactNode }) {
    return (
        <section data-kit={id} aria-labelledby={`kit-${id}`} className="flex flex-col gap-4 border-t border-glass-edge pt-8">
            <div className="flex flex-col gap-1">
                <h2 id={`kit-${id}`} className="font-heading text-foj-title text-ink">{title}</h2>
                {note && <p className="font-body text-foj-body text-ink-muted">{note}</p>}
            </div>
            {children}
        </section>
    );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="flex flex-col gap-2">
            <span className="font-body text-foj-micro uppercase text-ink-muted">{label}</span>
            <div className="flex flex-wrap items-center gap-3">{children}</div>
        </div>
    );
}

function Swatch({ name, value, label }: { name: string; value: string; label?: string }) {
    return (
        <div className="flex w-36 flex-col gap-1.5">
            <span
                aria-hidden
                className="h-12 w-full rounded-control border border-glass-edge"
                style={{ background: value }}
            />
            <span className="font-body text-foj-micro text-ink">{label ?? name}</span>
            <code className="font-body text-foj-micro normal-case tracking-normal text-ink-muted">{value}</code>
        </div>
    );
}

export default function KitPage() {
    const [view, setView] = useState<string>('globe');
    const [tool, setTool] = useState('career');
    const [pill, setPill] = useState('ai');
    const [query, setQuery] = useState('');

    return (
        <LazyMotion features={domAnimation} strict>
            <div
                data-testid="kit-page"
                className="h-dvh overflow-y-auto bg-ground font-body text-ink [color-scheme:dark]"
            >
                <main className="mx-auto flex max-w-5xl flex-col gap-10 px-4 py-8 sm:px-8">
                    <header className="flex flex-col gap-2">
                        <p className="text-foj-label uppercase text-accent-ink">Revamp kit · Step 1 · not linked from the app</p>
                        <h1 className="font-heading text-foj-display text-ink">AI &amp; Future of Work</h1>
                        <p className="max-w-2xl text-foj-body text-ink-secondary">
                            Tokens and the 13 copied components, restyled to the tokens. Hover any control, or press Tab to see focus.
                            Numbers marked “{SAMPLE}” are not app data.
                        </p>
                    </header>

                    {/* ── Tokens ─────────────────────────────────────────── */}
                    <Section id="tokens" title="Tokens" note="src/design/tokens.ts, mirrored as CSS variables in index.css.">
                        <Row label="AI Exposure (config/theme.ts, unchanged)">
                            <Swatch name="exposure-low" value={color.exposure.low} label={EXPOSURE_LABELS.low} />
                            <Swatch name="exposure-mid" value={color.exposure.mid} label={EXPOSURE_LABELS.mid} />
                            <Swatch name="exposure-high" value={color.exposure.high} label={EXPOSURE_LABELS.high} />
                            <Swatch name="exposure-unscored" value={color.exposure.unscored} label={EXPOSURE_LABELS.unscored} />
                        </Row>
                        <Row label="Career Paths (utils/mapPaths.ts, unchanged)">
                            <Swatch name="path-up" value={color.path.up} label={PATH_GROUP_LABEL.up} />
                            <Swatch name="path-same" value={color.path.same} label={PATH_GROUP_LABEL.same} />
                            <Swatch name="path-down" value={color.path.down} label={PATH_GROUP_LABEL.down} />
                            <Swatch name="path-none" value={color.path.none} label={PATH_GROUP_LABEL.none} />
                        </Row>
                        <Row label="Ground, surfaces and glass">
                            <Swatch name="ground" value={color.ground.deep} />
                            <Swatch name="ground-base" value={color.ground.base} />
                            <Swatch name="surface-raised" value={color.surface.raised} />
                            <Swatch name="glass-fill" value={color.glass.fill} />
                            <Swatch name="glass-edge" value={color.glass.edge} />
                        </Row>
                        <Row label="Ink and the one accent">
                            <Swatch name="ink" value={color.ink.primary} />
                            <Swatch name="ink-secondary" value={color.ink.secondary} />
                            <Swatch name="ink-muted" value={color.ink.muted} />
                            <Swatch name="accent" value={color.accent.base} />
                            <Swatch name="accent-ink" value={color.accent.ink} />
                        </Row>
                        <Row label={`Type: headings ${font.heading.split(',')[0]}, body ${font.body.split(',')[0]}`}>
                            <div className="flex flex-col gap-2">
                                <span className="font-heading text-foj-display">Career Paths</span>
                                <span className="font-heading text-foj-headline">Inside each job</span>
                                <span className="font-heading text-foj-title">AI Exposure</span>
                                <span className="text-foj-body text-ink-secondary">
                                    AI Exposure and Human Criticality are rated separately, on the role and on each task.
                                </span>
                                <span className="text-foj-label uppercase text-ink-muted">Growth Outlook</span>
                                <span className="text-foj-micro uppercase text-ink-muted">Human Resilience</span>
                            </div>
                            <ul className="text-foj-micro normal-case tracking-normal text-ink-muted">
                                {Object.entries(type).map(([name, s]) => (
                                    <li key={name}>{name}: {s.size} / {s.lineHeight} / {s.weight}</li>
                                ))}
                            </ul>
                        </Row>
                        <Row label="Radii, spacing, motion">
                            {Object.entries(radius).filter(([n]) => n !== 'pill').map(([name, r]) => (
                                <span key={name} className="flex size-14 items-center justify-center border border-glass-edge-strong bg-surface-tint text-foj-micro text-ink-muted" style={{ borderRadius: r }}>
                                    {name}
                                </span>
                            ))}
                            <span className="text-foj-micro normal-case tracking-normal text-ink-muted">
                                space {Object.values(space).join(' · ')} · duration {Object.values(duration).join(' / ')} ms · ease {ease.css}
                            </span>
                        </Row>
                    </Section>

                    {/* ── Glass Surface ──────────────────────────────────── */}
                    <Section id="glass-surface" title="Glass Surface" note="React Bits. Floating over a stand-in for the landscape (the three AI Exposure colours).">
                        <div className="relative flex min-h-56 items-center justify-center overflow-hidden rounded-panel bg-ground-base p-6">
                            <div aria-hidden className="absolute inset-0">
                                <span className="absolute left-[12%] top-[20%] size-28 rounded-full blur-2xl" style={{ background: color.exposure.low }} />
                                <span className="absolute left-[42%] top-[45%] size-32 rounded-full blur-2xl" style={{ background: color.exposure.mid }} />
                                <span className="absolute right-[10%] top-[10%] size-28 rounded-full blur-2xl" style={{ background: color.exposure.high }} />
                            </div>
                            <GlassSurface width={300} height={120} borderRadius={16} className="relative">
                                <div className="flex w-full flex-col items-end gap-1 px-4 text-right">
                                    <span className="text-foj-micro uppercase text-ink-muted">AI Exposure</span>
                                    <span className="text-foj-label" style={{ color: color.exposure.low }}>{EXPOSURE_LABELS.low}</span>
                                    <span className="text-foj-label" style={{ color: color.exposure.mid }}>{EXPOSURE_LABELS.mid}</span>
                                    <span className="text-foj-label" style={{ color: color.exposure.high }}>{EXPOSURE_LABELS.high}</span>
                                </div>
                            </GlassSurface>
                        </div>
                    </Section>

                    {/* ── Typography ─────────────────────────────────────── */}
                    <Section id="typography" title="Typography" note="BoardUI type ramp (text-* utilities). Family: Inter, or Outfit with font-heading.">
                        <div className="flex flex-col gap-2">
                            <span className="font-heading text-display-4-semibold text-text-primary">Career Paths</span>
                            <span className="font-heading text-title-1-semibold text-text-primary">AI Exposure</span>
                            <span className="text-headline-medium text-text-primary">Human Criticality</span>
                            <span className="text-body-regular text-text-secondary">Every role split into its tasks</span>
                            <span className="text-caption-1-medium text-text-tertiary">2D US map by state</span>
                        </div>
                    </Section>

                    {/* ── Button ─────────────────────────────────────────── */}
                    <Section id="button" title="Button" note="BoardUI. Primary is the single cyan action; danger is neutral (red means AI Exposure).">
                        <Row label="Variants">
                            <Button>Career Paths</Button>
                            <Button variant="secondary">My Skills</Button>
                            <Button variant="ghost">Reset view</Button>
                            <Button variant="secondary" trailingIcon={RiArrowRightSLine}>Startup Ideas</Button>
                            <Button variant="secondary" iconOnly leadingIcon={RiSearchLine} aria-label="Search 830 jobs..." />
                        </Row>
                        <Row label="Disabled">
                            <Button disabled>Career Paths</Button>
                            <Button variant="secondary" disabled>My Skills</Button>
                            <Button variant="ghost" disabled>Reset view</Button>
                        </Row>
                        <Row label="Sizes">
                            <Button size="medium">Career Paths</Button>
                            <Button size="small">Career Paths</Button>
                            <Button size="xs">Career Paths</Button>
                        </Row>
                    </Section>

                    {/* ── Segmented Control ──────────────────────────────── */}
                    <Section id="segmented-control" title="Segmented Control" note="BoardUI on React Aria. Arrow keys move, Space selects.">
                        <Row label="3D / Map / Tasks">
                            <SegmentedControl
                                aria-label="View"
                                selectedKeys={[view]}
                                onSelectionChange={(keys) => { const k = [...keys][0]; if (k) setView(String(k)); }}
                            >
                                {VIEWS.map((v) => <SegmentedControlItem key={v.id} id={v.id}>{v.label}</SegmentedControlItem>)}
                            </SegmentedControl>
                            <SegmentedControl aria-label="View (disabled)" isDisabled defaultSelectedKeys={['map']}>
                                {VIEWS.map((v) => <SegmentedControlItem key={v.id} id={v.id}>{v.label}</SegmentedControlItem>)}
                            </SegmentedControl>
                        </Row>
                    </Section>

                    {/* ── Button Group ───────────────────────────────────── */}
                    <Section id="button-group" title="Button Group" note="BoardUI. The selected item reads like its hover state (aria-pressed).">
                        <Row label="Tools">
                            <div className="max-w-full overflow-x-auto">
                            <ButtonGroup aria-label="Tools">
                                <ButtonGroupItem selected={tool === 'skills'} onClick={() => setTool('skills')}>My Skills</ButtonGroupItem>
                                <ButtonGroupItem selected={tool === 'ideas'} onClick={() => setTool('ideas')}>Startup Ideas</ButtonGroupItem>
                                <ButtonGroupItem selected={tool === 'career'} onClick={() => setTool('career')}>Career Paths</ButtonGroupItem>
                                <ButtonGroupItem disabled>Tasks</ButtonGroupItem>
                            </ButtonGroup>
                            </div>
                        </Row>
                    </Section>

                    {/* ── Chip ───────────────────────────────────────────── */}
                    <Section id="chip" title="Chip" note="BoardUI. lime / yellow / rose are the three AI Exposure colours and are used for nothing else.">
                        <Row label="AI Exposure">
                            <Chip color="lime">{EXPOSURE_LABELS.low}</Chip>
                            <Chip color="yellow">{EXPOSURE_LABELS.mid}</Chip>
                            <Chip color="rose">{EXPOSURE_LABELS.high}</Chip>
                            <Chip color="neutral">{EXPOSURE_LABELS.unscored}</Chip>
                        </Row>
                        <Row label="Other emphasis">
                            <Chip color="cyan" variant="subtle">Career Paths</Chip>
                            <Chip color="soft" variant="caption">{PATH_GROUP_LABEL.up}</Chip>
                            <Chip color="gray" variant="caption">{SAMPLE}</Chip>
                        </Row>
                    </Section>

                    {/* ── Tabs ───────────────────────────────────────────── */}
                    <Section id="tabs" title="Tabs" note="BoardUI on React Aria (underline tabs), plus its pill tabs.">
                        {/* Four nowrap tabs are wider than a phone: the row scrolls sideways there. */}
                        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                        <Tabs defaultSelectedKey="ai" className="min-w-max sm:min-w-0">
                            <TabList aria-label="Role scores">
                                <Tab id="ai">AI Exposure</Tab>
                                <Tab id="human">Human Criticality</Tab>
                                <Tab id="growth" count={SAMPLE}>Growth Outlook</Tab>
                                <Tab id="resilience" isDisabled>Human Resilience</Tab>
                            </TabList>
                            <TabPanel id="ai" className="text-body-regular text-text-secondary">AI Exposure panel ({SAMPLE} content).</TabPanel>
                            <TabPanel id="human" className="text-body-regular text-text-secondary">Human Criticality panel ({SAMPLE} content).</TabPanel>
                            <TabPanel id="growth" className="text-body-regular text-text-secondary">Growth Outlook panel ({SAMPLE} content).</TabPanel>
                            <TabPanel id="resilience" className="text-body-regular text-text-secondary">Human Resilience panel.</TabPanel>
                        </Tabs>
                        </div>
                        <Row label="Pill tabs">
                            <PillTabList aria-label="Pill tabs">
                                <PillTab isSelected={pill === 'ai'} onSelect={() => setPill('ai')}>AI Exposure</PillTab>
                                <PillTab isSelected={pill === 'paths'} onSelect={() => setPill('paths')}>Career Paths</PillTab>
                            </PillTabList>
                        </Row>
                    </Section>

                    {/* ── Stat Cards ─────────────────────────────────────── */}
                    <Section id="stat-cards" title="Stat Cards" note="BoardUI block. Labels are the role panel's; every value is a sample.">
                        <StatCards variant="plain" stats={SAMPLE_STATS} columns={4} />
                        <StatCards variant="footer" stats={FOOTER_STATS} columns={2} />
                    </Section>

                    {/* ── Link Button ────────────────────────────────────── */}
                    <Section id="link-button" title="Link Button" note="BoardUI. Text-weight actions.">
                        <Row label="Variants">
                            <LinkButton onClick={() => {}}>Sources</LinkButton>
                            <LinkButton variant="secondary" onClick={() => {}}>Reset view</LinkButton>
                            <LinkButton trailingIcon={RiArrowRightSLine} onClick={() => {}}>Career Paths</LinkButton>
                            <LinkButton disabled>Sources</LinkButton>
                        </Row>
                    </Section>

                    {/* ── Search Field ───────────────────────────────────── */}
                    <Section id="search-field" title="Search Field" note="BoardUI on React Aria. Type to see the clear button.">
                        <div className="grid gap-4 sm:grid-cols-3">
                            <SearchField placeholder="Search 830 jobs..." value={query} onChange={setQuery} />
                            <SearchField placeholder="Search roles..." isLoading aria-label="Search roles (loading)" />
                            <SearchField placeholder="Search 830 jobs..." isDisabled aria-label="Search 830 jobs (disabled)" />
                        </div>
                    </Section>

                    {/* ── Checkbox ───────────────────────────────────────── */}
                    <Section id="checkbox" title="Checkbox" note="BoardUI on React Aria. The AI Exposure filter's three bands.">
                        <Row label="AI Exposure">
                            <Checkbox defaultSelected>{EXPOSURE_LABELS.low}</Checkbox>
                            <Checkbox>{EXPOSURE_LABELS.mid}</Checkbox>
                            <Checkbox isIndeterminate>{EXPOSURE_LABELS.high}</Checkbox>
                            <Checkbox isDisabled>{EXPOSURE_LABELS.unscored}</Checkbox>
                        </Row>
                    </Section>

                    {/* ── Warm Tooltip ───────────────────────────────────── */}
                    <Section id="warm-tooltip" title="Warm Tooltip" note="React Bits. Hover or focus one; the next opens at once while the group is warm.">
                        <WarmTooltipGroup>
                            <div className="flex flex-wrap gap-3">
                                {VIEWS.map((v) => (
                                    <WarmTooltip key={v.id} content={v.title}>
                                        <Button variant="secondary">{v.label}</Button>
                                    </WarmTooltip>
                                ))}
                            </div>
                        </WarmTooltipGroup>
                    </Section>

                    {/* ── Count Up ───────────────────────────────────────── */}
                    <Section id="count-up" title="Count Up" note="React Bits. Real counts from SCORE_COUNTS (the legend's numbers).">
                        <div className="flex flex-wrap gap-8">
                            <div className="flex flex-col">
                                <CountUp to={SCORE_COUNTS.scored} separator="," className="font-heading text-foj-display text-accent-ink" />
                                <span className="text-foj-label uppercase text-ink-muted">Scored</span>
                            </div>
                            <div className="flex flex-col">
                                <CountUp to={SCORE_COUNTS.total} separator="," mode="roll" className="font-heading text-foj-display text-ink" />
                                <span className="text-foj-label uppercase text-ink-muted">Jobs</span>
                            </div>
                        </div>
                    </Section>
                </main>
            </div>
        </LazyMotion>
    );
}
