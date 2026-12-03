// Launch Scout (built from 2026-12-02): an MCP server that lets any AI agent (Claude, Cursor, an agent framework) ask about Solana
// launches with CoinGecko data: what launched, how coins like one survive, how each launchpad's launches do, what a wallet's swaps cost.
// Streamable HTTP, stateless JSON-RPC 2.0 (MCP 2025-06-18): initialize, ping, tools/list, tools/call; notifications answer 202.
// No key needed; the host rate-limits per caller. Every tool answers in plain words (text) and as data (structuredContent).

import { survivalOdds, newLaunches } from './odds.js';
import { survivalView, LPS, CK } from './survival.js';
import { execReport, isWallet } from './execq.js';

const PROTO = '2025-06-18';
const LP_ENUM = Object.keys(LPS);
const pct = (a, n) => n ? Math.round(1000 * a / n) / 10 : null;
const usd = v => v == null ? '?' : '$' + (Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : Math.abs(v) >= 1e3 ? (v / 1e3).toFixed(1) + 'K' : v.toFixed(2));
const tk = s => '$' + String(s || '?').replace(/^\$+/, '');   // a symbol that already starts with $ keeps one
const dayL = d => d < 1 ? Math.round(d * 24) + ' h' : d + ' d';

export const TOOLS = [
  { name: 'new_launches', title: 'Newest Solana launches',
    description: 'The newest coins launched on Solana launchpads (pump.fun, StonkFun, letsbonk, Bags, Raydium LaunchLab, boop, Meteora DBC and smaller ones), as followed from their first pool on CoinGecko, each with its first-blocks read and the share of launches like it still alive 7 days later.',
    inputSchema: { type: 'object', properties: { launchpad: { type: 'string', enum: LP_ENUM, description: 'Only this launchpad (CoinGecko dex id). Leave out for all.' }, limit: { type: 'integer', minimum: 1, maximum: 50, default: 15 } } } },
  { name: 'survival_odds', title: 'Survival odds for a coin',
    description: 'For one Solana coin (its mint address): its launchpad, age, whether it is alive now (pools $5,000+ and $1,000+ traded in 24 h), what its first blocks did, and for each later checkpoint (1 h to 30 days) the share of launches like it that were still alive then. Use it before buying a new coin or to judge a launch.',
    inputSchema: { type: 'object', required: ['mint'], properties: { mint: { type: 'string', description: 'The coin\'s Solana mint address' } } } },
  { name: 'launchpad_survival', title: 'Survival by launchpad',
    description: 'For every Solana launchpad followed: how many launches, and the share still alive 1 hour, 1 day, 7 days and 30 days after launch. Live data from Dec 1 2026 (liquidity + volume rule) and past cohorts from Sep 1 (volume rule).',
    inputSchema: { type: 'object', properties: {} } },
  { name: 'swap_cost', title: 'What a wallet\'s swaps really cost',
    description: 'For a Solana wallet: every recent swap priced against the market the minute before it (CoinGecko minute candles of each token\'s busiest pool), and the hidden cost: price impact + slippage, each coin\'s own transfer tax (e.g. StonkFun coins), app fees + tips, network fees. Building a report for a new wallet takes up to a minute: if status is "working", call again.',
    inputSchema: { type: 'object', required: ['wallet'], properties: { wallet: { type: 'string', description: 'A Solana wallet address' } } } },
];

function oddsText(o) {
  if (o.error) return o.error;
  const L = [`${tk(o.s)}${o.n ? ' (' + o.n + ')' : ''}, launched on ${o.lpName || 'an unknown launchpad'}${o.age != null ? ', ' + (o.age < 1 ? Math.round(o.age * 24) + ' hours' : o.age.toFixed(1) + ' days') + ' old' : ''}.`,
    `Now: ${o.now.alive ? 'alive' : 'not alive by the rule'} (pools ${usd(o.now.liq)}, 24 h volume ${usd(o.now.vol)}; alive = $${o.rule.liq.toLocaleString()}+ in pools and $${o.rule.vol.toLocaleString()}+ traded).`];
  if (o.b0) L.push(`First blocks: ${o.b0.n} wallet(s) bought in blocks 0-5, ${o.b0.sh}% of the first 15 minutes of buying; ${o.b0.d}% of them sold inside a minute.`);
  for (const x of o.odds) L.push(`Alive at ${dayL(x.d)}: ${x.p}% of ${x.n} launches like it (${x.basis}).`);
  if (!o.odds.length) L.push(o.age >= 30 ? 'Past the study\'s 30-day window.' : 'Not enough launches like it followed yet to give odds.');
  return L.join('\n');
}

async function call(env, name, a, deps) {
  if (name === 'new_launches') {
    const r = await newLaunches(env, a.launchpad, a.limit || 15);
    return { data: { launches: r }, text: r.length ? r.map(x => `${tk(x.s)} on ${x.lpName}, ${(m => m < 60 ? m + ' min' : m < 1440 ? Math.round(m / 60) + ' h' : Math.round(m / 1440) + ' d')(Math.round((Date.now() / 1000 - x.at) / 60))} ago, pools ${usd(x.liq)}` + (x.b0 ? `, first blocks ${x.b0.sh}% / ${x.b0.d}% sold in 1 min` : '') + (x.alive7 ? `; ${x.alive7.p}% of launches like it alive at 7 d (n=${x.alive7.n})` : '') + `. Mint ${x.m}`).join('\n') : 'No launches followed yet.' };
  }
  if (name === 'survival_odds') { const o = await survivalOdds(env, String(a.mint || '').trim()); return { data: o, text: oddsText(o), err: !!o.error }; }
  if (name === 'launchpad_survival') {
    const V = await survivalView(env, deps.view || {});
    const at = [0, 1, 5, 9], rows = (V.lps || []).map(x => ({ launchpad: x.name, id: x.id,
      live: { launches: x.live.n, alive: Object.fromEntries(at.map(k => [dayL(CK[k]), x.live.k[k] ? { p: pct(x.live.k[k][1], x.live.k[k][0]), n: x.live.k[k][0] } : null])) },
      past: { launches: x.past.n, alive: Object.fromEntries(at.slice(1).map(k => [dayL(CK[k]), x.past.k[k] ? { p: pct(x.past.k[k][1], x.past.k[k][0]), n: x.past.k[k][0] } : null])) } }));
    const fmt = A => Object.entries(A).filter(([, v]) => v && v.n >= 20).map(([k, v]) => `${k} ${v.p}%`).join(', ') || 'too few checked yet';
    return { data: { launchpads: rows, rule: { liq: V.liqMin, vol: V.volMin } }, text: rows.map(r => `${r.launchpad}: ${r.live.launches} followed live (alive: ${fmt(r.live.alive)}); past cohorts ${r.past.launches} (alive: ${fmt(r.past.alive)})`).join('\n') };
  }
  if (name === 'swap_cost') {
    const w = String(a.wallet || '').trim(); if (!isWallet(w)) return { data: { error: 'not a Solana address' }, text: 'Not a Solana address.', err: true };
    const t0 = Date.now(); let R;
    do { R = await execReport(env, w, deps.exec || {}); if (R.status === 'done' || R.status === 'error') break; await new Promise(r => setTimeout(r, R.wait ? 6000 : 1500)); } while (Date.now() - t0 < 25000);
    if (R.status !== 'done') return { data: { status: R.status, step: R.step, done: R.done, total: R.total, error: R.error }, text: R.status === 'error' ? 'Error: ' + R.error : `Still building (${R.step} ${R.done || 0}/${R.total || 0}). Call swap_cost again in ~20 seconds.`, err: R.status === 'error' };
    const S = R.sum || {};
    const top = (R.swaps || []).filter(o => o.cost != null && o.flag !== 'check').sort((a, b) => b.cost - a.cost).slice(0, 5)
      .map(o => ({ sig: o.sig, t: o.t, swap: `${o.in.s} -> ${o.out.s}`, app: o.app, size: o.vin, cost: o.cost, pct: o.pct }));
    return { data: { swaps: S.n, priced: S.priced, traded: S.traded, cost: S.cost, pct: S.pct, impact: S.impact, tax: S.tax, extra: S.extra, fees: S.fees, from: S.from, to: S.to, byApp: S.byApp, worst5: top },
      text: S.priced ? `${S.priced} of ${S.n} swaps priced, ${usd(S.traded)} traded. Hidden cost ${usd(S.cost)} (${S.pct?.toFixed(2)}% of what was traded): price impact + slippage ${usd(S.impact)}, transfer tax ${usd(S.tax || 0)}, app fees + tips ${usd(S.extra || 0)}, network fees ${usd(S.fees)}.` + (top[0] ? ` Costliest swap: ${top[0].swap} on ${top[0].app}, ${usd(top[0].cost)} on ${usd(top[0].size)}.` : '') : 'No swaps could be priced for this wallet.' };
  }
  throw Object.assign(new Error('Unknown tool: ' + name), { code: -32602 });
}

const rpc = (id, result) => ({ jsonrpc: '2.0', id, result });
const rpcErr = (id, code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });

// one JSON-RPC message (or a batch) -> the answer, or null for a notification
export async function scoutRpc(env, msg, deps = {}) {
  if (Array.isArray(msg)) { const out = (await Promise.all(msg.map(m => scoutRpc(env, m, deps)))).filter(Boolean); return out.length ? out : null; }
  if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return rpcErr(msg?.id ?? null, -32600, 'Invalid request');
  const { id, method, params = {} } = msg;
  if (id === undefined || id === null) return null;   // a notification
  if (method === 'initialize') return rpc(id, { protocolVersion: PROTO, capabilities: { tools: { listChanged: false } },
    serverInfo: { name: 'launch-scout', title: 'Launch Scout (Terminal 7 x CoinGecko)', version: '1.0.0' },
    instructions: 'Solana launch data from CoinGecko. survival_odds before judging a new coin; new_launches to see what just launched; launchpad_survival to compare launchpads; swap_cost to audit a wallet\'s execution. Odds are history, not a prediction or advice.' });
  if (method === 'ping') return rpc(id, {});
  if (method === 'tools/list') return rpc(id, { tools: TOOLS });
  if (method === 'tools/call') {
    try { const r = await call(env, params.name, params.arguments || {}, deps);
      return rpc(id, { content: [{ type: 'text', text: r.text }], structuredContent: r.data, isError: !!r.err }); }
    catch (e) { return e.code ? rpcErr(id, e.code, e.message) : rpc(id, { content: [{ type: 'text', text: 'Error: ' + (e.message || e) }], isError: true }); }
  }
  return rpcErr(id, -32601, 'Method not found: ' + method);
}

// the HTTP side: POST JSON-RPC; GET answers 405 (no server-to-client stream); CORS for browser clients
export async function scoutHttp(req, env, deps = {}) {
  const H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, mcp-protocol-version, mcp-session-id, accept', 'access-control-allow-methods': 'POST, GET, OPTIONS' };
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...H, 'access-control-max-age': '7200' } });
  if (req.method !== 'POST') {   // MCP clients opening a server stream get 405 (none here); a person's browser gets a short description
    const sse = req.method === 'GET' && /text\/event-stream/.test(req.headers.get('accept') || '');
    return new Response(sse || req.method !== 'GET' ? null : JSON.stringify({ name: 'launch-scout', mcp: 'POST JSON-RPC 2.0 here (streamable HTTP)', tools: TOOLS.map(t => t.name) }),
      { status: sse || req.method !== 'GET' ? 405 : 200, headers: { ...H, 'content-type': 'application/json', allow: 'POST, OPTIONS' } }); }
  let msg; try { msg = await req.json(); } catch (e) { return new Response(JSON.stringify(rpcErr(null, -32700, 'Parse error')), { status: 400, headers: { ...H, 'content-type': 'application/json' } }); }
  const out = await scoutRpc(env, msg, deps);
  if (!out) return new Response(null, { status: 202, headers: H });
  return new Response(JSON.stringify(out), { headers: { ...H, 'content-type': 'application/json', 'cache-control': 'no-store' } });
}
