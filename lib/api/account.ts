import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import { getCurrentUserId, getSupabaseClient } from '@/lib/api/supabase';

async function fetchRowsByPropertyIds(params: {
  table: 'user_quests' | 'receipts' | 'inspection_documents';
  propertyIds: string[];
}) {
  if (params.propertyIds.length === 0) {
    return [];
  }

  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from(params.table)
    .select('*')
    .in('property_id', params.propertyIds);

  if (error) {
    throw error;
  }

  return data ?? [];
}

export async function exportAllUserDataAsJson() {
  const userId = getCurrentUserId();

  if (!userId) {
    throw new Error('No active user found.');
  }

  const supabase = getSupabaseClient();

  const { data: properties, error: propertiesError } = await supabase
    .from('properties')
    .select('*')
    .eq('user_id', userId);

  if (propertiesError) {
    throw propertiesError;
  }

  const propertyIds = (properties ?? []).map((row) => row.id);

  const [userQuests, receipts, inspectionDocuments, userAchievements] =
    await Promise.all([
      fetchRowsByPropertyIds({ table: 'user_quests', propertyIds }),
      fetchRowsByPropertyIds({ table: 'receipts', propertyIds }),
      fetchRowsByPropertyIds({ table: 'inspection_documents', propertyIds }),
      supabase
        .from('user_achievements')
        .select('*')
        .eq('user_id', userId)
        .then((result) => {
          if (result.error) {
            throw result.error;
          }

          return result.data ?? [];
        }),
    ]);

  const userQuestIds = userQuests.map((row) => row.id);

  const questPhotos =
    userQuestIds.length > 0
      ? await supabase
          .from('quest_photos')
          .select('*')
          .in('user_quest_id', userQuestIds)
          .then((result) => {
            if (result.error) {
              throw result.error;
            }

            return result.data ?? [];
          })
      : [];

  const payload = {
    exportedAt: new Date().toISOString(),
    userId,
    properties: properties ?? [],
    userQuests,
    questPhotos,
    receipts,
    inspectionDocuments,
    userAchievements,
  };

  const directory = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;

  if (!directory) {
    throw new Error('File system is unavailable.');
  }

  const fileUri = `${directory}home-quest-export-${Date.now()}.json`;
  await FileSystem.writeAsStringAsync(
    fileUri,
    JSON.stringify(payload, null, 2),
    {
      encoding: FileSystem.EncodingType.UTF8,
    },
  );

  const canShare = await Sharing.isAvailableAsync();

  if (!canShare) {
    return { fileUri, shared: false };
  }

  await Sharing.shareAsync(fileUri, {
    mimeType: 'application/json',
    dialogTitle: 'Export Home Quest data',
  });

  return { fileUri, shared: true };
}

export async function deleteAllUserData(params: { userId: string }) {
  const supabase = getSupabaseClient();

  const { error: achievementsError } = await supabase
    .from('user_achievements')
    .delete()
    .eq('user_id', params.userId);

  if (achievementsError) {
    throw achievementsError;
  }

  const { error: propertiesError } = await supabase
    .from('properties')
    .delete()
    .eq('user_id', params.userId);

  if (propertiesError) {
    throw propertiesError;
  }
}
