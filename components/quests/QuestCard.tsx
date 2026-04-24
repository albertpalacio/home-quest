import { View } from 'react-native';

import { Card } from '@/components/ui/Card';
import { Pill } from '@/components/ui/Pill';
import { Text } from '@/components/ui/Text';
import type { Quest } from '@/lib/schemas';

type QuestCardProps = {
  quest: Quest;
};

export function QuestCard({ quest }: QuestCardProps) {
  return (
    <Card>
      <View className="gap-2">
        <Pill label={quest.category} />
        <Text className="text-lg font-semibold">{quest.title}</Text>
        <Text className="text-sm text-neutral-500">{quest.description}</Text>
      </View>
    </Card>
  );
}
