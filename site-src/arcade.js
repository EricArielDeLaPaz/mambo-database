/* ===== Arcade: short games that train a designer's eye. Single player. Scores go to a leaderboard per game and mode. ===== */

/* After the Cloudflare Worker is set up, put its address here (no trailing slash). While it is empty, scores stay on this device. */
const ARCADE_API = 'https://mambo-arcade.ericforall247.workers.dev';

const ARCADE_CATS = [
  { id: 'taste', icon: 'heart', name: 'Taste Games', about: 'Decide what looks better, cleaner and fits the job.' },
  { id: 'access', icon: 'users', name: 'Accessibility Games', about: 'Build the skills and the awareness to design for everyone.' },
  { id: 'craft', icon: 'edit', name: 'Craft Games', about: 'Sharpen the eye for details, icons and layout.' },
  { id: 'comp', icon: 'layers', name: 'Component Games', about: 'Know every state a component needs.' },
  { id: 'know', icon: 'book', name: 'Design Know-How', about: 'Quick-fire rounds on color, type and the language of design.' },
];
const ARCADE = { games: [], timer: null, run: null };
const A_START_TIME = 60, A_BONUS = 3, A_PENALTY = 5;
const aPick = (arr, r = Math.random) => arr[Math.floor(r() * arr.length)];
const aShuffle = (arr, r = Math.random) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a };
const aInt = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
const aHex = ([r, g, b]) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
const aGames = cat => ARCADE.games.filter(g => g.cat === cat);
/* A game is { id, cat, name, about, how, diff?, make(level) -> { build(host, done) } }. done({ ok, explain }) says how the round went. */
const aDef = g => ARCADE.games.push(g);
const aCatOf = id => ARCADE_CATS.find(c => c.id === id), aCatShort = c => c.name.replace(/ Games$/, '');
const aFind = id => { if (!id.startsWith('random-')) return ARCADE.games.find(g => g.id === id); const c = aCatOf(id.slice(7)); return c && aGames(c.id).length ? { id, cat: c.id, random: true, name: aCatShort(c) + ' Randomized', about: `Every game in ${c.name} mixed together, one round at a time.`, how: 'The rounds come from all the games in this category. Each round tells you what to do.', diff: aGames(c.id).some(g => g.diff) } : null };

/* ---------- saving: settings and scores ---------- */
function aLoad() { try { return JSON.parse(localStorage.getItem('mambo-arcade-v1')) || {} } catch { return {} } }
function aSave(o) { try { localStorage.setItem('mambo-arcade-v1', JSON.stringify(o)) } catch { } }
const aSettings = () => { const s = aLoad(); return { show: s.show !== false, name: s.name || '', mode: s.mode || 'timed', level: s.level || 1 } };
function aSet(k, v) { const s = aLoad(); s[k] = v; aSave(s) }
const aName = n => String(n || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
async function aSubmit(row) {
  if (ARCADE_API) { const r = await fetch(ARCADE_API + '/scores', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(row) }); if (!r.ok) throw new Error('Could not save the score'); return }
  const s = aLoad(), k = row.game + ':' + row.board; s.scores = s.scores || {}; (s.scores[k] = s.scores[k] || []).push({ name: row.name, score: row.score, ms: row.ms, at: Date.now() });
  s.scores[k] = aRank(s.scores[k]).slice(0, 50); aSave(s);
}
const aRank = rows => rows.slice().sort((a, b) => b.score - a.score || a.ms - b.ms);
async function aTop(game, board) {
  if (ARCADE_API) { try { const r = await fetch(`${ARCADE_API}/scores?game=${encodeURIComponent(game)}&board=${board}`); if (r.ok) return { rows: await r.json(), local: false } } catch { } return { rows: [], local: false, down: true } }
  return { rows: aRank(((aLoad().scores || {})[game + ':' + board]) || []).slice(0, 20), local: true };
}
const aTime = ms => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') };

/* ---------- pages ---------- */
function renderArcade() {
  clearInterval(ARCADE.timer); ARCADE.run = null;
  const id = route().id, g = id && aFind(id), cats = ARCADE_CATS.filter(c => aGames(c.id).length);
  const link = (href, x, on) => `<li><a class="ttab arc-link${x && x.random ? ' rnd' : ''}" href="${href}"${on ? ' aria-current="page"' : ''}><span class="arc-ico sm" aria-hidden="true">${aIco(x && x.icon ? x.icon : x ? aIconOf(x) : 'grid', 16)}</span><span>${esc(x.name)}</span></a></li>`;
  const curCat = g ? g.cat : null, isOpen = c => ARCADE.open && c.id in ARCADE.open ? ARCADE.open[c.id] : (!g || c.id === curCat);
  const scrolled = $('#tside') ? $('#tside').scrollTop : 0;
  $('#app').innerHTML = `<div class="layout" id="tlay"><aside id="tside" class="arc-side" data-label="Arcade menu"><div class="thead"><p class="wordmark"><img src="mambo.png" alt="" decoding="async">Mambo Database</p><button type="button" class="tclose" id="tclose" aria-label="Close games menu">${X_ICON}</button></div>
  <nav class="tnav arc-nav" aria-label="Arcade games"><ul>${link('#/arcade', { name: 'All games', icon: 'grid' }, !g)}</ul>${cats.map(c => { const list = [aFind('random-' + c.id)].concat(aGames(c.id)); return `<details class="arc-grp tone-${c.id}" data-cat="${c.id}"${isOpen(c) ? ' open' : ''}><summary><span class="arc-ico" aria-hidden="true">${aIco(c.icon, 18)}</span><span class="arc-gname">${esc(c.name)}</span><span class="arc-count">${list.length - 1}</span><span class="arc-chev" aria-hidden="true">${aIco('chevron-down', 16)}</span></summary><ul>${list.map(x => link('#/arcade/' + x.id, x, g && g.id === x.id)).join('')}</ul></details>` }).join('')}</nav></aside><div class="tback" id="tback" hidden></div>
  <main id="main" tabindex="-1" class="toolwrap arc"><div class="dbhead"><button type="button" class="tmenu" id="tmenu" aria-haspopup="dialog" aria-expanded="false" aria-controls="tside" aria-label="Open games menu">${MENU_ICON}</button>${g ? `<span class="arc-ico lg tone-${g.cat}" aria-hidden="true">${aIco(aIconOf(g), 28)}</span>` : `<span class="arc-ico lg tone-arcade" aria-hidden="true">${aIco('star', 28)}</span>`}<div><p class="eyebrow">${g ? esc(aCatOf(g.cat).name) : 'Practice'}</p><h1>${g ? esc(g.name) : 'Arcade'}</h1></div></div><div id="arc-body"></div></main></div>`;
  const side = $('#tside'); side.scrollTop = scrolled;
  side.querySelectorAll('details.arc-grp').forEach(d => d.querySelector('summary').addEventListener('click', () => setTimeout(() => { ARCADE.open = ARCADE.open || {}; ARCADE.open[d.dataset.cat] = d.open })));
  $('#tmenu').onclick = openToolMenu; $('#tclose').onclick = $('#tback').onclick = () => closeToolMenu(true);
  side.onclick = e => { const a = e.target.closest('a.ttab'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return; if (a.hasAttribute('aria-current')) { e.preventDefault(); closeToolMenu(true) } else toolPicked = true };
  document.title = (g ? g.name : 'Arcade') + ' · Mambo Database';
  if (g) aGamePage(g); else $('#arc-body').innerHTML = aHome();
  if (toolPicked) { toolPicked = false; if (toolsNarrow.matches) window.scrollTo(0, 0); (toolsNarrow.matches ? $('#tmenu') : $('.ttab[aria-current]', side)).focus({ preventScroll: true }) }
}
function aHome() {
  const total = ARCADE.games.length, cats = ARCADE_CATS.filter(c => aGames(c.id).length);
  const cards = c => [aFind('random-' + c.id)].filter(Boolean).concat(aGames(c.id)).map(g => `<li><a class="arc-card${g.random ? ' rnd' : ''}" href="#/arcade/${g.id}"><span class="arc-ico md" aria-hidden="true">${aIco(aIconOf(g), 22)}</span><b>${esc(g.name)}</b><span class="arc-about">${esc(g.random ? 'Every ' + aCatShort(c).toLowerCase() + ' game in one run, mixed up.' : g.about)}</span><span class="arc-tags">${g.random ? '<span class="arc-tag-chip">Mixed</span>' : ''}${g.diff ? '<span class="arc-tag-chip">3 levels</span>' : ''}<span class="arc-tag-chip">Timed or no timer</span></span></a></li>`).join('');
  return `<div class="arc-hero"><p class="lede">Short games that train your design eye. Play against the clock or take your time, then put your name on the leaderboard.</p><p class="arc-herostats"><span><b>${total}</b> games</span><span><b>${cats.length}</b> categories</span><span><b>2</b> leaderboards each</span></p></div>
  ${cats.map(c => `<section class="arc-cat tone-${c.id}" aria-labelledby="ac-${c.id}"><div class="arc-cathead"><span class="arc-ico lg" aria-hidden="true">${aIco(c.icon, 28)}</span><div><h2 id="ac-${c.id}">${esc(c.name)}</h2><p class="note">${esc(c.about)}</p></div></div><ul class="arc-grid">${cards(c)}</ul></section>`).join('')}`;
}
function aGamePage(g) {
  const st = aSettings(), body = $('#arc-body');
  body.innerHTML = `<p class="lede">${esc(g.about)}</p>
  <div class="arc-panel" id="arc-stage"><section aria-labelledby="ap-how" class="arc-how"><h2 id="ap-how">${aIco('info', 20)} How to play</h2><p>${esc(g.how)}</p></section>
  <form class="arc-set" id="arc-set"><fieldset><legend class="f-t">Mode</legend><div class="arc-modes"><label class="chk arc-mode"><input type="radio" name="mode" value="timed" ${st.mode === 'timed' ? 'checked' : ''}><span class="arc-modeb"><b>${aIco('clock', 18)} Timed</b><span>${A_START_TIME} seconds. Right answers add ${A_BONUS} seconds, wrong ones take away ${A_PENALTY}.</span></span></label><label class="chk arc-mode"><input type="radio" name="mode" value="untimed" ${st.mode === 'untimed' ? 'checked' : ''}><span class="arc-modeb"><b>${aIco('repeat', 18)} No timer</b><span>Unlimited levels. Play as long as you like, then press Finish.</span></span></label></div></fieldset>
  ${g.diff ? `<fieldset><legend class="f-t">Difficulty</legend><div class="seg" role="group" aria-label="Difficulty">${[['Easy', 1], ['Medium', 2], ['Hard', 3]].map(([n, v]) => `<button type="button" aria-pressed="${st.level === v}" data-level="${v}">${n} <span class="x">×${v} points</span></button>`).join('')}</div></fieldset>` : ''}
  <label class="chk"><input type="checkbox" id="arc-show" ${st.show ? 'checked' : ''}> Show the right answer when I get one wrong</label>
  <p><button class="btn solid big arc-play" type="submit">${aIco('play', 20)} Play</button></p></form></div>
  <section class="arc-lb" aria-labelledby="lb-h"><h2 id="lb-h">Leaderboard</h2><div class="seg" role="group" aria-label="Leaderboard"><button type="button" data-board="timed" aria-pressed="${st.mode === 'timed'}">Timed</button><button type="button" data-board="untimed" aria-pressed="${st.mode === 'untimed'}">No timer</button></div><div id="arc-lb"></div></section>`;
  let board = st.mode;
  const paintBoard = () => aBoard(g.id, board, $('#arc-lb'));
  paintBoard();
  $$('.arc-lb [data-board]').forEach(b => b.onclick = () => { board = b.dataset.board; $$('.arc-lb [data-board]').forEach(x => x.setAttribute('aria-pressed', x === b)); paintBoard() });
  $$('#arc-set [data-level]').forEach(b => b.onclick = () => { aSet('level', +b.dataset.level); $$('#arc-set [data-level]').forEach(x => x.setAttribute('aria-pressed', x === b)) });
  $('#arc-show').onchange = e => aSet('show', e.target.checked);
  $$('#arc-set [name=mode]').forEach(r => r.onchange = () => { aSet('mode', r.value); board = r.value; $$('.arc-lb [data-board]').forEach(x => x.setAttribute('aria-pressed', x.dataset.board === board)); paintBoard() });
  $('#arc-set').onsubmit = e => { e.preventDefault(); aPlay(g) };
}
async function aBoard(game, board, host) {
  host.innerHTML = '<p class="note">Loading scores…</p>';
  const { rows, local, down } = await aTop(game, board);
  if (!host.isConnected) return;
  host.innerHTML = down ? '<p class="note">The leaderboard cannot be reached right now.</p>' : !rows.length ? '<p class="note">No scores yet. Be the first.</p>'
    : `<table class="arc-tbl"><caption class="sr">Top scores, ${board}</caption><thead><tr><th scope="col">#</th><th scope="col">Name</th><th scope="col">Score</th><th scope="col">${board === 'timed' ? 'Levels' : 'Time'}</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.name)}</td><td>${r.score.toLocaleString()}</td><td>${board === 'timed' ? (r.rounds ?? '') : aTime(r.ms)}</td></tr>`).join('')}</tbody></table>`;
  if (local && rows.length) host.insertAdjacentHTML('beforeend', '<p class="note">These scores are saved on this device only.</p>');
}

/* ---------- playing ---------- */
function aPlay(g) {
  const st = aSettings(), timed = st.mode === 'timed';
  const pool = g.random ? aGames(g.cat) : [g];
  const R = { g, timed, level: g.diff ? st.level : 1, show: st.show, score: 0, right: 0, wrong: 0, n: 0, streak: 0, left: A_START_TIME * 1000, t0: Date.now(), paused: false, over: false, pool, last: 0 };
  ARCADE.run = R;
  const stage = $('#arc-stage'); $('.arc-lb').hidden = true;
  stage.innerHTML = `<div class="arc-hud"><p class="arc-stat"><span class="f-t">${aIco('award', 14)} Score</span><b id="a-score">0</b></p><p class="arc-stat"><span class="f-t">${aIco(timed ? 'clock' : 'repeat', 14)} ${timed ? 'Time' : 'Level'}</span><b id="a-time" ${timed ? 'role="timer"' : ''}>${timed ? aTime(R.left) : '1'}</b></p><p class="arc-stat"><span class="f-t">${aIco('zap', 14)} Streak</span><b id="a-streak">0</b></p><div class="arc-ctl">${timed ? `<button class="btn" type="button" id="a-hide" aria-pressed="false">${aIco('eye-off', 16)}<span>Hide timer</span></button>` : `<button class="btn solid" type="button" id="a-finish">${aIco('check', 16)}<span>Finish and save score</span></button>`}<button class="btn" type="button" id="a-quit">${aIco('close', 16)}<span>Quit without saving</span></button></div></div><p class="sr" id="a-live" aria-live="polite"></p><div id="a-round"></div>`;
  $('#a-quit').onclick = () => { clearInterval(ARCADE.timer); ARCADE.run = null; aGamePage(g) };
  if (timed) $('#a-hide').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.innerHTML = aIco(on ? 'eye' : 'eye-off', 16) + '<span>' + (on ? 'Show timer' : 'Hide timer') + '</span>'; R.hide = on; aTick(R) };
  else $('#a-finish').onclick = () => aEnd(R);
  if (timed) { R.last = Date.now(); ARCADE.timer = setInterval(() => { if (R.paused || R.over) { R.last = Date.now(); return } const now = Date.now(); R.left -= now - R.last; R.last = now; if (R.left <= 0) { R.left = 0; aTick(R); aEnd(R) } else aTick(R) }, 200) }
  aNext(R);
}
function aTick(R) { const t = $('#a-time'); if (t && R.timed) t.textContent = R.hide ? 'Hidden' : aTime(Math.max(0, R.left)); const s = $('#a-score'); if (s) s.textContent = R.score.toLocaleString(); const k = $('#a-streak'); if (k) k.textContent = R.streak }
/* Every level is new until the game has shown all of them; then the list starts over. Rounds carry a key that names what they show. */
function aDeal(game, level) {
  const s = aLoad(); s.seen = s.seen || {}; let seen = new Set(s.seen[game.id] || []), round;
  for (let i = 0; i < 150; i++) { round = game.make(level); if (!round.key || !seen.has(round.key)) break; if (i === 149) seen = new Set() }
  if (round.key) { seen.add(round.key); s.seen[game.id] = [...seen].slice(-4000); aSave(s) }
  return round;
}
function aNext(R) {
  if (R.over) return;
  const game = aPick(R.pool), round = aDeal(game, R.level), host = $('#a-round'); R.n++; R.cur = game;
  if (!R.timed) $('#a-time').textContent = R.n;
  host.innerHTML = '';
  round.build(host, res => { if (R.over || R.answered === round) return; R.answered = round; aAnswer(R, game, res, host) });
}
function aAnswer(R, game, res, host) {
  const mult = game.diff ? R.level : 1, base = (game.points || 100) * mult;
  if (res.ok) { R.right++; R.streak++; R.score += base + Math.min(50, (R.streak - 1) * 10); if (R.timed) R.left += A_BONUS * 1000 }
  else { R.wrong++; R.streak = 0; if (R.timed) R.left -= A_PENALTY * 1000 }
  aTick(R); $('#a-live').textContent = res.ok ? 'Correct.' : 'Not quite.';
  host.querySelectorAll('button,input,select,textarea').forEach(b => { b.disabled = true });
  if (R.timed && R.left <= 0) { R.left = 0; return aEnd(R) }
  if (res.ok || !R.show) { const f = document.createElement('p'); f.className = 'arc-fb ' + (res.ok ? 'ok' : 'no'); f.innerHTML = aIco(res.ok ? 'check' : 'close', 20) + ' ' + (res.ok ? 'Correct!' : 'Not quite.'); host.appendChild(f); R.paused = true; setTimeout(() => { R.paused = false; R.last = Date.now(); aNext(R) }, res.ok ? 600 : 900); return }
  R.paused = true;
  const box = document.createElement('div'); box.className = 'arc-reveal'; box.innerHTML = `<h3>${aIco('close', 20)} Not quite</h3><div>${res.explain || ''}</div><p><button class="btn solid" type="button" id="a-next">Next</button></p>`; host.appendChild(box);
  const nb = $('#a-next'); nb.focus(); nb.onclick = () => { R.paused = false; R.last = Date.now(); aNext(R) };
}
function aEnd(R) {
  if (R.over) return; R.over = true; clearInterval(ARCADE.timer);
  const ms = Date.now() - R.t0, board = R.timed ? 'timed' : 'untimed', acc = R.right + R.wrong ? Math.round(100 * R.right / (R.right + R.wrong)) : 0, st = aSettings();
  $('#arc-stage').innerHTML = `<section aria-labelledby="ar-h"><span class="arc-ico lg tone-${R.g.cat}" aria-hidden="true">${aIco('award', 28)}</span><h2 id="ar-h" tabindex="-1">${R.timed ? "Time's up" : 'Finished'}</h2><p class="arc-big">${R.score.toLocaleString()} <span>points</span></p><p>${R.right} right, ${R.wrong} wrong (${acc}%). ${aTime(ms)} played, ${R.right + R.wrong} levels.</p>
  <form id="arc-name" class="arc-name"><label class="f"><span class="f-t">Your name for the leaderboard (any name, up to 20 characters)</span><input type="text" id="arc-nm" maxlength="20" autocomplete="nickname" value="${esc(st.name)}" required></label><p id="arc-err" class="ct-err" role="alert"></p><p class="arc-acts"><button class="btn solid" type="submit">Add my score</button><button class="btn" type="button" id="ar-again">Play again</button><a class="btn" href="#/arcade">Other games</a></p></form></section>`;
  $('#ar-h').focus();
  $('#ar-again').onclick = () => aPlay(R.g);
  $('#arc-name').onsubmit = async e => {
    e.preventDefault(); const name = aName($('#arc-nm').value); if (!name) { $('#arc-err').textContent = 'Type a name first.'; return }
    const b = e.target.querySelector('[type=submit]'); b.disabled = true; $('#arc-err').textContent = '';
    try { await aSubmit({ game: R.g.id, board, name, score: R.score, ms, rounds: R.right + R.wrong }); aSet('name', name); aGamePage(R.g); $('.arc-lb').scrollIntoView({ block: 'start' }); toast('Score added') } catch (x) { b.disabled = false; $('#arc-err').textContent = x.message }
  };
}

/* ---------- shared pieces for games ---------- */
/* ============ GAME: Contrast Guesser ============ */
aDef({
  id: 'contrast-guesser', cat: 'know', name: 'Contrast Guesser', about: 'Guess how much contrast a text color has against its background.',
  how: 'You see text on a background. Pick the range its contrast ratio falls in. 3:1 is the minimum for large text and icons, 4.5:1 for normal text, 7:1 is the stricter AAA level.',
  make() {
    const bands = [['Below 3:1', 1, 3], ['3:1 to 4.5:1', 3, 4.5], ['4.5:1 to 7:1', 4.5, 7], ['7:1 or more', 7, 21]];
    let fg, bg, r;
    for (let i = 0; i < 400; i++) {
      const hue = aInt(0, 359), dark = Math.random() < .5, c = (l, s) => aHex(aHsl(hue + aInt(-30, 30), s, l));
      bg = dark ? c(aInt(8, 30), aInt(10, 60)) : c(aInt(88, 98), aInt(10, 60)); fg = c(aInt(8, 95), aInt(20, 80)); r = ratio(fg, bg);
      if (bands.every(b => Math.abs(r - b[1]) > .35 || b[1] === 1) && r < 15) break;
    }
    const key = fg + bg, ans = bands.findIndex(b => r >= b[1] && r < b[2]);
    return {
      key,
      build(host, done) {
        host.innerHTML = `<div class="arc-sample" style="background:${bg};color:${fg}"><b>The quick brown fox</b><span>jumps over the lazy dog. Contrast depends on the two colors together.</span></div><p class="arc-q">What is the contrast ratio?</p><div class="arc-opts">${bands.map((b, i) => `<button class="btn" type="button" data-i="${i}">${b[0]}</button>`).join('')}</div>`;
        host.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i; done({ ok: i === ans, explain: `<p>It is <b>${r.toFixed(2)}:1</b> (${fg} on ${bg}), in the range <b>${bands[ans][0]}</b>. ${r >= 4.5 ? 'That passes AA for normal text.' : r >= 3 ? 'That only passes for large text and UI parts.' : 'That fails AA.'}</p>` }) });
      }
    };
  }
});
function aHsl(h, s, l) { h = ((h % 360) + 360) % 360; s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return [255 * f(0), 255 * f(8), 255 * f(4)] }

/* ============ GAME: Hex Hunter ============ */
aDef({
  id: 'hex-hunter', cat: 'know', name: 'Hex Hunter', about: 'Find the swatch that matches a hex code.', diff: true,
  how: 'You get a hex code and four swatches. Pick the swatch that is that color. On harder levels the wrong swatches are closer.',
  make(level) {
    const spread = [70, 38, 18][level - 1], base = [aInt(30, 225), aInt(30, 225), aInt(30, 225)], target = aHex(base), seen = new Set([target]), list = [target];
    while (list.length < 4) { const h = aHex(base.map(v => v + (Math.random() < .5 ? -1 : 1) * aInt(Math.round(spread * .6), spread))); if (!seen.has(h)) { seen.add(h); list.push(h) } }
    const opts = aShuffle(list);
    return {
      key: target + level,
      build(host, done) {
        host.innerHTML = `<p class="arc-q">Which swatch is <b class="mono">${target}</b>?</p><div class="arc-opts sw">${opts.map((h, i) => `<button type="button" class="arc-sw" data-h="${h}" style="background:${h}" aria-label="Swatch ${i + 1}"></button>`).join('')}</div>`;
        host.querySelectorAll('[data-h]').forEach(b => b.onclick = () => done({ ok: b.dataset.h === target, explain: `<p>It was swatch ${opts.indexOf(target) + 1}, <b class="mono">${target}</b>. The one you picked was <b class="mono">${b.dataset.h}</b>.</p><div class="arc-opts sw">${opts.map(h => `<span class="arc-sw show" style="background:${h}"><span class="mono">${h}</span></span>`).join('')}</div>` }));
      }
    };
  }
});

/* ============ GAME: Odd Icon Out ============ */
const A_STROKE_SETS = ['Lucide', 'Feather', 'Tabler Icons', 'Iconoir'];
function aStrokeChange(svg, to) { return svg.replace(/stroke-width="[\d.]+"/g, `stroke-width="${to}"`) }
aDef({
  id: 'odd-icon-out', cat: 'craft', name: 'Odd Icon Out', about: 'Four icons, one does not belong. Spot it.', diff: true,
  how: 'Three of the icons share a style and one is different. Click the odd one. Easy: filled next to outline. Medium: a clearly thicker or thinner line. Hard: a small difference in line weight.',
  make(level) {
    const icons = DATA.filter(e => e.type === 'icon');
    if (level === 1) {
      const reg = icons.filter(e => e.set === 'Phosphor Icons'), fil = new Map(icons.filter(e => e.set === 'Phosphor Icons (Filled)').map(e => [e.name, e]));
      const both = aShuffle(reg.filter(e => fil.has(e.name))), pick = both.slice(0, 4), odd = aInt(0, 3);
      const items = pick.map((e, i) => i === odd ? { svg: fil.get(e.name).svg, name: e.name } : { svg: e.svg, name: e.name });
      return aIconRound(items, odd, 'one is filled and the other three are outline icons');
    }
    const set = aPick(A_STROKE_SETS), pool = aShuffle(icons.filter(e => e.set === set && /stroke-width="[\d.]+"/.test(e.svg))), pick = pool.slice(0, 4), odd = aInt(0, 3);
    const w = +(pick[0].svg.match(/stroke-width="([\d.]+)"/) || [0, 2])[1], to = level === 2 ? (Math.random() < .5 ? w * .5 : w * 1.75) : (Math.random() < .5 ? w - .5 : w + .5);
    const items = pick.map((e, i) => ({ svg: i === odd ? aStrokeChange(e.svg, to) : e.svg, name: e.name }));
    return aIconRound(items, odd, `the line weight was changed to ${to} on one icon while the others use ${w}`);
  }
});
function aIconRound(items, odd, why) {
  return {
    key: items.map(i => i.name).join('|') + odd,
    build(host, done) {
      host.innerHTML = `<p class="arc-q">Which icon is the odd one out?</p><div class="arc-opts ico">${items.map((it, i) => `<button type="button" class="arc-ic" data-i="${i}" aria-label="Icon ${i + 1}"><span aria-hidden="true">${it.svg.replace('<svg ', '<svg width="56" height="56" ')}</span></button>`).join('')}</div>`;
      host.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i; b.classList.add(i === odd ? 'right' : 'wrong'); host.querySelector(`[data-i="${odd}"]`).classList.add('right'); done({ ok: i === odd, explain: `<p>Icon ${odd + 1} was the odd one: ${why}.</p>` }) });
    }
  };
}

