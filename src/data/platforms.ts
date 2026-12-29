import type { Platform } from './types';

export interface PlatformMeta {
  label: string;
  provider: 'Google' | 'Meta';
  accountType: string;
  accent: string;
  /** What the operator must set up before the first connect (SRS §13.1). */
  requirement: string;
  scopes: string[];
  /** Capability summary from §5.6. */
  capabilities: { publishing: string; reels: string; metadata: string; notes: string };
  docsHint: string;
}

export const PLATFORM_META: Record<Platform, PlatformMeta> = {
  YOUTUBE: {
    label: 'YouTube',
    provider: 'Google',
    accountType: 'Channel',
    accent: '#ff4d4d',
    requirement: 'Google Cloud project · YouTube Data API v3 enabled · OAuth client ID (Web application)',
    scopes: ['https://www.googleapis.com/auth/youtube.upload', 'https://www.googleapis.com/auth/youtube.readonly', 'openid email'],
    capabilities: {
      publishing: 'Resumable video uploads',
      reels: 'Shorts-format uploads',
      metadata: 'Title, description, tags, privacy',
      notes: 'Dedicated upload quota — retries must respect it (§5.6)',
    },
    docsHint: 'quota allocation is an operational dependency, not a dev task',
  },
  FACEBOOK: {
    label: 'Facebook',
    provider: 'Meta',
    accountType: 'Page',
    accent: '#3b82f6',
    requirement: 'Meta developer app · Facebook Login · Page permissions (pages_show_list, pages_manage_posts)',
    scopes: ['pages_show_list', 'pages_read_engagement', 'pages_manage_posts', 'business_management'],
    capabilities: {
      publishing: 'Page video uploads',
      reels: 'Supported Page Reels',
      metadata: 'Description / title as supported',
      notes: 'Page access token must be verified before publishing',
    },
    docsHint: 'personal profiles cannot publish — a Page is required',
  },
  INSTAGRAM: {
    label: 'Instagram',
    provider: 'Meta',
    accountType: 'Professional account',
    accent: '#e1306c',
    requirement: 'Meta developer app · Instagram professional account · instagram_content_publish permission',
    scopes: ['instagram_basic', 'instagram_content_publish', 'pages_show_list'],
    capabilities: {
      publishing: 'Reels + single media',
      reels: 'Reels',
      metadata: 'Caption + hashtags',
      notes: 'Media must be reachable by Meta during publishing (see media delivery)',
    },
    docsHint: 'needs an eligible professional account linked to a Page',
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

/** §3.2 — how a locally stored file gets to the platform. */
export const MEDIA_DELIVERY_MODES = [
  {
    id: 'DIRECT_HTTPS',
    label: 'Direct public HTTPS storage',
    body: 'Point the workspace at a public bucket/CDN. Simplest, but every render is publicly reachable.',
  },
  {
    id: 'TEMP_HOSTING',
    label: 'Temporary secure media hosting',
    body: 'Recommended: mint an expiring signed URL, validate that the platform can fetch it, then revoke access after publishing.',
  },
  {
    id: 'PUBLISHING_RELAY',
    label: 'Hosted publishing relay',
    body: 'Optional hosted service that pulls from the local instance and re-serves the file to Meta/Google with your token.',
  },
] as const;

export type MediaDeliveryMode = (typeof MEDIA_DELIVERY_MODES)[number]['id'];
