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
      { to: '/scripts', label: 'Script Studio', icon: PenLine },
      { to: '/media', label: 'Media library', icon: Images, httpOnly: true },
      { to: '/videos', label: 'Video library', icon: Film },
      { to: '/editor', label: 'Video Editor', icon: Clapperboard },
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
      { to: '/providers', label: 'AI Providers', icon: Plug },
      { to: '/billing', label: 'Usage & billing', icon: Receipt },
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/settings', label: 'Settings', icon: SettingsIcon },
    ],
  },
];

export const TITLES: Record<string, string> = {
  '/': 'Dashboard',
  '/series': 'Content Series Studio',
  '/scripts': 'Script Studio',
  '/media': 'Media library',
  '/videos': 'Video library',
  '/journey': 'Create a video',
  '/editor': 'Video Editor',
  '/platforms': 'Social accounts',
  '/calendar': 'Publishing Calendar',
  '/automation': 'Automation engine',
  '/providers': 'AI Provider Hub',
  '/billing': 'Usage & billing',
  '/analytics': 'Analytics',
  '/settings': 'Settings',
};

export const PALETTE_ENTRIES: PaletteEntry[] = NAV.flatMap((s) => s.items)
  .filter((item) => apiMode === 'http' || !item.httpOnly)
  .map((i) => ({ label: i.label, hint: 'page', to: i.to }));
