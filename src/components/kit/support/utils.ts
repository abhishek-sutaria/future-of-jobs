/**
 * `cn` helper (clsx + tailwind-merge), from beUI's registry item https://beui.dev/r/breadcrumb.json
 * (lib/utils.ts, fetched 2026-12-19; MIT). Unchanged. Also used by kit/Menu.tsx and kit/CommandPalette.tsx,
 * whose sources import the same helper from '@/lib/utils'.
 */
/* ---- source file: lib/utils.ts ---- */
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
