/* ===== Arcade: short games that train a designer's eye. Single player. Scores go to a leaderboard per game and mode. ===== */

/* After the Cloudflare Worker is set up, put its address here (no trailing slash). While it is empty, scores stay on this device. */
const ARCADE_API = '';

const ARCADE_CATS = [
  { id: 'taste', name: 'Taste Games', about: 'Decide what looks better, cleaner and fits the job.' },
  { id: 'craft', name: 'Craft Games', about: 'Sharpen the eye for details, icons and layout.' },
  { id: 'know', name: 'Design Know-How', about: 'Quick-fire rounds on color, type and the language of design.' },
];
const ARCADE = { games: [], timer: null, run: null };
const A_START_TIME = 60, A_BONUS = 3, A_PENALTY = 5, A_ROUNDS = 12;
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
  const link = (href, name, on) => `<li><a class="ttab" href="${href}"${on ? ' aria-current="page"' : ''}><span>${esc(name)}</span></a></li>`;
  const scrolled = $('#tside') ? $('#tside').scrollTop : 0;
  $('#app').innerHTML = `<div class="layout" id="tlay"><aside id="tside" data-label="Arcade menu"><div class="thead"><p class="wordmark"><img src="mambo.png" alt="" decoding="async">Mambo Database</p><button type="button" class="tclose" id="tclose" aria-label="Close games menu">${X_ICON}</button></div>
  <nav class="tnav" aria-label="Arcade games"><ul>${link('#/arcade', 'All games', !g)}</ul>${cats.map(c => `<p class="eyebrow" id="ag-${c.id}">${esc(c.name)}</p><ul aria-labelledby="ag-${c.id}">${[aFind('random-' + c.id)].concat(aGames(c.id)).map(x => link('#/arcade/' + x.id, x.name, g && g.id === x.id)).join('')}</ul>`).join('')}</nav></aside><div class="tback" id="tback" hidden></div>
  <main id="main" tabindex="-1" class="toolwrap arc"><div class="dbhead"><button type="button" class="tmenu" id="tmenu" aria-haspopup="dialog" aria-expanded="false" aria-controls="tside" aria-label="Open games menu">${MENU_ICON}</button><div><p class="eyebrow">${g ? esc(aCatOf(g.cat).name) : 'Practice'}</p><h1>${g ? esc(g.name) : 'Arcade'}</h1></div></div><div id="arc-body"></div></main></div>`;
  const side = $('#tside'); side.scrollTop = scrolled;
  $('#tmenu').onclick = openToolMenu; $('#tclose').onclick = $('#tback').onclick = () => closeToolMenu(true);
  side.onclick = e => { const a = e.target.closest('a.ttab'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return; if (a.hasAttribute('aria-current')) { e.preventDefault(); closeToolMenu(true) } else toolPicked = true };
  document.title = (g ? g.name : 'Arcade') + ' · Mambo Database';
  if (g) aGamePage(g); else $('#arc-body').innerHTML = aHome();
  if (toolPicked) { toolPicked = false; if (toolsNarrow.matches) window.scrollTo(0, 0); (toolsNarrow.matches ? $('#tmenu') : $('.ttab[aria-current]', side)).focus({ preventScroll: true }) }
}
function aHome() {
  const cards = c => [aFind('random-' + c.id)].filter(Boolean).concat(aGames(c.id)).map((g, i) => `<li><a class="arc-card${g.random ? ' rnd' : ''}" href="#/arcade/${g.id}"><span class="eyebrow">${g.random ? 'Every game in the category' : esc(c.name)}</span><b>${esc(g.name)}</b><span>${esc(g.about)}</span></a></li>`).join('');
  return `<p class="lede">Short games that train your design eye. Play against the clock or take your time, then put your name on the leaderboard.</p>
  ${ARCADE_CATS.filter(c => aGames(c.id).length).map(c => `<section class="arc-cat" aria-labelledby="ac-${c.id}"><h2 id="ac-${c.id}">${esc(c.name)}</h2><p class="note">${esc(c.about)}</p><ul class="arc-grid">${cards(c)}</ul></section>`).join('')}`;
}
function aGamePage(g) {
  const st = aSettings(), body = $('#arc-body');
  body.innerHTML = `<p class="lede">${esc(g.about)}</p>
  <div class="arc-panel" id="arc-stage"><section aria-labelledby="ap-how"><h2 id="ap-how">How to play</h2><p>${esc(g.how)}</p></section>
  <form class="arc-set" id="arc-set"><fieldset><legend class="f-t">Mode</legend><label class="chk"><input type="radio" name="mode" value="timed" ${st.mode === 'timed' ? 'checked' : ''}> Timed: ${A_START_TIME} seconds. Right answers add ${A_BONUS} seconds, wrong ones take away ${A_PENALTY}.</label><label class="chk"><input type="radio" name="mode" value="untimed" ${st.mode === 'untimed' ? 'checked' : ''}> Untimed: ${A_ROUNDS} rounds, no clock.</label></fieldset>
  ${g.diff ? `<fieldset><legend class="f-t">Difficulty</legend><div class="seg" role="group" aria-label="Difficulty">${[['Easy', 1], ['Medium', 2], ['Hard', 3]].map(([n, v]) => `<button type="button" aria-pressed="${st.level === v}" data-level="${v}">${n} <span class="x">×${v} points</span></button>`).join('')}</div></fieldset>` : ''}
  <label class="chk"><input type="checkbox" id="arc-show" ${st.show ? 'checked' : ''}> Show the right answer when I get one wrong</label>
  <p><button class="btn solid big" type="submit">Play</button></p></form></div>
  <section class="arc-lb" aria-labelledby="lb-h"><h2 id="lb-h">Leaderboard</h2><div class="seg" role="group" aria-label="Leaderboard"><button type="button" data-board="timed" aria-pressed="${st.mode === 'timed'}">Timed</button><button type="button" data-board="untimed" aria-pressed="${st.mode === 'untimed'}">Untimed</button></div><div id="arc-lb"></div></section>`;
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
    : `<table class="arc-tbl"><caption class="sr">Top scores, ${board}</caption><thead><tr><th scope="col">#</th><th scope="col">Name</th><th scope="col">Score</th><th scope="col">${board === 'timed' ? 'Rounds' : 'Time'}</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.name)}</td><td>${r.score.toLocaleString()}</td><td>${board === 'timed' ? (r.rounds ?? '') : aTime(r.ms)}</td></tr>`).join('')}</tbody></table>`;
  if (local && rows.length) host.insertAdjacentHTML('beforeend', '<p class="note">These scores are saved on this device only.</p>');
}

/* ---------- playing ---------- */
function aPlay(g) {
  const st = aSettings(), timed = st.mode === 'timed';
  const pool = g.random ? aGames(g.cat) : [g];
  const R = { g, timed, level: g.diff ? st.level : 1, show: st.show, score: 0, right: 0, wrong: 0, n: 0, streak: 0, left: A_START_TIME * 1000, t0: Date.now(), paused: false, over: false, pool, last: 0 };
  ARCADE.run = R;
  const stage = $('#arc-stage'); $('.arc-lb').hidden = true;
  stage.innerHTML = `<div class="arc-hud"><p class="arc-stat"><span class="f-t">Score</span><b id="a-score">0</b></p><p class="arc-stat"><span class="f-t">${timed ? 'Time' : 'Round'}</span><b id="a-time" ${timed ? 'role="timer"' : ''}>${timed ? aTime(R.left) : '1 of ' + A_ROUNDS}</b></p><p class="arc-stat"><span class="f-t">Streak</span><b id="a-streak">0</b></p><button class="btn sm" type="button" id="a-quit">Quit</button></div><p class="sr" id="a-live" aria-live="polite"></p><div id="a-round"></div>`;
  $('#a-quit').onclick = () => { clearInterval(ARCADE.timer); ARCADE.run = null; aGamePage(g) };
  if (timed) { R.last = Date.now(); ARCADE.timer = setInterval(() => { if (R.paused || R.over) { R.last = Date.now(); return } const now = Date.now(); R.left -= now - R.last; R.last = now; if (R.left <= 0) { R.left = 0; aTick(R); aEnd(R) } else aTick(R) }, 200) }
  aNext(R);
}
function aTick(R) { const t = $('#a-time'); if (t && R.timed) t.textContent = aTime(Math.max(0, R.left)); const s = $('#a-score'); if (s) s.textContent = R.score.toLocaleString(); const k = $('#a-streak'); if (k) k.textContent = R.streak }
function aNext(R) {
  if (R.over) return;
  if (!R.timed && R.n >= A_ROUNDS) return aEnd(R);
  const game = aPick(R.pool), round = game.make(R.level), host = $('#a-round'); R.n++; R.cur = game;
  if (!R.timed) $('#a-time').textContent = R.n + ' of ' + A_ROUNDS;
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
  if (res.ok || !R.show) { const f = document.createElement('p'); f.className = 'arc-fb ' + (res.ok ? 'ok' : 'no'); f.textContent = res.ok ? 'Correct!' : 'Not quite.'; host.appendChild(f); R.paused = true; setTimeout(() => { R.paused = false; R.last = Date.now(); aNext(R) }, res.ok ? 600 : 900); return }
  R.paused = true;
  const box = document.createElement('div'); box.className = 'arc-reveal'; box.innerHTML = `<h3>Not quite</h3><div>${res.explain || ''}</div><p><button class="btn solid" type="button" id="a-next">Next</button></p>`; host.appendChild(box);
  const nb = $('#a-next'); nb.focus(); nb.onclick = () => { R.paused = false; R.last = Date.now(); aNext(R) };
}
function aEnd(R) {
  if (R.over) return; R.over = true; clearInterval(ARCADE.timer);
  const ms = Date.now() - R.t0, board = R.timed ? 'timed' : 'untimed', acc = R.right + R.wrong ? Math.round(100 * R.right / (R.right + R.wrong)) : 0, st = aSettings();
  $('#arc-stage').innerHTML = `<section aria-labelledby="ar-h"><h2 id="ar-h" tabindex="-1">${R.timed ? "Time's up" : 'All done'}</h2><p class="arc-big">${R.score.toLocaleString()} <span>points</span></p><p>${R.right} right, ${R.wrong} wrong (${acc}%). ${aTime(ms)} played.</p>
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
    const ans = bands.findIndex(b => r >= b[1] && r < b[2]);
    return {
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
    build(host, done) {
      host.innerHTML = `<p class="arc-q">Which icon is the odd one out?</p><div class="arc-opts ico">${items.map((it, i) => `<button type="button" class="arc-ic" data-i="${i}" aria-label="Icon ${i + 1}"><span aria-hidden="true">${it.svg.replace('<svg ', '<svg width="56" height="56" ')}</span></button>`).join('')}</div>`;
      host.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i; b.classList.add(i === odd ? 'right' : 'wrong'); host.querySelector(`[data-i="${odd}"]`).classList.add('right'); done({ ok: i === odd, explain: `<p>Icon ${odd + 1} was the odd one: ${why}.</p>` }) });
    }
  };
}

/* ============ GAME: Which is Better? ============ */
const A_FLAWS = [
  { id: 'contrast', brief: ['A banking app for people over 65, on a phone', 'A medication reminder, read in bright sunlight'], bad: { sub: '#B3B3B3' }, why: 'The grey supporting text is only about 2:1 against white. Older eyes and bright light need at least 4.5:1, and the better version uses a darker grey.' },
  { id: 'space', brief: ['A calm settings screen on a tablet', 'A product card in a shopping app'], bad: { pad: 8, gap: 4 }, why: 'The cramped version packs everything into 8px of padding. Generous padding on the 4-point scale (24px here) gives each part room and makes it feel cleaner.' },
  { id: 'radius', brief: ['A friendly onboarding screen', 'A tidy dashboard card'], bad: { btnR: 2, r: 28 }, why: 'The corners do not agree: a 28px card with a 2px button. Matching radii (12px card, 8px button) look like one system.' },
  { id: 'weights', brief: ['A news article preview', 'A clean notification'], bad: { weights: true }, why: 'The messy version uses four font weights and four sizes in a small space. Two weights and a clear size step make the hierarchy easy to read.' },
  { id: 'align', brief: ['A professional invoice summary', 'A neat account overview'], bad: { dx: 6 }, why: 'The title sits 6px off the left edge of everything else. Aligned edges look intentional; near-misses look like mistakes.' },
  { id: 'target', brief: ['A checkout button on a phone, used one-handed', 'A delivery app on a bumpy bus ride'], bad: { btnH: 28 }, why: 'The button is 28px tall. Touch targets should be at least 44px, and the better version uses 48px.' },
];
function aCard(p) {
  const w = p.weights ? [800, 300, 600] : [700, 400, 700], sz = p.weights ? [26, 11, 17] : [20, 14, 16];
  return `<div class="arc-card-ui" style="padding:${p.pad}px;border-radius:${p.r}px"><div style="margin-left:${p.dx}px;font:${w[0]} ${sz[0]}px/1.2 Inter,system-ui,sans-serif;color:#0a0a0a">Weekly summary</div><div style="margin-top:${p.gap}px;font:${w[1]} ${sz[1]}px/1.4 Inter,system-ui,sans-serif;color:${p.sub}">You spent less than last week. Keep it up.</div><div style="margin-top:${p.gap * 2}px;font:${w[2]} ${sz[2]}px Inter,system-ui,sans-serif;color:#0a0a0a">$214.50</div><div class="arc-btn-ui" style="margin-top:${p.gap * 2}px;height:${p.btnH}px;border-radius:${p.btnR}px;font-size:${p.weights ? 12 : 14}px">View details</div></div>`;
}
aDef({
  id: 'which-is-better', cat: 'taste', name: 'Which is Better?', about: 'Two designs, one brief. Pick the one that does the job better.',
  how: 'Read the brief, then choose the design that suits it best. Look at contrast, spacing, alignment, consistency and touch targets. Some rounds are a matter of craft and some of who it is for.',
  make() {
    const f = aPick(A_FLAWS), good = { pad: 24, gap: 8, r: 12, btnR: 8, btnH: 48, dx: 0, sub: '#525252' }, bad = { ...good, ...f.bad }, flip = Math.random() < .5, pair = flip ? [bad, good] : [good, bad], ans = flip ? 1 : 0;
    return {
      build(host, done) {
        host.innerHTML = `<p class="arc-q">${esc(aPick(f.brief))}. Which design is better?</p><div class="arc-pair">${pair.map((p, i) => `<button type="button" class="arc-pick" data-i="${i}" aria-label="Design ${'AB'[i]}"><span class="arc-tag" aria-hidden="true">${'AB'[i]}</span>${aCard(p)}</button>`).join('')}</div>`;
        host.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i; done({ ok: i === ans, explain: `<p>Design ${'AB'[ans]} is better. ${f.why}</p>` }) });
      }
    };
  }
});
