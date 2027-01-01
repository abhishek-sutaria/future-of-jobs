/**
 * Kit component (revamp Step 3).
 *
 * Source:   https://beui.dev/components/agents/streaming-response
 * Obtained: registry JSON https://beui.dev/r/streaming-response.json (shadcn registry schema) with its lib files (support/beui/), fetched 2026-12-20;
 *           file content copied unchanged (commit fe2e22d), then the edits below.
 * Library:  beUI (https://beui.dev), by Saurabh Chauhan
 * License:  MIT (https://github.com/starc007/ui-components/blob/main/LICENSE; beui.dev: "The public beUI library is MIT licensed")
 *
 * Changes from the published source (the response body, its live region, aria-busy, the
 * data-state and the sources footer are unchanged):
 * - Completion actions removed: copy, retry and the thumbs up / down rating are features the app does
 *   not have, so ResponseAction, the feedback state, useCopy, IconSwap, Tooltip and the props that fed
 *   them (copyText, onCopy, onRetry, feedback, defaultFeedback, onFeedbackChange, showActions,
 *   actionsClassName) are gone, with their strings (copy, copied, retry, helpful, notHelpful).
 *   The sources toggle that sat in that row stays, shown after streaming when `sources` is given
 *   (the app passes none).
 * - Icons: 'lucide-react' ChevronDown replaced by ./support/icons (Remix Icon arrow-down-s-line); no icon pack is added.
 * - shadcn colour names pointed at FOJ token utilities: foreground -> ink, muted-foreground -> ink-muted,
 *   muted -> surface-hover, border -> glass-edge, ring -> accent-ink (same mapping as Step 2's beUI Breadcrumb).
 * - `motion-reduce:transition-none` added after its CSS colour transitions.
 * - Used only where text really arrives in pieces (Startup Ideas' streamed first call); answers that
 *   arrive whole fade in with Fade Content instead.
 * - eslint-disable react-refresh/only-export-components for this vendored file (it exports helpers beside components, as published).
 */
/* eslint-disable react-refresh/only-export-components */
/* ---- source file: components/agents/streaming-response.tsx ---- */
"use client";
// beui.dev/components/agents/streaming-response

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { type ReactNode, useCallback, useId, useState } from "react";
import { RiArrowDownSLine as ChevronDown } from "./support/icons";
import { AgentDisclosure } from "./support/beui/agent-disclosure";
import {
  type CitationItem,
  CitationList,
  CitationStack,
} from "./Citations";
import { EASE_OUT, SPRING_SWAP } from "./support/beui/ease";
import { useMessages } from "./support/beui/i18n";
import { cn } from "./support/utils";

export type StreamingResponseStatus = "streaming" | "complete" | "error";

/** English defaults. Override per instance with `labels`, or app-wide with `LocaleProvider`. */
export const streamingResponseMessages = {
  source: "{count} source",
  sources: "{count} sources",
};

export type StreamingResponseMessages = typeof streamingResponseMessages;

export interface StreamingResponseProps {
  /** Rendered response content. Pass plain text or the output of a Markdown renderer. */
  children: ReactNode;
  /** Stream state; actions appear once it leaves "streaming". Default: "streaming" */
  status?: StreamingResponseStatus;
  /** Optional sources shown as a compact footer disclosure after streaming. */
  sources?: CitationItem[];
  /** Whether the sources list is expanded, for controlled use. */
  sourcesOpen?: boolean;
  /** Whether the sources list starts expanded when uncontrolled. Default: false */
  defaultSourcesOpen?: boolean;
  /** Called with the next state when the sources list expands or collapses. */
  onSourcesOpenChange?: (open: boolean) => void;
  /** Prefix for source row ids that `Citation` markers link to. Generated when omitted. */
  sourceIdPrefix?: string;
  /** Set false when a surrounding conversation log announces streamed text. */
  announce?: boolean;
  /** Override any built-in string. `{count}` fills `source` (one) and `sources` (many). */
  labels?: Partial<StreamingResponseMessages>;
  /** Classes merged onto the root element. */
  className?: string;
  /** Classes merged onto the wrapper around the response content. */
  contentClassName?: string;
}

export function StreamingResponse({
  children,
  status = "streaming",
  sources = [],
  sourcesOpen,
  defaultSourcesOpen = false,
  onSourcesOpenChange,
  sourceIdPrefix,
  announce = true,
  labels,
  className,
  contentClassName,
}: StreamingResponseProps) {
  const t = useMessages("streamingResponse", streamingResponseMessages, labels);
  const reduce = useReducedMotion() ?? false;
  const baseId = useId();
  const [internalSourcesOpen, setInternalSourcesOpen] =
    useState(defaultSourcesOpen);
  const currentSourcesOpen = sourcesOpen ?? internalSourcesOpen;
  const streaming = status === "streaming";
  const hasSources = sources.length > 0;
  const shouldShowActions = !streaming && hasSources;
  const sourcesContentId = `${baseId}-sources`;
  const resolvedSourcePrefix =
    sourceIdPrefix ?? `response-source-${baseId.replace(/:/g, "")}`;

  const setSourcesOpen = useCallback(
    (next: boolean) => {
      if (sourcesOpen === undefined) setInternalSourcesOpen(next);
      onSourcesOpenChange?.(next);
    },
    [onSourcesOpenChange, sourcesOpen],
  );

  return (
    <div
      data-state={status}
      aria-busy={streaming}
      className={cn("w-full", className)}
    >
      <div
        aria-live={announce ? "polite" : "off"}
        className={cn(
          "text-sm leading-6 text-ink/90 [&_a]:font-medium [&_a]:underline [&_a]:underline-offset-4 [&_code]:rounded [&_code]:bg-surface-hover [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.9em] [&_ol]:my-3 [&_ol]:list-decimal [&_ol]:space-y-1 [&_ol]:pl-5 [&_p+p]:mt-3 [&_pre]:my-3 [&_pre]:overflow-x-auto [&_pre]:rounded-xl [&_pre]:border [&_pre]:border-glass-edge [&_pre]:bg-surface-hover/45 [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_ul]:my-3 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5",
          contentClassName,
        )}
      >
        {children}
      </div>

      <AnimatePresence initial={false}>
        {shouldShowActions ? (
          <motion.div
            initial={reduce ? { opacity: 0 } : { opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: reduce ? 0.12 : 0.22, ease: EASE_OUT }}
            className="mt-3"
          >
            <div className="flex items-center gap-0.5">
              {hasSources ? (
                <button
                  type="button"
                  aria-expanded={currentSourcesOpen}
                  aria-controls={sourcesContentId}
                  onClick={() => setSourcesOpen(!currentSourcesOpen)}
                  className="group ml-1 inline-flex min-h-7 items-center gap-2 rounded-full px-1.5 text-xs text-ink-muted outline-none transition-colors motion-reduce:transition-none hover:text-ink focus-visible:ring-2 focus-visible:ring-accent-ink"
                >
                  <CitationStack citations={sources} />
                  <span className="tabular-nums">
                    {t(sources.length === 1 ? "source" : "sources", {
                      count: sources.length,
                    })}
                  </span>
                  <motion.span
                    aria-hidden="true"
                    animate={{ rotate: currentSourcesOpen ? 180 : 0 }}
                    transition={reduce ? { duration: 0 } : SPRING_SWAP}
                    className="text-ink-muted/50 group-hover:text-ink-muted"
                  >
                    <ChevronDown className="size-3" />
                  </motion.span>
                </button>
              ) : null}
            </div>

            {hasSources ? (
              <AgentDisclosure
                id={sourcesContentId}
                open={currentSourcesOpen}
              >
                <CitationList
                  citations={sources}
                  idPrefix={resolvedSourcePrefix}
                  className="mt-2 rounded-2xl border border-glass-edge p-2"
                />
              </AgentDisclosure>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
