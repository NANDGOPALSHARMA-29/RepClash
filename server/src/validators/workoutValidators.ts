import { z } from 'zod';

export const createWorkoutSchema = z.object({
  ownerId: z.string().regex(/^[a-f0-9]{24}$/i).optional(),
  clientSessionId: z.string().trim().min(4).max(128).refine(id => !id.startsWith('journey-')),
  campaignQuest: z.never().optional(),
  cameraCounted: z.boolean().optional(),
  ghostTarget: z
    .object({
      reps: z.number().int().positive().max(100000),
      duration: z.number().int().positive().max(86400),
    })
    .optional(),
  reps: z.coerce.number().int().min(0).max(100000),
  duration: z.coerce.number().int().min(0).max(86400),
  startedAt: z.string().datetime({ offset: true }),
  completedAt: z.string().datetime({ offset: true }),
});

export type CreateWorkoutInput = z.infer<typeof createWorkoutSchema>;
