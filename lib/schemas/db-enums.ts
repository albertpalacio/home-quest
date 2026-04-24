import { z } from 'zod';

export const questCategorySchema = z.enum([
  'plumbing',
  'electrical',
  'hvac',
  'pool',
  'yard',
  'interior',
  'bathroom',
  'garage',
  'roof',
  'exterior',
  'safety',
]);

export const questTierSchema = z.enum([
  'quick_job',
  'weekend_job',
  'big_job',
  'investigate',
  'hire_pro',
]);

export const questCadenceSchema = z.enum([
  'monthly',
  'quarterly',
  'semiannual',
  'annual',
  'biennial',
]);

export const userQuestStatusSchema = z.enum([
  'todo',
  'in_progress',
  'completed',
  'skipped',
]);

export const questPhotoPhaseSchema = z.enum([
  'before',
  'during',
  'after',
  'receipt',
]);

export const receiptCategorySchema = questCategorySchema;

export const inspectionDocumentStatusSchema = z.enum([
  'uploaded',
  'parsing',
  'parsed',
  'failed',
]);

export type QuestCategory = z.infer<typeof questCategorySchema>;
export type QuestTier = z.infer<typeof questTierSchema>;
export type QuestCadence = z.infer<typeof questCadenceSchema>;
export type UserQuestStatus = z.infer<typeof userQuestStatusSchema>;
export type QuestPhotoPhase = z.infer<typeof questPhotoPhaseSchema>;
export type ReceiptCategory = z.infer<typeof receiptCategorySchema>;
export type InspectionDocumentStatus = z.infer<
  typeof inspectionDocumentStatusSchema
>;
