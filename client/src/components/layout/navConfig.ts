import { Camera, Clock, Home, User } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  accent?: boolean;
}

export const PRIMARY_NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Overview', icon: Home },
  { to: '/workout', label: 'Workout', icon: Camera, accent: true },
  { to: '/history', label: 'History', icon: Clock },
  { to: '/profile', label: 'Profile', icon: User },
];
