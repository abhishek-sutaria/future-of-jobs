/**
 * Support file for kit/Breadcrumb.tsx (revamp Step 2), from beUI's registry item
 * https://beui.dev/r/breadcrumb.json (fetched 2026-12-19). License: MIT (beUI, Saurabh Chauhan).
 * Changes: import paths only.
 */
/* ---- source file: lib/merge-refs.ts ---- */
import type { Ref } from "react";

/** Points a callback or object ref at `value`. */
export function assignRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (typeof ref === "function") ref(value);
  else if (ref) ref.current = value;
}

/** One callback ref that sets every ref it is given. */
export function mergeRefs<T>(...refs: Array<Ref<T> | undefined>) {
  return (node: T | null) => {
    for (const ref of refs) assignRef(ref, node);
  };
}
