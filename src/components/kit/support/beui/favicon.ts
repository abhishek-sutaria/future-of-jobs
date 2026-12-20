/**
 * Support file for kit/Citations.tsx (revamp Step 3), from beUI's registry item
 * https://beui.dev/r/citations.json (fetched 2026-12-20). License: MIT (beUI, Saurabh Chauhan).
 * Changes: import paths only.
 */
/* ---- source file: lib/favicon.ts ---- */
/** Resolve a website URL to its conventional root favicon location. */
export function getFaviconUrl(value: string) {
  try {
    return new URL("/favicon.ico", value).toString();
  } catch {
    return null;
  }
}
