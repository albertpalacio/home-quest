import { z } from 'zod';

import { inspectionDocumentStatusSchema } from './db-enums';

export const inspectionDocumentsSchema = z.object({
  id: z.string().uuid(),
  property_id: z.string().uuid(),
  file_path: z.string(),
  uploaded_at: z.string().datetime({ offset: true }),
  parsed_at: z.string().datetime({ offset: true }).nullable(),
  status: inspectionDocumentStatusSchema,
  extracted_findings: z.record(z.string(), z.unknown()).nullable(),
});

export type InspectionDocumentsRow = z.infer<typeof inspectionDocumentsSchema>;
