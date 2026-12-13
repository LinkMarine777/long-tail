import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useColorScheme, View } from 'react-native'
import 'react-native-reanimated'
import { AppProviders } from '@/components/app-providers'
import { applyScheme, C, FONTS } from '@/constants/theme'

export default function RootLayout() {
  const scheme = useColorScheme()
  applyScheme(scheme)
  const [loaded] = useFonts(FONTS)
  if (!loaded) return <View style={{ flex: 1, backgroundColor: C.bg }} />
  return (
    <AppProviders key={scheme || 'dark'}>
      <Stack
        screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right' }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="brain" />
        <Stack.Screen name="ranks" />
        <Stack.Screen name="lt/[k]" />
      </Stack>
      <StatusBar style={C.dark ? 'light' : 'dark'} />
    </AppProviders>
  )
}
