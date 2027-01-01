import { SHADER_VISUAL, SHADER_COLORS, SCENE } from '../../config/constants';
import { SCHOOL_SINK } from '../../utils/stageBake';
import { shader } from '../../design/tokens';

/** Region rectangles uploaded to the ground shader (one vec4 each). */
export const MAX_REGIONS = 22;
/** BLS job family blocks uploaded to the ground shader (config/socFamilies.ts). */
export const MAX_FAMILIES = 5;
const f = (n: number) => n.toFixed(4);

// Shared terrain styling, so the peaks and the ground read as the one surface
// the old single-mesh terrain was: dark base, faint grid, height isolines,
// fresnel rim, risk colour rising with height.
const SHARED = /* glsl */ `
  const vec3 TERRAIN_BASE = ${SHADER_COLORS.TERRAIN_BASE};
  const vec3 GRID_COLOR = ${SHADER_COLORS.GRID};
  float gridLine(vec2 xz) {
    vec2 uv = xz / ${f(SCENE.PLANE_SIZE)} + 0.5;
    float gx = step(${f(SHADER_VISUAL.GRID_THRESHOLD)}, fract(uv.x * ${f(SHADER_VISUAL.GRID_FREQUENCY)}));
    float gy = step(${f(SHADER_VISUAL.GRID_THRESHOLD)}, fract(uv.y * ${f(SHADER_VISUAL.GRID_FREQUENCY)}));
    return max(gx, gy);
  }
`;

/**
 * Revamp Step 2 look, shared by the peaks, the ground and the stages
 * (components/world/sceneLook.ts holds the uniforms):
 * - aaLine: a contour or border line that stays about a pixel wide at any
 *   distance (fwidth), so lines are crisp without shimmering.
 * - A soft matte key light from the upper left (KEY_DIR) and a cool rim in the
 *   UI accent. The old point lights never reached these shader materials.
 * - Fog toward the page ground, by distance from the camera.
 * - uLook blends the landing's lines-only map into the full-colour landscape,
 *   and uScan is the band that sweeps the terrain while it does.
 */
export const LOOK = /* glsl */ `
  uniform float uLook;
  uniform vec2 uScan;
  uniform float uTime;
  uniform vec2 uFog;
  const vec3 GROUND_BG = ${shader.GROUND};
  const vec3 LANDING_LINE = ${shader.LANDING_LINE};
  const vec3 SCAN_COLOR = ${shader.SCAN};
  const vec3 RIM_ACCENT = ${shader.RIM_ACCENT};
  const vec3 KEY_DIR = vec3(-0.4581, 0.8144, 0.3563);
  float aaLine(float s, float k) {
    float d = abs(fract(s + 0.5) - 0.5);
    return 1.0 - smoothstep(0.0, fwidth(s) * k, d);
  }
  float keyLight(vec3 n) {
    vec3 up = n.y < 0.0 ? -n : n;
    return 0.72 + 0.4 * max(dot(up, KEY_DIR), 0.0);
  }
  // Behind the scan band the colour has come in as far as uLook; ahead of it the map is still the landing's.
  float lookAt(float z) {
    float passed = 1.0 - smoothstep(uScan.x - 1.5, uScan.x + 1.5, z);
    return uLook * mix(1.0, passed, uScan.y);
  }
  float scanGlow(float z) {
    return (1.0 - smoothstep(0.0, 2.2, abs(z - uScan.x))) * uScan.y;
  }
  float fogAt(vec3 p) {
    return smoothstep(uFog.x, uFog.y, length(cameraPosition - p));
  }
`;

/**
 * World ground to screen ground (sx, sz, tx, tz): identity at the world, and the
 * magnification a flight into a family or field has reached on the way there,
 * so the treemap zooms with the stage it hands over to (utils/stageMap).
 */
const VIEW = /* glsl */ `
  uniform vec4 uView;
  vec3 toScreen(vec3 world) {
    return vec3(uView.x * world.x + uView.z, world.y, uView.y * world.z + uView.w);
  }
`;

export const peakVertexShader = /* glsl */ `
  ${VIEW}
  // Unit bell: x/z in [-1, 1], y in [0, 1]. One instance per role.
  attribute vec4 aPeak;     // world x, world z, footprint radius, height (world units)
  attribute vec3 aColor;    // AI Exposure colour, or the neutral "not scored yet" slate
  attribute float aEmph;    // 1 = full colour, lower = dimmed by the Kelley filter
  attribute float aOut;     // 0 = standing, 1 = left out by the IU school: grey and sunk (eased on the CPU)
  attribute float aIndex;   // instance index within this region, for the hover glow

  uniform float uGroundY;
  uniform float uRegionLift; // 1 = true height; lower = flattened while the world fades out
  uniform float uHover;     // hovered instance index, or -1
  uniform float uFocus;     // the landing's shown instance index, or -1

  varying vec3 vColor;
  varying vec3 vWorld;
  varying vec2 vMap;
  varying float vElev;
  varying float vEmph;
  varying float vOut;
  varying float vHover;
  varying float vFocus;

  void main() {
    float h = aPeak.w * uRegionLift * mix(1.0, ${f(SCHOOL_SINK)}, aOut);
    vec3 map = vec3(aPeak.x + position.x * aPeak.z, uGroundY + position.y * h, aPeak.y + position.z * aPeak.z);
    vec3 world = toScreen(map);
    vMap = map.xz;
    vWorld = world;
    vElev = position.y * h;
    vColor = aColor;
    vEmph = aEmph;
    vOut = aOut;
    vHover = abs(aIndex - uHover) < 0.5 ? 1.0 : 0.0;
    vFocus = abs(aIndex - uFocus) < 0.5 ? 1.0 : 0.0;
    gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.0);
  }
`;

export const peakFragmentShader = /* glsl */ `
  ${SHARED}
  ${LOOK}
  uniform float uFade; // 1 = the world is showing; 0 = gone
  uniform float uFocusAmt; // how bright the landing's shown peak is
  varying vec3 vColor;
  varying vec3 vWorld;
  varying vec2 vMap;
  varying float vElev;
  varying float vEmph;
  varying float vOut;
  varying float vHover;
  varying float vFocus;

  void main() {
    vec3 fdx = dFdx(vWorld);
    vec3 fdy = dFdy(vWorld);
    vec3 normal = normalize(cross(fdx, fdy));
    vec3 viewDir = normalize(cameraPosition - vWorld);

    // Colour rises with height as on the old terrain; small peaks still carry
    // enough of it to be told apart from the ground.
    float heightMix = max(
      smoothstep(${f(SHADER_VISUAL.HEIGHT_MIX_MIN)}, ${f(SHADER_VISUAL.HEIGHT_MIX_MAX)}, vElev),
      0.55 * smoothstep(0.0, 0.25, vElev)
    );
    vec3 color = mix(TERRAIN_BASE, vColor, heightMix * 0.92);
    // Matte: a soft key light, no highlight.
    color *= keyLight(normal);

    color = mix(color, GRID_COLOR, gridLine(vMap) * 0.3);
    // Contours, anti-aliased, a major line every 5th; kept subtle, and off the very foot of each peak.
    float s = vElev * ${f(SHADER_VISUAL.ISOLINE_FREQUENCY)};
    float minor = aaLine(s, 1.0);
    float major = aaLine(s / 5.0, 1.2);
    vec3 isolineColor = mix(${SHADER_COLORS.ISOLINE_DARK}, ${SHADER_COLORS.ISOLINE_BRIGHT}, heightMix);
    color = mix(color, isolineColor, max(minor * 0.14, major * 0.26) * smoothstep(0.0, 0.12, vElev));

    float fresnel = pow(1.0 - abs(dot(normal, viewDir)), 2.0);
    color += RIM_ACCENT * fresnel * 0.16;

    color = mix(TERRAIN_BASE * 0.85, color, vEmph);
    // Left out by the IU school: grey and much darker (the Kelley look above is untouched).
    color = mix(color, mix(TERRAIN_BASE * 0.7, vec3(dot(color, vec3(0.299, 0.587, 0.114))), 0.32), vOut);
    color += vec3(0.16, 0.22, 0.28) * vHover;
    color = mix(color, GROUND_BG, fogAt(vWorld) * 0.45);

    // The landing: contour rings only, drifting slowly; the shown job's rings brighten.
    float sl = s + uTime * 0.09 * (1.0 - uLook);
    float lines = max(max(aaLine(sl, 1.25) * 0.5, aaLine(sl / 5.0, 1.6)), (1.0 - smoothstep(0.0, fwidth(vElev) * 1.6, abs(vElev - 0.035))) * 0.85);
    float focus = vFocus * uFocusAmt;
    vec3 landing = GROUND_BG * 1.15
      + mix(LANDING_LINE, SCAN_COLOR, focus) * lines * (0.55 + 0.45 * smoothstep(0.0, 3.0, vElev)) * (1.0 + 1.2 * focus);
    color = mix(landing, color, lookAt(vWorld.z));
    color += SCAN_COLOR * scanGlow(vWorld.z) * (0.1 + 0.3 * lines);

    gl_FragColor = vec4(color, uFade);
  }
`;

export const groundVertexShader = /* glsl */ `
  ${VIEW}
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    // vWorld stays on the world map's ground: regions, borders and the grid are drawn there.
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * vec4(toScreen(world.xyz), 1.0);
  }
`;

export const groundFragmentShader = /* glsl */ `
  ${SHARED}
  ${LOOK}
  uniform vec4 uRegions[${MAX_REGIONS}];   // x0, z0, x1, z1
  uniform vec4 uFamilies[${MAX_FAMILIES}]; // the five family blocks, x0, z0, x1, z1
  uniform float uHoverRegion;              // index or -1
  uniform float uHoverFamily;              // family index or -1
  uniform vec4 uBounds;                    // world rectangle the regions fill
  uniform float uFade;                     // 1 = the world is showing; 0 = gone
  uniform vec2 uMouse;
  varying vec3 vWorld;

  void main() {
    vec2 p = vWorld.xz;
    vec3 color = TERRAIN_BASE;
    color = mix(color, GRID_COLOR, gridLine(p) * 0.3);

    float region = -1.0;
    float edge = 1e6;
    float famEdge = 1e6;
    for (int i = 0; i < ${MAX_REGIONS}; i++) {
      vec4 r = uRegions[i];
      if (p.x >= r.x && p.x <= r.z && p.y >= r.y && p.y <= r.w) {
        region = float(i);
        edge = min(min(p.x - r.x, r.z - p.x), min(p.y - r.y, r.w - p.y));
        break; // regions never overlap
      }
    }

    if (region >= 0.0) {
      // Alternate a faint lift between neighbours so regions read apart.
      float lift = mod(region, 2.0) < 0.5 ? 0.018 : 0.035;
      color += vec3(lift * 0.8, lift, lift * 1.4);
      float isHover = abs(region - uHoverRegion) < 0.5 ? 1.0 : 0.0;
      color += vec3(0.03, 0.06, 0.09) * isHover;
      // Border drawn on the boundary itself, so every region keeps its full area.
      float border = 1.0 - smoothstep(0.04, 0.16, edge);
      vec3 borderColor = mix(vec3(0.16, 0.3, 0.42), vec3(0.35, 0.75, 0.9), isHover);
      color = mix(color, borderColor, border * (0.55 + 0.45 * isHover));

      // Family blocks: a wider, lighter line on the block boundary, also drawn
      // inside the regions so no region loses area to a gap.
      for (int i = 0; i < ${MAX_FAMILIES}; i++) {
        vec4 r = uFamilies[i];
        if (p.x >= r.x && p.x <= r.z && p.y >= r.y && p.y <= r.w) {
          float fe = min(min(p.x - r.x, r.z - p.x), min(p.y - r.y, r.w - p.y));
          famEdge = fe;
          float famBorder = 1.0 - smoothstep(0.12, 0.42, fe);
          color += vec3(0.03, 0.06, 0.09) * (abs(float(i) - uHoverFamily) < 0.5 ? 1.0 : 0.0);
          color = mix(color, vec3(0.42, 0.68, 0.8), famBorder * 0.6);
          break;
        }
      }
    }

    float mouseDist = distance(p, uMouse);
    color += ${SHADER_COLORS.CURSOR} * smoothstep(${f(SHADER_VISUAL.MOUSE_HIGHLIGHT_FALLOFF)}, 0.0, mouseDist) * 0.2;

    color = mix(color, GROUND_BG, fogAt(vWorld) * 0.45);

    // The landing: only faint field borders and the brighter family lines, anti-aliased.
    float fieldLine = region >= 0.0 ? 1.0 - smoothstep(0.0, fwidth(edge) * 1.8, edge - 0.02) : 0.0;
    float familyLine = famEdge < 1e5 ? 1.0 - smoothstep(0.0, fwidth(famEdge) * 2.4, famEdge - 0.04) : 0.0;
    vec3 landing = GROUND_BG * 1.12 + LANDING_LINE * (fieldLine * 0.16 + familyLine * 0.32);
    color = mix(landing, color, lookAt(p.y));
    // The scan band, grid-scan style: a soft edge with the grid lit up inside it.
    float scanGrid = max(aaLine(p.x / 1.75, 1.0), aaLine(p.y / 1.75, 1.0));
    color += SCAN_COLOR * scanGlow(p.y) * (0.06 + 0.4 * scanGrid);

    // Iteration 2: the ground ends in a crisp edge (it used to fade out past the
    // regions); the plate's wall and shadow (plateWallFragmentShader) hang off it.
    vec2 outside = max(vec2(0.0), max(uBounds.xy - p, p - uBounds.zw));
    float past = length(outside);
    float alpha = 1.0 - smoothstep(0.0, max(fwidth(past), 0.01) * 1.5, past);
    gl_FragColor = vec4(color, alpha * uFade);
  }
`;

/**
 * Iteration 2, the plate's edge: the world map reads as one solid slab. The
 * side walls drop PLATE_DEPTH below the ground (only the wall facing the camera
 * shows) and a soft shadow lies under it. Both go through the same view map
 * as the ground, fade with it, and come in with the landing's colour sweep.
 */
export const plateVertexShader = /* glsl */ `
  ${VIEW}
  attribute float aDrop;   // 0 at the ground's edge, 1 at the bottom of the wall
  varying vec3 vWorld;
  varying float vDrop;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vDrop = aDrop;
    gl_Position = projectionMatrix * viewMatrix * vec4(toScreen(world.xyz), 1.0);
  }
`;

export const plateWallFragmentShader = /* glsl */ `
  ${SHARED}
  ${LOOK}
  uniform float uFade;
  varying vec3 vWorld;
  varying float vDrop;
  void main() {
    // Lit from above: lighter at the top, a fine bright lip on the ground's edge.
    vec3 color = TERRAIN_BASE * mix(1.05, 0.55, vDrop);
    float lip = 1.0 - smoothstep(0.0, 0.08, vDrop);
    color = mix(color, vec3(0.35, 0.62, 0.78), lip * 0.55);
    color = mix(color, GROUND_BG, fogAt(vWorld) * 0.45);
    // The landing: a faint outline only, until the sweep brings the colour in.
    vec3 landing = GROUND_BG * 1.12 + LANDING_LINE * lip * 0.3;
    color = mix(landing, color, lookAt(vWorld.z));
    gl_FragColor = vec4(color, uFade);
  }
`;

export const plateShadowFragmentShader = /* glsl */ `
  ${LOOK}
  uniform float uFade;
  uniform vec4 uBounds;    // the plate's rectangle, x0, z0, x1, z1
  varying vec3 vWorld;
  void main() {
    // Distance outside the plate's rectangle, nudged toward the viewer and away
    // from the key light (upper left), then blurred wide.
    vec2 p = vWorld.xz - vec2(0.8, 1.6);
    vec2 outside = max(vec2(0.0), max(uBounds.xy - p, p - uBounds.zw));
    float shade = 1.0 - smoothstep(0.0, 7.0, length(outside));
    gl_FragColor = vec4(vec3(0.0), shade * shade * 0.55 * uFade * mix(0.35, 1.0, uLook));
  }
`;
