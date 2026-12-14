// The stock / asset page's PAID TO STONKFUN HOLDERS (the site's stock.js payHtml): what StonkFun coins paid their holders in
// this asset, every live version (pairs-paid.json: [5] = $ when paid, else tokens x price x the split multiplier), payouts,
// coins paying, a bar per version, and the coins that paid the most. Plus the holders counted once (/coin/versions/holders).
import { useQuery } from '@tanstack/react-query'
import { Pressable, View } from 'react-native'
import { Dim, Logo, Panel, Row, T } from '@/components/ui'
import { assetsOf, req } from '@/utils/api'
import { usd } from '@/utils/fmt'
import { openCoin } from '@/utils/nav'

type V = { m: string; s: string; p?: number }
const COL = ['#2dd4bf', '#fb7185', '#a78bfa', '#f59e0b', '#3b82f6', '#22d3ee']
export function useOnceHolders(ms: string[]) {
  const k = ms.slice().sort().join(',')
  return useQuery({
    queryKey: ['vh', k],
    queryFn: () => req<any>('/coin/versions/holders?m=' + k),
    enabled: ms.length > 1,
    staleTime: 3600000,
  }).data as { unique?: number; multi?: number } | undefined
}
export function StockPaid({ vers }: { vers: V[] }) {
  const q = useQuery({
    queryKey: ['stkpaid', vers.map((v) => v.m).join(',')],
    queryFn: async () => {
      const [d, b] = await Promise.all([
        req<any>('/data/terminal/pairs-paid.json'),
        req<any>('/data/terminal/board-t7.json').catch(() => ({})),
      ])
      const mu = (b && b.mult) || {}
      let u = 0,
        now = 0,
        n = 0,
        c = 0
      const per: { s: string; u: number; col: string }[] = []
      const top: [string, number, string][] = []
      vers.forEach((v, i) => {
        const x = d?.a?.[v.m]
        if (!x || !(x[1] > 0)) return
        const t = x[1] * (v.p || 0) * (+mu[v.m] || 1)
        const w = x[5] > 0 ? x[5] : t
        u += w
        now += t
        n += x[3] || 0
        c += x[2] || 0
        per.push({ s: v.s, u: w, col: COL[i % COL.length] })
        for (const [m, , uu] of x[4] || []) top.push([m, uu, v.s])
      })
      if (!per.length) return null
      top.sort((a, b2) => b2[1] - a[1])
      const t5 = top.slice(0, 5)
      const meta = await assetsOf(t5.map((x) => x[0])).catch(() => [])
      return { u, now, n, c, per, top: t5.map(([m, uu, vs]) => ({ m, u: uu, vs, a: meta.find((a) => a.id === m) })) }
    },
    staleTime: 600000,
  })
  const P = q.data
  if (!P) return null
  return (
    <Panel>
      <T w="b" size={13} style={{ letterSpacing: 0.5 }}>
        PAID TO STONKFUN HOLDERS
      </T>
      <Row style={{ justifyContent: 'space-between' }}>
        <Dim size={12.5}>Paid out</Dim>
        <T w="b" size={15}>
          {usd(P.u)}
        </T>
      </Row>
      <Dim size={11.5} style={{ textAlign: 'right' }}>
        {(P.per.length > 1 ? 'every version, ' : '') + '$ when paid · ' + usd(P.now) + " at today's price"}
      </Dim>
      <Row style={{ justifyContent: 'space-between' }}>
        <Dim size={12.5}>Payouts</Dim>
        <T w="s" size={13.5}>
          {P.n.toLocaleString('en-US')}
        </T>
      </Row>
      <Row style={{ justifyContent: 'space-between' }}>
        <Dim size={12.5}>Coins paying</Dim>
        <T w="s" size={13.5}>
          {P.c.toLocaleString('en-US')}
        </T>
      </Row>
      {P.per.length > 1 && (
        <>
          <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden' }}>
            {P.per.map((v) => (
              <View key={v.s} style={{ flex: v.u, backgroundColor: v.col }} />
            ))}
          </View>
          <Row gap={12} style={{ flexWrap: 'wrap' }}>
            {P.per.map((v) => (
              <Row key={v.s} gap={5}>
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: v.col }} />
                <Dim size={11.5}>{'$' + v.s + ' ' + usd(v.u)}</Dim>
              </Row>
            ))}
          </Row>
        </>
      )}
      {P.top.length > 0 && (
        <>
          <Dim size={11} w="b" style={{ letterSpacing: 0.6, marginTop: 4 }}>
            PAID THE MOST
          </Dim>
          {P.top.map((t, i) => (
            <Pressable
              key={t.m}
              onPress={() => openCoin(t.m)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36 }}
            >
              <Logo uri={t.a?.icon} size={22} fallback={t.a?.symbol} />
              <T w="s" size={13} style={{ flex: 1 }}>
                {'#' + (i + 1) + ' ' + (t.a?.symbol ? '$' + t.a.symbol : t.m.slice(0, 4) + '…')}
              </T>
              <T w="b" size={13}>
                {usd(t.u)}
              </T>
              <Dim size={11} style={{ width: 70, textAlign: 'right' }}>
                {'in $' + t.vs}
              </Dim>
            </Pressable>
          ))}
        </>
      )}
    </Panel>
  )
}
