// will-it-survive: the standalone Worker. The same modules terminal7.xyz runs (src/*.js are identical to the site's copies).
import { survivalTick } from './survival.js';
import { survivalOdds, newLaunches, searchCoins } from './odds.js';
import { registry } from './registry.js';

const J = (o, s = 200, age = 0) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': age ? `public, max-age=${age}` : 'no-store' } });

export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    if (u.pathname === '/api/survival/tick' && req.method === 'POST') return J(await survivalTick(env, { reg: registry(env) }).catch(e => ({ error: String(e.message || e) })));
    if (u.pathname === '/api/survive/odds') return J(await survivalOdds(env, u.searchParams.get('m')).catch(e => ({ error: String(e.message || e) })), 200, 60);
    if (u.pathname === '/api/survive/launches') return J({ launches: await newLaunches(env, u.searchParams.get('lp'), +u.searchParams.get('n') || 20).catch(e => []) }, 200, 30);
    if (u.pathname === '/api/survive/search') return J({ r: await searchCoins(env, u.searchParams.get('q')).catch(e => []) }, 200, 60);
    return env.ASSETS.fetch(req);
  },
  async scheduled(ev, env, ctx) { ctx.waitUntil(survivalTick(env, { reg: registry(env) }).then(r => console.log('survival tick', JSON.stringify(r)))); },
};
