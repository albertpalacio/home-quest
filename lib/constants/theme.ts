export const graphiteTheme = {
  bg: '#F7F7F8',
  surface: '#FFFFFF',
  border: '#E8E8EA',
  borderStrong: '#CFCFD3',
  text: '#0F1116',
  textMuted: '#5C6170',
  textFaded: '#9499A5',
  accent: '#2F5FE0',
  accentBg: '#EAF0FE',
  green: '#1E8754',
  red: '#C5391F',
  amber: '#B6791C',
} as const;

export const colors = {
  bg: '#F7F7F8',
  surface: '#FFFFFF',
  border: '#E8E8EA',
  borderStrong: '#CFCFD3',
  text: '#0F1116',
  textMuted: '#5C6170',
  textFaded: '#9499A5',
  accent: '#2F5FE0',
  accentBg: '#EAF0FE',
  green: '#1E8754',
  red: '#C5391F',
  amber: '#B6791C',
} as const;

export type GraphiteTheme = typeof graphiteTheme;
