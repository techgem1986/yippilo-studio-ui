import { useEffect, useState } from 'react';
import type { UncertainReservationDto } from '@/api/contracts';
import { toErrorBanner } from '@/api/http-client';
import { httpClient } from '@/api/transport';
import { Button, ErrorBanner, Field, Input, Panel, PanelHeader } from '@/components/ui';
import type { BannerError } from '@/components/ui';
import { dtShort } from '@/lib/format';

export function ChargeReview() {
  const [items, setItems] = useState<UncertainReservationDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | BannerError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function load() {
    setItems(await httpClient.listUncertainReservations());
  }

  async function refresh() {
    setBusy(true);
    setError(null);
    try {
      await load();
    } catch (err) {
      setError(toErrorBanner(err));
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    let active = true;
    httpClient.listUncertainReservations()
      .then((result) => { if (active) setItems(result); })
      .catch((err: unknown) => { if (active) setError(toErrorBanner(err)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  async function confirm() {
    if (!selected || !checked || !/^\d{1,8}(\.\d{1,6})?$/.test(amount) || !reason.trim()) {
      setError('Enter the confirmed amount and a reason, and confirm you checked the provider.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await httpClient.confirmProviderCost(selected, Number(amount), reason.trim());
      setItems((current) => current.filter((item) => item.id !== selected));
      setSelected(null);
      setAmount('');
      setReason('');
      setChecked(false);
      setNotice('The confirmed cost was recorded. The generation outcome remains uncertain.');
      await load();
    } catch (err) {
      setError(toErrorBanner(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel>
      <PanelHeader title="AI charges needing review" subtitle="Check the provider’s billing records before confirming a cost." />
      <div className="space-y-3 px-4 py-4 text-xs">
        <p className="text-muted">These calls may have been charged. The reserved estimate is not a confirmed charge and remains in your budget until reviewed.</p>
        <Button size="sm" variant="secondary" disabled={busy || loading} onClick={() => void refresh()}>Refresh charges</Button>
        {error ? <ErrorBanner error={error} /> : null}
        {notice ? <p role="status" className="text-success">{notice}</p> : null}
        {loading ? <p>Loading charges…</p> : items.length === 0 && !error ? <p>No uncertain charges.</p> : null}
        {items.map((item) => (
          <div key={item.id} className="space-y-2 rounded-lg border border-line p-3">
            <p className="font-semibold">{item.task.replace(/_/g, ' ')} · {dtShort(item.createdAt)}</p>
            <p className="break-all text-muted">Account: {item.userId}</p>
            <p className="break-all text-muted">Provider: {item.providerId} · Credential: {item.credentialId}</p>
            <p>Estimated reservation: {item.reservedAmount} {item.currency}</p>
            {selected === item.id ? (
              <div className="space-y-3">
                <Field label={`Confirmed provider cost (${item.currency})`} hint="Enter 0 only if the provider confirms no charge.">
                  <Input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} />
                </Field>
                <Field label="Reason or provider receipt reference">
                  <Input maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
                </Field>
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} />
                  I checked the provider’s billing records.
                </label>
                <div className="flex gap-2">
                  <Button size="sm" variant="primary" disabled={busy} onClick={() => void confirm()}>Record confirmed cost</Button>
                  <Button size="sm" variant="ghost" disabled={busy} onClick={() => setSelected(null)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <Button size="sm" variant="secondary" disabled={busy} onClick={() => {
                setSelected(item.id);
                setAmount('');
                setReason('');
                setChecked(false);
              }}>Review charge</Button>
            )}
          </div>
        ))}
      </div>
    </Panel>
  );
}
