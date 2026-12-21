import React from 'react';
import { IconTrash } from '../ui/Icons';
import { Empty } from '../ui/EmptyState';
import { RISK_BAND_COLORS } from '../../config/theme';
import type { EnrichedRow } from '../../utils/dashboardSelectors';
import { percentOf } from '../../utils/scoreRounding';
import { DataTable, type DataTableColumn } from '../kit/DataTable';

const RISK_LABEL: Record<string, string> = { safe: 'Safe', hybrid: 'Hybrid', high: 'High AI exposure' };

const RiskBadge: React.FC<{ row: EnrichedRow }> = ({ row }) => {
    if (row.automationCostIndex === null || row.riskBand === null) {
        return <span className="text-[11px] text-gray-400 italic">—</span>;
    }
    const color = RISK_BAND_COLORS[row.riskBand];
    return (
        <span
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold tabular-nums border"
            style={{ color, borderColor: `${color}40`, backgroundColor: `${color}15` }}
        >
            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
            {percentOf(row.automationCostIndex)}% · {RISK_LABEL[row.riskBand]}
        </span>
    );
};

const GrowthCell: React.FC<{ value: number | null }> = ({ value }) => {
    if (value === null) return <span className="text-gray-400">—</span>;
    const positive = value >= 0;
    return (
        <span className={`tabular-nums ${positive ? 'text-emerald-400' : 'text-red-400'}`}>
            {positive ? '+' : ''}{value.toFixed(0)}%
        </span>
    );
};

function formatDate(iso: string): string {
    return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

interface ActivityTableProps {
    rows: EnrichedRow[];
    variant: 'saved' | 'viewed';
    onOpenJob: (jobId: string, jobTitle: string) => void;
    onRemove?: (jobId: string, jobTitle: string) => void;
    emptyMessage: string;
}

/**
 * Saved roles and recently viewed roles, in the kit Data Table (BoardUI): the
 * same columns, cells, breakpoints and row order as before (the rows come
 * sorted and filtered from dashboardSelectors).
 */
export const ActivityTable: React.FC<ActivityTableProps> = ({ rows, variant, onOpenJob, onRemove, emptyMessage }) => {
    if (rows.length === 0) return <Empty>{emptyMessage}</Empty>;

    const columns: DataTableColumn<EnrichedRow>[] = [
        {
            id: 'role',
            header: 'Role',
            isRowHeader: true,
            cell: (row) => (
                <>
                    <button
                        onClick={() => onOpenJob(row.jobId, row.jobTitle)}
                        className="relative text-gray-200 hover:text-white font-medium text-left pointer-coarse:after:absolute pointer-coarse:after:-inset-y-[13px] pointer-coarse:after:-inset-x-1"
                    >
                        {row.jobTitle}
                    </button>
                    {!row.job && <span className="ml-2 text-[11px] text-gray-400 italic">no longer available</span>}
                </>
            ),
        },
        { id: 'cluster', header: 'Cluster', className: 'hidden md:table-cell', cell: (row) => <span className="text-gray-400 text-xs">{row.cluster ?? '—'}</span> },
        { id: 'risk', header: 'AI Exposure', cell: (row) => <RiskBadge row={row} /> },
        { id: 'growth', header: 'Growth', className: 'hidden sm:table-cell', cell: (row) => <span className="text-xs"><GrowthCell value={row.projectedGrowth} /></span> },
        {
            id: 'date',
            header: variant === 'saved' ? 'Saved' : 'Last viewed',
            cell: (row) => (
                <span className="text-gray-400 text-xs tabular-nums">
                    {formatDate(row.createdAt ?? row.lastViewedAt ?? '')}
                    {typeof row.viewCount === 'number' && row.viewCount > 1 && (
                        <span className="ml-1.5 text-gray-400">×{row.viewCount}</span>
                    )}
                </span>
            ),
        },
    ];
    if (variant === 'saved') {
        columns.push({
            id: 'remove',
            header: '',
            className: 'w-10 !px-2',
            cell: (row) => (
                <button
                    onClick={() => onRemove?.(row.jobId, row.jobTitle)}
                    aria-label={`Remove ${row.jobTitle}`}
                    className="relative w-7 h-7 flex items-center justify-center rounded-lg pointer-coarse:after:absolute pointer-coarse:after:-inset-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 transition-colors motion-reduce:transition-none"
                >
                    <IconTrash size={13} />
                </button>
            ),
        });
    }

    return (
        <DataTable
            aria-label={variant === 'saved' ? 'Saved roles' : 'Recently viewed'}
            columns={columns}
            rows={rows}
            rowKey={(row) => row.jobId}
            size="sm"
            rowProps={(row) => ({ 'data-activity-row': row.jobId })}
        />
    );
};
