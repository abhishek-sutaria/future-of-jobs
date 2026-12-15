import React from 'react';

/**
 * Keeps a failure of the path lines to the lines. Without it, a chunk that does
 * not download throws through the Canvas and the whole 3D view gives way to its
 * fallback. React remembers a lazy import that failed, so the lines stay off
 * until a reload, and this stays mounted so that is said only once.
 */
export class LinesBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
    state = { failed: false };

    static getDerivedStateFromError() {
        return { failed: true };
    }

    componentDidCatch(error: unknown) {
        console.warn('[Paths] The path lines could not load; the map works without them.', error);
    }

    render() {
        return this.state.failed ? null : this.props.children;
    }
}
