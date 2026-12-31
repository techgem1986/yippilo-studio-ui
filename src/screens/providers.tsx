import { HttpProvidersScreen } from './http-providers';

/**
 * AI Providers (persona 2, /admin/providers). The provider hub is platform-wide after the workspace
 * removal: changes to providers, credentials, models and task routing apply to every user account.
 */
export function AdminProvidersScreen() {
  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-violet/25 bg-violet/10 px-3 py-2 text-[11px] leading-relaxed text-violet-text">
        Platform-wide configuration — providers, API keys, models and task routing configured here are
        used for every user account.
      </div>
      <HttpProvidersScreen />
    </div>
  );
}
