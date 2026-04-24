import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';

type Props = { onPress: () => void; focused: boolean };

export function CenterTabButton({ onPress, focused }: Props) {
  return (
    <Pressable
      accessibilityLabel="Hub"
      accessibilityRole="button"
      onPress={onPress}
      style={{
        top: -22,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: focused ? '#1A4FD0' : '#2F5FE0',
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 4,
          borderColor: '#FFFFFF',
          shadowColor: '#2F5FE0',
          shadowOffset: { width: 0, height: 4 },
          shadowOpacity: 0.3,
          shadowRadius: 8,
          elevation: 6,
        }}
      >
        <HomeLogo size={36} />
      </View>
    </Pressable>
  );
}

function HomeLogo({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48" fill="none">
      {/* Chimney */}
      <Rect x="32" y="12" width="4" height="8" fill="white" />
      {/* Smoke puffs */}
      <Circle cx="34" cy="9" r="1.5" fill="white" opacity="0.8" />
      <Circle cx="37" cy="5" r="2" fill="white" opacity="0.6" />
      {/* Roof */}
      <Path d="M10 24 L24 12 L38 24 Z" fill="white" />
      {/* House body */}
      <Rect x="13" y="24" width="22" height="16" fill="white" />
      {/* Door */}
      <Rect x="21" y="30" width="6" height="10" rx="0.5" fill="#2F5FE0" />
      <Circle cx="25.5" cy="35" r="0.6" fill="white" />
      {/* Left window */}
      <Rect x="15" y="27" width="4" height="4" fill="#2F5FE0" />
      <Line x1="17" x2="17" y1="27" y2="31" stroke="white" strokeWidth="0.4" />
      <Line x1="15" x2="19" y1="29" y2="29" stroke="white" strokeWidth="0.4" />
      {/* Right window */}
      <Rect x="29" y="27" width="4" height="4" fill="#2F5FE0" />
      <Line x1="31" x2="31" y1="27" y2="31" stroke="white" strokeWidth="0.4" />
      <Line x1="29" x2="33" y1="29" y2="29" stroke="white" strokeWidth="0.4" />
    </Svg>
  );
}
