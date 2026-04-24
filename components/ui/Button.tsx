import { Pressable } from 'react-native';

import { Text } from './Text';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

type ButtonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  onPress?: () => void;
  children: React.ReactNode;
  disabled?: boolean;
  accessibilityLabel?: string;
};

const variantStyles: Record<
  ButtonVariant,
  { bg: string; text: string; border?: string }
> = {
  primary: { bg: '#2F5FE0', text: '#FFFFFF' },
  secondary: { bg: '#FFFFFF', text: '#0F1116', border: '#E8E8EA' },
  ghost: { bg: 'transparent', text: '#5C6170' },
  danger: { bg: '#C5391F', text: '#FFFFFF' },
};

const sizeStyles: Record<
  ButtonSize,
  { paddingVertical: number; fontSize: number }
> = {
  sm: { paddingVertical: 8, fontSize: 13 },
  md: { paddingVertical: 12, fontSize: 14 },
  lg: { paddingVertical: 16, fontSize: 15 },
};

export function Button({
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  onPress,
  children,
  disabled = false,
  accessibilityLabel,
}: ButtonProps) {
  const v = variantStyles[variant];
  const s = sizeStyles[size];

  return (
    <Pressable
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: v.bg,
        borderWidth: v.border ? 1 : 0,
        borderColor: v.border,
        borderRadius: 12,
        paddingVertical: s.paddingVertical,
        paddingHorizontal: 16,
        alignItems: 'center' as const,
        justifyContent: 'center' as const,
        alignSelf: fullWidth ? ('stretch' as const) : ('flex-start' as const),
        opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        ...(variant === 'primary' && !disabled
          ? {
              shadowColor: '#2F5FE0',
              shadowOffset: { width: 0, height: 3 },
              shadowOpacity: 0.35,
              shadowRadius: 8,
              elevation: 4,
            }
          : {}),
      })}
    >
      <Text
        style={{
          color: v.text,
          fontSize: s.fontSize,
          fontFamily: 'Inter_600SemiBold',
          textAlign: 'center',
        }}
      >
        {children}
      </Text>
    </Pressable>
  );
}
