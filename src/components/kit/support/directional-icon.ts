/**
 * BoardUI registry dependency of the kit components (revamp Step 1).
 *
 * Obtained: https://www.boardui.com/r/directional-icon.json, fetched 2026-12-19; content copied unchanged, then the edits below.
 * Library:  BoardUI (https://www.boardui.com)
 * License:  MIT (BoardUI free source; terms at https://www.boardui.com/license)
 *
 * Changes from the published source:
 * - Import paths: '@/...' made relative.
 * - Icons: '@remixicon/react' replaced by ./icons (same Remix Icon path data; the brief allows no icon pack).
 */
/* ---- source file: utils/directional-icon.ts ---- */
import {
  RiArrowLeftLine,
  RiArrowLeftSLine,
  RiArrowRightLine,
  RiArrowRightSLine,
  RiSidebarFoldLine,
  RiSidebarUnfoldLine,
} from "./icons";

/** Navigation glyphs mirror; logos, media controls and trend arrows do not. */
const directionalIcons: ReadonlySet<unknown> = new Set([
  RiArrowLeftLine, RiArrowLeftSLine, RiArrowRightLine, RiArrowRightSLine,
  RiSidebarFoldLine, RiSidebarUnfoldLine,
]);

export function directionalIconClass(icon: unknown): string | undefined {
  return directionalIcons.has(icon) ? "rtl:rotate-180" : undefined;
}
