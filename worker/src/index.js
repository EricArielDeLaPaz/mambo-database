/* Mambo Arcade leaderboard: a Cloudflare Worker with a D1 database bound as DB.
   GET  /scores?game=odd-icon-out&board=timed  -> top 20
   POST /scores {game, board, name, score, ms, rounds}
   Set ALLOWED_ORIGIN (for example https://ericarieldelapaz.github.io) so only the site can post. Scores are unverified: anyone can send one,
   so this guards against abuse (limits, name checks) but cannot prove a score was earned. */
const BLOCKED = ['fuck', 'shit', 'cunt', 'bitch', 'nigg', 'fag', 'rape', 'nazi', 'hitler', 'whore', 'slut'];
const MAX_SCORE = { timed: 80000, untimed: 400000 };
const clean = n => String(n || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
const flat = n => n.toLowerCase().replace(/[01345$@!]/g, c => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', $: 's', '@': 'a', '!': 'i' }[c])).replace(/[^a-z]/g, '');

export default {
  async fetch(req, env) {
    const origin = req.headers.get('origin') || '';
    const allow = env.ALLOWED_ORIGIN || '*';
    const cors = { 'access-control-allow-origin': allow === '*' || origin === allow ? (allow === '*' ? '*' : origin) : allow, 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-allow-headers': 'content-type', vary: 'origin' };
    const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': status === 200 && req.method === 'GET' ? 'public, max-age=15' : 'no-store', ...cors } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const url = new URL(req.url);
    if (url.pathname !== '/scores') return json({ error: 'Not found' }, 404);

    if (req.method === 'GET') {
      const game = url.searchParams.get('game') || '', board = url.searchParams.get('board') || '';
      if (!/^[a-z0-9-]{1,40}$/.test(game) || !['timed', 'untimed'].includes(board)) return json({ error: 'Bad request' }, 400);
      const { results } = await env.DB.prepare('SELECT name, score, ms, rounds FROM scores WHERE game = ? AND board = ? ORDER BY score DESC, ms ASC LIMIT 20').bind(game, board).all();
      return json(results);
    }
    if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
    if (allow !== '*' && origin !== allow) return json({ error: 'Not allowed' }, 403);

    let b; try { b = await req.json() } catch { return json({ error: 'Bad request' }, 400) }
    const game = String(b.game || ''), board = String(b.board || ''), name = clean(b.name), score = Math.floor(+b.score), ms = Math.floor(+b.ms), rounds = Math.floor(+b.rounds || 0);
    if (!/^[a-z0-9-]{1,40}$/.test(game) || !['timed', 'untimed'].includes(board)) return json({ error: 'Bad request' }, 400);
    if (!name) return json({ error: 'Type a name first' }, 400);
    if (BLOCKED.some(w => flat(name).includes(w))) return json({ error: 'Please pick a different name' }, 400);
    if (!(score >= 0 && score <= MAX_SCORE[board]) || !(ms >= 3000 && ms < 3600000) || rounds < 0 || rounds > 5000) return json({ error: 'That score looks wrong' }, 400);
    /* too fast to be a person: at most 6 answers a second */
    if (rounds && ms / rounds < 400) return json({ error: 'That score looks wrong' }, 400);

    const ip = req.headers.get('cf-connecting-ip') || 'unknown';
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(ip + (env.SALT || 'mambo')));
    const who = [...new Uint8Array(buf)].slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join('');
    const now = Date.now();
    const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM scores WHERE who = ? AND at > ?').bind(who, now - 60000).first();
    if (n >= 6) return json({ error: 'Slow down a little and try again in a minute' }, 429);
    await env.DB.prepare('INSERT INTO scores (game, board, name, score, ms, rounds, at, who) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(game, board, name, score, ms, rounds, now, who).run();
    return json({ ok: true });
  },
};
