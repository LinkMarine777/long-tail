// The intro (12-14, owner: "I like the idea for the intro"; "sign in to claim the theme/layout"): five cards on first launch,
// swiped or tapped through: paper trading, CoinGecko grading, the leverage tools, the four Long Tail tools, then connect the
// wallet to claim the gecko theme (the server records the wallet: the site can offer the same skin). The menu opens it again.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { ReactNode, useRef, useState } from 'react'
import { Modal, NativeScrollEvent, NativeSyntheticEvent, Pressable, ScrollView, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { C } from '@/constants/theme'
import { Gecko, Ic, LT_TOOLS, LTLogo, T7Mark } from '@/components/icons'
import { Btn, Dim, Err, Row, T } from '@/components/ui'
import { useSession } from '@/features/session'

export const INTRO_KEY = 't7intro1'
// the menu's How it works opens it again (the root layout listens)
let opener: null | (() => void) = null
export const onOpenIntro = (f: null | (() => void)) => {
  opener = f
}
export const openIntro = () => opener?.()
export const introSeen = async () => !!(await AsyncStorage.getItem(INTRO_KEY).catch(() => '1'))

function Card({ art, title, body, children }: { art: ReactNode; title: string; body: string; children?: ReactNode }) {
  return (
    <View style={{ flex: 1, paddingHorizontal: 26, justifyContent: 'center', gap: 16 }}>
      <View style={{ alignItems: 'center', justifyContent: 'center', minHeight: 150 }}>{art}</View>
      <T w="b" size={26} style={{ textAlign: 'center' }}>
        {title}
      </T>
      <Dim size={15.5} style={{ textAlign: 'center', lineHeight: 22 }}>
        {body}
      </Dim>
      {children}
    </View>
  )
}

const tile = (child: ReactNode, key?: string) => (
  <View
    key={key}
    style={{
      width: 64,
      height: 64,
      borderRadius: 18,
      backgroundColor: C.pn,
      borderWidth: 1,
      borderColor: C.ln2,
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    {child}
  </View>
)

export function Intro({ open, done }: { open: boolean; done: () => void }) {
  const { width: W } = useWindowDimensions()
  const ins = useSafeAreaInsets()
  const sv = useRef<any>(null)
  const [i, setI] = useState(0)
  const { session, signIn } = useSession()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<unknown>(null)
  const finish = () => {
    void AsyncStorage.setItem(INTRO_KEY, '1')
    setI(0)
    done()
  }
  const go = (n: number) => sv.current?.scrollTo({ x: n * W, animated: true })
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
  const cards = [
    <Card
      key="a"
      art={<T7Mark h={64} dark={C.dark} />}
      title="Paper trade any Solana coin"
      body="Your paper wallet starts with 100 SOL. Every buy and sell is a real Jupiter quote at that moment. Nothing is ever sent on chain."
    />,
    <Card
      key="b"
      art={tile(<LTLogo k="swapx" size={40} />)}
      title="Every fill graded by CoinGecko"
      body="Each paper trade is checked against CoinGecko's price at the same minute, so you see what the swap really cost you."
    />,
    <Card
      key="c"
      art={
        <Row gap={12}>
          {tile(<Ic n="heat" size={30} c={C.ac2} />)}
          {tile(<Ic n="candle" size={30} c={C.ac2} />)}
        </Row>
      }
      title="Leverage, ranges and bots"
      body="Long or short up to 50x, liquidity ranges and grids, or let a strategy bot trade for you. The chart shows where leverage would be liquidated."
    />,
    <Card
      key="d"
      art={<Row gap={10}>{LT_TOOLS.map(([k]) => tile(<LTLogo k={k} size={38} />, k))}</Row>}
      title="Four Long Tail tools"
      body={LT_TOOLS.map(([, n, d]) => n + ': ' + d.charAt(0).toLowerCase() + d.slice(1) + '.').join('\n')}
    />,
    <Card
      key="e"
      art={<Gecko w={150} />}
      title={session ? 'Gecko theme claimed' : 'Claim the gecko theme'}
      body={
        session
          ? 'Your wallet is connected and the gecko theme is yours, here and on terminal7.xyz.'
          : 'Connect your wallet to claim this theme for good, here and on terminal7.xyz. One signature proves the wallet is yours: no transaction, no funds move.'
      }
    >
      <View style={{ gap: 10, marginTop: 6 }}>
        {session ? (
          <Btn title="Start trading" onPress={finish} />
        ) : (
          <>
            <Btn title="Connect wallet" busy={busy} onPress={() => void claim()} />
            <Btn title="Maybe later" kind="ghost" onPress={finish} />
          </>
        )}
        <Err e={err} />
      </View>
    </Card>,
  ]
  const last = i === cards.length - 1
  return (
    <Modal visible={open} animationType="fade" onRequestClose={finish} statusBarTranslucent>
      <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: ins.top + 8, paddingBottom: ins.bottom + 14 }}>
        <Row style={{ justifyContent: 'flex-end', paddingHorizontal: 18, height: 40 }}>
          {!last && (
            <Pressable onPress={finish} hitSlop={12} accessibilityLabel="Skip the intro">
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
        >
          {cards.map((c, n) => (
            <View key={n} style={{ width: W }}>
              {c}
            </View>
          ))}
        </ScrollView>
        <Row gap={8} style={{ justifyContent: 'center', marginBottom: 16 }}>
          {cards.map((_, n) => (
            <Pressable key={n} onPress={() => go(n)} hitSlop={6} accessibilityLabel={'Card ' + (n + 1)}>
              <View
                style={{ width: n === i ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: n === i ? C.ac : C.ln2 }}
              />
            </Pressable>
          ))}
        </Row>
        {!last && (
          <View style={{ paddingHorizontal: 26 }}>
            <Btn title="Next" onPress={() => go(i + 1)} />
          </View>
        )}
      </View>
    </Modal>
  )
}
