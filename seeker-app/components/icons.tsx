// Our own icons, drawn here (no emoji, no icon font): the site's 24-px grid, 2-px lines, square-ish ends; plus the T7 mark,
// the brain's mark and the four Long Tail logos (terminal/nav.js T7LT / T7SwapX, the same drawings).
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg'
import { useId } from 'react'
import { View } from 'react-native'
import { C, SKINS } from '@/constants/theme'

type P = { n: string; size?: number; c?: string; w?: number }
export function Ic({ n, size = 20, c = '#fff', w = 2 }: P) {
  const s = {
    stroke: c,
    strokeWidth: w,
    fill: 'none',
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  }
  const d: Record<string, any> = {
    menu: <Path d="M4 7h16M4 12h16M4 17h16" {...s} />,
    sun: (
      <G {...s}>
        <Circle cx={12} cy={12} r={4} />
        <Path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </G>
    ),
    search: (
      <G {...s}>
        <Circle cx={11} cy={11} r={6.5} />
        <Path d="M16 16l4.5 4.5" />
      </G>
    ),
    x: <Path d="M6 6l12 12M18 6L6 18" {...s} />,
    chev: <Path d="M6 9l6 6 6-6" {...s} />,
    up: <Path d="M6 15l6-6 6 6" {...s} />,
    back: <Path d="M15 5l-7 7 7 7" {...s} />,
    right: <Path d="M9 5l7 7-7 7" {...s} />,
    copy: (
      <G {...s}>
        <Rect x={8} y={8} width={12} height={12} rx={2} />
        <Path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" />
      </G>
    ),
    wallet: (
      <G {...s}>
        <Rect x={3} y={6} width={18} height={13} rx={2.5} />
        <Path d="M3 10h18M16 14.5h2" />
      </G>
    ),
    line: <Path d="M3 17l5-5 4 3 7-8M3 21h18" {...s} />,
    candle: (
      <G {...s}>
        <Path d="M7 3v4M7 15v6M17 3v6M17 17v4" />
        <Rect x={5} y={7} width={4} height={8} rx={0.6} />
        <Rect x={15} y={9} width={4} height={8} rx={0.6} />
      </G>
    ),
    heat: (
      <G {...s}>
        <Rect x={3.5} y={3.5} width={17} height={17} rx={2} />
        <Path d="M3.5 9.2h17M3.5 14.8h17M9.2 3.5v17M14.8 3.5v17" />
      </G>
    ),
    flip: <Path d="M8 4v16M8 20l-4-4M8 20l4-4M16 20V4M16 4l-4 4M16 4l4 4" {...s} />,
    check: <Path d="M5 12.5l4.5 4.5L19 7.5" {...s} />,
    plus: <Path d="M12 5v14M5 12h14" {...s} />,
    star: <Path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 17l-5.2 2.6 1-5.8L3.5 9.7l5.9-.9z" {...s} />,
    trophy: <Path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4" {...s} />,
    bot: (
      <G {...s}>
        <Rect x={5} y={8} width={14} height={11} rx={3} />
        <Path d="M12 4v4M9.5 13h.01M14.5 13h.01" />
      </G>
    ),
    out: <Path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" {...s} />,
    chat: <Path d="M4 5h16v11H9l-5 4z" {...s} />,
    full: <Path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" {...s} />,
    star2: <Path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" {...s} fill={c} />,
    refresh: <Path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4" {...s} />,
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {d[n] || null}
    </Svg>
  )
}

// the brain's mark: two hemispheres of linked nodes (askpanel.js)
// The brain mark (its original shape), coloured like the four Long Tail icons: blue outline, lime network, the centre node amber.
// mono = one colour (on a filled button).
export function BrainMark({ size = 22, c, mono }: { size?: number; c?: string; mono?: boolean }) {
  const [bo, bg, by] = C.art.bmark
  const o = mono ? c || '#fff' : bo, g = mono ? c || '#fff' : bg, y = mono ? c || '#fff' : by
  const hemi =
    'M24 8C22 5.5 17.5 5.5 15.5 8 11.5 7.5 8.5 10.5 9 14 6 15.5 5 19.5 7 22 5 24.5 5.5 28.5 8.5 30 8.5 34 12 37 16 36 18 39 22 39.5 24 37.5'
  return (
    <Svg width={size} height={size * 0.9} viewBox="4.5 4.8 39 35.2">
      <G fill="none" stroke={o} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round">
        <Path d={hemi} />
        <Path d={hemi} transform="matrix(-1 0 0 1 48 0)" />
      </G>
      <G stroke={g} strokeWidth={1.8} strokeLinecap="round" opacity={0.9}>
        <Path d="M16 13L24 19M32 13L24 19M12 21L24 19M24 19L36 21M24 19L18 28M24 19L30 28M18 28L24 33M30 28L24 33" />
      </G>
      <Circle cx={24} cy={19} r={2.6} fill={y} />
      <Circle cx={18} cy={28} r={2.2} fill={g} />
      <Circle cx={30} cy={28} r={2.2} fill={g} />
      <Circle cx={24} cy={33} r={2.2} fill={g} />
    </Svg>
  )
}

// the T7 mark: blue T7 with the amber bar under the 7
// Our own gecko (top-down, heading right; viewBox 0 0 40 20), for the Long Tail edition. Not CoinGecko's mascot: an
// original drawing in its colours. pose 'a' / 'b' = the two steps of its run (diagonal legs together).
export function GeckoParts({
  pose = 'a',
  ph,
  c = C.art.gecko,
  tail = C.art.tail,
}: {
  pose?: 'a' | 'b'
  ph?: number // 0..1 through one stride (a running gecko); without it, pose 'a' / 'b'
  c?: string
  tail?: string
}) {
  // our own gecko, seen from above, pointing right in a 40 x 20 box: flat and chunky, big round cartoon eyes,
  // CoinGecko's green with the yellow as its tail (their colours only, never their mascot or logo)
  // its walk: diagonal legs swing together (front-top with back-bottom), the body wiggles a little and the tail sways
  const sw = Math.sin(2 * Math.PI * (ph ?? (pose === 'a' ? 0.25 : 0.75)))
  const L = 3.2 * sw
  const legs: [number, number, number, number][] = [
    [26.5, 7.6, 28.6 + L, 3.2 + Math.max(0, -sw) * 0.8],
    [26.5, 12.4, 28.6 - L, 16.8 - Math.max(0, sw) * 0.8],
    [18.5, 7.8, 17.4 - L, 3.4 + Math.max(0, sw) * 0.8],
    [18.5, 12.2, 17.4 + L, 16.6 - Math.max(0, -sw) * 0.8],
  ]
  const body = (3.5 * sw).toFixed(2),
    wag = (-9 * sw).toFixed(2)
  return (
    <G transform={`rotate(${body} 22 10)`}>
      <G transform={`rotate(${wag} 16 10)`}>
        <Path d="M0.6 10C5 9.6 10 8.9 16 7.8L16 12.2C10 11.1 5 10.4 0.6 10Z" fill={tail} />
      </G>
      {legs.map(([x0, y0, x1, y1], i) => (
        <G key={i}>
          <Path d={`M${x0} ${y0}L${x1} ${y1}`} stroke={c} strokeWidth={2.4} strokeLinecap="round" />
          <Circle cx={x1} cy={y1} r={1.5} fill={c} />
        </G>
      ))}
      <Path d="M14.5 10C14.5 7 17.6 5.8 22 5.8C26.4 5.8 29 7 29.4 8.4V11.6C29 13 26.4 14.2 22 14.2C17.6 14.2 14.5 13 14.5 10Z" fill={c} />
      <Path d="M27.4 6.6C29.6 4.6 34.4 4.4 37 6.6C39.4 8.6 39.4 11.4 37 13.4C34.4 15.6 29.6 15.4 27.4 13.4Z" fill={c} />
      <Circle cx={33} cy={6.1} r={2.5} fill="#fff" />
      <Circle cx={33} cy={13.9} r={2.5} fill="#fff" />
      <Circle cx={33.9} cy={6} r={1.35} fill="#111" />
      <Circle cx={33.9} cy={14} r={1.35} fill="#111" />
    </G>
  )
}

export function Gecko({ w = 80, pose = 'a', ph, c }: { w?: number; pose?: 'a' | 'b'; ph?: number; c?: string }) {
  return (
    <Svg width={w} height={w / 2} viewBox="0 0 40 20">
      <GeckoParts pose={pose} ph={ph} {...(c ? { c, tail: c } : {})} />
    </Svg>
  )
}

// The T7 mark, Long Tail edition: the letters in gecko greens, and the old amber dash is now a small gecko's tail.
export function T7Mark({ h = 30, dark = true, gecko = true }: { h?: number; dark?: boolean; gecko?: boolean }) {
  const w = h * (70 / 42)
  // its own gradient id: two marks on screen (or a hidden page's) must not share one
  const id = (dark ? 't7gd' : 't7gl') + useId().replace(/[^a-zA-Z0-9]/g, '')
  // the skin's art for this mark's background (a dark mark on a dark page, a light one on a light page)
  const A = SKINS[C.skin].art[dark ? 'dark' : 'light']
  return (
    <View style={{ height: h, width: w }}>
      <Svg width={w} height={h} viewBox="0 0 70 42">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={A.mark[0]} />
            <Stop offset="1" stopColor={A.mark[1]} />
          </LinearGradient>
        </Defs>
        <Path d="M2 4h24v8h-8v26H9V12H2z" fill={`url(#${id})`} />
        <Path d="M29 4h27v7L42 38h-9.5l13-26H29z" fill={`url(#${id})`} />
        {gecko ? (
          <G transform="translate(43 29.6) scale(0.64)">
            <GeckoParts c={A.gecko} tail={A.tail} />
          </G>
        ) : null}
      </Svg>
    </View>
  )
}

// the four Long Tail logos (terminal/nav.js T7LT, T7SwapX)
const B = '#5b86ff',
  GR = '#8dc63f',
  AM = '#ffb84a'
export type LTK = 'survival' | 'swapx' | 'survive' | 'scoutbot'
export function LTLogo({ k, size = 26 }: { k: LTK; size?: number }) {
  const r = { fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  const S: Record<LTK, any> = {
    survival: (
      <>
        <Path d="M3 4v16h18" stroke={B} strokeWidth={1.6} {...r} opacity={0.55} />
        <Path d="M6 10c3 .5 4.5 4.5 7 6.5s4.5 1.8 7.5 1.8" stroke={B} strokeWidth={1.9} {...r} />
        <Path d="M6.5 5.8h3.2l1.5-2.6 2.1 5.2 1.5-2.6h3" stroke={GR} strokeWidth={2} {...r} />
        <Circle cx={19.6} cy={5.8} r={1.4} fill={AM} />
      </>
    ),
    swapx: (
      <>
        <Path d="M2 18l4-3 3 1.5 3.5-5 3.5 2.5 6-6" stroke={B} strokeWidth={1.8} {...r} />
        <Circle cx={12.5} cy={11} r={5} fill="rgba(141,198,63,.2)" stroke={GR} strokeWidth={2} />
        <Path d="M16.2 14.7l3.6 3.6" stroke={GR} strokeWidth={2.4} strokeLinecap="round" />
        <Circle cx={11.3} cy={11.3} r={1.2} fill="#fff" />
        <Circle cx={14} cy={9.2} r={1.2} fill={AM} />
      </>
    ),
    survive: (
      <G transform="translate(0 -2.5)">
        <Path d="M3.5 16.5a8.5 8.5 0 0 1 17 0" stroke={B} strokeWidth={2} {...r} />
        <Path d="M5.6 11.2l1.4.8M12 7.9v1.6M18.4 11.2l-1.4.8" stroke={B} strokeWidth={1.6} {...r} opacity={0.6} />
        <Path d="M12 16.5l4.6-5.4" stroke={GR} strokeWidth={2.4} {...r} />
        <Circle cx={12} cy={16.5} r={2.2} fill={GR} />
        <Circle cx={12} cy={16.5} r={0.9} fill="#fff" />
        <Path d="M8 20.5h8" stroke={AM} strokeWidth={1.8} {...r} />
      </G>
    ),
    scoutbot: (
      <>
        <Circle cx={12} cy={12} r={9} stroke={B} strokeWidth={1.8} {...r} />
        <Path d="M12 3a9 9 0 0 1 7.8 4.5" stroke={GR} strokeWidth={2.4} {...r} />
        <Circle cx={19.2} cy={15.4} r={1.3} fill={AM} />
        <Path d="M12 9.2V7.6" stroke={B} strokeWidth={1.5} {...r} />
        <Circle cx={12} cy={7.1} r={0.9} fill={AM} />
        <Rect x={7.6} y={9.4} width={8.8} height={6.6} rx={2} stroke={B} strokeWidth={1.6} {...r} />
        <Circle cx={10.4} cy={12.6} r={1.15} fill={GR} />
        <Circle cx={13.6} cy={12.6} r={1.15} fill={GR} />
      </>
    ),
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {S[k]}
    </Svg>
  )
}
export const LT_TOOLS: [LTK, string, string][] = [
  ['survival', 'Launch survival', 'How long each launchpad’s launches last'],
  ['swapx', 'Swap X-Ray', 'What a wallet’s swaps really cost'],
  ['survive', 'Will it survive?', 'Any coin’s odds, from launches like it'],
  ['scoutbot', 'Scout + Long Tail Bot', 'Every new launch, and the bot that trades them'],
]
