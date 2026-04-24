import { Pressable, View } from 'react-native';

import { Text } from './Text';

type OptionCardProps = {
  title: string;
  description?: string;
  icon?: React.ReactNode;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel?: string;
};

export function OptionCard({
  title,
  description,
  icon,
  selected,
  onPress,
  accessibilityLabel,
}: OptionCardProps) {
  return (
    <Pressable
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: selected ? '#EAF0FE' : '#FFFFFF',
        borderWidth: 1.5,
        borderColor: selected ? '#2F5FE0' : '#E8E8EA',
        borderRadius: 12,
        padding: 16,
        minHeight: 88,
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        opacity: pressed ? 0.92 : 1,
      })}
    >
      {/* Icon column */}
      {icon != null && (
        <View style={{ width: 28, alignItems: 'center', paddingTop: 2 }}>
          {typeof icon === 'string' ? (
            <Text style={{ fontSize: 22 }}>{icon}</Text>
          ) : (
            icon
          )}
        </View>
      )}

      {/* Content column */}
      <View style={{ flex: 1 }}>
        <Text
          style={{
            fontSize: 16,
            fontFamily: 'Inter_600SemiBold',
            color: '#0F1116',
            lineHeight: 22,
          }}
        >
          {title}
        </Text>
        {description ? (
          <Text
            style={{
              fontSize: 13,
              fontFamily: 'Inter_400Regular',
              color: '#5C6170',
              lineHeight: 18,
              marginTop: 4,
            }}
          >
            {description}
          </Text>
        ) : null}
      </View>

      {/* Checkmark badge */}
      {selected && (
        <View
          style={{
            width: 20,
            height: 20,
            borderRadius: 10,
            backgroundColor: '#2F5FE0',
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 1,
          }}
        >
          <Text style={{ color: '#FFFFFF', fontSize: 12, lineHeight: 14 }}>
            ✓
          </Text>
        </View>
      )}
    </Pressable>
  );
}
