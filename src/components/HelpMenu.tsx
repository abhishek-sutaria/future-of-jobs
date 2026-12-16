import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { IconBook, IconChevronDown, IconInfo } from './ui/Icons';
import { Z } from '../config/layers';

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

export const HelpMenu: React.FC<HelpMenuProps> = ({ onOpenStudentGuide, onStartTour, buttonClassName }) => {
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const items = useRef<(HTMLButtonElement | null)[]>([]);
    const menuId = useId();

    const close = useCallback((refocus: boolean) => {
        setOpen(false);
        if (refocus) trigger.current?.focus();
    }, []);

    // Open: the first item takes focus (a menu is a one-stop widget for a keyboard).
    useEffect(() => {
        if (open) items.current[0]?.focus();
    }, [open]);

    // Outside click (any pointer) and Tab out close it; Esc is on the menu itself.
    useEffect(() => {
        if (!open) return;
        const onDown = (e: PointerEvent) => {
            if (!root.current?.contains(e.target as Node)) setOpen(false);
        };
        const onFocusOut = (e: FocusEvent) => {
            if (e.relatedTarget && !root.current?.contains(e.relatedTarget as Node)) setOpen(false);
        };
        document.addEventListener('pointerdown', onDown, true);
        const node = root.current;
        node?.addEventListener('focusout', onFocusOut);
        return () => {
            document.removeEventListener('pointerdown', onDown, true);
            node?.removeEventListener('focusout', onFocusOut);
        };
    }, [open]);

    const choose = (id: (typeof HELP_ITEMS)[number]['id']) => {
        close(false);
        if (id === 'guide') onOpenStudentGuide();
        else onStartTour();
    };

    const onMenuKey = (e: React.KeyboardEvent) => {
        const list = items.current.filter((b): b is HTMLButtonElement => !!b);
        const at = list.indexOf(document.activeElement as HTMLButtonElement);
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            close(true);
        } else if (e.key === 'ArrowDown') {
            e.preventDefault();
            list[(at + 1) % list.length]?.focus();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            list[(at - 1 + list.length) % list.length]?.focus();
        } else if (e.key === 'Home') {
            e.preventDefault();
            list[0]?.focus();
        } else if (e.key === 'End') {
            e.preventDefault();
            list[list.length - 1]?.focus();
        } else if (e.key === 'Tab') {
            setOpen(false);
        }
    };

    return (
        <div ref={root} className="relative">
            <button
                ref={trigger}
                type="button"
                data-tour="tour-help"
                data-testid="help-menu-button"
                aria-haspopup="menu"
                aria-expanded={open}
                aria-controls={open ? menuId : undefined}
                onClick={() => setOpen((o) => !o)}
                onKeyDown={(e) => {
                    if (e.key === 'ArrowDown' && !open) {
                        e.preventDefault();
                        setOpen(true);
                    }
                }}
                title="Help: the student guide and a guided tour"
                className={buttonClassName}
            >
                <IconInfo size={14} className="text-amber-400" aria-hidden="true" />
                <span>Help</span>
                <IconChevronDown size={12} className="text-gray-500" aria-hidden="true" />
            </button>
            {open && (
                <div
                    id={menuId}
                    role="menu"
                    aria-label="Help"
                    data-help-menu
                    onKeyDown={onMenuKey}
                    className="absolute right-0 mt-2 w-56 rounded-xl border border-white/10 bg-gray-900/95 backdrop-blur-xl shadow-2xl py-1"
                    style={{ zIndex: Z.sidebar }}
                >
                    {HELP_ITEMS.map((item, i) => (
                        <button
                            key={item.id}
                            ref={(el) => { items.current[i] = el; }}
                            type="button"
                            role="menuitem"
                            data-testid={`help-item-${item.id}`}
                            onClick={() => choose(item.id)}
                            className="w-full flex items-start gap-2.5 px-3 py-2.5 text-left hover:bg-white/[0.06] focus:bg-white/[0.08] focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-300 transition-colors min-h-[44px]"
                        >
                            {item.id === 'guide' ? <IconBook size={14} className="mt-0.5 text-amber-400 shrink-0" aria-hidden="true" /> : <IconInfo size={14} className="mt-0.5 text-cyan-300 shrink-0" aria-hidden="true" />}
                            <span className="flex flex-col">
                                <span className="text-xs font-semibold uppercase tracking-wider text-gray-200">{item.label}</span>
                                <span className="text-[11px] text-gray-500">{item.hint}</span>
                            </span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
};
