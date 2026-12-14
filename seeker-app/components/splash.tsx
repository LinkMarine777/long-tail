// The loading screen, picking up from the phone's launch screen (the T7 letters alone, the same size and place).
// 1. The gecko (our own drawing, not CoinGecko's mascot) runs in from a random edge on a new curve every launch, its
//    tail streaming behind it, and lands on its spot in the logo in the middle (0.9 s).
// 2. The letters glide up into the header's place as the app shows through, and the gecko leaves the logo on its own
//    random curve, shrinking as it goes, and lands on its spot in the header's logo just after the letters.
// The header draws its own mark meanwhile: nothing while the letters fly, the letters alone once they land, the full
// mark once the gecko lands (useHeaderMark). Every move runs on the native driver (transforms and opacity only), so it
// stays smooth while the app loads behind it. A tap skips it; reduce motion shows the mark and fades.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Gecko, T7Mark } from '@/components/icons'
import { C, SKIN, SKINS } from '@/constants/theme'

// the launch screen's colour (app.json's splash backgroundColor: the skin's dark page)
const BG = SKINS[SKIN].dark.bg,
  MH = 54, // the mark's height in the middle of the screen
  MW = MH * (70 / 42),
  HH = 25, // the header's mark (components/header.tsx)
  HW = HH * (70 / 42),
  GW = 58,
  GH = GW / 2,
  N = 64, // points sampled along the curve
  DOTS = 30, // tail pieces streaming behind the gecko (close enough to read as one tapering line)
  LAG = 0.009

// what the header's mark shows: 0 nothing (the letters are flying), 1 the letters, 2 the full mark
type HM = 0 | 1 | 2
let hm: HM = 2
const subs = new Set<() => void>()
const setHM = (v: HM) => {
  hm = v
  subs.forEach((f) => f())
}
const sub = (f: () => void) => {
  subs.add(f)
  return () => {
    subs.delete(f)
  }
}
export const useHeaderMark = () => useSyncExternalStore(sub, () => hm)

type Pt = number[]
type Path = { ts: number[]; xs: number[]; ys: number[]; rs: string[] }
// a cubic curve sampled N times, with the gecko's heading along it (unwrapped, smoothed, level at both ends)
function curve(P0: Pt, P1: Pt, P2: Pt, P3: Pt, level0: boolean): Path {
  const bz = (t: number, i: number) =>
    (1 - t) ** 3 * P0[i] + 3 * (1 - t) ** 2 * t * P1[i] + 3 * (1 - t) * t * t * P2[i] + t ** 3 * P3[i]
  const ts = Array.from({ length: N + 1 }, (_, i) => i / N)
  let prev = 0
  const raw = ts.map((t) => {
    const t2 = Math.min(1, t + 0.02),
      t1 = Math.max(0, t2 - 0.04)
    const a = (Math.atan2(bz(t2, 1) - bz(t1, 1), bz(t2, 0) - bz(t1, 0)) * 180) / Math.PI
    let d = a - prev
    while (d > 180) d -= 360
    while (d < -180) d += 360
    prev = t === 0 ? a : prev + d
    return prev
  })
  if (level0) raw[0] = Math.round(raw[1] / 360) * 360
  raw[N] = Math.round(raw[N - 1] / 360) * 360
  const rs = raw.map((_, i) => {
    if (i === N || (level0 && i === 0)) return raw[i]
    let s = 0,
      n = 0
    for (let j = Math.max(0, i - 3); j <= Math.min(N, i + 3); j++) {
      s += raw[j]
      n++
    }
    return s / n
  })
  return { ts, xs: ts.map((t) => bz(t, 0)), ys: ts.map((t) => bz(t, 1)), rs: rs.map((v) => v + 'deg') }
}

// one run of the gecko along a path, with its streaming tail; s0 -> s1 its size from start to end
function Runner({ v, path, s0, s1, show, a, b }: { v: Animated.Value; path: Path; s0: number; s1: number; show: any; a: any; b: any }) {
  const at = (lag: number, arr: any[]) =>
    v.interpolate({ inputRange: path.ts.map((t) => t + lag), outputRange: arr, extrapolate: 'clamp' })
  // the tail shows only while it runs
  const moving = v.interpolate({ inputRange: [0, 0.001, 0.94, 1], outputRange: [0, 1, 1, 0] })
  const sc = v.interpolate({ inputRange: [0, 1], outputRange: [s0, s1] })
  return (
    <>
      {Array.from({ length: DOTS }, (_, i) => {
        const f = 1 - i / DOTS,
          s = 2 + 5 * f
        return (
          <Animated.View
            key={i}
            pointerEvents="none"
            style={{
              position: 'absolute',
              width: s,
              height: s,
              borderRadius: s / 2,
              left: -s / 2,
              top: -s / 2,
              backgroundColor: f > 0.5 ? C.art.gecko : C.art.tail,
              opacity: Animated.multiply(moving, 0.25 + 0.75 * f),
              transform: [
                { translateX: at((i + 1) * LAG, path.xs) },
                { translateY: at((i + 1) * LAG, path.ys) },
                { scale: Animated.multiply(sc, 1.4) },
              ],
            }}
          />
        )
      })}
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: -GW / 2,
          top: -GH / 2,
          width: GW,
          height: GH,
          opacity: show,
          transform: [{ translateX: at(0, path.xs) }, { translateY: at(0, path.ys) }, { rotate: at(0, path.rs) }, { scale: sc }],
        }}
      >
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: a }]}>
          <Gecko w={GW} pose="a" />
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: b }]}>
          <Gecko w={GW} pose="b" />
        </Animated.View>
      </Animated.View>
    </>
  )
}

export function Splash({ onDone }: { onDone: () => void }) {
  const { width: W, height: H } = useWindowDimensions()
  const ins = useSafeAreaInsets()
  const [run1] = useState(() => new Animated.Value(0))
  const [run2] = useState(() => new Animated.Value(0))
  const [step] = useState(() => new Animated.Value(0))
  const [land] = useState(() => new Animated.Value(0))
  const [fly] = useState(() => new Animated.Value(0))
  const [open, setOpen] = useState(false) // the app shows: taps go through to it

  // the mark starts in the middle and ends on the header's mark
  const mx = W / 2 - MW / 2,
    my = H / 2 - MH / 2
  const hx = 12 + 24 + 10 + HW / 2,
    hy = ins.top + 29
  // where each logo's own gecko sits (its tail is the dash under the 7), and its size there
  const k = MH / 42,
    kk = HH / 42
  const endC = [mx + (43 + 0.64 * 20) * k, my + (29.6 + 0.64 * 10) * k]
  const endH = [hx - HW / 2 + (43 + 0.64 * 20) * kk, hy - HH / 2 + (29.6 + 0.64 * 10) * kk]
  const gsC = (0.64 * 40 * k) / GW,
    gsH = (0.64 * 40 * kk) / GW
  const [rnd] = useState(() => Array.from({ length: 10 }, () => Math.random()))
  const [p1, p2] = useMemo(() => {
    // run 1: from the left, right or bottom edge to the logo in the middle, coming in level so the tail lies along the dash
    const r = rnd[0],
      side = Math.floor(rnd[1] * 3)
    const P0 = [
      [-50, H * (0.35 + 0.55 * r)],
      [W + 50, H * (0.35 + 0.55 * r)],
      [W * (0.1 + 0.8 * r), H + 50],
    ][side]
    const a = curve(
      P0,
      [W * (0.15 + 0.7 * rnd[2]), H * (0.3 + 0.45 * rnd[3])],
      [endC[0] - W * (0.18 + 0.12 * rnd[4]), endC[1]],
      endC,
      false,
    )
    // run 2: off the logo, a loop out to a random point, then into the header's logo, level again
    const b = curve(
      endC,
      [W * (0.25 + 0.6 * rnd[5]), H * (0.2 + 0.5 * rnd[6])],
      [endH[0] + W * (0.1 + 0.5 * rnd[7]), endH[1] + H * (0.06 + 0.1 * rnd[8])],
      endH,
      true,
    )
    return [a, b]
    // new curves each launch only
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    let live = true
    setHM(0)
    const legs = Animated.loop(Animated.timing(step, { toValue: 1, duration: 140, easing: Easing.linear, useNativeDriver: true }))
    const finish = () => {
      setHM(2)
      if (live) onDone()
    }
    AccessibilityInfo.isReduceMotionEnabled().then((still) => {
      if (!live) return
      if (still) {
        setHM(2)
        return Animated.timing(fly, { toValue: 1, duration: 300, useNativeDriver: true }).start(() => live && onDone())
      }
      legs.start()
      Animated.timing(run1, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }).start(() => {
        if (!live) return
        legs.stop()
        // a beat on the logo, then both leave for the header
        setTimeout(() => {
          if (!live) return
          legs.start()
          Animated.timing(fly, { toValue: 1, duration: 650, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start(() => {
            if (!live) return
            setHM(1) // the letters are home: the header takes over
            setOpen(true)
          })
          Animated.timing(run2, { toValue: 1, duration: 1000, delay: 80, easing: Easing.inOut(Easing.sin), useNativeDriver: true }).start(() => {
            legs.stop()
            if (!live) return
            setHM(2)
            Animated.timing(land, { toValue: 1, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(finish)
          })
        }, 220)
      })
    })
    return () => {
      live = false
      legs.stop()
      setHM(2)
    }
    // one run per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // the glide into the header: the letters' centre moves to the header mark's centre and shrinks to its size
  const dx = fly.interpolate({ inputRange: [0, 1], outputRange: [0, hx - W / 2] })
  const dy = fly.interpolate({ inputRange: [0, 1], outputRange: [0, hy - H / 2] })
  const sc = fly.interpolate({ inputRange: [0, 1], outputRange: [1, HH / MH] })
  const bg = fly.interpolate({ inputRange: [0, 0.2, 1], outputRange: [1, 1, 0] })
  const markOp = fly.interpolate({ inputRange: [0, 0.999, 1], outputRange: [1, 1, 0] })
  // run 1's gecko stays on the logo until run 2 picks it up; run 2's hands over to the header's gecko as it lands
  const show1 = run2.interpolate({ inputRange: [0, 0.001, 1], outputRange: [1, 0, 0] })
  const show2 = Animated.multiply(
    run2.interpolate({ inputRange: [0, 0.001, 1], outputRange: [0, 1, 1] }),
    land.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
  )
  const a = step.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [1, 1, 0, 0] })
  const b = step.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [0, 0, 1, 1] })

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 100 }]} pointerEvents={open ? 'none' : 'box-none'}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: BG, opacity: bg }]} pointerEvents="none" />
      <Pressable style={StyleSheet.absoluteFill} onPress={onDone} accessibilityLabel="Skip" disabled={open}>
        <Animated.View
          style={{
            position: 'absolute',
            left: mx,
            top: my,
            width: MW,
            height: MH,
            opacity: markOp,
            transform: [{ translateX: dx }, { translateY: dy }, { scale: sc }],
          }}
        >
          {/* the letters are on screen from the first frame: the phone's launch screen shows them at this size and place */}
          <T7Mark h={MH} gecko={false} />
        </Animated.View>
        <Runner v={run1} path={p1} s0={1} s1={gsC} show={show1} a={a} b={b} />
        <Runner v={run2} path={p2} s0={gsC} s1={gsH} show={show2} a={a} b={b} />
      </Pressable>
    </View>
  )
}
