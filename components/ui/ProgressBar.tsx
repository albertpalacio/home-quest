import type { DimensionValue } from 'react-native';
import { View } from 'react-native';

type ProgressBarProps = {
  progress: number; // 0 to 1
  className?: string;
};

export function ProgressBar({ progress }: ProgressBarProps) {
  const pct: DimensionValue = `${Math.min(1, Math.max(0, progress)) * 100}%`;

  return (
    <View
      style={{
        height: 4,
        width: '100%',
        backgroundColor: '#E8E8EA',
        borderRadius: 999,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          height: 4,
          width: pct,
          backgroundColor: '#2F5FE0',
          borderRadius: 999,
        }}
      />
    </View>
  );
}
