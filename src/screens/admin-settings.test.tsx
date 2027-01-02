import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AdminSettingsScreen } from './admin-settings';

const mocks = vi.hoisted(() => ({
  getQualityGate: vi.fn(),
  listSocialOAuthApps: vi.fn(),
  saveSocialOAuthApp: vi.fn(),
  clearSocialOAuthApp: vi.fn(),
  updateQualityGate: vi.fn(),
  getFirebaseStorage: vi.fn(() => Promise.resolve({ configured: false })),
  saveFirebaseStorage: vi.fn(),
  clearFirebaseStorage: vi.fn(),
  getGoogleCloudBilling: vi.fn(() => Promise.resolve({ configured: false })),
  saveGoogleCloudBilling: vi.fn(),
  clearGoogleCloudBilling: vi.fn(),
}));
vi.mock('@/api/transport', () => ({ httpClient: mocks }));

describe('admin quality gate', () => {
  it('loads the persistent setting and saves an administrator change', async () => {
    mocks.getQualityGate.mockResolvedValue({ qualityGateEnabled: true });
    mocks.listSocialOAuthApps.mockResolvedValue([]);
    mocks.updateQualityGate.mockResolvedValue({ qualityGateEnabled: false });
    render(<AdminSettingsScreen />);

    const control = screen.getByLabelText('Block publishing when quality checks fail');
    await waitFor(() => expect(control).toBeChecked());
    fireEvent.click(control);
    fireEvent.click(screen.getByRole('button', { name: 'Save quality gate' }));
    await waitFor(() => expect(mocks.updateQualityGate).toHaveBeenCalledWith(false));
    expect(await screen.findByRole('status')).toHaveTextContent('Quality gate setting saved.');
  });

  it('prepopulates saved client IDs and preserves the stored secret when left blank', async () => {
    const savedApp = {
      provider: 'google' as const,
      clientId: 'existing-google-client',
      secretConfigured: true,
      source: 'APP_SETTINGS' as const,
    };
    mocks.getQualityGate.mockResolvedValue({ qualityGateEnabled: true });
    mocks.listSocialOAuthApps
      .mockResolvedValueOnce([savedApp])
      .mockResolvedValueOnce([{ ...savedApp, clientId: 'updated-google-client' }]);
    mocks.saveSocialOAuthApp.mockResolvedValue({
      ...savedApp,
      clientId: 'updated-google-client',
    });
    render(<AdminSettingsScreen />);

    const clientIds = await screen.findAllByLabelText('Client ID');
    expect(clientIds[0]).toHaveValue('existing-google-client');
    const secrets = screen.getAllByLabelText('Client secret');
    expect(secrets[0]).toHaveValue('');
    expect(secrets[0]).toHaveAttribute('placeholder', 'Stored securely; leave blank to keep');

    fireEvent.change(clientIds[0], { target: { value: 'updated-google-client' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Google app' }));
    await waitFor(() => {
      expect(mocks.saveSocialOAuthApp).toHaveBeenCalledWith('google', {
        clientId: 'updated-google-client',
        clientSecret: '',
      });
    });
  });

  it('only displays the retained configurable settings', async () => {
    mocks.getQualityGate.mockResolvedValue({ qualityGateEnabled: true });
    mocks.listSocialOAuthApps.mockResolvedValue([]);
    render(<AdminSettingsScreen />);

    expect(await screen.findByText('Social OAuth apps')).toBeInTheDocument();
    expect(screen.getByText('Video quality gate')).toBeInTheDocument();
    expect(screen.queryByText('Runtime settings')).not.toBeInTheDocument();
    expect(screen.queryByText('Media delivery')).not.toBeInTheDocument();
    expect(screen.queryByText('Development reset')).not.toBeInTheDocument();
  });
});
