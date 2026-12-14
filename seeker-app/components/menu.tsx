// The ☰ menu, the site's sidebar on a phone: Trade (the terminal, coins, the brain), Long Tail (the four tools), Community (the
// weekly competition), your paper wallet, and the app's version.
import Constants from 'expo-constants'
import { router } from 'expo-router'
import { ReactNode } from 'react'
import { Linking, Pressable, ScrollView, View } from 'react-native'
import { C } from '@/constants/theme'
import { BrainMark, Gecko, Ic, LT_TOOLS, LTK, LTLogo, T7Mark } from '@/components/icons'
import { openIntro } from '@/components/intro'
import { Dim, Row, Sheet, T } from '@/components/ui'
import { useSession } from '@/features/session'
import { short } from '@/utils/fmt'

export function MenuSheet({
  open,
  close,
  openCoins,
  onTool,
}: {
  open: boolean
  close: () => void
  openCoins: () => void
  onTool: (k: LTK | 'term') => void
}) {
  const { session, signIn, signOut } = useSession()
  const go = (fn: () => void) => () => {
    close()
    setTimeout(fn, 250)
  }
  const item = (icon: ReactNode, name: string, sub: string, on: () => void) => (
    <Pressable
      key={name}
      onPress={on}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 10,
        backgroundColor: pressed ? C.pn3 : 'transparent',
      })}
    >
      <View style={{ width: 30, alignItems: 'center' }}>{icon}</View>
      <View style={{ flex: 1 }}>
        <T w="s" size={15}>
          {name}
        </T>
        <Dim size={12} numberOfLines={1}>
          {sub}
        </Dim>
      </View>
    </Pressable>
  )
  const head = (t: string) => (
    <T
      w="b"
      size={11.5}
      c={C.dim}
      style={{ letterSpacing: 0.8, paddingHorizontal: 12, paddingTop: 14, paddingBottom: 4 }}
    >
      {t}
    </T>
  )
  return (
    <Sheet
      open={open}
      close={close}
      title={<T7Mark h={22} dark={C.dark} />}
      sub="Degen Emulator"
    >
      <ScrollView contentContainerStyle={{ padding: 8, paddingBottom: 20 }}>
        {head('TRADE')}
        {item(<Ic n="line" size={21} c={C.ac2} />, 'Terminal', 'Chart, positions, trades', go(() => onTool('term')))}
        {item(
          <Ic n="search" size={21} c={C.ac2} />,
          'Coins',
          'Trending, new launches, majors and stocks',
          go(openCoins),
        )}
        {item(
          <View
            style={{
              width: 28,
              height: 28,
              borderRadius: 14,
              backgroundColor: C.ac,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <BrainMark size={16} c={C.onAc} mono />
          </View>,
          'The brain',
          'Top signals, signals firing now, ask about any coin',
          go(() => router.push('/brain' as any)),
        )}
        {head('LONG TAIL')}
        {LT_TOOLS.map(([k, n, s]) =>
          item(
            <LTLogo k={k} size={26} />,
            n,
            s,
            go(() => onTool(k)),
          ),
        )}
        {head('COMMUNITY')}
        {item(
          <Ic n="trophy" size={21} c={C.am} />,
          'Weekly competition',
          'Top 3 paper traders win free Trader days',
          go(() => router.push('/ranks' as any)),
        )}
        {head('PAPER WALLET')}
        {session
          ? item(<Ic n="wallet" size={21} c={C.ac2} />, short(session.w), 'Signed in · tap to disconnect', () => {
              void signOut()
              close()
            })
          : item(
              <Ic n="wallet" size={21} c={C.ac2} />,
              'Sign in free',
              '100 paper SOL, your wallet only signs a message',
              () => {
                void signIn().catch(() => {})
                close()
              },
            )}
        {head('HELP')}
        {item(<Gecko w={26} />, 'How it works', 'The intro again: features and the gecko theme', go(openIntro))}
        {item(
          <T7Mark h={14} dark={C.dark} gecko={false} />,
          'The full Terminal 7',
          'Every coin, the brain, the leaderboard: terminal7.xyz',
          () => void Linking.openURL('https://terminal7.xyz'),
        )}
        <Row style={{ justifyContent: 'center', paddingTop: 18 }}>
          <Dim size={11.5}>Terminal 7 · version {Constants.expoConfig?.version} · paper trading only, not advice</Dim>
        </Row>
      </ScrollView>
    </Sheet>
  )
}
