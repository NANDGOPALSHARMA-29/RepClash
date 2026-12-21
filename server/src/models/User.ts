import type { Equipment } from './Achievement';
import { Schema, model, type Document, type Types } from 'mongoose';

export interface UserDocument extends Document<Types.ObjectId> {
  equipment?: Equipment;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<UserDocument>(
  {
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

export const User = model<UserDocument>('User', userSchema);

export function toSafeUser(user: UserDocument) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}
