import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { inInr } from '@/lib/format';
import { ProviderBillingSection } from './provider-billing';

const mocks = vi.hoisted(() => ({ adminProviderBilling: vi.fn() }));
vi.mock('@/api/transport', () => ({ httpClient: mocks }));

describe('provider billing section', () => {
  it('shows reported cost and explains providers that cannot report', async () => {
    const base = { consoleUrl: 'https://example.test', fetchedAt: '2026-03-07T12:00:00Z' };
    mocks.adminProviderBilling.mockResolvedValue([
      {
        ...base,
        providerId: '1',
        providerCode: 'huggingface',
        providerName: 'Hugging Face',
        report: { status: 'AVAILABLE', currency: 'USD', totalCost: 2.5, metrics: [], daily: [] },
      },
      {
        ...base,
        providerId: '2',
        providerCode: 'google_gemini',
        providerName: 'Google Gemini',
        report: { status: 'NOT_CONFIGURED', message: 'Configure Google Cloud billing.', metrics: [], daily: [] },
      },
    ]);
    render(<ProviderBillingSection range="LAST_7_DAYS" formatMoney={inInr(90)} />);

    expect(await screen.findByText('₹225.00')).toBeInTheDocument();
    expect(screen.getByText('Configure Google Cloud billing.')).toBeInTheDocument();
    expect(mocks.adminProviderBilling).toHaveBeenCalledWith({ range: 'LAST_7_DAYS', refresh: false });
  });
});
