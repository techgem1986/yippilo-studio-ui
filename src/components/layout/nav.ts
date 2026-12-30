import {
  BarChart3,
  CalendarDays,
  Clapperboard,
  Film,
  Images,
  Layers,
  LayoutDashboard,
  PenLine,
  Plug,
  Receipt,
  Settings as SettingsIcon,
  Share2,
  Sparkles,
  Workflow,
} from 'lucide-react';
import { apiMode } from '@/api/transport';
import type { PaletteEntry } from './command-palette';

export interface NavItem {
  to: string;
  label: string;
  icon: typeof Film;
  end?: boolean;
  /** Route backed by the HTTP API only; hidden in prototype/mock mode. */
  httpOnly?: boolean;
}

export const NAV: { group: string; items: NavItem[] }[] = [
  { group: 'Workspace', items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true }] },
  {
    group: 'Studio',
    items: [
      { to: '/journey', label: 'Create a video', icon: Sparkles },
      { to: '/series', label: 'Series', icon: Layers },
      { to: '/scripts', label: 'Script studio', icon: PenLine },
      { to: '/media', label: 'Media library', icon: Images, httpOnly: true },
      { to: '/videos', label: 'Video library', icon: Film },
      { to: '/editor', label: 'Video editor', icon: Clapperboard },
    ],
  },
  {
    group: 'Distribute',
    items: [
      { to: '/platforms', label: 'Social accounts', icon: Share2 },
      { to: '/calendar', label: 'Publishing calendar', icon: CalendarDays },
      { to: '/automation', label: 'Automation', icon: Workflow },
    ],
  },
  {
    group: 'Platform',
    items: [
      { to: '/providers', label: 'AI providers', icon: Plug },
      { to: '/billing', label: 'Usage & billing', icon: Receipt },
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/settings', label: 'Settings', icon: SettingsIcon },
    ],
  },
];

/**
 * One name per route: the sidebar label, the topbar title, the page `<h1>` and the command
 * palette entry all read from `TITLES` so they can never drift apart (CONSIST-001).
 */
export const TITLES: Record<string, string> = Object.fromEntries(
  NAV.flatMap((section) => section.items).map((item) => [item.to, item.label]),
);

export const PALETTE_ENTRIES: PaletteEntry[] = NAV.flatMap((s) => s.items)
  .filter((item) => apiMode === 'http' || !item.httpOnly)
  .map((i) => ({ label: i.label, hint: 'page', to: i.to }));
