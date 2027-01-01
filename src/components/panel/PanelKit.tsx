import type { ReactNode } from 'react';
import { provenanceLabel, type DataProvenance } from '../../utils/provenance';
import { ProvenanceBadge } from '../ProvenanceBadge';
import { useKit } from '../kitChunk';

/**
 * Small pieces the role panel, the occupation panel and the windows share. Each
 * uses its kit component once the lazy kit chunk is in and renders the same
 * text without it (before the chunk arrives, and in tests).
 */

export type SourceChip = { key: string; label: string; provenance: DataProvenance };

/**
 * The data sources of a role: beUI Citations, folded to one line that reads
 * "Sources" (Iteration 2, Step 4b, owner's wording), opening to one row per source with the explanation
 * ProvenanceBadge shows in its popup (provenanceLabel, the same text). Without
 * the kit: the ProvenanceBadge chips and their "tap a badge" hint, as before.
 */
export function SourceBadges({ chips, label, hint }: { chips: SourceChip[]; label: string; hint?: string }) {
    const kit = useKit();
    if (kit) {
        return (
            <div className="mt-2" aria-label={label} data-testid="source-citations">
                <kit.Citations
                    citations={chips.map((c) => ({ id: c.key, title: c.label, domain: provenanceLabel(c.provenance) }))}
                    title="Sources"
                    showCount={false}
                    numbered={false}
                    wrap
                    className="text-body-2-regular"
                />
            </div>
        );
    }
    return (
        <>
            <div className="flex flex-wrap gap-1.5 mt-2" aria-label={label}>
                {chips.map((c) => (
                    <ProvenanceBadge key={c.key} label={c.label} provenance={c.provenance} />
                ))}
            </div>
            {hint && <p className="text-caption-1-regular text-ink-muted mt-1.5">{hint}</p>}
        </>
    );
}

/**
 * A figure that counts up once when it first shows (React Bits Count Up; it
 * stays still under reduced motion). It only counts when Count Up would land on
 * exactly `text`; otherwise, and without the kit, it is `text` as is.
 */
export function CountText({ to, text, prefix = '', suffix = '' }: { to: number; text: string; prefix?: string; suffix?: string }) {
    const kit = useKit();
    const decimals = (String(Math.abs(to)).split('.')[1] ?? '').length;
    const lands = `${prefix}${to < 0 ? '-' : ''}${Math.abs(to).toFixed(decimals)}${suffix}` === text;
    if (!kit || !lands || !Number.isFinite(to)) return <>{text}</>;
    return <kit.CountUp to={to} decimals={decimals} prefix={prefix} suffix={suffix} trigger="load" duration={0.9} />;
}

/**
 * An answer that arrives whole fades in once (React Bits Fade Content). There
 * is no typing effect: only text that really streams uses Streaming Response.
 */
export function Reveal({ children, className }: { children: ReactNode; className?: string }) {
    const kit = useKit();
    if (!kit) return <div className={className}>{children}</div>;
    return (
        <kit.FadeContent trigger="mount" once blur={false} duration={0.45} className={className} data-testid="fade-content">
            {children}
        </kit.FadeContent>
    );
}
