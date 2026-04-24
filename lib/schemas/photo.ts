import { z } from 'zod';

export const photoSchema = z.object({
  id: z.string().uuid(),
  questId: z.string().uuid().optional(),
  uri: z.string().url(),
  createdAt: z.string().datetime({ offset: true }),
});

export type Photo = z.infer<typeof photoSchema>;
