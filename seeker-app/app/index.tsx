// The Degen terminal, laid out as terminal7.xyz/degen on a phone: the header and the coins sliding by, the coin (name, price,
// 5m / 1h / 6h / 24h, its numbers), the chart with the levels where leverage would be liquidated, then POSITIONS · TRADES ·
// OVERVIEW · CLOBr · CHAT, and the floating BUY bar with the four Long Tail tools. Everything trades the 100 SOL paper wallet.
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useQuery } from '@tanstack/react-query'
import * as Clipboard from 'expo-clipboard'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Animated, BackHandler, Linking, Pressable, RefreshControl, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { C } from '@/constants/theme'
import { PriceChart } from '@/components/chart'
import { CoinSheet, ListK, useList } from '@/components/coins'
import { ChatTab } from '@/components/chat'
import { ClobrTab } from '@/components/clobr'
import { Positions } from '@/components/dock'
import { useLive } from '@/components/live'
import { OverviewTab } from '@/components/overview'
import { TradesTab } from '@/components/tape'
import { Header, Ticker } from '@/components/header'
import { Ic, LT_TOOLS, LTK, LTLogo } from '@/components/icons'
import { LTNav, LTView } from '@/components/ltview'
import { MenuSheet } from '@/components/menu'
import { SOLM, TradeSheet } from '@/components/trade'
import { Chip, Dim, Logo, Row, Seg, T, upDn } from '@/components/ui'
import { UpdateBar } from '@/components/update'
import { asset, candles, derivs, TF, vol24 } from '@/utils/api'
import { pct, px, short, usd } from '@/utils/fmt'

type Dock = 'pos' | 'tape' | 'ov' | 'clobr' | 'chat'
type TFK = keyof typeof TF
const AUTO = (createdAt?: string): TFK => {
  const age = createdAt ? (Date.now() - Date.parse(createdAt)) / 3.6e6 : 1e9
  return age < 2 ? '1m' : age < 12 ? '5m' : age < 72 ? '15m' : '15m'
}

export default function Terminal() {
  const ins = useSafeAreaInsets()
  const p = useLocalSearchParams<{ m?: string }>()
  const [m, setM] = useState<string>(p.m || SOLM)
  const [tf, setTf] = useState<TFK | 'auto'>('auto')
  const [tfOpen, setTfOpen] = useState(false)
  const [mode, setMode] = useState<'line' | 'candle'>('line')
  const [heat, setHeat] = useState(true)
  const [dock, setDock] = useState<Dock>('pos')
  const [buy, setBuy] = useState(false)
  const [coins, setCoins] = useState<null | 'list' | 'find'>(null)
  const [menu, setMenu] = useState(false)
  const [lk, setLk] = useState<ListK>('trend')
  const [lp, setLp] = useState('stonkfun')
  const [copied, setCopied] = useState(false)
  // the terminal or one of the four Long Tail tools: all in this one screen, so the header and the bottom bar stay put and a
  // switch is instant (the terminal stays mounted under a tool, scrolled where it was)
  const [view, setView] = useState<'term' | LTK>('term')
  const [fade] = useState(() => new Animated.Value(1))
  const toolSv = useRef<any>(null)
  const go = (v: 'term' | LTK) => {
    setView(v)
    toolSv.current?.scrollTo?.({ y: 0, animated: false })
    fade.setValue(0.55)
    Animated.timing(fade, { toValue: 1, duration: 180, useNativeDriver: true }).start()
  }
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (view === 'term') return false
      go('term')
      return true
    })
    return () => sub.remove()
  })

  // a coin handed over from another page (the brain, Long Tail): follow it
  const [pm, setPm] = useState(p.m)
  if (p.m !== pm) {
    setPm(p.m)
    if (p.m) setM(p.m)
  }
  useEffect(() => {
    AsyncStorage.getItem('t7-coin').then((x) => !p.m && x && setM(x))
    AsyncStorage.getItem('t7-list').then((x) => {
      if (!x) return
      try {
        const j = JSON.parse(x)
        if (j.k) setLk(j.k)
        if (j.lp != null) setLp(j.lp)
      } catch {}
    })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const pick = (x: string) => {
    if (view !== 'term') go('term')
    setM(x)
    AsyncStorage.setItem('t7-coin', x)
  }
  const setList = (k: ListK, l: string) => {
    setLk(k)
    setLp(l)
    AsyncStorage.setItem('t7-list', JSON.stringify({ k, lp: l }))
  }
  const list = useList(lk === 'new' ? 'trend' : lk, lp)
  const a = useQuery({ queryKey: ['asset', m], queryFn: () => asset(m), refetchInterval: 15000 })
  const A = a.data
  const ctf: TFK = tf === 'auto' ? AUTO(A?.createdAt) : tf
  const cs = useQuery({ queryKey: ['candles', m, ctf], queryFn: () => candles(m, ctf), refetchInterval: 20000 })
  const dv = useQuery({ queryKey: ['derivs', m], queryFn: () => derivs(m), refetchInterval: 60000 })
  const D = dv.data && (!dv.data.m || dv.data.m === m) ? dv.data : null
  const L = useLive(m, D)
  const perp = !!D?.oi || m === SOLM
  const ch24 = A?.stats24h?.priceChange
  const chips: [string, number | undefined][] = [
    ['5m', A?.stats5m?.priceChange],
    ['1h', A?.stats1h?.priceChange],
    ['6h', A?.stats6h?.priceChange],
    ['24h', ch24],
  ]
  const stats: [string, string, number?][] = [
    ['Market cap', usd(A?.mcap)],
    ['Volume 24h', usd(vol24(A))],
    ['Liquidity', usd(A?.liquidity)],
    ['Holders', A?.holderCount?.toLocaleString() || '—'],
    ...((D?.oi
      ? [
          ['Open interest', usd(D.oi), D.oi24],
          ['Funding / year', pct((D.f || 0) * 24 * 365 * 100)],
        ]
      : [
          ['Organic', A?.organicScore != null ? Math.round(A.organicScore) + '/100' : '—'],
          ['Holders 24h', pct(A?.stats24h?.holderChange)],
        ]) as [string, string, number?][]),
  ]
  const refresh = () => {
    void a.refetch()
    void cs.refetch()
    void dv.refetch()
  }
  const tb = (child: React.ReactNode, on: () => void, act?: boolean, flex?: number) => (
    <Pressable
      onPress={on}
      style={{
        height: 36,
        minWidth: 40,
        paddingHorizontal: 10,
        borderRadius: 10,
        borderWidth: 1,
        borderColor: act ? C.ac : C.ln2,
        backgroundColor: act ? C.on : C.pn2,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: 4,
        flex,
      }}
    >
      {child}
    </Pressable>
  )
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Header
        onMenu={() => setMenu(true)}
        onSearch={() => setCoins('find')}
        onBrain={() => router.push('/brain' as any)}
        onWallet={() => {
          go('term')
          setDock('pos')
        }}
        onHome={() => go('term')}
      />
      <Ticker list={list.data} onPick={pick} />
      {view !== 'term' && (
        <Animated.View style={{ flex: 1, opacity: fade }}>
          <LTNav.Provider
            value={{
              open: (x?: string) => {
                if (x) pick(x)
                go('term')
              },
            }}
          >
            <ScrollView ref={toolSv} contentContainerStyle={{ paddingBottom: 110 + ins.bottom }}>
              <LTView k={view} />
            </ScrollView>
          </LTNav.Provider>
        </Animated.View>
      )}
      <Animated.ScrollView
        style={view !== 'term' ? { display: 'none' } : { opacity: fade }}
        contentContainerStyle={{ paddingBottom: 110 + ins.bottom }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} tintColor={C.dim} />}
      >
        <UpdateBar />
        {/* the coin */}
        <View style={{ padding: 16, paddingBottom: 12, gap: 12 }}>
          <Row gap={12}>
            <Pressable onPress={() => setCoins('list')}>
              <Logo uri={A?.icon} size={48} fallback={A?.symbol} />
            </Pressable>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Pressable onPress={() => setCoins('list')}>
                <Row gap={4}>
                  <T w="b" size={23} numberOfLines={1} style={{ flexShrink: 1 }}>
                    {A?.symbol || '…'}
                  </T>
                  <Ic n="chev" size={20} c={C.txt2} />
                </Row>
              </Pressable>
              <Row gap={12} style={{ marginTop: 2 }}>
                <Pressable
                  onPress={async () => {
                    await Clipboard.setStringAsync(m)
                    setCopied(true)
                    setTimeout(() => setCopied(false), 1200)
                  }}
                >
                  <Row gap={5}>
                    <T size={13.5} c={C.dim}>
                      {copied ? 'Copied' : short(m)}
                    </T>
                    <Ic n="copy" size={14} c={C.dim} />
                  </Row>
                </Pressable>
                <Pressable onPress={() => Linking.openURL('https://solscan.io/token/' + m)} hitSlop={8}>
                  <Ic n="out" size={15} c={C.dim} />
                </Pressable>
                <Pressable
                  onPress={() =>
                    Linking.openURL(
                      'https://x.com/search?q=' + encodeURIComponent('$' + (A?.symbol || '') + ' OR ' + m) + '&f=live',
                    )
                  }
                  hitSlop={8}
                >
                  <Ic n="search" size={15} c={C.dim} />
                </Pressable>
              </Row>
            </View>
            <T w="b" size={27} c={upDn(ch24)}>
              {px(A?.usdPrice)}
            </T>
          </Row>
          <Row gap={6}>
            {chips.map(([k, v]) => (
              <View
                key={k}
                style={{
                  flex: 1,
                  height: 26,
                  borderRadius: 8,
                  backgroundColor: C.pn2,
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexDirection: 'row',
                  gap: 5,
                }}
              >
                <T w="m" size={12.5} c={C.dim}>
                  {k}
                </T>
                <T w="s" size={12.5} c={upDn(v)}>
                  {pct(v)}
                </T>
              </View>
            ))}
          </Row>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>
            {stats.map(([k, v, ch]) => (
              <View key={k} style={{ width: '33.33%' }}>
                <T size={12.5} c={C.dim}>
                  {k}
                </T>
                <T w="b" size={15.5}>
                  {v}
                  {ch != null && (
                    <T w="s" size={12} c={upDn(ch)}>
                      {' '}
                      {pct(ch)}
                    </T>
                  )}
                </T>
              </View>
            ))}
          </View>
        </View>

        {/* the chart */}
        <View style={{ borderTopWidth: 1, borderTopColor: C.ln, backgroundColor: C.pn }}>
          <Row gap={7} style={{ paddingHorizontal: 12, paddingVertical: 10 }}>
            {tb(
              <>
                <T w="m" size={13}>
                  {tf === 'auto' ? 'Auto ' + ctf : ctf}
                </T>
                <Ic n="chev" size={14} c={C.txt2} />
              </>,
              () => setTfOpen(!tfOpen),
              tfOpen || tf === 'auto',
            )}
            {tb(<Ic n={mode === 'line' ? 'candle' : 'line'} size={18} c={C.txt2} />, () =>
              setMode(mode === 'line' ? 'candle' : 'line'),
            )}
            {tb(
              <>
                <Ic n="heat" size={17} c={heat ? C.ac2 : C.txt2} />
                <T w="s" size={12.5} c={heat ? (C.dark ? C.ac2 : C.ac) : C.txt2}>
                  Liquidations
                </T>
              </>,
              () => setHeat(!heat),
              heat,
            )}
            <View style={{ flex: 1 }} />
            {tb(<Ic n="refresh" size={17} c={C.txt2} />, refresh)}
          </Row>
          {tfOpen && (
            <Row gap={7} style={{ paddingHorizontal: 12, paddingBottom: 10, flexWrap: 'wrap' }}>
              {(['auto', ...Object.keys(TF)] as (TFK | 'auto')[]).map((k) => (
                <Chip
                  key={k}
                  on={tf === k}
                  onPress={() => {
                    setTf(k)
                    setTfOpen(false)
                  }}
                >
                  {k === 'auto' ? 'Auto' : k}
                </Chip>
              ))}
            </Row>
          )}
          <View style={{ paddingLeft: 6 }}>
            <PriceChart data={cs.data || []} height={330} mode={mode} liq={heat ? D?.liq?.top : undefined} />
          </View>
          <Row
            style={{
              paddingHorizontal: 12,
              paddingVertical: 8,
              borderTopWidth: 1,
              borderTopColor: C.ln,
              flexWrap: 'wrap',
            }}
          >
            <Row gap={5}>
              <View style={{ width: 14, height: 2, backgroundColor: C.line }} />
              <T size={12} c={C.dim}>
                ${A?.symbol || ''}
              </T>
            </Row>
            {heat && !!D?.liq?.top?.length && (
              <Row gap={5}>
                <View style={{ width: 7, height: 6, backgroundColor: C.gn }} />
                <View style={{ width: 7, height: 6, backgroundColor: C.rd, marginLeft: -5 }} />
                <T size={12} c={C.dim}>
                  Leverage that would be liquidated here (estimate)
                </T>
              </Row>
            )}
          </Row>
        </View>

        {/* the dock */}
        <View style={{ padding: 12, gap: 14 }}>
          <Seg
            items={[
              ['pos', 'Positions'],
              ['tape', 'Trades'],
              ['ov', 'Overview'],
              ['clobr', 'CLOBr'],
              ['chat', 'Chat'],
            ]}
            on={dock}
            set={setDock}
          />
          {dock === 'pos' && <Positions openCoin={pick} />}
          {dock === 'tape' && <TradesTab L={L} d={D} a={A} sym={A?.symbol || 'COIN'} />}
          {dock === 'ov' && <OverviewTab key={m} m={m} a={A} d={D} />}
          {dock === 'clobr' && <ClobrTab key={m} m={m} sym={A?.symbol || ''} price={A?.usdPrice} />}
          {dock === 'chat' && <ChatTab key={m} m={m} sym={A?.symbol || ''} />}
          <Dim size={11.5} style={{ textAlign: 'center' }}>
            Degen Emulator · paper trading only, nothing is sent on chain · not advice
          </Dim>
        </View>
      </Animated.ScrollView>

      {/* the floating bar: BUY + the four Long Tail tools */}
      <View
        style={{
          position: 'absolute',
          left: 12,
          right: 12,
          bottom: 10 + ins.bottom,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          padding: 6,
          borderRadius: 24,
          backgroundColor: C.glass,
          borderWidth: 1,
          borderColor: C.ln2,
          shadowColor: '#000',
          shadowOpacity: 0.35,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 6 },
          elevation: 12,
        }}
      >
        <Pressable
          onPress={() => setBuy(true)}
          style={({ pressed }) => ({
            flex: 1,
            height: 50,
            borderRadius: 18,
            backgroundColor: C.ac,
            alignItems: 'center',
            justifyContent: 'center',
            borderTopWidth: 1,
            borderTopColor: 'rgba(255,255,255,0.25)',
            transform: [{ scale: pressed ? 0.97 : 1 }],
          })}
        >
          <T w="b" size={17} c={C.onAc} numberOfLines={1}>
            BUY {(A?.symbol || '').slice(0, 10)}
          </T>
        </Pressable>
        {LT_TOOLS.map(([k, n]) => (
          <Pressable
            key={k}
            accessibilityLabel={n}
            onPress={() => go(view === k ? 'term' : k)}
            style={({ pressed }) => ({
              width: 46,
              height: 46,
              borderRadius: 16,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: view === k ? C.on : pressed ? C.pn3 : 'transparent',
              borderWidth: view === k ? 1 : 0,
              borderColor: C.ac,
            })}
          >
            <LTLogo k={k} size={27} />
          </Pressable>
        ))}
      </View>

      <TradeSheet open={buy} close={() => setBuy(false)} m={m} a={A} perp={perp} buyList={list.data} />
      <CoinSheet
        open={!!coins}
        focus={coins === 'find'}
        close={() => setCoins(null)}
        pick={pick}
        k={lk}
        setK={(k) => setList(k, lp)}
        lp={lp}
        setLp={(l) => setList(lk, l)}
      />
      <MenuSheet open={menu} close={() => setMenu(false)} openCoins={() => setCoins('list')} onTool={go} />
    </View>
  )
}
