import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';

import { searchWarnings, WARNING_GUIDE, type WarningFilter, type WarningGuideEntry } from '@/domain/warning-guide';
import { warningLamps } from '@/domain/warnings';
import { useTelemetry } from '@/hub/hooks';
import { Segmented } from '@/ui/form';
import { Row, Section } from '@/ui/list';
import { EmptyState, Screen } from '@/ui/screen';
import { AppText } from '@/ui/text';
import { LAMP_COLOUR, SEVERITY_LABEL } from '@/ui/warning-meta';

const FILTERS: { value: WarningFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'critical', label: 'Critical' },
  { value: 'caution', label: 'Caution' },
  { value: 'normal', label: 'Normal' },
];

export default function WarningLightsScreen() {
  const telemetry = useTelemetry();
  const [filter, setFilter] = useState<WarningFilter>('all');
  const [query, setQuery] = useState('');

  const litIds = useMemo(() => {
    if (!telemetry) return new Set<string>();
    const lit = new Set(warningLamps(telemetry).filter((l) => l.on).map((l) => l.id));
    return new Set(WARNING_GUIDE.filter((e) => e.lamp && lit.has(e.lamp)).map((e) => e.id));
  }, [telemetry]);

  const results = searchWarnings(WARNING_GUIDE, filter, query);
  const groups = (['critical', 'caution', 'normal'] as const)
    .map((sev) => [sev, results.filter((e) => e.severity === sev)] as const)
    .filter(([, list]) => list.length > 0);
  const onNow = WARNING_GUIDE.filter((e) => litIds.has(e.id));

  const row = (e: WarningGuideEntry) => (
    <Row
      key={e.id}
      icon={e.symbol}
      iconBackground={LAMP_COLOUR[e.colour]}
      title={e.name}
      subtitle={e.meaning}
      value={litIds.has(e.id) ? 'On now' : undefined}
      valueColor="red"
      chevron
      onPress={() => router.push({ pathname: '/car/warning/[id]', params: { id: e.id } })}
    />
  );

  return (
    <Screen>
      <Stack.Screen
        options={{
          headerSearchBarOptions: {
            placeholder: 'Search lights, e.g. oil, tyre, ABS',
            hideWhenScrolling: false,
            autoCapitalize: 'none',
            onChangeText: (e) => setQuery(e.nativeEvent.text),
            onCancelButtonPress: () => setQuery(''),
          },
        }}
      />
      <Segmented options={FILTERS} value={filter} onChange={setFilter} />

      {onNow.length > 0 && query === '' && filter === 'all' ? (
        <Section header="On now" footer="Lit from your car’s latest readings.">{onNow.map(row)}</Section>
      ) : null}

      {groups.length === 0 ? (
        <EmptyState title="No matching lights" message="Try another word, or switch the filter to All." />
      ) : (
        groups.map(([sev, list]) => (
          <Section key={sev} header={SEVERITY_LABEL[sev]}>
            {list.map(row)}
          </Section>
        ))
      )}
      <AppText variant="footnote" color="secondaryLabel" align="center">
        General guidance for Volkswagen petrol cars. Lamps vary by model and variant; your owner’s manual has the final word.
      </AppText>
    </Screen>
  );
}
