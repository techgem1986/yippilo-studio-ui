import { useEffect, useState } from 'react';
import type {
  BillingAccountDto,
  CreditBalanceDto,
  CreditTransactionDto,
  ReconciliationEntryDto,
  UsageRecordPageDto,
  UsageSummaryDto,
} from '@/api/contracts';
import { describeHttpError } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { Badge, Panel, PanelHeader, Select, type Tone } from '@/components/ui';
import { dtShort } from '@/lib/format';

const LEDGER_TONE: Record<string, Tone> = {
  BYOK: 'primary',
  MANAGED: 'violet',
};

const OUTCOME_TONE: Record<string, Tone> = {
  RECONCILED: 'success',
  RELEASED: 'neutral',
  REFUNDED: 'warning',
  FAILED: 'danger',
};

/**
 * HTTP-mode Usage & billing screen (T070): usage summary with cost basis, CSV/JSON usage export,
 * separate BYOK/managed billing accounts, managed credits, the immutable transaction ledger and
 * reconciliation history.
 */
export function HttpBillingScreen({ workspaceId }: { workspaceId: string | null }) {
  const [usage, setUsage] = useState<UsageSummaryDto | null>(null);
  const [records, setRecords] = useState<UsageRecordPageDto | null>(null);
  const [accounts, setAccounts] = useState<BillingAccountDto[]>([]);
  const [credits, setCredits] = useState<CreditBalanceDto | null>(null);
  const [transactions, setTransactions] = useState<CreditTransactionDto[]>([]);
  const [transactionTotal, setTransactionTotal] = useState(0);
  const [reconciliation, setReconciliation] = useState<ReconciliationEntryDto[]>([]);
  const [ledgerFilter, setLedgerFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!workspaceId) return;
    let active = true;
    Promise.all([
      httpClient.usageSummary(),
      httpClient.usageRecords(0, 25),
      httpClient.billingAccounts(),
      httpClient.billingCredits(),
      httpClient.billingTransactions({ ledger: ledgerFilter || undefined, size: 50 }),
      httpClient.billingReconciliation(),
    ])
      .then(([summary, usagePage, accountList, creditView, ledgerPage, reconciliations]) => {
        if (!active) return;
        setUsage(summary);
        setRecords(usagePage);
        setAccounts(accountList);
        setCredits(creditView);
        setTransactions(ledgerPage.items);
        setTransactionTotal(ledgerPage.totalElements);
        setReconciliation(reconciliations);
        setError(null);
      })
      .catch((err: unknown) => {
        if (active) setError(describeHttpError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [workspaceId, ledgerFilter]);

  const header = (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Usage &amp; billing</h1>
        <p className="mt-1 text-xs text-muted">
          {transactionTotal} ledger entries · every charge carries its reservation reference
        </p>
      </div>
      <div className="flex items-center gap-2">
        <a
          className="text-[11px] text-primary underline"
          href={httpClient.usageExportUrl('csv')}
          download
        >
          Export usage CSV
        </a>
        <a
          className="text-[11px] text-primary underline"
          href={httpClient.usageExportUrl('json')}
          download
        >
          Export JSON
        </a>
      </div>
    </div>
  );

  if (!workspaceId) {
    return (
      <div className="space-y-5">
        {header}
        <Panel className="p-6 text-xs text-muted">Select a workspace to see its billing.</Panel>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {header}
      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger"
        >
          {error}
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHeader
            title="Usage summary"
            subtitle="Estimated cost is always labelled; actual cost is shown only when provider-reported"
          />
          <div className="space-y-2 px-4 py-4 text-xs">
            <div className="flex justify-between">
              <span className="text-muted">Requests</span>
              <span>{usage?.requests ?? 0}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Input / output tokens</span>
              <span>
                {usage?.inputTokens ?? 0} / {usage?.outputTokens ?? 0}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Estimated cost (USD)</span>
              <span>${(usage?.estimatedCostUsd ?? 0).toFixed(4)} · estimated</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted">Provider-reported cost (USD)</span>
              <span>
                {usage?.actualCostUsd === null || usage?.actualCostUsd === undefined
                  ? 'not reported'
                  : `$${usage.actualCostUsd.toFixed(4)} · actual`}
              </span>
            </div>
          </div>
        </Panel>

        <Panel>
          <PanelHeader
            title="Billing accounts"
            subtitle="BYOK and managed credits keep separate ledgers"
          />
          <div className="divide-y divide-line/70">
            {accounts.map((account) => (
              <div key={account.id} className="flex items-center gap-3 px-4 py-2.5">
                <Badge tone={LEDGER_TONE[account.ledger] ?? 'neutral'}>{account.ledger}</Badge>
                <span className="flex-1 text-xs">{account.currency}</span>
                <span className="text-[11px] text-muted">
                  net position {account.balance.toFixed(4)}
                </span>
              </div>
            ))}
            {accounts.length === 0 ? (
              <p className="px-4 py-6 text-center text-xs text-muted">
                {loading ? 'Loading accounts…' : 'No billing activity recorded yet.'}
              </p>
            ) : null}
            <div className="px-4 py-3 text-[11px] text-muted">
              Managed gateway:{' '}
              {credits?.gatewayConfigured
                ? 'configured'
                : 'not configured (managed calls are refused)'}
              {credits && credits.managedCredits.length > 0
                ? ` · ${credits.managedCredits
                    .map(
                      (position) =>
                        `${position.currency} available ${position.available.toFixed(4)} / reserved ${position.reserved.toFixed(4)}`,
                    )
                    .join(' · ')}`
                : ''}
            </div>
          </div>
        </Panel>
      </div>


      <Panel className="overflow-hidden">
        <PanelHeader
          title="Credit ledger"
          subtitle="Append-only entries: RESERVE → DEBIT/RELEASE, plus REFUND and TOPUP"
          action={
            <Select
              aria-label="Filter ledger"
              value={ledgerFilter}
              onChange={(event) => setLedgerFilter(event.target.value)}
            >
              <option value="">All ledgers</option>
              <option value="BYOK">BYOK</option>
              <option value="MANAGED">Managed</option>
            </Select>
          }
        />
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Type</th>
                <th>Ledger</th>
                <th>Amount</th>
                <th>Reference</th>
                <th>Description</th>
                <th>When</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((entry) => (
                <tr key={entry.id}>
                  <td>
                    <Badge tone={entry.transactionType === 'DEBIT' ? 'primary' : 'neutral'}>
                      {entry.transactionType}
                    </Badge>
                  </td>
                  <td className="text-[11px] text-muted">{entry.ledger}</td>
                  <td className="text-xs">
                    {entry.amount.toFixed(4)} {entry.currency}
                  </td>
                  <td className="font-mono text-[10px] text-muted">
                    {entry.referenceId.slice(0, 8)}…
                  </td>
                  <td className="max-w-md text-[11px] text-muted">{entry.description}</td>
                  <td className="text-[11px] text-muted">{dtShort(entry.createdAt)}</td>
                </tr>
              ))}
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-muted">
                    {loading ? 'Loading ledger…' : 'No ledger entries yet.'}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel className="overflow-hidden">
          <PanelHeader
            title="Reconciliation"
            subtitle="Reserved estimate vs recorded cost per paid operation"
          />
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Outcome</th>
                  <th>Estimated</th>
                  <th>Actual</th>
                  <th>Released</th>
                </tr>
              </thead>
              <tbody>
                {reconciliation.slice(0, 20).map((entry) => (
                  <tr key={entry.id}>
                    <td>
                      <Badge tone={OUTCOME_TONE[entry.outcome] ?? 'neutral'}>{entry.outcome}</Badge>
                    </td>
                    <td className="text-[11px] text-muted">
                      {entry.estimatedAmount.toFixed(4)} {entry.currency}
                    </td>
                    <td className="text-[11px] text-muted">
                      {entry.actualAmount === null || entry.actualAmount === undefined
                        ? '—'
                        : `${entry.actualAmount.toFixed(4)} ${entry.currency}`}
                    </td>
                    <td className="text-[11px] text-muted">
                      {entry.releasedAmount.toFixed(4)} {entry.currency}
                    </td>
                  </tr>
                ))}
                {reconciliation.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-xs text-muted">
                      No reconciliations yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel className="overflow-hidden">
          <PanelHeader title="Usage records" subtitle="Per-call usage with cost basis" />
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>Task</th>
                  <th>Cost</th>
                  <th>Basis</th>
                  <th>When</th>
                </tr>
              </thead>
              <tbody>
                {(records?.items ?? []).slice(0, 20).map((record) => (
                  <tr key={record.id}>
                    <td className="text-[11px]">{record.task}</td>
                    <td className="text-[11px] text-muted">
                      {(record.actualCost ?? record.estimatedCost).toFixed(4)} {record.currency}
                    </td>
                    <td>
                      <Badge tone={record.costType === 'ACTUAL' ? 'success' : 'neutral'}>
                        {record.costType}
                      </Badge>
                    </td>
                    <td className="text-[11px] text-muted">{dtShort(record.createdAt)}</td>
                  </tr>
                ))}
                {records && records.items.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-xs text-muted">
                      No usage records yet.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </div>
  );
}

