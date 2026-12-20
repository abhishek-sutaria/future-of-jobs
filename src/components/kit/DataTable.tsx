/**
 * Kit component (revamp Step 4).
 *
 * Source:   https://www.boardui.com/components/data-table
 * Obtained: registry JSON https://www.boardui.com/r/data-table.json (shadcn registry schema; its one file is the published
 *           example components/application/docs/examples/data-table-example.tsx) and its registry dependency
 *           https://www.boardui.com/r/table.json (./support/table.tsx), fetched 2026-12-20;
 *           file content copied unchanged (commit fcd9a6f), then the edits below.
 * Library:  BoardUI (https://www.boardui.com)
 * License:  MIT (BoardUI free source; terms at https://www.boardui.com/license; the page is a free component, not Pro)
 *
 * Changes from the published source. Kept: the react-aria `Table` primitive (./support/table, real <table> markup,
 * row-header column, keyboard row navigation), the bordered `rounded-2xl` frame, the header cells, the empty-state
 * cell (`renderEmptyState`), the rows' fade-in on arrival (`starting:opacity-0`) and the per-column width classes.
 * - Data: the published example draws a fixed demo (eight customers with avatars, purchases, statuses, prices, seeded
 *   random rows). Here the caller passes `columns` ({ id, header, cell, className, isRowHeader }) and `rows`, and every
 *   row and value comes from the app. The demo data, its seeded RNG, price/initials helpers and avatar assets are removed.
 * - Removed, being demo features the app's lists do not have: the price / product / region / search filters, the
 *   "Total Results" line, row selection and its checkboxes, the purchase Select, the status chips, the row action
 *   buttons and their More menu, pagination, the density Segmented Control and the Skeleton loading rows. With them
 *   go their imports (Avatar, StatusDot, Dropdown, Pagination, Select, Skeleton, Tooltip, Remix icons).
 * - Removed: @tanstack/react-table. It owned the demo's sorting, pagination and selection; the app keeps its own sort
 *   (each list's existing order and sort controls), so rows arrive already sorted and are drawn in that order. No new
 *   dependency is added. With it goes the sortable-header button and its ChevronSortDown (no header sorts here).
 * - `onRowAction`: a row opens something (react-aria `onRowAction`: click, Enter), used where the app's row was a button.
 * - `headerHidden`: the header row stays in the markup for screen readers (its labels visually hidden, the row at zero
 *   height so a fixed-layout table keeps its column widths), for a list whose visible heading sits above the table.
 * - `useTemplateCopy` (BoardUI's template translation hook, a pass-through without its provider) removed.
 * - Colours, edges and radii: unchanged class names (`border-border-table`, `text-text-tertiary`...); they resolve to FOJ
 *   tokens through src/design/boardui-bridge.css. The rows' fade honours prefers-reduced-motion (`motion-reduce:`).
 */
import type { Key, ReactNode } from "react";
import { cx } from "./support/cx";
import { Table, TableBody, TableCell, TableColumn, TableHeader, TableRow } from "./support/table";
import type { TableSize } from "./support/table";

export interface DataTableColumn<T> {
  id: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Width / visibility classes, applied to the header cell and every body cell of the column. */
  className?: string;
  /** The column that names each row (react-aria needs one). */
  isRowHeader?: boolean;
}

export interface DataTableProps<T> {
  "aria-label": string;
  columns: DataTableColumn<T>[];
  rows: readonly T[];
  rowKey: (row: T) => string;
  size?: TableSize;
  /** Shown in the body when there are no rows. */
  emptyState?: ReactNode;
  onRowAction?: (row: T) => void;
  /** Extra attributes for a row (data-*, title). */
  rowProps?: (row: T) => Record<string, string | undefined>;
  headerHidden?: boolean;
  /** Class for the frame (the bordered section). */
  className?: string;
  /** Class for the <table>. */
  tableClassName?: string;
  rowClassName?: string;
}

export function DataTable<T>({
  "aria-label": ariaLabel,
  columns,
  rows,
  rowKey,
  size = "md",
  emptyState,
  onRowAction,
  rowProps,
  headerHidden = false,
  className,
  tableClassName,
  rowClassName,
}: DataTableProps<T>) {
  const byKey = new Map(rows.map((row) => [rowKey(row), row]));
  return (
    <section className={cx("flex w-full flex-col rounded-2xl border border-border-table", className)}>
      <Table
        aria-label={ariaLabel}
        size={size}
        selectionMode="none"
        className={tableClassName}
        onRowAction={onRowAction ? (key: Key) => {
          const row = byKey.get(String(key));
          if (row !== undefined) onRowAction(row);
        } : undefined}
      >
        {/* A hidden header keeps its row (zero height) so a fixed-layout table still takes the column widths. */}
        <TableHeader className={headerHidden ? "[&_th]:h-0 [&_th]:!border-0 [&_th]:!p-0" : undefined}>
          {columns.map((c) => (
            <TableColumn key={c.id} id={c.id} isRowHeader={c.isRowHeader} className={c.className}>
              {headerHidden ? <span className="sr-only">{c.header}</span> : c.header}
            </TableColumn>
          ))}
        </TableHeader>
        <TableBody
          renderEmptyState={emptyState === undefined ? undefined : () => (
            <div className="flex h-24 items-center justify-center text-body-medium text-text-tertiary">{emptyState}</div>
          )}
        >
          {rows.map((row) => {
            const id = rowKey(row);
            return (
              <TableRow
                key={id}
                id={id}
                {...rowProps?.(row)}
                className={cx(
                  "transition-opacity duration-300 ease-out starting:opacity-0 motion-reduce:transition-none",
                  onRowAction && "cursor-pointer hover:bg-background-primary-hover",
                  rowClassName,
                )}
              >
                {columns.map((c) => (
                  <TableCell key={c.id} className={c.className}>
                    {c.cell(row)}
                  </TableCell>
                ))}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </section>
  );
}
