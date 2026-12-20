import { INDEX_CONTINENTS, OCCUPATION_INDEX } from '../utils/occupationIndex';

/** IntroModal's heading. The Help menu item that opens it reads the same words. */
export const INTRO_TITLE = 'AI & Future of Work';

/** IntroModal's first line: what the map holds, counted from the data. */
export function introSubtitle(): string {
    return `All ${OCCUPATION_INDEX._meta.counts.occupations} BLS occupations in ${INDEX_CONTINENTS.length} fields · 2025–2035`;
}
