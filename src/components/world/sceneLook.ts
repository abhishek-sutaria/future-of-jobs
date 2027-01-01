import { Vector2 } from 'three';

/**
 * The look every terrain material shares, as uniform objects the materials
 * hold by reference (like WorldTerrain's view uniform): writing a value here
 * reaches the peaks, the ground and every stage the same frame.
 *
 * - uLook: 0 = the landing's lines-only map (contour rings, faint field
 *   borders, no AI Exposure colour); 1 = the full-colour landscape. Only the
 *   landing ever moves it; everywhere else it stays 1.
 * - uScan: the scan band that sweeps the terrain on Explore: x = its screen z,
 *   y = how strongly it draws (0 = off). Ahead of the band the map is still the
 *   landing's; behind it, uLook's colour.
 * - uTime: seconds, for the landing rings' slow drift (0 under reduced motion).
 * - uFog: fog near and far distance from the camera, from the scene's fog.
 *
 * Nothing here moves a peak, changes its height or its colour attribute: the
 * shaders only mix how a fragment is shaded.
 */
export const SCAN_OFF = 1e4;

export const lookUniforms = {
    uLook: { value: 1 },
    uScan: { value: new Vector2(SCAN_OFF, 0) },
    uTime: { value: 0 },
    uFog: { value: new Vector2(20, 120) },
};

/**
 * Which role the landing is showing on the map, and how bright its rings are.
 * WorldTerrain turns the key into its region's instance uniform each frame.
 */
export const landingFocus = {
    key: null as string | null,
    amount: 0,
};

/** Back to the plain landscape: full colour, no band, no landing highlight. */
export function resetLook(): void {
    lookUniforms.uLook.value = 1;
    lookUniforms.uScan.value.set(SCAN_OFF, 0);
    landingFocus.key = null;
    landingFocus.amount = 0;
}
