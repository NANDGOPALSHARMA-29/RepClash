import { indiaDate, dateKey, dayStart, DAY } from '../utils/indiaTime';
export const tiers = [
  { name: 'Bronze', color: '#E99B60', description: 'New warriors' },
  { name: 'Silver', color: '#C0CCDD', description: 'Regular players' },
  { name: 'Gold', color: '#FFCE51', description: 'Consistent athletes' },
  { name: 'Platinum', color: '#47E5E0', description: 'Elite competitors' },
  { name: 'Diamond', color: '#779FFF', description: 'Top performers' },
  { name: 'Legend', color: '#C387FF', description: 'The best of the best' },
].map((tier, index) => ({ ...tier, index, reward: 'league-' + tier.name.toLowerCase() }));
export const rules = {
  active: 10,
  mission: 5,
  win: 10,
  promotion: 20,
  demotion: 10,
  minDays: 3,
  minPlayers: 5,
};
export const WEEK = 7 * 86400000;
export function weekStart(now: Date) {
  const sinceMonday = (indiaDate(+now).getUTCDay() + 6) % 7;
  return new Date(dayStart(dateKey(+now)) - sinceMonday * DAY);
}
export function placement({
  tier,
  rank,
  players,
  days,
}: {
  tier: number;
  rank: number;
  players: number;
  days: number;
}) {
  if (players >= 2 && days >= rules.minDays && rank <= Math.ceil((players * rules.promotion) / 100))
    return Math.min(tier + 1, tiers.length - 1);
  if (players >= rules.minPlayers && rank > players - Math.ceil((players * rules.demotion) / 100))
    return Math.max(tier - 1, 0);
  return tier;
}
