import { useEffect, useRef, useCallback, useId, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Z } from '../../config/layers';
import { CloseButton } from './CloseButton';
import { getKit, usePrefetchKit, type KitModule } from '../kitChunk';
import { WINDOW_ATTR } from './windowOpen';
import { windowOpener } from '../../utils/windowOpener';

interface ModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    children: ReactNode;
    /**
     * Optional non-scrolling block between the title bar and the body.
     * Use for search/filters that must stay pinned while the body scrolls —
     * a sticky element inside the scroller lets list rows paint above it
     * (seen on the mobile Filter roles sheet: a selected row bled over the
     * search field).
     */
    chrome?: ReactNode;
    footer?: ReactNode;
    size?: 'sm' | 'md' | 'lg' | 'xl';
    layer?: 'base' | 'overlay' | 'top';
    printable?: boolean;
    /** Render into document.body — required when the opener sits under a `pointer-events-none` ancestor (Header). */
    portal?: boolean;
}

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

const Z_MAP = { base: Z.detailPanel, overlay: Z.modal, top: Z.modalTop } as const;
const SIZE_MAP = {
    sm: 'max-w-md',
    md: 'max-w-2xl',
    lg: 'max-w-4xl',
    xl: 'max-w-6xl'
} as const;

// Window glass (Iteration 2, Step 4c): the job panel's colour, the ground navy, at 80% over a 14px blur, set on
// the window itself (its unfold animation clips it, so a glass layer inside could not see behind it). 80%, not the
// panel's 62%: where a browser draws no blur, what is under a window stays too faint to read.
const PANEL = 'bg-ground/80 backdrop-blur-[14px] border border-glass-edge-strong rounded-panel shadow-glass w-full flex flex-col max-h-[calc(90vh-var(--safe-top)-var(--safe-bottom))] overflow-hidden';

type Opening = { kit: KitModule | null; origin: { x: number; y: number } | null };

/** Centre of the element that opened the window (the focused button), so the window unfolds from it. */
function openerCentre(): Opening['origin'] {
    if (typeof document === 'undefined') return null;
    const el = document.activeElement;
    if (!(el instanceof HTMLElement) || el === document.body) return null;
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return null;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

const opening = (): Opening => ({ kit: getKit(), origin: openerCentre() });

/**
 * The one window style (revamp Step 3): beUI's Center Morph Modal from the lazy
 * kit chunk, unfolding from the button that opened it, with its focus trap,
 * Escape, focus return and a plain fade under reduced motion. Which surface to
 * use is decided when the window opens: until the chunk has loaded (and in
 * tests) the same window renders without the morph, with this file's own
 * focus trap. Title bar, chrome, body and footer are the same markup in both.
 */
export function Modal(props: ModalProps) {
    const { isOpen } = props;
    usePrefetchKit();
    const [wasOpen, setWasOpen] = useState(isOpen);
    const [current, setCurrent] = useState<Opening | null>(() => (isOpen ? opening() : null));
    if (isOpen !== wasOpen) {
        setWasOpen(isOpen);
        if (isOpen) setCurrent(opening());
    }
    if (current?.kit) return <MorphModal {...props} kit={current.kit} origin={current.origin} />;
    return <PlainModal {...props} />;
}

function Frame({ titleId, title, onClose, chrome, footer, children }: Pick<ModalProps, 'title' | 'onClose' | 'chrome' | 'footer' | 'children'> & { titleId: string }) {
    return (
        <>
            <div className="flex items-center justify-between gap-3 pl-6 pr-3 py-3 border-b border-glass-edge shrink-0">
                <h2 id={titleId} className="text-title-3-semibold text-ink">
                    {title}
                </h2>
                <CloseButton onClick={onClose} />
            </div>
            {/* chrome sits outside the scroller so list rows can never paint
                over search/filters (sticky-inside-scroll was the bleed). */}
            {chrome && (
                <div className="shrink-0 border-b border-glass-edge overflow-hidden">
                    {chrome}
                </div>
            )}
            <div className={`flex-1 min-h-0 overflow-y-auto custom-scrollbar ${chrome ? 'p-0' : 'p-6'}`}>
                {children}
            </div>
            {footer && (
                <div className="shrink-0 px-6 py-4 border-t border-glass-edge print:border-gray-300">
                    {footer}
                </div>
            )}
        </>
    );
}

function MorphModal({ kit, origin, isOpen, onClose, title, children, chrome, footer, size = 'md', layer = 'overlay', printable = false }: ModalProps & Opening & { kit: KitModule }) {
    const titleId = useId();
    const { CenterMorphModal, CenterMorphModalContent } = kit;
    // The trap focuses the first control; a window that names a better one
    // (data-autofocus, the re-score Cancel) gets it, as before.
    useEffect(() => {
        if (!isOpen) return;
        const id = requestAnimationFrame(() => {
            document.getElementById(titleId)?.closest('[role="dialog"]')?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
        });
        return () => cancelAnimationFrame(id);
    }, [isOpen, titleId]);
    return (
        <CenterMorphModal open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
            <CenterMorphModalContent
                ariaLabel={title}
                showCloseButton={false}
                origin={origin}
                zIndex={Z_MAP[layer]}
                className={`${PANEL} ${SIZE_MAP[size]}`}
                panelProps={{ 'aria-labelledby': titleId, ...(isOpen ? { [WINDOW_ATTR]: '' } : {}), ...(printable ? { 'data-print-modal': '' } : {}) }}
                layerProps={printable ? { 'data-print-modal-overlay': '' } : undefined}
                backdropProps={printable ? { 'data-print-backdrop': '' } : undefined}
            >
                <Frame titleId={titleId} title={title} onClose={onClose} chrome={chrome} footer={footer}>
                    {children}
                </Frame>
            </CenterMorphModalContent>
        </CenterMorphModal>
    );
}

function PlainModal({ isOpen, onClose, title, children, chrome, footer, size = 'md', layer = 'overlay', printable = false, portal = false }: ModalProps) {
    const dialogRef = useRef<HTMLDivElement>(null);
    const previousFocus = useRef<HTMLElement | null>(null);
    const titleId = useId();

    const handleKeyDown = useCallback((e: KeyboardEvent) => {
        if (e.key === 'Escape') {
            onClose();
            return;
        }
        if (e.key !== 'Tab' || !dialogRef.current) return;

        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE);
        if (focusable.length === 0) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    }, [onClose]);

    useEffect(() => {
        if (!isOpen) return;
        previousFocus.current = windowOpener();
        document.addEventListener('keydown', handleKeyDown);
        document.body.style.overflow = 'hidden';

        requestAnimationFrame(() => {
            const preferred = dialogRef.current?.querySelector<HTMLElement>('[data-autofocus]');
            const first = preferred ?? dialogRef.current?.querySelector<HTMLElement>(FOCUSABLE);
            first?.focus();
        });

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = '';
            previousFocus.current?.focus();
        };
    }, [isOpen, handleKeyDown]);

    if (!isOpen) return null;

    const tree = (
        <div
            className="fixed inset-0 flex items-center justify-center [--pad:1rem] safe-pad pointer-events-auto animate-in fade-in duration-200 motion-reduce:animate-none"
            style={{ zIndex: Z_MAP[layer] }}
            role="dialog"
            aria-modal="true"
            data-foj-window=""
            aria-labelledby={titleId}
            {...(printable ? { 'data-print-modal-overlay': '' } : {})}
        >
            <div
                className="absolute inset-0 bg-ground/70 backdrop-blur-sm"
                onClick={onClose}
                aria-hidden="true"
                {...(printable ? { 'data-print-backdrop': '' } : {})}
            />
            <div
                ref={dialogRef}
                {...(printable ? { 'data-print-modal': '' } : {})}
                className={`relative ${PANEL} ${SIZE_MAP[size]}`}
            >
                <Frame titleId={titleId} title={title} onClose={onClose} chrome={chrome} footer={footer}>
                    {children}
                </Frame>
            </div>
        </div>
    );

    return printable || portal ? createPortal(tree, document.body) : tree;
}
