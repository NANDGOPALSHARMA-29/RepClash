import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { CampaignChapter, CampaignChallenge, CampaignLevel, Journey } from '../models/Campaign';
import { complete, completion, goal, progress, start, total, view } from '../services/campaign';
import { AppError } from '../utils/AppError';

export const campaignRouter = Router();
campaignRouter.use(requireAuth);
const worlds = () => CampaignChapter.find().sort({ _id: 1 }).select('-createdAt -updatedAt -__v').lean();
const number = (max: number) => z.coerce.number().int().min(1).max(max);
campaignRouter.get('/map', async (req, res) => {
  const [chapters, state] = await Promise.all([worlds(), progress(req.user!.id)]);
  res.json({ chapters, progress: view(state) });
});
campaignRouter.get('/chapters', async (_req, res) => { res.json(await worlds()); });
campaignRouter.get('/chapters/:chapter/levels', async (req, res) => {
  const chapter = number(10).parse(req.params.chapter);
  res.json(await CampaignLevel.find({ chapter }).sort({ _id: 1 }).select('-createdAt -updatedAt -__v').lean());
});
campaignRouter.get('/progress', async (req, res) => { res.json(view(await progress(req.user!.id))); });
campaignRouter.get('/next', async (req, res) => {
  const p = await progress(req.user!.id);
  const task = p.done < total ? await CampaignChallenge.findById(p.done + 1).select('-tier').lean() : null;
  res.json({ progress: view(p), challenge: task, target: task ? goal(p, task) : null });
});
campaignRouter.get('/levels/:level/challenges', async (req, res) => {
  const level = number(50).parse(req.params.level);
  const p = await progress(req.user!.id);
  if (level > view(p).level) throw new AppError('Finish level ' + (level - 1) + ' first.', 409);
  const tasks = await CampaignChallenge.find({ level }).sort({ _id: 1 })
    .select('-tier -createdAt -updatedAt -__v').lean();
  res.json(tasks.map(t => ({
    ...t, target: goal(p,t), completed: t._id <= p.done, locked: t._id > p.done + 1,
  })));
});
campaignRouter.post('/start', validateBody(z.object({ id: z.number().int().min(0).max(total) }).strict()),
  async (req, res) => { res.json(await start(req.user!.id, req.body.id)); });
campaignRouter.post('/complete', validateBody(completion),
  async (req, res) => { res.json(await complete(req.user!.id, req.body)); });
campaignRouter.post('/claim', validateBody(z.object({ reward: z.number().int().min(0).max(11) }).strict()),
  async (req, res) => {
    const reward = req.body.reward;
    const p = await Journey.findOneAndUpdate(
      { userId: req.user!.id, ...(reward ? { unlocked: reward } : {}) },
      { ...(reward ? { $addToSet: { claimed: reward } } : {}),
        ...(reward <= 10 ? { $set: { portrait: reward } } : {}) },
      { returnDocument: 'after' });
    if (!p) throw new AppError('Reward locked', 409);
    res.json(view(p));
  });
