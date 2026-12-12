import type { LampColour, WarningSeverity } from '@/domain/warning-guide';

import type { ColorName } from './theme';

export const LAMP_COLOUR: Record<LampColour, ColorName> = { red: 'red', yellow: 'orange', green: 'green', blue: 'blue' };

export const SEVERITY_LABEL: Record<WarningSeverity, string> = {
  critical: 'Critical: stop safely',
  caution: 'Caution: check soon',
  normal: 'Information',
};
