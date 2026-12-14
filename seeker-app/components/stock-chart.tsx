// The stock / asset page's chart (the site's stock.js chartDraw + lab.html ?agg=): ALL VERSIONS = one candle series for every
// live version (each candle's open / high / low / close weighted by each version's volume, volume added up; staked versions
// left out), or one version alone; 15m / 1h / 4h / 1D candles; the real stock / asset's price as a dashed line.
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { View } from 'react-native'
import { C } from '@/constants/theme'
import { PriceChart } from '@/components/chart'
import { Activity, Chip, Dim, Panel, Row, T } from '@/components/ui'
import { Candle, candles } from '@/utils/api'
import { px } from '@/utils/fmt'

type V = { m: string; s: string; iss?: string; kind?: string }
const TFS = ['15m', '1h', '4h', '1D'] as const
export function joinCandles(sets: Candle[][]): Candle[] {
  const by = new Map<number, Candle[]>()
  for (const s of sets) for (const c of s) by.set(c[0], [...(by.get(c[0]) || []), c])
  return [...by.keys()]
    .sort((a, b) => a - b)
    .map((t) => {
      const cs = by.get(t)!
      const vt = cs.reduce((a, c) => a + c[5], 0)
      const w = (c: Candle) => (vt > 0 ? c[5] / vt : 1 / cs.length)
      const avg = (i: number) => cs.reduce((a, c) => a + c[i] * w(c), 0)
      return [t, avg(1), avg(2), avg(3), avg(4), vt] as Candle
    })
}
export function StockChart({ vers, refPx, refName }: { vers: V[]; refPx?: number | null; refName?: string }) {
  const [pick, setPick] = useState<string>('all')
  const [tf, setTf] = useState<(typeof TFS)[number]>('1h')
  const live = vers.filter((v) => v.kind !== 's')
  const ms = pick === 'all' ? live.map((v) => v.m) : [pick]
  const q = useQuery({
    queryKey: ['stkchart', ms.join(','), tf],
    queryFn: async () => joinCandles(await Promise.all(ms.map((m) => candles(m, tf).catch(() => [] as Candle[])))),
    enabled: ms.length > 0,
    refetchInterval: 60000,
  })
  return (
    <Panel pad={10}>
      <Row gap={6} style={{ flexWrap: 'wrap' }}>
        {live.length > 1 && (
          <Chip on={pick === 'all'} onPress={() => setPick('all')}>
            {'All ' + live.length + ' versions'}
          </Chip>
        )}
        {live.map((v) => (
          <Chip key={v.m} on={pick === v.m || (live.length === 1 && pick === 'all')} onPress={() => setPick(v.m)}>
            {'$' + v.s + (v.iss ? ' · ' + v.iss : '')}
          </Chip>
        ))}
      </Row>
      <Row gap={6}>
        {TFS.map((t) => (
          <Chip key={t} on={tf === t} onPress={() => setTf(t)}>
            {t}
          </Chip>
        ))}
        <View style={{ flex: 1 }} />
        {refPx ? <Dim size={11.5}>{(refName || 'Real price') + ' now ' + px(refPx)}</Dim> : null}
      </Row>
      {q.isLoading ? (
        <View style={{ height: 300, justifyContent: 'center' }}>
          <Activity />
        </View>
      ) : (q.data || []).length > 1 ? (
        <PriceChart
          data={q.data || []}
          height={300}
          mode="candle"
          heat="off"
          depthOn={false}
          id={'stk:' + ms.join(',') + tf}
        />
      ) : (
        <T c={C.dim} size={13} style={{ textAlign: 'center', paddingVertical: 40 }}>
          No price history on this timeframe yet.
        </T>
      )}
    </Panel>
  )
}
