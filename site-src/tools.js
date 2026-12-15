/* ===== Tools: contrast checker and color randomizer ===== */
/* The order here is the order of the menu, and the first tool is the one Tools opens on. */
const TOOLS = [
  ['chatbot', 'Mambo Chatbot', 'Chat with an open model to transcribe and condense research on your own computer.', 'Research'],
  ['contrast', 'Contrast checker', 'Check two colors against WCAG, same math as WebAIM.', 'Color'],
  ['randomizer', 'Color randomizer', 'Random palettes and hues for light and dark themes.', 'Color'],
  ['cvd', 'Colorblind simulator', 'See colors and images the way color-blind people do.', 'Color'],
  ['lorem', 'Lorem ipsum generator', 'Placeholder text by paragraphs, sentences, words or characters.', 'Content'],
  ['persona', 'Persona generator', 'Random names with profile pictures from Browse, by style.', 'Content'],
  ['convert', 'Image Converter', 'Convert images between formats, many at once.', 'Images'],
  ['bgremove', 'Background remover', 'Remove a background from an image, with an optional on-device AI cut-out for busy photos.', 'Images'],
  ['units', 'Unit converter', 'px, rem, em, pt, vw and more for CSS and handoff.', 'Measure'],
  ['iconcreator', 'Icon creator', 'Draw an icon on a grid, name it, then export it or add it to a design system.', 'Icons']
];
const h2x = (h, s, l) => { h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(1, s)); l = Math.max(0, Math.min(1, l)); const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))) }; return '#' + [f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join('') };
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const inkOn = bg => ratio('#000000', bg) >= ratio('#ffffff', bg) ? '#000000' : '#ffffff';
const TICK = '<span aria-hidden="true">✓</span>', CROSS = '<span aria-hidden="true">✕</span>';

/* One icon per tool. A name is an icon from the site's Lucide set (ISC, credited in the footer); the others are simple shapes drawn here. */
const toolSvg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const TOOL_ICONS = {
  contrast: toolSvg('<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>'),
  randomizer: 'shuffle', cvd: 'eye',
  lorem: toolSvg('<path d="M4 6h16M4 10h16M4 14h16M4 18h10"/>'),
  persona: 'user', convert: 'repeat',
  bgremove: toolSvg('<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.5 7.8 20 17M8.5 16.2 20 7"/>'),
  chatbot: 'message',
  units: toolSvg('<rect x="2" y="7" width="20" height="10" rx="2"/><path d="M6 7v4M10 7v6M14 7v4M18 7v6"/>'),
  iconcreator: 'grid'
};
function toolIcon(id) {
  const icon = TOOL_ICONS[id] || 'grid', e = !icon.startsWith('<') && BY_ID.get('icon-lucide-' + icon);
  return `<span class="ticon" aria-hidden="true">${e ? e.svg : icon.startsWith('<') ? icon : ''}</span>`;
}
const MENU_ICON = toolSvg('<path d="M4 6h16M4 12h16M4 18h16"/>').replace('<svg ', '<svg width="20" height="20" aria-hidden="true" ');
/* On phones the tool list is a menu behind a button; on wider screens it is the side panel. */
const toolsNarrow = matchMedia('(max-width:820px)');
let toolPicked = false;
function openToolMenu() {
  const side = $('#tside'), button = $('#tmenu'); if (!side || !button) return;
  side.classList.add('open'); side.setAttribute('role', 'dialog'); side.setAttribute('aria-modal', 'true'); side.setAttribute('aria-label', side.dataset.label || 'Tools menu');
  $('#tback').hidden = false; button.setAttribute('aria-expanded', 'true'); document.body.classList.add('tmenu-open');
  /* Everything behind the menu is out of reach until it closes. */
  [$('#main'), ...document.body.children].filter(el => el.id !== 'app' && el.tagName !== 'SCRIPT' && !el.inert).forEach(el => { el.inert = true; el.dataset.behind = '1' });
  const current = $('.ttab[aria-current]', side); current.focus({ preventScroll: true }); current.scrollIntoView({ block: 'nearest' });
}
function closeToolMenu(refocus) {
  $$('[data-behind]').forEach(el => { el.inert = false; delete el.dataset.behind });
  document.body.classList.remove('tmenu-open');
  const side = $('#tside'); if (!side || !side.classList.contains('open')) return;
  side.classList.remove('open'); side.removeAttribute('role'); side.removeAttribute('aria-modal'); side.removeAttribute('aria-label');
  $('#tback').hidden = true; $('#tmenu').setAttribute('aria-expanded', 'false'); if (refocus) $('#tmenu').focus();
}
toolsNarrow.addEventListener('change', e => { if (!e.matches) closeToolMenu() });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('tmenu-open')) { e.preventDefault(); closeToolMenu(true) } });

function renderTools() {
  const id = TOOLS.some(t => t[0] === route().id) ? route().id : TOOLS[0][0], cur = TOOLS.find(t => t[0] === id), groups = [...new Set(TOOLS.map(t => t[3]))];
  const scrolled = $('#tside') ? $('#tside').scrollTop : 0;
  $('#app').innerHTML = `<div class="layout" id="tlay"><aside id="tside"><div class="thead"><p class="wordmark"><img src="mambo.png" alt="" decoding="async">Mambo Database</p><button type="button" class="tclose" id="tclose" aria-label="Close tools menu">${X_ICON}</button></div>
  <nav class="tnav" aria-label="Tools">${groups.map((g, i) => `<p class="eyebrow" id="tg${i}">${g}</p><ul aria-labelledby="tg${i}">${TOOLS.filter(t => t[3] === g).map(t => `<li><a class="ttab" href="#/tools/${t[0]}"${t[0] === id ? ' aria-current="page"' : ''}>${toolIcon(t[0])}<span>${t[1]}</span></a></li>`).join('')}</ul>`).join('')}</nav></aside><div class="tback" id="tback" hidden></div>
  <main id="main" tabindex="-1" class="toolwrap"><div class="dbhead"><button type="button" class="tmenu" id="tmenu" aria-haspopup="dialog" aria-expanded="false" aria-controls="tside" aria-label="Open tools menu">${MENU_ICON}</button><div><p class="eyebrow">${cur[3]}</p><h1>${cur[1]}</h1></div></div><div id="toolbody"></div></main></div>`;
  document.title = cur[1] + ' · Mambo Database';
  const side = $('#tside'); side.scrollTop = scrolled;
  $('#tmenu').onclick = openToolMenu;
  $('#tclose').onclick = $('#tback').onclick = () => closeToolMenu(true);
  side.onclick = e => {
    const a = e.target.closest('a.ttab'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    if (a.hasAttribute('aria-current')) { e.preventDefault(); closeToolMenu(true) } else toolPicked = true;
  };
TOOL_RENDER[id]($('#toolbody'));
  /* After a choice, the keyboard stays with the menu: its button on phones, the chosen tab otherwise. */
  if (toolPicked) {
    toolPicked = false;
    if (toolsNarrow.matches) window.scrollTo(0, 0);
    (toolsNarrow.matches ? $('#tmenu') : $('.ttab[aria-current]', side)).focus({ preventScroll: true });
  }
}

/* ---------- contrast checker (same math as WebAIM) ---------- */
const CT = { fg: '#1d4ed8', bg: '#ffffff' };
function renderContrast(el) {
  el.innerHTML = `<p class="lede">Check any two colors against the WCAG contrast rules. The math is the same as <a href="https://webaim.org/resources/contrastchecker/" target="_blank" rel="noopener">WebAIM's Contrast Checker</a>, and the ratio is cut off (not rounded) at two decimals like theirs, so 4.496 reads 4.49 and fails.</p>
  <div class="ct-in">${[['fg', 'Foreground (text or icon)'], ['bg', 'Background']].map(([k, l]) => `<div class="f ct-f"><label class="f-t" for="ct-${k}">${l}</label><div class="ct-row"><input type="color" id="ct-${k}-p" aria-label="${l} color picker" value="${CT[k]}"><input type="text" id="ct-${k}" value="${esc(fmtColor(CT[k]))}" autocomplete="off" spellcheck="false" aria-describedby="ct-err-${k}"></div><p class="ct-err" id="ct-err-${k}" role="alert"></p></div>`).join('')}
  <div class="ct-side">${cfmtSelect()}<button class="btn" id="ct-swap" type="button">Swap colors</button></div></div>
  <div id="ct-out" aria-live="polite"></div>`;
  const out = $('#ct-out', el);
  const update = () => {
    const r = ratio(CT.fg, CT.bg), rs = fmtRatio(r), rows = [['Normal text', 'AA', 4.5], ['Normal text', 'AAA', 7], ['Large text', 'AA', 3], ['Large text', 'AAA', 4.5], ['Graphics and UI components', 'AA', 3]];
    const need = r < 4.5 ? 4.5 : r < 7 ? 7 : 0, fix = need ? fixFg(CT.fg, CT.bg, need) : null, fr = fix ? ratio(fix, CT.bg) : 0;
    out.innerHTML = `<div class="ct-res"><div class="ct-score"><span class="eyebrow">Contrast ratio</span><strong>${rs}:1</strong></div>
    <div class="ct-prev" style="background:${esc(CT.bg)};color:${esc(CT.fg)}"><p class="ct-lg">Large text sample</p><p>Normal text sample. The quick brown fox jumps over the lazy dog.</p><span class="ct-ui" style="border-color:${esc(CT.fg)}">UI component</span></div>
    <table class="ct-tbl"><caption class="sr">WCAG results for this color pair</caption><thead><tr><th scope="col">Use</th><th scope="col">Level</th><th scope="col">Needs</th><th scope="col">Result</th></tr></thead><tbody>${rows.map(([u, lv, t]) => `<tr><th scope="row">${u}</th><td>WCAG ${lv}</td><td>${t}:1</td><td class="${r >= t ? 'pass' : 'fail'}">${r >= t ? TICK + ' Pass' : CROSS + ' Fail'}</td></tr>`).join('')}</tbody></table>
    <p class="note">Large text means 24px or bigger, or 18.66px or bigger in bold (14pt bold).</p>
    <div class="row ct-act"><a class="btn" href="${webaimUrl(CT.fg, CT.bg)}" target="_blank" rel="noopener">Check on WebAIM</a><button class="btn" id="ct-copyfg" type="button">Copy color codes</button>${fix && fix !== CT.fg ? `<button class="btn fixcolor" id="ct-fix" type="button" style="background:${fix};color:${inkOn(fix)};border-color:${fix}">Suggested Fix (${esc(fmtColor(fix))})</button><span class="note">${fmtRatio(fr)}:1 on this background, ${need === 4.5 ? 'passes AA' : 'passes AAA'}. This changes the foreground.</span>` : ''}</div></div>`;
    $('#ct-copyfg', out).onclick = () => copy('Foreground: ' + fmtColor(CT.fg) + '\nBackground: ' + fmtColor(CT.bg), 'both color codes');
    const b = $('#ct-fix', out); if (b) b.onclick = () => { CT.fg = fix; sync(); update() };
  };
  const sync = () => ['fg', 'bg'].forEach(k => { $('#ct-' + k, el).value = fmtColor(CT[k]); $('#ct-' + k + '-p', el).value = CT[k]; $('#ct-err-' + k, el).textContent = ''; $('#ct-' + k, el).removeAttribute('aria-invalid') });
  ['fg', 'bg'].forEach(k => {
    $('#ct-' + k + '-p', el).oninput = e => { CT[k] = e.target.value.toLowerCase(); sync(); update() };
    $('#ct-' + k, el).oninput = e => { const n = parseColor(e.target.value), err = $('#ct-err-' + k, el); if (n) { CT[k] = n; $('#ct-' + k + '-p', el).value = n; err.textContent = ''; e.target.removeAttribute('aria-invalid'); update() } else { err.textContent = 'Enter ' + COLOR_HINT + '.'; e.target.setAttribute('aria-invalid', 'true') } };
  });
  $('#ct-swap', el).onclick = () => { [CT.fg, CT.bg] = [CT.bg, CT.fg]; sync(); update() };
  upgradeSelects(el); wireCfmt(el, sync);
  update();
}

/* ---------- color randomizer ---------- */
const RZ_KEY = 'mambo-database.tools.v2', DARK_BG = '#121212', LIGHT_BG = '#ffffff';
const SYS_DEFAULT = ['Primary', 'Secondary', 'Accent', 'Background', 'Surface', 'Border', 'Text', 'Text secondary', 'Success', 'Warning', 'Danger', 'Info'];
const HUES = [['Red', 0], ['Orange', 24], ['Amber', 40], ['Yellow', 52], ['Lime', 84], ['Green', 142], ['Teal', 174], ['Cyan', 193], ['Blue', 217], ['Indigo', 240], ['Purple', 272], ['Pink', 330]];
const ROLE_USE = { Primary: 'Main buttons, links and selected states.', Secondary: 'Supporting actions, tags and secondary buttons.', Tertiary: 'A rare third brand color for charts and illustrations.', Accent: 'Small highlights: badges, new labels and call-outs.', Success: 'Confirmations, completed steps and positive trends.', Warning: 'Cautions the person can still act on.', Danger: 'Errors, destructive actions and failed states.', Info: 'Tips, help and neutral status messages.', Link: 'Inline text links.', Highlight: 'Marking or highlighting text.', Other: 'A color you decide the job for.' };
const HUE_LIMITS = { min: 3, rec: 7, max: 8 };
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900], STEP_L = [.96, .9, .8, .7, .6, .5, .42, .34, .26, .18];
const THEME_NAME = { light: 'Light', dark: 'Dark' };
let RZ = null, RZ_EL = null;
const rzListMode = () => { rzInit(); return RZ.mode };
/* Used by Color Extract: add (or, for a role the palette already has, replace) a color and lock it. */
function rzAddExtracted(hex, role) {
  rzInit(); const sys = RZ.mode === 'system', list = rzList(); let c = sys && role !== 'Other' ? list.find(x => x.role === role) : null, txt;
  if (c) { c.hex = hex; c.dkLock = false; txt = `Set ${role} to ${fmtColor(hex)} and locked it.` }
  else {
    if (list.length >= (sys ? LIMITS.colors.max : 12)) return `The palette is at its maximum of ${sys ? LIMITS.colors.max : 12} colors. Remove one first.`;
    c = mkc(sys ? role : 'Other', sys ? (role === 'Other' ? 'Extracted ' + (list.length + 1) : role) : 'Color ' + (list.length + 1)); c.hex = hex; list.push(c); if (sys) sortRoles(list); txt = `Added ${fmtColor(hex)} to the randomizer and locked it.`;
  }
  c.locked = true; deriveDark(list, sys); saveRz(); if (RZ_EL && RZ_EL.isConnected) renderRandomizer(RZ_EL); return CHECK + ' ' + txt;
}

const fx = (fg, bg, t) => ratio(fg, bg) >= t ? fg : fixFg(fg, bg, t);
const mkc = (role, name) => ({ id: uid(), role, name: name || role, hex: '#000000', dk: '#000000', locked: false, dkLock: false });
const rzList = () => RZ.mode === 'system' ? RZ.sys : RZ.rand;
const themesOn = () => ['light', 'dark'].filter(t => RZ.themes[t]);
const val = (c, t) => t === 'dark' ? c.dk : c.hex;
const bgFor = (list, t) => { if (RZ.mode !== 'system') return t === 'dark' ? DARK_BG : LIGHT_BG; const b = list.find(c => c.role === 'Background'); return b ? val(b, t) : (t === 'dark' ? DARK_BG : LIGHT_BG) };
const isChromatic = c => RZ.mode !== 'system' || !NEUTRAL.includes(c.role);
const famOf = hex => { const q = hsl(hex); let best = HUES[0], bd = 999; HUES.forEach(h => { const d = Math.min(Math.abs(q.h - h[1]), 360 - Math.abs(q.h - h[1])); if (d < bd) { bd = d; best = h } }); return best[0] };
const kebab = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function saveRz() { try { localStorage.setItem(RZ_KEY, JSON.stringify({ mode: RZ.mode, themes: RZ.themes, cvd: RZ.cvd, rand: RZ.rand, sys: RZ.sys })) } catch { } }
function rzInit() {
  if (RZ) return;
  let d = null; try { d = JSON.parse(localStorage.getItem(RZ_KEY)) } catch { }
  const ok = d && Array.isArray(d.sys) && Array.isArray(d.rand);
  RZ = { cvd: ok && d.cvd === false ? false : true, mode: ok && d.mode === 'random' ? 'random' : 'system', themes: ok && d.themes && (d.themes.light || d.themes.dark) ? { light: !!d.themes.light, dark: !!d.themes.dark } : { light: true, dark: false }, rand: ok ? d.rand.filter(c => normHex(c.hex)) : [], sys: ok ? d.sys.filter(c => normHex(c.hex) && ROLES.includes(c.role)) : [], hist: [] };
  if (!RZ.sys.length) { RZ.sys = SYS_DEFAULT.map(r => mkc(r)); genSystem(RZ.sys) }
  if (!RZ.rand.length) { RZ.rand = [1, 2, 3, 4, 5].map(i => mkc('Other', 'Color ' + i)); genRandom(RZ.rand) }
  deriveDark(RZ.sys, true); deriveDark(RZ.rand, false);
}

/* Completely random: spread hues around the wheel so the colors differ from each other. */
function genRandom(list) {
  const base = rnd(0, 360); let i = 0;
  list.forEach(c => { if (c.locked) return; c.hex = h2x(base + i * 137.5 + rnd(-15, 15), rnd(.45, .9), rnd(.3, .75)); i++ });
}
/* Light theme first. Each role gets a color that fits its job; text-like roles are nudged until they pass WCAG AA on the Background. */
function genSystem(list) {
  const by = r => list.find(c => c.role === r), lk = r => { const c = by(r); return c && c.locked };
  const anchor = ['Primary', 'Secondary', 'Accent', 'Tertiary'].map(by).find(c => c && c.locked);
  const h0 = anchor ? hsl(anchor.hex).h : rnd(0, 360);
  const bg = lk('Background') ? by('Background').hex : (Math.random() < .4 ? '#ffffff' : h2x(h0, rnd(.15, .5), rnd(.965, .99)));
  const gen = {
    'Background': () => bg, 'Surface': () => h2x(h0, .2, .95), 'Surface variant': () => h2x(h0, .2, .91), 'Overlay': () => h2x(h0, .3, .08),
    'Neutral': () => h2x(h0, .08, .5), 'Border': () => fx(h2x(h0, .1, .6), bg, 3), 'Text': () => fx(h2x(h0, .2, .08), bg, 7), 'Text secondary': () => fx(h2x(h0, .1, .35), bg, 4.5), 'Disabled': () => h2x(h0, .05, .7),
    'Primary': () => fx(h2x(h0, rnd(.6, .85), rnd(.4, .5)), bg, 4.5), 'Secondary': () => fx(h2x(h0 + pick([30, -30, 150, 180, 210]), rnd(.45, .75), rnd(.35, .5)), bg, 4.5),
    'Tertiary': () => fx(h2x(h0 + pick([120, 240, -120]), rnd(.45, .75), rnd(.35, .5)), bg, 4.5), 'Accent': () => fx(h2x(h0 + pick([150, 180, 210]), rnd(.7, .95), rnd(.45, .55)), bg, 4.5),
    'Success': () => fx(h2x(rnd(135, 155), rnd(.6, .75), rnd(.3, .4)), bg, 4.5), 'Warning': () => fx(h2x(rnd(28, 40), .85, rnd(.35, .45)), bg, 4.5), 'Danger': () => fx(h2x(pick([354, 358, 2, 6]), rnd(.65, .8), rnd(.4, .48)), bg, 4.5), 'Info': () => fx(h2x(rnd(200, 215), rnd(.7, .85), rnd(.35, .45)), bg, 4.5),
    'Link': () => fx(h2x(h0, .75, .45), bg, 4.5), 'Highlight': () => h2x(rnd(45, 55), .9, .85), 'Other': () => fx(h2x(rnd(0, 360), rnd(.45, .85), rnd(.35, .55)), bg, 3)
  };
  list.forEach(c => { if (!c.locked) c.hex = (gen[c.role] || gen.Other)() });
  const inv = by('Inverse text'), pr = by('Primary'); if (inv && !inv.locked) inv.hex = inkOn(pr ? pr.hex : bg);
  const oa = by('On accent'), ac = by('Accent'); if (oa && !oa.locked) oa.hex = inkOn(ac ? ac.hex : bg);
  const bs = by('Border subtle'); if (bs && !bs.locked) bs.hex = h2x(h0, .1, .85);
}
/* Dark theme: the opposite of each light color, kept accessible. Backgrounds flip dark, text flips light, and brand and feedback colors keep their hue but get lighter only as much as the contrast needs. */
function deriveDark(list, sys) {
  const bgI = sys && list.find(c => c.role === 'Background'); let bgd = DARK_BG;
  if (bgI) { if (!bgI.dkLock) { const q = hsl(bgI.hex); bgI.dk = h2x(q.h, Math.min(q.s, .25) * .8, .09) } bgd = bgI.dk }
  list.forEach(c => {
    if (c === bgI || c.dkLock) return; const q = hsl(c.hex), t = Math.min(q.s, .2), r = c.role;
    c.dk = !sys ? fx(c.hex, bgd, 4.5) : r === 'Surface' ? h2x(q.h, Math.min(q.s, .25) * .8, .13) : r === 'Surface variant' ? h2x(q.h, Math.min(q.s, .25) * .8, .18) : r === 'Overlay' ? h2x(q.h, .3, .04) : r === 'Neutral' ? c.hex : r === 'Border' ? fx(h2x(q.h, t, .4), bgd, 3) : r === 'Text' ? fx(h2x(q.h, t, .95), bgd, 7) : r === 'Text secondary' ? fx(h2x(q.h, t, .75), bgd, 4.5) : r === 'Disabled' ? h2x(q.h, Math.min(q.s, .1), .35) : r === 'Highlight' ? h2x(q.h, q.s, .35) : r === 'Inverse text' ? c.dk : fx(c.hex, bgd, 4.5);
  });
  const inv = list.find(c => c.role === 'Inverse text'), pr = list.find(c => c.role === 'Primary'); if (sys && inv && !inv.dkLock) inv.dk = inkOn(pr ? pr.dk : bgd);
  const oa = list.find(c => c.role === 'On accent'), ac = list.find(c => c.role === 'Accent'); if (sys && oa && !oa.dkLock) oa.dk = inkOn(ac ? ac.dk : bgd);
  const bs = list.find(c => c.role === 'Border subtle'); if (sys && bs && !bs.dkLock) bs.dk = h2x(hsl(bs.hex).h, .1, .25);
}

/* When the box is ticked, nudge the lightness of any unlocked color until no pair is likely to be confused by a color-blind person. Hue stays the same. */
function rzCvdSafe(list, sys) {
  const pass = t => {
    for (let k = 0; k < 40; k++) {
      const items = list.filter(c => !['Overlay', 'Disabled'].includes(c.role)).map(c => ({ id: c.id, name: c.name, hex: val(c, t), role: c.role })), iss = cvdIssues(items); if (!iss.length) return;
      const avoid = new Set(list.filter(c => c.locked).map(c => c.id)); let changed = false;
      for (const x of iss) { const f = cvdFix(x, items, bgFor(list, t), avoid); if (!f) continue; const ref = list.find(c => c.id === f.color.id); if (t === 'dark') ref.dk = f.hex; else ref.hex = f.hex; changed = true; break }
      /* nothing fixable in this round */
      if (!changed) return;
    }
  };
  pass('light'); deriveDark(list, sys); if (sys ? RZ.themes.dark : false) pass('dark');
}

const rzScore = (list, sys) => (sys ? themesOn() : ['light']).reduce((n, t) => n + cvdIssues(list.filter(c => !['Overlay', 'Disabled'].includes(c.role)).map(c => ({ id: c.id, name: c.name, hex: val(c, t), role: sys ? c.role : '' }))).length, 0);
/* Generate a palette. With the color blindness box ticked, try several times and keep the first palette with no confusable pairs, or the best one found. */
function rzGenerate(list, sys) {
  const one = () => { sys ? genSystem(list) : genRandom(list); deriveDark(list, sys) };
  if (!RZ.cvd) return one();
  let best = null;
  for (let i = 0; i < 40; i++) {
    one(); rzCvdSafe(list, sys); const n = rzScore(list, sys);
    if (!best || n < best.n) best = { n, s: list.map(c => ({ hex: c.hex, dk: c.dk })) }; if (n === 0) break;
  }
  list.forEach((c, i) => { c.hex = best.s[i].hex; c.dk = best.s[i].dk });
}

/* ---------- limits, shown the same way as in Design Systems ---------- */
function limitRows(rows) {
  return `<ul class="lim">${rows.map(([label, n, L]) => { const rec = L.rec || L.max, st = n < L.min ? ['bad', 'Below the minimum'] : n > L.max ? ['bad', 'Over the maximum'] : n > rec ? ['warn', 'Above recommended'] : ['ok', 'In the healthy range']; return `<li class="${st[0]}"><b>${label}</b><span class="n">${n}</span><span class="r">min ${L.min} · recommended up to ${rec} · max ${L.max}</span><em>${st[0] === 'ok' ? TICK : '<span aria-hidden="true">!</span>'} ${st[1]}</em></li>` }).join('')}</ul>`;
}
const cnt = (list, grp) => list.filter(c => grp.includes(c.role)).length;

/* ---------- add to a design system ---------- */
async function addColorsToSystem(sel, items, source) {
  let s, isNew = false;
  if (sel.value === '__new') { const n = await ask({ title: 'Name your design system', input: { label: 'Name', value: 'My design system' }, confirm: 'Create' }); if (!n) return null; s = newSystem({ name: n }); isNew = true }
  else s = S.systems.find(x => x.id === sel.value);
  if (!s) { toast('Pick a design system first.'); return null }
  /* Keep both themes: the light value and the dark one. */
  const setDark = (c, i) => { if (i.dark) { c.dark = i.dark; c.darkAuto = false } else c.darkAuto = true };
  const clash = [...new Set(items.filter(i => i.role !== 'Other' && s.colors.some(c => c.role === i.role && c.hex !== i.hex)).map(i => i.role))];
  if (clash.length && !isNew && !(await ask({ title: 'Replace existing colors?', body: `${s.name} already has ${clash.join(', ')}. Those will change to the new colors. Other colors stay as they are.`, confirm: 'Replace' }))) return null;
  if (isNew) S.systems.push(s);
  items.forEach(i => {
    const ex = i.role !== 'Other' && s.colors.find(c => c.role === i.role);
    const same = ex || s.colors.find(c => c.hex === i.hex && c.role === i.role);
    if (same) { setDark(same, i); if (ex) { ex.hex = i.hex; ex.source = source; delete ex.seed } } else { const c = { id: uid(), name: i.name, hex: i.hex, role: i.role, source }; setDark(c, i); s.colors.push(c) }
  });
  sortColors(s); S.last = s.id; S.active = s.id; saveStore(); toast('Added to ' + s.name);
  return s;
}
const sortRoles = list => { const idx = r => { const i = ROLES.indexOf(r); return i < 0 ? 999 : i }; list.sort((a, b) => idx(a.role) - idx(b.role)) };

const PENCIL = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
/* Text is checked on Background, Surface and Surface variant; Inverse text on Primary; the rest on Background. Each theme shown is checked. */
function ratioLine(c, t, list, sys, both) {
  if (!sys || c.role === 'Background') return '';
  const on = r => list.find(x => x.role === r), hit = (...roles) => roles.map(on).filter(Boolean);
  let jobs = [];
  if (c.role === 'Text') jobs = [['Background', 4.5], ['Surface', 4.5], ['Surface variant', 4.5]].map(([n, need]) => [on(n), n, need]);
  else if (c.role === 'Inverse text') jobs = [[on('Primary'), 'Primary', 4.5]];
  else if ([...BRAND, ...FEEDBACK, 'Text secondary', 'Link', 'Border'].includes(c.role)) jobs = [[on('Background') || { hexOnly: true }, 'Background', c.role === 'Border' ? 3 : 4.5]];
  void hit;
  return jobs.filter(([o]) => o).map(([o, n, need]) => { const bg = o.hexOnly ? bgFor(list, t) : val(o, t), r = ratio(val(c, t), bg), ok = trunc2(r) >= need;
    return `<p class="rz-r ${ok ? 'pass' : 'fail'}" data-th="${t}">${ok ? TICK : CROSS} ${fmtRatio(r)}:1${both ? ' ' + THEME_NAME[t] : ''} on ${n}${ok ? '' : ' (needs ' + need + ':1)'}</p>`;
  }).join('');
}
function renderRandomizer(el) {
  rzInit(); RZ_EL = el;
  const rerender = f => { renderRandomizer(el); if (f) { const t = $(f, el); if (t) t.focus() } };
  const list = rzList(), sys = RZ.mode === 'system', TH = sys ? themesOn() : ['light'], both = TH.length > 1;
  const snap = () => { RZ.hist.push({ mode: RZ.mode, s: JSON.stringify(list) }); if (RZ.hist.length > 30) RZ.hist.shift() };
  const seg = (name, v, opts) => `<div class="seg" role="radiogroup" aria-label="${name}">${opts.map(([k, l]) => `<button type="button" role="radio" aria-checked="${v === k}" data-${name.toLowerCase()}="${k}">${l}</button>`).join('')}</div>`;
  const chromatic = list.filter(isChromatic), fams = [...new Set(chromatic.map(c => famOf(c.hex)))];
  let h = `<p class="lede">Randomize a palette, lock the colors you like, and keep going until it feels right. Locked colors stay put. The hues below always come from the palette you just made. Everything is saved in this browser.</p>
  <div class="rz-top"><div class="rz-g"><span class="f-t" id="rz-out-l">Output</span>${seg('Mode', RZ.mode, [['system', 'For a design system'], ['random', 'Completely random']])}</div>
  ${sys ? `<fieldset class="themes rz-g"><legend class="f-t">Theme</legend><label class="chk"><input type="checkbox" data-theme="light" ${RZ.themes.light ? 'checked' : ''}> Light</label><label class="chk"><input type="checkbox" data-theme="dark" ${RZ.themes.dark ? 'checked' : ''}> Dark</label></fieldset>` : ''}
  <div class="rz-g">${cfmtSelect()}</div>
  <div class="rz-g rz-cvd"><span class="f-t">Color blindness</span><label class="chk"><input type="checkbox" data-cvdsafe ${RZ.cvd ? 'checked' : ''}> Avoid colors color-blind people may confuse</label><small>${RZ.cvd ? 'Randomizing adjusts lightness so no two colors look alike to any type of color blindness.' : 'Unticked: a random result may include colors some people cannot tell apart.'} <a href="#/guide/color-blindness">Read more</a></small></div></div>
  <div class="rz-actions"><button class="btn cx-btn" type="button" data-act="extract">${PIPETTE_ICON}Color Extract</button><div class="rz-go"><button class="btn" data-act="undo" type="button" ${RZ.hist.length ? '' : 'disabled'}>Undo</button><button class="btn solid big" data-act="random" type="button">Randomize</button></div></div>
  <p class="note">${sys ? 'Each role gets a color that fits its job, and text-like roles are adjusted to pass WCAG AA on the Background. Tick Light, Dark or both: the dark version of each color is the accessible opposite of the light one (a white Background becomes near-black). Lock a Primary, Secondary or Accent and the rest will match its hue.' : 'Every color is random and spread around the color wheel. Roles are not assigned, so they are added to a design system as Other.'} The randomizer follows simple color rules; it is not an AI model.</p>`;
  h += `<h2 class="h3">Palette</h2><p class="note">Tap a color to edit it. The ratio and color code update as you drag.</p>`;
  h += sys ? limitRows([['Brand colors', cnt(list, BRAND), LIMITS.brand], ['Neutrals', cnt(list, NEUTRAL), LIMITS.neutral], ['Feedback colors', cnt(list, FEEDBACK), LIMITS.feedback], ['All colors', list.length, LIMITS.colors]]) : `<p class="note"><b>${list.length} colors.</b> Minimum 2, maximum 12. Design systems usually settle on 6 to 16 colors in total (recommended up to ${LIMITS.colors.rec}).</p>`;
  h += `<ul class="rz-grid ${both ? 'two' : ''}" aria-label="Palette">${list.map(c => {
    return `<li class="rz-card" data-id="${c.id}"><div class="rz-sws">${TH.map(t => { const v = val(c, t); return `<label class="rz-sw" data-th="${t}" style="background:${esc(v)};--ink:${inkOn(v)}"><input type="color" class="rz-pick" data-edit="${c.id}" data-th="${t}" value="${esc(v)}" aria-label="Edit ${esc(c.name)} ${both ? THEME_NAME[t].toLowerCase() + ' ' : ''}color. Currently ${esc(fmtColor(v))}"><span class="rz-pen" aria-hidden="true">${PENCIL}</span>${c.locked && t === TH[0] ? '<em>Locked</em>' : ''}</label>` }).join('')}</div>
    <div class="rz-info">${TH.map(t => `<div class="rz-i" data-th="${t}"><b>${esc(c.name)}</b>${sys && c.role !== c.name ? `<small>${esc(c.role)}</small>` : ''}<span class="rz-hex">${esc(fmtColor(val(c, t)))}</span>${sys ? `<small>${THEME_NAME[t]}</small>` : ''}</div>`).join('')}</div>
    ${TH.map(t => ratioLine(c, t, list, sys, both)).join('') || '<p class="rz-r"> </p>'}
    <div class="rz-bar"><button type="button" class="ib" data-lock="${c.id}" aria-pressed="${c.locked}" aria-label="Lock ${esc(c.name)}" title="${c.locked ? 'Unlock' : 'Lock'}">${c.locked ? '🔒' : '🔓'}</button>${TH.map(t => `<button type="button" class="ib" data-copyhex="${c.id}" data-th="${t}" aria-label="Copy ${esc(c.name)} ${both ? THEME_NAME[t].toLowerCase() + ' ' : ''}color code">Copy${both ? ' ' + THEME_NAME[t][0] : ''}</button>`).join('')}<button type="button" class="ib" data-remove="${c.id}" aria-label="Remove ${esc(c.name)}" title="Remove">✕</button></div></li>`;
  }).join('')}</ul>`;
  h += TH.map(t => cvdNotice(list.filter(c => !['Overlay', 'Disabled'].includes(c.role)).map(c => ({ name: c.name, hex: val(c, t), role: sys ? c.role : '' })), both ? THEME_NAME[t] : '')).join('');
  if (sys) {
    const avail = ROLES.filter(r => (r === 'Other' || !list.some(c => c.role === r)) && !(BRAND.includes(r) && cnt(list, BRAND) >= LIMITS.brand.max) && !(NEUTRAL.includes(r) && cnt(list, NEUTRAL) >= LIMITS.neutral.max) && !(FEEDBACK.includes(r) && cnt(list, FEEDBACK) >= LIMITS.feedback.max));
    h += `<div class="row rz-add">${list.length < LIMITS.colors.max && avail.length ? `<label class="f"><span class="f-t">Add another color</span><select id="rz-role">${avail.map(r => `<option>${r}</option>`).join('')}</select></label><button class="btn" data-act="add" type="button">Add color</button>` : `<p class="note" role="status">${list.length >= LIMITS.colors.max ? `You have reached the maximum of ${LIMITS.colors.max} colors.` : 'Every role that fits is already in the palette.'} Remove one to add another.</p>`}</div>`;
  } else h += `<div class="row rz-add"><button class="btn" data-act="dec" type="button" ${list.length <= 2 ? 'disabled' : ''}>Fewer colors</button><button class="btn" data-act="inc" type="button" ${list.length >= 12 ? 'disabled' : ''}>More colors</button><span class="note">Minimum 2, maximum 12.</span></div>`;
  h += `<div class="row"><button class="btn" data-act="copycss" type="button">Copy CSS variables</button><button class="btn" data-act="copyhex" type="button">Copy color codes${both ? ' (Light)' : ''}</button></div>
  <div class="panel addrow"><h2 style="font-size:16px;margin:0 0 8px">Add to a design system</h2><div class="row" style="margin:0;align-items:end"><label class="f" style="min-width:220px"><span class="f-t">Design system</span><select id="rz-sys">${sysOptions()}</select></label><button class="btn solid" data-act="rz-sys-go" type="button">Add to design system</button><span class="empty" id="rz-sys-msg" role="status"></span></div>${sys ? `<p class="note" style="margin:8px 0 0">Design systems keep a Light and a Dark value for each color, so both are added.</p>` : ''}</div>`;

  /* ----- hues of this palette ----- */
  h += `<h2 class="h3">Hues of this palette</h2><p class="note">A hue is a color family, like red or blue. These are the families your palette uses. Each color shows its shade scale with the closest shade to ${sys ? 'its light and dark versions' : 'its light and dark versions'} marked, so you can see what it is for and what replaces it in the other theme. Click a hue below to add that family to the palette, or click a used one to remove it.</p>
  <div class="huegrid" role="group" aria-label="Hues">${HUES.map(([n, d]) => { const on = fams.includes(n), full = !on && fams.length >= HUE_LIMITS.max; return `<button type="button" class="huechip" data-hue="${n}" aria-pressed="${on}" ${full ? 'disabled' : ''}><i style="background:${h2x(d, .75, .5)}"></i>${n}</button>` }).join('')}</div>
  ${limitRows([['Hues in use', fams.length, HUE_LIMITS]])}<p class="note">Guidance from published design-system writing (<a href="https://www.uxpin.com/studio/blog/choose-color-pallete/" target="_blank" rel="noopener">UXPin</a> suggests 5 to 7 base hues). Fewer than 3 leaves no room for brand plus success and danger. These are sensible limits, not rules.</p>
  <ul class="hue-list">${chromatic.map(c => {
    const q = hsl(c.hex), qd = hsl(c.dk), s0 = Math.max(.35, Math.min(.9, q.s)), sc = STEPS.map((st, i) => ({ step: st, hex: h2x(q.h, s0, STEP_L[i]) })), near = l => sc.reduce((a, b) => Math.abs(STEP_L[STEPS.indexOf(b.step)] - l) < Math.abs(STEP_L[STEPS.indexOf(a.step)] - l) ? b : a), L = near(q.l), D = near(qd.l), fam = famOf(c.hex);
    const rows = (sys ? themesOn() : ['light', 'dark']).map(t => { const v = val(c, t), r = ratio(v, bgFor(list, t)); return `<div><span class="eyebrow">${THEME_NAME[t]} mode${t === 'dark' ? ' (inverse)' : ''}</span><p><i class="sq" style="background:${esc(v)}"></i> ${esc(fmtColor(v))} · closest shade <b>${(t === 'dark' ? D : L).step}</b></p><p class="${r >= 3 ? 'pass' : 'fail'}">${r >= 4.5 ? TICK : r >= 3 ? '<span aria-hidden="true">~</span>' : CROSS} ${fmtRatio(r)}:1 on ${sys ? 'Background' : t === 'dark' ? DARK_BG : 'white'}${r >= 4.5 ? '' : r >= 3 ? ' (large text and UI only)' : ' (too low)'}</p></div>` }).join('');
    return `<li class="hue-card"><div class="hue-head"><i class="dot" style="background:${esc(c.hex)}"></i><h3>${fam}</h3><span class="tag">${esc(c.name)}</span>${sys ? `<label class="f"><span class="sr">Role for ${esc(c.name)}</span><select data-huerole="${c.id}" aria-label="Role for ${esc(c.name)}">${ROLES.filter(r => !NEUTRAL.includes(r)).map(r => `<option ${r === c.role ? 'selected' : ''}>${r}</option>`).join('')}</select></label>` : ''}</div>
    ${sys ? `<p class="note" style="margin:6px 0">${esc(c.role)}: ${ROLE_USE[c.role] || ''}${FEEDBACK.includes(c.role) ? ' Pair it with an icon or text, never color alone.' : ''}</p>` : ''}
    <div class="scale" role="img" aria-label="${fam} shades from 50 to 900. Light mode is closest to ${L.step}, dark mode is closest to ${D.step}.">${sc.map(x => `<div style="background:${x.hex};color:${inkOn(x.hex)}"><span>${x.step}</span>${x.step === L.step && (!sys || RZ.themes.light) ? '<b>Light</b>' : ''}${x.step === D.step && (!sys || RZ.themes.dark) ? '<b>Dark</b>' : ''}</div>`).join('')}</div><div class="modes">${rows}</div></li>`
  }).join('') || '<li class="note">This palette has no colored roles yet.</li>'}</ul>
  <div class="row"><button class="btn" data-act="copyhuecss" type="button">Copy hue scales as CSS variables</button></div>`;
  el.innerHTML = h; upgradeSelects(el); saveRz(); wireCfmt(el, () => rerender());

  /* ----- events ----- */
  $$('[data-mode]', el).forEach(b => b.onclick = () => { RZ.mode = b.dataset.mode; rerender('[data-mode="' + RZ.mode + '"]') });
  $$('input[data-theme]', el).forEach(i => i.onchange = () => { RZ.themes[i.dataset.theme] = i.checked; if (!RZ.themes.light && !RZ.themes.dark) { RZ.themes[i.dataset.theme] = true; toast('Keep at least one theme ticked.') } rerender('[data-theme="' + i.dataset.theme + '"]') });
  $$('input[data-cvdsafe]', el).forEach(i => i.onchange = () => { RZ.cvd = i.checked; saveRz(); rerender('[data-cvdsafe]') });
  const act = (a, fn) => $$('[data-act="' + a + '"]', el).forEach(b => b.onclick = fn);
  act('extract', () => openColorExtract({}));
  act('random', () => { snap(); rzGenerate(list, sys); if (list.every(c => c.locked)) toast('Every color is locked. Unlock one to randomize.'); rerender('[data-act="random"]') });
  act('undo', () => { const x = RZ.hist.pop(); if (!x) return; if (x.mode === 'system') RZ.sys = JSON.parse(x.s); else RZ.rand = JSON.parse(x.s); RZ.mode = x.mode; rerender('[data-act="random"]') });
  /* Adding a color should not change the others, so lock them while the new one is generated. */
  const addOne = c => { snap(); const o = list.map(x => x.locked); list.forEach(x => x.locked = true); list.push(c); rzGenerate(list, sys); list.forEach((x, i) => { if (i < o.length) x.locked = o[i] }); if (sys) sortRoles(list); deriveDark(list, sys) };
  act('add', () => { const r = $('#rz-role', el).value; const c = mkc(r, r === 'Other' ? 'Other ' + (list.filter(x => x.role === 'Other').length + 1) : r); addOne(c); rerender('[data-lock="' + c.id + '"]') });
  act('inc', () => { const c = mkc('Other', 'Color ' + (list.length + 1)); addOne(c); rerender('[data-act="inc"]') });
  act('dec', () => { snap(); const c = [...list].reverse().find(x => !x.locked) || list[list.length - 1]; list.splice(list.indexOf(c), 1); rerender('[data-act="dec"]') });
  $$('[data-lock]', el).forEach(b => b.onclick = () => { const c = list.find(x => x.id === b.dataset.lock); c.locked = !c.locked; if (!c.locked) { c.dkLock = false; deriveDark(list, sys) } rerender('[data-lock="' + c.id + '"]') });
  $$('[data-remove]', el).forEach(b => b.onclick = () => { if (list.length <= 1) return toast('Keep at least one color.'); snap(); const i = list.findIndex(x => x.id === b.dataset.remove); list.splice(i, 1); deriveDark(list, sys); const n = list[Math.min(i, list.length - 1)]; rerender(n ? '[data-remove="' + n.id + '"]' : null) });
  $$('[data-copyhex]', el).forEach(b => b.onclick = () => { const c = list.find(x => x.id === b.dataset.copyhex), v = val(c, b.dataset.th); copy(fmtColor(v), c.name + ' ' + fmtColor(v)) });
  /* Tapping a swatch opens the browser's color picker. Everything on the page updates while the color is dragged, without waiting for the picker to close. */
  const liveUpdate = () => $$('.rz-card', el).forEach(card => {
    const c = list.find(x => x.id === card.dataset.id); if (!c) return;
    TH.forEach(t => { const v = val(c, t), sw = $('.rz-sw[data-th="' + t + '"]', card), inf = $('.rz-i[data-th="' + t + '"] .rz-hex', card), pk = $('input', sw); sw.style.background = v; sw.style.setProperty('--ink', inkOn(v)); if (pk !== document.activeElement || pk.value !== v) pk.value = v; pk.setAttribute('aria-label', 'Edit ' + c.name + ' ' + (both ? t + ' ' : '') + 'color. Currently ' + fmtColor(v)); inf.textContent = fmtColor(v); const old = $('.rz-r[data-th="' + t + '"]', card), nw = ratioLine(c, t, list, sys, both); if (old && nw) { const d = document.createElement('div'); d.innerHTML = nw; old.className = d.firstChild.className; old.innerHTML = d.firstChild.innerHTML } });
  });
  $$('input[data-edit]', el).forEach(i => {
    const c = list.find(x => x.id === i.dataset.edit), t = i.dataset.th;
    i.oninput = () => { if (t === 'dark') { c.dk = i.value.toLowerCase(); c.dkLock = true } else { c.hex = i.value.toLowerCase(); deriveDark(list, sys) } c.locked = true; liveUpdate(); saveRz() };
    i.onchange = () => rerender('[data-edit="' + c.id + '"][data-th="' + t + '"]');
  });
  /* Same names as a design system export (code/tokens.css). */
  const cssNames = () => { const unique = uniqueNamer(), seen = new Set(); return list.map((c, k) => { const semantic = sys && ROLE_VAR[c.role]; if (semantic && !seen.has(c.role)) { seen.add(c.role); return semantic } return 'color-custom-' + unique(slug(sys ? c.name : 'Color ' + (k + 1))) }) };
  act('copycss', () => { const names = cssNames(), one = t => names.map((n, k) => `--${n}: ${val(list[k], t)};`); copy(TH.length === 2 ? ':root {\n  ' + one('light').join('\n  ') + '\n}\n[data-theme="dark"] {\n  ' + one('dark').join('\n  ') + '\n}' : ':root {\n  ' + one(TH[0]).join('\n  ') + '\n}', 'CSS variables') });
  act('copyhex', () => copy(list.map(c => fmtColor(val(c, TH[0]))).join('\n'), 'color codes'));
  act('rz-sys-go', async () => { const s = await addColorsToSystem($('#rz-sys', el), list.map(c => ({ role: sys ? c.role : 'Other', name: c.name, hex: c.hex, dark: c.dk })), 'Color randomizer'); if (s) { rerender(); $('#rz-sys-msg', el).innerHTML = `${CHECK} Added to ${esc(s.name)}. <a href="#/systems">Open it</a>` } });
  /* hues */
  $$('[data-hue]', el).forEach(b => b.onclick = () => {
    const n = b.dataset.hue, deg = HUES.find(x => x[0] === n)[1], same = chromatic.filter(c => famOf(c.hex) === n);
    if (same.length) { if (list.length <= 1) return; snap(); list.splice(list.indexOf(same[same.length - 1]), 1); deriveDark(list, sys); return rerender('[data-hue="' + n + '"]') }
    let c;
    if (sys) {
      const used = list.map(x => x.role), role = ['Primary', 'Secondary', 'Accent', 'Tertiary', 'Info', 'Success', 'Warning', 'Danger'].find(r => !used.includes(r) && !(BRAND.includes(r) && cnt(list, BRAND) >= LIMITS.brand.max) && !(FEEDBACK.includes(r) && cnt(list, FEEDBACK) >= LIMITS.feedback.max)) || 'Other';
      if (list.length >= LIMITS.colors.max) return toast('The palette is at its maximum of ' + LIMITS.colors.max + ' colors. Remove one first.');
      c = mkc(role, role === 'Other' ? 'Other ' + (list.filter(x => x.role === 'Other').length + 1) : role);
    } else { if (list.length >= 12) return toast('The palette is at its maximum of 12 colors.'); c = mkc('Other', 'Color ' + (list.length + 1)) }
    snap(); c.hex = fx(h2x(deg, .72, .45), bgFor(list, 'light'), 4.5); list.push(c); if (sys) sortRoles(list); deriveDark(list, sys); rerender('[data-hue="' + n + '"]');
  });
  $$('select[data-huerole]', el).forEach(s => s.addEventListener('change', () => { const c = list.find(x => x.id === s.dataset.huerole); snap(); c.role = s.value; c.name = s.value; sortRoles(list); deriveDark(list, sys); rerender('[data-huerole="' + c.id + '"]') }));
  act('copyhuecss', () => { const unique = uniqueNamer(); copy(':root {\n' + chromatic.map((c, k) => { const nm = unique(sys ? kebab(c.role) : 'color-' + (k + 1)); return STEPS.map((st, i) => `  --color-ramp-${nm}-${st}: ${rampHex(c.hex, i)};`).join('\n') }).join('\n') + '\n}', 'hue scales') });
}
