// node test/unit.mjs : the pure parts, on fixed inputs
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
// the gate: launches that started like this one must have lived past day 1 more often than their launchpad's average
{ const { gateOf } = await import('../src/ltbot.js'); const S = [];
  for (let i = 0; i < 40; i++) S.push({ lp: 'x', src: 'past', sig: { big: 0, dump: 0 }, o: { 1: i < 6 ? 1 : 0 } });
  for (let i = 0; i < 60; i++) S.push({ lp: 'x', src: 'past', sig: { big: 1, dump: 0 }, o: { 1: i < 2 ? 1 : 0 } });
  const a = gateOf(S, { lp: 'x', sig: { big: 0, dump: 0 } }), b = gateOf(S, { lp: 'x', sig: { big: 1, dump: 0 } }), c = gateOf(S, { lp: 'y', sig: { big: 0, dump: 0 } });
  ok(a.pass === 1 && a.own === 15 && a.base === 8, 'buys when launches like this one beat their launchpad');
  ok(b.pass === 0, 'passes when they did worse');
  ok(c.pass === 0, 'never buys on too little history'); }
console.log(fails ? fails + ' failed' : 'all good'); process.exit(fails ? 1 : 0);
