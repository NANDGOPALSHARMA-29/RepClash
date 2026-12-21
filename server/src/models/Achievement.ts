import { Schema, model } from 'mongoose';
import { z } from 'zod';

const metrics = [
  'streak',
  'total',
  'best',
  'clears',
  'camera',
  'mornings',
  'returns',
  'wins',
  'league',
] as const;
const key = z.string().regex(/^[a-z0-9-]{1,64}$/);
export const equipmentSchema = z
  .object({ badge: key.nullable(), frame: key.nullable(), title: key.nullable() })
  .strict();
export type Equipment = z.infer<typeof equipmentSchema>;
export const definitionSchema = z.object({
  key,
  metric: z.enum(metrics),
  target: z.number().int().positive(),
  name: z.string().min(1).max(60),
  goal: z.string().min(1).max(90),
  rarity: z.string().min(1).max(20),
  icon: key,
  color: z.string().regex(/^#[a-fA-F0-9]{6}$/),
  frame: z.enum(['orbit', 'prism', 'crown']),
  title: z.string().min(1).max(60),
  order: z.number().int(),
});
export type Definition = z.infer<typeof definitionSchema>;
const achievementSchema = new Schema<Definition & { active: boolean }>({
  key: { type: String, required: true, unique: true, immutable: true },
  metric: { type: String, enum: metrics, required: true },
  target: { type: Number, required: true, min: 1 },
  name: { type: String, required: true },
  goal: { type: String, required: true },
  rarity: { type: String, required: true },
  icon: { type: String, required: true },
  color: { type: String, required: true, match: /^#[a-fA-F0-9]{6}$/ },
  frame: { type: String, enum: ['orbit', 'prism', 'crown'], required: true },
  title: { type: String, required: true },
  order: { type: Number, required: true },
  active: { type: Boolean, default: true },
});
achievementSchema.index({ active: 1, order: 1 });
export const Achievement = model('Achievement', achievementSchema);

const unlockSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  key: { type: String, required: true },
  unlockedAt: { type: Date, required: true, default: Date.now },
});
unlockSchema.index({ userId: 1, key: 1 }, { unique: true });
export const AchievementUnlock = model('AchievementUnlock', unlockSchema);
