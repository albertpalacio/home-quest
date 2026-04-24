import { z } from 'zod';

export const userTypeSchema = z.enum([
  'just_moved_in',
  'settling_routines',
  'bought_a_flip',
]);

export const houseBasicsSchema = z.object({
  nickname: z.string().min(1, 'Nickname is required').max(80),
  zip: z.string().regex(/^\d{5}$/, 'ZIP must be exactly 5 digits'),
  yearBuilt: z
    .string()
    .trim()
    .optional()
    .refine((value) => !value || /^\d{4}$/.test(value), {
      message: 'Year built must be 4 digits',
    }),
});

export const houseFeaturesSchema = z.object({
  features: z.array(z.string()).default([]),
});

export type UserType = z.infer<typeof userTypeSchema>;
export type HouseBasicsInput = z.infer<typeof houseBasicsSchema>;
export type HouseFeaturesInput = z.infer<typeof houseFeaturesSchema>;
