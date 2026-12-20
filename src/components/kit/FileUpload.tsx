/**
 * Kit component (revamp Step 3).
 *
 * Source:   https://www.boardui.com/components/file-upload
 * Obtained: registry JSON https://www.boardui.com/r/file-upload.json (shadcn registry schema), fetched 2026-12-20;
 *           file content copied unchanged (commit fe2e22d), then the edits below.
 * Library:  BoardUI (https://www.boardui.com)
 * License:  MIT (BoardUI free source; terms at https://www.boardui.com/license)
 *
 * Changes from the published source (the drop box, its dashed edge that lights on hover and drag,
 * the keyboard opening and the Transitions.dev text reveal are unchanged):
 * - No simulated upload. The published box fakes progress (a timer filling a perimeter ring and a "%" badge)
 *   and then reports "Uploaded successfully!". Here nothing is uploaded: a chosen or dropped file goes straight
 *   to `onFile`, and the box is busy only while the caller says so (`busy`, the résumé reader's real
 *   `isParsing`). The progress path, the "%" badge, the complete phase, the timers, `ringPath`,
 *   `formatFileSize` and `DefaultFileIcon` are removed.
 * - No validation of its own. The published box rejects by extension and by size (8 MB) with its own
 *   messages; here every file goes to the caller, whose checks and messages stay the only ones
 *   (hooks/useResumeInput). `allowedExtensions` / `maxBytes` / `renderFileIcon` / `onUploadComplete`
 *   are replaced by `accept` (the input's accept list), `onFile` and `busy`.
 * - Words: every visible string is passed in by the caller (`title`, `busyTitle`, `hint`, `badges`,
 *   `ariaLabel`), so the box shows the app's own words; it has none of its own.
 * - Icon: '@remixicon/react' RiUploadCloud2Line replaced by the app's IconUpload (ui/Icons); no icon pack is added.
 * - Colours: unchanged class names, pointed at FOJ tokens in src/design/boardui-bridge.css
 *   (file-upload-icon-* added there). With no progress to draw, the busy box keeps the published
 *   solid edge as a plain solid border in the active colour (border-button-active) instead of the SVG ring.
 * - Height: `h-[164px]` -> `min-h-[164px]` so the caller's badges never clip on a narrow phone.
 * - `motion-reduce:transition-none` added after every CSS transition.
 */
/* ---- source file: components/base/file-upload/file-upload.tsx ---- */
"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { IconUpload } from "../ui/Icons";
import { cx } from "./support/cx";

type StaggerState = "shown" | "hiding" | "hidden";

export interface FileUploadProps {
  /** Called with the file the visitor chose or dropped. Nothing is checked here. */
  onFile: (file: File) => void;
  /** True while the caller is reading the file. */
  busy?: boolean;
  /** The input's accept list, e.g. ".txt,.md,.json,.pdf". */
  accept?: string;
  /** Main line while idle. */
  title: ReactNode;
  /** Main line while busy. */
  busyTitle: ReactNode;
  /** Second line while idle. */
  hint?: ReactNode;
  /** Small badges under the hint (the accepted kinds). */
  badges?: ReactNode;
  /** Accessible name of the box and its input. */
  ariaLabel: string;
  className?: string;
}

/** Drives the Transitions.dev text-reveal states defined in globals.css. */
function useStaggerState(active: boolean): StaggerState {
  const [prevActive, setPrevActive] = useState(active);
  const [hiding, setHiding] = useState(false);

  if (prevActive !== active) {
    setPrevActive(active);
    setHiding(!active);
  }

  useEffect(() => {
    if (!hiding) return;
    const timer = setTimeout(() => setHiding(false), 200);
    return () => clearTimeout(timer);
  }, [hiding]);

  return active ? "shown" : hiding ? "hiding" : "hidden";
}

const staggerContainer = (state: StaggerState) =>
  cx("t-stagger", state === "shown" && "is-shown", state === "hiding" && "is-hiding");

export function FileUpload({
  onFile,
  busy = false,
  accept,
  title,
  busyTitle,
  hint,
  badges,
  ariaLabel,
  className,
}: FileUploadProps) {
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const idleReveal = useStaggerState(!busy);
  const busyReveal = useStaggerState(busy);

  return (
    <div
      role="button"
      tabIndex={busy ? -1 : 0}
      aria-label={ariaLabel}
      aria-busy={busy || undefined}
      data-testid="file-upload"
      onClick={() => !busy && inputRef.current?.click()}
      onKeyDown={(event) => {
        if (!busy && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          inputRef.current?.click();
        }
      }}
      onDragOver={(event) => {
        event.preventDefault();
        if (!busy) setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragOver(false);
        const droppedFile = event.dataTransfer.files?.[0];
        if (droppedFile && !busy) onFile(droppedFile);
      }}
      className={cx(
        "group relative min-h-[164px] w-full shrink-0 rounded-2xl outline-none",
        "transition-colors motion-reduce:transition-none duration-300 ease-out",
        busy ? "bg-background-primary-default" : "cursor-pointer bg-background-secondary-default",
        "focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-ground-base focus-visible:ring-border-focus-ring",
        className,
      )}
    >
      <input
        ref={inputRef}
        type="file"
        aria-label={ariaLabel}
        accept={accept}
        className="sr-only"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        onChange={(event) => {
          const selectedFile = event.target.files?.[0];
          event.target.value = "";
          if (selectedFile) onFile(selectedFile);
        }}
      />

      <div
        aria-hidden
        className={cx(
          "pointer-events-none absolute inset-0 rounded-2xl border-2",
          busy ? "border-solid border-border-button-active" : "border-dashed",
          !busy && (dragOver
            ? "border-border-button-active"
            : "border-border-checkbox-default group-hover:border-border-button-active"),
          "transition-[opacity,border-color] motion-reduce:transition-none duration-300 ease-out",
        )}
      />

      <div
        className={cx(
          "absolute inset-0 flex flex-col items-center justify-center gap-3.5 px-4",
          staggerContainer(idleReveal),
          busy && "pointer-events-none",
        )}
      >
        <span className="t-stagger-line t-stagger-line--1 flex size-10 items-center justify-center rounded-full bg-file-upload-icon-background p-2.5">
          <IconUpload
            size={22}
            className="shrink-0 text-file-upload-icon-foreground transition-colors motion-reduce:transition-none duration-150 ease group-hover:text-file-upload-icon-foreground-hover"
            aria-hidden
          />
        </span>
        <div className="flex flex-col items-center gap-2 text-center">
          <p className="t-stagger-line t-stagger-line--2 text-body-medium text-text-primary">{title}</p>
          {hint ? <p className="t-stagger-line t-stagger-line--3 text-body-2-regular text-text-tertiary">{hint}</p> : null}
          {badges ? <div className="t-stagger-line t-stagger-line--3 flex items-center gap-2">{badges}</div> : null}
        </div>
      </div>

      <div
        className={cx(
          "absolute inset-0 flex flex-col items-center justify-center",
          staggerContainer(busyReveal),
          !busy && "pointer-events-none",
        )}
        role="status"
      >
        <span className="t-stagger-line t-stagger-line--1 flex size-10 items-center justify-center rounded-full border border-border-button-default bg-background-primary-default p-2">
          <IconUpload size={22} className="shrink-0 text-accent-500" aria-hidden />
        </span>
        <p className="t-stagger-line t-stagger-line--2 mt-3.5 max-w-[90%] truncate text-body-medium text-text-primary">
          {busy ? busyTitle : null}
        </p>
      </div>
    </div>
  );
}
