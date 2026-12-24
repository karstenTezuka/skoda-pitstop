/**
 * What Pitstop knows about each Volkswagen model sold in India, and how it reads
 * the account's model / variant / colour strings into something the app can use
 * (body style, engine, gearbox, tachometer redline, gear ratios). Pure and unit-tested; nothing here talks to the network.
 *
 * VW's service sends free text such as model "Virtus", variant "Virtus GT Line MQ"
 * and colour "Rising Blue". Anything not recognised falls back to sensible
 * generic values, so an unlisted model still works, just with generic defaults.
 */
import type { VehicleProfile } from '@/model/types';

export type BodyStyle = 'sedan' | 'hatchback' | 'suv' | 'suvLarge';
export type Transmission = 'manual' | 'automatic' | 'dsg';

export interface ModelSpec {
  /** Stable key, also used to look up an optional photo (src/ui/car-photos.ts). */
  key: string;
  /** Name shown in the app, e.g. "Taigun". */
  name: string;
  body: BodyStyle;
  /** Only where the figure is well established; otherwise the owner enters it in Garage. */
  tankL?: number;
  /** Lower-case, alphanumeric-only fragments that identify the model in VW's strings. */
  match: string[];
}

/**
 * Skoda India's connected models, newest first. Tank sizes are Indian spec-sheet figures (as used by CarPulse).
 * Add yours here if it's missing.
 */
export const MODELS: ModelSpec[] = [
  { key: 'kylaq', name: 'Kylaq', body: 'suv', tankL: 44, match: ['kylaq'] },
  { key: 'slavia', name: 'Slavia', body: 'sedan', tankL: 45, match: ['slavia'] },
  { key: 'kushaq', name: 'Kushaq', body: 'suv', tankL: 50, match: ['kushaq'] },
  { key: 'kodiaq', name: 'Kodiaq', body: 'suvLarge', tankL: 58, match: ['kodiaq'] },
  { key: 'octavia', name: 'Octavia', body: 'sedan', tankL: 50, match: ['octavia'] },
  { key: 'superb', name: 'Superb', body: 'sedan', tankL: 66, match: ['superb'] },
  { key: 'rapid', name: 'Rapid', body: 'sedan', tankL: 55, match: ['rapid'] },
  { key: 'fabia', name: 'Fabia', body: 'hatchback', tankL: 45, match: ['fabia'] },
];

/** Used when the model isn't in MODELS. */
export const GENERIC_MODEL: ModelSpec = { key: 'generic', name: 'Skoda', body: 'sedan', match: [] };

export interface VehicleInfo {
  spec: ModelSpec;
  /** Title for the Car tab: the catalogue name, else VW's own model string, else "My car". */
  displayName: string;
  /** The variant without the model name, e.g. "GT Line MQ" → "GT Line". */
  trim: string;
  /** e.g. "1.0 TSI"; empty when unknown. */
  engine: string;
  transmission: Transmission | null;
  /** e.g. "6-speed manual", "DSG"; empty when unknown. */
  gearbox: string;
  /** Where the tachometer's red band starts. */
  redlineRpm: number;
  /** km/h per 1,000 rpm in each gear, when known; null hides the gear estimate. */
  gearRatios: readonly number[] | null;
}

/** km/h per 1,000 rpm for the 1.0 TSI with the 6-speed manual (approximate). */
export const RATIOS_1_0_TSI_6MT = [8, 14.5, 22, 29, 36, 43] as const;

function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function findModel(...texts: string[]): ModelSpec {
  const hay = texts.map(norm).join(' ');
  return MODELS.find((m) => m.match.some((frag) => hay.includes(frag))) ?? GENERIC_MODEL;
}

/** "1.0 TSI", "1.5 TSI", "2.0 TDI" … from any text, else ''. */
export function parseEngine(text: string): string {
  const m = /(\d\.\d)\s*(tsi|tdi|tfsi|mpi)/i.exec(text);
  return m ? `${m[1]} ${m[2].toUpperCase()}` : '';
}

/**
 * Gearbox from a variant string. VW India appends gearbox codes: MQ (manual),
 * AQ (torque-converter automatic), DQ (DSG); plain words work too.
 */
export function parseTransmission(text: string): Transmission | null {
  const t = ` ${text.toLowerCase()} `;
  if (/[\s(]dsg[\s)]|\bdq\d*\b/.test(t)) return 'dsg';
  if (/\b(at|aq\d*|automatic|tiptronic|tc)\b/.test(t)) return 'automatic';
  if (/\b(mt|mq\d*|manual)\b/.test(t)) return 'manual';
  return null;
}

/** Engine implied by well-known trims when VW's strings don't name it. */
function impliedEngine(spec: ModelSpec, variant: string): string {
  const v = variant.toLowerCase();
  if (spec.key === 'kodiaq') return '2.0 TSI';
  if (spec.key === 'kylaq') return '1.0 TSI';
  if (spec.key === 'slavia' || spec.key === 'kushaq') {
    if (/monte\s*carlo|sportline/.test(v) && /1\.5/.test(v)) return '1.5 TSI';
  }
  return '';
}

function gearboxLabel(transmission: Transmission | null): string {
  switch (transmission) {
    case 'manual':
      return 'Manual';
    case 'automatic':
      return 'Automatic';
    case 'dsg':
      return 'DSG';
    default:
      return '';
  }
}

/** Removes the brand and model name from the front of a variant, and gearbox codes from the end. */
function trimOf(variant: string, spec: ModelSpec, model: string): string {
  let t = variant.replace(/^\s*(skoda|škoda|volkswagen|vw)\s+/i, '');
  for (const name of [spec.name, model].filter(Boolean)) {
    t = t.replace(new RegExp(`^\\s*${escapeRegExp(name)}\\s*`, 'i'), '');
  }
  return t
    .replace(/\b(MQ|AQ|DQ)\d*\b/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Everything the app derives from the profile VW returns (or the demo profile). */
export function vehicleInfo(profile: Pick<VehicleProfile, 'model' | 'variant' | 'engine' | 'gearbox' | 'colour'> | null | undefined): VehicleInfo {
  const model = profile?.model?.trim() ?? '';
  const variant = profile?.variant?.trim() ?? '';
  const spec = findModel(model, variant);
  const engine = profile?.engine?.trim() || parseEngine(`${model} ${variant}`) || impliedEngine(spec, variant);
  const transmission = parseTransmission(`${profile?.gearbox ?? ''} ${variant}`);
  const gearbox = profile?.gearbox?.trim() || gearboxLabel(transmission);
  const diesel = /tdi/i.test(engine);
  return {
    spec,
    displayName: spec !== GENERIC_MODEL ? spec.name : titleCase(model) || 'My car',
    trim: trimOf(variant, spec, model),
    engine,
    transmission,
    gearbox,
    redlineRpm: diesel ? 4500 : engine.startsWith('2.0') ? 6500 : 6000,
    gearRatios: engine === '1.0 TSI' && transmission === 'manual' ? RATIOS_1_0_TSI_6MT : null,
  };
}

function titleCase(s: string): string {
  if (!s || ['skoda', 'škoda', 'volkswagen'].includes(s.toLowerCase())) return '';
  return s
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
