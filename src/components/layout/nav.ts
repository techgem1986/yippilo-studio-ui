import {
  BarChart3,
  BookOpen,
  Film,
  Home,
  Layers,
  Plug,
  Settings as SettingsIcon,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type { PaletteEntry } from './command-palette';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Film;
  end?: boolean;
  /** Shown only to platform administrators (users.role = ADMIN). */
  adminOnly?: boolean;
}

/**
 * Persona navigation (D1/D2): every signed-in account sees the Studio group; platform
 * administrators additionally see the Admin group.
 */
const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: 'Studio',
    items: [
      { to: '/', label: 'Home', icon: Home, end: true },
      { to: '/journey', label: 'Create Video', icon: Sparkles },
      { to: '/series', label: 'Series', icon: Layers },
      { to: '/videos', label: 'Video Library', icon: Film },
      { to: '/settings', label: 'Settings', icon: SettingsIcon },
      { to: '/guide', label: 'Guide', icon: BookOpen },
    ],
  },
  {
    group: 'Admin',
    items: [
      { to: '/admin/usage', label: 'Usage Dashboard', icon: BarChart3, adminOnly: true },
      { to: '/admin/providers', label: 'AI Providers', icon: Plug, adminOnly: true },
      { to: '/admin/settings', label: 'Admin Settings', icon: SlidersHorizontal, adminOnly: true },
    ],
  },
];

/** Navigation sections visible to the given role. */
export function visibleNav(isAdmin: boolean): { group: string; items: NavItem[] }[] {
  return NAV.map((section) => ({
    ...section,
    items: section.items.filter((item) => isAdmin || !item.adminOnly),
  })).filter((section) => section.items.length > 0);
}

/**
 * One name per route: the sidebar label, the topbar title, the page `<h1>` and the command
 * palette entry all read from `TITLES` so they can never drift apart.
 */
export const TITLES: Record<string, string> = Object.fromEntries(
  NAV.flatMap((section) => section.items).map((item) => [item.to, item.label]),
);

export function paletteEntries(isAdmin: boolean): PaletteEntry[] {
  return visibleNav(isAdmin)
    .flatMap((section) => section.items)
    .map((item) => ({ label: item.label, hint: 'page', to: item.to }));
}
