/**
 * A simple side-view car drawn in code, painted in the owner's car colour. Used when there is no photo
 * of the model. Three shapes (sedan, hatchback, SUV); generic outlines, not any maker's design.
 */
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import type { BodyStyle } from '@/domain/vehicle';

/** Paint colour from the account's colour name ("Lava Blue", "Candy White"…); grey when unknown. */
export function paintColour(name: string | null | undefined): string {
  const n = (name ?? '').toLowerCase();
  const table: [RegExp, string][] = [
    [/lava|race|energy|crystal|metal blue|blue/, '#1F4E8C'],
    [/red|tornado|velvet|cherry/, '#B3202A'],
    [/white|moon|candy/, '#E9ECEF'],
    [/silver|brilliant|reflex/, '#B9BEC4'],
    [/grey|gray|carbon|steel|graphite/, '#5F646B'],
    [/black|deep|magic/, '#1C1D20'],
    [/gold|olive/, '#8A7A3E'],
    [/orange|honey|phoenix/, '#D9772B'],
    [/yellow|curcuma|sun/, '#E2B53A'],
    [/green|emerald|jungle/, '#2F6B4F'],
    [/brown|beige|cappuccino|toffee|magnetic/, '#6B5240'],
  ];
  return table.find(([re]) => re.test(n))?.[1] ?? '#7A8088';
}

function darker(hex: string, by: number): string {
  const v = parseInt(hex.slice(1), 16);
  const ch = (s: number) => Math.max(0, Math.round(((v >> s) & 0xff) * (1 - by)));
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}

/** Body outline (without wheels) per shape, on a 320 × 120 canvas; wheel centres at x 78 and 242, y 92. */
const BODY: Record<BodyStyle, { body: string; glass: string }> = {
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

export function CarArt({ body, colour, width = 320 }: { body: BodyStyle; colour: string; width?: number }) {
  const shape = BODY[body] ?? BODY.sedan;
  const shade = darker(colour, 0.35);
  return (
    <Svg width={width} height={(width * 120) / 320} viewBox="0 0 320 120">
      <Defs>
        <LinearGradient id="paint" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colour} />
          <Stop offset="1" stopColor={shade} />
        </LinearGradient>
        <RadialGradient id="shadow" cx="50%" cy="50%" rx="50%" ry="50%">
          <Stop offset="0" stopColor="#000" stopOpacity={0.22} />
          <Stop offset="1" stopColor="#000" stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx="160" cy="104" rx="150" ry="10" fill="url(#shadow)" />
      <Path d={shape.body} fill="url(#paint)" />
      <Path d={shape.glass} fill="#2B3440" opacity={0.85} />
      {[78, 242].map((x) => (
        <Circle key={x} cx={x} cy={92} r={19} fill="#1A1B1E" />
      ))}
      {[78, 242].map((x) => (
        <Circle key={`h${x}`} cx={x} cy={92} r={9} fill="#9AA0A6" />
      ))}
    </Svg>
  );
}
