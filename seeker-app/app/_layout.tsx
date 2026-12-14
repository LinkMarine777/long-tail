import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { useColorScheme, View } from 'react-native'
import 'react-native-reanimated'
import { AppProviders } from '@/components/app-providers'
import { Splash } from '@/components/splash'
import { Intro, introSeen, onOpenIntro } from '@/components/intro'
import { applyScheme, C, FONTS, SKIN, SKINS } from '@/constants/theme'
import { useLook } from '@/features/look'

export default function RootLayout() {
  const phone = useColorScheme()
  const look = useLook()
  const scheme = look.mode === 'auto' ? phone : look.mode
  applyScheme(scheme, look.skin)
  const [loaded] = useFonts(FONTS)
  const [intro, setIntro] = useState(true)
  const [tour, setTour] = useState(false)
  const [seen, setSeen] = useState(true)
  useEffect(() => {
    void introSeen().then(setSeen)
    onOpenIntro(() => setTour(true))
    return () => onOpenIntro(null)
  }, [])
  if (!loaded) return <View style={{ flex: 1, backgroundColor: SKINS[SKIN].dark.bg }} />
  return (
    <AppProviders key={(scheme || 'dark') + look.skin}>
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right' }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="brain" />
        <Stack.Screen name="ranks" />
        <Stack.Screen name="stocks/[t]" />
      </Stack>
      {intro ? <Splash onDone={() => setIntro(false)} /> : null}
      <Intro
        open={(!intro && !seen) || tour}
        done={() => {
          setSeen(true)
          setTour(false)
        }}
      />
      <StatusBar style={intro || C.dark ? 'light' : 'dark'} />
    </AppProviders>
  )
}
