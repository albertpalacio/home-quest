import { z } from 'zod';

export const questTemplateMaterialsSchema = z.object({
  id: z.string().uuid(),
  template_id: z.string().uuid(),
  order: z.number().int(),
  name: z.string(),
  price_text: z.string().nullable(),
  url: z.string().nullable(),
  retailer: z.string().nullable(),
});

export type QuestTemplateMaterialsRow = z.infer<
  typeof questTemplateMaterialsSchema
>;
