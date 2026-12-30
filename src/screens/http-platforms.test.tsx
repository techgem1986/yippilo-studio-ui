import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  MediaDeliveryConfigDto,
  SocialAccountDto,
  SocialPlatformReadinessDto,
} from '@/api/contracts';
import { HttpApiError } from '@/api/http-client';
import { HttpPlatformsScreen } from './http-platforms';

const httpClientMock = vi.hoisted(() => ({
  listSocialAccounts: vi.fn(),
  listSocialPlatforms: vi.fn(),
  saveSocialOAuthApp: vi.fn(),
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

const platformReadiness: SocialPlatformReadinessDto[] = [
  {
    platform: 'YOUTUBE',
    provider: 'google',
    configured: true,
    credentialSource: 'APP_SETTINGS',
    redirectUri: 'http://localhost:8080/api/v1/social/youtube/callback',
    scopes: ['https://www.googleapis.com/auth/youtube.upload'],
  },
  {
    platform: 'FACEBOOK',
    provider: 'meta',
    configured: true,
    credentialSource: 'APP_SETTINGS',
    redirectUri: 'http://localhost:8080/api/v1/social/facebook/callback',
    scopes: ['pages_manage_posts'],
  },
  {
    platform: 'INSTAGRAM',
    provider: 'meta',
    configured: true,
    credentialSource: 'APP_SETTINGS',
    redirectUri: 'http://localhost:8080/api/v1/social/instagram/callback',
    scopes: ['instagram_content_publish'],
  },
];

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
  httpClientMock.listSocialPlatforms.mockResolvedValue(platformReadiness);
  httpClientMock.getMediaDelivery.mockResolvedValue(delivery);
});

function renderScreen(
  options: { isAdmin?: boolean; navigate?: (url: string) => void; entry?: string } = {},
) {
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
  it('lists connected accounts per destination with token status and delivery readiness', async () => {
    renderScreen();
    expect(await screen.findByText('Creator Channel')).toBeInTheDocument();
    expect(screen.getByText('Studio Reels')).toBeInTheDocument();
    expect(screen.getByText('UC123')).toBeInTheDocument();
    expect(screen.getByText('EXPIRED')).toBeInTheDocument();
    expect(screen.getByText(/TOKEN_EXPIRED: reconnect required/)).toBeInTheDocument();
    expect(screen.getByText(/2 accounts · 1 authorized/)).toBeInTheDocument();
    expect(screen.getByText('Temporary secure link')).toBeInTheDocument();
    expect(screen.getByText('ready')).toBeInTheDocument();
    expect(screen.getByText('Media delivery reachability was verified.')).toBeInTheDocument();
    // Facebook has no account yet; Instagram needs attention; YouTube is connected.
    expect(screen.getByText('Not connected')).toBeInTheDocument();
    expect(screen.getByText('1 need attention')).toBeInTheDocument();
    expect(screen.getByText('1 connected')).toBeInTheDocument();
  });

  it('connects in one click when the provider app is already configured', async () => {
    const user = userEvent.setup();
    const navigate = vi.fn();
    httpClientMock.startSocialConnect.mockResolvedValue({
      platform: 'YOUTUBE',
      authorizationUrl: 'https://accounts.google.com/o/oauth2/v2/auth?state=state-1',
      stateExpiresAt: '2026-12-26T12:00:00Z',
      scopes: ['https://www.googleapis.com/auth/youtube.upload'],
    });
    renderScreen({ navigate });
    await screen.findByText('Creator Channel');

    await user.click(screen.getByRole('button', { name: 'Connect YouTube' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Using the saved Google app/)).toBeInTheDocument();
    expect(within(dialog).queryByLabelText('Google client secret')).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Connect with Google' }));

    await waitFor(() => expect(httpClientMock.startSocialConnect).toHaveBeenCalledWith('YOUTUBE'));
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith(
        'https://accounts.google.com/o/oauth2/v2/auth?state=state-1',
      ),
    );
    expect(httpClientMock.saveSocialOAuthApp).not.toHaveBeenCalled();
  });

  it('asks for the client ID and secret on first connect, stores them, then connects', async () => {
    const user = userEvent.setup();
    const navigate = vi.fn();
    httpClientMock.listSocialPlatforms
      .mockResolvedValueOnce([
        {
          platform: 'YOUTUBE',
          provider: 'google',
          configured: false,
          credentialSource: 'NONE',
          redirectUri: 'http://localhost:8080/api/v1/social/youtube/callback',
          scopes: [],
        },
        ...platformReadiness.slice(1),
      ])
      .mockResolvedValue(platformReadiness);
    httpClientMock.saveSocialOAuthApp.mockResolvedValue({
      provider: 'google',
      clientId: 'client-1.apps.googleusercontent.com',
      secretConfigured: true,
      source: 'APP_SETTINGS',
      updatedAt: '2026-12-29T10:00:00Z',
    });
    httpClientMock.startSocialConnect.mockResolvedValue({
      platform: 'YOUTUBE',
      authorizationUrl: 'https://accounts.google.com/o/oauth2/v2/auth?state=state-9',
      stateExpiresAt: '2026-12-26T12:00:00Z',
      scopes: ['https://www.googleapis.com/auth/youtube.upload'],
    });
    renderScreen({ navigate });
    await screen.findByText('Creator Channel');

    await user.click(screen.getByRole('button', { name: 'Connect YouTube' }));
    const dialog = await screen.findByRole('dialog');
    // The exact redirect URI the provider app must have registered is shown for copy/paste.
    expect(within(dialog).getByText('http://localhost:8080/api/v1/social/youtube/callback')).toBeInTheDocument();
    const submit = within(dialog).getByRole('button', { name: 'Connect with Google' });
    expect(submit).toBeDisabled();

    await user.type(within(dialog).getByLabelText('Google client ID'), 'client-1.apps.googleusercontent.com');
    await user.type(within(dialog).getByLabelText('Google client secret'), 'GOCSPX-secret');
    expect(submit).toBeEnabled();
    await user.click(submit);

    await waitFor(() =>
      expect(httpClientMock.saveSocialOAuthApp).toHaveBeenCalledWith('google', {
        clientId: 'client-1.apps.googleusercontent.com',
        clientSecret: 'GOCSPX-secret',
      }),
    );
    await waitFor(() => expect(httpClientMock.startSocialConnect).toHaveBeenCalledWith('YOUTUBE'));
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith(
        'https://accounts.google.com/o/oauth2/v2/auth?state=state-9',
      ),
    );
  });

  it('asks a workspace administrator to add the app for members who cannot', async () => {
    const user = userEvent.setup();
    httpClientMock.listSocialPlatforms.mockResolvedValue([
      {
        platform: 'YOUTUBE',
        provider: 'google',
        configured: false,
        credentialSource: 'NONE',
        redirectUri: 'http://localhost:8080/api/v1/social/youtube/callback',
        scopes: [],
      },
      ...platformReadiness.slice(1),
    ]);
    renderScreen({ isAdmin: false });
    await screen.findByText('Creator Channel');

    await user.click(screen.getByRole('button', { name: 'Connect YouTube' }));
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText(/Ask a workspace administrator to add the Google app credentials/),
    ).toBeInTheDocument();
    expect(within(dialog).queryByLabelText('Google client secret')).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Connect with Google' })).toBeDisabled();
  });

  it('lets an ADMIN replace saved credentials, e.g. after rotating the client secret', async () => {
    const user = userEvent.setup();
    const navigate = vi.fn();
    httpClientMock.saveSocialOAuthApp.mockResolvedValue({
      provider: 'google',
      clientId: 'rotated-client',
      secretConfigured: true,
      source: 'APP_SETTINGS',
      updatedAt: '2026-12-29T11:00:00Z',
    });
    httpClientMock.startSocialConnect.mockResolvedValue({
      platform: 'YOUTUBE',
      authorizationUrl: 'https://accounts.google.com/o/oauth2/v2/auth?state=state-2',
      stateExpiresAt: '2026-12-26T12:00:00Z',
      scopes: ['https://www.googleapis.com/auth/youtube.upload'],
    });
    renderScreen({ navigate });
    await screen.findByText('Creator Channel');

    await user.click(screen.getByRole('button', { name: 'Connect YouTube' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByLabelText('Google client secret')).not.toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Replace app credentials' }));
    await user.type(within(dialog).getByLabelText('Google client ID'), 'rotated-client');
    await user.type(within(dialog).getByLabelText('Google client secret'), 'GOCSPX-rotated');
    await user.click(within(dialog).getByRole('button', { name: 'Connect with Google' }));

    await waitFor(() =>
      expect(httpClientMock.saveSocialOAuthApp).toHaveBeenCalledWith('google', {
        clientId: 'rotated-client',
        clientSecret: 'GOCSPX-rotated',
      }),
    );
    await waitFor(() => expect(httpClientMock.startSocialConnect).toHaveBeenCalledWith('YOUTUBE'));
  });

  it('flags a local OAuth stub so demo accounts are not mistaken for real ones', async () => {
    const user = userEvent.setup();
    httpClientMock.listSocialPlatforms.mockResolvedValue([
      {
        ...platformReadiness[0],
        authorizationEndpoint: 'http://127.0.0.1:9999/google-auth',
      },
      ...platformReadiness.slice(1),
    ]);
    renderScreen();
    await screen.findByText('Creator Channel');

    expect(
      screen.getByText(/Local OAuth stub in use — accounts connected here are demo data/),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Connect YouTube' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      /OAuth endpoints are pointed at a local stub \(127\.0\.0\.1:9999\)/,
    );
  });

  it('surfaces a provider outage inside the dialog instead of fabricating success', async () => {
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
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Connect with Google' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      /Google OAuth is not configured/,
    );
    expect(navigate).not.toHaveBeenCalled();
    // The dialog stays usable for a retry.
    expect(within(dialog).getByRole('button', { name: 'Connect with Google' })).toBeEnabled();
  });

  it('warns inside the dialog when the setup status could not be read', async () => {
    const user = userEvent.setup();
    httpClientMock.listSocialPlatforms.mockRejectedValue(
      new HttpApiError({ status: 500, code: 'INTERNAL_ERROR', message: 'Status check failed.' }),
    );
    renderScreen();
    await screen.findByText('Creator Channel');

    await user.click(screen.getByRole('button', { name: 'Connect YouTube' }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      /Couldn.t check the setup status/,
    );
    // The admin can still provide credentials, so the flow never dead-ends.
    expect(within(dialog).getByLabelText('Google client ID')).toBeInTheDocument();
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

    await user.click(screen.getByRole('button', { name: 'Reconnect' }));

    await waitFor(() =>
      expect(httpClientMock.reconnectSocialAccount).toHaveBeenCalledWith('acct-2'),
    );
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('Studio Reels reconnected.'),
    );
  });

  it('lets an ADMIN change the media-delivery mode and hides the form from members', async () => {
    const user = userEvent.setup();
    httpClientMock.getMediaDelivery
      .mockResolvedValueOnce(delivery)
      .mockResolvedValue(updatedDelivery);
    httpClientMock.updateMediaDelivery.mockResolvedValue(updatedDelivery);
    const { unmount } = renderScreen({ isAdmin: true });
    await screen.findByText('Creator Channel');

    await user.click(screen.getByRole('button', { name: 'Change' }));
    await user.click(screen.getByRole('button', { name: /Public link to your storage/ }));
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
        'How your video reaches the platform set to “Public link to your storage”.',
      ),
    );
    // Reloaded configuration reflects what the backend persisted.
    expect(screen.getByText('not ready')).toBeInTheDocument();
    unmount();

    renderScreen({ isAdmin: false });
    await screen.findByText('Creator Channel');
    expect(screen.queryByRole('button', { name: 'Change' })).not.toBeInTheDocument();
    expect(
      screen.getByText('Only workspace administrators can change the media-delivery mode.'),
    ).toBeInTheDocument();
  });

  it('reports the OAuth callback outcome from the query string and surfaces load errors', async () => {
    const { unmount } = renderScreen({ entry: '/platforms?connected=acct-1' });
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Account Creator Channel is connected and its tokens are stored encrypted.',
    );
    unmount();

    const denied = renderScreen({ entry: '/platforms?error=access_denied' });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The authorization was cancelled on the provider screen; no account was connected.',
    );
    denied.unmount();

    httpClientMock.listSocialAccounts.mockRejectedValueOnce(
      new HttpApiError({ status: 403, code: 'WORKSPACE_ACCESS_DENIED', message: 'Denied.' }),
    );
    renderScreen();
    expect(await screen.findByRole('alert')).toHaveTextContent(/Denied\..*WORKSPACE_ACCESS_DENIED/);
  });
});
