// Launch Survival Study (built from 2026-12-01): of the coins launched on each Solana launchpad, how many are still alive
// 1 hour, 1 / 2 / 3 / 5 / 7 / 10 / 14 / 21 / 30 days later, and what the first blocks of trading said about which ones.
//
// ALIVE at a checkpoint = the coin's pools together hold $5,000+ (CoinGecko's total_reserve_in_usd over all its pools, so a
// coin that graduated from its bonding curve to a DEX pool still counts) AND it traded $1,000+ in the 24 h before.
//
// Data (all CoinGecko, on-chain endpoints, network `solana`):
//   new launches     /onchain/pools/megafilter dexes=<launchpad> sort=pool_created_at_desc (key) | /networks/solana/new_pools (keyless)
//   checkpoints      /networks/solana/tokens/multi/<30 mints>: total liquidity + 24 h volume, 30 coins a call
//   first blocks     /networks/solana/pools/<pool>/trades/range (key, first 15 min) | /pools/<pool>/trades (keyless, last 300)
//   past cohorts     /pools/megafilter by pool age + /networks/solana/tokens/<mint>/ohlcv/day (key only): daily volume only,
//                    no liquidity history exists, so past cohorts are judged by volume and shown apart
// Tables (D1): lt_launch (one row a launch), lt_obs (one row a launch a checkpoint).

import { rpcU, cg, hasKey, source, usage, flushUse, num, addrOf, sec } from './cg.js';

export const LPS = { 'pump-fun': 'pump.fun', 'stonkfun': 'StonkFun', 'letsbonk-fun': 'letsbonk', 'bags-fm': 'Bags', 'raydium-launchlab': 'LaunchLab', 'boop-fun': 'boop',
  'meteora-dbc': 'Meteora DBC',   // the shared bonding curve many launchpads run on (Believe, Jupiter Studio and others): CoinGecko lists them as one
  // smaller launchpads, read together once an hour (one megafilter call for all of them)
  'moonit': 'Moonit', 'moonshot': 'Moonshot', 'heaven': 'Heaven', 'daos-fun': 'Daos.fun', 'virtuals-solana': 'Virtuals', 'token-mill': 'Token Mill',
  'wavebreak': 'Wavebreak', 'zora': 'Zora', 'clanker-solana': 'Clanker', 'printr-v2': 'Printr', 'metadao': 'MetaDAO', 'memefun': 'Meme.fun', 'easya-kickstart': 'EasyA Kickstart' };
const MAIN = ['pump-fun', 'stonkfun', 'letsbonk-fun', 'bags-fm', 'raydium-launchlab', 'boop-fun', 'meteora-dbc'];   // read every 10 minutes
export const SMALL = Object.keys(LPS).filter(k => !MAIN.includes(k));   // read together once an hour
const REG_TICK = 120;   // launches a run checked in the token registry (host hook deps.reg, optional)
export const CK = [1 / 24, 1, 2, 3, 5, 7, 10, 14, 21, 30];   // checkpoints, days after launch
export const LIQ_MIN = 5000, VOL_MIN = 1000;
const PUMP_TICK = 10;   // pump.fun: the 10 newest launches each 10-minute run (~1,440 a day: a sample); every other launchpad: every launch
const MULTI_TICK = 15, B0_TICK = 12, PAST_TICK = 150;   // CoinGecko calls a run at most, per step
const QUOTES = new Set(['So11111111111111111111111111111111111111112', 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', 'Es9vMFrzaCERmJrF8tRavSLA5eXbo1iWxGaZK7tvjwGQ']);
export const alive = o => o && o.liq != null ? (o.liq >= LIQ_MIN && o.vol >= VOL_MIN) : (o && o.vol >= VOL_MIN);

export async function tables(db) {
  if (tables.ok) return; tables.ok = 1;
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS lt_launch (pool TEXT PRIMARY KEY, m TEXT NOT NULL, lp TEXT NOT NULL, at INTEGER NOT NULL, s TEXT, liq0 REAL, b0 TEXT, b0at INTEGER, src TEXT NOT NULL DEFAULT \'live\')'),
    db.prepare('CREATE INDEX IF NOT EXISTS lt_launch_at ON lt_launch (at)'),
    db.prepare('CREATE INDEX IF NOT EXISTS lt_launch_m ON lt_launch (m)'),
    db.prepare('CREATE TABLE IF NOT EXISTS lt_obs (m TEXT NOT NULL, k INTEGER NOT NULL, at INTEGER NOT NULL, liq REAL, vol REAL, PRIMARY KEY (m, k))'),
    db.prepare('CREATE TABLE IF NOT EXISTS lt_state (k TEXT PRIMARY KEY, v TEXT)'),
  ]);
  await db.prepare('ALTER TABLE lt_launch ADD COLUMN rg TEXT').run().catch(() => {});   // (12-01) the token registry's read of the coin
  await db.prepare('ALTER TABLE lt_launch ADD COLUMN rgat INTEGER').run().catch(() => {});
  await db.prepare('ALTER TABLE lt_launch ADD COLUMN pc INTEGER').run().catch(() => {});   // (12-09) the LaunchLab platform read: 1 read, -1 no account
}
const st = async (db, k) => { try { return JSON.parse((await db.prepare('SELECT v FROM lt_state WHERE k = ?').bind(k).first())?.v || 'null'); } catch (e) { return null; } };
const stSet = (db, k, v) => db.prepare('INSERT INTO lt_state (k, v) VALUES (?, ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v').bind(k, JSON.stringify(v)).run();

// one pool record (megafilter / new_pools row) -> a launch, or null
function launchOf(p, lp) {
  const a = p.attributes || {}, m = addrOf(p.relationships?.base_token?.data?.id);
  if (!m || QUOTES.has(m)) return null;
  return { pool: a.address || addrOf(p.id), m, lp, at: sec(a.pool_created_at), s: String(a.name || '').split(' / ')[0].slice(0, 24), liq0: num(a.reserve_in_usd) };
}
async function saveLaunches(db, L) {
  L = L.filter(x => x && x.at); if (!L.length) return 0;
  const r = await db.batch(L.map(x => db.prepare('INSERT OR IGNORE INTO lt_launch (pool, m, lp, at, s, liq0, src) VALUES (?, ?, ?, ?, ?, ?, \'live\')').bind(x.pool, x.m, x.lp, x.at, x.s, x.liq0)));
  return r.reduce((n, x) => n + (x.meta?.changes || 0), 0);
}

// 1. new launches
async function collect(env, db, log) {
  let added = 0;
  if (hasKey(env)) {
    const last = (await st(db, 'small')) || 0, nowS = Math.floor(Date.now() / 1000);
    if (nowS - last >= 3300) {   // the small launchpads: one call for all, once an hour, launches of the last 1.2 h
      for (let page = 1; page <= 5; page++) {
        const d = await cg(env, '/pools/megafilter', { networks: 'solana', dexes: SMALL.join(','), sort: 'pool_created_at_desc', pool_created_hour_max: 1.2, include: 'base_token', page }).catch(e => { log.push('small: ' + e.message); return null; });
        if (!d) break;
        added += await saveLaunches(db, (d.data || []).map(p => { const dex = p.relationships?.dex?.data?.id; return LPS[dex] ? launchOf(p, dex) : null; }));
        if ((d.data || []).length < 20) break; }
      await stSet(db, 'small', nowS);
    }
    for (const dex of MAIN) {
      for (let page = 1; page <= (dex === 'pump-fun' ? 1 : 5); page++) {
        const d = await cg(env, '/pools/megafilter', { networks: 'solana', dexes: dex, sort: 'pool_created_at_desc', pool_created_hour_max: 1, include: 'base_token', page }).catch(e => { log.push(dex + ': ' + e.message); return null; });
        let L = (d?.data || []).map(p => launchOf(p, dex)).filter(Boolean);
        if (dex === 'pump-fun') L = L.slice(0, PUMP_TICK);
        const n = await saveLaunches(db, L); added += n;
        if ((d?.data || []).length < 20 || n === 0) break;   // the last page, or nothing new on it
      }
    }
  } else {   // keyless: the newest Solana pools, kept when they're on a launchpad we follow
    let pump = 0;
    for (let page = 1; page <= 3; page++) {
      const d = await cg(env, '/networks/solana/new_pools', { page, include: 'base_token' }).catch(e => { log.push('new_pools: ' + e.message); return null; });
      const L = (d?.data || []).map(p => { const dex = p.relationships?.dex?.data?.id; return LPS[dex] ? launchOf(p, dex) : null; })
        .filter(x => x && (x.lp !== 'pump-fun' || pump++ < PUMP_TICK));
      added += await saveLaunches(db, L);
      if (!d) break;
    }
  }
  return added;
}

// 2. checkpoints: each launch read at 1 h, 1 d ... 30 d (30 coins a call)
async function checkpoints(env, db, log) {
  const now = Math.floor(Date.now() / 1000), due = [];
  for (let k = 0; k < CK.length; k++) {
    const t = Math.round(CK[k] * 86400), grace = k === 0 ? 3 * 3600 : 2 * 86400;
    const r = await db.prepare('SELECT DISTINCT l.m FROM lt_launch l WHERE l.src = \'live\' AND l.at <= ? AND l.at >= ? AND NOT EXISTS (SELECT 1 FROM lt_obs o WHERE o.m = l.m AND o.k = ?) LIMIT 600')
      .bind(now - t, now - t - grace, k).all();
    for (const x of r.results || []) due.push([x.m, k]);
  }
  let calls = 0, saved = 0;
  for (let i = 0; i < due.length && calls < MULTI_TICK; i += 30, calls++) {
    const part = due.slice(i, i + 30), ms = [...new Set(part.map(x => x[0]))];
    const d = await cg(env, '/networks/solana/tokens/multi/' + ms.join(','), {}).catch(e => { log.push('multi: ' + e.message); return null; });
    if (!d) break;
    const by = {}; for (const t of d.data || []) { const a = t.attributes || {}; by[a.address] = { liq: num(a.total_reserve_in_usd) || 0, vol: num(a.volume_usd?.h24) || 0 }; }
    // a coin CoinGecko no longer returns has no pool left: liquidity 0
    await db.batch(part.map(([m, k]) => { const o = by[m] || { liq: 0, vol: 0 };
      return db.prepare('INSERT OR IGNORE INTO lt_obs (m, k, at, liq, vol) VALUES (?, ?, ?, ?, ?)').bind(m, k, now, Math.round(o.liq), Math.round(o.vol)); }));
    saved += part.length;
  }
  return { due: due.length, saved };
}

// 3. the first blocks of each launch, from CoinGecko's trades of its first pool
export function firstBlocks(trades, created) {
  const T = trades.map(t => t.attributes || t).filter(t => t.block_number).map(t => ({ b: +t.block_number, t: sec(t.block_timestamp), w: t.tx_from_address, k: t.kind, u: +t.volume_in_usd || 0 }))
    .sort((a, b) => a.b - b.b || a.t - b.t);
  if (!T.length) return { ok: 0, why: 'no trades' };
  const b0 = T[0].b, end = Math.max(T[0].t, created || 0) + 900;
  if (created && T[0].t - created > 120) return { ok: 0, why: 'first trades not in the answer' };   // older trades fell out of the 300
  const win = T.filter(t => t.t <= end), early = win.filter(t => t.b <= b0 + 5 && t.k === 'buy');
  const buyU = win.filter(t => t.k === 'buy').reduce((s, t) => s + t.u, 0), earlyU = early.reduce((s, t) => s + t.u, 0);
  const first = {}; for (const t of early) if (!(t.w in first)) first[t.w] = t.t;
  const ew = Object.keys(first), dumped = ew.filter(w => win.some(t => t.w === w && t.k === 'sell' && t.t - first[w] <= 60));
  return { ok: 1, b0, n: ew.length, sh: buyU ? Math.round(1000 * earlyU / buyU) / 10 : 0, d: ew.length ? Math.round(100 * dumped.length / ew.length) : 0, u: Math.round(earlyU), w: win.length };
}
async function blocks(env, db, log) {
  const now = Math.floor(Date.now() / 1000);
  const r = await db.prepare('SELECT pool, at FROM lt_launch WHERE src = \'live\' AND b0at IS NULL AND at <= ? AND at >= ? ORDER BY at DESC LIMIT ?').bind(now - 1200, now - 6 * 3600, B0_TICK).all();
  let n = 0;
  for (const x of r.results || []) {
    const d = hasKey(env)
      ? await cg(env, `/networks/solana/pools/${x.pool}/trades/range`, { from: x.at - 60, to: x.at + 900, per_page: 300 }).catch(e => { log.push('trades: ' + e.message); return null; })
      : await cg(env, `/networks/solana/pools/${x.pool}/trades`, {}).catch(e => { log.push('trades: ' + e.message); return null; });
    if (!d) break;
    const f = firstBlocks(d.data || [], x.at);
    await db.prepare('UPDATE lt_launch SET b0 = ?, b0at = ? WHERE pool = ?').bind(JSON.stringify(f), now, x.pool).run(); n++;
  }
  return n;
}

// 3a. (12-02, owner: odds from how a coin launched, not only its launchpad) the first blocks of the past cohorts' launches too, from the same
// CoinGecko trades endpoint (key only), PB_TICK a run, newest first. A pool CoinGecko no longer has trades for is marked (why), never retried.
const PB_TICK = 50;
async function pastBlocks(env, db, log) {
  if (!hasKey(env)) return 0;
  const r = await db.prepare('SELECT pool, at FROM lt_launch WHERE src = \'past\' AND b0at IS NULL ORDER BY at DESC LIMIT ?').bind(PB_TICK).all();
  const now = Math.floor(Date.now() / 1000); let n = 0;
  for (const x of r.results || []) {
    const d = await cg(env, `/networks/solana/pools/${x.pool}/trades/range`, { from: x.at - 60, to: x.at + 900, per_page: 300 }).catch(e => { log.push('past trades: ' + e.message); return /CoinGecko 4(0[0-9]|1[0-9]|2[0-8])/.test(e.message) ? { data: [] } : null; });
    if (!d) break;
    await db.prepare('UPDATE lt_launch SET b0 = ?, b0at = ? WHERE pool = ?').bind(JSON.stringify(firstBlocks(d.data || [], x.at)), now, x.pool).run(); n++;
  }
  return n;
}

// 3a. StonkFun runs on Raydium LaunchLab, and CoinGecko files about a third of its new coins as plain LaunchLab (12-09, owner: "a lot of stonk
// coins are launched on launch lab"; Jupiter's launchpad field mislabels them too). The pool account names its platform: a LaunchLab pool's
// platform_config at bytes 173-205 (checked 12-09 on StonkFun's 100 newest: the coin's mint at 205). StonkFun's platform configs = SF_PC plus any
// seen on a pool CoinGecko itself files as stonkfun (learned, lt_state 'sfpc'). One getMultipleAccounts per 100 pools on Solana's public RPC.
const LANCH = 'LanMV9sAd7wArD4vJFi2qDdfnVhFxYSUg6eADduJ3uj', LPC_TICK = 300;
export const SF_PC = ['6BwHHDg3u1854jC8PDLXvR4spTcLNaoBxLJNGC4nTESt', '4E876qZTE9FJMrBzgVtBrSrzz2TLivB5Y5QXPjB4gZL7', '66CwTvzppcUfUhs7XXyMFw9jAovokjxJQq9vm64P89BX',
  '5SNwWxf9orfhfEiMdpUdkyUNdpk2N7WSZcG8yPbiriYH', 'CUqSiwPs6C4WyntMgaFazLp7wYQfaLp5URbjUP9V7SNi'];
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const b58 = b => { let n = 0n; for (const x of b) n = n * 256n + BigInt(x); let s = ''; while (n > 0n) { s = B58[Number(n % 58n)] + s; n /= 58n; } for (const x of b) { if (x) break; s = '1' + s; } return s; };
// pools -> {pool: platform config | null (no account / not a LaunchLab pool)}
export async function lpPlatforms(env, pools) {
  const out = {};
  for (let i = 0; i < pools.length; i += 100) {
    const part = pools.slice(i, i + 100); let v = null;
    for (const url of ['https://api.mainnet-beta.solana.com', 'https://solana-rpc.publicnode.com', rpcU(env.SOLANA_RPC)].filter(Boolean)) {
      try { const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getMultipleAccounts', params: [part, { encoding: 'base64', dataSlice: { offset: 173, length: 32 } }] }) });
        v = (await r.json())?.result?.value; if (v) break; } catch (e) {}
    }
    if (!v) throw new Error('RPC did not answer');
    part.forEach((p, j) => { const a = v[j]; out[p] = a && a.owner === LANCH ? b58(Uint8Array.from(atob(a.data[0]), c => c.charCodeAt(0))) : null; });
  }
  return out;
}
export async function stonkPcs(db) { return new Set([...SF_PC, ...((await st(db, 'sfpc')) || [])]); }
// one pool's launchpad, corrected (for a coin the study doesn't follow)
export async function lpFix(env, db, pool, dex) {
  if (dex !== 'raydium-launchlab' || !pool) return dex;
  try { const pc = (await lpPlatforms(env, [pool]))[pool]; return pc && (await stonkPcs(db)).has(pc) ? 'stonkfun' : dex; } catch (e) { return dex; }
}
async function relabel(env, db, log) {
  const r = await db.prepare("SELECT pool, lp FROM lt_launch WHERE pc IS NULL AND lp IN ('raydium-launchlab', 'stonkfun') ORDER BY at DESC LIMIT ?").bind(LPC_TICK).all();
  const rows = r.results || []; if (!rows.length) return 0;
  const P = await lpPlatforms(env, rows.map(x => x.pool));
  const SF = await stonkPcs(db), learn = new Set();
  for (const x of rows) if (x.lp === 'stonkfun' && P[x.pool] && !SF.has(P[x.pool])) { learn.add(P[x.pool]); SF.add(P[x.pool]); }
  if (learn.size) { await stSet(db, 'sfpc', [...SF].filter(k => !SF_PC.includes(k))); log.push('new StonkFun platform: ' + [...learn].join(',')); }
  let moved = 0;
  await db.batch(rows.map(x => { const to = x.lp === 'raydium-launchlab' && P[x.pool] && SF.has(P[x.pool]); if (to) moved++;
    return db.prepare('UPDATE lt_launch SET pc = ?, lp = ? WHERE pool = ?').bind(P[x.pool] ? 1 : -1, to ? 'stonkfun' : x.lp, x.pool); }));
  return moved;
}

// 3b. the token registry (the Solana Foundation's tokens.xyz), when the host passes deps.reg(mints) -> {mint: {v, a, w} | null}:
// is the coin verified, under an advisory (caution / compromised / blocked), or flagged as sharing a known coin's name or ticker.
// Read once, an hour after launch (the registry's own checks need the coin to exist for a while).
async function registry(env, db, deps, log) {
  if (!deps.reg) return 0;
  const now = Math.floor(Date.now() / 1000);
  const r = await db.prepare('SELECT DISTINCT m FROM lt_launch WHERE src = \'live\' AND rgat IS NULL AND at <= ? AND at >= ? LIMIT ?').bind(now - 3600, now - 3 * 86400, REG_TICK).all();
  const ms = (r.results || []).map(x => x.m); if (!ms.length) return 0;
  let got; try { got = await deps.reg(ms) || {}; } catch (e) { log.push('registry: ' + e.message); return 0; }
  await db.batch(ms.map(m => { const x = got[m];
    const v = x ? { v: x.v ? 1 : 0, a: x.a || null, imp: (x.w || []).includes('possible_impersonation') ? 1 : 0 } : null;
    return db.prepare('UPDATE lt_launch SET rg = ?, rgat = ? WHERE m = ?').bind(v ? JSON.stringify(v) : null, now, m); }));
  return ms.length;
}

// 4. past cohorts (key only): one launch hour a day per launchpad, Oct 15 - Nov 30, judged by daily volume
async function past(env, db, log) {
  if (!hasKey(env)) return 0;
  // (12-02, owner: "add previous historical data", "the most optimal and cheapest way") Sep 1 - Nov 30, newest days first so the 7 / 30 day lines
  // fill soonest. One launch hour a day per main launchpad, the hour rotating (7 h a day: every hour of the day comes up across 24 days), so all
  // times of day are sampled for ~1 + 12 calls a slot: ~8,000 calls in all (one day OHLCV call gives a launch's every checkpoint). The small
  // launchpads launch too few an hour. State 'past3' (v1 'past' was Oct 15 -, 12:00 only).
  const S = (await st(db, 'past3')) || { i: 0, done: 0 };
  if (S.done) return 0;
  const end = Date.UTC(2026, 10, 30) / 1000, days = 91, dexes = MAIN, per = dexes.length;
  let calls = 0, n = 0;
  while (calls < PAST_TICK && S.i < days * per) {
    const day = Math.floor(S.i / per), dex = dexes[S.i % per], t0 = end - day * 86400 + ((day * 7) % 24) * 3600;
    const ageMin = Math.max(0, (Date.now() / 1000 - t0 - 3600) / 3600), ageMax = ageMin + 1;
    const d = await cg(env, '/pools/megafilter', { networks: 'solana', dexes: dex, sort: 'pool_created_at_desc', pool_created_hour_min: ageMin.toFixed(2), pool_created_hour_max: ageMax.toFixed(2), include: 'base_token', page: 1 })
      .catch(e => { log.push('past: ' + e.message); return null; }); calls++;
    if (!d) break;
    for (const p of (d.data || []).slice(0, 12)) {
      const L = launchOf(p, dex); if (!L || calls >= PAST_TICK + 12) continue;
      const o = await cg(env, `/networks/solana/tokens/${L.m}/ohlcv/day`, { limit: 35, include_empty_intervals: true, currency: 'usd' }).catch(() => null); calls++;
      const C = o?.data?.attributes?.ohlcv_list || []; if (!C.length) continue;
      const vd = {}; for (const c of C) vd[Math.floor((c[0] - Math.floor(L.at / 86400) * 86400) / 86400)] = c[5];
      await db.prepare('INSERT OR IGNORE INTO lt_launch (pool, m, lp, at, s, liq0, src) VALUES (?, ?, ?, ?, ?, ?, \'past\')').bind(L.pool, L.m, L.lp, L.at, L.s, L.liq0).run();
      const rows = []; CK.forEach((c, k) => { if (k === 0) return; const day2 = Math.round(c); if (L.at + day2 * 86400 < Date.now() / 1000) rows.push([k, L.at + day2 * 86400, vd[day2] || 0]); });
      if (rows.length) await db.batch(rows.map(([k, at, v]) => db.prepare('INSERT OR IGNORE INTO lt_obs (m, k, at, liq, vol) VALUES (?, ?, ?, NULL, ?)').bind(L.m, k, at, Math.round(v))));
      n++;
    }
    S.i++;
  }
  if (S.i >= days * per) S.done = 1;
  await stSet(db, 'past3', S);
  return n;
}

// the 10-minute run
export async function survivalTick(env, deps = {}) {
  const db = env.DB; if (!db) return { error: 'no DB' };
  await tables(db);
  const log = [], t0 = Date.now(), out = { at: t0, src: source(env) };
  out.added = await collect(env, db, log).catch(e => (log.push('collect: ' + e.message), 0));
  out.checks = await checkpoints(env, db, log).catch(e => (log.push('checks: ' + e.message), null));
  out.b0 = await blocks(env, db, log).catch(e => (log.push('blocks: ' + e.message), 0));
  out.pb = await pastBlocks(env, db, log).catch(e => (log.push('past blocks: ' + e.message), 0));
  out.lpfix = await relabel(env, db, log).catch(e => (log.push('relabel: ' + e.message), 0));
  out.reg = await registry(env, db, deps, log).catch(e => (log.push('registry: ' + e.message), 0));
  out.past = await past(env, db, log).catch(e => (log.push('past: ' + e.message), 0));
  out.ms = Date.now() - t0; out.log = log.slice(0, 12);
  await flushUse(env);
  await stSet(db, 'tick', out).catch(() => {});
  return out;
}

// signs read from the first blocks (CoinGecko's trades); `ours` = Terminal 7's own on-chain block 0 reads, when the host has them
export const SIGNS = [
  ['big', 'Blocks 0-5 took 20%+ of the first 15 min of buying', f => f.sh >= 20],
  ['dump', 'Half of the first buyers sold inside a minute', f => f.n >= 2 && f.d >= 50],
  ['crowd', '10+ wallets bought in blocks 0-5', f => f.n >= 10],
  ['solo', 'One wallet alone in blocks 0-5', f => f.n === 1],
];
// the token registry's read (only where the host checks it)
export const REG = [
  ['rimp', 'Token registry: shares a name or ticker with a known coin', g => g.imp],
  ['radv', 'Token registry: under a caution, compromised or blocked notice', g => !!g.a],
];
export const OURS = [
  ['obig', 'Terminal 7 read: first blocks hold 20%+ of supply', o => o.p >= 20],
  ['odump', 'Terminal 7 read: first blocks sold 50%+ inside a minute', o => o.s1 >= 50],
];

// the page's data. deps.b0 (optional): mints -> {mint: {p, s1}} from the host's own block 0 reads
export async function survivalView(env, deps = {}) {
  const db = env.DB; if (!db) return { error: 'no DB' };
  await tables(db);
  const now = Math.floor(Date.now() / 1000);
  const agg = await db.prepare(`SELECT l.lp, l.src, o.k, COUNT(*) n, SUM(CASE WHEN (o.liq IS NULL OR o.liq >= ${LIQ_MIN}) AND o.vol >= ${VOL_MIN} THEN 1 ELSE 0 END) a
    FROM lt_obs o JOIN lt_launch l ON l.m = o.m GROUP BY l.lp, l.src, o.k`).all();
  const cnt = await db.prepare('SELECT lp, src, COUNT(*) n, MIN(at) a0, MAX(at) a1, SUM(CASE WHEN at >= ? THEN 1 ELSE 0 END) h FROM lt_launch GROUP BY lp, src').bind(now - 3600).all();
  const lps = {};
  for (const r of cnt.results || []) { const x = lps[r.lp] ||= { id: r.lp, name: LPS[r.lp] || r.lp, live: { n: 0, k: {} }, past: { n: 0, k: {} } }; x[r.src].n = r.n; x[r.src].from = r.a0; x[r.src].to = r.a1; if (r.src === 'live') x.hour = r.h; }
  for (const r of agg.results || []) { const x = lps[r.lp]; if (x) x[r.src].k[r.k] = [r.n, r.a]; }
  // block 0 split at day 1 and day 7 (live launches with a first-blocks read)
  const rows = await db.prepare('SELECT l.m, l.b0, o.k, o.liq, o.vol FROM lt_launch l JOIN lt_obs o ON o.m = l.m WHERE l.src = \'live\' AND l.b0 IS NOT NULL AND o.k IN (1, 5)').all();
  const R = (rows.results || []).map(r => { let f = null; try { f = JSON.parse(r.b0); } catch (e) {} return { m: r.m, f, k: r.k, al: alive(r) }; }).filter(r => r.f?.ok);
  let ours = {}; if (deps.b0) try { ours = await deps.b0([...new Set(R.map(r => r.m))]) || {}; } catch (e) {}
  const split = [];
  for (const [id, label, fn] of SIGNS) split.push(splitOf(R, id, label, r => fn(r.f)));
  for (const [id, label, fn] of OURS) split.push(splitOf(R.filter(r => ours[r.m]), id, label, r => fn(ours[r.m])));
  const rr = await db.prepare('SELECT l.m, l.rg, o.k, o.liq, o.vol FROM lt_launch l JOIN lt_obs o ON o.m = l.m WHERE l.src = \'live\' AND l.rgat IS NOT NULL AND o.k IN (1, 5)').all().catch(() => ({ results: [] }));
  const RG = (rr.results || []).map(r => { let g = null; try { g = JSON.parse(r.rg); } catch (e) {} return { m: r.m, g: g || {}, k: r.k, al: alive(r) }; });
  if (RG.length) for (const [id, label, fn] of REG) split.push(splitOf(RG, id, label, r => fn(r.g)));
  // (12-02) each line follows the same launches: the longest horizon 20+ launches have reached, every point from those launches only
  // (a point per checkpoint from whoever was old enough mixed sets: Meteora DBC rose from 5% to 12%). Past cohorts: the volume rule.
  const all = await db.prepare('SELECT l.m, l.lp, l.src, l.at, l.b0, o.k, o.liq, o.vol FROM lt_launch l JOIN lt_obs o ON o.m = l.m').all().catch(() => ({ results: [] }));
  const by = {};
  for (const x of all.results || []) { const L = by[x.src + x.m] ||= { lp: x.lp, src: x.src, at: x.at, b0: x.b0, o: {} }; L.o[x.k] = alive(x) ? 1 : 0; }
  const LA = Object.values(by);
  for (const x of Object.values(lps)) for (const src of ['live', 'past']) { const c = cohort(LA.filter(L => L.lp === x.id && L.src === src), src); if (c) x[src].c = c; }
  // the first-blocks reads so far (how many read, how many usable, why not)
  const b0s = { live: { n: 0, ok: 0, why: {} }, past: { n: 0, ok: 0, why: {} } };
  for (const L of LA) { if (!L.b0) continue; let f = null; try { f = JSON.parse(L.b0); } catch (e) {} const B = b0s[L.src]; B.n++; if (f?.ok) B.ok++; else { const w = f?.why || 'unreadable'; B.why[w] = (B.why[w] || 0) + 1; } }
  // the same signs on the past cohorts (volume rule), with the older and newer half apart: a sign that only holds in one half isn't one
  const PR = []; for (const L of LA) { if (L.src !== 'past' || !L.b0) continue; let f = null; try { f = JSON.parse(L.b0); } catch (e) {} if (!f?.ok) continue;
    for (const k of [1, 5]) if (L.o[k] !== undefined) PR.push({ f, k, al: L.o[k], at: L.at }); }
  const mid = PR.length ? PR.map(r => r.at).sort((a, b) => a - b)[PR.length >> 1] : 0;
  const splitPast = SIGNS.map(([id, label, fn]) => { const o = splitOf(PR, id, label, r => fn(r.f));
    o.h = [PR.filter(r => r.at < mid), PR.filter(r => r.at >= mid)].map(H => splitOf(H, id, label, r => fn(r.f))); return o; });
  const newest = await db.prepare(`SELECT l.m, l.lp, l.at, l.s, l.liq0, l.pool, l.b0, (SELECT liq FROM lt_obs o WHERE o.m = l.m ORDER BY k DESC LIMIT 1) liq,
    (SELECT vol FROM lt_obs o WHERE o.m = l.m ORDER BY k DESC LIMIT 1) vol FROM lt_launch l WHERE l.src = 'live' ORDER BY l.at DESC LIMIT 14`).all();
  return { at: Date.now(), src: source(env), key: hasKey(env), ck: CK, liqMin: LIQ_MIN, volMin: VOL_MIN, lps: Object.values(lps), split, splitPast, b0s, minN: COH_N,
    newest: (newest.results || []).map(r => { let f = null; try { f = JSON.parse(r.b0); } catch (e) {} return { m: r.m, lp: r.lp, at: r.at, s: r.s, pool: r.pool, liq: r.liq ?? r.liq0, vol: r.vol, b0: f?.ok ? { n: f.n, sh: f.sh, d: f.d } : null }; }),
    tick: await st(db, 'tick'), use: await usage(env), past: await st(db, 'past3') };
}
// the same launches from start to the last checkpoint 20+ of them have reached: {K, n, k: {k: [n, alive]}}
export const COH_N = 20;
export function cohort(A, src) {
  const k0 = src === 'past' ? 1 : 0;
  for (let K = CK.length - 1; K >= k0; K--) {
    const C = A.filter(L => { for (let k = k0; k <= K; k++) if (L.o[k] === undefined) return false; return true; });
    if (C.length < COH_N) continue;
    const k = {}; for (let j = k0; j <= K; j++) k[j] = [C.length, C.filter(L => L.o[j]).length];
    return { K, n: C.length, k };
  }
  return null;
}
function splitOf(R, id, label, has) {
  const o = { id, label };
  for (const k of [1, 5]) { const A = R.filter(r => r.k === k), y = A.filter(has), n = A.filter(r => !has(r));
    o['d' + (k === 1 ? 1 : 7)] = { yes: [y.length, y.filter(r => r.al).length], no: [n.length, n.filter(r => r.al).length] }; }
  return o;
}
