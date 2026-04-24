import { z } from 'zod';

export const questTemplateStepsSchema = z.object({
  id: z.string().uuid(),
  template_id: z.string().uuid(),
  order: z.number().int(),
  text: z.string(),
});

export type QuestTemplateStepsRow = z.infer<typeof questTemplateStepsSchema>;
