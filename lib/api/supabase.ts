import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl =
  process.env.EXPO_PUBLIC_SUPABASE_URL ??
  'https://knuxgzekmiesikcoeuvw.supabase.co';
const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ??
  'sb_publishable_d5vdZZ6oIArYW4BmpqFxMA_N2CoKy2i';

const usingPlaceholderSupabaseConfig =
  supabaseUrl === 'https://example.supabase.co' ||
  supabaseAnonKey === 'public-anon-key';

let activeUserId: string | null = null;

let supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: false,
    detectSessionInUrl: false,
  },
});

export function initializeSupabaseForUser(userId: string) {
  activeUserId = userId;

  supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: {
        'x-user-id': userId,
      },
    },
  });

  return supabaseClient;
}

export function getSupabaseClient() {
  return supabaseClient;
}

export function getCurrentUserId() {
  return activeUserId;
}

export function isSupabaseConfigured() {
  return !usingPlaceholderSupabaseConfig;
}
