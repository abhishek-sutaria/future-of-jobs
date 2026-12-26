import React, { useEffect } from 'react';
import { Modal } from './ui/Modal';
import { COPYRIGHT_LINE } from '../config/constants';

interface AboutModalProps {
    isOpen: boolean;
    onClose: () => void;
}

const MENU_BUTTON = '[data-testid="help-menu-button"], [data-testid="more-button"]';

/**
 * About: the app's name, its two co-inventors and the copyright line, and
 * nothing else. Opened by the last item of the Help menu (desktop and tablet)
 * and the last row of the More sheet (phone). aboutWindow.test.tsx holds the
 * exact words.
 */
export const AboutModal: React.FC<AboutModalProps> = ({ isOpen, onClose }) => {
    // The menu item or row that opened it is gone by the time it closes, so the window's own
    // focus return has nowhere to go: focus goes back to the button of the menu it was in
    // (the header draws one of the two). A parent's cleanup runs after the window's own.
    useEffect(() => {
        if (!isOpen) return;
        return () => document.querySelector<HTMLElement>(MENU_BUTTON)?.focus({ preventScroll: true });
    }, [isOpen]);

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="About" size="sm" layer="top">
            <div className="space-y-5" data-testid="about-body">
                <h3 className="text-base font-semibold text-ink">AI &amp; Future of Work</h3>
                <div className="space-y-1">
                    <h4 className="text-xs text-ink-muted">Co-inventors</h4>
                    <p className="text-sm text-ink">Raymond R. Burke</p>
                    <p className="text-sm text-ink">Abhishek Sutaria</p>
                </div>
                <p className="text-xs text-ink-secondary leading-relaxed text-balance">{COPYRIGHT_LINE}</p>
            </div>
        </Modal>
    );
};
