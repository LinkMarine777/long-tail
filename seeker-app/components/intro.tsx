// The intro (12-15): the approved preview (claude.ai artifact HmYsA9scuXPM32pZuQL62p) ported scene by scene. A stage card with a
// small working copy of the app's screen, the title + words under it, Back / dots / Next. The guide walks to each thing in turn on
// one smooth curve (turning in place first), stops beside it or under it, taps it (a soft wash over it + one faint ripple), waits,
// and walks on; between steps it walks to the open space at the bottom right while one screen fades into the next. Standing, it
// sways slightly about its nose. Gecko skin: the gecko; T7 skin: a small light with a short tail (the fox was scrapped). On the
// brain, little geckos (or comets) run the links. Coins, prices and numbers are live (tour-data).
// One file for both apps: EDITION picks the steps (the Seeker app shows a shorter set made of the same scenes).
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useQuery } from '@tanstack/react-query'
import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { Animated, Easing, Image, Linking, Modal, Pressable, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg'
import { C } from '@/constants/theme'
import { Err, Row, T } from '@/components/ui'
import { useSession } from '@/features/session'
import { Pic, TD, useTD, useTourData } from '@/components/tour-data'
import { coin, launches, survival } from '@/utils/api'
import { px } from '@/utils/fmt'

const EDITION = 'seeker' as 't7' | 'seeker'
export const INTRO_KEY = EDITION === 't7' ? 't7intro-app5' : 't7intro4'
let opener: null | (() => void) = null
export const onOpenIntro = (f: null | (() => void)) => {
  opener = f
}
export const openIntro = () => opener?.()
export const introSeen = async () => !!(await AsyncStorage.getItem(INTRO_KEY).catch(() => '1'))

// the guide: the gecko on the gecko skin (always in the Seeker app), the light on the T7 skin
const gkSkin = () => (C as any).skin !== 't7'
const useGecko = () => EDITION === 'seeker' || gkSkin()
const SF = require('../assets/images/sf.png')

// ---------- the preview's look ----------
const pal = () => ({ st: C.pn, cd: C.pn2, pl: C.pn3, ln: C.ln2, ac: C.ac, ont: C.onAc, dim: C.dim, tx: C.ink, up: C.gn, dn: C.rd })
const card = (s: object = {}) => ({ backgroundColor: pal().cd, borderColor: pal().ln, borderWidth: 1, borderRadius: 12, paddingVertical: 9, paddingHorizontal: 11, ...s })
const pill = (on = false, s: object = {}) => ({
  backgroundColor: on ? pal().ac : pal().pl,
  borderColor: on ? pal().ac : pal().ln,
  borderWidth: 1,
  borderRadius: 999,
  paddingVertical: 5,
  paddingHorizontal: 11,
  ...s,
})
const pillT = (on = false) => ({ w: 'b' as const, size: 12, c: on ? pal().ont : pal().tx })
const btn = { backgroundColor: '', borderRadius: 12, padding: 11, alignItems: 'center' as const }
const P = (n?: number | null) => (n == null ? '' : n >= 1 ? '$' + n.toFixed(2) : '$' + n.toPrecision(4))
const CH = ({ n, size = 12 }: { n?: number | null; size?: number }) =>
  n == null ? null : (
    <T size={size} c={n >= 0 ? pal().up : pal().dn}>
      {(n >= 0 ? '+' : '') + n.toFixed(1) + '%'}
    </T>
  )
const ICO: Record<string, string> = {
  x: 'M18.9 2H22l-7.6 8.7L23 22h-6.8l-5.3-6.9L4.8 22H1.7l8.1-9.3L1 2h7l4.8 6.3zm-1.2 18h1.9L7.4 4H5.4z',
  web: 'M12 2a10 10 0 100 20 10 10 0 000-20zm0 2c.8 1.2 1.5 2.5 1.9 4h-3.8c.4-1.5 1.1-2.8 1.9-4zM4.3 14a8 8 0 010-4h3.4a16.6 16.6 0 000 4zm5.4 0a14.7 14.7 0 010-4h4.6a14.7 14.7 0 010 4zm6.6 0a16.6 16.6 0 000-4h3.4a8 8 0 010 4z',
  tg: 'M21.9 4.3l-3.3 15.5c-.2 1.1-.9 1.4-1.8.9l-5-3.7-2.4 2.3c-.3.3-.5.5-1 .5l.4-5.1 9.3-8.4c.4-.4-.1-.6-.6-.2L5.9 13.3l-4.9-1.5c-1.1-.3-1.1-1.1.2-1.6L20.5 2.8c.9-.3 1.7.2 1.4 1.5z',
  copy: 'M8 3h11a2 2 0 012 2v11h-2V5H8zM4 7h11a2 2 0 012 2v11a2 2 0 01-2 2H4a2 2 0 01-2-2V9a2 2 0 012-2zm0 2v11h11V9z',
  search: 'M10 2a8 8 0 016.3 12.9l5.4 5.4-1.4 1.4-5.4-5.4A8 8 0 1110 2zm0 2a6 6 0 100 12 6 6 0 000-12z',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 17l-5.2 2.6 1-5.8L3.5 9.7l5.9-.9zM12 7.8l-1.3 2.7-3 .4 2.2 2.1-.5 3L12 14.6l2.6 1.4-.5-3 2.2-2.1-3-.4z',
}
const Icon = ({ n, s = 15 }: { n: string; s?: number }) => (
  <Svg width={s} height={s} viewBox="0 0 24 24">
    <Path d={ICO[n]} fill={pal().dim} fillRule="evenodd" />
  </Svg>
)
const Gift = () => (
  <Svg width={20} height={20} viewBox="0 0 28 28">
    <Rect x={4} y={11} width={20} height={14} rx={1.5} fill="none" stroke="#3ab34a" strokeWidth={2} />
    <Rect x={3} y={7} width={22} height={5} fill="none" stroke="#3ab34a" strokeWidth={2} />
    <Path d="M14 7v4M14 7c-3-4-7-3-5 0M14 7c3-4 7-3 5 0" fill="none" stroke="#3ab34a" strokeWidth={2} />
    <SvgText x={14} y={22} textAnchor="middle" fontSize={8.5} fontFamily="Geist-Bold" fill="#3ab34a">
      3%
    </SvgText>
  </Svg>
)
const Mark = () =>
  gkSkin() ? (
    <Svg width={92} height={69.5} viewBox="0 0 86 65">
      <Path d="M0 0H40V15H27.5V65H12.5V15H0Z" fill="#b4e06a" />
      <Path d="M44 0H84V15L63 65H48L68 15H44Z" fill="#76b82e" />
      <Path d="M62 61C70 60 78 59 86 60L86 64C78 64 70 63 62 61Z" fill="#f9d84a" />
    </Svg>
  ) : (
    <Svg width={92} height={69.5} viewBox="0 0 86 65">
      <Path d="M0 0H40V15H27.5V65H12.5V15H0Z" fill="#4a7aff" />
      <Path d="M44 0H84V15L63 65H48L68 15H44Z" fill="#4a7aff" />
      <Rect x={68} y={58} width={18} height={7} fill="#ffd23f" />
    </Svg>
  )
// the preview's gecko drawing (16 leg phases), heading right in a 40 x 20 box
function GP({ ph }: { ph: number }) {
  const sw = Math.sin(2 * Math.PI * ph),
    Lg = 3.2 * sw,
    c = '#4bcc00',
    t = '#f9d84a'
  const legs = [
    [26.5, 7.6, 28.6 + Lg, 3.2 + Math.max(0, -sw) * 0.8],
    [26.5, 12.4, 28.6 - Lg, 16.8 - Math.max(0, sw) * 0.8],
    [18.5, 7.8, 17.4 - Lg, 3.4 + Math.max(0, sw) * 0.8],
    [18.5, 12.2, 17.4 + Lg, 16.6 - Math.max(0, -sw) * 0.8],
  ]
  return (
    <G transform={`rotate(${(3 * sw).toFixed(2)} 22 10)`}>
      <G transform={`rotate(${(-8 * sw).toFixed(2)} 16 10)`}>
        <Path d="M0.6 10C5 9.6 10 8.9 16 7.8L16 12.2C10 11.1 5 10.4 0.6 10Z" fill={t} />
      </G>
      {legs.map(([a, b, x, y], i) => (
        <G key={i}>
          <Path d={`M${a} ${b}L${x.toFixed(2)} ${y.toFixed(2)}`} stroke={c} strokeWidth={2.4} strokeLinecap="round" />
          <Circle cx={x} cy={y} r={1.5} fill={c} />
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

// ---------- things the guide can reach: K registers a view by its key, with its wash ----------
type Reg = { reg: (k: string, v: any, wash: Animated.Value) => void }
const KC = createContext<Reg>({ reg: () => {} })
function K({ k, style, r = 0, children }: { k: string; style?: any; r?: number; children?: ReactNode }) {
  const { reg } = useContext(KC)
  const [wash] = useState(() => new Animated.Value(0))
  return (
    <View ref={(v) => reg(k, v, wash)} style={style}>
      {children}
      <Animated.View
        pointerEvents="none"
        style={{ position: 'absolute', left: -1, top: -1, right: -1, bottom: -1, borderRadius: r, backgroundColor: pal().ac, opacity: wash }}
      />
    </View>
  )
}
// a .fade: hidden until its step's run shows it
function Fade({ on, style, children }: { on: boolean; style?: any; children?: ReactNode }) {
  const [o] = useState(() => new Animated.Value(0))
  useEffect(() => {
    Animated.timing(o, { toValue: on ? 1 : 0, duration: on ? 450 : 0, easing: Easing.inOut(Easing.ease), useNativeDriver: true }).start()
  }, [on, o])
  return <Animated.View style={[style, { opacity: o }]}>{children}</Animated.View>
}
type FX = { typed: string; res: boolean; ans: boolean; fill: boolean }
const FXC = createContext<FX>({ typed: '', res: false, ans: false, fill: false })
const COL = { position: 'absolute' as const, left: 14, right: 14, top: 14, bottom: 14, flexDirection: 'column' as const, gap: 10 }

// ---------- the scenes (the preview's screens) ----------
function SHook() {
  const D = useTD()
  return (
    <View style={[COL, { justifyContent: 'center', alignItems: 'center', gap: 22 }]}>
      <K k="mark" r={12} style={{ borderRadius: 12, paddingVertical: 4, paddingHorizontal: 6 }}>
        <Mark />
      </K>
      <K k="kinds" r={999} style={{ flexDirection: 'row', gap: 4, borderRadius: 999 }}>
        {['Memes', 'Stocks', 'Majors', 'DeFi'].map((k) => (
          <View key={k} style={pill(false, { paddingHorizontal: 8 })}>
            <T {...pillT()}>{k}</T>
          </View>
        ))}
      </K>
      <Row gap={6}>
        {[D.c.SOL, D.c.JUP, D.c.STONK, D.c.ZCAT, D.c.SI, D.nv[0]].map((a, n) => (
          <Pic key={n} a={a} d={24} c={pal().pl} />
        ))}
      </Row>
    </View>
  )
}
function SFind() {
  const D = useTD()
  const fx = useContext(FXC)
  const nv = D.nv[0]
  return (
    <View style={[COL, { justifyContent: 'center', gap: 14 }]}>
      <View style={[card(), { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
        <Icon n="search" />
        <K k="sq" r={6} style={{ minHeight: 20, minWidth: 64, borderRadius: 6, justifyContent: 'center' }}>
          <T w="b" size={16}>
            {fx.typed}
          </T>
        </K>
      </View>
      <Fade on={fx.res}>
        <K k="res" r={12} style={card()}>
          <Row gap={8}>
            <Pic a={nv} d={24} c="#76b900" />
            <T w="b" size={16} style={{ flex: 1 }}>
              Nvidia
            </T>
            <View style={pill(false, { paddingVertical: 2, paddingHorizontal: 8 })}>
              <T w="b" size={10.5}>
                STOCK
              </T>
            </View>
          </Row>
          <T size={12} c={pal().dim} style={{ marginTop: 4 }}>
            {(D.nv.length || 3) + ' versions · xStocks, Backpack, Ondo'}
          </T>
          <Row gap={8} style={{ marginTop: 8, justifyContent: 'space-between' }}>
            <Row gap={8}>
              <Pic a={nv} d={24} c="#76b900" />
              <T w="b" size={12}>
                ${nv?.symbol || 'NVDAx'}
              </T>
            </Row>
            <Row gap={0}>
              <T size={12}>{P(nv?.usdPrice) + ' '}</T>
              <CH n={nv?.stats24h?.priceChange} />
            </Row>
          </Row>
        </K>
      </Fade>
    </View>
  )
}
function SRead() {
  const D = useTD()
  const a = D.c.MASK,
    X = D.mx || {}
  const s1 = a?.stats1h
  const v1 = (s1?.buyVolume || 0) + (s1?.sellVolume || 0)
  const ch = a?.stats24h?.priceChange
  const tiles: [string, string, number | null | undefined, boolean?][] = [
    ['Market cap', a?.mcap ? '$' + short(a.mcap) : '—', null],
    ['Volume 24h', a?.stats24h ? '$' + short((a.stats24h.buyVolume || 0) + (a.stats24h.sellVolume || 0)) : '—', null],
    ['Liquidity', a?.liquidity ? '$' + short(a.liquidity) : '—', null],
    ['Holders', a?.holderCount ? a.holderCount.toLocaleString('en-US') : '—', a?.stats24h?.holderChange],
    ['$' + (X.q?.[0] || 'ZEC'), X.q ? P(X.q[1]) : '—', X.q?.[2], true],
    ['Real buy 1h', v1 > 0 && s1?.buyOrganicVolume != null ? ((s1.buyOrganicVolume / v1) * 100).toFixed(1) + '%' : '—', null],
    ['Top 10', a?.audit?.topHoldersPercentage != null ? a.audit.topHoldersPercentage.toFixed(1) + '%' : '—', null],
    ['Paid out 24h', X.paid24 != null ? '$' + short(X.paid24) : '—', null],
  ]
  const ln = D.mline && D.mline.length > 1 ? D.mline : [1, 1]
  const lo = Math.min(...ln),
    hi = Math.max(...ln),
    rg = hi - lo || 1
  // the preview's calm curve: the day's closes averaged into 10 points, joined smoothly
  const NB = 10
  const avg = Array.from({ length: NB }, (_, b) => {
    const a0 = Math.floor((b * ln.length) / NB),
      a1 = Math.max(a0 + 1, Math.floor(((b + 1) * ln.length) / NB))
    const sl = ln.slice(a0, a1)
    return sl.reduce((t, x) => t + x, 0) / sl.length
  })
  const lo2 = Math.min(...avg),
    rg2 = Math.max(...avg) - lo2 || rg
  const pts = avg.map((x, i) => [(i / (NB - 1)) * 300, 20 + (1 - (x - lo2) / rg2) * 80])
  let line = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1)
  for (let k = 1; k < pts.length; k++) {
    const p0 = pts[k - 1],
      p1 = pts[k],
      mx = (p0[0] + p1[0]) / 2
    line += ` C${mx.toFixed(1)} ${p0[1].toFixed(1)} ${mx.toFixed(1)} ${p1[1].toFixed(1)} ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}`
  }
  const [cw, setCw] = useState(0)
  return (
    <View style={[COL, { gap: 9 }]}>
      <Row gap={8} style={{ alignItems: 'flex-start' }}>
        <Pic a={a} d={34} c={pal().pl} />
        <View style={{ flex: 1 }}>
          <T w="b" size={16}>
            $MASK
            <T w="b" size={11.5} c="#8a93a3">
              {' /$' + (X.q?.[0] || 'ZEC')}
            </T>
          </T>
          <T size={12} c={pal().dim} style={{ marginTop: -2 }}>
            {a?.name || 'Nullmask'}
          </T>
        </View>
        <K k="price" r={6} style={{ paddingTop: 3, borderRadius: 6 }}>
          <T w="b" size={15} c={ch != null && ch < 0 ? pal().dn : pal().up}>
            {a?.usdPrice ? px(a.usdPrice) : '…'}
          </T>
        </K>
      </Row>
      <Row gap={4} style={{ justifyContent: 'space-between' }}>
        <Row gap={3}>
          <T size={11} c={pal().dim}>
            {a ? a.id.slice(0, 4) + '…' + a.id.slice(-4) : 'HuAX…CUa7'}
          </T>
          <Icon n="copy" />
        </Row>
        <Image source={SF} style={{ width: 16, height: 16, borderRadius: 4 }} />
        <Gift />
        <Icon n="star" />
        <Icon n="x" />
        <Icon n="web" />
        <Icon n="tg" />
        <Icon n="search" />
      </Row>
      <Row gap={5}>
        {([['5m', a?.stats5m], ['1h', a?.stats1h], ['6h', a?.stats6h], ['24h', a?.stats24h]] as const).map(([k, st]) => (
          <View key={k} style={{ flex: 1, alignItems: 'center', paddingVertical: 4, borderRadius: 8, backgroundColor: 'rgba(127,140,180,.13)' }}>
            <Row gap={0}>
              <T size={10} c={pal().dim}>
                {k + ' '}
              </T>
              <CH n={st?.priceChange} size={10} />
            </Row>
          </View>
        ))}
      </Row>
      <K k="t8" r={10} style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 7, borderRadius: 10 }}>
        {tiles.map(([k, val, c, lk]) => (
          <View key={k} style={{ width: '25%', paddingHorizontal: 2, paddingTop: 3, paddingBottom: 2 }}>
            <T size={9} c={pal().dim} numberOfLines={1}>
              {k + (lk ? ' ›' : '')}
            </T>
            <T w="b" size={11.5} numberOfLines={1} c={lk ? (c != null && c < 0 ? pal().dn : pal().up) : pal().tx}>
              {val}
            </T>
            <T w="b" size={9.5} c={c != null && c < 0 ? pal().dn : pal().up} style={{ minHeight: 12 }}>
              {c != null ? (c >= 0 ? '+' : '') + c.toFixed(1) + '%' : ''}
            </T>
          </View>
        ))}
      </K>
      <View style={{ flex: 1, minHeight: 60, marginTop: 4 }} onLayout={(e) => setCw(e.nativeEvent.layout.width * 1000 + e.nativeEvent.layout.height)}>
        {cw ? (
          <Svg width={Math.floor(cw / 1000)} height={cw % 1000} viewBox="0 0 300 120" preserveAspectRatio="none">
            <Defs>
              <LinearGradient id="icg" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={pal().ac} stopOpacity={0.22} />
                <Stop offset="1" stopColor={pal().ac} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Path d={line + ' L300 120 L0 120Z'} fill="url(#icg)" />
            <Path d={line} fill="none" stroke={pal().ac} strokeWidth={2} vectorEffect="non-scaling-stroke" />
          </Svg>
        ) : null}
      </View>
    </View>
  )
}
const short = (n: number) =>
  n >= 1e9 ? (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : n.toFixed(0)
function SAsk() {
  const D = useTD()
  const fx = useContext(FXC)
  const J = D.c.JUP
  const jc = J?.stats24h?.priceChange
  const rows: [string, string, string][] = [
    ['Volume', 'Looks fine', pal().up],
    ['Holders', 'Careful', '#ffc23d'],
    ['Chart', jc != null ? (jc >= 0 ? 'Up ' : 'Down ') + Math.abs(jc).toFixed(1) + '% today' : 'Steady today', pal().dim],
  ]
  return (
    <View style={[COL, { justifyContent: 'center', gap: 12 }]}>
      <View style={[card(), { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }]}>
        <Pic a={J} d={24} c="#00c2a8" />
        <T w="b" size={16}>
          Is $JUP real?
        </T>
      </View>
      <K k="askb" r={999} style={[pill(true, { paddingVertical: 6, paddingHorizontal: 18 }), { alignSelf: 'center' }]}>
        <T {...pillT(true)}>Ask the brain</T>
      </K>
      <Fade on={fx.ans}>
        <K k="ans" r={12} style={[card(), { gap: 10 }]}>
          <Row gap={12}>
            <Svg width={58} height={58} viewBox="0 0 80 80">
              <Circle cx={40} cy={40} r={32} fill="none" stroke={pal().ln} strokeWidth={8} />
              <Circle cx={40} cy={40} r={32} fill="none" stroke={pal().up} strokeWidth={8} strokeDasharray="165 201" strokeLinecap="round" transform="rotate(-90 40 40)" />
            </Svg>
            <View>
              <T w="b" size={16} c={pal().up}>
                LOOKS ORGANIC
              </T>
              <T size={12} c={pal().dim}>
                Real buyers on both sides.
              </T>
            </View>
          </Row>
          {rows.map(([k, s, c]) => (
            <Row key={k} style={{ justifyContent: 'space-between' }}>
              <T w="b" size={12}>
                {k}
              </T>
              <T size={12} c={c}>
                {s}
              </T>
            </Row>
          ))}
        </K>
      </Fade>
    </View>
  )
}
const FCOL = {
  t7: { radar: '#4a7aff', holders: '#22d3ee', chart: '#a78bfa', scores: '#fbbf24', kols: '#f472b6', flow: '#2dd4bf', rising: '#fb923c', combo: '#e2e8ff' },
  gk: { radar: '#8dc63f', holders: '#3fd0a0', chart: '#f9d84a', scores: '#ffa94d', kols: '#ff86a8', flow: '#5ec8f2', rising: '#b48cff', combo: '#9fb8a5' },
}
const FN: Record<string, string> = { radar: 'RADAR', holders: 'HOLDERS', chart: 'CHART', scores: 'SCORES', kols: 'KOLS', flow: 'FLOW', rising: 'RISING', combo: 'COMBOS' }
// the brain: the core, eight families, coins around them; signals run core -> family -> coin
function SBrain({ on }: { on: boolean }) {
  const D = useTD()
  const gk = useGecko()
  const col = (gkSkin() ? FCOL.gk : FCOL.t7) as Record<string, string>
  const [sz, setSz] = useState<[number, number]>([0, 0])
  const Cc = [156, 186]
  const fam = Object.keys(FN)
  const fa = fam.map((f, i) => {
    const a = ((22.5 + 45 * i) * Math.PI) / 180
    return { f, x: Cc[0] + Math.cos(a) * 80, y: Cc[1] + Math.sin(a) * 80, a }
  })
  const syms = ['SOL', 'JUP', 'STONK', 'ZCAT', 'SI', 'NVDAX']
  const cn = syms.map((s, i) => {
    const a = ([-90, -30, 30, 150, 210, -150][i] * Math.PI) / 180
    return { s, x: Cc[0] + Math.cos(a) * 138, y: Cc[1] + Math.sin(a) * 138 }
  })
  const qc = (a: number[], b: number[], bend: number) => {
    const mx = (a[0] + b[0]) / 2,
      my = (a[1] + b[1]) / 2,
      dx = b[0] - a[0],
      dy = b[1] - a[1]
    return [mx - dy * bend, my + dx * bend]
  }
  const qd = (a: number[], b: number[], bend: number) => {
    const c = qc(a, b, bend)
    return `M${a[0].toFixed(1)} ${a[1].toFixed(1)} Q${c[0].toFixed(1)} ${c[1].toFixed(1)} ${b[0].toFixed(1)} ${b[1].toFixed(1)}`
  }
  const pairs: [number, number][] = []
  cn.forEach((c, j) => {
    fa.map((F, i) => [i, Math.hypot(F.x - c.x, F.y - c.y)] as [number, number])
      .sort((a, b) => a[1] - b[1])
      .slice(0, 2)
      .forEach(([i]) => pairs.push([i, j]))
  })
  // a run's path, sampled: core -> family (bend .16), family -> coin (bend -.18)
  const samp = (i: number, j: number) => {
    const out: number[][] = []
    const seg = (a: number[], b: number[], bend: number) => {
      const c = qc(a, b, bend)
      for (let k = 0; k <= 40; k++) {
        const t = k / 40
        out.push([(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]])
      }
      return out.length - 1
    }
    const mid = seg(Cc, [fa[i].x, fa[i].y], 0.16)
    seg([fa[i].x, fa[i].y], [cn[j].x, cn[j].y], -0.18)
    const L = [0]
    for (let k = 1; k < out.length; k++) L.push(L[k - 1] + Math.hypot(out[k][0] - out[k - 1][0], out[k][1] - out[k - 1][1]))
    return { pts: out, L, mid }
  }
  type Run = { i: number; j: number; t0: number; dur: number; s: ReturnType<typeof samp> }
  const runs = useRef<Run[]>([])
  const next = useRef(0)
  const [, setTick] = useState(0)
  const [rot] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (!on) return
    const a = Animated.loop(Animated.timing(rot, { toValue: 1, duration: 26000, easing: Easing.linear, useNativeDriver: true }))
    a.start()
    let raf = 0
    const tick = (now: number) => {
      if (now > next.current && runs.current.length < (gk ? 4 : 5)) {
        next.current = now + 650 + Math.random() * 500
        const [i, j] = pairs[Math.floor(Math.random() * pairs.length)]
        const s = samp(i, j)
        runs.current.push({ i, j, t0: now, dur: s.L[s.L.length - 1] / 0.07, s })
      }
      runs.current = runs.current.filter((r) => now - r.t0 < r.dur)
      setTick(now)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      a.stop()
      runs.current = []
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, gk])
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
  const lit = new Set<string>()
  const movers = runs.current.map((r, n) => {
    const u = Math.min(1, (now - r.t0) / r.dur)
    const tot = r.s.L[r.s.L.length - 1]
    const d = u * tot
    let k = r.s.L.findIndex((x) => x >= d)
    if (k < 1) k = 1
    const p0 = r.s.pts[k - 1],
      p1 = r.s.pts[k]
    const f = (d - r.s.L[k - 1]) / (r.s.L[k] - r.s.L[k - 1] || 1)
    const x = p0[0] + (p1[0] - p0[0]) * f,
      y = p0[1] + (p1[1] - p0[1]) * f
    lit.add(k <= r.s.mid ? 'c' + r.i : 'f' + r.i + '_' + r.j)
    const c = col[fa[r.i].f]
    if (gk) {
      const ang = (Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) * 180) / Math.PI,
        ph = Math.floor(d / 7) % 4
      return (
        <G key={n} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${ang.toFixed(1)}) scale(.55) translate(-38 -10)`}>
          <GP ph={ph / 4} />
        </G>
      )
    }
    return <Circle key={n} cx={x} cy={y} r={3.2} fill="#fff" stroke={c} strokeWidth={1.6} />
  })
  const [W, H] = sz
  const k = W ? Math.min(W / 312, H / 400) : 1
  const ox = (W - 312 * k) / 2,
    oy = (H - 400 * k) / 2
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0 }} onLayout={(e) => setSz([e.nativeEvent.layout.width, e.nativeEvent.layout.height])}>
      {W ? (
        <>
          <Svg width={W} height={H} viewBox="0 0 312 400" preserveAspectRatio="xMidYMid meet" style={{ position: 'absolute', left: 0, top: 0 }}>
            {fa.map((F, i) => (
              <Path key={'c' + i} d={qd(Cc, [F.x, F.y], 0.16)} fill="none" stroke={col[F.f]} strokeWidth={1.4} strokeOpacity={lit.has('c' + i) ? 0.7 : 0.22} />
            ))}
            {pairs.map(([i, j]) => (
              <Path
                key={'f' + i + '_' + j}
                d={qd([fa[i].x, fa[i].y], [cn[j].x, cn[j].y], -0.18)}
                fill="none"
                stroke={col[fa[i].f]}
                strokeWidth={1.2}
                strokeOpacity={lit.has('f' + i + '_' + j) ? 0.7 : 0.18}
              />
            ))}
            {movers}
            <Circle cx={Cc[0]} cy={Cc[1]} r={27} fill={pal().cd} stroke={pal().ac} strokeWidth={2} />
            <SvgText x={Cc[0]} y={Cc[1] + 5.5} textAnchor="middle" fontSize={16} fontFamily="Geist-Bold" fill={pal().tx}>
              T7
            </SvgText>
            {fa.map((F) => {
              const c = Math.cos(F.a),
                s = Math.sin(F.a)
              const an = c > 0.2 ? 'start' : c < -0.2 ? 'end' : 'middle'
              const lx = F.x + (an === 'start' ? 9 : an === 'end' ? -9 : 0),
                ly = F.y + (an === 'middle' ? (s > 0 ? 18 : -11) : 4)
              return (
                <G key={'n' + F.f}>
                  <Circle cx={F.x} cy={F.y} r={6} fill={col[F.f]} />
                  <SvgText x={lx} y={ly} textAnchor={an} fontSize={8.5} fontFamily="Geist-Bold" fill={col[F.f]} letterSpacing={0.34}>
                    {FN[F.f]}
                  </SvgText>
                </G>
              )
            })}
            {cn.map((c) => (
              <Circle key={'k' + c.s} cx={c.x} cy={c.y} r={14} fill={pal().cd} stroke={pal().ln} />
            ))}
          </Svg>
          {[38, 46].map((r, n) => (
            <Animated.View
              key={r}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: ox + (Cc[0] - r) * k,
                top: oy + (Cc[1] - r) * k,
                transform: [{ rotate: rot.interpolate({ inputRange: [0, 1], outputRange: n ? ['0deg', '-246deg'] : ['0deg', '360deg'] }) }],
              }}
            >
              <Svg width={2 * r * k} height={2 * r * k} viewBox={`0 0 ${2 * r} ${2 * r}`}>
                <Circle cx={r} cy={r} r={r - 0.5} fill="none" stroke={pal().ac} strokeOpacity={n ? 0.2 : 0.35} strokeDasharray={n ? '14 10' : '3 7'} />
              </Svg>
            </Animated.View>
          ))}
          {cn.map((c) => (
            <View key={c.s} style={{ position: 'absolute', left: ox + (c.x - 12) * k, top: oy + (c.y - 12) * k }}>
              <Pic a={D.c[c.s] || (c.s === 'NVDAX' ? D.nv[0] : undefined)} d={24 * k} c={pal().pl} />
            </View>
          ))}
          <K
            k="core"
            r={999}
            style={{ position: 'absolute', left: ox + (Cc[0] - 27) * k, top: oy + (Cc[1] - 27) * k, width: 54 * k, height: 54 * k, borderRadius: 999 }}
          />
        </>
      ) : null}
    </View>
  )
}
function STrade() {
  const D = useTD()
  const sp = D.c.SOL?.usdPrice,
    jp = D.c.JUP?.usdPrice
  return (
    <View style={[COL, { justifyContent: 'center' }]}>
      <K
        k="paper"
        r={999}
        style={{ flexDirection: 'row', gap: 4, alignSelf: 'center', borderRadius: 999, padding: 3, backgroundColor: pal().pl, borderWidth: 1, borderColor: pal().ln }}
      >
        <View style={pill(true, { borderWidth: 0 })}>
          <T {...pillT(true)}>Paper</T>
        </View>
        <View style={pill(false, { borderWidth: 0, backgroundColor: 'transparent' })}>
          <T {...pillT()}>Real</T>
        </View>
      </K>
      <PayGet a={D.c.SOL} b={D.c.JUP} got={sp && jp ? ((0.1 * sp) / jp) * 0.995 : null} />
      <K k="buy" r={12} style={[btn, { backgroundColor: pal().ac }]}>
        <T w="b" size={16} c={pal().ont}>
          Buy
        </T>
      </K>
    </View>
  )
}
function PayGet({ a, b, got }: { a?: any; b?: any; got: number | null }) {
  return (
    <>
      <View style={card()}>
        <T size={12} c={pal().dim}>
          You pay
        </T>
        <Row gap={8}>
          <T w="b" size={22} style={{ flex: 1 }}>
            0.1
          </T>
          <Pic a={a} d={24} c="#9945ff" />
          <T w="b" size={16}>
            SOL
          </T>
        </Row>
      </View>
      <View style={card()}>
        <T size={12} c={pal().dim}>
          You receive
        </T>
        <Row gap={8}>
          <T w="b" size={22} style={{ flex: 1 }}>
            {got != null ? (got >= 1000 ? Math.round(got).toLocaleString('en-US') : got.toFixed(2)) : '…'}
          </T>
          <Pic a={b} d={24} c="#00c2a8" />
          <T w="b" size={16}>
            {b?.symbol || 'JUP'}
          </T>
        </Row>
      </View>
    </>
  )
}
function SLook({ below }: { below?: ReactNode }) {
  const gk = gkSkin()
  const cards: [string, string, string][] = gk
    ? [
        ['t7', 'T7', '#4a7aff'],
        ['gk', 'Gecko', '#8dc63f'],
      ]
    : [
        ['gk', 'Gecko', '#8dc63f'],
        ['t7', 'T7', '#4a7aff'],
      ]
  const mine = gk ? 'gk' : 't7'
  return (
    <View style={[COL, { justifyContent: 'center', gap: 12 }]}>
      <Row gap={10} style={{ justifyContent: 'center' }}>
        {cards.map(([k, a, c]) => {
          const inner = (
            <>
              <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: c }} />
              <T w="b" size={16}>
                {a}
              </T>
            </>
          )
          const st = [card({ paddingVertical: 14, paddingHorizontal: 8, borderColor: k === mine ? pal().ac : pal().ln }), { width: 100, alignItems: 'center' as const, gap: 9 }]
          return k === mine ? (
            <K key={k} k="mine" r={12} style={st}>
              {inner}
            </K>
          ) : (
            <View key={k} style={st}>
              {inner}
            </View>
          )
        })}
      </Row>
      {below}
    </View>
  )
}
// Seeker: a paper buy of a launch in the Degen Emulator, its fill graded against CoinGecko
function SPaper() {
  const D = useTD()
  const fx = useContext(FXC)
  const sp = D.c.SOL?.usdPrice
  const L = D.list.find((x) => x.usdPrice && x.symbol) as any
  return (
    <View style={[COL, { justifyContent: 'center' }]}>
      <K k="paper" r={999} style={{ flexDirection: 'row', gap: 4, alignSelf: 'center', borderRadius: 999, padding: 3, backgroundColor: pal().pl, borderWidth: 1, borderColor: pal().ln }}>
        <View style={pill(true, { borderWidth: 0 })}>
          <T {...pillT(true)}>Spot</T>
        </View>
        <View style={pill(false, { borderWidth: 0, backgroundColor: 'transparent' })}>
          <T {...pillT()}>Leverage</T>
        </View>
      </K>
      <PayGet a={D.c.SOL} b={L} got={sp && L?.usdPrice ? ((0.1 * sp) / L.usdPrice) * 0.995 : null} />
      <K k="buy" r={12} style={[btn, { backgroundColor: pal().ac }]}>
        <T w="b" size={16} c={pal().ont}>
          Buy
        </T>
      </K>
      <Fade on={fx.fill}>
        <K k="fill" r={12} style={[card(), { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: pal().up }} />
          <View style={{ flex: 1 }}>
            <T w="b" size={13}>
              Paper fill at a real Jupiter quote
            </T>
            <T size={12} c={pal().dim}>
              Graded against CoinGecko&apos;s price. Nothing is sent.
            </T>
          </View>
        </K>
      </Fade>
    </View>
  )
}
// Seeker: Will it survive? for a launch the study follows (live odds from launches like it)
function SOdds() {
  const D = useTD()
  const fx = useContext(FXC)
  const q = useQuery({
    queryKey: ['intro-odds'],
    queryFn: async () => {
      const ls = await launches('stonkfun').catch(() => [] as any[])
      for (const l of ls.slice(0, 6)) {
        const c: any = await coin((l as any).m).catch(() => null)
        const o = (c?.odds || []).find((x: any) => x.d === 7) || (c?.odds || [])[0]
        if (c && o) return { c, o }
      }
      return null
    },
    staleTime: 300000,
  })
  const c = q.data?.c,
    o = q.data?.o
  const dead = o ? Math.round((100 - o.p) / 10) : null
  const ang = dead != null ? -90 + (dead / 10) * 180 : -90
  return (
    <View style={[COL, { justifyContent: 'center', gap: 12 }]}>
      <View style={[card(), { flexDirection: 'row', alignItems: 'center', gap: 8 }]}>
        <Pic a={c ? ({ icon: c.i, symbol: c.s } as any) : D.list[0]} d={24} c={pal().pl} />
        <T w="b" size={16} style={{ flex: 1 }} numberOfLines={1}>
          {c ? 'Will $' + c.s + ' survive?' : 'Will it survive?'}
        </T>
      </View>
      <K k="odds" r={999} style={[pill(true, { paddingVertical: 6, paddingHorizontal: 18 }), { alignSelf: 'center' }]}>
        <T {...pillT(true)}>Check the odds</T>
      </K>
      <Fade on={fx.ans}>
        <K k="ans" r={12} style={[card(), { alignItems: 'center', gap: 6 }]}>
          <Svg width={150} height={84} viewBox="0 0 150 84">
            <Path d="M10 78 A65 65 0 0 1 140 78" fill="none" stroke={pal().ln} strokeWidth={10} strokeLinecap="round" />
            <Path d="M10 78 A65 65 0 0 1 140 78" fill="none" stroke={pal().dn} strokeWidth={10} strokeLinecap="round" strokeDasharray={`${((dead ?? 0) / 10) * 204} 204`} />
            <G transform={`translate(75 78) rotate(${ang})`}>
              <Path d="M0 0 L0 -56" stroke={pal().tx} strokeWidth={3} strokeLinecap="round" />
            </G>
            <Circle cx={75} cy={78} r={5} fill={pal().tx} />
          </Svg>
          <T w="b" size={16}>
            {dead != null ? dead + ' in 10 launches like it' : 'Reading launches like it…'}
          </T>
          <T size={12} c={pal().dim} style={{ textAlign: 'center' }}>
            {o ? 'are dead ' + (o.d < 1 ? 'at ' + Math.max(1, Math.round(o.d * 24)) + ' h' : 'by day ' + Math.round(o.d)) + ' (from ' + (o.n || 0).toLocaleString('en-US') + ' launches)' : ' '}
          </T>
        </K>
      </Fade>
    </View>
  )
}
// Seeker: Launch survival (the day 7 race) + Swap X-Ray
function SStudy() {
  const q = useQuery({ queryKey: ['intro-survival'], queryFn: survival, staleTime: 600000 })
  const d = q.data
  const ck: number[] = d?.ck || []
  const at = (L: any, dd: number) => {
    const r = L?.k?.[String(ck.indexOf(dd))]
    return r && r[0] >= 20 ? (100 * r[1]) / r[0] : null
  }
  const rows = (d?.lps || [])
    .filter((l: any) => l.live?.n >= 50 && at(l.live, 7) != null)
    .map((l: any) => ({ name: l.name, p: at(l.live, 7) as number }))
    .sort((x: any, y: any) => y.p - x.p)
    .slice(0, 4)
  const top = Math.max(1, ...rows.map((r: any) => r.p))
  const BC = [pal().ac, '#ff8fa3', '#ffb84a', '#6fd0c0']
  return (
    <View style={[COL, { justifyContent: 'center', gap: 12 }]}>
      <K k="race" r={12} style={[card(), { gap: 8 }]}>
        <T w="b" size={14}>
          Still alive a week later
        </T>
        {(rows.length ? rows : [{ name: '…', p: 0 }]).map((r: any, n: number) => (
          <View key={r.name + n}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T size={12}>{r.name}</T>
              <T w="b" size={12}>
                {r.p ? r.p.toFixed(1) + '%' : ''}
              </T>
            </Row>
            <View style={{ height: 6, borderRadius: 3, backgroundColor: pal().pl, marginTop: 3 }}>
              <View style={{ width: ((r.p / top) * 100).toFixed(0) + '%' as any, height: 6, borderRadius: 3, backgroundColor: BC[n % 4] }} />
            </View>
          </View>
        ))}
      </K>
      <K k="xray" r={12} style={[card(), { flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
        <Svg width={26} height={26} viewBox="0 0 24 24">
          <Circle cx={10} cy={10} r={6} fill="none" stroke={pal().ac} strokeWidth={2} />
          <Path d="M14.5 14.5L20 20" stroke={pal().ac} strokeWidth={2.4} strokeLinecap="round" />
          <Path d="M2 18l5-5 4 3 6-7" fill="none" stroke="#8dc63f" strokeWidth={1.6} />
        </Svg>
        <View style={{ flex: 1 }}>
          <T w="b" size={14}>
            Swap X-Ray
          </T>
          <T size={12} c={pal().dim}>
            What a wallet&apos;s swaps really cost, against CoinGecko&apos;s price.
          </T>
        </View>
      </K>
    </View>
  )
}

// ---------- the steps ----------
// route: [thing, side it reaches in from (r / b), wait after, what runs on arrival]
type Route = [string, 'r' | 'b' | 'p', number, ('type' | 'ans' | 'fill')?][]
type Step = { t: string; b: string; h: (on: boolean, below?: ReactNode) => ReactNode; r: Route; look?: boolean }
const STEPS_T7: Step[] = [
  { t: "See what's real before you trade.", b: 'Memes, stocks, majors and DeFi: every coin on Solana, read in plain words.', h: () => <SHook />, r: [['mark', 'r', 1100], ['kinds', 'r', 1300]] },
  { t: 'Find any coin', b: 'A name, a ticker or an address. A stock shows every version on Solana together.', h: () => <SFind />, r: [['sq', 'r', 1900, 'type'], ['res', 'b', 1400]] },
  { t: 'Every coin, at a glance', b: 'Price, the moves, and the eight numbers that matter, the same on every coin.', h: () => <SRead />, r: [['t8', 'b', 1600], ['@.62,.9,-1.57', 'p', 1300]] },
  { t: 'Ask the brain', b: 'It reads the coin for you: the volume, the holders, the chart, in plain words.', h: () => <SAsk />, r: [['askb', 'r', 1500, 'ans'], ['ans', 'b', 1500]] },
  { t: 'Watch the brain think', b: 'Every signal the bot reads, live: families in the middle, coins around them.', h: (on) => <SBrain on={on} />, r: [['core', 'b', 2600]] },
  { t: 'Paper or real, one switch', b: 'Practise with 100 paper SOL, or trade for real with your own wallet.', h: () => <STrade />, r: [['paper', 'r', 1200], ['buy', 'b', 1400]] },
  { t: 'Make it yours', b: "Pick a look, connect your wallet, and you're in.", h: (_, below) => <SLook below={below} />, r: [['mine', 'r', 1100], ['wal', 'b', 1300]], look: true },
]
const STEPS_SEEKER: Step[] = [
  STEPS_T7[0],
  STEPS_T7[1],
  { t: 'Practise with 100 paper SOL', b: 'Buy a launch on a real Jupiter quote. Every paper fill is graded against CoinGecko.', h: () => <SPaper />, r: [['paper', 'r', 1100], ['buy', 'b', 900, 'fill'], ['fill', 'b', 1400]] },
  { t: 'Will it survive?', b: 'The odds for any launch, from how launches like it did.', h: () => <SOdds />, r: [['odds', 'r', 1500, 'ans'], ['ans', 'b', 1500]] },
  { t: 'Launch survival and Swap X-Ray', b: "How long each launchpad's launches last, and what your swaps really cost.", h: () => <SStudy />, r: [['race', 'b', 1500], ['xray', 'b', 1300]] },
  { t: 'Make it yours', b: "Pick a look, connect your wallet, and you're in. Upgrade to the full Terminal 7 when you're ready.", h: (_, below) => <SLook below={below} />, r: [['mine', 'r', 1100], ['wal', 'b', 1300]], look: true },
]
const STEPS = EDITION === 't7' ? STEPS_T7 : STEPS_SEEKER

// ---------- the guide's motion (the preview's frame loop) ----------
const NOSE = 23
const norm = (a: number) => {
  while (a > Math.PI) a -= 2 * Math.PI
  while (a < -Math.PI) a += 2 * Math.PI
  return a
}
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
type Pt = number[]
const bz = (p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number) => {
  const u = 1 - t
  return [u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]
}
const bzd = (p0: Pt, p1: Pt, p2: Pt, p3: Pt, t: number) => {
  const u = 1 - t
  return [3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]), 3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1])]
}
type Tgt = { x: number; y: number; d: number[]; k?: string }
type Act = { T: Tgt; P: Pt[]; a0: number; h0: number; turnMs: number; walkMs: number; park?: boolean }

export function Intro({ open, done }: { open: boolean; done: () => void }) {
  const { height: WH } = useWindowDimensions()
  const ins = useSafeAreaInsets()
  const tourData = useTourData(open)
  const { session, signIn } = useSession()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<unknown>(null)
  const gecko = useGecko()
  const [i, setI] = useState(0)
  const [fx, setFx] = useState<FX>({ typed: '', res: false, ans: false, fill: false })
  const [scOp] = useState(() => new Animated.Value(1))
  const [txOp] = useState(() => new Animated.Value(1))
  // the guide's drawn state
  const [gx] = useState(() => new Animated.Value(-200))
  const [gy] = useState(() => new Animated.Value(0))
  const [gr] = useState(() => new Animated.Value(0))
  const [fi, setFi] = useState(0)
  const [lt] = useState(() => Array.from({ length: 8 }, () => ({ x: new Animated.Value(-200), y: new Animated.Value(0), s: new Animated.Value(1) })))
  const [rips, setRips] = useState<{ id: number; x: number; y: number; v: Animated.Value }[]>([])
  const stageRef = useRef<any>(null)
  const size = useRef<[number, number]>([0, 0])
  const refs = useRef(new Map<string, { v: any; wash: Animated.Value }>())
  const reg = useCallback((k: string, v: any, wash: Animated.Value) => {
    refs.current.set(k, { v, wash })
  }, [])
  // the motion state (the preview's st / act / plan)
  const M = useRef({ cx: -40, cy: 0, h: 0, dist: 0, act: null as Act | null, plan: [] as Route, pi: 0, arrived: false, stepT: 0, tapT: -1, busy: false, hist: [] as Pt[], fi: 0, tok: 0 })

  const finish = () => {
    void AsyncStorage.setItem(INTRO_KEY, '1')
    done()
  }
  const claim = async () => {
    setBusy(true)
    setErr(null)
    try {
      await signIn()
      finish()
    } catch (e) {
      setErr(e)
    } finally {
      setBusy(false)
    }
  }

  // where a thing is, relative to the stage, and the side the guide reaches in from
  const where = (key: string, side: string): Promise<Tgt> =>
    new Promise((res) => {
      const [W, H] = size.current
      if (key[0] === '@') {
        const [x, y, hh] = key.slice(1).split(',').map(Number)
        const d = [Math.cos(hh), Math.sin(hh)]
        return res({ x: x * W + d[0] * NOSE, y: y * H + d[1] * NOSE, d })
      }
      const e = refs.current.get(key)
      if (!e?.v || !stageRef.current) return res({ x: W / 2, y: H / 2, d: [-1, 0] })
      stageRef.current.measureInWindow((sx: number, sy: number) => {
        e.v!.measureInWindow((x: number, y: number, w: number, h: number) => {
          const x0 = x - sx,
            y0 = y - sy,
            x1 = x0 + w,
            y1 = y0 + h
          if (side === 'b') res({ x: (x0 + x1) / 2, y: y1 + 2, d: [0, -1], k: key })
          else res({ x: x1 + 2, y: (y0 + y1) / 2, d: [-1, 0], k: key })
        })
      })
    })
  const moveTo = (T: Tgt, side: string): Act => {
    const s = M.current
    const G = [T.x - T.d[0] * NOSE, T.y - T.d[1] * NOSE],
      P0 = [s.cx, s.cy]
    const dist = Math.hypot(G[0] - P0[0], G[1] - P0[1])
    const back = [-T.d[0], -T.d[1]],
      c2 = [G[0] + back[0] * Math.min(46, dist * 0.5), G[1] + back[1] * Math.min(46, dist * 0.5)]
    const c1 = side === 'b' ? [P0[0], Math.max(P0[1], c2[1])] : [Math.max(P0[0], G[0]) + 24, P0[1]]
    const a0 = Math.atan2(c1[1] - P0[1], c1[0] - P0[0]),
      turn = Math.abs(norm(a0 - s.h))
    return { T, P: [P0, c1, c2, G], a0, h0: s.h, turnMs: dist < 2 || !gecko ? 0 : (turn / Math.PI) * 420, walkMs: dist < 2 ? 0 : Math.max(650, dist / 0.15) }
  }
  const park = (): Act => {
    const s = M.current
    const [W, H] = size.current
    const G = [W * 0.72, H - 22],
      P0 = [s.cx, s.cy]
    const dist = Math.hypot(G[0] - P0[0], G[1] - P0[1])
    const c1 = [P0[0], Math.max(P0[1], G[1])],
      c2 = [G[0] + 30, G[1]]
    const a0 = Math.atan2(c1[1] - P0[1], c1[0] - P0[0])
    return { T: { x: G[0], y: G[1], d: [1, 0] }, P: [P0, c1, c2, G], a0, h0: s.h, turnMs: dist < 2 ? 0 : (Math.abs(norm(a0 - s.h)) / Math.PI) * 300, walkMs: dist < 2 ? 0 : Math.max(500, dist / 0.3), park: true }
  }
  const startMove = (n: number) => {
    const s = M.current
    const tok = s.tok
    const [k, sd] = s.plan[n]
    s.busy = true
    where(k, sd).then((T) => {
      if (tok !== s.tok) return
      s.act = moveTo(T, sd)
      s.stepT = performance.now()
      s.arrived = false
      s.busy = false
    })
  }
  const tap = (T: Tgt) => {
    if (!T.k) return
    const e = refs.current.get(T.k)
    if (e) {
      e.wash.setValue(0)
      Animated.sequence([
        Animated.timing(e.wash, { toValue: 0.2, duration: 245, useNativeDriver: true }),
        Animated.timing(e.wash, { toValue: 0, duration: 455, useNativeDriver: true }),
      ]).start()
    }
    const v = new Animated.Value(0)
    const id = Math.random()
    setRips((r) => [...r, { id, x: T.x, y: T.y, v }])
    Animated.timing(v, { toValue: 1, duration: 700, easing: Easing.bezier(0.2, 0.7, 0.3, 1), useNativeDriver: true }).start(() =>
      setRips((r) => r.filter((x) => x.id !== id)),
    )
  }
  const runFx = (f?: string) => {
    if (f === 'type') {
      const w = 'nvda'
      let n = 0
      const tok = M.current.tok
      const tm = setInterval(() => {
        if (tok !== M.current.tok) return clearInterval(tm)
        n++
        setFx((x) => ({ ...x, typed: w.slice(0, n) }))
        if (n >= w.length) {
          clearInterval(tm)
          setTimeout(() => tok === M.current.tok && setFx((x) => ({ ...x, res: true })), 250)
        }
      }, 150)
    } else if (f === 'ans') setFx((x) => ({ ...x, ans: true }))
    else if (f === 'fill') setFx((x) => ({ ...x, fill: true }))
  }
  // begin a step: fade out, walk to the bottom right if placed, swap the screen, fade in, start the route
  const begin = (n: number) => {
    const s = M.current
    s.tok++
    const tok = s.tok
    Animated.timing(scOp, { toValue: 0, duration: 380, useNativeDriver: true }).start()
    Animated.timing(txOp, { toValue: 0, duration: 300, useNativeDriver: true }).start()
    let wait = 380
    if (s.cx > 0) {
      s.plan = []
      s.act = park()
      s.stepT = performance.now()
      wait = Math.min(1400, Math.max(380, s.act.turnMs + s.act.walkMs))
    }
    setTimeout(() => {
      if (tok !== s.tok) return
      refs.current.clear()
      setFx({ typed: '', res: false, ans: false, fill: false })
      setI(n)
      Animated.timing(scOp, { toValue: 1, duration: 380, useNativeDriver: true }).start()
      Animated.timing(txOp, { toValue: 1, duration: 300, useNativeDriver: true }).start()
      // the new screen lays out, then the guide sets off
      setTimeout(() => {
        if (tok !== s.tok) return
        s.plan = STEPS[n].r.slice()
        s.pi = 0
        s.act = null
        startMove(0)
      }, 80)
    }, wait)
  }
  useEffect(() => {
    if (!open) return
    const s = M.current
    s.cx = -40
    s.cy = 0
    s.h = 0
    s.act = null
    s.hist = []
    setI(0)
    const t0 = setTimeout(() => {
      s.cy = (size.current[1] || 465) - 35
      begin(0)
    }, 60)
    let raf = 0
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame)
      let moving = 0
      const a = s.act
      if (a) {
        const t = now - s.stepT
        if (t < a.turnMs) {
          s.h = a.h0 + norm(a.a0 - a.h0) * ease(t / a.turnMs)
          moving = 0.5
        } else if (t < a.turnMs + a.walkMs) {
          const u = ease((t - a.turnMs) / a.walkMs)
          const p = bz(a.P[0], a.P[1], a.P[2], a.P[3], u),
            dv = bzd(a.P[0], a.P[1], a.P[2], a.P[3], Math.min(0.999, Math.max(0.001, u)))
          s.dist += Math.hypot(p[0] - s.cx, p[1] - s.cy)
          s.cx = p[0]
          s.cy = p[1]
          s.h = Math.atan2(dv[1], dv[0])
          moving = 1
        } else if (a.park) {
          s.cx = a.P[3][0]
          s.cy = a.P[3][1]
          s.h = Math.atan2(a.P[3][1] - a.P[2][1], a.P[3][0] - a.P[2][0])
          s.act = null
        } else {
          const [, , ms, f] = s.plan[s.pi]
          if (!s.arrived) {
            s.arrived = true
            s.cx = a.P[3][0]
            s.cy = a.P[3][1]
            s.h = Math.atan2(a.T.d[1], a.T.d[0])
            s.tapT = now
            tap(a.T)
            runFx(f)
          }
          if (t > a.turnMs + a.walkMs + ms) {
            s.arrived = false
            s.pi++
            s.act = null
            if (s.pi < s.plan.length) startMove(s.pi)
          }
        }
      }
      // standing: a slow sway about the nose, a little bob on a tap
      let h = s.h,
        cx = s.cx,
        cy = s.cy
      if (!moving) {
        const sw = Math.sin(now / 700) * 0.07,
          bob = s.tapT > 0 && now - s.tapT < 420 ? Math.sin(((now - s.tapT) / 420) * Math.PI) * 2.5 : 0
        const nx = cx + Math.cos(h) * NOSE,
          ny = cy + Math.sin(h) * NOSE
        h = h + sw
        cx = nx - Math.cos(h) * (NOSE - bob)
        cy = ny - Math.sin(h) * (NOSE - bob)
      }
      if (gecko) {
        const ph = moving ? (s.dist / 26) % 1 : 0.5 + Math.sin(now / 900) * 0.06
        const f = Math.floor(ph * 16) % 16
        if (f !== s.fi) {
          s.fi = f
          setFi(f)
        }
        gx.setValue(cx - 24)
        gy.setValue(cy - 12)
        gr.setValue((h * 180) / Math.PI)
      } else {
        // the light: a bright head at the nose and a short tail along where it has been
        const lx = cx + Math.cos(h) * (NOSE - 9),
          ly = cy + Math.sin(h) * (NOSE - 9)
        s.hist.unshift([lx, ly])
        if (s.hist.length > 30) s.hist.length = 30
        const pulse = moving ? 1 : 1 + Math.sin(now / 380) * 0.12
        lt.forEach((e, j) => {
          const p = s.hist[Math.min(s.hist.length - 1, j * 3)]
          e.x.setValue(p[0])
          e.y.setValue(p[1])
          e.s.setValue(j ? Math.max(0.25, 1 - j * 0.12) : pulse)
        })
      }
    }
    raf = requestAnimationFrame(frame)
    return () => {
      clearTimeout(t0)
      cancelAnimationFrame(raf)
      s.tok++
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, gecko])

  const step = STEPS[i]
  const last = i === STEPS.length - 1
  const below = step.look ? (
    <View style={{ gap: 8 }}>
      {session ? (
        <View style={[btn, { backgroundColor: pal().pl }]}>
          <T w="b" size={16}>
            Wallet connected
          </T>
        </View>
      ) : (
        <Pressable onPress={() => void claim()} disabled={busy}>
          <K k="wal" r={12} style={[btn, { backgroundColor: pal().ac, opacity: busy ? 0.6 : 1 }]}>
            <T w="b" size={16} c={pal().ont}>
              {busy ? 'Connecting…' : 'Connect wallet'}
            </T>
          </K>
        </Pressable>
      )}
      {EDITION === 'seeker' ? <Upgrade /> : null}
      <Err e={err} />
    </View>
  ) : undefined
  const navBtn = (title: string, onPress: () => void, go: boolean, hide = false) => (
    <Pressable
      onPress={hide ? undefined : onPress}
      disabled={hide}
      hitSlop={6}
      accessibilityLabel={title}
      style={({ pressed }) => ({
        minHeight: 44,
        paddingHorizontal: 18,
        borderRadius: 12,
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: go ? pal().ac : pal().ln,
        backgroundColor: go ? pal().ac : 'transparent',
        opacity: hide ? 0 : pressed ? 0.85 : 1,
      })}
    >
      <T w="b" size={14} c={go ? pal().ont : pal().tx}>
        {title}
      </T>
    </Pressable>
  )
  const small = WH < 700
  return (
    <Modal visible={open} animationType="fade" onRequestClose={finish} statusBarTranslucent>
      <TD.Provider value={tourData}>
        <KC.Provider value={{ reg }}>
          <FXC.Provider value={fx}>
            <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: ins.top, paddingBottom: ins.bottom }}>
              <View
                ref={stageRef}
                onLayout={(e) => {
                  size.current = [e.nativeEvent.layout.width, e.nativeEvent.layout.height]
                }}
                style={{
                  flex: 1,
                  marginTop: 12,
                  marginHorizontal: 12,
                  borderRadius: 20,
                  backgroundColor: pal().st,
                  borderWidth: 1,
                  borderColor: pal().ln,
                  overflow: 'hidden',
                }}
              >
                <Animated.View style={{ position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, opacity: scOp, transform: small ? [{ scale: 0.9 }] : undefined }}>
                  {step.h(open, below)}
                </Animated.View>
                {rips.map((r) => (
                  <Animated.View
                    key={r.id}
                    pointerEvents="none"
                    style={{
                      position: 'absolute',
                      left: r.x - 13,
                      top: r.y - 13,
                      width: 26,
                      height: 26,
                      borderRadius: 13,
                      borderWidth: 1.5,
                      borderColor: pal().ac,
                      opacity: r.v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
                      transform: [{ scale: r.v.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.5] }) }],
                    }}
                  />
                ))}
                {gecko ? (
                  <Animated.View
                    pointerEvents="none"
                    style={{ position: 'absolute', left: 0, top: 0, width: 48, height: 24, transform: [{ translateX: gx }, { translateY: gy }, { rotate: gr.interpolate({ inputRange: [-360, 360], outputRange: ['-360deg', '360deg'] }) }] }}
                  >
                    <Svg width={48} height={24} viewBox="0 0 40 20">
                      <GP ph={fi / 16} />
                    </Svg>
                  </Animated.View>
                ) : (
                  lt.map((e, j) => (
                    <Animated.View
                      key={j}
                      pointerEvents="none"
                      style={{ position: 'absolute', left: -5, top: -5, width: 10, height: 10, opacity: j ? Math.max(0, 0.55 - j * 0.075) : 1, transform: [{ translateX: e.x }, { translateY: e.y }, { scale: e.s }] }}
                    >
                      {j ? null : <View style={{ position: 'absolute', left: -7, top: -7, width: 24, height: 24, borderRadius: 12, backgroundColor: 'rgba(74,122,255,.28)' }} />}
                      {j ? null : <View style={{ position: 'absolute', left: -3, top: -3, width: 16, height: 16, borderRadius: 8, backgroundColor: 'rgba(74,122,255,.35)' }} />}
                      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#fff' }} />
                    </Animated.View>
                  ))
                )}
              </View>
              <Animated.View style={{ height: 118, paddingTop: 14, paddingHorizontal: 22, alignItems: 'center', opacity: txOp }}>
                <T w="b" size={22} style={{ textAlign: 'center', lineHeight: 25, marginBottom: 7 }}>
                  {step.t}
                </T>
                <T size={14} c={pal().dim} style={{ textAlign: 'center', lineHeight: 20, maxWidth: 290 }}>
                  {step.b}
                </T>
              </Animated.View>
              <Row style={{ height: 64, paddingHorizontal: 18, paddingBottom: 8, justifyContent: 'space-between' }}>
                {navBtn('Back', () => i > 0 && begin(i - 1), false, i === 0)}
                <Row gap={5}>
                  {STEPS.map((_, n) => (
                    <Pressable key={n} onPress={() => begin(n)} hitSlop={6} accessibilityLabel={'Step ' + (n + 1)}>
                      <View style={{ width: n === i ? 13 : 6, height: 6, borderRadius: 3, backgroundColor: n === i ? pal().ac : pal().ln }} />
                    </Pressable>
                  ))}
                </Row>
                {navBtn(last ? "Let's go" : 'Next', last ? finish : () => begin(i + 1), true)}
              </Row>
            </View>
          </FXC.Provider>
        </KC.Provider>
      </TD.Provider>
    </Modal>
  )
}

// Seeker: the full Terminal 7 app as 2.0 (its own release channel), installs over this one
function Upgrade() {
  const q = useQuery({
    queryKey: ['t7-latest'],
    queryFn: () => fetch('https://raw.githubusercontent.com/LinkMarine777/t7-app-releases/main/latest-2.json').then((r) => r.json()),
    staleTime: 600000,
  })
  const url = typeof q.data?.url === 'string' && /^https:\/\//.test(q.data.url) ? q.data.url : 'https://github.com/LinkMarine777/t7-app-releases'
  return (
    <Pressable onPress={() => void Linking.openURL(url)} style={[card(), { flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
      <T w="b" size={14} c="#4a7aff">
        T7
      </T>
      <View style={{ flex: 1 }}>
        <T w="b" size={13}>
          Upgrade to the full Terminal 7
        </T>
        <T size={11.5} c={pal().dim}>
          When you&apos;re ready. Updates this app to 2.0.
        </T>
      </View>
    </Pressable>
  )
}
