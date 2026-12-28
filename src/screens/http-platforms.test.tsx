import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MediaDeliveryConfigDto, SocialAccountDto } from '@/api/contracts';
import { HttpApiError } from '@/api/http-client';
import { HttpPlatformsScreen } from './http-platforms';

const httpClientMock = vi.hoisted(() => ({
  listSocialAccounts: vi.fn(),
  startSocialConnect: vi.fn(),
  reconnectSocialAccount: vi.fn(),
  disconnectSocialAccount: vi.fn(),
  getMediaDelivery: vi.fn(),
  updateMediaDelivery: vi.fn(),
}));

vi.mock('@/api/transport', () => ({
  apiMode: 'mock',
  isHttpMode: false,
  httpClient: httpClientMock,
}));

const youtubeAccount: SocialAccountDto = {
  id: 'acct-1',
  workspaceId: 'ws-a',
  platform: 'YOUTUBE',
  externalAccountId: 'UC123',
  accountName: 'Creator Channel',
  accountType: 'Channel',
  authorizationStatus: 'CONNECTED',
  tokenExpiresAt: '2027-01-20T10:00:00Z',
  scopes: ['https://www.googleapis.com/auth/youtube.upload'],
  lastError: null,
  createdAt: '2026-12-26T09:00:00Z',
};

const expiredInstagram: SocialAccountDto = {
  id: 'acct-2',
  workspaceId: 'ws-a',
  platform: 'INSTAGRAM',
  externalAccountId: 'ig-42',
  accountName: 'Studio Reels',
  accountType: 'BUSINESS',
  authorizationStatus: 'EXPIRED',
  tokenExpiresAt: '2026-12-01T10:00:00Z',
  scopes: ['instagram_content_publish'],
  lastError: 'TOKEN_EXPIRED: reconnect required',
  createdAt: '2026-11-01T09:00:00Z',
};

const delivery: MediaDeliveryConfigDto = {
  mode: 'TEMPORARY_SIGNED_HOSTING',
  publicBaseUrl: null,
  signedUrlTtlSeconds: 900,
  reachabilityVerifiedAt: '2026-12-26T11:00:00Z',
  ready: true,
  detail: 'Media delivery reachability was verified.',
};

const updatedDelivery: MediaDeliveryConfigDto = {
  ...delivery,
  mode: 'DIRECT_PUBLIC_HTTPS',
  publicBaseUrl: 'https://media.example.com',
  signedUrlTtlSeconds: 1200,
  ready: false,
  detail: 'Set a public HTTPS base URL for direct public delivery.',
};

beforeEach(() => {
  vi.clearAllMocks();
  httpClientMock.listSocialAccounts.mockResolvedValue([youtubeAccount, expiredInstagram]);
  httpClientMock.getMediaDelivery.mockResolvedValue(delivery);
});

function renderScreen(options: { isAdmin?: boolean; navigate?: (url: string) => void; entry?: string } = {}) {
  return render(
    <MemoryRouter initialEntries={[options.entry ?? '/platforms']}>
      <HttpPlatformsScreen
        workspaceId="ws-a"
        isAdmin={options.isAdmin ?? true}
        navigate={options.navigate}
      />
    </MemoryRouter>,
  );
}

describe('HttpPlatformsScreen', () => {
  it('lists persisted accounts with token status, platform readiness and delivery readiness', async () => {
    renderScreen();
    expect(await screen.findByText('Creator Channel')).toBeInTheDocument();
    expect(screen.getByText('Studio Reels')).toBeInTheDocument();
    expect(screen.getByText('UC123')).toBeInTheDocument();
    expect(screen.getByText('EXPIRED')).toBeInTheDocument();
    expect(screen.getByText(/TOKEN_EXPIRED: reconnect required/)).toBeInTheDocument();
    expect(screen.getByText(/2 accounts · 1 authorized/)).toBeInTheDocument();
    expect(screen.getByText('TEMPORARY_SIGNED_HOSTING')).toBeInTheDocument();
    expect(screen.getByText('ready')).toBeInTheDocument();
    expect(screen.getByText('Media delivery reachability was verified.')).toBeInTheDocument();
    // YouTube has an authorized account; Instagram needs action; Facebook is not connected.
    expect(screen.getAllByText('Ready').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Action needed').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Not connected').length).toBeGreaterThan(0);
  });

  it('starts the OAuth redirect and navigates to the provider authorization URL', async () => {
    const user = userEvent.setup();
    const navigate = vi.fn();
    httpClientMock.startSocialConnect.mockResolvedValue({
      platform: 'FACEBOOK',
      authorizationUrl: 'https://auth.example.com/oauth?state=state-1',
      stateExpiresAt: '2026-12-26T12:00:00Z',
      scopes: ['pages_manage_posts'],
    });
    renderScreen({ navigate });
    await screen.findByText('Creator Channel');

    await user.click(screen.getByRole('button', { name: 'Connect with Meta' }));

    await waitFor(() => expect(httpClientMock.startSocialConnect).toHaveBeenCalledWith('FACEBOOK'));
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith('https://auth.example.com/oauth?state=state-1'),
    );
  });

  it('surfaces an OAuth provider outage instead of fabricating success', async () => {
    const user = userEvent.setup();
    const navigate = vi.fn();
    httpClientMock.startSocialConnect.mockRejectedValue(
      new HttpApiError({
        status: 503,
        code: 'OAUTH_PROVIDER_NOT_CONFIGURED',
        message: 'Google OAuth is not configured.',
      }),
    );
    renderScreen({ navigate });
    await screen.findByText('Creator Channel');

    await user.click(screen.getByRole('button', { name: 'Connect YouTube' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/Google OAuth is not configured/);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('requires confirmation before disconnecting and reloads the account list', async () => {
    const user = userEvent.setup();
    httpClientMock.disconnectSocialAccount.mockResolvedValue(undefined);
    httpClientMock.listSocialAccounts
      .mockResolvedValueOnce([youtubeAccount, expiredInstagram])
      .mockResolvedValueOnce([youtubeAccount]);
    renderScreen();
    await screen.findByText('Studio Reels');

    await user.click(screen.getByRole('button', { name: 'Disconnect Studio Reels' }));
    expect(httpClientMock.disconnectSocialAccount).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Confirm disconnect' }));

    await waitFor(() =>
      expect(httpClientMock.disconnectSocialAccount).toHaveBeenCalledWith('acct-2'),
    );
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'Studio Reels disconnected and tokens revoked.',
      ),
    );
    expect(screen.queryByText('Studio Reels')).not.toBeInTheDocument();
  });

  it('reconciles an expired authorization through reconnect', async () => {
    const user = userEvent.setup();
    httpClientMock.reconnectSocialAccount.mockResolvedValue({
      ...expiredInstagram,
      authorizationStatus: 'CONNECTED',
      tokenExpiresAt: '2027-01-20T10:00:00Z',
    });
    renderScreen();
    await screen.findByText('Studio Reels');

    await user.click(screen.getAllByRole('button', { name: 'Reconnect' })[0]);

    await waitFor(() =>
      expect(httpClientMock.reconnectSocialAccount).toHaveBeenCalledWith('acct-2'),
    );
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Instagram authorization refreshed.'),
    );
  });

  it('lets an ADMIN persist the media-delivery mode and hides the form from members', async () => {
    const user = userEvent.setup();
    httpClientMock.getMediaDelivery
      .mockResolvedValueOnce(delivery)
      .mockResolvedValue(updatedDelivery);
    httpClientMock.updateMediaDelivery.mockResolvedValue(updatedDelivery);
    const { unmount } = renderScreen({ isAdmin: true });
    await screen.findByText('Creator Channel');

    await user.click(screen.getByRole('button', { name: /Direct public HTTPS storage/ }));
    await user.type(screen.getByLabelText(/Public base URL/), 'https://media.example.com');
    const ttl = screen.getByLabelText(/Signed URL lifetime/);
    await user.clear(ttl);
    await user.type(ttl, '1200');
    await user.click(screen.getByRole('button', { name: 'Save media delivery' }));

    await waitFor(() =>
      expect(httpClientMock.updateMediaDelivery).toHaveBeenCalledWith({
        mode: 'DIRECT_PUBLIC_HTTPS',
        publicBaseUrl: 'https://media.example.com',
        signedUrlTtlSeconds: 1200,
      }),
    );
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'Media delivery set to DIRECT_PUBLIC_HTTPS.',
      ),
    );
    // Reloaded configuration reflects what the backend persisted.
    expect(screen.getByLabelText(/Public base URL/)).toHaveValue('https://media.example.com');
    expect(screen.getByText('not ready')).toBeInTheDocument();
    unmount();

    renderScreen({ isAdmin: false });
    await screen.findByText('Creator Channel');
    expect(screen.queryByRole('button', { name: 'Save media delivery' })).not.toBeInTheDocument();
    expect(
      screen.getByText('Only workspace administrators can change the media-delivery mode.'),
    ).toBeInTheDocument();
  });

  it('reports the OAuth callback outcome from the query string and surfaces load errors', async () => {
    const { unmount } = renderScreen({ entry: '/platforms?connected=acct-9' });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Account acct-9 is connected and its tokens are stored encrypted.',
    );
    unmount();

    const denied = renderScreen({ entry: '/platforms?error=access_denied' });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The provider authorization was denied; no account was connected.',
    );
    denied.unmount();

    httpClientMock.listSocialAccounts.mockRejectedValueOnce(
      new HttpApiError({ status: 403, code: 'WORKSPACE_ACCESS_DENIED', message: 'Denied.' }),
    );
    renderScreen();
    expect(await screen.findByRole('alert')).toHaveTextContent(/Denied\..*WORKSPACE_ACCESS_DENIED/);
  });
});
