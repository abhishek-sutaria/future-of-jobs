// @vitest-environment jsdom
/**
 * The About window: its exact words, and its two ways in (the Help menu's last
 * item, the More sheet's last row). In real browsers: docs/about-window/NOTES.md.
 */

import React, { act, useState } from 'react';
import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import { createRoot, type Root } from 'react-dom/client';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { AboutModal } from '../components/AboutModal';
import { HelpMenu } from '../components/HelpMenu';
import { MobileMoreSheet } from '../components/MobileMoreSheet';

(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** Word for word. If IU sends a new copyright line, change it here and in config/constants. */
const WORDS = [
    'About',
    'AI & Future of Work',
    'Co-inventors',
    'Raymond R. Burke',
    'Abhishek Sutaria',
    'Copyright © 2026 The Trustees of Indiana University. All rights reserved.',
];

const noop = () => {};
let root: Root;
const render = (node: React.ReactNode) => act(async () => root.render(node));
const q = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector<T>(sel);
const click = (el: Element | null) => act(async () => { (el as HTMLElement).click(); });
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 60)); });
const windowEl = () => q('[data-testid="about-body"]')?.closest<HTMLElement>('[role="dialog"]') ?? null;
const words = (el: HTMLElement) => {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const out: string[] = [];
    while (walker.nextNode()) out.push(walker.currentNode.textContent ?? '');
    return out.filter((t) => t.trim() !== '');
};

beforeAll(() => {
    window.matchMedia ??= ((query: string) => ({
        matches: false, media: query, onchange: null,
        addEventListener: noop, removeEventListener: noop, addListener: noop, removeListener: noop,
        dispatchEvent: () => false,
    })) as unknown as typeof window.matchMedia;
});
beforeEach(() => { root = createRoot(document.body.appendChild(document.createElement('div'))); });
afterEach(async () => {
    await act(async () => root.unmount());
    document.body.innerHTML = '';
});

const Desktop: React.FC = () => {
    const [open, setOpen] = useState(false);
    return (
        <>
            <AboutModal isOpen={open} onClose={() => setOpen(false)} />
            <HelpMenu onOpenStudentGuide={noop} onStartTour={noop} onOpenRescore={noop} onOpenAbout={() => setOpen(true)} buttonClassName="" />
        </>
    );
};
const Phone: React.FC = () => {
    const [open, setOpen] = useState(false);
    const [more, setMore] = useState(false);
    return (
        <>
            <AboutModal isOpen={open} onClose={() => setOpen(false)} />
            <button data-testid="more-button" onClick={() => setMore(true)}>More</button>
            <MobileMoreSheet
                isOpen={more} onClose={() => setMore(false)} onOpenAbout={() => setOpen(true)}
                onOpenSkillsModal={noop} onOpenStartupIdeasModal={noop} onOpenStudentGuide={noop} onStartTour={noop}
                onOpenSaved={noop} onOpenRescore={noop} onShowMethodology={noop} onOpenHealthCheck={noop}
            />
        </>
    );
};

describe('the About window', () => {
    it('says exactly this and nothing else: no links, no pictures, one Close button', async () => {
        await render(<AboutModal isOpen onClose={noop} />);
        const win = windowEl()!;
        expect(words(win)).toEqual(WORDS);
        expect(document.getElementById(win.getAttribute('aria-labelledby')!)!.textContent).toBe('About');
        expect(win.querySelectorAll('a, img')).toHaveLength(0);
        expect([...win.querySelectorAll('button')].map((b) => b.getAttribute('aria-label'))).toEqual(['Close']);
    });

    it('Help menu: the last item, after Re-score, opens it; Escape closes it and Help has focus again', async () => {
        await render(<Desktop />);
        await click(q('[data-testid="help-menu-button"]'));
        const items = [...document.querySelectorAll('[role="menuitem"]')];
        expect(items.map((i) => i.getAttribute('data-testid'))).toEqual(['help-item-guide', 'help-item-tour', 'help-item-rescore', 'help-item-about']);
        expect(items.at(-1)!.textContent).toBe('About');
        await click(items.at(-1)!);
        await settle();
        expect(q('[role="menu"]')).toBeNull();
        expect(windowEl()!.contains(document.activeElement)).toBe(true);
        await act(async () => { document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); });
        expect(windowEl()).toBeNull();
        expect(document.activeElement).toBe(q('[data-testid="help-menu-button"]'));
    });

    it('More sheet: the last row, after Status, opens it; the Close button closes it and More has focus again', async () => {
        await render(<Phone />);
        await click(q('[data-testid="more-button"]'));
        const rows = [...document.querySelectorAll('[data-testid^="more-row-"]')];
        expect(rows.at(-2)!.textContent).toBe('Status');
        expect(rows.at(-1)!.textContent).toBe('About');
        await click(rows.at(-1)!);
        await settle();
        expect(q('[data-testid="more-sheet-rows"]')).toBeNull();
        expect(words(windowEl()!)).toEqual(WORDS);
        await click(windowEl()!.querySelector('button[aria-label="Close"]'));
        expect(windowEl()).toBeNull();
        expect(document.activeElement).toBe(q('[data-testid="more-button"]'));
    });

    it('its icon is no neighbour’s, and both ways in share it', () => {
        const src = (f: string) => readFileSync(join(__dirname, '..', 'components', f), 'utf8');
        const icons = [...src('MobileMoreSheet.tsx').matchAll(/icon: <(Icon\w+) size=\{16\}/g)].map((m) => m[1]);
        const about = icons.at(-1)!;
        expect(icons.filter((i) => i === about)).toHaveLength(1);
        const help = [...src('HelpMenu.tsx').matchAll(/return <(Icon\w+) size=\{14\}/g)].map((m) => m[1]);
        expect(help.filter((i) => i === about)).toHaveLength(1);
        expect(new Set(help).size).toBe(4);
    });

    it('UI.tsx draws one window for both, and the header hands the same opener to each', () => {
        const src = (f: string) => readFileSync(join(__dirname, '..', 'components', f), 'utf8');
        expect(src('UI.tsx').match(/<AboutModal /g)).toHaveLength(1);
        expect(src('UI.tsx')).toContain('onOpenAbout={() => setShowAbout(true)}');
        expect(src('Header.tsx').match(/onOpenAbout=\{onOpenAbout\}/g)).toHaveLength(2);
    });
});
