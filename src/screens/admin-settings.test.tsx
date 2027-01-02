import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AdminSettingsScreen } from './admin-settings';

const mocks = vi.hoisted(() => ({
  systemSettings: vi.fn(),
  listSocialOAuthApps: vi.fn(),
  getMediaDelivery: vi.fn(),
  updateQualityGate: vi.fn(),
}));
vi.mock('@/api/transport', () => ({ httpClient: mocks }));
vi.mock('@/screens/session-context', () => ({ useSession: () => ({ systemInfo: null }) }));

describe('admin quality gate', () => {
  it('loads the persistent setting and saves an administrator change', async () => {
    const settings = {
      encryptionKeyVersion: 'k1', renderWorkerConcurrency: 2, aiBillingMode: 'HYBRID',
      videoRenderer: 'FFMPEG', storageBucket: 'media', apiMode: 'http', qualityGateEnabled: true,
    };
    mocks.systemSettings.mockResolvedValue(settings);
    mocks.listSocialOAuthApps.mockResolvedValue([]);
    mocks.getMediaDelivery.mockResolvedValue({
      mode: 'TEMPORARY_SIGNED_HOSTING', publicBaseUrl: null, signedUrlTtlSeconds: 900, ready: true,
    });
    mocks.updateQualityGate.mockResolvedValue({ ...settings, qualityGateEnabled: false });
    render(<AdminSettingsScreen />);

    await screen.findByText('k1');
    const control = screen.getByLabelText('Block publishing when quality checks fail');
    expect(control).toBeChecked();
    fireEvent.click(control);
    fireEvent.click(screen.getByRole('button', { name: 'Save quality gate' }));
    await waitFor(() => expect(mocks.updateQualityGate).toHaveBeenCalledWith(false));
    expect(await screen.findByRole('status')).toHaveTextContent('Quality gate setting saved.');
  });
});
