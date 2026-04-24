import { getSupabaseClient } from '@/lib/api/supabase';
import { type ReceiptsRow, receiptsSchema } from '@/lib/schemas';

const RECEIPTS_BUCKET = 'receipts';

export type ReceiptWithSignedUrl = ReceiptsRow & {
  signedUrl: string | null;
};

function parseReceiptAmount(value: unknown) {
  if (typeof value === 'number') {
    return value;
  }

  if (typeof value === 'string') {
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
}

async function getSignedUrl(path: string) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.storage
    .from(RECEIPTS_BUCKET)
    .createSignedUrl(path, 60 * 60);

  if (error || !data?.signedUrl) {
    return null;
  }

  return data.signedUrl;
}

export async function getReceipts(
  propertyId: string,
): Promise<ReceiptWithSignedUrl[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('receipts')
    .select('*')
    .eq('property_id', propertyId)
    .order('purchased_at', { ascending: false });

  if (error) {
    throw error;
  }

  const normalized = (data ?? []).map((row) =>
    receiptsSchema.parse({
      ...row,
      amount: parseReceiptAmount(row.amount),
    }),
  );

  const signedRows = await Promise.all(
    normalized.map(async (row) => ({
      ...row,
      signedUrl: row.storage_path ? await getSignedUrl(row.storage_path) : null,
    })),
  );

  return signedRows;
}
