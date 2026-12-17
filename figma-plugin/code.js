/* Mambo Database Importer: builds a design system exported from Mambo Database inside the open Figma file.
   It reads only what the interface sends it (the files from your zip). It makes no network requests.
   Written for documentAccess "dynamic-page": every lookup is async and Variable and VariableCollection objects are passed, never id strings. */
figma.showUI(__html__, { width: 380, height: 660, themeColors: true });

/* the current step, so an error tells you where it happened */
let step = 'Starting';

/* ---------- small helpers ---------- */
const hexToRgb = h => { h = String(h).replace('#', ''); if (h.length === 3) h = h.replace(/(.)/g, '$1$1'); const n = parseInt(h.slice(0, 6), 16); return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 } };
const px = v => parseFloat(String(v)) || 0;
const pretty = k => k.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const cap = s => String(s).charAt(0).toUpperCase() + String(s).slice(1);
const WSTYLE = { 100: ['Thin'], 200: ['Extra Light', 'ExtraLight'], 300: ['Light'], 400: ['Regular'], 500: ['Medium'], 600: ['Semi Bold', 'SemiBold'], 700: ['Bold'], 800: ['Extra Bold', 'ExtraBold'], 900: ['Black'] };
const interStyle = w => w <= 450 ? 'Regular' : w <= 550 ? 'Medium' : w <= 650 ? 'Semi Bold' : 'Bold';
const EXT = t => (t && t.$extensions) || {};
const VARIANT_PROP = { Button: ['Variant', 'State'] };

/* flatten a DTCG document to [{ name, type, value, ext }], skipping $-keys and composite groups */
function flatten(doc) {
  const out = [];
  (function walk(n, p) { Object.keys(n || {}).forEach(k => { if (k[0] === '$') return; const v = n[k]; if (v && typeof v === 'object' && '$type' in v) out.push({ name: [...p, k].join('/'), type: v.$type, value: v.$value, ext: EXT(v) }); else walk(v, [...p, k]) }) })(doc || {}, []);
  return out;
}
function varType(t) {
  if (t.ext['com.figma.type'] === 'boolean') return 'BOOLEAN';
  return { color: 'COLOR', dimension: 'FLOAT', number: 'FLOAT', duration: 'FLOAT', fontFamily: 'STRING' }[t.type] || null;
}
function varValue(t, type) {
  const v = t.value;
  if (type === 'COLOR') { const c = v.components || [0, 0, 0]; return { r: c[0], g: c[1], b: c[2], a: v.alpha === undefined ? 1 : v.alpha } }
  if (type === 'BOOLEAN') return !!v;
  if (type === 'STRING') return String(v);
  return typeof v === 'object' && v !== null ? Number(v.value) : Number(v);
}
const rgbOf = c => ({ r: c.components[0], g: c.components[1], b: c.components[2] });

/* ---------- fonts ---------- */
const fontCache = new Map();
async function loadFont(family, weight, ctx) {
  const key = family + '|' + weight; if (fontCache.has(key)) return fontCache.get(key);
  let res = null;
  for (const style of (WSTYLE[weight] || ['Regular'])) { try { await figma.loadFontAsync({ family, style }); res = { family, style }; break } catch (e) { /* try the next spelling */ } }
  if (!res && family !== 'Inter') { try { await figma.loadFontAsync({ family, style: 'Regular' }); res = { family, style: 'Regular' }; ctx.fonts.add(`${family} has no ${weight} weight here, so Regular was used`) } catch (e) { /* not installed */ } }
  if (!res) {
    const style = interStyle(weight); await figma.loadFontAsync({ family: 'Inter', style }); res = { family: 'Inter', style };
    if (family !== 'Inter') ctx.fonts.add(`${family} is not installed here, so Inter ${style} was used`);
  }
  fontCache.set(key, res); return res;
}

/* ---------- variables ---------- */
const COLLECTIONS = ['Primitives', 'Semantic', 'Component'];
async function findOrCreateCollection(name, ctx) {
  const all = await figma.variables.getLocalVariableCollectionsAsync(), found = all.find(c => c.name === name);
  if (found) { ctx.reused.push(name); return found }
  ctx.created.push(name); return figma.variables.createVariableCollection(name);
}
function ensureModes(col, names, ctx) {
  const ids = {}, byName = n => col.modes.find(m => m.name === n);
  if (names.length === 1) { const m = byName(names[0]) || col.modes[0]; if (m.name !== names[0]) col.renameMode(m.modeId, names[0]); ids[names[0]] = m.modeId; return ids }
  const light = byName('Light') || col.modes[0]; if (light.name !== 'Light') col.renameMode(light.modeId, 'Light'); ids.Light = light.modeId;
  let dark = byName('Dark') || col.modes.find(m => m.modeId !== light.modeId);
  if (dark) { if (dark.name !== 'Dark') col.renameMode(dark.modeId, 'Dark'); ids.Dark = dark.modeId }
  else {
    try { ids.Dark = col.addMode('Dark') }
    catch (e) { ctx.darkBlocked = true; ctx.notes.add(`The ${col.name} collection could not get a Dark mode (${String(e && e.message || e)}). This usually means your Figma plan allows one mode per collection. Light values were imported. Upgrade the plan, then run the plugin again to add Dark.`) }
  }
  return ids;
}
async function upsertVariables(col, tokens, ctx) {
  const existing = new Map((await figma.variables.getLocalVariablesAsync()).filter(v => v.variableCollectionId === col.id).map(v => [v.name, v]));
  const map = new Map();
  for (const t of tokens) {
    const type = varType(t); if (!type) continue;
    let v = existing.get(t.name);
    if (v && v.resolvedType !== type) { ctx.notes.add(`${col.name}/${t.name} was a ${v.resolvedType} variable and is now ${type}, so it was recreated.`); v.remove(); v = null }
    if (v) ctx.stats.varsUpdated++; else { v = figma.variables.createVariable(t.name, col, type); ctx.stats.varsAdded++ }
    map.set(t.name, v);
  }
  return map;
}
function applyMeta(v, t, ctx) {
  const sc = t.ext['com.figma.scopes'];
  if (Array.isArray(sc) && sc.length) { try { v.scopes = sc } catch (e) { ctx.notes.add('A variable scope was refused by Figma and left as All scopes.') } }
  v.hiddenFromPublishing = t.ext['com.figma.hiddenFromPublishing'] === true;
  const web = (t.ext['com.figma.codeSyntax'] || {}).WEB; if (web) v.setVariableCodeSyntax('WEB', web);
}
async function buildVariables(pack, ctx) {
  const d = pack.data, tiers = [
    ['Primitives', ['Value'], { Value: d.prim }],
    ['Semantic', ['Light', 'Dark'], { Light: d.semL, Dark: d.semD }],
    ['Component', ['Light', 'Dark'], { Light: d.compL, Dark: d.compD }],
  ];
  for (const [name, modeNames, docs] of tiers) {
    if (!docs[modeNames[0]]) continue;
    step = 'Variables: ' + name;
    const col = await findOrCreateCollection(name, ctx), modes = ensureModes(col, modeNames, ctx);
    ctx.cols[name] = col; ctx.modes[name] = modes;
    const perMode = {}; modeNames.forEach(m => { perMode[m] = new Map(flatten(docs[m]).map(t => [t.name, t])) });
    const first = flatten(docs[modeNames[0]]);
    const map = await upsertVariables(col, first, ctx); ctx.maps[name] = map;
    for (const t of first) {
      const v = map.get(t.name); if (!v) continue; applyMeta(v, t, ctx);
      for (const m of modeNames) {
        const tk = perMode[m].get(t.name), modeId = modes[m]; if (!tk || !modeId) continue;
        const type = v.resolvedType, ad = tk.ext['com.figma.aliasData'];
        try {
          const target = ad && ctx.maps[ad.targetVariableSetName] && ctx.maps[ad.targetVariableSetName].get(ad.targetVariableName);
          if (target) { v.setValueForMode(modeId, figma.variables.createVariableAlias(target)); ctx.stats.aliases++ }
          else { v.setValueForMode(modeId, varValue(tk, type)); if (ad) { ctx.stats.unlinked++; ctx.notes.add(`Alias target ${ad.targetVariableSetName}/${ad.targetVariableName} was not found, so ${name}/${t.name} keeps its plain value.`) } }
        } catch (e) { ctx.notes.add(`${name}/${t.name} could not be set: ${String(e && e.message || e)}`) }
      }
    }
  }
}
async function loadExisting(ctx) {
  const cols = await figma.variables.getLocalVariableCollectionsAsync(), all = await figma.variables.getLocalVariablesAsync();
  COLLECTIONS.forEach(n => {
    if (ctx.maps[n]) return; const c = cols.find(x => x.name === n); if (!c) return;
    ctx.cols[n] = c; ctx.maps[n] = new Map(all.filter(v => v.variableCollectionId === c.id).map(v => [v.name, v]));
    const light = c.modes.find(m => m.name === 'Light') || c.modes[0], dark = c.modes.find(m => m.name === 'Dark');
    ctx.modes[n] = { Light: light.modeId, Dark: dark && dark.modeId, Value: c.modes[0].modeId };
  });
}
const getVar = (ctx, name) => (ctx.maps.Component && ctx.maps.Component.get(name)) || (ctx.maps.Semantic && ctx.maps.Semantic.get(name)) || (ctx.maps.Primitives && ctx.maps.Primitives.get(name)) || null;

/* ---------- text and effect styles ---------- */
async function buildStyles(pack, ctx) {
  const comp = pack.data.styles || {};
  step = 'Styles: Typography';
  const existingTx = await figma.getLocalTextStylesAsync();
  for (const [k, t] of Object.entries(comp.typography || {})) {
    const v = t.$value, w = Number(v.fontWeight) || 400, f = await loadFont(v.fontFamily, w, ctx);
    const name = 'typography/' + k, st = existingTx.find(s => s.name === name) || figma.createTextStyle();
    st.name = name; st.fontName = f; st.fontSize = px(v.fontSize && v.fontSize.value !== undefined ? v.fontSize.value : v.fontSize);
    st.lineHeight = typeof v.lineHeight === 'number' ? { unit: 'PERCENT', value: Math.round(v.lineHeight * 10000) / 100 } : { unit: 'PIXELS', value: px(v.lineHeight && v.lineHeight.value) };
    st.letterSpacing = { unit: 'PIXELS', value: px(v.letterSpacing && v.letterSpacing.value) };
    ctx.stats.textStyles++;
  }
  step = 'Styles: Shadows';
  const existingFx = await figma.getLocalEffectStylesAsync();
  for (const [k, t] of Object.entries(comp.shadow || {})) {
    const s = t.$value, st = existingFx.find(x => x.name === 'shadow/' + k) || figma.createEffectStyle();
    st.name = 'shadow/' + k;
    st.effects = [{ type: 'DROP_SHADOW', color: Object.assign(rgbOf(s.color), { a: s.color.alpha }), offset: { x: px(s.offsetX.value), y: px(s.offsetY.value) }, radius: px(s.blur.value), spread: px(s.spread.value), visible: true, blendMode: 'NORMAL' }];
    ctx.stats.effectStyles++;
  }
}

/* ---------- pages and idempotent regions ---------- */
async function pageNamed(name) {
  let p = figma.root.children.find(x => x.name === name && x.type === 'PAGE');
  if (!p) { p = figma.createPage(); p.name = name }
  await p.loadAsync(); return p;
}
function clearGenerated(page, tag, ctx) { page.children.filter(n => n.getPluginData('mambo') === tag).forEach(n => { n.remove(); ctx.stats.replaced++ }) }

/* ---------- node binding helpers ---------- */
const need = (ctx, name) => { const v = getVar(ctx, name); if (!v) ctx.missing.add(name); return v };
function fill(ctx, n, name, fallback) {
  const v = name ? need(ctx, name) : null;
  if (v) { n.fills = [figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', v)]; ctx.stats.binds++ }
  else n.fills = [{ type: 'SOLID', color: fallback || { r: 0.9, g: 0.9, b: 0.9 } }];
}
function stroke(ctx, n, colorName, weightName, weight) {
  const v = need(ctx, colorName);
  if (v) { n.strokes = [figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', v)]; ctx.stats.binds++ }
  else n.strokes = [{ type: 'SOLID', color: { r: 0.5, g: 0.5, b: 0.5 } }];
  n.strokeWeight = weight || 1; if (weightName) num(ctx, n, 'strokeWeight', weightName, weight || 1);
}
function num(ctx, n, field, name, fallback) {
  /* width and height are read-only on Figma nodes: resize() is the only way to set them */
  if (field === 'width') n.resize(fallback, n.height); else if (field === 'height') n.resize(n.width, fallback); else n[field] = fallback;
  const v = need(ctx, name);
  if (v) { n.setBoundVariable(field, v); ctx.stats.binds++ }
}
const RADII = ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius'];
const radius = (ctx, n, name, fb) => RADII.forEach(f => num(ctx, n, f, name, fb));
const noFill = n => { n.fills = [] };
function auto(n, dir, opts) {
  n.layoutMode = dir; n.primaryAxisSizingMode = 'AUTO'; n.counterAxisSizingMode = 'AUTO';
  n.primaryAxisAlignItems = (opts && opts.main) || 'MIN'; n.counterAxisAlignItems = (opts && opts.cross) || 'CENTER'; n.clipsContent = false; return n;
}
function frame(ctx, name, dir, opts) { const f = figma.createFrame(); f.name = name; auto(f, dir, opts); noFill(f); return f }
async function textNode(ctx, chars, key, colorName, name) {
  const t = ctx.type[key] || ctx.type.body, f = await loadFont(t.family, t.weight, ctx), n = figma.createText();
  n.fontName = f; n.fontSize = t.size; n.characters = chars; n.name = name || chars;
  if (t.lh) n.lineHeight = t.lh; fill(ctx, n, colorName, { r: 0.1, g: 0.1, b: 0.1 });
  const st = ctx.textStyles.find(s => s.name === 'typography/' + key); if (st) { try { await n.setTextStyleIdAsync(st.id) } catch (e) { /* the direct font settings remain */ } }
  return n;
}
/* FILL sizing only works after the node sits inside an Auto Layout parent, so call these after appendChild */
function fillW(n) { n.layoutSizingHorizontal = 'FILL' }
function stretch(n) { fillW(n); if (n.type === 'TEXT') n.textAutoResize = 'HEIGHT' }
/* a fixed width with a height that still hugs its content */
function setWidth(n, w) {
  n.resize(w, Math.max(n.height, 1));
  if (n.layoutMode === 'VERTICAL') { n.primaryAxisSizingMode = 'AUTO'; n.counterAxisSizingMode = 'FIXED' } else { n.primaryAxisSizingMode = 'FIXED'; n.counterAxisSizingMode = 'AUTO' }
}
async function shadowOn(ctx, n, key) { const st = ctx.effectStyles.find(s => s.name === 'shadow/' + key); if (st) { await n.setEffectStyleIdAsync(st.id); ctx.stats.shadowUses++ } else ctx.notes.add('Shadow style shadow/' + key + ' is missing, so a component has no shadow. Import Styles too.') }
async function svgIcon(ctx, d, colorName, size, name) {
  const g = figma.createNodeFromSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 16 16" fill="none"><path d="${d}" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
  g.name = name; g.findAll(x => x.type === 'VECTOR').forEach(v => stroke(ctx, v, colorName, null, 2)); return g;
}

/* ---------- the ten component sets ---------- */
const DEFAULT_SETS = {
  Button: { Variant: ['Primary', 'Secondary', 'Ghost', 'Destructive'], State: ['Default', 'Hover', 'Active', 'Focus', 'Disabled'] },
  Input: { State: ['Default', 'Focus', 'Error', 'Disabled'] },
  Select: { State: ['Default', 'Focus', 'Open', 'Disabled'] },
  Checkbox: { Checked: ['False', 'True'], State: ['Default', 'Focus', 'Disabled'] },
  Card: { Variant: ['Default', 'Interactive'] },
  Badge: { Variant: ['Neutral', 'Success', 'Warning', 'Danger', 'Info'] },
  Alert: { Variant: ['Success', 'Warning', 'Danger', 'Info'] },
  Dialog: { Variant: ['Default', 'Destructive'] },
  Tabs: { State: ['Default', 'Selected', 'Hover', 'Focus'] },
  Navbar: { Variant: ['Desktop', 'Mobile'] },
};
const BTN_STATE = { default: 'default', hover: 'hover', active: 'active', focus: 'focus-visible', disabled: 'disabled' };
const FOCUS = (ctx, n) => { stroke(ctx, n, 'focus-ring/color', 'focus-ring/width', 2); n.strokeAlign = 'OUTSIDE' };
const lc = s => String(s).toLowerCase();

const BUILDERS = {
  async Button(ctx, c, p) {
    const v = lc(p.Variant), s = lc(p.State);
    auto(c, 'HORIZONTAL', { main: 'CENTER', cross: 'CENTER' });
    num(ctx, c, 'paddingLeft', 'button/padding-x', 16); num(ctx, c, 'paddingRight', 'button/padding-x', 16);
    num(ctx, c, 'paddingTop', 'space/2', 8); num(ctx, c, 'paddingBottom', 'space/2', 8);
    num(ctx, c, 'itemSpacing', 'button/gap', 8); num(ctx, c, 'minHeight', 'button/min-height', 44); radius(ctx, c, 'button/radius', 8);
    fill(ctx, c, `button/${v}/bg-${BTN_STATE[s]}`);
    if (v === 'secondary') stroke(ctx, c, 'color/border/default', 'border-width/1', 1);
    if (s === 'focus') FOCUS(ctx, c);
    c.appendChild(await textNode(ctx, 'Button', 'label', `button/${v}/${s === 'disabled' ? 'text-disabled' : 'text'}`, 'label'));
  },
  async Input(ctx, c, p) {
    const s = lc(p.State); auto(c, 'VERTICAL', { cross: 'MIN' }); noFill(c); c.itemSpacing = 4; num(ctx, c, 'itemSpacing', 'space/1', 4); setWidth(c, 280);
    const dis = s === 'disabled', label = await textNode(ctx, 'Label', 'label', dis ? 'color/text/disabled' : 'color/text/primary', 'label'); c.appendChild(label); stretch(label);
    const field = frame(ctx, 'field', 'HORIZONTAL', { cross: 'CENTER' }); c.appendChild(field); fillW(field);
    num(ctx, field, 'paddingLeft', 'input/padding-x', 12); num(ctx, field, 'paddingRight', 'input/padding-x', 12); num(ctx, field, 'minHeight', 'input/min-height', 44); radius(ctx, field, 'input/radius', 8);
    fill(ctx, field, dis ? 'color/surface/surface-sunken' : 'input/bg');
    stroke(ctx, field, s === 'focus' ? 'input/border-focus' : s === 'error' ? 'input/border-error' : 'input/border', 'border-width/1', 1);
    if (s === 'focus') { stroke(ctx, field, 'input/border-focus', 'border-width/2', 2) }
    const ph = s === 'default' || dis;
    field.appendChild(await textNode(ctx, ph ? 'Placeholder' : 'Value', 'body', dis ? 'color/text/disabled' : ph ? 'input/placeholder' : 'input/text', ph ? 'placeholder' : 'value'));
    const help = await textNode(ctx, s === 'error' ? 'Error message' : 'Helper text', 'caption', s === 'error' ? 'input/error-text' : dis ? 'color/text/disabled' : 'color/text/secondary', 'helper-text'); c.appendChild(help); stretch(help);
  },
  async Select(ctx, c, p) {
    const s = lc(p.State); auto(c, 'VERTICAL', { cross: 'MIN' }); noFill(c); num(ctx, c, 'itemSpacing', 'space/1', 4); setWidth(c, 280);
    const dis = s === 'disabled', label = await textNode(ctx, 'Label', 'label', dis ? 'color/text/disabled' : 'color/text/primary', 'label'); c.appendChild(label); stretch(label);
    const trig = frame(ctx, 'trigger', 'HORIZONTAL', { cross: 'CENTER' }); c.appendChild(trig); fillW(trig);
    num(ctx, trig, 'paddingLeft', 'select/padding-x', 12); num(ctx, trig, 'paddingRight', 'select/padding-x', 12); num(ctx, trig, 'minHeight', 'select/min-height', 44); num(ctx, trig, 'itemSpacing', 'space/2', 8); radius(ctx, trig, 'select/radius', 8);
    fill(ctx, trig, dis ? 'color/surface/surface-sunken' : 'select/bg');
    stroke(ctx, trig, s === 'focus' || s === 'open' ? 'select/border-focus' : 'select/border', 'border-width/1', 1);
    const val = await textNode(ctx, 'Select an option', 'body', dis ? 'color/text/disabled' : 'select/placeholder', 'value'); trig.appendChild(val); fillW(val);
    trig.appendChild(await svgIcon(ctx, 'M3 6l5 5 5-5', dis ? 'color/text/disabled' : 'select/text', 16, 'chevron'));
    if (s === 'open') {
      const menu = frame(ctx, 'menu', 'VERTICAL', { cross: 'MIN' }); c.appendChild(menu); fillW(menu);
      num(ctx, menu, 'paddingTop', 'space/2', 8); num(ctx, menu, 'paddingBottom', 'space/2', 8); num(ctx, menu, 'paddingLeft', 'select/padding-x', 12); num(ctx, menu, 'paddingRight', 'select/padding-x', 12); num(ctx, menu, 'itemSpacing', 'space/2', 8); radius(ctx, menu, 'select/radius', 8);
      fill(ctx, menu, 'select/menu-bg'); stroke(ctx, menu, 'select/border', 'border-width/1', 1); await shadowOn(ctx, menu, 'md');
      for (const o of ['Option one', 'Option two', 'Option three']) menu.appendChild(await textNode(ctx, o, 'body', 'select/text', 'option'));
    }
  },
  async Checkbox(ctx, c, p) {
    const s = lc(p.State), on = lc(p.Checked) === 'true', dis = s === 'disabled';
    auto(c, 'HORIZONTAL', { cross: 'CENTER' }); noFill(c); num(ctx, c, 'itemSpacing', 'space/2', 8); num(ctx, c, 'minHeight', 'checkbox/target', 44);
    const box = frame(ctx, 'control', 'HORIZONTAL', { main: 'CENTER', cross: 'CENTER' }); c.appendChild(box);
    box.primaryAxisSizingMode = 'FIXED'; box.counterAxisSizingMode = 'FIXED'; num(ctx, box, 'width', 'checkbox/size', 20); num(ctx, box, 'height', 'checkbox/size', 20); radius(ctx, box, 'checkbox/radius', 4);
    fill(ctx, box, dis ? 'color/surface/surface-sunken' : on ? 'checkbox/bg-checked' : 'checkbox/bg'); stroke(ctx, box, 'checkbox/border', 'border-width/2', 2);
    if (s === 'focus') FOCUS(ctx, box);
    if (on) box.appendChild(await svgIcon(ctx, 'M3 8.5l3.2 3L13 4.5', 'checkbox/check', 14, 'check'));
    c.appendChild(await textNode(ctx, 'Label', 'body', dis ? 'color/text/disabled' : 'color/text/primary', 'label'));
  },
  async Card(ctx, c, p) {
    const inter = lc(p.Variant) === 'interactive'; auto(c, 'VERTICAL', { cross: 'MIN' }); setWidth(c, 280);
    ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom', 'itemSpacing'].forEach(f => num(ctx, c, f, 'card/padding', 16)); radius(ctx, c, 'card/radius', 12);
    fill(ctx, c, 'card/bg'); stroke(ctx, c, 'card/border', 'border-width/1', 1); await shadowOn(ctx, c, inter ? 'md' : 'sm');
    for (const [chars, key, name] of [['Card title', 'title', 'title'], ['Supporting text that explains the card in a sentence or two.', 'body', 'body'], ['Footer', 'caption', 'footer']]) { const t = await textNode(ctx, chars, key, name === 'footer' ? 'color/text/secondary' : 'card/text', name); c.appendChild(t); stretch(t) }
  },
  async Badge(ctx, c, p) {
    const v = lc(p.Variant), pre = v === 'neutral' ? 'badge' : `color/feedback/${v}`;
    auto(c, 'HORIZONTAL', { main: 'CENTER', cross: 'CENTER' }); num(ctx, c, 'paddingLeft', 'badge/padding-x', 8); num(ctx, c, 'paddingRight', 'badge/padding-x', 8); num(ctx, c, 'paddingTop', 'space/1', 4); num(ctx, c, 'paddingBottom', 'space/1', 4); radius(ctx, c, 'badge/radius', 999);
    fill(ctx, c, v === 'neutral' ? 'badge/bg' : pre + '/bg'); stroke(ctx, c, v === 'neutral' ? 'badge/border' : pre + '/border', 'border-width/1', 1);
    c.appendChild(await textNode(ctx, cap(v), 'caption', v === 'neutral' ? 'badge/text' : pre + '/text', 'label'));
  },
  async Alert(ctx, c, p) {
    const v = lc(p.Variant); auto(c, 'HORIZONTAL', { cross: 'MIN' }); setWidth(c, 360);
    ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom'].forEach(f => num(ctx, c, f, 'alert/padding', 16)); num(ctx, c, 'itemSpacing', 'space/3', 12); radius(ctx, c, 'alert/radius', 8);
    fill(ctx, c, `alert/${v}/bg`); stroke(ctx, c, `alert/${v}/border`, 'border-width/1', 1);
    const icon = figma.createEllipse(); icon.name = 'icon'; icon.resize(20, 20); fill(ctx, icon, `alert/${v}/icon`); c.appendChild(icon);
    const content = frame(ctx, 'content', 'VERTICAL', { cross: 'MIN' }); c.appendChild(content); fillW(content); num(ctx, content, 'itemSpacing', 'space/1', 4);
    for (const [chars, key, name] of [[cap(v) + ' title', 'label', 'title'], ['A short message that explains what happened.', 'body-small', 'message']]) { const t = await textNode(ctx, chars, key, `alert/${v}/text`, name); content.appendChild(t); stretch(t) }
  },
  async Dialog(ctx, c, p) {
    const destructive = lc(p.Variant) === 'destructive'; auto(c, 'VERTICAL', { cross: 'MIN' }); setWidth(c, 400);
    ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom'].forEach(f => num(ctx, c, f, 'dialog/padding', 24)); num(ctx, c, 'itemSpacing', 'space/4', 16); radius(ctx, c, 'dialog/radius', 16);
    fill(ctx, c, 'dialog/bg'); stroke(ctx, c, 'dialog/border', 'border-width/1', 1); await shadowOn(ctx, c, 'xl');
    const header = frame(ctx, 'header', 'HORIZONTAL', { cross: 'CENTER' }); c.appendChild(header); fillW(header);
    header.appendChild(await textNode(ctx, destructive ? 'Delete this item?' : 'Dialog title', 'title', 'dialog/text', 'title'));
    const body = await textNode(ctx, destructive ? 'This cannot be undone.' : 'Dialog body text explains the choice in one or two sentences.', 'body', 'dialog/text', 'body'); c.appendChild(body); stretch(body);
    const actions = frame(ctx, 'actions', 'HORIZONTAL', { main: 'MAX', cross: 'CENTER' }); c.appendChild(actions); fillW(actions); num(ctx, actions, 'itemSpacing', 'space/3', 12);
    const b1 = ctx.instance('Button', 'Variant=Secondary, State=Default'), b2 = ctx.instance('Button', `Variant=${destructive ? 'Destructive' : 'Primary'}, State=Default`);
    for (const [b, t] of [[b1, 'Cancel'], [b2, destructive ? 'Delete' : 'Confirm']]) if (b) { const l = b.findOne(x => x.type === 'TEXT' && x.name === 'label'); if (l) l.characters = t; actions.appendChild(b) }
  },
  async Tabs(ctx, c, p) {
    const s = lc(p.State); auto(c, 'VERTICAL', { cross: 'CENTER' }); noFill(c);
    num(ctx, c, 'paddingLeft', 'space/4', 16); num(ctx, c, 'paddingRight', 'space/4', 16); num(ctx, c, 'itemSpacing', 'tabs/gap', 8); num(ctx, c, 'minHeight', 'tabs/min-height', 44); c.primaryAxisAlignItems = 'CENTER';
    c.appendChild(await textNode(ctx, 'Tab', 'label', s === 'selected' ? 'tabs/text-selected' : 'tabs/text', 'label'));
    const ind = figma.createRectangle(); ind.name = 'indicator'; ind.resize(40, 2); num(ctx, ind, 'height', 'border-width/2', 2); fill(ctx, ind, 'tabs/indicator'); ind.visible = s === 'selected' || s === 'hover'; if (s === 'hover') ind.opacity = 0.5; c.appendChild(ind); fillW(ind);
    if (s === 'focus') FOCUS(ctx, c);
  },
  async Navbar(ctx, c, p) {
    const mobile = lc(p.Variant) === 'mobile'; auto(c, 'HORIZONTAL', { main: 'SPACE_BETWEEN', cross: 'CENTER' }); c.primaryAxisSizingMode = 'FIXED'; c.counterAxisSizingMode = 'FIXED'; c.resize(mobile ? 360 : 960, 64);
    num(ctx, c, 'paddingLeft', 'navbar/padding-x', 24); num(ctx, c, 'paddingRight', 'navbar/padding-x', 24); num(ctx, c, 'height', 'navbar/height', 64); num(ctx, c, 'itemSpacing', 'space/4', 16);
    fill(ctx, c, 'navbar/bg'); stroke(ctx, c, 'navbar/border', 'border-width/1', 1);
    c.appendChild(await textNode(ctx, 'Brand', 'title', 'navbar/text', 'brand'));
    const links = frame(ctx, 'nav-links', 'HORIZONTAL', { cross: 'CENTER' }); c.appendChild(links); num(ctx, links, 'itemSpacing', 'space/6', 24); links.visible = !mobile;
    for (const l of ['Home', 'Products', 'Pricing']) links.appendChild(await textNode(ctx, l, 'label', 'navbar/link', 'link'));
    const actions = frame(ctx, 'actions', 'HORIZONTAL', { cross: 'CENTER' }); c.appendChild(actions); const b = ctx.instance('Button', 'Variant=Primary, State=Default');
    if (b) { const l = b.findOne(x => x.type === 'TEXT' && x.name === 'label'); if (l) l.characters = mobile ? 'Menu' : 'Sign in'; actions.appendChild(b) }
  },
};
const ORDER = ['Button', 'Input', 'Select', 'Checkbox', 'Card', 'Badge', 'Alert', 'Dialog', 'Tabs', 'Navbar'];
const TOKEN_PREFIX = { Button: 'button', Input: 'input', Select: 'select', Checkbox: 'checkbox', Card: 'card', Badge: 'badge', Alert: 'alert', Dialog: 'dialog', Tabs: 'tabs', Navbar: 'navbar' };

function combos(props) {
  const keys = Object.keys(props); let out = [{}];
  keys.forEach(k => { out = out.flatMap(o => props[k].map(v => Object.assign({}, o, { [k]: v }))) });
  return out;
}
const variantName = (props, p) => Object.keys(props).map(k => `${k}=${p[k]}`).join(', ');

async function buildComponents(pack, ctx) {
  step = 'Components: page and layout';
  const manifest = pack.data.manifest || {}, byFigma = new Map((manifest.components || []).map(c => [c.figma, c]));
  await figma.setCurrentPageAsync(ctx.pages.Components); clearGenerated(ctx.pages.Components, 'components', ctx);
  ctx.textStyles = await figma.getLocalTextStylesAsync(); ctx.effectStyles = await figma.getLocalEffectStylesAsync();
  const root = figma.createFrame(); root.name = 'Mambo Components'; root.setPluginData('mambo', 'components'); auto(root, 'VERTICAL', { cross: 'MIN' });
  root.itemSpacing = 64; ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom'].forEach(f => { root[f] = 64 });
  fill(ctx, root, 'color/surface/canvas', { r: 1, g: 1, b: 1 }); if (ctx.cols.Semantic && ctx.modes.Semantic.Light) root.setExplicitVariableModeForCollection(ctx.cols.Semantic, ctx.modes.Semantic.Light);
  ctx.pages.Components.appendChild(root);
  const heading = async (parent, text, key) => { const h = await textNode(ctx, text, key || 'heading', 'color/text/primary', text); parent.appendChild(h); return h };
  await heading(root, (pack.name || 'Design system') + ' components', 'display');
  ctx.sets = {}; ctx.instance = (setName, vname) => { const s = ctx.sets[setName], c = s && s.children.find(x => x.name === vname); return c ? c.createInstance() : null };

  for (const figmaName of ORDER) {
    step = 'Components: ' + figmaName;
    const mc = byFigma.get(figmaName), props = (mc && mc.figmaVariants) || DEFAULT_SETS[figmaName];
    const section = frame(ctx, figmaName + ' section', 'VERTICAL', { cross: 'MIN' }); root.appendChild(section); section.itemSpacing = 16;
    await heading(section, figmaName, 'heading');
    const comps = [], rows = combos(props), keys = Object.keys(props), cols = props[keys[keys.length - 1]].length;
    for (const p of rows) { const c = figma.createComponent(); c.name = variantName(props, p); await BUILDERS[figmaName](ctx, c, p); comps.push(c) }
    const set = figma.combineAsVariants(comps, section); set.name = figmaName; ctx.sets[figmaName] = set;
    const gap = 24, pad = 24, cw = Math.max(...comps.map(c => c.width)), ch = Math.max(...comps.map(c => c.height));
    comps.forEach((c, i) => { c.x = pad + (i % cols) * (cw + gap); c.y = pad + Math.floor(i / cols) * (ch + gap) });
    set.resize(pad * 2 + cols * cw + (cols - 1) * gap, pad * 2 + Math.ceil(comps.length / cols) * ch + (Math.ceil(comps.length / cols) - 1) * gap);
    const prefix = TOKEN_PREFIX[figmaName];
    set.description = `${figmaName} for ${pack.name || 'this system'}. ${mc ? 'Code component ' + mc.code + (mc.libraryId ? ' (library entry ' + mc.libraryId + ')' : '') + '. ' : ''}Variants: ${keys.map(k => k + ' ' + props[k].join(', ')).join('; ')}. Bound to the Component variables ${prefix}/* and the Semantic variables behind them. Generated by Mambo Database Importer.`;
    ctx.stats.sets++; ctx.stats.variants += comps.length;
    if (figmaName === 'Tabs') {
      const bar = frame(ctx, 'Tab Bar', 'HORIZONTAL', { cross: 'MAX' }); section.appendChild(bar); num(ctx, bar, 'itemSpacing', 'tabs/gap', 8); stroke(ctx, bar, 'tabs/border', 'border-width/1', 1);
      for (const n of ['Selected', 'Default', 'Default']) { const i = ctx.instance('Tabs', 'State=' + n); if (i) bar.appendChild(i) }
    }
  }

  step = 'Components: Light and Dark preview';
  /* Light and Dark previews: the same live instances, one frame per mode */
  const prev = frame(ctx, 'Theme preview section', 'VERTICAL', { cross: 'MIN' }); root.appendChild(prev); prev.itemSpacing = 16;
  await heading(prev, 'Light and Dark preview', 'heading');
  const row = frame(ctx, 'Theme preview', 'HORIZONTAL', { cross: 'MIN' }); prev.appendChild(row); row.itemSpacing = 32;
  const makePreview = async mode => {
    const f = frame(ctx, 'Preview ' + mode, 'VERTICAL', { cross: 'MIN' }); row.appendChild(f); f.itemSpacing = 24; radius(ctx, f, 'card/radius', 12);
    ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom'].forEach(x => { f[x] = 32 }); fill(ctx, f, 'color/surface/canvas', { r: 1, g: 1, b: 1 });
    f.setExplicitVariableModeForCollection(ctx.cols.Semantic, ctx.modes.Semantic[mode]);
    if (ctx.cols.Component && ctx.modes.Component[mode]) f.setExplicitVariableModeForCollection(ctx.cols.Component, ctx.modes.Component[mode]);
    f.appendChild(await textNode(ctx, mode + ' mode', 'label', 'color/text/secondary', 'mode label'));
    for (const [s, v] of [['Button', 'Variant=Primary, State=Default'], ['Input', 'State=Default'], ['Card', 'Variant=Default'], ['Badge', 'Variant=Success'], ['Alert', 'Variant=Info']]) { const i = ctx.instance(s, v); if (i) f.appendChild(i) }
    ctx.stats.previews++;
  };
  if (ctx.cols.Semantic && ctx.modes.Semantic.Light) await makePreview('Light');
  if (ctx.cols.Semantic && ctx.modes.Semantic.Dark) await makePreview('Dark'); else ctx.notes.add('The Dark preview frame was skipped because the file has no Dark mode.');
  figma.viewport.scrollAndZoomIntoView([root]);
}

/* ---------- color and theme overview ---------- */
async function buildOverview(pack, ctx) {
  step = 'Overview';
  const page = ctx.pages.Overview; await figma.setCurrentPageAsync(page); clearGenerated(page, 'overview', ctx);
  ctx.textStyles = ctx.textStyles || await figma.getLocalTextStylesAsync();
  const sem = { Light: flatten(pack.data.semL).filter(t => t.type === 'color'), Dark: flatten(pack.data.semD).filter(t => t.type === 'color') };
  const root = figma.createFrame(); root.name = 'Mambo Color and Theme Overview'; root.setPluginData('mambo', 'overview'); auto(root, 'HORIZONTAL', { cross: 'MIN' }); noFill(root); root.itemSpacing = 48; page.appendChild(root);
  for (const mode of ['Light', 'Dark']) {
    const f = frame(ctx, mode + ' colors', 'VERTICAL', { cross: 'MIN' }); root.appendChild(f); f.itemSpacing = 16; ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom'].forEach(x => { f[x] = 32 }); setWidth(f, 720);
    const hasVars = ctx.maps.Semantic && ctx.cols.Semantic && ctx.modes.Semantic && ctx.modes.Semantic[mode], first = sem[mode][0];
    f.fills = [{ type: 'SOLID', color: first ? rgbOf(((sem[mode].find(t => t.name === 'color/surface/canvas') || first).value)) : { r: 1, g: 1, b: 1 } }];
    if (hasVars) { const bg = ctx.maps.Semantic.get('color/surface/canvas'); if (bg) { f.fills = [figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', bg)]; ctx.stats.binds++ } f.setExplicitVariableModeForCollection(ctx.cols.Semantic, ctx.modes.Semantic[mode]) }
    const ink = mode === 'Light' ? 'color/text/primary' : 'color/text/primary';
    const head = await textNode(ctx, mode + ' mode', 'heading', hasVars ? ink : '', mode + ' heading'); if (!hasVars) head.fills = [{ type: 'SOLID', color: mode === 'Light' ? { r: 0.1, g: 0.1, b: 0.1 } : { r: 0.95, g: 0.95, b: 0.95 } }]; f.appendChild(head);
    const grid = frame(ctx, 'swatches', 'HORIZONTAL', { cross: 'MIN' }); grid.layoutWrap = 'WRAP'; grid.itemSpacing = 16; grid.counterAxisSpacing = 16; f.appendChild(grid); fillW(grid);
    for (const t of sem[mode]) {
      const card = frame(ctx, t.name.replace(/^color\//, ''), 'VERTICAL', { cross: 'MIN' }); card.itemSpacing = 4; grid.appendChild(card);
      const r = figma.createRectangle(); r.name = 'swatch'; r.resize(96, 48); r.cornerRadius = 8;
      const v = hasVars && ctx.maps.Semantic.get(t.name);
      if (v) { RADII.forEach(k => num(ctx, r, k, 'radius/md', 8)); r.fills = [figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', v)]; ctx.stats.binds++ } else r.fills = [{ type: 'SOLID', color: rgbOf(t.value) }];
      card.appendChild(r);
      const lab = await textNode(ctx, t.name.replace(/^color\//, '') + '\n' + String(t.value.hex || '').toUpperCase(), 'caption', hasVars ? 'color/text/secondary' : '', 'label'); if (!hasVars) lab.fills = [{ type: 'SOLID', color: mode === 'Light' ? { r: 0.2, g: 0.2, b: 0.2 } : { r: 0.9, g: 0.9, b: 0.9 } }];
      card.appendChild(lab); lab.resize(96, 20); lab.textAutoResize = 'HEIGHT';
    }
  }
  figma.viewport.scrollAndZoomIntoView([root]); ctx.stats.overview = 1;
}

/* ---------- icons ---------- */
async function buildIcons(pack, ctx) {
  step = 'Icons';
  const page = ctx.pages.Icons; await figma.setCurrentPageAsync(page); clearGenerated(page, 'icons', ctx);
  const root = figma.createFrame(); root.name = 'Mambo Icons'; root.setPluginData('mambo', 'icons'); auto(root, 'HORIZONTAL', { cross: 'MIN' }); root.layoutWrap = 'WRAP'; setWidth(root, 640);
  root.itemSpacing = 24; root.counterAxisSpacing = 24; ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom'].forEach(x => { root[x] = 32 }); root.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }]; page.appendChild(root);
  for (const i of pack.icons || []) {
    try { const node = figma.createNodeFromSvg(i.svg), comp = figma.createComponentFromNode(node); comp.name = 'icons/' + i.name; root.appendChild(comp); ctx.stats.icons++ }
    catch (e) { ctx.notes.add(`Icon ${i.name} could not be read.`) }
  }
}

/* ---------- older zips: one tokens.json ---------- */
async function runLegacy(pack, ctx) {
  step = 'Older export';
  const t = pack.legacy, name = pack.name || 'Mambo Database';
  const col = await findOrCreateCollection(name, ctx), existing = (await figma.variables.getLocalVariablesAsync()).filter(v => v.variableCollectionId === col.id), mode = col.modes[0].modeId, entries = [];
  Object.entries(t.color || {}).forEach(([k, v]) => entries.push(['color/' + k, 'COLOR', Object.assign(hexToRgb(v.$value), { a: 1 })]));
  if (t.spacing && t.spacing.base) entries.push(['spacing/base', 'FLOAT', px(t.spacing.base.$value)]);
  Object.entries(t.radius || {}).forEach(([k, v]) => entries.push(['radius/' + k, 'FLOAT', px(v.$value)]));
  for (const [n, type, value] of entries) { let v = existing.find(x => x.name === n && x.resolvedType === type); if (v) ctx.stats.varsUpdated++; else { v = figma.variables.createVariable(n, col, type); ctx.stats.varsAdded++ } v.setValueForMode(mode, value) }
  const fx = await figma.getLocalEffectStylesAsync();
  for (const [k, v] of Object.entries(t.shadow || {})) { const sh = v.$value, st = fx.find(s => s.name === 'shadow/' + k) || figma.createEffectStyle(); st.name = 'shadow/' + k; st.effects = [{ type: 'DROP_SHADOW', color: sh.color && typeof sh.color === 'object' ? sh.color : { r: 0, g: 0, b: 0, a: 0.2 }, offset: { x: px(sh.offsetX), y: px(sh.offsetY) }, radius: px(sh.blur), spread: px(sh.spread), visible: true, blendMode: 'NORMAL' }]; ctx.stats.effectStyles++ }
  const tx = await figma.getLocalTextStylesAsync();
  for (const [k, v] of Object.entries(t.typography || {})) { const family = v.fontFamily && v.fontFamily.$value; if (!family) continue; for (const w of (v.fontWeight && v.fontWeight.$value) || [400]) { const f = await loadFont(family, w, ctx), sn = `${v.$description || pretty(k)}/${w}`, st = tx.find(s => s.name === sn) || figma.createTextStyle(); st.name = sn; st.fontName = f; st.fontSize = 16; ctx.stats.textStyles++ } }
  ctx.notes.add('This zip is from an older export, so text styles use size 16. Export again from Mambo Database for the full three-tier variables and the ten components.');
}

/* ---------- run ---------- */
async function run(msg) {
  step = 'Reading the zip';
  const pack = msg.pack, o = Object.assign({ variables: true, styles: true, components: true, icons: true, overview: true }, msg.options);
  const ctx = { stats: { varsAdded: 0, varsUpdated: 0, aliases: 0, unlinked: 0, textStyles: 0, effectStyles: 0, shadowUses: 0, sets: 0, variants: 0, previews: 0, icons: 0, binds: 0, replaced: 0, overview: 0 }, notes: new Set(), fonts: new Set(), missing: new Set(), reused: [], created: [], cols: {}, maps: {}, modes: {}, pages: {}, type: {}, textStyles: [], effectStyles: [], darkBlocked: false };
  const report = [];
  if (pack.legacy) {
    await runLegacy(pack, ctx);
    if (o.icons && (pack.icons || []).length) { ctx.pages.Icons = await pageNamed('Icons'); await buildIcons(pack, ctx) }
  } else {
    const d = pack.data;
    ctx.type = typeTable(d.styles);
    if (o.variables) await buildVariables(pack, ctx);
    await loadExisting(ctx);
    if (o.styles) await buildStyles(pack, ctx);
    if (o.components) {
      if (!ctx.maps.Component || !ctx.maps.Semantic) throw new Error('The components need the Semantic and Component variables. Tick Variables, or import the figma folder first.');
      ctx.pages.Components = await pageNamed('Components'); await buildComponents(pack, ctx);
    }
    if (o.icons && (pack.icons || []).length) { ctx.pages.Icons = await pageNamed('Icons'); await buildIcons(pack, ctx) }
    if (o.overview && d.semL) { ctx.pages.Overview = await pageNamed('Overview'); await buildOverview(pack, ctx) }
  }
  const s = ctx.stats;
  if (s.varsAdded + s.varsUpdated) report.push(`Variables: ${s.varsAdded} added, ${s.varsUpdated} updated${ctx.created.length ? '. Created ' + ctx.created.join(', ') : ''}${ctx.reused.length ? '. Reused ' + ctx.reused.join(', ') : ''}. ${s.aliases} alias links${s.unlinked ? ', ' + s.unlinked + ' without a target' : ''}.`);
  if (s.textStyles || s.effectStyles) report.push(`Styles: ${s.textStyles} text, ${s.effectStyles} shadow.`);
  if (s.sets) report.push(`Components: ${s.sets} component sets (${s.variants} variants) with ${s.binds} variable bindings, plus ${s.previews} theme preview frame${s.previews === 1 ? '' : 's'}${s.replaced ? '. Replaced the earlier generated section' : ''}.`);
  if (s.icons) report.push(`Icons: ${s.icons} components on the Icons page.`);
  if (s.overview) report.push('Color and theme overview on the Overview page.');
  const notes = [...ctx.notes, ...[...ctx.fonts].map(x => 'Font: ' + x + '. Install it and run the plugin again.')];
  if (ctx.missing.size) notes.push(`${ctx.missing.size} variables the components use were not found, so those layers use plain colors: ${[...ctx.missing].slice(0, 5).join(', ')}${ctx.missing.size > 5 ? '...' : ''}`);
  return { report, notes, stats: s, missing: [...ctx.missing], darkBlocked: ctx.darkBlocked };
}
/* text sizes for the component builders, read from the composite styles */
function typeTable(styles) {
  const out = {}, fallback = { label: [14, 500], body: [16, 400], 'body-small': [14, 400], caption: [12, 400], title: [20, 600], heading: [24, 700], display: [32, 700] };
  Object.keys(fallback).forEach(k => { out[k] = { family: 'Inter', size: fallback[k][0], weight: fallback[k][1] } });
  Object.entries((styles && styles.typography) || {}).forEach(([k, t]) => { const v = t.$value; out[k] = { family: v.fontFamily, size: px(v.fontSize && v.fontSize.value !== undefined ? v.fontSize.value : v.fontSize), weight: Number(v.fontWeight) || 400, lh: typeof v.lineHeight === 'number' ? { unit: 'PERCENT', value: Math.round(v.lineHeight * 10000) / 100 } : undefined } });
  return out;
}

figma.ui.onmessage = async msg => {
  if (msg.type === 'close') { figma.closePlugin(); return }
  if (msg.type !== 'import') return;
  try { const out = await run(msg); figma.ui.postMessage({ type: 'done', report: out.report, notes: out.notes, stats: out.stats }); figma.notify('Design system added') }
  catch (e) {
    console.error('[Mambo Importer]', step, e);
    figma.ui.postMessage({ type: 'error', step, message: `(${step}): ${String(e && e.message || e)}` });
  }
};
