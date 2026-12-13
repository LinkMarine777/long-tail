// A page opened from the menu or the Long Tail logos: the same header (with a back arrow), then its content.
import { router } from 'expo-router'
import { ReactNode } from 'react'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { C } from '@/constants/theme'
import { Header } from '@/components/header'

export function Page({ children, onRefresh }: { children: ReactNode; onRefresh?: ReactNode }) {
  const ins = useSafeAreaInsets()
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'))
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header onBack={back} onSearch={back} onBrain={() => router.push('/brain' as any)} onWallet={back} />
      <ScrollView
        contentContainerStyle={{ padding: 14, gap: 14, paddingBottom: 30 + ins.bottom }}
        keyboardShouldPersistTaps="handled"
        refreshControl={onRefresh as any}
      >
        {children}
      </ScrollView>
    </View>
  )
}
