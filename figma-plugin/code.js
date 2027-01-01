/* Mambo Database Importer: builds a design system exported from Mambo Database inside the open Figma file.
   It reads only what the interface sends it (the files from your zip). It makes no network requests.
   Written for documentAccess "dynamic-page": every lookup is async and Variable and VariableCollection objects are passed, never id strings. */
console.info('[plugin] Mambo Database Importer ready');
figma.showUI(__html__, { width: 380, height: 660, themeColors: true });

/* the current step, so an error tells you where it happened */
let step = 'Starting';
/* What the user named their system. Every label, frame name and description on the canvas uses it, never the tool's own name. */
let BRAND = 'Design System';
const brandOf = pack => String((pack && pack.name) || '').trim() || 'Design System';
const PD_KEY = 'dsPlugin', tagOf = n => n.getPluginData(PD_KEY) || n.getPluginData('mambo'); /* older runs used a different key, still read so re-runs clean up after them */
const tagNode = (n, v) => n.setPluginData(PD_KEY, v);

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
/* Which scopes Figma accepts for each variable type. BOOLEAN variables take no scopes at all. */
const VALID_SCOPES = {
  COLOR: ['ALL_SCOPES', 'ALL_FILLS', 'FRAME_FILL', 'SHAPE_FILL', 'TEXT_FILL', 'STROKE_COLOR', 'EFFECT_COLOR'],
  FLOAT: ['ALL_SCOPES', 'CORNER_RADIUS', 'WIDTH_HEIGHT', 'GAP', 'OPACITY', 'STROKE_FLOAT', 'EFFECT_FLOAT', 'FONT_SIZE', 'FONT_WEIGHT', 'LINE_HEIGHT', 'LETTER_SPACING', 'PARAGRAPH_SPACING', 'PARAGRAPH_INDENT', 'TEXT_CONTENT'],
  STRING: ['ALL_SCOPES', 'TEXT_CONTENT', 'FONT_FAMILY', 'FONT_STYLE'],
  BOOLEAN: []
};
/* Sets variable.scopes safely. Problems are collected in `issues`; nothing is logged here, so loops stay quiet. [] is deliberate and hides a variable from every picker. */
function applySafeScopes(variable, requested, issues) {
  const note = (reason, attempted) => issues.push({ name: variable.name, type: variable.resolvedType, attempted: JSON.stringify(attempted), reason });
  if (!Array.isArray(requested)) return;
  if (variable.resolvedType === 'BOOLEAN') { if (requested.length) note('BOOLEAN variables take no scopes, so none were set', requested); return }
  const valid = VALID_SCOPES[variable.resolvedType] || [];
  let list = [...new Set(requested)];
  const bad = list.filter(x => !valid.includes(x));
  if (bad.length) { note('not valid for ' + variable.resolvedType + ': ' + bad.join(', '), requested); list = list.filter(x => valid.includes(x)); if (!list.length) list = ['ALL_SCOPES'] }
  if (list.includes('ALL_SCOPES') && list.length > 1) list = ['ALL_SCOPES'];
  try { variable.scopes = list } catch (e) {
    note('Figma refused it: ' + String(e && e.message || e), list);
    try { variable.scopes = ['ALL_SCOPES'] } catch (e2) { /* leave Figma's default */ }
  }
}
function applyMeta(v, t, ctx) {
  applySafeScopes(v, t.ext['com.figma.scopes'], ctx.issues);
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
/* ---------- Breakpoint collection: Mobile, Tablet and Desktop modes for components that adapt to the frame they sit in ---------- */
/* Figma's plugin sandbox only has console.log, info, warn, error, assert and clear. Every diagnostic list goes through here:
   one header line plus one line per row, all prefixed [plugin] so a DevTools filter on [plugin] shows the whole breakdown. */
function logPluginIssues(title, rows, max) {
  const list = Array.isArray(rows) ? rows : [], cap = max || 25;
  const fmt = r => { try { return Object.keys(r || {}).map(k => k + '=' + (typeof r[k] === 'string' ? r[k] : JSON.stringify(r[k]))).join(' ').slice(0, 300) } catch (e) { return String(r).slice(0, 300) } };
  try {
    console.log('[plugin] ' + title);
    list.slice(0, cap).forEach((r, i) => console.log('[plugin]   ' + (i + 1) + '. ' + fmt(r)));
    if (list.length > cap) console.log('[plugin]   ... and ' + (list.length - cap) + ' more');
  } catch (e) { /* logging must never stop a run */ }
}
const DEFAULT_BREAKPOINTS = {
  modes: ['Mobile', 'Tablet', 'Desktop'], strings: { 'breakpoint/name': ['Mobile', 'Tablet', 'Desktop'] },
  floats: { 'breakpoint/width': { values: [390, 768, 1440], scope: 'WIDTH_HEIGHT' }, 'breakpoint/padding-x': { values: [16, 24, 32], scope: 'GAP' }, 'breakpoint/gap': { values: [12, 16, 24], scope: 'GAP' }, 'breakpoint/nav-height': { values: [56, 64, 72], scope: 'WIDTH_HEIGHT' } },
  booleans: { 'breakpoint/is-mobile': [true, false, false], 'breakpoint/is-tablet': [false, true, false], 'breakpoint/is-desktop': [false, false, true], 'breakpoint/show-mobile-nav': [true, false, false], 'breakpoint/show-desktop-nav': [false, true, true] }
};
const bpSpec = pack => (pack && pack.data && pack.data.manifest && pack.data.manifest.breakpoints) || DEFAULT_BREAKPOINTS;
async function buildBreakpoints(pack, ctx) {
  step = 'Variables: Breakpoint';
  const bp = bpSpec(pack), col = await findOrCreateCollection('Breakpoint', ctx), ids = {};
  bp.modes.forEach((name, i) => {
    let m = col.modes.find(x => x.name === name);
    if (!m && i === 0) { col.renameMode(col.modes[0].modeId, name); m = col.modes[0] }
    if (!m) { try { ids[name] = col.addMode(name) } catch (e) { ctx.bpBlocked = true; return } }
    else ids[name] = m.modeId;
  });
  if (ctx.bpBlocked) ctx.notes.add(`The Breakpoint collection could only get ${Object.keys(ids).length} of ${bp.modes.length} modes. This usually means your Figma plan allows fewer modes per collection. The modes that fit were filled in.`);
  const existing = new Map((await figma.variables.getLocalVariablesAsync()).filter(v => v.variableCollectionId === col.id).map(v => [v.name, v]));
  const map = new Map(), put = (name, type, scope, values) => {
    let v = existing.get(name);
    if (v && v.resolvedType !== type) { v.remove(); v = null }
    if (v) ctx.stats.varsUpdated++; else { v = figma.variables.createVariable(name, col, type); ctx.stats.varsAdded++ }
    if (scope) applySafeScopes(v, [scope], ctx.issues); else if (type === 'STRING') applySafeScopes(v, ['TEXT_CONTENT'], ctx.issues);
    v.setVariableCodeSyntax('WEB', 'var(--' + name.replace(/\//g, '-') + ')');
    bp.modes.forEach((m, i) => { if (ids[m] && values[i] !== undefined) v.setValueForMode(ids[m], values[i]) });
    map.set(name, v);
  };
  for (const [n, vals] of Object.entries(bp.strings)) put(n, 'STRING', null, vals);
  for (const [n, d] of Object.entries(bp.floats)) put(n, 'FLOAT', d.scope, d.values);
  for (const [n, vals] of Object.entries(bp.booleans)) put(n, 'BOOLEAN', null, vals); /* BOOLEAN variables never get scopes */
  ctx.cols.Breakpoint = col; ctx.modes.Breakpoint = ids; ctx.maps.Breakpoint = map; ctx.stats.bpVars = map.size; ctx.stats.bpModes = Object.keys(ids).length;
}
async function loadBreakpoint(ctx) {
  if (ctx.maps.Breakpoint) return;
  const col = (await figma.variables.getLocalVariableCollectionsAsync()).find(c => c.name === 'Breakpoint'); if (!col) return;
  const all = await figma.variables.getLocalVariablesAsync();
  ctx.cols.Breakpoint = col; ctx.modes.Breakpoint = Object.fromEntries(col.modes.map(m => [m.name, m.modeId])); ctx.maps.Breakpoint = new Map(all.filter(v => v.variableCollectionId === col.id).map(v => [v.name, v]));
}
const bpVar = (ctx, name) => (ctx.maps.Breakpoint && ctx.maps.Breakpoint.get(name)) || null;
/* binds only when the Breakpoint variable exists, so a run without it stays quiet */
function bpNum(ctx, n, field, name, fallback) { if (field === 'width') rz(n, fallback, n.height); else if (field === 'height') rz(n, n.width, fallback); else n[field] = fallback; const v = bpVar(ctx, name); if (v) { n.setBoundVariable(field, v); ctx.stats.binds++; ctx.stats.bpBinds = (ctx.stats.bpBinds || 0) + 1 } }
function bpVisible(ctx, n, name, fallback) { n.visible = fallback; const v = bpVar(ctx, name); if (v) { n.setBoundVariable('visible', v); ctx.stats.binds++; ctx.stats.bpBinds = (ctx.stats.bpBinds || 0) + 1 } }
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

/* ---------- Motion: local custom animation styles (Figma Beta Motion API) ---------- */
const KIND_MATCH = { fade: /fade|opacity|dissolve/i, slide: /move|slide|translate|position/i, scale: /scale|zoom|grow|size/i };
const motionApiReady = () => typeof figma.createCustomAnimationStyle === 'function' && typeof figma.getLocalCustomAnimationStylesAsync === 'function' && !!figma.motion && typeof figma.motion.figmaAnimationStyles === 'function';
function pickDef(defs, kind) { const re = KIND_MATCH[kind]; return defs.find(d => (kind === 'fade' && String(d.styleId || '').toLowerCase() === 'opacity') || re.test(String(d.styleId || '')) || re.test(String(d.name || ''))) || null }
function styleDescription(sp) {
  const b = sp.bezier;
  return `${BRAND} motion. Token ${sp.token}. Duration ${sp.durationMs}ms (${sp.durationMs / 1000}s). Easing ${sp.easing} cubic-bezier(${b.join(', ')})${sp.spring ? `. Spring ${sp.spring.preset}: mass ${sp.spring.mass}, stiffness ${sp.spring.stiffness}, damping ${sp.spring.damping}` : ''}. Reduced motion: ${sp.reduced.strategy}, ${sp.reduced.durationMs}ms, no movement.`;
}
function entryProps(def, sp) {
  const adv = def.props || {}, props = {}, types = adv.easing && Array.isArray(adv.easing.types) ? adv.easing.types : null;
  if ('duration' in adv) props.duration = Math.max(0, Math.round(sp.durationMs)) / 1000;
  if ('easing' in adv) {
    const b = sp.bezier, bez = { type: 'CUSTOM_CUBIC_BEZIER', easingFunctionCubicBezier: { x1: b[0], y1: b[1], x2: b[2], y2: b[3] } };
    let ease = null;
    if (sp.spring && typeof figma.motion.physicalSpringToNormalized === 'function' && (!types || types.includes('CUSTOM_SPRING'))) {
      try { const n = figma.motion.physicalSpringToNormalized({ mass: sp.spring.mass, stiffness: sp.spring.stiffness, damping: sp.spring.damping }); if (typeof n === 'number' && isFinite(n)) ease = { type: 'CUSTOM_SPRING', easingFunctionSpring: { bounce: Math.min(1, Math.max(0, n)) } } } catch (e) { ease = null }
    }
    if (!ease && (!types || types.includes('CUSTOM_CUBIC_BEZIER'))) ease = bez;
    if (ease) props.easing = ease;
  }
  return props;
}
async function buildAnimationStyles(pack, ctx) {
  step = 'Styles: Animation';
  const list = (((pack.data || {}).manifest || {}).motion || {}).animationStyles;
  if (!Array.isArray(list) || !list.length) return;
  if (!motionApiReady()) { ctx.notes.add('Animation styles were skipped because this Figma version does not offer the Motion API yet. Everything else was imported.'); return }
  const skipped = []; let defs = [];
  try { defs = await figma.motion.figmaAnimationStyles(); if (!Array.isArray(defs)) defs = [] } catch (e) { defs = [] }
  if (!defs.length || !Object.keys(KIND_MATCH).some(k => pickDef(defs, k))) {
    console.log('[plugin] No usable first-party animation definitions. Found: ' + (defs.map(d => (d && (d.styleId || d.name))).join(', ') || 'none'));
    ctx.notes.add('Animation styles were skipped because Figma listed no fade, move or scale animation definitions. The names Figma reported are in the console under [plugin].');
    return;
  }
  const existing = new Map((await figma.getLocalCustomAnimationStylesAsync()).map(x => [x.name, x])); ctx.animStyles = existing;
  for (const sp of list) {
    const jobs = sp.kinds.map(k => { const def = pickDef(defs, k); if (!def) return null; const props = entryProps(def, sp); return 'duration' in props ? { def, props } : null }).filter(Boolean);
    if (!jobs.length) { skipped.push({ style: sp.name, reason: 'no matching definition or no duration prop' }); continue }
    let st = existing.get(sp.name), created = false;
    try {
      if (st) { for (const e of st.animationEntries.slice()) st.removeAnimationEntry(e.id) } else { st = figma.createCustomAnimationStyle(); created = true; st.name = sp.name; existing.set(sp.name, st) }
      for (const j of jobs) await st.addAnimationEntryAsync(j.def.styleId, j.props);
      st.description = styleDescription(sp);
      ctx.stats.animStyles = (ctx.stats.animStyles || 0) + 1;
    } catch (e) {
      skipped.push({ style: sp.name, reason: String(e && e.message || e).slice(0, 160) });
      if (created && st) { try { if (!st.animationEntries.length) { st.remove(); existing.delete(sp.name) } } catch (e2) { /* nothing more to clean */ } }
    }
  }
  if (skipped.length) {
    logPluginIssues(skipped.length + ' animation style(s) skipped:', skipped);
    ctx.notes.add(`${skipped.length} animation style${skipped.length === 1 ? ' was' : 's were'} skipped (${skipped[0].style}: ${skipped[0].reason}). Details are in the Figma console under [plugin].`);
  }
}

/* ---------- node binding helpers ---------- */
const need = (ctx, name) => { if (ctx.legacy) return null; const v = getVar(ctx, name); if (!v) ctx.missing.add(name); return v };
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
  if (field === 'width') rz(n, fallback, n.height); else if (field === 'height') rz(n, n.width, fallback); else n[field] = fallback;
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
  rz(n, w, Math.max(n.height, 1));
  if (n.layoutMode === 'VERTICAL') { n.primaryAxisSizingMode = 'AUTO'; n.counterAxisSizingMode = 'FIXED' } else { n.primaryAxisSizingMode = 'FIXED'; n.counterAxisSizingMode = 'AUTO' }
}
async function shadowOn(ctx, n, key) { const st = ctx.effectStyles.find(s => s.name === 'shadow/' + key); if (st) { await n.setEffectStyleIdAsync(st.id); ctx.stats.shadowUses++ } else ctx.notes.add('Shadow style shadow/' + key + ' is missing, so a component has no shadow. Import Styles too.') }
async function svgIcon(ctx, d, colorName, size, name) {
  const g = figma.createNodeFromSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 16 16" fill="none"><path d="${d}" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`);
  g.name = name; g.findAll(x => x.type === 'VECTOR').forEach(v => stroke(ctx, v, colorName, null, 2)); return g;
}

/* ---------- component icons: real icons when the file has them, "Icon Needed" placeholders when it does not ---------- */
const iconKey = n => String(n || '').toLowerCase().replace(/^(icon|ic)[-_ ]+/, '').replace(/[^a-z0-9]/g, '');
/* used only when an older zip has no iconRequirements in the manifest */
const DEFAULT_SLOTS = {
  Navbar: [{ slot: 'menu', size: 24, aliases: ['menu', 'bars', 'hamburger', 'align-justify'] }, { slot: 'close', size: 24, aliases: ['x', 'close', 'times'] }],
  Select: [{ slot: 'chevron-down', size: 16, aliases: ['chevron-down', 'caret-down', 'angle-down'] }],
  Checkbox: [{ slot: 'check', size: 16, aliases: ['check', 'checkmark'] }],
  Dialog: [{ slot: 'close', size: 20, aliases: ['x', 'close'] }],
  Alert: [{ slot: 'info', size: 20, aliases: ['info', 'alert-circle', 'information'] }, { slot: 'alert', size: 20, aliases: ['alert', 'alert-triangle', 'warning'] }]
};
function iconSlot(pack, component, slot) {
  const req = pack && pack.data && pack.data.manifest && pack.data.manifest.iconRequirements, entry = Array.isArray(req) ? req.find(r => r.component === component) : null;
  return ((entry && entry.slots) || []).find(x => x.slot === slot) || (DEFAULT_SLOTS[component] || []).find(x => x.slot === slot) || null;
}
function iconLabel(name, sets) {
  const set = (sets || []).slice().sort((a, b) => b.length - a.length).find(x => name.startsWith(x + '-'));
  return set ? name.slice(set.length + 1) : (name.includes('-') ? name.slice(name.indexOf('-') + 1) : name);
}
async function loadIconMap(pack, ctx) {
  ctx.iconMap = new Map();
  const page = ctx.pages.Icons; if (!page) return;
  await page.loadAsync();
  const sets = (pack.data && pack.data.manifest && pack.data.manifest.iconSets) || [];
  page.findAll(n => n.type === 'COMPONENT' && n.name.startsWith('icons/')).forEach(c => { const k = iconKey(iconLabel(c.name.slice(6), sets)); if (!ctx.iconMap.has(k)) ctx.iconMap.set(k, c) });
}
async function iconsRoot(ctx) {
  const page = ctx.pages.Icons;
  let r = ctx.iconsRootNode || page.children.find(n => tagOf(n) === 'icons');
  if (!r) {
    r = figma.createFrame(); r.name = BRAND + ' Icons'; tagNode(r, 'icons'); auto(r, 'VERTICAL', { cross: 'MIN' }); r.clipsContent = false; r.itemSpacing = 64;
    ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom'].forEach(f => { r[f] = 64 }); fill(ctx, r, 'color/surface/canvas', { r: 1, g: 1, b: 1 }); modeOn(ctx, r, 'Light'); page.appendChild(r); setWidth(r, 1200);
  }
  ctx.iconsRootNode = r; return r;
}
async function placeholderGrid(ctx) {
  if (ctx.placeholderGrid) return ctx.placeholderGrid;
  const root = await iconsRoot(ctx), old = root.children.find(n => n.name === 'icons-placeholders'); if (old) old.remove();
  const sec = await section(ctx, root, 'icons-placeholders', 'Placeholders', 'Required icons that are not in this file yet. Add them in the design system builder and import again, or swap each instance.');
  ctx.placeholderGrid = wrapRow(ctx, sec, 'placeholder-grid', 16); return ctx.placeholderGrid;
}
async function placeholderFor(ctx, slotSpec, cache) {
  const size = slotSpec.size, key = slotSpec.slot + '@' + size;
  if (cache.has(key)) return cache.get(key);
  const clash = [...cache.keys()].some(k => k.startsWith(slotSpec.slot + '@')), grid = await placeholderGrid(ctx);
  const tile = box(ctx, grid, 'placeholder-tile', 'VERTICAL', 8, 12); tile.counterAxisAlignItems = 'CENTER';
  const c = figma.createComponent(); c.name = 'Icon Needed / ' + slotSpec.slot + (clash ? ' ' + size : ''); rz(c, size, size); c.clipsContent = true; c.fills = [];
  fill(ctx, c, 'color/surface/surface-sunken', { r: 0.93, g: 0.93, b: 0.93 }); stroke(ctx, c, 'color/border/strong', 'border-width/1', 1); c.strokeAlign = 'INSIDE'; c.dashPattern = [3, 2]; radius(ctx, c, 'radius/sm', 2);
  const label = await textNode(ctx, 'Icon Needed', 'caption', 'color/text/primary', 'label'); c.appendChild(label);
  label.fontSize = Math.max(4, Math.floor(size / 4)); label.textAlignHorizontal = 'CENTER'; label.textAlignVertical = 'CENTER'; label.textAutoResize = 'NONE'; rz(label, size - 2, size - 2); label.x = 1; label.y = 1;
  c.description = `Missing required icon '${slotSpec.slot}' (${size}px). Add an icon to your design system and re-import, or swap this instance.`;
  tile.appendChild(c); await put(ctx, tile, `${slotSpec.slot} ${size}px`, 'caption', 'color/text/secondary', 'placeholder-name');
  cache.set(key, c); return c;
}
function tintIcon(ctx, node, colorName) {
  node.findAll(x => x.type === 'VECTOR' || x.type === 'BOOLEAN_OPERATION').forEach(v => {
    if (v.fills && v.fills.length) fill(ctx, v, colorName);
    if (v.strokes && v.strokes.length) stroke(ctx, v, colorName, null, v.strokeWeight || 1);
  });
}
/* Real icon by slot name first, then by alias. Otherwise one reusable placeholder per slot and size. Always the exact slot size. */
async function resolveComponentIcon(ctx, slotSpec, iconMap, placeholderCache) {
  const size = slotSpec.size;
  let main = null;
  for (const name of [slotSpec.slot].concat(slotSpec.aliases || [])) { main = (iconMap && iconMap.get(iconKey(name))) || null; if (main) break }
  const missing = !main;
  if (missing) {
    main = await placeholderFor(ctx, slotSpec, placeholderCache);
    const k = slotSpec.slot + '@' + size; if (!ctx.iconNeeded.has(k)) ctx.iconNeeded.set(k, { slot: slotSpec.slot, size, used: new Set() });
    ctx.iconNeeded.get(k).used.add(slotSpec.component || '');
  }
  const node = main.createInstance(); node.resize(size, size); safeLockAspectRatio(node);
  if (!missing && slotSpec.color) tintIcon(ctx, node, slotSpec.color);
  return { node, main, missing };
}
async function placeIcon(ctx, parent, component, slot, color, name) {
  const spec = iconSlot(ctx.pack, component, slot); if (!spec) return null;
  const r = await resolveComponentIcon(ctx, Object.assign({}, spec, { color, component }), ctx.iconMap, ctx.placeholders);
  r.node.name = name || 'icon'; parent.appendChild(r.node); ctx.iconSlots.push({ set: component, slot, node: r.node, main: r.main }); return r.node;
}

/* ---------- the ten component sets ---------- */
const DEFAULT_SETS = {
  Button: { Variant: ['Primary', 'Secondary', 'Ghost', 'Destructive'], State: ['Default', 'Hover', 'Active', 'Focus', 'Disabled'] },
  Input: { State: ['Default', 'Focus', 'Error', 'Disabled'] },
  Select: { State: ['Closed', 'Focus', 'Open', 'Disabled'] },
  Checkbox: { Checked: ['False', 'True'], State: ['Default', 'Focus', 'Disabled'] },
  Card: { Variant: ['Default', 'Interactive'] },
  Badge: { Variant: ['Neutral', 'Success', 'Warning', 'Danger', 'Info'] },
  Alert: { Variant: ['Success', 'Warning', 'Danger', 'Info'] },
  Dialog: { Variant: ['Default', 'Destructive'] },
  Tabs: { State: ['Default', 'Selected', 'Hover', 'Focus'] },
  Navbar: { Variant: ['Desktop', 'Mobile', 'Responsive'], State: ['Closed', 'Open'] },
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
    await placeIcon(ctx, trig, 'Select', 'chevron-down', dis ? 'color/text/disabled' : 'select/text', 'chevron');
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
    if (on) await placeIcon(ctx, box, 'Checkbox', 'check', 'checkbox/check', 'check');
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
    await placeIcon(ctx, c, 'Alert', v === 'warning' || v === 'danger' ? 'alert' : 'info', `alert/${v}/icon`, 'icon');
    const content = frame(ctx, 'content', 'VERTICAL', { cross: 'MIN' }); c.appendChild(content); fillW(content); num(ctx, content, 'itemSpacing', 'space/1', 4);
    for (const [chars, key, name] of [[cap(v) + ' title', 'label', 'title'], ['A short message that explains what happened.', 'body-small', 'message']]) { const t = await textNode(ctx, chars, key, `alert/${v}/text`, name); content.appendChild(t); stretch(t) }
  },
  async Dialog(ctx, c, p) {
    const destructive = lc(p.Variant) === 'destructive'; auto(c, 'VERTICAL', { cross: 'MIN' }); setWidth(c, 400);
    ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom'].forEach(f => num(ctx, c, f, 'dialog/padding', 24)); num(ctx, c, 'itemSpacing', 'space/4', 16); radius(ctx, c, 'dialog/radius', 16);
    fill(ctx, c, 'dialog/bg'); stroke(ctx, c, 'dialog/border', 'border-width/1', 1); await shadowOn(ctx, c, 'xl');
    const header = frame(ctx, 'header', 'HORIZONTAL', { cross: 'CENTER' }); c.appendChild(header); fillW(header);
    const ttl = await textNode(ctx, destructive ? 'Delete this item?' : 'Dialog title', 'title', 'dialog/text', 'title'); header.appendChild(ttl); fillW(ttl); await placeIcon(ctx, header, 'Dialog', 'close', 'dialog/text', 'close');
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
    const v = lc(p.Variant), resp = v === 'responsive', mobile = v === 'mobile', open = (mobile || resp) && lc(p.State) === 'open';
    auto(c, 'VERTICAL', { cross: 'MIN' }); setWidth(c, mobile ? 360 : 960); fill(ctx, c, 'navbar/bg'); stroke(ctx, c, 'navbar/border', 'border-width/1', 1);
    const bar = frame(ctx, 'bar', 'HORIZONTAL', { main: 'SPACE_BETWEEN', cross: 'CENTER' }); c.appendChild(bar); fillW(bar);
    const padX = (n, f) => resp ? bpNum(ctx, n, f, 'breakpoint/padding-x', 24) : num(ctx, n, f, 'navbar/padding-x', 24);
    padX(bar, 'paddingLeft'); padX(bar, 'paddingRight');
    if (resp) { bpNum(ctx, bar, 'minHeight', 'breakpoint/nav-height', 64); bpNum(ctx, bar, 'itemSpacing', 'breakpoint/gap', 16) } else { num(ctx, bar, 'minHeight', 'navbar/height', 64); num(ctx, bar, 'itemSpacing', 'space/4', 16) }
    const desk = async parent => {
      parent.appendChild(await textNode(ctx, 'Brand', 'title', 'navbar/text', 'brand'));
      const links = frame(ctx, 'nav-links', 'HORIZONTAL', { cross: 'CENTER' }); parent.appendChild(links); num(ctx, links, 'itemSpacing', 'space/6', 24); links.visible = !mobile;
      for (const l of ['Home', 'Products', 'Pricing']) links.appendChild(await textNode(ctx, l, 'label', 'navbar/link', 'link'));
      const actions = frame(ctx, 'actions', 'HORIZONTAL', { cross: 'CENTER' }); parent.appendChild(actions);
      if (!mobile) { const b = ctx.instance('Button', 'Variant=Primary, State=Default'); if (b) { const l = b.findOne(x => x.type === 'TEXT' && x.name === 'label'); if (l) l.characters = 'Sign in'; actions.appendChild(b) } }
      return actions;
    };
    const mob = async parent => {
      parent.appendChild(await textNode(ctx, 'Brand', 'title', 'navbar/text', 'brand'));
      const actions = frame(ctx, 'actions', 'HORIZONTAL', { cross: 'CENTER' }); parent.appendChild(actions);
      await placeIcon(ctx, actions, 'Navbar', open ? 'close' : 'menu', 'navbar/text', open ? 'close icon' : 'menu icon');
    };
    if (resp) {
      /* both rows live in the component. The Breakpoint mode decides which one shows. */
      const dRow = frame(ctx, 'desktop-nav', 'HORIZONTAL', { main: 'SPACE_BETWEEN', cross: 'CENTER' }); bar.appendChild(dRow); fillW(dRow); bpNum(ctx, dRow, 'itemSpacing', 'breakpoint/gap', 16); await desk(dRow); bpVisible(ctx, dRow, 'breakpoint/show-desktop-nav', true);
      const mRow = frame(ctx, 'mobile-nav', 'HORIZONTAL', { main: 'SPACE_BETWEEN', cross: 'CENTER' }); bar.appendChild(mRow); fillW(mRow); bpNum(ctx, mRow, 'itemSpacing', 'breakpoint/gap', 16); await mob(mRow); bpVisible(ctx, mRow, 'breakpoint/show-mobile-nav', false);
    } else if (mobile) await mob(bar);
    else await desk(bar);
    if (open) {
      const menu = frame(ctx, 'mobile-menu', 'VERTICAL', { cross: 'MIN' }); c.appendChild(menu); fillW(menu);
      padX(menu, 'paddingLeft'); padX(menu, 'paddingRight'); num(ctx, menu, 'paddingTop', 'space/4', 16); num(ctx, menu, 'paddingBottom', 'space/4', 16); num(ctx, menu, 'itemSpacing', 'space/3', 12);
      for (const l of ['Home', 'Products', 'Pricing']) { const t = await textNode(ctx, l, 'label', 'navbar/link', 'link'); menu.appendChild(t); stretch(t) }
      const cta = ctx.instance('Button', 'Variant=Primary, State=Default'); if (cta) { const l = cta.findOne(x => x.type === 'TEXT' && x.name === 'label'); if (l) l.characters = 'Sign in'; menu.appendChild(cta) }
      if (resp) bpVisible(ctx, menu, 'breakpoint/show-mobile-nav', true);
    }
  },
};
const ORDER = ['Button', 'Input', 'Select', 'Checkbox', 'Card', 'Badge', 'Alert', 'Dialog', 'Tabs', 'Navbar'];
const TOKEN_PREFIX = { Button: 'button', Input: 'input', Select: 'select', Checkbox: 'checkbox', Card: 'card', Badge: 'badge', Alert: 'alert', Dialog: 'dialog', Tabs: 'tabs', Navbar: 'navbar' };

/* the old proportions flag is deprecated; lock the ratio after the size is final */
function safeLockAspectRatio(node) { if ('lockAspectRatio' in node && node.width > 0 && node.height > 0) node.lockAspectRatio() }
function safeUnlockAspectRatio(node) { if ('unlockAspectRatio' in node) node.unlockAspectRatio() }
const rz = (n, w, h) => n.resize(Math.max(0.01, isFinite(w) ? w : 0.01), Math.max(0.01, isFinite(h) ? h : 0.01));

/* ---------- pages ---------- */
const PAGE_ORDER = ['Design System', 'Overview', 'Icons', 'Components'];
const VARIANT_NAME = /^[^=,]+=[^,]+(, [^=,]+=[^,]+)*$/;
async function setupPages(ctx) {
  step = 'Pages';
  const root = figma.root, named = n => root.children.find(p => p.type === 'PAGE' && p.name === n), first = root.children[0];
  /* a blank default Page 1 becomes the Design System page instead of staying behind empty */
  if (!named('Design System') && first && first.name === 'Page 1') { await first.loadAsync(); if (first.children.length === 0) { first.name = 'Design System'; ctx.stats.renamedPage = 1 } }
  for (const n of PAGE_ORDER) if (!named(n)) { const p = figma.createPage(); p.name = n }
  PAGE_ORDER.forEach((n, i) => root.insertChild(i, named(n)));
  for (const n of PAGE_ORDER) { const p = named(n); await p.loadAsync(); ctx.pages[n] = p }
}
/* removes the earlier generated section, and loose variant components left behind by an interrupted run */
function sweepPage(page, tag, ctx, orphans) {
  page.children.slice().forEach(n => {
    const tagged = tagOf(n) === tag, orphan = orphans && n.type === 'COMPONENT' && VARIANT_NAME.test(n.name);
    if (tagged || orphan) { n.remove(); ctx.stats.replaced++; if (orphan && !tagged) ctx.stats.orphans++ }
  });
}
async function pageRoot(ctx, page, tag, name, width) {
  await figma.setCurrentPageAsync(page); sweepPage(page, tag, ctx, tag === 'components');
  const r = figma.createFrame(); r.name = name; tagNode(r, tag); auto(r, 'VERTICAL', { cross: 'MIN' }); r.clipsContent = false;
  r.itemSpacing = 64; ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom'].forEach(f => { r[f] = 64 });
  fill(ctx, r, 'color/surface/canvas', { r: 1, g: 1, b: 1 }); modeOn(ctx, r, 'Light'); page.appendChild(r); setWidth(r, width || 1440); return r;
}
/* Light or Dark on a frame, only when that mode really exists in the file */
function modeOn(ctx, n, mode) {
  const col = ctx.cols.Semantic, id = ctx.modes.Semantic && ctx.modes.Semantic[mode];
  if (col && id) { n.setExplicitVariableModeForCollection(col, id); const cc = ctx.cols.Component; if (cc && ctx.modes.Component && ctx.modes.Component[mode]) n.setExplicitVariableModeForCollection(cc, ctx.modes.Component[mode]); return true }
  return false;
}
const BOX = { paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0 };
function pad(n, v) { Object.keys(BOX).forEach(k => { n[k] = v }) }
function box(ctx, parent, name, dir, gap, p) { const f = frame(ctx, name, dir, { cross: 'MIN' }); parent.appendChild(f); f.itemSpacing = gap === undefined ? 16 : gap; if (p) pad(f, p); return f }
function card(ctx, parent, name, dir, gap, p) { const f = box(ctx, parent, name, dir, gap, p === undefined ? 24 : p); fill(ctx, f, 'color/surface/surface', { r: 0.97, g: 0.97, b: 0.97 }); stroke(ctx, f, 'color/border/subtle', 'border-width/1', 1); radius(ctx, f, 'radius/lg', 12); return f }
async function put(ctx, parent, chars, key, color, name, wide) { const t = await textNode(ctx, chars, key, color, name); parent.appendChild(t); if (wide) stretch(t); return t }
async function section(ctx, parent, name, title, blurb) { const s = box(ctx, parent, name, 'VERTICAL', 24); fillW(s); await put(ctx, s, title, 'heading', 'color/text/primary', 'title', true); if (blurb) await put(ctx, s, blurb, 'body-small', 'color/text/secondary', 'description', true); return s }
function wrapRow(ctx, parent, name, gap) { const f = frame(ctx, name, 'HORIZONTAL', { cross: 'MIN' }); parent.appendChild(f); f.layoutWrap = 'WRAP'; f.itemSpacing = gap || 16; f.counterAxisSpacing = gap || 16; fillW(f); return f }
const cssName = n => '--' + String(n).replace(/\//g, '-');
const hexOf = t => String((t && t.value && t.value.hex) || '').toUpperCase();
const pct = v => Math.round(v * 100) + '%';

/* ---------- motion: one reader for the spec section and the prototype wiring ---------- */
const SMART_CHECKLIST = [
  'Name variants Property=Value, for example State=Default, State=Hover, State=Active.',
  'Keep layer names identical in every variant. Smart Animate matches layers by name.',
  'Keep the same layer order and nesting in every variant.',
  'Keep the layer type the same. A frame in one variant must not be a group in another.',
  'Change only position, size, opacity, fills, strokes and effects between variants.',
  'Use the Overview durations and curves. Do not type new numbers into the prototype panel.',
  'Add a reduced motion flow that dissolves or cuts, as the policy above describes.'
];
const DEFAULT_BEZIER = [0.2, 0, 0, 1];
function motionSpec(pack) {
  const d = (pack && pack.data) || {}, m = (d.manifest && d.manifest.motion) || {}, prim = d.prim || {}, styles = d.styles || {};
  let durations = m.durationsMs ? Object.keys(m.durationsMs).map(n => ({ name: n, ms: Number(m.durationsMs[n]) || 0 })) : Object.keys(prim.duration || {}).map(n => ({ name: n, ms: Math.round(Number(prim.duration[n].$value.value) * 1000) || 0 }));
  const curves = Object.assign({}, m.easings || {});
  Object.entries(styles.easing || {}).forEach(([n, t]) => { if (!curves[n] && t && Array.isArray(t.$value)) curves[n] = t.$value });
  const msOf = n => (durations.find(x => x.name === n) || { ms: 0 }).ms;
  const roles = Object.entries(m.roles || {}).map(([role, r]) => ({ role, duration: r.duration, ms: msOf(r.duration), easing: r.easing, curve: curves[r.easing] || DEFAULT_BEZIER, limit: (m.limitsMs && m.limitsMs[role]) || 0 }));
  const rm = m.reducedMotion || null;
  const reducedText = rm ? `Always honor prefers-reduced-motion. Strategy: ${rm.strategy}, ${rm.durationMs}ms. In Figma there is no reduced motion switch, so keep a second prototype flow that dissolves or cuts and give it to anyone who needs it.` : 'Always honor prefers-reduced-motion. In Figma there is no reduced motion switch, so keep a second prototype flow that dissolves or cuts.';
  return { durations, curves, roles, springs: Array.isArray(m.springs) ? m.springs : [], reducedText, feel: m.feel || '' };
}
/* ---------- prototype wiring: every interactive set, timed by the motion presets the design system chose ---------- */
function parseVariant(name) { const o = {}; String(name).split(', ').forEach(x => { const i = x.indexOf('='); if (i > 0) o[x.slice(0, i)] = x.slice(i + 1) }); return o }
const BOOL_PAIRS = [['False', 'True'], ['Off', 'On'], ['Unchecked', 'Checked']], OPEN_PAIRS = [['Closed', 'Open'], ['Collapsed', 'Expanded']];
/* timing for one component: its preset from the manifest, else its role, else the interactive role. Seconds, never ms. */
function timingFor(pack, ms, component, phase) {
  const man = (pack.data && pack.data.manifest) || {}, entry = (man.motionMap || {})[component] || {}, presets = (man.motion && man.motion.presets) || [];
  const p = entry.preset && presets.find(x => x.id === entry.preset);
  const role = ms.roles.find(r => r.role === (entry.role || 'interactive')) || ms.roles.find(r => r.role === 'interactive') || { ms: 150, curve: DEFAULT_BEZIER };
  const dur = p ? p.durationMs : role.ms, bez = p ? (phase === 'exit' && p.exitBezier ? p.exitBezier : p.bezier) : role.curve;
  return { seconds: Math.max(0, Math.round(dur)) / 1000, bezier: bez, preset: p ? p.id : (entry.role || 'interactive'), ms: Math.round(dur) };
}
const changeTo = (dest, t) => ({ type: 'NODE', destinationId: dest.id, navigation: 'CHANGE_TO', transition: { type: 'SMART_ANIMATE', easing: { type: 'CUSTOM_CUBIC_BEZIER', easingFunctionCubicBezier: { x1: t.bezier[0], y1: t.bezier[1], x2: t.bezier[2], y2: t.bezier[3] } }, duration: t.seconds }, preserveScrollPosition: false });
const trig = type => /^MOUSE_/.test(type) ? { type, delay: 0 } : { type };
async function wirePrototype(pack, ctx) {
  step = 'Prototype: Smart Animate wiring';
  const ms = motionSpec(pack), skipped = [], plan = new Map(), notes = []; ctx.preview = [];
  let sets = 0;
  const add = (node, type, dest, t) => { if (!plan.has(node)) plan.set(node, { node, list: [] }); plan.get(node).list.push({ trigger: trig(type), actions: [changeTo(dest, t)] }) };
  for (const [setName, set] of Object.entries(ctx.sets || {})) {
    const idx = new Map(set.children.map(ch => [ch.name, ch])), order = Object.keys(parseVariant((set.children[0] || {}).name || ''));
    const nameOf = pr => order.map(k => `${k}=${pr[k]}`).join(', '), get = pr => idx.get(nameOf(pr)) || null, parsed = set.children.map(ch => ({ ch, pr: parseVariant(ch.name) }));
    const before = plan.size;
    const hov = timingFor(pack, ms, setName, 'enter'), out = timingFor(pack, ms, setName, 'exit'), wired = [];
    /* hover and press states */
    parsed.filter(x => x.pr.State === 'Default').forEach(({ ch, pr }) => {
      const hover = get(Object.assign({}, pr, { State: 'Hover' })), active = get(Object.assign({}, pr, { State: 'Active' })), selected = get(Object.assign({}, pr, { State: 'Selected' }));
      if (!hover) return;
      add(ch, 'MOUSE_ENTER', hover, hov); add(hover, 'MOUSE_LEAVE', ch, out);
      if (active) { add(hover, 'MOUSE_DOWN', active, hov); add(active, 'MOUSE_UP', hover, hov); add(active, 'MOUSE_LEAVE', ch, out) }
      if (selected) { add(ch, 'ON_CLICK', selected, hov); add(hover, 'ON_CLICK', selected, hov) }
      wired.push(ch.name);
    });
    /* on and off controls: any property with a False and True style pair */
    for (const key of order) {
      const pair = BOOL_PAIRS.find(([a, b]) => parsed.some(x => x.pr[key] === a) && parsed.some(x => x.pr[key] === b)); if (!pair) continue;
      parsed.filter(x => x.pr[key] === pair[0] && x.pr.State !== 'Disabled').forEach(({ ch, pr }) => {
        const on = get(Object.assign({}, pr, { [key]: pair[1] })); if (!on) return;
        add(ch, 'ON_CLICK', on, hov); add(on, 'ON_CLICK', ch, out); wired.push(ch.name);
      });
    }
    /* open and closed states: the trigger opens, the trigger or an option closes */
    const openKey = order.find(k => OPEN_PAIRS.some(([a, b]) => parsed.some(x => x.pr[k] === a) && parsed.some(x => x.pr[k] === b)));
    if (openKey) {
      const [shut, open] = OPEN_PAIRS.find(([a, b]) => parsed.some(x => x.pr[openKey] === a) && parsed.some(x => x.pr[openKey] === b));
      const triggerOf = (ch, isOpen) => setName === 'Navbar' ? ch.findOne(x => x.name === (isOpen ? 'close icon' : 'menu icon')) : (ch.findOne(x => x.name === 'trigger') || ch);
      parsed.filter(x => x.pr[openKey] === shut && x.pr.State !== 'Disabled' && x.pr.State !== 'Focus' && (setName !== 'Navbar' || x.pr.Variant === 'Mobile' || x.pr.Variant === 'Responsive')).forEach(({ ch, pr }) => {
        const o = get(Object.assign({}, pr, { [openKey]: open })); if (!o) return;
        const a = triggerOf(ch, false), b = triggerOf(o, true); if (!a || !b) { skipped.push({ set: setName, variant: ch.name, reason: 'trigger layer not found' }); return }
        add(a, 'ON_CLICK', o, hov); add(b, 'ON_CLICK', ch, out);
        o.findAll(x => x.name === 'option').forEach(op => add(op, 'ON_CLICK', ch, out));
        wired.push(ch.name);
      });
    }
    if (wired.length) { sets++; notes.push(`${setName}: ${hov.preset} ${hov.ms}ms`) }
    if (plan.size > before) {
      const first = wired[0], v = first ? idx.get(first) : null;
      if (v) ctx.preview.push({ set: setName, variant: v.name });
      if (setName === 'Button') ['Variant=Secondary, State=Default', 'Variant=Ghost, State=Default', 'Variant=Destructive, State=Default'].forEach(n => { if (idx.get(n)) ctx.preview.push({ set: setName, variant: n }) });
    }
  }
  let reactions = 0;
  for (const { node, list } of plan.values()) {
    if (typeof node.setReactionsAsync !== 'function') { skipped.push({ set: node.name, variant: node.name, reason: 'setReactionsAsync is not available on this node' }); continue }
    try { await node.setReactionsAsync(list); reactions += list.length } catch (e) { skipped.push({ set: node.parent && node.parent.name || '', variant: node.name, reason: String(e && e.message || e).slice(0, 160) }) }
  }
  ctx.stats.reactions = reactions; ctx.stats.wiredSets = sets; ctx.stats.wiredList = notes;
  ctx.stats.wireMs = Math.round((ms.roles.find(r => r.role === 'interactive') || { ms: 150 }).ms);
  if (skipped.length) {
    logPluginIssues(skipped.length + ' prototype binding(s) skipped:', skipped);
    ctx.notes.add(`${skipped.length} prototype binding${skipped.length === 1 ? ' was' : 's were'} skipped (${skipped[0].set}: ${skipped[0].reason}). Details are in the Figma console under [plugin].`);
  }
}

/* ---------- Design System page: the cover and the documentation ---------- */
async function buildDoc(pack, ctx) {
  step = 'Design System page';
  const d = pack.data, man = d.manifest || {}, page = ctx.pages['Design System'];
  const root = await pageRoot(ctx, page, 'doc', /design system/i.test(BRAND) ? BRAND : BRAND + ' Design System', 1200);
  const varCount = Object.values(ctx.maps).reduce((a, m) => a + m.size, 0), tx = (await figma.getLocalTextStylesAsync()).filter(s => /^typography\//.test(s.name)).length, fx = (await figma.getLocalEffectStylesAsync()).filter(s => /^shadow\//.test(s.name)).length;
  const compPage = ctx.pages.Components, iconPage = ctx.pages.Icons;
  const sets = compPage.findAll(n => n.type === 'COMPONENT_SET').length, icons = iconPage.findAll(n => n.type === 'COMPONENT' && /^icons\//.test(n.name)).length;
  const header = card(ctx, root, 'doc-header', 'VERTICAL', 16, 40); fillW(header);
  await put(ctx, header, pack.name || 'Design system', 'display', 'color/text/primary', 'system-name', true);
  await put(ctx, header, `Platforms: ${(man.platforms || []).join(', ') || 'not set'}\nIndustries: ${man.industries || 'not set'}\nGrid base: ${man.spacingBase || 4}px\nModes: Light${ctx.modes.Semantic && ctx.modes.Semantic.Dark ? ', Dark' : ' (Dark was not added to this file)'}`, 'body', 'color/text/secondary', 'system-facts', true);
  const counts = wrapRow(ctx, header, 'doc-counts', 12); counts.name = 'doc-counts';
  for (const [n, l] of [[varCount, 'variables'], [tx, 'text styles'], [fx, 'shadow styles'], [sets, 'component sets'], [icons, 'icons']]) {
    const c = box(ctx, counts, 'count', 'VERTICAL', 4, 16); fill(ctx, c, 'color/surface/surface-sunken', { r: 0.93, g: 0.93, b: 0.93 }); radius(ctx, c, 'radius/md', 8);
    await put(ctx, c, String(n), 'title', 'color/text/primary', 'count-value'); await put(ctx, c, l, 'caption', 'color/text/secondary', 'count-label');
  }
  const idx = await section(ctx, root, 'doc-page-index', 'Page index', 'Every page in this file, in order.');
  for (const [n, t] of [['01 Design System', 'This page: what the system is, the rules, and the component index.'], ['02 Overview', 'Every foundation on canvas: colors in Light and Dark, type, shadows, spacing, radii and motion.'], ['03 Icons', 'Icon components at one base size, grouped by set.'], ['04 Components', 'The ten core component sets with Light and Dark previews.']]) {
    const r = box(ctx, idx, 'doc-page-row', 'HORIZONTAL', 24); fillW(r); const a = await put(ctx, r, n, 'label', 'color/text/primary', 'page-name'); rz(a, 160, a.height); a.textAutoResize = 'HEIGHT'; await put(ctx, r, t, 'body-small', 'color/text/secondary', 'page-purpose');
  }
  const rules = await section(ctx, root, 'doc-section-rules', 'Architecture and token rules');
  for (const line of [
    'Three tiers. Primitives (hidden raw ramps and scales) feed Semantic (meaning, with Light and Dark modes), which feeds Component (per component tokens). Bind designs to Component or Semantic variables, never to Primitives.',
    'Names match code one to one. The variable path with slashes is the CSS variable with hyphens: color/text/primary is --color-text-primary. The same names are in code/tokens.css and code/tokens.ts.',
    'Theming. Light and Dark are variable modes in Figma and the data-theme="dark" attribute on the root element in code.',
    `Spacing follows a strict ${man.spacingBase || 4}px grid. The space/1 to space/24 variables are multiples of 4.`,
    'Accessibility. WCAG 2.2 AA: 4.5:1 for text and 3:1 for UI parts. AAA text is 7:1. Touch targets are 24px minimum (AA) and 44px recommended.',
    'Scopes. Semantic and Component variables only appear in the picker they belong to (fill, text, stroke, radius, gap, size). Primitives and code-only tokens (duration, z, breakpoint, motion) are hidden from every picker.'])
    await put(ctx, rules, line, 'body', 'color/text/primary', 'rule', true);
  const ci = await section(ctx, root, 'doc-component-index', 'Component and handoff index', 'For humans and for AI agents reading this file through Figma MCP (get_metadata, get_design_context, get_screenshot).');
  const W = [110, 100, 380, 110, 300], cols = ['Figma', 'Code', 'Variant and State props', 'Token prefix', 'Handoff'];
  const row = async (cells, name, head) => { const r = box(ctx, ci, name, 'HORIZONTAL', 16); for (let i = 0; i < cells.length; i++) { const t = await put(ctx, r, cells[i], head ? 'label' : 'body-small', 'color/text/primary', 'cell'); rz(t, W[i], t.height); t.textAutoResize = 'HEIGHT' } return r };
  await row(cols, 'doc-component-header', true);
  for (const c of (man.components || []).filter(x => x.figmaVariants)) {
    const props = Object.entries(c.figmaVariants).map(([k, v]) => `${k}: ${v.join(', ')}`).join('\n');
    await row([c.figma, c.code, props, (TOKEN_PREFIX[c.figma] || c.figma.toLowerCase()) + '/*', 'Tokens: code/tokens.css, code/tokens.ts. Rules: ai/AGENTS.md.' + (c.figma === 'Button' ? ' Code Connect: ai/Button.figma.ts.' : '')], 'doc-component-row');
  }
  await put(ctx, ci, `Library components in the export: ${(man.library || []).length}. Read ai/component-manifest.json for the full list and token bindings.`, 'caption', 'color/text/secondary', 'doc-note', true);
  ctx.stats.doc = 1;
}

/* ---------- Overview page: every foundation on canvas ---------- */
const COLOR_GROUPS = [['Surfaces', n => /^color\/surface\//.test(n)], ['Text', n => /^color\/text\//.test(n)], ['Borders', n => /^color\/border\//.test(n) || n === 'focus-ring/color'], ['Actions', n => /^color\/action\//.test(n)], ['Feedback', n => /^color\/feedback\//.test(n)], ['Brand and custom', n => /^color\/custom\//.test(n)]];
async function swatchSide(ctx, parent, mode, name, hex, rgb) {
  const f = frame(ctx, mode.toLowerCase(), 'HORIZONTAL', { cross: 'MIN' }); parent.appendChild(f);
  const r = figma.createRectangle(); r.name = 'swatch'; rz(r, 88, 48); RADII.forEach(k => { r[k] = 8 });
  const v = ctx.maps.Semantic && ctx.maps.Semantic.get(name), real = !!(v && modeOn(ctx, f, mode));
  if (real) { RADII.forEach(k => num(ctx, r, k, 'radius/md', 8)); fill(ctx, r, name, rgb) } else r.fills = [{ type: 'SOLID', color: rgb }];
  f.appendChild(r); return f;
}
async function buildOverview(pack, ctx) {
  step = 'Overview: colors';
  const d = pack.data, page = ctx.pages.Overview, root = await pageRoot(ctx, page, 'overview', BRAND + ' Overview', 1440);
  await put(ctx, root, (pack.name || 'Design system') + ' foundations', 'display', 'color/text/primary', 'overview-title', true);
  const dark = ctx.modes.Semantic && ctx.modes.Semantic.Dark;
  /* colors: one card per token, Light and Dark side by side */
  const light = flatten(d.semL).filter(t => t.type === 'color'), darkMap = new Map(flatten(d.semD || {}).map(t => [t.name, t]));
  const colors = await section(ctx, root, 'overview-colors', 'Colors', 'Each card shows the Light and Dark value of one Semantic variable, with its CSS variable name.');
  for (const [label, test] of COLOR_GROUPS) {
    const items = light.filter(t => test(t.name)); if (!items.length) continue;
    const g = box(ctx, colors, 'colors-' + label.toLowerCase().replace(/ /g, '-'), 'VERTICAL', 16); fillW(g);
    await put(ctx, g, `${label} (${items.length})`, 'title', 'color/text/primary', 'group-title');
    const row = wrapRow(ctx, g, 'swatches', 16);
    for (const t of items) {
      const c = box(ctx, row, 'swatch-card', 'VERTICAL', 8, 12); fill(ctx, c, 'color/surface/surface', { r: 0.97, g: 0.97, b: 0.97 }); radius(ctx, c, 'radius/md', 8); stroke(ctx, c, 'color/border/subtle', 'border-width/1', 1);
      const samples = box(ctx, c, 'samples', 'HORIZONTAL', 8);
      const dk = darkMap.get(t.name);
      await swatchSide(ctx, samples, 'Light', t.name, hexOf(t), rgbOf(t.value));
      await swatchSide(ctx, samples, 'Dark', t.name, hexOf(dk), rgbOf((dk || t).value));
      const meta = box(ctx, c, 'meta', 'VERTICAL', 2);
      await put(ctx, meta, t.name, 'label', 'color/text/primary', 'variable-path'); await put(ctx, meta, cssName(t.name), 'caption', 'color/text/secondary', 'css-variable');
      await put(ctx, meta, `Light ${hexOf(t)}   Dark ${hexOf(dk)}${dark ? '' : ' (not a mode in this file)'}`, 'caption', 'color/text/secondary', 'hex-values');
    }
  }
  step = 'Overview: typography';
  const styles = d.styles || {}, ty = await section(ctx, root, 'overview-typography', 'Typography', 'Each sample uses the typography text style of the same name.');
  for (const [k, t] of Object.entries(styles.typography || {})) {
    const v = t.$value, r = box(ctx, ty, 'type-' + k, 'HORIZONTAL', 32); fillW(r);
    const sample = await textNode(ctx, 'The quick brown fox jumps over the lazy dog', k, 'color/text/primary', 'sample'); r.appendChild(sample); rz(sample, 640, sample.height); sample.textAutoResize = 'HEIGHT';
    const size = v.fontSize && v.fontSize.value !== undefined ? v.fontSize.value : v.fontSize, lh = typeof v.lineHeight === 'number' ? pct(v.lineHeight) : (v.lineHeight && v.lineHeight.value + 'px');
    const m = await put(ctx, r, `typography/${k}\n${v.fontFamily}, ${size}px / ${lh}, weight ${v.fontWeight}, letter-spacing ${(v.letterSpacing && v.letterSpacing.value) || 0}px\n.text-${k}`, 'caption', 'color/text/secondary', 'spec'); rz(m, 420, m.height); m.textAutoResize = 'HEIGHT';
  }
  step = 'Overview: shadows';
  const fx = await section(ctx, root, 'overview-effects', 'Shadows, gradient and focus ring', 'Elevation uses the shadow effect styles. The focus ring uses focus-ring/width, focus-ring/offset and focus-ring/color.');
  const frow = wrapRow(ctx, fx, 'effects-row', 24);
  for (const [k, t] of Object.entries(styles.shadow || {})) {
    const s = t.$value, c = box(ctx, frow, 'shadow-' + k, 'VERTICAL', 16, 24);
    const surf = frame(ctx, 'elevated', 'VERTICAL', { cross: 'CENTER', main: 'CENTER' }); c.appendChild(surf); rz(surf, 160, 96); surf.primaryAxisSizingMode = 'FIXED'; surf.counterAxisSizingMode = 'FIXED';
    fill(ctx, surf, 'color/surface/surface-raised', { r: 1, g: 1, b: 1 }); radius(ctx, surf, 'radius/md', 8); await shadowOn(ctx, surf, k);
    await put(ctx, c, `shadow/${k}\nX ${s.offsetX.value}  Y ${s.offsetY.value}  Blur ${s.blur.value}  Spread ${s.spread.value}\nOpacity ${pct(s.color.alpha)}\n${cssName('shadow/' + k)}`, 'caption', 'color/text/secondary', 'spec');
  }
  const grad = styles.gradient && styles.gradient.brand;
  if (grad) {
    const c = box(ctx, frow, 'gradient-brand', 'VERTICAL', 16, 24), r = figma.createRectangle(); r.name = 'gradient'; rz(r, 240, 96); RADII.forEach(k => num(ctx, r, k, 'radius/md', 8));
    const stops = grad.$value.map(s => ({ position: s.position, color: { r: s.color.components[0], g: s.color.components[1], b: s.color.components[2], a: s.color.alpha } }));
    r.fills = [{ type: 'GRADIENT_LINEAR', gradientTransform: [[0.7071, 0.7071, 0], [-0.7071, 0.7071, 0.5]], gradientStops: stops }]; c.appendChild(r);
    await put(ctx, c, `gradient/brand\n135deg, ${grad.$value.map(s => hexOf({ value: s.color })).join(' to ')}\n--gradient-brand`, 'caption', 'color/text/secondary', 'spec');
  }
  {
    const c = box(ctx, frow, 'focus-ring', 'VERTICAL', 16, 24), ring = frame(ctx, 'ring', 'HORIZONTAL', { cross: 'CENTER', main: 'CENTER' }); c.appendChild(ring);
    ['paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom'].forEach(f => num(ctx, ring, f, 'focus-ring/offset', 2)); radius(ctx, ring, 'radius/md', 8); stroke(ctx, ring, 'focus-ring/color', 'focus-ring/width', 2); ring.strokeAlign = 'OUTSIDE';
    const inner = figma.createRectangle(); inner.name = 'target'; rz(inner, 120, 40); RADII.forEach(k => num(ctx, inner, k, 'radius/md', 8)); fill(ctx, inner, 'color/action/primary/default', { r: 0.1, g: 0.3, b: 0.85 }); ring.appendChild(inner);
    const w = d.semL['focus-ring'] || {};
    await put(ctx, c, `focus-ring\nwidth ${(w.width && w.width.$value.value) || 2}px  offset ${(w.offset && w.offset.$value.value) || 2}px\n--focus-ring-width, --focus-ring-offset, --focus-ring-color`, 'caption', 'color/text/secondary', 'spec');
  }
  step = 'Overview: spacing';
  const prim = d.prim, sp = await section(ctx, root, 'overview-spacing', 'Spacing and touch targets', 'A strict 4px grid. The bars use the space variables.');
  const spRow = box(ctx, sp, 'space-scale', 'VERTICAL', 8);
  for (let i = 1; i <= 16; i++) {
    const t = prim.space && prim.space[String(i)]; if (!t) continue; const r = box(ctx, spRow, 'space-' + i, 'HORIZONTAL', 16); r.counterAxisAlignItems = 'CENTER';
    const l = await put(ctx, r, `space/${i}  ${t.$value.value}px  ${cssName('space/' + i)}`, 'caption', 'color/text/primary', 'label'); rz(l, 260, l.height); l.textAutoResize = 'HEIGHT';
    const bar = figma.createRectangle(); bar.name = 'bar'; rz(bar, t.$value.value, 16); num(ctx, bar, 'width', 'space/' + i, t.$value.value); fill(ctx, bar, 'color/action/primary/default', { r: 0.1, g: 0.3, b: 0.85 }); r.appendChild(bar);
  }
  const tg = wrapRow(ctx, sp, 'touch-targets', 32);
  for (const [vn, label] of [['target/min-aa', '24px minimum (WCAG 2.2 AA)'], ['target/recommended', '44px recommended']]) {
    const c = box(ctx, tg, vn.replace('/', '-'), 'VERTICAL', 12, 16), v = (d.semL.target || {})[vn.split('/')[1]], size = v ? v.$value.value : 24, r = figma.createRectangle(); r.name = 'target-box'; rz(r, size, size);
    num(ctx, r, 'width', vn, size); num(ctx, r, 'height', vn, size); RADII.forEach(k => { r[k] = 4 }); fill(ctx, r, 'color/action/primary/default', { r: 0.1, g: 0.3, b: 0.85 }); c.appendChild(r);
    await put(ctx, c, `${vn}\n${label}\n${cssName(vn)}`, 'caption', 'color/text/secondary', 'spec');
  }
  step = 'Overview: radii';
  const rd = await section(ctx, root, 'overview-radii', 'Corner radii and border widths'), rr = wrapRow(ctx, rd, 'radii', 24);
  for (const n of Object.keys(prim.radius || {})) {
    const t = prim.radius[n], c = box(ctx, rr, 'radius-' + n, 'VERTICAL', 8), r = figma.createRectangle(); r.name = 'box'; rz(r, 72, 72); RADII.forEach(k => num(ctx, r, k, 'radius/' + n, Math.min(t.$value.value, 36)));
    fill(ctx, r, 'color/surface/surface-sunken', { r: 0.9, g: 0.9, b: 0.9 }); stroke(ctx, r, 'color/border/strong', 'border-width/1', 1); c.appendChild(r);
    await put(ctx, c, `radius/${n}\n${t.$value.value >= 9999 ? 'full' : t.$value.value + 'px'}`, 'caption', 'color/text/secondary', 'spec');
  }
  const br = wrapRow(ctx, rd, 'border-widths', 24);
  for (const n of Object.keys(prim['border-width'] || {})) {
    const t = prim['border-width'][n], c = box(ctx, br, 'border-' + n, 'VERTICAL', 8), r = figma.createRectangle(); r.name = 'box'; rz(r, 72, 72); RADII.forEach(k => { r[k] = 8 }); r.fills = []; stroke(ctx, r, 'color/border/strong', 'border-width/' + n, t.$value.value); c.appendChild(r);
    await put(ctx, c, `border-width/${n}\n${t.$value.value}px`, 'caption', 'color/text/secondary', 'spec');
  }
  step = 'Overview: motion';
  const ms = motionSpec(pack), mo = await section(ctx, root, 'overview-motion', 'Motion and prototype spec', 'Duration, easing and spring tokens are code only. They are listed here so design and code share the names and the numbers.');
  const dr = wrapRow(ctx, mo, 'durations', 16);
  for (const n of Object.keys(prim.duration || {})) { const t = prim.duration[n], c = card(ctx, dr, 'duration-' + n, 'VERTICAL', 4, 16); await put(ctx, c, `duration/${n}`, 'label', 'color/text/primary', 'name'); await put(ctx, c, `${t.$value.value}s\n${cssName('duration/' + n)}`, 'caption', 'color/text/secondary', 'spec') }
  const scale = card(ctx, mo, 'duration-scale', 'VERTICAL', 12, 16); fillW(scale);
  await put(ctx, scale, 'Duration scale. Bar length is proportional to the token value.', 'label', 'color/text/primary', 'scale-title', true);
  const top = Math.max(1, ...ms.durations.map(d => d.ms));
  for (const d of ms.durations) {
    const row = box(ctx, scale, 'scale-row-' + d.name, 'HORIZONTAL', 12); row.counterAxisAlignItems = 'CENTER';
    const lab = await put(ctx, row, `${d.name}\n${d.ms}ms`, 'caption', 'color/text/secondary', 'scale-label'); lab.textAutoResize = 'HEIGHT'; rz(lab, 80, lab.height);
    const bar = figma.createRectangle(); bar.name = 'bar-' + d.name; rz(bar, Math.max(2, Math.round(d.ms / top * 480)), 12); radius(ctx, bar, 'radius/sm', 4); fill(ctx, bar, 'color/action/primary/default', { r: 0.1, g: 0.3, b: 0.8 }); row.appendChild(bar);
  }
  if (ms.roles.length) await put(ctx, scale, ms.roles.map(r => `${r.role}: ${r.duration} (${r.ms}ms, limit ${r.limit}ms), easing ${r.easing}`).join('\n'), 'caption', 'color/text/secondary', 'role-map', true);
  const er = wrapRow(ctx, mo, 'easings', 16);
  for (const [n, t] of Object.entries(styles.easing || {})) {
    const b = t.$value, c = card(ctx, er, 'easing-' + n, 'VERTICAL', 12, 16);
    const g = figma.createNodeFromSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80" fill="none"><path d="M4 76 C ${4 + b[0] * 72} ${76 - b[1] * 72} ${4 + b[2] * 72} ${76 - b[3] * 72} 76 4" stroke="#000" stroke-width="3" stroke-linecap="round"/></svg>`);
    g.name = 'curve'; g.findAll(x => x.type === 'VECTOR').forEach(x => stroke(ctx, x, 'color/action/primary/default', null, 3)); c.appendChild(g);
    await put(ctx, c, `easing/${n}\ncubic-bezier(${b.join(', ')})\n${cssName('easing/' + n)}`, 'caption', 'color/text/secondary', 'spec');
  }
  if (ms.springs.length) {
    const sr = wrapRow(ctx, mo, 'springs', 16);
    for (const sp of ms.springs) { const c = card(ctx, sr, 'spring-' + sp.id, 'VERTICAL', 4, 16); await put(ctx, c, sp.name, 'label', 'color/text/primary', 'name'); await put(ctx, c, `${sp.preset}\nmass ${sp.mass}, stiffness ${sp.stiffness}, damping ${sp.damping}`, 'caption', 'color/text/secondary', 'spec') }
  }
  const pol = card(ctx, mo, 'reduced-motion-policy', 'VERTICAL', 8, 16); fillW(pol); stroke(ctx, pol, 'color/border/strong', 'border-width/2', 2);
  await put(ctx, pol, 'Reduced motion policy', 'label', 'color/text/primary', 'policy-title', true);
  await put(ctx, pol, ms.reducedText, 'body-small', 'color/text/secondary', 'policy-body', true);
  const chk = card(ctx, mo, 'smart-animate-checklist', 'VERTICAL', 8, 16); fillW(chk);
  await put(ctx, chk, 'Smart Animate layer naming checklist', 'label', 'color/text/primary', 'checklist-title', true);
  await put(ctx, chk, SMART_CHECKLIST.map((x, i) => `${i + 1}. ${x}`).join('\n'), 'body-small', 'color/text/secondary', 'checklist-body', true);
  if (ctx.wire && ctx.preview && ctx.preview.length) await buildMotionPreview(pack, ctx, mo, root);
  await buildResponsivePreview(pack, ctx, root);
  ctx.stats.overview = 1;
}

/* Live instances to hover, press and click in Prototype mode, plus a dialog opened as an overlay. */
const PREVIEW_STYLE = { Button: 'Motion/Interactive/Button Press', Tabs: 'Motion/Interactive/Toggle Slide', Checkbox: 'Motion/Interactive/Toggle Slide', Select: 'Motion/Overlay/Popover Enter', Navbar: 'Motion/Overlay/Drawer Slide' };
const PREVIEW_HINT = { Button: 'Hover and press', Tabs: 'Hover, then click', Checkbox: 'Click to toggle', Select: 'Click to open, click an option to close', Navbar: 'Click the menu icon to open and close' };
/* Three frames side by side. Each pins one Breakpoint mode, so the same Navbar, Card and Button instances adapt to width, spacing and which nav row shows. */
async function buildResponsivePreview(pack, ctx, root) {
  const col = ctx.cols.Breakpoint, bp = bpSpec(pack), page = ctx.pages.Overview;
  if (!col || !ctx.sets || !ctx.sets.Navbar || !page) return;
  step = 'Overview: responsive preview';
  const issues = [], nameVar = bpVar(ctx, 'breakpoint/name'), wrap = figma.createFrame();
  wrap.name = 'responsive-preview'; tagNode(wrap, 'overview'); auto(wrap, 'VERTICAL', { cross: 'MIN' }); noFill(wrap); wrap.itemSpacing = 24; page.appendChild(wrap);
  wrap.x = root.x; wrap.y = root.y + root.height + 96;
  await put(ctx, wrap, 'Responsive preview', 'heading', 'color/text/primary', 'title', true);
  await put(ctx, wrap, 'Each frame pins one Breakpoint mode. Select a frame and change its Breakpoint mode to see the Navbar switch between the menu icon and the full link row.', 'body-small', 'color/text/secondary', 'description', true);
  const row = frame(ctx, 'frames', 'HORIZONTAL', { cross: 'MIN' }); wrap.appendChild(row); row.itemSpacing = 32;
  const px = { Mobile: 390, Tablet: 768, Desktop: 1440 };
  for (const mode of bp.modes) {
    const id = ctx.modes.Breakpoint[mode]; if (!id) continue;
    const f = frame(ctx, `${mode} ${px[mode] || ''}px`.replace(/ +px/, 'px'), 'VERTICAL', { cross: 'MIN' }); row.appendChild(f);
    fill(ctx, f, 'color/surface/canvas', { r: 1, g: 1, b: 1 }); stroke(ctx, f, 'color/border/subtle', 'border-width/1', 1);
    bpNum(ctx, f, 'width', 'breakpoint/width', px[mode] || 390); bpNum(ctx, f, 'itemSpacing', 'breakpoint/gap', 16);
    for (const side of ['paddingTop', 'paddingBottom']) f[side] = 0;
    const body = frame(ctx, 'content', 'VERTICAL', { cross: 'MIN' }); f.appendChild(body); fillW(body); bpNum(ctx, body, 'itemSpacing', 'breakpoint/gap', 16);
    bpNum(ctx, body, 'paddingLeft', 'breakpoint/padding-x', 16); bpNum(ctx, body, 'paddingRight', 'breakpoint/padding-x', 16); body.paddingTop = 16; body.paddingBottom = 16;
    const nav = ctx.instance('Navbar', 'Variant=Responsive, State=Closed');
    if (nav) { f.insertChild(0, nav); fillW(nav) }
    const cardSet = ctx.sets.Card, cardV = cardSet && cardSet.children.find(x => x.name.split(',').map(t => t.trim()).includes('Breakpoint=' + mode)), card = cardV ? cardV.createInstance() : (ctx.instance('Card', 'Variant=Default') || ctx.instance('Card', 'State=Default')), btn = ctx.instance('Button', 'Variant=Primary, State=Default');
    if (card) body.appendChild(card);
    if (btn) { body.appendChild(btn); const l = btn.findOne(x => x.type === 'TEXT' && x.name === 'label'); if (l) l.characters = mode + ' action' }
    /* component sets that carry an explicit Breakpoint property follow the frame's mode through a variable alias */
    if (nameVar) for (const inst of [nav, card, btn]) {
      const mainC = inst && typeof inst.getMainComponentAsync === 'function' ? await inst.getMainComponentAsync() : null, sp = mainC && mainC.parent;
      if (!sp || sp.type !== 'COMPONENT_SET' || !sp.variantGroupProperties || !sp.variantGroupProperties.Breakpoint) continue;
      try { inst.setProperties({ Breakpoint: figma.variables.createVariableAlias(nameVar) }); ctx.stats.bpAliasProps = (ctx.stats.bpAliasProps || 0) + 1 } catch (e) { issues.push({ node: inst.name, reason: String(e && e.message || e).slice(0, 160) }) }
    }
    try { f.setExplicitVariableModeForCollection(col, id); ctx.stats.bpFrames = (ctx.stats.bpFrames || 0) + 1 } catch (e) { issues.push({ node: f.name, reason: String(e && e.message || e).slice(0, 160) }) }
  }
  if (issues.length) { ctx.bpIssues.push(...issues) }
}
async function buildMotionPreview(pack, ctx, mo, root) {
  step = 'Overview: motion preview';
  const ms = motionSpec(pack), issues = [], pv = card(ctx, mo, 'motion-preview', 'VERTICAL', 16, 16); fillW(pv);
  await put(ctx, pv, 'Motion preview', 'label', 'color/text/primary', 'preview-title', true);
  await put(ctx, pv, 'Open Prototype mode and present this page. Hover, press and click these live component instances to play the wired transitions.', 'body-small', 'color/text/secondary', 'preview-hint', true);
  const prow = wrapRow(ctx, pv, 'preview-row', 16);
  const style = async (node, styleName) => {
    const st = ctx.animStyles && ctx.animStyles.get(styleName); if (!st) return;
    if (typeof node.applyAnimationStyle !== 'function') { issues.push({ item: node.name, node: node.name, method: 'applyAnimationStyle', reason: 'is not available on this node' }); return }
    try { await node.applyAnimationStyle(st.id, { type: 'CUSTOM' }); ctx.stats.styledNodes = (ctx.stats.styledNodes || 0) + 1 } catch (e) { issues.push({ item: node.name, node: node.name, method: 'applyAnimationStyle', reason: String(e && e.message || e).slice(0, 160) }) }
  };
  const seen = new Set();
  for (const it of ctx.preview) {
    const inst = ctx.instance(it.set, it.variant); if (!inst) continue;
    const cell = box(ctx, prow, 'preview-cell-' + it.set + (seen.has(it.set) ? '-' + (seen.size) : ''), 'VERTICAL', 8, 12); cell.counterAxisAlignItems = 'MIN';
    cell.appendChild(inst); await put(ctx, cell, `${it.set}: ${PREVIEW_HINT[it.set] || 'Interact'}`, 'caption', 'color/text/secondary', 'preview-caption');
    if (!seen.has(it.set) && PREVIEW_STYLE[it.set]) await style(cell, PREVIEW_STYLE[it.set]);
    seen.add(it.set);
  }
  /* a dialog that opens as an overlay from a button and closes from its own buttons. Each operation is checked and guarded on its own,
     so one failure names the item, the method and the message and the rest of the preview still gets built. */
  const fail = (node, method, e) => issues.push({ item: node && node.name || String(node), node: node && node.name || String(node), method, reason: String(e && e.message || e).slice(0, 160) });
  const has = (node, method) => !!node && typeof node[method] === 'function';
  const guard = async (node, method, fn) => { if (!has(node, method)) { fail(node, method, 'is not available on this node'); return null } try { return { v: await fn() } } catch (e) { fail(node, method, e); return null } };
  const dlg = ctx.instance('Dialog', 'Variant=Default'), trigBtn = ctx.instance('Button', 'Variant=Primary, State=Default');
  if (dlg && trigBtn && ctx.pages.Overview) {
    const open = timingFor(pack, ms, 'Dialog', 'enter'), page = ctx.pages.Overview;
    let ov = null, btn = null, cell = null;
    try {
      ov = figma.createFrame(); ov.name = 'dialog-overlay'; tagNode(ov, 'overview'); auto(ov, 'VERTICAL', { cross: 'MIN' }); noFill(ov); page.appendChild(ov); ov.appendChild(dlg);
      ov.x = root.x + root.width + 96; ov.y = root.y;
    } catch (e) { fail(ov || { name: 'dialog-overlay' }, 'createFrame/appendChild', e); ov = null }
    if (ov) {
      /* overlayPositionType, overlayBackground and overlayBackgroundInteraction are read-only for plugins. The overlay opens centered with the
         default backdrop. Designers can add a dimmed backdrop or close-on-outside-click in the Prototype panel. */
      const det = await guard(trigBtn, 'detachInstance', () => trigBtn.detachInstance());
      btn = det && det.v;
      if (btn) {
        try { btn.name = 'open-dialog'; const l = btn.findOne(x => x.type === 'TEXT' && x.name === 'label'); if (l) l.characters = 'Open dialog' } catch (e) { fail(btn, 'label', e) }
        try { cell = box(ctx, prow, 'preview-cell-Dialog', 'VERTICAL', 8, 12); cell.appendChild(btn); await put(ctx, cell, 'Dialog: click to open, then close it with the close icon, Cancel or the confirm button', 'caption', 'color/text/secondary', 'preview-caption'); await put(ctx, cell, 'Backdrop dimming and close on outside click can be set in the Prototype panel.', 'caption', 'color/text/secondary', 'preview-caption-note') } catch (e) { fail(btn, 'cell', e) }
        const r = await guard(btn, 'setReactionsAsync', () => btn.setReactionsAsync([{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', destinationId: ov.id, navigation: 'OVERLAY', transition: { type: 'DISSOLVE', easing: { type: 'CUSTOM_CUBIC_BEZIER', easingFunctionCubicBezier: { x1: open.bezier[0], y1: open.bezier[1], x2: open.bezier[2], y2: open.bezier[3] } }, duration: open.seconds }, preserveScrollPosition: false }] }]));
        if (r) { ctx.stats.overlays = 1; ctx.stats.reactions = (ctx.stats.reactions || 0) + 1 }
      }
      /* closing only makes sense when the open reaction exists */
      const closers = ctx.stats.overlays && has(dlg, 'findAll') ? dlg.findAll(x => x.name === 'close' || (x.parent && x.parent.name === 'actions')) : [];
      for (const c of closers) { const r = await guard(c, 'setReactionsAsync', () => c.setReactionsAsync([{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'CLOSE' }] }])); if (r) ctx.stats.reactions = (ctx.stats.reactions || 0) + 1 }
      if (cell) await style(cell, 'Motion/Overlay/Modal Enter');
      await style(ov, 'Motion/Overlay/Modal Enter');
    }
  } else if (dlg && trigBtn) { /* no Overview page to hang the overlay on */ }
  if (issues.length) {
    logPluginIssues(issues.length + ' motion preview item(s) skipped:', issues);
    ctx.notes.add(`${issues.length} motion preview item${issues.length === 1 ? ' was' : 's were'} skipped (${issues[0].node}: ${issues[0].reason}). Details are in the Figma console under [plugin].`);
  }
}

/* ---------- Icons page: one base size, grouped by set ---------- */
function groupIcons(icons, sets) {
  const by = new Map(), ids = (sets || []).slice().sort((a, b) => b.length - a.length);
  icons.forEach(i => { const set = ids.find(s => i.name.startsWith(s + '-')) || (i.name.includes('-') ? i.name.split('-')[0] : 'icons'); if (!by.has(set)) by.set(set, []); by.get(set).push(Object.assign({ label: i.name.slice(set.length + 1) || i.name }, i)) });
  const out = [];
  [...by.keys()].sort().forEach(set => {
    const list = by.get(set).sort((a, b) => a.name.localeCompare(b.name));
    if (list.length <= 48) { out.push({ title: `${set} (${list.length})`, items: list }); return }
    /* a large set is split by first letter into ranges of about 36 icons */
    let cur = [], from = '', last = '';
    const flush = () => { if (cur.length) out.push({ title: `${set} ${from.toUpperCase()}-${last.toUpperCase()} (${cur.length})`, items: cur }); cur = [] };
    list.forEach(i => { const ch = (i.label[0] || '#').toLowerCase(); if (cur.length >= 36 && ch !== last) flush(); if (!cur.length) from = ch; cur.push(i); last = ch });
    flush();
  });
  return out;
}
async function iconComponent(ctx, i, size) {
  const node = figma.createNodeFromSvg(i.svg), w = node.width, h = node.height, big = Math.max(w, h);
  if (!(w > 0 && h > 0 && isFinite(big))) { node.remove(); throw new Error('the SVG has no size') }
  const k = size / big;
  if (!(w * k >= 0.01 && h * k >= 0.01)) { node.remove(); throw new Error('the SVG is too thin to show at ' + size + 'px') }
  if (Math.abs(big - size) > 0.001) node.rescale(k);
  const comp = figma.createComponent(); comp.name = 'icons/' + i.name; rz(comp, size, size); comp.fills = []; comp.clipsContent = false; 
  comp.appendChild(node); node.x = (size - node.width) / 2; node.y = (size - node.height) / 2; node.constraints = { horizontal: 'SCALE', vertical: 'SCALE' }; node.name = 'vector'; safeLockAspectRatio(node); safeLockAspectRatio(comp);
  return comp;
}
async function buildIcons(pack, ctx) {
  step = 'Icons';
  const page = ctx.pages.Icons, size = ctx.iconSize, root = await pageRoot(ctx, page, 'icons', BRAND + ' Icons', 1200);
  ctx.iconsRootNode = root; ctx.iconMap = new Map(); ctx.placeholderGrid = null;
  const manifestSets = (pack.data && pack.data.manifest && pack.data.manifest.iconSets) || [];
  await put(ctx, root, `Icons (${size}px)`, 'display', 'color/text/primary', 'icons-title', true);
  const groups = groupIcons(pack.icons || [], manifestSets), tiles = [];
  for (const g of groups) {
    const sec = await section(ctx, root, 'icons-' + g.title.toLowerCase().replace(/[^a-z0-9]+/g, '-'), g.title), grid = wrapRow(ctx, sec, 'icon-grid', 12);
    for (const i of g.items) {
      try {
        const comp = await iconComponent(ctx, i, size), t = box(ctx, grid, 'icon-tile', 'VERTICAL', 8, 12); t.counterAxisAlignItems = 'CENTER';
        fill(ctx, t, 'color/surface/surface', { r: 0.97, g: 0.97, b: 0.97 }); radius(ctx, t, 'radius/md', 8); rz(t, 96, 72); t.primaryAxisSizingMode = 'AUTO'; t.counterAxisSizingMode = 'FIXED';
        t.appendChild(comp); const cap = await textNode(ctx, i.label, 'caption', 'color/text/secondary', 'icon-name'); t.appendChild(cap); rz(cap, 72, cap.height); cap.textAlignHorizontal = 'CENTER'; cap.textAutoResize = 'HEIGHT';
        ctx.stats.icons++; const ik = iconKey(i.label); if (!ctx.iconMap.has(ik)) ctx.iconMap.set(ik, comp);
      } catch (e) { ctx.stats.iconsSkipped++; ctx.notes.add(`Icon ${i.name} was skipped: ${String(e && e.message || e)}`) }
    }
  }
}

/* ---------- Components page: three sections, spec headers, Light and Dark previews ---------- */
const CATEGORIES = [['Actions and navigation', ['Button', 'Tabs', 'Navbar']], ['Form controls', ['Input', 'Select', 'Checkbox']], ['Surfaces and feedback', ['Card', 'Badge', 'Alert', 'Dialog']]];
function combos(props) {
  const keys = Object.keys(props); let out = [{}];
  keys.forEach(k => { out = out.flatMap(o => props[k].map(v => Object.assign({}, o, { [k]: v }))) });
  return out;
}
const variantName = (props, p) => Object.keys(props).map(k => `${k}=${p[k]}`).join(', ');
/* One INSTANCE_SWAP property per icon slot on the component set, so designers can swap the icon in the properties panel. */
async function swapProperties(ctx, set, figmaName) {
  const mine = ctx.iconSlots.filter(x => x.set === figmaName && !x.done); if (!mine.length) return;
  if (typeof set.addComponentProperty !== 'function') { ctx.iconIssues.push({ component: figmaName, reason: 'component properties are not supported here' }); return }
  const slots = [...new Set(mine.map(x => x.slot))];
  for (const slot of slots) {
    const items = mine.filter(x => x.slot === slot);
    try {
      const key = set.addComponentProperty(cap(slot.replace(/-/g, ' ')) + ' icon', 'INSTANCE_SWAP', items[0].main.id);
      items.forEach(x => { x.node.componentPropertyReferences = { mainComponent: key } });
      ctx.stats.iconSwaps = (ctx.stats.iconSwaps || 0) + 1;
    } catch (e) { ctx.iconIssues.push({ component: figmaName, slot, reason: String(e && e.message || e).slice(0, 160) }) }
  }
  mine.forEach(x => { x.done = true });
}
/* A variant with an explicit Breakpoint value shows that breakpoint's spacing: its mode is pinned and its padding and gap read the Breakpoint variables. */
function applyBreakpoint(ctx, c, name) {
  const id = ctx.modes.Breakpoint && ctx.modes.Breakpoint[name]; if (!ctx.cols.Breakpoint || !id) return;
  try {
    if (c.layoutMode && c.layoutMode !== 'NONE') { bpNum(ctx, c, 'paddingLeft', 'breakpoint/padding-x', c.paddingLeft); bpNum(ctx, c, 'paddingRight', 'breakpoint/padding-x', c.paddingRight); bpNum(ctx, c, 'itemSpacing', 'breakpoint/gap', c.itemSpacing) }
    c.setExplicitVariableModeForCollection(ctx.cols.Breakpoint, id); ctx.stats.bpVariants = (ctx.stats.bpVariants || 0) + 1;
  } catch (e) { ctx.bpIssues.push({ node: c.name, reason: String(e && e.message || e).slice(0, 160) }) }
}
async function buildComponents(pack, ctx) {
  step = 'Components: page and layout';
  const manifest = pack.data.manifest || {}, byFigma = new Map((manifest.components || []).map(c => [c.figma, c])), page = ctx.pages.Components;
  ctx.textStyles = await figma.getLocalTextStylesAsync(); ctx.effectStyles = await figma.getLocalEffectStylesAsync();
  if (!ctx.iconMap) await loadIconMap(pack, ctx);
  const root = await pageRoot(ctx, page, 'components', BRAND + ' Components', 1440);
  await put(ctx, root, (pack.name || 'Design system') + ' components', 'display', 'color/text/primary', 'components-title', true);
  ctx.sets = {}; ctx.instance = (setName, vname) => { const s = ctx.sets[setName], c = s && s.children.find(x => x.name === vname); return c ? c.createInstance() : null };
  const previews = await section(ctx, root, 'theme-previews', 'Theme previews', 'The same live instances in Light and Dark, side by side.'), prevRow = box(ctx, previews, 'theme-preview-row', 'HORIZONTAL', 32);
  const secs = {}; for (const [title] of CATEGORIES) secs[title] = await section(ctx, root, 'section-' + title.toLowerCase().replace(/ /g, '-'), title);

  for (const [title, names] of CATEGORIES) for (const figmaName of names) {
    step = 'Components: ' + figmaName;
    const mc = byFigma.get(figmaName), props = (mc && mc.figmaVariants) || DEFAULT_SETS[figmaName], keys = Object.keys(props), prefix = TOKEN_PREFIX[figmaName];
    const section_ = box(ctx, secs[title], figmaName + ' section', 'VERTICAL', 16); fillW(section_);
    const spec = card(ctx, section_, 'spec-header', 'VERTICAL', 4, 16); fillW(spec);
    await put(ctx, spec, `${figmaName}   code: ${(mc && mc.code) || figmaName}   tokens: ${prefix}/*`, 'label', 'color/text/primary', 'spec-title', true);
    await put(ctx, spec, keys.map(k => `${k}: ${props[k].join(', ')}`).join('   |   '), 'caption', 'color/text/secondary', 'spec-props', true);
    const comps = [], rows = combos(props), cols = props[keys[keys.length - 1]].length;
    for (const p of rows) { const c = figma.createComponent(); c.name = variantName(props, p); await BUILDERS[figmaName](ctx, c, p); if (p.Breakpoint) applyBreakpoint(ctx, c, p.Breakpoint); comps.push(c) }
    const set = figma.combineAsVariants(comps, section_); set.name = figmaName; ctx.sets[figmaName] = set;
    await swapProperties(ctx, set, figmaName);
    const gap = 24, p0 = 24, cw = Math.max(...comps.map(c => c.width)), ch = Math.max(...comps.map(c => c.height)), nr = Math.ceil(comps.length / cols);
    comps.forEach((c, i) => { c.x = p0 + (i % cols) * (cw + gap); c.y = p0 + Math.floor(i / cols) * (ch + gap) });
    rz(set, p0 * 2 + cols * cw + (cols - 1) * gap, p0 * 2 + nr * ch + (nr - 1) * gap);
    set.description = `${figmaName} for ${pack.name || 'this system'}. ${mc ? 'Code component ' + mc.code + (mc.libraryId ? ' (library entry ' + mc.libraryId + ')' : '') + '. ' : ''}Variants: ${keys.map(k => k + ' ' + props[k].join(', ')).join('; ')}. Bound to the Component variables ${prefix}/* and the Semantic variables behind them. Built for ${BRAND}.`;
    ctx.stats.sets++; ctx.stats.variants += comps.length;
    if (figmaName === 'Tabs') {
      const bar = frame(ctx, 'Tab Bar', 'HORIZONTAL', { cross: 'MAX' }); section_.appendChild(bar); num(ctx, bar, 'itemSpacing', 'tabs/gap', 8); stroke(ctx, bar, 'tabs/border', 'border-width/1', 1);
      for (const n of ['Selected', 'Default', 'Default']) { const i = ctx.instance('Tabs', 'State=' + n); if (i) bar.appendChild(i) }
    }
  }

  step = 'Components: Light and Dark preview';
  const makePreview = async mode => {
    const f = frame(ctx, 'Preview ' + mode, 'VERTICAL', { cross: 'MIN' }); prevRow.appendChild(f); f.itemSpacing = 24; radius(ctx, f, 'card/radius', 12);
    pad(f, 32); fill(ctx, f, 'color/surface/canvas', { r: 1, g: 1, b: 1 }); stroke(ctx, f, 'color/border/subtle', 'border-width/1', 1); modeOn(ctx, f, mode);
    f.appendChild(await textNode(ctx, mode + ' mode', 'label', 'color/text/secondary', 'mode label'));
    for (const [s, v] of [['Button', 'Variant=Primary, State=Default'], ['Input', 'State=Default'], ['Card', 'Variant=Default'], ['Badge', 'Variant=Success'], ['Alert', 'Variant=Info']]) { const i = ctx.instance(s, v); if (i) f.appendChild(i) }
    ctx.stats.previews++;
  };
  if (ctx.cols.Semantic && ctx.modes.Semantic.Light) await makePreview('Light');
  if (ctx.cols.Semantic && ctx.modes.Semantic.Dark) await makePreview('Dark'); else ctx.notes.add('The Dark preview frame was skipped because the file has no Dark mode.');
  figma.viewport.scrollAndZoomIntoView([root]);
}

/* ---------- older zips: one tokens.json ---------- */
async function runLegacy(pack, ctx) {
  step = 'Older export';
  const t = pack.legacy, name = brandOf(pack);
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

/* Missing icons and swap problems are reported once, after the components are built. */
function reportBreakpoint(ctx) {
  if (!ctx.bpIssues.length) return;
  logPluginIssues(`${ctx.bpIssues.length} breakpoint binding issue(s):`, ctx.bpIssues);
  ctx.notes.add(`${ctx.bpIssues.length} breakpoint setting${ctx.bpIssues.length === 1 ? ' was' : 's were'} skipped (${ctx.bpIssues[0].node}: ${ctx.bpIssues[0].reason}). Details are in the Figma console under [plugin].`);
}
function reportIconNeeds(ctx) {
  const needed = [...ctx.iconNeeded.values()].map(x => ({ slot: x.slot, size: x.size, components: [...x.used].filter(Boolean).join(', ') }));
  if (needed.length || ctx.iconIssues.length) {
    logPluginIssues(`${needed.length} icon placeholder(s) in use, ${ctx.iconIssues.length} icon swap issue(s):`, needed.concat(ctx.iconIssues));
  }
  ctx.stats.iconPlaceholders = needed.length;
  if (needed.length) ctx.notes.add(`Icon Needed placeholders are in use for: ${needed.map(x => `${x.slot} ${x.size}px (${x.components})`).join(', ')}. Add these icons in Mambo Database and import again, or swap each instance.`);
  if (ctx.iconIssues.length) ctx.notes.add(`${ctx.iconIssues.length} icon swap propert${ctx.iconIssues.length === 1 ? 'y was' : 'ies were'} skipped (${ctx.iconIssues[0].component}: ${ctx.iconIssues[0].reason}). Details are in the Figma console under [plugin].`);
}

/* ---------- run ---------- */
async function run(msg) {
  step = 'Reading the zip';
  const pack = msg.pack; BRAND = brandOf(pack);
  const o = Object.assign({ variables: true, styles: true, components: true, icons: true, overview: true, wire: true }, msg.options);
  const ctx = { issues: [], iconSize: Number(o.iconSize) === 16 ? 16 : 24, wire: !!o.wire, pack, bpIssues: [], iconSlots: [], iconNeeded: new Map(), placeholders: new Map(), iconIssues: [], stats: { orphans: 0, iconsSkipped: 0, renamedPage: 0, doc: 0, varsAdded: 0, varsUpdated: 0, aliases: 0, unlinked: 0, textStyles: 0, effectStyles: 0, shadowUses: 0, sets: 0, variants: 0, previews: 0, icons: 0, binds: 0, replaced: 0, overview: 0 }, notes: new Set(), fonts: new Set(), missing: new Set(), reused: [], created: [], cols: {}, maps: {}, modes: {}, pages: {}, type: {}, textStyles: [], effectStyles: [], darkBlocked: false };
  const report = [];
  if (pack.legacy) {
    ctx.legacy = true; ctx.type = typeTable({});
    await runLegacy(pack, ctx);
    if (o.icons && (pack.icons || []).length) { await setupPages(ctx); ctx.textStyles = await figma.getLocalTextStylesAsync(); ctx.effectStyles = []; await buildIcons(pack, ctx); await figma.setCurrentPageAsync(ctx.pages.Icons) }
  } else {
    const d = pack.data;
    ctx.type = typeTable(d.styles);
    let iconsDone = false;
    if (o.components || o.icons || o.overview) await setupPages(ctx);
    if (o.variables) { await buildVariables(pack, ctx); await buildBreakpoints(pack, ctx) }
    await loadExisting(ctx); await loadBreakpoint(ctx);
    if (o.styles) { await buildStyles(pack, ctx); await buildAnimationStyles(pack, ctx) }
    ctx.textStyles = await figma.getLocalTextStylesAsync(); ctx.effectStyles = await figma.getLocalEffectStylesAsync();
    if (o.components) {
      step = 'Components';
      if (!ctx.maps.Component || !ctx.maps.Semantic) throw new Error('The components need the Semantic and Component variables. Tick Variables, or import the figma folder first.');
      /* icons come first so the components can use the real ones */
      if (o.icons && (pack.icons || []).length) { await buildIcons(pack, ctx); iconsDone = true }
      await buildComponents(pack, ctx);
      reportIconNeeds(ctx);
      if (ctx.wire) await wirePrototype(pack, ctx);
    }
    if (o.icons && (pack.icons || []).length && !iconsDone) await buildIcons(pack, ctx);
    if (o.overview && d.semL) await buildOverview(pack, ctx);
    reportBreakpoint(ctx);
    /* the documentation page is built last so its live counts are right */
    if (o.overview || o.components) await buildDoc(pack, ctx);
    if (ctx.pages['Design System']) await figma.setCurrentPageAsync(ctx.pages['Design System']);
  }
  const s = ctx.stats;
  if (s.varsAdded + s.varsUpdated) report.push(`Variables: ${s.varsAdded} added, ${s.varsUpdated} updated${ctx.created.length ? '. Created ' + ctx.created.join(', ') : ''}${ctx.reused.length ? '. Reused ' + ctx.reused.join(', ') : ''}. ${s.aliases} alias links${s.unlinked ? ', ' + s.unlinked + ' without a target' : ''}.`);
  if (s.textStyles || s.effectStyles || s.animStyles) report.push(`Styles: ${s.textStyles} text, ${s.effectStyles} shadow${s.animStyles ? ', ' + s.animStyles + ' animation' : ''}.`);
  if (s.sets) report.push(`Components: ${s.sets} component sets (${s.variants} variants) with ${s.binds} variable bindings, plus ${s.previews} theme preview frame${s.previews === 1 ? '' : 's'}${s.replaced ? '. Replaced the earlier generated section' : ''}.`);
  if (s.bpVars) report.push(`Breakpoint: ${s.bpModes} mode${s.bpModes === 1 ? '' : 's'}, ${s.bpVars} variables${s.bpBinds ? ', ' + s.bpBinds + ' responsive bindings' : ''}${s.bpFrames ? ', ' + s.bpFrames + ' responsive preview frames' : ''}.`);
  if (s.sets && (s.iconSwaps || s.iconPlaceholders)) report.push(`Component icons: ${s.iconSwaps || 0} swappable icon propert${s.iconSwaps === 1 ? 'y' : 'ies'}${s.iconPlaceholders ? ', ' + s.iconPlaceholders + ' Icon Needed placeholder' + (s.iconPlaceholders === 1 ? '' : 's') : ', every required icon found'}.`);
  if (s.icons) report.push(`Icons: ${s.icons} components at ${ctx.iconSize}px on the Icons page${s.iconsSkipped ? ', ' + s.iconsSkipped + ' skipped' : ''}.`);
  if (s.orphans) report.push(`Cleaned up ${s.orphans} loose variant component${s.orphans === 1 ? '' : 's'} from an earlier run.`);
  if (s.doc) report.push('Documentation on the Design System page.');
  if (s.reactions) report.push(`Prototype: ${s.reactions} reactions wired across ${s.wiredSets} component set${s.wiredSets === 1 ? '' : 's'}${s.overlays ? ' and a dialog overlay' : ''}. ${(s.wiredList || []).join(', ')}.`);
  if (s.overview) report.push('Colors, type, shadows, spacing, radii and the motion and prototype spec on the Overview page.');
  if (ctx.issues.length) {
    logPluginIssues(ctx.issues.length + ' variable scope issue(s):', ctx.issues);
    const names = ctx.issues.slice(0, 3).map(x => x.name).join(', ');
    ctx.notes.add(`${ctx.issues.length} variable scope${ctx.issues.length === 1 ? ' was' : 's were'} refused or adjusted (${names}${ctx.issues.length > 3 ? ', and ' + (ctx.issues.length - 3) + ' more' : ''}). Details are in the Figma console under [plugin].`);
  }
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
