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
      const v = { id: nid('VariableID'), name, resolvedType: type, variableCollectionId: collection.id, valuesByMode: {}, scopes: ['ALL_SCOPES'], hiddenFromPublishing: false,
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
      const cs = {}; Object.defineProperty(v, 'codeSyntax', { get: () => cs, set: () => { throw new TypeError('no setter for property codeSyntax') }, enumerable: true });
      ['id', 'resolvedType', 'variableCollectionId', 'valuesByMode'].forEach(k => { const val = v[k]; Object.defineProperty(v, k, { get: () => val, set: () => { throw new TypeError('no setter for property ' + k) }, enumerable: true }) });
      Object.preventExtensions(v); variables.push(v); collection.variableIds.push(v.id); return v;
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

  /* nodes. Like Figma's runtime: some properties are read-only (assigning throws "no setter for property"),
     unknown properties cannot be added, and FILL sizing needs an Auto Layout parent. */
  const byId = new Map();
  const READONLY = ['id', 'type', 'parent', 'children', 'boundVariables', 'width', 'height', 'effectStyleId', 'textStyleId', 'fillStyleId', 'strokeStyleId', 'gridStyleId', 'vectorNetwork', 'mainComponent', 'variantGroupProperties', 'defaultVariant', 'removed'];
  const WRITABLE = { topLeftRadius: 0, topRightRadius: 0, bottomLeftRadius: 0, bottomRightRadius: 0, name: '', visible: true, locked: false, x: 0, y: 0, rotation: 0, opacity: 1, blendMode: 'PASS_THROUGH', clipsContent: true, layoutMode: 'NONE', layoutWrap: 'NO_WRAP', primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO', primaryAxisAlignItems: 'MIN', counterAxisAlignItems: 'MIN', counterAxisAlignContent: 'AUTO', itemSpacing: 0, counterAxisSpacing: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0, minWidth: null, maxWidth: null, minHeight: null, maxHeight: null, layoutAlign: 'INHERIT', layoutGrow: 0, layoutPositioning: 'AUTO', strokeWeight: 1, strokeTopWeight: 1, strokeRightWeight: 1, strokeBottomWeight: 1, strokeLeftWeight: 1, strokeAlign: 'INSIDE', effects: [], constraints: { horizontal: 'MIN', vertical: 'MIN' }, description: '' };
  const TEXT_PROPS = { fontSize: 12, textAlignVertical: 'TOP', textAutoResize: 'WIDTH_AND_HEIGHT', lineHeight: { unit: 'AUTO' }, letterSpacing: { value: 0, unit: 'PIXELS' }, textAlignHorizontal: 'LEFT' };
  /* the enum values Figma accepts, with Figma's own wording for the error */
  const ENUMS = { layoutMode: ['NONE', 'HORIZONTAL', 'VERTICAL'], primaryAxisAlignItems: ['MIN', 'MAX', 'CENTER', 'SPACE_BETWEEN'], counterAxisAlignItems: ['MIN', 'MAX', 'CENTER', 'BASELINE'], primaryAxisSizingMode: ['FIXED', 'AUTO'], counterAxisSizingMode: ['FIXED', 'AUTO'], layoutWrap: ['NO_WRAP', 'WRAP'], counterAxisAlignContent: ['AUTO', 'SPACE_BETWEEN'], textAlignHorizontal: ['LEFT', 'CENTER', 'RIGHT', 'JUSTIFIED'], textAlignVertical: ['TOP', 'CENTER', 'BOTTOM'], textAutoResize: ['NONE', 'WIDTH_AND_HEIGHT', 'HEIGHT', 'TRUNCATE'], strokeAlign: ['CENTER', 'INSIDE', 'OUTSIDE'], layoutPositioning: ['AUTO', 'ABSOLUTE'], layoutSizingHorizontal: ['FIXED', 'HUG', 'FILL'], layoutSizingVertical: ['FIXED', 'HUG', 'FILL'] };
  const FRAMEY = ['FRAME', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE'];
  function enumCheck(k, x, n, type) {
    const list = ENUMS[k]; if (!list) return;
    if (!list.includes(x)) fail(`in set_${k}: Property "${k}" failed validation: Invalid option: expected one of ${list.map(v => '"' + v + '"').join('|')}`);
    if (/^(layoutMode|primaryAxis|counterAxis|layoutWrap|layoutPositioning)/.test(k) && !FRAMEY.includes(type) && k !== 'layoutPositioning') fail(`in set_${k}: ${k} is only available on frames, components and instances, not ${type}`);
    if (k === 'counterAxisAlignItems' && x === 'BASELINE' && n.layoutMode !== 'HORIZONTAL') fail('in set_counterAxisAlignItems: BASELINE needs a HORIZONTAL Auto Layout frame');
    if (k === 'counterAxisAlignContent' && x !== 'AUTO' && n.layoutWrap !== 'WRAP') fail('in set_counterAxisAlignContent: needs layoutWrap WRAP');
    if (k === 'layoutWrap' && x === 'WRAP' && n.layoutMode !== 'HORIZONTAL') fail('in set_layoutWrap: needs a HORIZONTAL Auto Layout frame');
    if (/^text/.test(k) && type !== 'TEXT') fail(`in set_${k}: only text nodes have ${k}`);
    if (k === 'layoutSizingHorizontal' || k === 'layoutSizingVertical') {
      if (x === 'HUG' && !(type === 'TEXT' || (FRAMEY.includes(type) && n.layoutMode !== 'NONE'))) fail(`in set_${k}: HUG is only valid on text and Auto Layout frames, not ${type} (${n.name})`);
      if (x === 'FILL' && !(n.__own.parent && ['HORIZONTAL', 'VERTICAL'].includes(n.__own.parent.layoutMode)) && n.layoutPositioning !== 'ABSOLUTE') fail('FILL needs the node to be inside an Auto Layout parent: append it first (' + n.name + ')');
    }
  }
  const noSetter = k => () => { throw new TypeError('no setter for property ' + k) };
  function node(type, extra) {
    const n = {}, own = { id: nid('N'), type, parent: null, children: [], boundVariables: {}, width: 100, height: 100, effectStyleId: '', textStyleId: '', fillStyleId: '', strokeStyleId: '', gridStyleId: '', vectorNetwork: { vertices: [], segments: [] }, removed: false };
    const pluginData = {}, explicitModes = {};
    READONLY.forEach(k => Object.defineProperty(n, k, { get: () => own[k], set: noSetter(k), enumerable: true, configurable: false }));
    const defaults = Object.assign({}, WRITABLE, type === 'TEXT' ? TEXT_PROPS : {}, extra || {});
    /* writable properties are plain; a few are validated */
    Object.keys(defaults).forEach(k => { let v = defaults[k]; Object.defineProperty(n, k, { get: () => v, set: x => { enumCheck(k, x, n, type); if (k === 'counterAxisSpacing' && n.layoutWrap !== 'WRAP') fail('counterAxisSpacing needs layoutWrap WRAP'); if (k === 'clipsContent' && !['FRAME', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE'].includes(type)) fail('clipsContent on ' + type); if (/^(itemSpacing|padding|counterAxisSpacing)/.test(k) && !['FRAME', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE'].includes(type)) fail(k + ' on ' + type); if (k === 'name' && typeof x !== 'string') fail('name must be a string'); if ((k === 'x' || k === 'y') && !isFinite(x)) fail(k + ' must be a number'); v = x }, enumerable: true, configurable: false }) });
    /* sizing along the layout: FILL and HUG need the right kind of parent */
    ['layoutSizingHorizontal', 'layoutSizingVertical'].forEach(k => { let v = 'FIXED'; Object.defineProperty(n, k, { get: () => v, set: x => { enumCheck(k, x, n, type); v = x }, enumerable: true }) });
    let fills = [], strokes = [], radius = 0;
    const checkPaints = (a, what) => { if (!Array.isArray(a)) fail(what + ' must be an array'); a.forEach(p => { if (!p || !p.type) fail('Bad paint'); if (p.type === 'SOLID' && !(p.color && typeof p.color.r === 'number')) fail('Bad SOLID paint color'); if (p.boundVariables && p.boundVariables.color && !variables.some(x => x.id === p.boundVariables.color.id)) fail('Paint bound to unknown variable') }); return a.slice() };
    Object.defineProperty(n, 'fills', { get: () => fills, set: a => { fills = checkPaints(a, 'fills') }, enumerable: true });
    Object.defineProperty(n, 'strokes', { get: () => strokes, set: a => { strokes = checkPaints(a, 'strokes') }, enumerable: true });
    Object.defineProperty(n, 'cornerRadius', { get: () => radius, set: x => { if (typeof x !== 'number') fail('cornerRadius must be a number'); radius = x }, enumerable: true });
    const def = (k, f) => Object.defineProperty(n, k, { value: f, writable: false, enumerable: false });
    def('resize', (w, h) => { if (!(w >= 0.01 && h >= 0.01)) fail('resize: bad size ' + w + 'x' + h); own.width = w; own.height = h; if (own.parent && own.parent.layoutMode !== 'NONE') { /* resizing takes the node out of FILL and HUG on both axes in the mock, like Figma for fixed sizes */ } });
    def('appendChild', c => { if (c.removed) fail('appendChild: node was removed'); if (c === n) fail('appendChild: node cannot hold itself'); if (c.type === 'PAGE' || c.type === 'DOCUMENT') fail('appendChild: bad child'); if (['TEXT', 'RECTANGLE', 'ELLIPSE', 'VECTOR'].includes(type)) fail('appendChild: ' + type + ' cannot have children'); const o = c.__own; if (o.parent) o.parent.children.splice(o.parent.children.indexOf(c), 1); o.parent = n; own.children.push(c) });
    def('remove', () => { if (own.parent) own.parent.children.splice(own.parent.children.indexOf(n), 1); own.parent = null; const mark = x => { x.__own.removed = true; x.children.forEach(mark) }; mark(n); hit('remove') });
    def('findAll', f => { const r = []; (function w(x) { x.children.forEach(c => { if (!f || f(c)) r.push(c); w(c) }) })(n); return r });
    def('findOne', f => n.findAll(f)[0] || null);
    def('setPluginData', (k, v) => { pluginData[k] = String(v) }); def('getPluginData', k => pluginData[k] || '');
    def('setBoundVariable', (field, v) => {
      if (field === 'cornerRadius') fail("setBoundVariable: 'cornerRadius' is not bindable, bind topLeftRadius, topRightRadius, bottomLeftRadius and bottomRightRadius");
      if (field === 'fills' || field === 'strokes') fail('setBoundVariable: use setBoundVariableForPaint for ' + field);
      if (typeof v === 'string') fail('setBoundVariable needs a Variable object, not an id string');
      if (!v || !v.id || !variables.includes(v)) fail('setBoundVariable: unknown variable');
      if (!NUM_FIELDS.has(field)) fail('setBoundVariable: unsupported field ' + field);
      if (v.resolvedType !== 'FLOAT') fail('setBoundVariable: ' + field + ' needs a FLOAT variable, got ' + v.resolvedType);
      if (/Radius$/.test(field) && !['RECTANGLE', 'FRAME', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE', 'ELLIPSE'].includes(type)) fail('radius on ' + type);
      own.boundVariables[field] = { type: 'VARIABLE_ALIAS', id: v.id }; hit('setBoundVariable');
    });
    def('setExplicitVariableModeForCollection', (col, modeId) => {
      if (typeof col === 'string') fail('setExplicitVariableModeForCollection needs the VariableCollection object');
      if (!collections.includes(col)) fail('setExplicitVariableModeForCollection: unknown collection');
      if (!modeOf(col, modeId)) fail('setExplicitVariableModeForCollection: mode not in collection');
      explicitModes[col.id] = modeId; hit('setExplicitVariableModeForCollection');
    });
    Object.defineProperty(n, 'explicitModes', { get: () => explicitModes, enumerable: false });
    def('setEffectStyleIdAsync', async id => { if (!effectStyles.some(x => x.id === id)) fail('Unknown effect style'); own.effectStyleId = id });
    def('setFillStyleIdAsync', async id => { own.fillStyleId = id }); def('setStrokeStyleIdAsync', async id => { own.strokeStyleId = id });
    def('setVectorNetworkAsync', async vn => { if (type !== 'VECTOR') fail('setVectorNetworkAsync on ' + type); own.vectorNetwork = vn });
    Object.defineProperty(n, '__own', { value: own, enumerable: false });
    if (type === 'COMPONENT' || type === 'COMPONENT_SET') { /* description is writable */ }
    byId.set(own.id, n); return n;
  }
  /* seal a node after the builder has finished adding its own members */
  const seal = n => { Object.preventExtensions(n); return n };
  function textNode() {
    const n = node('TEXT'), own = n.__own;
    let fn = { family: 'Inter', style: 'Regular' }, chars = '';
    const need = () => { if (!loaded.has(fn.family + '|' + fn.style)) fail('Cannot write to a text node with an unloaded font: ' + fn.family + ' ' + fn.style) };
    Object.defineProperty(n, 'fontName', { get: () => fn, set: f => { if (!loaded.has(f.family + '|' + f.style)) fail('Font not loaded: ' + f.family + ' ' + f.style); fn = f }, enumerable: true });
    Object.defineProperty(n, 'characters', { get: () => chars, set: v => { need(); chars = String(v) }, enumerable: true, configurable: true });
    Object.defineProperty(n, 'setTextStyleIdAsync', { value: async id => { if (!textStyles.some(x => x.id === id)) fail('Unknown text style'); own.textStyleId = id } });
    return seal(n);
  }
  const frameLike = (type, extra) => seal(node(type, extra));
  const plain = type => seal(node(type));
  const cloneInto = (src, parent) => {
    const t = src.type === 'INSTANCE' || src.type === 'COMPONENT' ? 'FRAME' : src.type, c = t === 'TEXT' ? textNode() : frameLike(t);
    Object.keys(WRITABLE).concat(t === 'TEXT' ? Object.keys(TEXT_PROPS) : []).forEach(k => { if (k in c && k in src) { try { c[k] = src[k] } catch (e) { /* invalid on this type */ } } });
    if (t === 'TEXT') { c.fontName = src.fontName; c.characters = src.characters }
    c.fills = src.fills; c.strokes = src.strokes; Object.assign(c.__own.boundVariables, JSON.parse(JSON.stringify(src.boundVariables))); c.__own.width = src.width; c.__own.height = src.height; c.name = src.name;
    src.children.forEach(k => cloneInto(k, c)); if (parent) parent.appendChild(c); return c;
  };
  function component() { const c = node('COMPONENT'); Object.defineProperty(c, 'createInstance', { value: () => { const i = cloneInto(c, null); i.__own.type = 'INSTANCE'; i.__own.mainComponent = c; i.name = c.name; hit('createInstance'); return i } }); return seal(c) }

  const pages = [];
  function makePage(name) { const p = node('PAGE', { name }); let ld = false; Object.defineProperty(p, 'loaded', { get: () => ld, set: v => { ld = v } }); Object.defineProperty(p, 'loadAsync', { value: async () => { ld = true } }); seal(p); pages.push(p); return p }
  o.pages.forEach(makePage);
  const root = node('DOCUMENT', { name: 'Document' }); const attach = p => { p.__own.parent = root; root.__own.children.push(p) }; seal(root); pages.forEach(attach);
  let current = pages[0]; current.loaded = true;
  const place = n => { current.appendChild(n); return n };

  const figma = {
    __calls: calls, __loaded: loaded, __textStyles: textStyles, __effectStyles: effectStyles, __collections: collections, __variables: variables, __messages: [], __notifications: [], __closed: false,
    root, variables: variablesApi,
    get currentPage() { return current }, set currentPage(v) { throw new TypeError('no setter for property currentPage') },
    async setCurrentPageAsync(p) { if (!pages.includes(p)) fail('setCurrentPageAsync: unknown page'); current = p; p.loaded = true },
    createPage() { const p = makePage('Page ' + (pages.length + 1)); attach(p); return p },
    showUI() { }, notify(m) { figma.__notifications.push(m) }, closePlugin() { figma.__closed = true },
    ui: { onmessage: null, postMessage(m) { figma.__messages.push(m) } }, viewport: { scrollAndZoomIntoView() { } },
    async loadFontAsync(f) { if (!f || !f.family || !f.style) fail('loadFontAsync: bad font'); if (!o.installedFonts.some(x => x[0] === f.family && x[1] === f.style)) fail('The font "' + f.family + ' ' + f.style + '" could not be loaded'); loaded.add(f.family + '|' + f.style); hit('loadFontAsync') },
    createFrame() { return place(frameLike('FRAME')) }, createRectangle() { return place(plain('RECTANGLE')) }, createEllipse() { return place(plain('ELLIPSE')) },
    createText() { return place(textNode()) }, createComponent() { return place(component()) },
    createNodeFromSvg(svg) { if (!/<svg[\s>]/.test(svg)) fail('createNodeFromSvg: not an svg'); const f = place(frameLike('FRAME', { name: 'svg' })), v = plain('VECTOR'); v.name = 'Vector'; f.appendChild(v); return f },
    createComponentFromNode(n) { const c = component(); c.x = n.x; c.y = n.y; c.resize(n.width, n.height); n.children.slice().forEach(k => c.appendChild(k)); n.remove(); place(c); return c },
    combineAsVariants(nodes, parent) {
      if (!nodes || !nodes.length) fail('combineAsVariants: no nodes'); if (!parent) fail('combineAsVariants needs a parent');
      nodes.forEach(n => { if (n.type !== 'COMPONENT') fail('combineAsVariants: ' + n.name + ' is not a component') });
      const props = n => n.name.split(',').map(s => s.trim()).map(s => { const i = s.indexOf('='); if (i < 1) fail('Variant name must be Property=Value: ' + n.name); return [s.slice(0, i), s.slice(i + 1)] });
      const keys = props(nodes[0]).map(x => x[0]).join('|'), seen = new Set();
      nodes.forEach(n => { if (props(n).map(x => x[0]).join('|') !== keys) fail('Inconsistent variant properties: ' + n.name); if (seen.has(n.name)) fail('Duplicate variant ' + n.name); seen.add(n.name) });
      const set = frameLike('COMPONENT_SET'), vgp = {};
      props(nodes[0]).forEach(([k]) => { vgp[k] = { values: [...new Set(nodes.map(n => props(n).find(p => p[0] === k)[1]))] } });
      nodes.forEach(n => set.appendChild(n)); set.__own.variantGroupProperties = vgp; set.__own.defaultVariant = nodes[0]; parent.appendChild(set); hit('combineAsVariants'); return set;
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
