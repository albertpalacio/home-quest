import { View } from 'react-native';
import { graphiteTheme } from '@/lib/constants/theme';
import { Text } from './Text';

type PlaceholderScreenProps = {
  title: string;
  subtitle?: string;
};

export function PlaceholderScreen({ title, subtitle }: PlaceholderScreenProps) {
  return (
    <View
      className="flex-1 items-center justify-center px-6"
      style={{ backgroundColor: graphiteTheme.bg }}
    >
      <Text
        className="text-2xl font-semibold"
        style={{ color: graphiteTheme.text }}
      >
        {title}
      </Text>
      <Text
        className="mt-2 text-center"
        style={{ color: graphiteTheme.textMuted }}
      >
        {subtitle ?? 'Scaffold ready. Screen content coming soon.'}
      </Text>
    </View>
  );
}
