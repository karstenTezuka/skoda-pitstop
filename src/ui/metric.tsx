import { StyleSheet, View } from 'react-native';

import type { Kind } from '@/model/types';

import { AppText, type TextVariant } from './text';
import type { ColorName } from './theme';

export interface MetricProps {
  value: string;
  unit?: string;
  caption?: string;
  captionColor?: ColorName;
  valueColor?: ColorName;
  /** Estimated/entered values get a visible marker so a guess never reads as a measurement. */
  kind?: Kind;
  size?: 'large' | 'small';
  accessibilityLabel?: string;
}

const KIND_MARK: Partial<Record<Kind, string>> = { estimated: 'est.', entered: 'entered', imported: 'imported' };

export function Metric({
  value,
  unit,
  caption,
  captionColor = 'secondaryLabel',
  valueColor = 'label',
  kind,
  size = 'large',
  accessibilityLabel,
}: MetricProps) {
  const valueVariant: TextVariant = size === 'large' ? 'metric' : 'metricSmall';
  const mark = kind ? KIND_MARK[kind] : undefined;
  return (
    <View accessible accessibilityLabel={accessibilityLabel ?? [value, unit, mark, caption].filter(Boolean).join(' ')}>
      <View style={styles.row}>
        {/* Shrink-to-fit so long values (₹10,288.20, ~310) never wrap to a new line. */}
        <AppText variant={valueVariant} color={valueColor} tabular numberOfLines={1} adjustsFontSizeToFit style={styles.value}>
          {value}
        </AppText>
        {unit ? (
          <AppText variant={size === 'large' ? 'title3' : 'subhead'} color="secondaryLabel" weight="600" style={styles.unit}>
            {unit}
          </AppText>
        ) : null}
        {mark ? (
          <AppText variant="caption" color="secondaryLabel" style={styles.unit}>
            {mark}
          </AppText>
        ) : null}
      </View>
      {caption ? (
        <AppText variant="footnote" color={captionColor} numberOfLines={2}>
          {caption}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 3,
  },
  value: {
    flexShrink: 1,
  },
  unit: {
    marginLeft: 1,
    flexShrink: 0,
  },
});
