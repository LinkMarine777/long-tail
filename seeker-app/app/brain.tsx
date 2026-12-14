// The brain: ask about any coin, Top Signals (the coins most of Terminal 7's signal families agree on) and the signals firing now.
// Signed in through this app = live (Trader during the hackathon); else the public feed.
import * as Clipboard from 'expo-clipboard'
import { useQuery } from '@tanstack/react-query'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, RefreshControl, useWindowDimensions, View } from 'react-native'
import { C } from '@/constants/theme'
import { AskBrain } from '@/components/brain'
import { BrainNet } from '@/components/brainnet'
import { Page } from '@/components/page'
import { Activity, Dim, H, Logo, Panel, Row, Seg, T, upDn } from '@/components/ui'
import { assetsOf, brainFeed, brainTop, FAM } from '@/utils/api'
import { pct, short, usd } from '@/utils/fmt'

const KIND = () =>
  ({ s: ['SIGNAL', C.ac2], b: ['PAPER BUY', C.gn], x: ['PAPER SELL', C.rd], z: ['SELL SIGNAL', C.am] }) as Record<
    string,
    [string, string]
  >
const open = (m: string) => router.navigate({ pathname: '/', params: { m } })

export default function Brain() {
  const [win, setWin] = useState<'1h' | '4h' | '24h'>('24h')
  const [view, setView] = useState<'top' | 'live'>('top')
  const { width: SW } = useWindowDimensions()
  const [copied, setCopied] = useState('')
  // as terminal7.xyz/brain: Jupiter's market cap / 24 h / holders beside each coin; under $25K or a pool under $8K left out
  const top = useQuery({
    queryKey: ['btop', win],
    queryFn: async () => {
      const T = ((await brainTop(win)) as any[]).slice(0, 25)
      const J = await assetsOf(T.map((x) => x.m)).catch(() => [])
      return T.map((x) => ({ ...x, j: J.find((a) => a.id === x.m) }))
        .filter((x) => !x.j || ((x.j.mcap || 0) >= 25000 && (x.j.liquidity == null || x.j.liquidity >= 8000)))
        .slice(0, 10)
    },
    refetchInterval: 60000,
  })
  const feed = useQuery({ queryKey: ['bfeed'], queryFn: brainFeed, refetchInterval: 20000 })
  const ev = [...(feed.data?.ev || [])].reverse().slice(0, 40)
  const K = KIND()
  return (
    <Page
      onRefresh={
        <RefreshControl
          refreshing={false}
          onRefresh={() => {
            void top.refetch()
            void feed.refetch()
          }}
          tintColor={C.dim}
        />
      }
    >
      <Panel pad={8}>
        <BrainNet w={SW - 44} />
      </Panel>
      <AskBrain />
      <Seg
        items={[
          ['top', 'Top signals'],
          ['live', 'Live signals'],
        ]}
        on={view}
        set={setView}
      />
      {view === 'top' ? (
        <Panel>
          <H
            right={
              <Row gap={4}>
                {(['1h', '4h', '24h'] as const).map((k) => (
                  <Pressable
                    key={k}
                    onPress={() => setWin(k)}
                    style={{
                      paddingHorizontal: 10,
                      height: 28,
                      borderRadius: 8,
                      justifyContent: 'center',
                      backgroundColor: win === k ? C.ac : C.pn2,
                    }}
                  >
                    <T w="b" size={12} c={win === k ? C.onAc : C.dim}>
                      {k.toUpperCase()}
                    </T>
                  </Pressable>
                ))}
              </Row>
            }
          >
            Top signals
          </H>
          {top.isLoading && <Activity />}
          {(top.data || []).map((x: any, i: number) => (
            <Pressable
              key={x.m}
              onPress={() => open(x.m)}
              style={{ borderTopWidth: i ? 1 : 0, borderTopColor: C.ln, paddingTop: i ? 10 : 0 }}
            >
              <Row gap={10}>
                <T w="b" size={13} c={C.dim} style={{ width: 18 }}>
                  {i + 1}
                </T>
                <Logo uri={x.j?.icon} size={34} fallback={x.s} />
                <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                  <Row gap={8}>
                    <T w="b" size={15} numberOfLines={1} style={{ flexShrink: 1 }}>
                      ${String(x.s || x.j?.symbol || '').replace(/^\$/, '')}
                    </T>
                    <Pressable
                      hitSlop={8}
                      onPress={() => {
                        void Clipboard.setStringAsync(x.m)
                        setCopied(x.m)
                        setTimeout(() => setCopied(''), 1200)
                      }}
                      accessibilityLabel="Copy the address"
                      style={{ backgroundColor: C.pn3, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}
                    >
                      <T size={11} c={copied === x.m ? C.gn : C.dim}>
                        {copied === x.m ? 'Copied' : short(x.m)}
                      </T>
                    </Pressable>
                  </Row>
                  <Row gap={8} style={{ flexWrap: 'wrap' }}>
                    {!!x.j?.mcap && <Dim size={12}>MC {usd(x.j.mcap)}</Dim>}
                    {x.j?.stats24h?.priceChange != null && (
                      <T size={12} c={upDn(x.j.stats24h.priceChange)}>
                        {pct(x.j.stats24h.priceChange)}
                      </T>
                    )}
                    {!!x.j?.holderCount && <Dim size={12}>{x.j.holderCount.toLocaleString()} holders</Dim>}
                    <Dim size={12}>{x.n ? x.n + ' signals' : (x.f || []).length + ' families'}</Dim>
                  </Row>
                  <Row gap={5} style={{ flexWrap: 'wrap' }}>
                    {(x.f || []).map((f: string) => (
                      <View key={f} style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: FAM[f]?.[1] || C.dim }} />
                    ))}
                  </Row>
                </View>
              </Row>
            </Pressable>
          ))}
          {!top.isLoading && !(top.data || []).length && <Dim>No coin passes every check right now.</Dim>}
          <Row gap={12} style={{ flexWrap: 'wrap', marginTop: 4 }}>
            {Object.entries(FAM).map(([k, [n, c]]) => (
              <Row key={k} gap={5}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c }} />
                <T size={11.5} c={C.dim}>
                  {n}
                </T>
              </Row>
            ))}
          </Row>
        </Panel>
      ) : (
        <Panel>
          <H
            right={
              feed.data?.live ? (
                <T w="b" size={11} c={C.gn}>
                  LIVE
                </T>
              ) : undefined
            }
          >
            Firing now
          </H>
          {feed.isLoading && <Activity />}
          {ev.map((e) => (
            <Pressable key={e.i} onPress={() => open(e.m)}>
              <Row gap={8} style={{ paddingVertical: 3 }}>
                <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: FAM[e.f]?.[1] || C.dim }} />
                <T w="s" size={13} c={K[e.a]?.[1] || C.dim} style={{ width: 92 }}>
                  {K[e.a]?.[0] || ''}
                </T>
                <T w="b" size={14} style={{ width: 86 }} numberOfLines={1}>
                  ${e.s}
                </T>
                <T size={13} c={C.dim} style={{ flex: 1 }} numberOfLines={1}>
                  {FAM[e.f]?.[0] || e.f}
                </T>
              </Row>
            </Pressable>
          ))}
          {!ev.length && !feed.isLoading && <Dim>Quiet right now.</Dim>}
          <Dim size={11.5}>
            Signals from Terminal 7’s bot as it reads every coin; paper buys and sells are its practice trades. Run its
            top strategies from BUY · Bots.
          </Dim>
        </Panel>
      )}
    </Page>
  )
}
