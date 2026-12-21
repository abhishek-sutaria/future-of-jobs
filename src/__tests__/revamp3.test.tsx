// @vitest-environment jsdom
/**
 * Revamp Step 3: the role panel, its AI answers and the windows. The same
 * cards, values, controls and order as before; Agent Thinking while an answer
 * is pending; Fade Content for answers that arrive whole and Streaming Response
 * only for the one line that really streams; course Link Buttons only for
 * checked direct links; File Upload feeding the same résumé checks; and the
 * Center Morph window's focus trap, Escape and focus return.
 */
import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { useStore } from '../store';
import { roleScaleFor } from '../utils/allRoleScale';
import { rankScopeText } from '../utils/roleScale';
import { meanPercent, percentOf } from '../utils/scoreRounding';
import { blsRoleJob } from '../utils/blsRoleJob';
import { blsScoreFor, loadAllBlsScores } from '../utils/blsScores';
import { loadContinentFile, type OccupationEntry } from '../utils/occupationIndex';
import { formatCount, formatGrowth } from '../utils/roleFormat';
import { loadKit } from '../components/kitChunk';
import { JobDetailPanel } from '../components/JobDetailPanel';
import { OccupationBody } from '../components/OccupationPanel';
import { Modal } from '../components/ui/Modal';
import { CourseLinkButton } from '../components/CourseLinkButton';
import { RoadmapReport } from '../components/reports/RoadmapReport';
import { SkillsModal } from '../components/SkillsModal';
import { toast } from '../components/ui/Toast';
import type { Job } from '../types';
import type { RoadmapResult } from '../utils/analysis';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;

async function mount(node: React.ReactNode) {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => { root!.render(node); });
    await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
}

/** Lets rAF callbacks and timers scheduled by the components run. */
async function settle(ms = 30) {
    await act(async () => { await new Promise((r) => setTimeout(r, ms)); });
}

/** jsdom has no matchMedia: answer every query with `matches`. */
function stubMedia(matches: (q: string) => boolean) {
    window.matchMedia = ((query: string) => ({
        matches: matches(query), media: query, onchange: null,
        addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
}

afterEach(async () => {
    stubMedia(() => false);
    if (root) await act(async () => { root!.unmount(); });
    root = null;
    host?.remove();
    host = null;
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

const panel = (job: Job, occupation: OccupationEntry | null, over: Partial<React.ComponentProps<typeof JobDetailPanel>> = {}) => (
    <JobDetailPanel
        job={job}
        occupation={occupation}
        analysisResult={null}
        analysisLoading={false}
        analysisError={null}
        missingApiKey={false}
        onClose={() => {}}
        onSetAnalysisResult={() => {}}
        onSetAnalysisLoading={() => {}}
        onShowMethodology={() => {}}
        {...over}
    />
);

const $ = (sel: string) => document.querySelector(sel);
const text = (sel: string) => $(sel)?.textContent ?? null;

let kelley: Job;
let scored: { job: Job; occupation: OccupationEntry };
let unscored: OccupationEntry;

beforeAll(async () => {
    // jsdom has no matchMedia; gsap (in the kit chunk) and Agent Thinking ask it.
    stubMedia(() => false);
    await loadAllBlsScores();
    const jobs = useStore.getState().jobs;
    const scale = roleScaleFor(jobs);
    kelley = jobs[0];
    const field = await loadContinentFile('13');
    const occs = Object.values(field.occupations);
    const scoredOcc = occs.find((o) => blsScoreFor(o.soc))!;
    scored = { job: blsRoleJob(scoredOcc, blsScoreFor(scoredOcc.soc)!, scale), occupation: scoredOcc };
    unscored = occs.find((o) => !blsScoreFor(o.soc) && o.tasks.length === 0 && o.ep)!;
});

/** The four cards as the panel computed them before the revamp (same formulas). */
function expectedCards(job: Job) {
    const scale = roleScaleFor(useStore.getState().jobs);
    const g = job.projectedGrowth;
    return {
        risk: `${percentOf(job.automationCostIndex)}%`,
        human: `${meanPercent(job.tasks.map((t) => t.humanCriticalityScore))}%`,
        growth: `Growth Outlook ${g > 0 ? '+' : ''}${g}%, BLS outlook 2025–35`,
        resilience: job.humanResilienceLabel,
        rank: `Rank ${rankScopeText(scale)}`,
    };
}

function readCards() {
    return {
        risk: text('[data-testid="risk-value"]'),
        human: text('[data-testid="human-value"]'),
        growth: document.querySelector('[aria-label^="Growth Outlook"]')?.getAttribute('aria-label') ?? null,
        resilience: text('[data-testid="resilience-label"]'),
        rank: text('[data-testid="rank-scope"]'),
    };
}

describe('the four cards: same values and labels for a Kelley, a scored BLS and an unscored role', () => {
    for (const withKit of [false, true]) {
        it(`Kelley and scored BLS roles${withKit ? ', with the kit loaded (Count Up, reduced motion)' : ''}`, async () => {
            if (withKit) { await loadKit(); stubMedia((q) => q.includes('reduce')); }
            for (const [job, occ] of [[kelley, null], [scored.job, scored.occupation]] as const) {
                await mount(panel(job, occ));
                await settle(50);
                expect(readCards(), job.title).toEqual(expectedCards(job));
                for (const label of ['AI Exposure', 'Human Criticality', 'Growth Outlook', 'Human Resilience']) {
                    expect(document.body.textContent).toContain(label);
                }
                expect(document.body.textContent).toContain('Average need for human judgment');
                expect($('[aria-label="View methodology"]')).not.toBeNull();
                expect($('[data-testid="risk-gauge"]')).not.toBeNull();
                expect(!!$('[data-testid="kelley-label"]'), job.title).toBe(job === kelley);
                await act(async () => { root!.unmount(); });
                root = null;
                document.body.innerHTML = '';
            }
        });
    }

    it('an unscored role keeps its numbers-only tiles', async () => {
        await mount(<OccupationBody occupation={unscored} onClose={() => {}} />);
        expect(text('[data-testid="workers"]')).toBe(`${formatCount(unscored.ep!.employment2025)} workers`);
        expect(text('[data-testid="growth"]')).toBe(formatGrowth(unscored.ep!.percentChange));
        expect($('[data-testid="ai-soon"]')).not.toBeNull();
        expect($('[data-testid="risk-value"]')).toBeNull();
    });
});

describe('the phone drawer', () => {
    it('on a phone, with the kit loaded, the panel is the coss Drawer with the same cards and controls', async () => {
        await loadKit();
        stubMedia((q) => q.includes('max-width: 767px') || q.includes('reduce'));
        await mount(panel(kelley, null));
        await settle(50);
        const drawer = document.querySelector('[data-testid="panel-drawer"]')!;
        expect(drawer).not.toBeNull();
        expect(drawer.getAttribute('aria-label')).toBe(kelley.title);
        expect(readCards()).toEqual(expectedCards(kelley));
        expect(drawer.querySelector('[aria-label="Close panel"]')).not.toBeNull();
        expect(drawer.textContent).toContain('Scenario');
    });

    it('Escape with a window open over the drawer closes the window and keeps the drawer', async () => {
        await loadKit();
        stubMedia((q) => q.includes('max-width: 767px') || q.includes('reduce'));
        const onClose = vi.fn();
        const closeWindow = vi.fn();
        await mount(<>
            {panel(kelley, null, { onClose })}
            <Modal isOpen onClose={closeWindow} title="Methodology"><p>Body</p></Modal>
        </>);
        await settle(50);
        expect(document.querySelector('[data-testid="panel-drawer"]')).not.toBeNull();
        await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
        expect(closeWindow).toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();
    });
});

describe('controls and their order', () => {
    it('the header keeps Save role, Roadmap, Scenario and close, in that order (the panel has no tab strip)', async () => {
        await mount(panel(kelley, null));
        const header = $('h2')!.closest('.flex-none')!;
        const names = [...header.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') ?? b.textContent?.trim());
        const order = names.filter((n) => /Roadmap|Scenario|Close panel/.test(n ?? ''));
        expect(order).toEqual(['Roadmap', 'Scenario', 'Close panel']);
        expect(document.body.textContent).toMatch(/Career paths/i);
        expect([...document.querySelectorAll('button')].some((b) => /^(Defend|Build)$/.test(b.textContent?.trim() ?? ''))).toBe(true);
    });

    it('Escape closes the panel', async () => {
        const onClose = vi.fn();
        await mount(panel(kelley, null, { onClose }));
        await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
        expect(onClose).toHaveBeenCalled();
    });

    it('Escape with a window open over the panel (Methodology) closes the window and keeps the panel', async () => {
        await loadKit();
        const onClose = vi.fn();
        const closeWindow = vi.fn();
        const esc = () => act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); });
        await mount(<>
            {panel(kelley, null, { onClose })}
            <Modal isOpen onClose={closeWindow} title="Methodology"><p>Body</p></Modal>
        </>);
        await esc();
        expect(closeWindow).toHaveBeenCalled();
        expect(onClose).not.toHaveBeenCalled();
        // The window closed: the next Escape is the panel's again.
        await act(async () => { root!.render(panel(kelley, null, { onClose })); });
        await settle(400);
        await esc();
        expect(onClose).toHaveBeenCalled();
    });
});

describe('AI answers', () => {
    it('shows Agent Thinking with the old loading words while Analyze is pending', async () => {
        await mount(panel(kelley, null, { analysisLoading: true }));
        const status = [...document.querySelectorAll('[role="status"]')].find((n) => n.textContent?.includes('Asking Claude about this role…'));
        expect(status).toBeTruthy();
        expect(status!.querySelector('.bui-agent-thinking-label')).not.toBeNull();
    });

    it('an answer that arrives whole fades in once (Fade Content), never through Streaming Response', async () => {
        await loadKit();
        stubMedia((q) => q.includes('reduce'));
        await mount(panel(kelley, null, {
            analysisResult: { strategic_insight: 'Fixture insight.', tasks: [], likely_replacements: [], human_centric_traits: [] } as never,
        }));
        const fade = $('[data-testid="fade-content"]');
        expect(fade?.textContent).toContain('Fixture insight.');
        expect($('[data-testid="stream-line"]')).toBeNull();
    });

    it('Streaming Response is used only by the line that really streams (Startup Ideas progress)', () => {
        const users = ['components/JobDetailPanel.tsx', 'components/StartupIdeasModal.tsx', 'components/Modals/RoadmapModal.tsx',
            'components/Modals/ScenarioModal.tsx', 'components/UpskillModal.tsx', 'components/SkillsModal.tsx']
            .filter((f) => readFileSync(join(__dirname, '..', f), 'utf8').includes('StreamingResponse'));
        expect(users).toEqual(['components/StartupIdeasModal.tsx']);
        const src = readFileSync(join(__dirname, '../components/StartupIdeasModal.tsx'), 'utf8');
        // It is fed by the stream's own progress callback, not by a timer.
        expect(src).toMatch(/generateStartupCore\(resumeText, \(text\) => \{[\s\S]*setIdeasDrafted/);
        expect(src).toContain('<StreamLine text={`Drafted ${ideasDrafted} of 5 ideas…`} />');
    });
});

describe('course links', () => {
    const direct = { href: 'https://www.coursera.org/learn/ai-for-everyone', kind: 'course', label: 'Open course' } as const;
    const search = { href: 'https://www.coursera.org/search?query=ai', kind: 'search', label: 'Search on Coursera' } as unknown as typeof direct;

    it('a checked direct link is the kit Link Button; anything else stays plain text', async () => {
        const roadmap: RoadmapResult = {
            phases: [{ title: 'Phase', items: ['Step'] }],
            resources: [],
            successMetrics: [],
            courses: [
                { title: 'Direct course', provider: 'Coursera', link: direct },
                { title: 'Old search link', provider: 'Coursera', link: search },
                { title: 'No link', provider: 'Udemy' },
            ],
        } as unknown as RoadmapResult;
        await mount(<RoadmapReport result={roadmap} />);
        const links = document.querySelectorAll('[data-testid="course-link"]');
        expect(links).toHaveLength(1);
        expect(links[0].getAttribute('href')).toBe(direct.href);
        expect(links[0].className).toContain('underline-offset-3'); // BoardUI Link Button
        expect(document.body.textContent).toContain('Old search link');
        expect(document.body.textContent).toContain('No link');
    });

    it('renders nothing without a direct link', async () => {
        await mount(<CourseLinkButton link={search} courseTitle="X" />);
        expect(host!.innerHTML).toBe('');
    });
});

describe('résumé upload (BoardUI File Upload on useResumeInput)', () => {
    const drop = async (file: File) => {
        const box = $('[data-testid="file-upload"]')!;
        const ev = new Event('drop', { bubbles: true, cancelable: true }) as Event & { dataTransfer: { files: File[] } };
        Object.defineProperty(ev, 'dataTransfer', { value: { files: [file] } });
        await act(async () => { box.dispatchEvent(ev); });
        await settle(30);
    };

    it('keeps the accept list, the label and the words', async () => {
        await mount(<SkillsModal isOpen onClose={() => {}} />);
        const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
        expect(input.getAttribute('accept')).toBe('.txt,.md,.json,.pdf');
        expect(input.getAttribute('aria-label')).toBe('Upload resume file');
        for (const words of ['Upload your resume', 'Drag & drop or click to browse', 'PDF', 'TXT / MD']) expect(document.body.textContent).toContain(words);
    });

    it('accepts a text résumé (dropped or picked) and rejects Word and binary files with the same messages', async () => {
        const ok = vi.spyOn(toast, 'success').mockImplementation(() => '' as never);
        const err = vi.spyOn(toast, 'error').mockImplementation(() => '' as never);
        await mount(<SkillsModal isOpen onClose={() => {}} />);

        await drop(new File(['Python, SQL, stakeholder management'], 'cv.txt', { type: 'text/plain' }));
        expect(document.querySelector('textarea')!.value).toBe('Python, SQL, stakeholder management');
        expect(ok).toHaveBeenCalledWith('File loaded');

        await drop(new File(['x'], 'cv.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
        expect(err).toHaveBeenCalledWith('Word/Pages files aren\u2019t supported. Export your CV as PDF, or paste the text below.');

        await drop(new File([new Uint8Array([0, 1, 2, 3, 0, 0, 0, 255, 254, 0])], 'cv.md', { type: '' }));
        expect(err).toHaveBeenCalledWith('That file isn\u2019t plain text. Upload a PDF or paste your CV text below.');

        // The picker goes through the same path.
        const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
        Object.defineProperty(input, 'files', { value: [new File(['Picked text résumé content'], 'b.md', { type: 'text/markdown' })], configurable: true });
        await act(async () => { input.dispatchEvent(new Event('change', { bubbles: true })); });
        await settle(30);
        expect(document.querySelector('textarea')!.value).toBe('Picked text résumé content');
    });
});

describe('Center Morph window (ui/Modal with the kit loaded)', () => {
    function Harness({ onClose }: { onClose?: () => void }) {
        const [open, setOpen] = useState(false);
        return (
            <>
                <button type="button" onClick={() => setOpen(true)}>Open window</button>
                <Modal isOpen={open} onClose={() => { onClose?.(); setOpen(false); }} title="Fixture window">
                    <button type="button">First inside</button>
                    <button type="button">Last inside</button>
                </Modal>
            </>
        );
    }

    it('traps focus, closes on Escape and gives focus back to the button that opened it', async () => {
        await loadKit();
        stubMedia((q) => q.includes('reduce'));
        const onClose = vi.fn();
        await mount(<Harness onClose={onClose} />);
        const opener = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Open window')!;
        opener.focus();
        await act(async () => { opener.click(); });
        await settle(60);

        const dialog = document.querySelector('[role="dialog"][aria-modal="true"]')!;
        expect(dialog).not.toBeNull();
        expect(dialog.getAttribute('aria-labelledby')).toBe(document.getElementById(dialog.getAttribute('aria-labelledby')!)!.id);
        expect(document.getElementById(dialog.getAttribute('aria-labelledby')!)!.textContent).toBe('Fixture window');
        // The beUI scrim is there (the morph surface, not the plain fallback).
        expect(document.querySelector('[aria-label="Dismiss modal"]')).not.toBeNull();
        expect(dialog.contains(document.activeElement)).toBe(true);

        // Tab from the last control wraps to the first; Shift+Tab from the first wraps to the last.
        const focusables = [...dialog.querySelectorAll<HTMLElement>('button')];
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        last.focus();
        await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })); });
        expect(document.activeElement).toBe(first);
        await act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true })); });
        expect(document.activeElement).toBe(last);

        await act(async () => { document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); });
        await settle(400);
        expect(onClose).toHaveBeenCalledTimes(1);
        expect(document.activeElement).toBe(opener);
    });
});
