/* ===== Arcade: short games that train a designer's eye. Single player. Scores go to a leaderboard per game and mode. ===== */

/* After the Cloudflare Worker is set up, put its address here (no trailing slash). While it is empty, scores stay on this device. */
const ARCADE_API = 'https://mambo-arcade.ericforall247.workers.dev';

const ARCADE_CATS = [
  { id: 'taste', icon: 'heart', name: 'Taste Game', guides: ['spacing-and-grids', 'typefaces-and-pairing', 'color-formats'], about: 'Decide what looks better, cleaner and fits the job.' },
  { id: 'access', icon: 'users', name: 'Accessibility Game', guides: ['accessibility-basics', 'contrast-and-wcag', 'color-blindness', 'dark-patterns', 'component-states'], about: 'Design for everyone: contrast, keyboards, touch, honest screens and details that hold up.' },
  { id: 'know', icon: 'book', name: 'Know-How Game', guides: ['ux-laws', 'component-states', 'hex-colors-explained', 'color-formats', 'typefaces-and-pairing'], about: 'Know the language: color, type, laws, patterns and the states every component needs.' },
];
const ARCADE = { games: [], runs: {}, view: null };
const A_START_TIME = 120, A_BONUS = 3;
const aBonus = g => g.time || A_BONUS, aPenalty = g => Math.max(3, Math.ceil(aBonus(g) * .7));
const aPick = (arr, r = Math.random) => arr[Math.floor(r() * arr.length)];
const aShuffle = (arr, r = Math.random) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a };
const aInt = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
const aHex = ([r, g, b]) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
const aGames = cat => ARCADE.games.filter(g => g.cat === cat);
/* A game is { id, cat, name, about, how, diff?, make(level) -> { build(host, done) } }. done({ ok, explain }) says how the round went. */
const aDef = g => ARCADE.games.push(g);
const aCatOf = id => ARCADE_CATS.find(c => c.id === id);
/* A category game mixes every round type in its category. aMini finds one round type by id. */
const aMini = id => ARCADE.games.find(g => g.id === id);

/* ---------- sources: only pages that were opened and read while writing the explanations ---------- */
const A_SRC = {
  'wcag-141': ['WCAG 2.2: Use of Color (1.4.1)', 'https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html'],
  'wcag-143': ['WCAG 2.2: Contrast (Minimum) (1.4.3)', 'https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html'],
  'wcag-144': ['WCAG 2.1: Resize Text (1.4.4)', 'https://www.w3.org/WAI/WCAG21/Understanding/resize-text'],
  'wcag-1411': ['WCAG 2.2: Non-text Contrast (1.4.11)', 'https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast'],
  'wcag-222': ['WCAG 2.2: Pause, Stop, Hide (2.2.2)', 'https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide'],
  'wcag-244': ['WCAG 2.1: Link Purpose (In Context) (2.4.4)', 'https://www.w3.org/WAI/WCAG21/Understanding/link-purpose-in-context'],
  'wcag-247': ['WCAG 2.2: Focus Visible (2.4.7)', 'https://www.w3.org/WAI/WCAG22/Understanding/focus-visible'],
  'wcag-255': ['WCAG 2.2: Target Size (Enhanced) (2.5.5)', 'https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced'],
  'wcag-258': ['WCAG 2.2: Target Size (Minimum) (2.5.8)', 'https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum'],
  'wcag-332': ['WCAG 2.1: Labels or Instructions (3.3.2)', 'https://www.w3.org/WAI/WCAG21/Understanding/labels-or-instructions'],
  'wcag-412': ['WCAG 2.1: Name, Role, Value (4.1.2)', 'https://www.w3.org/WAI/WCAG21/Understanding/name-role-value'],
  'wai-alt': ['W3C WAI: An alt decision tree', 'https://www.w3.org/WAI/tutorials/images/decision-tree/'],
  'wai-forms': ['W3C WAI: Form instructions', 'https://www.w3.org/WAI/tutorials/forms/instructions'],
  'wai-headings': ['W3C WAI: Headings', 'https://www.w3.org/WAI/tutorials/page-structure/headings/'],
  'wai-tables': ['W3C WAI: Tables tutorial', 'https://www.w3.org/WAI/tutorials/tables/'],
  'apg-accordion': ['WAI-ARIA Authoring Practices: Accordion', 'https://www.w3.org/WAI/ARIA/apg/patterns/accordion/'],
  'apg-dialog': ['WAI-ARIA Authoring Practices: Modal dialog', 'https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/'],
  'apg-menu-button': ['WAI-ARIA Authoring Practices: Menu button', 'https://www.w3.org/WAI/ARIA/apg/patterns/menu-button/'],
  'apg-radio': ['WAI-ARIA Authoring Practices: Radio group', 'https://www.w3.org/WAI/ARIA/apg/patterns/radio/'],
  'apg-slider': ['WAI-ARIA Authoring Practices: Slider', 'https://www.w3.org/WAI/ARIA/apg/patterns/slider/'],
  'apg-tabs': ['WAI-ARIA Authoring Practices: Tabs', 'https://www.w3.org/WAI/ARIA/apg/patterns/tabs/'],
  'nih-cvd': ['MedlinePlus (NIH): Color vision deficiency', 'https://medlineplus.gov/genetics/condition/color-vision-deficiency'],
  'ftc-dark': ['US FTC: Report on dark patterns', 'https://www.ftc.gov/news-events/news/press-releases/2022/09/ftc-report-shows-rise-sophisticated-dark-patterns-designed-trick-trap-consumers'],
  'edpb-dark': ['EDPB: Guidelines 03/2022 on deceptive design patterns', 'https://www.edpb.europa.eu/our-work-tools/our-documents/guidelines/guidelines-032022-deceptive-design-patterns-social-media_en'],
  'gov-accordion': ['GOV.UK Design System: Accordion', 'https://design-system.service.gov.uk/components/accordion'],
  'gov-breadcrumbs': ['GOV.UK Design System: Breadcrumbs', 'https://design-system.service.gov.uk/components/breadcrumbs/'],
  'gov-pagination': ['GOV.UK Design System: Pagination', 'https://design-system.service.gov.uk/components/pagination'],
  'gov-banner': ['GOV.UK Design System: Notification banner', 'https://design-system.service.gov.uk/components/notification-banner'],
  'gov-tabs': ['GOV.UK Design System: Tabs', 'https://design-system.service.gov.uk/components/tabs'],
  'uswds-step': ['USWDS: Step indicator', 'https://designsystem.digital.gov/components/step-indicator/'],
};
/* aSrc(['wcag-143', ...]) returns a short "Sources" line with links, or an empty string */
const aSrc = ids => { const l = [...new Set([].concat(ids || []))].filter(i => A_SRC[i]); return l.length ? `<span class="note arc-srcs">Sources: ${l.map(i => `<a href="${A_SRC[i][1]}" target="_blank" rel="noopener noreferrer">${esc(A_SRC[i][0])}<span class="sr"> (opens in a new tab)</span></a>`).join(' · ')}</span>` : '' };
const aFind = id => { const c = aCatOf(id); if (!c || !aGames(c.id).length) return null; const minis = aGames(c.id), times = minis.map(aBonus); return { id: c.id, cat: c.id, name: c.name, about: c.about, icon: c.icon, minis, guides: c.guides || [], diff: true, tmin: Math.min(...times), tmax: Math.max(...times) } };

/* ---------- saving: settings and scores ---------- */
function aLoad() { try { return JSON.parse(localStorage.getItem('mambo-arcade-v1')) || {} } catch { return {} } }
function aSave(o) { try { localStorage.setItem('mambo-arcade-v1', JSON.stringify(o)) } catch { } }
const aSettings = () => { const s = aLoad(); return { show: s.show !== false, sound: s.sound !== false, name: s.name || '', mode: s.mode || 'timed', level: s.level || 1 } };
function aSet(k, v) { const s = aLoad(); s[k] = v; aSave(s) }
/* Scoreboards were cleared once (version 2): old scores saved on this device are dropped. */
(() => { const s = aLoad(); if (s.boardV !== 2) { delete s.scores; s.boardV = 2; aSave(s) } })();
/* A random id kept on this device. The leaderboard uses it so a name can only be updated from the device that first used it. */
function aDevice() { const s = aLoad(); if (!s.device) { s.device = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'd' + Date.now().toString(16) + Math.random().toString(16).slice(2, 12); aSave(s) } return s.device }
const aName = n => String(n || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 20);
async function aSubmit(row) {
  if (ARCADE_API) {
    const r = await fetch(ARCADE_API + '/scores', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...row, device: aDevice() }) });
    let j = {}; try { j = await r.json() } catch { }
    if (!r.ok) throw new Error(j.error || 'Could not save the score');
    return j;
  }
  /* on this device only: one row per name, and only the highest score is kept */
  const s = aLoad(), k = row.game + ':' + row.board; s.scores = s.scores || {}; const list = s.scores[k] = s.scores[k] || [], key = row.name.toLowerCase(), old = list.find(x => x.name.toLowerCase() === key);
  let improved = true;
  if (old) { if (row.score > old.score) { old.score = row.score; old.name = row.name; old.at = Date.now() } else improved = false } else list.push({ name: row.name, score: row.score, at: Date.now() });
  s.scores[k] = aRank(list).slice(0, 100); aSave(s); return { ok: true, improved };
}
const aRank = rows => rows.slice().sort((a, b) => b.score - a.score || (a.at || 0) - (b.at || 0));
async function aTop(game, board) {
  if (ARCADE_API) { try { const r = await fetch(`${ARCADE_API}/scores?game=${encodeURIComponent(game)}&board=${board}`); if (r.ok) return { rows: await r.json(), local: false } } catch { } return { rows: [], local: false, down: true } }
  return { rows: aRank(((aLoad().scores || {})[game + ':' + board]) || []).slice(0, 100), local: true };
}
const aTime = ms => { const s = Math.round(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') };

/* ---------- pages ---------- */
function renderArcade() {
  ARCADE.view = null; /* a run in progress is kept, paused, while people look at other pages */
  const id = route().id, g = id && aFind(id), cats = ARCADE_CATS.filter(c => aGames(c.id).length);
  const link = (href, x, on, tone) => `<li><a class="ttab arc-link${tone ? ' tone-' + tone : ''}" href="${href}"${on ? ' aria-current="page"' : ''}><span class="arc-ico sm" aria-hidden="true">${aIco(x.icon, 16)}</span><span>${esc(x.name)}</span></a></li>`;
  const scrolled = $('#tside') ? $('#tside').scrollTop : 0;
  $('#app').innerHTML = `<div class="layout${g ? ' has-rail' : ''}" id="tlay"><aside id="tside" class="arc-side" data-label="Arcade menu"><div class="thead"><p class="wordmark"><img src="mambo.png" alt="" decoding="async">Mambo Database</p><button type="button" class="tclose" id="tclose" aria-label="Close games menu">${X_ICON}</button></div>
  <nav class="tnav arc-nav" aria-label="Arcade games"><ul>${link('#/arcade', { name: 'All games', icon: 'grid' }, !g)}${cats.map(c => link('#/arcade/' + c.id, c, g && g.id === c.id, c.id)).join('')}</ul></nav></aside><div class="tback" id="tback" hidden></div>
  <main id="main" tabindex="-1" class="toolwrap arc"><div class="dbhead"><button type="button" class="tmenu" id="tmenu" aria-haspopup="dialog" aria-expanded="false" aria-controls="tside" aria-label="Open games menu">${MENU_ICON}</button>${g ? `<span class="arc-ico lg tone-${g.cat}" aria-hidden="true">${aIco(g.icon, 28)}</span>` : `<span class="arc-ico lg tone-arcade" aria-hidden="true">${aIco('star', 28)}</span>`}<div><p class="eyebrow">${g ? 'Mixed rounds' : 'Practice'}</p><h1>${g ? esc(g.name) : 'Arcade'}</h1></div></div>${g ? `<p class="lede">${esc(g.about)}</p>` : ''}<div id="arc-body"></div></main>${g ? '<aside id="arc-rail" class="arc-rail" aria-label="Your run and settings"></aside>' : ''}</div>`;
  const side = $('#tside'); side.scrollTop = scrolled;
  $('#tmenu').onclick = openToolMenu; $('#tclose').onclick = $('#tback').onclick = () => closeToolMenu(true);
  side.onclick = e => { const a = e.target.closest('a.ttab'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return; if (a.hasAttribute('aria-current')) { e.preventDefault(); closeToolMenu(true) } else toolPicked = true };
  document.title = (g ? g.name : 'Arcade') + ' · Mambo Database';
  if (g) { const held = ARCADE.runs[g.id]; aPlaceRail(); aGamePage(g); if (held && !held.over) aResume(held) } else $('#arc-body').innerHTML = aHome();
  if (toolPicked) { toolPicked = false; if (toolsNarrow.matches) window.scrollTo(0, 0); (toolsNarrow.matches ? $('#tmenu') : $('.ttab[aria-current]', side)).focus({ preventScroll: true }) }
}
/* The right-hand tab is a real third column from 1180px. Below that it sits above the content, like the left menu collapsing. */
const aWide = matchMedia('(min-width:1180px)');
function aPlaceRail() {
  const rail = $('#arc-rail'), lay = $('#tlay'); if (!rail || !lay) return;
  if (aWide.matches) { if (rail.parentNode !== lay) lay.appendChild(rail); rail.classList.remove('inline'); lay.classList.remove('arc-rail-in') }
  else { const main = $('#main'); if (rail.parentNode !== main) main.insertBefore(rail, $('#arc-body')); rail.classList.add('inline'); lay.classList.add('arc-rail-in') }
}
aWide.addEventListener('change', aPlaceRail);
function aHome() {
  const cats = ARCADE_CATS.filter(c => aGames(c.id).length), kinds = ARCADE.games.length;
  return `<div class="arc-hero"><p class="lede">Three short games that train your design eye. Every round is a surprise. Play against the clock or take your time, then put your name on the leaderboard.</p><p class="arc-herostats"><span><b>${cats.length}</b> games</span><span><b>${kinds}</b> kinds of rounds</span><span><b>2</b> leaderboards each</span></p></div>
  <ul class="arc-grid arc-biggrid">${cats.map(c => { return `<li><a class="arc-card tone-${c.id}" href="#/arcade/${c.id}"><span class="arc-ico lg" aria-hidden="true">${aIco(c.icon, 28)}</span><b>${esc(c.name)}</b><span class="arc-about">${esc(c.about)}</span><span class="arc-tags"><span class="arc-tag-chip">${aGames(c.id).length} kinds of rounds</span></span></a></li>` }).join('')}</ul>`;
}
function aGamePage(g) {
  const st = aSettings(), body = $('#arc-body');
  body.innerHTML = `<div class="arc-panel" id="arc-stage"><section aria-labelledby="ap-how" class="arc-how"><h2 id="ap-how">${aIco('info', 20)} How to play</h2><p>Each round is a different kind of challenge and tells you what to do. Right answers add ${g.tmin === g.tmax ? g.tmin : g.tmin + ' to ' + g.tmax} seconds, depending on the task. Wrong answers take some away.</p><h3 class="arc-inh">What is inside</h3><ul class="arc-inside-list">${g.minis.map(m => `<li><span class="arc-ico sm tone-${g.id}" aria-hidden="true">${aIco(aIconOf(m), 16)}</span><span><b>${esc(m.name)}</b> <span class="note">${esc(m.about)}</span></span></li>`).join('')}</ul>${g.guides.length ? `<h3 class="arc-inh">Learn it first</h3><ul class="arc-guides">${g.guides.map(gById).filter(Boolean).map(x => `<li><a href="#/guide/${esc(x.id)}">${aIco('book', 16)} ${esc(x.title)}</a></li>`).join('')}</ul>` : ''}</section></div>
  <section class="arc-lb" aria-labelledby="lb-h"><h2 id="lb-h">Leaderboard</h2><div class="seg" role="group" aria-label="Leaderboard"><button type="button" data-board="timed" aria-pressed="${st.mode === 'timed'}">Timed</button><button type="button" data-board="untimed" aria-pressed="${st.mode === 'untimed'}">No timer</button></div><div id="arc-lb"></div></section>`;
  $('#arc-rail').innerHTML = `<form class="arc-set" id="arc-set"><h2 class="arc-sethead">Set up your run</h2><fieldset><legend class="f-t">Mode</legend><div class="arc-modes"><label class="chk arc-mode"><input type="radio" name="mode" value="timed" ${st.mode === 'timed' ? 'checked' : ''}><span class="arc-modeb"><b>${aIco('clock', 18)} Timed</b><span>${A_START_TIME / 60} minutes to start. Right answers add time and wrong ones take some away.</span></span></label><label class="chk arc-mode"><input type="radio" name="mode" value="untimed" ${st.mode === 'untimed' ? 'checked' : ''}><span class="arc-modeb"><b>${aIco('repeat', 18)} No timer</b><span>Unlimited levels. Play as long as you like, then press Finish.</span></span></label></div></fieldset>
  ${g.diff ? `<fieldset><legend class="f-t">Difficulty</legend><div class="seg" role="group" aria-label="Difficulty">${[['Easy', 1], ['Medium', 2], ['Hard', 3]].map(([n, v]) => `<button type="button" aria-pressed="${st.level === v}" data-level="${v}">${n} <span class="x">×${v}<span class="sr"> points</span></span></button>`).join('')}</div></fieldset>` : ''}
  <label class="chk"><input type="checkbox" id="arc-show" ${st.show ? 'checked' : ''}> Show the right answer when I get one wrong</label>
  <label class="chk"><input type="checkbox" id="arc-sound" ${st.sound ? 'checked' : ''}> Play a short chime when I get one right</label>
  <p><button class="btn solid big arc-play" type="submit">${aIco('play', 20)} Play</button></p></form>`;
  let board = st.mode;
  const paintBoard = () => aBoard(g.id, board, $('#arc-lb'));
  paintBoard();
  $$('.arc-lb [data-board]').forEach(b => b.onclick = () => { board = b.dataset.board; $$('.arc-lb [data-board]').forEach(x => x.setAttribute('aria-pressed', x === b)); paintBoard() });
  $$('#arc-set [data-level]').forEach(b => b.onclick = () => { aSet('level', +b.dataset.level); $$('#arc-set [data-level]').forEach(x => x.setAttribute('aria-pressed', x === b)) });
  $('#arc-show').onchange = e => aSet('show', e.target.checked);
  $('#arc-sound').onchange = e => { aSet('sound', e.target.checked); if (e.target.checked) aChime(1) };
  $$('#arc-set [name=mode]').forEach(r => r.onchange = () => { aSet('mode', r.value); board = r.value; $$('.arc-lb [data-board]').forEach(x => x.setAttribute('aria-pressed', x.dataset.board === board)); paintBoard() });
  $('#arc-set').onsubmit = e => { e.preventDefault(); aPlay(g) };
}
async function aBoard(game, board, host) {
  host.innerHTML = '<p class="note">Loading scores…</p>';
  const { rows, local, down } = await aTop(game, board);
  if (!host.isConnected) return;
  host.innerHTML = down ? '<p class="note">The leaderboard cannot be reached right now.</p>' : !rows.length ? '<p class="note">No scores yet. Be the first.</p>'
    : `<table class="arc-tbl"><caption class="sr">Top 100 highest scores, ${board}</caption><thead><tr><th scope="col">#</th><th scope="col">Name</th><th scope="col">Score</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.name)}</td><td>${r.score.toLocaleString()}</td></tr>`).join('')}</tbody></table>`;
  if (local && rows.length) host.insertAdjacentHTML('beforeend', '<p class="note">These scores are saved on this device only.</p>');
}

/* ---------- playing ---------- */
function aPlay(g) {
  const st = aSettings(), timed = st.mode === 'timed';
  const R = { g, timed, level: st.level, show: st.show, score: 0, right: 0, wrong: 0, n: 0, streak: 0, left: A_START_TIME * 1000, t0: Date.now(), paused: false, holding: false, over: false, pool: g.minis, last: 0 };
  ARCADE.runs[g.id] = R;
  aMount(R, true);
}
/* Draws a run on the page. A run keeps its score and time when people leave and come back, so this can be called again for the same run. */
function aMount(R, first) {
  const g = R.g, timed = R.timed;
  ARCADE.view = R; R.hide = false; clearInterval(R.tid);
  const stage = $('#arc-stage'); $('.arc-lb').hidden = true;
  stage.innerHTML = `<p class="sr" id="a-live" aria-live="polite"></p><div id="a-round"></div>`;
  $('#arc-rail').innerHTML = `<div class="arc-set arc-playside"><h2 class="arc-sethead">Your run</h2><div class="arc-hud"><p class="arc-stat"><span class="f-t">${aIco('award', 14)} Score</span><b id="a-score">0</b></p><p class="arc-stat"><span class="f-t">${aIco(timed ? 'clock' : 'repeat', 14)} ${timed ? 'Time' : 'Level'}</span><b id="a-time" ${timed ? 'role="timer"' : ''}>${timed ? aTime(R.left) : '1'}</b></p><p class="arc-stat"><span class="f-t">${aIco('zap', 14)} Streak</span><b id="a-streak">0</b></p></div><div class="arc-ctl">${timed ? `<button class="btn" type="button" id="a-hide" aria-pressed="false">${aIco('eye-off', 16)}<span>Hide timer</span></button>` : `<button class="btn solid" type="button" id="a-finish">${aIco('check', 16)}<span>Finish and save score</span></button>`}<button class="btn" type="button" id="a-quit">${aIco('close', 16)}<span>Quit without saving</span></button></div><p class="arc-refs"><span>Need a reference? Open in a new tab:</span> ${[['Browse', '#/'], ['Design Systems', '#/systems'], ['Guides', '#/guides'], ['Tools', '#/tools']].map(([n, h]) => `<a href="${location.pathname}${location.search}${h}" target="_blank" rel="noopener">${n}<span class="sr"> (opens in a new tab)</span></a>`).join('')}</p><section class="arc-sidehow" aria-labelledby="ar-how"><h3 id="ar-how">How to play</h3><p class="arc-hn"><b id="ar-hn"></b></p><p id="ar-ht"></p></section></div>`;
  $('#a-quit').onclick = () => { clearInterval(R.tid); clearInterval(R.cd); delete ARCADE.runs[g.id]; ARCADE.view = null; aGamePage(g) };
  if (timed) $('#a-hide').onclick = e => { const on = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', on); e.currentTarget.innerHTML = aIco(on ? 'eye' : 'eye-off', 16) + '<span>' + (on ? 'Show timer' : 'Hide timer') + '</span>'; R.hide = on; aTick(R) };
  else $('#a-finish').onclick = () => aEnd(R);
  aTick(R);
  if (timed) { R.last = Date.now(); R.tid = setInterval(() => { if (R.over) return; if (!aLive(R)) { R.last = Date.now(); return } const now = Date.now(); R.left -= now - R.last; R.last = now; if (R.left <= 0) { R.left = 0; aTick(R); aEnd(R) } else aTick(R) }, 200) }
  if (first) aNext(R);
}
/* The clock only runs while this run is on screen and the browser tab is in front */
const aLive = R => !R.over && !R.paused && !R.holding && ARCADE.view === R && !document.hidden && location.hash.split('?')[0] === '#/arcade/' + R.g.id;
function aResume(R) { R.holding = true; R.needRound = true; aMount(R, false); aCountdown(R) }
/* 3, 2, 1 before the clock starts again */
function aCountdown(R) {
  const stage = $('#arc-stage'); if (!stage) return;
  clearInterval(R.cd); $$('.arc-cd', stage).forEach(x => x.remove()); R.holding = true;
  const o = document.createElement('div'); o.className = 'arc-cd'; o.setAttribute('role', 'status'); o.innerHTML = '<p>Welcome back. Get ready.</p><b>3</b>'; stage.appendChild(o);
  let n = 3;
  R.cd = setInterval(() => {
    n--;
    if (n > 0) { o.querySelector('b').textContent = n; return }
    clearInterval(R.cd); o.remove(); R.holding = false; R.last = Date.now();
    if (R.needRound || R.pendingNext) { R.pendingNext = false; R.paused = false; aNext(R) }
  }, 1000);
}
document.addEventListener('visibilitychange', () => {
  const R = ARCADE.view; if (!R || R.over) return;
  if (document.hidden) { R.holding = true; clearInterval(R.cd); $$('.arc-cd').forEach(x => x.remove()) }
  else if (location.hash.split('?')[0] === '#/arcade/' + R.g.id) aCountdown(R);
});
const aAdvance = R => { if (R.over) return; if (R.holding || ARCADE.view !== R) { R.pendingNext = true; return } R.paused = false; R.pendingNext = false; R.last = Date.now(); aNext(R) };
/* A short winning chime made with the Web Audio API: three soft notes that climb a little with every answer in a row. Nothing is downloaded, so there is nothing to license. */
let aAudio = null;
function aChime(streak) {
  if (!aSettings().sound) return;
  try {
    aAudio = aAudio || new (window.AudioContext || window.webkitAudioContext)();
    if (aAudio.state === 'suspended') aAudio.resume();
    const t0 = aAudio.currentTime + .01, up = Math.min(Math.max(streak - 1, 0), 7);
    [523.25, 659.25, 783.99, 1046.5].slice(0, streak >= 5 ? 4 : 3).forEach((hz, i) => {
      const o = aAudio.createOscillator(), g = aAudio.createGain(), t = t0 + i * .085;
      o.type = 'triangle'; o.frequency.value = hz * Math.pow(2, up / 12);
      g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.16, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .34);
      o.connect(g); g.connect(aAudio.destination); o.start(t); o.stop(t + .36);
    });
  } catch { }
}
const aConfetti = () => Array.from({ length: 18 }, (_, i) => { const ang = (i / 18) * Math.PI * 2 + Math.random() * .3, d = 36 + Math.random() * 40; return `<i style="--dx:${Math.round(Math.cos(ang) * d)}px;--dy:${Math.round(Math.sin(ang) * d - 14)}px;--c:${['#15803D', '#1D4ED8', '#B45309', '#7C3AED', '#0A0A0A'][i % 5]}"></i>` }).join('');
function aTick(R) { const t = $('#a-time'); if (t && R.timed) { t.textContent = R.hide ? 'Hidden' : aTime(Math.max(0, R.left)); t.classList.toggle('is-hidden', !!R.hide) } const s = $('#a-score'); if (s) s.textContent = R.score.toLocaleString(); const k = $('#a-streak'); if (k) k.textContent = R.streak }
/* Every level is new until the game has shown all of them; then the list starts over. Rounds carry a key that names what they show. */
function aDeal(game, level) {
  const s = aLoad(); s.seen = s.seen || {}; let seen = new Set(s.seen[game.id] || []), round;
  for (let i = 0; i < 150; i++) { round = game.make(level); if (!round.key || !seen.has(round.key)) break; if (i === 149) seen = new Set() }
  if (round.key) { seen.add(round.key); s.seen[game.id] = [...seen].slice(-4000); aSave(s) }
  return round;
}
/* every choice on screen must differ from the others (spot-the-off-one is the one game where copies are the point) */
function aDistinct(host, game) {
  if (game.id === 'spot-the-off-one') return true;
  const same = list => new Set(list).size === list.length;
  const picks = [...host.querySelectorAll('.arc-pair > .arc-pick .arc-in, .arc-pair > .arc-pick')].filter(e => e.matches('.arc-pick')).map(e => e.innerHTML.replace(/<span class="arc-tag[^>]*>.*?<\/span>/, '').replace(/<span class="sr">.*?<\/span>/, ''));
  const btns = [...host.querySelectorAll('.arc-opts > button.btn')].map(e => e.textContent.trim());
  return same(picks) && same(btns);
}
/* every round type is dealt once, in random order, before any comes round again */
function aBag(R) {
  if (!R.bag || !R.bag.length) { let b = aShuffle(R.pool); if (R.cur && b.length > 1 && b[0] === R.cur) b.push(b.shift()); R.bag = b }
  return R.bag.shift();
}
function aNext(R) {
  if (R.over) return;
  const host = $('#a-round'); R.n++; R.needRound = false;
  const game = aBag(R); let round;
  for (let t = 0; t < 12; t++) {
    round = aDeal(game, R.level); host.innerHTML = '';
    const me = round; round.build(host, res => { if (R.over || R.answered === me) return; R.answered = me; aAnswer(R, game, res, host) });
    if (aDistinct(host, game)) break;
  }
  R.cur = game;
  if (!R.timed) $('#a-time').textContent = R.n;
  host.insertAdjacentHTML('afterbegin', `<div class="arc-roundtag tone-${game.cat}"><span class="arc-ico sm" aria-hidden="true">${aIco(aIconOf(game), 16)}</span><b>${esc(game.name)}</b>${R.timed ? `<span class="arc-rtime">+${aBonus(game)}s</span>` : ''}</div><details class="arc-help"><summary><span>How to play</span><span class="arc-chev" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span></summary><p>${esc(game.how)}</p></details>`);
  const hn = $('#ar-hn'), ht = $('#ar-ht'); if (hn && ht) { hn.textContent = game.name; ht.textContent = game.how }
}
function aAnswer(R, game, res, host) {
  const mult = R.level, base = (game.points || 100) * mult;
  const gain = aBonus(game), loss = aPenalty(game);
  if (res.ok) { R.right++; R.streak++; R.score += base + Math.min(50, (R.streak - 1) * 10); if (R.timed) R.left += gain * 1000 }
  else { R.wrong++; R.streak = 0; if (R.timed) R.left -= loss * 1000 }
  aTick(R); $('#a-live').textContent = res.ok ? 'Correct.' : 'Not quite.';
  host.querySelectorAll('button,input,select,textarea').forEach(b => { b.disabled = true });
  if (R.timed && R.left <= 0) { R.left = 0; return aEnd(R) }
  if (res.ok || !R.show) { const f = document.createElement('p'); f.className = 'arc-fb ' + (res.ok ? 'ok' : 'no'); f.innerHTML = res.ok ? `<span class="arc-badge">${aIco('check', 20)}</span> Correct!${R.timed ? ` <span class="arc-delta">+${gain}s</span>` : ''}${R.streak >= 2 ? ` <span class="arc-streakchip">${aIco('zap', 14)} ${R.streak} in a row</span>` : ''}<span class="arc-confetti" aria-hidden="true">${aConfetti()}</span>` : aIco('close', 20) + ' Not quite.' + (R.timed ? ` <span class="arc-delta">-${loss}s</span>` : ''); if (res.ok) { aChime(R.streak); host.classList.add('arc-won'); setTimeout(() => host.classList.remove('arc-won'), 900) } host.appendChild(f); R.paused = true; setTimeout(() => aAdvance(R), res.ok ? 850 : 900); return }
  R.paused = true;
  const box = document.createElement('div'); box.className = 'arc-reveal'; box.innerHTML = `<h3>${aIco('close', 20)} Not quite${R.timed ? ` <span class="arc-delta">-${loss}s</span>` : ''}</h3><div>${res.explain || ''}</div><p><button class="btn solid" type="button" id="a-next">Next</button></p>`; host.appendChild(box);
  const nb = $('#a-next'); nb.focus(); nb.onclick = () => aAdvance(R);
}
function aEnd(R) {
  if (R.over) return; R.over = true; clearInterval(R.tid); clearInterval(R.cd); delete ARCADE.runs[R.g.id];
  const ms = Date.now() - R.t0, board = R.timed ? 'timed' : 'untimed', acc = R.right + R.wrong ? Math.round(100 * R.right / (R.right + R.wrong)) : 0, st = aSettings();
  $('#arc-stage').innerHTML = `<section aria-labelledby="ar-h"><span class="arc-ico lg tone-${R.g.id}" aria-hidden="true">${aIco('award', 28)}</span><h2 id="ar-h" tabindex="-1">${R.timed ? "Time's up" : 'Finished'}</h2><p class="arc-big">${R.score.toLocaleString()} <span>points</span></p><p>${R.right} right, ${R.wrong} wrong (${acc}%). ${aTime(ms)} played, ${R.right + R.wrong} levels.</p>
  <form id="arc-name" class="arc-name"><label class="f" for="arc-nm"><span class="f-t">Your name for the leaderboard</span></label><input type="text" id="arc-nm" maxlength="20" autocomplete="nickname" aria-describedby="arc-nmh" value="${esc(st.name)}" required><p class="note arc-nmh" id="arc-nmh">Up to 20 characters. Only your highest score is kept, and the name stays tied to this device.</p><p id="arc-err" class="ct-err" role="alert"></p><p class="arc-acts"><button class="btn solid" type="submit">Add my score</button><button class="btn" type="button" id="ar-again">Play again</button><a class="btn" href="#/arcade">Other games</a></p></form></section>`;
  { const rl = $('#arc-rail'); if (rl) { const c = $('.arc-ctl', rl); if (c) c.remove(); const h = $('.arc-sethead', rl); if (h) h.textContent = 'Run finished' } }
  $('#ar-h').focus();
  $('#ar-again').onclick = () => aPlay(R.g);
  $('#arc-name').onsubmit = async e => {
    e.preventDefault(); const name = aName($('#arc-nm').value); if (!name) { $('#arc-err').textContent = 'Type a name first.'; return }
    const b = e.target.querySelector('[type=submit]'); b.disabled = true; $('#arc-err').textContent = '';
    try { const res = await aSubmit({ game: R.g.id, board, name, score: R.score, ms, rounds: R.right + R.wrong }); aSet('name', name); aGamePage(R.g); $('.arc-lb').scrollIntoView({ block: 'start' }); toast(res && res.improved === false ? 'Not higher than your best, so your best stays' : 'New best score saved') } catch (x) { b.disabled = false; $('#arc-err').textContent = x.message }
  };
}

/* ---------- shared pieces for games ---------- */
/* ============ GAME: Contrast Guesser ============ */
aDef({
  id: 'contrast-guesser', time: 5, cat: 'know', name: 'Contrast Guesser', about: 'Guess how much contrast a text color has against its background.', diff: true,
  how: 'You see text on a background. Pick the range its contrast ratio falls in. 3:1 is the minimum for large text and icons, 4.5:1 for normal text, 7:1 is the stricter AAA level.',
  make(level) {
    const gap = [.45, .3, .12][level - 1], bands = [['Below 3:1', 1, 3], ['3:1 to 4.5:1', 3, 4.5], ['4.5:1 to 7:1', 4.5, 7], ['7:1 or more', 7, 21]];
    let fg, bg, r;
    for (let i = 0; i < 400; i++) {
      const hue = aInt(0, 359), dark = Math.random() < .5, c = (l, s) => aHex(aHsl(hue + aInt(-30, 30), s, l));
      bg = dark ? c(aInt(8, 30), aInt(10, 60)) : c(aInt(88, 98), aInt(10, 60)); fg = c(aInt(8, 95), aInt(20, 80)); r = ratio(fg, bg);
      if (bands.every(b => Math.abs(r - b[1]) > gap || b[1] === 1) && r < 15) break;
    }
    const key = fg + bg, ans = bands.findIndex(b => r >= b[1] && r < b[2]);
    return {
      key,
      build(host, done) {
        host.innerHTML = `<div class="arc-sample" style="background:${bg};color:${fg}"><b>The quick brown fox</b><span>jumps over the lazy dog. Contrast depends on the two colors together.</span></div><p class="arc-q">What is the contrast ratio?</p><div class="arc-opts">${bands.map((b, i) => `<button class="btn" type="button" data-i="${i}">${b[0]}</button>`).join('')}</div>`;
        host.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i; done({ ok: i === ans, explain: `<p>It is <b>${r.toFixed(2)}:1</b> (${fg} on ${bg}), in the range <b>${bands[ans][0]}</b>. ${r >= 4.5 ? 'That passes AA for normal text.' : r >= 3 ? 'That only passes for large text and UI parts.' : 'That fails AA.'} The WCAG minimums are 4.5:1 for normal text and 3:1 for large text and interface parts.</p>${aSrc(['wcag-143', 'wcag-1411'])}` }) });
      }
    };
  }
});
function aHsl(h, s, l) { h = ((h % 360) + 360) % 360; s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return [255 * f(0), 255 * f(8), 255 * f(4)] }

/* ============ GAME: Hex Hunter ============ */
aDef({
  id: 'hex-hunter', time: 6, cat: 'know', name: 'Hex Hunter', about: 'Find the swatch that matches a hex code.', diff: true,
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
  id: 'odd-icon-out', time: 4, cat: 'access', name: 'Odd Icon Out', about: 'Four icons, one does not belong. Spot it.', diff: true,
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

