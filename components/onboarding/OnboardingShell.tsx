import type { PropsWithChildren, ReactNode } from 'react';
import { SafeAreaView, View } from 'react-native';

import { Button } from '@/components/ui/Button';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { Text } from '@/components/ui/Text';
import { graphiteTheme } from '@/lib/constants/theme';

type OnboardingShellProps = PropsWithChildren<{
  step: number;
  totalSteps: number;
  title: string;
  subtitle?: string;
  ctaLabel?: string;
  onContinue?: () => void;
  continueDisabled?: boolean;
  footer?: ReactNode;
}>;

export function OnboardingShell({
  step,
  totalSteps,
  title,
  subtitle,
  ctaLabel = 'Continue',
  onContinue,
  continueDisabled,
  children,
  footer,
}: OnboardingShellProps) {
  return (
    <SafeAreaView
      className="flex-1"
      style={{ backgroundColor: graphiteTheme.bg, paddingHorizontal: 20 }}
    >
      <View className="pt-4">
        <ProgressBar progress={totalSteps > 0 ? step / totalSteps : 0} />
      </View>

      <View className="mt-8">
        <Text
          className="text-3xl"
          style={{ color: graphiteTheme.text, fontFamily: 'Inter_600SemiBold' }}
        >
          {title}
        </Text>

        {subtitle ? (
          <Text
            className="mt-2 text-base"
            style={{
              color: graphiteTheme.textMuted,
              fontFamily: 'Inter_400Regular',
            }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View className="mt-8 flex-1">{children}</View>

      <View className="pb-6 pt-3">
        {footer}
        {onContinue ? (
          <Button disabled={continueDisabled} onPress={onContinue}>
            {ctaLabel}
          </Button>
        ) : null}
      </View>
    </SafeAreaView>
  );
}
