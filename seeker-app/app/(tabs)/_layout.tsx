import { Tabs } from 'expo-router'
import Svg, { Circle, Path, Rect } from 'react-native-svg'
import { C } from '@/constants/theme'

// tab icons drawn here (no emoji, no icon font): 24-px grid, 2-px lines, as the site's own icons
const I = {
  mk: (c: any) => (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2}>
      <Path d="M4 19V5M4 19h16M8 15l4-5 3 3 5-6" />
    </Svg>
  ),
  pf: (c: any) => (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2}>
      <Rect x={3} y={6} width={18} height={13} rx={2} />
      <Path d="M3 10h18M16 14h2" />
    </Svg>
  ),
  bot: (c: any) => (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2}>
      <Rect x={5} y={8} width={14} height={11} rx={3} />
      <Path d="M12 4v4M9 13h.01M15 13h.01" />
    </Svg>
  ),
  br: (c: any) => (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2}>
      <Circle cx={12} cy={12} r={3} />
      <Circle cx={5} cy={6} r={2} />
      <Circle cx={19} cy={6} r={2} />
      <Circle cx={5} cy={18} r={2} />
      <Circle cx={19} cy={18} r={2} />
      <Path d="M7 7l3 3M17 7l-3 3M7 17l3-3M17 17l-3-3" />
    </Svg>
  ),
  lt: (c: any) => (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2}>
      <Path d="M4 5c2 0 3 9 5 12s4 2 11 2" />
      <Path d="M4 19h16" />
    </Svg>
  ),
  lb: (c: any) => (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={c} strokeWidth={2}>
      <Path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" />
    </Svg>
  ),
}
export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: C.bg },
        headerTintColor: C.ink,
        headerTitleStyle: { fontWeight: '800' },
        tabBarStyle: { backgroundColor: C.panel, borderTopColor: C.line },
        tabBarActiveTintColor: C.blue2,
        tabBarInactiveTintColor: C.dim,
        tabBarLabelStyle: { fontSize: 10 },
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Markets', headerTitle: 'TERMINAL 7 · DEGEN', tabBarIcon: ({ color }) => I.mk(color) }}
      />
      <Tabs.Screen
        name="portfolio"
        options={{ title: 'Portfolio', headerTitle: 'Paper wallet', tabBarIcon: ({ color }) => I.pf(color) }}
      />
      <Tabs.Screen
        name="bots"
        options={{ title: 'Bots', headerTitle: 'Trading bots', tabBarIcon: ({ color }) => I.bot(color) }}
      />
      <Tabs.Screen
        name="brain"
        options={{ title: 'Brain', headerTitle: 'The brain', tabBarIcon: ({ color }) => I.br(color) }}
      />
      <Tabs.Screen
        name="longtail"
        options={{ title: 'Long Tail', headerTitle: 'Long Tail tools', tabBarIcon: ({ color }) => I.lt(color) }}
      />
      <Tabs.Screen
        name="board"
        options={{ title: 'Ranks', headerTitle: 'Weekly competition', tabBarIcon: ({ color }) => I.lb(color) }}
      />
    </Tabs>
  )
}
