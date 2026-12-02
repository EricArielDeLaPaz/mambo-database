/* Mambo Database Importer: adds a design system exported from Mambo Database to the open Figma file.
   It reads only what the interface sends it (the files from your zip). It makes no network requests. */
figma.showUI(__html__, { width: 360, height: 520, themeColors: true });

const hexToRgb = h => { h = String(h).replace('#', ''); if (h.length === 3) h = h.replace(/(.)/g, '$1$1'); const n = parseInt(h.slice(0, 6), 16); return { r: ((n >> 16) & 255) / 255, g: ((n >> 8) & 255) / 255, b: (n & 255) / 255 } };
const px = v => parseFloat(String(v)) || 0;
const rgbaParts = s => { const m = /rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+))?/.exec(s || ''); return m ? { r: +m[1] / 255, g: +m[2] / 255, b: +m[3] / 255, a: m[4] === undefined ? 1 : +m[4] } : { r: 0, g: 0, b: 0, a: 0.2 } };
const pretty = k => k.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const WEIGHT = { 100: ['Thin'], 200: ['ExtraLight', 'Extra Light'], 300: ['Light'], 400: ['Regular'], 500: ['Medium'], 600: ['SemiBold', 'Semi Bold'], 700: ['Bold'], 800: ['ExtraBold', 'Extra Bold'], 900: ['Black'] };

async function upsertCollection(name) {
  const all = await figma.variables.getLocalVariableCollectionsAsync();
  return all.find(c => c.name === name) || figma.variables.createVariableCollection(name);
}
async function upsertVariables(col, entries) {
  const existing = (await figma.variables.getLocalVariablesAsync()).filter(v => v.variableCollectionId === col.id);
  const mode = col.modes[0].modeId; let made = 0, updated = 0;
  for (const [name, type, value] of entries) {
    let v = existing.find(x => x.name === name && x.resolvedType === type);
    if (v) updated++; else { v = figma.variables.createVariable(name, col, type); made++ }
    v.setValueForMode(mode, value);
  }
  return { made, updated };
}
async function loadFont(family, weight) {
  for (const style of (WEIGHT[weight] || ['Regular'])) {
    try { await figma.loadFontAsync({ family, style }); return { family, style } } catch (e) { /* try the next style */ }
  }
  try { await figma.loadFontAsync({ family, style: 'Regular' }); return { family, style: 'Regular', fallback: 'weight' } } catch (e) { /* not installed */ }
  await figma.loadFontAsync({ family: 'Inter', style: 'Regular' }); return { family: 'Inter', style: 'Regular', fallback: 'family' };
}

async function run(pack) {
  const t = pack.tokens || {}, name = pack.name || 'Mambo Database', report = [], notes = [];
  const col = await upsertCollection(name);

  /* colors, spacing and radii become variables */
  const entries = [];
  Object.entries(t.color || {}).forEach(([k, v]) => entries.push(['color/' + k, 'COLOR', Object.assign(hexToRgb(v.$value), { a: 1 })]));
  if (t.spacing && t.spacing.base) entries.push(['spacing/base', 'FLOAT', px(t.spacing.base.$value)]);
  Object.entries(t.radius || {}).forEach(([k, v]) => entries.push(['radius/' + k, 'FLOAT', px(v.$value)]));
  const vr = await upsertVariables(col, entries);
  report.push(`${vr.made} variables added, ${vr.updated} updated (colors, spacing, corner radius).`);

  /* shadows become effect styles */
  const existingFx = await figma.getLocalEffectStylesAsync(); let fx = 0;
  for (const [k, v] of Object.entries(t.shadow || {})) {
    const sh = v.$value, st = existingFx.find(s => s.name === 'shadow/' + k) || figma.createEffectStyle();
    st.name = 'shadow/' + k;
    st.effects = [{ type: 'DROP_SHADOW', color: rgbaParts(sh.color), offset: { x: px(sh.offsetX), y: px(sh.offsetY) }, radius: px(sh.blur), spread: px(sh.spread), visible: true, blendMode: 'NORMAL' }]; fx++;
  }
  if (fx) report.push(`${fx} shadow style${fx > 1 ? 's' : ''}.`);

  /* fonts become text styles, one per weight */
  const existingTx = await figma.getLocalTextStylesAsync(); let tx = 0;
  for (const [k, v] of Object.entries(t.typography || {})) {
    const family = v.fontFamily && v.fontFamily.$value; if (!family) continue;
    const weights = (v.fontWeight && v.fontWeight.$value) || [400];
    for (const w of weights) {
      const f = await loadFont(family, w); if (f.fallback === 'family') notes.push(`${family} is not installed here, so Inter was used for ${w}. Install the font and run the plugin again.`);
      else if (f.fallback) notes.push(`${family} has no ${w} weight here, so Regular was used. Install the weight and run the plugin again.`);
      const sname = `${v.$description || pretty(k)}/${w}`, st = existingTx.find(s => s.name === sname) || figma.createTextStyle();
      st.name = sname; st.fontName = { family: f.family, style: f.style }; st.fontSize = 16; tx++;
    }
  }
  if (tx) { report.push(`${tx} text style${tx > 1 ? 's' : ''} (size set to 16, since tokens do not carry sizes).`) }

  /* icons become components */
  let ic = 0; const existingComps = figma.root.findAll ? [] : [];
  for (const i of pack.icons || []) {
    try {
      const node = figma.createNodeFromSvg(i.svg), comp = figma.createComponentFromNode(node); comp.name = 'icons/' + i.name; ic++;
    } catch (e) { notes.push(`Icon ${i.name} could not be read.`) }
  }
  if (ic) report.push(`${ic} icon component${ic > 1 ? 's' : ''}. Running the plugin again adds new copies of icons.`);

  /* an overview frame so the result is visible */
  const swatches = Object.entries(t.color || {});
  if (swatches.length) {
    const font = await loadFont('Inter', 400);
    const frame = figma.createFrame(); frame.name = name + ' colors'; frame.layoutMode = 'HORIZONTAL'; frame.layoutWrap = 'WRAP';
    frame.itemSpacing = 16; frame.counterAxisSpacing = 16; frame.paddingLeft = frame.paddingRight = frame.paddingTop = frame.paddingBottom = 24;
    frame.resize(640, 100); frame.counterAxisSizingMode = 'AUTO'; frame.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
    for (const [k, v] of swatches) {
      const card = figma.createFrame(); card.name = k; card.layoutMode = 'VERTICAL'; card.itemSpacing = 8; card.fills = []; card.counterAxisSizingMode = 'AUTO'; card.primaryAxisSizingMode = 'AUTO';
      const r = figma.createRectangle(); r.resize(96, 64); r.cornerRadius = 8; r.fills = [{ type: 'SOLID', color: hexToRgb(v.$value) }]; r.strokes = [{ type: 'SOLID', color: { r: 0.8, g: 0.8, b: 0.8 } }]; r.strokeWeight = 1;
      const tn = figma.createText(); tn.fontName = { family: font.family, style: font.style }; tn.fontSize = 12; tn.characters = pretty(k) + '\n' + String(v.$value).toUpperCase(); tn.fills = [{ type: 'SOLID', color: { r: 0.1, g: 0.1, b: 0.1 } }];
      card.appendChild(r); card.appendChild(tn); frame.appendChild(card);
    }
    figma.currentPage.appendChild(frame); figma.viewport.scrollAndZoomIntoView([frame]);
    report.push('A color overview frame on the current page.');
  }
  return { report, notes };
}

figma.ui.onmessage = async msg => {
  if (msg.type === 'close') { figma.closePlugin(); return }
  if (msg.type !== 'import') return;
  try { const out = await run(msg.pack); figma.ui.postMessage({ type: 'done', report: out.report, notes: out.notes }); figma.notify('Design system added') }
  catch (e) { figma.ui.postMessage({ type: 'error', message: String(e && e.message || e) }) }
};
