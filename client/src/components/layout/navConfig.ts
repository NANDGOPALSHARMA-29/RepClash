import { Swords, Dumbbell, Rss, Home, User } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  accent?: boolean;
}

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Home', icon: Home },
  { to: '/activity', label: 'Feed', icon: Rss },
  { to: '/workout', label: 'Train', icon: Dumbbell, accent: true },
  { to: '/clash', label: 'Arena', icon: Swords },
  { to: '/profile', label: 'You', icon: User },
];

export const ARENA = [
  { to: '/clash', label: 'Battles' },
  { to: '/campaign', label: 'Campaign' },
  { to: '/leaderboard', label: 'Leagues' },
];
