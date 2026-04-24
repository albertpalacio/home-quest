import { create } from 'zustand';

import type { UserType } from '@/lib/schemas/onboarding';

type OnboardingState = {
  userType: UserType | null;
  nickname: string;
  zip: string;
  yearBuilt: string;
  features: string[];
  setUserType: (value: UserType) => void;
  setHouseBasics: (payload: {
    nickname: string;
    zip: string;
    yearBuilt?: string;
  }) => void;
  setFeatures: (features: string[]) => void;
  reset: () => void;
};

const initialState = {
  userType: null,
  nickname: '',
  zip: '',
  yearBuilt: '',
  features: [],
};

export const useOnboardingStore = create<OnboardingState>((set) => ({
  ...initialState,
  setUserType: (value) => set({ userType: value }),
  setHouseBasics: (payload) =>
    set({
      nickname: payload.nickname,
      zip: payload.zip,
      yearBuilt: payload.yearBuilt ?? '',
    }),
  setFeatures: (features) => set({ features }),
  reset: () => set(initialState),
}));
