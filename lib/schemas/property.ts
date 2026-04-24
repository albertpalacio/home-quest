import { z } from 'zod';

export const propertySchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1),
  address: z.string().optional(),
  createdAt: z.string().datetime({ offset: true }),
});

export type Property = z.infer<typeof propertySchema>;
