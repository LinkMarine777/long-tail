// The wallet button's sheet = the site's wallet panel (T7 terminal/account.js), plus a Real | Paper switch (owner 12-14: "it should
// breakdown the wallet and then a tab to toggle between real and paper wallet").
// Signed out: one tap connects and signs in through the phone's wallet (a signed message, no transaction).
// REAL (the site's panel): the address + copy + plan chip + sign out; the total big with its cents dim, its change over 1D / 7D / 30D
// and a line (what the wallet holds now at each hour's / day's price: Jupiter's charts for the 8 biggest holdings, the rest flat);
// Profile / Settings / Add funds; tabs Holdings (every token, Jupiter's holdings through the bot's key) / Inbox (Stream Pay's paid
// messages, reply once) / Tips (Stream Pay) / Referrals (the bot's /ref/me); the Stream Pay line.
// PAPER (war-room-bot /sim/me): the paper wallet's worth in SOL and $, P&L since its start, cash, every open position, fills graded
// by CoinGecko (Swap X-Ray), and Open positions. Nothing on Paper is ever sent on chain.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import Constants from 'expo-constants'
import * as Clipboard from 'expo-clipboard'
import { ReactNode, useEffect, useState } from 'react'
import { Linking, Pressable, ScrollView, TextInput, View } from 'react-native'
import Svg, { Defs, LinearGradient, Polygon, Polyline, Stop } from 'react-native-svg'
import { C } from '@/constants/theme'
import { AppConfig } from '@/constants/app-config'
import { Ic } from '@/components/icons'
import { Btn, Dim, Err, Logo, Row, Seg, Sheet, T, upDn } from '@/components/ui'
import { useSession } from '@/features/session'
import { getSession, paperMe, req, seekerMe } from '@/utils/api'
import { px, short } from '@/utils/fmt'
import { goPage, openCoin } from '@/utils/nav'

// the full T7 app has the profile / account pages; the hackathon app opens them on terminal7.xyz
const INAPP = (Constants.expoConfig as any)?.scheme === 't7app'
const SOL = 'So11111111111111111111111111111111111111112'
const SITE = AppConfig.uri
const money = (x: number, d = 2) =>
  '$' + (+x).toLocaleString('en-US', { minimumFractionDigits: x >= 1 || !x ? d : 2, maximumFractionDigits: x < 1 && x > 0 ? 4 : d })
const amt = (x: number) =>
  x >= 1e9 ? (x / 1e9).toFixed(2) + 'B' : x >= 1e6 ? (x / 1e6).toFixed(2) + 'M' : x >= 1e3 ? (x / 1e3).toFixed(1) + 'K' : (+x).toLocaleString('en-US', { maximumFractionDigits: x < 1 ? 6 : 3 })
const ago = (t: number) => {
  const d = Date.now() / 1000 - t
  return d < 3600 ? Math.max(1, Math.floor(d / 60)) + 'm' : d < 86400 ? Math.floor(d / 3600) + 'h' : new Date(t * 1000).toLocaleDateString([], { month: 'short', day: 'numeric' })
}

type Hold = { m: string; n: number; sym: string; name: string; icon: string; ok: boolean; px: number | null; ch: number | null; usd: number | null }
// HOLDINGS: SOL + every token account (both programs), names / logos / prices from Jupiter's search (100 a call, the first 300)
async function holdings(w: string): Promise<{ list: Hold[]; extra: number }> {
  const d = await req<any>('/jup/ultra/v1/holdings/' + w)
  const bal = new Map<string, number>([[SOL, +d.uiAmount || 0]])
  for (const [m, accts] of Object.entries<any>(d.tokens || {})) {
    const n = (accts || []).reduce((x: number, a: any) => x + (+a.uiAmount || 0), 0)
    if (n > 0 && m !== SOL) bal.set(m, n)
  }
  const all = [...bal.keys()],
    mints = all.slice(0, 300),
    meta = new Map<string, any>()
  for (let k = 0; k < mints.length; k += 100) {
    const r = await req<any[]>('/jup/tokens/v2/search?query=' + mints.slice(k, k + 100).join(',')).catch(() => [])
    for (const t of Array.isArray(r) ? r : []) meta.set(t.id, t)
  }
  const miss = mints.filter((m) => !meta.get(m)?.usdPrice)
  for (let j = 0; j < miss.length; j += 50) {
    const r = await req<any>('/jup/price/v3?ids=' + miss.slice(j, j + 50).join(',')).catch(() => ({}))
    for (const [m, v] of Object.entries<any>(r || {}))
      if (v && +v.usdPrice > 0) meta.set(m, { ...(meta.get(m) || {}), id: m, usdPrice: +v.usdPrice, stats24h: v.priceChange24h != null ? { priceChange: +v.priceChange24h } : meta.get(m)?.stats24h })
  }
  const list = mints
    .map((m) => {
      const t = meta.get(m),
        n = bal.get(m) || 0,
        p = t ? +t.usdPrice || 0 : 0
      return {
        m,
        n,
        sym: m === SOL ? 'SOL' : t?.symbol || m.slice(0, 4) + '…',
        name: m === SOL ? 'Solana' : t?.name || '',
        icon: t?.icon || '',
        ok: !!t?.isVerified || m === SOL,
        px: p || null,
        ch: t?.stats24h?.priceChange != null ? +t.stats24h.priceChange : null,
        usd: p ? n * p : null,
      }
    })
    .sort((a, b) => (b.usd ?? -1) - (a.usd ?? -1))
  return { list, extra: all.length - mints.length }
}
// THE PORTFOLIO LINE: the holdings of now at each hour's / day's price (the 8 biggest; the rest held flat)
const RNG: Record<string, [string, number]> = { '1D': ['1_HOUR', 24], '7D': ['1_HOUR', 168], '30D': ['1_DAY', 30] }
async function pfLine(list: Hold[], r: string): Promise<number[]> {
  const [iv, n] = RNG[r]
  const top = list.filter((x) => (x.usd || 0) > 0).slice(0, 8),
    rest = list.filter((x) => (x.usd || 0) > 0).slice(8).reduce((a, x) => a + (x.usd || 0), 0)
  const ser = await Promise.all(
    top.map((x) =>
      fetch(`https://datapi.jup.ag/v2/charts/${x.m}?interval=${iv}&to=${Date.now()}&candles=${n}&type=price&quote=usd`)
        .then((q) => q.json())
        .then((d) => (d.candles || []).map((c: any) => +c.close).filter((c: number) => c > 0) as number[])
        .catch(() => [] as number[]),
    ),
  )
  const L = Math.max(0, ...ser.map((s) => s.length))
  if (L < 2) return []
  const v: number[] = []
  for (let i = 0; i < L; i++) {
    let t = rest
    top.forEach((x, j) => {
      const s = ser[j]
      if (!s.length) t += x.usd || 0
      else t += x.n * s[Math.max(0, i - (L - s.length))]
    })
    v.push(t)
  }
  v[v.length - 1] = list.reduce((a, x) => a + (x.usd || 0), 0)
  return v
}
// Stream Pay's API with the T7 sign-in (terminal7.xyz/pay/api)
async function pay<Tp = any>(path: string, body?: unknown): Promise<{ ok: boolean; status: number; d: Tp }> {
  const s = await getSession()
  if (!s) throw new Error('Connect your wallet first')
  const r = await fetch(SITE + '/pay/api' + path, {
    method: body ? 'POST' : 'GET',
    headers: { authorization: 'Bearer ' + s.token, 'content-type': 'application/json', origin: AppConfig.origin },
    body: body ? JSON.stringify(body) : undefined,
  })
  const d = await r.json().catch(() => ({}))
  return { ok: r.ok, status: r.status, d }
}

function Spark({ v, w = 132, h = 46 }: { v: number[]; w?: number; h?: number }) {
  if (v.length < 2) return <View style={{ width: w, height: h }} />
  const lo = Math.min(...v),
    hi = Math.max(...v),
    rg = hi - lo || 1
  const X = (i: number) => ((i / (v.length - 1)) * (w - 4) + 2).toFixed(1),
    Y = (x: number) => (h - 4 - ((x - lo) / rg) * (h - 8)).toFixed(1)
  const pts = v.map((x, i) => X(i) + ',' + Y(x)).join(' '),
    col = v[v.length - 1] >= v[0] ? C.gn : C.rd
  return (
    <Svg width={w} height={h}>
      <Defs>
        <LinearGradient id="wpf" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={col} stopOpacity={0.32} />
          <Stop offset="1" stopColor={col} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Polygon points={`${X(0)},${h} ${pts} ${X(v.length - 1)},${h}`} fill="url(#wpf)" />
      <Polyline points={pts} fill="none" stroke={col} strokeWidth={1.6} strokeLinejoin="round" />
    </Svg>
  )
}
const Big = ({ v }: { v: number }) => {
  const t = money(v),
    i = t.lastIndexOf('.')
  return (
    <T w="b" size={32}>
      {t.slice(0, i)}
      <T w="b" size={20} c={C.dim}>
        {t.slice(i)}
      </T>
    </T>
  )
}
// one quiet raised tile (Profile / Settings / Add funds)
const Tile = ({ ic, t, on }: { ic: ReactNode; t: string; on: () => void }) => (
  <Pressable
    onPress={on}
    style={({ pressed }) => ({
      flex: 1,
      height: 62,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: C.ln2,
      backgroundColor: C.pn2,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      transform: [{ translateY: pressed ? 1 : 0 }],
    })}
  >
    {ic}
    <T w="m" size={12.5} c={C.txt2}>
      {t}
    </T>
  </Pressable>
)
// a stat strip split by lines (the site's .tsum)
const Sum = ({ items }: { items: [string, string][] }) => (
  <View style={{ flexDirection: 'row', borderWidth: 1, borderColor: C.ln2, borderRadius: 12, backgroundColor: C.pn2, overflow: 'hidden' }}>
    {items.map(([k, v], i) => (
      <View key={k} style={{ flex: 1, paddingVertical: 9, paddingHorizontal: 10, borderLeftWidth: i ? 1 : 0, borderLeftColor: C.ln2 }}>
        <Dim size={11.5}>{k}</Dim>
        <T w="b" size={16} numberOfLines={1} style={{ marginTop: 3 }}>
          {v}
        </T>
      </View>
    ))}
  </View>
)
const Card = ({ children, hi }: { children: ReactNode; hi?: boolean }) => (
  <View style={{ borderWidth: 1, borderColor: hi ? C.ac : C.ln2, borderRadius: 12, backgroundColor: C.pn2, padding: 11, gap: 5 }}>{children}</View>
)
const Em = ({ children }: { children: ReactNode }) => (
  <Dim size={12.5} style={{ lineHeight: 18, paddingVertical: 6 }}>
    {children}
  </Dim>
)

export function WalletSheet({ open, close, onPositions }: { open: boolean; close: () => void; onPositions: () => void }) {
  const { session, signIn, signOut } = useSession()
  const qc = useQueryClient()
  const conn = useMutation({ mutationFn: signIn, onSuccess: () => qc.invalidateQueries() })
  const w = session?.w || ''
  const [mode, setMode] = useState<'real' | 'paper'>('real')
  const [tab, setTab] = useState<'hold' | 'inbox' | 'tips' | 'refs'>('hold')
  const [rg, setRg] = useState('1D')
  const [dust, setDust] = useState(false)
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    AsyncStorage.multiGet(['t7-wmode', 't7-wtab', 't7-wrng'])
      .then((kv) => {
        const g = Object.fromEntries(kv)
        if (g['t7-wmode'] === 'paper' || g['t7-wmode'] === 'real') setMode(g['t7-wmode'])
        if (g['t7-wtab'] && ['hold', 'inbox', 'tips', 'refs'].includes(g['t7-wtab'])) setTab(g['t7-wtab'] as any)
        if (g['t7-wrng'] && RNG[g['t7-wrng']]) setRg(g['t7-wrng'])
      })
      .catch(() => {})
  }, [])
  const pick = <K extends string>(k: string, set: (v: K) => void) => (v: K) => {
    set(v)
    void AsyncStorage.setItem(k, v)
  }
  const on = !!session && open
  const sk = useQuery({ queryKey: ['seeker', w], queryFn: seekerMe, enabled: on, staleTime: 3600000 })
  const bill = useQuery({ queryKey: ['wal-billing', w], queryFn: () => req<any>('/v1/billing', { auth: true }), enabled: on, staleTime: 60000 })
  const ho = useQuery({ queryKey: ['wal-hold', w], queryFn: () => holdings(w), enabled: on && mode === 'real', staleTime: 60000 })
  const line = useQuery({
    queryKey: ['wal-pfline', w, rg, (ho.data?.list || []).length],
    queryFn: () => pfLine(ho.data!.list, rg),
    enabled: on && mode === 'real' && !!ho.data,
    staleTime: 300000,
  })
  const paper = useQuery({ queryKey: ['paper'], queryFn: paperMe, enabled: on && mode === 'paper', refetchInterval: 15000 })
  const inbox = useQuery({ queryKey: ['wal-inbox', w], queryFn: () => pay<any>('/t7/inbox'), enabled: on && mode === 'real' && tab === 'inbox' })
  const tips = useQuery({ queryKey: ['wal-tips', w], queryFn: () => pay<any>('/me/alerts'), enabled: on && mode === 'real' && tab === 'tips' })
  const refs = useQuery({ queryKey: ['wal-refs', w], queryFn: () => req<any>('/ref/me', { auth: true }), enabled: on && mode === 'real' && tab === 'refs' })
  const [reply, setReply] = useState<Record<string, string>>({})
  const sendReply = useMutation({
    mutationFn: async (id: string) => {
      const r = await pay('/t7/inbox/' + encodeURIComponent(id), { action: 'reply', text: (reply[id] || '').trim() })
      if (!r.ok) throw new Error((r.d as any)?.error || 'Could not send')
    },
    onSuccess: () => void inbox.refetch(),
  })
  // on screen = read (as the site)
  useEffect(() => {
    const items: any[] = inbox.data?.d?.items || []
    for (const o of items) if (!o.read_at) void pay('/t7/inbox/' + encodeURIComponent(o.id), { action: 'read' }).catch(() => {})
  }, [inbox.data])

  const site = (p: string) => void Linking.openURL(SITE + p)
  const go = (p: string, web: string) => {
    close()
    if (INAPP) goPage(p)
    else site(web)
  }
  const d = ho.data && Array.isArray(ho.data.list) ? ho.data : undefined
  const tot = d ? d.list.reduce((n, x) => n + (x.usd || 0), 0) : 0
  let chg: number | null = null,
    chp: number | null = null
  const v = line.data || []
  if (v.length > 1) {
    chg = v[v.length - 1] - v[0]
    chp = v[0] > 0 ? (chg / v[0]) * 100 : null
  } else if (d && rg === '1D') {
    let a = 0
    chg = 0
    for (const x of d.list)
      if (x.usd && x.ch != null) {
        const was = x.usd / (1 + x.ch / 100)
        chg += x.usd - was
        a += was
      } else if (x.usd) a += x.usd
    chp = a > 0 ? (chg / a) * 100 : null
  }
  const plan = bill.data
  const pn: Record<string, string> = { free: 'Free', trader: 'Trader', builder: 'Builder', bot: 'Pro', pro: 'Max' }
  const planTxt = plan ? (plan.staff ? 'MAX' : plan.tier === 'free' ? 'FREE · PLANS' : (pn[plan.tier] || plan.tier).toUpperCase()) : ''
  const P = paper.data

  return (
    <Sheet open={open} close={close} title="Wallet" full>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        {!session ? (
          <>
            <T w="b" size={17}>
              Connect your wallet
            </T>
            <Dim size={14} style={{ lineHeight: 20 }}>
              Your phone’s wallet signs one message to prove it’s yours. Nothing is sent and no funds move. You get a paper
              wallet with 100 SOL to trade any coin, and your real wallet’s holdings here.
            </Dim>
            <Btn title="Connect wallet" busy={conn.isPending} onPress={() => conn.mutate()} />
            <Err e={conn.error} />
          </>
        ) : (
          <>
            {/* the site's panel header: address + copy, the plan chip, sign out */}
            <Row gap={8}>
              <View style={{ flex: 1, minWidth: 0 }}>
                {sk.data?.skr ? (
                  <T w="b" size={16} numberOfLines={1}>
                    {sk.data.skr}
                  </T>
                ) : null}
                <Row gap={8}>
                  <Pressable
                    onPress={() => {
                      void Clipboard.setStringAsync(w)
                      setCopied(true)
                      setTimeout(() => setCopied(false), 1400)
                    }}
                    hitSlop={6}
                  >
                    <Row gap={6}>
                      <T w="b" size={sk.data?.skr ? 13 : 16} c={sk.data?.skr ? C.txt2 : undefined}>
                        {copied ? 'Copied' : short(w)}
                      </T>
                      <Ic n="copy" size={14} c={C.dim} />
                    </Row>
                  </Pressable>
                  {sk.data?.sgt && (
                    <View style={{ paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, backgroundColor: C.ac }}>
                      <T w="b" size={10.5} c={C.onAc}>
                        SEEKER
                      </T>
                    </View>
                  )}
                  {planTxt ? (
                    <Pressable onPress={() => go('/account', '/account/')} hitSlop={6}>
                      <T w="b" size={11.5} c={C.am}>
                        {planTxt}
                      </T>
                    </Pressable>
                  ) : null}
                </Row>
              </View>
              <Pressable
                onPress={() => {
                  void signOut()
                  close()
                }}
                hitSlop={8}
                accessibilityLabel="Disconnect"
                style={{ paddingHorizontal: 10, height: 34, borderRadius: 10, justifyContent: 'center', backgroundColor: C.pn2 }}
              >
                <T w="m" size={12.5} c={C.txt2}>
                  Sign out
                </T>
              </Pressable>
            </Row>

            <Seg
              items={[
                ['real', 'Real wallet'],
                ['paper', 'Paper wallet'],
              ]}
              on={mode}
              set={pick<'real' | 'paper'>('t7-wmode', setMode)}
              caps={false}
            />

            {mode === 'real' ? (
              <>
                {/* the balance: big total, its change, the range and its line */}
                <Row gap={10} style={{ alignItems: 'flex-end' }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    {d ? <Big v={tot} /> : <T w="b" size={32} c={C.dim}>…</T>}
                    <Row gap={8} style={{ marginTop: 2 }}>
                      {chg != null && (
                        <T w="s" size={13} c={upDn(chg)}>
                          {(chg >= 0 ? '+' : '-') + money(Math.abs(chg))}
                          {chp != null ? ` (${chg >= 0 ? '+' : '-'}${Math.abs(chp).toFixed(2)}%)` : ''}
                        </T>
                      )}
                      <Pressable
                        onPress={() => {
                          const ks = Object.keys(RNG)
                          pick<string>('t7-wrng', setRg)(ks[(ks.indexOf(rg) + 1) % ks.length])
                        }}
                        hitSlop={8}
                        style={{ paddingHorizontal: 8, height: 22, borderRadius: 7, justifyContent: 'center', backgroundColor: C.pn2 }}
                      >
                        <T w="b" size={11.5} c={C.txt2}>
                          {rg} ›
                        </T>
                      </Pressable>
                    </Row>
                  </View>
                  <Spark v={v} />
                </Row>
                <Err e={ho.error} />
                <Row gap={8}>
                  <Tile ic={<Ic n="profile" size={19} c={C.ac2} />} t="Profile" on={() => go('/profile/' + w, '/profile/' + w)} />
                  <Tile ic={<Ic n="settings" size={19} c={C.ac2} />} t="Settings" on={() => go('/account', '/account/')} />
                  <Tile ic={<Ic n="plus" size={19} c={C.ac2} />} t="Add funds" on={() => site('/pay/funds')} />
                </Row>
                <Seg
                  items={[
                    ['hold', 'Holdings'],
                    ['inbox', 'Inbox'],
                    ['tips', 'Tips'],
                    ['refs', 'Referrals'],
                  ]}
                  on={tab}
                  set={pick<'hold' | 'inbox' | 'tips' | 'refs'>('t7-wtab', setTab)}
                  caps={false}
                  small
                />
                {tab === 'hold' &&
                  (!d ? (
                    <Em>{ho.isLoading ? 'Reading your wallet…' : 'Unavailable right now. Try again in a moment.'}</Em>
                  ) : (
                    <View>
                      <Dim size={12}>Holdings ({d.list.length})</Dim>
                      {d.list
                        .filter((x) => dust || x.usd == null || x.usd >= 0.01 || x.m === SOL)
                        .map((x) => (
                          <Pressable
                            key={x.m}
                            onPress={() => {
                              close()
                              openCoin(x.m)
                            }}
                            style={({ pressed }) => ({
                              flexDirection: 'row',
                              alignItems: 'center',
                              gap: 10,
                              paddingVertical: 9,
                              borderBottomWidth: 1,
                              borderBottomColor: C.ln,
                              opacity: pressed ? 0.7 : 1,
                            })}
                          >
                            <Logo uri={x.icon} size={34} fallback={x.sym} />
                            <View style={{ flex: 1, minWidth: 0 }}>
                              <Row gap={4}>
                                <T w="b" size={14.5} numberOfLines={1} style={{ flexShrink: 1 }}>
                                  {x.sym}
                                </T>
                                {x.ok && <Ic n="check" size={13} c={C.ac2} />}
                              </Row>
                              <Row gap={6}>
                                <Dim size={12}>{x.px ? px(x.px) : ''}</Dim>
                                {x.ch != null && (
                                  <T w="s" size={11.5} c={upDn(x.ch)}>
                                    {(x.ch > 0 ? '+' : '') + x.ch.toFixed(2)}%
                                  </T>
                                )}
                              </Row>
                            </View>
                            <View style={{ alignItems: 'flex-end' }}>
                              <T w="b" size={14.5}>
                                {x.usd == null ? 'no price' : money(x.usd)}
                              </T>
                              <Dim size={12}>{amt(x.n)}</Dim>
                            </View>
                          </Pressable>
                        ))}
                      {d.list.some((x) => x.usd != null && x.usd < 0.01 && x.m !== SOL) && (
                        <Btn
                          title={(dust ? 'Hide ' : 'Show ') + d.list.filter((x) => x.usd != null && x.usd < 0.01 && x.m !== SOL).length + ' small balances'}
                          kind="sec"
                          size="s"
                          onPress={() => setDust(!dust)}
                        />
                      )}
                      {d.extra > 0 && <Em>+ {d.extra.toLocaleString('en-US')} more tokens not listed.</Em>}
                      {!d.list.length && <Em>Nothing in this wallet yet.</Em>}
                    </View>
                  ))}
                {tab === 'inbox' &&
                  (() => {
                    const D = inbox.data?.d
                    if (!D) return <Em>{inbox.isLoading ? '…' : 'Unavailable right now. Try again in a moment.'}</Em>
                    if (!D.account)
                      return <Em>No messages. With a Stream Pay page, people can pay to send you a private message, and they land here.</Em>
                    if (!(D.items || []).length)
                      return <Em>{D.dm?.on ? `No messages yet. People pay $${D.dm.usd} to message you from your profile.` : 'No messages yet. Paid messages are off: turn them on in Stream Pay settings.'}</Em>
                    return (
                      <View style={{ gap: 8 }}>
                        {D.items.map((o: any) => (
                          <Card key={o.id} hi={!o.read_at}>
                            <Row gap={8}>
                              <T w="b" size={13.5} style={{ flex: 1 }} numberOfLines={1}>
                                {o.from_name || 'anon'}
                              </T>
                              <Dim size={11.5}>{ago(o.paid_at)}</Dim>
                              <T w="b" size={13} c={C.gn}>
                                ${o.usd}
                              </T>
                            </Row>
                            <T size={13.5}>{o.text}</T>
                            {o.reply ? (
                              <View style={{ borderLeftWidth: 2, borderLeftColor: C.ac, paddingLeft: 8, marginTop: 4 }}>
                                <Dim size={11}>Your reply</Dim>
                                <T size={13}>{o.reply}</T>
                              </View>
                            ) : (
                              <Row gap={6} style={{ marginTop: 4 }}>
                                <TextInput
                                  value={reply[o.id] || ''}
                                  onChangeText={(t) => setReply({ ...reply, [o.id]: t })}
                                  placeholder="Reply once, free"
                                  placeholderTextColor={C.dim}
                                  maxLength={500}
                                  style={{ flex: 1, height: 38, borderRadius: 10, borderWidth: 1, borderColor: C.ln2, backgroundColor: C.bg, color: C.ink, paddingHorizontal: 10, fontSize: 14 }}
                                />
                                <Btn title="Send" size="s" busy={sendReply.isPending && sendReply.variables === o.id} onPress={() => (reply[o.id] || '').trim() && sendReply.mutate(o.id)} />
                              </Row>
                            )}
                          </Card>
                        ))}
                        <Err e={sendReply.error} />
                      </View>
                    )
                  })()}
                {tab === 'tips' &&
                  (() => {
                    const r = tips.data
                    if (!r) return <Em>{tips.isLoading ? '…' : 'Unavailable right now. Try again in a moment.'}</Em>
                    if (r.status === 404) return <Em>No tips yet. A Stream Pay page lets people tip you on stream or straight to your wallet, from your profile too.</Em>
                    const D = r.d || {}
                    const ST: Record<string, string> = { held: 'Held', queued: 'Up next', quiet: 'Not on stream', skipped: 'Skipped', rejected: 'Rejected' }
                    return (
                      <View style={{ gap: 8 }}>
                        <Sum
                          items={[
                            ['This stream', money(D.stats?.stream?.usd || 0)],
                            ['24 h', money(D.stats?.day?.usd || 0)],
                            ['All time', money(D.total?.usd || 0)],
                          ]}
                        />
                        {(D.alerts || []).map((o: any) => (
                          <Card key={o.id}>
                            <Row gap={8}>
                              <T w="b" size={13.5} style={{ flex: 1 }} numberOfLines={1}>
                                {o.from_name || 'anon'}
                              </T>
                              <Dim size={11.5}>{ago(o.paid_at)}</Dim>
                              {ST[o.alert] ? <Dim size={11}>{ST[o.alert]}</Dim> : null}
                              <T w="b" size={13} c={C.gn}>
                                ${o.usd}
                              </T>
                            </Row>
                            {o.text ? <T size={13.5}>{o.text}</T> : null}
                          </Card>
                        ))}
                        {!(D.alerts || []).length && <Em>No tips yet.</Em>}
                      </View>
                    )
                  })()}
                {tab === 'refs' &&
                  (() => {
                    const r = refs.data
                    if (!r) return <Em>{refs.isLoading ? '…' : 'Unavailable right now. Try again in a moment.'}</Em>
                    const bought = (r.api?.w || 0) + (r.stream?.w || 0)
                    const c30 = (r.clickDays || []).reduce((a: number, x: any) => a + x.n, 0)
                    return (
                      <View style={{ gap: 8 }}>
                        <Sum
                          items={[
                            ['Clicks', String(r.clicks || 0)],
                            ['Signed up', String(r.n || 0)],
                            ['Bought', String(bought)],
                            ['Swapped', money(r.swaps?.usd || 0, 0)],
                          ]}
                        />
                        <Pressable onPress={() => void Clipboard.setStringAsync(r.link)}>
                          <Card>
                            <Dim size={11.5}>Your referral link (tap to copy)</Dim>
                            <T w="b" size={13.5} numberOfLines={1}>
                              {String(r.link || '').replace(/^https:\/\//, '')}
                            </T>
                          </Card>
                        </Pressable>
                        <Dim size={12}>
                          {c30} click{c30 === 1 ? '' : 's'} in the last 30 days · a click = one browser opening your link, once a day
                        </Dim>
                        {(r.people || []).map((p: any) => (
                          <Card key={p.w + p.at}>
                            <Row gap={8}>
                              <T w="b" size={13.5} style={{ flex: 1 }}>
                                {p.w}
                              </T>
                              <Dim size={11.5}>{ago(p.at)}</Dim>
                            </Row>
                            <Dim size={12.5}>
                              {p.buys?.length ? p.buys.map((b: any) => (b.kind === 'api' ? 'API ' : 'Stream Pay ') + String(b.plan || '').toUpperCase() + ' ' + money(b.usd || 0)).join(' · ') : 'No plan yet'} ·{' '}
                              {money(p.swapUsd || 0, 0)} swapped
                            </Dim>
                          </Card>
                        ))}
                        {!(r.people || []).length && <Em>Nobody has signed up with your link yet.</Em>}
                      </View>
                    )
                  })()}
                <Pressable onPress={() => site('/pay/dashboard')}>
                  <Card>
                    <Row gap={8}>
                      <T size={13} style={{ flex: 1 }}>
                        Stream Pay: your tip page + dashboard
                      </T>
                      <T w="b" size={12.5} c={C.ac2}>
                        Open ›
                      </T>
                    </Row>
                  </Card>
                </Pressable>
              </>
            ) : (
              <>
                {/* PAPER: the 100 SOL paper wallet, never on chain */}
                <View>
                  <Row gap={8}>
                    <Dim size={12}>PAPER WALLET</Dim>
                    <View style={{ paddingHorizontal: 6, paddingVertical: 1, borderRadius: 5, backgroundColor: C.am + '26' }}>
                      <T w="b" size={10.5} c={C.am}>
                        PAPER
                      </T>
                    </View>
                  </Row>
                  <T w="b" size={32}>
                    {P ? P.eq.toFixed(2) + ' SOL' : '…'}
                  </T>
                  {P && (
                    <T w="s" size={13} c={upDn(P.pnl)}>
                      {(P.pnl >= 0 ? '+' : '') + P.pnl.toFixed(2)} SOL ({(P.pct >= 0 ? '+' : '') + P.pct.toFixed(2)}%) since its start
                      {P.solUsd ? ' · ' + money(P.eq * P.solUsd) : ''}
                    </T>
                  )}
                </View>
                <Err e={paper.error} />
                {P && (
                  <Sum
                    items={[
                      ['Cash', P.sol.toFixed(2) + ' SOL'],
                      ['In coins', Math.max(0, P.eq - P.sol).toFixed(2) + ' SOL'],
                      ['Open', String(P.pos.length)],
                    ]}
                  />
                )}
                {P && P.xr?.n ? (
                  <Card>
                    <Dim size={11.5}>SWAP X-RAY · YOUR FILLS VS COINGECKO</Dim>
                    <T size={13.5}>
                      {P.xr.n} fill{P.xr.n === 1 ? '' : 's'} graded
                      {P.xr.cg != null ? ' · ' + (P.xr.cg >= 0 ? '+' : '') + P.xr.cg.toFixed(2) + '% vs CoinGecko' : ''}
                      {P.xr.jup != null ? ' · ' + (P.xr.jup >= 0 ? '+' : '') + P.xr.jup.toFixed(2) + '% vs Jupiter' : ''}
                    </T>
                  </Card>
                ) : null}
                {P && (
                  <View>
                    <Dim size={12}>Positions ({P.pos.length})</Dim>
                    {P.pos.map((p) => (
                      <Pressable
                        key={p.id}
                        onPress={() => {
                          close()
                          openCoin(p.m)
                        }}
                        style={({ pressed }) => ({
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 10,
                          paddingVertical: 9,
                          borderBottomWidth: 1,
                          borderBottomColor: C.ln,
                          opacity: pressed ? 0.7 : 1,
                        })}
                      >
                        <Logo uri={p.i} size={34} fallback={p.s} />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <T w="b" size={14.5} numberOfLines={1}>
                            ${p.s}
                          </T>
                          <Dim size={12}>
                            {({ spot: 'Spot', perp: 'Leverage', grid: 'Grid', lp: 'Range', bot: 'Bot', order: 'Limit order' } as any)[p.k] || p.k}
                            {p.now && p.px ? ' · ' + (p.now / p.px).toFixed(2) + 'x' : ''}
                          </Dim>
                        </View>
                        <View style={{ alignItems: 'flex-end' }}>
                          <T w="b" size={14.5}>
                            {p.v != null ? p.v.toFixed(3) + ' SOL' : (p.sol || 0).toFixed(3) + ' SOL'}
                          </T>
                          {p.pnl != null && (
                            <T w="s" size={12} c={upDn(p.pnl)}>
                              {(p.pnl >= 0 ? '+' : '') + p.pnl.toFixed(3)} SOL
                            </T>
                          )}
                        </View>
                      </Pressable>
                    ))}
                    {!P.pos.length && <Em>No open positions. Every coin page has a Buy / Sell sheet: pick Paper and trade with the 100 SOL.</Em>}
                  </View>
                )}
                <Btn
                  title="Open positions"
                  onPress={() => {
                    close()
                    onPositions()
                  }}
                />
                <Dim size={12} style={{ textAlign: 'center' }}>
                  Paper trading: every fill is a real Jupiter quote, nothing is ever sent on chain.
                </Dim>
              </>
            )}
          </>
        )}
      </ScrollView>
    </Sheet>
  )
}
