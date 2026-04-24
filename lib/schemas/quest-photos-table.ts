import { z } from 'zod';

import { questPhotoPhaseSchema } from './db-enums';

export const questPhotosSchema = z.object({
  id: z.string().uuid(),
  user_quest_id: z.string().uuid(),
  storage_path: z.string(),
  caption: z.string().nullable(),
  taken_at: z.string().datetime({ offset: true }),
  phase: questPhotoPhaseSchema,
});

export type QuestPhotosRow = z.infer<typeof questPhotosSchema>;
