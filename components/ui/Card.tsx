import type { PropsWithChildren } from 'react';
import { View } from 'react-native';

type CardProps = PropsWithChildren<{
  className?: string;
  padding?: number;
}>;

export function Card({ children, padding = 16 }: CardProps) {
  return (
    <View
      style={{
        backgroundColor: '#FFFFFF',
        borderWidth: 1,
        borderColor: '#E8E8EA',
        borderRadius: 12,
        padding,
      }}
    >
      {children}
    </View>
  );
}
