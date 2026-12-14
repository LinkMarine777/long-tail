// The Long Tail tools' pictures: the gecko (our own, components/icons.tsx GeckoParts) doing each tool's job.
// TailGauge = an odds dial drawn as a tapering tail with the gecko at its tip; Radar = new launches popping up round the
// gecko; Race = launchpads racing to their share still alive; ScanBars = a beam grading a wallet's swaps one by one.
// Moves are short (under a second) and run once; the radar sweep and a working scan are the only loops.
import { useQuery } from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, Image, Pressable, ScrollView, View } from 'react-native'
import Svg, { Circle, G, Path } from 'react-native-svg'
import { C } from '@/constants/theme'
import { GeckoParts } from '@/components/icons'
import { Rest, STRIDE, Stride, strideOf } from '@/components/motion'
import { Dim, Logo, T } from '@/components/ui'
import { req } from '@/utils/api'
import { usd } from '@/utils/fmt'

// the gecko's colours, from the skin
export const gk = () => C.art.gecko
export const oddsCol = (p: number) => (p >= 30 ? C.gn : p >= 10 ? C.am : C.rd)

let still = false
AccessibilityInfo.isReduceMotionEnabled()
  .then((v) => (still = v))
  .catch(() => {})

// a number that eases to its target (ease-out cubic), redrawn each frame on the JS thread
export function useTween(to: number, ms = 800, delay = 0) {
  const [v, setV] = useState(0)
  const from = useRef(0)
  useEffect(() => {
    let raf = 0,
      t0 = 0
    const a = from.current
    const f = (now: number) => {
      if (still) {
        from.current = to
        setV(to)
        return
      }
      if (!t0) t0 = now + delay
      const k = Math.max(0, Math.min(1, (now - t0) / ms)),
        e = 1 - (1 - k) ** 3
      const x = a + (to - a) * e
      from.current = x
      setV(x)
      if (k < 1) raf = requestAnimationFrame(f)
    }
    raf = requestAnimationFrame(f)
    return () => cancelAnimationFrame(raf)
  }, [to, ms, delay])
  return v
}

// ph: where it is in its stride (0 = standing square); callers move it with the ground covered, so it stops when it stops
const gecko = (x: number, y: number, deg: number, s: number, ph = 0) => (
  <G transform={`translate(${x} ${y}) rotate(${deg}) scale(${s}) translate(-22 -10)`}>
    <GeckoParts ph={((ph % 1) + 1) % 1} />
  </G>
)
// strides for a run of d px by a gecko scaled s, rounded so it ends standing square
const strides = (d: number, s: number) => Math.max(1, Math.round(Math.abs(d) / (44 * s * STRIDE)))

// the odds dial: a semicircle, filled to p% by a tail that tapers from a thin yellow tip to a thick green body
export function TailGauge({ p, size = 230, label }: { p: number; size?: number; label?: string }) {
  const f = useTween(Math.max(0, Math.min(100, p)) / 100, 900)
  const cx = size / 2,
    cy = size * 0.55,
    R = size * 0.4
  const pt = (q: number) => {
    const a = Math.PI * (1 - q)
    return [cx + R * Math.cos(a), cy - R * Math.sin(a)]
  }
  const segs = 28,
    n = Math.max(1, Math.round(segs * f))
  const tip = pt(f),
    a = Math.PI * (1 - f)
  const head = (Math.atan2(Math.cos(a), Math.sin(a)) * 180) / Math.PI
  return (
    <View style={{ alignItems: 'center' }}>
      <Svg width={size} height={size * 0.66}>
        <Path
          d={`M${cx - R} ${cy}A${R} ${R} 0 0 1 ${cx + R} ${cy}`}
          stroke={C.pn3}
          strokeWidth={size * 0.065}
          strokeLinecap="round"
          fill="none"
        />
        {f > 0.004 &&
          Array.from({ length: n }, (_, i) => {
            const s0 = pt((f * i) / n),
              s1 = pt((f * (i + 1)) / n),
              w = 2.5 + (size * 0.06 * (i + 1)) / n
            return (
              <Path
                key={i}
                d={`M${s0[0]} ${s0[1]}L${s1[0]} ${s1[1]}`}
                stroke={i < n * 0.3 ? C.art.tail : C.art.gecko}
                strokeWidth={w}
                strokeLinecap="round"
              />
            )
          })}
        {gecko(tip[0], tip[1], head, size / 150, (p > 0 ? f / Math.min(1, p / 100) : 0) * strides(R * Math.PI * Math.min(1, p / 100), size / 150))}
      </Svg>
      <View style={{ position: 'absolute', top: size * 0.27, alignItems: 'center' }}>
        <T w="b" size={size * 0.17} c={C.ink}>
          {Math.round(f * 100)}%
        </T>
        {!!label && (
          <Dim size={11.5} style={{ marginTop: -2 }}>
            {label}
          </Dim>
        )}
      </View>
    </View>
  )
}

// a small dial for a card
export function MiniGauge({ p, size = 64 }: { p: number; size?: number }) {
  const f = useTween(Math.max(0, Math.min(100, p)) / 100, 700)
  const cx = size / 2,
    cy = size * 0.6,
    R = size * 0.4
  const e = [cx + R * Math.cos(Math.PI * (1 - f)), cy - R * Math.sin(Math.PI * (1 - f))]
  return (
    <View style={{ alignItems: 'center', height: size * 0.68 }}>
      <Svg width={size} height={size * 0.68}>
        <Path d={`M${cx - R} ${cy}A${R} ${R} 0 0 1 ${cx + R} ${cy}`} stroke={C.pn3} strokeWidth={6} strokeLinecap="round" fill="none" />
        {f > 0.01 && (
          <Path
            d={`M${cx - R} ${cy}A${R} ${R} 0 0 1 ${e[0]} ${e[1]}`}
            stroke={oddsCol(p)}
            strokeWidth={6}
            strokeLinecap="round"
            fill="none"
          />
        )}
      </Svg>
      <T w="b" size={13} style={{ position: 'absolute', top: size * 0.3 }}>
        {Math.round(f * 100)}%
      </T>
    </View>
  )
}

// the scanner: the gecko scurries round the scope from launch to launch, each one popping up as it finds it (its logo
// ringed by its odds of lasting a week); a faint sweep keeps turning behind it
export type Blip = { m: string; s: string; p: number | null; i?: string }
export function Radar({ blips, size = 300, onPick }: { blips: Blip[]; size?: number; onPick: (m: string) => void }) {
  const [t] = useState(() => new Animated.Value(0))
  const [found, setFound] = useState(still ? 99 : 0)
  const H = size * 0.78,
    cx = size / 2,
    cy = H / 2,
    R = H * 0.47,
    RX = R * 1.25
  const LAP = 5600
  // spots spread round the rings (a fixed pattern, so a launch never jumps when the list refreshes)
  const spots = [
    [0.62, -2.2],
    [0.86, -0.75],
    [0.72, 0.55],
    [0.5, 1.9],
    [0.9, 2.65],
    [0.8, -1.45],
  ]
  const bs = blips.slice(0, spots.length)
  const pos = bs.map((_, i) => [cx + Math.cos(spots[i][1]) * RX * spots[i][0], cy + Math.sin(spots[i][1]) * R * spots[i][0]] as [number, number])
  // where the beam reaches each launch, as a share of the lap (the lap starts pointing right, going clockwise)
  const at = bs.map((_, i) => (((spots[i][1] % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI))
  // the launches in the order the beam finds them; the gecko runs from the middle to each in turn and back
  const order = bs.map((_, i) => i).sort((p, q) => at[p] - at[q])
  const route = useMemo(() => {
    const pts: [number, number][] = [[cx, cy]]
    order.forEach((i) => {
      const [x, y] = pos[i]
      const [px, py] = pts[pts.length - 1]
      const dx = x - px,
        dy = y - py,
        l = Math.hypot(dx, dy) || 1
      pts.push([x - (dx / l) * 26, y - (dy / l) * 26])
    })
    pts.push([cx, cy])
    const MOVE = 900,
      STOP = 650
    const ins: number[] = [],
      xs: number[] = [],
      ys: number[] = [],
      rs: string[] = [],
      ps: number[] = []
    const total = (pts.length - 1) * (MOVE + STOP)
    let tt = 0,
      ang = 0,
      ph = 0
    const put = (x: number, y: number, a: number) => {
      ins.push(tt / total)
      xs.push(x)
      ys.push(y)
      rs.push(a + 'deg')
      ps.push(ph)
    }
    put(pts[0][0], pts[0][1], 0)
    for (let k = 1; k < pts.length; k++) {
      const [x0, y0] = pts[k - 1],
        [x1, y1] = pts[k]
      let a2 = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI
      while (a2 - ang > 180) a2 -= 360
      while (a2 - ang < -180) a2 += 360
      // set off (eased), turning towards the next launch over the first part of the run, then stop; the legs follow the
      // ground covered (fast mid-run, slowing to a stop, standing square while it looks at the launch)
      const a0 = ang,
        p0 = ph,
        ns = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / (30 * STRIDE)))
      for (let j = 1; j <= 10; j++) {
        const q = j / 10,
          e = q < 0.5 ? 2 * q * q : 1 - (-2 * q + 2) ** 2 / 2,
          tq = Math.min(1, q / 0.35),
          te = 1 - (1 - tq) ** 2
        tt += MOVE / 10
        ph = p0 + ns * e
        put(x0 + (x1 - x0) * e, y0 + (y1 - y0) * e, a0 + (a2 - a0) * te)
      }
      ang = a2
      tt += STOP
      put(x1, y1, a2)
    }
    // when the gecko reaches each launch (by launch index)
    const arrive: number[] = []
    order.forEach((i, k) => (arrive[i] = ((k + 1) * (MOVE + STOP) - STOP) / total))
    return { ins, xs, ys, rs, ps, total, arrive }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bs.length, size])
  const [g] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (still) return
    t.setValue(0)
    const l = Animated.loop(Animated.timing(t, { toValue: 1, duration: LAP, easing: Easing.linear, useNativeDriver: true }))
    l.start()
    g.setValue(0)
    const r = Animated.loop(Animated.timing(g, { toValue: 1, duration: route.total, easing: Easing.linear, useNativeDriver: true }))
    r.start()
    // the first lap finds them one by one, as the beam passes each
    const timers = at.map((f, k) => setTimeout(() => setFound((v) => Math.max(v, k + 1)), f * LAP))
    return () => {
      l.stop()
      r.stop()
      timers.forEach(clearTimeout)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, g, route])
  const gx = g.interpolate({ inputRange: route.ins, outputRange: route.xs })
  const gy = g.interpolate({ inputRange: route.ins, outputRange: route.ys })
  const gr = g.interpolate({ inputRange: route.ins, outputRange: route.rs })
  const br = t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] })
  // the beam: a wedge that fades out behind its leading edge (drawn in a circle, squashed to the rings' shape)
  const S = RX,
    TR = 80,
    SL = 16
  const wedge = (d0: number, d1: number) => {
    const a0 = (d0 * Math.PI) / 180,
      a1 = (d1 * Math.PI) / 180
    return `M${S} ${S}L${S + S * Math.cos(a0)} ${S + S * Math.sin(a0)}A${S} ${S} 0 0 1 ${S + S * Math.cos(a1)} ${S + S * Math.sin(a1)}Z`
  }
  // the launches the beam has found
  const shown = new Set(order.slice(0, found))
  return (
    <View style={{ width: size, height: H, alignSelf: 'center' }}>
      <Svg width={size} height={H} style={{ position: 'absolute' }}>
        {[0.36, 0.68, 1].map((r) => (
          <Path
            key={r}
            d={`M${cx - RX * r} ${cy}A${RX * r} ${R * r} 0 1 0 ${cx + RX * r} ${cy}A${RX * r} ${R * r} 0 1 0 ${cx - RX * r} ${cy}`}
            stroke={C.ln2}
            fill="none"
          />
        ))}
        <Path d={`M${cx - RX} ${cy}L${cx + RX} ${cy}M${cx} ${cy - R}L${cx} ${cy + R}`} stroke={C.ln} strokeWidth={1} />
        <Circle cx={cx} cy={cy} r={3} fill={C.art.gecko} opacity={0.6} />
      </Svg>
      {!still && (
        <Animated.View
          pointerEvents="none"
          style={{ position: 'absolute', left: cx - S, top: cy - S, width: S * 2, height: S * 2, transform: [{ scaleY: R / RX }, { rotate: br }] }}
        >
          <Svg width={S * 2} height={S * 2}>
            {Array.from({ length: SL }, (_, k) => (
              <Path key={k} d={wedge(-TR + (TR * k) / SL, -TR + (TR * (k + 1)) / SL + 0.6)} fill={C.art.gecko} opacity={0.015 + (0.2 * (k + 1)) / SL} />
            ))}
            <Path d={`M${S} ${S}L${S * 2} ${S}`} stroke={C.art.gecko} strokeWidth={2} opacity={0.75} />
          </Svg>
        </Animated.View>
      )}
      {bs.map((b, i) => {
        const [x, y] = pos[i]
        const ring = b.p == null ? C.ln2 : oddsCol(b.p)
        // a ping each time the gecko reaches it
        const a0 = route.arrive[i] ?? 0
        const ping = g.interpolate({ inputRange: [0, Math.max(0, a0 - 0.001), a0, Math.min(1, a0 + 0.06), 1], outputRange: [0, 0, 1, 0, 0] })
        return shown.has(i) ? (
          <Pop key={b.m} style={{ position: 'absolute', left: x - 36, top: y - 17, width: 72, alignItems: 'center' }}>
            <Pressable onPress={() => onPick(b.m)} style={{ alignItems: 'center' }} hitSlop={6}>
              <View style={{ width: 34, height: 34 }}>
                <Animated.View
                  style={{
                    position: 'absolute',
                    left: -6,
                    top: -6,
                    width: 46,
                    height: 46,
                    borderRadius: 23,
                    borderWidth: 2,
                    borderColor: C.art.gecko,
                    opacity: ping,
                    transform: [{ scale: ping.interpolate({ inputRange: [0, 1], outputRange: [1.4, 1] }) }],
                  }}
                />
                <View style={{ width: 34, height: 34, borderRadius: 17, borderWidth: 2, borderColor: ring, overflow: 'hidden', backgroundColor: C.pn2, alignItems: 'center', justifyContent: 'center' }}>
                  <Logo uri={b.i} size={30} fallback={b.s} />
                </View>
              </View>
              <T w="b" size={10.5} numberOfLines={1} style={{ marginTop: 2, maxWidth: 72 }}>
                ${b.s.slice(0, 9)}
              </T>
              {b.p != null && (
                <T w="b" size={9.5} c={ring}>
                  {b.p > 0 && b.p < 1 ? '<1' : Math.round(b.p)}% a week
                </T>
              )}
            </Pressable>
          </Pop>
        ) : null
      })}
      <Animated.View
        pointerEvents="none"
        style={{ position: 'absolute', left: -15, top: -7.5, transform: [{ translateX: still ? cx : gx }, { translateY: still ? cy : gy }, { rotate: still ? '-90deg' : gr }] }}
      >
        {still ? <Rest w={30} /> : <Stride w={30} s={Animated.modulo(g.interpolate({ inputRange: route.ins, outputRange: route.ps }) as any, 1) as any} />}
      </Animated.View>
      <Dim size={10.5} style={{ position: 'absolute', bottom: 0, alignSelf: 'center' }}>
        {found < bs.length ? 'Scouting… ' + found + ' of ' + bs.length + ' found' : 'Newest ' + bs.length + ' launches · tap one'}
      </Dim>
    </View>
  )
}

// pops a child in: a small spring from 0.6 with a fade, once
export function Pop({ children, delay = 0, style }: { children: React.ReactNode; delay?: number; style?: any }) {
  const [v] = useState(() => new Animated.Value(still ? 1 : 0))
  useEffect(() => {
    if (still) return
    Animated.sequence([Animated.delay(delay), Animated.spring(v, { toValue: 1, friction: 6, tension: 90, useNativeDriver: true })]).start()
  }, [v, delay])
  return (
    <Animated.View style={[style, { opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]}>
      {children}
    </Animated.View>
  )
}

// the race: each launchpad's lane, the gecko running to its share still alive; the leader marked
export function Race({ rows }: { rows: { k: string; name: string; p: number; c: string }[] }) {
  const k = useTween(rows.length ? 1 : 0, 1000)
  const [w, setW] = useState(0)
  const mx = Math.max(1, ...rows.map((r) => r.p))
  return (
    <View style={{ gap: 12 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {rows.map((r, i) => {
        const lane = Math.max(0, w - 136),
          x = (lane * k * r.p) / mx,
          ph = k * strides((lane * r.p) / mx, 0.62)
        return (
          <View key={r.k} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <T w="s" size={12.5} style={{ width: 74 }} numberOfLines={1}>
              {r.name}
            </T>
            <View style={{ width: lane, height: 18 }}>
              <View style={{ position: 'absolute', left: 0, right: 0, top: 4, height: 10, borderRadius: 5, backgroundColor: C.pn3 }} />
              <View style={{ position: 'absolute', left: 0, width: x, top: 4, height: 10, borderRadius: 5, backgroundColor: r.c }} />
              <Svg width={36} height={18} style={{ position: 'absolute', left: Math.max(0, x - 22), top: 0 }}>
                {gecko(20, 9, 0, 0.62, ph)}
              </Svg>
            </View>
            <T w="b" size={13} c={i ? C.ink : C.art.gecko} style={{ width: 46, textAlign: 'right' }}>
              {(r.p * k).toFixed(1)}%
            </T>
          </View>
        )
      })}
    </View>
  )
}

// the scan: one bar a swap (its cost against the market the minute before), a beam crossing them; while the report
// is still being read the beam keeps sweeping, then it passes once and every bar it crosses takes its colour
export function ScanBars({ cost, working }: { cost: (number | null)[]; working: boolean }) {
  const [w, setW] = useState(0)
  const pass = useTween(working ? 0 : 1, working ? 1 : 1400)
  const [loop] = useState(() => new Animated.Value(0))
  useEffect(() => {
    if (!working || still) return
    const l = Animated.loop(Animated.timing(loop, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: true }))
    l.start()
    return () => l.stop()
  }, [working, loop])
  const H = 96,
    list = cost.slice(-36),
    n = Math.max(list.length, 12),
    bw = w ? w / n : 0
  const beamX = working ? loop.interpolate({ inputRange: [0, 1], outputRange: [0, Math.max(0, w - 3)] }) : pass * Math.max(0, w - 3)
  return (
    <View style={{ height: H + 22 }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: H, height: 1, backgroundColor: C.ln2 }} />
      {list.map((c, i) => {
        const h = c == null ? 6 : Math.min(H - 8, 8 + Math.abs(c) * 26),
          lit = !working && i / n < pass
        const col = c == null ? C.pn3 : c > 2 ? C.rd : c > 0.8 ? C.am : C.gn
        return (
          <View
            key={i}
            style={{ position: 'absolute', left: i * bw + 2, width: Math.max(2, bw - 4), top: H - h, height: h, borderRadius: 3, backgroundColor: lit ? col : C.pn3 }}
          />
        )
      })}
      <Animated.View style={{ position: 'absolute', top: 0, height: H, width: 3, backgroundColor: C.art.gecko, transform: [{ translateX: beamX as any }] }}>
        <View style={{ position: 'absolute', right: 3, width: 16, top: 0, bottom: 0, backgroundColor: C.art.gecko, opacity: 0.14 }} />
        <View style={{ position: 'absolute', left: -11, top: -13 }}>
          {working && !still ? (
            <Stride w={22} s={strideOf(loop, [0, 1], [0, Math.max(1, w - 3)], 22)} />
          ) : (
            <Svg width={22} height={11}>
              {gecko(11, 5.5, 0, 0.5, pass * strides(w - 3, 0.5))}
            </Svg>
          )}
        </View>
      </Animated.View>
      <Dim size={11} style={{ position: 'absolute', top: H + 6 }}>
        {working ? 'Reading its swaps…' : 'Oldest to newest · green under 0.8%, amber to 2%, red over'}
      </Dim>
    </View>
  )
}

export const grade = (pct: number | null | undefined) =>
  pct == null ? null : pct < 0.5 ? ['A', C.gn] : pct < 1 ? ['B', C.gn] : pct < 2 ? ['C', C.am] : pct < 4 ? ['D', C.am] : ['F', C.rd]

// known traders (KOLs and named wallets, from the bot's leaderboard), as cards to tap
type Known = [string, string, string | null, number | null, number | null]
export function KnownTraders({ on, onPick }: { on?: string | null; onPick: (w: string, name: string) => void }) {
  const q = useQuery({
    queryKey: ['known'],
    queryFn: () => req<{ k: Known[] }>('/leaderboard?part=known').then((r) => r.k || []),
    staleTime: 600000,
  })
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 8 }}>
      {(q.data || []).slice(0, 24).map(([w, n, x, pnl], i) => (
        <Pop key={w} delay={Math.min(i, 6) * 60}>
          <Pressable
            onPress={() => onPick(w, n)}
            style={({ pressed }) => ({
              width: 112,
              padding: 10,
              gap: 6,
              borderRadius: 16,
              backgroundColor: C.pn,
              borderWidth: on === w ? 2 : 1,
              borderColor: on === w ? C.art.gecko : C.ln2,
              transform: [{ scale: pressed ? 0.96 : 1 }],
            })}
          >
            <Face x={x} n={n} />
            <T w="b" size={13} numberOfLines={1}>
              {n}
            </T>
            {pnl != null && (
              <Dim size={11} numberOfLines={1}>
                P&L <T size={11} w="s" c={pnl >= 0 ? C.gn : C.rd}>{(pnl >= 0 ? '+' : '-') + usd(Math.abs(pnl))}</T>
              </Dim>
            )}
          </Pressable>
        </Pop>
      ))}
    </ScrollView>
  )
}

function Face({ x, n }: { x: string | null; n: string }) {
  const [bad, setBad] = useState(false)
  const hue = [...n].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 360
  return (
    <View
      style={{
        width: 38,
        height: 38,
        borderRadius: 19,
        overflow: 'hidden',
        backgroundColor: `hsl(${hue} 45% 32%)`,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {x && !bad ? (
        <Image source={{ uri: 'https://unavatar.io/x/' + encodeURIComponent(x) }} style={{ width: 38, height: 38 }} onError={() => setBad(true)} />
      ) : (
        <T w="b" size={16}>
          {n.slice(0, 1).toUpperCase()}
        </T>
      )}
    </View>
  )
}

// the road ahead: the gecko where the coin is now, then each of the study's next checkpoints, evenly spaced, coloured by
// the share of launches like it still alive there
export function LifeLine({ age, odds }: { age: number; odds: { d: number; p: number }[] }) {
  const [w, setW] = useState(0)
  const pts = odds.filter((o) => o.d > age).slice(0, 5)
  const n = pts.length
  const x = (i: number) => 22 + ((w - 50) * (i + 1)) / n // checkpoint i; the gecko sits at 22
  const fmtD = (d: number) => (d < 1 ? Math.round(d * 24) + 'h' : 'day ' + Math.round(d))
  const ageTx = age < 3 ? Math.max(1, Math.round(age * 24)) + 'h old' : 'day ' + Math.floor(age)
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: 64 }}>
      {w > 0 && n > 0 && (
        <>
          <View style={{ position: 'absolute', left: 22, width: x(n - 1) - 22, top: 22, height: 3, borderRadius: 2, backgroundColor: C.pn3 }} />
          {pts.map((o, i) => (
            <View key={o.d} style={{ position: 'absolute', left: x(i) - 28, width: 56, top: 17, alignItems: 'center' }}>
              <View style={{ width: 13, height: 13, borderRadius: 7, backgroundColor: C.pn, borderWidth: 3, borderColor: oddsCol(o.p) }} />
              <T w="b" size={11} c={oddsCol(o.p)} style={{ marginTop: 4 }}>
                {o.p < 1 && o.p > 0 ? '<1' : Math.round(o.p)}%
              </T>
              <Dim size={10}>{fmtD(o.d)}</Dim>
            </View>
          ))}
          <View style={{ position: 'absolute', left: 22 - 15, top: 9 }}>
            <Rest w={30} />
          </View>
          <View style={{ position: 'absolute', left: 22 - 28, width: 56, top: 37, alignItems: 'center' }}>
            <T w="b" size={11} c={C.art.gecko}>
              now
            </T>
            <Dim size={10}>{ageTx}</Dim>
          </View>
        </>
      )}
    </View>
  )
}
