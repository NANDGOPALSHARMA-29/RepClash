import { Swords, Target, Trophy, Home, User } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  accent?: boolean;
}

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Home', icon: Home },
  { to: '/clash', label: 'Clash', icon: Swords },
  { to: '/leaderboard', label: 'Ranks', icon: Trophy },
  { to: '/missions', label: 'Missions', icon: Target },
  { to: '/profile', label: 'Profile', icon: User },
];
