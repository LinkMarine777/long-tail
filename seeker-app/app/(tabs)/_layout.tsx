import { Tabs } from 'expo-router'
import { Text } from 'react-native'
import { C } from '@/constants/theme'

const Ic = ({ c, color }: { c: string; color: any }) => (
  <Text style={{ color, fontSize: 16, fontWeight: '800' }}>{c}</Text>
)

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: C.bg },
        headerTintColor: C.ink,
        headerTitleStyle: { fontWeight: '800', letterSpacing: 1 },
        tabBarStyle: { backgroundColor: C.panel, borderTopColor: C.line },
        tabBarActiveTintColor: C.blue2,
        tabBarInactiveTintColor: C.dim,
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Launches',
          headerTitle: 'TERMINAL 7',
          tabBarIcon: ({ color }) => <Ic c="↑" color={color} />,
        }}
      />
      <Tabs.Screen
        name="search"
        options={{ title: 'Find', headerTitle: 'Find a coin', tabBarIcon: ({ color }) => <Ic c="⌕" color={color} /> }}
      />
      <Tabs.Screen
        name="wallet"
        options={{
          title: 'Paper wallet',
          headerTitle: 'Paper wallet',
          tabBarIcon: ({ color }) => <Ic c="◎" color={color} />,
        }}
      />
      <Tabs.Screen
        name="board"
        options={{
          title: 'Leaderboard',
          headerTitle: 'This week',
          tabBarIcon: ({ color }) => <Ic c="#" color={color} />,
        }}
      />
    </Tabs>
  )
}
