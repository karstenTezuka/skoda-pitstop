/**
 * A simple side-view car drawn in code, painted in the owner's car colour. Used when there is no photo
 * of the model. Three shapes (sedan, hatchback, SUV); generic outlines, not any maker's design.
 */
import Svg, { Circle, Defs, Ellipse, G, LinearGradient, Path, RadialGradient, Stop } from 'react-native-svg';

import type { BodyStyle } from '@/domain/vehicle';

/** Paint colour from the account's colour name ("Lava Blue", "Candy White"…); grey when unknown. */
export function paintColour(name: string | null | undefined): string {
  const n = (name ?? '').toLowerCase();
  const table: [RegExp, string][] = [
    [/lava/, '#1D4A8A'],
    [/race|energy|crystal|metal blue|blue/, '#1F4E8C'],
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

function lighter(hex: string, by: number): string {
  const v = parseInt(hex.slice(1), 16);
  const ch = (s: number) => Math.min(255, Math.round(((v >> s) & 0xff) + (255 - ((v >> s) & 0xff)) * by));
  return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`;
}

/** Five-spoke alloy: tyre, rim, spokes, hub. */
function Wheel({ x }: { x: number }) {
  const y = 92;
  const spokes = Array.from({ length: 5 }, (_, i) => {
    const a = (i * 72 - 90) * (Math.PI / 180);
    const w = 0.2;
    const p = (ang: number, r: number) => `${(x + r * Math.cos(ang)).toFixed(1)} ${(y + r * Math.sin(ang)).toFixed(1)}`;
    return `M${p(a - w, 3.5)} L${p(a - 0.09, 12.5)} L${p(a + 0.09, 12.5)} L${p(a + w, 3.5)} Z`;
  }).join(' ');
  return (
    <G>
      <Circle cx={x} cy={y} r={19} fill="#16171A" />
      <Circle cx={x} cy={y} r={17.5} fill="none" stroke="#2A2C30" strokeWidth={1} />
      <Circle cx={x} cy={y} r={13.5} fill="#2E3238" />
      <Circle cx={x} cy={y} r={13} fill="none" stroke="url(#rim)" strokeWidth={1.6} />
      <Path d={spokes} fill="url(#rim)" />
      <Circle cx={x} cy={y} r={4} fill="#C9CED3" />
      <Circle cx={x} cy={y} r={1.6} fill="#5A5F66" />
    </G>
  );
}

/**
 * A three-box sedan with a long bonnet, fast rear glass and short boot (Slavia-like proportions).
 * Original drawing; no maker logos or artwork.
 */
function DetailedSedan({ colour, width }: { colour: string; width: number }) {
  const shade = darker(colour, 0.45);
  const light = lighter(colour, 0.25);
  const body =
    'M16 88 L12 78 C11 71 15 66 24 64 C52 60 80 57 102 55 C118 44 134 36 152 34 C172 32 192 32 208 35 ' +
    'C228 40 244 50 254 56 C272 57 288 58 297 60 C302 64 304 72 303 80 L301 90 L266 90 ' +
    'A24 24 0 0 0 218 90 L102 90 A24 24 0 0 0 54 90 L18 90 Z';
  return (
    <Svg width={width} height={(width * 120) / 320} viewBox="0 0 320 120">
      <Defs>
        <LinearGradient id="paint" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={light} />
          <Stop offset="0.35" stopColor={colour} />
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
      </Defs>
      <Ellipse cx="160" cy="106" rx="152" ry="9" fill="url(#shadow)" />
      {/* arch liners */}
      <Path d="M54 90 A24 24 0 0 1 102 90 Z M218 90 A24 24 0 0 1 266 90 Z" fill="#0D0E10" />
      <Path d={body} fill="url(#paint)" />
      {/* sill and lower bumpers */}
      <Path d="M102 84 L218 84 L218 90 L102 90 Z" fill={shade} opacity={0.7} />
      <Path d="M14 82 L50 82 L54 90 L18 90 Z M270 82 L302 82 L301 90 L266 90 Z" fill="#1E2024" opacity={0.55} />
      {/* shoulder highlight and character line */}
      <Path d="M30 64 C90 58 200 56 290 60 L290 64 C200 61 90 62 30 68 Z" fill="url(#sheen)" />
      <Path d="M26 68 C100 63 200 62 298 64" stroke={light} strokeWidth={1} fill="none" opacity={0.6} />
      <Path d="M104 77 C150 76 190 76 222 77" stroke={shade} strokeWidth={1} fill="none" opacity={0.6} />
      {/* side glass: front door, rear door, quarter */}
      <Path
        d="M110 56 C122 46 136 40 152 39 L176 38 L176 57 Z M183 38 L202 38 C208 40 213 45 216 50 L218 57 L183 57 Z M223 51 C229 53 234 55 238 57 L223 57 Z"
        fill="url(#glass)"
      />
      <Path d="M108 58 L240 58" stroke="#C7CCD1" strokeWidth={1.2} opacity={0.8} />
      {/* door seams and handles */}
      <Path d="M106 59 L104 84 M179 58 L180 84 M222 58 C224 66 222 74 218 82" stroke={shade} strokeWidth={0.9} fill="none" />
      <Path d="M148 64 L160 64 M204 64 L215 64" stroke="#D3D7DB" strokeWidth={2} strokeLinecap="round" opacity={0.8} />
      {/* mirror */}
      <Path d="M108 56 L117 51 C121 50 124 52 123 55 L118 59 Z" fill={shade} />
      {/* headlight, grille, fog */}
      <Path d="M17 67 C25 64 36 63 46 63 L41 68 C32 69 24 70 18 71 Z" fill="#EAF1F8" />
      <Path d="M20 67 L42 64.5" stroke="#9FC3E8" strokeWidth={0.8} />
      <Path d="M12 73 L17 72 L18 80 L13 80 Z" fill="#1A1C20" />
      <Path d="M20 84 L32 84" stroke="#EAF1F8" strokeWidth={1.4} strokeLinecap="round" opacity={0.7} />
      {/* tail light and boot lip */}
      <Path d="M282 59 L297 60 C300 62 301 64 302 67 L284 64 Z" fill="#B3202A" />
      <Path d="M286 62 L300 64" stroke="#FF6A6A" strokeWidth={0.8} />
      <Path d="M254 56 C272 56.5 288 57.5 297 59" stroke={light} strokeWidth={1} fill="none" opacity={0.7} />
      <Wheel x={78} />
      <Wheel x={242} />
    </Svg>
  );
}

export function CarArt({ body, colour, width = 320 }: { body: BodyStyle; colour: string; width?: number }) {
  if (body === 'sedan') return <DetailedSedan colour={colour} width={width} />;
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
