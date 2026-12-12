// Survival odds for one coin (built from 2026-12-02): "of the coins like this one, how many were still alive N days later".
// Used by Will It Survive? (the consumer page) and Launch Scout (the MCP server for agents).
//
// A coin is placed among the launches the Launch Survival Study followed (src/survival.js: lt_launch / lt_obs):
//   - its launchpad (the dex of its first pool on CoinGecko), and
//   - what its first blocks did (blocks 0-5 took 20%+ of the first 15 minutes of buying; half of the first buyers sold inside a minute),
//   - and where it is now: its age, and whether it is alive (pools $5,000+ AND $1,000+ traded in 24 h, the study's rule).
// For each later checkpoint, the odds = the share alive then among followed launches that were in the same state (alive or dead) at the
// last checkpoint the coin has passed. The narrowest group with 20+ launches is used (launchpad + first blocks, then launchpad, then all
// launchpads + first blocks, then all), then the past cohorts (volume rule only), and the answer says which (`basis`).
//
// CoinGecko calls for a coin the study never followed: its pools (1), its first 15 minutes of trades (1, with the key), kept 6 h in D1
// lt_ask; its liquidity + volume now (1), kept 10 minutes. A followed launch costs one call (now) at most.

import { cg, hasKey, num, addrOf, sec } from './cg.js';
import { LPS, CK, LIQ_MIN, VOL_MIN, alive, firstBlocks, tables, lpFix } from './survival.js';

export const MINN = 20;
const ASK_KEEP = 6 * 3600, NOW_KEEP = 600, SET_KEEP = 1800;   // the study set read once per isolate every 30 min (D1 rows read)
export const sigOf = f => f && f.ok ? { big: f.sh >= 20 ? 1 : 0, dump: f.n >= 2 && f.d >= 50 ? 1 : 0 } : null;
const isMint = m => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(m || '');

async function askTable(db) {
  if (askTable.ok) return; askTable.ok = 1;
  await db.prepare('CREATE TABLE IF NOT EXISTS lt_ask (m TEXT PRIMARY KEY, at INTEGER NOT NULL, v TEXT NOT NULL)').run().catch(() => {});
}

// every followed launch with its checkpoints: [{lp, sig, src, o: {k: alive}}], kept per isolate 30 minutes. (12-09) With a KV namespace (kv) the
// built set is also kept there for every isolate (KV 'lt:set', 30 min): reading it whole joined lt_launch x lt_obs (~430K rows) in each isolate
// was one of the bot's biggest D1 reads and helped tip D1 into "overloaded".
let SET = null, SET_AT = 0;
export async function launches(db, kv) {
  if (SET && Date.now() - SET_AT < SET_KEEP * 1000) return SET;
  if (kv) { try { const c = await kv.get('lt:set', 'json'); if (c && Date.now() - c.at < SET_KEEP * 1000) { SET = c.s.map(x => ({ lp: x[0], src: x[1], sig: x[2], o: x[3] })); SET_AT = c.at; return SET; } } catch (e) {} }
  const r = await db.prepare('SELECT l.m, l.lp, l.src, l.b0, o.k, o.liq, o.vol FROM lt_launch l JOIN lt_obs o ON o.m = l.m').all().catch(() => null);
  if (!r) return SET || [];   // D1 refused (overloaded): keep what we had, don't remember an empty study
  const by = {};
  for (const x of r.results || []) {
    const L = by[x.src + x.m] ||= { lp: x.lp, src: x.src, sig: null, o: {} };
    if (L.sig === null && x.b0) { try { L.sig = sigOf(JSON.parse(x.b0)); } catch (e) {} }
    L.o[x.k] = alive(x) ? 1 : 0;
  }
  SET = Object.values(by); SET_AT = Date.now();
  if (kv && SET.length) { try { await kv.put('lt:set', JSON.stringify({ at: SET_AT, s: SET.map(L => [L.lp, L.src, L.sig, L.o]) }), { expirationTtl: 3 * 3600 }); } catch (e) {} }
  return SET;
}

// the odds at every checkpoint after the coin's age, from the followed launches
export function oddsFrom(S, c) {
  const j = CK.reduce((a, d, k) => d <= c.age ? k : a, -1), out = [];
  const same = (L, sig) => sig && L.sig && L.sig.big === sig.big && L.sig.dump === sig.dump;
  // the coin's own launch first (its first blocks), then its launchpad, then everything; past cohorts = the volume rule (12-02: the past
  // launches have first-blocks reads now, so a coin is placed by how it launched, not only by its launchpad's average)
  const levels = [
    ['launchpad + first blocks', L => L.src === 'live' && L.lp === c.lp && same(L, c.sig), !!c.sig && !!c.lp],
    ['past cohorts, launchpad + first blocks (volume rule)', L => L.src === 'past' && L.lp === c.lp && same(L, c.sig), !!c.sig && !!c.lp],
    ['launchpad', L => L.src === 'live' && L.lp === c.lp, !!c.lp],
    ['all launchpads + first blocks', L => L.src === 'live' && same(L, c.sig), !!c.sig],
    ['past cohorts + first blocks (volume rule)', L => L.src === 'past' && same(L, c.sig), !!c.sig],
    ['past cohorts, launchpad (volume rule)', L => L.src === 'past' && L.lp === c.lp, !!c.lp],
    ['all launchpads', L => L.src === 'live', true],
    ['past cohorts (volume rule)', L => L.src === 'past', true],
  ];
  for (let k = j + 1; k < CK.length; k++) {
    for (const [basis, fn, use] of levels) {
      if (!use) continue;
      // where the coin stands at its last checkpoint passed: the same state there (the past cohorts' state by volume alone)
      const A = S.filter(L => fn(L) && L.o[k] !== undefined && (j < 0 || L.o[j] === (basis.startsWith('past') ? (c.vol >= VOL_MIN ? 1 : 0) : (c.alive ? 1 : 0))));
      if (A.length < MINN) continue;
      const a = A.filter(L => L.o[k]).length;
      out.push({ k, d: CK[k], p: Math.round(1000 * a / A.length) / 10, n: A.length, basis, own: basis.includes('first blocks') ? 1 : 0 });
      break;
    }
  }
  return out;
}

// what's known about a coin: launchpad, first pool, launch time, first blocks (the study's row, else asked once and kept 6 h)
async function facts(env, db, m) {
  const r = await db.prepare("SELECT pool, lp, at, s, b0 FROM lt_launch WHERE m = ? ORDER BY CASE src WHEN 'live' THEN 0 ELSE 1 END LIMIT 1").bind(m).first().catch(() => null);
  if (r) { let f = null; try { f = r.b0 ? JSON.parse(r.b0) : null; } catch (e) {} return { pool: r.pool, lp: r.lp, at: r.at, s: r.s, f, study: 1 }; }
  await askTable(db);
  const c = await db.prepare('SELECT at, v FROM lt_ask WHERE m = ?').bind(m).first().catch(() => null);
  if (c && Date.now() / 1000 - c.at < ASK_KEEP) return JSON.parse(c.v);
  const d = await cg(env, `/networks/solana/tokens/${m}/pools`, { page: 1 });
  const P = (d.data || []).map(p => ({ pool: p.attributes?.address, at: sec(p.attributes?.pool_created_at), dex: p.relationships?.dex?.data?.id }))
    .filter(x => x.pool && x.at).sort((a, b) => a.at - b.at);
  if (P[0]) P[0].dex = await lpFix(env, db, P[0].pool, P[0].dex);   // StonkFun coins CoinGecko files as LaunchLab
  const F = { pool: P[0]?.pool || null, lp: P[0] && LPS[P[0].dex] ? P[0].dex : null, dex: P[0]?.dex || null, at: P[0]?.at || null, f: null };
  // its first 15 minutes of trades (Analyst plan; a launch older than CoinGecko keeps trades for is left without)
  if (F.pool && hasKey(env)) {
    const t = await cg(env, `/networks/solana/pools/${F.pool}/trades/range`, { from: F.at - 60, to: F.at + 900, per_page: 300 }).catch(() => null);
    if (t) F.f = firstBlocks(t.data || [], F.at);
  }
  await db.prepare('INSERT INTO lt_ask (m, at, v) VALUES (?, ?, ?) ON CONFLICT (m) DO UPDATE SET at = excluded.at, v = excluded.v').bind(m, Math.floor(Date.now() / 1000), JSON.stringify(F)).run().catch(() => {});
  return F;
}

// the coin now: liquidity over all its pools, 24 h volume, name, symbol, logo, price (kept 10 minutes per isolate)
const NOW = new Map();
export async function now(env, m) {
  const c = NOW.get(m); if (c && Date.now() - c.t < NOW_KEEP * 1000) return c.v;
  const d = await cg(env, `/networks/solana/tokens/${m}`, {});
  const a = d?.data?.attributes || {};
  const v = { s: a.symbol || null, n: a.name || null, i: a.image_url && !/missing/.test(a.image_url) ? a.image_url : null, px: num(a.price_usd),
    liq: num(a.total_reserve_in_usd) || 0, vol: num(a.volume_usd?.h24) || 0, mc: num(a.market_cap_usd) || num(a.fdv_usd) };
  NOW.set(m, { t: Date.now(), v }); if (NOW.size > 2000) NOW.delete(NOW.keys().next().value);
  return v;
}

// GET /odds?m=<mint>: the whole answer for a coin
export async function survivalOdds(env, m) {
  if (!isMint(m)) return { error: 'not a Solana token address' };
  const db = env.DB; await tables(db);
  const [F, N] = await Promise.all([facts(env, db, m), now(env, m)]);
  const t = Math.floor(Date.now() / 1000), age = F.at ? (t - F.at) / 86400 : null;
  const c = { lp: F.lp, sig: sigOf(F.f), age: age ?? 0, alive: N.liq >= LIQ_MIN && N.vol >= VOL_MIN, vol: N.vol };
  const odds = oddsFrom(await launches(db, env.SEEN || env.KV), c);
  const signs = F.f?.ok ? [F.f.sh >= 20 && 'Blocks 0-5 took ' + F.f.sh + '% of the first 15 minutes of buying', F.f.n >= 2 && F.f.d >= 50 && F.f.d + '% of the first buyers sold inside a minute',
    F.f.n >= 10 && F.f.n + ' wallets bought in blocks 0-5', F.f.n === 1 && 'One wallet alone in blocks 0-5'].filter(Boolean) : [];
  return { m, s: N.s || F.s || null, n: N.n, i: N.i, px: N.px, mc: N.mc, lp: F.lp, lpName: F.lp ? LPS[F.lp] : (F.dex || null), at: F.at, age,
    now: { liq: Math.round(N.liq), vol: Math.round(N.vol), alive: c.alive }, b0: F.f?.ok ? { n: F.f.n, sh: F.f.sh, d: F.f.d, u: F.f.u } : null, signs,
    odds, rule: { liq: LIQ_MIN, vol: VOL_MIN }, study: !!F.study, ck: CK, src: hasKey(env) ? 'pro' : 'keyless' };
}

// the newest launches the study follows, each with its 7-day odds (D1 only: no CoinGecko call)
export async function newLaunches(env, lp, limit = 20) {
  const db = env.DB; await tables(db);
  const q = lp && LPS[lp] ? ' AND lp = ?' : '', b = lp && LPS[lp] ? [lp] : [];
  const r = await db.prepare(`SELECT l.m, l.lp, l.at, l.s, l.liq0, l.b0, l.pool, (SELECT liq FROM lt_obs o WHERE o.m = l.m ORDER BY k DESC LIMIT 1) liq,
    (SELECT vol FROM lt_obs o WHERE o.m = l.m ORDER BY k DESC LIMIT 1) vol FROM lt_launch l WHERE l.src = 'live'${q} ORDER BY l.at DESC LIMIT ?`).bind(...b, 3 * Math.min(50, Math.max(1, limit | 0))).all();
  const seen = new Set(); r.results = (r.results || []).filter(x => !seen.has(x.m) && seen.add(x.m)).slice(0, Math.min(50, Math.max(1, limit | 0)));   // a coin with several pools once
  const S = await launches(db, env.SEEN || env.KV), t = Math.floor(Date.now() / 1000);
  return (r.results || []).map(x => { let f = null; try { f = x.b0 ? JSON.parse(x.b0) : null; } catch (e) {}
    const age = (t - x.at) / 86400, liq = x.liq ?? x.liq0 ?? 0, vol = x.vol ?? 0;
    const o = oddsFrom(S, { lp: x.lp, sig: sigOf(f), age: Math.min(age, 1 / 24 - 1e-6), alive: liq >= LIQ_MIN && vol >= VOL_MIN, vol });
    const d7 = o.find(z => z.d === 7);
    return { m: x.m, s: x.s, lp: x.lp, lpName: LPS[x.lp] || x.lp, at: x.at, pool: x.pool, liq: Math.round(liq), b0: f?.ok ? { n: f.n, sh: f.sh, d: f.d } : null,
      alive7: d7 ? { p: d7.p, n: d7.n, basis: d7.basis } : null };
  });
}

// a coin by name / ticker / address for the pages' search box: CoinGecko's pool search on Solana (1 call), each base token once,
// the deepest pool first. An address goes straight to survivalOdds.
export async function searchCoins(env, q) {
  q = String(q || '').trim().replace(/^\$/, '').slice(0, 40);
  if (q.length < 2) return [];
  if (isMint(q)) return [{ m: q }];
  const d = await cg(env, '/search/pools', { query: q, network: 'solana', include: 'base_token,quote_token', page: 1 });
  const tok = {}; for (const t of d.included || []) if (t.type === 'token') tok[t.id] = t.attributes || {};
  const out = new Map(), ql = q.toLowerCase();
  for (const p of d.data || []) for (const side of ['base_token', 'quote_token']) {   // the pool's token that matches what was typed
    const id = p.relationships?.[side]?.data?.id, a = tok[id] || {}, m = addrOf(id), liq = num(p.attributes?.reserve_in_usd) || 0;
    if (!m || !(`${a.symbol || ''} ${a.name || ''}`.toLowerCase().includes(ql))) continue;
    const x = out.get(m) || { m, s: a.symbol || null, n: a.name || null, i: a.image_url && !/missing/.test(a.image_url) ? a.image_url : null, liq: 0, ex: String(a.symbol || '').toLowerCase() === ql ? 1 : 0 };
    x.liq += Math.round(liq); out.set(m, x);
  }
  return [...out.values()].sort((a, b) => b.ex - a.ex || b.liq - a.liq).slice(0, 8).map(({ ex, ...x }) => x);
}
