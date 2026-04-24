import { View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { categories } from '@/lib/constants/categories';

export function QuestFilters() {
  return (
    <View className="flex-row flex-wrap gap-2">
      {categories.map((category) => (
        <View className="rounded-full border px-3 py-1" key={category}>
          <Text className="text-xs">{category}</Text>
        </View>
      ))}
    </View>
  );
}
