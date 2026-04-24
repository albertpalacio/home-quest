import type { LucideIcon } from 'lucide-react-native';

type IconProps = {
  icon: LucideIcon;
  size?: number;
  color?: string;
  strokeWidth?: number;
};

export function Icon({
  icon: IconComponent,
  size = 18,
  color = 'currentColor',
  strokeWidth = 2,
}: IconProps) {
  return <IconComponent color={color} size={size} strokeWidth={strokeWidth} />;
}
