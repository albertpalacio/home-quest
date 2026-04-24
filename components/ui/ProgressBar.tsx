import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';

type ProgressBarProps = {
  progress: number; // 0 to 1
  animated?: boolean;
  className?: string;
};

export function ProgressBar({ progress, animated = false }: ProgressBarProps) {
  const [containerWidth, setContainerWidth] = useState(0);
  const animWidth = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animated || containerWidth === 0) return;
    animWidth.setValue(0);
    Animated.timing(animWidth, {
      toValue: containerWidth * Math.min(1, Math.max(0, progress)),
      duration: 900,
      useNativeDriver: false,
      easing: Easing.out(Easing.cubic),
    }).start();
  }, [animated, animWidth, containerWidth, progress]);

  return (
    <View
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
      style={{
        height: 8,
        width: '100%',
        backgroundColor: '#D8DEEE',
        borderRadius: 999,
        overflow: 'hidden',
      }}
    >
      {animated && containerWidth > 0 ? (
        <Animated.View
          style={{
            height: 8,
            width: animWidth,
            backgroundColor: '#2F5FE0',
            borderRadius: 999,
          }}
        />
      ) : (
        <View
          style={{
            height: 8,
            width: `${Math.min(1, Math.max(0, progress)) * 100}%`,
            backgroundColor: '#2F5FE0',
            borderRadius: 999,
          }}
        />
      )}
    </View>
  );
}
