import { z } from 'zod';

export const journalEntrySchema = z.object({
  id: z.string().uuid(),
  propertyId: z.string().uuid().optional(),
  title: z.string().min(1),
  body: z.string().default(''),
  createdAt: z.string().datetime({ offset: true }),
});

export type JournalEntry = z.infer<typeof journalEntrySchema>;
