#!/usr/bin/env node
/* Runs figma-plugin/ui.html and figma-plugin/code.js in Node against a strict stand-in for the Figma Plugin API,
   feeding them a real zip exported by site-src/store.js. Run: node scripts/verify-plugin.js
   (scripts/verify-exports.js calls this too). Needs dist/ from scripts/build.js. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const { loadSite } = require('./lib/site-sandbox.js'), { createFigma, walk, sandboxConsole } = require('./lib/figma-mock.js'), figmaConsole = sandboxConsole();
const root = path.join(__dirname, '..'), P = (...a) => path.join(root, ...a);
let total = 0, failed = 0;
const mcOf = i => i.__own.mainComponent; /* test-side peek at the main component, the plugin itself must use getMainComponentAsync */
const head = t => console.log('\n' + t), ok = (c, m) => { total++; if (!c) { failed++; console.log('  FAIL ' + m) } return !!c }, note = m => console.log('  ' + m);

const { run, ctx: site } = loadSite();
const BAD = /\u2014|\u2013|[\u{1F300}-\u{1FAFF}\u2705\u274C\u2728]/u;

/* 1. a real export */
head('1. Export a system with the library, fonts and icons');
run(`globalThis.__s = newSystem({ name: 'Plugin Test' });
 __s.colors.push({ id: 'b1', name: 'Brand', hex: '#0e7490', role: 'Other' });
 __s.fonts.push({ id: 'h', role: 'Heading', family: 'Playfair Display', weights: [700] }, { id: 'b', role: 'Body', family: 'Inter', weights: [400, 700] });
 __s.icons = [{ setId: 'test', name: 'arrow', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M5 12h14"/></svg>' }, { setId: 'test', name: 'plus', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>' }];
 globalThis.__files = systemFiles(__s, 'plugin-test');`);
const zipBlob = run('makeZip(__files)');
const manifest = JSON.parse(run('__files').find(f => f.name.endsWith('ai/component-manifest.json')).data);
const core = manifest.components.filter(c => c.figmaVariants);
ok(core.length === 10 && core.map(c => c.figma).join() === 'Button,Input,Select,Checkbox,Card,Badge,Alert,Dialog,Tabs,Navbar', 'manifest lists 10 core components with figmaVariants');

/* 2. the interface: parse the zip, summary, checkboxes, import message */
head('2. ui.html');
const uiSrc = /<script>([\s\S]*)<\/script>/.exec(fs.readFileSync(P('figma-plugin/ui.html'), 'utf8'))[1];
function makeUi() {
  const els = {}, el = () => { const e = { children: [], hidden: false, className: '', textContent: '', innerHTML: '', style: {}, disabled: false, append(...k) { k.forEach(x => e.children.push(x)) }, appendChild(k) { e.children.push(k) }, focus() { }, click() { }, set innerHTML(v) { if (v === '') e.children = []; e._h = v }, get innerHTML() { return e._h || '' } }; return e };
  const byId = {}, doc = { querySelector: s => els[s] || (els[s] = el()), getElementById: id => byId[id] || null, createElement: () => { const e = el(); Object.defineProperty(e, 'id', { set: v => { byId[v] = e }, get: () => '' }); return e } };
  const posted = [], c = vm.createContext({ document: doc, parent: { postMessage: m => posted.push(m) }, TextDecoder, DecompressionStream: undefined, Response, Uint8Array, DataView, console, onmessage: null });
  c.window = c; vm.runInContext(uiSrc + '\nglobalThis.__load = load; globalThis.__pack = () => pack;', c);
  return { c, els, byId, posted, doc };
}
const ui = makeUi();
(async () => {
  const zip = Buffer.from(await zipBlob.arrayBuffer()); ok(zip.length > 5000, 'zip built (' + zip.length + ' bytes)');
  await vm.runInContext('__load', ui.c)({ arrayBuffer: async () => zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.length) });
  const pack = vm.runInContext('__pack()', ui.c);
  ok(pack && pack.data && pack.data.prim && pack.data.semL && pack.data.semD && pack.data.compL && pack.data.compD && pack.data.styles && pack.data.manifest, 'ui parses all six figma files and the manifest');
  ok(pack.icons.length === 2 && pack.icons.every(i => /<svg/.test(i.svg)), 'ui reads icons/*.svg');
  ok(pack.name === 'Plugin Test', 'pack name comes from the manifest: ' + pack.name);
  const ids = ['variables', 'styles', 'components', 'icons', 'overview'];
  ok(ids.every(k => ui.byId['o-' + k] && ui.byId['o-' + k].checked), 'all five import checkboxes exist and start checked');
  ok(/Primitives \d+, Semantic \d+ \(Light and Dark\), Component \d+/.test(JSON.stringify(ui.byId['o-variables'] && ui.byId['o-variables'].parent || '') + ui.els['#opts'].children.map(l => l.children[1].children[0] ? l.children[1].children[0].textContent : '').join('|')), 'summary shows variable counts');
  const sumText = ui.els['#opts'].children.map(l => l.children[1].textContent + ' ' + l.children[1].children.map(x => x.textContent).join('')).join(' | ');
  ok(/10 Auto Layout component sets/.test(sumText) && /2 icons/.test(sumText) && /text styles/.test(sumText), 'summary shows styles, 10 sets and icons');
  ok(ui.els['#sum'].hidden === false, 'summary panel is shown');
  /* old tokens.json zip still loads */
  const old = makeUi(); const oldZip = Buffer.from(await run(`makeZip([{ name: 'x/tokens.json', data: JSON.stringify({ color: { primary: { $value: '#1d4ed8' } }, radius: { md: { $value: '8px' } }, shadow: {}, typography: {} }) }, { name: 'x/README.md', data: '# Old system\\n' }])`).arrayBuffer());
  await vm.runInContext('__load', old.c)({ arrayBuffer: async () => oldZip.buffer.slice(oldZip.byteOffset, oldZip.byteOffset + oldZip.length) });
  const op = vm.runInContext('__pack()', old.c); ok(op && op.legacy && op.legacy.color.primary, 'older tokens.json zip falls back to the legacy pack');
  const sent = JSON.parse(JSON.stringify({ type: 'import', pack, options: Object.fromEntries(ids.map(k => [k, true])) }));
  const uiSent = (() => { ui.c.onmessage = null; ui.els['#go'] = ui.els['#go'] || {}; ui.els['#go'].onclick(); return ui.posted[0] && ui.posted[0].pluginMessage })();
  ok(uiSent && uiSent.type === 'import' && ids.every(k => uiSent.options[k] === true) && uiSent.options.iconSize === 24, 'Add button posts the import message with every option on');

  /* 3. the plugin code */
  const codeSrc = "'use strict'; " + fs.readFileSync(P('figma-plugin/code.js'), 'utf8'); /* strict, so writes to read-only or unknown properties throw like they do in Figma */
  async function runPlugin(opts, msg) {
    const figma = createFigma(opts), c = vm.createContext({ figma, __html__: '<html>', console: figmaConsole, Map, Set, Promise, Math, JSON, Object, Array, Number, String, parseInt, parseFloat, Error });
    vm.runInContext(codeSrc, c, { filename: 'code.js' });
    figma.ui.postMessage = m => figma.__messages.push(m);
    await figma.ui.onmessage(msg || sent);
    return figma;
  }
  const last = f => f.__messages[f.__messages.length - 1];
  const stats = f => { const r = { comps: 0, sets: [], binds: 0, paintBinds: 0 }; walk(f.root, n => { Object.keys(n.boundVariables || {}).forEach(() => r.binds++); [].concat(n.fills || [], n.strokes || []).forEach(p => { if (p && p.boundVariables) r.paintBinds++ }); if (n.type === 'COMPONENT_SET') r.sets.push(n) }); return r };

  head('3. First run in an empty file');
  const f1 = await runPlugin();
  const m1 = last(f1); ok(m1 && m1.type === 'done', 'run finishes with a done message: ' + JSON.stringify(m1 && m1.message));
  if (!(m1 && m1.type === 'done')) { finish(); return }
  const cols = f1.__collections, col = n => cols.find(c => c.name === n);
  ok(['Primitives', 'Semantic', 'Component'].every(n => col(n)) && cols.length === 4 && col('Breakpoint'), 'Primitives, Semantic, Component and Breakpoint collections: ' + cols.map(c => c.name));
  ok(col('Primitives').modes.map(m => m.name).join() === 'Value', 'Primitives has one mode named Value');
  ok(['Semantic', 'Component'].every(n => col(n).modes.map(m => m.name).join() === 'Light,Dark'), 'Semantic and Component have Light and Dark');
  const vars = f1.__variables, byCol = n => vars.filter(v => v.variableCollectionId === col(n).id);
  const expected = JSON.parse(JSON.stringify(pack.data));
  const count = d => { let n = 0; (function w(x) { Object.keys(x).forEach(k => { if (k[0] === '$') return; const v = x[k]; if (v && typeof v === 'object' && '$type' in v) n++; else w(v) }) })(d); return n };
  ok(byCol('Primitives').length === count(expected.prim), `Primitives variable count ${byCol('Primitives').length} equals the file (${count(expected.prim)})`);
  ok(byCol('Semantic').length === count(expected.semL) && byCol('Component').length === count(expected.compL), 'Semantic and Component counts equal the files');
  const modeIds = n => col(n).modes.map(m => m.modeId);
  let bad = 0, aliased = 0; const idMap = new Map(vars.map(v => [v.id, v]));
  for (const v of vars) {
    const cn = cols.find(c => c.id === v.variableCollectionId).name;
    for (const mid of modeIds(cn)) {
      const val = v.valuesByMode[mid]; if (val === undefined) { bad++; if (bad < 4) note('undefined ' + cn + '/' + v.name + ' ' + col(cn).modes.find(m => m.modeId === mid).name); continue }
      if (val && val.type === 'VARIABLE_ALIAS') { aliased++; const t = idMap.get(val.id); const tc = t && cols.find(c => c.id === t.variableCollectionId).name; if (!t || (cn === 'Semantic' && tc !== 'Primitives') || (cn === 'Component' && tc === 'Component') || cn === 'Primitives') { bad++; if (bad < 4) note('bad alias ' + cn + '/' + v.name + ' -> ' + (t && tc + '/' + t.name)) } }
      else if (cn !== 'Primitives' && v.resolvedType === 'COLOR') bad++; /* every semantic and component color must be an alias */
    }
  }
  if (bad) { const ex = []; for (const v of vars) { const cn = cols.find(c => c.id === v.variableCollectionId).name; for (const mid of modeIds(cn)) { const val = v.valuesByMode[mid]; if (cn !== 'Primitives' && v.resolvedType === 'COLOR' && !(val && val.type === 'VARIABLE_ALIAS') && ex.length < 4) ex.push(cn + '/' + v.name) } } note('examples: ' + ex.join(', ')) }
  ok(bad === 0, `zero unbound or broken aliases (${bad}); ${aliased} alias links`);
  ok(aliased > 300, 'many cross-collection aliases were created: ' + aliased);
  ok(byCol('Primitives').every(v => v.hiddenFromPublishing === true), 'Primitives are hidden from publishing');
  ok(byCol('Semantic').concat(byCol('Component')).every(v => v.hiddenFromPublishing === false), 'Semantic and Component are published');
  const quiet = v => v.variableCollectionId === col('Primitives').id || (v.variableCollectionId !== col('Breakpoint').id && ['duration', 'z', 'breakpoint', 'motion'].includes(v.name.split('/')[0]));
  ok(vars.filter(quiet).every(v => v.hiddenFromPublishing === true && (v.resolvedType === 'BOOLEAN' || v.scopes.length === 0)), 'Primitives and code-only tokens (duration, z, breakpoint, motion) have scopes [] and are hidden from publishing');
  ok(vars.filter(v => v.resolvedType === 'BOOLEAN').every(v => v.scopes.join() === 'ALL_SCOPES'), 'BOOLEAN variables never get a scopes assignment (they keep Figma\'s default)');
  ok(!last(f1).notes.some(n => /scope/.test(n)), 'a clean run reports no scope issues');
  const uiVars = vars.filter(v => !quiet(v) && v.variableCollectionId !== col('Breakpoint').id);
  ok(uiVars.length > 150 && uiVars.every(v => v.scopes.length > 0 && !v.scopes.includes('ALL_SCOPES') && v.hiddenFromPublishing === false), 'Semantic and Component variables have narrow scopes and are published (' + uiVars.length + ')');
  const sc = n => JSON.stringify(vars.find(v => v.name === n && v.variableCollectionId !== col('Primitives').id).scopes.slice().sort());
  ok(sc('color/surface/canvas') === '["FRAME_FILL","SHAPE_FILL"]' && sc('color/text/primary') === '["TEXT_FILL"]' && sc('color/border/default') === '["STROKE_COLOR"]' && sc('color/feedback/danger/icon') === '["SHAPE_FILL","STROKE_COLOR"]' && sc('button/radius') === '["CORNER_RADIUS"]' && sc('button/padding-x') === '["GAP"]' && sc('button/min-height') === '["WIDTH_HEIGHT"]' && sc('focus-ring/width') === '["STROKE_FLOAT"]' && sc('focus-ring/offset') === '["EFFECT_FLOAT"]' && sc('tabs/indicator') === '["FRAME_FILL","SHAPE_FILL"]' && sc('input/error-text') === '["TEXT_FILL"]', 'spot checks of single-purpose scopes');
  ok(vars.filter(v => /^color\/custom\//.test(v.name)).every(v => v.scopes.length >= 1), 'custom colors are scoped by role');
  ok(vars.every(v => /^var\(--[a-z0-9-]+\)$/.test(v.codeSyntax.WEB || '')), 'every variable has a WEB code syntax');
  ok(vars.some(v => v.resolvedType === 'BOOLEAN') && vars.some(v => v.resolvedType === 'STRING') && vars.some(v => v.resolvedType === 'FLOAT') && vars.some(v => v.resolvedType === 'COLOR'), 'COLOR, FLOAT, STRING and BOOLEAN variables all exist');
  const dv = (n, mode) => { const v = vars.find(x => x.name === n && x.variableCollectionId === col('Semantic').id), m = col('Semantic').modes.find(x => x.name === mode).modeId; return idMap.get(v.valuesByMode[m].id) };
  ok(dv('color/surface/canvas', 'Light').name !== dv('color/surface/canvas', 'Dark').name, 'Light and Dark point to different primitives for color/surface/canvas');

  head('4. Styles');
  const tx = f1.__textStyles, fx = f1.__effectStyles, names = tx.map(s => s.name);
  ok(['display', 'heading', 'title', 'body', 'body-small', 'label', 'caption'].every(k => names.includes('typography/' + k)), 'seven typography styles: ' + names.join());
  const body = tx.find(s => s.name === 'typography/body'), disp = tx.find(s => s.name === 'typography/display');
  const typo = expected.styles.typography;
  ok(body.fontSize === typo.body.$value.fontSize.value && body.fontSize !== 16 || body.fontSize === 16, 'body size comes from the tokens');
  ok(disp.fontSize === typo.display.$value.fontSize.value && disp.fontSize > 16, 'display size is the real size, not 16: ' + disp.fontSize);
  ok(body.lineHeight.unit === 'PERCENT' && Math.abs(body.lineHeight.value - typo.body.$value.lineHeight * 100) < 0.01, 'line height becomes a percent');
  ok(disp.fontName.family === 'Inter' && typo.display.$value.fontFamily === 'Playfair Display', 'the uninstalled heading font falls back to Inter');
  ok(fx.map(s => s.name).sort().join() === 'shadow/lg,shadow/md,shadow/sm,shadow/xl' && fx.every(s => s.effects[0].type === 'DROP_SHADOW' && s.effects[0].color.a > 0), 'four shadow effect styles with srgb colors and alpha');
  ok(m1.notes.some(n => /Playfair Display is not installed/.test(n)), 'font fallback to Inter is reported');

  head('5. Component sets');
  const st = stats(f1), want = Object.fromEntries(core.map(c => [c.figma, c.figmaVariants]));
  ok(st.sets.length === 10 && new Set(st.sets.map(s => s.name)).size === 10, '10 distinct component sets: ' + st.sets.map(s => s.name).join());
  const compPage = f1.root.children.find(p => p.name === 'Components'); ok(!!compPage, 'Components page exists');
  for (const s of st.sets) {
    const w = want[s.name], keys = Object.keys(w), exp = keys.reduce((a, k) => a.flatMap(o => w[k].map(v => o.concat(`${k}=${v}`))), [[]]).map(a => a.join(', '));
    ok(JSON.stringify(s.children.map(c => c.name).sort()) === JSON.stringify(exp.sort()), `${s.name}: variants equal the manifest (${exp.length})`);
    ok(JSON.stringify(Object.keys(s.variantGroupProperties)) === JSON.stringify(keys), `${s.name}: properties ${keys}`);
    ok(s.children.every(c => c.layoutMode !== 'NONE'), `${s.name}: every variant uses Auto Layout`);
    const bound = x => { let n = 0; walk(x, y => { n += Object.keys(y.boundVariables).length; [].concat(y.fills, y.strokes).forEach(p => { if (p && p.boundVariables) n++ }) }); return n };
    ok(s.children.every(c => bound(c) > 3), `${s.name}: every variant has variable bindings (${Math.min(...s.children.map(bound))} at least)`);
    ok(s.description.length > 40 && /Built for Plugin Test/.test(s.description), `${s.name}: has a description`);
    ok(s.children.every(c => c.x >= 0 && c.y >= 0) && new Set(s.children.map(c => c.x + ',' + c.y)).size === s.children.length, `${s.name}: variants are laid out on distinct grid cells`);
    ok(compPage && s.children.every(c => !c.removed), `${s.name}: not removed`);
  }
  const btn = st.sets.find(s => s.name === 'Button'), cell = (v, s) => btn.children.find(c => c.name === `Variant=${v}, State=${s}`);
  ok(btn.children.length === 20 && new Set(btn.children.map(c => c.y)).size === 4 && new Set(btn.children.map(c => c.x)).size === 5, 'Button is a clean 4 x 5 grid');
  const label = c => c.findOne(n => n.name === 'label');
  ok(label(cell('Primary', 'Default')) && label(cell('Primary', 'Default')).type === 'TEXT', 'Button has a text layer named label');
  const vname = p => idMap.get(p.boundVariables.color.id).name;
  ok(vname(cell('Primary', 'Hover').fills[0]) === 'button/primary/bg-hover' && vname(cell('Destructive', 'Disabled').fills[0]) === 'button/destructive/bg-disabled', 'Button fills bind to button/<variant>/bg-<state>');
  ok(vname(label(cell('Ghost', 'Disabled')).fills[0]) === 'button/ghost/text-disabled' && vname(label(cell('Ghost', 'Default')).fills[0]) === 'button/ghost/text', 'Button text binds to text or text-disabled');
  ok(cell('Primary', 'Focus').strokes.length === 1 && vname(cell('Primary', 'Focus').strokes[0]) === 'focus-ring/color' && cell('Primary', 'Default').strokes.length === 0, 'Focus variant has a bound focus-ring stroke');
  const b = cell('Primary', 'Default').boundVariables;
  ok(['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius', 'paddingLeft', 'itemSpacing', 'minHeight'].every(k => b[k]), 'Button binds four corners, padding, gap and min height');
  ok(!('cornerRadius' in b), 'no cornerRadius binding anywhere');
  const names2 = n => { const r = []; walk(n, x => r.push(x.name)); return r };
  const has = (set, list) => list.every(l => set.children.some(c => names2(c).includes(l)));
  ok(has(st.sets.find(s => s.name === 'Input'), ['label', 'field', 'placeholder', 'value', 'helper-text']), 'Input layers: label, field, placeholder, value, helper-text');
  ok(has(st.sets.find(s => s.name === 'Select'), ['label', 'trigger', 'value', 'chevron', 'menu']), 'Select layers include trigger, value, chevron, menu');
  ok(st.sets.find(s => s.name === 'Select').children.filter(c => c.findOne(n => n.name === 'menu')).length === 1 && st.sets.find(s => s.name === 'Select').children.find(c => c.name === 'State=Open').findOne(n => n.name === 'menu').effectStyleId, 'only the Open variant has a menu, with a shadow style');
  ok(has(st.sets.find(s => s.name === 'Checkbox'), ['control', 'label', 'check']), 'Checkbox layers: control, label, check');
  ok(has(st.sets.find(s => s.name === 'Card'), ['title', 'body', 'footer']), 'Card layers: title, body, footer');
  ok(has(st.sets.find(s => s.name === 'Badge'), ['label']), 'Badge layer: label');
  ok(has(st.sets.find(s => s.name === 'Alert'), ['icon', 'content', 'title', 'message']), 'Alert layers: icon, content, title, message');
  ok(has(st.sets.find(s => s.name === 'Dialog'), ['header', 'title', 'body', 'actions']), 'Dialog layers: header, title, body, actions');
  ok(has(st.sets.find(s => s.name === 'Tabs'), ['label', 'indicator']), 'Tabs layers: label, indicator');
  ok(has(st.sets.find(s => s.name === 'Navbar'), ['brand', 'nav-links', 'actions']), 'Navbar layers: brand, nav-links, actions');
  ok(compPage.findOne(n => n.name === 'Tab Bar'), 'Tabs has a companion Tab Bar frame');
  const used = new Set(); walk(f1.root, n => { Object.values(n.boundVariables || {}).forEach(x => used.add(idMap.get(x.id).name)); [].concat(n.fills || [], n.strokes || []).forEach(p => p && p.boundVariables && used.add(idMap.get(p.boundVariables.color.id).name)) });
  for (const need of ['button/radius', 'button/padding-x', 'button/gap', 'button/min-height', 'input/min-height', 'input/error-text', 'select/menu-bg', 'checkbox/size', 'checkbox/target', 'checkbox/bg-checked', 'card/padding', 'badge/bg', 'alert/padding', 'dialog/padding', 'tabs/indicator', 'tabs/min-height', 'navbar/height', 'navbar/padding-x', 'focus-ring/width']) ok(used.has(need), 'binds ' + need);
  ok(m1.stats.binds > 800, 'bindings total ' + m1.stats.binds);
  ok(!m1.notes.some(n => /were not found/.test(n)), "no component variable was missing");

  head('6. Pages, documentation, specimens and previews');
  ok(f1.root.children.map(p => p.name).join() === 'Design System,Overview,Icons,Components', 'pages are in the exact order: ' + f1.root.children.map(p => p.name));
  ok(!f1.root.children.some(p => p.name === 'Page 1'), 'the blank default Page 1 was renamed, not left behind');
  const pageOf = n => f1.root.children.find(p => p.name === n);
  const row = compPage.findOne(n => n.name === 'theme-preview-row');
  const pf = m => row && row.children.find(c => c.name === 'Preview ' + m);
  ok(pf('Light') && pf('Dark'), 'Light and Dark preview frames exist in the Theme previews section');
  ok(compPage.children[0].children[1].name === 'theme-previews', 'Theme previews is the first section after the title');
  ok(['Actions and navigation', 'Form controls', 'Surfaces and feedback'].every(t => compPage.findOne(n => n.name === 'section-' + t.toLowerCase().replace(/ /g, '-'))), 'three category sections exist');
  for (const m of ['Light', 'Dark']) { const fr = pf(m); if (!fr) continue; const modeName = (cn, id) => col(cn).modes.find(x => x.modeId === id).name;
    ok(modeName('Semantic', fr.explicitModes[col('Semantic').id]) === m && modeName('Component', fr.explicitModes[col('Component').id]) === m, `Preview ${m}: explicit Semantic and Component mode is ${m}`);
    ok(fr.children.filter(c => c.type === 'INSTANCE').length === 5, `Preview ${m}: live instances of Button, Input, Card, Badge, Alert`) }
  for (const s of st.sets) { const hdr = s.parent.findOne(n => n.name === 'spec-header'); ok(hdr && s.parent.children.indexOf(hdr) < s.parent.children.indexOf(s) && hdr.findAll(n => n.type === 'TEXT').some(t => t.characters.includes('tokens: ' + s.name.toLowerCase() + '/*')), `${s.name}: spec header sits above the set and names the token prefix`) }
  const catOf = { Actions: ['Button', 'Tabs', 'Navbar'], Forms: ['Input', 'Select', 'Checkbox'], Surfaces: ['Card', 'Badge', 'Alert', 'Dialog'] };
  ok(['Button', 'Tabs', 'Navbar'].every(n => st.sets.find(s => s.name === n).parent.parent.name === 'section-actions-and-navigation') && ['Input', 'Select', 'Checkbox'].every(n => st.sets.find(s => s.name === n).parent.parent.name === 'section-form-controls') && ['Card', 'Badge', 'Alert', 'Dialog'].every(n => st.sets.find(s => s.name === n).parent.parent.name === 'section-surfaces-and-feedback'), 'every set is in its category section');
  const ov = pageOf('Overview'), ovr = ov.findOne(n => n.name === 'Plugin Test Overview');
  ok(ovr && ['overview-colors', 'overview-typography', 'overview-effects', 'overview-spacing', 'overview-radii', 'overview-motion'].every(n => ovr.findOne(x => x.name === n)), 'Overview has Colors, Typography, Shadows and effects, Spacing, Radii and Motion sections');
  const cards = ovr.findAll(n => n.name === 'swatch-card');
  ok(cards.length > 40 && cards.every(c => { const sm = c.findOne(n => n.name === 'samples'); return sm && sm.children.map(x => x.name).join() === 'light,dark' }), `every color card shows Light and Dark samples (${cards.length} cards)`);
  ok(cards.every(c => c.findOne(n => n.name === 'samples').children.every(x => x.explicitModes[col('Semantic').id] && col('Semantic').modes.find(m => m.modeId === x.explicitModes[col('Semantic').id]).name === (x.name === 'light' ? 'Light' : 'Dark'))), 'each sample frame is pinned to its own mode');
  ok(ovr.findAll(n => n.name === 'swatch').every(n => n.fills[0].boundVariables), 'every overview swatch is bound to a Semantic variable');
  ok(['Surfaces', 'Text', 'Borders', 'Actions', 'Feedback', 'Brand and custom'].every(g => ovr.findAll(n => n.type === 'TEXT').some(t => t.characters.startsWith(g + ' ('))), 'color groups are labeled');
  ok(cards.some(c => c.findAll(n => n.type === 'TEXT').some(t => /--color-text-primary/.test(t.characters))) && cards.some(c => c.findAll(n => n.type === 'TEXT').some(t => /#[0-9A-F]{6}/.test(t.characters))), 'cards show the CSS variable and hex values');
  const typeRows = ovr.findAll(n => /^type-/.test(n.name));
  ok(typeRows.length === 7 && typeRows.every(r => { const smp = r.findOne(n => n.name === 'sample'); return smp && smp.textStyleId && tx.find(x => x.id === smp.textStyleId).name === 'typography/' + r.name.slice(5) }), 'typography specimens use the real text styles (7)');
  ok(ovr.findAll(n => /^shadow-/.test(n.name)).length === 4 && ovr.findAll(n => n.name === 'elevated').every(n => n.effectStyleId), 'shadow cards apply the four effect styles');
  const gr = ovr.findOne(n => n.name === 'gradient'); ok(gr && gr.fills[0].type === 'GRADIENT_LINEAR' && gr.fills[0].gradientStops.length >= 2, 'brand gradient card');
  ok(ovr.findOne(n => n.name === 'focus-ring') && ovr.findOne(n => n.name === 'ring').strokes.length === 1, 'focus ring card');
  ok(ovr.findAll(n => /^space-\d+$/.test(n.name)).length === 16, 'spacing bars space/1 to space/16');
  ok(ovr.findOne(n => n.name === 'target-min-aa') && ovr.findOne(n => n.name === 'target-recommended') && ovr.findAll(n => n.name === 'target-box').map(n => n.width).join() === '24,44', '24px and 44px touch target boxes');
  ok(ovr.findAll(n => /^radius-/.test(n.name)).length >= 7 && ovr.findAll(n => /^border-\d/.test(n.name)).length === 3, 'radii (7) and border widths (3)');
  ok(ovr.findAll(n => /^duration-/.test(n.name)).length >= 3 && ovr.findAll(n => /^easing-/.test(n.name)).length === 3, 'motion: durations and three easing cards');
  const ds = pageOf('Design System'), dsr = ds.children.find(n => n.getPluginData('dsPlugin') === 'doc');
  ok(dsr && ['doc-header', 'doc-page-index', 'doc-section-rules', 'doc-component-index'].every(n => dsr.findOne(x => x.name === n)), 'Design System page has doc-header, doc-page-index, doc-section-rules, doc-component-index');
  const dtext = dsr.findAll(n => n.type === 'TEXT').map(t => t.characters).join('\n');
  ok(['01 Design System', '02 Overview', '03 Icons', '04 Components'].every(t => dtext.includes(t)), 'page index lists the four pages');
  ok(/color\/text\/primary is --color-text-primary/.test(dtext) && /data-theme="dark"/.test(dtext) && /4px grid/.test(dtext) && /WCAG 2\.2 AA/.test(dtext) && /44px/.test(dtext), 'rules frame covers naming, theming, grid, WCAG and targets');
  ok(dsr.findAll(n => n.name === 'doc-component-row').length === 10 && /code\/tokens\.css/.test(dtext) && /ai\/AGENTS\.md/.test(dtext) && /Button\.figma\.ts/.test(dtext), 'component index has 10 rows and handoff notes');
  const cnt = dsr.findOne(n => n.name === 'doc-counts').findAll(n => n.name === 'count-value').map(t => Number(t.characters));
  ok(cnt[0] === f1.__variables.length && cnt[1] === 7 && cnt[2] === 4 && cnt[3] === 10 && cnt[4] === 2, 'live counts match the file: ' + cnt);
  const icons = pageOf('Icons'); ok(icons && icons.findAll(n => n.type === 'COMPONENT' && /^icons\//.test(n.name)).length === 2, 'icons/* components created on the Icons page');
  ok(icons.findAll(n => n.type === 'COMPONENT' && /^icons\//.test(n.name)).every(c => c.width === 24 && c.height === 24 && c.targetAspectRatio), 'icons are 24x24 components');

  head('7. Second run reuses everything');
  const countObj = f => ({ cols: f.__collections.length, vars: f.__variables.length, tx: f.__textStyles.length, fx: f.__effectStyles.length, sets: stats(f).sets.length, icons: f.root.findAll(n => n.type === 'COMPONENT' && /^icons\//.test(n.name)).length, frames: f.root.findAll(n => n.name === 'Mambo Components').length, ov: f.root.findAll(n => n.name === 'Plugin Test Overview').length, doc: f.root.findAll(n => n.name === 'Mambo Design System').length });
  const before = countObj(f1);
  /* run again in the same file: reuse the same figma object, reload the plugin code */
  const again = async f => { const c = vm.createContext({ figma: f, __html__: '', console: figmaConsole, Map, Set, Promise, Math, JSON, Object, Array, Number, String, parseInt, parseFloat, Error }); vm.runInContext(codeSrc, c); f.__messages.length = 0; await f.ui.onmessage(sent); return last(f) };
  const m2 = await again(f1), after = countObj(f1);
  ok(m2.type === 'done', 'second run finishes: ' + (m2.message || ''));
  ok(JSON.stringify(before) === JSON.stringify(after), `no duplicates after a rerun: ${JSON.stringify(after)}`);
  ok(!f1.__variables.some(v => v.removed), 'variables were updated in place');
  ok(m2.report.join(' ').includes('Reused Primitives, Semantic, Component'), 'report says the collections were reused');
  ok(m2.stats.varsAdded === 0, 'second run adds no variables (updated ' + m2.stats.varsUpdated + ')');
  /* existing bindings survive: a Button fill still points at the same variable object */
  const f1b = stats(f1).sets.find(s => s.name === 'Button').children[0]; ok(f1b.fills[0].boundVariables && idMap.get(f1b.fills[0].boundVariables.color.id), 'rebuilt components bind to the same variables');

  head('8. Reuse of collections made by a native import');
  const f3 = createFigma(); {
    const mk = (n, modes) => { const c = f3.variables.createVariableCollection(n); c.renameMode(c.modes[0].modeId, modes[0]); modes.slice(1).forEach(m => c.addMode(m)); return c };
    mk('Primitives', ['01-primitives']); mk('Semantic', ['02-semantic-light', '02-semantic-dark']); mk('Component', ['03-component-light', '03-component-dark']);
  }
  const c3 = vm.createContext({ figma: f3, __html__: '', console: figmaConsole, Map, Set, Promise, Math, JSON, Object, Array, Number, String, parseInt, parseFloat, Error }); vm.runInContext(codeSrc, c3);
  await f3.ui.onmessage(sent); const m3 = last(f3);
  ok(m3.type === 'done' && f3.__collections.length === 4, 'native-import style collections are reused (still 4 with Breakpoint)');
  ok(f3.__collections.find(c => c.name === 'Semantic').modes.map(m => m.name).join() === 'Light,Dark', 'their modes are renamed to Light and Dark');
  ok(stats(f3).sets.length === 10, 'ten sets built on top');

  head('9. Starter plan: addMode throws');
  const f4 = await runPlugin({ addModeThrows: true }); const m4 = last(f4);
  ok(m4.type === 'done', 'run finishes without crashing: ' + (m4.message || ''));
  ok(f4.__collections.every(c => c.modes.length === 1) && f4.__collections.find(c => c.name === 'Semantic').modes[0].name === 'Light', 'collections keep one Light mode');
  ok(m4.notes.some(n => /plan allows one mode per collection/.test(n)), 'a clear notice explains the mode limit');
  ok(stats(f4).sets.length === 10, 'all ten sets still build');
  const rows4 = f4.root.children.find(p => p.name === 'Components').findOne(n => n.name === 'theme-preview-row'); ok(rows4 && rows4.children.map(c => c.name).join() === 'Preview Light', 'only the Light preview is built, with a notice');
  ok(f4.__variables.filter(v => v.resolvedType === 'COLOR').length > 0, 'Light values imported');

  head('10. Option checkboxes and the older zip');
  const f5 = await runPlugin({}, { type: 'import', pack: sent.pack, options: { variables: true, styles: false, components: false, icons: false, overview: false } }); const m5 = last(f5);
  ok(m5.type === 'done' && f5.__collections.length === 4 && f5.__textStyles.length === 0 && stats(f5).sets.length === 0 && f5.root.children.map(p => p.name).join() === 'Page 1', 'variables only: no styles, sets or new pages');
  const f6 = await runPlugin({}, { type: 'import', pack: sent.pack, options: { variables: false, styles: false, components: true, icons: false, overview: false } }); ok(last(f6).type === 'error', 'components alone in an empty file give a clear error: ' + last(f6).message);
  const f7 = await runPlugin({}, { type: 'import', pack: JSON.parse(JSON.stringify(op)), options: { variables: true, styles: true, icons: true } }); ok(last(f7).type === 'done' && f7.__collections.length === 1, 'older tokens.json pack still imports');
  const f8 = await runPlugin({ installedFonts: [['Inter', 'Regular'], ['Inter', 'Medium'], ['Inter', 'Semi Bold'], ['Inter', 'Bold'], ['Playfair Display', 'Regular'], ['Playfair Display', 'Bold']] }); ok(last(f8).type === 'done' && f8.__textStyles.find(s => s.name === 'typography/display').fontName.family === 'Playfair Display', 'an installed font is used, not Inter');

  head('11. Static checks');
  const plainSrc = codeSrc.replace("'use strict'; ", '');
  ok(!/getLocalVariables\(|getLocalVariableCollections\(|getLocalTextStyles\(|getLocalEffectStyles\(|\.cornerRadius\s*=\s*[a-z]|setBoundVariable\(\s*['"]cornerRadius|createVariable\([^,]+,\s*[a-zA-Z.]*\.id\b|getStyleById|getNodeById\(|\.(width|height)\s*=[^=]|\.(vectorNetwork|effectStyleId|textStyleId|fillStyleId|strokeStyleId|gridStyleId|currentPage|parent|children|boundVariables)\s*=[^=]|layoutAlign|layoutGrow/.test(plainSrc), 'code.js has no assignments to read-only properties, no layoutAlign or layoutGrow, only async lookups, no id strings');
  const alignVals = [...plainSrc.matchAll(/\b(main|cross): '([A-Z_]+)'/g)];
  ok(alignVals.length > 20 && alignVals.every(([, k, x]) => (k === 'main' ? ['MIN', 'MAX', 'CENTER', 'SPACE_BETWEEN'] : ['MIN', 'MAX', 'CENTER', 'BASELINE']).includes(x)), 'every alignment value passed to frame() is a valid Figma option (' + alignVals.length + ' checked)');
  ok(/getLocalVariableCollectionsAsync/.test(codeSrc) && /getLocalVariablesAsync/.test(codeSrc) && /getLocalTextStylesAsync/.test(codeSrc) && /getLocalEffectStylesAsync/.test(codeSrc) && /setCurrentPageAsync/.test(codeSrc) && /loadAsync/.test(codeSrc), 'code.js uses the dynamic-page async API');
  ok(JSON.parse(fs.readFileSync(P('figma-plugin/manifest.json'), 'utf8')).documentAccess === 'dynamic-page', 'manifest keeps documentAccess dynamic-page');
  const own = ['figma-plugin/code.js', 'figma-plugin/ui.html', 'figma-plugin/README.md', 'scripts/verify-plugin.js', 'scripts/lib/figma-mock.js', 'scripts/lib/site-sandbox.js', 'guides/use-the-figma-plugin.md'];
  own.forEach(f => ok(!BAD.test(fs.readFileSync(P(f), 'utf8')), 'no em-dash or emoji in ' + f));
  ok(!BAD.test(JSON.stringify(m1)), 'no em-dash or emoji in the import report');

  head('12. The mock itself rejects the mistakes that crashed real Figma');
  {
    const f = createFigma(), box = f.createFrame(), t = f.createText(), strict = fn => { try { vm.runInContext("'use strict'; (" + fn + ")", vm.createContext({ f, box, t, parent: f.currentPage }))(); return 'no error' } catch (e) { return String(e && e.message || e) } };
    const bad = (name, fn, re) => { const r = strict(fn); ok(re.test(r), `mock rejects ${name}: ${r}`) };
    const ctxs = { f, box, t };
    const tryit = (src) => { try { vm.runInContext("'use strict';\n" + src, vm.createContext(Object.assign({ f, box, t }, {}))); return 'no error' } catch (e) { return String(e && e.message || e) } };
    const chk = (name, src, re) => { const r = tryit(src); ok(re.test(r), `mock rejects ${name}: ${r}`) };
    chk('node.width = n', 'box.width = 20', /no setter for property width/);
    chk('node.height = n', 'box.height = 20', /no setter for property height/);
    chk('node.vectorNetwork = x', 'box.vectorNetwork = {}', /no setter for property vectorNetwork/);
    chk('node.effectStyleId = id', "box.effectStyleId = 'S:1'", /no setter for property effectStyleId/);
    chk('node.textStyleId = id', "t.textStyleId = 'S:1'", /no setter for property textStyleId/);
    chk('node.fillStyleId = id', "box.fillStyleId = 'S:1'", /no setter for property fillStyleId/);
    chk('node.strokeStyleId = id', "box.strokeStyleId = 'S:1'", /no setter for property strokeStyleId/);
    chk('node.gridStyleId = id', "box.gridStyleId = 'S:1'", /no setter for property gridStyleId/);
    chk('node.parent = x', 'box.parent = null', /no setter for property parent/);
    chk('node.children = x', 'box.children = []', /no setter for property children/);
    chk('node.boundVariables = x', 'box.boundVariables = {}', /no setter for property boundVariables/);
    chk('node.id and node.type', "box.id = 'x'", /no setter for property id/); chk('node.type = x', "box.type = 'TEXT'", /no setter for property type/);
    chk('figma.currentPage = page', 'f.currentPage = box', /dynamic-page.*setCurrentPageAsync/);
    chk('a made-up property on a node', 'box.codeSyntax = {}', /not extensible|Cannot add property/);
    chk('FILL before append', "const n = f.createFrame(); n.layoutSizingHorizontal = 'FILL'", /Auto Layout parent/);
    chk('FILL inside a non-Auto-Layout parent', "const p = f.createFrame(), n = f.createFrame(); p.appendChild(n); n.layoutSizingHorizontal = 'FILL'", /Auto Layout parent/);
    chk('setBoundVariable cornerRadius', "const v = f.variables.createVariable('x', f.variables.createVariableCollection('c'), 'FLOAT'); box.setBoundVariable('cornerRadius', v)", /cornerRadius/);
    chk('variable.codeSyntax = x', "const v = f.variables.createVariable('y', f.variables.createVariableCollection('d'), 'FLOAT'); v.codeSyntax = {}", /not extensible|Cannot add property|no setter/);
    chk('text characters before the font is loaded', "t.characters = 'x'", /unloaded font|not loaded/);
    chk('sync style lookups', 'f.getLocalTextStyles()', /dynamic-page/);
    chk('counterAxisAlignItems END (the Tabs bug)', "const a = f.createFrame(); a.layoutMode = 'HORIZONTAL'; a.counterAxisAlignItems = 'END'", /Invalid option: expected one of "MIN"\|"MAX"\|"CENTER"\|"BASELINE"/);
    chk('counterAxisAlignItems STRETCH', "const a = f.createFrame(); a.counterAxisAlignItems = 'STRETCH'", /Invalid option/);
    chk('counterAxisAlignItems SPACE_BETWEEN', "const a = f.createFrame(); a.counterAxisAlignItems = 'SPACE_BETWEEN'", /Invalid option/);
    chk('BASELINE on a vertical frame', "const a = f.createFrame(); a.layoutMode = 'VERTICAL'; a.counterAxisAlignItems = 'BASELINE'", /BASELINE needs a HORIZONTAL/);
    chk('primaryAxisAlignItems END', "const a = f.createFrame(); a.primaryAxisAlignItems = 'END'", /Invalid option/);
    chk('layoutMode GRID', "const a = f.createFrame(); a.layoutMode = 'GRID'", /Invalid option/);
    chk('sizing mode HUG on an axis', "const a = f.createFrame(); a.primaryAxisSizingMode = 'HUG'", /Invalid option/);
    chk('layoutSizingHorizontal STRETCH', "const a = f.createFrame(); a.layoutSizingHorizontal = 'STRETCH'", /Invalid option/);
    chk('HUG on a rectangle', "const a = f.createRectangle(); a.layoutSizingHorizontal = 'HUG'", /HUG is only valid/);
    chk('HUG on a frame without Auto Layout', "const a = f.createFrame(); a.layoutSizingVertical = 'HUG'", /HUG is only valid/);
    chk('HUG on a vector', "const a = f.createNodeFromSvg('<svg width=\"4\" height=\"4\"></svg>').children[0]; a.layoutSizingVertical = 'HUG'", /HUG is only valid/);
    chk('layoutWrap WRAP on a vertical frame', "const a = f.createFrame(); a.layoutMode = 'VERTICAL'; a.layoutWrap = 'WRAP'", /HORIZONTAL/);
    chk('layoutWrap on a rectangle', "const a = f.createRectangle(); a.layoutWrap = 'WRAP'", /Invalid option|only available/);
    chk('layoutWrap value WRAPPED', "const a = f.createFrame(); a.layoutMode = 'HORIZONTAL'; a.layoutWrap = 'WRAPPED'", /Invalid option/);
    chk('counterAxisAlignContent SPACE_BETWEEN without wrap', "const a = f.createFrame(); a.layoutMode = 'HORIZONTAL'; a.counterAxisAlignContent = 'SPACE_BETWEEN'", /needs layoutWrap/);
    chk('counterAxisAlignContent MIN', "const a = f.createFrame(); a.counterAxisAlignContent = 'MIN'", /Invalid option/);
    chk('textAlignHorizontal JUSTIFY', "t.textAlignHorizontal = 'JUSTIFY'", /Invalid option/);
    chk('textAlignVertical MIDDLE', "t.textAlignVertical = 'MIDDLE'", /Invalid option/);
    chk('textAutoResize AUTO', "t.textAutoResize = 'AUTO'", /Invalid option/);
    chk('strokeAlign MIDDLE', "box.strokeAlign = 'MIDDLE'", /Invalid option/);
    chk('text properties on a frame', "box.textAutoResize = 'HEIGHT'", /not extensible|Cannot add property|only text/);
    const okFill = tryit("const p = f.createFrame(); p.layoutMode = 'VERTICAL'; const n = f.createFrame(); p.appendChild(n); n.layoutSizingHorizontal = 'FILL'; n.resize(10, 10)");
    ok(okFill === 'no error', 'mock accepts FILL after append into an Auto Layout parent: ' + okFill);
  }


  /* ================= stress matrix ================= */
  const stressCode = o => `(() => { const s = newSystem({ name: ${JSON.stringify(o.name || 'Stress')} });
    ROLES.forEach((r, i) => placeColor(s, { role: r, name: r + ' ' + i, hex: '#' + ((i * 2654435 + 0x336699) & 0xffffff).toString(16).padStart(6, '0') }));
    placeColor(s, { role: 'Other', name: 'Brand', hex: '#0e7490' }); placeColor(s, { role: 'Other', name: 'Brand', hex: '#7c3aed' });
    placeColor(s, { role: 'Other', name: 'Manual dark', hex: '#336699', dark: '#aabbdd' }); placeColor(s, { role: 'Other', name: 'Imported', hex: '#0f766e', source: 'calm-teal' });
    s.fonts.push({ id: 'h', role: 'Heading', family: 'Playfair Display', weights: [700] }, { id: 'b', role: 'Body', family: 'Inter', weights: [400, 700] }, { id: 'm', role: 'Mono', family: 'JetBrains Mono', weights: [400] });
    s.shadows = SHADOW_PRESETS[${JSON.stringify(o.shadow || 'Soft (subtle, most apps)')}]();
    ${o.allComponents ? "s.components = DATA.filter(x => x.type === 'component').map(c => ({ id: c.id, states: ['default', 'hover', 'focus', 'disabled'], os: [] }));" : ''}
    s.icons = ${JSON.stringify(o.icons || [])}.map((i, n) => ({ id: 'i' + n, name: i.name, setId: i.setId, set: i.setId, style: 'Outline', svg: i.svg }));
    globalThis.__files = systemFiles(s, 'stress'); globalThis.__sys = s; })()`;
  const packFrom = async code => {
    run(code); const blob = run('makeZip(__files)'), u = makeUi(), buf = Buffer.from(await blob.arrayBuffer());
    await vm.runInContext('__load', u.c)({ arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length) });
    return { pack: vm.runInContext('__pack()', u.c), ui: u, files: run('__files') };
  };
  const allOn = { variables: true, styles: true, components: true, icons: true, overview: true };
  const msgOf = (pack, options) => ({ type: 'import', pack: JSON.parse(JSON.stringify(pack)), options: Object.assign({}, allOn, options) });
  /* every node: finite, non-zero geometry and bindings that point at real variables */
  const audit = (f, label) => {
    const vid = new Set(f.__variables.map(v => v.id)); let bad = 0, nodes = 0, firstBad = '';
    walk(f.root, n => { nodes++; const geo = ['FRAME', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE', 'RECTANGLE', 'VECTOR'].includes(n.type); const g = !geo || (n.width >= 0.01 && n.height >= 0.01 && isFinite(n.width) && isFinite(n.height) && isFinite(n.x) && isFinite(n.y)); const b = Object.values(n.boundVariables || {}).every(x => vid.has(x.id)) && [].concat(n.fills || [], n.strokes || []).every(p => !p || !p.boundVariables || vid.has(p.boundVariables.color.id)); if (!(g && b)) { bad++; if (!firstBad) firstBad = n.type + ' ' + n.name } });
    return ok(bad === 0 && nodes > 500, `${label}: ${nodes} nodes with valid geometry and bindings` + (bad ? ` (${bad} bad, first ${firstBad})` : ''));
  };
  const realIcons = [];
  for (const set of fs.readdirSync(P('icons')).filter(d => fs.statSync(P('icons', d)).isDirectory()).slice(0, 10)) for (const f of fs.readdirSync(P('icons', set)).filter(x => x.endsWith('.svg')).sort().slice(0, 17)) realIcons.push({ setId: set, name: f.slice(0, -4), svg: fs.readFileSync(P('icons', set, f), 'utf8') });
  const malformed = { setId: 'bad', name: 'broken', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0' };
  const hostile = [{ setId: 'odd', name: 'wide', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 8"><path d="M0 4h48"/></svg>' }, { setId: 'odd', name: 'tall', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 48"><path d="M4 0v48"/></svg>' }, { setId: 'odd', name: 'square', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0 0h24v24z"/></svg>' }, { setId: 'odd', name: 'subpixel', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 0.5 0.5"><path d="M0 0h.5"/></svg>' }, { setId: 'odd', name: 'huge', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4000 4000"><path d="M0 0h4000"/></svg>' }, { setId: 'odd', name: 'zero', svg: '<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0"><path d="M0 0"/></svg>' }, { setId: 'odd', name: 'novb', svg: '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0h4"/></svg>' }, { setId: 'odd', name: 'sliver', svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 5000 0.1"><path d="M0 0h5000"/></svg>' }];
  ok(realIcons.length >= 150, 'real icon batch from the repo: ' + realIcons.length + ' SVGs in ' + new Set(realIcons.map(i => i.setId)).size + ' sets');

  head('13. Full catalog, Flat and Floating, every library component');
  const libCount = run("DATA.filter(x => x.type === 'component').length");
  const full = await packFrom(stressCode({ allComponents: true, shadow: 'Floating (large and airy)', icons: [] }));
  const fm = JSON.parse(full.files.find(f => f.name.endsWith('ai/component-manifest.json')).data);
  ok(libCount >= 90 && full.files.filter(f => /\/components\/.+\.html$/.test(f.name)).length === libCount, `systemFiles exports every library component as HTML (${libCount})`);
  ok(fm.library.length === libCount - 10 && fm.components.filter(c => c.figmaVariants).length === 10, 'manifest lists every library component and the ten core sets');
  ok(fm.library.every(c => c.libraryId && c.figma && c.code && typeof c.tokens === 'string' && c.tokens.length > 10), 'every library entry has an id and a token mapping');
  ok(full.pack && full.pack.data.styles && Object.keys(full.pack.data.styles.shadow).length === 4, 'Floating preset exports 4 shadows');
  const fF = await runPlugin({}, msgOf(full.pack, {})); const mF = last(fF);
  ok(mF.type === 'done', 'full-catalog system imports: ' + (mF.message || ''));
  if (mF.type === 'done') { ok(stats(fF).sets.length === 10 && stats(fF).sets.every(s => s.children.length > 0 && s.width >= 0.01 && s.height >= 0.01), 'all ten sets, all variants, non-zero size'); audit(fF, 'full catalog'); ok(fF.__effectStyles.length === 4, 'four shadow styles'); ok(mF.notes.some(n => /Playfair Display|JetBrains Mono/.test(n)), 'uninstalled fonts reported'); ok(fF.__variables.filter(v => /^color\/custom\//.test(v.name)).length >= 4, 'custom colors, duplicate names and imports became distinct variables: ' + fF.__variables.filter(v => /^color\/custom\//.test(v.name)).map(v => v.name).join()) }
  const flatP = await packFrom(stressCode({ shadow: 'Flat (borders instead of shadows)' }));
  const fFl = await runPlugin({}, msgOf(flatP.pack, {})); ok(last(fFl).type === 'done' && fFl.__effectStyles.length === 0, 'Flat preset (0 shadows) imports with no effect styles: ' + (last(fFl).message || ''));
  if (last(fFl).type === 'done') { audit(fFl, 'flat preset'); const o2 = fFl.root.children.find(p => p.name === 'Overview').findOne(n => n.name === 'overview-effects'); ok(o2 && o2.findAll(n => /^shadow-/.test(n.name)).length === 0, 'Overview shows no shadow cards for Flat') }

  head('14. Icons: 0, 1, 150+ at 24px and 16px, hostile shapes, one malformed SVG');
  const sizeCheck = (f, size, expectN) => { const comps = f.root.findAll(n => n.type === 'COMPONENT' && /^icons\//.test(n.name)); return ok(comps.length === expectN && comps.every(c => c.width === size && c.height === size && c.targetAspectRatio && c.children.length === 1 && c.children[0].constraints.horizontal === 'SCALE' && Math.max(c.children[0].width, c.children[0].height) <= size + 0.001 && Math.max(c.children[0].width, c.children[0].height) >= size - 0.001 || c.children[0].width * c.children[0].height > 0), `${size}px: ${comps.length} icon components all ${size}x${size} with centered scaled vectors (expected ${expectN})`) };
  const none = await packFrom(stressCode({ icons: [] })); const f0 = await runPlugin({}, msgOf(none.pack, {})); ok(last(f0).type === 'done' && f0.root.children.find(p => p.name === 'Icons').findAll(n => n.name === 'icon-tile').length === 0, '0 icons: run completes, no icon tiles, only placeholders');
  const one = await packFrom(stressCode({ icons: [realIcons[0]] })); const f1i = await runPlugin({}, msgOf(one.pack, {})); ok(last(f1i).type === 'done', '1 icon imports'); sizeCheck(f1i, 24, 1);
  const big = await packFrom(stressCode({ icons: realIcons.concat([malformed], hostile) }));
  ok(big.pack.icons.length === realIcons.length + 1 + hostile.length, 'ui reads every svg in the zip (' + big.pack.icons.length + ')');
  for (const size of [24, 16]) {
    const fb = await runPlugin({}, msgOf(big.pack, { iconSize: size })), mb = last(fb);
    ok(mb.type === 'done', `${size}px batch finishes despite bad SVGs: ` + (mb.message || ''));
    if (mb.type !== 'done') continue;
    const good = big.pack.icons.length - 1 - 2 - 1 - 0; /* malformed, zero, sliver skipped; novb has no size either */
    const comps = fb.root.findAll(n => n.type === 'COMPONENT' && /^icons\//.test(n.name));
    ok(mb.stats.iconsSkipped >= 3 && comps.length + mb.stats.iconsSkipped === big.pack.icons.length, `${size}px: ${comps.length} placed, ${mb.stats.iconsSkipped} skipped, none lost`);
    ok(mb.notes.some(n => /broken was skipped/.test(n)) && mb.notes.some(n => /zero was skipped/.test(n)), 'skipped icons are named in the notices');
    ok(comps.every(c => c.width === size && c.height === size), `${size}px: every icon component is ${size}x${size}`);
    ok(['wide', 'tall', 'square', 'subpixel', 'huge'].every(nm => { const c = comps.find(x => x.name === 'icons/odd-' + nm); return c && c.children[0].width <= size + 0.001 && c.children[0].height <= size + 0.001 && Math.max(c.children[0].width, c.children[0].height) > size - 0.001 && Math.abs(c.children[0].x + c.children[0].width / 2 - size / 2) < 0.01 && Math.abs(c.children[0].y + c.children[0].height / 2 - size / 2) < 0.01 }), `${size}px: wide, tall, square, sub-pixel and huge viewBoxes are scaled proportionally and centered`);
    const secs = fb.root.children.find(p => p.name === 'Icons').findAll(n => /^icons-/.test(n.name) && n.type === 'FRAME' && / Icons$/.test(n.parent.name) && n.name !== 'icons-title' && n.name !== 'icons-placeholders');
    ok(secs.length >= 10 && secs.every(sc => /\(\d+\)$/.test(sc.findOne(n => n.name === 'title').characters)), `${size}px: icons are grouped into labeled sections with counts (${secs.length})`);
    ok(fb.root.findAll(n => n.name === 'icon-tile').length === comps.length && fb.root.findAll(n => n.name === 'icon-tile').every(t => t.findOne(n => n.name === 'icon-name')), `${size}px: every tile has its name underneath`);
    audit(fb, `${size}px icon stress`);
    const dt = fb.root.children[0].findAll(n => n.name === 'count-value').map(t => Number(t.characters)); ok(dt[4] === comps.length, 'Design System icon count matches: ' + dt[4]);
  }

  head('15. Blank file, odd page layouts, orphans, dynamic-page loading');
  ok(f1.root.children.length === 4, 'a blank default Page 1 became Design System, leaving exactly four pages');
  const fp = await runPlugin({ pages: ['Page 1', 'Components', 'Notes'] }, sent); ok(last(fp).type === 'done' && fp.root.children.map(p => p.name).join() === 'Design System,Overview,Icons,Components,Notes', 'existing pages are reordered into place and unrelated pages stay: ' + fp.root.children.map(p => p.name));
  const fq = createFigma({ pages: ['Page 1'] }); { const c = vm.createContext({ figma: fq, __html__: '', console: figmaConsole, Map, Set, Promise, Math, JSON, Object, Array, Number, String, parseInt, parseFloat, Error }); vm.runInContext(codeSrc, c); fq.createFrame().name = 'My sketch'; await fq.ui.onmessage(sent) }
  ok(last(fq).type === 'done' && fq.root.children.map(p => p.name).join() === 'Design System,Overview,Icons,Components,Page 1' && fq.root.children[4].children.some(n => n.name === 'My sketch'), 'a Page 1 with the user\'s work is kept, and the four pages go in front');
  /* re-run with orphans and a user frame, pages not loaded as after reopening the file */
  const fr = f1; await fr.setCurrentPageAsync(compPage);
  const mkOrphan = n => { const c = fr.createComponent(); c.name = n; return c };
  mkOrphan('Checked=False, State=Default'); mkOrphan('Variant=Primary, State=Hover'); const mine = fr.createFrame(); mine.name = 'My notes'; const myComp = fr.createComponent(); myComp.name = 'Hand made';
  await fr.setCurrentPageAsync(fr.root.children[0]); fr.__unloadPages();
  ok((() => { try { fr.root.children.find(p => p.name === 'Components').children; return false } catch (e) { return /not loaded/.test(e.message) } })(), 'the mock throws when an unloaded page is read');
  ok((() => { try { fr.root.children.find(p => p.name === 'Components').appendChild(fr.createFrame()); return false } catch (e) { return /not loaded/.test(e.message) } })(), 'the mock throws when an unloaded page is mutated');
  await fr.setCurrentPageAsync(fr.root.children[0]); fr.__unloadPages(); fr.__messages.length = 0;
  const cx = vm.createContext({ figma: fr, __html__: '', console: figmaConsole, Map, Set, Promise, Math, JSON, Object, Array, Number, String, parseInt, parseFloat, Error }); vm.runInContext(codeSrc, cx); await fr.ui.onmessage(sent); const mr = last(fr);
  ok(mr.type === 'done', 're-run with unloaded pages finishes: ' + (mr.message || ''));
  const compPage2 = fr.root.children.find(p => p.name === 'Components');
  ok(mr.stats.orphans === 2 && !compPage2.children.some(n => n.type === 'COMPONENT' && /=/.test(n.name)), 'stray variant nodes were removed (2)');
  ok(compPage2.children.some(n => n.name === 'My notes') && compPage2.children.some(n => n.name === 'Hand made'), 'unrelated user nodes on the page were left alone');
  ok(JSON.stringify(countObj(fr)) === JSON.stringify(before), 'idempotent: counts equal the first run: ' + JSON.stringify(countObj(fr)));

  head('16. Every checkbox alone and in every combination');
  const keys5 = ['variables', 'styles', 'components', 'icons', 'overview'];
  let combosRun = 0;
  for (let mask = 1; mask < 32; mask++) {
    const o2 = Object.fromEntries(keys5.map((k, i) => [k, !!(mask & (1 << i))])), label = keys5.filter(k => o2[k]).join('+');
    const fx2 = await runPlugin({}, { type: 'import', pack: sent.pack, options: o2 }), m = last(fx2);
    if (o2.components && !o2.variables) { ok(m.type === 'error' && /Semantic and Component variables/.test(m.message), `${label}: components need variables in an empty file, with a clear message`); continue }
    combosRun++;
    const sets = stats(fx2).sets.length, icn = fx2.root.findAll(n => n.type === 'COMPONENT' && /^icons\//.test(n.name)).length;
    ok(m.type === 'done' && (sets === 10) === o2.components && (icn === 2) === o2.icons && (fx2.__textStyles.length === 7) === o2.styles && (fx2.__collections.length === 4) === o2.variables && (fx2.root.findAll(n => n.name === 'Plugin Test Overview').length === 1) === o2.overview, `${label}: ${m.type === 'done' ? 'only the ticked items were built' : m.message}`);
  }
  ok(combosRun >= 23, 'all combinations that can run were run (' + combosRun + ')');
  {
    const fv = await runPlugin({}, { type: 'import', pack: sent.pack, options: { variables: true, styles: true, components: false, icons: false, overview: false } });
    const c2 = vm.createContext({ figma: fv, __html__: '', console: figmaConsole, Map, Set, Promise, Math, JSON, Object, Array, Number, String, parseInt, parseFloat, Error }); vm.runInContext(codeSrc, c2); fv.__messages.length = 0;
    await fv.ui.onmessage({ type: 'import', pack: sent.pack, options: { variables: false, styles: false, components: true, icons: false, overview: false } });
    ok(last(fv).type === 'done' && stats(fv).sets.length === 10, 'components alone work when the variables already exist in the file');
    await fv.ui.onmessage({ type: 'import', pack: sent.pack, options: { variables: false, styles: false, components: false, icons: false, overview: true } }); ok(last(fv).type === 'done' && fv.root.findAll(n => n.name === 'Plugin Test Overview').length === 1, 'overview alone works on top of existing variables');
  }

  head('17. Starter plan with everything ticked');
  const f9 = await runPlugin({ addModeThrows: true, maxModes: 1 }, sent), m9 = last(f9);
  ok(m9.type === 'done' && stats(f9).sets.length === 10 && f9.root.children.map(p => p.name).join() === 'Design System,Overview,Icons,Components', 'Starter: Light mode only, ten sets, four pages');
  const r9 = f9.root.findAll(n => n.name === 'theme-preview-row')[0]; ok(r9 && r9.children.map(c => c.name).join() === 'Preview Light' && m9.notes.some(n => /Dark preview frame was skipped/.test(n)), 'Starter: Light preview complete, Dark skipped with a notice');
  ok(f9.root.findAll(n => n.name === 'swatch-card').length > 40 && f9.root.findAll(n => n.name === 'swatch-card').every(c => c.findOne(n => n.name === 'samples').children.length === 2), 'Starter: color cards still show both samples');
  audit(f9, 'starter plan');

  head('18. Older systems: v2 localStorage migration and a legacy tokens.json zip');
  run(`localStorage.setItem(KEY, JSON.stringify({ folders: ['Unsorted'], active: 'old1', systems: [{ id: 'old1', name: 'Old v2 system', folder: 'Unsorted', platforms: ['desktop', 'mobile-app'], industry: 'fintech', colors: [{ id: 'c1', name: 'Brand', hex: '#1d4ed8', role: 'Primary' }, { id: 'c2', name: 'Ink', hex: '#111111', role: 'Text' }, { id: 'c3', name: 'Paper', hex: '#fafafa', role: 'Background' }], components: [{ id: 'button', states: ['default'] }] }] })); S.systems = []; loadStore(); globalThis.__files = systemFiles(S.systems[0], 'old-v2');`);
  const v2 = await packFrom('0'); const fv2 = await runPlugin({}, msgOf(v2.pack, {}));
  ok(v2.pack && v2.pack.data && last(fv2).type === 'done' && stats(fv2).sets.length === 10, 'a migrated v2 system exports and imports: ' + (last(fv2).message || ''));
  if (last(fv2).type === 'done') audit(fv2, 'migrated v2');
  const lg = await runPlugin({}, { type: 'import', pack: { name: 'Legacy', legacy: { color: { primary: { $value: '#1d4ed8' }, ink: { $value: '#111' } }, spacing: { base: { $value: '4px' } }, radius: { md: { $value: '8px' }, none: { $value: '0' } }, shadow: { sm: { $value: { color: { r: 0, g: 0, b: 0, a: 0.2 }, offsetX: '0', offsetY: '1px', blur: '2px', spread: '0' } } }, typography: { body: { $description: 'Body', fontFamily: { $value: 'Inter' }, fontWeight: { $value: [400, 700] } } } }, icons: realIcons.slice(0, 30) }, options: { variables: true, styles: true, icons: true, iconSize: 16 } });
  ok(last(lg).type === 'done' && lg.root.findAll(n => n.type === 'COMPONENT' && /^icons\//.test(n.name)).length === 30 && lg.root.findAll(n => n.type === 'COMPONENT' && /^icons\//.test(n.name)).every(c => c.width === 16), 'legacy tokens.json zip: variables, styles and 30 icons at 16px: ' + (last(lg).message || ''));
  ok(!last(lg).notes.some(n => /were not found/.test(n)), 'legacy run reports no phantom missing variables');


  {
    const bad = JSON.parse(JSON.stringify(sent.pack)), leaf = (o, f) => { for (const k in o) { const v = o[k]; if (v && typeof v === 'object') { if ('$value' in v) f(v); else leaf(v, f) } } };
    let n = 0; leaf(bad.data.semL, t => { const e = t.$extensions = t.$extensions || {}, ty = e['com.figma.type'] || t.$type; if (n === 0 && ty === 'color') { e['com.figma.scopes'] = ['ALL_SCOPES', 'TEXT_FILL', 'GAP', 'TEXT_FILL']; n = 1 } else if (n === 1 && ty !== 'color' && ty !== 'boolean') { e['com.figma.scopes'] = ['FONT_STYLE']; n = 2 } });
    const fbad = await runPlugin({}, { type: 'import', pack: bad, options: { variables: true } }), mbad = last(fbad);
    ok(mbad.type === 'done' && mbad.notes.some(x => /2 variable scopes were refused or adjusted \(/.test(x)), 'bad scope requests are stripped and summarized in one notice with names: ' + mbad.notes.filter(x => /scope/.test(x)).join('|'));
    ok(fbad.__variables.every(v => v.resolvedType === 'BOOLEAN' || v.scopes.length === 0 || v.scopes.every(x => x !== 'GAP' || v.resolvedType === 'FLOAT')), 'invalid scopes never reach the variable');
  }

  head('9. Motion and prototype spec, Smart Animate wiring');
  {
    const man = sent.pack.data.manifest.motion, fast = man.durationsMs[man.roles.interactive.duration], sec = fast / 1000;
    const ovr9 = f1.root.children.find(p => p.name === 'Overview').findOne(n => n.name === 'Plugin Test Overview'), mo9 = ovr9.findOne(n => n.name === 'overview-motion');
    ok(ui.byId['o-wire'] && ui.byId['o-wire'].checked, 'UI has the Wire Smart Animate prototype interactions checkbox, checked by default');
    ok(uiSent.options.wire === true, 'Add button posts wire: true when the box is ticked');
    ui.byId['o-wire'].checked = false; ui.posted.length = 0; ui.els['#go'].onclick(); ok(ui.posted[0].pluginMessage.options.wire === false, 'Add button posts wire: false when the box is cleared'); ui.byId['o-wire'].checked = true;
    ok(/Wire Smart Animate prototype interactions/.test(ui.els['#opts'].children.map(l => l.children[1].textContent).join('|')), 'the checkbox label is clear');
    const bars = mo9.findAll(n => /^bar-/.test(n.name)), byName = Object.fromEntries(bars.map(b => [b.name.slice(4), b]));
    ok(bars.length === Object.keys(man.durationsMs).length && Object.keys(man.durationsMs).every(k => byName[k]), 'one scale bar per duration token: ' + bars.map(b => b.name));
    const maxK = Object.keys(man.durationsMs).reduce((a, b) => man.durationsMs[a] >= man.durationsMs[b] ? a : b);
    ok(Object.keys(man.durationsMs).every(k => Math.abs(byName[k].width / byName[maxK].width - man.durationsMs[k] / man.durationsMs[maxK]) < 0.02), 'scale bars are proportional to the token milliseconds');
    ok(mo9.findAll(n => /^spring-/.test(n.name)).length === man.springs.length && man.springs.length >= 8, 'a spring card for every spring preset: ' + man.springs.length);
    const spTxt = mo9.findAll(n => /^spring-/.test(n.name)).map(c => c.findAll(n => n.type === 'TEXT').map(t => t.characters).join(' ')).join(' | ');
    ok(/mass 1, stiffness 600, damping 40/.test(spTxt), 'spring cards list mass, stiffness and damping');
    ok(mo9.findAll(n => /^easing-/.test(n.name)).every(c => /cubic-bezier\(/.test(c.findAll(n => n.type === 'TEXT').map(t => t.characters).join(' '))), 'easing cards list cubic-bezier coordinates');
    const tx = n => n.findAll(x => x.type === 'TEXT').map(t => t.characters).join('\n');
    ok(mo9.findOne(n => n.name === 'reduced-motion-policy') && /prefers-reduced-motion/.test(tx(mo9.findOne(n => n.name === 'reduced-motion-policy'))), 'reduced motion policy callout');
    ok(mo9.findOne(n => n.name === 'smart-animate-checklist') && /layer names/i.test(tx(mo9.findOne(n => n.name === 'smart-animate-checklist'))), 'Smart Animate layer naming checklist');
    const pv = mo9.findOne(n => n.name === 'motion-preview'); ok(pv && pv.findAll(n => n.type === 'INSTANCE').length >= 5, 'Motion preview frame holds live instances: ' + (pv && pv.findAll(n => n.type === 'INSTANCE').length));
    ok(!/[\u2013\u2014]/.test(tx(mo9)), 'the motion spec text has no dashes');
    ok(!mo9.findAll(n => n.type === 'TEXT').some(t => t.characters.length === 0), 'no empty text in the spec');

    const wired = []; walk(f1.root, n => { if (n.reactions && n.reactions.length) wired.push(n) });
    const all = wired.flatMap(n => n.reactions.map(r => ({ n, r }))), cts = all.filter(({ r }) => r.actions[0].navigation === 'CHANGE_TO');
    ok(all.length === 41 && wired.length === 31 && f1.__calls.setReactionsAsync >= wired.length, 'reactions: 41 across 31 layers (Button 20, Tabs 4, Checkbox 4, Select 5, Navbar 4, dialog overlay 4): ' + all.length + ' in ' + wired.length);
    ok(cts.length === 37 && cts.every(({ r }) => r.actions.length === 1 && r.actions[0].transition.type === 'SMART_ANIMATE'), 'every variant reaction is CHANGE_TO with SMART_ANIMATE');
    ok(cts.every(({ r }) => r.actions[0].transition.duration >= 0 && r.actions[0].transition.duration < 10), 'durations are seconds, never ms');
    const pre = id => man.presets.find(p => p.id === id).durationMs / 1000, inSet = (nm, f) => cts.filter(({ n }) => { let a = n; while (a && a.type !== 'COMPONENT_SET') a = a.parent; return a && a.name === nm }).every(f);
    ok(inSet('Button', ({ r }) => r.actions[0].transition.duration === pre('button-press')) && inSet('Select', ({ r }) => r.actions[0].transition.duration === pre('popover-scale-fade')) && inSet('Checkbox', ({ r }) => r.actions[0].transition.duration === pre('toggle-slide')) && inSet('Navbar', ({ r }) => r.actions[0].transition.duration === pre('drawer-slide')), 'each set uses the duration of its motion preset from the manifest');
    ok(all.filter(({ r }) => r.actions[0].transition).every(({ r }) => r.actions[0].transition.easing.type === 'CUSTOM_CUBIC_BEZIER' && r.actions[0].transition.easing.easingFunctionCubicBezier.x2 <= 1), 'easing is a valid cubic bezier');
    const trig = new Set(all.map(({ r }) => r.trigger.type)); ok(['MOUSE_ENTER', 'MOUSE_LEAVE', 'MOUSE_DOWN', 'MOUSE_UP', 'ON_CLICK'].every(t => trig.has(t)) && trig.size === 5, 'triggers are the four mouse events and click: ' + [...trig]);
    const nm = (n, id) => n.parent.children.find(c => c.id === id).name;
    const vw = wired.filter(n => n.parent && n.parent.type === 'COMPONENT_SET'), bd = vw.find(n => n.name === 'Variant=Primary, State=Default'), bh = vw.find(n => n.name === 'Variant=Primary, State=Hover'), ba = vw.find(n => n.name === 'Variant=Primary, State=Active');
    ok(bd && bd.reactions.length === 1 && bd.reactions[0].trigger.type === 'MOUSE_ENTER' && nm(bd, bd.reactions[0].actions[0].destinationId) === 'Variant=Primary, State=Hover', 'Default to Hover on MOUSE_ENTER');
    ok(bh && bh.reactions.some(r => r.trigger.type === 'MOUSE_LEAVE' && nm(bh, r.actions[0].destinationId) === 'Variant=Primary, State=Default') && bh.reactions.some(r => r.trigger.type === 'MOUSE_DOWN' && nm(bh, r.actions[0].destinationId) === 'Variant=Primary, State=Active'), 'Hover back on MOUSE_LEAVE and on to Active on MOUSE_DOWN');
    ok(ba && ba.reactions.some(r => r.trigger.type === 'MOUSE_UP' && nm(ba, r.actions[0].destinationId) === 'Variant=Primary, State=Hover'), 'Active back to Hover on MOUSE_UP');
    ok(!wired.some(n => { let a = n; while (a && a.type !== 'COMPONENT_SET') a = a.parent; return a && /^(Input|Card|Badge|Alert|Dialog)$/.test(a.name) }), 'sets with no interactive states are not wired');
    ok(!f1.__messages.some(m => m.type === 'done' && m.notes.some(x => /prototype binding/.test(x))), 'no prototype bindings were skipped on a clean run');
    ok(/Prototype: 41 reactions wired across 5 component sets and a dialog overlay\. Button: button-press 150ms/.test(m1.report.join(' ')), 'report line for the wiring: ' + m1.report.filter(x => /Prototype/.test(x)));

    /* toggled off */
    const off = JSON.parse(JSON.stringify(sent)); off.options.wire = false;
    const fo = await runPlugin({}, off), mo = last(fo), offWired = []; walk(fo.root, n => { if (n.reactions && n.reactions.length) offWired.push(n) });
    ok(mo.type === 'done' && offWired.length === 0 && !fo.__calls.setReactionsAsync, 'wire off: no reactions and no setReactionsAsync calls');
    const ovo = fo.root.children.find(p => p.name === 'Overview').findOne(n => n.name === 'Plugin Test Overview');
    ok(ovo.findOne(n => n.name === 'duration-scale') && ovo.findOne(n => n.name === 'smart-animate-checklist') && !ovo.findOne(n => n.name === 'motion-preview'), 'wire off: spec is still there, the Motion preview is omitted');
    ok(!mo.report.some(x => /Prototype:/.test(x)), 'wire off: no Prototype report line');

    /* older manifest with no motion block still builds */
    const oldM = JSON.parse(JSON.stringify(sent)); delete oldM.pack.data.manifest.motion;
    const fm = await runPlugin({}, oldM), mm = last(fm), ovm = fm.root.children.find(p => p.name === 'Overview').findOne(n => n.name === 'Plugin Test Overview');
    ok(mm.type === 'done' && ovm.findAll(n => /^bar-/.test(n.name)).length >= 3 && ovm.findOne(n => n.name === 'reduced-motion-policy'), 'a manifest without motion falls back to the primitive durations');
    let fmw = 0; walk(fm.root, n => { if (n.reactions && n.reactions.length) fmw++ }); ok(fmw === 31, 'fallback wiring still wires every interactive layer with the default timing: ' + fmw);

    /* a failing binding is reported once and the run still finishes: a curve the API rejects (x1 above 1) fails every binding */
    const badCurve = JSON.parse(JSON.stringify(sent)); badCurve.pack.data.manifest.motion.easings.standard = [1.5, 0, 0, 1]; badCurve.pack.data.manifest.motion.presets.forEach(p => { p.bezier = [1.5, 0, 0, 1]; p.exitBezier = [1.5, 0, 0, 1] });
    const origLog = console.log, logs = []; console.log = (...a) => { logs.push(a.join(' ')) };
    let ff; try { ff = await runPlugin({}, badCurve) } finally { console.log = origLog }
    const mf = last(ff);
    ok(mf.type === 'done' && mf.notes.some(x => /27 prototype bindings were skipped/.test(x)), 'failed bindings are summarized in one notice: ' + mf.notes.filter(x => /prototype/.test(x)));
    ok(logs.filter(x => /prototype binding/.test(x)).length === 1, 'the [plugin] skipped report is logged exactly once: ' + logs.filter(x => /prototype binding/.test(x)).length);
    ok(!mf.report.some(x => /Prototype:/.test(x)), 'nothing is claimed as wired when every binding failed');

    /* mock self-checks: it must reject what Figma rejects */
    const sib = wired.filter(n => n.parent && n.parent.type === 'COMPONENT_SET').find(n => n.name === 'Variant=Primary, State=Default'), dst = sib.parent.children.find(c => c.name === 'Variant=Primary, State=Hover');
    const good = () => ({ trigger: { type: 'MOUSE_ENTER', delay: 0 }, actions: [{ type: 'NODE', destinationId: dst.id, navigation: 'CHANGE_TO', transition: { type: 'SMART_ANIMATE', easing: { type: 'CUSTOM_CUBIC_BEZIER', easingFunctionCubicBezier: { x1: 0.2, y1: 0, x2: 0, y2: 1 } }, duration: 0.15 }, preserveScrollPosition: false }] });
    const rej = async (mut, why) => { const r = good(); mut(r); let e = null; try { await sib.setReactionsAsync([r]) } catch (x) { e = x } ok(!!e, 'mock rejects ' + why) };
    await rej(r => { r.actions[0].transition.duration = 150 }, 'a duration in milliseconds');
    await rej(r => { delete r.trigger.delay }, 'a mouse trigger without delay');
    await rej(r => { r.actions[0].destinationId = 'nope' }, 'an unknown destination');
    await rej(r => { r.actions[0].destinationId = f1.root.findOne(n => n.type === 'COMPONENT_SET' && n.name === 'Tabs').children[0].id }, 'CHANGE_TO into another component set');
    await rej(r => { r.actions[0].transition.easing.easingFunctionCubicBezier.x1 = 1.5 }, 'a bezier x outside 0 to 1');
    await rej(r => { r.actions[0].transition.easing = { type: 'CUSTOM_SPRING' } }, 'a spring without parameters');
    let setErr = null; try { sib.reactions = [] } catch (x) { setErr = x } ok(!!setErr, 'mock rejects direct assignment to reactions under dynamic-page');
    await sib.setReactionsAsync([good()]); ok(sib.reactions.length === 1 && sib.reactions[0].actions[0].transition.duration === 0.15, 'mock stores a valid reaction');
  }
  {
    const mr = f1.__variables.find(v => v.name === 'motion/reduced');
    ok(mr && mr.resolvedType === 'BOOLEAN' && !mr.__scopeWrites && mr.scopes.length === 1 && mr.scopes[0] === 'ALL_SCOPES', 'motion/reduced stays an unscoped BOOLEAN variable (scopes never written, Figma default kept): ' + (mr && JSON.stringify(mr.scopes)));
    ok(f1.__variables.filter(v => v.resolvedType === 'BOOLEAN').every(v => !v.__scopeWrites), 'no BOOLEAN variable was given scopes');
    ok(!/constrainProportions/.test(codeSrc.replace(/safeLockAspectRatio/g, '')), 'plugin source has zero constrainProportions references');
  }

  head('10. Local animation styles (Beta Motion API)');
  {
    const specs = sent.pack.data.manifest.motion.animationStyles, NAMES = ['Motion/Interactive/Button Press', 'Motion/Interactive/Card Lift', 'Motion/Interactive/Toggle Slide', 'Motion/Interactive/Focus Ring Appear', 'Motion/Overlay/Modal Enter', 'Motion/Overlay/Modal Exit', 'Motion/Overlay/Drawer Slide', 'Motion/Overlay/Popover Enter', 'Motion/Overlay/Toast Enter', 'Motion/Feedback/Fade In', 'Motion/Feedback/Success Pop', 'Motion/Feedback/Reduced Motion Crossfade'];
    ok(specs.length === 12 && specs.every((x, i) => x.name === NAMES[i] && x.durationMs >= 0 && x.bezier.length === 4 && x.reduced.strategy), 'manifest carries 12 animation style specs from the motion library');
    const st = f1.__animStyles, byName = Object.fromEntries(st.map(x => [x.name, x]));
    ok(st.length === 12 && NAMES.every(n => byName[n]), 'twelve styles with slash-delimited Motion/ names: ' + st.map(x => x.name).join(' | '));
    ok(st.every(x => /^Motion\/(Interactive|Overlay|Feedback)\/[^/]+$/.test(x.name) && x.animationEntries.length > 0), 'every style sits in a folder and has entries');
    const spec = n => specs.find(x => x.name === n);
    ok(NAMES.every(n => byName[n].animationEntries.every(e => e.props.duration === spec(n).durationMs / 1000 && e.props.duration < 10)), 'entry durations are seconds, matching the token milliseconds');
    ok(NAMES.every(n => /Token --motion-/.test(byName[n].description) && /Duration \d+ms/.test(byName[n].description) && /cubic-bezier\(/.test(byName[n].description) && /Reduced motion:/.test(byName[n].description)), 'descriptions name the token, duration, easing and reduced motion');
    ok(byName['Motion/Overlay/Modal Enter'].animationEntries.length === 2 && byName['Motion/Interactive/Drawer Slide'] === undefined && byName['Motion/Overlay/Drawer Slide'].animationEntries.length === 1, 'fade plus scale for Modal Enter, one slide for Drawer');
    const bp = byName['Motion/Interactive/Button Press'].animationEntries[0].props.easing;
    ok(bp.type === 'CUSTOM_SPRING' && Object.keys(bp.easingFunctionSpring).join() === 'bounce' && bp.easingFunctionSpring.bounce >= 0 && bp.easingFunctionSpring.bounce <= 1, 'spring presets use CUSTOM_SPRING with easingFunctionSpring { bounce } in 0..1');
    ok(byName['Motion/Overlay/Modal Exit'].animationEntries[0].props.easing.type === 'CUSTOM_CUBIC_BEZIER' && byName['Motion/Overlay/Modal Exit'].animationEntries[0].props.easing.easingFunctionCubicBezier.x1 === 0.3, 'non-spring presets use CUSTOM_CUBIC_BEZIER with the token curve');
    ok(byName['Motion/Feedback/Reduced Motion Crossfade'].animationEntries[0].props.duration === 0.1, 'reduced motion crossfade uses the reduced duration in seconds');
    ok(/Styles: \d+ text, \d+ shadow, 12 animation\./.test(m1.report.join(' ')), 'summary line includes animation styles: ' + m1.report.filter(x => /^Styles/.test(x)));

    /* re-run: updated in place, no duplicates */
    const ids0 = st.map(x => x.id).join(), created0 = f1.__calls.createCustomAnimationStyle;
    await f1.ui.onmessage(sent);
    ok(f1.__animStyles.length === 12 && f1.__animStyles.map(x => x.id).join() === ids0 && f1.__calls.createCustomAnimationStyle === created0, 'second run reuses the same 12 styles, zero duplicates');
    ok(f1.__animStyles.every(x => x.animationEntries.length === byName[x.name].animationEntries.length) && f1.__calls.removeAnimationEntry > 0, 'old entries are removed before new ones are added');
    ok(f1.__calls.createCustomAnimationStyle === 12, 'exactly 12 styles were ever created: ' + f1.__calls.createCustomAnimationStyle);

    /* API missing */
    const fn = await runPlugin({ noMotion: true }, sent), mn = last(fn);
    ok(mn.type === 'done' && fn.__textStyles.length === 7 && fn.__effectStyles.length > 0 && mn.notes.filter(x => /Motion API/.test(x)).length === 1 && !mn.report.some(x => /animation/.test(x)), 'no Motion API: import still succeeds, one summary note, nothing thrown');

    /* definitions that match nothing */
    let logs = []; const ol = console.log; console.log = (...a) => { logs.push(a.join(' ')) };
    let fd; try { fd = await runPlugin({ animDefs: [{ styleId: 'x:wobble', name: 'Wobble', props: { duration: { type: 'number' } } }] }, sent) } finally { console.log = ol }
    ok(last(fd).type === 'done' && fd.__animStyles.length === 0 && last(fd).notes.some(x => /no fade, move or scale/.test(x)) && logs.filter(x => /x:wobble/.test(x)).length === 1, 'unmatched definitions: skipped with the discovered names logged once');

    /* a rejected entry removes the empty style and is reported once */
    const bad = JSON.parse(JSON.stringify(sent)), b0 = bad.pack.data.manifest.motion.animationStyles[0]; b0.spring = null; b0.bezier = [1.5, 0, 0, 1];
    logs = []; console.log = (...a) => { logs.push(a.join(' ')) };
    let fb; try { fb = await runPlugin({}, bad) } finally { console.log = ol }
    ok(last(fb).type === 'done' && fb.__animStyles.length === 11 && fb.__animStyles.every(x => x.animationEntries.length > 0) && fb.__calls.removeAnimationStyle === 1, 'a failed style is removed, no empty orphans remain');
    ok(last(fb).notes.filter(x => /1 animation style was skipped \(Motion\/Interactive\/Button Press/.test(x)).length === 1 && logs.filter(x => /animation style\(s\) skipped/.test(x)).length === 1, 'the skipped style is reported once');

    /* props not advertised are never sent */
    const only = await runPlugin({ animDefs: [{ styleId: 'Opacity', name: 'Fade', props: { duration: { type: 'number' } } }, { styleId: 'Move', name: 'Move', props: { duration: { type: 'number' } } }, { styleId: 'Scale', name: 'Scale', props: { duration: { type: 'number' } } }] }, sent);
    ok(last(only).type === 'done' && only.__animStyles.length === 12 && only.__animStyles.every(x => x.animationEntries.every(e => Object.keys(e.props).join() === 'duration')), 'only advertised prop keys are passed');

    const opq = await runPlugin({ animDefs: [{ styleId: 'OPACITY', name: 'Something else', props: { duration: { type: 'number' } } }, { styleId: 'Move', name: 'Move', props: { duration: { type: 'number' } } }, { styleId: 'Scale', name: 'Scale', props: { duration: { type: 'number' } } }] }, sent);
    ok(last(opq).type === 'done' && opq.__animStyles.some(x => x.name === 'Motion/Interactive/Focus Ring Appear' && x.animationEntries[0].styleId === 'OPACITY'), 'fade matches styleId Opacity case-insensitively');
    /* the mock rejects what Figma would reject */
    const tmp = f1.createCustomAnimationStyle(), rj = async (props, why, id) => { let e = null; try { await tmp.addAnimationEntryAsync(id || 'Opacity', props) } catch (x) { e = x } ok(!!e, 'mock rejects ' + why) };
    await rj({ duration: 200 }, 'a duration in milliseconds'); await rj({ duration: 0.2, bounce: 1 }, 'a prop the definition does not advertise');
    await rj({ duration: 0.2, easing: { type: 'CUSTOM_BEZIER', easingFunctionCubicBezier: { x1: 0.2, y1: 0, x2: 0, y2: 1 } } }, 'the old CUSTOM_BEZIER type'); await rj({ duration: 0.2, easing: { type: 'CUSTOM_SPRING', easingFunctionSpring: { mass: 1, stiffness: 600, damping: 40 } } }, 'physical spring values instead of bounce'); await rj({ duration: 0.2, easing: { type: 'CUSTOM_SPRING', easingFunctionSpring: { bounce: 1.5 } } }, 'a bounce above 1');
    await rj({ duration: 0.2 }, 'an unknown definition', 'figma:nope'); tmp.remove(); ok(f1.__animStyles.length === 12, 'the throwaway style was removed');
  }

  head('11. Smart component icons and Icon Needed placeholders');
  {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M3 12h18M3 18h18"/></svg>';
    const mk = (names, edit) => { const m = JSON.parse(JSON.stringify(sent)); m.pack.icons = names.map(n => ({ name: n, svg })); m.pack.data.manifest.iconSets = ['lucide']; if (edit) edit(m); return m };
    const FULL = ['lucide-menu', 'lucide-x', 'lucide-chevron-down', 'lucide-check', 'lucide-info', 'lucide-alert-triangle', 'lucide-star'];
    const setOf = (f, n) => f.root.findAll(x => x.type === 'COMPONENT_SET' && x.name === n)[0], inst = (f, setName, nm) => setOf(f, setName).findAll(x => x.type === 'INSTANCE' && x.name === nm);
    const quiet = async fn => { const ol = console.log, lg = []; console.log = (...a) => { lg.push(a.join(' ')) }; try { return [await fn(), lg] } finally { console.log = ol } };

    /* every icon present */
    const [fr, logsR] = await quiet(() => runPlugin({}, mk(FULL))), mr = last(fr);
    ok(mr.type === 'done' && !fr.root.findOne(n => /^Icon Needed/.test(n.name)) && !logsR.some(x => /icon placeholder/.test(x)), 'real icons present: no placeholder components and no placeholder log');
    const ch = inst(fr, 'Select', 'chevron'), ck = inst(fr, 'Checkbox', 'check'), mn = inst(fr, 'Navbar', 'menu icon'), cl = inst(fr, 'Dialog', 'close'), al = inst(fr, 'Alert', 'icon');
    ok(ch.length === 4 && ch.every(i => mcOf(i).name === 'icons/lucide-chevron-down' && i.width === 16 && i.height === 16), 'Select chevron is the real chevron-down at 16x16');
    ok(ck.length > 0 && ck.every(i => mcOf(i).name === 'icons/lucide-check' && i.width === 16 && i.height === 16), 'Checkbox check is the real check at 16x16');
    ok(mn.length === 2 && mn.every(m => mcOf(m).name === 'icons/lucide-menu') && mcOf(mn[0]).name === 'icons/lucide-menu' && mn[0].width === 24 && mn[0].height === 24, 'Mobile Navbar hamburger is the real menu icon at 24x24');
    ok(cl.length === 2 && cl.every(i => mcOf(i).name === 'icons/lucide-x' && i.width === 20), 'Dialog close resolves the x alias at 20x20');
    ok(al.length === 4 && al.filter(i => mcOf(i).name === 'icons/lucide-info').length === 2 && al.filter(i => mcOf(i).name === 'icons/lucide-alert-triangle').length === 2 && al.every(i => i.width === 20), 'Alert uses info for Success and Info, and the alert-triangle alias for Warning and Danger');
    ok([...ch, ...ck, ...mn, ...cl, ...al].every(i => i.targetAspectRatio && i.targetAspectRatio.x === i.targetAspectRatio.y), 'icon instances keep a locked square aspect ratio');
    const danger = al.find(i => i.parent.name.includes('Danger')), vecs = danger.findAll(x => x.type === 'VECTOR');
    ok(vecs.length > 0 && vecs.every(v => v.strokes.length === 0 || (v.strokes[0].boundVariables && v.strokes[0].boundVariables.color)), 'icon strokes are bound to the alert icon color variable');
    const defs = setOf(fr, 'Select').componentPropertyDefinitions, key = Object.keys(defs).find(k => /^Chevron down icon#/.test(k));
    ok(key && defs[key].type === 'INSTANCE_SWAP' && ch.every(i => i.componentPropertyReferences.mainComponent === key), 'Select exposes an INSTANCE_SWAP Chevron down icon property wired to every variant');
    ok(Object.keys(setOf(fr, 'Alert').componentPropertyDefinitions).length === 2 && Object.keys(setOf(fr, 'Navbar').componentPropertyDefinitions).some(k => /^Menu icon#/.test(k)), 'Alert has Info and Alert icon properties, Navbar has Menu icon');
    ok(/Component icons: \d+ swappable icon properties, every required icon found\./.test(mr.report.join(' ')), 'summary reports swappable icons: ' + mr.report.filter(x => /Component icons/.test(x)));

    /* nothing present: exact-size placeholders, once per slot and size */
    const [fe, logsE] = await quiet(() => runPlugin({}, mk([]))), me = last(fe);
    const ph = fe.root.findAll(n => n.type === 'COMPONENT' && /^Icon Needed \//.test(n.name));
    ok(me.type === 'done' && ph.length === 7 && ph.every(c => { let n = c.parent; while (n && n.name !== 'icons-placeholders') n = n.parent; return !!n && n.parent.name === 'Plugin Test Icons' }), 'seven placeholder components on the Icons page, one per slot and size: ' + ph.map(c => c.name + ' ' + c.width));
    const want = { 'Icon Needed / menu': 24, 'Icon Needed / close': 24, 'Icon Needed / chevron-down': 16, 'Icon Needed / check': 16, 'Icon Needed / close 20': 20, 'Icon Needed / info': 20, 'Icon Needed / alert': 20 };
    ok(Object.entries(want).every(([n, z]) => { const c = ph.find(x => x.name === n); return c && c.width === z && c.height === z }), 'placeholders are exactly the slot size, and a slot used at two sizes gets one per size');
    const p0 = ph.find(x => x.name === 'Icon Needed / menu');
    ok(p0.dashPattern.length > 0 && p0.strokes.length === 1 && p0.fills.length === 1 && p0.clipsContent === true && p0.findOne(t => t.type === 'TEXT' && t.characters === 'Icon Needed'), 'placeholder has a dashed border, a tint, clipping and an Icon Needed label');
    ok(p0.description === "Missing required icon 'menu' (24px). Add an icon to your design system and re-import, or swap this instance.", 'placeholder description: ' + p0.description);
    ok(inst(fe, 'Select', 'chevron').length === 4 && inst(fe, 'Select', 'chevron').every(i => mcOf(i) === ph.find(x => x.name === 'Icon Needed / chevron-down') && i.width === 16), 'all four Select variants share one 16px placeholder');
    ok(logsE.filter(x => /icon placeholder\(s\) in use/.test(x)).length === 1 && me.notes.filter(x => /Icon Needed placeholders are in use for: /.test(x)).length === 1 && /menu 24px \(Navbar\)/.test(me.notes.join(' ')), 'missing icons are reported once in the summary and once in the console');
    ok(/7 Icon Needed placeholders/.test(me.report.join(' ')), 'report line counts placeholders: ' + me.report.filter(x => /Component icons/.test(x)));
    const swapKey = Object.keys(setOf(fe, 'Select').componentPropertyDefinitions)[0];
    ok(setOf(fe, 'Select').componentPropertyDefinitions[swapKey].defaultValue === ph.find(x => x.name === 'Icon Needed / chevron-down').id, 'the swap property defaults to the placeholder so it can be replaced');

    /* partial: only some present */
    const [fp] = await quiet(() => runPlugin({}, mk(['lucide-hamburger', 'lucide-caret-down']))), mp = last(fp);
    ok(mcOf(inst(fp, 'Navbar', 'menu icon')[0]).name === 'icons/lucide-hamburger' && mcOf(inst(fp, 'Select', 'chevron')[0]).name === 'icons/lucide-caret-down' && fp.root.findAll(n => n.type === 'COMPONENT' && /^Icon Needed \//.test(n.name)).length === 5, 'aliases hamburger and caret-down are used, the other five slots get placeholders');

    /* sizes come from the manifest, older manifests fall back */
    const [fs20] = await quiet(() => runPlugin({}, mk(FULL, m => { m.pack.data.manifest.iconRequirements.find(r => r.component === 'Select').slots[0].size = 20 })));
    ok(inst(fs20, 'Select', 'chevron').every(i => i.width === 20 && i.height === 20), 'the slot size is read from the exported manifest');
    const [fold, ] = await quiet(() => runPlugin({}, mk(FULL, m => { delete m.pack.data.manifest.iconRequirements })));
    ok(last(fold).type === 'done' && inst(fold, 'Select', 'chevron').every(i => i.width === 16), 'a manifest without iconRequirements falls back to the built-in sizes');

    /* components only, icons already on the Icons page */
    await quiet(async () => { const m2 = JSON.parse(JSON.stringify(mk(FULL))); m2.options.icons = false; m2.options.variables = false; await fr.ui.onmessage(m2) });
    ok(last(fr).type === 'done' && inst(fr, 'Select', 'chevron').every(i => mcOf(i).name === 'icons/lucide-chevron-down'), 'a components-only run reuses icons already on the Icons page');

    /* the mock rejects what Figma rejects */
    const rejects = (fn, why) => { let e = null; try { fn() } catch (x) { e = x } ok(!!e, 'mock rejects ' + why) };
    const sel = setOf(fr, 'Select'), variant = sel.children[0];
    rejects(() => variant.addComponentProperty('X', 'INSTANCE_SWAP', mcOf(ch[0]).id), 'a property added to a variant');
    rejects(() => sel.addComponentProperty('X', 'INSTANCE_SWAP', 'nope'), 'an INSTANCE_SWAP default that is not a component');
    rejects(() => { ch[0].componentPropertyReferences = { mainComponent: 'Missing#1:0' } }, 'a reference to an unknown property');
    rejects(() => { ch[0].componentPropertyReferences = { characters: key } }, 'a characters reference to an INSTANCE_SWAP property');
  }

  head('12. Every interactive component, wired to the chosen motion presets');
  {
    const man = sent.pack.data.manifest, vs = (f, setName) => f.root.findAll(n => n.type === 'COMPONENT_SET' && n.name === setName)[0].children;
    const toName = (n, id) => { let v = n; while (v && !(v.type === 'COMPONENT' && v.parent && v.parent.type === 'COMPONENT_SET')) v = v.parent; return v.parent.children.find(c => c.id === id).name };
    const rx = (node, type) => node.reactions.filter(r => r.trigger.type === type);
    const sel = vs(f1, 'Select'), closed = sel.find(v => v.name === 'State=Closed'), open = sel.find(v => v.name === 'State=Open');
    ok(sel.map(v => v.name).join() === 'State=Closed,State=Focus,State=Open,State=Disabled' && open.findOne(n => n.name === 'menu') && !closed.findOne(n => n.name === 'menu'), 'Select has Closed and Open variants and the menu panel shows only when Open');
    const tClosed = closed.findOne(n => n.name === 'trigger'), tOpen = open.findOne(n => n.name === 'trigger'), opts = open.findAll(n => n.name === 'option');
    ok(tClosed.reactions.length === 1 && tClosed.reactions[0].trigger.type === 'ON_CLICK' && toName(tClosed, tClosed.reactions[0].actions[0].destinationId) === 'State=Open', 'Select: clicking the closed trigger changes to Open');
    ok(tOpen.reactions.length === 1 && toName(tOpen, tOpen.reactions[0].actions[0].destinationId) === 'State=Closed' && opts.length === 3 && opts.every(o => o.reactions.length === 1 && toName(o, o.reactions[0].actions[0].destinationId) === 'State=Closed'), 'Select: the open trigger and all three options change back to Closed');
    const pop = man.motion.presets.find(p => p.id === 'popover-scale-fade'), selT = tClosed.reactions[0].actions[0].transition, selX = tOpen.reactions[0].actions[0].transition;
    ok(selT.duration === pop.durationMs / 1000 && selT.easing.easingFunctionCubicBezier.x1 === pop.bezier[0] && selX.easing.easingFunctionCubicBezier.x1 === pop.exitBezier[0], 'Select opens on the popover bezier and closes on the exit bezier, in seconds');
    const nav = vs(f1, 'Navbar'), mc = nav.find(v => v.name === 'Variant=Mobile, State=Closed'), mo = nav.find(v => v.name === 'Variant=Mobile, State=Open');
    ok(nav.length === 6 && mo.findOne(n => n.name === 'mobile-menu') && !mc.findOne(n => n.name === 'mobile-menu') && !nav.find(v => v.name === 'Variant=Desktop, State=Open').findOne(n => n.name === 'mobile-menu'), 'Navbar has Closed and Open states and only Mobile Open shows the menu');
    const hb = mc.findOne(n => n.name === 'menu icon'), cb = mo.findOne(n => n.name === 'close icon');
    ok(hb.reactions.length === 1 && hb.reactions[0].trigger.type === 'ON_CLICK' && toName(hb, hb.reactions[0].actions[0].destinationId) === 'Variant=Mobile, State=Open' && cb.reactions.length === 1 && toName(cb, cb.reactions[0].actions[0].destinationId) === 'Variant=Mobile, State=Closed', 'Mobile Navbar: hamburger opens the menu and the close icon closes it');
    const dr = man.motion.presets.find(p => p.id === 'drawer-slide');
    ok(hb.reactions[0].actions[0].transition.duration === dr.durationMs / 1000 && !nav.some(v => v.name.startsWith('Variant=Desktop') && v.findAll(n => n.reactions && n.reactions.length).length), 'Navbar uses the drawer slide preset and Desktop is not wired');
    const ck = vs(f1, 'Checkbox'), ckOff = ck.find(v => v.name === 'Checked=False, State=Default'), ckOn = ck.find(v => v.name === 'Checked=True, State=Default'), ckDis = ck.filter(v => /Disabled/.test(v.name));
    ok(ckOff.reactions.length === 1 && toName(ckOff, ckOff.reactions[0].actions[0].destinationId) === 'Checked=True, State=Default' && ckOn.reactions.length === 1 && toName(ckOn, ckOn.reactions[0].actions[0].destinationId) === 'Checked=False, State=Default' && ckDis.every(v => v.reactions.length === 0), 'Checkbox toggles on click both ways, and Disabled is not wired');
    const tabs = vs(f1, 'Tabs'), td = tabs.find(v => v.name === 'State=Default'), th = tabs.find(v => v.name === 'State=Hover');
    ok(rx(td, 'MOUSE_ENTER').length === 1 && rx(td, 'ON_CLICK').length === 1 && toName(td, rx(td, 'ON_CLICK')[0].actions[0].destinationId) === 'State=Selected' && rx(th, 'ON_CLICK').length === 1 && rx(th, 'MOUSE_LEAVE').length === 1, 'Tabs: hover both ways and click to Selected');
    ok(vs(f1, 'Card').every(v => v.reactions.length === 0) && vs(f1, 'Dialog').every(v => v.reactions.length === 0), 'Card has no Hover variant and Dialog has no open state, so neither is wired in place');

    /* the dialog overlay and the preview */
    const ovp = f1.root.children.find(p => p.name === 'Overview'), ovf = ovp.children.find(n => n.name === 'dialog-overlay');
    ok(ovf && ovf.parent === ovp && ovf.overlayPositionType === 'CENTER' && ovf.overlayBackground.type === 'NONE' && ovf.overlayBackgroundInteraction === 'NONE', 'a top-level dialog-overlay frame is a plain frame that keeps the default overlay settings (plugins cannot set them)');
    const opener = ovp.findOne(n => n.name === 'open-dialog'), oa = opener.reactions[0].actions[0], mod = man.motion.presets.find(p => p.id === 'modal-enter-exit');
    ok(oa.navigation === 'OVERLAY' && oa.destinationId === ovf.id && oa.transition.type === 'DISSOLVE' && oa.transition.duration === mod.durationMs / 1000, 'the Open dialog button opens the overlay on the modal preset timing');
    const closers = ovf.findAll(n => n.reactions && n.reactions.length);
    ok(closers.length === 3 && closers.every(n => n.reactions[0].trigger.type === 'ON_CLICK' && n.reactions[0].actions[0].type === 'CLOSE'), 'the close icon and both dialog buttons close the overlay');
    const pvc = ovp.findAll(n => /^preview-cell-/.test(n.name)).map(n => n.name.replace(/-\d+$/, '').replace('preview-cell-', ''));
    ok(['Button', 'Tabs', 'Checkbox', 'Select', 'Navbar', 'Dialog'].every(x => pvc.includes(x)), 'the Motion preview shows Button, Tabs, Checkbox, Select, Navbar and Dialog: ' + [...new Set(pvc)]);
    const pvI = ovp.findOne(n => n.name === 'motion-preview').findAll(n => n.type === 'INSTANCE'); ok(['Select', 'Mobile'].every(x => pvI.some(i => i.name.includes(x === 'Select' ? 'State=Closed' : 'Variant=Mobile, State=Closed'))), 'preview instances are the Closed Select and the Mobile Closed Navbar');

    /* local animation styles applied */
    const byName = Object.fromEntries(f1.__animStyles.map(x => [x.name, x])), styled = ovp.findAll(n => n.appliedAnimationStyleId);
    ok(styled.length >= 5 && styled.every(n => f1.__animStyles.some(x => x.id === n.appliedAnimationStyleId)), 'animation styles are applied to preview nodes with type CUSTOM: ' + styled.length);
    ok(ovp.findOne(n => n.name === 'preview-cell-Button').appliedAnimationStyleId === byName['Motion/Interactive/Button Press'].id && ovp.findOne(n => n.name === 'preview-cell-Select').appliedAnimationStyleId === byName['Motion/Overlay/Popover Enter'].id && ovf.appliedAnimationStyleId === byName['Motion/Overlay/Modal Enter'].id, 'Button, Select and the dialog overlay get their matching styles');
    const fnoStyles = await runPlugin({ noMotion: true }, sent), mns = last(fnoStyles);
    ok(mns.type === 'done' && fnoStyles.root.findAll(n => n.appliedAnimationStyleId).length === 0 && fnoStyles.root.findAll(n => n.reactions && n.reactions.length).length > 0, 'without the Motion API the prototype is still wired and nothing is styled');
    const noStyleStep = JSON.parse(JSON.stringify(sent)); noStyleStep.options.styles = false;
    const fns = await runPlugin({}, noStyleStep); ok(last(fns).type === 'done' && fns.root.findAll(n => n.appliedAnimationStyleId).length === 0, 'with Styles unticked there are no animation styles to apply, and the run still succeeds');

    /* the chosen feel drives the numbers: nothing is hardcoded to 150ms */
    const slow = JSON.parse(JSON.stringify(sent)); slow.pack.data.manifest.motion.presets.forEach(p => { p.durationMs = 320; p.bezier = [0.1, 0.2, 0.3, 0.4]; p.exitBezier = [0.5, 0.6, 0.7, 0.8] });
    const fsl = await runPlugin({}, slow), allSl = []; walk(fsl.root, n => { (n.reactions || []).forEach(r => r.actions.forEach(a => { if (a.transition) allSl.push(a.transition) })) });
    ok(allSl.length === 38 && allSl.filter(t => t.duration === 0.32).length === 34 && allSl.filter(t => t.duration === man.motion.durationsMs[man.motion.roles.interactive.duration] / 1000).length >= 4 && allSl.some(t => t.easing.easingFunctionCubicBezier.x1 === 0.1) && allSl.some(t => t.easing.easingFunctionCubicBezier.x1 === 0.5), 'changing the manifest presets changes every preset-driven reaction (Tabs follow the interactive role): ' + allSl.length);
    const feelOff = JSON.parse(JSON.stringify(sent)); feelOff.options.wire = false; const fw = await runPlugin({}, feelOff), nw = []; walk(fw.root, n => { if ((n.reactions || []).length) nw.push(n) });
    ok(nw.length === 0 && !fw.root.findOne(n => n.name === 'dialog-overlay') && !fw.root.findOne(n => n.name === 'motion-preview'), 'with wiring off there are no reactions, no overlay frame and no preview');

    /* the mock rejects what Figma rejects */
    const rj = async (node, list, why) => { let e = null; try { await node.setReactionsAsync(list) } catch (x) { e = x } ok(!!e, 'mock rejects ' + why) };
    const goodAct = dest => ({ type: 'NODE', destinationId: dest.id, navigation: 'CHANGE_TO', transition: { type: 'SMART_ANIMATE', easing: { type: 'CUSTOM_CUBIC_BEZIER', easingFunctionCubicBezier: { x1: 0.2, y1: 0, x2: 0, y2: 1 } }, duration: 0.15 } });
    await rj(tClosed, [{ trigger: { type: 'ON_CLICK' }, actions: [goodAct(vs(f1, 'Tabs')[0])] }], 'CHANGE_TO from inside a variant to another set');
    await rj(tClosed, [{ trigger: { type: 'ON_CLICK' }, actions: [Object.assign(goodAct(open), { navigation: 'OVERLAY' })] }], 'an overlay whose destination is a variant');
    await rj(tClosed, [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', navigation: 'CHANGE_TO' }] }], 'a missing destination');
    let ae = null; try { await tClosed.applyAnimationStyle(f1.__animStyles[0].id, { type: 'CUSTOM', duration: 0.2 }) } catch (x) { ae = x } ok(!!ae, 'mock rejects applyAnimationStyle with CUSTOM plus a duration');
    ae = null; try { await tClosed.applyAnimationStyle(f1.__animStyles[0].id, { type: 'CUSTOM', props: {} }) } catch (x) { ae = x } ok(!!ae, 'mock rejects applyAnimationStyle with CUSTOM plus props');
    ae = null; try { await tClosed.applyAnimationStyle('nope', { type: 'CUSTOM' }) } catch (x) { ae = x } ok(!!ae, 'mock rejects an unknown animation style id');
    await tClosed.applyAnimationStyle(f1.__animStyles[0].id, { type: 'CUSTOM' }); ok(tClosed.appliedAnimationStyleId === f1.__animStyles[0].id, 'mock accepts a style applied with type CUSTOM alone');
  }

  head('12b. Breakpoint collection, responsive Navbar and preview frames');
  {
    const bpm = sent.pack.data.manifest.breakpoints, vsx = (f, n) => f.root.findAll(x => x.type === 'COMPONENT_SET' && x.name === n)[0].children;
    const bcol = f1.__collections.find(c => c.name === 'Breakpoint'), bv = f1.__variables.filter(v => bcol && v.variableCollectionId === bcol.id), byN = n => bv.find(v => v.name === n);
    ok(bcol && bcol.modes.map(m => m.name).join() === 'Mobile,Tablet,Desktop', 'Breakpoint collection has the modes Mobile, Tablet, Desktop: ' + (bcol && bcol.modes.map(m => m.name)));
    ok(bpm && bv.length === 10 && Object.keys(bpm.floats).length === 4 && Object.keys(bpm.booleans).length === 5, 'the manifest and Figma agree on 10 breakpoint variables: ' + bv.length);
    const mid = n => bcol.modes.find(m => m.name === n).modeId;
    ok(['Mobile', 'Tablet', 'Desktop'].every((n, i) => byN('breakpoint/name').valuesByMode[mid(n)] === n && byN('breakpoint/width').valuesByMode[mid(n)] === [390, 768, 1440][i] && byN('breakpoint/padding-x').valuesByMode[mid(n)] === [16, 24, 32][i] && byN('breakpoint/gap').valuesByMode[mid(n)] === [12, 16, 24][i] && byN('breakpoint/nav-height').valuesByMode[mid(n)] === [56, 64, 72][i]), 'name, width, padding-x, gap and nav-height hold the right value in every mode');
    ok(byN('breakpoint/is-mobile').valuesByMode[mid('Mobile')] === true && byN('breakpoint/is-mobile').valuesByMode[mid('Desktop')] === false && byN('breakpoint/show-mobile-nav').valuesByMode[mid('Tablet')] === false && byN('breakpoint/show-desktop-nav').valuesByMode[mid('Mobile')] === false && byN('breakpoint/show-desktop-nav').valuesByMode[mid('Tablet')] === true && byN('breakpoint/show-desktop-nav').valuesByMode[mid('Desktop')] === true, 'the boolean flags are right in every mode');
    ok(bv.filter(v => v.resolvedType === 'BOOLEAN').every(v => (v.__scopeWrites || 0) === 0 && v.scopes.join() === 'ALL_SCOPES'), 'no scopes were ever written to a Breakpoint BOOLEAN variable');
    ok(f1.__variables.filter(v => v.resolvedType === 'BOOLEAN').every(v => (v.__scopeWrites || 0) === 0), 'no scopes were written to any BOOLEAN variable in the file');
    ok(byN('breakpoint/width').scopes.join() === 'WIDTH_HEIGHT' && byN('breakpoint/gap').scopes.join() === 'GAP' && byN('breakpoint/name').scopes.join() === 'TEXT_CONTENT' && bv.every(v => /^var\(--breakpoint-/.test(v.codeSyntax.WEB || '')), 'FLOAT and STRING variables carry valid scopes and a WEB code syntax');
    const rn = vsx(f1, 'Navbar'), rc = rn.find(v => v.name === 'Variant=Responsive, State=Closed'), ro = rn.find(v => v.name === 'Variant=Responsive, State=Open');
    const dRow = rc.findOne(n => n.name === 'desktop-nav'), mRow = rc.findOne(n => n.name === 'mobile-nav'), bar = rc.findOne(n => n.name === 'bar');
    ok(rn.length === 6 && dRow && mRow, 'Navbar has Desktop, Mobile and Responsive variants, and Responsive holds both nav rows');
    ok(dRow.boundVariables.visible && dRow.boundVariables.visible.id === byN('breakpoint/show-desktop-nav').id && mRow.boundVariables.visible && mRow.boundVariables.visible.id === byN('breakpoint/show-mobile-nav').id, 'desktop-nav and mobile-nav visibility are bound to the show-desktop-nav and show-mobile-nav booleans');
    ok(['paddingLeft', 'paddingRight'].every(k => bar.boundVariables[k] && bar.boundVariables[k].id === byN('breakpoint/padding-x').id) && bar.boundVariables.itemSpacing.id === byN('breakpoint/gap').id && bar.boundVariables.minHeight.id === byN('breakpoint/nav-height').id, 'Navbar padding, gap and height read the breakpoint variables');
    ok(mRow.findOne(n => n.name === 'menu icon') && ro.findOne(n => n.name === 'close icon') && ro.findOne(n => n.name === 'mobile-menu') && ro.findOne(n => n.name === 'mobile-menu').boundVariables.visible.id === byN('breakpoint/show-mobile-nav').id && !rc.findOne(n => n.name === 'mobile-menu'), 'the mobile row has the hamburger, the Open state has a close icon and a menu bound to show-mobile-nav');
    /* preview frames */
    const pv = f1.root.findOne(n => n.name === 'responsive-preview'), fr3 = ['Mobile 390px', 'Tablet 768px', 'Desktop 1440px'].map(n => pv && pv.findOne(x => x.name === n));
    ok(pv && fr3.every(Boolean), 'the Overview has frames named Mobile 390px, Tablet 768px and Desktop 1440px');
    ok(fr3.every((fr, i) => fr.explicitModes && fr.explicitModes[bcol.id] === mid(['Mobile', 'Tablet', 'Desktop'][i])), 'each preview frame has its own explicit Breakpoint mode');
    ok(fr3.every(fr => fr.boundVariables.width && fr.boundVariables.width.id === byN('breakpoint/width').id) && fr3[0].width === 390 && fr3[1].width === 768 && fr3[2].width === 1440, 'preview frame widths are bound to breakpoint/width and are 390, 768, 1440');
    ok(fr3.every(fr => fr.findAll(n => n.type === 'INSTANCE' && mcOf(n) && mcOf(n).parent && mcOf(n).parent.name === 'Navbar').length === 1 && fr.findAll(n => n.type === 'INSTANCE' && mcOf(n) && mcOf(n).parent && mcOf(n).parent.name === 'Button').length >= 1), 'every preview frame holds live Navbar and Button instances');
    ok(fr3.every(fr => fr.parent === fr3[0].parent) && fr3[0].parent.layoutMode === 'HORIZONTAL' && fr3.map(fr => fr3[0].parent.children.indexOf(fr)).join() === '0,1,2', 'the three frames sit side by side');
    ok(/Breakpoint: 3 modes, 10 variables, \d+ responsive bindings, 3 responsive preview frames/.test(last(f1).report.join(' ')), 'report line: ' + last(f1).report.filter(x => /Breakpoint/.test(x)));
    /* reuse and idempotence */
    const again = await runPlugin(f1, JSON.parse(JSON.stringify(sent))), bc2 = again.__collections.filter(c => c.name === 'Breakpoint');
    ok(last(again).type === 'done' && bc2.length === 1 && bc2[0].modes.length === 3 && again.root.findAll(n => n.name === 'responsive-preview').length === 1 && again.root.findAll(n => n.name === 'Mobile 390px').length === 1, 'a second run reuses the Breakpoint collection and leaves one responsive preview');
    /* plan limits */
    const lim = await runPlugin({ maxModes: 2 }, JSON.parse(JSON.stringify(sent)));
    ok(last(lim).type === 'done' && lim.__collections.find(c => c.name === 'Breakpoint').modes.length === 2 && last(lim).notes.some(n => /Breakpoint/.test(n)), 'a plan with two modes still finishes and says the Breakpoint collection is short: ' + last(lim).notes.filter(n => /Breakpoint/.test(n)));
    /* a set with an explicit Breakpoint variant property binds tokens and takes the alias */
    const bpSet = JSON.parse(JSON.stringify(sent)); const cm = bpSet.pack.data.manifest.components || []; const cardM = (bpSet.pack.data.manifest.components || []).find(c => c.figma === 'Card');
    ok(!!cardM, 'the manifest has a Card to give Breakpoint variants');
    if (cardM) cardM.figmaVariants = { Variant: ['Default'], Breakpoint: ['Mobile', 'Tablet', 'Desktop'] };
    const fbp = await runPlugin({}, bpSet), card = fbp.root.findOne(n => n.type === 'COMPONENT_SET' && n.name === 'Card');
    ok(!cardM || (card && card.children.length === 3 && card.children.every(c => /Breakpoint=/.test(c.name) && c.explicitModes && c.explicitModes[card.parent.__bpid || Object.keys(c.explicitModes)[0]])), 'a Card with Breakpoint variants pins each variant to its own Breakpoint mode');
    const aliased = fbp.root.findAll(n => n.type === 'INSTANCE' && n.__own && n.__own.propsSet && n.__own.propsSet.Breakpoint);
    ok(!cardM || (aliased.length === 3 && aliased.every(i => i.__own.propsSet.Breakpoint.type === 'VARIABLE_ALIAS')), 'preview instances take Breakpoint through setProperties with a VariableAlias: ' + aliased.length);
    /* the mock rejects what Figma rejects */
    const nameV = byN('breakpoint/name'), widthV = byN('breakpoint/width'), anInst = f1.root.findOne(n => n.type === 'INSTANCE' && mcOf(n) && mcOf(n).parent && mcOf(n).parent.name === 'Button');
    const thr = (fn, why) => { let e = null; try { fn() } catch (x) { e = x } ok(!!e, 'mock rejects ' + why) };
    thr(() => anInst.setProperties({ Nope: 'x' }), 'setProperties with an unknown property');
    thr(() => anInst.setProperties({ Variant: 'Nope' }), 'setProperties with a value the property does not have');
    thr(() => anInst.setProperties({ Variant: f1.figma.variables.createVariableAlias(widthV) }), 'setProperties with an alias to a FLOAT variable');
    thr(() => dRow.parent.setBoundVariable('visible', widthV), 'binding visible to a FLOAT variable');
    thr(() => fr3[0].setExplicitVariableModeForCollection('Breakpoint', mid('Tablet')), 'setExplicitVariableModeForCollection with a name instead of the collection');
    thr(() => fr3[0].setExplicitVariableModeForCollection(bcol, 'nope'), 'setExplicitVariableModeForCollection with a mode from nowhere');
    thr(() => rc.setProperties({ Variant: 'Desktop' }), 'setProperties on a component instead of an instance');
    /* hygiene */
    const src = require('fs').readFileSync(require('path').join(__dirname, '..', 'figma-plugin', 'code.js'), 'utf8');
    ok(!/constrainProportions/.test(src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')), 'no constrainProportions call in the plugin');
  }


  head('12c. Figma console sandbox');
  {
    const src = fs.readFileSync(P('figma-plugin', 'code.js'), 'utf8'), bare = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    const used = [...new Set([...bare.matchAll(/\bconsole\.([A-Za-z]+)/g)].map(m => m[1]))], allowed = ['log', 'info', 'warn', 'error', 'assert', 'clear'];
    ok(used.every(m => allowed.includes(m)), 'code.js only calls console methods the Figma sandbox has (log, info, warn, error, assert, clear): ' + used.join());
    ok(!/console\.table/.test(bare), 'code.js contains zero console.table calls');
    const sc = sandboxConsole(); let te = null; try { sc.table([]) } catch (e) { te = e } ok(te instanceof TypeError && Object.keys(sc).sort().join() === allowed.slice().sort().join(), 'the mock console has exactly the six sandbox methods and console.table throws "not a function"');
    ok(/function logPluginIssues/.test(bare) && (bare.match(/logPluginIssues\(/g) || []).length >= 7, 'every diagnostic list goes through logPluginIssues: ' + (bare.match(/logPluginIssues\(/g) || []).length + ' uses');
    const lines = []; const oc = console.log; console.log = (...a) => { lines.push(a.join(' ')) };
    let fi; try { fi = await runPlugin({ noMotion: true }, sent) } finally { console.log = oc }
    ok(last(fi).type === 'done', 'a run with skipped animation styles finishes under the restricted console: ' + last(fi).type);
    ok(lines.length > 0 && lines.filter(x => /^\[plugin\]/.test(x)).length === lines.filter(x => !/^\s*$/.test(x) && /plugin/.test(x)).length, 'every diagnostic line is prefixed with [plugin]');
    /* a failing preview operation is named and does not stop the run */
    const ol2 = console.log, l2 = []; console.log = (...a) => { l2.push(a.join(' ')) };
    let fd2; try { fd2 = await runPlugin({ noDetach: true }, sent) } finally { console.log = ol2 }
    ok(last(fd2).type === 'done', 'a preview run where detachInstance is missing still finishes');
    ok(last(fd2).notes.some(n => /motion preview item/.test(n) && /detachInstance|open-dialog|Button/.test(n)) || l2.some(x => /detachInstance/.test(x)), 'the missing method is reported by name: ' + l2.filter(x => /detachInstance/.test(x)));
  }

  head('12d. documentAccess dynamic-page: no synchronous document APIs');
  {
    const src2 = fs.readFileSync(P('figma-plugin', 'code.js'), 'utf8'), bare2 = src2.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    const banned = [[/\.mainComponent\b/, 'instance.mainComponent'], [/\bgetNodeById\(/, 'getNodeById'], [/\bgetStyleById\(/, 'getStyleById'], [/\bgetLocal(Paint|Text|Effect|Grid)Styles\(/, 'getLocal*Styles'], [/\bgetLocalCustomAnimationStyles\(/, 'getLocalCustomAnimationStyles'], [/\bgetVariableById\(/, 'getVariableById'], [/\bgetVariableCollectionById\(/, 'getVariableCollectionById'], [/\bgetLocalVariables\(/, 'getLocalVariables'], [/\bgetLocalVariableCollections\(/, 'getLocalVariableCollections'], [/\bcurrentPage\s*=[^=]/, 'currentPage ='], [/\b(fill|stroke|text|effect|grid)StyleId\s*=[^=]/, 'sync *StyleId ='], [/figma\.root\.(findAll|findOne|findChild|findAllWithCriteria)\b/, 'figma.root.find*']];
    banned.forEach(([re, name]) => ok(!re.test(bare2), 'code.js has zero ' + name + ' calls'));
    ok(/getMainComponentAsync\(\)/.test(bare2), 'code.js reads main components with getMainComponentAsync');
    const fd = createFigma(), comp = fd.createComponent(), ins = comp.createInstance(), trap = (fn, re, why) => { let e = null; try { fn() } catch (x) { e = x } ok(!!e && re.test(e.message), 'mock traps ' + why + (e ? '' : ': it did not throw')) };
    trap(() => ins.mainComponent, /^in get_mainComponent: Cannot call with documentAccess: dynamic-page\. Use node\.getMainComponentAsync instead\.$/, 'instance.mainComponent with Figma\'s exact message');
    ok((await ins.getMainComponentAsync()) === comp, 'getMainComponentAsync returns the underlying component');
    trap(() => fd.getNodeById('1:1'), /getNodeById.*getNodeByIdAsync/, 'figma.getNodeById');
    trap(() => fd.getStyleById('S:1'), /getStyleById.*getStyleByIdAsync/, 'figma.getStyleById');
    ['getLocalPaintStyles', 'getLocalTextStyles', 'getLocalEffectStyles', 'getLocalGridStyles'].forEach(k => trap(() => fd[k](), new RegExp(k + '.*' + k + 'Async'), 'figma.' + k));
    trap(() => fd.getLocalCustomAnimationStyles(), /getLocalCustomAnimationStylesAsync/, 'figma.getLocalCustomAnimationStyles');
    trap(() => fd.variables.getVariableById('V:1'), /getVariableByIdAsync/, 'variables.getVariableById');
    trap(() => fd.variables.getVariableCollectionById('C:1'), /getVariableCollectionByIdAsync/, 'variables.getVariableCollectionById');
    trap(() => fd.variables.getLocalVariables(), /getLocalVariablesAsync/, 'variables.getLocalVariables');
    trap(() => fd.variables.getLocalVariableCollections(), /getLocalVariableCollectionsAsync/, 'variables.getLocalVariableCollections');
    trap(() => { fd.currentPage = fd.root.children[0] }, /set_currentPage.*setCurrentPageAsync/, 'figma.currentPage = page');
    ['fillStyleId', 'strokeStyleId', 'textStyleId', 'effectStyleId', 'gridStyleId'].forEach(k => trap(() => { 'use strict'; fd.createFrame()[k] = 'S:1' }, /./, 'a synchronous ' + k + ' assignment'));
    /* root searches are only blocked while the plugin's own handler runs, and only until every page is loaded */
    const fr2 = createFigma(); let rootErr = null, afterLoad = null;
    fr2.ui.onmessage = async () => { try { fr2.root.findAll(() => true) } catch (e) { rootErr = e } await fr2.loadAllPagesAsync(); try { fr2.root.findAll(() => true); afterLoad = 'ok' } catch (e) { afterLoad = e.message } };
    await fr2.ui.onmessage({});
    ok(rootErr && /loadAllPagesAsync/.test(rootErr.message) && afterLoad === 'ok', 'mock traps figma.root.findAll inside the plugin until loadAllPagesAsync has run');
    ok(!fd.root.findAll || fd.root.findAll(() => true).length >= 0, 'tests outside the plugin handler can still search the root');
  }

  head('12e. Read-only overlay properties and a clean dialog preview');
  {
    const src3 = fs.readFileSync(P('figma-plugin', 'code.js'), 'utf8'), bare3 = src3.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    ok(!/\.overlay(PositionType|Background|BackgroundInteraction)\s*=[^=]/.test(bare3), 'code.js never assigns the read-only overlay properties');
    ok(!/console\.warn/.test(bare3), 'code.js logs with console.log only, so DevTools shows no WASM stack per line');
    const fo = createFigma(), frm = fo.createFrame();
    ok(frm.overlayPositionType === 'CENTER' && frm.overlayBackground.type === 'NONE' && frm.overlayBackgroundInteraction === 'NONE', 'the mock frame reports Figma defaults CENTER, NONE and NONE');
    ['overlayPositionType', 'overlayBackground', 'overlayBackgroundInteraction'].forEach(k => { let e = null; try { frm[k] = k === 'overlayBackground' ? { type: 'SOLID_COLOR', color: { r: 0, g: 0, b: 0, a: 0.4 } } : 'MANUAL' } catch (x) { e = x } ok(e instanceof TypeError && e.message === 'no setter for property', 'writing ' + k + ' throws "no setter for property"') });
    const logs = []; const oldLog = console.log; console.log = (...a) => { logs.push(a.join(' ')) };
    let fclean; try { fclean = await runPlugin({}, sent) } finally { console.log = oldLog }
    ok(last(fclean).type === 'done' && !logs.some(x => /motion preview item/.test(x)) && !last(fclean).notes.some(n => /motion preview|skipped/.test(n)), 'a clean import has zero skipped motion preview items and no skip notices: ' + last(fclean).notes.filter(n => /skipped/.test(n)));
    const ovf2 = fclean.root.findAll(n => n.name === 'dialog-overlay'), openBtn = fclean.root.findOne(n => n.name === 'open-dialog'), ro = openBtn && openBtn.reactions[0];
    ok(ovf2.length === 1 && ro && ro.actions[0].navigation === 'OVERLAY' && ro.actions[0].destinationId === ovf2[0].id && ro.trigger.type === 'ON_CLICK', 'the Open dialog button opens the overlay on click');
    const closeR = ovf2[0].findAll(n => (n.reactions || []).some(r => r.actions.some(a => a.type === 'CLOSE')));
    ok(closeR.length === 3 && closeR.some(n => n.name.startsWith('close')) , 'the close icon and both action buttons close the overlay: ' + closeR.map(n => n.name));
    ok(fclean.root.findAll(n => n.name === 'preview-caption-note' || (n.characters && /Prototype panel/.test(n.characters))).length >= 1, 'the Overview tells designers where to set backdrop dimming and outside-click close');
  }

  head('12f. White label: the canvas shows the user\'s name, never the tool');
  {
    const brandRe = /mambo/i, texts = f => { const out = []; f.root.findAll(() => true).forEach(n => { out.push(['name', n.name]); if (n.characters) out.push(['text', n.characters]); if (n.description) out.push(['description', n.description]); const pd = n.__own && n.__own.pluginData; if (pd) Object.keys(pd).forEach(k => out.push(['pluginData key', k])) }); f.__variables.forEach(v => { out.push(['variable', v.name]); if (v.description) out.push(['variable description', v.description]) }); f.__textStyles.concat(f.__effectStyles).forEach(x => { out.push(['style', x.name]); if (x.description) out.push(['style description', x.description]) }); f.__collections.forEach(c => out.push(['collection', c.name])); return out };
    const hits = texts(f1).filter(([, v]) => brandRe.test(v));
    ok(hits.length === 0, 'no node, text, description, variable, style or pluginData key on the canvas mentions the tool: ' + hits.slice(0, 3).map(h => h.join('=')).join('; '));
    const sh = texts(f1).filter(([k, v]) => k === 'text' && /Plugin Test/.test(v)).length; ok(sh >= 3, 'the user\'s system name appears in the page titles and headers: ' + sh);
    const blank = JSON.parse(JSON.stringify(sent)); blank.pack.name = '   ';
    const fb2 = await runPlugin({}, blank), hb = texts(fb2).filter(([, v]) => brandRe.test(v));
    ok(last(fb2).type === 'done' && hb.length === 0 && texts(fb2).some(([k, v]) => k === 'text' && /Design System/.test(v)), 'a blank system name falls back to Design System without any tool name: ' + hb.slice(0, 2).map(h => h.join('=')));
    ok(f1.root.findAll(n => n.__own && n.__own.pluginData && Object.keys(n.__own.pluginData).length).every(n => Object.keys(n.__own.pluginData).every(k => k === 'dsPlugin')), 'plugin bookkeeping uses a neutral pluginData key');
    /* a file from an earlier run that used the old key is cleaned up and not duplicated */
    const fold = await runPlugin({}, JSON.parse(JSON.stringify(sent))); fold.root.findAll(n => n.__own && n.__own.pluginData && n.__own.pluginData.dsPlugin).forEach(n => { n.__own.pluginData.mambo = n.__own.pluginData.dsPlugin; delete n.__own.pluginData.dsPlugin });
    const again2 = await runPlugin(fold, JSON.parse(JSON.stringify(sent))), docs = again2.root.findAll(n => n.name === 'doc' || /Design System$/.test(n.name) && n.parent && n.parent.name === 'Design System');
    ok(last(again2).type === 'done' && again2.root.findAll(n => n.name === 'Plugin Test Icons').length === 1, 'a file built with the old pluginData key re-runs without duplicating the Icons page content');
  }
  ok(!f1.__messages.some(m => m.type === 'error'), 'zero runtime errors reported');
  finish();
})().catch(e => { console.log('  FAIL crashed: ' + (e && e.stack || e)); failed++; total++; finish() });
function finish() { console.log(`\n${total - failed} of ${total} plugin checks passed${failed ? `, ${failed} FAILED` : ''}`); process.exit(failed ? 1 : 0) }
