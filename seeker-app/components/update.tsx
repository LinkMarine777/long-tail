// The in-app update check: the repo keeps seeker-app/release/latest.json {versionCode, version, url, notes}. A newer versionCode
// than this build's shows a bar; tapping it downloads the new APK inside the app (progress on the bar) and opens Android's
// installer on it, which installs over this one (same signing key). Android always asks the person to confirm an install.
import * as Application from 'expo-application'
import Constants from 'expo-constants'
import * as FS from 'expo-file-system/legacy'
import * as IL from 'expo-intent-launcher'
import { useEffect, useState } from 'react'
import { Linking, Platform, Pressable } from 'react-native'
import { C } from '@/constants/theme'
import { T } from '@/components/ui'

const LATEST = 'https://raw.githubusercontent.com/LinkMarine777/long-tail/main/seeker-app/release/latest.json'
// the version Android actually installed (versionCode), never app.json's copy: they drifted once and the banner offered the
// version already installed, over and over
const MINE = Number(Application.nativeBuildVersion || (Constants.expoConfig as any)?.android?.versionCode || 0)

export function UpdateBar() {
  const [u, setU] = useState<{ version: string; url: string; notes?: string } | null>(null)
  const [pc, setPc] = useState<number | null>(null)
  const [err, setErr] = useState('')
  const go = async () => {
    if (!u || pc !== null) return
    setErr('')
    setPc(0)
    try {
      const f = FS.cacheDirectory + 't7-' + u.version + '.apk'
      const have = await FS.getInfoAsync(f)
      if (!have.exists || !(have as any).size) {
        const d = FS.createDownloadResumable(u.url, f, {}, (p) => {
          if (p.totalBytesExpectedToWrite > 0) setPc(Math.round((p.totalBytesWritten / p.totalBytesExpectedToWrite) * 100))
        })
        const r = await d.downloadAsync()
        if (!r || r.status !== 200) {
          await FS.deleteAsync(f, { idempotent: true })
          throw new Error('download ' + (r ? r.status : 'failed'))
        }
      }
      const c = await FS.getContentUriAsync(f)
      setPc(100)
      await IL.startActivityAsync('android.intent.action.VIEW', {
        data: c,
        flags: 1,
        type: 'application/vnd.android.package-archive',
      })
      setPc(null)
    } catch {
      setPc(null)
      setErr('Download failed. Tap to try again, or hold to open it in the browser.')
    }
  }
  useEffect(() => {
    fetch(LATEST + '?t=' + Math.floor(Date.now() / 60000), { headers: { 'cache-control': 'no-cache' } })
      .then((r) => r.json())
      .then((j) => {
        if (j && Number(j.versionCode) > MINE && /^https:\/\//.test(j.url)) setU(j)
      })
      .catch(() => {})
  }, [])
  if (!u || Platform.OS === 'web') return null
  return (
    <Pressable
      onPress={go}
      onLongPress={() => Linking.openURL(u.url)}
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
        {pc === null
          ? 'Update ready: version ' + u.version + '. Tap to install'
          : pc < 100
            ? 'Downloading version ' + u.version + '... ' + pc + '%'
            : 'Opening the installer...'}
      </T>
      {!!err && (
        <T size={12} c={C.onAc} style={{ marginTop: 2 }}>
          {err}
        </T>
      )}
      {!!u.notes && (
        <T size={12} c="#dfe6ff" style={{ marginTop: 2 }}>
          {u.notes}
        </T>
      )}
    </Pressable>
  )
}
