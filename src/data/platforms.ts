import type { Platform } from './types';

export interface PlatformMeta {
  label: string;
  provider: 'Google' | 'Meta';
  accountType: string;
  accent: string;
  /** What the creator should expect when they connect (creator words, no integration jargon). */
  requirement: string;
  /** Technical scopes kept for the backend integration layer. */
  scopes: string[];
  /** Plain-language list of what the creator is allowing. */
  permissions: string[];
  /** Capability summary in creator words. */
  capabilities: { publishing: string; reels: string; metadata: string; notes: string };
  docsHint: string;
}

export const PLATFORM_META: Record<Platform, PlatformMeta> = {
  YOUTUBE: {
    label: 'YouTube',
    provider: 'Google',
    accountType: 'Channel',
    accent: '#ff4d4d',
    requirement: 'You will sign in to Google and allow Yippilo to upload videos to your channel.',
    scopes: ['https://www.googleapis.com/auth/youtube.upload', 'https://www.googleapis.com/auth/youtube.readonly', 'openid email'],
    permissions: ['Upload videos to your channel', 'Read your channel name and basic details'],
    capabilities: {
      publishing: 'Upload videos and Shorts',
      reels: 'Shorts format',
      metadata: 'Title, description, tags, privacy',
      notes: 'YouTube limits how many uploads a channel can make in a day, so we space out retries.',
    },
    docsHint: 'Use a channel you own',
  },
  FACEBOOK: {
    label: 'Facebook',
    provider: 'Meta',
    accountType: 'Page',
    accent: '#3b82f6',
    requirement: 'You will sign in to Facebook and allow Yippilo to post to your Page.',
    scopes: ['pages_show_list', 'pages_read_engagement', 'pages_manage_posts', 'business_management'],
    permissions: ['Publish videos to your Page', 'Read your Page name and basic details'],
    capabilities: {
      publishing: 'Page video uploads',
      reels: 'Page Reels',
      metadata: 'Description / title as supported',
      notes: 'The Page connection is checked before every post.',
    },
    docsHint: 'Personal profiles cannot publish — a Page is required',
  },
  INSTAGRAM: {
    label: 'Instagram',
    provider: 'Meta',
    accountType: 'Professional account',
    accent: '#e1306c',
    requirement: 'You will sign in to Instagram and allow Yippilo to publish Reels to your account.',
    scopes: ['instagram_basic', 'instagram_content_publish', 'pages_show_list'],
    permissions: ['Publish Reels and posts to your account', 'Read your account name and basic details'],
    capabilities: {
      publishing: 'Reels and single posts',
      reels: 'Reels',
      metadata: 'Caption and hashtags',
      notes: 'Instagram needs a link it can reach to fetch the finished video (see below).',
    },
    docsHint: 'Needs a professional account linked to a Page',
  },
};

export const PLATFORM_ORDER: Platform[] = ['YOUTUBE', 'FACEBOOK', 'INSTAGRAM'];

/** OAuth developer-app provider key per destination (one app covers Google or Meta platforms). */
export const PLATFORM_PROVIDER_KEY: Record<Platform, 'google' | 'meta'> = {
  YOUTUBE: 'google',
  FACEBOOK: 'meta',
  INSTAGRAM: 'meta',
};

/** True when a provider endpoint points at a local/dev OAuth stub instead of the real provider. */
export function isLocalStubEndpoint(baseUrl?: string | null): boolean {
  if (!baseUrl) return false;
  try {
    const host = new URL(baseUrl).hostname;
    return (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === 'host.docker.internal' ||
      host.endsWith('.local') ||
      host.endsWith('.localhost')
    );
  } catch {
    return false;
  }
}

/** How a locally stored file gets to the platform, in creator words. */
export const MEDIA_DELIVERY_MODES = [
  {
    id: 'DIRECT_HTTPS',
    label: 'Public link to your storage',
    body: 'Point your studio at a public bucket or CDN. Simplest to set up, but every finished video is publicly reachable.',
  },
  {
    id: 'TEMP_HOSTING',
    label: 'Temporary secure link',
    body: 'Recommended: we create a private link that expires, check the platform can fetch it, then revoke it once the post is live.',
  },
  {
    id: 'PUBLISHING_RELAY',
    label: 'Hosted publishing relay',
    body: 'An optional hosted service that fetches the video from your computer and passes it to YouTube or Instagram.',
  },
] as const;

export type MediaDeliveryMode = (typeof MEDIA_DELIVERY_MODES)[number]['id'];
