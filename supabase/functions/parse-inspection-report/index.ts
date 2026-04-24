// @ts-nocheck
import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { Buffer } from 'node:buffer';
import pdfParse from 'npm:pdf-parse@1.1.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
};

function normalizeText(value: string | null | undefined) {
  return (value ?? '').replace(/\s+/g, ' ').trim();
}

async function extractTextWithMistralOcr(base64Pdf: string) {
  const apiKey = Deno.env.get('MISTRAL_API_KEY');
  if (!apiKey) {
    return null;
  }

  const response = await fetch('https://api.mistral.ai/v1/ocr', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'mistral-ocr-latest',
      document: {
        type: 'document_url',
        document_url: `data:application/pdf;base64,${base64Pdf}`,
      },
    }),
  });

  if (!response.ok) {
    return null;
  }

  const payload = (await response.json()) as {
    pages?: Array<{ markdown?: string; text?: string }>;
  };

  const text = (payload.pages ?? [])
    .map((page) => page.markdown ?? page.text ?? '')
    .join('\n');

  const normalized = normalizeText(text);
  return normalized.length > 0 ? normalized : null;
}

async function extractTextWithOcrSpace(pdfBuffer: Buffer) {
  const form = new FormData();
  form.append('apikey', 'helloworld');
  form.append('language', 'eng');
  form.append('OCREngine', '2');
  form.append('isOverlayRequired', 'false');

  const file = new Blob([pdfBuffer], { type: 'application/pdf' });
  form.append('file', file, 'inspection-report.pdf');

  const response = await fetch('https://api.ocr.space/parse/image', {
    method: 'POST',
    body: form,
  });

  if (!response.ok) {
    return null;
  }

  const payload = (await response.json()) as {
    IsErroredOnProcessing?: boolean;
    ErrorMessage?: string[] | string;
    ParsedResults?: Array<{ ParsedText?: string }>;
  };

  if (payload.IsErroredOnProcessing) {
    return null;
  }

  const text = (payload.ParsedResults ?? [])
    .map((result) => result.ParsedText ?? '')
    .join('\n');

  const normalized = normalizeText(text);

  return normalized.length > 0 ? normalized : null;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const jsonHeaders = { ...corsHeaders, 'Content-Type': 'application/json' };

  try {
    const { base64Pdf } = (await req.json()) as { base64Pdf: string };

    if (!base64Pdf) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Missing base64Pdf in request body',
        }),
        { status: 200, headers: jsonHeaders },
      );
    }

    const cleanBase64 = base64Pdf.replace(/^data:application\/pdf;base64,/, '');
    const pdfBuffer = Buffer.from(cleanBase64, 'base64');

    if (pdfBuffer.byteLength === 0) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Invalid or empty PDF payload',
        }),
        { status: 200, headers: jsonHeaders },
      );
    }

    const parsed = await pdfParse(pdfBuffer);
    let text = normalizeText(parsed.text);

    if (!text) {
      const mistralText = await extractTextWithMistralOcr(cleanBase64);
      if (mistralText) {
        text = mistralText;
      }
    }

    if (!text) {
      const ocrText = await extractTextWithOcrSpace(pdfBuffer);
      if (ocrText) {
        text = ocrText;
      }
    }

    if (!text || text.trim().length === 0) {
      return new Response(
        JSON.stringify({
          success: false,
          error:
            'No readable text was found in this PDF, even after OCR fallbacks.',
        }),
        { status: 200, headers: jsonHeaders },
      );
    }

    return new Response(
      JSON.stringify({
        text,
        pageCount: parsed.numpages ?? null,
        success: true,
      }),
      { status: 200, headers: jsonHeaders },
    );
  } catch (error) {
    console.error('PDF parsing error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error:
          error instanceof Error
            ? error.message
            : 'Failed to extract text from PDF. Try another file.',
      }),
      { status: 200, headers: jsonHeaders },
    );
  }
});
