import type { PropsWithChildren } from 'react';
import { Pressable, View } from 'react-native';

import { graphiteTheme } from '@/lib/constants/theme';

type LinearCardProps = PropsWithChildren<{
  onPress?: () => void;
  className?: string;
}>;

export function LinearCard({ children, className, onPress }: LinearCardProps) {
  if (onPress) {
    return (
      <Pressable
        className={className ?? 'rounded-lg border p-3'}
        onPress={onPress}
        style={({ pressed }) => ({
          backgroundColor: graphiteTheme.surface,
          borderColor: graphiteTheme.border,
          opacity: pressed ? 0.92 : 1,
        })}
      >
        {children}
      </Pressable>
    );
  }

  return (
    <View
      className={className ?? 'rounded-lg border p-3'}
      style={{
        backgroundColor: graphiteTheme.surface,
        borderColor: graphiteTheme.border,
      }}
    >
      {children}
    </View>
  );
}
