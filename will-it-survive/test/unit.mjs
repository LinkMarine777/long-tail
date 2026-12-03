// node test/unit.mjs : the pure parts, on fixed inputs
import { firstBlocks, alive } from '../src/survival.js';
import { oddsFrom } from '../src/odds.js';
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const SOL = 'So11111111111111111111111111111111111111112', A = 'TokenAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', B = 'TokenBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB';
// first blocks: 3 wallets in blocks 0-5 bought $300 of the 15 min's $400; one of them sold 20 s later
const T = [[100, 0, 'a', 'buy', 100], [101, 1, 'b', 'buy', 100], [103, 2, 'c', 'buy', 100], [110, 20, 'a', 'sell', 90], [140, 300, 'd', 'buy', 100]]
  .map(([b, dt, wl, k, u]) => ({ attributes: { block_number: b, block_timestamp: new Date((1796200000 + dt) * 1000).toISOString(), tx_from_address: wl, kind: k, volume_in_usd: String(u) } }));
const fb = firstBlocks(T, 1796200000);
ok(fb.ok && fb.n === 3 && fb.sh === 75 && fb.d === 33, 'first blocks: wallets, share of buying, sold inside a minute');
ok(alive({ liq: 6000, vol: 1500 }) && !alive({ liq: 6000, vol: 500 }) && !alive({ liq: 100, vol: 9000 }) && alive({ liq: null, vol: 1200 }), 'alive rule (past cohorts: volume only)');
// odds: 30 pump.fun launches with a bundled start (big), 20 of them dead by day 7; 25 clean ones, 5 dead. A new bundled coin -> 33.3% alive at day 7
const S2 = [];
for (let i = 0; i < 30; i++) S2.push({ lp: 'pump-fun', src: 'live', sig: { big: 1, dump: 0 }, o: { 0: 1, 1: 1, 5: i < 10 ? 1 : 0 } });
for (let i = 0; i < 25; i++) S2.push({ lp: 'pump-fun', src: 'live', sig: { big: 0, dump: 0 }, o: { 0: 1, 1: 1, 5: i < 20 ? 1 : 0 } });
const od = oddsFrom(S2, { lp: 'pump-fun', sig: { big: 1, dump: 0 }, age: 0.01, alive: true, vol: 5000 });
const d7 = od.find(x => x.d === 7);
ok(d7 && d7.p === 33.3 && d7.n === 30 && d7.basis === 'launchpad + first blocks', 'odds from the launches like it (launchpad + first blocks)');
// a coin 2 days old and dead: conditional on being dead at day 1 (none here) -> falls back to nothing under 20
ok(!oddsFrom(S2, { lp: 'pump-fun', sig: null, age: 1.5, alive: false, vol: 0 }).length, 'no odds from fewer than 20 launches in the same state');
// a coin's own launch first: past launches with the same first blocks beat the live launchpad average
{ const S = []; for (let i = 0; i < 40; i++) S.push({ lp: 'x', src: 'past', sig: { big: 1, dump: 0 }, o: { 1: i < 20 ? 1 : 0, 5: i < 10 ? 1 : 0 } });
  for (let i = 0; i < 40; i++) S.push({ lp: 'x', src: 'live', sig: null, o: { 1: 0, 5: 0 } });
  const o = oddsFrom(S, { lp: 'x', sig: { big: 1, dump: 0 }, age: 0.01, alive: true, vol: 5000 });
  ok(o.length && o[0].own === 1 && /first blocks/.test(o[0].basis), 'odds: matched on its own first blocks before its launchpad'); }
console.log(fails ? fails + ' failed' : 'all good'); process.exit(fails ? 1 : 0);
