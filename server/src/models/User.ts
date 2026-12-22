import type { Equipment } from './Achievement';
import { randomBytes } from 'node:crypto';
import { Schema, model, type Document, type Types } from 'mongoose';

export interface UserDocument extends Document<Types.ObjectId> {
  publicId: string;
  searchName: string;
  equipment?: Equipment;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

const newPublicId = () => randomBytes(12).toString('hex');
const userSchema = new Schema<UserDocument>(
  {
    publicId: { type: String, default: newPublicId, immutable: true, unique: true, sparse: true },
    searchName: { type: String, index: true },
    equipment: {
      badge: { type: String, default: null },
      frame: { type: String, default: null },
      title: { type: String, default: null },
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 160,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
  },
  {
    timestamps: true,
  },
);

userSchema.pre('validate', function () {
  if (this.name) this.searchName = this.name.toLowerCase();
});
export const User = model<UserDocument>('User', userSchema);

export async function initializeProfiles() {
  await User.createIndexes();
  const missing = { publicId: { $exists: false } };
  for (;;) {
    const batch = await User.find(missing).select('name').limit(500).lean();
    if (!batch.length) return;
    await User.collection.bulkWrite(
      batch.map((user) => ({
        updateOne: {
          filter: { _id: user._id, ...missing },
          update: { $set: { publicId: newPublicId(), searchName: user.name.toLowerCase() } },
        },
      })),
    );
  }
}

export function toSafeUser(user: UserDocument) {
  return {
    id: user._id.toString(),
    publicId: user.publicId,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}
