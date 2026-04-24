import AsyncStorage from '@react-native-async-storage/async-storage';

const questReminderEnabledStorageKey =
  'home-quest:settings:quest-reminders-enabled';

export async function getQuestRemindersEnabled() {
  const raw = await AsyncStorage.getItem(questReminderEnabledStorageKey);

  if (raw === null) {
    return true;
  }

  return raw === '1';
}

export async function setQuestRemindersEnabled(enabled: boolean) {
  await AsyncStorage.setItem(
    questReminderEnabledStorageKey,
    enabled ? '1' : '0',
  );
}
