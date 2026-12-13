// BUY / SELL, the Degen Emulator's order ticket in the site's swap look: Market · Leverage · Bots. Market = a Sell box over a Buy
// box with the flip arrow between (SOL -> the coin, or the coin you hold -> SOL), market or limit price, take profit / stop loss.
// Leverage = long or short 2-50x with its liquidation price. Bots = the Long Tail Bot or one of Terminal 7's top 25 strategies.
// All on the 100 SOL paper wallet: fills are real Jupiter quotes, nothing is ever sent on chain.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ReactNode, useState } from 'react'
import { Pressable, ScrollView, TextInput, View } from 'react-native'
import { C, F } from '@/constants/theme'
import { Ic } from '@/components/icons'
import {
  Btn,
  CgCredit,
  Chip,
  Dim,
  Err,
  H,
  KV,
  Logo,
  Panel,
  PoweredJup,
  Row,
  Seg,
  Sheet,
  T,
  upDn,
} from '@/components/ui'
import { useSession } from '@/features/session'
import { asset, Asset, liqPrice, ltBot, paperMe, Pos2, simBot, simClose, simOrder, simTrade, strats } from '@/utils/api'
import { pct, px, sol, usd } from '@/utils/fmt'

export const SOLM = 'So11111111111111111111111111111111111111112'
const SOL_ICON =
  'https://raw.githubusercontent.com/solana-labs/token-list/main/assets/mainnet/So11111111111111111111111111111111111111112/logo.png'
type Mode = 'mkt' | 'lev' | 'bot'

function Box({ label, right, children }: { label: string; right?: ReactNode; children: ReactNode }) {
  return (
    <View style={{ backgroundColor: C.pn2, borderRadius: 16, borderWidth: 1, borderColor: C.ln, padding: 16, gap: 10 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T w="s" size={14.5}>
          {label}
        </T>
        {right}
      </Row>
      {children}
    </View>
  )
}
function Pill({ icon, sym }: { icon?: string; sym: string }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        backgroundColor: C.pn3,
        borderRadius: 999,
        paddingVertical: 6,
        paddingLeft: 6,
        paddingRight: 14,
      }}
    >
      <Logo uri={icon} size={30} fallback={sym} />
      <T w="b" size={16}>
        {sym}
      </T>
    </View>
  )
}
const numIn = () => ({ flex: 1, minWidth: 0, color: C.ink, fontFamily: F.s, fontSize: 30, padding: 0 }) as const
const Small = ({ v, set, ph }: { v: string; set: (x: string) => void; ph?: string }) => (
  <TextInput
    value={v}
    onChangeText={set}
    keyboardType="decimal-pad"
    placeholder={ph}
    placeholderTextColor={C.dim}
    style={{
      flex: 1,
      color: C.ink,
      fontFamily: F.m,
      fontSize: 16,
      backgroundColor: C.inp,
      borderColor: C.ln2,
      borderWidth: 1,
      borderRadius: 12,
      paddingHorizontal: 12,
      height: 44,
    }}
  />
)

export function TradeSheet({
  open,
  close,
  m,
  a,
  perp,
  buyList,
}: {
  open: boolean
  close: () => void
  m: string
  a?: Asset | null
  perp: boolean
  buyList?: Asset[]
}) {
  const { session, signIn } = useSession()
  const qc = useQueryClient()
  const me = useQuery({ queryKey: ['paper'], queryFn: paperMe, enabled: !!session, refetchInterval: 15000 })
  const solA = useQuery({ queryKey: ['asset', SOLM], queryFn: () => asset(SOLM), staleTime: 60000 })
  const solUsd = me.data?.solUsd || solA.data?.usdPrice || 0
  const [mode, setMode] = useState<Mode>('mkt')
  const [sell, setSell] = useState(false)
  const [side, setSide] = useState<1 | -1>(1)
  const [amt, setAmt] = useState('1'),
    [lev, setLev] = useState(5),
    [lim, setLim] = useState(''),
    [tp, setTp] = useState(''),
    [sl, setSl] = useState(''),
    [limOn, setLimOn] = useState(false),
    [tpOn, setTpOn] = useState(false),
    [frac, setFrac] = useState(1)
  const isSol = m === SOLM
  const [tgt, setTgt] = useState<Asset | null>(null)
  const picks = (buyList || []).filter((x) => x && x.id !== SOLM && x.usdPrice).slice(0, 6)
  const T0 = isSol && mode === 'mkt' ? tgt || picks[0] || null : a || null
  const tm = T0?.id || m
  const sym = T0?.symbol || '…',
    price = T0?.usdPrice
  const pos = (me.data?.pos || []) as Pos2[]
  const held = pos.filter((p) => p.m === m && p.k === 'spot')
  const heldV = held.reduce((s, p) => s + (p.v || 0), 0)
  const free = me.data?.sol
  const n = (x: string) => (x.trim() === '' ? null : Number(x))
  const set = (r: any) => qc.setQueryData(['paper'], r.me)
  const go = useMutation({
    mutationFn: async () => {
      if (!session) {
        await signIn()
        return null
      }
      if (sell) {
        if (!held.length) throw new Error('You hold no $' + sym)
        let r: any = null
        for (const p of held) r = await simClose(p.id, frac)
        return r
      }
      const v = Number(amt),
        at = limOn ? n(lim) : null
      if (!(v > 0)) throw new Error('Enter an amount of SOL')
      const s2 = mode === 'mkt' ? 'buy' : side > 0 ? 'long' : 'short'
      if (limOn && !at) throw new Error('Enter the limit price')
      if (at) return simOrder({ m: tm, sol: v, side: s2, at, lev: mode === 'lev' ? lev : undefined })
      return simTrade({
        m: tm,
        sol: v,
        side: s2,
        lev: mode === 'lev' ? lev : undefined,
        tp: tpOn ? n(tp) : null,
        sl: tpOn ? n(sl) : null,
      })
    },
    onSuccess: (r) => r && set(r),
  })
  const v = Number(amt) || 0
  const getQty = price && solUsd ? (v * solUsd * 0.995) / price : null
  const liq = mode === 'lev' && price ? liqPrice(side, (limOn && n(lim)) || price, lev) : null
  const label = !session
    ? 'Sign in free for 100 paper SOL'
    : sell
      ? 'Sell ' + (frac === 1 ? 'all' : Math.round(frac * 100) + '%') + ' of $' + sym
      : limOn
        ? 'Place limit ' + (mode === 'mkt' ? 'buy' : side > 0 ? 'long' : 'short')
        : mode === 'mkt'
          ? 'Buy $' + sym
          : (side > 0 ? 'Long ' : 'Short ') + lev + 'x $' + sym
  const amtChips = (
    <Row gap={8} style={{ flexWrap: 'wrap' }}>
      {['0.5', '1', '5'].map((x) => (
        <Chip key={x} on={amt === x} onPress={() => setAmt(x)}>
          {x}
        </Chip>
      ))}
      {[
        [0.25, '25%'],
        [0.5, 'Half'],
        [0.99, 'Max'],
      ].map(([f, t]) => (
        <Chip key={t as string} onPress={() => setAmt(String(Math.floor((free ?? 100) * (f as number) * 1000) / 1000))}>
          {t as string}
        </Chip>
      ))}
    </Row>
  )
  return (
    <Sheet
      open={open}
      close={close}
      title={
        <Row gap={10}>
          <T w="b" size={15} style={{ letterSpacing: 0.6 }}>
            BUY / SELL
          </T>
          <T w="s" size={14} c={C.dim}>
            {a?.symbol || '…'}
          </T>
        </Row>
      }
      sub="Paper trading for degens"
    >
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
        <Row style={{ justifyContent: 'space-between' }}>
          <View>
            <Dim size={13}>Paper wallet</Dim>
            <T w="b" size={17}>
              {session ? 'Free ' + sol(free, 2) : '100 SOL to start'}
            </T>
          </View>
          {!session && <Btn title="Sign in free" size="s" onPress={() => go.mutate()} />}
        </Row>
        <Row gap={4}>
          {(
            [
              ['mkt', 'Market'],
              ['lev', 'Leverage'],
              ['bot', 'Bots'],
            ] as [Mode, string][]
          ).map(([k, t]) => (
            <Pressable
              key={k}
              onPress={() => setMode(k)}
              style={{
                paddingHorizontal: 18,
                height: 38,
                borderRadius: 999,
                justifyContent: 'center',
                backgroundColor: mode === k ? C.on : 'transparent',
              }}
            >
              <T w="s" size={16} c={mode === k ? (C.dark ? C.ac2 : C.ac) : C.dim}>
                {t}
              </T>
            </Pressable>
          ))}
        </Row>

        {mode === 'bot' ? (
          <Bots close={close} />
        ) : mode === 'lev' && !perp ? (
          <Panel>
            <H>No perp market</H>
            <Dim>
              No perp exchange lists ${sym}, so there’s no leverage on it. Trade it on Market, or open SOL, BTC, ETH or
              a big coin to go long or short.
            </Dim>
          </Panel>
        ) : (
          <>
            {mode === 'lev' && (
              <Seg
                items={[
                  ['l', 'Long'],
                  ['s', 'Short'],
                ]}
                on={side > 0 ? 'l' : 's'}
                set={(k) => setSide(k === 'l' ? 1 : -1)}
                caps={false}
              />
            )}
            {mode === 'mkt' && sell ? (
              <Box
                label="Sell"
                right={
                  <Dim size={13}>
                    You hold{' '}
                    <T w="s" size={13}>
                      {held.length ? sol(heldV, 3) : 'none'}
                    </T>
                  </Dim>
                }
              >
                <Row>
                  <T w="s" size={30} style={{ flex: 1 }}>
                    {held.length ? Math.round(frac * 100) + '%' : '0'}
                  </T>
                  <Pill icon={a?.icon} sym={sym} />
                </Row>
                <Row gap={8}>
                  {[
                    [0.25, '25%'],
                    [0.5, '50%'],
                    [1, 'Max'],
                  ].map(([f, t]) => (
                    <Chip key={t as string} on={frac === f} onPress={() => setFrac(f as number)}>
                      {t as string}
                    </Chip>
                  ))}
                </Row>
              </Box>
            ) : (
              <Box
                label={mode === 'lev' ? 'Margin' : 'Sell'}
                right={
                  <Dim size={13}>
                    Free{' '}
                    <T w="s" size={13}>
                      {sol(free ?? 100, 2)}
                    </T>
                  </Dim>
                }
              >
                <Row>
                  <TextInput value={amt} onChangeText={setAmt} keyboardType="decimal-pad" style={numIn()} />
                  <Pill icon={SOL_ICON} sym="SOL" />
                </Row>
                {amtChips}
              </Box>
            )}
            {mode === 'mkt' && (
              <View style={{ alignItems: 'center', marginVertical: -22, zIndex: 2 }}>
                <Pressable
                  onPress={() => setSell(!sell)}
                  disabled={isSol}
                  accessibilityLabel="Flip"
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    backgroundColor: C.pn3,
                    borderWidth: 3,
                    borderColor: C.pn,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: isSol ? 0.4 : 1,
                  }}
                >
                  <Ic n="flip" size={18} c={C.txt2} />
                </Pressable>
              </View>
            )}
            {mode === 'mkt' ? (
              <Box label="Buy" right={<Dim size={13}>≈ {sell ? usd(heldV * frac * solUsd) : usd(v * solUsd)}</Dim>}>
                <Row>
                  <T w="s" size={34} style={{ flex: 1 }} numberOfLines={1}>
                    {sell
                      ? (heldV * frac).toFixed(3)
                      : getQty == null
                        ? '—'
                        : getQty >= 1000
                          ? Math.round(getQty).toLocaleString()
                          : getQty.toPrecision(4)}
                  </T>
                  {sell ? <Pill icon={SOL_ICON} sym="SOL" /> : <Pill icon={T0?.icon} sym={sym} />}
                </Row>
              </Box>
            ) : null}
            {mode === 'mkt' && isSol && picks.length > 0 && (
              <View style={{ gap: 8 }}>
                <Dim size={13}>Coin to buy with your SOL</Dim>
                <Row gap={8} style={{ flexWrap: 'wrap' }}>
                  {picks.map((x) => (
                    <Chip
                      key={x.id}
                      on={x.id === tm}
                      onPress={() => setTgt(x)}
                      icon={<Logo uri={x.icon} size={20} fallback={x.symbol} />}
                    >
                      {x.symbol + '  '}
                      <T w="s" size={12} c={upDn(x.stats24h?.priceChange)}>
                        {pct(x.stats24h?.priceChange)}
                      </T>
                    </Chip>
                  ))}
                </Row>
                <Dim size={12}>Or open any coin from Search. Leverage goes long or short SOL itself.</Dim>
              </View>
            )}
            {mode === 'lev' ? (
              <Box
                label="Leverage"
                right={
                  <T w="b" size={15} c={side > 0 ? C.gn : C.rd}>
                    {lev}x {side > 0 ? 'long' : 'short'}
                  </T>
                }
              >
                <Row gap={8} style={{ flexWrap: 'wrap' }}>
                  {[2, 3, 5, 10, 20, 50].map((x) => (
                    <Chip key={x} on={lev === x} onPress={() => setLev(x)}>
                      {x}x
                    </Chip>
                  ))}
                </Row>
                <Dim size={13}>
                  Position size {sol(v * lev, 2)} ≈ {usd(v * lev * solUsd)}
                </Dim>
              </Box>
            ) : null}

            {!sell && (
              <Seg
                items={[
                  ['m', 'Market price'],
                  ['l', 'Limit price'],
                ]}
                on={limOn ? 'l' : 'm'}
                set={(k) => setLimOn(k === 'l')}
                caps={false}
                small
              />
            )}
            {!sell && limOn && (
              <Row gap={8}>
                <Small v={lim} set={setLim} ph={'Price, now ' + px(price)} />
              </Row>
            )}
            <View style={{ gap: 9, paddingHorizontal: 4 }}>
              <KV k="Price now" v={px(price)} />
              {mode === 'lev' && liq != null && <KV k="Liquidated at about" v={px(liq)} vc={C.am} />}
              <KV k="T7 fee" v={mode === 'lev' ? '0.06% each way' : '0.5%'} />
              <KV k="Fills at" v={mode === 'lev' ? 'Jupiter Perps rules' : 'a real Jupiter quote'} />
            </View>
            {!sell && !limOn && (
              <Pressable
                onPress={() => setTpOn(!tpOn)}
                style={{
                  borderWidth: 1,
                  borderColor: C.ln2,
                  borderRadius: 14,
                  padding: 14,
                  gap: 10,
                }}
              >
                <Row style={{ justifyContent: 'space-between' }}>
                  <T w="s" size={15}>
                    Take profit / stop loss{' '}
                    <T size={14} c={C.dim}>
                      optional
                    </T>
                  </T>
                  <Ic n={tpOn ? 'up' : 'plus'} size={18} c={C.txt2} />
                </Row>
                {tpOn && (
                  <Row gap={8}>
                    <Small v={tp} set={setTp} ph="Take profit $" />
                    <Small v={sl} set={setSl} ph="Stop loss $" />
                  </Row>
                )}
              </Pressable>
            )}
            <Btn
              title={label}
              busy={go.isPending}
              kind={mode === 'lev' && session ? (side > 0 ? 'gn' : 'rd') : 'pri'}
              onPress={() => go.mutate()}
            />
            <Err e={go.error} />
            {go.isSuccess && go.data && (
              <T w="s" c={C.gn} style={{ textAlign: 'center' }}>
                Done. It’s under Positions.
              </T>
            )}
            <PoweredJup />
          </>
        )}
      </ScrollView>
    </Sheet>
  )
}

// Bots: run one on the paper wallet
function Bots({ close }: { close: () => void }) {
  const { session, signIn } = useSession()
  const qc = useQueryClient()
  const st = useQuery({ queryKey: ['strats'], queryFn: strats, staleTime: 300000 })
  const lt = useQuery({ queryKey: ['ltbot'], queryFn: ltBot, staleTime: 120000 })
  const [pick, setPick] = useState<string | null>(null)
  const [bud, setBud] = useState('10'),
    [per, setPer] = useState('1'),
    [max, setMax] = useState('5')
  const go = useMutation({
    mutationFn: async () => {
      if (!session) await signIn()
      return simBot(pick!, Number(bud), Number(per), Number(max))
    },
    onSuccess: (r) => {
      qc.setQueryData(['paper'], r.me)
      setPick(null)
      close()
    },
  })
  const g = lt.data?.wallets?.gate,
    rd = lt.data?.wallets?.rand
  const form = (id: string) =>
    pick === id && (
      <View style={{ gap: 10, marginTop: 4 }}>
        <Row gap={8}>
          {(
            [
              ['Budget SOL', bud, setBud],
              ['SOL a trade', per, setPer],
              ['Open at once', max, setMax],
            ] as [string, string, (x: string) => void][]
          ).map(([l, val, f]) => (
            <View key={l} style={{ flex: 1, gap: 4 }}>
              <Dim size={11.5}>{l}</Dim>
              <Small v={val} set={f} />
            </View>
          ))}
        </Row>
        <Btn
          title={session ? 'Start this bot' : 'Sign in free to start it'}
          busy={go.isPending}
          onPress={() => go.mutate()}
        />
        <Err e={go.error} />
      </View>
    )
  return (
    <View style={{ gap: 12 }}>
      <Panel>
        <H>Long Tail Bot</H>
        <Dim>
          Buys only new launches whose survival odds beat their launchpad’s, sells dead ones at the day-1 check. Beside
          it, a twin that buys at random.
        </Dim>
        {g && (
          <Row style={{ justifyContent: 'space-between' }}>
            <View>
              <Dim size={11.5}>ODDS-GATED</Dim>
              <T w="b" size={20} c={upDn(g.ret)}>
                {pct(g.ret)}
              </T>
              <Dim size={12}>
                {g.n} buys · {g.won} won
              </Dim>
            </View>
            {rd && (
              <View style={{ alignItems: 'flex-end' }}>
                <Dim size={11.5}>RANDOM TWIN</Dim>
                <T w="b" size={20} c={upDn(rd.ret)}>
                  {pct(rd.ret)}
                </T>
                <Dim size={12}>
                  {rd.n} buys · {rd.won} won
                </Dim>
              </View>
            )}
          </Row>
        )}
        <Btn
          title={pick === 'lt' ? 'Close' : 'Run it on my paper wallet'}
          kind={pick === 'lt' ? 'sec' : 'pri'}
          onPress={() => setPick(pick === 'lt' ? null : 'lt')}
        />
        {form('lt')}
        <CgCredit what="Launch data and fill grades: data provided by" />
      </Panel>
      <H>Terminal 7’s top strategies</H>
      <Dim size={12.5}>Ranked by return on Terminal 7’s paper trader. Copy one onto your paper wallet.</Dim>
      <Err e={st.error} />
      {(st.data?.list || []).map((x) => (
        <Panel key={x.id} pad={12}>
          <Pressable onPress={() => setPick(pick === x.id ? null : x.id)}>
            <Row>
              <T w="b" size={14} c={C.dim} style={{ width: 24 }}>
                {x.rank}
              </T>
              <View style={{ flex: 1 }}>
                <T w="s" size={14.5}>
                  {x.name}
                </T>
                <Dim size={12}>
                  {x.n} trades · {x.open} open now
                </Dim>
              </View>
              <T w="b" size={15} c={upDn(x.pp)}>
                {pct(x.pp)}
              </T>
            </Row>
          </Pressable>
          {form(x.id)}
        </Panel>
      ))}
      <Dim size={12} style={{ textAlign: 'center' }}>
        Paper money only. Not advice.
      </Dim>
    </View>
  )
}
