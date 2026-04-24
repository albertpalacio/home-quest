import * as DocumentPicker from 'expo-document-picker';

import { customTierXpDefaults } from '@/lib/api/quests';
import { getSupabaseClient } from '@/lib/api/supabase';
import {
  type InspectionDocumentsRow,
  inspectionDocumentsSchema,
  type QuestTemplatesRow,
  type UserQuestsRow,
} from '@/lib/schemas';
import type { InspectionCandidate } from '@/lib/utils/inspection-parser';

const INSPECTION_BUCKET = 'inspection-reports';

function isNetworkRequestFailedError(error: unknown) {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const maybeError = error as { message?: unknown };
  const message =
    typeof maybeError.message === 'string' ? maybeError.message : '';

  return message.toLowerCase().includes('network request failed');
}

export type InspectionDocumentWithSignedUrl = InspectionDocumentsRow & {
  signedUrl: string;
};

export type InspectionImportProvenance = {
  documentId?: string;
  documentPath?: string;
  importRunId?: string;
  sourceFingerprint?: string;
  qualityScore?: number;
  mode?: 'fast' | 'full';
};

export type SaveInspectionCandidatesOptions = {
  provenance?: InspectionImportProvenance;
};

export type SaveInspectionCandidatesResult = {
  created: UserQuestsRow[];
  requestedCount: number;
  createdCount: number;
  skippedDuplicateCount: number;
  skippedIdempotentCount: number;
  skippedCount: number;
  firstQuestId: string | null;
};

function arrayBufferToBase64(buffer: ArrayBuffer) {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;

  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }

  return btoa(binary);
}

function sanitizeName(fileName: string) {
  return fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
}

export function createInspectionImportFingerprint(fileBuffer: ArrayBuffer) {
  const bytes = new Uint8Array(fileBuffer);
  let hash = 2166136261;

  for (const byte of bytes) {
    hash ^= byte;
    hash = Math.imul(hash, 16777619);
  }

  return `fnv1a-${(hash >>> 0).toString(16)}`;
}

function normalizeQuestTitle(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseNotesObject(value: string | null) {
  if (!value) {
    return null;
  }

  try {
    const parsed = JSON.parse(value) as unknown;
    if (parsed && typeof parsed === 'object') {
      return parsed as Record<string, unknown>;
    }
  } catch {
    return null;
  }

  return null;
}

function inferDueDateFromLine(line: string) {
  const lowered = line.toLowerCase();
  const now = new Date();

  const plusMonths = (months: number) => {
    const due = new Date(now);
    due.setMonth(due.getMonth() + months);
    return due.toISOString().slice(0, 10);
  };

  if (/(every\s+month|monthly)/.test(lowered)) {
    return plusMonths(1);
  }

  if (/(quarterly|every\s+3\s+months)/.test(lowered)) {
    return plusMonths(3);
  }

  if (/(semi\s*annual|every\s+6\s+months|twice\s+a\s+year)/.test(lowered)) {
    return plusMonths(6);
  }

  if (/(annual|annually|every\s+12\s+months|yearly)/.test(lowered)) {
    return plusMonths(12);
  }

  const monthCount = lowered.match(/every\s+(\d{1,2})\s+months?/);
  if (monthCount) {
    const parsed = Number.parseInt(monthCount[1] ?? '', 10);
    if (!Number.isNaN(parsed) && parsed > 0 && parsed <= 24) {
      return plusMonths(parsed);
    }
  }

  return null;
}

export async function pickInspectionPdf() {
  // 'application/pdf' works on Android and web.
  // On iOS the system picker may still show all files, so we validate after.
  const result = await DocumentPicker.getDocumentAsync({
    type: 'application/pdf',
    copyToCacheDirectory: true,
    multiple: false,
  });

  if (result.canceled) {
    return null;
  }

  const file = result.assets?.[0];
  if (!file) {
    return null;
  }

  // Reject non-PDF files regardless of what the picker allowed.
  const name = (file.name ?? '').toLowerCase();
  const mime = (file.mimeType ?? '').toLowerCase();
  const isPdf =
    mime === 'application/pdf' ||
    mime === 'com.adobe.pdf' ||
    name.endsWith('.pdf');

  if (!isPdf) {
    throw new Error(
      'Only PDF files are supported. Please choose a PDF inspection report.',
    );
  }

  if ((file.size ?? 0) > 50 * 1024 * 1024) {
    throw new Error('PDF exceeds 50MB limit.');
  }

  return file;
}

export async function uploadInspectionDocument(params: {
  propertyId: string;
  fileName: string;
  fileBuffer: ArrayBuffer;
}) {
  const supabase = getSupabaseClient();
  const timestamp = Date.now();
  const safeFileName = sanitizeName(params.fileName);
  const filePath = `${params.propertyId}/${timestamp}-${safeFileName}.pdf`;

  const uploadPayload = new Uint8Array(params.fileBuffer);

  const { error: uploadError } = await supabase.storage
    .from(INSPECTION_BUCKET)
    .upload(filePath, uploadPayload, {
      contentType: 'application/pdf',
      upsert: false,
    });

  if (uploadError) {
    if (isNetworkRequestFailedError(uploadError)) {
      throw new Error(
        'Upload connection failed. Please check network access and retry.',
      );
    }

    throw uploadError;
  }

  const { data, error } = await supabase
    .from('inspection_documents')
    .insert({
      property_id: params.propertyId,
      file_path: filePath,
      status: 'uploaded',
    })
    .select('*')
    .single();

  if (error) {
    throw error;
  }

  return inspectionDocumentsSchema.parse(data);
}

export async function setInspectionDocumentStatus(params: {
  documentId: string;
  status: 'uploaded' | 'parsing' | 'parsed' | 'failed';
  extractedFindings?: Record<string, unknown> | null;
}) {
  const supabase = getSupabaseClient();
  const updatePayload: Record<string, unknown> = {
    status: params.status,
  };

  if (params.status === 'parsed') {
    updatePayload.parsed_at = new Date().toISOString();
    updatePayload.extracted_findings = params.extractedFindings ?? null;
  }

  if (params.status === 'failed') {
    updatePayload.extracted_findings = params.extractedFindings ?? null;
  }

  const { data, error } = await supabase
    .from('inspection_documents')
    .update(updatePayload)
    .eq('id', params.documentId)
    .select('*')
    .single();

  if (error) {
    throw error;
  }

  return inspectionDocumentsSchema.parse(data);
}

export async function listInspectionDocuments(propertyId: string) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('inspection_documents')
    .select('*')
    .eq('property_id', propertyId)
    .order('uploaded_at', { ascending: false });

  if (error) {
    throw error;
  }

  const rows = inspectionDocumentsSchema.array().parse(data ?? []);
  const withSignedUrls = await Promise.all(
    rows.map(async (row) => {
      const { data: signed, error: signedError } = await supabase.storage
        .from(INSPECTION_BUCKET)
        .createSignedUrl(row.file_path, 60 * 60);

      if (signedError || !signed?.signedUrl) {
        throw signedError ?? new Error('Unable to sign inspection report URL');
      }

      return {
        ...row,
        signedUrl: signed.signedUrl,
      };
    }),
  );

  return withSignedUrls as InspectionDocumentWithSignedUrl[];
}

export async function extractInspectionTextWithEdge(fileBuffer: ArrayBuffer) {
  const supabase = getSupabaseClient();
  const base64Pdf = arrayBufferToBase64(fileBuffer);

  const { data, error } = await supabase.functions.invoke(
    'parse-inspection-report',
    {
      body: {
        base64Pdf,
      },
    },
  );

  if (error) {
    const normalized = error.message?.toLowerCase() ?? '';

    if (
      normalized.includes('unauthorized_invalid_jwt_format') ||
      normalized.includes('invalid jwt') ||
      normalized.includes('401')
    ) {
      throw new Error(
        'Inspection parser function is rejecting requests (JWT verification). In Supabase, open parse-inspection-report and disable Verify JWT, then redeploy.',
      );
    }

    if (
      normalized.includes('non-2xx') ||
      normalized.includes('edge function')
    ) {
      throw new Error(
        'Inspection parser is unavailable. Redeploy the parse-inspection-report Edge Function, then retry.',
      );
    }

    const unknownError = error as {
      message?: unknown;
      error?: unknown;
      details?: unknown;
    };

    const rawMessage =
      (typeof unknownError.message === 'string' && unknownError.message) ||
      (typeof unknownError.error === 'string' && unknownError.error) ||
      (typeof unknownError.details === 'string' && unknownError.details) ||
      null;

    throw new Error(rawMessage ?? 'Unable to parse inspection PDF.');
  }

  const payload =
    typeof data === 'object' && data
      ? (data as { success?: boolean; text?: string; error?: string })
      : null;

  if (payload?.success === false) {
    throw new Error(payload.error ?? 'Unable to parse inspection PDF.');
  }

  const text = payload?.text ?? null;

  if (!text || text.trim().length === 0) {
    throw new Error('PDF extraction returned no text.');
  }

  return text;
}

export async function deleteInspectionDocument(documentId: string) {
  const supabase = getSupabaseClient();

  // Get the document to find its file path
  const { data: document, error: fetchError } = await supabase
    .from('inspection_documents')
    .select('file_path')
    .eq('id', documentId)
    .single();

  if (fetchError) {
    throw fetchError;
  }

  if (!document) {
    throw new Error('Document not found');
  }

  // Delete from storage
  const { error: storageError } = await supabase.storage
    .from(INSPECTION_BUCKET)
    .remove([document.file_path]);

  if (storageError) {
    throw storageError;
  }

  // Delete from database
  const { error: dbError } = await supabase
    .from('inspection_documents')
    .delete()
    .eq('id', documentId);

  if (dbError) {
    throw dbError;
  }
}

export async function saveInspectionCandidatesToQuests(params: {
  propertyId: string;
  candidates: InspectionCandidate[];
  templatesById: Map<string, QuestTemplatesRow>;
  options?: SaveInspectionCandidatesOptions;
}): Promise<SaveInspectionCandidatesResult> {
  const supabase = getSupabaseClient();
  const accepted = params.candidates.filter((item) => item.accepted);

  if (accepted.length === 0) {
    return {
      created: [],
      requestedCount: 0,
      createdCount: 0,
      skippedDuplicateCount: 0,
      skippedIdempotentCount: 0,
      skippedCount: 0,
      firstQuestId: null,
    };
  }

  const { data: existingRows, error: existingError } = await supabase
    .from('user_quests')
    .select('id, custom_title, template_id, notes')
    .eq('property_id', params.propertyId);

  if (existingError) {
    throw existingError;
  }

  const existingByTitleTemplate = new Set<string>();
  const existingByFingerprintAndSignature = new Set<string>();

  for (const row of existingRows ?? []) {
    const title = typeof row.custom_title === 'string' ? row.custom_title : '';
    const titleKey = normalizeQuestTitle(title);
    const templateKey = row.template_id ?? 'custom';
    if (titleKey) {
      existingByTitleTemplate.add(`${titleKey}|${templateKey}`);
    }

    const notes = parseNotesObject(
      typeof row.notes === 'string' ? row.notes : null,
    );
    const inspectionImport = notes?.inspection_import;
    if (
      inspectionImport &&
      typeof inspectionImport === 'object' &&
      !Array.isArray(inspectionImport)
    ) {
      const importRecord = inspectionImport as Record<string, unknown>;
      const sourceFingerprint =
        typeof importRecord.source_fingerprint === 'string'
          ? importRecord.source_fingerprint
          : null;
      const signature =
        typeof importRecord.signature === 'string'
          ? importRecord.signature
          : null;

      if (sourceFingerprint && signature) {
        existingByFingerprintAndSignature.add(
          `${sourceFingerprint}|${signature}`,
        );
      }
    }
  }

  let skippedDuplicateCount = 0;
  let skippedIdempotentCount = 0;

  type QuestInsertRow = {
    property_id: string;
    template_id: string | null;
    custom_title: string;
    custom_description: string;
    notes: string;
    due_date: string | null;
    is_custom: boolean;
    status: 'todo';
  };

  const rows: QuestInsertRow[] = [];

  for (const item of accepted) {
    const template = item.templateId
      ? (params.templatesById.get(item.templateId) ?? null)
      : null;

    const tier = item.tier;
    const xp = customTierXpDefaults[tier];
    const titleKey = normalizeQuestTitle(item.title);
    const templateKey = item.templateId ?? 'custom';
    const signature = `${titleKey}|${templateKey}|${item.category}|${item.tier}`;
    const sourceFingerprint =
      params.options?.provenance?.sourceFingerprint ?? null;

    if (sourceFingerprint) {
      const idempotencyKey = `${sourceFingerprint}|${signature}`;
      if (existingByFingerprintAndSignature.has(idempotencyKey)) {
        skippedIdempotentCount += 1;
        continue;
      }
      existingByFingerprintAndSignature.add(idempotencyKey);
    }

    const duplicateKey = `${titleKey}|${templateKey}`;
    if (existingByTitleTemplate.has(duplicateKey)) {
      skippedDuplicateCount += 1;
      continue;
    }
    existingByTitleTemplate.add(duplicateKey);

    const notes = JSON.stringify({
      inspection_import: {
        source_line: item.sourceLine,
        confidence: item.confidence,
        document_id: params.options?.provenance?.documentId ?? null,
        document_path: params.options?.provenance?.documentPath ?? null,
        import_run_id: params.options?.provenance?.importRunId ?? null,
        source_fingerprint: sourceFingerprint,
        quality_score: params.options?.provenance?.qualityScore ?? null,
        mode: params.options?.provenance?.mode ?? null,
        signature,
      },
      custom: {
        tier,
        category: item.category,
        xp,
      },
    });

    const dueDate = inferDueDateFromLine(item.sourceLine);

    const keepsTemplate =
      Boolean(template) && template?.tier === tier && !item.isCustom;

    if (keepsTemplate) {
      rows.push({
        property_id: params.propertyId,
        template_id: template?.id ?? null,
        custom_title: item.title,
        custom_description: item.sourceLine,
        notes,
        due_date: dueDate,
        is_custom: false,
        status: 'todo',
      });
      continue;
    }

    rows.push({
      property_id: params.propertyId,
      template_id: null,
      custom_title: item.title,
      custom_description: item.sourceLine,
      notes,
      due_date: dueDate,
      is_custom: true,
      status: 'todo',
    });
  }

  if (rows.length === 0) {
    return {
      created: [],
      requestedCount: accepted.length,
      createdCount: 0,
      skippedDuplicateCount,
      skippedIdempotentCount,
      skippedCount: skippedDuplicateCount + skippedIdempotentCount,
      firstQuestId: null,
    };
  }

  const { data, error } = await supabase
    .from('user_quests')
    .insert(rows)
    .select('*');

  if (error) {
    throw error;
  }

  const created = (data ?? []) as UserQuestsRow[];

  return {
    created,
    requestedCount: accepted.length,
    createdCount: created.length,
    skippedDuplicateCount,
    skippedIdempotentCount,
    skippedCount: skippedDuplicateCount + skippedIdempotentCount,
    firstQuestId: created[0]?.id ?? null,
  };
}
