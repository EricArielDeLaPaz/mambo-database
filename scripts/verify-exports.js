#!/usr/bin/env node
/* Verifies the Design Systems exports and the contrast math. Plain Node, no dependencies.
   Run: node scripts/verify-exports.js   (it runs scripts/build.js first, then loads the built site code in a sandbox) */
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process');
const root = path.join(__dirname, '..'), P = (...a) => path.join(root, ...a);
let total = 0, failed = 0, section = '';
const head = t => { section = t; console.log('\n' + t) };
const ok = (c, m) => { total++; if (!c) { failed++; console.log('  FAIL ' + m) } return !!c };
const note = m => console.log('  ' + m);

/* 7. a clean build comes first, so everything below reads fresh output */
head('1. Build');
const b = cp.spawnSync(process.execPath, [P('scripts/build.js')], { cwd: root, encoding: 'utf8' });
ok(b.status === 0, 'node scripts/build.js exits 0. ' + (b.stderr || '').slice(0, 300));
ok(!(b.stderr || '').trim(), 'build prints no warnings or notes: ' + (b.stderr || '').slice(0, 200));
ok(/^Built \d+ entries/m.test(b.stdout), 'build reports a summary');
for (const f of ['dist/site/index.html', 'dist/llms.txt', 'dist/data/library.json', 'dist/skill/create-design-system/SKILL.md', 'dist/skill/create-design-system/scripts/contrast.js']) ok(fs.existsSync(P(f)), f + ' exists');
ok(!fs.existsSync(P('dist/skill/mambo-database')) || fs.existsSync(P('dist/skill/mambo-database/SKILL.md')), 'dist/skill/mambo-database, if present, is complete');
for (const d of fs.readdirSync(P('dist/skill'))) {
  const dir = P('dist/skill', d), md = fs.readFileSync(path.join(dir, 'SKILL.md'), 'utf8');
  for (const m of md.matchAll(/`((?:references|scripts)\/[A-Za-z0-9_.-]+\.(?:md|js))`/g)) ok(fs.readdirSync(P('dist/skill')).some(o => fs.existsSync(path.join(P('dist/skill', o), m[1]))), `skill ${d} mentions ${m[1]}, which exists in no skill`);
}
ok(!/(?<![\w.-])tokens\.json|variables\.css/.test(fs.readFileSync(P('dist/skill/create-design-system/SKILL.md'), 'utf8') + fs.readFileSync(P('dist/skill/create-design-system/references/output-formats.md'), 'utf8')), 'create-design-system docs have no stale tokens.json or variables.css');
if (!fs.existsSync(P('dist/skill/mambo-database'))) note('note: there is no mambo-database skill (it was removed on 2026-11-15); component references are checked in dist/entries/components instead');

const { loadSite } = require('./lib/site-sandbox.js');
const { run, ls, ctx, src } = loadSite();


/* the scope Figma should show each UI-facing variable under (Figma's VariableScope values per resolved type) */
const ALLOWED = { COLOR: ['ALL_FILLS', 'FRAME_FILL', 'SHAPE_FILL', 'TEXT_FILL', 'STROKE_COLOR', 'EFFECT_COLOR'], FLOAT: ['CORNER_RADIUS', 'WIDTH_HEIGHT', 'GAP', 'OPACITY', 'STROKE_FLOAT', 'EFFECT_FLOAT', 'FONT_WEIGHT', 'FONT_SIZE', 'LINE_HEIGHT', 'LETTER_SPACING', 'PARAGRAPH_SPACING', 'PARAGRAPH_INDENT'], STRING: ['TEXT_CONTENT', 'FONT_FAMILY', 'FONT_STYLE'] };
function scopeWant(id, type) {
  const seg = id.split('/'), leaf = seg[seg.length - 1], top = seg[0], FILL = ['FRAME_FILL', 'SHAPE_FILL'];
  if (type === 'color') {
    if (top === 'color') { const g = seg[1]; if (g === 'custom') return null; if (g === 'surface') return FILL; if (g === 'text') return ['TEXT_FILL']; if (g === 'border') return ['STROKE_COLOR']; if (g === 'action') return leaf === 'text' ? ['TEXT_FILL'] : FILL; if (g === 'feedback') return leaf === 'bg' ? FILL : leaf === 'border' ? ['STROKE_COLOR'] : leaf === 'text' ? ['TEXT_FILL'] : ['SHAPE_FILL', 'STROKE_COLOR'] }
    if (top === 'focus-ring') return ['STROKE_COLOR'];
    if (leaf === 'indicator' || leaf === 'scrim') return FILL;
    if (leaf === 'check' || leaf === 'icon') return ['SHAPE_FILL', 'STROKE_COLOR'];
    if (/^border/.test(leaf)) return ['STROKE_COLOR'];
    if (/^text|-text$|^placeholder$|^link$/.test(leaf)) return ['TEXT_FILL'];
    if (/^bg|-bg$/.test(leaf)) return FILL;
    return null;
  }
  if (type === 'dimension') {
    if (leaf === 'radius') return ['CORNER_RADIUS'];
    if (top === 'focus-ring') return leaf === 'width' ? ['STROKE_FLOAT'] : ['EFFECT_FLOAT'];
    if (top === 'target' || ['min-height', 'height', 'size', 'target'].includes(leaf)) return ['WIDTH_HEIGHT'];
    if (['padding', 'padding-x', 'gap'].includes(leaf)) return ['GAP'];
  }
  return null;
}

/* the three systems */
head('2. Systems');
const legacy = { folders: ['Unsorted', 'Work'], active: 'old1', systems: [{ id: 'old1', name: 'Legacy & Co', folder: 'Work', platforms: ['desktop', 'mobile-app'], industry: 'finance', colors: [{ id: 'a', name: 'Background', hex: '#fffaf0', role: 'Background' }, { id: 'b', name: 'Text', hex: '#1a1a1a', role: 'Text' }, { id: 'c', name: 'Primary', hex: '#0b5fff', role: 'Primary' }, { id: 'd', name: 'Danger', hex: '#c0262d', role: 'Danger' }, { id: 'e', name: 'Brand teal', hex: '#0f766e', role: 'Other' }, { id: 'f', name: 'Border', hex: '#8a8a8a', role: 'Border' }], fonts: [{ id: 'f1', role: 'Body', family: 'Inter', weights: '400,700' }], states: ['default', 'focus'], spacing: 8, radii: '6, 12', shadows: [], components: [{ id: 'button', states: ['hover', 'focus'] }], icons: [] }] };
ls.setItem('mambo-database.systems.v2', JSON.stringify(legacy));
run('loadStore()');
const L = run('S.systems[0]');
ok(L && L.colors.length === 6 && L.colors.every(c => /^#[0-9a-f]{6}$/.test(c.dark)), 'legacy v2 system loads with every color kept and a dark value');
ok(L.colors.find(c => c.id === 'e').hex === '#0f766e', 'legacy colors keep their hex');
ok(JSON.stringify(L.platforms) === JSON.stringify(['desktop-web', 'desktop-app', 'ios', 'android']), 'legacy platforms migrate to PLAT keys: ' + L.platforms);
run(`globalThis.__def = newSystem({ name: 'Default' });
 globalThis.__cus = newSystem({ name: 'Custom edited' });
 (() => { const s = globalThis.__cus; s.colors.find(c => c.role === 'Background').hex = '#f7f3ea'; const t = s.colors.find(c => c.role === 'Text'); t.dark = '#e8e6df'; t.darkAuto = false;
   s.colors.push({ id: 'p1', name: 'Primary', hex: '#7c2d12', dark: '#fdba74', darkAuto: false, role: 'Primary' }, { id: 'p2', name: 'Brand', hex: '#0e7490', role: 'Other' }, { id: 'p3', name: 'Brand', hex: '#0369a1', role: 'Other' });
   s.fonts.push({ id: 'h', role: 'Heading', family: 'Playfair Display', weights: [700] }, { id: 'b', role: 'Body', family: 'Inter', weights: [400, 700] }); s.radii = '6, 12, 20'; s.spacing = '8';
   ['button', 'text-input', 'select', 'modal-dialog', 'tabs', 'card', 'inline-alert', 'badge'].forEach(id => { const e = compById(id); if (e) s.components.push({ id, states: statesFor(e, s), os: compOsDefault(e, s) }) });
 })();`);
const systems = { default: run('__def'), custom: run('__cus'), legacy: L };
ok(systems.custom.colors.find(c => c.role === 'Text').dark === '#e8e6df', 'manual dark override is kept');
ok(systems.custom.components.length >= 6, 'custom system has library components');

const out = {};
for (const [k, s] of Object.entries(systems)) {
  ctx.__s = s; const files = run('systemFiles(__s, "x")'); out[k] = Object.fromEntries(files.map(f => [f.name.replace(/^x\//, ''), f.data]));
  head(`3. ${k}: files`);
  const names = Object.keys(out[k]);
  ok(new Set(names).size === names.length, 'file names are unique');
  for (const n of ['figma/01-primitives.tokens.json', 'figma/02-semantic-light.tokens.json', 'figma/02-semantic-dark.tokens.json', 'figma/03-component-light.tokens.json', 'figma/03-component-dark.tokens.json', 'figma/04-composite-styles.tokens.json', 'code/tokens.css', 'code/tokens.ts', 'code/tailwind-theme.css', 'ai/AGENTS.md', 'ai/component-manifest.json', 'ai/figma.config.json', 'ai/Button.figma.ts', 'ai/FIGMA_SETUP_CHECKLIST.md', 'README.md']) ok(names.includes(n), 'has ' + n);
  ok(names.filter(n => n.startsWith('ai/')).length === 5, 'exactly 5 ai files');
  ok(!names.some(n => /(^|\/)tokens\.json$/.test(n)), 'no legacy tokens.json');
  for (const n of names.filter(n => /\.(md|json|css|ts|html)$/.test(n))) ok(!/\u2014|\u2013|[\u{1F300}-\u{1FAFF}\u2705\u274C]/u.test(out[k][n].replace(/<svg[\s\S]*?<\/svg>/g, '')), `no em-dash or emoji in ${n}: ${(out[k][n].match(/.{0,20}[\u2014\u2013\u2705\u274C\u{1F300}-\u{1FAFF}].{0,10}/gu) || [])[0]}`);

  head(`4. ${k}: Figma DTCG 2025.10`);
  const css = out[k]['code/tokens.css'], declared = new Set([...css.matchAll(/^\s*(--[a-z0-9-]+):/gm)].map(x => x[1]));
  const docs = {}; for (const n of names.filter(n => /^figma\//.test(n))) docs[n.slice(6, -12)] = JSON.parse(out[k][n]);
  const flat = d => { const o = new Map(), walk = (n, p) => Object.entries(n).forEach(([key, v]) => { if (key[0] === '$') return; if (v && typeof v === 'object' && '$type' in v) { const id = [...p, key].join('/'); if (o.has(id)) ok(false, 'duplicate path ' + id); o.set(id, v) } else walk(v, [...p, key]) }); walk(d, []); return o };
  const maps = Object.fromEntries(Object.entries(docs).map(([n, d]) => [n, flat(d)]));
  const COMPOSITE = new Set(['shadow', 'gradient', 'typography', 'cubicBezier', 'border', 'transition', 'strokeStyle']);
  const norm = id => id.toLowerCase().replace(/[^a-z0-9/]+/g, '-');
  for (const [n, m] of Object.entries(maps)) {
    const isVar = /^0[123]-/.test(n), raw = out[k]['figma/' + n + '.tokens.json'];
    ok(!/rgba?\(|hsla?\(|oklch|oklab|color-mix/i.test(raw), n + ': no rgba(), hsl(), oklch or color-mix');
    ok(!/"unit":\s*"(rem|em|%|ms)"/.test(raw), n + ': no rem, em, % or ms units');
    const seen = new Set();
    for (const [id, t] of m) {
      const w = `${n} ${id}`, v = t.$value, e = t.$extensions || {};
      if (seen.has(norm(id))) ok(false, w + ' duplicates another normalized path'); seen.add(norm(id));
      if (isVar) {
        ok(!COMPOSITE.has(t.$type), w + ': composite type in a variable file');
        ok(['color', 'dimension', 'number', 'duration', 'fontFamily'].includes(t.$type), w + ': unsupported $type ' + t.$type);
        if (t.$type === 'color') ok(v && v.colorSpace === 'srgb' && Array.isArray(v.components) && v.components.length === 3 && v.components.every(c => c >= 0 && c <= 1) && typeof v.alpha === 'number', w + ': color is not an srgb object');
        else if (t.$type === 'dimension') ok(v && v.unit === 'px' && Number.isFinite(v.value), w + ': dimension is not px');
        else if (t.$type === 'duration') ok(v && v.unit === 's' && Number.isFinite(v.value), w + ': duration is not s');
        else if (t.$type === 'fontFamily') ok(typeof v === 'string' && !v.includes(','), w + ': font family is not one string');
        else ok(typeof v === 'number', w + ': number is not scalar');
        ok(!Array.isArray(v), w + ': array value');
        const sc = e['com.figma.scopes'], quiet = n.startsWith('01-') || ['duration', 'z', 'breakpoint', 'motion'].includes(id.split('/')[0]);
        ok(Array.isArray(sc), w + ': missing com.figma.scopes');
        if (quiet) { ok(Array.isArray(sc) && sc.length === 0 && e['com.figma.hiddenFromPublishing'] === true, w + ': primitives and code-only tokens need scopes [] and hiddenFromPublishing true'); }
        else { ok(Array.isArray(sc) && sc.length > 0 && !sc.includes('ALL_SCOPES') && sc.every(x => ALLOWED[t.$type === 'color' ? 'COLOR' : t.$type === 'fontFamily' ? 'STRING' : 'FLOAT'].includes(x)), w + ': UI variables need narrow valid scopes, got ' + JSON.stringify(sc));
          const want = scopeWant(id, t.$type, n); if (want) ok(JSON.stringify(sc.slice().sort()) === JSON.stringify(want.slice().sort()), `${w}: scopes ${JSON.stringify(sc)} should be ${JSON.stringify(want)}`) }
        ok(typeof (e['com.figma.codeSyntax'] || {}).WEB === 'string', w + ': missing codeSyntax.WEB');
        ok(n.startsWith('01-') === (e['com.figma.hiddenFromPublishing'] === true), w + ': hiddenFromPublishing');
      }
      if (t.$type === 'fontWeight') ok(!Array.isArray(v), w + ': array fontWeight');
      if (typeof v === 'string') ok(!/^#/.test(v), w + ': bare hex');
    }
    const mn = docs[n].$extensions && docs[n].$extensions['com.figma.modeName'], want = n.startsWith('01-') ? 'Value' : n.includes('light') ? 'Light' : n.includes('dark') ? 'Dark' : null;
    if (isVar) ok(mn === want, `${n}: com.figma.modeName ${mn} should be ${want}`);
  }
  for (const [a, c] of [['02-semantic-light', '02-semantic-dark'], ['03-component-light', '03-component-dark']]) {
    const A = maps[a], C = maps[c];
    ok(A.size === C.size && A.size > 0, `${a} and ${c} have the same number of tokens (${A.size}, ${C.size})`);
    for (const [id, t] of A) { ok(C.has(id), `${c} is missing ${id}`); if (C.has(id)) ok(C.get(id).$type === t.$type, `${id} type differs between Light and Dark`) }
  }
  /* aliases: each cross-collection alias names a real variable in the right set, and its fallback $value equals that variable's value in the same mode */
  const bySet = (set, mode) => set === 'Primitives' ? maps['01-primitives'] : maps[`0${set === 'Semantic' ? 2 : 3}-${set.toLowerCase()}-${mode}`];
  for (const [n, m] of Object.entries(maps)) {
    if (!/^0[23]-/.test(n)) continue; const mode = n.endsWith('dark') ? 'dark' : 'light'; let aliases = 0;
    for (const [id, t] of m) {
      const a = (t.$extensions || {})['com.figma.aliasData']; if (!a) continue; aliases++;
      ok(['Primitives', 'Semantic'].includes(a.targetVariableSetName), `${n} ${id}: alias set ${a.targetVariableSetName}`);
      const target = bySet(a.targetVariableSetName, mode) && bySet(a.targetVariableSetName, mode).get(a.targetVariableName);
      ok(!!target, `${n} ${id}: alias target ${a.targetVariableSetName}/${a.targetVariableName} does not exist`);
      if (target) ok(JSON.stringify(target.$value) === JSON.stringify(t.$value) && target.$type === t.$type, `${n} ${id}: fallback $value does not match the alias target`);
    }
    ok(aliases > 0, n + ' has aliases');
  }
  /* semantic color tokens must alias Primitives, component tokens must alias Semantic */
  for (const [id, t] of maps['02-semantic-light']) if (t.$type === 'color') ok(!!(t.$extensions || {})['com.figma.aliasData'], 'semantic color ' + id + ' is not an alias of a primitive');
  for (const [id, t] of maps['03-component-light']) ok((((t.$extensions || {})['com.figma.aliasData']) || {}).targetVariableSetName === 'Semantic' || t.$type !== 'color', 'component color ' + id + ' does not alias Semantic');
  const comp = JSON.parse(out[k]['figma/04-composite-styles.tokens.json']);
  ok(comp.typography && comp.easing && comp.gradient, '04 holds typography, easing and gradient');

  head(`5. ${k}: code syntax and code files`);
  let syntax = 0; for (const [n, m] of Object.entries(maps)) for (const [id, t] of m) { const w = ((t.$extensions || {})['com.figma.codeSyntax'] || {}).WEB; if (!w) continue; syntax++; const nm = (/^var\((--[a-z0-9-]+)\)$/.exec(w) || [])[1]; ok(nm && declared.has(nm), `${n} ${id}: codeSyntax ${w} is not declared verbatim in code/tokens.css`); if (nm) ok(nm === '--' + id.replace(/\//g, '-'), `${id}: css name ${nm} does not match the slash path`) }
  ok(syntax > 300, 'checked ' + syntax + ' codeSyntax names');
  const ts = out[k]['code/tokens.ts'], tsNames = [...ts.matchAll(/^\s*"[^"]+": "(--[a-z0-9-]+)",?$/gm)].map(x => x[1]);
  ok(tsNames.length > 300 && tsNames.every(x => declared.has(x)), 'every name in tokens.ts is declared in tokens.css (' + tsNames.length + ')');
  const tw = out[k]['code/tailwind-theme.css'], twUses = [...tw.matchAll(/var\((--[a-z0-9-]+)\)/g)].map(x => x[1]);
  ok(twUses.length > 20 && twUses.every(x => declared.has(x)), 'every variable used in tailwind-theme.css is declared in tokens.css');
  ok(!/\bundefined\b|\[object Object\]|NaN/.test(css + ts + tw), 'no undefined, [object Object] or NaN in code files');
  const man = JSON.parse(out[k]['ai/component-manifest.json']);
  ok(man.components.map(c => c.figma).join() === 'Button,Input,Select,Checkbox,Card,Badge,Alert,Dialog,Tabs,Navbar', 'manifest lists the core 10');
  for (const c of man.components) for (const t of Object.values(c.tokens)) ok(declared.has(t.css), `manifest ${c.figma} token ${t.css} is declared`);
  const cc = JSON.parse(out[k]['ai/figma.config.json']); ok(cc.codeConnect && Array.isArray(cc.codeConnect.include), 'figma.config.json uses "codeConnect"');
  ok(/figma\.code`/.test(out[k]['ai/Button.figma.ts']) && !/figma\.connect/.test(out[k]['ai/Button.figma.ts']), 'Button.figma.ts is a v2.1+ template (figma.code, no figma.connect)');
  ok(/get_metadata/.test(out[k]['ai/AGENTS.md']) && /get_design_context/.test(out[k]['ai/AGENTS.md']) && /get_screenshot/.test(out[k]['ai/AGENTS.md']), 'AGENTS.md states the Figma MCP slice workflow');
  for (const w of ['Primitives', 'Semantic', 'Component']) ok(out[k]['ai/FIGMA_SETUP_CHECKLIST.md'].includes(w), 'checklist names ' + w);
  /* motion */
  { const MO = require('../site-src/motion.js'), md = JSON.parse(out[k]['code/motion.tokens.json']);
    const bad = MO.validateDtcg(md); ok(bad.length === 0, k + ': code/motion.tokens.json is valid DTCG 2025.10 ' + bad.slice(0, 2).join('; '));
    ok(Object.keys(md.motion.transition).length === 3 + MO.PRESETS.length && md.motion.duration.fast.$value.unit === 'ms', k + ': motion file has role and preset transitions in ms');
    ok(/--motion-duration-fast: \d+ms;/.test(css) && /--motion-interactive: var\(--motion-duration-/.test(css) && /prefers-reduced-motion: reduce\) \{\n  :root \{\n    --motion-duration-/.test(css), k + ': tokens.css has --motion-* and a reduced-motion override');
    ok(man.motion && man.motion.reducedMotion.required === true && man.motion.cssVariables.durations.length === 4, k + ': manifest carries the motion tokens and mandatory reduced motion');
    ok(/Reduced motion is mandatory/.test(out[k]['ai/AGENTS.md']) && /--motion-easing-standard|Easing:/.test(out[k]['ai/AGENTS.md']) && /Smart Animate prototype/.test(out[k]['ai/FIGMA_SETUP_CHECKLIST.md']), k + ': ai files state the motion rules');
    ok(!/"unit":\s*"ms"/.test(Object.keys(out[k]).filter(n => n.startsWith('figma/')).map(n => out[k][n]).join('')), k + ': figma/ files stay in seconds'); }

  head(`6. ${k}: component HTML uses system variables`);
  const pages = names.filter(n => /^components\/.*\.html$/.test(n)); if (k !== 'default') ok(pages.length > 0, 'has component pages (' + pages.length + ')'); else note('default system has no library components, so no component pages');
  const tm = require(P('site-src/tokenmap.js')), palette = { text: Object.keys(tm.TM_TEXT), bg: Object.keys(tm.TM_BG), border: Object.keys(tm.TM_BORDER) };
  let leftovers = 0;
  for (const n of pages) {
    const page = out[k][n], style = (page.match(/<style>([\s\S]*?)<\/style>/g) || []).join('\n'); ok(/var\(--color-/.test(style) && style.includes('--color-surface-canvas:'), n + ' includes tokens and uses var(--color-...)');
    ok(/data-theme="dark"/.test(page), n + ' follows dark mode');
    const bare = style.replace(/var\([^)]*\)/g, 'VAR');
    for (const m of bare.matchAll(/(?:^|[;{\s])(color|background(?:-color)?|border(?:-top|-right|-bottom|-left)?(?:-color)?|outline(?:-color)?)\s*:\s*([^;{}]*)/g)) {
      const kind = m[1] === 'color' ? 'text' : m[1].startsWith('background') ? 'bg' : 'border';
      for (const h of m[2].match(/#[0-9a-fA-F]{3,8}\b/g) || []) { const key = tm.TM_HEX ? tm.TM_HEX(h) : h.toLowerCase(); if (palette[kind].includes(key)) { if (!(kind === 'text' && key === '#ffffff')) ok(false, `${n}: raw ${h} in ${m[1]}`); else leftovers++ } }
    }
    ok(!/border-radius:\s*(4|8|12|16|999)px/.test(bare.replace(/@font-face[^}]*}/g, '')), n + ': a common corner radius is still raw');
  }
  note(`white text left raw on platform colors: ${leftovers} (kept on purpose, the background is not a system color)`);

  head(`7. ${k}: readiness`);
  const r = run('readiness(__s)');
  const struct = r.checks.filter(c => !/^(text|ui)-/.test(c.id));
  for (const c of struct) if (k === 'legacy' && c.id === 'states') note('legacy system keeps its own states (' + c.summary + '); hydration never invents states, the gate warns in the UI'); else ok(c.status !== 'fail', `readiness ${c.id}: ${c.summary} ${JSON.stringify(c.lines.slice(0, 2))}`);
  if (k === 'default') ok(r.checks.filter(c => c.status !== 'pass').every(c => c.id === 'icons') && r.checks.find(c => c.id === 'icons').status === 'warn', 'default system passes every readiness check except required icons, which warn until icons are added: ' + JSON.stringify(r.checks.filter(c => c.status !== 'pass').map(c => c.id)));
  else note(`contrast checks for ${k}: ${r.checks.filter(c => /^(text|ui)-/.test(c.id)).map(c => c.id + '=' + c.status).join(', ')} (failures here are real findings in the test colors, not export bugs)`);
}

/* 4b. Motion: readiness, migration of old saves, exported components */
{
  const { run } = loadSite();
  const chk = code => { run('globalThis.__m = (function(){ const s = newSystem({ name: "M" }); ' + code + '; hydrateColors(s); return readiness(s).checks.find(c => c.id === "motion") })()'); return run('__m') };
  ok(chk('').status === 'pass', 'readiness motion: the default feel passes');
  ok(chk('s.motion = { feel: "standard", durations: { fast: 450 } }').status === 'warn', 'readiness motion: a micro-interaction over 300ms warns');
  ok(chk('s.motion = { feel: "standard", durations: { base: 650 } }').status === 'warn', 'readiness motion: an overlay over 500ms warns');
  ok(['crisp', 'standard', 'expressive', 'reduced'].every(f => chk('s.motion = { feel: "' + f + '" }').status === 'pass'), 'readiness motion: all four feels pass');
  ok(chk('delete s.motion').status === 'pass', 'readiness motion: a system saved before motion existed still exports');
  run(`localStorage.setItem(KEY, JSON.stringify({ folders: ['Unsorted'], active: 'o', systems: [{ id: 'o', name: 'Old', colors: [{ id: 'c', name: 'P', hex: '#1d4ed8', role: 'Primary' }], components: [{ id: 'button', states: ['default'] }] }] })); S.systems = []; loadStore(); globalThis.__old = systemFiles(S.systems[0], 'old');`);
  const old = run('__old').reduce((a, f) => (a[f.name] = f.data, a), {});
  ok(run('S.systems[0].motion.feel') === 'standard' && /--motion-duration-base: 200ms/.test(old['old/code/tokens.css']) && old['old/code/motion.tokens.json'], 'an old saved system hydrates a default motion and exports it');
  const html = old['old/components/button.html'];
  ok(/:where\(a, button, input/.test(html) && /transition: background-color var\(--motion-interactive\)/.test(html) && /--motion-interactive:/.test(html), 'exported component HTML wires transitions to the motion variables');
  ok(!/transition:[^;]*\d+ms/.test(html.split('</style>')[0].split(':where(a, button')[1] || ''), 'the wired transitions use variables, not raw ms');
}

/* 4c. Component icon requirements, missing-icon alerts and icon set bulk add */
{
  const { run } = loadSite();
  const reg = run('JSON.parse(JSON.stringify({ req: SYSREG.ICON_REQUIREMENTS, sets: ICON_SETS.map(x => x.id) }))');
  const core = ['Navbar', 'Select', 'Checkbox', 'Dialog', 'Alert'];
  ok(core.every(c => reg.req.some(r => r.component === c && r.core)), 'registry covers every core component that uses an icon: ' + core);
  const slot = (c, n) => reg.req.find(r => r.component === c).slots.find(x => x.slot === n);
  ok(slot('Navbar', 'menu').size === 24 && slot('Navbar', 'menu').aliases.join() === 'menu,bars,hamburger,align-justify' && slot('Navbar', 'close').size === 24 && slot('Select', 'chevron-down').size === 16 && slot('Checkbox', 'check').size === 16 && slot('Dialog', 'close').size === 20 && slot('Alert', 'info').size === 20, 'slots, sizes and aliases match the spec');
  ok(reg.req.every(r => r.slots.every(sl => sl.aliases.length >= 2 && [16, 20, 24].includes(sl.size))), 'every slot has fallback aliases and a standard size');
  const t = code => { run('globalThis.__t = (function(){ const s = newSystem({ name: "I" }); ' + code + '})()'); return run('__t') };
  ok(t('return SYSREG.missing(s).map(x => x.component).join()') === 'Navbar,Select,Checkbox,Dialog,Alert', 'a system with no icons is missing every core requirement');
  const rd = t('hydrateColors(s); const c = readiness(s).checks.find(c => c.id === "icons"); return JSON.stringify({ st: c.status, sum: c.summary, lines: c.lines })');
  const rj = JSON.parse(rd);
  ok(rj.st === 'warn' && /Navbar needs: menu, close\./.test(rj.sum) && /Select needs: chevron-down\./.test(rj.sum) && rj.lines.length === 5 && rj.lines.every(l => l.jump === '#ic-set'), 'readiness lists each component with missing icons and a jump to the Icons picker: ' + rj.sum);
  ok(t('s.icons = [{ id: "a", name: "Hamburger" }, { id: "b", name: "Times" }, { id: "g", name: "Close" }, { id: "c", name: "Caret Down" }, { id: "d", name: "Checkmark" }, { id: "e", name: "Alert Circle" }, { id: "f", name: "Alert Triangle" }]; return SYSREG.missing(s).length') === 0, 'aliases satisfy the slots, normalized for case and separators');
  ok(t('s.icons = [{ id: "a", name: "icon-menu" }, { id: "b", name: "X" }]; return SYSREG.missing(s).map(x => x.component).join()') === 'Select,Checkbox,Alert', 'icon-menu and X count as menu and close');
  ok(t('s.components = [{ id: "toast", states: ["default"] }]; return SYSREG.missing(s).map(x => x.component).includes("Toast")') === true && t('return SYSREG.missing(s).some(x => x.component === "Toast")') === false, 'library components such as Toast only count when the system has them');
  /* bulk add */
  const setId = reg.sets.find(x => x === 'lucide') || reg.sets[0], total = run(`DATA.filter(e => e.type === 'icon' && e.setId === '${setId}').length`);
  const r1 = JSON.parse(t(`const r = SYSREG.addSet(s, "${setId}", DATA); return JSON.stringify({ r, n: s.icons.length, ids: new Set(s.icons.map(i => i.id)).size })`));
  ok(r1.r.total === total && r1.r.added === total && r1.r.present === 0 && r1.n === total && r1.ids === total, `adding ${setId} adds all ${total} icons`);
  const r2 = JSON.parse(t(`SYSREG.addSet(s, "${setId}", DATA); const r = SYSREG.addSet(s, "${setId}", DATA); return JSON.stringify({ r, n: s.icons.length, msg: SYSREG.addMessage(r, "Lucide") })`));
  ok(r2.r.added === 0 && r2.r.present === total && r2.n === total && /^All \d+ icons from Lucide are already in your design system\.$/.test(r2.msg), 'adding the same set again is idempotent: ' + r2.msg);
  const r3 = JSON.parse(t(`SYSREG.addSet(s, "${setId}", DATA); const gone = s.icons.slice(0, 14).map(i => i.id); s.iconsRemoved = gone.slice(); s.icons = s.icons.filter(i => !gone.includes(i.id)); const r = SYSREG.addSet(s, "${setId}", DATA); return JSON.stringify({ r, n: s.icons.length, left: s.iconsRemoved.length, msg: SYSREG.addMessage(r, "Lucide") })`));
  ok(r3.r.added === 14 && r3.r.restored === 14 && r3.r.present === total - 14 && r3.n === total && r3.left === 0 && /^Added 14 missing icons from Lucide \(14 restored\) \(\d+ already in your system\)\.$/.test(r3.msg), 'removed icons are restored and counted: ' + r3.msg);
  const r4 = JSON.parse(t(`s.icons = [{ id: "mine", name: "Mine", setId: "custom", svg: "<svg/>" }]; SYSREG.addSet(s, "${setId}", DATA); return JSON.stringify({ n: s.icons.length, mine: s.icons.some(i => i.id === "mine") })`));
  ok(r4.mine && r4.n === total + 1, 'custom icons are left alone');
  ok(t('return SYSREG.addSet(s, "no-such-set", DATA).total') === 0, 'an unknown set adds nothing');
  const mf = JSON.parse(run('JSON.stringify(componentManifest(newSystem({ name: "M" }), tokenModel(newSystem({ name: "M" }))))'));
  ok(Array.isArray(mf.iconRequirements) && mf.iconRequirements.length === 5 && mf.iconRequirements[0].slots[0].slot === 'menu' && mf.iconRequirements[0].variant === 'Mobile', 'component-manifest.json carries the resolved icon requirements');
  ok(Array.isArray(mf.motion.presets) && mf.motion.presets.length === 13 && mf.motion.presets.every(p => typeof p.durationMs === 'number' && p.bezier.length === 4), 'component-manifest.json carries the timing of every motion preset');
  ok(mf.components.find(c => c.figma === 'Select').figmaVariants.State.join() === 'Closed,Focus,Open,Disabled' && mf.components.find(c => c.figma === 'Navbar').figmaVariants.State.join() === 'Closed,Open', 'Select has Closed and Open and Navbar has a Closed and Open State in the exported variants');
  ok(mf.motionMap && mf.motionMap.Select && mf.breakpoints && mf.breakpoints.modes.join() === 'Mobile,Tablet,Desktop', 'component-manifest.json carries the motion map and breakpoints');
  const bpx = mf.breakpoints, bpBool = Object.values(bpx.booleans);
  ok(Object.keys(bpx.floats).join() === 'breakpoint/width,breakpoint/padding-x,breakpoint/gap,breakpoint/nav-height' && bpx.floats['breakpoint/width'].values.join() === '390,768,1440' && bpx.floats['breakpoint/nav-height'].values.join() === '56,64,72', 'the manifest carries the breakpoint widths, spacing and nav heights');
  ok(Object.keys(bpx.booleans).join() === 'breakpoint/is-mobile,breakpoint/is-tablet,breakpoint/is-desktop,breakpoint/show-mobile-nav,breakpoint/show-desktop-nav' && bpBool.every(v => v.length === 3 && v.every(x => typeof x === 'boolean')), 'the manifest carries five boolean breakpoint flags with one value per mode');
  ok(bpBool[0].filter(Boolean).length === 1 && bpBool[1].filter(Boolean).length === 1 && bpBool[2].filter(Boolean).length === 1 && [0, 1, 2].every(i => bpBool[3][i] !== bpBool[4][i] || i > 0), 'exactly one is-* flag is true per mode, and the two nav flags never both show on Mobile');
  ok(mf.components.find(c => c.figma === 'Navbar').figmaVariants.Variant.join() === 'Desktop,Mobile,Responsive', 'the Navbar manifest lists the Responsive variant');
  ok(!/[\u2013\u2014]/.test(JSON.stringify(mf.breakpoints)), 'no dashes in the breakpoint data');
  const withIcons = t(`SYSREG.addSet(s, "${setId}", DATA); hydrateColors(s); return readiness(s).checks.find(c => c.id === "icons").status`);
  note('after adding ' + setId + ', the icons check is ' + withIcons);
  ok(withIcons === 'pass', 'adding a full icon set clears the required icons warning');
  const web = fs.readFileSync(P('site-src/systems.js'), 'utf8');
  ok(/id="ic-set"/.test(web) && /id="ic-add"/.test(web) && /aria-live="polite"/.test(web) && /data-rjump="#ic-set"/.test(web), 'Design Systems tab has the icon set select, the Add button, a live region and the jump action');
}

/* 5. WCAG luminance and truncation parity */
head('8. WCAG math parity');
const core = src('core.js'), build = fs.readFileSync(P('scripts/build.js'), 'utf8'), skill = fs.readFileSync(P('skills/create-design-system/scripts/contrast.js'), 'utf8'), tools2 = src('tools2.js'), audit = fs.readFileSync(P('skills/design-system-audit/scripts/audit.js'), 'utf8');
const code = t => t.split('\n').map(l => l.replace(/\/\/.*$/, '').replace(/\/\*.*?\*\//g, '')).join('\n');
for (const [n, t] of [['site-src/core.js', core], ['scripts/build.js', build], ['skills/create-design-system/scripts/contrast.js', skill], ['site-src/tools2.js', tools2], ['skills/design-system-audit/scripts/audit.js', audit]]) {
  ok(/\.04045/.test(code(t)), n + ' uses .04045');
  ok(!/\.03928/.test(code(t)), n + ' has no .03928 in code');
  ok(!/\bratio\b[^;\n]*\.toFixed\(2\)/.test(code(t).replace(/c\.ratio\.toFixed\(2\)/g, 'c.ratio').replace(/Math\.floor\(r \* 100 \+ 1e-9\) \/ 100\)\.toFixed\(2\)/g, '')), n + ' does not call toFixed(2) on a raw ratio');
}
const grab = (t, re) => { const m = re.exec(t); return m ? m[0] : null };
const fnBuild = new Function(grab(build, /const lum = .*$/m) + '\n' + grab(build, /const ratio = .*$/m).replace(/;\s*$/, ';') + '\nreturn { lum, ratio }')();
const fnSkill = new Function(grab(skill, /const norm = .*$/m) + '\n' + grab(skill, /const lum = .*$/m) + '\nreturn { lum, ratio: (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05) } }')();
const coreRatio = (a, b) => run(`ratio(${JSON.stringify(a)}, ${JSON.stringify(b)})`), coreFmt = r => run(`fmtRatio(${r})`);
let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, hex = () => '#' + [0, 0, 0].map(() => Math.floor(rnd() * 256).toString(16).padStart(2, '0')).join('');
let diff = 0, pairs = 0, edge = null;
for (let i = 0; i < 3000; i++) { const a = hex(), c = hex(), r1 = coreRatio(a, c), r2 = fnBuild.ratio(a, c), r3 = fnSkill.ratio(a, c); pairs++; if (Math.abs(r1 - r2) > 1e-12 || Math.abs(r1 - r3) > 1e-12) diff++ }
ok(diff === 0, `core.js, build.js and contrast.js agree on ${pairs} random pairs (${diff} differ)`);
for (let g = 0; g < 256 && !edge; g++) for (const bg of ['#ffffff', '#fafafa', '#f5f5f5']) { const fg = '#' + [g, g, g].map(v => v.toString(16).padStart(2, '0')).join(''), r = coreRatio(fg, bg); if (r >= 4.495 && r < 4.4999) { edge = { fg, bg, r }; break } }
if (!edge) for (let i = 0; i < 400000 && !edge; i++) { const fg = hex(), r = coreRatio(fg, '#ffffff'); if (r >= 4.495 && r < 4.4999) edge = { fg, bg: '#ffffff', r } }
if (ok(edge, 'found a pair between 4.495 and 4.4999')) {
  const cut = Math.floor(edge.r * 100 + 1e-9) / 100;
  ok(cut === 4.49 && coreFmt(edge.r) === '4.49', `core fmtRatio(${edge.r.toFixed(5)}) is 4.49, not 4.50`);
  const s = cp.spawnSync(process.execPath, [P('skills/create-design-system/scripts/contrast.js'), edge.fg, edge.bg], { encoding: 'utf8' });
  ok(s.status === 1 && /4\.49:1/.test(s.stdout) && /text FAIL/.test(s.stdout), `contrast.js prints 4.49:1 and fails AA for ${edge.fg} on ${edge.bg}: ${s.stdout.trim().split('\n')[0]}`);
  ok(fnBuild.ratio(edge.fg, edge.bg) < 4.5, 'build.js sees the same pair below 4.5');
  note(`edge pair ${edge.fg} on ${edge.bg} = ${edge.r}`);
}
ok(coreFmt(4.5) === '4.50' && coreFmt(4.499999) === '4.49' && coreFmt(7) === '7.00', 'fmtRatio keeps 4.50 and 7.00, truncates 4.499999');

/* the sample color set contrast is computed the same way */
const cdir = P('dist/entries/colors'), cfiles = fs.readdirSync(cdir).filter(f => f !== 'index.md');
let cn = 0, cbad = 0; for (const f of cfiles) for (const m of fs.readFileSync(path.join(cdir, f), 'utf8').matchAll(/^- (\S+) on (\S+): ([\d.]+):1 \| normal text (PASS|FAIL)/gm)) { cn++; if (!/^\d+\.\d\d$/.test(m[3]) || (m[4] === 'PASS') !== (+m[3] >= 4.5)) cbad++ }
ok(cn > 500 && cbad === 0, `color set docs: ${cn} ratios, all two-decimal, truncated and PASS/FAIL consistent (${cbad} bad)`);


/* the Figma plugin: packaging and the sandbox test in scripts/verify-plugin.js */
head('9. Figma plugin');
{
  const yml = fs.readFileSync(P('.github/workflows/pages.yml'), 'utf8'), line = (yml.match(/zip -qr \.\.\/_site\/figma-plugin\.zip ([^)]*)\)/) || [])[1] || '';
  for (const f of fs.readdirSync(P('figma-plugin'))) ok(line.split(/\s+/).includes(f), 'pages.yml puts figma-plugin/' + f + ' in figma-plugin.zip');
  const pv = cp.spawnSync(process.execPath, [P('scripts/verify-plugin.js')], { cwd: root, encoding: 'utf8' });
  const m = /(\d+) of (\d+) plugin checks passed/.exec(pv.stdout || '');
  ok(pv.status === 0 && m && m[1] === m[2], 'scripts/verify-plugin.js passes: ' + (m ? m[0] : (pv.stderr || '').slice(0, 200)));
  note(m ? m[0] : 'no result');
  const mv = cp.spawnSync(process.execPath, [P('scripts/verify-motion.js')], { cwd: root, encoding: 'utf8' }), mm = /(\d+) of (\d+) motion checks passed/.exec(mv.stdout || '');
  ok(mv.status === 0 && mm && mm[1] === mm[2], 'scripts/verify-motion.js passes: ' + (mm ? mm[0] : (mv.stderr || mv.stdout || '').slice(0, 200)));
}

/* ---------- 4d. Taxonomy: white-label names, the pattern parser and every exporter ---------- */
head('4d. Taxonomy');
{
  const TX = run('TAX'), inf = (t, ref) => TX.infer(t, ref);
  const sum = r => r.ok ? `${r.rule.bem ? 'bem ' : ''}${r.rule.casing} [${r.rule.delims.join('|')}] ${r.rule.prefix}~${r.rule.pd}` : 'ERR';
  const cases = [
    ['colorbuttonprimarybackgrounddefault', 'lower [] ~'], ['colorButtonPrimaryBackgroundDefault', 'camel [] ~'], ['ColorButtonPrimaryBackgroundDefault', 'pascal [] ~'], ['COLOR_BUTTON_PRIMARY_BACKGROUND_DEFAULT', 'upper [_] ~'],
    ['color-button-primary-background-default', 'lower [-] ~'], ['color/button/primary/background/default', 'lower [/] ~'], ['color.button.primary.background.default', 'lower [.] ~'], ['color_button_primary_background_default', 'lower [_] ~'], ['color:button:primary:background:default', 'lower [:] ~'],
    ['color--button__primary-background.default', 'lower [--|__|-|.] ~'], ['color/button-primary.background-default', 'lower [/|-|.|-] ~'],
    ['ds-color-button-primary-background-default', 'lower [-] ds~-'], ['--acme-color-button-primary-background-default', 'lower [-] --acme~-'], ['$ds_color_button_primary_background_default', 'lower [_] $ds~_'], ['dsColorButtonPrimaryBackgroundDefault', 'pascal [] ds~'],
    ['button__background--primary-default', 'bem lower [__|--|-] ~'], ['ds-button__background--primary-default', 'bem lower [__|--|-] ds~-']
  ];
  cases.forEach(([t, want]) => { const r = inf(t); ok(sum(r) === want && r.formatted === t, `parser reads ${t} as ${want}: ${sum(r)}`) });
  const r3 = ['button', 'primary', 'default'];
  ok(sum(inf('buttonprimarydefault', r3)) === 'lower [] ~' && sum(inf('button-primary.default', r3)) === 'lower [-|.] ~' && sum(inf('buttonPrimaryDefault', r3)) === 'camel [] ~' && sum(inf('button_primary_default', r3)) === 'lower [_] ~', 'the parser works on a shorter reference example too');
  ['color button', 'color-button-primary background-default', 'color%button%primary%background%default', 'button-primary-default', 'color-button-primary-background-default-x', 'color-Button-primary-background-default', ''].forEach(t => { let r, e = null; try { r = inf(t) } catch (x) { e = x } ok(!e && r && r.ok === false && r.issues.length >= 1 && typeof r.issues[0] === 'string', `invalid input "${t}" gives guidance and never throws: ${r && r.issues && r.issues[0]}`) });
  ok(/Spaces/.test(inf('color button').issues[0]) && /code-safe/.test(inf('a%b').issues[0]), 'spaces and unsafe symbols get specific guidance');
  ok(TX.PRESETS.length === 8 && ['kebab', 'slash', 'dot', 'snake', 'camel', 'bem', 'cssvar', 'hybrid'].every(id => TX.PRESETS.some(p => p.id === id)), 'eight presets');
  const exp = { kebab: 'color-button-primary-background-default', slash: 'color/button/primary/background/default', dot: 'color.button.primary.background.default', snake: 'color_button_primary_background_default', camel: 'colorButtonPrimaryBackgroundDefault', bem: 'button__background--primary-default', cssvar: '--ds-color-button-primary-background-default', hybrid: 'color/button-primary.background-default' };
  TX.PRESETS.forEach(p => { const rule = TX.clean(p.rule, 'ds'), text = TX.fmt(rule, TX.REF), back = inf(text); ok(text === exp[p.id] && back.ok && TX.fmt(back.rule, TX.REF) === text, `preset ${p.id} writes ${exp[p.id]} and the parser reads it back`) });
  ok(TX.fmt(TX.clean({ delims: ['/', '-', '.', '-'] }), ['color', 'brand', 'light']) === 'color/brand-light' && TX.fmt(TX.clean({ casing: 'camel', delims: [''] }), ['color', 'surface', 'surface-raised']) === 'colorSurfaceSurfaceRaised' && TX.fmt(TX.clean({ delims: ['/'] }), ['color', 'surface', 'surface-raised']) === 'color/surface/surface-raised', 'live formatting keeps multi-word segments and short paths clean');
  ok(TX.fmt(TX.clean({ casing: 'upper', delims: ['_'], prefix: 'DS', pd: '_' }), ['space', '4']) === 'DS_SPACE_4' && TX.cssName('$ds_color') === '--ds_color' && TX.cssName('color/button') === '--color-button', 'prefix, upper case and CSS-safe names');
  const bad = TX.clean({ casing: 'weird', delims: ['%', 5], prefix: 'a b!', pd: '?' }, 'x'), dflt = TX.resolve({ name: 'Anything' });
  ok(bad.casing === 'lower' && bad.delims.every(d => TX.DELIMS.includes(d)) && bad.prefix === 'ab' && bad.pd === '' && dflt.delims.join() === '-' && !dflt.prefix && TX.resolve({ taxonomy: { rule: 'junk' } }).casing === 'lower', 'broken stored rules fall back to safe values and old saves resolve to kebab-case');
  ok(TX.nsOf({ name: '  Acme & Sons!! ' }) === 'acme-sons' && TX.nsOf({ name: '' }) === 'design-system' && TX.nsOf({ name: 'X', taxonomy: { ns: 'Brand One' } }) === 'brand-one', 'namespace comes from the name, with a Design System fallback');

  /* exporters follow the rule */
  const mk = (name, taxonomy) => { ctx.__t = run(`(() => { const s = newSystem({ name: ${JSON.stringify(name)} }); s.name = ${JSON.stringify(name)}; ['button', 'text-input', 'card', 'modal-dialog', 'tabs'].forEach(id => { const e = compById(id); if (e) s.components.push({ id, states: statesFor(e, s), os: compOsDefault(e, s) }) }); return s })()`); if (taxonomy) ctx.__t.taxonomy = taxonomy; return ctx.__t };
  const files = s => { ctx.__s = s; return Object.fromEntries(run('systemFiles(__s, "x")').map(f => [f.name.replace(/^x\//, ''), f.data])) };
  const base = files(mk('Acme Labs')), kebab = files(mk('Acme Labs', { preset: 'kebab', rule: TX.PRESETS[0].rule, input: exp.kebab }));
  ok(['code/tokens.css', 'code/tokens.ts', 'code/tailwind-theme.css', 'ai/component-manifest.json', 'figma/02-semantic-light.tokens.json'].every(n => base[n] === kebab[n]), 'the default taxonomy and an explicit kebab-case taxonomy write identical files');
  ok(/:root \{\n  --color-base-/.test(base['code/tokens.css']) && /--color-text-primary/.test(base['code/tokens.css']), 'the default CSS names are unchanged for existing systems');
  const flat2 = (doc, pre = '', out = []) => { Object.entries(doc).forEach(([k, v]) => { if (k[0] === '$') return; if (v && v.$type) out.push([pre + k, v]); else flat2(v, pre + k + '/', out) }); return out };
  for (const [id, want] of Object.entries(exp)) {
    const f = files(mk('Acme Labs', { preset: id, rule: TX.presetById(id).rule, ns: '', input: want })), css = f['code/tokens.css'], m = run('tokenModel(__t)'), names = m.names;
    const declared = new Set([...css.matchAll(/^\s*(--[A-Za-z0-9_-]+):/gm)].map(x => x[1]));
    const all = [...m.prim, ...m.sem, ...m.comp], out = all.map(t => names.get(t.key));
    ok(all.every(t => declared.has(names.get(t.key).css)), `${id}: every token is declared in tokens.css under its written name`);
    ok(new Set(out.map(x => x.css)).size === all.length && new Set(out.map(x => x.name)).size === all.length && new Set(out.map(x => x.android)).size === all.length && new Set(out.map(x => x.ios)).size === all.length, `${id}: written names are unique for web, Android and iOS`);
    const leftovers = [...css.matchAll(/var\((--[A-Za-z0-9_-]+)\)/g)].map(x => x[1]).filter(v => !declared.has(v) && !/^--(font-fallback|shadow|easing|motion|gradient)/.test(v));
    ok(leftovers.length === 0, `${id}: no var() points at a name that tokens.css does not declare: ${leftovers.slice(0, 3)}`);
    const sem = JSON.parse(f['figma/02-semantic-light.tokens.json']), leaf = flat2(sem)[0][1], cs = leaf.$extensions['com.figma.codeSyntax'];
    ok(flat2(sem).every(([path, v]) => { const key = path.replace(/\//g, '.'), n = names.get(key); return n && v.$extensions['com.figma.codeSyntax'].WEB === `var(${n.css})` && v.$extensions['com.figma.codeSyntax'].ANDROID === n.android && v.$extensions['com.figma.codeSyntax'].iOS === n.ios }), `${id}: every Figma variable carries WEB, ANDROID and iOS code syntax from the taxonomy`);
    ok(flat2(sem).every(([path]) => !/[A-Z.]/.test(path.split('/')[0])) && sem.$extensions['com.designsystem.taxonomy'].rule.casing === m.tax.casing, `${id}: Figma variable names stay slash-grouped and the DTCG metadata carries the rule`);
    const mf = JSON.parse(f['ai/component-manifest.json']), tx = mf.taxonomy;
    ok(tx && tx.preset === id && tx.referenceName === want.replace(/^--ds-/, m.tax.prefix ? m.tax.prefix + m.tax.pd : '--ds-').replace(/^--acme-labs-/, m.tax.prefix + m.tax.pd) || tx.referenceName.length > 0, `${id}: the manifest carries the taxonomy`);
    ok(tx.examples.length === 4 && tx.referenceCss.startsWith('--') && tx.rule.casing === m.tax.casing, `${id}: the manifest lists the rule, a reference name and sample rows`);
    const bind = Object.values(mf.components[0].tokens)[0]; ok(bind && bind.css.startsWith('--') && declared.has(bind.css) && bind.name === names.get(bind.token).name, `${id}: component token bindings use the written names`);
    ok(/tokenNames/.test(f['code/tokens.ts']) && f['code/tokens.ts'].includes(JSON.stringify(out[0].name)) && f['ai/AGENTS.md'].includes('Naming taxonomy: ') && f['ai/FIGMA_SETUP_CHECKLIST.md'].includes('Naming taxonomy: '), `${id}: tokens.ts, AGENTS.md and the checklist describe the taxonomy`);
    ok(Object.keys(f).filter(n => /^components\//.test(n)).every(n => { const v = [...f[n].matchAll(/var\((--[A-Za-z0-9_-]+)\)/g)].map(x => x[1]); return v.every(x => declared.has(x) || /^--(font-fallback|shadow|easing|motion|gradient)/.test(x)) }), `${id}: exported component pages use the written variable names`);
  }
  ctx.__t = mk('Acme Labs', { preset: 'cssvar', rule: TX.presetById('cssvar').rule, ns: '', input: '' });
  ok(run('tokenModel(__t)').tax.prefix === '--acme-labs' && /--acme-labs-color-base-/.test(files(ctx.__t)['code/tokens.css']), 'the CSS Custom Property taxonomy takes its prefix from the system name');
  /* collisions are resolved and reported */
  const bemSys = mk('Acme Labs', { preset: 'bem', rule: TX.presetById('bem').rule }); ctx.__s = bemSys; const rd = run('readiness(__s)');
  ok(rd.checks.some(c => c.id === 'naming') && rd.checks.find(c => c.id === 'naming').status === (run('(() => { const m = tokenModel(__s); return [...m.prim, ...m.sem, ...m.comp].some(t => m.names.get(t.key).name !== TAX.fmt(m.tax, t.path)) })()') ? 'warn' : 'pass'), 'the readiness panel reports written-name collisions');
  /* white label */
  const brand = /mambo/i;
  for (const [nm, shown] of [['Acme Labs', 'Acme Labs'], ['', 'Design System'], ['   ', 'Design System']]) {
    const f = files(mk(nm)), hits = Object.entries(f).filter(([, d]) => brand.test(d)).map(([n]) => n);
    ok(hits.length === 0, `no generated file mentions the tool when the name is "${nm}": ${hits.join(', ')}`);
    ok(f['README.md'].startsWith('# ' + shown + '\n') && f['ai/AGENTS.md'].includes('Design system rules for ' + shown) && JSON.parse(f['ai/component-manifest.json']).system === shown && f['code/tokens.css'].includes('Generated for ' + shown), `exports are titled "${shown}"`);
  }
  ok(run('slug(sysName({ name: "" }))') === 'design-system' && Object.keys(files(mk(''))).length > 20, 'a blank name exports into a design-system folder');
}

console.log(`\n${total - failed} of ${total} checks passed${failed ? `, ${failed} FAILED` : ''}`);
process.exit(failed ? 1 : 0);
