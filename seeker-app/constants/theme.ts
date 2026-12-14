// Terminal 7's Degen Emulator colours (terminal7.xyz/degen "ONE LOOK" tokens), dark and light as the phone is set.
// The Long Tail edition's colours (our CoinGecko x Superteam hackathon app): the Degen Emulator's layout and tokens in
// gecko greens: the app's look. Signing in claims it for the wallet (the site can offer it as a skin). T7_DARK / T7_LIGHT
// below = Terminal 7's own blue, kept for the full T7 app.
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
// Terminal 7's own look (the site's blue): not used in this app; for the full T7 app
export const T7_DARK: typeof DARK = {
  bg: '#070a14',
  pn: '#0e1424',
  pn2: '#141c30',
  pn3: '#1a2440',
  ln: '#1a2444',
  ln2: '#24345e',
  ink: '#eef2ff',
  txt2: '#c4cde6',
  dim: '#7a87ab',
  dim2: '#5d6a8f',
  gn: '#3ee08a',
  rd: '#ff5a62',
  am: '#ffc23d',
  ac: '#3a64ee',
  ac2: '#8fb0ff',
  onAc: '#ffffff',
  line: '#4a7aff',
  inp: '#0a0f1c',
  lime: '#8fb0ff',
  on: '#1c2848',
  chipBg: '#101830',
  glass: 'rgba(14,20,36,0.92)',
  vol: 'rgba(93,106,143,0.55)',
  volUp: 'rgba(74,122,255,0.5)',
}
export const T7_LIGHT: typeof DARK = {
  bg: '#f6f8fc',
  pn: '#ffffff',
  pn2: '#eef2fa',
  pn3: '#e3e9f8',
  ln: '#dde4f2',
  ln2: '#cdd7ec',
  ink: '#101828',
  txt2: '#2a3550',
  dim: '#5b6478',
  dim2: '#8b93a8',
  gn: '#087a36',
  rd: '#d6203f',
  am: '#966200',
  ac: '#2a5ada',
  ac2: '#2a5ada',
  onAc: '#ffffff',
  line: '#2a5ada',
  inp: '#ffffff',
  lime: '#2a5ada',
  on: '#e3e9f8',
  chipBg: '#eef2fa',
  glass: 'rgba(255,255,255,0.94)',
  vol: 'rgba(139,147,168,0.45)',
  volUp: 'rgba(42,90,218,0.4)',
}
// ---------- SKINS ----------
// Everything that changes with the skin lives here, so a skin is one object to swap: its dark and light colours above, and
// its art below (the loading light, the gecko, the T7 mark's colours, the brain's family colours, the accent the brain
// glows in). Components read C (the colours) and C.art (the art) at draw time; nothing else hard-codes a skin colour.
// Colours that mean the same in every skin stay where they are: buy green / sell red, CLOBr's orange, medal colours,
// chart indicators, CoinGecko's own green in its credit line (their brand, not ours).
export type Fam = 'radar' | 'holders' | 'chart' | 'scores' | 'kols' | 'flow' | 'rising' | 'combo'
export type Art = {
  light: string[] // the loading light, tail to head
  gecko: string // the gecko's body
  tail: string // its tail
  mark: [string, string] // the T7 letters' gradient, top to bottom
  accent: string // the brain's resting glow, the scanner's sweep
  bmark: [string, string, string] // the brain's logo: outline, network, centre node
  brain: Record<Fam, string> // the brain's eight signal families
}
const GECKO_ART_DARK: Art = {
  light: ['#1f7a3a', '#3fae2a', '#8dc63f', '#c5f15c', '#f9d84a'],
  gecko: '#4bcc00',
  tail: '#f9d84a',
  mark: ['#b4e06a', '#76b82e'],
  accent: '#8dc63f',
  bmark: ['#3fd0a0', '#8dc63f', '#f9d84a'],
  // the brain in the gecko skin: a meadow, not the site's neon (lime, mint, the tail's yellow, amber, coral, sky, violet, sage)
  brain: {
    radar: '#8dc63f',
    holders: '#3fd0a0',
    chart: '#f9d84a',
    scores: '#ffa94d',
    kols: '#ff86a8',
    flow: '#5ec8f2',
    rising: '#b48cff',
    combo: '#9fb8a5',
  },
}
const GECKO_ART_LIGHT: Art = {
  light: ['#2f8a2a', '#4b8a1b', '#6fb52c', '#a8c94a', '#d99a00'],
  gecko: '#3a9e00',
  tail: '#d99a00',
  mark: ['#6fb52c', '#3f8a1f'],
  accent: '#4b8a1b',
  bmark: ['#0f8f6c', '#4b8a1b', '#d99a00'],
  brain: {
    radar: '#4b8a1b',
    holders: '#0f8f6c',
    chart: '#a8860b',
    scores: '#c4650a',
    kols: '#c23d6a',
    flow: '#1d7fb0',
    rising: '#7a4fd6',
    combo: '#5d7463',
  },
}
// Terminal 7's own art (terminal7.xyz): its blue -> amber light, the site's family colours
const T7_ART_DARK: Art = {
  light: ['#4a7aff', '#6a72ff', '#9a6bff', '#ff8fa3', '#ffb84a'],
  gecko: '#4bcc00',
  tail: '#f9d84a',
  mark: ['#8fb0ff', '#3a64ee'],
  accent: '#4a7aff',
  bmark: ['#5b86ff', '#8dc63f', '#ffd23f'],
  brain: {
    radar: '#4a7aff',
    holders: '#22d3ee',
    chart: '#a78bfa',
    scores: '#f5b342',
    kols: '#f472b6',
    flow: '#2dd4bf',
    rising: '#fb923c',
    combo: '#94a3b8',
  },
}
const T7_ART_LIGHT: Art = {
  ...T7_ART_DARK,
  light: ['#2a5ada', '#4a52d8', '#7a4fd6', '#d6506a', '#c98a00'],
  mark: ['#4a7aff', '#2a5ada'],
  accent: '#2a5ada',
  brain: {
    radar: '#2a5ada',
    holders: '#0891b2',
    chart: '#7c3aed',
    scores: '#b7791f',
    kols: '#db2777',
    flow: '#0f9488',
    rising: '#ea580c',
    combo: '#475569',
  },
}
export type Skin = 't7' | 'gecko'
export const SKINS: Record<Skin, { name: string; dark: typeof DARK; light: typeof DARK; art: { dark: Art; light: Art } }> = {
  gecko: { name: 'Long Tail (gecko)', dark: DARK, light: LIGHT, art: { dark: GECKO_ART_DARK, light: GECKO_ART_LIGHT } },
  t7: { name: 'Terminal 7', dark: T7_DARK, light: T7_LIGHT, art: { dark: T7_ART_DARK, light: T7_ART_LIGHT } },
}
// the skin this build wears
export const SKIN: Skin = 'gecko'
export const C = { ...DARK, dark: true, skin: SKIN as Skin, art: GECKO_ART_DARK }
export function applyScheme(s: 'light' | 'dark' | null | undefined, skin: Skin = SKIN) {
  const light = s === 'light',
    k = SKINS[skin]
  Object.assign(C, { ...(light ? k.light : k.dark), dark: !light, skin, art: light ? k.art.light : k.art.dark })
}
// a brain family's colour in the current skin
export const famC = (f?: string) => (C.art.brain as Record<string, string>)[f || ''] || C.dim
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
