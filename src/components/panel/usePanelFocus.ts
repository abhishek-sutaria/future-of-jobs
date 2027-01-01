import { useEffect, useRef, type RefObject } from 'react';
import { FOCUSABLE_SELECTOR } from '../kit/support/beui/focusable';
import { windowOpen } from '../ui/windowOpen';

const DIALOG = '[aria-modal="true"]';

const shown = (el: HTMLElement) => (typeof el.checkVisibility === 'function' ? el.checkVisibility({ visibilityProperty: true }) : true);

/** What Tab stops on in the panel, in order. Its phone-only buttons are in the page on a desktop, but hidden. */
const stopsIn = (panel: HTMLElement) =>
    [...panel.querySelectorAll<HTMLElement>(`${FOCUSABLE_SELECTOR},summary`)].filter((el) => el.getAttribute('tabindex') !== '-1' && !el.closest('[inert]') && shown(el));

/** Whether `el` can take focus back: still in the page, on screen and not switched off. */
const canTake = (el: HTMLElement | null | undefined): el is HTMLElement => !!el?.isConnected && !el.closest('[inert]') && shown(el);

/**
 * Where focus goes when the panel closes and its opener is gone, or was a click on
 * the 3D map: Back, else the field picker (as when a family name goes), else the dock's Search.
 */
const fallback = () => ['[data-world-back]', '[data-field-picker]', '[data-testid="dock-search"]']
    .map((s) => document.querySelector<HTMLElement>(s))
    .find(canTake);

/**
 * Keyboard focus for the role panel on desktop and tablet (PanelShell), as the
 * app's windows have it (kit use-focus-trap, whose list of focusable elements it shares):
 * focus moves in on open, Tab and Shift+Tab stay inside, and it goes back to what
 * opened the panel on close.
 *
 * Unlike those windows:
 * - focus starts on the panel, not its first button. That is Roadmap, which asks Claude, and
 *   the Enter that picked the job in the search may still be down;
 * - every Tab is stepped here, so Safari, which skips buttons, reaches them too;
 * - a window over the panel (`windowOpen`, or any other modal dialog) keeps focus and Tab.
 *   Escape is not handled here: the panels ask `windowOpen()` themselves.
 */
export function usePanelFocus(ref: RefObject<HTMLElement | null>, label: string): void {
    // The control last used inside, for when a window over the panel closes.
    const last = useRef<HTMLElement | null>(null);

    // Another job in the same panel: its controls are not the old ones.
    useEffect(() => { last.current = null; }, [label]);

    useEffect(() => {
        const panel = ref.current;
        if (!panel) return;
        const elsewhere = (el: Element | null) => {
            const dialog = el?.closest(DIALOG);
            return !!dialog && dialog !== panel;
        };
        const takeFocus = () => (canTake(last.current) ? last.current : panel).focus({ preventScroll: true });

        const active = document.activeElement;
        let opener = active instanceof HTMLElement && active !== document.body && !elsewhere(active) ? active : null;
        // The search is still closing when it opens a job: it hands focus back in a moment, and onFocus brings it in.
        if (!elsewhere(active)) panel.focus({ preventScroll: true });

        const onFocus = (e: FocusEvent) => {
            const target = e.target;
            if (!(target instanceof HTMLElement)) return;
            if (panel.contains(target)) {
                last.current = target;
                return;
            }
            // Career Paths and the dashboard switch the page under them off.
            if (elsewhere(target) || panel.closest('[inert]')) return;
            // The first control a closing window hands focus to is the one that opened it (the dock's Search).
            opener ??= target;
            takeFocus();
        };
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== 'Tab' || e.ctrlKey || e.metaKey || e.defaultPrevented) return;
            const at = document.activeElement;
            if (elsewhere(at) || panel.closest('[inert]') || (!panel.contains(at) && windowOpen())) return;
            e.preventDefault();
            const stops = stopsIn(panel);
            const i = stops.indexOf(at as HTMLElement);
            const next = e.shiftKey ? (i > 0 ? i - 1 : stops.length - 1) : (i + 1) % stops.length;
            (stops[next] ?? panel).focus();
        };
        document.addEventListener('focusin', onFocus);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('focusin', onFocus);
            document.removeEventListener('keydown', onKey);
            // Something else already has focus (a window over the panel, a page that replaced it): leave it there.
            const now = document.activeElement;
            if (now && now !== document.body && !panel.contains(now)) return;
            (canTake(opener) ? opener : fallback())?.focus({ preventScroll: true });
        };
    }, [ref]);
}
