// The intro (12-14, the approved preview, owner: "Scrap the fox, move on with the rest"): seven steps, one idea each, on small working
// copies of the app's screens: see what's real -> find any coin -> every coin at a glance -> ask the brain -> watch the brain think ->
// paper or real -> make it yours + connect. Content centred; the guide stops only in empty space and a tap is one faint ripple, nothing
// flashes. T7 skin: a small light with a short tail; gecko skin: the gecko, with little geckos running the brain's links.
// The menu's How it works opens it again.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { ReactNode, useEffect, useRef, useState } from 'react'
import {
  Animated,
  Easing,
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  View,
  useWindowDimensions,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path, Polyline } from 'react-native-svg'
import { C, famC } from '@/constants/theme'
import { BrainMark, Gecko, GeckoParts, Ic, T7Mark } from '@/components/icons'
import { Btn, Dim, Err, Row, T, upDn } from '@/components/ui'
import { useSession } from '@/features/session'
import { Pic, TD, useTD, useTourData } from '@/components/tour-data'
import { Asset } from '@/utils/api'
import { pct, px, usd } from '@/utils/fmt'
import { strideOf } from '@/components/motion'

export const INTRO_KEY = 't7intro2'
// the hackathon app is the gecko's: the gecko guides on every skin, little geckos run the brain's links
const MASCOT = true
let opener: null | (() => void) = null
export const onOpenIntro = (f: null | (() => void)) => {
  opener = f
}
export const openIntro = () => opener?.()
export const introSeen = async () => !!(await AsyncStorage.getItem(INTRO_KEY).catch(() => '1'))

const ACirc = Animated.createAnimatedComponent(Circle)

// one clock per step: 0 -> 1 over ms while the step is on screen, then again
function useLoop(on: boolean, ms: number) {
  const [v] = useState(() => new Animated.Value(0))
  useEffect(() => {
    v.stopAnimation()
    v.setValue(0)
    if (!on) return
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: ms * 0.7, easing: Easing.linear, useNativeDriver: false }),
        Animated.delay(350),
      ]),
    )
    a.start()
    return () => a.stop()
  }, [on, ms, v])
  return v
}
// 0 before a, 1 after b
const seg = (v: Animated.Value, a: number, b: number) =>
  v.interpolate({
    inputRange: [0, Math.max(a, 0.0001), Math.max(b, a + 0.0002), 1],
    outputRange: [0, 0, 1, 1],
    extrapolate: 'clamp',
  })
// 1 between a and b only
const win = (v: Animated.Value, a: number, b: number, f = 0.03) =>
  v.interpolate({
    inputRange: [0, Math.max(a - f, 0.0001), a, b, Math.min(b + f, 0.9999), 1],
    outputRange: [0, 0, 1, 1, 0, 0],
    extrapolate: 'clamp',
  })
const rise = (o: Animated.AnimatedInterpolation<number> | Animated.Value, d = 10) => ({
  opacity: o,
  transform: [{ translateY: (o as any).interpolate({ inputRange: [0, 1], outputRange: [d, 0] }) }],
})

// the guide (12-14, owner approved the intro preview): it walks / glides from point to point and stops only in empty space; a tap is one
// faint ripple, nothing flashes. Gecko skin: the small gecko (its legs moving with the ground it covers, turning to face where it goes,
// its nose the point). T7 skin: a small light with a short tail, like the site's loading light.
type Key = [number, number, number, boolean?, string?] // time, x, y, tap, what it's tapping (kept for the scenes; not shown)
const GW = 48
function Finger({ v, keys }: { v: Animated.Value; keys: Key[] }) {
  const ts = keys.map((k) => k[0])
  const at = (lag: number) => {
    const ti = ts.map((t) => t + lag)
    return [
      v.interpolate({ inputRange: ti, outputRange: keys.map((k) => k[1]), extrapolate: 'clamp' }),
      v.interpolate({ inputRange: ti, outputRange: keys.map((k) => k[2]), extrapolate: 'clamp' }),
    ] as const
  }
  const [x, y] = at(0)
  const taps = keys.filter((k) => k[3]).map((k) => k[0])
  // one faint ripple per tap
  const ripples = taps.map((t, n) => {
    const r = seg(v, t, Math.min(t + 0.08, 0.99))
    const o = win(v, t, Math.min(t + 0.08, 0.99), 0.005)
    return (
      <Animated.View
        key={'r' + n}
        style={{
          position: 'absolute',
          left: -14,
          top: -14,
          width: 28,
          height: 28,
          borderRadius: 14,
          borderWidth: 1.5,
          borderColor: MASCOT ? GK : C.ac,
          opacity: Animated.multiply(o, r.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] })),
          transform: [{ scale: r.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.8] }) }],
        }}
      />
    )
  })
  if (!MASCOT) {
    // the light: a bright head and a short fading tail (the same path a moment behind)
    const tail = [0.012, 0.024, 0.036].map((lag, n) => {
      const [tx, ty] = at(lag)
      return (
        <Animated.View
          key={'t' + n}
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: -(4 - n),
            top: -(4 - n),
            width: 2 * (4 - n),
            height: 2 * (4 - n),
            borderRadius: 4,
            backgroundColor: C.ac2,
            opacity: 0.45 - n * 0.13,
            transform: [{ translateX: tx }, { translateY: ty }],
          }}
        />
      )
    })
    return (
      <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0 }}>
        {tail}
        <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, transform: [{ translateX: x }, { translateY: y }] }}>
          {ripples}
          <View style={{ position: 'absolute', left: -9, top: -9, width: 18, height: 18, borderRadius: 9, backgroundColor: C.ac, opacity: 0.22 }} />
          <View style={{ position: 'absolute', left: -5, top: -5, width: 10, height: 10, borderRadius: 5, backgroundColor: '#fff', borderWidth: 2, borderColor: C.ac }} />
        </Animated.View>
      </View>
    )
  }
  // ground covered, for the legs
  const dist = [0]
  for (let k = 1; k < keys.length; k++) dist.push(dist[k - 1] + Math.hypot(keys[k][1] - keys[k - 1][1], keys[k][2] - keys[k - 1][2]))
  const legs = strideOf(v, ts, dist, GW)
  // heading: turns quickly at the start of each move, never the long way round
  const rin: number[] = [0]
  const rout: number[] = []
  let ang = 0
  for (let k = 0; k + 1 < keys.length; k++) {
    const dx = keys[k + 1][1] - keys[k][1],
      dy = keys[k + 1][2] - keys[k][2]
    if (Math.hypot(dx, dy) > 2) {
      ang = (Math.atan2(dy, dx) * 180) / Math.PI
      break
    }
  }
  rout.push(ang)
  for (let k = 0; k + 1 < keys.length; k++) {
    const dx = keys[k + 1][1] - keys[k][1],
      dy = keys[k + 1][2] - keys[k][2]
    if (Math.hypot(dx, dy) <= 2) continue
    let to = (Math.atan2(dy, dx) * 180) / Math.PI
    while (to - ang > 180) to -= 360
    while (to - ang < -180) to += 360
    const t0 = Math.max(keys[k][0], rin[rin.length - 1] + 0.0001),
      t1 = Math.max(t0 + 0.0001, keys[k][0] + Math.min(0.03, (keys[k + 1][0] - keys[k][0]) / 3))
    rin.push(t0, t1)
    rout.push(ang, to)
    ang = to
  }
  if (rin[rin.length - 1] < 1) {
    rin.push(1)
    rout.push(ang)
  }
  const rot = v.interpolate({ inputRange: rin, outputRange: rout.map((d) => d + 'deg'), extrapolate: 'clamp' })
  // the nose dips forward a little on a tap (no flash, no outline)
  const pin: number[] = [0]
  const pout: number[] = [0]
  for (const t of taps) {
    pin.push(Math.max(t - 0.02, pin[pin.length - 1] + 0.0001), t, Math.min(t + 0.04, 0.999))
    pout.push(0, 3, 0)
  }
  pin.push(1)
  pout.push(0)
  const head = v.interpolate({ inputRange: pin, outputRange: pout, extrapolate: 'clamp' })
  return (
    <Animated.View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, transform: [{ translateX: x }, { translateY: y }] }}>
      {ripples}
      <Animated.View style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, transform: [{ rotate: rot }] }}>
        <Animated.View style={{ position: 'absolute', left: -GW + 2, top: -GW / 4, transform: [{ translateX: head }] }}>
          {Array.from({ length: 8 }, (_, i) => {
            const a0 = i / 8,
              a1 = (i + 1) / 8
            const ins = i === 0 ? [0, a1, a1 + 1e-4, 1] : i === 7 ? [0, a0, a0 + 1e-4, 1] : [0, a0, a0 + 1e-4, a1, a1 + 1e-4, 1]
            const out = i === 0 ? [1, 1, 0, 0] : i === 7 ? [0, 0, 1, 1] : [0, 0, 1, 1, 0, 0]
            return (
              <Animated.View key={i} style={{ position: 'absolute', opacity: legs.interpolate({ inputRange: ins, outputRange: out }) as any }}>
                <Svg width={GW} height={GW / 2} viewBox="0 0 40 20">
                  <GeckoParts ph={i / 8} c={GK} tail={GT} />
                </Svg>
              </Animated.View>
            )
          })}
        </Animated.View>
      </Animated.View>
    </Animated.View>
  )
}
const GK = '#4bcc00',
  GT = '#f9d84a'

// a small screen of the app
function Screen({ w, h = 300, children }: { w: number; h?: number; children: ReactNode }) {
  return (
    <View
      style={{
        width: w,
        height: h,
        borderRadius: 24,
        backgroundColor: C.bg,
        borderWidth: 1.5,
        borderColor: C.ln2,
        overflow: 'hidden',
        padding: 12,
      }}
    >
      {children}
      <View
        style={{
          position: 'absolute',
          right: 10,
          bottom: 10,
          paddingHorizontal: 6,
          paddingVertical: 2,
          borderRadius: 5,
          backgroundColor: 'rgba(40,32,6,.85)',
        }}
      >
        <T w="b" size={8.5} c="#ffd23f" style={{ letterSpacing: 0.8 }}>
          EXAMPLE
        </T>
      </View>
    </View>
  )
}
const box = (s: object = {}) => ({ backgroundColor: C.pn, borderColor: C.ln2, borderWidth: 1, borderRadius: 12, ...s })

// ---------- the steps ----------
type SP = { on: boolean; w: number }

function SFind({ on, w }: SP) {
  const v = useLoop(on, 6000)
  const word = 'nvda'
  const D = useTD()
  const cols = ['#76b900', '#5ec8f2', '#c48cff']
  const rows: [string, string, string, Asset | undefined][] = D.nv.length
    ? D.nv.map((a, n) => [a.symbol, px(a.usdPrice), cols[n % 3], a])
    : [
        ['NVDAx', '…', cols[0], undefined],
        ['NVDAon', '…', cols[1], undefined],
        ['NVDA', '…', cols[2], undefined],
      ]
  const nvx = D.nv[0]
  const [tick] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (!on) return
    const a = Animated.loop(
      Animated.timing(tick, { toValue: 1, duration: 7000, easing: Easing.linear, useNativeDriver: true }),
    )
    a.start()
    return () => a.stop()
  }, [on, tick])
  const tk = ['SOL', 'SI', 'JUP', 'NVDAX', 'ZCAT', 'STONK', 'ANT']
    .map((k) => D.c[k])
    .filter((a): a is Asset => !!a && a.stats24h?.priceChange != null)
    .map((a) => a.symbol + ' ' + pct(a.stats24h!.priceChange))
  if (!tk.length) tk.push('SOL', 'JUP', 'STONK', 'ZCAT', 'SI')
  return (
    <Screen w={w}>
      <Row gap={8}>
        <Ic n="menu" size={18} c={C.dim} />
        <T7Mark h={16} dark={C.dark} />
        <View
          style={[
            box({ flex: 1, height: 30, borderRadius: 15, paddingHorizontal: 10 }),
            { flexDirection: 'row', alignItems: 'center', gap: 6 },
          ]}
        >
          <Ic n="search" size={13} c={C.dim} />
          <Row gap={0}>
            {word.split('').map((c, n) => (
              <Animated.Text
                key={n}
                style={{ color: C.ink, fontSize: 13, opacity: seg(v, 0.18 + n * 0.05, 0.19 + n * 0.05) }}
              >
                {c}
              </Animated.Text>
            ))}
          </Row>
        </View>
      </Row>
      <View style={{ height: 22, marginTop: 8, overflow: 'hidden' }}>
        <Animated.View
          style={{
            flexDirection: 'row',
            gap: 14,
            transform: [{ translateX: tick.interpolate({ inputRange: [0, 1], outputRange: [0, -300] }) }],
          }}
        >
          {[...tk, ...tk].map((t, n) => (
            <T key={n} size={11} c={t.includes('-') ? C.rd : C.gn} w="s" numberOfLines={1} style={{ flexShrink: 0 }}>
              {'$' + t}
            </T>
          ))}
        </Animated.View>
      </View>
      <View style={{ marginTop: 8, gap: 6 }}>
        {rows.map(([s, p, c, a], n) => (
          <Animated.View
            key={s}
            style={[
              box({ height: 38, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 8 }),
              rise(seg(v, 0.4 + n * 0.04, 0.46 + n * 0.04)),
              n === 0 ? { borderColor: C.ac } : null,
            ]}
          >
            <Pic a={a} c={c} d={20} />
            <T w="b" size={13} style={{ flex: 1 }}>
              {'$' + s}
            </T>
            <Dim size={12}>{p}</Dim>
          </Animated.View>
        ))}
      </View>
      <Animated.View
        style={[
          box({
            position: 'absolute',
            left: 12,
            right: 12,
            bottom: 34,
            padding: 10,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
          }),
          rise(seg(v, 0.74, 0.8)),
        ]}
      >
        <Pic a={nvx} c="#76b900" d={24} />
        <View style={{ flex: 1 }}>
          <T w="b" size={14}>
            ${nvx?.symbol || 'NVDAx'}
          </T>
          <Dim size={11}>NVIDIA · stock token · {nvx?.usdPrice ? px(nvx.usdPrice) : 'opened'}</Dim>
        </View>
        <T w="b" size={13} c={upDn(nvx?.stats24h?.priceChange)}>
          {nvx?.stats24h?.priceChange != null ? pct(nvx.stats24h.priceChange) : ''}
        </T>
      </Animated.View>
      <Finger
        v={v}
        keys={[
          [0, w * 0.7, 230],
          [0.12, w * 0.55, 27, true, 'Search'],
          [0.4, w * 0.55, 60],
          [0.62, w * 0.4, 100, true, 'Open it'],
          [0.85, w * 0.45, 140],
          [1, w * 0.7, 230],
        ]}
      />
    </Screen>
  )
}

function SRead({ on, w }: SP) {
  const v = useLoop(on, 5200)
  const D = useTD()
  const a = D.c.SOL,
    dv = D.sol
  const lq24 = (dv?.lq || []).slice(-24).reduce((t, x) => t + x[1] + x[2], 0)
  const tiles: [string, string, number?][] = [
    ['Market cap', usd(a?.mcap)],
    ['Volume 24h', a?.stats24h ? usd((a.stats24h.buyVolume || 0) + (a.stats24h.sellVolume || 0)) : '—'],
    ['Liquidity', usd(a?.liquidity)],
    ['Holders', a?.holderCount ? (a.holderCount >= 1e6 ? (a.holderCount / 1e6).toFixed(1) + 'M' : Math.round(a.holderCount / 1e3) + 'K') : '—', a?.stats24h?.holderChange],
    ['Open interest', usd(dv?.oi)],
    ['Funding', dv?.f != null ? pct(dv.f * 24 * 365 * 100, 0) + ' yr' : '—'],
    ['Liquidated 24h', lq24 ? usd(lq24) : '—'],
    ['Top 10', a?.audit?.topHoldersPercentage != null ? a.audit.topHoldersPercentage.toFixed(1) + '%' : '—'],
  ]
  const tw = Math.floor((w - 30 - 3 * 6) / 4)
  // SOL's real last 24 hours
  const ln = D.line.length > 1 ? D.line : [1, 1]
  const lo = Math.min(...ln),
    hi = Math.max(...ln),
    rg = hi - lo || 1
  const pts = ln.map((x, i) => ((i / (ln.length - 1)) * 232).toFixed(1) + ',' + (62 - ((x - lo) / rg) * 58).toFixed(1)).join(' ')
  const lc = ln[ln.length - 1] >= ln[0] ? C.gn : C.rd
  return (
    <Screen w={w}>
      <Row gap={8}>
        <Pic a={a} c="#9945ff" d={26} />
        <View style={{ flex: 1 }}>
          <T w="b" size={15}>
            $SOL
          </T>
          <Dim size={11}>Solana · major</Dim>
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <T w="b" size={15}>
            {a?.usdPrice ? px(a.usdPrice) : '…'}
          </T>
          <T size={11} c={upDn(a?.stats24h?.priceChange)}>
            {a?.stats24h?.priceChange != null ? pct(a.stats24h.priceChange) + ' 24h' : ''}
          </T>
        </View>
      </Row>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
        {tiles.map(([k, val, ch], n) => (
          <Animated.View
            key={k}
            style={[box({ width: tw, padding: 6, borderRadius: 9 }), rise(seg(v, 0.05 + n * 0.05, 0.1 + n * 0.05), 6)]}
          >
            <Dim size={8.5} numberOfLines={1}>
              {k}
            </Dim>
            <T w="b" size={11} numberOfLines={1}>
              {val}
              {ch != null ? (
                <T size={9} c={upDn(ch)}>
                  {' ' + pct(ch)}
                </T>
              ) : null}
            </T>
          </Animated.View>
        ))}
      </View>
      <View style={[box({ marginTop: 10, height: 100, padding: 10 })]}>
        <Animated.View
          style={{
            overflow: 'hidden',
            height: 70,
            width: seg(v, 0.5, 0.9).interpolate({ inputRange: [0, 1], outputRange: [0, w - 46] }),
          }}
        >
          <Svg width={w - 46} height={70} viewBox="0 0 232 66" preserveAspectRatio="none">
            <Polyline points={pts} fill="none" stroke={lc} strokeWidth={2} />
          </Svg>
        </Animated.View>
      </View>
    </Screen>
  )
}

function SBrain({ on, w }: SP) {
  const v = useLoop(on, 6200)
  const D = useTD()
  const J = D.c.JUP
  const t10 = J?.audit?.topHoldersPercentage
  const bv = J?.stats24h?.buyVolume || 0,
    sv = J?.stats24h?.sellVolume || 0
  const jch = J?.stats24h?.priceChange
  const R = 34
  const L = 2 * Math.PI * R
  const off = seg(v, 0.28, 0.5).interpolate({ inputRange: [0, 1], outputRange: [L, L * 0.18] })
  const checks: [string, string, string, string][] = [
    ['Volume', 'Looks fine', bv + sv > 0 ? 'Bought ' + Math.round((bv / (bv + sv)) * 100) + '%, sold ' + Math.round((sv / (bv + sv)) * 100) + '% today' : 'Real buyers on both sides', C.gn],
    ['Holders', t10 != null && t10 > 40 ? 'Careful' : 'Looks fine', t10 != null ? 'Top 10 hold ' + t10.toFixed(0) + '%' : 'Spread across many wallets', t10 != null && t10 > 40 ? C.am : C.gn],
    ['Chart', jch != null && Math.abs(jch) > 15 ? 'Careful' : 'Looks fine', jch != null ? (jch >= 0 ? 'Up ' : 'Down ') + Math.abs(jch).toFixed(1) + '% today' : 'Steady today', jch != null && Math.abs(jch) > 15 ? C.am : C.gn],
  ]
  return (
    <Screen w={w}>
      <Row gap={8}>
        <Pic a={J} c="#00c2a8" d={22} />
        <T w="b" size={14} style={{ flex: 1 }}>
          $JUP
        </T>
        <View
          style={{
            width: 30,
            height: 30,
            borderRadius: 15,
            backgroundColor: '#3a64ee',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <BrainMark size={18} mono c="#fff" />
        </View>
      </Row>
      <Animated.View
        style={[
          box({ position: 'absolute', left: 8, right: 8, top: 52, bottom: 8, padding: 12, borderRadius: 18 }),
          {
            opacity: seg(v, 0.14, 0.2),
            transform: [{ translateY: seg(v, 0.14, 0.24).interpolate({ inputRange: [0, 1], outputRange: [240, 0] }) }],
          },
        ]}
      >
        <Row gap={12}>
          <Svg width={80} height={80}>
            <Circle cx={40} cy={40} r={R} stroke={C.ln2} strokeWidth={7} fill="none" />
            <ACirc
              cx={40}
              cy={40}
              r={R}
              stroke={C.gn}
              strokeWidth={7}
              fill="none"
              strokeDasharray={[L, L]}
              strokeDashoffset={off}
              strokeLinecap="round"
              transform="rotate(-90 40 40)"
            />
          </Svg>
          <Animated.View
            style={{
              flex: 1,
              opacity: seg(v, 0.48, 0.52),
              transform: [{ scale: seg(v, 0.48, 0.55).interpolate({ inputRange: [0, 1], outputRange: [1.4, 1] }) }],
            }}
          >
            <Dim size={10}>THE BRAIN SAYS</Dim>
            <T w="b" size={16} c={C.gn}>
              LOOKS ORGANIC
            </T>
          </Animated.View>
        </Row>
        <View style={{ gap: 6, marginTop: 10 }}>
          {checks.map(([k, s, d, c], n) => (
            <Animated.View
              key={k}
              style={[
                { flexDirection: 'row', alignItems: 'center', gap: 8 },
                rise(seg(v, 0.58 + n * 0.07, 0.64 + n * 0.07), 8),
              ]}
            >
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c }} />
              <T w="b" size={12} style={{ width: 58 }}>
                {k}
              </T>
              <View style={{ flex: 1 }}>
                <T size={11.5} c={c}>
                  {s}
                </T>
                <Dim size={10}>{d}</Dim>
              </View>
            </Animated.View>
          ))}
        </View>
      </Animated.View>
      <Finger
        v={v}
        keys={[
          [0, w * 0.5, 240],
          [0.1, w - 39, 27, true, 'Ask the brain'],
          [0.3, w * 0.7, 250],
          [1, w * 0.5, 240],
        ]}
      />
    </Screen>
  )
}

function STrade({ on, w }: SP) {
  const v = useLoop(on, 6800)
  const D = useTD()
  const sp = D.c.SOL?.usdPrice,
    jp = D.c.JUP?.usdPrice
  const got = sp && jp ? ((0.1 * sp) / jp) * 0.995 : null
  const half = (w - 24 - 8) / 2
  const [real] = useState(() => new Animated.Value(0)) // paper only here: the switch stays on Market
  return (
    <Screen w={w} h={310}>
      <T w="b" size={14}>
        Buy / sell $JUP
      </T>
      <View style={[box({ marginTop: 8, flexDirection: 'row', padding: 4, borderRadius: 12 })]}>
        <Animated.View
          style={{
            position: 'absolute',
            left: 4,
            top: 4,
            width: half,
            height: 28,
            borderRadius: 9,
            backgroundColor: C.ac,
            transform: [{ translateX: real.interpolate({ inputRange: [0, 1], outputRange: [0, half] }) }],
          }}
        />
        {['MARKET', 'LEVERAGE'].map((t) => (
          <View key={t} style={{ width: half, height: 28, alignItems: 'center', justifyContent: 'center' }}>
            <T w="b" size={11} style={{ letterSpacing: 0.6 }}>
              {t}
            </T>
          </View>
        ))}
      </View>
      <View style={[box({ marginTop: 10, padding: 10 })]}>
        <Dim size={10}>You pay</Dim>
        <Row gap={6} style={{ marginTop: 2 }}>
          <View style={{ flex: 1, height: 26, justifyContent: 'center' }}>
            <Animated.Text
              style={{
                position: 'absolute',
                color: C.dim,
                fontSize: 20,
                fontWeight: '700',
                opacity: seg(v, 0.4, 0.42).interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
              }}
            >
              0
            </Animated.Text>
            <Animated.Text
              style={{
                position: 'absolute',
                color: C.ink,
                fontSize: 20,
                fontWeight: '700',
                opacity: seg(v, 0.4, 0.42),
              }}
            >
              0.1
            </Animated.Text>
          </View>
          <T w="b" size={13}>
            SOL
          </T>
        </Row>
        <Row gap={5} style={{ marginTop: 6 }}>
          {['0.05', '0.1', '0.5', '1'].map((c, n) => (
            <View
              key={c}
              style={{
                paddingHorizontal: 8,
                height: 22,
                borderRadius: 11,
                justifyContent: 'center',
                backgroundColor: n === 1 ? C.ac + '33' : C.pn2,
              }}
            >
              <T size={10.5}>{c}</T>
            </View>
          ))}
        </Row>
      </View>
      <View style={[box({ marginTop: 6, padding: 10 })]}>
        <Dim size={10}>You get</Dim>
        <Animated.Text style={{ color: C.ink, fontSize: 17, fontWeight: '700', opacity: seg(v, 0.44, 0.5) }}>
          {got != null ? '≈ ' + got.toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' JUP' : '≈ … JUP'}
        </Animated.Text>
        <Animated.Text style={{ color: C.dim, fontSize: 10, opacity: seg(v, 0.46, 0.52) }}>
          Paper: nothing is sent on chain
        </Animated.Text>
      </View>
      <Animated.View
        style={{
          marginTop: 8,
          height: 38,
          borderRadius: 12,
          backgroundColor: '#3a64ee',
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale: win(v, 0.64, 0.68, 0.02).interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] }) }],
        }}
      >
        <T w="b" size={13} c="#fff">
          Buy $JUP
        </T>
      </Animated.View>
      <Animated.View
        style={[
          box({
            position: 'absolute',
            left: 30,
            right: 30,
            top: 110,
            padding: 12,
            alignItems: 'center',
            gap: 6,
            borderColor: C.ac,
          }),
          rise(seg(v, 0.72, 0.78)),
        ]}
      >
        <Ic n="check" size={24} c={C.ac2} />
        <T w="b" size={13} style={{ textAlign: 'center' }}>
          Paper trade filled
        </T>
        <Dim size={10.5} style={{ textAlign: 'center' }}>
          Graded against CoinGecko&apos;s price
        </Dim>
      </Animated.View>
      <Finger
        v={v}
        keys={[
          [0, w * 0.3, 270],
          [0.12, 12 + 4 + half * 0.5, 52, true, 'Market'],
          [0.26, w * 0.4, 160],
          [0.38, 12 + 10 + 62, 146, true, '0.1 SOL'],
          [0.52, w * 0.5, 220],
          [0.64, w * 0.5, 268, true, 'Buy'],
          [0.8, w * 0.75, 290],
          [1, w * 0.3, 270],
        ]}
      />
    </Screen>
  )
}

function SLive({ on, w }: SP) {
  const v = useLoop(on, 4200)
  const D = useTD()
  const H = 280
  const cx = (w - 24) / 2
  const cy = H / 2 - 12
  const fam = ['radar', 'holders', 'chart', 'scores', 'kols', 'flow']
  const coins = ['SI', 'STONK', 'ZCAT', 'JUP', 'SOL', 'ANT']
  const P = (r: number, n: number, k: number) => [
    cx + r * Math.cos((n / k) * 2 * Math.PI - 1.3),
    cy + r * Math.sin((n / k) * 2 * Math.PI - 1.3),
  ]
  // three comets on their way, one after the other
  const route = [0, 2, 4]
  const kind = [C.ac2, C.gn, C.rd]
  return (
    <Screen w={w} h={H}>
      <Svg width={w - 24} height={H - 24} style={{ position: 'absolute', left: 12, top: 12 }}>
        {fam.map((f, n) => {
          const [x, y] = P(58, n, 6)
          const [x2, y2] = P(110, n, 6)
          return (
            <Path
              key={f}
              d={`M${cx - 12} ${cy - 12} L${x - 12} ${y - 12} L${x2 - 12} ${y2 - 12}`}
              stroke={C.ln2}
              strokeWidth={1.2}
              fill="none"
            />
          )
        })}
      </Svg>
      {fam.map((f, n) => {
        const [x, y] = P(58, n, 6)
        return (
          <View
            key={f}
            style={{
              position: 'absolute',
              left: x - 7,
              top: y - 7,
              width: 14,
              height: 14,
              borderRadius: 7,
              backgroundColor: famC(f),
            }}
          />
        )
      })}
      {coins.map((c, n) => {
        const [x, y] = P(110, n, 6)
        return (
          <View key={c} style={{ position: 'absolute', left: x - 22, top: y - 12, width: 44, alignItems: 'center', gap: 2 }}>
            <Pic a={D.c[c]} c={C.ln2} d={18} />
            <T w="b" size={9}>
              {'$' + c}
            </T>
          </View>
        )
      })}
      <View
        style={{
          position: 'absolute',
          left: cx - 4,
          top: cy - 4,
          width: 32,
          height: 32,
          borderRadius: 16,
          backgroundColor: '#3a64ee',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <BrainMark size={18} mono c="#fff" />
      </View>
      {route.map((n, k) => {
        const [x1, y1] = P(58, n, 6)
        const [x2, y2] = P(110, n, 6)
        const a = k * 0.3
        const t = [a, a + 0.15, a + 0.3]
        const x = v.interpolate({
          inputRange: [0, ...t, 1],
          outputRange: [cx + 12, cx + 12, x1, x2, x2],
          extrapolate: 'clamp',
        })
        const y = v.interpolate({
          inputRange: [0, ...t, 1],
          outputRange: [cy + 12, cy + 12, y1, y2, y2],
          extrapolate: 'clamp',
        })
        // gecko skin: little geckos run the links (owner: "a bunch of geckos running around"), facing the way they go
        if (MASCOT)
          return (
            <Animated.View
              key={k}
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                width: 0,
                height: 0,
                opacity: win(v, a + 0.01, a + 0.32, 0.02),
                transform: [{ translateX: x }, { translateY: y }],
              }}
            >
              <View style={{ position: 'absolute', left: 0, top: 0, width: 0, height: 0, transform: [{ rotate: (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI + 'deg' }] }}>
                <Svg width={24} height={12} viewBox="0 0 40 20" style={{ position: 'absolute', left: -22, top: -6 }}>
                  <GeckoParts ph={k / 3} c={GK} tail={kind[k]} />
                </Svg>
              </View>
            </Animated.View>
          )
        return (
          <Animated.View
            key={k}
            style={{
              position: 'absolute',
              left: -5,
              top: -5,
              width: 10,
              height: 10,
              borderRadius: 5,
              backgroundColor: kind[k],
              opacity: win(v, a + 0.01, a + 0.32, 0.02),
              transform: [{ translateX: x }, { translateY: y }],
            }}
          />
        )
      })}
      <Row gap={12} style={{ position: 'absolute', left: 12, bottom: 10 }}>
        {[
          ['Signal', C.ac2],
          ['Buy', C.gn],
          ['Sell', C.rd],
        ].map(([k, c]) => (
          <Row key={k} gap={4}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: c }} />
            <Dim size={10}>{k}</Dim>
          </Row>
        ))}
      </Row>
    </Screen>
  )
}

function SLook({ on, w }: SP) {
  const v = useLoop(on, 5000)
  const g = seg(v, 0.4, 0.5)
  const sw = (a: string, b: string) => g.interpolate({ inputRange: [0, 1], outputRange: [a, b] })
  return (
    <Screen w={w}>
      <T w="b" size={14}>
        Menu
      </T>
      <Dim size={10} style={{ marginTop: 10 }}>
        LOOK
      </Dim>
      <View style={[box({ marginTop: 4, padding: 10, gap: 8 })]}>
        <Row gap={8}>
          <T size={12} style={{ flex: 1 }}>
            Skin
          </T>
          <Animated.View style={{ position: 'relative', width: 90, height: 18 }}>
            <Animated.Text
              style={{
                position: 'absolute',
                right: 0,
                color: C.ink,
                fontSize: 12,
                fontWeight: '700',
                opacity: g.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
              }}
            >
              Terminal 7
            </Animated.Text>
            <Animated.Text
              style={{ position: 'absolute', right: 0, color: C.ink, fontSize: 12, fontWeight: '700', opacity: g }}
            >
              Gecko
            </Animated.Text>
          </Animated.View>
        </Row>
        <Row gap={8}>
          <T size={12} style={{ flex: 1 }}>
            Theme
          </T>
          <T w="b" size={12}>
            Dark · Light
          </T>
        </Row>
      </View>
      <Animated.View
        style={{
          marginTop: 14,
          height: 120,
          borderRadius: 16,
          padding: 12,
          backgroundColor: sw('#070a14', '#060d09'),
          borderWidth: 1,
          borderColor: sw('#24345e', '#22382b'),
        }}
      >
        <Row gap={6}>
          <Animated.View
            style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: sw('#3a64ee', '#8dc63f') }}
          />
          <Animated.View style={{ flex: 1, height: 10, borderRadius: 5, backgroundColor: sw('#24345e', '#22382b') }} />
        </Row>
        <Animated.View
          style={{ marginTop: 14, height: 34, borderRadius: 10, backgroundColor: sw('#3a64ee', '#8dc63f') }}
        />
        <Row gap={6} style={{ marginTop: 10 }}>
          {[0, 1, 2].map((n) => (
            <Animated.View
              key={n}
              style={{ flex: 1, height: 8, borderRadius: 4, backgroundColor: sw('#24345e', '#22382b') }}
            />
          ))}
        </Row>
      </Animated.View>
      <Finger
        v={v}
        keys={[
          [0, w * 0.5, 250],
          [0.3, w - 50, 56, true, 'Pick a look'],
          [0.6, w * 0.6, 240],
          [1, w * 0.5, 250],
        ]}
      />
    </Screen>
  )
}

function Step({
  title,
  body,
  children,
  below,
}: {
  title: string
  body: string
  children?: ReactNode
  below?: ReactNode
}) {
  return (
    <View style={{ flex: 1, paddingHorizontal: 22, justifyContent: 'center', alignItems: 'center', gap: 14 }}>
      {children}
      <T w="b" size={24} style={{ textAlign: 'center', marginTop: 4 }}>
        {title}
      </T>
      <Dim size={14.5} style={{ textAlign: 'center', lineHeight: 21, maxWidth: 360 }}>
        {body}
      </Dim>
      {below}
    </View>
  )
}

function Hook({ on }: { on: boolean }) {
  // the four kinds rise in once and stay (no loop: nothing on the first screen blinks)
  const [v] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (!on) return
    v.setValue(0)
    const a = Animated.timing(v, { toValue: 1, duration: 1400, easing: Easing.out(Easing.cubic), useNativeDriver: true })
    a.start()
    return () => a.stop()
  }, [on, v])
  const kinds = ['Memes', 'Stocks', 'Majors', 'DeFi']
  return (
    <View style={{ alignItems: 'center', gap: 22 }}>
      {MASCOT ? <Gecko w={150} /> : <T7Mark h={84} dark={C.dark} />}
      <Row gap={8}>
        {kinds.map((k, n) => (
          <Animated.View
            key={k}
            style={[
              {
                paddingHorizontal: 12,
                height: 30,
                borderRadius: 15,
                justifyContent: 'center',
                backgroundColor: C.pn2,
                borderWidth: 1,
                borderColor: C.ln2,
              },
              rise(seg(v, n * 0.1, 0.1 + n * 0.1), 10),
            ]}
          >
            <T w="s" size={13}>
              {k}
            </T>
          </Animated.View>
        ))}
      </Row>
    </View>
  )
}

export function Intro({ open, done }: { open: boolean; done: () => void }) {
  const { width: W, height: WH } = useWindowDimensions()
  const ins = useSafeAreaInsets()
  const sv = useRef<any>(null)
  const [i, setI] = useState(0)
  const tourData = useTourData(open)
  const { session, signIn } = useSession()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<unknown>(null)
  const sw = Math.min(W - 64, 320)
  const small = WH < 700
  const finish = () => {
    void AsyncStorage.setItem(INTRO_KEY, '1')
    setI(0)
    done()
  }
  const go = (n: number) => {
    setI(n)
    sv.current?.scrollTo({ x: n * W, animated: true })
  }
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => setI(Math.round(e.nativeEvent.contentOffset.x / W))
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
  const gecko = MASCOT
  // seven steps, one idea each (the approved preview)
  const steps: ((on: boolean) => ReactNode)[] = [
    (on) => (
      <Step title="See what's real before you trade." body="Memes, stocks, majors and DeFi: every coin on Solana, read in plain words.">
        <Hook on={on} />
      </Step>
    ),
    (on) => (
      <Step title="Find any coin" body="Type a name, ticker or address. A stock shows every version of it in one row.">
        <SFind on={on} w={sw} />
      </Step>
    ),
    (on) => (
      <Step title="Every coin, at a glance" body="The price, its moves and the numbers that matter for the kind of coin, with the chart right under them.">
        <SRead on={on} w={sw} />
      </Step>
    ),
    (on) => (
      <Step title="Ask the brain" body="It reads the volume, holders, chart and launch and tells you what's going on, in plain words.">
        <SBrain on={on} w={sw} />
      </Step>
    ),
    (on) => (
      <Step title="Watch the brain think" body="Every signal as it fires, family by family, out to the coins.">
        <SLive on={on} w={sw} />
      </Step>
    ),
    (on) => (
      <Step title="Practise with 100 paper SOL" body="Spot, leverage, ranges and bots on real Jupiter quotes. Nothing is ever sent: every fill is graded against CoinGecko.">
        <STrade on={on} w={sw} />
      </Step>
    ),
    (on) => (
      <Step
        title="Make it yours"
        body={
          session
            ? 'Pick a skin and light or dark in the menu. Your watchlist, paper wallet and alerts follow you here and on terminal7.xyz.'
            : 'Pick a skin and light or dark in the menu. Connect your wallet: one signature, no transaction, and your watchlist, paper wallet and alerts follow you.'
        }
        below={
          <View style={{ gap: 10, marginTop: 6, alignSelf: 'stretch' }}>
            {session ? (
              <Btn title="Let's go" onPress={finish} />
            ) : (
              <>
                <Btn title={gecko ? 'Connect wallet, claim the gecko' : 'Connect wallet'} busy={busy} onPress={() => void claim()} />
                <Btn title="Maybe later" kind="ghost" onPress={finish} />
              </>
            )}
            <Err e={err} />
          </View>
        }
      >
        <SLook on={on} w={sw} />
      </Step>
    ),
  ]
  const last = i === steps.length - 1
  return (
    <Modal visible={open} animationType="fade" onRequestClose={finish} statusBarTranslucent>
      <TD.Provider value={tourData}>
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: ins.top + 8, paddingBottom: ins.bottom + 14 }}>
        <Row gap={10} style={{ paddingHorizontal: 18, height: 40 }}>
          <Row gap={4} style={{ flex: 1 }}>
            {steps.map((_, n) => (
              <Pressable
                key={n}
                onPress={() => go(n)}
                hitSlop={8}
                style={{ flex: 1 }}
                accessibilityLabel={'Step ' + (n + 1)}
              >
                <View style={{ height: 4, borderRadius: 2, backgroundColor: n <= i ? C.ac : C.ln2 }} />
              </Pressable>
            ))}
          </Row>
          {!last && (
            <Pressable onPress={finish} hitSlop={12} accessibilityLabel="Skip the tour">
              <T w="s" size={15} c={C.dim}>
                Skip
              </T>
            </Pressable>
          )}
        </Row>
        <ScrollView
          ref={sv}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onScroll}
          style={{ flex: 1 }}
          contentContainerStyle={{ flexGrow: 1 }}
        >
          {steps.map((s, n) => (
            <View key={n} style={{ width: W, flex: 1, transform: small ? [{ scale: 0.88 }] : undefined }}>
              {Math.abs(n - i) <= 1 ? s(n === i && open) : null}
            </View>
          ))}
        </ScrollView>
        {!last && (
          <Row gap={10} style={{ paddingHorizontal: 22 }}>
            {i > 0 && (
              <View style={{ flex: 1 }}>
                <Btn title="Back" kind="ghost" onPress={() => go(i - 1)} />
              </View>
            )}
            <View style={{ flex: 2 }}>
              <Btn title={i === 0 ? 'Show me' : 'Next'} onPress={() => go(i + 1)} />
            </View>
          </Row>
        )}
      </View>
      </TD.Provider>
    </Modal>
  )
}
