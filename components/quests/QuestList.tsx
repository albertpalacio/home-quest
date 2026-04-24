import { FlatList } from 'react-native';

import type { Quest } from '@/lib/schemas';

import { QuestCard } from './QuestCard';

type QuestListProps = {
  data: Quest[];
};

export function QuestList({ data }: QuestListProps) {
  return (
    <FlatList
      contentContainerStyle={{ gap: 12, paddingVertical: 8 }}
      data={data}
      keyExtractor={(item) => item.id}
      renderItem={({ item }) => <QuestCard quest={item} />}
    />
  );
}
