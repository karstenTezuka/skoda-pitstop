import { useColorScheme } from 'react-native';

/**
 * iOS system colours (Human Interface Guidelines), resolved per appearance.
 * Hex values rather than PlatformColor so they also work inside SVG and on Android.
 */
const light = {
  background: '#F2F2F7', // systemGroupedBackground
  card: '#FFFFFF', // secondarySystemGroupedBackground
  cardElevated: '#F2F2F7', // tertiarySystemGroupedBackground
  label: '#000000',
  secondaryLabel: 'rgba(60,60,67,0.6)',
  tertiaryLabel: 'rgba(60,60,67,0.3)',
  separator: 'rgba(60,60,67,0.29)',
  fill: 'rgba(120,120,128,0.2)', // systemFill
  fillTertiary: 'rgba(118,118,128,0.12)',
  blue: '#007AFF',
  green: '#34C759',
  orange: '#FF9500',
  red: '#FF3B30',
  yellow: '#FFCC00',
  teal: '#30B0C7',
  indigo: '#5856D6',
  purple: '#AF52DE',
  pink: '#FF2D55',
  gray: '#8E8E93',
};

const dark: typeof light = {
  background: '#000000',
  card: '#1C1C1E',
  cardElevated: '#2C2C2E',
  label: '#FFFFFF',
  secondaryLabel: 'rgba(235,235,245,0.6)',
  tertiaryLabel: 'rgba(235,235,245,0.3)',
  separator: 'rgba(84,84,88,0.65)',
  fill: 'rgba(120,120,128,0.36)',
  fillTertiary: 'rgba(118,118,128,0.24)',
  blue: '#0A84FF',
  green: '#30D158',
  orange: '#FF9F0A',
  red: '#FF453A',
  yellow: '#FFD60A',
  teal: '#40CBE0',
  indigo: '#5E5CE6',
  purple: '#BF5AF2',
  pink: '#FF375F',
  gray: '#8E8E93',
};

export type Palette = typeof light;
export type ColorName = keyof Palette;

export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

/** Status → colour, so meaning maps the same way on every screen. */
export function severityColor(p: Palette, severity: 'ok' | 'warn' | 'critical' | 'neutral'): string {
  switch (severity) {
    case 'ok':
      return p.green;
    case 'warn':
      return p.orange;
    case 'critical':
      return p.red;
    default:
      return p.gray;
  }
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { card: 22, tile: 18, control: 12, pill: 999 } as const;
