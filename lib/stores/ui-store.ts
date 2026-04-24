import { create } from 'zustand';

type UiStore = {
  selectedQuestId: string | null;
  setSelectedQuestId: (id: string | null) => void;
};

export const useUiStore = create<UiStore>((set) => ({
  selectedQuestId: null,
  setSelectedQuestId: (id) => set({ selectedQuestId: id }),
}));
