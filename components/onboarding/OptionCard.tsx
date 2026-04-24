import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/Text';
import { graphiteTheme } from '@/lib/constants/theme';

type OptionCardProps = {
  title: string;
  selected: boolean;
  onPress: () => void;
};

export function OptionCard({ title, selected, onPress }: OptionCardProps) {
  return (
    <Pressable
      className="rounded-2xl border p-4"
      onPress={onPress}
      style={{
        backgroundColor: selected
          ? graphiteTheme.accentBg
          : graphiteTheme.surface,
        borderColor: selected ? graphiteTheme.accent : graphiteTheme.border,
      }}
    >
      <View>
        <Text
          className="text-base"
          style={{
            color: selected ? graphiteTheme.accent : graphiteTheme.text,
            fontFamily: 'Inter_600SemiBold',
          }}
        >
          {title}
        </Text>
      </View>
    </Pressable>
  );
}
