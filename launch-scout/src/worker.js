// launch-scout: the standalone Worker. The same modules terminal7.xyz runs (src/*.js are identical to the site's copies).
import { survivalTick } from './survival.js';
import { scoutHttp } from './scout.js';
import { registry } from './registry.js';

const J = (o, s = 200, age = 0) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': age ? `public, max-age=${age}` : 'no-store' } });

export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    if (u.pathname === '/api/survival/tick' && req.method === 'POST') return J(await survivalTick(env, { reg: registry(env) }).catch(e => ({ error: String(e.message || e) })));
    if (u.pathname === '/mcp') return scoutHttp(req, env, { exec: { reg: registry(env) } });
    return env.ASSETS.fetch(req);
  },
  async scheduled(ev, env, ctx) { ctx.waitUntil(survivalTick(env, { reg: registry(env) }).then(r => console.log('survival tick', JSON.stringify(r)))); },
};
