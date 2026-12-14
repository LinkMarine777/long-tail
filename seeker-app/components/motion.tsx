// The site's loading motion, as terminal7.xyz's: THE LIGHT (halo.js's colours running along a line while something loads), rows that
// rise in one after another when a list arrives (coinlist.js's cascade), and a glow round a panel while it works (the brain reading).
// Off when the phone asks for reduced motion.
import { ReactNode, useEffect, useMemo, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, View, ViewStyle } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { C } from '@/constants/theme'
import { Gecko } from '@/components/icons'

const ARect = Animated.createAnimatedComponent(Rect)

// the light's colours come from the skin (C.art.light: the gecko skin's greens running into its yellow tail; T7's blue -> amber)
let still = false
AccessibilityInfo.isReduceMotionEnabled()
  .then((v) => (still = v))
  .catch(() => {})

// a light running along a line, over and over
export function Light({ h = 2, style }: { h?: number; style?: ViewStyle }) {
  const [w, setW] = useState(0)
  const [x] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (still || !w) return
    const a = Animated.loop(Animated.timing(x, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }))
    a.start()
    return () => a.stop()
  }, [w, x])
  const seg = Math.max(60, w * 0.45)
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={[{ height: h, overflow: 'hidden', borderRadius: h, backgroundColor: C.pn3 }, style]}>
      {w > 0 && (
        <Animated.View style={{ width: seg, height: h, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [-seg, w] }) }] }}>
          <Svg width={seg} height={h}>
            <Defs>
              <LinearGradient id="lt" x1="0" y1="0" x2="1" y2="0">
                {[
                  <Stop key="z" offset="0" stopColor={C.art.light[0]} stopOpacity={0} />,
                  ...C.art.light.map((c, i) => <Stop key={c} offset={String(0.15 + (i / (C.art.light.length - 1)) * 0.8)} stopColor={c} />),
                ]}
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={seg} height={h} fill="url(#lt)" />
          </Svg>
        </Animated.View>
      )}
    </View>
  )
}

// the gecko running: one stride drawn as 8 frames, shown in turn (a walk, not a slide); w = its length
const FR = 8
export function Trot({ w = 26, ms = 300, c }: { w?: number; ms?: number; c?: string }) {
  const [s] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (still) return
    const a = Animated.loop(Animated.timing(s, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: true }))
    a.start()
    return () => a.stop()
  }, [s, ms])
  return <Stride w={w} s={s} c={c} />
}
// the stride's frames for a value running 0 -> 1 (one stride) that something else drives
export type Phase = { interpolate: Animated.Value['interpolate'] }
// how far one stride carries the gecko, as a share of its length
export const STRIDE = 0.6
// legs that follow the ground covered: v runs along `ins`, the gecko has covered dist[k] px at ins[k]. The run ends on a whole
// number of strides, so it comes to rest standing square; easing in and out speeds the legs up and slows them down with it.
export function strideOf(v: Phase, ins: number[], dist: number[], w: number): Phase {
  const D = dist[dist.length - 1] || 1,
    n = Math.max(1, Math.round(D / (w * STRIDE)))
  return Animated.modulo(v.interpolate({ inputRange: ins, outputRange: dist.map((d) => (d / D) * n) }) as any, 1) as any
}
// the gecko standing still: legs square, breathing (no running on the spot)
export function Rest({ w = 26, c }: { w?: number; c?: string }) {
  const [b] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (still) return
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(b, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(b, { toValue: 0, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ]),
    )
    a.start()
    return () => a.stop()
  }, [b])
  return (
    <Animated.View
      style={{
        width: w,
        height: w / 2,
        transform: [{ scaleY: b.interpolate({ inputRange: [0, 1], outputRange: [1, 0.9] }) }, { rotate: b.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-2deg'] }) }],
      }}
    >
      <Gecko w={w} c={c} />
    </Animated.View>
  )
}
export function Stride({ w, s, c }: { w: number; s: Phase; c?: string }) {
  return (
    <View style={{ width: w, height: w / 2 }}>
      {Array.from({ length: FR }, (_, i) => {
        const a0 = i / FR,
          a1 = (i + 1) / FR
        // frame i shows while the stride is between a0 and a1
        const ins = i === 0 ? [0, a1, a1 + 1e-4, 1] : i === FR - 1 ? [0, a0, a0 + 1e-4, 1] : [0, a0, a0 + 1e-4, a1, a1 + 1e-4, 1]
        const out = i === 0 ? [1, 1, 0, 0] : i === FR - 1 ? [0, 0, 1, 1] : [0, 0, 1, 1, 0, 0]
        const op = still ? (i === 0 ? 1 : 0) : s.interpolate({ inputRange: ins, outputRange: out })
        return (
          <Animated.View key={i} style={{ position: 'absolute', opacity: op as any }}>
            <Gecko w={w} ph={i / FR} c={c} />
          </Animated.View>
        )
      })}
    </View>
  )
}

// the light's gradient, its brightest end (the gecko's tail colour) at x2
function Trail({ w, h, id }: { w: number; h: number; id: string }) {
  const L = C.art.light
  return (
    <Svg width={w} height={h}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
          {[
            <Stop key="z" offset="0" stopColor={L[0]} stopOpacity={0} />,
            ...L.map((c, i) => <Stop key={c} offset={String(0.2 + (i / (L.length - 1)) * 0.8)} stopColor={c} />),
          ]}
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={w} height={h} rx={h / 2} fill={`url(#${id})`} />
    </Svg>
  )
}

// the loader: the small gecko running across, its yellow tail flowing into the light behind it; out one side, in the
// other, over and over (no turning back, so nothing jumps)
export function GeckoRun({ style, gw = 28 }: { style?: ViewStyle; gw?: number }) {
  const [w, setW] = useState(0)
  const [t] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (still || !w) return
    const a = Animated.loop(Animated.timing(t, { toValue: 1, duration: 1900, easing: Easing.linear, useNativeDriver: true }))
    a.start()
    return () => a.stop()
  }, [w, t])
  const seg = Math.max(50, w * 0.3)
  const H = gw / 2
  // the gecko's tail tip runs from off the left edge to off the right; the trail ends right at it
  const tip = t.interpolate({ inputRange: [0, 1], outputRange: [-gw, w + seg] })
  return (
    <View
      accessibilityLabel="Loading"
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={[{ height: H, marginVertical: 18, marginHorizontal: 30, overflow: 'hidden' }, style]}
    >
      <View style={{ position: 'absolute', left: 0, right: 0, top: H / 2 - 1, height: 2, borderRadius: 2, backgroundColor: C.pn3 }} />
      {w > 0 && (
        <>
          {!still && (
            <Animated.View style={{ position: 'absolute', left: 0, top: H / 2 - 1.5, transform: [{ translateX: Animated.add(tip, -seg + 1) }] }}>
              <Trail w={seg} h={3} id="grt" />
            </Animated.View>
          )}
          <Animated.View style={{ position: 'absolute', left: 0, top: 0, transform: [{ translateX: still ? (w - gw) / 2 : tip }] }}>
            {still ? <Gecko w={gw} /> : <Stride w={gw} s={strideOf(t, [0, 1], [0, w + seg + gw], gw)} />}
          </Animated.View>
        </>
      )}
    </View>
  )
}

// a row that rises in, i-th of its list
export function Rise({ i = 0, children, style }: { i?: number; children: ReactNode; style?: ViewStyle }) {
  const [v] = useState(() => new Animated.Value(still ? 1 : 0))
  useEffect(() => {
    if (still) return
    Animated.timing(v, { toValue: 1, duration: 360, delay: Math.min(i, 12) * 45, easing: Easing.bezier(0.16, 1, 0.3, 1), useNativeDriver: true }).start()
  }, [i, v])
  return (
    <Animated.View style={[{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }, style]}>
      {children}
    </Animated.View>
  )
}

// one light running round a panel's outline while it works (terminal7.xyz's halo.js: a bright head with a fading tail),
// with the small gecko running at its head
const PIECES = 14
// a point on a rounded rectangle's outline at distance d from the top edge's start, clockwise, and the way it heads
function rr(d: number, x0: number, y0: number, W: number, H: number, R: number): [number, number, number] {
  const a = W - 2 * R,
    b = H - 2 * R,
    q = (Math.PI * R) / 2
  const seg = [a, q, b, q, a, q, b, q]
  let i = 0
  while (i < 7 && d > seg[i]) d -= seg[i++]
  const arc = (cx: number, cy: number, a0: number) => {
    const t = a0 + d / R
    return [cx + R * Math.cos(t), cy + R * Math.sin(t), ((t + Math.PI / 2) * 180) / Math.PI] as [number, number, number]
  }
  switch (i) {
    case 0: return [x0 + R + d, y0, 0]
    case 1: return arc(x0 + W - R, y0 + R, -Math.PI / 2)
    case 2: return [x0 + W, y0 + R + d, 90]
    case 3: return arc(x0 + W - R, y0 + H - R, 0)
    case 4: return [x0 + W - R - d, y0 + H, 180]
    case 5: return arc(x0 + R, y0 + H - R, Math.PI / 2)
    case 6: return [x0, y0 + H - R - d, 270]
    default: return arc(x0 + R, y0 + R, Math.PI)
  }
}
export function Halo({ on, children, r = 16 }: { on: boolean; children: ReactNode; r?: number }) {
  const [sz, setSz] = useState<[number, number]>([0, 0])
  const [o] = useState(() => new Animated.Value(0))
  const [w, h] = sz
  const per = w && h ? 2 * (w + h - 4 * r) + 2 * Math.PI * r : 0
  useEffect(() => {
    if (!on || still || !per) return
    o.setValue(0)
    const a = Animated.loop(Animated.timing(o, { toValue: -per, duration: 3200, easing: Easing.linear, useNativeDriver: false }))
    a.start()
    return () => a.stop()
  }, [on, o, per])
  const head = per * 0.05,
    tail = per * 0.28
  // the gecko rides just ahead of the light's head; its place sampled round the outline (split where it wraps)
  const gk = useMemo(() => {
    if (!per) return null
    // the gecko's centre, half its length (11) past the head: its tail tip touches the light
    const lead = tail + head + 10
    const ins: number[] = [],
      xs: number[] = [],
      ys: number[] = [],
      rs: number[] = []
    const wrap = (per - lead) / per
    const pts = Array.from({ length: 121 }, (_, i) => i / 120)
    pts.push(wrap - 1e-5, wrap)
    pts.sort((p1, p2) => p1 - p2)
    let last = -1
    for (const g of pts) {
      if (g <= last || g < 0 || g > 1) continue
      last = g
      let d = g * per + lead
      if (d >= per) d -= per
      const [x, y, deg] = rr(d, 1, 1, w + 2, h + 2, r + 1)
      ins.push(g)
      xs.push(x - 2)
      ys.push(y - 2)
      rs.push(deg)
    }
    const k = Animated.multiply(o, -1 / per)
    // a whole number of strides a lap, so the legs never skip where the loop starts again
    const n = Math.max(1, Math.round(per / (22 * STRIDE)))
    return {
      s: Animated.modulo(Animated.multiply(k, n), 1) as any as Phase,
      x: k.interpolate({ inputRange: ins, outputRange: xs }),
      y: k.interpolate({ inputRange: ins, outputRange: ys }),
      r: k.interpolate({ inputRange: ins, outputRange: rs.map((v) => v + 'deg') }),
    }
  }, [per, w, h, r, o, tail, head])
  return (
    <View onLayout={(e) => setSz([e.nativeEvent.layout.width, e.nativeEvent.layout.height])}>
      {children}
      {on && per > 0 && (
        <Svg pointerEvents="none" width={w + 4} height={h + 4} style={{ position: 'absolute', left: -2, top: -2 }}>
          <Rect x={1} y={1} width={w + 2} height={h + 2} rx={r + 1} fill="none" stroke={C.ln2} strokeWidth={1} />
          {Array.from({ length: PIECES }, (_, i) => {
            // piece 0 is the far end of the tail, the last the head (in front, the way it runs)
            const f = (i + 1) / PIECES,
              len = i === PIECES - 1 ? head + tail / PIECES + 1 : tail / PIECES + 2
            const start = (tail * i) / PIECES
            return (
              <ARect
                key={i}
                x={1}
                y={1}
                width={w + 2}
                height={h + 2}
                rx={r + 1}
                fill="none"
                stroke={C.art.light[Math.min(C.art.light.length - 1, Math.floor(f * C.art.light.length))]}
                strokeOpacity={0.15 + 0.85 * f * f}
                strokeWidth={i === PIECES - 1 ? 2.5 : 2}
                strokeLinecap="round"
                strokeDasharray={[len, per - len]}
                strokeDashoffset={Animated.add(o, -start) as any}
              />
            )
          })}
        </Svg>
      )}
      {on && per > 0 && !still && gk && (
        <Animated.View
          pointerEvents="none"
          style={{ position: 'absolute', left: -11, top: -5.5, transform: [{ translateX: gk.x }, { translateY: gk.y }, { rotate: gk.r }] }}
        >
          <Stride w={22} s={gk.s} />
        </Animated.View>
      )}
    </View>
  )
}
