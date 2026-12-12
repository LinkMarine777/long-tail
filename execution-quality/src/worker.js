// execution-quality: the standalone Worker. The same modules terminal7.xyz runs (src/*.js are identical to the site's copies).
import { execReport, isWallet } from './execq.js';
import { registry } from './registry.js';

const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export default {
  async fetch(req, env, ctx) {
    const u = new URL(req.url);
    const m = u.pathname.match(/^\/api\/execution\/([^/]+)$/);
    if (m) { if (!isWallet(m[1])) return J({ status: 'error', error: 'not a Solana address' }, 400);
      return J(await execReport(env, m[1], { reg: registry(env) }).catch(e => ({ status: 'error', error: String(e.message || e) }))); }
    return env.ASSETS.fetch(req);
  },
};
