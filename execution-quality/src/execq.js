// Execution Quality Report (built from 2026-12-01): for a Solana wallet's swaps, each fill against the market price the minute
// before it, and the total hidden cost.
//
//   hidden cost = amount in x price in (minute before) - amount out x price out (minute before) + network fee
//
// price = the close of the 1-minute candle before the swap's minute, from the token's deepest pool (CoinGecko pool OHLCV, the
// token's own side via `token=<mint>`), so the swap's own move is never its benchmark. Every token is priced that way, SOL and
// stablecoins too: nothing is assumed to be $1. A token's transfer tax (Token-2022) lands in the cost: it is real.
//
// Data: CoinGecko /networks/solana/wallets/<w>/trades (key) for the swaps, /networks/solana/tokens/multi?include=top_pools for
// symbols + each token's deepest pool, /networks/solana/pools/<pool>/ohlcv/minute for the prices; Solana RPC getTransaction for
// each swap's fee and the programs it used (without a key the swaps themselves are read from the chain too).
// The report is built a few steps per request (the page asks again until it's done) and kept 1 hour (D1 lt_eq), prices for good (lt_px).

import { rpcU, cg, hasKey, source, flushUse, num, addrOf, sec, paused } from './cg.js';

const SOL = 'So11111111111111111111111111111111111111112';
const TP_SINCE = 1796176000;   // 12-02: pools picked before pickPool() are picked again
const DAYS = 90, MAX_KEY = 200, MAX_FREE = 25, KEEP = 3600;
const APPS = [   // programs a swap went through -> the app / route people know. First match wins: trading bots, then aggregators, then venues
  ['BSfD6SHZigAfDWSjzD5Q41jw8LmKwtmjskPH9XW1mrRW', 'Photon'],
  ['JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4', 'Jupiter'], ['JUP4Fb2cqiRUcaTHdrPC8h2gNsA2ETXiPDD33WcGuJB', 'Jupiter'],
  ['61DFfeTKM7trxYcPQCM78bJ794ddZprZpAwAnLiwTpYH', 'JupiterZ (RFQ)'], ['DF1ow4tspfHX9JwWJsAb9epbkA8hmpSEAtxXy1V27QBH', 'DFlow'],
  ['6m2CDdhRgxpH4WjvdzxAYbGxwdGUz5MziiL5jek2kBma', 'OKX'],
  ['6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P', 'pump.fun'], ['pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA', 'PumpSwap'],
  ['LanMV9sAd7wArD4vJFi2qDdfnVhFxYSUg6eADduJ3uj', 'LaunchLab'], ['dbcij3LWUppWqq96dh6gJWwBifmcGfLSB5D4DuSMaqN', 'Meteora DBC'],
  ['boop8hVGQGqehUK2iVEMEnMrL5RbjywRzHKBmBE7ry4', 'boop.fun'],
  ['9H6tua7jkLhdm3w8BvgpTn5LZNU7g4ZynDmCiNN3q6Rp', 'HumidiFi'], ['SoLFiHG9TfgtdUXUjWAxi3LtvYuFyDLVhBWxdMZxyCe', 'SolFi'],
  ['ZERor4xhbUycZ6gb9ntrhqscUcZmAbQDjEAtCf4hbZY', 'ZeroFi'], ['TessVdML9pBGgG9yGks7o4HewRaXVAMuoVj4x83GLQH', 'Tessera V'],
  ['goonERTdGsjnkZqWuVjs73BZ3Pb9qoCUdBUL17BnS5j', 'GoonFi'], ['2wT8Yq49kHgDzXuPxZSaeLaH1qbmGXtEyPy64bL7aD3c', 'Lifinity'],
  ['PhoeNiXZ8ByJGLkxNfZRnkUfjvmuYqLR89jjFHGqdXY', 'Phoenix'], ['MNFSTqtC93rEfYHB6hF82sKdZpUDFWkViLByLd1k1Ms', 'Manifest'],
  ['675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8', 'Raydium'],
  ['CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C', 'Raydium'], ['CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK', 'Raydium'],
  ['LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo', 'Meteora'], ['cpamdpZCGKUy5JxQXB4dcpGPiikHawvSWAd6mEn1sGG', 'Meteora'],
  ['Eo7WjKq67rjJQSZxS6z3YkapzY3eMj6Xy8X5EQVn5UaB', 'Meteora'],
  ['whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc', 'Orca'], ['FLUXubRmkEi2q6K3Y9kBPg9248ggaZVsoSFhtJHSrm1X', 'FluxBeam'],
];
const appOf = keys => { for (const [p, n] of APPS) if (keys.includes(p)) return n; return 'Other'; };

async function tables(db) {
  if (tables.ok) return; tables.ok = 1;
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS lt_eq (w TEXT PRIMARY KEY, at INTEGER NOT NULL, v TEXT NOT NULL)'),
    db.prepare('CREATE TABLE IF NOT EXISTS lt_px (pool TEXT NOT NULL, m TEXT NOT NULL, t INTEGER NOT NULL, p REAL, PRIMARY KEY (pool, m, t))'),
    db.prepare('CREATE TABLE IF NOT EXISTS lt_tpool (m TEXT PRIMARY KEY, at INTEGER NOT NULL, pool TEXT, liq REAL)'),
  ]);
}
const defRpc = env => async (method, params) => {
  const r = await fetch(rpcU(env.SOLANA_RPC) || 'https://api.mainnet-beta.solana.com', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: AbortSignal.timeout(12000) });
  const d = await r.json(); if (d.error) throw new Error(d.error.message); return d.result;
};
const pool = async (n, items, fn) => { const out = []; let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]).catch(() => null); } })); return out; };
export const isWallet = w => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(w || '');

// one CoinGecko wallet-trades row set -> swaps (a route through several pools = one swap, by tx: intermediate tokens cancel out)
export function mergeTrades(rows) {
  const by = {};
  for (const r of rows) { const a = r.attributes || r, h = a.tx_hash; if (!h) continue;
    const s = by[h] ||= { sig: h, t: sec(a.block_timestamp), d: {}, dex: a.pool_dex || null, px: {} };
    s.d[a.from_token_address] = (s.d[a.from_token_address] || 0) - (+a.from_token_amount || 0);
    s.d[a.to_token_address] = (s.d[a.to_token_address] || 0) + (+a.to_token_amount || 0);
    s.px[a.from_token_address] = +a.price_from_in_usd || null; s.px[a.to_token_address] = +a.price_to_in_usd || null; }
  return Object.values(by).map(legs).filter(Boolean);
}
function legs(s) {
  const e = Object.entries(s.d).filter(([, v]) => Math.abs(v) > 1e-12).sort((a, b) => a[1] - b[1]);
  if (e.length < 2 || e[0][1] >= 0 || e[e.length - 1][1] <= 0) return null;
  return { sig: s.sig, t: s.t, dex: s.dex, in: { m: e[0][0], a: -e[0][1] }, out: { m: e[e.length - 1][0], a: e[e.length - 1][1] } };
}
// a parsed transaction -> {fee SOL, app} and (keyless mode) the swap itself from the wallet's balance changes
export function fromTx(tx, w) {
  if (!tx || !tx.meta) return null;
  const K = tx.transaction?.message?.accountKeys || [], keys = K.map(k => typeof k === 'string' ? k : k.pubkey);
  const nSig = tx.transaction?.message?.header?.numRequiredSignatures;   // (raw encoding; jsonParsed marks each key's `signer`)
  const signed = K.some((k, i) => (k && typeof k === 'object' && 'signer' in k ? k.signer : i < (nSig || 1)) && keys[i] === w);
  const loaded = [...(tx.meta.loadedAddresses?.writable || []), ...(tx.meta.loadedAddresses?.readonly || [])];
  const all = [...keys, ...loaded], payer = keys[0] === w, fee = (tx.meta.fee || 0) / 1e9;
  // gasless (Jupiter Ultra and others): the wallet signs but someone else pays the network fee, so the wallet's fee is 0
  const out = { fee: payer ? fee : 0, app: appOf(all), ok: !tx.meta.err, signer: signed, gasless: signed && !payer ? 1 : 0 };
  const d = {}, pre = {}, post = {};
  for (const b of tx.meta.preTokenBalances || []) if (b.owner === w) pre[b.accountIndex] = b;
  for (const b of tx.meta.postTokenBalances || []) if (b.owner === w) post[b.accountIndex] = b;
  let newAcc = 0, closed = 0;
  for (const i of new Set([...Object.keys(pre), ...Object.keys(post)])) { const a = pre[i], b = post[i], m = (a || b).mint;
    d[m] = (d[m] || 0) + ((+b?.uiTokenAmount?.uiAmountString || 0) - (+a?.uiTokenAmount?.uiAmountString || 0));
    if (!a) newAcc++; if (!b) closed++; }
  const wi = keys.indexOf(w);
  if (wi >= 0) { let sol = ((tx.meta.postBalances[wi] || 0) - (tx.meta.preBalances[wi] || 0)) / 1e9;
    if (payer) sol += fee;   // the fee is counted apart
    sol += newAcc * 0.00203928 - closed * 0.00203928;   // token account rent is a deposit, not a trade
    d[SOL] = (d[SOL] || 0) + sol; }
  out.swap = legs({ sig: tx.transaction?.signatures?.[0], t: tx.blockTime, d, dex: null });
  // transfer tax (Token-2022 transfer fee: StonkFun coins and other taxed tokens): what left one account and never reached the other is
  // withheld by the token, so a token's balance changes over EVERY account in the transaction sum to minus the tax (0 for untaxed tokens)
  if (out.swap) {
    const net = {}, P = {}, Q = {};
    for (const b of tx.meta.preTokenBalances || []) P[b.accountIndex] = b;
    for (const b of tx.meta.postTokenBalances || []) Q[b.accountIndex] = b;
    for (const i of new Set([...Object.keys(P), ...Object.keys(Q)])) { const a = P[i], b = Q[i], m = (a || b).mint;
      net[m] = (net[m] || 0) + ((+b?.uiTokenAmount?.uiAmountString || 0) - (+a?.uiTokenAmount?.uiAmountString || 0)); }
    const tx2 = m => { const v = -(net[m] || 0); return v > 1e-9 && m !== SOL ? v : 0; };
    out.swap.tax = { in: tx2(out.swap.in.m), out: tx2(out.swap.out.m) };
  }
  return out;
}

// prices: CoinGecko, minute candle before t from the token's deepest pool, cached for good
async function priceAt(env, db, poolAddr, m, t) {
  const tm = Math.floor(t / 60) * 60 - 60;   // the minute before the swap's minute
  const c = await db.prepare('SELECT p FROM lt_px WHERE pool = ? AND m = ? AND t = ?').bind(poolAddr, m, tm).first().catch(() => null);
  if (c) return c.p;
  const d = await cg(env, `/networks/solana/pools/${poolAddr}/ohlcv/minute`, { before_timestamp: tm + 59, limit: 3, include_empty_intervals: true, token: m, currency: 'usd' });
  // the last close at or before that minute. A pool's price only moves on a trade, so a quiet pool's last close is still its price;
  // a last trade over a day before the swap is too old to call a market price
  const L = (d?.data?.attributes?.ohlcv_list || []).filter(x => x[0] <= tm && x[0] > tm - 86400).sort((a, b) => b[0] - a[0]);
  const p = L.length ? +L[0][4] : null;
  if (p) await db.prepare('INSERT OR IGNORE INTO lt_px (pool, m, t, p) VALUES (?, ?, ?, ?)').bind(poolAddr, m, tm, p).run().catch(() => {});
  return p;
}

// GET /execution/<wallet>: builds a step further each call; {status: working | done | error}
export async function execReport(env, w, deps = {}) {
  if (!isWallet(w)) return { status: 'error', error: 'not a Solana address' };
  const db = env.DB; await tables(db);
  const rpc = deps.rpc || defRpc(env), now = Math.floor(Date.now() / 1000), key = hasKey(env);
  const row = await db.prepare('SELECT at, v FROM lt_eq WHERE w = ?').bind(w).first();
  let R = row ? JSON.parse(row.v) : null;
  if (R && R.status === 'done' && now - row.at < KEEP) return R;
  if (!R || R.status === 'done' || R.status === 'error' || now - row.at > KEEP) R = { w, status: 'working', step: 'list', at: now, src: source(env), swaps: [], sigs: null, tok: {} };
  // one step at a time per wallet (a page polls every few seconds)
  if (R.busy && now - R.busy < 25) return view(R);
  if (paused()) return { ...view(R), wait: 1 };
  R.busy = now; await save(db, w, R);
  try {
    if (R.step === 'list') await stepList(env, R, rpc, now);
    else if (R.step === 'tx') await stepTx(env, R, rpc);
    else if (R.step === 'tok') await stepTok(env, R, db);
    else if (R.step === 'px') await stepPx(env, db, R, deps);
  } catch (e) { if (!e.wait) { R.status = 'error'; R.error = String(e.message || e).slice(0, 200); } }
  R.busy = 0;
  if (R.step === 'sum' && deps.reg && !R.reg) {   // the token registry (tokens.xyz), when the host checks it: only the coins it flags are kept
    R.reg = {};
    try { const g = await deps.reg([...new Set(R.swaps.flatMap(s => [s.in.m, s.out.m]))]) || {};
      for (const [m, x] of Object.entries(g)) { if (!x) continue; const imp = (x.w || []).includes('possible_impersonation') ? 1 : 0;
        if (x.a || imp) R.reg[m] = { a: x.a || null, imp, v: x.v ? 1 : 0 }; } } catch (e) {}
  }
  if (R.step === 'sum') { summarize(R, deps.t7 ? await deps.t7(R.swaps.map(s => s.sig)).catch(() => ({})) : {}); R.status = 'done'; }
  await save(db, w, R); await flushUse(env);
  return view(R);
}
const save = (db, w, R) => db.prepare('INSERT INTO lt_eq (w, at, v) VALUES (?, ?, ?) ON CONFLICT (w) DO UPDATE SET at = excluded.at, v = excluded.v').bind(w, R.at, JSON.stringify(R)).run();
function view(R) {
  const n = R.swaps.length, priced = R.swaps.filter(s => s.pin !== undefined).length;
  if (R.status !== 'done') return { status: R.status, error: R.error, wait: paused() ? 1 : 0, step: R.step, src: R.src, n, done: R.step === 'px' ? priced : R.step === 'tx' ? R.txi || 0 : 0, total: n };
  const { busy, sigs, tok, ...out } = R; return out;
}

async function stepList(env, R, rpc, now) {
  if (hasKey(env)) {   // CoinGecko's own record of the wallet's trades: 30-day windows (its limit), newest first, 90 days (DAYS), MAX_KEY swaps
    const W = R.win ||= { k: 0, rows: [] };
    while (W.k < DAYS / 30) {
      const to = now - W.k * 30 * 86400, from = to - 30 * 86400; let cursor = null;
      for (let p = 0; p < 3; p++) {
        const d = await cg(env, `/networks/solana/wallets/${R.w}/trades`, { from: new Date(from * 1000).toISOString().slice(0, 16), to: new Date(to * 1000).toISOString().slice(0, 16), per_page: 300, cursor });
        W.rows = W.rows.concat(d.data || []); cursor = d.meta?.next_cursor; if (!cursor) break; }
      W.k++;
      if (mergeTrades(W.rows).length >= MAX_KEY) break;
    }
    R.swaps = mergeTrades(W.rows).sort((a, b) => b.t - a.t).slice(0, MAX_KEY); delete R.win;
    R.step = R.swaps.length ? 'tx' : 'sum';
  } else {   // keyless: the wallet's own transactions, read from the chain
    if (!R.sigs) { const s = await rpc('getSignaturesForAddress', [R.w, { limit: 120 }]);
      R.sigs = (s || []).filter(x => !x.err && x.blockTime > now - 30 * 86400).map(x => x.signature); R.txi = 0; R.step = 'tx'; R.chain = 1; }
  }
}
async function stepTx(env, R, rpc) {
  const N = 20;
  if (R.chain) {   // keyless: read transactions until MAX_FREE swaps are found
    const part = R.sigs.slice(R.txi, R.txi + N);
    const T = await pool(4, part, sig => rpc('getTransaction', [sig, { maxSupportedTransactionVersion: 1, encoding: 'jsonParsed' }]));
    T.forEach(tx => { const f = fromTx(tx, R.w); if (f?.ok && f.swap && f.signer) R.swaps.push({ ...f.swap, fee: f.fee, app: f.app, gl: f.gasless, chain: 1 }); });
    R.txi += part.length;
    if (R.txi >= R.sigs.length || R.swaps.length >= MAX_FREE) { R.swaps = R.swaps.slice(0, MAX_FREE); R.step = R.swaps.length ? 'tok' : 'sum'; }
  } else {
    const todo = R.swaps.filter(s => s.fee === undefined).slice(0, N);
    const T = await pool(5, todo, s => rpc('getTransaction', [s.sig, { maxSupportedTransactionVersion: 1, encoding: 'jsonParsed' }]));
    // the amounts that count are the wallet's own balance changes in the transaction: CoinGecko's trade rows are the pool's side,
    // which leave out what the wallet paid on top (a trading bot's fee, a Jito tip, an app's fee). Kept: CoinGecko's amounts (s.cg)
    // to tell those apart. When the chain shows a different pair (several swaps in one transaction), CoinGecko's row stands.
    todo.forEach((s, i) => { const f = fromTx(T[i], R.w); s.fee = f ? f.fee : null; s.app = f ? f.app : (s.dex || 'Other'); s.gl = f?.gasless || 0;
      const c = f?.ok && f.swap; if (c && c.in.m === s.in.m && c.out.m === s.out.m) { s.cg = { in: s.in.a, out: s.out.a }; s.in = c.in; s.out = c.out; s.tax = c.tax; s.chain = 1; } });
    R.txi = R.swaps.filter(s => s.fee !== undefined).length;
    if (!R.swaps.some(s => s.fee === undefined)) R.step = 'tok';
  }
}
async function stepTok(env, R, db) {
  // symbols: 30 tokens a call
  const ms = [...new Set(R.swaps.flatMap(s => [s.in.m, s.out.m]))];
  if (!R.sym) {   // (marked done only once every part answered: a rate-limited call is asked again on the next step)
    for (let i = 0; i < ms.length; i += 30) {
      const d = await cg(env, '/networks/solana/tokens/multi/' + ms.slice(i, i + 30).join(','), {});
      for (const t of d.data || []) { const a = t.attributes || {}; R.tok[a.address] = { s: a.symbol || a.address.slice(0, 4) }; } }
    for (const m of ms) R.tok[m] ||= { s: m.slice(0, 4) };
    R.sym = 1; return; }
  for (const m of ms) R.tok[m] ||= { s: m.slice(0, 4) };
  // each token's market = its busiest pool over 24 h. Not the biggest reported reserve: CoinGecko's top pool for SOL is a SOL/MONERO
  // pool with a $1.4B "reserve" and no trades for hours; by volume SOL is its SOL/USDC pool. Kept a day per token.
  const now = Math.floor(Date.now() / 1000), todo = ms.filter(m => R.tok[m].pool === undefined).slice(0, hasKey(env) ? 20 : 4);
  await pool(hasKey(env) ? 5 : 1, todo, async m => {
    const c = await db.prepare('SELECT pool, liq FROM lt_tpool WHERE m = ? AND at > ?').bind(m, Math.max(now - 86400, TP_SINCE)).first().catch(() => null);
    if (c) { R.tok[m].pool = c.pool; R.tok[m].liq = c.liq; return; }
    try { const d = await cg(env, `/networks/solana/tokens/${m}/pools`, { sort: 'h24_volume_usd_desc', page: 1 });
      const P = pickPool(d.data || [], m);
      R.tok[m].pool = P?.a || null; R.tok[m].liq = P?.l || 0;
      await db.prepare('INSERT INTO lt_tpool (m, at, pool, liq) VALUES (?, ?, ?, ?) ON CONFLICT (m) DO UPDATE SET at = excluded.at, pool = excluded.pool, liq = excluded.liq').bind(m, now, R.tok[m].pool, R.tok[m].liq).run();
    } catch (e) { if (e.wait) return; R.tok[m].tr = (R.tok[m].tr || 0) + 1; if (R.tok[m].tr >= 4) R.tok[m].pool = null; } });
  if (ms.every(m => R.tok[m].pool !== undefined)) R.step = 'px';
}
// the market for a token: its busiest pool over 24 h whose price for it agrees (within 15%) with the volume-weighted median of its 6 busiest
// pools. A single busy pool can be mispriced: SanDisk's SNDK read $91 in its busiest pool while every other pool and the fills said $734.
export function pickPool(rows, m) {
  const P = rows.map(p => { const a = p.attributes || {}, base = addrOf(p.relationships?.base_token?.data?.id) === m;
    return { a: a.address, v: num(a.volume_usd?.h24) || 0, l: num(a.reserve_in_usd) || 0, px: num(base ? a.base_token_price_usd : a.quote_token_price_usd) }; })
    .filter(x => x.a).sort((a, b) => b.v - a.v);
  const top = P.slice(0, 6).filter(x => x.px > 0).sort((a, b) => a.px - b.px), tv = top.reduce((t, x) => t + x.v, 0);
  let med = null, run = 0; for (const x of top) { run += x.v; if (run >= tv / 2) { med = x.px; break; } }
  if (!med && top.length) med = top[Math.floor(top.length / 2)].px;
  return (med ? P.find(x => x.px > 0 && Math.abs(x.px / med - 1) <= 0.15) : null) || P[0] || null;
}
async function stepPx(env, db, R, deps) {
  const N = hasKey(env) ? 40 : 6, jobs = [];
  for (const s of R.swaps) { for (const leg of ['in', 'out']) if (s['p' + leg] === undefined) jobs.push([s, leg]); if (jobs.length >= N) break; }
  await pool(hasKey(env) ? 6 : 1, jobs, async ([s, leg]) => { const tk = R.tok[s[leg].m], k = 'p' + leg;
    if (!tk?.pool) { s[k] = null; return; }
    try { s[k] = await priceAt(env, db, tk.pool, s[leg].m, s.t); }
    catch (e) { if (e.wait) return; s.tr = (s.tr || 0) + 1; if (s.tr >= 6) s[k] = null; } });   // a rate-limit pause just waits; any other failure is tried again, 6 times at most
  if (!R.swaps.some(s => s.pin === undefined || s.pout === undefined)) R.step = 'sum';
}

// the report
export function summarize(R, t7 = {}) {
  const chainAll = !!R.chain || R.swaps.every(x => x.chain);
  const solPx = {}; let traded = 0, impact = 0, fees = 0, extra = 0, tax = 0, n = 0;
  const S = R.swaps.map(s => {
    const ti = R.tok[s.in.m] || {}, to = R.tok[s.out.m] || {};
    const o = { sig: s.sig, t: s.t, app: t7[s.sig] ? 'Terminal 7' : (s.app || s.dex || 'Other'), in: { m: s.in.m, s: ti.s, a: s.in.a, p: s.pin }, out: { m: s.out.m, s: to.s, a: s.out.a, p: s.pout }, fee: s.fee, gl: s.gl || 0,
      rg: R.reg?.[s.in.m] || R.reg?.[s.out.m] ? { in: R.reg?.[s.in.m] || null, out: R.reg?.[s.out.m] || null } : undefined };
    if (s.pin && s.pout) {
      o.vin = s.in.a * s.pin; o.vout = s.out.a * s.pout;
      const sp = s.in.m === SOL ? s.pin : s.out.m === SOL ? s.pout : null; if (sp) solPx.v = sp;
      o.feeU = s.fee ? s.fee * (sp || solPx.v || 0) : 0;
      // extra = paid beyond the pool's own fill (more in, or less out, than CoinGecko's trade rows): bot / app fees, tips
      // transfer tax: the token's own fee on the transfer (StonkFun coins: their holders' rewards), at the leg's price
      o.tax = s.tax ? (s.tax.in || 0) * s.pin + (s.tax.out || 0) * s.pout : 0;
      o.extra = s.cg ? Math.max(0, (s.in.a - s.cg.in) * s.pin + (s.cg.out - s.out.a) * s.pout - o.tax) : 0;
      o.impact = o.vin - o.vout - o.extra - o.tax; o.cost = o.impact + o.extra + o.tax + o.feeU; o.pct = o.vin ? 100 * o.cost / o.vin : null;
      // liquidity the trade went into: the coin side (the token that isn't SOL / a stablecoin with deeper pools)
      o.liq = Math.min(ti.liq || Infinity, to.liq || Infinity); if (!Number.isFinite(o.liq)) o.liq = null;
      o.flag = o.pct != null && Math.abs(o.pct) > 50 ? 'check' : o.liq != null && o.liq < 10000 ? 'thin' : o.pct >= 5 ? 'bad' : null;
      if (o.flag !== 'check') { traded += o.vin; impact += o.impact; fees += o.feeU; extra += o.extra; tax += o.tax; n++; }
    } else o.flag = 'noprice';
    return o;
  });
  const grp = (key) => { const g = {}; for (const o of S) if (o.cost != null && o.flag !== 'check') { const k = key(o), x = g[k] ||= { k, n: 0, vin: 0, cost: 0 }; x.n++; x.vin += o.vin; x.cost += o.cost; } return Object.values(g).map(x => ({ ...x, pct: x.vin ? 100 * x.cost / x.vin : null })); };
  const liqB = o => o.liq == null ? 'unknown' : o.liq < 1e4 ? 'Under $10K' : o.liq < 1e5 ? '$10K - $100K' : o.liq < 1e6 ? '$100K - $1M' : 'Over $1M';
  const worst = S.filter(o => o.cost != null && o.flag !== 'check').sort((a, b) => b.cost - a.cost)[0] || null;
  R.swaps = S; R.sum = { n: S.length, priced: n, traded, impact, fees, extra, tax, cost: impact + fees + extra + tax, pct: traded ? 100 * (impact + fees + extra + tax) / traded : null,
    gasless: S.filter(o => o.gl).length, reg: S.filter(o => o.rg).length, chain: chainAll, worst: worst && { sig: worst.sig, cost: worst.cost, pct: worst.pct, vin: worst.vin },
    byApp: grp(o => o.app).sort((a, b) => b.n - a.n), byLiq: ['Under $10K', '$10K - $100K', '$100K - $1M', 'Over $1M'].map(k => grp(liqB).find(x => x.k === k) || { k, n: 0, vin: 0, cost: 0, pct: null }),
    from: S.length ? Math.min(...S.map(o => o.t)) : null, to: S.length ? Math.max(...S.map(o => o.t)) : null };
  R.at = Math.floor(Date.now() / 1000);
}
