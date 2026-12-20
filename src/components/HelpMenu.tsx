import React, { useEffect, useState } from 'react';
import { IconBook, IconInfo, IconLayers } from './ui/Icons';
import { Menu, MenuItem, MenuPopup, MenuTrigger } from './kit/Menu';
import { INTRO_TITLE, introSubtitle } from './introCopy';
import { HELP_BUTTON, HelpButtonFace } from './helpButton';

/**
 * The header's one Help button: a small menu with what the map shows
 * (IntroModal, under its own heading and first line), the Student guide and
 * the guided tour (desktop and tablet).
 */
export const HELP_ITEMS = [
    { id: 'intro', label: INTRO_TITLE, hint: introSubtitle() },
    { id: 'guide', label: 'Student guide', hint: 'Printable reference' },
    { id: 'tour', label: 'Take the tour', hint: 'A quick walk through the map' },
] as const;

type HelpItemId = (typeof HELP_ITEMS)[number]['id'];

export interface HelpMenuProps {
    onOpenIntro: () => void;
    onOpenStudentGuide: () => void;
    onStartTour: () => void;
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
export const HelpMenu: React.FC<HelpMenuProps> = ({ onOpenIntro, onOpenStudentGuide, onStartTour, buttonClassName, defaultOpen = false }) => {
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
        else onStartTour();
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
                {HELP_ITEMS.map((item) => (
                    <MenuItem
                        key={item.id}
                        data-testid={`help-item-${item.id}`}
                        onClick={() => choose(item.id)}
                        className="items-start gap-2.5 px-3 py-2.5 min-h-[44px] sm:min-h-[44px]"
                    >
                        {item.id === 'intro' ? <IconLayers size={14} className="mt-0.5 text-blue-400 shrink-0" aria-hidden="true" />
                            : item.id === 'guide' ? <IconBook size={14} className="mt-0.5 text-amber-400 shrink-0" aria-hidden="true" />
                                : <IconInfo size={14} className="mt-0.5 text-cyan-300 shrink-0" aria-hidden="true" />}
                        <span className="flex flex-col">
                            <span className="text-xs font-semibold uppercase tracking-wider text-gray-200">{item.label}</span>
                            <span className="text-[11px] text-gray-400">{item.hint}</span>
                        </span>
                    </MenuItem>
                ))}
            </MenuPopup>
        </Menu>
    );
};

