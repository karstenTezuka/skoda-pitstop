/**
 * A side-view car drawn in code, painted in the owner's car colour. Used when there is no photo of the model.
 * Slavia, Kushaq and Kylaq have their own drawings (src/ui/car-shapes.json), traced by eye from side photos
 * and scaled from spec-sheet sizes; other models get a simple outline for their body style. Original
 * drawings: no maker logos or artwork.
 */
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import type { BodyStyle } from '@/domain/vehicle';

import SHAPES from './car-shapes.json';

/** Skoda India paint names (2024–2026 Slavia, Kushaq and Kylaq ranges, plus older shades) → paint. */
const PAINTS: [RegExp, string][] = [
  [/lava/, '#1D4A8A'],
  [/crystal\s*blue/, '#2A5FA8'],
  [/deep\s*black|magic\s*black/, '#141518'],
  [/candy\s*white|moon\s*white/, '#ECEEF0'],
  [/arctic\s*silver/, '#CDD1D5'],
  [/brilliant\s*silver|silver/, '#B8BDC3'],
  [/carbon\s*steel/, '#4A4F56'],
  [/steel\s*grey|steel\s*gray/, '#6C7178'],
  [/cherry/, '#8E1B24'],
  [/tornado|velvet/, '#C41E2A'],
  [/shimla|green|emerald|jungle/, '#66755A'],
  [/cappuccino|cappucino|beige/, '#B8A58A'],
  [/olive\s*gold|gold/, '#8C7B4A'],
  [/honey|orange|phoenix/, '#D9772B'],
  [/yellow|curcuma|sun/, '#E2B53A'],
  [/race|energy|metal\s*blue|blue/, '#1F4E8C'],
  [/red/, '#B3202A'],
  [/white/, '#ECEEF0'],
  [/grey|gray|graphite/, '#5F646B'],
  [/black/, '#141518'],
  [/brown|toffee|magnetic/, '#6B5240'],
];
const ROOF_BLACK = '#141518';

/** Paint colour from the account's colour name ("Lava Blue", "Candy White"…); grey when unknown. */
export function paintColour(name: string | null | undefined): string {
  return carLook(name).paint;
}

/**
 * Body paint and, for dual-tone cars ("Candy White with Black Roof", "Cherry Red / Black roof",
 * "Dual Tone Brilliant Silver"), a black roof. A plain "Deep Black" is not dual-tone.
 */
export function carLook(name: string | null | undefined): { paint: string; roof: string | null } {
  const n = (name ?? '').toLowerCase();
  const dual = /roof|dual|two[\s-]?tone/.test(n);
  // The body colour is the part before the roof wording, so "white with black roof" reads white.
  const base = dual ? n.split(/\bwith\b|\/|\+|\broof\b|dual[\s-]?tone|two[\s-]?tone/).map((s) => s.trim()).find((s) => s && !/^(black|carbon steel)$/.test(s)) ?? n : n;
  const paint = PAINTS.find(([re]) => re.test(base))?.[1] ?? '#7A8088';
  return { paint, roof: dual ? ROOF_BLACK : null };
}

interface Shape {
  body: string;
  liner: string;
  roofY: number;
  wheels: number[];
  wheelY: number;
  wheelR: number;
  sill: string | null;
  trim: string;
  sheen: string;
  lines: string[][];
  dlo: string;
  glass: string;
  belt: string;
  seams: string;
  handles: string;
  mirror: string;
  fuel?: number[];
  lights: string[][];
  glows: string[][];
  rails: string[] | null;
}
const DRAWN = SHAPES as unknown as Record<string, Shape>;

function shift(hex: string, f: number): string {
  const v = parseInt(hex.slice(1), 16);
  const ch = (s: number) => {
    const c = (v >> s) & 0xff;
    return Math.max(0, Math.min(255, Math.round(f < 1 ? c * f : c + (255 - c) * (f - 1))));
  };
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}

/** Five-spoke alloy: tyre, rim, spokes, hub. */
function Wheel({ x, y, r }: { x: number; y: number; r: number }) {
  const rim = r * 0.7;
  const spokes = Array.from({ length: 5 }, (_, i) => {
    const a = (i * 72 - 90) * (Math.PI / 180);
    const p = (ang: number, rr: number) => `${(x + rr * Math.cos(ang)).toFixed(1)} ${(y + rr * Math.sin(ang)).toFixed(1)}`;
    return `M${p(a - 0.22, 3.5)} L${p(a - 0.1, rim)} L${p(a + 0.1, rim)} L${p(a + 0.22, 3.5)} Z`;
  }).join(' ');
  return (
    <G>
      <Circle cx={x} cy={y} r={r} fill="#16171A" />
      <Circle cx={x} cy={y} r={rim + 0.5} fill="#2E3238" />
      <Circle cx={x} cy={y} r={rim} fill="none" stroke="url(#rim)" strokeWidth={1.6} />
      <Path d={spokes} fill="url(#rim)" />
      <Circle cx={x} cy={y} r={4} fill="#C9CED3" />
      <Circle cx={x} cy={y} r={1.6} fill="#5A5F66" />
    </G>
  );
}

function DrawnCar({ shape: m, paint, roof, width, sedan }: { shape: Shape; paint: string; roof: string | null; width: number; sedan: boolean }) {
  const light = shift(paint, 1.28);
  const shade = shift(paint, 0.55);
  const tone = (c: string) => (c === 'light' ? light : shade);
  return (
    <Svg width={width} height={(width * 120) / 320} viewBox="0 0 320 120">
      <Defs>
        <LinearGradient id="paint" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="0.38" stopColor={paint} />
          <Stop offset="1" stopColor={shade} />
        </LinearGradient>
        <LinearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#5B6878" />
          <Stop offset="0.5" stopColor="#252D38" />
          <Stop offset="1" stopColor="#1A2028" />
        </LinearGradient>
        <LinearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#E4E7EA" />
          <Stop offset="1" stopColor="#8E949B" />
        </LinearGradient>
        <LinearGradient id="sheen" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#fff" stopOpacity={0} />
          <Stop offset="0.45" stopColor="#fff" stopOpacity={0.28} />
          <Stop offset="1" stopColor="#fff" stopOpacity={0} />
        </LinearGradient>
        <RadialGradient id="shadow" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor="#000" stopOpacity={0.28} />
          <Stop offset="1" stopColor="#000" stopOpacity={0} />
        </RadialGradient>
        <ClipPath id="bodyClip">
          <Path d={m.body} />
        </ClipPath>
      </Defs>
      <Ellipse cx="160" cy={m.wheelY + m.wheelR} rx="150" ry="8" fill="url(#shadow)" />
      <Path d={m.liner} fill="#0D0E10" />
      <Path d={m.body} fill="url(#paint)" />
      {roof ? <Rect x="0" y="0" width="320" height={m.roofY} fill={roof} clipPath="url(#bodyClip)" /> : null}
      <Path d={m.sheen} fill="url(#sheen)" />
      {m.sill ? <Path d={m.sill} fill={shade} opacity={0.7} /> : null}
      <Path d={m.trim} fill="#1E2024" opacity={sedan ? 0.55 : 1} />
      {m.lines.map(([d, c], i) => (
        <Path key={`l${i}`} d={d} stroke={tone(c)} strokeWidth={1} fill="none" opacity={0.6} />
      ))}
      <Path d={m.dlo} fill="#141619" />
      <Path d={m.glass} fill="url(#glass)" />
      <Path d={m.belt} stroke="#C7CCD1" strokeWidth={1.2} opacity={0.8} fill="none" />
      <Path d={m.seams} stroke={shade} strokeWidth={0.9} fill="none" />
      {m.fuel ? <Rect x={m.fuel[0]} y={m.fuel[1]} width={m.fuel[2]} height={m.fuel[3]} rx={2} fill="none" stroke={shade} strokeWidth={0.8} /> : null}
      <Path d={m.handles} stroke="#D3D7DB" strokeWidth={2} strokeLinecap="round" opacity={0.8} />
      <Path d={m.mirror} fill={roof ?? shade} />
      {m.lights.map(([d, c], i) => (
        <Path key={`li${i}`} d={d} fill={c} />
      ))}
      {m.glows.map(([d, c], i) => (
        <Path key={`g${i}`} d={d} stroke={c} strokeWidth={1} strokeLinecap="round" fill="none" />
      ))}
      {m.wheels.map((x) => (
        <Wheel key={x} x={x} y={m.wheelY} r={m.wheelR} />
      ))}
      {m.rails ? <Path d={m.rails[0]} fill={m.rails[1]} /> : null}
    </Svg>
  );
}

/** Simple outlines for models without their own drawing, on the same 320 × 120 canvas. */
const OUTLINE: Record<BodyStyle, { body: string; glass: string }> = {
  sedan: {
    body: 'M18 84 C18 72 26 66 40 64 L92 58 C108 42 128 34 156 33 L200 33 C222 34 238 44 254 58 L290 64 C300 66 304 74 304 84 L304 90 L18 90 Z',
    glass: 'M102 58 C116 45 132 40 154 39 L176 39 L176 58 Z M184 39 L200 39 C218 40 232 48 244 58 L184 58 Z',
  },
  hatchback: {
    body: 'M22 84 C22 72 30 66 44 63 L96 57 C112 40 132 32 160 31 L230 32 C252 34 262 46 270 60 L292 66 C300 69 302 76 302 84 L302 90 L22 90 Z',
    glass: 'M106 57 C120 43 136 38 160 37 L184 37 L184 57 Z M192 37 L228 38 C244 40 252 48 258 57 L192 57 Z',
  },
  suv: {
    body: 'M18 82 C18 70 24 63 38 61 L84 56 C98 36 118 26 150 25 L236 26 C258 28 270 40 280 56 L294 60 C302 63 304 72 304 82 L304 90 L18 90 Z',
    glass: 'M96 56 C110 38 128 31 152 31 L178 31 L178 56 Z M186 31 L232 32 C250 34 260 44 268 56 L186 56 Z',
  },
  suvLarge: {
    body: 'M16 82 C16 70 22 62 36 60 L80 55 C94 34 114 24 146 23 L244 24 C266 26 278 38 288 55 L298 59 C304 62 306 71 306 82 L306 90 L16 90 Z',
    glass: 'M92 55 C106 36 124 29 148 29 L176 29 L176 55 Z M184 29 L240 30 C258 32 268 42 276 55 L184 55 Z',
  },
};

function OutlineCar({ body, paint, width }: { body: BodyStyle; paint: string; width: number }) {
  const shape = OUTLINE[body] ?? OUTLINE.sedan;
  return (
    <Svg width={width} height={(width * 120) / 320} viewBox="0 0 320 120">
      <Defs>
        <LinearGradient id="paint" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={paint} />
          <Stop offset="1" stopColor={shift(paint, 0.65)} />
        </LinearGradient>
        <LinearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#E4E7EA" />
          <Stop offset="1" stopColor="#8E949B" />
        </LinearGradient>
        <RadialGradient id="shadow" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor="#000" stopOpacity={0.22} />
          <Stop offset="1" stopColor="#000" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx="160" cy="106" rx="150" ry="9" fill="url(#shadow)" />
      <Path d={shape.body} fill="url(#paint)" />
      <Path d={shape.glass} fill="#2B3440" opacity={0.85} />
      <Wheel x={78} y={92} r={19} />
      <Wheel x={242} y={92} r={19} />
    </Svg>
  );
}

/**
 * The owner's car: the model's own drawing when there is one (by model key, e.g. "kushaq"),
 * painted from the account's colour name, with a black roof for dual-tone paint.
 */
export function CarArt({ model, body, colourName, width = 320 }: { model?: string; body: BodyStyle; colourName?: string | null; width?: number }) {
  const { paint, roof } = carLook(colourName);
  const shape = model ? DRAWN[model] : undefined;
  // The Slavia drawing is the house sedan for other sedans (Octavia, Superb, Rapid) too.
  const drawn = shape ?? (body === 'sedan' ? DRAWN.slavia : undefined);
  if (drawn) return <DrawnCar shape={drawn} paint={paint} roof={roof} width={width} sedan={drawn === DRAWN.slavia} />;
  return <OutlineCar body={body} paint={paint} width={width} />;
}
