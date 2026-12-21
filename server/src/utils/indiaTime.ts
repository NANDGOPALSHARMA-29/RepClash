// India observes UTC+05:30 year-round. Apply the shift only for calendar calculations.
export const INDIA_ZONE = 'Asia/Kolkata';
export const DAY = 86400000;
const OFFSET = 330 * 60000;
export const indiaDate = (time: number) => new Date(time + OFFSET);
export const dateKey = (time: number) => indiaDate(time).toISOString().slice(0, 10);
export const dayStart = (day: string) => Date.parse(day) - OFFSET;
export function morningDate(time: number) {
  const hour = indiaDate(time).getUTCHours();
  return hour >= 5 && hour < 12 ? dateKey(time) : undefined;
}
