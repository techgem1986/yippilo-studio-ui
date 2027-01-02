import { StepHeading } from '@/components/journey/journey-chrome';
import { Badge, Switch } from '@/components/ui';
import { PLATFORM_META } from '@/data/platforms';
import type { Platform } from '@/data/types';

/** A connected social account as the journey needs it (mapped from either transport). */
export interface JourneyAccount {
  id: string;
  platform: Platform;
  accountName: string;
  connected: boolean;
}

/**
 * Step 7 — where the finished videos are published. Several accounts can be switched on; they can
 * also be connected later, so this step never blocks the flow.
 */
export function AccountsStep({
  accounts,
  selectedIds,
  onToggle,
}: {
  accounts: JourneyAccount[];
  selectedIds: string[];
  onToggle: (accountId: string, selected: boolean) => void;
}) {
  const connected = accounts.filter((account) => account.connected);
  const selected = connected.filter((account) => selectedIds.includes(account.id));

  return (
    <div className="space-y-5">
      <StepHeading
        step={7}
        title="Connect Social Accounts"
        hint="Connect and select the social media accounts where you want to publish your content."
      />
      {connected.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-panel2/40 p-5 text-center">
          <p className="text-sm font-medium">No social accounts connected yet</p>
          <p className="mx-auto mt-1 max-w-md text-xs text-muted">
            You can connect your social media accounts later — your series will still be created and its
            videos will wait for a destination.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {connected.map((account) => {
            const checked = selectedIds.includes(account.id);
            const meta = PLATFORM_META[account.platform];
            return (
              <li
                key={account.id}
                className={`flex items-center gap-3 rounded-xl border p-3.5 transition ${
                  checked ? 'border-primary bg-primary/10' : 'border-line bg-panel2/40'
                }`}
              >
                <Switch
                  checked={checked}
                  onChange={(next) => onToggle(account.id, next)}
                  label={`Publish to ${meta.label} ${account.accountName}`}
                />
                <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: meta.accent }} />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">
                    {meta.label}{' '}
                    <span className="font-normal text-muted">{account.accountName}</span>
                  </span>
                </span>
                {checked ? (
                  <Badge tone="primary" className="ml-auto normal-case tracking-normal">
                    Selected
                  </Badge>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[11px] text-muted">
          Use the Connect buttons below to link YouTube, Facebook or Instagram. Leaving this journey
          discards your current selections.
        </p>
        <p className="text-[11px] text-muted">You can connect your social media accounts later.</p>
      </div>

      {connected.length > 0 ? (
        <p className="text-[11px] text-muted">
          {selected.length === 0
            ? 'No account selected yet. Pick at least one to publish automatically.'
            : `Publishing to ${selected.map((account) => `${PLATFORM_META[account.platform].label} · ${account.accountName}`).join(', ')}.`}
        </p>
      ) : null}
    </div>
  );
}
