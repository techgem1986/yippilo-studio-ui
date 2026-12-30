import { Download, Wallet } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, Panel, PanelHeader, Progress, StatTile, Tabs, type Tone } from '@/components/ui';
import { LEDGER_LABEL, TRANSACTION_TONE, TRANSACTION_TYPE_LABELS } from '@/data/labels';
import type { Ledger } from '@/data/types';
import { downloadCsv, dtShort, usd } from '@/lib/format';
import { useApp } from '@/store/app-context';

type LedgerTab = 'ALL' | Ledger;

export function BillingScreen() {
  const { db } = useApp();
  const [tab, setTab] = useState<LedgerTab>('ALL');

  const visible = db.transactions.filter((t) => tab === 'ALL' || t.ledger === tab);
  const byokDebits = db.transactions.filter((t) => t.ledger === 'BYOK' && t.amount < 0);
  const byokSpend = Math.abs(byokDebits.reduce((s, t) => s + t.amount, 0));
  const billedByok = db.credentials.filter((c) => c.billingMode === 'BYOK');
  const budgetTotal = billedByok.reduce((s, c) => s + c.monthlyBudgetUsd, 0);
  const budgetSpent = billedByok.reduce((s, c) => s + c.spentUsd, 0);

  function exportCsv() {
    downloadCsv('yippilo-studio-usage.csv', [
      ['id', 'createdAt', 'ledger', 'type', 'amount', 'currency', 'reference', 'description'],
      ...visible.map((t) => [t.id, t.createdAt, t.ledger, t.transactionType, t.amount, t.currency, t.referenceId, t.description]),
    ]);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Usage & billing</h1>
          <p className="mt-1 text-xs text-muted">What you&rsquo;ve spent on your own AI keys, and what is left in your included credits.</p>
        </div>
        <Button variant="secondary" onClick={exportCsv}>
          <Download className="h-4 w-4" /> Export CSV
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile label="Included credits" value={usd(db.managedBalanceUsd)} icon={<Wallet className="h-4 w-4" />} tone="violet" />
        <StatTile label="Spent on your own keys (30d)" value={usd(byokSpend)} icon={<Wallet className="h-4 w-4" />} tone="primary" hint={`${byokDebits.length} charges`} />
        <StatTile label="Budget used" value={`${Math.round((budgetSpent / Math.max(1, budgetTotal)) * 100)}%`} icon={<Wallet className="h-4 w-4" />} tone="warning" hint={`${usd(budgetSpent)} of ${usd(budgetTotal, 0)}`} />
        <StatTile label="Entries" value={db.transactions.length} icon={<Wallet className="h-4 w-4" />} tone="success" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.6fr_1fr]">
        <Panel className="overflow-hidden">
          <PanelHeader
            title="Transactions"
            subtitle="We set money aside before a paid step, then adjust it to what it really cost."
            action={
              <Tabs<LedgerTab>
                value={tab}
                onChange={setTab}
                items={[
                  { value: 'ALL', label: 'All' },
                  { value: 'BYOK', label: 'Your own key' },
                  { value: 'MANAGED', label: 'Included credits' },
                ]}
              />
            }
          />
          <div className="overflow-x-auto">
            <table className="table-base">
              <thead>
                <tr>
                  <th>When</th>
                  <th>What happened</th>
                  <th>Paid with</th>
                  <th className="text-right">Amount</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((t) => (
                  <tr key={t.id} className="hover:bg-panel2/50">
                    <td className="whitespace-nowrap text-[11px] text-muted">{dtShort(t.createdAt)}</td>
                    <td>
                      <Badge tone={TRANSACTION_TONE[t.transactionType] as Tone}>{TRANSACTION_TYPE_LABELS[t.transactionType] ?? t.transactionType}</Badge>
                    </td>
                    <td>
                      <Badge tone={t.ledger === 'MANAGED' ? 'violet' : 'primary'}>{LEDGER_LABEL[t.ledger]}</Badge>
                    </td>
                    <td className={`text-right font-mono text-[11px] ${t.amount < 0 ? 'text-danger' : 'text-success'}`}>
                      {t.amount < 0 ? '−' : '+'}
                      {usd(Math.abs(t.amount), Math.abs(t.amount) < 1 ? 3 : 2)}
                    </td>
                    <td className="max-w-[340px] truncate text-[11px] text-muted">{t.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Provider budgets" subtitle="How much of each monthly budget you have used." />
          <div className="space-y-3 px-4 py-4">
            {db.credentials.map((cred) => {
              const provider = db.providers.find((p) => p.id === cred.providerId);
              const pct = (cred.spentUsd / Math.max(1, cred.monthlyBudgetUsd)) * 100;
              return (
                <div key={cred.id}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="truncate font-medium">{provider?.providerName ?? 'Provider'}</span>
                    <span className="text-muted">
                      {usd(cred.spentUsd)} / {usd(cred.monthlyBudgetUsd, 0)}
                    </span>
                  </div>
                  <Progress value={pct} tone={pct > 85 ? 'danger' : pct > 60 ? 'warning' : 'primary'} />
                  <div className="mt-1 flex items-center justify-between text-[10px] text-muted">
                    <span>{LEDGER_LABEL[cred.billingMode]}</span>
                    <span>{cred.maskedSecret}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
    </div>
  );
}
