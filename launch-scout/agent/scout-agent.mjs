// Launch Scout agent: Claude with the Launch Scout MCP server attached (Anthropic's MCP connector calls the tools server-side).
//
//   ANTHROPIC_API_KEY=... node agent/scout-agent.mjs "Is it worth looking at the newest letsbonk launches?"
//   ANTHROPIC_API_KEY=... node agent/scout-agent.mjs --watch            # every 10 min: a short read of each new launch
//
// SCOUT_MCP = the server's URL (default: Terminal 7's live one). Runs on your own Anthropic key; nothing is sent anywhere else.

import Anthropic from '@anthropic-ai/sdk';

const MCP = process.env.SCOUT_MCP || 'https://war-room-bot.linkmarine777.workers.dev/scout/mcp';
const MODEL = process.env.SCOUT_MODEL || 'claude-opus-5-5';
const client = new Anthropic();

const SYSTEM = `You are Launch Scout, an analyst for new Solana coins. You have tools backed by CoinGecko's on-chain data:
new_launches, survival_odds, launchpad_survival and swap_cost. Use them; never guess numbers.
Odds are history (the share of similar launches still alive later), not a prediction and not advice: never tell anyone to buy or sell.
Write plainly and briefly: the numbers first, then one sentence on what they mean. Name the coin by its $TICKER and give its mint address.`;

async function ask(question) {
  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    output_config: { effort: 'medium' },
    betas: ['mcp-client-2025-11-20', 'server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    mcp_servers: [{ type: 'url', url: MCP, name: 'launch-scout' }],
    tools: [{ type: 'mcp_toolset', mcp_server_name: 'launch-scout' }],
    system: SYSTEM,
    messages: [{ role: 'user', content: question }],
  });
  if (response.stop_reason === 'refusal') return '(declined: ' + (response.stop_details?.explanation || 'no reason given') + ')';
  return response.content.filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
}

async function watch() {
  const seen = new Set();
  for (;;) {
    try {
      const msg = seen.size
        ? 'Call new_launches (limit 20). For each launch whose mint is NOT in this list, call survival_odds and write two lines: the coin, then what its first blocks and odds say. Skip the rest. Already covered: ' + [...seen].join(', ')
        : 'Call new_launches (limit 5). For each, call survival_odds and write two lines: the coin, then what its first blocks and odds say.';
      const text = await ask(msg);
      console.log(`\n=== ${new Date().toISOString()} ===\n${text}`);
      for (const m of text.match(/[1-9A-HJ-NP-Za-km-z]{32,44}/g) || []) seen.add(m);
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError) console.error('Rate limited; trying again next round.');
      else if (e instanceof Anthropic.APIError) console.error(`API error ${e.status}: ${e.message}`);
      else throw e;
    }
    await new Promise(r => setTimeout(r, 10 * 60 * 1000));
  }
}

const args = process.argv.slice(2);
if (args[0] === '--watch') await watch();
else if (args.length) console.log(await ask(args.join(' ')));
else console.log('Usage: node agent/scout-agent.mjs "<question>"   or   node agent/scout-agent.mjs --watch');
