// The Degen Emulator's top on a phone: ☰, the T7 mark (with its live dot), Search, the brain's blue button and the wallet,
// then the coins sliding by (the list picked in the coin panel), each one opening in the terminal.
import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { Animated, Easing, PanResponder, Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { C } from '@/constants/theme'
import { BrainMark, Ic, T7Mark } from '@/components/icons'
import { useHeaderMark } from '@/components/splash'
import { Logo, Row, T, upDn } from '@/components/ui'
import { useSession } from '@/features/session'
import { Asset, liveAge, trending } from '@/utils/api'
import { pct, px } from '@/utils/fmt'

export function Header({
  onMenu,
  onSearch,
  onBrain,
  onWallet,
  onBack,
  onHome,
}: {
  onMenu?: () => void
  onSearch: () => void
  onBrain: () => void
  onWallet: () => void
  onBack?: () => void
  onHome?: () => void
}) {
  const ins = useSafeAreaInsets()
  const mark = useHeaderMark()
  const { session } = useSession()
  const round = (bg: string, ch: React.ReactNode, on: () => void, label: string) => (
    <Pressable
      onPress={on}
      accessibilityLabel={label}
      style={({ pressed }) => ({
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: bg,
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ scale: pressed ? 0.93 : 1 }],
      })}
    >
      {ch}
    </Pressable>
  )
  return (
    <View style={{ paddingTop: ins.top, backgroundColor: C.bg, borderBottomWidth: 1, borderBottomColor: C.ln }}>
      <Row gap={10} style={{ paddingHorizontal: 12, height: 58 }}>
        {onBack ? (
          <Pressable onPress={onBack} hitSlop={10} accessibilityLabel="Back">
            <Ic n="back" size={24} c={C.txt2} />
          </Pressable>
        ) : (
          <Pressable onPress={onMenu} hitSlop={10} accessibilityLabel="Menu">
            <Ic n="menu" size={24} c={C.txt2} />
          </Pressable>
        )}
        <Pressable onPress={onHome} disabled={!onHome} accessibilityLabel="Terminal" style={{ marginRight: 11 }}>
          {mark ? <T7Mark h={25} dark={C.dark} gecko={mark === 2} /> : <View style={{ width: 25 * (70 / 42), height: 25 }} />}
          <LiveDot />
        </Pressable>
        <Pressable
          onPress={onSearch}
          style={{
            flex: 1,
            height: 40,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: C.ln2,
            backgroundColor: C.inp,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingHorizontal: 12,
          }}
        >
          <Ic n="search" size={17} c={C.dim} />
          <T size={15} c={C.dim}>
            Search
          </T>
        </Pressable>
        {round(C.pn2, <BrainMark size={24} />, onBrain, 'Ask the brain')}
        {round(session ? C.ac : C.pn2, <Ic n="wallet" size={19} c={session ? C.onAc : C.ac2} />, onWallet, 'Wallet')}
      </Row>
    </View>
  )
}

// the coins sliding by, at the site's ticker speed (30 px a second)
export function Ticker({ list, onPick }: { list?: Asset[]; onPick: (m: string) => void }) {
  const fallback = useQuery({ queryKey: ['trend', 'stonkfun'], queryFn: () => trending('stonkfun'), enabled: !list })
  const items = (list || fallback.data || []).slice(0, 20)
  const [w, setW] = useState(0)
  // (12-14, owner: "the scrolling menu bar is not smooth") the slide runs on the native driver, off the JS thread, like the
  // site's Web Animation (watch.js): 30 px a second, a finger pauses it (and drags it), it carries on 2.5 s after letting go
  const [x] = useState(() => new Animated.Value(0))
  const cur = useRef(0),
    resume = useRef<any>(null),
    drag0 = useRef(0)
  const run = useRef<() => void>(() => {})
  useEffect(() => {
    if (!w) return
    run.current = () => {
      const from = ((cur.current % w) - w) % w // in (-w, 0]
      x.setValue(from)
      Animated.timing(x, { toValue: -w, duration: ((w + from) / 30) * 1000, easing: Easing.linear, useNativeDriver: true }).start(({ finished }) => {
        if (finished) {
          cur.current = 0
          run.current()
        }
      })
    }
    run.current()
    return () => x.stopAnimation()
  }, [w, x])
  const hold = () => {
    clearTimeout(resume.current)
    x.stopAnimation((v) => (cur.current = v))
  }
  const later = () => {
    clearTimeout(resume.current)
    resume.current = setTimeout(() => run.current(), 2500)
  }
  const wRef = useRef(0)
  // (the handlers only read the refs when a finger moves, never during render)
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 6 && Math.abs(g.dx) > Math.abs(g.dy),
      onPanResponderGrant: () => {
        hold()
        drag0.current = cur.current
      },
      onPanResponderMove: (_, g) => {
        cur.current = drag0.current + g.dx
        const W = wRef.current
        x.setValue(W ? ((cur.current % W) - W) % W : cur.current)
      },
      onPanResponderRelease: () => later(),
      onPanResponderTerminate: () => later(),
    }),
  )
  useEffect(() => {
    wRef.current = w
  }, [w])
  if (!items.length) return <View style={{ height: 40, borderBottomWidth: 1, borderBottomColor: C.ln }} />
  const row = (k: string) => (
    <View style={{ flexDirection: 'row' }} onLayout={k === 'a' ? (e) => setW(e.nativeEvent.layout.width) : undefined}>
      {items.map((a) => {
        const ch = a.stats24h?.priceChange
        return (
          <Pressable
            key={k + a.id}
            onPress={() => onPick(a.id)}
            accessibilityRole="button"
            accessibilityLabel={'Open $' + a.symbol}
            hitSlop={{ top: 6, bottom: 6 }}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 12, height: 40, opacity: pressed ? 0.6 : 1 })}
          >
            <Logo uri={a.icon} size={20} />
            <T w="b" size={13.5}>
              ${a.symbol}
            </T>
            <T w="m" size={13.5} c={C.txt2}>
              {px(a.usdPrice)}
            </T>
            <T w="s" size={13} c={upDn(ch)}>
              {pct(ch)}
            </T>
          </Pressable>
        )
      })}
    </View>
  )
  return (
    <View style={{ height: 40, borderBottomWidth: 1, borderBottomColor: C.ln, backgroundColor: C.bg }}>
      <View
        style={{ flex: 1, overflow: 'hidden' }}
        onTouchStart={hold}
        onTouchEnd={later}
        onTouchCancel={later}
        {...pan.panHandlers}
      >
        {/* the row is as wide as both copies: on Android a tap on a child outside its parent's box is ignored */}
        <Animated.View style={{ flexDirection: 'row', position: 'absolute', left: 0, top: 0, bottom: 0, width: w ? w * 2 : undefined, transform: [{ translateX: x }] }}>
          {row('a')}
          {row('b')}
        </Animated.View>
      </View>
    </View>
  )
}

// the live dot, as the site's (terminal/hdralert.js): 8px on the logo's top right corner, blinking every 1.4 s while data is coming
// in, amber once nothing has answered for 3 minutes
function LiveDot() {
  const [o] = useState(() => new Animated.Value(1))
  const [ok, setOk] = useState(true)
  useEffect(() => {
    const t = setInterval(() => setOk(liveAge() < 180000), 5000)
    const a = Animated.loop(
      Animated.sequence([
        Animated.timing(o, { toValue: 0.2, duration: 700, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(o, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    )
    a.start()
    return () => {
      clearInterval(t)
      a.stop()
    }
  }, [o])
  return (
    <Animated.View
      accessibilityLabel={ok ? 'Live data' : 'Data delayed'}
      style={{
        position: 'absolute',
        right: -11,
        top: -2,
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: ok ? '#22c55e' : '#ffd23f',
        opacity: o,
      }}
    />
  )
}
