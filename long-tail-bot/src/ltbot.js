// The Long Tail Bot (built from 2026-12-02): a shadow wallet that uses the four Long Tail tools together. Nothing is ever sent: there is
// no wallet and no key. Each buy and sale is a real Jupiter quote (Ultra order with no taker), so the fills are what the market would
// have given; each fill is graded against CoinGecko's price at that moment (the Execution Quality Report's yardstick).
//
//   1. Launch Scout's feed: the new launches the Launch Survival Study follows (lt_launch), 20 minutes to 3 hours old, first blocks read.
//   2. Will It Survive? is the gate: of the launches that started like this one (same launchpad, same first-blocks signs), the share still
//      alive a day later must beat its launchpad's plain average by GATE_PTS points, on GATE_N+ launches. Live launches when enough have
//      reached day 1, else the past cohorts (volume rule). The coin must be alive now ($5,000+ in its pools).
//   3. The Survival Study is the evidence: the same lt_obs checkpoints, and a launch dead at its day-1 check is sold.
//   4. Execution quality: buy / sale cost = the fill's price per token vs CoinGecko's price then.
//
// THE RANDOM TWIN: for each gated buy, one launch picked at random from the same tick's candidates that are alive now (gate or not),
// same size, same exits. The record says whether the gate beats luck. Exits (fixed, never tuned): half at 2x, the rest out at -60%,
// when the study finds it dead at day 1, or at day 7. A sale with no route counts as $0.
// The tables: lt_bot (one row a position), lt_bot_seen (each launch looked at once, with the gate's numbers).

import { CK, LIQ_MIN, VOL_MIN, tables } from './survival.js';
import { launches, now, sigOf } from './odds.js';

export const GRADE_MAX = 50;
export const BUY_USD = 20, BANK = 500, DAY_MAX = 8, OPEN_MAX = 20, GATE_PTS = 3, GATE_N = 20;
const USDC = 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v', K1 = 1;   // CK[1] = day 1
const isMint = m => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(m || '');

async function botTables(db) {
  if (botTables.ok) return; botTables.ok = 1;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS lt_bot (id INTEGER PRIMARY KEY AUTOINCREMENT, w TEXT NOT NULL, m TEXT NOT NULL, s TEXT, i TEXT, lp TEXT, la INTEGER,
      at INTEGER NOT NULL, usd REAL NOT NULL, raw TEXT NOT NULL, dec INTEGER, lf REAL NOT NULL DEFAULT 1, px REAL, mpx REAL, cb REAL, own REAL, base REAL, n INTEGER,
      basis TEXT, sig TEXT, outu REAL NOT NULL DEFAULT 0, cs REAL, xat INTEGER, why TEXT, peak REAL, last REAL, lat INTEGER)`),
    db.prepare('CREATE INDEX IF NOT EXISTS lt_bot_w ON lt_bot (w, at)'),
    db.prepare('CREATE TABLE IF NOT EXISTS lt_bot_seen (m TEXT PRIMARY KEY, at INTEGER NOT NULL, d TEXT)'),
  ]).catch(() => {});
}

// the gate, pure: S = the study's launches [{lp, src, sig, o}], c = {lp, sig}
export function gateOf(S, c) {
  if (!c.sig || !c.lp) return { pass: 0, why: 'first blocks not read' };
  const same = L => L.sig && L.sig.big === c.sig.big && L.sig.dump === c.sig.dump;
  for (const src of ['live', 'past']) {
    const A = S.filter(L => L.src === src && L.lp === c.lp && L.o[K1] !== undefined), O = A.filter(same);
    if (O.length < GATE_N) continue;
    const p = X => Math.round(1000 * X.filter(L => L.o[K1]).length / X.length) / 10;
    const own = p(O), base = p(A), pass = own - base >= GATE_PTS ? 1 : 0;
    return { pass, own, base, n: O.length, nb: A.length, src, basis: (src === 'past' ? 'past cohorts, ' : '') + 'launchpad + first blocks',
      why: pass ? 'started like launches that lived longer' : 'no better than its launchpad average' };
  }
  return { pass: 0, why: 'too few launches like it followed yet' };
}

const J = async (u, ms = 7000) => { const r = await fetch(u, { signal: AbortSignal.timeout(ms), headers: { accept: 'application/json' } }); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
async function token(m) {   // symbol, logo, decimals (Jupiter's token search)
  const d = await J('https://lite-api.jup.ag/tokens/v2/search?query=' + m).catch(() => null);
  const t = (d || []).find(x => x.id === m); return t ? { s: t.symbol, i: t.icon || null, dec: t.decimals } : null;
}
// a real quote, nothing sent: Ultra's order with no taker. amount in raw units -> raw out
async function quote(inM, outM, amount) {
  const d = await J(`https://lite-api.jup.ag/ultra/v1/order?inputMint=${inM}&outputMint=${outM}&amount=${amount}`, 8000).catch(() => null);
  const out = d && d.outAmount ? BigInt(d.outAmount) : 0n; return out > 0n ? out : null;
}

async function buy(env, db, w, x, g, t) {
  const T = await token(x.m); if (!T || T.dec == null) return 'no token info';
  const out = await quote(USDC, x.m, BUY_USD * 1e6); if (!out) return 'no route to buy';
  const q = Number(out) / 10 ** T.dec, px = BUY_USD / q, mpx = x.now?.px || null;
  const cb = mpx ? Math.round(1000 * (px / mpx - 1)) / 10 : null;
  await db.prepare(`INSERT INTO lt_bot (w, m, s, i, lp, la, at, usd, raw, dec, px, mpx, cb, own, base, n, basis, sig, peak, last, lat) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`)
    .bind(w, x.m, T.s || x.s, T.i, x.lp, x.at, t, BUY_USD, out.toString(), T.dec, px, mpx, cb, g.own ?? null, g.base ?? null, g.n ?? null, g.basis || null, JSON.stringify(x.sig), px, t).run();
  return null;
}

async function sell(env, P, frac, why, t, db) {
  const raw = BigInt(P.raw), part = frac >= P.lf ? raw * BigInt(Math.round(P.lf * 1000)) / 1000n : raw * BigInt(Math.round(frac * 1000)) / 1000n;
  const out = part > 0n ? await quote(P.m, USDC, part.toString()) : null;
  const usd = out ? Number(out) / 1e6 : 0, q = Number(part) / 10 ** P.dec;
  let cs = null; if (usd > 0 && q > 0) { const N = await now(env, P.m).catch(() => null); if (N?.px) cs = Math.round(1000 * (1 - usd / q / N.px)) / 10; }
  const lf = Math.max(0, Math.round((P.lf - Math.min(frac, P.lf)) * 1000) / 1000);
  const why2 = (P.why ? P.why + '; ' : '') + why + (out ? '' : ' (no route: $0)');
  const csAvg = cs == null ? P.cs : P.cs == null ? cs : Math.round(10 * (P.cs + cs) / 2) / 10;
  await db.prepare('UPDATE lt_bot SET lf = ?, outu = outu + ?, cs = ?, why = ?, xat = ? WHERE id = ?').bind(lf, usd, csAvg, why2, lf <= 0 ? t : null, P.id).run();
}

// every 10 minutes (the */10 cron): exits first, then new launches
export async function ltBotTick(env) {
  const db = env.DB; if (!db) return null; await tables(db); await botTables(db);
  const t = Math.floor(Date.now() / 1000), out = { sold: 0, bought: 0, looked: 0 };
  // EXITS
  // marks written by the old Jupiter-price valuation on curve launches (x under 0.00001, peaks over 1000x): dropped, the sell quote marks again
  await db.prepare('UPDATE lt_bot SET last = NULL, peak = 1 WHERE xat IS NULL AND (last < 0.00001 OR peak > 1000)').run();
  const open = (await db.prepare('SELECT * FROM lt_bot WHERE xat IS NULL').all()).results || [];
  // what each position would really sell for now: a real sell quote of what's left (Jupiter's price API and CoinGecko both read nonsense on
  // brand-new curve launches, 12-09: positions marked at 0.00000002x); no quote = not known this tick (dead / day 7 still close it at $0)
  const val = {}; for (const p of open) { const left = BigInt(p.raw) * BigInt(Math.round(p.lf * 1000)) / 1000n;
    const o = left > 0n ? await quote(p.m, USDC, left.toString()) : null; if (o) val[p.id] = Number(o) / 1e6; }
  const dead = {}; if (open.length) { const r = await db.prepare(`SELECT m, liq, vol FROM lt_obs WHERE k = ${K1} AND m IN (${open.map(() => '?').join(',')})`).bind(...open.map(p => p.m)).all().catch(() => ({ results: [] }));
    for (const x of r.results || []) dead[x.m] = !((x.liq == null || x.liq >= LIQ_MIN) && x.vol >= VOL_MIN); }
  for (const p of open) {
    const x = val[p.id] != null && p.lf > 0 ? val[p.id] / (p.usd * p.lf) : null;
    if (x != null) await db.prepare('UPDATE lt_bot SET last = ?, lat = ?, peak = MAX(peak, ?) WHERE id = ?').bind(x, t, x, p.id).run();
    const age = (t - (p.la || p.at)) / 86400;
    let f = 0, why = null;
    if (age >= 7) { f = p.lf; why = 'day 7'; }
    else if (dead[p.m]) { f = p.lf; why = 'dead at its day-1 check'; }
    else if (x != null && x <= 0.4) { f = p.lf; why = 'stop at -60%'; }
    else if (x != null && x >= 2 && p.lf >= 1) { f = 0.5; why = 'half at 2x'; }
    if (f > 0) { await sell(env, p, f, why, t, db); out.sold++; }
  }
  // ENTRIES: launches 20 minutes to 3 hours old with their first blocks read, each looked at once
  const day0 = t - t % 86400;
  const C = ((await db.prepare(`SELECT l.m, l.lp, l.at, l.s, l.b0 FROM lt_launch l WHERE l.src = 'live' AND l.b0 IS NOT NULL AND l.at BETWEEN ? AND ?
    AND NOT EXISTS (SELECT 1 FROM lt_bot_seen z WHERE z.m = l.m) ORDER BY l.at DESC LIMIT 40`).bind(t - 3 * 3600, t - 1200).all()).results || [])
    .map(x => { let f = null; try { f = JSON.parse(x.b0); } catch (e) {} return { ...x, sig: f?.ok ? sigOf(f) : null }; }).filter(x => isMint(x.m));
  if (!C.length) return out;
  const S = await launches(db, env.SEEN || env.KV);
  const cnt = async w => (await db.prepare('SELECT SUM(CASE WHEN at >= ? THEN 1 ELSE 0 END) d, SUM(CASE WHEN xat IS NULL THEN 1 ELSE 0 END) o FROM lt_bot WHERE w = ?').bind(day0, w).first()) || {};
  const room = async w => { const c = await cnt(w); return (c.d || 0) < DAY_MAX && (c.o || 0) < OPEN_MAX; };
  const aliveNow = async x => { if (x.now === undefined) x.now = await now(env, x.m).catch(() => null); return !!x.now && x.now.liq >= LIQ_MIN && x.now.vol >= VOL_MIN; };
  const picks = [];
  for (const x of C) {
    const g = gateOf(S, x); x.g = g; out.looked++;
    let d = g.why;
    if (g.pass) { if (!await aliveNow(x)) d = 'passed the odds but not alive now'; else if (!await room('gate')) d = 'passed, but the day\'s buys are used'; else { d = await buy(env, db, 'gate', x, g, t) || 'bought'; if (d === 'bought') { picks.push(x); out.bought++; } } }
    await db.prepare('INSERT OR IGNORE INTO lt_bot_seen (m, at, d) VALUES (?, ?, ?)').bind(x.m, t, JSON.stringify({ d, own: g.own ?? null, base: g.base ?? null, n: g.n ?? null, s: x.s, lp: x.lp })).run();
  }
  // the random twin: one random launch alive now for each gated buy, from the candidates of the tick (gate or not), never one the gate
  // bought; a tick with none alive leaves it owed to the next ticks, so the two wallets make the same number of buys
  const nb = async w => ((await db.prepare('SELECT COUNT(*) n FROM lt_bot WHERE w = ?').bind(w).first()) || {}).n || 0;
  const owed = await nb('gate') - await nb('rand');
  const pool = C.filter(x => !picks.includes(x)).sort(() => Math.random() - 0.5);
  for (let i = 0; i < owed && pool.length; i++) {
    if (!await room('rand')) break;
    let tries = 0; while (pool.length && tries++ < 5) { const x = pool.shift(); if (!await aliveNow(x)) continue;
      if (!await buy(env, db, 'rand', x, x.g || {}, t)) { out.bought++; break; } }
  }
  return out;
}

// GET /longtail/bot: both wallets' records, positions and trades; the gate's latest decisions
export async function ltBotView(env) {
  const db = env.DB; await tables(db); await botTables(db);
  const rows = (await db.prepare('SELECT * FROM lt_bot ORDER BY at DESC LIMIT 400').all()).results || [];
  const W = {};
  for (const w of ['gate', 'rand']) {
    const R = rows.filter(r => r.w === w), C = R.filter(r => r.xat), O = R.filter(r => !r.xat);
    const put = R.reduce((a, r) => a + r.usd, 0), got = R.reduce((a, r) => a + r.outu, 0), held = O.reduce((a, r) => a + r.usd * r.lf * (r.last || 0), 0);
    // a fill more than 50% off CoinGecko's price says CoinGecko had no real price for the coin then (a brand-new curve launch), not that the
    // fill cost that much: such grades are counted apart (nr) and left out of the averages
    const ok = z => z != null && Math.abs(z) <= GRADE_MAX;
    const avg = A => { const v = A.filter(ok); return v.length ? Math.round(10 * v.reduce((a, z) => a + z, 0) / v.length) / 10 : null; };
    W[w] = { n: R.length, open: O.length, closed: C.length, won: C.filter(r => r.outu > r.usd).length, put, got: Math.round(got * 100) / 100, held: Math.round(held * 100) / 100,
      pnl: Math.round((got + held - put) * 100) / 100, ret: put ? Math.round(1000 * (got + held - put) / put) / 10 : null, cb: avg(R.map(r => r.cb)), cs: avg(R.map(r => r.cs)),
      nr: R.filter(r => (r.cb != null && !ok(r.cb)) || (r.cs != null && !ok(r.cs))).length,
      best: R.length ? Math.max(...R.map(r => r.peak || 1)) : null,
      trades: R.slice(0, 60).map(r => ({ id: r.id, m: r.m, s: r.s, i: r.i, lp: r.lp, at: r.at, la: r.la, usd: r.usd, lf: r.lf, x: r.last, peak: r.peak, px: r.px, mpx: r.mpx, cb: ok(r.cb) ? r.cb : null, cs: ok(r.cs) ? r.cs : null, nr: (r.cb != null && !ok(r.cb)) || (r.cs != null && !ok(r.cs)) ? 1 : 0,
        out: Math.round(r.outu * 100) / 100, own: r.own, base: r.base, n: r.n, basis: r.basis, why: r.why, xat: r.xat })) };
  }
  const seen = ((await db.prepare('SELECT m, at, d FROM lt_bot_seen ORDER BY at DESC LIMIT 30').all()).results || []).map(r => { let d = {}; try { d = JSON.parse(r.d); } catch (e) {} return { m: r.m, at: r.at, ...d }; });
  const looked = (await db.prepare('SELECT COUNT(*) n, MIN(at) a0 FROM lt_bot_seen').first().catch(() => null)) || {};
  return { at: Date.now(), rules: { gradeMax: GRADE_MAX, usd: BUY_USD, bank: BANK, day: DAY_MAX, open: OPEN_MAX, gatePts: GATE_PTS, gateN: GATE_N, liq: LIQ_MIN, vol: VOL_MIN, ck: CK[K1] },
    looked: looked.n || 0, since: looked.a0 || null, wallets: W, seen };
}
