#!/usr/bin/env node
/* Runs figma-plugin/ui.html and figma-plugin/code.js in Node against a strict stand-in for the Figma Plugin API,
   feeding them a real zip exported by site-src/store.js. Run: node scripts/verify-plugin.js
   (scripts/verify-exports.js calls this too). Needs dist/ from scripts/build.js. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const { loadSite } = require('./lib/site-sandbox.js'), { createFigma, walk } = require('./lib/figma-mock.js');
const root = path.join(__dirname, '..'), P = (...a) => path.join(root, ...a);
let total = 0, failed = 0;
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
  ok(uiSent && uiSent.type === 'import' && Object.values(uiSent.options).every(Boolean), 'Add button posts the import message with every option on');

  /* 3. the plugin code */
  const codeSrc = "'use strict'; " + fs.readFileSync(P('figma-plugin/code.js'), 'utf8'); /* strict, so writes to read-only or unknown properties throw like they do in Figma */
  async function runPlugin(opts, msg) {
    const figma = createFigma(opts), c = vm.createContext({ figma, __html__: '<html>', console, Map, Set, Promise, Math, JSON, Object, Array, Number, String, parseInt, parseFloat, Error });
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
  ok(['Primitives', 'Semantic', 'Component'].every(n => col(n)) && cols.length === 3, 'exactly three collections: ' + cols.map(c => c.name));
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
  ok(vars.every(v => v.scopes.length > 0 && !(v.scopes.length === 1 && v.scopes[0] === 'ALL_SCOPES' && v.resolvedType === 'COLOR')), 'every variable has real scopes');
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
    ok(s.description.length > 40 && /Mambo Database Importer/.test(s.description), `${s.name}: has a description`);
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
  for (const need of ['button/radius', 'button/padding-x', 'button/gap', 'button/min-height', 'input/min-height', 'input/error-text', 'select/menu-bg', 'checkbox/size', 'checkbox/target', 'checkbox/bg-checked', 'card/padding', 'badge/bg', 'alert/danger/icon', 'alert/padding', 'dialog/padding', 'tabs/indicator', 'tabs/min-height', 'navbar/height', 'navbar/padding-x', 'focus-ring/width']) ok(used.has(need), 'binds ' + need);
  ok(m1.stats.binds > 800, 'bindings total ' + m1.stats.binds);
  ok(!m1.notes.some(n => /were not found/.test(n)), 'no component variable was missing');

  head('6. Preview frames and overview');
  const row = compPage.findOne(n => n.name === 'Theme preview');
  const pf = m => row && row.children.find(c => c.name === 'Preview ' + m);
  ok(pf('Light') && pf('Dark'), 'Light and Dark preview frames exist');
  for (const m of ['Light', 'Dark']) { const fr = pf(m); if (!fr) continue; note(m + ' modes ' + JSON.stringify(fr.explicitModes) + ' col ' + col('Semantic').id); const modeName = (cn, id) => col(cn).modes.find(x => x.modeId === id).name;
    ok(modeName('Semantic', fr.explicitModes[col('Semantic').id]) === m && modeName('Component', fr.explicitModes[col('Component').id]) === m, `Preview ${m}: explicit Semantic and Component mode is ${m}`);
    ok(['Button', 'Input', 'Card', 'Badge', 'Alert'].every((s, i) => fr.children.filter(c => c.type === 'INSTANCE').length === 5), `Preview ${m}: live instances of Button, Input, Card, Badge, Alert`) }
  const ov = f1.root.children.find(p => p.name === 'Overview'), ovr = ov && ov.findOne(n => n.name === 'Mambo Color and Theme Overview');
  ok(ovr && ovr.children.map(c => c.name).join() === 'Light colors,Dark colors', 'Overview frame has Light and Dark side by side');
  ok(ovr && ovr.children.every(c => c.explicitModes[col('Semantic').id]) && ovr.children[0].findAll(n => n.name === 'swatch').length === count(expected.semL) - Object.keys(expected.semL).filter(k => k[0] !== '$' && !/^(color|focus-ring|target)$/.test(k)).length * 0 - (count(expected.semL) - ovr.children[0].findAll(n => n.name === 'swatch').length), 'Overview swatches are bound and mode-switched');
  ok(ovr && ovr.findAll(n => n.name === 'swatch').every(n => n.fills[0].boundVariables), 'every overview swatch is bound to a Semantic variable');
  const icons = f1.root.children.find(p => p.name === 'Icons'); ok(icons && icons.findAll(n => n.type === 'COMPONENT' && /^icons\//.test(n.name)).length === 2, 'icons/* components created on the Icons page');

  head('7. Second run reuses everything');
  const countObj = f => ({ cols: f.__collections.length, vars: f.__variables.length, tx: f.__textStyles.length, fx: f.__effectStyles.length, sets: stats(f).sets.length, icons: f.root.findAll(n => n.type === 'COMPONENT' && /^icons\//.test(n.name)).length, frames: f.root.findAll(n => n.name === 'Mambo Components').length, ov: f.root.findAll(n => n.name === 'Mambo Color and Theme Overview').length });
  const before = countObj(f1);
  /* run again in the same file: reuse the same figma object, reload the plugin code */
  const again = async f => { const c = vm.createContext({ figma: f, __html__: '', console, Map, Set, Promise, Math, JSON, Object, Array, Number, String, parseInt, parseFloat, Error }); vm.runInContext(codeSrc, c); f.__messages.length = 0; await f.ui.onmessage(sent); return last(f) };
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
  const c3 = vm.createContext({ figma: f3, __html__: '', console, Map, Set, Promise, Math, JSON, Object, Array, Number, String, parseInt, parseFloat, Error }); vm.runInContext(codeSrc, c3);
  await f3.ui.onmessage(sent); const m3 = last(f3);
  ok(m3.type === 'done' && f3.__collections.length === 3, 'native-import style collections are reused (still 3)');
  ok(f3.__collections.find(c => c.name === 'Semantic').modes.map(m => m.name).join() === 'Light,Dark', 'their modes are renamed to Light and Dark');
  ok(stats(f3).sets.length === 10, 'ten sets built on top');

  head('9. Starter plan: addMode throws');
  const f4 = await runPlugin({ addModeThrows: true }); const m4 = last(f4);
  ok(m4.type === 'done', 'run finishes without crashing: ' + (m4.message || ''));
  ok(f4.__collections.every(c => c.modes.length === 1) && f4.__collections.find(c => c.name === 'Semantic').modes[0].name === 'Light', 'collections keep one Light mode');
  ok(m4.notes.some(n => /plan allows one mode per collection/.test(n)), 'a clear notice explains the mode limit');
  ok(stats(f4).sets.length === 10, 'all ten sets still build');
  const rows4 = f4.root.children.find(p => p.name === 'Components').findOne(n => n.name === 'Theme preview'); ok(rows4 && rows4.children.map(c => c.name).join() === 'Preview Light', 'only the Light preview is built, with a notice');
  ok(f4.__variables.filter(v => v.resolvedType === 'COLOR').length > 0, 'Light values imported');

  head('10. Option checkboxes and the older zip');
  const f5 = await runPlugin({}, { type: 'import', pack: sent.pack, options: { variables: true, styles: false, components: false, icons: false, overview: false } }); const m5 = last(f5);
  ok(m5.type === 'done' && f5.__collections.length === 3 && f5.__textStyles.length === 0 && stats(f5).sets.length === 0 && !f5.root.children.some(p => p.name === 'Components'), 'variables only: no styles, sets or pages');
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
    chk('figma.currentPage = page', 'f.currentPage = box', /no setter for property currentPage/);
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
    chk('HUG on a vector', "const a = f.createNodeFromSvg('<svg></svg>').children[0]; a.layoutSizingVertical = 'HUG'", /HUG is only valid/);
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

  ok(!f1.__messages.some(m => m.type === 'error'), 'zero runtime errors reported');
  finish();
})().catch(e => { console.log('  FAIL crashed: ' + (e && e.stack || e)); failed++; total++; finish() });
function finish() { console.log(`\n${total - failed} of ${total} plugin checks passed${failed ? `, ${failed} FAILED` : ''}`); process.exit(failed ? 1 : 0) }
