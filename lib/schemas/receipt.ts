import { z } from 'zod';

export const receiptSchema = z.object({
  id: z.string().uuid(),
  propertyId: z.string().uuid(),
  title: z.string(),
  amount: z.number().nonnegative(),
  purchasedAt: z.string().datetime({ offset: true }),
  documentUri: z.string().url().optional(),
});

export type Receipt = z.infer<typeof receiptSchema>;
