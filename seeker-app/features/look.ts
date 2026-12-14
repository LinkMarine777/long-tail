// The look the person picked: the skin (Terminal 7 or the gecko) and light / dark / the phone's setting. Kept on the phone;
// the app redraws in the new look at once (the root layout keys its providers on it).
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect, useState } from 'react'
import { Skin, SKIN, SKINS } from '@/constants/theme'

export type Mode = 'auto' | 'dark' | 'light'
type Look = { skin: Skin; mode: Mode }
let L: Look = { skin: SKIN, mode: 'auto' }
let loaded = false
const subs = new Set<(l: Look) => void>()
const KEY = 't7-look'

async function load() {
  if (loaded) return
  loaded = true
  try {
    const x = JSON.parse((await AsyncStorage.getItem(KEY)) || 'null')
    if (x && SKINS[x.skin as Skin]) L = { skin: x.skin, mode: ['auto', 'dark', 'light'].includes(x.mode) ? x.mode : 'auto' }
  } catch {}
  subs.forEach((f) => f(L))
}
export function setLook(p: Partial<Look>) {
  L = { ...L, ...p }
  void AsyncStorage.setItem(KEY, JSON.stringify(L))
  subs.forEach((f) => f(L))
}
export function useLook() {
  const [l, setL] = useState(L)
  useEffect(() => {
    subs.add(setL)
    void load()
    return () => {
      subs.delete(setL)
    }
  }, [])
  return l
}
export const SKIN_ORDER = Object.keys(SKINS) as Skin[]
export const MODE_NAME: Record<Mode, string> = { auto: "Phone's setting", dark: 'Dark', light: 'Light' }
