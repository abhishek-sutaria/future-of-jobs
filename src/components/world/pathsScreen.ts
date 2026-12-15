/** Written by PathArcs each frame, read by WorldMarkers' pointer code (Step 4). */
export const pathsScreen = {
    /** Screen points of each drawn arc, by target key: [x0,y0,x1,y1,...] in CSS px. */
    arcs: new Map<string, Float32Array>(),
    /** True once the arcs are on screen (landed and faded in). */
    visible: false,
    /** Set by WorldMarkers just before it drops a hovered card, so the card lingers a moment. */
    hoverOut: false,
    /** The label button that opened the card from the keyboard: focus goes back there. */
    opener: null as HTMLElement | null,
};
