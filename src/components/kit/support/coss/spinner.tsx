/**
 * Support file for the kit Drawer (revamp Step 3).
 *
 * Source:   https://coss.com/ui/r/spinner.json (coss ui registry, dependency of drawer), fetched 2026-12-20;
 *           file content copied unchanged (commit fe2e22d), then the edits below.
 * Library:  coss ui (https://coss.com/ui), Cal.com, Inc.
 * License:  MIT (https://github.com/cosscom/ui)
 *
 * Changes from the published source:
 * - 'lucide-react' Loader2Icon replaced by the same icon drawn inline (lucide loader-circle path, ISC licence),
 *   so no icon pack is added.
 * - `motion-reduce:animate-none` added (prefers-reduced-motion).
 */
/* ---- source file: registry/default/ui/spinner.tsx ---- */
import type React from "react";
import { cn } from "../utils";

export function Spinner({
  className,
  ...props
}: React.ComponentProps<"svg">): React.ReactElement {
  return (
    <svg
      aria-label="Loading"
      className={cn("animate-spin motion-reduce:animate-none", className)}
      fill="none"
      role="status"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  );
}
