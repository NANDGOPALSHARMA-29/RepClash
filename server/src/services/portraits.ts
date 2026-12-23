import type { Types } from 'mongoose';
import { Journey } from '../models/Campaign';
import worlds from '../data/journey.json';

// Use the same image mapping as the campaign map, including reordered bosses.
export async function portraitsFor(ids: Types.ObjectId[]) {
  const result = new Map<string, string>();
  if (!ids.length) return result;
  const rows = await Journey.find({ userId: { $in: ids }, portrait: { $gt: 0 } })
    .select('userId portrait').lean();
  for (const row of rows) {
    const image = row.portrait && worlds[row.portrait - 1]?.image;
    if (image) result.set(String(row.userId), image);
  }
  return result;
}
