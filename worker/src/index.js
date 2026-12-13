/* Mambo Arcade leaderboard: a Cloudflare Worker with a D1 database bound as DB.
   GET  /scores?game=odd-icon-out&board=timed  -> top 100, one row per name, highest score only: [{name, score}]
   POST /scores {game, board, name, score, ms, rounds, device}
        A name belongs to the first device that used it (device is a random id the site keeps in the browser; only a hash is stored).
        Posting again under that name keeps the higher of the two scores. From another device the name is refused.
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
      const { results } = await env.DB.prepare('SELECT name, score FROM scores WHERE game = ? AND board = ? ORDER BY score DESC, at ASC LIMIT 100').bind(game, board).all();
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

    const device = String(b.device || '');
    if (!/^[A-Za-z0-9-]{12,64}$/.test(device)) return json({ error: 'Bad request' }, 400);
    const hash = async t => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t + (env.SALT || 'mambo'))))].slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join('');
    const who = await hash(req.headers.get('cf-connecting-ip') || 'unknown'), owner = await hash('device:' + device), key = name.toLowerCase(), now = Date.now();
    const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM scores WHERE who = ? AND at > ?').bind(who, now - 60000).first();
    if (n >= 6) return json({ error: 'Slow down a little and try again in a minute' }, 429);
    /* the first device to use a name keeps it */
    await env.DB.prepare('INSERT OR IGNORE INTO names (name_key, owner, at) VALUES (?, ?, ?)').bind(key, owner, now).run();
    const own = await env.DB.prepare('SELECT owner FROM names WHERE name_key = ?').bind(key).first();
    if (!own || own.owner !== owner) return json({ error: 'That name already belongs to another device. Pick a different name.' }, 403);
    /* one row per name and game: only a higher score replaces the old one */
    const r = await env.DB.prepare('INSERT INTO scores (game, board, name_key, name, score, ms, rounds, at, who) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (game, board, name_key) DO UPDATE SET name = excluded.name, score = excluded.score, ms = excluded.ms, rounds = excluded.rounds, at = excluded.at, who = excluded.who WHERE excluded.score > scores.score').bind(game, board, key, name, score, ms, rounds, now, who).run();
    return json({ ok: true, improved: (r.meta && r.meta.changes || 0) > 0 });
  },
};
