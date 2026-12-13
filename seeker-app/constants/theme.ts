// Terminal 7's Degen Emulator colours (terminal7.xyz/degen "ONE LOOK" tokens), dark and light as the phone is set.
// The Long Tail edition's colours (our CoinGecko x Superteam hackathon app): the Degen Emulator's layout and tokens in
// gecko greens. A palette like dark / light, so the site can offer it as a skin later; the app uses only this one.
export const DARK = {
  bg: '#060d09',
  pn: '#0c1611',
  pn2: '#122019',
  pn3: '#182a20',
  ln: '#182a20',
  ln2: '#22382b',
  ink: '#eef6ec',
  txt2: '#c6d8c7',
  dim: '#86a18c',
  dim2: '#5b7663',
  gn: '#3ee08a',
  rd: '#ff5a62',
  am: '#ffc23d',
  ac: '#8dc63f',
  ac2: '#b4e06a',
  onAc: '#08130a',
  line: '#8dc63f',
  inp: '#08110c',
  lime: '#c5f15c',
  on: '#1d3a1c',
  chipBg: '#0f1d15',
  glass: 'rgba(12,22,17,0.92)',
  vol: 'rgba(91,118,99,0.55)',
  volUp: 'rgba(141,198,63,0.5)',
}
export const LIGHT: typeof DARK = {
  bg: '#f5f9f1',
  pn: '#ffffff',
  pn2: '#f0f6ea',
  pn3: '#e5efdc',
  ln: '#dfe9d7',
  ln2: '#d2e1c8',
  ink: '#132110',
  txt2: '#2c3d28',
  dim: '#5d7458',
  dim2: '#89a083',
  gn: '#0f7a3c',
  rd: '#d6203f',
  am: '#966200',
  ac: '#4b8a1b',
  ac2: '#3f7a15',
  onAc: '#ffffff',
  line: '#4b8a1b',
  inp: '#ffffff',
  lime: '#3f6a00',
  on: '#e2efd5',
  chipBg: '#edf4e6',
  glass: 'rgba(255,255,255,0.94)',
  vol: 'rgba(137,160,131,0.45)',
  volUp: 'rgba(75,138,27,0.4)',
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
