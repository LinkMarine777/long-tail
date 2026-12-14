// The coin panel (Degen Emulator's left list, a full sheet on phones): search any coin, or Trending / New launches (Launch Scout,
// with each launch's odds of lasting a week, from CoinGecko's data) / Majors & stocks, per launchpad. A coin opens in the terminal.
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { FlatList, Pressable, TextInput, View } from 'react-native'
import { C, F } from '@/constants/theme'
import { Ic } from '@/components/icons'
import { Rise } from '@/components/motion'
import { Activity, CgCredit, Chips, Dim, Logo, Row, Seg, Sheet, T, upDn } from '@/components/ui'
import { useWatch } from '@/features/watch'
import { assetGroups } from '@/utils/assets'
import { goPage } from '@/utils/nav'
import { Asset, assetsOf, findCoins, launches, majors, trending, vol24 } from '@/utils/api'
import { ago, pct, px, usd } from '@/utils/fmt'

export type ListK = 'trend' | 'new' | 'maj' | 'watch'
export const LPS: [string, string][] = [
  ['stonkfun', 'StonkFun'],
  ['', 'All'],
  ['pump.fun', 'pump.fun'],
  ['letsbonk.fun', 'letsbonk'],
  ['raydium-launchlab', 'LaunchLab'],
  ['bags.fun', 'Bags'],
]
// Jupiter's launchpad names -> the survival study's (CoinGecko launchpad ids)
const NLP: Record<string, string> = {
  stonkfun: 'stonkfun',
  'pump.fun': 'pump-fun',
  'letsbonk.fun': 'letsbonk-fun',
  'raydium-launchlab': 'raydium-launchlab',
  'bags.fun': 'bags-fm',
  '': '',
}
export function useList(k: ListK, lp: string) {
  const w = useWatch()
  return useQuery({
    queryKey: ['list', k, k === 'maj' ? '' : k === 'watch' ? w.join(',') : lp],
    queryFn: () =>
      k === 'maj'
        ? majors()
        : k === 'watch'
          ? assetsOf(w).then((r) => w.map((m) => r.find((a) => a.id === m)).filter(Boolean) as Asset[])
          : trending(lp),
    enabled: k !== 'new',
    refetchInterval: 60000,
  })
}
// sort, as the Degen terminal's coin list filter
export type SortK = 'pop' | 'vol' | 'mc' | 'hold' | 'chg'
export const SORTS: [SortK, string][] = [
  ['pop', 'Trending'],
  ['vol', 'Volume'],
  ['mc', 'Market cap'],
  ['hold', 'Holders'],
  ['chg', '24h gain'],
]
export const sortList = (l: Asset[], k: SortK) =>
  k === 'pop'
    ? l
    : l
        .slice()
        .sort((a, b) =>
          k === 'vol'
            ? vol24(b) - vol24(a)
            : k === 'mc'
              ? (b.mcap || 0) - (a.mcap || 0)
              : k === 'hold'
                ? (b.holderCount || 0) - (a.holderCount || 0)
                : (b.stats24h?.priceChange || 0) - (a.stats24h?.priceChange || 0),
        )

export function CoinRow({ a, onPress }: { a: Asset; onPress: () => void }) {
  const ch = a.stats24h?.priceChange
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 11,
        paddingHorizontal: 16,
        paddingVertical: 10,
        backgroundColor: pressed ? C.pn2 : 'transparent',
      })}
    >
      <Logo uri={a.icon} size={36} fallback={a.symbol} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <T w="b" size={15} numberOfLines={1}>
          ${a.symbol}
        </T>
        <Dim size={12.5} numberOfLines={1}>
          {a.holderCount ? a.holderCount.toLocaleString() + ' holders' : a.name}
        </Dim>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <T w="s" size={14.5}>
          {px(a.usdPrice)}
        </T>
        <Row gap={6}>
          <Dim size={12}>MC {usd(a.mcap)}</Dim>
          <T w="s" size={12} c={upDn(ch)}>
            {pct(ch)}
          </T>
        </Row>
      </View>
    </Pressable>
  )
}

export function CoinSheet({
  open,
  close,
  pick,
  focus,
  k,
  setK,
  lp,
  setLp,
}: {
  open: boolean
  close: () => void
  pick: (m: string) => void
  focus?: boolean
  k: ListK
  setK: (k: ListK) => void
  lp: string
  setLp: (l: string) => void
}) {
  const [t, setT] = useState(''),
    [q, setQ] = useState(''),
    [so, setSo] = useState<SortK>('pop')
  useEffect(() => {
    const h = setTimeout(() => setQ(t.trim()), 300)
    return () => clearTimeout(h)
  }, [t])
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (!open) setT('')
  }
  const found = useQuery({ queryKey: ['find', q], queryFn: () => findCoins(q), enabled: q.length >= 2 })
  const list = useList(k, lp)
  // the launches with each one's token data from Jupiter (logo, price, market cap, holders, 24 h); a pool under $1K left out
  const nl = useQuery({
    queryKey: ['launches', NLP[lp] ?? ''],
    queryFn: async () => {
      const L = (await launches(NLP[lp] ?? '')).filter((x) => (x.liq || 0) >= 1000)
      const J = await assetsOf(L.map((x) => x.m)).catch(() => [] as Asset[])
      return L.map((x) => ({ ...x, j: J.find((a) => a.id === x.m) }))
    },
    enabled: open && k === 'new',
    refetchInterval: 60000,
  })
  const go = (m: string) => {
    pick(m)
    close()
  }
  const searching = q.length >= 2
  return (
    <Sheet open={open} close={close} title="Coins" sub="Pick a coin to trade" full>
      <View style={{ padding: 14, gap: 12 }}>
        <View
          style={{
            height: 44,
            borderRadius: 12,
            borderWidth: 1,
            borderColor: C.ln2,
            backgroundColor: C.inp,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            paddingHorizontal: 12,
          }}
        >
          <Ic n="search" size={17} c={C.dim} />
          <TextInput
            value={t}
            onChangeText={setT}
            autoFocus={focus}
            placeholder="Coin name, $TICKER or address"
            placeholderTextColor={C.dim}
            autoCapitalize="none"
            autoCorrect={false}
            style={{ flex: 1, color: C.ink, fontFamily: F.r, fontSize: 16, padding: 0 }}
          />
        </View>
        {!searching && (
          <>
            <Seg
              items={[
                ['trend', 'Trending'],
                ['new', 'New'],
                ['maj', 'Majors'],
                ['watch', 'Watchlist'],
              ]}
              on={k}
              set={setK}
              caps={false}
              small
            />
            {(k === 'trend' || k === 'new') && <Chips items={LPS} on={lp} set={setLp} />}
            {k !== 'new' && <Chips items={SORTS} on={so} set={setSo} />}
          </>
        )}
      </View>
      {searching ? (
        <FlatList
          data={found.data || []}
          keyExtractor={(a) => a.id}
          ListHeaderComponent={
            <>
              {assetGroups(q, found.data || []).map((g) => (
                <Pressable
                  key={g.k}
                  onPress={() => {
                    close()
                    goPage('/stocks/' + g.k)
                  }}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 11,
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                    backgroundColor: pressed ? C.pn2 : C.ac + '12',
                  })}
                >
                  <Logo uri={g.icon} size={36} fallback={g.k.toUpperCase()} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <T w="b" size={15} numberOfLines={1}>
                      {g.name}
                    </T>
                    <Dim size={12}>{g.n > 1 ? 'All ' + g.n + ' versions on Solana, as one' : 'Every version on Solana, as one'}</Dim>
                  </View>
                  <View style={{ borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: C.ac + '26' }}>
                    <T w="b" size={10.5} c={C.ac2}>
                      {g.cry ? 'ALL VERSIONS' : 'STOCK'}
                    </T>
                  </View>
                </Pressable>
              ))}
            </>
          }
          renderItem={({ item, index }) => (
            <Rise i={index}>
              <CoinRow a={item} onPress={() => go(item.id)} />
            </Rise>
          )}
          ListEmptyComponent={found.isLoading ? <Activity /> : <Dim style={{ padding: 16 }}>No coin found.</Dim>}
          keyboardShouldPersistTaps="handled"
        />
      ) : k === 'new' ? (
        <FlatList
          data={nl.data || []}
          keyExtractor={(x) => x.m}
          ListHeaderComponent={
            <Dim size={12} style={{ paddingHorizontal: 16, paddingBottom: 6 }}>
              Launch Scout: every new launch as it happens. The chip = how many launches like it were still alive a week later (CoinGecko’s data).
            </Dim>
          }
          renderItem={({ item: x, index }) => {
            const ch = x.j?.stats24h?.priceChange
            const p7 = x.alive7?.p
            return (
              <Rise i={index}>
                <Pressable
                  onPress={() => go(x.m)}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 11,
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                    backgroundColor: pressed ? C.pn2 : 'transparent',
                  })}
                >
                  <Logo uri={x.j?.icon} size={36} fallback={x.s} />
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Row gap={6}>
                      <T w="b" size={15} numberOfLines={1} style={{ flexShrink: 1 }}>
                        ${x.s}
                      </T>
                      {p7 != null && (
                        <View
                          style={{
                            borderRadius: 6,
                            paddingHorizontal: 5,
                            paddingVertical: 1,
                            backgroundColor: (p7 >= 10 ? C.gn : p7 >= 3 ? C.am : C.rd) + '22',
                          }}
                        >
                          <T w="b" size={10.5} c={p7 >= 10 ? C.gn : p7 >= 3 ? C.am : C.rd}>
                            {p7 < 1 ? '<1' : p7.toFixed(0)}% last a week
                          </T>
                        </View>
                      )}
                    </Row>
                    <Dim size={12} numberOfLines={1}>
                      {x.lpName} · {ago(x.at)} ago{x.j?.holderCount ? ' · ' + x.j.holderCount.toLocaleString() + ' holders' : ''}
                    </Dim>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <T w="s" size={14.5}>
                      {x.j?.usdPrice ? px(x.j.usdPrice) : usd(x.liq)}
                    </T>
                    <Row gap={6}>
                      <Dim size={12}>{x.j?.mcap ? 'MC ' + usd(x.j.mcap) : 'pool ' + usd(x.liq)}</Dim>
                      {ch != null && (
                        <T w="s" size={12} c={upDn(ch)}>
                          {pct(ch)}
                        </T>
                      )}
                    </Row>
                  </View>
                </Pressable>
              </Rise>
            )
          }}
          ListEmptyComponent={nl.isLoading ? <Activity /> : <Dim style={{ padding: 16 }}>No new launches yet.</Dim>}
          ListFooterComponent={<CgCredit />}
        />
      ) : (
        <FlatList
          data={sortList(
            (list.data || []).filter((a) => a && a.id),
            so,
          )}
          keyExtractor={(a) => a.id}
          renderItem={({ item, index }) => (
            <Rise i={index}>
              <CoinRow a={item} onPress={() => go(item.id)} />
            </Rise>
          )}
          ListEmptyComponent={
            list.isLoading ? (
              <Activity />
            ) : (
              <Dim style={{ padding: 16 }}>
                {k === 'watch' ? 'No coins yet. Tap the star next to a coin’s name to add it.' : 'Nothing here.'}
              </Dim>
            )
          }
          ListFooterComponent={
            <Dim size={12} style={{ textAlign: 'center', padding: 12 }}>
              Coin lists: Jupiter · 24 h volume {usd((list.data || []).reduce((s, a) => s + vol24(a), 0))}
            </Dim>
          }
        />
      )}
    </Sheet>
  )
}
