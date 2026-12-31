import type { AdminUsageRangeDto } from '@/api/contracts';
import { Panel, PanelHeader } from '@/components/ui';
import { taskTypeLabel } from '@/data/labels';
import { compact, num, usd } from '@/lib/format';

/** Consumption breakdown table used on the Admin Usage Dashboard. Task rows use creator words. */
export function UsageBreakdownTable({
  title,
  subtitle,
  rows,
}: {
  title: string;
  subtitle: string;
  rows: AdminUsageRangeDto[];
}) {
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
                <th>Tokens</th>
                <th>Cost</th>
                <th>Share</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const label = taskTypeLabel(row.label);
                return (
                  <tr key={row.key}>
                    <td className="max-w-[220px] truncate font-medium" title={label}>
                      {label}
                    </td>
                    <td>{num(row.calls)}</td>
                    <td>{compact(row.inputTokens + row.outputTokens)}</td>
                    <td className="font-semibold" title="Estimated from provider rates and reported usage">
                      {usd(row.totalCost)}
                    </td>
                    <td>{row.sharePercent.toFixed(1)}%</td>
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
