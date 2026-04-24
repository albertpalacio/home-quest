import { View } from 'react-native';

import { Text } from './Text';

type PillVariant = 'default' | 'active' | 'muted';

type PillProps = {
  label: string;
  variant?: PillVariant;
};

const variantStyles: Record<PillVariant, { bg: string; text: string }> = {
  default: { bg: '#F3F3F5', text: '#5C6170' },
  active: { bg: '#0F1116', text: '#FFFFFF' },
  muted: { bg: '#F3F3F5', text: '#9499A5' },
};

export function Pill({ label, variant = 'default' }: PillProps) {
  const v = variantStyles[variant];

  return (
    <View
      style={{
        backgroundColor: v.bg,
        borderRadius: 999,
        paddingHorizontal: 10,
        paddingVertical: 4,
        alignSelf: 'flex-start',
      }}
    >
      <Text
        style={{
          color: v.text,
          fontSize: 12,
          fontFamily: 'Inter_500Medium',
        }}
      >
        {label}
      </Text>
    </View>
  );
}
