import * as DocumentPicker from 'expo-document-picker';

import { customTierXpDefaults } from '@/lib/api/quests';
import { getSupabaseClient } from '@/lib/api/supabase';
import {
  type InspectionDocumentsRow,
  inspectionDocumentsSchema,
  type QuestTemplatesRow,
} from '@/lib/schemas';
import type { InspectionCandidate } from '@/lib/utils/inspection-parser';

const INSPECTION_BUCKET = 'inspection-reports';

export type InspectionDocumentWithSignedUrl = InspectionDocumentsRow & {
  signedUrl: string;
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

  const { error: uploadError } = await supabase.storage
    .from(INSPECTION_BUCKET)
    .upload(filePath, params.fileBuffer, {
      contentType: 'application/pdf',
      upsert: false,
    });

  if (uploadError) {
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
    throw error;
  }

  const text =
    typeof data === 'object' && data && 'text' in data
      ? (data.text as string)
      : null;

  if (!text || text.trim().length === 0) {
    throw new Error('PDF extraction returned no text.');
  }

  return text;
}

export async function saveInspectionCandidatesToQuests(params: {
  propertyId: string;
  candidates: InspectionCandidate[];
  templatesById: Map<string, QuestTemplatesRow>;
}) {
  const supabase = getSupabaseClient();
  const accepted = params.candidates.filter((item) => item.accepted);

  const rows = accepted.map((item) => {
    const template = item.templateId
      ? (params.templatesById.get(item.templateId) ?? null)
      : null;

    const tier = item.tier;
    const xp = customTierXpDefaults[tier];

    const notes = JSON.stringify({
      inspection_import: {
        source_line: item.sourceLine,
        confidence: item.confidence,
      },
      custom: {
        tier,
        category: item.category,
        xp,
      },
    });

    const keepsTemplate =
      Boolean(template) && template?.tier === tier && !item.isCustom;

    if (keepsTemplate) {
      return {
        property_id: params.propertyId,
        template_id: template?.id ?? null,
        custom_title: item.title,
        custom_description: item.sourceLine,
        notes,
        is_custom: false,
        status: 'todo',
      };
    }

    return {
      property_id: params.propertyId,
      template_id: null,
      custom_title: item.title,
      custom_description: item.sourceLine,
      notes,
      is_custom: true,
      status: 'todo',
    };
  });

  if (rows.length === 0) {
    return [];
  }

  const { data, error } = await supabase
    .from('user_quests')
    .insert(rows)
    .select('*');

  if (error) {
    throw error;
  }

  return data ?? [];
}
