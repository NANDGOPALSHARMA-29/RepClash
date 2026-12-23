import { Schema, model } from 'mongoose';

export const reactions = ['fire', 'strong', 'champion', 'respect'] as const;
const participant = {
  post: { type: String, required: true },
  userId: { type: Schema.Types.ObjectId, required: true, ref: 'User' },
} as const;
const applause = new Schema({
  ...participant,
  reaction: { type: String, enum: reactions },
  kudos: Boolean,
});
applause.index({ post: 1, userId: 1 }, { unique: true });
export const Applause = model('Applause', applause);

const comment = new Schema({
  ...participant,
  text: { type: String, required: true, trim: true, maxlength: 280 },
  createdAt: { type: Date, default: Date.now, required: true },
});
comment.index({ post: 1, _id: -1 });
export const Comment = model('ActivityComment', comment);
