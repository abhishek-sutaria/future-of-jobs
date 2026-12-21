import { useStore } from '../store';
import { NotFoundStacked } from './kit/NotFound';
import { RiBox3Line } from './kit/support/icons';

/**
 * Shared between App.tsx (WebGL unsupported at all, or an uncaught render
 * error) and Landscape.tsx (WebGL context lost on a real device and gave up
 * trying to recover — see MAX_CONTEXT_LOSS_RETRIES there). Same failure
 * shape either way: the 3D canvas is a dead end, but the 2D map never
 * touches WebGL at all (react-simple-maps renders SVG), so it's always a
 * working way out.
 *
 * Drawn with the kit's beUI Not Found block (revamp Step 5): same heading,
 * same line and the same one button as before.
 */
export function WebGLFallback() {
    return (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-900 overflow-y-auto [--pad:1rem] safe-pad">
            {/* Under the phone header and year card there is little room: below 800px of height the card picture
                hides so the title, text and Switch to Map View button stay clear of both. */}
            <NotFoundStacked
                className="max-w-md [@media(max-height:800px)]:[&>[aria-hidden]]:hidden"
                headingLevel={2}
                visual={<RiBox3Line className="size-10 text-ink-muted tall:size-12" aria-hidden="true" />}
                title="3D View Unavailable"
                description="Your browser doesn't support WebGL or the 3D renderer encountered an error. You can still use the 2D map view."
                primary={{ label: 'Switch to Map view', onClick: () => useStore.getState().setMapView('map') }}
            />
        </div>
    );
}
