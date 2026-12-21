import { UI } from '../../config/constants';
import { Toaster, toast as stackToast } from '../kit/AnimatedToastStack';

/**
 * The app's toasts (revamp Step 5): the same `toast.info/success/error/warning(message)` calls, the same
 * messages at the same moments, shown by the kit's beUI Animated Toast Stack (`kit/AnimatedToastStack`).
 * Each toast has a close button ("Dismiss" to a screen reader, as before) and closes after
 * UI.TOAST_DURATION_MS. The stack's polite live region reads every new toast out, and it is mounted
 * before the first toast, so the first one is announced too. Bottom right, clear of the safe areas
 * of the installed phone app.
 */
type Kind = 'info' | 'success' | 'error' | 'warning';

const show = (kind: Kind) => (message: string): void => {
    stackToast[kind](message);
};

export const toast = {
    info: show('info'),
    success: show('success'),
    error: show('error'),
    warning: show('warning'),
};

/** Same edge gap as before (1.5rem) plus the safe areas; on a phone the stack spans the width less 1rem a side. */
const OFFSET = { bottom: 'calc(1.5rem + var(--safe-bottom))', right: 'calc(1.5rem + var(--safe-right))', left: 'calc(1rem + var(--safe-left))', top: 'calc(1rem + var(--safe-top))' };
const PHONE_OFFSET = { bottom: 'calc(1.5rem + var(--safe-bottom))', right: 'calc(1rem + var(--safe-right))', left: 'calc(1rem + var(--safe-left))', top: 'calc(1rem + var(--safe-top))' };

export function ToastContainer() {
    return (
        <Toaster
            position="bottom-right"
            offset={OFFSET}
            mobileOffset={PHONE_OFFSET}
            duration={UI.TOAST_DURATION_MS}
            closeButton
            richColors
            hotkey={[]}
            labels={{ dismiss: 'Dismiss' }}
        />
    );
}
