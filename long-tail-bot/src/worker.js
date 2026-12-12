// long-tail-bot: the standalone Worker. The same modules terminal7.xyz runs (src/*.js are identical to the site's copies).
// A practice wallet gated by survival odds, beside a random twin: real Jupiter quotes, nothing is ever sent.
import { registry } from './registry.js';
import { survivalTick } from './survival.js';
import { ltBotTick, ltBotView } from './ltbot.js';

const J = (o, s = 200, age = 0) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': age ? `public, max-age=${age}` : 'no-store' } });

export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    if (u.pathname === '/api/longtail/bot') return J(await ltBotView(env).catch(e => ({ error: String(e.message || e) })), 200, 60);
    if (u.pathname === '/api/tick' && req.method === 'POST') return J(await tick(env));
    return env.ASSETS.fetch(req);
  },
  async scheduled(ev, env, ctx) { ctx.waitUntil(tick(env).then(r => console.log('tick', JSON.stringify(r)))); },
};
// every 10 minutes: the launches the bot looks at (the Launch Survival Study's collector), then the bot
async function tick(env) {
  const s = await survivalTick(env, { reg: registry(env) }).catch(e => ({ error: String(e.message || e) }));
  const b = await ltBotTick(env).catch(e => ({ error: String(e.message || e) }));
  return { survival: s, bot: b };
}
