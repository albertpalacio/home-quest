import 'react-native-get-random-values';

import * as SecureStore from 'expo-secure-store';
import {
  createContext,
  type PropsWithChildren,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { v4 as uuidv4 } from 'uuid';

import { initializeSupabaseForUser } from '@/lib/api/supabase';
import { storageKeys } from '@/lib/constants/storage';

type SessionContextValue = {
  isReady: boolean;
  userId: string;
  onboardingComplete: boolean;
  setOnboardingComplete: (value: boolean) => Promise<void>;
  resetSession: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: PropsWithChildren) {
  const [isReady, setIsReady] = useState(false);
  const [userId, setUserId] = useState('');
  const [onboardingComplete, setOnboardingCompleteState] = useState(false);

  useEffect(() => {
    const bootstrap = async () => {
      const storedUserId = await SecureStore.getItemAsync(storageKeys.userId);
      const resolvedUserId = storedUserId ?? uuidv4();

      if (!storedUserId) {
        await SecureStore.setItemAsync(storageKeys.userId, resolvedUserId);
      }

      initializeSupabaseForUser(resolvedUserId);
      setUserId(resolvedUserId);

      const onboardingFlag = await SecureStore.getItemAsync(
        storageKeys.onboardingComplete,
      );

      setOnboardingCompleteState(onboardingFlag === 'true');
      setIsReady(true);
    };

    void bootstrap();
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({
      isReady,
      userId,
      onboardingComplete,
      setOnboardingComplete: async (value) => {
        await SecureStore.setItemAsync(
          storageKeys.onboardingComplete,
          value ? 'true' : 'false',
        );
        setOnboardingCompleteState(value);
      },
      resetSession: async () => {
        await SecureStore.deleteItemAsync(storageKeys.userId);
        await SecureStore.deleteItemAsync(storageKeys.onboardingComplete);

        const nextUserId = uuidv4();
        await SecureStore.setItemAsync(storageKeys.userId, nextUserId);

        initializeSupabaseForUser(nextUserId);
        setUserId(nextUserId);
        setOnboardingCompleteState(false);
      },
    }),
    [isReady, onboardingComplete, userId],
  );

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);

  if (!context) {
    throw new Error('useSession must be used within SessionProvider');
  }

  return context;
}
