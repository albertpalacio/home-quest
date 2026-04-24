import { z } from 'zod';

import { receiptCategorySchema } from './db-enums';

export const receiptsSchema = z.object({
  id: z.string().uuid(),
  property_id: z.string().uuid(),
  user_quest_id: z.string().uuid().nullable(),
  vendor: z.string().nullable(),
  amount: z.number().nullable(),
  purchased_at: z.string().date().nullable(),
  storage_path: z.string().nullable(),
  category: receiptCategorySchema.nullable(),
  notes: z.string().nullable(),
});

export type ReceiptsRow = z.infer<typeof receiptsSchema>;
