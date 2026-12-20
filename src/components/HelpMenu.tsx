import React, { useEffect, useState } from 'react';
import { IconBook, IconChevronDown, IconInfo } from './ui/Icons';
import { Menu, MenuItem, MenuPopup, MenuTrigger } from './kit/Menu';

/** The header's one Help button: a small menu with the Student guide and the guided tour (desktop and tablet). */
export const HELP_ITEMS = [
    { id: 'guide', label: 'Student guide', hint: 'Printable reference' },
    { id: 'tour', label: 'Take the tour', hint: 'A quick walk through the map' },
] as const;

interface HelpMenuProps {
    onOpenStudentGuide: () => void;
    onStartTour: () => void;
    buttonClassName: string;
}

/**
 * coss ui Menu (Base UI underneath): it handles focus, arrow keys, Home and
 * End, typeahead, Esc (focus back to the button) and outside clicks. Same two
 * items, same test ids and tour target as before.
 */
export const HelpMenu: React.FC<HelpMenuProps> = ({ onOpenStudentGuide, onStartTour, buttonClassName }) => {
    const [open, setOpen] = useState(false);

    // Open: the first item takes focus, however it was opened (a menu is a one-stop widget for a keyboard).
    useEffect(() => {
        if (!open) return;
        const id = setTimeout(() => {
            const menu = document.querySelector('[data-help-menu]');
            if (menu && !menu.contains(document.activeElement)) menu.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
        }, 0);
        return () => clearTimeout(id);
    }, [open]);
    const choose = (id: (typeof HELP_ITEMS)[number]['id']) => {
        if (id === 'guide') onOpenStudentGuide();
        else onStartTour();
    };

    return (
        <Menu modal={false} open={open} onOpenChange={setOpen}>
            <MenuTrigger
                data-tour="tour-help"
                data-testid="help-menu-button"
                title="Help: the student guide and a guided tour"
                className={buttonClassName}
            >
                <IconInfo size={14} className="text-amber-400" aria-hidden="true" />
                <span>Help</span>
                <IconChevronDown size={12} className="text-gray-400" aria-hidden="true" />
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
                // The arrow keys always wrap and Home / End jump, over exactly these two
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
                        {item.id === 'guide' ? <IconBook size={14} className="mt-0.5 text-amber-400 shrink-0" aria-hidden="true" /> : <IconInfo size={14} className="mt-0.5 text-cyan-300 shrink-0" aria-hidden="true" />}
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
