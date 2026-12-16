/* A stand-in for the Figma dynamic-page Plugin API, strict where the real API is strict.
   It is used by scripts/verify-plugin.js. It is not Figma: it checks the calls the plugin makes. */
const NUM_FIELDS = new Set(['width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight', 'paddingLeft', 'paddingRight', 'paddingTop', 'paddingBottom', 'itemSpacing', 'counterAxisSpacing', 'topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius', 'strokeWeight', 'strokeTopWeight', 'strokeRightWeight', 'strokeBottomWeight', 'strokeLeftWeight', 'opacity', 'fontSize', 'letterSpacing', 'lineHeight']);
const VALID_SCOPES = new Set(['ALL_SCOPES', 'TEXT_CONTENT', 'CORNER_RADIUS', 'WIDTH_HEIGHT', 'GAP', 'ALL_FILLS', 'FRAME_FILL', 'SHAPE_FILL', 'TEXT_FILL', 'STROKE_COLOR', 'STROKE_FLOAT', 'EFFECT_FLOAT', 'EFFECT_COLOR', 'OPACITY', 'FONT_FAMILY', 'FONT_STYLE', 'FONT_WEIGHT', 'FONT_SIZE', 'LINE_HEIGHT', 'LETTER_SPACING', 'PARAGRAPH_SPACING', 'PARAGRAPH_INDENT']);
const fail = m => { throw new Error(m) };

function createFigma(opts = {}) {
  const o = Object.assign({ maxModes: 4, installedFonts: [['Inter', 'Regular'], ['Inter', 'Medium'], ['Inter', 'Semi Bold'], ['Inter', 'Bold']], pages: ['Page 1'] }, opts);
  let seq = 0; const nid = p => p + ':' + (++seq);
  const loaded = new Set(), calls = {};
  const hit = k => { calls[k] = (calls[k] || 0) + 1 };

  /* variables */
  const collections = [], variables = [];
  const modeOf = (col, id) => col.modes.find(m => m.modeId === id);
  function makeCollection(name) {
    const col = { id: nid('VariableCollectionId'), name, modes: [{ modeId: nid('mode'), name: 'Mode 1' }], variableIds: [], hiddenFromPublishing: false,
      get defaultModeId() { return col.modes[0].modeId },
      addMode(n) { hit('addMode'); if (o.addModeThrows) fail('Limited to 1 modes only'); if (col.modes.length >= o.maxModes) fail('Limited to ' + o.maxModes + ' modes only'); if (col.modes.some(m => m.name === n)) fail('Duplicate mode name'); const m = { modeId: nid('mode'), name: n }; col.modes.push(m); variables.filter(v => v.variableCollectionId === col.id).forEach(v => { v.valuesByMode[m.modeId] = undefined }); return m.modeId },
      renameMode(id, n) { const m = modeOf(col, id) || fail('No such mode'); m.name = n },
      removeMode(id) { col.modes = col.modes.filter(m => m.modeId !== id) },
      remove() { collections.splice(collections.indexOf(col), 1) } };
    return col;
  }
  const variablesApi = {
    async getLocalVariableCollectionsAsync() { return collections.slice() },
    async getLocalVariablesAsync(type) { return variables.filter(v => !type || v.resolvedType === type) },
    createVariableCollection(name) { hit('createVariableCollection'); const c = makeCollection(name); collections.push(c); return c },
    createVariable(name, collection, type) {
      if (typeof collection === 'string') fail('createVariable needs the VariableCollection object, not an id string');
      if (!collection || !collections.includes(collection)) fail('createVariable: unknown collection');
      if (!['COLOR', 'FLOAT', 'STRING', 'BOOLEAN'].includes(type)) fail('createVariable: bad type ' + type);
      if (variables.some(v => v.variableCollectionId === collection.id && v.name === name)) fail('Duplicate variable name ' + name);
      hit('createVariable');
      const v = { id: nid('VariableID'), name, resolvedType: type, variableCollectionId: collection.id, valuesByMode: {}, scopes: ['ALL_SCOPES'], hiddenFromPublishing: false, codeSyntax: {},
        setValueForMode(modeId, value) {
          if (!modeOf(collection, modeId)) fail('setValueForMode: mode does not belong to the collection of ' + name);
          if (value && value.type === 'VARIABLE_ALIAS') { if (!variables.some(x => x.id === value.id)) fail('Alias target missing for ' + name); const t = variables.find(x => x.id === value.id); if (t.resolvedType !== type) fail('Alias type mismatch for ' + name); if (t.variableCollectionId === collection.id) fail('Alias inside one collection for ' + name); v.valuesByMode[modeId] = value; return }
          if (type === 'COLOR' && !(value && ['r', 'g', 'b'].every(k => typeof value[k] === 'number' && value[k] >= 0 && value[k] <= 1))) fail('Bad COLOR value for ' + name + ': ' + JSON.stringify(value));
          if (type === 'FLOAT' && !(typeof value === 'number' && isFinite(value))) fail('Bad FLOAT value for ' + name);
          if (type === 'STRING' && typeof value !== 'string') fail('Bad STRING value for ' + name);
          if (type === 'BOOLEAN' && typeof value !== 'boolean') fail('Bad BOOLEAN value for ' + name);
          v.valuesByMode[modeId] = value;
        },
        setVariableCodeSyntax(platform, value) { if (!['WEB', 'ANDROID', 'iOS'].includes(platform)) fail('Bad code syntax platform ' + platform); if (typeof value !== 'string' || !value) fail('Bad code syntax value'); v.codeSyntax[platform] = value },
        remove() { variables.splice(variables.indexOf(v), 1) } };
      let scopes = ['ALL_SCOPES'];
      Object.defineProperty(v, 'scopes', { get: () => scopes, set: s => { if (!Array.isArray(s) || !s.length) fail('Variable scopes must be a non-empty array'); s.forEach(x => { if (!VALID_SCOPES.has(x)) fail('Bad scope ' + x) }); const ok = { COLOR: /FILL|STROKE|EFFECT_COLOR|ALL_SCOPES/, FLOAT: /CORNER|WIDTH|GAP|STROKE_FLOAT|EFFECT_FLOAT|OPACITY|FONT_SIZE|FONT_WEIGHT|LINE_HEIGHT|LETTER|PARAGRAPH|ALL_SCOPES/, STRING: /TEXT_CONTENT|FONT_FAMILY|FONT_STYLE|ALL_SCOPES/, BOOLEAN: /ALL_SCOPES/ }[type]; s.forEach(x => { if (!ok.test(x)) fail('Scope ' + x + ' is not valid for ' + type) }); scopes = s.slice() } });
      variables.push(v); collection.variableIds.push(v.id); return v;
    },
    createVariableAlias(v) { if (!v || typeof v !== 'object' || !v.id) fail('createVariableAlias needs a Variable object'); hit('createVariableAlias'); return { type: 'VARIABLE_ALIAS', id: v.id } },
    setBoundVariableForPaint(paint, field, v) {
      if (!paint || paint.type !== 'SOLID') fail('setBoundVariableForPaint: only SOLID paints');
      if (field !== 'color') fail('setBoundVariableForPaint: field must be color');
      if (!v || typeof v !== 'object' || v.resolvedType !== 'COLOR') fail('setBoundVariableForPaint needs a COLOR Variable object');
      hit('setBoundVariableForPaint'); return Object.assign({}, paint, { boundVariables: { color: { type: 'VARIABLE_ALIAS', id: v.id } } });
    },
  };

  /* styles */
  const textStyles = [], effectStyles = [];
  const mkStyle = (kind, list) => { const s = { id: nid('S'), type: kind, name: 'Style', remove() { list.splice(list.indexOf(s), 1) } }; if (kind === 'TEXT') { let fn = { family: 'Inter', style: 'Regular' }; Object.defineProperty(s, 'fontName', { get: () => fn, set: f => { if (!loaded.has(f.family + '|' + f.style)) fail('Cannot set fontName of style ' + s.name + ': font ' + f.family + ' ' + f.style + ' not loaded'); fn = f } }); s.fontSize = 12; s.lineHeight = { unit: 'AUTO' }; s.letterSpacing = { value: 0, unit: 'PIXELS' }; } else s.effects = []; list.push(s); return s };

  /* nodes */
  const byId = new Map();
  function node(type, extra) {
    const n = Object.assign({ id: nid('N'), type, name: type, children: [], parent: null, boundVariables: {}, pluginData: {}, explicitModes: {}, removed: false, visible: true, layoutMode: 'NONE', x: 0, y: 0, width: 100, height: 100, opacity: 1, effectStyleId: '', textStyleId: '' }, extra);
    let fills = [], strokes = [];
    const checkPaints = (a, what) => { if (!Array.isArray(a)) fail(what + ' must be an array'); a.forEach(p => { if (!p || !p.type) fail('Bad paint'); if (p.type === 'SOLID' && !(p.color && typeof p.color.r === 'number')) fail('Bad SOLID paint color'); if (p.boundVariables && p.boundVariables.color && !variables.some(v => v.id === p.boundVariables.color.id)) fail('Paint bound to unknown variable') }); return a.slice() };
    Object.defineProperty(n, 'fills', { get: () => fills, set: a => { fills = checkPaints(a, 'fills') }, enumerable: true });
    Object.defineProperty(n, 'strokes', { get: () => strokes, set: a => { strokes = checkPaints(a, 'strokes') }, enumerable: true });
    let radius = 0; Object.defineProperty(n, 'cornerRadius', { get: () => radius, set: v => { if (typeof v !== 'number') fail('cornerRadius must be a number'); radius = v }, enumerable: true });
    n.resize = (w, h) => { if (!(w >= 0 && h >= 0)) fail('resize: bad size'); n.width = w; n.height = h };
    n.appendChild = c => { if (c.removed) fail('appendChild: node was removed'); if (c.parent) c.parent.children.splice(c.parent.children.indexOf(c), 1); c.parent = n; n.children.push(c) };
    n.remove = () => { if (n.parent) n.parent.children.splice(n.parent.children.indexOf(n), 1); n.parent = null; const mark = x => { x.removed = true; x.children.forEach(mark) }; mark(n); hit('remove') };
    n.findAll = f => { const r = []; (function w(x) { x.children.forEach(c => { if (!f || f(c)) r.push(c); w(c) }) })(n); return r };
    n.findOne = f => n.findAll(f)[0] || null;
    n.setPluginData = (k, v) => { n.pluginData[k] = String(v) }; n.getPluginData = k => n.pluginData[k] || '';
    n.setBoundVariable = (field, v) => {
      if (field === 'cornerRadius') fail("setBoundVariable: 'cornerRadius' is not bindable, bind topLeftRadius, topRightRadius, bottomLeftRadius and bottomRightRadius");
      if (field === 'fills' || field === 'strokes') fail('setBoundVariable: use setBoundVariableForPaint for ' + field);
      if (typeof v === 'string') fail('setBoundVariable needs a Variable object, not an id string');
      if (!v || !v.id || !variables.includes(v)) fail('setBoundVariable: unknown variable');
      if (!NUM_FIELDS.has(field)) fail('setBoundVariable: unsupported field ' + field);
      if (v.resolvedType !== 'FLOAT') fail('setBoundVariable: ' + field + ' needs a FLOAT variable, got ' + v.resolvedType);
      if (/Radius$/.test(field) && !['RECTANGLE', 'FRAME', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE', 'ELLIPSE'].includes(n.type)) fail('radius on ' + n.type);
      n.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id }; hit('setBoundVariable');
    };
    n.setExplicitVariableModeForCollection = (col, modeId) => {
      if (typeof col === 'string') fail('setExplicitVariableModeForCollection needs the VariableCollection object');
      if (!collections.includes(col)) fail('setExplicitVariableModeForCollection: unknown collection');
      if (!modeOf(col, modeId)) fail('setExplicitVariableModeForCollection: mode not in collection');
      n.explicitModes[col.id] = modeId; hit('setExplicitVariableModeForCollection');
    };
    n.setEffectStyleIdAsync = async id => { if (!effectStyles.some(s => s.id === id)) fail('Unknown effect style'); n.effectStyleId = id };
    byId.set(n.id, n); return n;
  }
  function textNode() {
    const n = node('TEXT', { characters: '', fontSize: 12, textAutoResize: 'WIDTH_AND_HEIGHT' });
    let fn = { family: 'Inter', style: 'Regular' }, chars = '';
    const need = () => { if (!loaded.has(fn.family + '|' + fn.style)) fail('Cannot write to a text node with an unloaded font: ' + fn.family + ' ' + fn.style) };
    Object.defineProperty(n, 'fontName', { get: () => fn, set: f => { if (!loaded.has(f.family + '|' + f.style)) fail('Font not loaded: ' + f.family + ' ' + f.style); fn = f }, enumerable: true });
    Object.defineProperty(n, 'characters', { get: () => chars, set: v => { need(); chars = String(v) }, enumerable: true });
    n.setTextStyleIdAsync = async id => { if (!textStyles.some(s => s.id === id)) fail('Unknown text style'); n.textStyleId = id };
    return n;
  }
  const frameLike = (type, extra) => node(type, Object.assign({ primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO', itemSpacing: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0, clipsContent: true }, extra));
  const cloneInto = (src, parent) => { const c = src.type === 'TEXT' ? textNode() : node(src.type === 'INSTANCE' ? 'FRAME' : src.type === 'COMPONENT' ? 'FRAME' : src.type); Object.keys(src).forEach(k => { if (!['id', 'parent', 'children', 'fills', 'strokes', 'boundVariables', 'pluginData', 'explicitModes', 'removed', 'characters', 'fontName', 'type', 'resize', 'appendChild', 'remove', 'findAll', 'findOne', 'setPluginData', 'getPluginData', 'setBoundVariable', 'setExplicitVariableModeForCollection', 'setEffectStyleIdAsync', 'setTextStyleIdAsync', 'createInstance', 'description', 'defaultVariant', 'variantGroupProperties', 'mainComponent'].includes(k) && typeof src[k] !== 'function') c[k] = src[k] }); if (src.type === 'TEXT') { c.fontName = src.fontName; c.characters = src.characters } c.fills = src.fills; c.strokes = src.strokes; c.boundVariables = JSON.parse(JSON.stringify(src.boundVariables)); c.name = src.name; src.children.forEach(k => cloneInto(k, c)); if (parent) parent.appendChild(c); return c };
  function component() { const c = frameLike('COMPONENT', { description: '' }); c.createInstance = () => { const i = cloneInto(c, null); i.type = 'INSTANCE'; i.mainComponent = c; i.name = c.name; hit('createInstance'); return i }; return c }

  const pages = [];
  function makePage(name) { const p = node('PAGE', { name }); p.loadAsync = async () => { p.loaded = true }; p.loaded = false; pages.push(p); return p }
  o.pages.forEach(makePage);
  const root = node('DOCUMENT', { name: 'Document' }); pages.forEach(p => { p.parent = root; root.children.push(p) });
  let current = pages[0]; current.loaded = true;
  const place = n => { current.appendChild(n); return n };

  const figma = {
    __calls: calls, __loaded: loaded, __textStyles: textStyles, __effectStyles: effectStyles, __collections: collections, __variables: variables, __messages: [], __notifications: [], __closed: false,
    root, variables: variablesApi,
    get currentPage() { return current },
    async setCurrentPageAsync(p) { if (!pages.includes(p)) fail('setCurrentPageAsync: unknown page'); current = p; p.loaded = true },
    createPage() { const p = makePage('Page ' + (pages.length + 1)); p.parent = root; root.children.push(p); return p },
    showUI() { }, notify(m) { figma.__notifications.push(m) }, closePlugin() { figma.__closed = true },
    ui: { onmessage: null, postMessage(m) { figma.__messages.push(m) } }, viewport: { scrollAndZoomIntoView() { } },
    async loadFontAsync(f) { if (!f || !f.family || !f.style) fail('loadFontAsync: bad font'); if (!o.installedFonts.some(x => x[0] === f.family && x[1] === f.style)) fail('The font "' + f.family + ' ' + f.style + '" could not be loaded'); loaded.add(f.family + '|' + f.style); hit('loadFontAsync') },
    createFrame() { return place(frameLike('FRAME')) }, createRectangle() { return place(node('RECTANGLE')) }, createEllipse() { return place(node('ELLIPSE')) },
    createText() { return place(textNode()) }, createComponent() { return place(component()) },
    createNodeFromSvg(svg) { if (!/<svg[\s>]/.test(svg)) fail('createNodeFromSvg: not an svg'); const f = place(frameLike('FRAME', { name: 'svg' })), v = node('VECTOR'); v.name = 'Vector'; f.appendChild(v); return f },
    createComponentFromNode(n) { const c = component(); Object.keys(n).forEach(k => { if (['x', 'y', 'width', 'height', 'layoutMode'].includes(k)) c[k] = n[k] }); n.children.slice().forEach(k => c.appendChild(k)); n.remove(); place(c); return c },
    combineAsVariants(nodes, parent) {
      if (!nodes || !nodes.length) fail('combineAsVariants: no nodes'); if (!parent) fail('combineAsVariants needs a parent');
      nodes.forEach(n => { if (n.type !== 'COMPONENT') fail('combineAsVariants: ' + n.name + ' is not a component') });
      const props = n => n.name.split(',').map(s => s.trim()).map(s => { const i = s.indexOf('='); if (i < 1) fail('Variant name must be Property=Value: ' + n.name); return [s.slice(0, i), s.slice(i + 1)] });
      const keys = props(nodes[0]).map(x => x[0]).join('|'), seen = new Set();
      nodes.forEach(n => { if (props(n).map(x => x[0]).join('|') !== keys) fail('Inconsistent variant properties: ' + n.name); if (seen.has(n.name)) fail('Duplicate variant ' + n.name); seen.add(n.name) });
      const set = frameLike('COMPONENT_SET', { description: '' });
      set.variantGroupProperties = {}; props(nodes[0]).forEach(([k]) => { set.variantGroupProperties[k] = { values: [...new Set(nodes.map(n => props(n).find(p => p[0] === k)[1]))] } });
      nodes.forEach(n => set.appendChild(n)); set.defaultVariant = nodes[0]; parent.appendChild(set); hit('combineAsVariants'); return set;
    },
    createTextStyle() { return mkStyle('TEXT', textStyles) }, createEffectStyle() { return mkStyle('EFFECT', effectStyles) },
    async getLocalTextStylesAsync() { return textStyles.slice() }, async getLocalEffectStylesAsync() { return effectStyles.slice() },
    mixed: Symbol('mixed'),
  };
  /* the old synchronous accessors do not exist under dynamic-page access */
  ['getLocalTextStyles', 'getLocalEffectStyles', 'getLocalPaintStyles'].forEach(k => { figma[k] = () => fail(k + ' is not available with documentAccess dynamic-page. Use ' + k.replace('Local', 'Local') + 'Async') });
  variablesApi.getLocalVariableCollections = () => fail('use getLocalVariableCollectionsAsync'); variablesApi.getLocalVariables = () => fail('use getLocalVariablesAsync');
  return figma;
}
const walk = (n, f) => { f(n); n.children.forEach(c => walk(c, f)) };
module.exports = { createFigma, walk };
