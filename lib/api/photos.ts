import * as ImageManipulator from 'expo-image-manipulator';

import { getSupabaseClient } from '@/lib/api/supabase';
import {
  type QuestPhotoPhase,
  type QuestPhotosRow,
  questPhotosSchema,
} from '@/lib/schemas';
import { uuid } from '@/lib/utils/uuid';

const QUEST_PHOTOS_BUCKET = 'quest-photos';

type UploadQuestPhotoParams = {
  propertyId: string;
  userQuestId: string;
  localUri: string;
  phase: QuestPhotoPhase;
  caption?: string;
  width?: number;
  height?: number;
};

export type QuestPhotoWithSignedUrl = QuestPhotosRow & {
  signedUrl: string;
};

function getResizeAction(width?: number, height?: number) {
  if (!width || !height) {
    return undefined;
  }

  const longest = Math.max(width, height);
  if (longest <= 2000) {
    return undefined;
  }

  if (width >= height) {
    return {
      resize: {
        width: 2000,
      },
    };
  }

  return {
    resize: {
      height: 2000,
    },
  };
}

async function createSignedUrl(storagePath: string) {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase.storage
    .from(QUEST_PHOTOS_BUCKET)
    .createSignedUrl(storagePath, 60 * 60);

  if (error || !data?.signedUrl) {
    throw error ?? new Error('Unable to create signed URL');
  }

  return data.signedUrl;
}

export async function getQuestPhotosForQuest(
  userQuestId: string,
): Promise<QuestPhotoWithSignedUrl[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('quest_photos')
    .select('*')
    .eq('user_quest_id', userQuestId)
    .order('taken_at', { ascending: true });

  if (error) {
    throw error;
  }

  const parsed = questPhotosSchema.array().parse(data ?? []);
  const withUrls = await Promise.all(
    parsed.map(async (row) => ({
      ...row,
      signedUrl: await createSignedUrl(row.storage_path),
    })),
  );

  return withUrls;
}

export async function uploadQuestPhoto(
  params: UploadQuestPhotoParams,
): Promise<QuestPhotosRow> {
  const supabase = getSupabaseClient();
  const resizeAction = getResizeAction(params.width, params.height);

  const optimized = await ImageManipulator.manipulateAsync(
    params.localUri,
    resizeAction ? [resizeAction] : [],
    {
      compress: 0.85,
      format: ImageManipulator.SaveFormat.JPEG,
    },
  );

  const fileId = uuid();
  const storagePath = `${params.propertyId}/${params.userQuestId}/${fileId}.jpg`;

  const imageResponse = await fetch(optimized.uri);
  const imageBuffer = await imageResponse.arrayBuffer();

  const { error: uploadError } = await supabase.storage
    .from(QUEST_PHOTOS_BUCKET)
    .upload(storagePath, imageBuffer, {
      contentType: 'image/jpeg',
      upsert: false,
    });

  if (uploadError) {
    throw uploadError;
  }

  const { data, error } = await supabase
    .from('quest_photos')
    .insert({
      user_quest_id: params.userQuestId,
      storage_path: storagePath,
      phase: params.phase,
      taken_at: new Date().toISOString(),
      caption: params.caption ?? null,
    })
    .select('*')
    .single();

  if (error) {
    throw error;
  }

  return questPhotosSchema.parse(data);
}
