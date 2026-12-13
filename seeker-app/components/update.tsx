// The in-app update check: the repo keeps seeker-app/release/latest.json {versionCode, version, url, notes}. A newer versionCode
// than this build's shows a bar; tapping it downloads the new APK, which Android installs over this one (same signing key).
import Constants from 'expo-constants'
import { useEffect, useState } from 'react'
import { Linking, Pressable } from 'react-native'
import { C } from '@/constants/theme'
import { T } from '@/components/ui'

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
      style={{
        backgroundColor: C.ac,
        paddingVertical: 10,
        paddingHorizontal: 14,
        borderRadius: 12,
        marginHorizontal: 12,
        marginTop: 8,
      }}
    >
      <T w="b" c={C.onAc}>
        Update ready: version {u.version}. Tap to install
      </T>
      {!!u.notes && (
        <T size={12} c="#dfe6ff" style={{ marginTop: 2 }}>
          {u.notes}
        </T>
      )}
    </Pressable>
  )
}
