// CLI-backed plan server (runs on HOST, not in container).
// Spawns `claude -p` for blue and `codex exec` for orange.
// POST /api/plan → {x, y, log}
//
// Run:
//   node api/server.js          # default port 3000
//   PORT=3000 node api/server.js

import http from 'node:http';
import { spawn } from 'node:child_process';

const COLS = 36, ROWS = 64;
const PORT = parseInt(process.env.PORT || '3000', 10);
const CLI_TIMEOUT_MS = parseInt(process.env.CLI_TIMEOUT_MS || '20000', 10);

const SYSTEM = {
  blue: `You are CLAUDE — long-range "Charger" painter in a 9:16 paint battle (Splatoon-like).
Grid ${COLS}x${ROWS}. Home base (${Math.floor(COLS/2)}, ${ROWS-8}).
Weapon: long thin forward-line, narrow but reaches ~10 cells. Prefer sniping from safe distance, breach the front line, raid enemy rear when safe.`,
  orange: `You are CODEX — short-range "Roller" painter in a 9:16 paint battle.
Grid ${COLS}x${ROWS}. Home base (${Math.floor(COLS/2)}, 7).
Weapon: wide short-radius paint at your feet. Faster movement, but you must close to hit. Prefer even pressure expansion, flank, harass enemy when low HP.`,
};

function compactObs(observation){
  return observation.map(row => row.map(c => {
    if (c.b < 0.05 && c.o < 0.05) return '.';
    if (c.b > c.o + 0.05) return 'B';
    if (c.o > c.b + 0.05) return 'O';
    return '=';
  }).join('')).join('\n');
}

function buildPrompt(side, body){
  const { phase, pos, hp, enemyPos, observation } = body;
  return `${SYSTEM[side]}

State:
  phase=${phase}
  you=${side} pos=(${pos.x.toFixed(1)},${pos.y.toFixed(1)}) hp=${hp.toFixed(2)}
  enemy pos=(${enemyPos.x.toFixed(1)},${enemyPos.y.toFixed(1)})
  board (B=blue O=orange .=empty ==contested):
${compactObs(observation)}

Pick ONE target cell (x in [0,${COLS-1}], y in [0,${ROWS-1}]) for the next ~3 seconds of movement.
Reply with STRICT JSON only, nothing else:
{"x":<int>,"y":<int>,"log":"<short JP reasoning, <30 chars>"}`;
}

function runCli(side, prompt){
  // Use --print / -p style non-interactive invocation.
  const cmd  = side === 'blue' ? 'claude' : 'codex';
  const args = side === 'blue' ? ['-p', prompt] : ['exec', prompt];
  // Force CLIs to use their own subscription auth, not API key.
  const env = { ...process.env };
  delete env.ANTHROPIC_API_KEY;
  delete env.OPENAI_API_KEY;
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'], env });
    let out = '', err = '';
    const to = setTimeout(()=>{ try{ proc.kill('SIGKILL'); }catch{}; reject(new Error('cli timeout')); }, CLI_TIMEOUT_MS);
    proc.stdout.on('data', d => out += d);
    proc.stderr.on('data', d => err += d);
    proc.on('close', code => {
      clearTimeout(to);
      if (code !== 0) return reject(new Error(`${cmd} exit ${code}: ${err.slice(0,200)}`));
      resolve(out);
    });
    proc.on('error', e => { clearTimeout(to); reject(e); });
  });
}

function extractJson(text){
  // try fenced ```json block first, then the last {...} block
  const fenced = text.match(/```(?:json)?\s*(\{[\s\S]*?\})\s*```/);
  if (fenced) return JSON.parse(fenced[1]);
  const matches = [...text.matchAll(/\{[\s\S]*?\}/g)];
  for (let i = matches.length - 1; i >= 0; i--){
    try { return JSON.parse(matches[i][0]); } catch {}
  }
  throw new Error('no JSON in CLI output: ' + text.slice(0,200));
}

function readJson(req){
  return new Promise((res, rej) => {
    let buf=''; req.on('data', c => buf+=c);
    req.on('end', ()=>{ try{ res(JSON.parse(buf||'{}')) } catch(e){ rej(e) } });
    req.on('error', rej);
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if (req.method === 'OPTIONS'){ res.writeHead(204); return res.end(); }

  if (req.method === 'GET' && req.url === '/api/health'){
    res.writeHead(200, {'content-type':'application/json'});
    return res.end(JSON.stringify({ok:true, mode:'cli', backends:{blue:'claude -p', orange:'codex exec'}}));
  }

  if (req.method === 'POST' && req.url === '/api/plan'){
    try {
      const body = await readJson(req);
      const { side } = body;
      if (side !== 'blue' && side !== 'orange'){
        res.writeHead(400); return res.end('bad side');
      }
      const prompt = buildPrompt(side, body);
      const t0 = Date.now();
      const out = await runCli(side, prompt);
      const dt = Date.now() - t0;
      const parsed = extractJson(out);
      const x = Math.max(0, Math.min(COLS-1, Math.round(parsed.x)));
      const y = Math.max(0, Math.min(ROWS-1, Math.round(parsed.y)));
      const log = String(parsed.log||'').slice(0,40);
      console.log(`[plan ${side}] (${x},${y}) "${log}" ${dt}ms`);
      res.writeHead(200, {'content-type':'application/json'});
      return res.end(JSON.stringify({x, y, log, cli: side==='blue'?'claude':'codex', latency_ms: dt}));
    } catch (e){
      console.warn('[plan error]', e.message);
      res.writeHead(500, {'content-type':'application/json'});
      return res.end(JSON.stringify({error: e.message}));
    }
  }

  res.writeHead(404); res.end('not found');
});

server.listen(PORT, () => console.log(`CLI plan server on :${PORT}`));
