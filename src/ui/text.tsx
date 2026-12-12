import { Platform, Text, type TextProps, type TextStyle } from 'react-native';

import { useTheme, type ColorName } from './theme';

/** SF Pro Rounded on iOS; Android's default sans (it has no rounded system face). */
const ROUNDED = Platform.OS === 'ios' ? 'ui-rounded' : undefined;

/** iOS Dynamic Type text styles (default "Large" size). */
const variants = {
  largeTitle: { fontSize: 34, lineHeight: 41, fontWeight: '700' },
  title1: { fontSize: 28, lineHeight: 34, fontWeight: '700' },
  title2: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  title3: { fontSize: 20, lineHeight: 25, fontWeight: '600' },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  body: { fontSize: 17, lineHeight: 22, fontWeight: '400' },
  callout: { fontSize: 16, lineHeight: 21, fontWeight: '400' },
  subhead: { fontSize: 15, lineHeight: 20, fontWeight: '400' },
  footnote: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' },
  caption2: { fontSize: 11, lineHeight: 13, fontWeight: '400' },
  /** Hero numbers: SF Pro Rounded. */
  metric: { fontSize: 34, lineHeight: 40, fontWeight: '600', fontFamily: ROUNDED },
  metricSmall: { fontSize: 24, lineHeight: 29, fontWeight: '600', fontFamily: ROUNDED },
} satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof variants;

/** The same type scale for places that can't use AppText (SVG overlays, animated TextInput). */
export const textVariants = variants;

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  color?: ColorName;
  /** Fixed-width digits so changing numbers don't jitter. */
  tabular?: boolean;
  weight?: TextStyle['fontWeight'];
  align?: TextStyle['textAlign'];
}

export function AppText({ variant = 'body', color = 'label', tabular, weight, align, style, ...rest }: AppTextProps) {
  const theme = useTheme();
  return (
    <Text
      {...rest}
      style={[
        variants[variant],
        { color: theme[color] },
        tabular && { fontVariant: ['tabular-nums'] },
        weight != null && { fontWeight: weight },
        align != null && { textAlign: align },
        style,
      ]}
    />
  );
}
