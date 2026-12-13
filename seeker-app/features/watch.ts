// The watchlist (the Degen terminal's WATCHLIST list and the coin header's star), kept on the phone.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect, useState } from 'react'

let W: string[] = []
const subs = new Set<(w: string[]) => void>()
let loaded = false
const load = async () => {
  if (loaded) return
  loaded = true
  try {
    const x = await AsyncStorage.getItem('t7-watch')
    if (x) W = JSON.parse(x)
  } catch {}
  subs.forEach((f) => f(W))
}
export function toggleWatch(m: string) {
  W = W.includes(m) ? W.filter((x) => x !== m) : [m, ...W].slice(0, 100)
  AsyncStorage.setItem('t7-watch', JSON.stringify(W))
  subs.forEach((f) => f(W))
}
export function useWatch() {
  const [w, setW] = useState<string[]>(W)
  useEffect(() => {
    subs.add(setW)
    void load()
    return () => {
      subs.delete(setW)
    }
  }, [])
  return w
}
