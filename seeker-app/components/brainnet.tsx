// The brain firing, as terminal7.xyz/brain's: the T7 core in the middle, the eight signal families on a ring round it, the
// coins they fire on round the outside. Each event is a comet in its family's colour (buys green, sells red) running core ->
// family -> coin; the family pulses, the coin flashes, the path it took stays faintly lit for 30 s (the latest 6 coins only).
// Events come from the brain's feed; when nothing new is waiting it replays a recent one, dimmer. Still for reduced motion.
import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, Image, Pressable, View } from 'react-native'
import Svg, { Circle, Path, Text as SText } from 'react-native-svg'
import { C, F, famC } from '@/constants/theme'
import { T7Mark } from '@/components/icons'
import { Stride, strideOf } from '@/components/motion'
import { Dim, Row, T } from '@/components/ui'
import { assetsOf, BrainEv, brainFeed, FAM } from '@/utils/api'

const FK = Object.keys(FAM)
const NS = 12 // coin seats
const WARM = 30000,
  WARM_N = 6
const KC = (e: BrainEv) => (e.a === 'b' ? '#3ee08a' : e.a === 'x' ? '#ff5a62' : e.a === 'z' ? '#ffc23d' : famC(e.f))
type P = { x: number; y: number }
const qc = (a: P, b: P, bend: number): P => {
  const mx = (a.x + b.x) / 2,
    my = (a.y + b.y) / 2
  return { x: mx - (b.y - a.y) * bend, y: my + (b.x - a.x) * bend }
}
const qd = (a: P, b: P, bend: number) => {
  const c = qc(a, b, bend)
  return `M${a.x} ${a.y}Q${c.x} ${c.y} ${b.x} ${b.y}`
}
const qs = (a: P, b: P, bend: number, n: number) => {
  const c = qc(a, b, bend)
  return Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1)
    return {
      x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
      y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
    }
  })
}
let still = false
AccessibilityInfo.isReduceMotionEnabled()
  .then((v) => (still = v))
  .catch(() => {})

type Shot = { id: number; pts: P[]; c: string; dim: boolean }
function Comet({ s, done }: { s: Shot; done: (id: number) => void }) {
  const [v] = useState(() => new Animated.Value(0))
  // the walk runs once per shot; a redraw of the brain never restarts it (a restart would end it early)
  const doneR = useRef(done)
  useEffect(() => {
    doneR.current = done
  }, [done])
  useEffect(() => {
    const a = Animated.timing(v, {
      toValue: 1,
      duration: 1500,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: true,
    })
    a.start(({ finished }) => finished && doneR.current(s.id))
    return () => a.stop()
  }, [v, s.id])
  const inR = s.pts.map((_, i) => i / (s.pts.length - 1))
  // the heading at each point, kept continuous
  const ang = useMemo(() => {
    const out: string[] = []
    let prev = 0
    for (let i = 0; i < s.pts.length; i++) {
      const a = s.pts[Math.max(0, i - 1)],
        b = s.pts[Math.min(s.pts.length - 1, i + 1)]
      let d = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
      while (d - prev > 180) d -= 360
      while (d - prev < -180) d += 360
      prev = d
      out.push(d + 'deg')
    }
    return out
  }, [s.pts])
  const legs = useMemo(() => {
    const d = [0]
    for (let i = 1; i < s.pts.length; i++)
      d.push(d[i - 1] + Math.hypot(s.pts[i].x - s.pts[i - 1].x, s.pts[i].y - s.pts[i - 1].y))
    return strideOf(v, inR, d, 30)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v, s.pts])
  const at = (lag: number, k: 'x' | 'y') =>
    v.interpolate({ inputRange: inR.map((t) => t + lag), outputRange: s.pts.map((p) => p[k]), extrapolate: 'clamp' })
  return (
    <>
      {/* the trail behind the gecko, in the signal's colour */}
      {Array.from({ length: 6 }, (_, j) => {
        const i = j + 1,
          f = 1 - i / 7,
          r = (1.5 + 2.5 * f) * (s.dim ? 0.8 : 1)
        return (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: -r,
              top: -r,
              width: r * 2,
              height: r * 2,
              borderRadius: r,
              backgroundColor: s.c,
              opacity: v.interpolate({
                inputRange: [0, 0.03, 0.95, 1],
                outputRange: [0, (s.dim ? 0.5 : 1) * (0.2 + 0.8 * f), (s.dim ? 0.5 : 1) * (0.2 + 0.8 * f), 0],
              }),
              transform: [{ translateX: at(0.03 + i * 0.022, 'x') }, { translateY: at(0.03 + i * 0.022, 'y') }],
            }}
          />
        )
      })}
      {
        // the gecko walks the path, nose first
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: -15,
            top: -7.5,
            opacity: v.interpolate({
              inputRange: [0, 0.03, 0.95, 1],
              outputRange: [0, s.dim ? 0.55 : 1, s.dim ? 0.55 : 1, 0],
            }),
            transform: [
              { translateX: at(0, 'x') },
              { translateY: at(0, 'y') },
              { rotate: v.interpolate({ inputRange: inR, outputRange: ang }) },
            ],
          }}
        >
          <Stride w={30} s={legs} />
        </Animated.View>
      }
    </>
  )
}

// a node lighting up: a ring that grows and fades
function Ping({ p, c, r }: { p: P; c: string; r: number }) {
  const [v] = useState(() => new Animated.Value(0))
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 700, easing: Easing.out(Easing.quad), useNativeDriver: true }).start()
  }, [v])
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: p.x - r,
        top: p.y - r,
        width: r * 2,
        height: r * 2,
        borderRadius: r,
        borderWidth: 2,
        borderColor: c,
        opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 2.4] }) }],
      }}
    />
  )
}

export function BrainNet({ w }: { w: number }) {
  const h = Math.round(w * 0.92)
  const feed = useQuery({ queryKey: ['bfeed'], queryFn: brainFeed, refetchInterval: 20000 })
  const cx = w / 2,
    cy = h / 2
  const r1 = w * 0.22,
    r2x = w * 0.42,
    r2y = h * 0.43
  const fam = useMemo(
    () =>
      Object.fromEntries(
        FK.map((k, i) => {
          const a = -Math.PI / 2 + (i * 2 * Math.PI) / FK.length
          return [k, { x: cx + r1 * Math.cos(a), y: cy + r1 * Math.sin(a) }]
        }),
      ) as Record<string, P>,
    [cx, cy, r1],
  )
  const seatP = (i: number): P => {
    const a = -Math.PI / 2 + ((i + 0.5) * 2 * Math.PI) / NS
    return { x: cx + r2x * Math.cos(a), y: cy + r2y * Math.sin(a) }
  }
  const core = { x: cx, y: cy }
  // the coins on their seats, the most recent kept; their logos from Jupiter
  const [seats, setSeats] = useState<(string | null)[]>(() => Array(NS).fill(null))
  const seatsR = useRef<(string | null)[]>(Array(NS).fill(null))
  const [warm, setWarm] = useState<Record<string, number>>({})
  const [shots, setShots] = useState<Shot[]>([])
  const [pings, setPings] = useState<{ id: number; p: P; c: string; r: number }[]>([])
  const [glow, setGlow] = useState(C.art.accent)
  // the glow fades with time: redrawn every 2 s
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 2000)
    return () => clearInterval(t)
  }, [])
  const [cnt, setCnt] = useState({ s: 0, b: 0, x: 0 })
  const seen = useRef<Set<string>>(new Set())
  const q = useRef<(BrainEv & { r?: 1 })[]>([])
  const used = useRef<Record<string, number>>({})
  const sid = useRef(0)
  const ev = useMemo(() => feed.data?.ev || [], [feed.data])
  const sym = useMemo(() => Object.fromEntries(ev.map((e) => [e.m, e.s])) as Record<string, string>, [ev])
  const mints = seats.filter(Boolean) as string[]
  const logos = useQuery({
    queryKey: ['bnLogos', [...mints].sort().join(',')],
    queryFn: () => assetsOf(mints),
    enabled: mints.length > 0,
    // keep the logos already shown while a new coin's are read (they blinked to letters)
    placeholderData: (prev) => prev,
    staleTime: 600000,
  })
  const icon = (m: string) => logos.data?.find((a) => a.id === m)?.icon

  // new events join the queue; on first load the latest coins take their seats lit, nothing played back
  useEffect(() => {
    if (!ev.length) return
    const fresh = ev.filter((e) => !seen.current.has(e.i))
    const first = seen.current.size === 0
    fresh.forEach((e) => seen.current.add(e.i))
    if (first) {
      const l: string[] = []
      for (let i = ev.length - 1; i >= 0 && l.length < NS; i--) if (!l.includes(ev[i].m)) l.push(ev[i].m)
      const now = Date.now()
      l.forEach((m, i) => (used.current[m] = now - i))
      const s0 = Array.from({ length: NS }, (_, i) => l[i] || null)
      seatsR.current = s0
      setSeats(s0)
      const wm: Record<string, number> = {}
      ev.slice(-WARM_N).forEach((e) => {
        wm['core|' + e.f] = now
        wm[e.f + '|' + e.m] = now
      })
      setWarm(wm)
      return
    }
    q.current.push(...fresh)
  }, [ev])

  // deal the queue out evenly until the next read (20 s); with nothing waiting, replay a recent event now and then
  useEffect(() => {
    if (still) return
    let quiet = 0
    const fire = () => {
      let e = q.current.shift() as (BrainEv & { r?: 1 }) | undefined
      if (!e) {
        quiet++
        if (quiet < 2 || !ev.length) return
        quiet = 0
        e = { ...ev[Math.max(0, ev.length - 1 - Math.floor(Math.random() * Math.min(30, ev.length)))], r: 1 }
      } else quiet = 0
      const ex = e
      if (!FAM[ex.f]) return
      // its seat: the one it has, else an empty one, else the coin quiet longest
      const cur = seatsR.current
      let si = cur.indexOf(ex.m)
      if (si < 0) {
        si = cur.indexOf(null)
        if (si < 0) {
          let bt = Infinity
          si = 0
          cur.forEach((m, i) => {
            const t = used.current[m || ''] ?? 0
            if (t < bt) {
              bt = t
              si = i
            }
          })
        }
        const n = cur.slice()
        n[si] = ex.m
        seatsR.current = n
        setSeats(n)
      }
      used.current[ex.m] = Date.now()
      setTimeout(() => {
        if (si < 0) return
        const c = KC(ex),
          fp = fam[ex.f],
          sp = seatP(si)
        const pts = [...qs(core, fp, 0.18, 12), ...qs(fp, sp, -0.16, 14).slice(1)]
        const id = ++sid.current
        setShots((l) => [...l.slice(-11), { id, pts, c, dim: !!ex.r }])
        setGlow(c)
        setTimeout(() => setPings((l) => [...l.slice(-6), { id: id * 2, p: fp, c, r: 12 }]), 480)
        setTimeout(() => {
          setPings((l) => [...l.slice(-6), { id: id * 2 + 1, p: sp, c, r: 16 }])
          const now = Date.now()
          setWarm((wm) => {
            const n: Record<string, number> = {}
            for (const [k, t] of Object.entries(wm)) if (now - t < WARM) n[k] = t
            n['core|' + ex.f] = now
            n[ex.f + '|' + ex.m] = now
            // only the latest WARM_N coins keep their glow
            const coins = Object.entries(n)
              .filter(([k]) => !k.startsWith('core|'))
              .sort((a, b) => b[1] - a[1])
            coins.slice(WARM_N).forEach(([k]) => delete n[k])
            return n
          })
          if (!ex.r)
            setCnt((c0) => ({
              ...c0,
              [ex.a === 'b' ? 'b' : ex.a === 'x' ? 'x' : 's']: c0[ex.a === 'b' ? 'b' : ex.a === 'x' ? 'x' : 's'] + 1,
            }))
        }, 1050)
      }, 0)
    }
    // a busy brain sends a pack of geckos at once: up to 3 a beat while signals wait, one a beat when few are waiting
    const beat = () => {
      const n = Math.min(3, Math.max(1, Math.ceil(q.current.length / 6)))
      for (let k = 0; k < n; k++) setTimeout(fire, k * 160)
    }
    const t = setInterval(beat, 500)
    return () => clearInterval(t)
    // the seats' positions only change with the size
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ev, w])

  const lit = (k: string) => (warm[k] ? Math.max(0, 1 - (now - warm[k]) / WARM) : 0)
  return (
    <View style={{ gap: 8 }}>
      <View style={{ width: w, height: h }}>
        <Svg width={w} height={h}>
          {FK.map((k) => (
            <Path
              key={k}
              d={qd(core, fam[k], 0.18)}
              stroke={famC(k)}
              strokeOpacity={0.12 + 0.6 * lit('core|' + k)}
              strokeWidth={1.4 + lit('core|' + k)}
              fill="none"
            />
          ))}
          {seats.map((m, i) =>
            m
              ? FK.filter((k) => warm[k + '|' + m]).map((k) => (
                  <Path
                    key={k + i}
                    d={qd(fam[k], seatP(i), -0.16)}
                    stroke={famC(k)}
                    strokeOpacity={0.15 + 0.6 * lit(k + '|' + m)}
                    strokeWidth={1.3}
                    fill="none"
                  />
                ))
              : null,
          )}
          {seats.map((m, i) => {
            const p = seatP(i)
            return m ? null : <Circle key={'e' + i} cx={p.x} cy={p.y} r={3} fill={C.pn3} />
          })}
          {FK.map((k) => {
            const p = fam[k]
            return <Circle key={'n' + k} cx={p.x} cy={p.y} r={7} fill={C.pn} stroke={famC(k)} strokeWidth={2} />
          })}
          {FK.map((k) => {
            const p = fam[k],
              up = p.y < cy - 2
            return (
              <SText
                key={'l' + k}
                x={p.x}
                y={up ? p.y - 13 : p.y + 20}
                fill={famC(k)}
                fontSize={Math.max(9, w * 0.026)}
                fontFamily={F.b}
                textAnchor="middle"
              >
                {FAM[k].toUpperCase()}
              </SText>
            )
          })}
        </Svg>
        {/* the core breathing in the last event's colour */}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: cx - 34,
            top: cy - 34,
            width: 68,
            height: 68,
            borderRadius: 34,
            backgroundColor: glow + '22',
            borderWidth: 1.5,
            borderColor: glow + '88',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <T7Mark h={20} gecko />
        </View>
        {seats.map((m, i) => {
          if (!m) return null
          const p = seatP(i),
            L = 30,
            g = lit(Object.keys(warm).find((k) => k.endsWith('|' + m)) || '')
          return (
            <Pressable
              key={'c' + i}
              onPress={() => router.navigate({ pathname: '/', params: { m } })}
              style={{ position: 'absolute', left: p.x - L / 2, top: p.y - L / 2, width: L, alignItems: 'center' }}
            >
              <View
                style={{
                  width: L,
                  height: L,
                  borderRadius: L / 2,
                  borderWidth: 1.5,
                  borderColor: g ? C.ac2 : C.ln2,
                  backgroundColor: C.pn3,
                  overflow: 'hidden',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {icon(m) ? (
                  <Image source={{ uri: icon(m) }} style={{ width: L - 3, height: L - 3, borderRadius: L / 2 }} />
                ) : (
                  <T w="b" size={10} c={C.dim}>
                    {(sym[m] || '?').slice(0, 2)}
                  </T>
                )}
              </View>
              <T
                w="b"
                size={(sym[m] || '').length > 8 ? 7.5 : (sym[m] || '').length > 6 ? 8.5 : 9.5}
                c={g ? C.ink : C.dim}
                numberOfLines={1}
                style={{ position: 'absolute', top: L + 2, left: (L - 76) / 2, width: 76, maxWidth: 76, textAlign: 'center' }}
              >
                ${sym[m] || ''}
              </T>
            </Pressable>
          )
        })}
        {pings.map((p) => (
          <Ping key={p.id} p={p.p} c={p.c} r={p.r} />
        ))}
        {shots.map((s) => (
          <Comet key={s.id} s={s} done={(id) => setShots((l) => l.filter((x) => x.id !== id))} />
        ))}
      </View>
      <Row gap={16} style={{ justifyContent: 'center' }}>
        {(
          [
            ['s', 'Signals', C.ac2],
            ['b', 'Paper buys', '#3ee08a'],
            ['x', 'Paper sells', '#ff5a62'],
          ] as const
        ).map(([k, n, c]) => (
          <View key={k} style={{ alignItems: 'center' }}>
            <T w="b" size={17} c={c}>
              {cnt[k]}
            </T>
            <Dim size={10.5}>{n.toUpperCase()}</Dim>
          </View>
        ))}
      </Row>
    </View>
  )
}
