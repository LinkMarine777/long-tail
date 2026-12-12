// CoinGecko client for the Long Tail pages (built from 2026-12-01).
//
// With COINGECKO_API_KEY set (the hackathon's Analyst plan) every call goes to pro-api.coingecko.com with the key in the
// x-cg-pro-api-key header, server-side only: the key never reaches a browser. Without a key, the on-chain endpoints that exist
// on CoinGecko's public GeckoTerminal API (same data, same JSON shapes, ~30 calls a minute) are used instead, so the pages
// still work for anyone running this with no key. Analyst-only endpoints (megafilter, wallet trades, trade ranges) need the key.
//
// Budget: every call is counted per UTC day in D1 (lt_use); past CG_DAY calls a day nothing more is asked (the pages keep their
// saved numbers). A 429 pauses all calls for 60 s (kept per isolate). Errors count too, so nothing retries in a loop.

const PRO = 'https://pro-api.coingecko.com/api/v3/onchain';
const FREE = 'https://api.geckoterminal.com/api/v2';
export const CG_DAY = 15000;   // calls a UTC day at most (the plan: 500,000 a month, 500 a minute)
const PRO_ONLY = /^\/(pools\/megafilter|networks\/[^/]+\/wallets\/|networks\/[^/]+\/pools\/[^/]+\/trades\/range)/;

let pausedTill = 0, dayKey = '', dayN = 0, dayRead = false, pend = 0, lastFree = 0;

export const hasKey = env => !!(env && env.COINGECKO_API_KEY);
export const source = env => hasKey(env) ? 'pro' : 'keyless';

async function useDb(env) {
  const db = env.DB; if (!db) return null;
  if (!useDb.ok) { await db.prepare('CREATE TABLE IF NOT EXISTS lt_use (d TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0, e INTEGER NOT NULL DEFAULT 0)').run().catch(() => {}); useDb.ok = 1; }
  return db;
}
async function count(env, err) {
  const d = new Date().toISOString().slice(0, 10);
  if (d !== dayKey) { dayKey = d; dayN = 0; dayRead = false; }
  dayN++; pend++;
  const db = await useDb(env); if (!db) return;
  if (pend >= 10 || err) { const n = pend; pend = 0;
    await db.prepare('INSERT INTO lt_use (d, n, e) VALUES (?, ?, ?) ON CONFLICT (d) DO UPDATE SET n = n + excluded.n, e = e + excluded.e').bind(d, n, err ? 1 : 0).run().catch(() => {}); }
}
export async function flushUse(env) {
  if (!pend) return; const db = await useDb(env); if (!db) return; const n = pend; pend = 0;
  await db.prepare('INSERT INTO lt_use (d, n, e) VALUES (?, ?, 0) ON CONFLICT (d) DO UPDATE SET n = n + excluded.n').bind(dayKey || new Date().toISOString().slice(0, 10), n).run().catch(() => {});
}
async function overBudget(env) {
  const d = new Date().toISOString().slice(0, 10);
  if (d !== dayKey) { dayKey = d; dayN = 0; dayRead = false; }
  if (!dayRead) { dayRead = true; const db = await useDb(env);
    const r = db ? await db.prepare('SELECT n FROM lt_use WHERE d = ?').bind(d).first().catch(() => null) : null; dayN = Math.max(dayN, r?.n || 0); }
  return dayN >= (+env.CG_DAY || CG_DAY);
}
export async function usage(env) {
  const db = await useDb(env); if (!db) return null;
  const r = await db.prepare('SELECT d, n, e FROM lt_use ORDER BY d DESC LIMIT 7').all().catch(() => ({ results: [] }));
  return { cap: +env.CG_DAY || CG_DAY, days: r.results || [] };
}

// GET an on-chain path, e.g. cg(env, '/networks/solana/new_pools', {page: 1}). Returns the parsed JSON or throws.
export async function cg(env, path, q = {}) {
  const key = hasKey(env);
  if (!key && PRO_ONLY.test(path)) throw new Error('needs the CoinGecko key (Analyst plan endpoint)');
  if (Date.now() < pausedTill) { const e = new Error('CoinGecko rate limit, paused'); e.wait = 1; throw e; }
  if (await overBudget(env)) throw new Error('CoinGecko daily budget used');
  if (!key) { const wait = lastFree + 2600 - Date.now(); lastFree = Math.max(Date.now(), lastFree + 2600); if (wait > 0) await new Promise(r => setTimeout(r, wait)); }   // keyless: ~23 calls a minute
  const u = new URL((key ? PRO : FREE) + path);
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== null && v !== '') u.searchParams.set(k, String(v));
  const h = { accept: key ? 'application/json' : 'application/json;version=20230203', 'user-agent': 'terminal7-longtail' };
  if (key) h['x-cg-pro-api-key'] = env.COINGECKO_API_KEY;
  let r;
  try { r = await fetch(u, { headers: h, signal: AbortSignal.timeout(15000) }); }
  catch (e) { await count(env, true); throw new Error('CoinGecko unreachable: ' + (e.message || e)); }
  await count(env, !r.ok);
  if (r.status === 429) { pausedTill = Date.now() + 60000; const e = new Error('CoinGecko 429'); e.wait = 1; throw e; }
  if (!r.ok) { let t = ''; try { t = (await r.text()).slice(0, 160); } catch (e) {} throw new Error(`CoinGecko ${r.status} ${t}`); }
  return r.json();
}

// helpers shared by both pages
export const num = x => { const n = +x; return Number.isFinite(n) ? n : null; };
export const addrOf = id => String(id || '').replace(/^solana_/, '');
export const paused = () => Date.now() < pausedTill;
export const sec = t => Math.floor(Date.parse(t) / 1000) || null;

// SOLANA_RPC may be a bare Helius key (the bot's setting is): make it a URL
export const rpcU = v => { v = String(v || '').trim(); return !v ? '' : /^https?:\/\//i.test(v) ? v : /^[0-9a-f-]{30,40}$/i.test(v) ? 'https://mainnet.helius-rpc.com/?api-key=' + v : ''; };
