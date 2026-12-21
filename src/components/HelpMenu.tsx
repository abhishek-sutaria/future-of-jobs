import React, { useEffect, useState } from 'react';
import { IconBook, IconInfo, IconLayers, IconSparkles } from './ui/Icons';
import { Menu, MenuItem, MenuPopup, MenuTrigger } from './kit/Menu';
import { INTRO_TITLE, introSubtitle } from './introCopy';
import { HELP_BUTTON, HelpButtonFace } from './helpButton';
import { rescoreLabel } from '../utils/scoreDates';

/**
 * The header's one Help button: a small menu with what the map shows
 * (IntroModal, under its own heading and first line), the Student guide and
 * the guided tour (desktop and tablet). Iteration 2: the header's AI Scores
 * badge is gone, so re-scoring with your own key and the scores' months are the
 * menu's last item here (the More sheet's "Re-score AI" row, word for word).
 */
export const HELP_ITEMS = [
    { id: 'intro', label: INTRO_TITLE, hint: introSubtitle() },
    { id: 'guide', label: 'Student guide', hint: 'Printable reference' },
    { id: 'tour', label: 'Take the tour', hint: 'A quick walk through the map' },
] as const;

type HelpItemId = (typeof HELP_ITEMS)[number]['id'] | 'rescore';

export interface HelpMenuProps {
    onOpenIntro: () => void;
    onOpenStudentGuide: () => void;
    onStartTour: () => void;
    /** Re-score with your own key (RescoreConfirmModal); absent while scores are missing or a re-score runs. */
    onOpenRescore?: () => void;
    /** The published scores' months, as the More sheet shows them. */
    scoresAgeLabel?: string | null;
    buttonClassName: string;
    /** Start open: the header's light button (HelpMenuButton) mounts this on its first press. */
    defaultOpen?: boolean;
}

/**
 * coss ui Menu (Base UI underneath): it handles focus, arrow keys, Home and
 * End, typeahead, Esc (focus back to the button) and outside clicks. The guide
 * and tour items, test ids and tour target are as before; the intro item
 * replaces the header title's hidden click.
 */
export const HelpMenu: React.FC<HelpMenuProps> = ({ onOpenIntro, onOpenStudentGuide, onStartTour, onOpenRescore, scoresAgeLabel, buttonClassName, defaultOpen = false }) => {
    const [open, setOpen] = useState(defaultOpen);

    // Open: the first item takes focus, however it was opened (a menu is a one-stop widget for a keyboard).
    useEffect(() => {
        if (!open) return;
        // A few frames: when the menu mounts already open (HelpMenuButton), Base UI
        // focuses the popup itself a moment later; an item, not the popup, ends up with focus.
        let tries = 0;
        let raf = 0;
        const step = () => {
            const menu = document.querySelector('[data-help-menu]');
            const onItem = menu && (document.activeElement as HTMLElement | null)?.closest('[role="menuitem"]') && menu.contains(document.activeElement);
            if (menu && !onItem) menu.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
            if (++tries < 6) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
        return () => cancelAnimationFrame(raf);
    }, [open]);
    const choose = (id: HelpItemId) => {
        if (id === 'intro') onOpenIntro();
        else if (id === 'guide') onOpenStudentGuide();
        else if (id === 'rescore') onOpenRescore?.();
        else onStartTour();
    };
    const items: { id: HelpItemId; label: string; hint?: string }[] = [
        ...HELP_ITEMS,
        ...(onOpenRescore ? [{ id: 'rescore' as const, label: rescoreLabel(scoresAgeLabel) }] : []),
    ];
    const icon = (id: HelpItemId) => {
        const cls = 'mt-0.5 shrink-0';
        if (id === 'intro') return <IconLayers size={14} className={cls} aria-hidden="true" />;
        if (id === 'guide') return <IconBook size={14} className={cls} aria-hidden="true" />;
        if (id === 'rescore') return <IconSparkles size={14} className={cls} aria-hidden="true" />;
        return <IconInfo size={14} className={cls} aria-hidden="true" />;
    };

    return (
        <Menu modal={false} open={open} onOpenChange={setOpen}>
            <MenuTrigger {...HELP_BUTTON.attrs} className={buttonClassName}>
                <HelpButtonFace />
            </MenuTrigger>
            <MenuPopup
                aria-label="Help"
                data-help-menu
                align="end"
                sideOffset={8}
                className="w-56"
                // Esc is the menu's alone: WorldBar's level-up and Paths keys never see it.
                onKeyDown={(e) => {
                    if (e.key === 'Escape') e.stopPropagation();
                }}
                // The arrow keys always wrap and Home / End jump, over exactly these three
                // items, and Tab leaves the menu closed (as the old menu did).
                onKeyDownCapture={(e) => {
                    if (e.key === 'Tab') {
                        setOpen(false);
                        return;
                    }
                    const list = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')];
                    const at = list.indexOf(document.activeElement as HTMLElement);
                    const to = e.key === 'ArrowDown' ? (at + 1) % list.length
                        : e.key === 'ArrowUp' ? (at - 1 + list.length) % list.length
                            : e.key === 'Home' ? 0
                                : e.key === 'End' ? list.length - 1
                                    : null;
                    if (to == null || list.length === 0) return;
                    e.preventDefault();
                    e.stopPropagation();
                    list[to].focus();
                }}
            >
                {items.map((item) => (
                    <MenuItem
                        key={item.id}
                        data-testid={`help-item-${item.id}`}
                        onClick={() => choose(item.id)}
                        className="items-start gap-2.5 px-3 py-2.5 min-h-[44px] sm:min-h-[44px] text-ink-secondary"
                    >
                        {icon(item.id)}
                        <span className="flex flex-col gap-0.5">
                            <span className="text-sm font-medium text-ink">{item.label}</span>
                            {item.hint && <span className="text-xs text-ink-muted">{item.hint}</span>}
                        </span>
                    </MenuItem>
                ))}
            </MenuPopup>
        </Menu>
    );
};

