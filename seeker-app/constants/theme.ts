// Terminal 7's Degen Emulator colours (terminal7.xyz/degen "ONE LOOK" tokens), dark and light as the phone is set.
export const DARK = {
  bg: '#070a14',
  pn: '#0e1424',
  pn2: '#151c31',
  pn3: '#1b2339',
  ln: '#1b2339',
  ln2: '#232d48',
  ink: '#eef1f8',
  txt2: '#c5cde2',
  dim: '#8590ae',
  dim2: '#5d6886',
  gn: '#2ee59d',
  rd: '#ff4d5e',
  am: '#ffb020',
  ac: '#3a64ee',
  ac2: '#8fb0ff',
  inp: '#0a0f1c',
  lime: '#c5f15c',
  on: '#1d2b55',
  chipBg: '#141b2f',
  glass: 'rgba(14,20,36,0.92)',
  vol: 'rgba(93,104,134,0.55)',
  volUp: 'rgba(74,122,255,0.55)',
}
export const LIGHT: typeof DARK = {
  bg: '#f5f6fa',
  pn: '#ffffff',
  pn2: '#f3f5fa',
  pn3: '#eaeef6',
  ln: '#e3e7f0',
  ln2: '#d9dfea',
  ink: '#141a2e',
  txt2: '#2b3350',
  dim: '#66708f',
  dim2: '#8a93ad',
  gn: '#087a36',
  rd: '#d6203f',
  am: '#a86a00',
  ac: '#2a5ada',
  ac2: '#2a5ada',
  inp: '#ffffff',
  lime: '#4d6b00',
  on: '#e3e9f8',
  chipBg: '#eef1f7',
  glass: 'rgba(255,255,255,0.94)',
  vol: 'rgba(138,147,173,0.45)',
  volUp: 'rgba(42,90,218,0.4)',
}
export const C = { ...DARK, dark: true }
export function applyScheme(s: 'light' | 'dark' | null | undefined) {
  Object.assign(C, s === 'light' ? { ...LIGHT, dark: false } : { ...DARK, dark: true })
}
// Geist, the site's font, one family per weight (Android ignores fontWeight on custom fonts)
export const F = {
  r: 'Geist',
  m: 'Geist-Medium',
  s: 'Geist-SemiBold',
  b: 'Geist-Bold',
  mono: 'GeistMono',
  monoM: 'GeistMono-Medium',
}
export const FONTS = {
  Geist: require('../assets/fonts/Geist-Regular.ttf'),
  'Geist-Medium': require('../assets/fonts/Geist-Medium.ttf'),
  'Geist-SemiBold': require('../assets/fonts/Geist-SemiBold.ttf'),
  'Geist-Bold': require('../assets/fonts/Geist-Bold.ttf'),
  GeistMono: require('../assets/fonts/GeistMono-Regular.ttf'),
  'GeistMono-Medium': require('../assets/fonts/GeistMono-Medium.ttf'),
}
