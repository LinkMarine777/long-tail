// The coin's live trades and liquidations, as terminal7.xyz/degen reads them: Jupiter's on-chain trades every 4 s, and for a
// coin with perps each exchange's public feed (Binance, Bybit, OKX for BTC / ETH / SOL, Hyperliquid; stock perps Hyperliquid's
// xyz: market only), plus the last liquidations Gate and OKX publish. An exchange order filled in pieces (same venue, side and
// second) is one row; exchange trades under the size floor only count toward the last minute's buying vs selling.
import { useEffect, useRef, useState } from 'react'
import { Derivs, MAJORS, trades } from '@/utils/api'

export type TRow = {
  k: string
  ts: number
  p: number
  u: number
  q: number
  buy: boolean
  liq?: 'l' | 's'
  who: string
  tx?: string
}
export type Live = {
  rows: TRow[]
  kf: TRow[]
  win: { b: number; s: number }
  ses: { l: number; s: number }
  venues: string[]
}

const get = async (u: string) => {
  try {
    const r = await fetch(u)
    return r.ok ? r.json() : null
  } catch {
    return null
  }
}

type Box = {
  rows: TRow[]
  kf: TRow[]
  w: [number, boolean, number][]
  ses: { l: number; s: number }
  seen: Set<string>
  ven: Set<string>
}
const fresh = (): Box => ({ rows: [], kf: [], w: [], ses: { l: 0, s: 0 }, seen: new Set(), ven: new Set() })

export function useLive(m: string, d?: Derivs | null): Live {
  const R = useRef<Box>(fresh())
  const [snap, setSnap] = useState<Live>({ rows: [], kf: [], win: { b: 0, s: 0 }, ses: { l: 0, s: 0 }, venues: [] })
  const base = d?.base ? d.base.replace(/^xyz:/, '') : ''
  const kx = d?.k || 1
  const stock = !!d?.stock

  useEffect(() => {
    const S = (R.current = fresh())
    let live = true
    let dirty = true
    const socks: WebSocket[] = []
    const timers: ReturnType<typeof setInterval>[] = []
    const add = (r: TRow) => {
      // one order filled in pieces = one row
      const last = S.rows.find((x) => x.who === r.who && !x.tx && !r.tx && x.buy === r.buy && !x.liq && !r.liq && Math.floor(x.ts) === Math.floor(r.ts))
      if (last) {
        last.u += r.u
        last.q += r.q
        last.p = last.u / Math.max(1e-18, last.q)
      } else {
        S.rows.push(r)
        S.rows.sort((a, b) => b.ts - a.ts)
        if (S.rows.length > 150) S.rows.length = 150
      }
      dirty = true
    }
    const liqd = (ts: number, p: number, u: number, longGone: boolean, v: string, past?: boolean) => {
      if (u < 1000 || !(p > 0)) return
      const key = Math.round(ts) + '|' + v + '|' + Math.round(u)
      if (S.seen.has(key)) return
      S.seen.add(key)
      const r: TRow = { k: key, ts, p, u, q: u / p, buy: !longGone, liq: longGone ? 'l' : 's', who: v }
      S.kf.push(r)
      S.kf.sort((a, b) => b.ts - a.ts)
      if (S.kf.length > 300) S.kf.length = 300
      if (!past) {
        if (longGone) S.ses.l += u
        else S.ses.s += u
      }
      add({ ...r })
    }

    // Jupiter: every pool's trades
    const jup = async () => {
      try {
        const t = await trades(m)
        if (!live) return
        const now = Date.now()
        t.slice()
          .reverse()
          .forEach((x) => {
            if (!x.txHash || S.seen.has(x.txHash)) return
            S.seen.add(x.txHash)
            const u = x.usdVolume || 0,
              p = x.usdPrice || 0,
              ts = x.timestamp ? Date.parse(x.timestamp) / 1000 : now / 1000
            if (now / 1000 - ts < 60) S.w.push([ts * 1000, x.type === 'buy', u])
            add({
              k: x.txHash,
              ts,
              p,
              u,
              q: p ? u / p : 0,
              buy: x.type === 'buy',
              who: x.traderAddress ? x.traderAddress.slice(0, 4) + '…' + x.traderAddress.slice(-3) : '',
              tx: x.txHash,
            })
          })
      } catch {}
    }
    void jup()
    timers.push(setInterval(jup, 4000))

    const sock = (url: string, open: (w: WebSocket) => void, msg: (j: any) => void, venue: string) => {
      if (!live) return
      let w: WebSocket
      try {
        w = new WebSocket(url)
      } catch {
        return
      }
      socks.push(w)
      w.onopen = () => {
        S.ven.add(venue)
        open(w)
      }
      w.onmessage = (e) => {
        if (!live) return
        try {
          msg(JSON.parse(String(e.data)))
        } catch {}
      }
      w.onclose = () => {
        S.ven.delete(venue)
        if (live) setTimeout(() => sock(url, open, msg, venue), 5000)
      }
    }

    if (base && kx === 1) {
      const B = base,
        sym = B + 'USDT',
        major = MAJORS.includes(m),
        min = major ? (B === 'BTC' ? 25000 : 8000) : 2000
      const trade = (ts: number, p: number, u: number, buy: boolean, v: string) => {
        S.w.push([Date.now(), buy, u])
        if (u < min) return
        add({ k: v + ts + u, ts, p, u, q: u / p, buy, who: v })
      }
      if (!stock) {
        const CT = ({ BTC: 0.01, ETH: 0.1, SOL: 1 } as Record<string, number>)[B]
        // the last liquidations before we opened (Gate, OKX)
        void (async () => {
          const [gc, gl, ok] = await Promise.all([
            get('https://api.gateio.ws/api/v4/futures/usdt/contracts/' + B + '_USDT'),
            get('https://api.gateio.ws/api/v4/futures/usdt/liq_orders?contract=' + B + '_USDT&limit=100'),
            CT ? get('https://www.okx.com/api/v5/public/liquidation-orders?instType=SWAP&uly=' + B + '-USDT&state=filled&limit=100') : null,
          ])
          if (!live) return
          const now = Date.now() / 1000
          const qm = gc && +gc.quanto_multiplier
          const P: [number, number, number, boolean, string][] = []
          if (qm && Array.isArray(gl))
            gl.forEach((x: any) => {
              const sz = +x.order_size,
                p = +x.fill_price
              if (sz && p) P.push([+x.time, p, Math.abs(sz) * qm * p, sz < 0, 'Gate'])
            })
          if (ok?.data)
            ok.data.forEach((o: any) =>
              (o.details || []).forEach((x: any) => P.push([+x.ts / 1000, +x.bkPx, +x.bkPx * +x.sz * CT, x.posSide === 'long', 'OKX'])),
            )
          P.filter((e) => now - e[0] < 86400)
            .sort((a, b) => a[0] - b[0])
            .forEach((e) => liqd(e[0], e[1], e[2], e[3], e[4], true))
        })()
        const s = sym.toLowerCase()
        sock(
          'wss://fstream.binance.com/stream?streams=' + s + '@aggTrade/' + s + '@forceOrder',
          () => {},
          (j) => {
            const x = j.data
            if (!x) return
            if (x.e === 'aggTrade') trade(x.T / 1000, +x.p, +x.p * +x.q, !x.m, 'Binance')
            else if (x.e === 'forceOrder') liqd(x.o.T / 1000, +x.o.ap, +x.o.ap * +x.o.q, x.o.S === 'SELL', 'Binance')
          },
          'Binance',
        )
        sock(
          'wss://stream.bybit.com/v5/public/linear',
          (w) => {
            w.send(JSON.stringify({ op: 'subscribe', args: ['publicTrade.' + sym, 'allLiquidation.' + sym] }))
            timers.push(setInterval(() => w.readyState === 1 && w.send('{"op":"ping"}'), 20000))
          },
          (j) => {
            if (!j.topic || !j.data) return
            if (j.topic.startsWith('publicTrade'))
              j.data.forEach((x: any) => trade(x.T / 1000, +x.p, +x.p * +x.v, x.S === 'Buy', 'Bybit'))
            else j.data.forEach((x: any) => liqd(x.T / 1000, +x.p, +x.p * +x.v, x.S === 'Buy', 'Bybit'))
          },
          'Bybit',
        )
        if (CT)
          sock(
            'wss://ws.okx.com:8443/ws/v5/public',
            (w) => {
              w.send(
                JSON.stringify({
                  op: 'subscribe',
                  args: [
                    { channel: 'trades', instId: B + '-USDT-SWAP' },
                    { channel: 'liquidation-orders', instType: 'SWAP' },
                  ],
                }),
              )
              timers.push(setInterval(() => w.readyState === 1 && w.send('ping'), 25000))
            },
            (j) => {
              if (!j.arg || !j.data) return
              if (j.arg.channel === 'trades')
                j.data.forEach((x: any) => trade(x.ts / 1000, +x.px, +x.px * +x.sz * CT, x.side === 'buy', 'OKX'))
              else
                j.data.forEach((o: any) => {
                  if (o.instId !== B + '-USDT-SWAP') return
                  ;(o.details || []).forEach((x: any) =>
                    liqd(x.ts / 1000, +x.bkPx, +x.bkPx * +x.sz * CT, x.posSide === 'long', 'OKX'),
                  )
                })
            },
            'OKX',
          )
      }
      const hl = stock ? 'xyz:' + B : B
      sock(
        'wss://api.hyperliquid.xyz/ws',
        (w) => {
          w.send(JSON.stringify({ method: 'subscribe', subscription: { type: 'trades', coin: hl } }))
          timers.push(setInterval(() => w.readyState === 1 && w.send('{"method":"ping"}'), 30000))
        },
        (j) => {
          if (j.channel !== 'trades') return
          j.data.forEach((x: any) => trade(x.time / 1000, +x.px, +x.px * +x.sz, x.side === 'B', 'Hyperliquid'))
        },
        'Hyperliquid',
      )
    }
    timers.push(
      setInterval(() => {
        const cut = Date.now() - 60000
        while (S.w.length && S.w[0][0] < cut) S.w.shift()
        if (dirty || S.w.length) {
          dirty = false
          const win = S.w.reduce((a, x) => (x[1] ? { ...a, b: a.b + x[2] } : { ...a, s: a.s + x[2] }), { b: 0, s: 0 })
          setSnap({ rows: S.rows.slice(), kf: S.kf.slice(), win, ses: { ...S.ses }, venues: [...S.ven] })
        }
      }, 700),
    )
    return () => {
      live = false
      timers.forEach(clearInterval)
      socks.forEach((w) => {
        w.onclose = null
        try {
          w.close()
        } catch {}
      })
    }
  }, [m, base, kx, stock])

  return snap
}
