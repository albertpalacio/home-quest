import AsyncStorage from '@react-native-async-storage/async-storage';
import { v4 as uuidv4 } from 'uuid';

import { getCurrentUserId, getSupabaseClient } from '@/lib/api/supabase';
import type { PropertiesRow } from '@/lib/schemas';
import {
  propertiesInsertSchema,
  propertiesUpdateSchema,
} from '@/lib/schemas/properties-table';
import { inferClimateZone } from '@/lib/utils/climate';

const localPropertiesStorageKey = 'home-quest.local.properties.v1';

function normalizePropertyRow(row: Record<string, unknown>): PropertiesRow {
  const now = new Date().toISOString();

  return {
    id: typeof row.id === 'string' ? row.id : uuidv4(),
    user_id: typeof row.user_id === 'string' ? row.user_id : '',
    nickname: typeof row.nickname === 'string' ? row.nickname : 'Home',
    zip: typeof row.zip === 'string' ? row.zip : null,
    year_built: typeof row.year_built === 'number' ? row.year_built : null,
    square_feet: typeof row.square_feet === 'number' ? row.square_feet : null,
    bedrooms: typeof row.bedrooms === 'number' ? row.bedrooms : null,
    bathrooms: typeof row.bathrooms === 'number' ? row.bathrooms : null,
    has_pool: typeof row.has_pool === 'boolean' ? row.has_pool : false,
    garage_spaces:
      typeof row.garage_spaces === 'number' ? row.garage_spaces : null,
    features:
      row.features && typeof row.features === 'object'
        ? (row.features as Record<string, unknown>)
        : {},
    climate_zone:
      typeof row.climate_zone === 'string' ? row.climate_zone : null,
    created_at: typeof row.created_at === 'string' ? row.created_at : now,
    updated_at: typeof row.updated_at === 'string' ? row.updated_at : now,
  };
}

function isMissingPropertiesTableError(error: unknown) {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const maybeCode = 'code' in error ? (error as { code?: unknown }).code : null;
  const maybeMessage =
    'message' in error ? (error as { message?: unknown }).message : null;

  return (
    maybeCode === 'PGRST205' &&
    typeof maybeMessage === 'string' &&
    maybeMessage.includes("'public.properties'")
  );
}

async function readLocalProperties() {
  const raw = await AsyncStorage.getItem(localPropertiesStorageKey);
  if (!raw) {
    return [] as PropertiesRow[];
  }

  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return [] as PropertiesRow[];
    }

    return parsed
      .filter((row) => row && typeof row === 'object')
      .map((row) => normalizePropertyRow(row as Record<string, unknown>));
  } catch {
    return [] as PropertiesRow[];
  }
}

async function writeLocalProperties(rows: PropertiesRow[]) {
  await AsyncStorage.setItem(localPropertiesStorageKey, JSON.stringify(rows));
}

function buildLocalPropertyRow(input: {
  id?: string;
  userId: string;
  nickname: string;
  zip: string | null;
  yearBuilt: number | null;
  squareFeet: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  hasPool: boolean;
  garageSpaces: number | null;
  climateZone: string | null;
  features: Record<string, unknown>;
  createdAt?: string;
}) {
  const now = new Date().toISOString();

  return normalizePropertyRow({
    id: input.id ?? uuidv4(),
    user_id: input.userId,
    nickname: input.nickname,
    zip: input.zip,
    year_built: input.yearBuilt,
    square_feet: input.squareFeet,
    bedrooms: input.bedrooms,
    bathrooms: input.bathrooms,
    has_pool: input.hasPool,
    garage_spaces: input.garageSpaces,
    features: input.features,
    climate_zone: input.climateZone,
    created_at: input.createdAt ?? now,
    updated_at: now,
  });
}

type CreatePropertyInput = {
  userId: string;
  userType: string;
  nickname: string;
  zip: string;
  yearBuilt?: string;
  climateZone: string;
  selectedFeatures: string[];
};

function buildFeaturesPayload(userType: string, selectedFeatures: string[]) {
  return {
    user_type: userType,
    selected_features: selectedFeatures,
    attic: selectedFeatures.includes('attic'),
    yard: selectedFeatures.includes('yard'),
    fireplace: selectedFeatures.includes('fireplace'),
    sprinklers: selectedFeatures.includes('sprinklers'),
  };
}

export async function getProperties(): Promise<PropertiesRow[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.from('properties').select('*');

  if (error) {
    if (!isMissingPropertiesTableError(error)) {
      throw error;
    }

    const currentUserId = getCurrentUserId();
    const localRows = await readLocalProperties();

    if (!currentUserId) {
      return [];
    }

    return localRows.filter((row) => row.user_id === currentUserId);
  }

  return (data ?? [])
    .filter((row) => row && typeof row === 'object')
    .map((row) => normalizePropertyRow(row as Record<string, unknown>));
}

export async function createProperty(
  input: CreatePropertyInput,
): Promise<PropertiesRow> {
  const supabase = getSupabaseClient();

  const payload = {
    user_id: input.userId,
    nickname: input.nickname,
    zip: input.zip,
    year_built: input.yearBuilt ? Number.parseInt(input.yearBuilt, 10) : null,
    has_pool: input.selectedFeatures.includes('pool'),
    garage_spaces: input.selectedFeatures.includes('garage') ? 1 : null,
    climate_zone: input.climateZone,
    features: buildFeaturesPayload(input.userType, input.selectedFeatures),
  };

  const { data, error } = await supabase
    .from('properties')
    .insert(payload)
    .select('*')
    .single();

  if (error) {
    if (!isMissingPropertiesTableError(error)) {
      throw error;
    }

    const localRows = await readLocalProperties();
    const created = buildLocalPropertyRow({
      userId: input.userId,
      nickname: input.nickname,
      zip: input.zip,
      yearBuilt: input.yearBuilt ? Number.parseInt(input.yearBuilt, 10) : null,
      squareFeet: null,
      bedrooms: null,
      bathrooms: null,
      hasPool: input.selectedFeatures.includes('pool'),
      garageSpaces: input.selectedFeatures.includes('garage') ? 1 : null,
      climateZone: input.climateZone,
      features: buildFeaturesPayload(input.userType, input.selectedFeatures),
    });

    await writeLocalProperties([created, ...localRows]);
    return created;
  }

  return normalizePropertyRow(data as Record<string, unknown>);
}

type UpdatePropertyInput = {
  propertyId: string;
  nickname?: string;
  zip?: string | null;
  yearBuilt?: number | null;
  squareFeet?: number | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  hasPool?: boolean;
  garageSpaces?: number | null;
  climateZone?: string | null;
  features?: Record<string, unknown>;
};

type CreatePropertyFromHouseInput = {
  userId: string;
  nickname: string;
  zip?: string | null;
  yearBuilt?: number | null;
  squareFeet?: number | null;
  bedrooms?: number | null;
  bathrooms?: number | null;
  hasPool: boolean;
  garageSpaces?: number | null;
  features?: Record<string, unknown>;
};

export async function createPropertyFromHouse(
  input: CreatePropertyFromHouseInput,
): Promise<PropertiesRow> {
  const supabase = getSupabaseClient();
  const resolvedZip = input.zip ?? null;
  const inferredClimateZone = inferClimateZone(resolvedZip ?? '00000');

  const payload = {
    nickname: input.nickname,
    zip: resolvedZip,
    year_built: input.yearBuilt ?? null,
    square_feet: input.squareFeet ?? null,
    bedrooms: input.bedrooms ?? null,
    bathrooms: input.bathrooms ?? null,
    has_pool: input.hasPool,
    garage_spaces: input.garageSpaces ?? null,
    features: input.features ?? {},
    climate_zone: inferredClimateZone,
  };

  // Validate input against insert schema (no timestamps, no id, no user_id)
  try {
    propertiesInsertSchema.parse(payload);
  } catch (error) {
    console.error('[createPropertyFromHouse] Validation error:', error);
    throw error;
  }

  const { data, error } = await supabase
    .from('properties')
    .insert(payload)
    .select('*')
    .single();

  if (error) {
    if (!isMissingPropertiesTableError(error)) {
      throw error;
    }

    const localRows = await readLocalProperties();
    const created = buildLocalPropertyRow({
      userId: input.userId,
      nickname: input.nickname,
      zip: resolvedZip,
      yearBuilt: input.yearBuilt ?? null,
      squareFeet: input.squareFeet ?? null,
      bedrooms: input.bedrooms ?? null,
      bathrooms: input.bathrooms ?? null,
      hasPool: input.hasPool,
      garageSpaces: input.garageSpaces ?? null,
      climateZone: inferredClimateZone,
      features: input.features ?? {},
    });

    await writeLocalProperties([created, ...localRows]);
    return created;
  }

  return normalizePropertyRow(data as Record<string, unknown>);
}

export async function updateProperty(
  input: UpdatePropertyInput,
): Promise<PropertiesRow> {
  const supabase = getSupabaseClient();

  const payload: Record<string, unknown> = {};

  if (input.nickname !== undefined) {
    payload.nickname = input.nickname;
  }

  if (input.zip !== undefined) {
    payload.zip = input.zip;
  }

  if (input.yearBuilt !== undefined) {
    payload.year_built = input.yearBuilt;
  }

  if (input.squareFeet !== undefined) {
    payload.square_feet = input.squareFeet;
  }

  if (input.bedrooms !== undefined) {
    payload.bedrooms = input.bedrooms;
  }

  if (input.bathrooms !== undefined) {
    payload.bathrooms = input.bathrooms;
  }

  if (input.hasPool !== undefined) {
    payload.has_pool = input.hasPool;
  }

  if (input.garageSpaces !== undefined) {
    payload.garage_spaces = input.garageSpaces;
  }

  if (input.climateZone !== undefined) {
    payload.climate_zone = input.climateZone;
  }

  if (input.features !== undefined) {
    payload.features = input.features;
  }

  // Validate input against update schema (no timestamps allowed)
  try {
    propertiesUpdateSchema.parse(payload);
  } catch (error) {
    console.error('[updateProperty] Validation error:', error);
    throw error;
  }

  // IMPORTANT: Never send created_at or updated_at to Supabase on update
  // Those are database-managed fields set by triggers
  const { data, error } = await supabase
    .from('properties')
    .update(payload)
    .eq('id', input.propertyId)
    .select('*')
    .single();

  if (error) {
    if (!isMissingPropertiesTableError(error)) {
      throw error;
    }

    const localRows = await readLocalProperties();
    const index = localRows.findIndex((row) => row.id === input.propertyId);

    if (index < 0) {
      throw new Error(
        'Property not found. Please reopen the screen and try again.',
      );
    }

    const existing = localRows[index];
    const updated = buildLocalPropertyRow({
      id: existing.id,
      createdAt: existing.created_at,
      userId: existing.user_id,
      nickname: input.nickname ?? existing.nickname,
      zip: input.zip !== undefined ? input.zip : existing.zip,
      yearBuilt:
        input.yearBuilt !== undefined ? input.yearBuilt : existing.year_built,
      squareFeet:
        input.squareFeet !== undefined
          ? input.squareFeet
          : existing.square_feet,
      bedrooms:
        input.bedrooms !== undefined ? input.bedrooms : existing.bedrooms,
      bathrooms:
        input.bathrooms !== undefined ? input.bathrooms : existing.bathrooms,
      hasPool: input.hasPool !== undefined ? input.hasPool : existing.has_pool,
      garageSpaces:
        input.garageSpaces !== undefined
          ? input.garageSpaces
          : existing.garage_spaces,
      climateZone:
        input.climateZone !== undefined
          ? input.climateZone
          : existing.climate_zone,
      features: input.features ?? existing.features,
    });

    const next = [...localRows];
    next[index] = updated;
    await writeLocalProperties(next);
    return updated;
  }

  return normalizePropertyRow(data as Record<string, unknown>);
}
