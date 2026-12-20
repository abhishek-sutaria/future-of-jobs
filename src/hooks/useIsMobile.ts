import { useEffect, useState } from 'react';

/**
 * Matches Tailwind's `md` breakpoint (768px) so CSS `max-md:` classes and
 * this hook agree on where "mobile" starts. SSR-safe: the initial value is
 * computed lazily so it never touches `window` during a server render.
 */
export function useIsMobile(): boolean {
    return useMedia('(max-width: 767px)');
}

/**
 * A short screen, such as a phone on its side: the `max-height: 480px` the
 * year slider tightens at.
 */
export const SHORT_SCREEN = '(max-height: 480px)';

export function useIsShort(): boolean {
    return useMedia(SHORT_SCREEN);
}

/**
 * Phone chrome: a narrow screen, or a short one (a phone on its side). It is
 * the complement of the `tall` variant (index.css), so CSS and this hook agree:
 * the icon header with the More sheet, the legend folded to a button, the
 * Sources / Status pill in the More sheet.
 */
export function useIsCompact(): boolean {
    const narrow = useIsMobile();
    const short = useIsShort();
    return narrow || short;
}

export function useMedia(query: string): boolean {
    const [matches, setMatches] = useState(
        () => typeof window !== 'undefined' && window.matchMedia?.(query).matches === true
    );

    useEffect(() => {
        const mq = window.matchMedia?.(query);
        if (!mq) return;
        const onChange = (e: MediaQueryListEvent) => setMatches(e.matches);
        mq.addEventListener('change', onChange);
        return () => mq.removeEventListener('change', onChange);
    }, [query]);

    return matches;
}
