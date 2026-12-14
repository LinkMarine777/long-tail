// open a coin in the terminal (the app's one coin screen); buy = open its Buy / Sell sheet
import { router } from 'expo-router'
export const openCoin = (m: string, extra?: Record<string, string>) =>
  router.navigate({ pathname: '/', params: { m, ...extra, t: String(Date.now() % 1e7) } } as any)
export const goPage = (p: string) => router.push(p as any)
