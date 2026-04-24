import { z } from 'zod';

export const upkeepSchema = z.object({
  id: z.string().uuid(),
  propertyId: z.string().uuid(),
  title: z.string().min(1),
  cadenceDays: z.number().int().positive(),
  lastDoneAt: z.string().datetime({ offset: true }).optional(),
});

export type Upkeep = z.infer<typeof upkeepSchema>;
