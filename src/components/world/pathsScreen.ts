/** Written by PathArcs each frame, read by WorldMarkers' pointer code (Step 4). */
export const pathsScreen = {
    /** Screen points of each drawn arc, by target key: [x0,y0,x1,y1,...] in CSS px. */
    arcs: new Map<string, Float32Array>(),
    /** Where each target's numbered pin is on screen (its centre, CSS px), by target key. */
    pins: new Map<string, { x: number; y: number }>(),
    /** True once the arcs are on screen (landed and faded in). */
    visible: false,
    /** Set by WorldMarkers just before it drops a hovered card, so the card lingers a moment. */
    hoverOut: false,
    /** The label button that opened the card from the keyboard: focus goes back there. */
    opener: null as HTMLElement | null,
};

/** The label or row that opened the card from the keyboard: focus goes back there when it closes. */
export function setCardOpener(el: HTMLElement | null): void {
    pathsScreen.opener = el;
}
