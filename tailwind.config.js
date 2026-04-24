/** @type {import('tailwindcss').Config} */
module.exports = {
  presets: [require('nativewind/preset')],
  content: ['./app/**/*.{js,jsx,ts,tsx}', './components/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#F7F7F8',
        surface: '#FFFFFF',
        border: '#E8E8EA',
        'border-strong': '#CFCFD3',
        ink: '#0F1116',
        'ink-muted': '#5C6170',
        'ink-faded': '#9499A5',
        accent: '#2F5FE0',
        'accent-bg': '#EAF0FE',
        success: '#1E8754',
        danger: '#C5391F',
        warn: '#B6791C',
      },
      fontFamily: {
        sans: ['Inter_400Regular'],
        mono: ['JetBrainsMono_400Regular'],
      },
    },
  },
  plugins: [],
};
