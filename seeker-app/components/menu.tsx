// The ☰ menu, the site's sidebar on a phone: Trade (the terminal, coins, the brain), Long Tail (the four tools), Community (the
// weekly competition), your paper wallet, and the app's version.
import Constants from 'expo-constants'
import { router } from 'expo-router'
import { ReactNode, useEffect, useState } from 'react'
import { Linking, Pressable, ScrollView, View } from 'react-native'
import { C, SKINS } from '@/constants/theme'
import { MODE_NAME, setLook, SKIN_ORDER, useLook } from '@/features/look'
import { BrainMark, Gecko, Ic, LT_TOOLS, LTK, LTLogo, T7Mark } from '@/components/icons'
import { openIntro } from '@/components/intro'
import { Dim, Row, Sheet, T } from '@/components/ui'
import { useSession } from '@/features/session'
import { short } from '@/utils/fmt'

// the full Terminal 7 app as 2.0 (built under this app's package and key, so it installs over this one): the menu's upgrade
// button opens the APK its release channel names (t7-app-releases latest-2.json `url`), read when the menu opens; until it answers, the releases page.
const T7_LATEST = 'https://raw.githubusercontent.com/LinkMarine777/t7-app-releases/main/latest-2.json'
const T7_RELEASES = 'https://github.com/LinkMarine777/t7-app-releases'
function useT7Upgrade(open: boolean) {
  const [url, setUrl] = useState('')
  useEffect(() => {
    if (!open || url) return
    let live = true
    fetch(T7_LATEST + '?t=' + Math.floor(Date.now() / 60000), { headers: { 'cache-control': 'no-cache' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (live && j && typeof j.url === 'string' && /^https:\/\//.test(j.url)) setUrl(j.url)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [open, url])
  return url || T7_RELEASES
}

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
  const look = useLook()
  const [dd, setDd] = useState<'' | 'skin' | 'mode'>('')
  const t7up = useT7Upgrade(open)
  const go = (fn: () => void) => () => {
    close()
    setTimeout(fn, 250)
  }
  // a choice in an opened dropdown: indented, a tick on the one in use
  const opt = (name: string, on: boolean, pick: () => void) => (
    <Pressable
      key={'o' + name}
      onPress={pick}
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginLeft: 50,
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: 10,
        backgroundColor: on ? C.pn2 : pressed ? C.pn2 : 'transparent',
      })}
    >
      <View
        style={{
          width: 16,
          height: 16,
          borderRadius: 8,
          borderWidth: 2,
          borderColor: on ? C.ac : C.ln2,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {on && <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: C.ac }} />}
      </View>
      <T w={on ? 'b' : 's'} size={14}>
        {name}
      </T>
    </Pressable>
  )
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
        <Dim size={12} numberOfLines={2}>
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
    <Sheet open={open} close={close} title={<T7Mark h={22} dark={C.dark} />} sub="Degen Emulator">
      <ScrollView contentContainerStyle={{ padding: 8, paddingBottom: 20 }}>
        {item(
          <T7Mark h={14} dark={C.dark} gecko={false} />,
          'Upgrade to the full Terminal 7',
          'Every coin, the brain, real swaps. Updates this app to 2.0.',
          () => void Linking.openURL(t7up),
        )}
        {head('TRADE')}
        {item(
          <Ic n="line" size={21} c={C.ac2} />,
          'Terminal',
          'Chart, positions, trades',
          go(() => onTool('term')),
        )}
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
        {head('LOOK')}
        {item(
          <T7Mark h={14} dark={C.dark} gecko={look.skin === 'gecko'} />,
          'Skin: ' + SKINS[look.skin].name,
          dd === 'skin' ? 'Pick one' : 'Tap to choose from ' + SKIN_ORDER.length,
          () => setDd(dd === 'skin' ? '' : 'skin'),
        )}
        {dd === 'skin' &&
          SKIN_ORDER.map((k) =>
            opt(SKINS[k].name, k === look.skin, () => {
              setDd('')
              setLook({ skin: k })
            }),
          )}
        {item(
          <Ic n="sun" size={21} c={C.ac2} />,
          'Theme: ' + MODE_NAME[look.mode],
          dd === 'mode' ? 'Pick one' : 'Dark, light or follow the phone',
          () => setDd(dd === 'mode' ? '' : 'mode'),
        )}
        {dd === 'mode' &&
          (['auto', 'dark', 'light'] as const).map((m) =>
            opt(MODE_NAME[m], m === look.mode, () => {
              setDd('')
              setLook({ mode: m })
            }),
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
