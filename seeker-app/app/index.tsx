// The Degen terminal, laid out as terminal7.xyz/degen on a phone: the header and the coins sliding by, the coin (name, price,
// 5m / 1h / 6h / 24h, its numbers), the chart with the levels where leverage would be liquidated, then POSITIONS · TRADES ·
// OVERVIEW · CLOBr · CHAT, and the floating BUY bar with the four Long Tail tools. Everything trades the 100 SOL paper wallet.
import Svg, { Path } from 'react-native-svg'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useQuery } from '@tanstack/react-query'
import * as Clipboard from 'expo-clipboard'
import { router, useLocalSearchParams } from 'expo-router'
import { cryptoOf, stockOf } from '@/utils/assets'
import { goPage } from '@/utils/nav'
import { useEffect, useRef, useState } from 'react'
import {
  Animated,
  BackHandler,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  useWindowDimensions,
  View,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { C } from '@/constants/theme'
import { LEVC, PriceChart } from '@/components/chart'
import { IND } from '@/components/ind'
import { CoinSheet, ListK, useList } from '@/components/coins'
import { ChatTab } from '@/components/chat'
import { ClobrTab } from '@/components/clobr'
import { Positions } from '@/components/dock'
import { useLive } from '@/components/live'
import { OverviewTab } from '@/components/overview'
import { TradesTab } from '@/components/tape'
import { Header, Ticker } from '@/components/header'
import { WalletSheet } from '@/components/wallet'
import { Rise } from '@/components/motion'
import { Ic, LT_TOOLS, LTK, LTLogo } from '@/components/icons'
import { LTNav, LTView } from '@/components/ltview'
import { MenuSheet } from '@/components/menu'
import { SOLM, TradeSheet } from '@/components/trade'
import { Chip, Dim, Logo, Row, Seg, T, upDn } from '@/components/ui'
import { UpdateBar } from '@/components/update'
import { toggleWatch, useWatch } from '@/features/watch'
import { chartMarks, depth as depthQ, jupPerps, liqmap, asset, candles, derivs, TF, vol24 } from '@/utils/api'
import { pct, px, short, usd } from '@/utils/fmt'

type Dock = 'pos' | 'tape' | 'ov' | 'clobr' | 'chat'
type TFK = keyof typeof TF
const AUTO = (createdAt?: string): TFK => {
  const age = createdAt ? (Date.now() - Date.parse(createdAt)) / 3.6e6 : 1e9
  return age < 2 ? '1m' : age < 12 ? '5m' : age < 72 ? '15m' : '15m'
}

const T7I: [string, string][] = [
  ['big', 'Big trades'],
  ['pay', 'Holder payouts'],
  ['real', 'REAL calls'],
  ['sig', 'T7 signals'],
  ['box', 'Consolidation box'],
  ['fan', 'Auto pitchfan'],
  ['dd', 'Under 48 h high'],
]
const Leg = ({ c, t }: { c: string; t: string }) => (
  <Row gap={5}>
    <View style={{ width: 14, height: 2, backgroundColor: c }} />
    <T size={12} c={C.dim}>
      {t}
    </T>
  </Row>
)

export default function Terminal() {
  const ins = useSafeAreaInsets()
  const win = useWindowDimensions()
  const watch = useWatch()
  const p = useLocalSearchParams<{ m?: string; buy?: string; t?: string }>()
  const [m, setM] = useState<string>(p.m || SOLM)
  const [tf, setTf] = useState<TFK | 'auto' | 'ALL'>('auto')
  const [cm, setCm] = useState<null | 'tf' | 'fx' | 'heat'>(null)
  const [pm, setPm] = useState<'price' | 'mcap'>('price')
  const [ind, setInd] = useState<string[]>([])
  const [full, setFull] = useState(false)
  const [mode, setMode] = useState<'line' | 'candle'>('line')
  const [heat, setHeat] = useState<'liq' | 'vol' | 'lev' | 'off'>('off')
  const [dep, setDep] = useState(true)
  const [t7, setT7] = useState<string[]>(['big', 'real', 'pay'])
  const [dock, setDock] = useState<Dock>('pos')
  const [buy, setBuy] = useState(p.buy === '1')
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
  const snapRef = useRef<null | (() => void)>(null)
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
  const [pPrev, setPPrev] = useState(p.m)
  const [tPrev, setTPrev] = useState(p.t)
  if (p.t !== tPrev) {
    setTPrev(p.t)
    if (p.buy === '1') setBuy(true)
  }
  if (p.m !== pPrev) {
    setPPrev(p.m)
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
  const [wal, setWal] = useState(false)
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
  const ctf: TFK | 'ALL' = tf === 'auto' ? AUTO(A?.createdAt) : tf
  const cs = useQuery({
    queryKey: ['candles', m, ctf, pm, ctf === 'ALL' ? A?.createdAt : ''],
    queryFn: () => candles(m, ctf, pm, A?.createdAt),
    refetchInterval: 20000,
  })
  const dv = useQuery({ queryKey: ['derivs', m], queryFn: () => derivs(m), refetchInterval: 60000 })
  const D = dv.data && (!dv.data.m || dv.data.m === m) ? dv.data : null
  const L = useLive(m, D)
  const lmq = useQuery({ queryKey: ['liqmap', m], queryFn: () => liqmap(m), staleTime: 600000, enabled: !!D?.oi })
  const LM = lmq.data?.cols?.length && lmq.data.m === m ? lmq.data : null
  const dq = useQuery({ queryKey: ['depth', m], queryFn: () => depthQ(m), staleTime: 600000 })
  const jpq = useQuery({ queryKey: ['jupperps'], queryFn: jupPerps, staleTime: 300000, enabled: !!LM })
  const DJP = LM && jpq.data?.m?.[lmq.data.perp]?.p ? jpq.data.m[lmq.data.perp].p : null
  const mk = useQuery({
    queryKey: ['marks', m],
    queryFn: () => chartMarks(m),
    staleTime: 120000,
    refetchInterval: 300000,
  })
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
        height: 30,
        minWidth: 30,
        paddingHorizontal: 5,
        borderRadius: 8,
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
        onWallet={() => setWal(true)}
        onHome={() => go('term')}
      />
      <Ticker list={list.data} onPick={pick} />
      <WalletSheet
        open={wal}
        close={() => setWal(false)}
        onPositions={() => {
          go('term')
          setDock('pos')
        }}
      />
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
              <Rise key={view}>
                <LTView k={view} />
              </Rise>
            </ScrollView>
          </LTNav.Provider>
        </Animated.View>
      )}
      {/* the terminal stays mounted under a Long Tail page (chart and dock keep their state), in a plain View: display none on
          the animated ScrollView itself was ignored on Android, so it kept half the screen below the page (the black box) */}
      <View style={view !== 'term' ? { display: 'none' } : { flex: 1 }}>
      <Animated.ScrollView
        style={{ flex: 1, opacity: fade }}
        contentContainerStyle={{ paddingBottom: 110 + ins.bottom }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={refresh} tintColor={C.dim} />}
      >
        <UpdateBar />
        {/* the coin */}
        <View style={{ paddingHorizontal: 12, paddingTop: 10, paddingBottom: 10, gap: 8 }}>
          <Row gap={12}>
            <Pressable onPress={() => setCoins('list')}>
              <Logo uri={A?.icon} size={40} fallback={A?.symbol} />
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
                <Pressable onPress={() => toggleWatch(m)} hitSlop={8} accessibilityLabel="Watchlist">
                  <Ic n={watch.includes(m) ? 'star2' : 'star'} size={16} c={watch.includes(m) ? '#ffd23f' : C.dim} />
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
            <T w="b" size={23} c={upDn(ch24)}>
              {px(A?.usdPrice)}
            </T>
          </Row>
          <Row gap={6}>
            {chips.map(([k, v]) => (
              <View
                key={k}
                style={{
                  flex: 1,
                  height: 22,
                  borderRadius: 6,
                  backgroundColor: C.pn2,
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexDirection: 'row',
                  gap: 5,
                }}
              >
                <T w="m" size={11.5} c={C.dim}>
                  {k}
                </T>
                <T w="s" size={11.5} c={upDn(v)}>
                  {pct(v)}
                </T>
              </View>
            ))}
          </Row>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 7 }}>
            {stats.map(([k, v, ch]) => (
              <View key={k} style={{ width: '25%' }}>
                <T size={11} c={C.dim} numberOfLines={1}>
                  {k}
                </T>
                <T w="b" size={13.5} numberOfLines={1}>
                  {v}
                  {ch != null && (
                    <T w="s" size={10.5} c={upDn(ch)}>
                      {' '}
                      {pct(ch)}
                    </T>
                  )}
                </T>
              </View>
            ))}
          </View>
          {(() => {
            // the site's #t7verL: a stock token or a wrapped coin links to its every-version page
            const st = A ? stockOf(A) : null,
              cr = cryptoOf(A?.symbol)
            const k = st || cr
            if (!k) return null
            return (
              <Pressable
                onPress={() => goPage('/stocks/' + k)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  paddingHorizontal: 10,
                  height: 32,
                  borderRadius: 9,
                  backgroundColor: pressed ? C.pn3 : C.pn2,
                })}
              >
                <T w="b" size={11} c={C.ac2}>
                  {st ? 'STOCK' : 'ALL VERSIONS'}
                </T>
                <T size={13} style={{ flex: 1 }} numberOfLines={1}>
                  {st ? 'Every ' + st.toUpperCase() + ' token on Solana, with the real stock' : 'Every version of ' + k.toUpperCase() + ' on Solana, as one'}
                </T>
                <T size={16} c={C.dim}>›</T>
              </Pressable>
            )
          })()}
        </View>

        {/* the chart */}
        <View style={{ borderTopWidth: 1, borderTopColor: C.ln, backgroundColor: C.pn }}>
          {/* one row, every button visible, like the site's chart on a phone */}
          <View style={{ flexDirection: 'row', gap: 3, paddingHorizontal: 6, paddingVertical: 9, alignItems: 'center' }}>
            {tb(
              <>
                <T w="m" size={11.5}>
                  {tf === 'auto' ? 'Auto ' + ctf : ctf}
                </T>
                <Ic n="chev" size={11.5} c={C.txt2} />
              </>,
              () => setCm(cm === 'tf' ? null : 'tf'),
              cm === 'tf' || tf === 'auto',
            )}
            {tb(
              <T w="b" size={11.5} c={tf === 'ALL' ? C.ac2 : C.txt2}>
                ALL
              </T>,
              () => setTf(tf === 'ALL' ? 'auto' : 'ALL'),
              tf === 'ALL',
            )}
            {tb(<Ic n={mode === 'line' ? 'candle' : 'line'} size={15} c={C.txt2} />, () =>
              setMode(mode === 'line' ? 'candle' : 'line'),
            )}
            {tb(
              <>
                <T w="b" size={11.5} c={ind.length ? C.ac2 : C.txt2} style={{ fontStyle: 'italic' }}>
                  fx{ind.length + t7.length ? ' ' + (ind.length + t7.length) : ''}
                </T>
                <Ic n="chev" size={10} c={C.txt2} />
              </>,
              () => setCm(cm === 'fx' ? null : 'fx'),
              cm === 'fx' || ind.length > 0,
            )}
            {tb(
              <T w="s" size={11.5}>
                <T w="s" size={11.5} c={pm === 'price' ? C.ink : C.dim}>
                  Price
                </T>
                <T size={11.5} c={C.dim}>
                  {' / '}
                </T>
                <T w="s" size={11.5} c={pm === 'mcap' ? C.ink : C.dim}>
                  MC
                </T>
              </T>,
              () => setPm(pm === 'price' ? 'mcap' : 'price'),
            )}
            {tb(
              <Ic n="heat" size={15} c={heat !== 'off' ? C.ac2 : C.txt2} />,
              () => setCm(cm === 'heat' ? null : 'heat'),
              cm === 'heat' || heat !== 'off',
            )}
            <View style={{ flex: 1 }} />
            {tb(<Ic n="full" size={15} c={C.txt2} />, () => setFull(true))}
            {tb(
              <Svg width={15} height={15} viewBox="0 0 24 24">
                <Path d="M3 8h4l2-3h6l2 3h4v11H3zM12 16.5a3.5 3.5 0 100-7 3.5 3.5 0 000 7z" stroke={C.txt2} strokeWidth={1.8} fill="none" strokeLinejoin="round" />
              </Svg>,
              // eslint-disable-next-line react-hooks/refs -- read on the tap
              () => snapRef.current?.(),
            )}
          </View>
          {cm === 'tf' && (
            <Row gap={7} style={{ paddingHorizontal: 12, paddingBottom: 10, flexWrap: 'wrap' }}>
              {(['auto', ...Object.keys(TF), 'ALL'] as (TFK | 'auto' | 'ALL')[]).map((k) => (
                <Chip
                  key={k}
                  on={tf === k}
                  onPress={() => {
                    setTf(k)
                    setCm(null)
                  }}
                >
                  {k === 'auto' ? 'Auto' : k}
                </Chip>
              ))}
            </Row>
          )}
          {cm === 'fx' && (
            <Row gap={7} style={{ paddingHorizontal: 12, paddingBottom: 10, flexWrap: 'wrap' }}>
              <Dim size={11} style={{ width: '100%' }}>
                T7 INDICATORS
              </Dim>
              {T7I.map(([k, t]) => (
                <Chip
                  key={k}
                  on={t7.includes(k)}
                  onPress={() => setT7(t7.includes(k) ? t7.filter((x) => x !== k) : [...t7, k])}
                >
                  {t}
                </Chip>
              ))}
              <Dim size={11} style={{ width: '100%', marginTop: 4 }}>
                ON THE PRICE
              </Dim>
              {IND.filter((x) => !x.pane).map(({ k, t }) => (
                <Chip
                  key={k}
                  on={ind.includes(k)}
                  onPress={() => setInd(ind.includes(k) ? ind.filter((x) => x !== k) : [...ind, k])}
                >
                  {t}
                </Chip>
              ))}
              <Dim size={11} style={{ width: '100%', marginTop: 4 }}>
                UNDER THE CHART
              </Dim>
              {IND.filter((x) => x.pane).map(({ k, t }) => (
                <Chip
                  key={k}
                  on={ind.includes(k)}
                  onPress={() => setInd(ind.includes(k) ? ind.filter((x) => x !== k) : [...ind, k])}
                >
                  {t}
                </Chip>
              ))}
            </Row>
          )}
          {cm === 'heat' && (
            <Row gap={7} style={{ paddingHorizontal: 12, paddingBottom: 10, flexWrap: 'wrap' }}>
              {(
                [
                  ['liq', 'Liquidations'],
                  ['vol', 'Traded volume'],
                  ['lev', 'Levels by leverage'],
                  ['off', 'Off'],
                ] as ['liq' | 'vol' | 'lev' | 'off', string][]
              ).map(([k, t]) => (
                <Chip
                  key={k}
                  on={heat === k}
                  onPress={() => {
                    setHeat(k)
                    setCm(null)
                  }}
                >
                  {(k === 'liq' || k === 'lev') && !LM ? t + (D?.oi ? ' (history filling)' : ' (no perp market)') : t}
                </Chip>
              ))}
              <Chip on={dep} onPress={() => setDep(!dep)}>
                {dep ? 'Depth on' : 'Depth off'}
              </Chip>
            </Row>
          )}
          <View style={{ paddingLeft: 6 }}>
            <PriceChart
              data={cs.data || []}
              height={Math.round(Math.max(330, win.height * 0.5))}
              mode={mode}
              heat={heat}
              ind={ind}
              mc={pm === 'mcap'}
              k={pm === 'mcap' && A?.usdPrice ? (A.mcap || 0) / A.usdPrice : 1}
              lm={LM}
              depth={dq.data?.levels || null}
              djp={DJP}
              depthOn={dep}
              marks={mk.data}
              t7={t7}
              id={m}
              snapRef={snapRef}
            />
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
            {ind.includes('ema9') && <Leg c="#ffc23d" t="EMA 9" />}
            {ind.includes('ema21') && <Leg c="#a78bfa" t="EMA 21" />}
            {ind.includes('bb') && <Leg c="#38bdf8" t="Bollinger 20" />}
            {heat === 'vol' && <Leg c="#9a6bff" t="Traded volume at each price" />}
            {heat === 'lev' && LM?.lev && (
              <Row gap={8}>
                {LM.lev.map((x: number, i: number) => (
                  <T key={x} w="s" size={12} c={'rgb(' + LEVC[i] + ')'}>
                    {x}x
                  </T>
                ))}
                <T size={12} c={C.dim}>
                  liquidation levels · estimate
                </T>
              </Row>
            )}
            {heat === 'liq' && !!LM && (
              <Leg c="rgb(47,200,215)" t={'Liquidations · estimate' + (DJP ? ' + Jupiter positions' : '')} />
            )}
            {dep && (!!dq.data?.levels?.length || !!LM) && (
              <Row gap={5}>
                <View style={{ width: 7, height: 6, backgroundColor: C.gn }} />
                <View style={{ width: 7, height: 6, backgroundColor: C.rd, marginLeft: -5 }} />
                <T size={12} c={C.dim}>
                  {dq.data?.levels?.length
                    ? 'CLOBr depth + leverage that would be liquidated there'
                    : 'Leverage that would be liquidated here (estimate)'}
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
              ['chat', (c: string) => <Ic n="chat" size={18} c={c} />, 0.55],
            ]}
            on={dock}
            set={setDock}
          />
          <Rise key={dock}>
            {dock === 'pos' && <Positions openCoin={pick} />}
            {dock === 'tape' && <TradesTab L={L} d={D} a={A} sym={A?.symbol || 'COIN'} />}
            {dock === 'ov' && <OverviewTab key={m} m={m} a={A} d={D} />}
            {dock === 'clobr' && <ClobrTab key={m} m={m} sym={A?.symbol || ''} price={A?.usdPrice} />}
            {dock === 'chat' && <ChatTab key={m} m={m} sym={A?.symbol || ''} />}
          </Rise>
          <Dim size={11.5} style={{ textAlign: 'center' }}>
            Degen Emulator · paper trading only, nothing is sent on chain · not advice
          </Dim>
        </View>
      </Animated.ScrollView>
      </View>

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

      {/* the chart full screen */}
      <Modal visible={full} animationType="fade" onRequestClose={() => setFull(false)} statusBarTranslucent>
        <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: ins.top + 8, paddingBottom: ins.bottom + 8 }}>
          <Row style={{ paddingHorizontal: 14, paddingBottom: 8, justifyContent: 'space-between' }}>
            <Row gap={8}>
              <Logo uri={A?.icon} size={28} fallback={A?.symbol} />
              <T w="b" size={18}>
                {A?.symbol}
              </T>
              <T w="b" size={18} c={upDn(ch24)}>
                {px(A?.usdPrice)}
              </T>
              <Dim size={13}>{tf === 'auto' ? 'Auto ' + ctf : ctf}</Dim>
            </Row>
            <Pressable onPress={() => setFull(false)} hitSlop={10} accessibilityLabel="Close">
              <Ic n="x" size={24} c={C.txt2} />
            </Pressable>
          </Row>
          <View style={{ paddingLeft: 6 }}>
            <PriceChart
              data={cs.data || []}
              height={Math.max(300, win.height - ins.top - ins.bottom - 70)}
              mode={mode}
              heat={heat}
              ind={ind}
              mc={pm === 'mcap'}
              k={pm === 'mcap' && A?.usdPrice ? (A.mcap || 0) / A.usdPrice : 1}
              lm={LM}
              depth={dq.data?.levels || null}
              djp={DJP}
              depthOn={dep}
              marks={mk.data}
              t7={t7}
              id={m}
              snapRef={snapRef}
            />
          </View>
        </View>
      </Modal>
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
