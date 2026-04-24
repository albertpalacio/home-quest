import { z } from 'zod';

// Full shape of a property row from the database — timestamps are read-only
export const propertiesSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  nickname: z.string(),
  zip: z.string().nullable(),
  year_built: z.number().int().nullable(),
  square_feet: z.number().int().nullable(),
  bedrooms: z.number().int().nullable(),
  bathrooms: z.number().int().nullable(),
  has_pool: z.boolean(),
  garage_spaces: z.number().int().nullable(),
  features: z.record(z.string(), z.unknown()),
  climate_zone: z.string().nullable(),
  // Accept any datetime format Supabase sends — don't force strict ISO
  created_at: z.string(),
  updated_at: z.string(),
});

// Schema for CREATING a new property — no id, no user_id (set by RLS), no timestamps
export const propertiesInsertSchema = propertiesSchema.omit({
  id: true,
  user_id: true,
  created_at: true,
  updated_at: true,
});

// Schema for UPDATING a property — all fields optional, no timestamps
export const propertiesUpdateSchema = propertiesSchema
  .omit({
    id: true,
    user_id: true,
    created_at: true,
    updated_at: true,
  })
  .partial();

export type PropertiesRow = z.infer<typeof propertiesSchema>;
export type PropertiesInsert = z.infer<typeof propertiesInsertSchema>;
export type PropertiesUpdate = z.infer<typeof propertiesUpdateSchema>;
