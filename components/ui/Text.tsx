import type { PropsWithChildren } from 'react';
import {
  Text as RNText,
  type TextProps as RNTextProps,
  type StyleProp,
  type TextStyle,
} from 'react-native';

type Weight = 400 | 500 | 600 | 700 | 800;
type Variant = 'body' | 'mono';

type FontKey = `${Variant}-${Weight}`;

type TextProps = PropsWithChildren<
  RNTextProps & {
    weight?: Weight;
    variant?: Variant;
    style?: StyleProp<TextStyle>;
  }
>;

const fontFamilyMap: Record<FontKey, string> = {
  'body-400': 'Inter_400Regular',
  'body-500': 'Inter_500Medium',
  'body-600': 'Inter_600SemiBold',
  'body-700': 'Inter_700Bold',
  'body-800': 'Inter_800ExtraBold',
  'mono-400': 'JetBrainsMono_400Regular',
  'mono-700': 'JetBrainsMono_700Bold',
  'mono-500': 'JetBrainsMono_400Regular',
  'mono-600': 'JetBrainsMono_700Bold',
  'mono-800': 'JetBrainsMono_700Bold',
};

export function Text({
  children,
  weight = 400,
  variant = 'body',
  style,
  ...props
}: TextProps) {
  const fontFamily = fontFamilyMap[`${variant}-${weight}`];

  return (
    <RNText {...props} style={[{ fontFamily }, style]}>
      {children}
    </RNText>
  );
}
