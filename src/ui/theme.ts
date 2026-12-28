import { Platform, useColorScheme } from 'react-native';

/**
 * iOS system colours (Human Interface Guidelines), resolved per appearance.
 * Hex values rather than PlatformColor so they also work inside SVG and on Android.
 */
const light = {
  background: '#F7F5F2', // warm paper
  card: '#FFFFFF',
  cardElevated: '#EFECE7',
  label: '#1C1C1E', // ink
  secondaryLabel: 'rgba(60,56,50,0.68)',
  tertiaryLabel: 'rgba(60,56,50,0.34)',
  separator: 'rgba(60,56,50,0.18)',
  fill: 'rgba(120,112,100,0.18)',
  fillTertiary: 'rgba(120,112,100,0.10)',
  onAccent: '#FFFFFF', // text on a solid accent fill
  blue: '#1D4A8A', // Lava Blue, the one accent
  green: '#2E7D4F',
  orange: '#B45F06',
  red: '#B3261E',
  yellow: '#8A6A00',
  teal: '#1F7A80',
  indigo: '#4B4AA8',
  purple: '#7E3FA8',
  pink: '#B0305A',
  gray: '#6F6A63',
  // Soft event tints: pale backgrounds that keep dark text and icons AA readable.
  blueSoft: '#E3EBF6',
  greenSoft: '#E1F0E6',
  orangeSoft: '#FBEBD3',
  redSoft: '#FADFDC',
  yellowSoft: '#F6EBC4',
  tealSoft: '#DCEFF0',
  indigoSoft: '#E7E6F6',
  purpleSoft: '#EFE3F6',
  pinkSoft: '#F7E0E8',
  graySoft: '#ECE9E4',
};

const dark: typeof light = {
  background: '#141311',
  card: '#201F1C',
  cardElevated: '#2B2925',
  label: '#F4F1EC',
  secondaryLabel: 'rgba(244,241,236,0.66)',
  tertiaryLabel: 'rgba(244,241,236,0.32)',
  separator: 'rgba(244,241,236,0.16)',
  fill: 'rgba(244,241,236,0.18)',
  fillTertiary: 'rgba(244,241,236,0.10)',
  onAccent: '#0E1A2E',
  blue: '#86AEE6',
  green: '#6CCB8E',
  orange: '#F0A44E',
  red: '#F28B82',
  yellow: '#E5C65A',
  teal: '#6CCBD0',
  indigo: '#A3A2F0',
  purple: '#C79BEB',
  pink: '#F08AAE',
  gray: '#A8A299',
  blueSoft: '#22304A',
  greenSoft: '#1F3326',
  orangeSoft: '#3D2C17',
  redSoft: '#40211F',
  yellowSoft: '#3A3216',
  tealSoft: '#1D3436',
  indigoSoft: '#2B2B47',
  purpleSoft: '#35264A',
  pinkSoft: '#43222F',
  graySoft: '#2B2925',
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

/** The solid colour names (the ones with a `…Soft` tint). */
export type TintName = 'blue' | 'green' | 'orange' | 'red' | 'yellow' | 'teal' | 'indigo' | 'purple' | 'pink' | 'gray';

/** Pale background that goes with an accent colour. */
export function softOf(p: Palette, name: ColorName): string {
  const key = `${name}Soft` as ColorName;
  return key in p ? p[key] : p.graySoft;
}

/** New York (ui-serif) on iOS for journal headings; the system serif elsewhere. */
export const SERIF = Platform.OS === 'ios' ? 'ui-serif' : 'serif';

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { card: 22, tile: 18, control: 12, pill: 999 } as const;
