import { useColorScheme } from 'react-native';

const palette = {
  light: {
    bg: '#FFFFFF',
    card: '#F2F3F5',
    cardAlt: '#E6E8EB',
    text: '#0B0D10',
    muted: '#5F6670',
    accent: '#1F6FEB',
    accentText: '#FFFFFF',
    good: '#1A7F37',
    warn: '#9A6700',
    danger: '#CF222E',
    border: '#D0D7DE',
  },
  dark: {
    bg: '#0B0D10',
    card: '#16191D',
    cardAlt: '#22262B',
    text: '#F0F3F6',
    muted: '#9BA3AD',
    accent: '#4C8DFF',
    accentText: '#FFFFFF',
    good: '#3FB950',
    warn: '#D29922',
    danger: '#F85149',
    border: '#30363D',
  },
};

export type Colors = typeof palette.light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? palette.dark : palette.light;
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 } as const;
export const radius = 12;
/** Minimum tap target, larger than usual for sweaty hands. */
export const TAP = 52;
