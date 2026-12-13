// The in-app update check: the repo keeps seeker-app/release/latest.json {versionCode, version, url, notes}. A newer versionCode
// than this build's shows a bar; tapping it downloads the new APK, which Android installs over this one (same signing key).
import Constants from 'expo-constants'
import { useEffect, useState } from 'react'
import { Linking, Pressable, Text } from 'react-native'
import { C } from '@/constants/theme'

const LATEST = 'https://raw.githubusercontent.com/LinkMarine777/long-tail/main/seeker-app/release/latest.json'
const MINE = Number((Constants.expoConfig as any)?.android?.versionCode || 0)

export function UpdateBar() {
  const [u, setU] = useState<{ version: string; url: string; notes?: string } | null>(null)
  useEffect(() => {
    fetch(LATEST + '?t=' + Math.floor(Date.now() / 60000), { headers: { 'cache-control': 'no-cache' } })
      .then((r) => r.json())
      .then((j) => {
        if (j && Number(j.versionCode) > MINE && /^https:\/\//.test(j.url)) setU(j)
      })
      .catch(() => {})
  }, [])
  if (!u) return null
  return (
    <Pressable
      onPress={() => Linking.openURL(u.url)}
      style={{ backgroundColor: C.blue, paddingVertical: 10, paddingHorizontal: 14 }}
    >
      <Text style={{ color: '#fff', fontWeight: '800' }}>Update available: version {u.version}. Tap to download</Text>
      {!!u.notes && <Text style={{ color: '#dfe6ff', fontSize: 12, marginTop: 2 }}>{u.notes}</Text>}
    </Pressable>
  )
}
