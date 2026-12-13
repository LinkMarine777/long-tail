// A coin's own live chat, the token page's TALK (war-room-bot forum.js: /forum/chat?m=<mint>, one room per coin): reading is
// free; talking needs the paper-wallet sign-in and $1+ of the coin in that wallet. Posters show as their balance or size class,
// never a wallet address.
import { useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, TextInput, View } from 'react-native'
import { C, F } from '@/constants/theme'
import { Dim, Row, T } from '@/components/ui'
import { useSession } from '@/features/session'
import { BOT_WS } from '@/utils/api'
import { usd } from '@/utils/fmt'

type Msg = { id: number; at: number; txt: string; usd?: number; anon?: number; tier?: number; role?: string; fng?: number; me?: number }
const TIER = ['PLANKTON', 'SHRIMP', 'FISH', 'DOLPHIN', 'SHARK', 'WHALE']
const hhmm = (t: number) => {
  const d = new Date(t * 1000)
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0')
}
const strip = (s: string) => String(s || '').replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')

export function ChatTab({ m, sym }: { m: string; sym: string }) {
  const { session, signIn } = useSession()
  const [hist, setHist] = useState<Msg[]>([])
  const [mine, setMine] = useState<Set<number>>(new Set())
  const [n, setN] = useState(0)
  const [up, setUp] = useState(false)
  const [note, setNote] = useState('')
  const [v, setV] = useState('')
  const ws = useRef<WebSocket | null>(null)
  const sv = useRef<any>(null)
  const tag = '$' + String(sym || 'coin').replace(/^\$/, '')

  useEffect(() => {
    let live = true,
      tries = 0
    let ping: ReturnType<typeof setInterval> | null = null
    const go = () => {
      if (!live) return
      let w: WebSocket
      try {
        w = new WebSocket(BOT_WS + '/forum/chat?m=' + encodeURIComponent(m))
      } catch {
        setTimeout(go, 5000)
        return
      }
      ws.current = w
      w.onopen = () => {
        tries = 0
        setUp(true)
        if (session) w.send(JSON.stringify({ t: 'auth', token: session.token }))
        ping = setInterval(() => w.readyState === 1 && w.send('ping'), 30000)
      }
      w.onmessage = (e) => {
        let o: any
        try {
          o = JSON.parse(String(e.data))
        } catch {
          return
        }
        if (o.t === 'hello') {
          setHist(o.hist || [])
          setN(o.n || 0)
        } else if (o.t === 'msg') setHist((h) => [...h, o.m].slice(-150))
        else if (o.t === 'mine') setMine((s) => new Set([...s, ...(o.ids || [])]))
        else if (o.t === 'del') setHist((h) => h.filter((x) => x.id !== o.id))
        else if (o.t === 'n') setN(o.n || 0)
        else if (o.t === 'sys' || o.t === 'err' || o.t === 'note') setNote(strip(o.txt || o.m))
      }
      w.onclose = () => {
        setUp(false)
        if (ping) clearInterval(ping)
        ws.current = null
        if (live) setTimeout(go, Math.min(30000, 1000 * 2 ** tries++))
      }
    }
    go()
    return () => {
      live = false
      if (ping) clearInterval(ping)
      const w = ws.current
      if (w) {
        w.onclose = null
        try {
          w.close()
        } catch {}
      }
    }
  }, [m, session])

  const who = (x: Msg) => (x.role === 'mod' ? 'MOD' : x.anon ? TIER[x.tier || 0] || 'PLANKTON' : x.usd != null ? usd(x.usd) : '')
  const send = async () => {
    const t = v.trim()
    if (!t) return
    if (!session) {
      try {
        await signIn()
      } catch {}
      return
    }
    if (!ws.current || ws.current.readyState !== 1) return setNote('Not connected yet: one sec')
    ws.current.send(JSON.stringify({ t: 'say', txt: t }))
    setV('')
  }
  return (
    <View style={{ gap: 10 }}>
      <Row gap={8}>
        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: up ? C.gn : C.dim }} />
        <T w="b" size={13} style={{ letterSpacing: 1 }}>
          {tag} CHAT
        </T>
        {n > 0 && <Dim size={12}>· {n} here</Dim>}
        <View style={{ flex: 1 }} />
        <Dim size={11.5}>live, just for {tag}</Dim>
      </Row>
      <ScrollView
        ref={sv}
        style={{ maxHeight: 340, minHeight: 120, backgroundColor: C.pn, borderRadius: 12, borderWidth: 1, borderColor: C.ln }}
        contentContainerStyle={{ padding: 10, gap: 6 }}
        nestedScrollEnabled
        onContentSizeChange={() => sv.current?.scrollToEnd({ animated: false })}
      >
        {hist.length ? (
          hist.map((x) => (
            <Row key={x.id} gap={8} style={{ alignItems: 'flex-start' }}>
              <T mono size={11} c={C.dim}>
                {hhmm(x.at)}
              </T>
              <T w="s" size={12} c={x.me || mine.has(x.id) ? C.gn : C.ac2}>
                {who(x)}
                {x.fng ? ' · NEW' : ''}
              </T>
              <T size={13.5} style={{ flex: 1 }}>
                {x.txt}
              </T>
            </Row>
          ))
        ) : (
          <Dim size={13}>{up ? 'No one has said anything about ' + tag + ' yet. Be the first.' : 'Connecting…'}</Dim>
        )}
        {!!note && (
          <T size={12} c={C.am}>
            {note}
          </T>
        )}
      </ScrollView>
      <Row gap={8}>
        <TextInput
          value={v}
          onChangeText={setV}
          maxLength={300}
          placeholder={session ? 'Say something about ' + tag + ' (hold $1+ of it to talk)' : 'Sign in to talk (reading is free)'}
          placeholderTextColor={C.dim2}
          onSubmitEditing={send}
          style={{
            flex: 1,
            color: C.ink,
            fontFamily: F.r,
            fontSize: 15,
            backgroundColor: C.inp,
            borderColor: C.ln2,
            borderWidth: 1,
            borderRadius: 10,
            paddingHorizontal: 12,
            height: 44,
          }}
        />
        <Pressable
          onPress={send}
          style={{ height: 44, paddingHorizontal: 16, borderRadius: 10, backgroundColor: C.ac, alignItems: 'center', justifyContent: 'center' }}
        >
          <T w="b" size={13} c={C.onAc}>
            {session ? 'SEND' : 'SIGN IN'}
          </T>
        </Pressable>
      </Row>
    </View>
  )
}
