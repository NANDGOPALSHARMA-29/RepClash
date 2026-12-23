import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { Applause, Comment, reactions } from '../models/Activity';
import { feed, names, ownerOf, totals } from '../services/activity';
import { AppError } from '../utils/AppError';

export const activityRouter = Router();
activityRouter.use(requireAuth, (_req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
activityRouter.get('/', async (req, res) => {
  res.json(await feed(req.user!.id, req.query.cursor));
});

const change = z.union([
  // A single picker selection replaces both fields in one write.
  // Older clients can still update either field independently.
  z.object({ reaction: z.enum(reactions).nullable(), kudos: z.boolean() }).strict()
    .refine(value => !value.kudos || value.reaction === null),
  z.object({ reaction: z.enum(reactions).nullable() }).strict(),
  z.object({ kudos: z.boolean() }).strict(),
]);
activityRouter.put('/:post', validateBody(change), async (req, res) => {
  const post = z.string().parse(req.params.post);
  const userId = req.user!.id;
  await ownerOf(post, userId);
  await Applause.updateOne({ post, userId }, { $set: req.body }, { upsert: true });
  res.json((await totals([post], userId))[0]);
});

const objectId = z.string().regex(/^[a-f0-9]{24}$/);
activityRouter.get('/:post/comments', async (req, res) => {
  const post = z.string().parse(req.params.post);
  const viewer = req.user!.id;
  const owner = await ownerOf(post, viewer);
  const cursor = objectId.optional().parse(req.query.cursor);
  const rows = await Comment.find({ post, ...(cursor ? { _id: { $lt: cursor } } : {}) })
    .sort({ _id: -1 }).limit(16).lean();
  const players = await names(rows.map(c => c.userId));
  res.json({
    items: rows.slice(0, 15).map(c => ({
      id: c._id, text: c.text, at: c.createdAt, player: players.get(String(c.userId)),
      canDelete: owner.equals(viewer) || c.userId.equals(viewer),
    })),
    next: rows.length > 15 ? rows[14]!._id : null,
  });
});
activityRouter.post('/:post/comments', validateBody(z.object({ text: z.string().trim().min(1).max(280) }).strict()), async (req, res) => {
  const post = z.string().parse(req.params.post);
  const userId = req.user!.id;
  await ownerOf(post, userId);
  await Comment.create({ post, userId, text: req.body.text });
  res.status(201).json((await totals([post], userId))[0]);
});
activityRouter.delete('/:post/comments/:id', async (req, res) => {
  const post = req.params.post;
  const userId = req.user!.id;
  const _id = objectId.parse(req.params.id);
  const own = await Comment.exists({ post, _id, userId });
  if (!own && !(await ownerOf(post, userId)).equals(userId)) throw new AppError('Unavailable', 404);
  await Comment.deleteOne({ post, _id });
  res.json((await totals([post], userId))[0]);
});
