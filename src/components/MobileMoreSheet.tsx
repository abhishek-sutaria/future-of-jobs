import React from 'react';
import { Modal } from './ui/Modal';
import { IconZap, IconRocket, IconInfo, IconActivity, IconSparkles, IconBook, IconUser, IconArrowRight, IconAward } from './ui/Icons';
import { rescoreLabel } from '../utils/scoreDates';
import { useKit, usePrefetchKit } from './kitChunk';

interface MobileMoreSheetProps {
    isOpen: boolean;
    onClose: () => void;
    onOpenSkillsModal: () => void;
    onOpenStartupIdeasModal: () => void;
    onOpenStudentGuide: () => void;
    /** The guided tour (its button left the phone dock for this sheet). */
    onStartTour?: () => void;
    onShowMethodology: () => void;
    onOpenHealthCheck: () => void;
    onOpenAbout: () => void;
    onOpenRescore?: () => void;
    /** Saved / Account (its button left the phone dock for this sheet); absent with no account backend. */
    onOpenSaved?: () => void;
    savedLabel?: string;
    scoresAgeLabel?: string | null;
}

/**
 * The phone dock's overflow (Header draws its More button on phone chrome).
 * Everything the phone dock has no room for: My Skills, Startup Ideas, the Help
 * menu's items (the Student Guide, the tour), Saved, Re-score AI with the
 * scores' months, Sources and Status (named as on the desktop's buttons), and
 * About last, as in the Help menu.
 *
 * Iteration 2: coss's Drawer (kit, from the lazy kit chunk), swiped down or
 * closed with its button, Escape or a tap outside, with one neutral glass row
 * per item (the one glass control; icons in the text colour). Until the chunk
 * has loaded (and in tests, which never prefetch) it is the Modal sheet it
 * always was, with the same title and rows.
 */
export const MobileMoreSheet: React.FC<MobileMoreSheetProps> = ({
    isOpen, onClose, onOpenSkillsModal, onOpenStartupIdeasModal, onOpenStudentGuide, onStartTour, onShowMethodology, onOpenHealthCheck, onOpenAbout,
    onOpenRescore, onOpenSaved, savedLabel = 'Saved', scoresAgeLabel,
}) => {
    usePrefetchKit();
    const kit = useKit();
    const go = (action: () => void) => () => {
        onClose();
        action();
    };

    const rows: { key: string; label: string; icon: React.ReactNode; action: () => void }[] = [
        { key: 'skills', label: 'My Skills', icon: <IconZap size={16} />, action: onOpenSkillsModal },
        { key: 'startup', label: 'Startup Ideas', icon: <IconRocket size={16} />, action: onOpenStartupIdeasModal },
        { key: 'guide', label: 'Student Guide', icon: <IconBook size={16} />, action: onOpenStudentGuide },
        ...(onStartTour ? [{ key: 'tour', label: 'Take the tour', icon: <IconArrowRight size={16} />, action: onStartTour }] : []),
        ...(onOpenSaved ? [{ key: 'saved', label: savedLabel, icon: <IconUser size={16} />, action: onOpenSaved }] : []),
        ...(onOpenRescore ? [{ key: 'rescore', label: rescoreLabel(scoresAgeLabel), icon: <IconSparkles size={16} />, action: onOpenRescore }] : []),
        { key: 'methodology', label: 'Sources', icon: <IconInfo size={16} />, action: onShowMethodology },
        { key: 'health', label: 'Status', icon: <IconActivity size={16} />, action: onOpenHealthCheck },
        { key: 'about', label: 'About', icon: <IconAward size={16} />, action: onOpenAbout },
    ];

    const list = (
        <div className="grid gap-2" data-testid="more-sheet-rows">
            {rows.map((row) => (
                <button
                    key={row.key}
                    type="button"
                    onClick={go(row.action)}
                    data-testid={`more-row-${row.key}`}
                    className="glass-control w-full flex items-center justify-start gap-3 px-4"
                >
                    <span aria-hidden="true" className="flex">{row.icon}</span>
                    {row.label}
                </button>
            ))}
        </div>
    );

    if (kit) {
        const { Drawer, DrawerPopup, DrawerTitle } = kit;
        return (
            <Drawer open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
                <DrawerPopup
                    showBar
                    showCloseButton
                    data-testid="more-drawer"
                    className="max-h-[calc(88dvh-var(--safe-top))] bg-ground bg-[linear-gradient(var(--color-surface-panel),var(--color-surface-panel))] border-glass-edge-strong"
                >
                    <div className="flex-none px-4 pt-2 pb-3 pr-14">
                        <DrawerTitle className="font-heading text-lg font-semibold text-ink">More</DrawerTitle>
                    </div>
                    <div
                        className="flex-1 min-h-0 overflow-y-auto overscroll-contain custom-scrollbar px-4"
                        style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}
                    >
                        {list}
                    </div>
                </DrawerPopup>
            </Drawer>
        );
    }

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="More" size="sm" layer="overlay">
            {list}
        </Modal>
    );
};
