import AsyncStorage from '@react-native-async-storage/async-storage';

export type PendingAction = {
  id: string;
  type: 'complete_quest';
  payload: {
    questId: string;
  };
  createdAt: string;
};

const KEY = 'pending_actions_v1';

export async function getPendingActions() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return [] as PendingAction[];
    const parsed = JSON.parse(raw) as PendingAction[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [] as PendingAction[];
  }
}

export async function addPendingAction(
  action: Omit<PendingAction, 'id' | 'createdAt'>,
) {
  const current = await getPendingActions();
  const next: PendingAction = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
    ...action,
  };
  const updated = [next, ...current];
  await AsyncStorage.setItem(KEY, JSON.stringify(updated));
  return updated;
}

export async function removePendingAction(actionId: string) {
  const current = await getPendingActions();
  const updated = current.filter((item) => item.id !== actionId);
  await AsyncStorage.setItem(KEY, JSON.stringify(updated));
  return updated;
}

export async function clearPendingActions() {
  await AsyncStorage.removeItem(KEY);
}
