/** The accepted résumé kinds under the upload box (My Skills, Startup Ideas): same two badges as before. */
export function ResumeBadges() {
    return (
        <>
            <span className="px-2 py-0.5 rounded text-caption-1-semibold bg-accent-soft text-accent-ink border border-glass-edge-accent">PDF</span>
            <span className="px-2 py-0.5 rounded text-caption-1-semibold bg-surface-hover text-ink-muted border border-glass-edge">TXT / MD</span>
        </>
    );
}
