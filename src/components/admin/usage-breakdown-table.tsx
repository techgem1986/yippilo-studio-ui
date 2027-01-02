import type { AdminUsageBreakdownDto } from '@/api/contracts';
import { Panel, PanelHeader } from '@/components/ui';
import { taskTypeLabel } from '@/data/labels';
import { num, usageText } from '@/lib/format';

/** Consumption breakdown table used on the Admin Usage Dashboard. Task rows use creator words. */
export function UsageBreakdownTable({
  title,
  subtitle,
  rows,
  formatCost,
}: {
  title: string;
  subtitle: string;
  rows: AdminUsageBreakdownDto[];
  formatCost: (usdAmount: number) => string;
}) {
  const showActualCost = rows.some((row) => row.usage.actualCost != null);
  const cost = (amount?: number | null) => (amount == null ? '—' : formatCost(amount));

  return (
    <Panel>
      <PanelHeader title={title} subtitle={subtitle} />
      {rows.length === 0 ? (
        <p className="px-4 py-4 text-xs text-muted">No usage recorded in this range.</p>
      ) : (
        <div className="overflow-x-auto px-1 pb-1">
          <table className="table-base">
            <thead>
              <tr>
                <th>Name</th>
                <th>Calls</th>
                <th>Actual usage</th>
                <th>Estimated usage</th>
                <th>Estimated cost</th>
                {showActualCost ? <th>Actual cost</th> : null}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const label = taskTypeLabel(row.label);
                const { usage } = row;
                return (
                  <tr key={row.key}>
                    <td className="max-w-[220px] truncate font-medium" title={label}>
                      {label}
                    </td>
                    <td>
                      {num(usage.calls)}
                      {usage.failedCalls > 0 ? <span className="text-muted"> ({num(usage.failedCalls)} failed)</span> : null}
                    </td>
                    <td>{usageText(usage.actualUsage)}</td>
                    <td>{usageText(usage.estimatedUsage)}</td>
                    <td
                      className="font-semibold"
                      title={usage.unpricedCalls > 0 ? `${num(usage.unpricedCalls)} calls have no price set` : undefined}
                    >
                      {cost(usage.estimatedCost)}
                      {usage.estimatedCost != null && usage.unpricedCalls > 0 ? ' *' : ''}
                    </td>
                    {showActualCost ? <td className="font-semibold">{cost(usage.actualCost)}</td> : null}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
