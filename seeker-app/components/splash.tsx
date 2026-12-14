// The loading screen, picking up from the phone's launch screen (the T7 letters alone, the same size and place).
// 1. The letters glide up into the header's place (0.6 s) as the app shows through.
// 2. Then the gecko (our own drawing, not CoinGecko's mascot) runs in on its own, from a random edge on a new curve
//    every launch, its tail streaming behind it, shrinking as it goes until it lands on the header's mark (1.1 s).
// The header draws its own mark meanwhile: nothing while the letters fly, the letters alone once they land, the full
// mark once the gecko lands (useHeaderMark). Every move runs on the native driver (transforms and opacity only), so it
// stays smooth while the app loads behind it. A tap skips it; reduce motion shows the mark and fades.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Gecko, T7Mark } from '@/components/icons'

const BG = '#060d09',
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

export function Splash({ onDone }: { onDone: () => void }) {
  const { width: W, height: H } = useWindowDimensions()
  const ins = useSafeAreaInsets()
  const [run] = useState(() => new Animated.Value(0))
  const [step] = useState(() => new Animated.Value(0))
  const [land] = useState(() => new Animated.Value(0))
  const [fly] = useState(() => new Animated.Value(0))
  const [open, setOpen] = useState(false) // the app shows: taps go through to it

  // the mark starts in the middle and ends on the header's mark
  const mx = W / 2 - MW / 2,
    my = H / 2 - MH / 2
  const hx = 12 + 24 + 10 + HW / 2,
    hy = ins.top + 29
  // the gecko lands where the header mark's own gecko sits (its tail is the dash under the 7)
  const kk = HH / 42
  const end = [hx - HW / 2 + (43 + 0.64 * 20) * kk, hy - HH / 2 + (29.6 + 0.64 * 10) * kk]
  const gs = (0.64 * 40 * kk) / GW // the runner's size when it lands
  const [rnd] = useState(() => Array.from({ length: 6 }, () => Math.random()))
  const path = useMemo(() => {
    const r = rnd[0],
      side = Math.floor(rnd[1] * 3) // the left, right or bottom edge (the top is where it lands)
    const P0 = [
      [-50, H * (0.35 + 0.55 * r)],
      [W + 50, H * (0.35 + 0.55 * r)],
      [W * (0.1 + 0.8 * r), H + 50],
    ][side]
    const P3 = end
    // the last stretch comes in level, heading right, so the tail lies along the dash as it arrives
    const P2 = [P3[0] - W * (0.18 + 0.12 * rnd[4]), P3[1] + H * 0.02 * rnd[5]]
    const P1 = [W * (0.15 + 0.7 * rnd[2]), H * (0.3 + 0.45 * rnd[3])]
    const bz = (t: number, i: number) =>
      (1 - t) ** 3 * P0[i] + 3 * (1 - t) ** 2 * t * P1[i] + 3 * (1 - t) * t * t * P2[i] + t ** 3 * P3[i]
    const ts = Array.from({ length: N + 1 }, (_, i) => i / N)
    const xs = ts.map((t) => bz(t, 0)),
      ys = ts.map((t) => bz(t, 1))
    // the heading from the curve's direction, unwrapped, then smoothed so the body turns rather than snaps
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
    raw[N] = 0
    const rs = raw.map((_, i) => {
      let s = 0,
        n = 0
      for (let j = Math.max(0, i - 3); j <= Math.min(N, i + 3); j++) {
        s += raw[j]
        n++
      }
      return i === N ? 0 : s / n
    })
    return { ts, xs, ys, rs: rs.map((v) => v + 'deg') }
    // a new curve each launch only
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
      Animated.timing(fly, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start(() => {
        if (!live) return
        setHM(1) // the letters are home: the header takes over, the gecko sets off
        setOpen(true)
        legs.start()
        Animated.timing(run, { toValue: 1, duration: 1100, easing: Easing.inOut(Easing.sin), useNativeDriver: true }).start(() => {
          legs.stop()
          if (!live) return
          setHM(2)
          Animated.timing(land, { toValue: 1, duration: 220, easing: Easing.out(Easing.quad), useNativeDriver: true }).start(finish)
        })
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

  const at = (lag: number, arr: any[]) =>
    run.interpolate({ inputRange: path.ts.map((t) => t + lag), outputRange: arr, extrapolate: 'clamp' })
  // the glide into the header: the mark's centre moves to the header mark's centre and shrinks to its size
  const dx = fly.interpolate({ inputRange: [0, 1], outputRange: [0, hx - W / 2] })
  const dy = fly.interpolate({ inputRange: [0, 1], outputRange: [0, hy - H / 2] })
  const sc = fly.interpolate({ inputRange: [0, 1], outputRange: [1, HH / MH] })
  const bg = fly.interpolate({ inputRange: [0, 0.2, 1], outputRange: [1, 1, 0] })
  const markOp = fly.interpolate({ inputRange: [0, 0.999, 1], outputRange: [1, 1, 0] })
  // the runner shows only once the letters are home, and hands over to the header's gecko as it lands
  const runner = Animated.multiply(
    run.interpolate({ inputRange: [0, 0.001, 1], outputRange: [0, 1, 1] }),
    land.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })
  )
  const a = step.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [1, 1, 0, 0] })
  const b = step.interpolate({ inputRange: [0, 0.5, 0.501, 1], outputRange: [0, 0, 1, 1] })

  return (
    <View style={[StyleSheet.absoluteFill, { zIndex: 100 }]} pointerEvents={open ? 'none' : 'box-none'}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: BG, opacity: bg }]} pointerEvents="none" />
      <Pressable style={StyleSheet.absoluteFill} onPress={onDone} accessibilityLabel="Skip" disabled={open}>
        {/* the tail streaming behind: pieces that follow the same curve a little later, thin and yellow at the tip */}
        {Array.from({ length: DOTS }, (_, i) => {
          const f = 1 - i / DOTS,
            s = 2 + 5 * f
          return (
            <Animated.View
              key={i}
              style={{
                position: 'absolute',
                width: s,
                height: s,
                borderRadius: s / 2,
                left: -s / 2,
                top: -s / 2,
                backgroundColor: f > 0.5 ? '#4bcc00' : '#f9d84a',
                opacity: Animated.multiply(runner, 0.25 + 0.75 * f),
                transform: [
                  { translateX: at((i + 1) * LAG, path.xs) },
                  { translateY: at((i + 1) * LAG, path.ys) },
                  { scale: run.interpolate({ inputRange: [0, 1], outputRange: [1, Math.max(0.4, gs * 1.6)] }) },
                ],
              }}
            />
          )
        })}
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
        <Animated.View
          style={{
            position: 'absolute',
            left: -GW / 2,
            top: -GH / 2,
            width: GW,
            height: GH,
            opacity: runner,
            transform: [
              { translateX: at(0, path.xs) },
              { translateY: at(0, path.ys) },
              { rotate: at(0, path.rs) },
              // shrinks the whole way, a little faster near the end, to the header gecko's size
              { scale: run.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.55 + 0.45 * gs, gs] }) },
            ],
          }}
        >
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: a }]}>
            <Gecko w={GW} pose="a" />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: b }]}>
            <Gecko w={GW} pose="b" />
          </Animated.View>
        </Animated.View>
      </Pressable>
    </View>
  )
}
