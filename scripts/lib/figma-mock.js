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
      /* Figma's VariableScope values, by resolved type. An empty list hides the variable from every picker. */
      const SCOPES = { COLOR: ['ALL_SCOPES', 'ALL_FILLS', 'FRAME_FILL', 'SHAPE_FILL', 'TEXT_FILL', 'STROKE_COLOR', 'EFFECT_COLOR'], FLOAT: ['ALL_SCOPES', 'TEXT_CONTENT', 'CORNER_RADIUS', 'WIDTH_HEIGHT', 'GAP', 'OPACITY', 'STROKE_FLOAT', 'EFFECT_FLOAT', 'FONT_WEIGHT', 'FONT_SIZE', 'LINE_HEIGHT', 'LETTER_SPACING', 'PARAGRAPH_SPACING', 'PARAGRAPH_INDENT'], STRING: ['ALL_SCOPES', 'TEXT_CONTENT', 'FONT_FAMILY', 'FONT_STYLE'], BOOLEAN: ['ALL_SCOPES'] };
      let scopes = ['ALL_SCOPES'];
      Object.defineProperty(v, 'scopes', { get: () => scopes, set: s => { v.__scopeWrites = (v.__scopeWrites || 0) + 1; if (!Array.isArray(s)) fail('Variable scopes must be an array'); s.forEach(x => { if (!SCOPES[type].includes(x)) fail('Scope ' + x + ' is not a valid VariableScope for ' + type + ' variables') }); if (new Set(s).size !== s.length) fail('Duplicate scope'); if (s.includes('ALL_SCOPES') && s.length > 1) fail('ALL_SCOPES cannot be combined with other scopes'); if (s.includes('ALL_FILLS') && (s.includes('FRAME_FILL') || s.includes('SHAPE_FILL') || s.includes('TEXT_FILL'))) fail('ALL_FILLS cannot be combined with FRAME_FILL, SHAPE_FILL or TEXT_FILL'); scopes = s.slice() } });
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
  const mkStyle = (kind, list) => { const s = { id: nid('S'), type: kind, name: 'Style', remove() { list.splice(list.indexOf(s), 1) } }; if (kind === 'TEXT') { let fn = { family: 'Inter', style: 'Regular' }; Object.defineProperty(s, 'fontName', { get: () => fn, set: f => { if (!loaded.has(f.family + '|' + f.style)) fail('Cannot set fontName of style ' + s.name + ': font ' + f.family + ' ' + f.style + ' not loaded'); fn = f } }); s.fontSize = 12; s.lineHeight = { unit: 'AUTO' }; s.letterSpacing = { value: 0, unit: 'PIXELS' }; } else { let ef = []; Object.defineProperty(s, 'effects', { get: () => ef, set: x => { checkEffects(x); ef = x.slice() }, enumerable: true }) } list.push(s); return s };

  /* nodes. Like Figma's runtime: some properties are read-only (assigning throws "no setter for property"),
     unknown properties cannot be added, and FILL sizing needs an Auto Layout parent. */
  const byId = new Map();
  /* documentAccess: dynamic-page. The synchronous getters below throw Figma's own wording. */
  const dyn = { inPlugin: 0, allLoaded: false };
  const dynFail = (api, use) => fail('in ' + api + ': Cannot call with documentAccess: dynamic-page. Use ' + use + ' instead.');
  const READONLY = ['id', 'type', 'parent', 'children', 'boundVariables', 'width', 'height', 'effectStyleId', 'textStyleId', 'fillStyleId', 'strokeStyleId', 'gridStyleId', 'vectorNetwork', 'mainComponent', 'variantGroupProperties', 'defaultVariant', 'removed'];
  const WRITABLE = { topLeftRadius: 0, topRightRadius: 0, bottomLeftRadius: 0, bottomRightRadius: 0, name: '', visible: true, locked: false, x: 0, y: 0, rotation: 0, opacity: 1, blendMode: 'PASS_THROUGH', clipsContent: true, layoutMode: 'NONE', layoutWrap: 'NO_WRAP', primaryAxisSizingMode: 'AUTO', counterAxisSizingMode: 'AUTO', primaryAxisAlignItems: 'MIN', counterAxisAlignItems: 'MIN', counterAxisAlignContent: 'AUTO', itemSpacing: 0, counterAxisSpacing: 0, paddingLeft: 0, paddingRight: 0, paddingTop: 0, paddingBottom: 0, minWidth: null, maxWidth: null, minHeight: null, maxHeight: null, layoutAlign: 'INHERIT', layoutGrow: 0, layoutPositioning: 'AUTO', strokeWeight: 1, strokeTopWeight: 1, strokeRightWeight: 1, strokeBottomWeight: 1, strokeLeftWeight: 1, strokeAlign: 'INSIDE', dashPattern: [], effects: [], constraints: { horizontal: 'MIN', vertical: 'MIN' }, description: '' };
  const TEXT_PROPS = { fontSize: 12, textAlignVertical: 'TOP', textAutoResize: 'WIDTH_AND_HEIGHT', lineHeight: { unit: 'AUTO' }, letterSpacing: { value: 0, unit: 'PIXELS' }, textAlignHorizontal: 'LEFT' };
  /* the enum values Figma accepts, with Figma's own wording for the error */
  const ENUMS = { layoutMode: ['NONE', 'HORIZONTAL', 'VERTICAL'], primaryAxisAlignItems: ['MIN', 'MAX', 'CENTER', 'SPACE_BETWEEN'], counterAxisAlignItems: ['MIN', 'MAX', 'CENTER', 'BASELINE'], primaryAxisSizingMode: ['FIXED', 'AUTO'], counterAxisSizingMode: ['FIXED', 'AUTO'], layoutWrap: ['NO_WRAP', 'WRAP'], counterAxisAlignContent: ['AUTO', 'SPACE_BETWEEN'], textAlignHorizontal: ['LEFT', 'CENTER', 'RIGHT', 'JUSTIFIED'], textAlignVertical: ['TOP', 'CENTER', 'BOTTOM'], textAutoResize: ['NONE', 'WIDTH_AND_HEIGHT', 'HEIGHT', 'TRUNCATE'], strokeAlign: ['CENTER', 'INSIDE', 'OUTSIDE'], layoutPositioning: ['AUTO', 'ABSOLUTE'], layoutSizingHorizontal: ['FIXED', 'HUG', 'FILL'], layoutSizingVertical: ['FIXED', 'HUG', 'FILL'] };
  const FRAMEY = ['FRAME', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE'];
  function checkEffects(list) {
    if (!Array.isArray(list)) fail('effects must be an array');
    list.forEach(e => {
      if (!e || !['DROP_SHADOW', 'INNER_SHADOW', 'LAYER_BLUR', 'BACKGROUND_BLUR'].includes(e.type)) fail('Bad effect type ' + (e && e.type));
      if (e.type.endsWith('SHADOW')) {
        const c = e.color; if (!(c && ['r', 'g', 'b', 'a'].every(k => typeof c[k] === 'number' && c[k] >= 0 && c[k] <= 1))) fail(e.type + ' needs color {r,g,b,a} in 0..1: ' + JSON.stringify(c));
        if (!(e.offset && isFinite(e.offset.x) && isFinite(e.offset.y))) fail(e.type + ' needs offset {x,y}');
        if (!(typeof e.radius === 'number' && e.radius >= 0)) fail(e.type + ' radius must be >= 0'); if (e.spread !== undefined && !isFinite(e.spread)) fail(e.type + ' spread must be a number');
        if (e.visible !== true) fail(e.type + ' needs visible: true'); if (e.blendMode !== 'NORMAL') fail(e.type + ' needs blendMode NORMAL');
      }
    });
  }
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
    /* FramePrototypingMixin: in the real plugin runtime these overlay settings have getters only, so an assignment throws. Designers set them in the Prototype panel. */
    if (FRAMEY.includes(type)) Object.entries({ overlayPositionType: 'CENTER', overlayBackground: { type: 'NONE' }, overlayBackgroundInteraction: 'NONE' }).forEach(([k, v]) => Object.defineProperty(n, k, { get: () => v, set() { throw new TypeError('no setter for property') }, enumerable: true, configurable: false }));
    READONLY.forEach(k => Object.defineProperty(n, k, { get: () => { if (k === 'mainComponent' && own.type === 'INSTANCE') dynFail('get_mainComponent', 'node.getMainComponentAsync'); if (k === 'children' && type === 'PAGE' && own.pageNotReady && own.pageNotReady()) fail('Cannot read children of page "' + own.pageName() + '": it is not loaded. Call await page.loadAsync() first (documentAccess dynamic-page)'); return own[k] }, set: noSetter(k), enumerable: true, configurable: false }));
    const defaults = Object.assign({}, WRITABLE, extra || {});
    /* writable properties are plain; a few are validated */
    Object.keys(defaults).forEach(k => { let v = defaults[k]; Object.defineProperty(n, k, { get: () => v, set: x => { enumCheck(k, x, n, type); if (k === 'counterAxisSpacing' && n.layoutWrap !== 'WRAP') fail('counterAxisSpacing needs layoutWrap WRAP'); if (k === 'clipsContent' && !['FRAME', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE'].includes(type)) fail('clipsContent on ' + type); if (/^(itemSpacing|padding|counterAxisSpacing)/.test(k) && !['FRAME', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE'].includes(type)) fail(k + ' on ' + type); if (k === 'name' && typeof x !== 'string') fail('name must be a string'); if (/^(min|max)(Width|Height)$/.test(k) && x !== null) { if (!(typeof x === 'number' && isFinite(x) && x >= 0)) fail(k + ' must be null or a number >= 0'); const al = n.layoutMode !== 'NONE' && FRAMEY.includes(type), child = n.__own.parent && ['HORIZONTAL', 'VERTICAL'].includes(n.__own.parent.layoutMode); if (!al && !child) fail(k + ' only works on Auto Layout frames or children of Auto Layout (' + n.name + ')') } if (k === 'effects') checkEffects(x); if (k === 'constraints') { const C = ['MIN', 'MAX', 'CENTER', 'STRETCH', 'SCALE']; if (!x || !C.includes(x.horizontal) || !C.includes(x.vertical)) fail('constraints need horizontal and vertical of ' + C.join('|')) } if ((k === 'opacity') && !(x >= 0 && x <= 1)) fail('opacity must be 0..1'); if (/Radius$/.test(k) && !(typeof x === 'number' && x >= 0 && isFinite(x))) fail(k + ' must be a number >= 0'); if (/^(padding|itemSpacing|counterAxisSpacing|strokeWeight|stroke(Top|Right|Bottom|Left)Weight)/.test(k) && !(typeof x === 'number' && x >= 0 && isFinite(x))) fail(k + ' must be a finite number >= 0, got ' + x); if ((k === 'x' || k === 'y') && !isFinite(x)) fail(k + ' must be a number'); v = x }, enumerable: true, configurable: false }) });
    /* sizing along the layout: FILL and HUG need the right kind of parent */
    ['layoutSizingHorizontal', 'layoutSizingVertical'].forEach(k => { let v = 'FIXED'; Object.defineProperty(n, k, { get: () => v, set: x => { enumCheck(k, x, n, type); v = x }, enumerable: true }) });
    let fills = [], strokes = [], radius = 0;
    const checkPaints = (a, what) => { if (!Array.isArray(a)) fail(what + ' must be an array'); a.forEach(p => { if (!p || !p.type) fail('Bad paint'); if (p.type === 'SOLID' && !(p.color && ['r', 'g', 'b'].every(c => typeof p.color[c] === 'number' && p.color[c] >= 0 && p.color[c] <= 1))) fail('Bad SOLID paint color: channels must be numbers 0..1 ' + JSON.stringify(p.color)); if (p.type === 'GRADIENT_LINEAR') { const t = p.gradientTransform; if (!(Array.isArray(t) && t.length === 2 && t.every(r => Array.isArray(r) && r.length === 3 && r.every(v => typeof v === 'number' && isFinite(v))))) fail('GRADIENT_LINEAR needs a 2x3 gradientTransform'); if (!(Array.isArray(p.gradientStops) && p.gradientStops.length >= 2)) fail('GRADIENT_LINEAR needs at least two gradientStops'); p.gradientStops.forEach(g => { if (!(typeof g.position === 'number' && g.position >= 0 && g.position <= 1)) fail('gradient stop position must be 0..1'); const c = g.color; if (!(c && ['r', 'g', 'b', 'a'].every(k => typeof c[k] === 'number' && c[k] >= 0 && c[k] <= 1))) fail('gradient stop color needs r, g, b, a in 0..1: ' + JSON.stringify(c)) }) } if (p.boundVariables && p.boundVariables.color && !variables.some(x => x.id === p.boundVariables.color.id)) fail('Paint bound to unknown variable') }); return a.slice() };
    Object.defineProperty(n, 'fills', { get: () => fills, set: a => { fills = checkPaints(a, 'fills') }, enumerable: true });
    Object.defineProperty(n, 'strokes', { get: () => strokes, set: a => { strokes = checkPaints(a, 'strokes') }, enumerable: true });
    Object.defineProperty(n, 'cornerRadius', { get: () => radius, set: x => { if (typeof x !== 'number') fail('cornerRadius must be a number'); radius = x }, enumerable: true });
    const def = (k, f) => Object.defineProperty(n, k, { value: f, writable: false, enumerable: false });
    Object.defineProperty(n, 'constrainProportions', { get: () => { fail('constrainProportions has been replaced by targetAspectRatio. Please use lockAspectRatio and unlockAspectRatio going forward.') }, set: () => { fail('constrainProportions has been replaced by targetAspectRatio. Please use lockAspectRatio and unlockAspectRatio going forward.') }, enumerable: false });
    def('lockAspectRatio', () => { if (!(own.width > 0 && own.height > 0)) fail('lockAspectRatio needs a non-zero size'); own.aspectLocked = true }); def('unlockAspectRatio', () => { own.aspectLocked = false });
    Object.defineProperty(n, 'targetAspectRatio', { get: () => own.aspectLocked ? { x: own.width, y: own.height } : null, enumerable: true });
    def('resizeWithoutConstraints', (w, h) => n.resize(w, h)); def('rescale', k => { if (!(k > 0 && isFinite(k))) fail('rescale: scale must be a positive number, got ' + k); if (!(own.width * k >= 0.01 && own.height * k >= 0.01)) fail('rescale: the result would be smaller than 0.01'); own.width *= k; own.height *= k; own.children.forEach(c => { if (c.rescale) { c.x = c.x * k; c.y = c.y * k; c.rescale(k) } }) });
    def('resize', (w, h) => { if (typeof w !== 'number' || typeof h !== 'number' || !isFinite(w) || !isFinite(h) || !(w >= 0.01 && h >= 0.01)) fail('resize: bad size ' + w + 'x' + h + ' (both sides must be finite numbers of at least 0.01)'); own.width = w; own.height = h; if (own.parent && own.parent.layoutMode !== 'NONE') { /* resizing takes the node out of FILL and HUG on both axes in the mock, like Figma for fixed sizes */ } });
    def('appendChild', c => { if (c.removed) fail('appendChild: node was removed'); if (c === n) fail('appendChild: node cannot hold itself'); if (c.type === 'PAGE' || c.type === 'DOCUMENT') fail('appendChild: bad child'); if (['TEXT', 'RECTANGLE', 'ELLIPSE', 'VECTOR'].includes(type)) fail('appendChild: ' + type + ' cannot have children'); const o = c.__own; if (type === 'PAGE' && own.pageNotReady && own.pageNotReady()) fail('Cannot add to page "' + own.pageName() + '": it is not loaded. Call await page.loadAsync() first'); if (o.parent) o.parent.__own.children.splice(o.parent.__own.children.indexOf(c), 1); o.parent = n; own.children.push(c) });
    def('insertChild', (i, c) => { if (!Number.isInteger(i) || i < 0 || i > own.children.length) fail('insertChild: index ' + i + ' is out of range 0..' + own.children.length); if (type === 'DOCUMENT' && c.type !== 'PAGE') fail('insertChild: the document only holds pages'); if (type !== 'DOCUMENT' && c.type === 'PAGE') fail('insertChild: bad child'); if (c.removed) fail('insertChild: node was removed'); const o = c.__own; let at = i; if (o.parent) { const sib = o.parent.__own.children, k = sib.indexOf(c); sib.splice(k, 1); if (o.parent === n && k < at) at-- } o.parent = n; own.children.splice(at, 0, c) });
    def('remove', () => { if (own.parent) own.parent.__own.children.splice(own.parent.__own.children.indexOf(n), 1); own.parent = null; const mark = x => { x.__own.removed = true; x.children.forEach(mark) }; mark(n); hit('remove') });
    def('getMainComponentAsync', async () => { if (own.type !== 'INSTANCE') fail('getMainComponentAsync is only available on instances, not ' + own.type); return own.mainComponent });
    def('findAll', f => { if (type === 'DOCUMENT' && dyn.inPlugin && !dyn.allLoaded) fail('findAll on the document: call await figma.loadAllPagesAsync() first (documentAccess dynamic-page)'); const r = []; (function w(x) { x.children.forEach(c => { if (!f || f(c)) r.push(c); w(c) }) })(n); return r });
    def('findOne', f => n.findAll(f)[0] || null);
    if (type === 'DOCUMENT') def('findChild', f => { if (dyn.inPlugin && !dyn.allLoaded) fail('findChild on the document: call await figma.loadAllPagesAsync() first (documentAccess dynamic-page)'); return n.children.find(f) || null });
    def('setPluginData', (k, v) => { pluginData[k] = String(v) }); def('getPluginData', k => pluginData[k] || '');
    def('setBoundVariable', (field, v) => {
      if (field === 'cornerRadius') fail("setBoundVariable: 'cornerRadius' is not bindable, bind topLeftRadius, topRightRadius, bottomLeftRadius and bottomRightRadius");
      if (field === 'fills' || field === 'strokes') fail('setBoundVariable: use setBoundVariableForPaint for ' + field);
      if (typeof v === 'string') fail('setBoundVariable needs a Variable object, not an id string');
      if (!v || !v.id || !variables.includes(v)) fail('setBoundVariable: unknown variable');
      const want = NUM_FIELDS.has(field) ? 'FLOAT' : field === 'visible' ? 'BOOLEAN' : ['characters', 'fontFamily', 'fontStyle'].includes(field) ? 'STRING' : null;
      if (!want) fail('setBoundVariable: unsupported field ' + field);
      if (v.resolvedType !== want) fail('setBoundVariable: ' + field + ' needs a ' + want + ' variable, got ' + v.resolvedType);
      if (['characters', 'fontFamily', 'fontStyle', 'fontSize', 'letterSpacing', 'lineHeight'].includes(field) && type !== 'TEXT') fail('setBoundVariable: ' + field + ' only exists on text nodes');
      if (/^(padding|itemSpacing|counterAxisSpacing)/.test(field) && !FRAMEY.includes(type)) fail('setBoundVariable: ' + field + ' needs a frame');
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
    /* prototype reactions: read-only property, written with setReactionsAsync, durations in seconds */
    const TRIGGERS = ['ON_CLICK', 'ON_HOVER', 'ON_PRESS', 'ON_DRAG', 'AFTER_TIMEOUT', 'MOUSE_ENTER', 'MOUSE_LEAVE', 'MOUSE_UP', 'MOUSE_DOWN', 'ON_KEY_DOWN', 'ON_MEDIA_HIT', 'ON_MEDIA_END'], DELAYED = ['MOUSE_ENTER', 'MOUSE_LEAVE', 'MOUSE_UP', 'MOUSE_DOWN'], TRANSITIONS = ['DISSOLVE', 'SMART_ANIMATE', 'MOVE_IN', 'MOVE_OUT', 'PUSH', 'SLIDE_IN', 'SLIDE_OUT'], EASINGS = ['LINEAR', 'EASE_IN', 'EASE_OUT', 'EASE_IN_AND_OUT', 'EASE_IN_BACK', 'EASE_OUT_BACK', 'EASE_IN_AND_OUT_BACK', 'CUSTOM_CUBIC_BEZIER', 'GENTLE', 'QUICK', 'BOUNCY', 'SLOW', 'CUSTOM_SPRING'];
    Object.defineProperty(n, 'reactions', { get: () => own.reactions || [], set: () => fail('Cannot set reactions: with documentAccess dynamic-page use await node.setReactionsAsync(reactions)'), enumerable: true });
    def('setReactionsAsync', async list => {
      if (['PAGE', 'DOCUMENT', 'SLICE'].includes(type)) fail('setReactionsAsync is not available on ' + type);
      if (own.removed) fail('setReactionsAsync: node was removed');
      if (!Array.isArray(list)) fail('setReactionsAsync: reactions must be an array');
      list.forEach((r, i) => {
        const w = 'reactions[' + i + ']';
        if (!r || typeof r !== 'object') fail(w + ' must be an object');
        if (!r.trigger || !TRIGGERS.includes(r.trigger.type)) fail(w + '.trigger.type is not a valid trigger: ' + (r.trigger && r.trigger.type));
        if (DELAYED.includes(r.trigger.type) && !(typeof r.trigger.delay === 'number' && r.trigger.delay >= 0)) fail(w + '.trigger.delay is required for ' + r.trigger.type + ' and must be a number of at least 0');
        if (!Array.isArray(r.actions) || !r.actions.length) fail(w + '.actions must be a non-empty array');
        r.actions.forEach((a, j) => {
          const x = w + '.actions[' + j + ']';
          if (a && a.type === 'CLOSE') return;
          if (!a || a.type !== 'NODE') fail(x + '.type must be NODE or CLOSE in this plugin, got ' + (a && a.type));
          if (!['NAVIGATE', 'SWAP', 'OVERLAY', 'SCROLL_TO', 'CHANGE_TO'].includes(a.navigation)) fail(x + '.navigation is not valid: ' + a.navigation);
          const dest = byId.get(a.destinationId);
          if (!dest || dest.removed) fail(x + '.destinationId does not point at a live node: ' + a.destinationId);
          if (a.navigation === 'CHANGE_TO') {
            let v = n; while (v && !(v.type === 'COMPONENT' && v.parent && v.parent.type === 'COMPONENT_SET')) v = v.parent;
            if (type === 'COMPONENT' && !v) fail(x + ': CHANGE_TO from a variant must point at another variant of the same component set');
            if (v && (dest.type !== 'COMPONENT' || dest.parent !== v.parent)) fail(x + ': CHANGE_TO from inside a variant must point at another variant of the same component set');
          }
          if (a.navigation === 'OVERLAY') {
            if (dest.type !== 'FRAME' || !dest.parent || dest.parent.type !== 'PAGE') fail(x + ': an overlay destination must be a top-level frame on a page');
            if (!['CENTER', 'TOP_LEFT', 'TOP_CENTER', 'TOP_RIGHT', 'BOTTOM_LEFT', 'BOTTOM_CENTER', 'BOTTOM_RIGHT', 'MANUAL'].includes(dest.overlayPositionType)) fail(x + ': the overlay frame needs overlayPositionType, set it before wiring');
          }
          if (a.transition !== null && a.transition !== undefined) {
            const t = a.transition;
            if (!TRANSITIONS.includes(t.type)) fail(x + '.transition.type is not valid: ' + t.type);
            if (typeof t.duration !== 'number' || !isFinite(t.duration) || t.duration < 0) fail(x + '.transition.duration must be a finite number of seconds, got ' + t.duration);
            if (t.duration > 10) fail(x + '.transition.duration is ' + t.duration + ' seconds. The Plugin API takes seconds, so this looks like milliseconds');
            if (!t.easing || !EASINGS.includes(t.easing.type)) fail(x + '.transition.easing.type is not valid');
            if (t.easing.type === 'CUSTOM_CUBIC_BEZIER') { const b = t.easing.easingFunctionCubicBezier; if (!b || !['x1', 'y1', 'x2', 'y2'].every(k => typeof b[k] === 'number' && isFinite(b[k])) || b.x1 < 0 || b.x1 > 1 || b.x2 < 0 || b.x2 > 1) fail(x + '.transition.easing needs easingFunctionCubicBezier with x1 and x2 between 0 and 1') }
            if (t.easing.type === 'CUSTOM_SPRING') { const sp = t.easing.easingFunctionSpring; if (!sp || !['mass', 'stiffness', 'damping'].every(k => typeof sp[k] === 'number' && sp[k] > 0)) fail(x + '.transition.easing needs easingFunctionSpring with positive mass, stiffness and damping') }
          }
        });
      });
      own.reactions = JSON.parse(JSON.stringify(list)); hit('setReactionsAsync');
    });
    /* component properties: defined on a component or a component set, never on a variant. Layers point at them with componentPropertyReferences. */
    def('addComponentProperty', (pname, ptype, dflt) => {
      if (type !== 'COMPONENT_SET' && type !== 'COMPONENT') fail('addComponentProperty is only available on components and component sets, not ' + type);
      if (type === 'COMPONENT' && own.parent && own.parent.type === 'COMPONENT_SET') fail('addComponentProperty: a variant cannot hold properties. Call it on the component set');
      if (typeof pname !== 'string' || !pname) fail('addComponentProperty: the name must be a non-empty string');
      if (!['BOOLEAN', 'TEXT', 'INSTANCE_SWAP'].includes(ptype)) fail('addComponentProperty: unsupported type ' + ptype);
      if (ptype === 'BOOLEAN' && typeof dflt !== 'boolean') fail('addComponentProperty: a BOOLEAN default must be true or false');
      if (ptype === 'TEXT' && typeof dflt !== 'string') fail('addComponentProperty: a TEXT default must be a string');
      if (ptype === 'INSTANCE_SWAP') { const d = byId.get(dflt); if (!d || d.type !== 'COMPONENT' || d.removed) fail('addComponentProperty: an INSTANCE_SWAP default must be the id of a live component, got ' + dflt) }
      own.propDefs = own.propDefs || {}; const key = pname + '#' + (++seq) + ':0'; own.propDefs[key] = { type: ptype, defaultValue: dflt }; hit('addComponentProperty'); return key;
    });
    Object.defineProperty(n, 'componentPropertyDefinitions', { get: () => JSON.parse(JSON.stringify(own.propDefs || {})), enumerable: false });
    def('setProperties', props => {
      if (own.type !== 'INSTANCE') fail('setProperties is only available on an instance, not ' + own.type);
      if (!props || typeof props !== 'object' || Array.isArray(props)) fail('setProperties needs an object of property names to values');
      const main = own.mainComponent, set = main && main.parent && main.parent.type === 'COMPONENT_SET' ? main.parent : null;
      const groups = (set && set.__own.variantGroupProperties) || {}, defs = (set && set.__own.propDefs) || {};
      Object.keys(props).forEach(k => {
        const val = props[k], g = groups[k];
        if (!g && !Object.keys(defs).some(d => d === k)) fail('setProperties: ' + k + ' is not a property of ' + (set ? set.name : 'this instance') + '. Variant properties: ' + Object.keys(groups).join(', '));
        if (val && typeof val === 'object') {
          if (val.type !== 'VARIABLE_ALIAS') fail('setProperties: ' + k + ' needs a string, boolean or VariableAlias');
          if (!g) fail('setProperties: only a variant property can take a variable alias here, ' + k + ' is not one');
          const t = variables.find(x => x.id === val.id); if (!t) fail('setProperties: ' + k + ' alias points to a missing variable');
          if (t.resolvedType !== 'STRING') fail('setProperties: a variant property needs a STRING variable, ' + t.name + ' is ' + t.resolvedType);
          return;
        }
        if (g && !g.values.includes(val)) fail('setProperties: ' + JSON.stringify(val) + ' is not a value of ' + k + ' (' + g.values.join(', ') + ')');
      });
      own.propsSet = Object.assign(own.propsSet || {}, props); hit('setProperties');
    });
    let propRefs = {};
    Object.defineProperty(n, 'componentPropertyReferences', { get: () => propRefs, set: x => {
      if (!x || typeof x !== 'object') fail('componentPropertyReferences must be an object');
      let holder = own.parent; while (holder && !(holder.type === 'COMPONENT_SET' || (holder.type === 'COMPONENT' && !(holder.parent && holder.parent.type === 'COMPONENT_SET')))) holder = holder.parent;
      const want = { mainComponent: ['INSTANCE_SWAP', 'INSTANCE'], characters: ['TEXT', 'TEXT'], visible: ['BOOLEAN', null] };
      Object.keys(x).forEach(k => {
        if (!want[k]) fail('componentPropertyReferences: unknown field ' + k);
        const d = holder && holder.__own.propDefs && holder.__own.propDefs[x[k]];
        if (!d) fail('componentPropertyReferences: ' + x[k] + ' is not a property of the enclosing component or component set');
        if (d.type !== want[k][0]) fail('componentPropertyReferences: ' + k + ' needs a ' + want[k][0] + ' property, got ' + d.type);
        if (want[k][1] && own.type !== want[k][1]) fail('componentPropertyReferences: ' + k + ' is only valid on a ' + want[k][1] + ' layer, not ' + own.type);
      });
      propRefs = Object.assign({}, x); hit('componentPropertyReferences');
    }, enumerable: true });
    /* applying a local custom animation style: CUSTOM means the style carries the duration and easing, so no duration or props may come with it */
    def('applyAnimationStyle', async (styleId, opts) => {
      if (['PAGE', 'DOCUMENT', 'SLICE'].includes(own.type)) fail('applyAnimationStyle is not available on ' + own.type);
      if (own.removed) fail('applyAnimationStyle: node was removed');
      const st = (figma.__animStyles || []).find(x => x.id === styleId); if (!st) fail('applyAnimationStyle: unknown animation style ' + styleId);
      if (!opts || opts.type !== 'CUSTOM') fail('applyAnimationStyle: the options need type CUSTOM');
      if ('duration' in opts || 'props' in opts) fail('applyAnimationStyle: with type CUSTOM do not pass duration or props, the style supplies them');
      own.appliedAnimation = styleId; hit('applyAnimationStyle');
    });
    Object.defineProperty(n, 'appliedAnimationStyleId', { get: () => own.appliedAnimation || null, enumerable: false });
    if (!o.noDetach) def('detachInstance', () => { if (own.type !== 'INSTANCE') fail('detachInstance is only available on instances, not ' + own.type); own.type = 'FRAME'; own.mainComponent = null; hit('detachInstance'); return n });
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
    const TV = { fontSize: x => typeof x === 'number' && x >= 1 && isFinite(x) || 'fontSize must be a number >= 1, got ' + x, lineHeight: x => (x && x.unit === 'AUTO' && Object.keys(x).length === 1) || (x && ['PIXELS', 'PERCENT'].includes(x.unit) && typeof x.value === 'number' && isFinite(x.value)) || 'lineHeight must be {unit:"PIXELS"|"PERCENT", value} or {unit:"AUTO"}, got ' + JSON.stringify(x), letterSpacing: x => (x && ['PIXELS', 'PERCENT'].includes(x.unit) && typeof x.value === 'number' && isFinite(x.value)) || 'letterSpacing must be {unit, value}, got ' + JSON.stringify(x), textAlignHorizontal: () => true, textAutoResize: () => true, textAlignVertical: () => true };
    Object.keys(TV).forEach(k => { let v = TEXT_PROPS[k]; Object.defineProperty(n, k, { get: () => v, set: x => { enumCheck(k, x, n, 'TEXT'); if (!/^textA(utoResize|lignVertical)$/.test(k)) need(); const r = TV[k](x); if (r !== true) fail(r); v = x }, enumerable: true, configurable: true }) });
    Object.defineProperty(n, 'fontName', { get: () => fn, set: f => { if (!loaded.has(f.family + '|' + f.style)) fail('Font not loaded: ' + f.family + ' ' + f.style); fn = f }, enumerable: true });
    Object.defineProperty(n, 'characters', { get: () => chars, set: v => { need(); chars = String(v) }, enumerable: true, configurable: true });
    Object.defineProperty(n, 'setTextStyleIdAsync', { value: async id => { if (!textStyles.some(x => x.id === id)) fail('Unknown text style'); own.textStyleId = id } });
    return seal(n);
  }
  const frameLike = (type, extra) => { const n = node(type, extra); if (type === 'COMPONENT_SET') Object.defineProperty(n, 'createInstance', { value: () => fail('createInstance is not available on a ComponentSetNode. Use defaultVariant.createInstance() or a variant ComponentNode') }); return seal(n) };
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
  function makePage(name) { const p = node('PAGE', { name }); let ld = false; p.__own.pageNotReady = () => !ld && current !== p; p.__own.unload = () => { ld = false }; p.__own.pageName = () => p.name; Object.defineProperty(p, 'loaded', { get: () => ld, set: v => { ld = v } }); Object.defineProperty(p, 'loadAsync', { value: async () => { ld = true } }); seal(p); pages.push(p); return p }
  o.pages.forEach(makePage);
  const root = node('DOCUMENT', { name: 'Document' }); const attach = p => { p.__own.parent = root; root.__own.children.push(p) }; seal(root); pages.forEach(attach);
  let current = pages[0]; current.loaded = true;
  const place = n => { current.appendChild(n); return n };

  /* Beta Motion API: first-party animation definitions and local custom animation styles. Durations are seconds. */
  const animStyles = [], DUR = { type: 'number', unit: 'seconds', min: 0, max: 10 }, EASE_TYPES = ['LINEAR', 'EASE_IN', 'EASE_OUT', 'EASE_IN_AND_OUT', 'CUSTOM_CUBIC_BEZIER', 'CUSTOM_SPRING'];
  const ANIM_DEFS = o.animDefs || [{ styleId: 'Opacity', name: 'Opacity', props: { duration: DUR, easing: { types: EASE_TYPES } } }, { styleId: 'Move', name: 'Move', props: { duration: DUR, easing: { types: EASE_TYPES }, direction: { type: 'enum' } } }, { styleId: 'Scale', name: 'Scale', props: { duration: DUR, easing: { types: EASE_TYPES }, scale: { type: 'number' } } }];
  const clamp01 = x => Math.min(1, Math.max(0, x));
  function mkAnimStyle() {
    let name = 'Custom animation', description = '', entries = [], gone = false; const st = { id: nid('A'), type: 'CUSTOM_ANIMATION' };
    const live = () => { if (gone) fail('This animation style was removed') };
    Object.defineProperty(st, 'name', { get: () => name, set: v => { live(); if (typeof v !== 'string' || !v) fail('Animation style name must be a non-empty string'); name = v }, enumerable: true });
    Object.defineProperty(st, 'description', { get: () => description, set: v => { live(); if (typeof v !== 'string') fail('description must be a string'); description = v }, enumerable: true });
    Object.defineProperty(st, 'animationEntries', { get: () => entries.slice(), enumerable: true });
    st.addAnimationEntryAsync = async (styleId, props) => {
      live(); hit('addAnimationEntryAsync');
      const def = ANIM_DEFS.find(d => d.styleId === styleId); if (!def) fail('addAnimationEntryAsync: unknown animation definition ' + styleId);
      if (!props || typeof props !== 'object') fail('addAnimationEntryAsync: props must be an object');
      Object.keys(props).forEach(k => { if (!(k in def.props)) fail('addAnimationEntryAsync: ' + k + ' is not advertised by ' + styleId + ' (' + Object.keys(def.props).join(', ') + ')') });
      if (!('duration' in props)) fail('addAnimationEntryAsync: duration is required');
      if (typeof props.duration !== 'number' || !isFinite(props.duration) || props.duration < 0) fail('addAnimationEntryAsync: duration must be a number of seconds, got ' + props.duration);
      if (props.duration > 10) fail('addAnimationEntryAsync: duration ' + props.duration + ' looks like milliseconds. Use seconds');
      const e = props.easing; if (e !== undefined) {
        if (!e || !def.props.easing.types.includes(e.type)) fail('addAnimationEntryAsync: easing type ' + (e && e.type) + ' is not public or not accepted');
        if (e.type === 'CUSTOM_CUBIC_BEZIER') { const b = e.easingFunctionCubicBezier; if (!b || !['x1', 'y1', 'x2', 'y2'].every(k => typeof b[k] === 'number' && isFinite(b[k])) || b.x1 < 0 || b.x1 > 1 || b.x2 < 0 || b.x2 > 1) fail('addAnimationEntryAsync: CUSTOM_CUBIC_BEZIER needs easingFunctionCubicBezier with x1 and x2 in 0..1') }
        if (e.type === 'CUSTOM_SPRING') { const sp = e.easingFunctionSpring; if (!sp || Object.keys(sp).join() !== 'bounce' || typeof sp.bounce !== 'number' || !isFinite(sp.bounce) || sp.bounce < 0 || sp.bounce > 1) fail('addAnimationEntryAsync: CUSTOM_SPRING needs easingFunctionSpring { bounce } as a number in 0..1') }
      }
      const entry = { id: nid('AE'), styleId, props: JSON.parse(JSON.stringify(props)) }; entries.push(entry); return entry;
    };
    st.removeAnimationEntry = id => { live(); hit('removeAnimationEntry'); const i = entries.findIndex(e => e.id === id); if (i < 0) fail('removeAnimationEntry: no entry ' + id); entries.splice(i, 1) };
    st.remove = () => { live(); gone = true; animStyles.splice(animStyles.indexOf(st), 1); hit('removeAnimationStyle') };
    animStyles.push(st); return st;
  }
  const motionApi = o.noMotion ? {} : {
    motion: { figmaAnimationStyles() { hit('figmaAnimationStyles'); return ANIM_DEFS.map(d => JSON.parse(JSON.stringify(d))) }, physicalSpringToNormalized(sp) { if (!sp || !['mass', 'stiffness', 'damping'].every(k => typeof sp[k] === 'number' && sp[k] > 0)) fail('physicalSpringToNormalized needs positive mass, stiffness and damping'); hit('physicalSpringToNormalized'); return clamp01(1 - sp.damping / (2 * Math.sqrt(sp.stiffness * sp.mass))) } },
    createCustomAnimationStyle() { hit('createCustomAnimationStyle'); return mkAnimStyle() },
    async getLocalCustomAnimationStylesAsync() { return animStyles.slice() }
  };
  const figma = {
    ...motionApi, __animStyles: animStyles, __calls: calls, __loaded: loaded, __textStyles: textStyles, __effectStyles: effectStyles, __collections: collections, __variables: variables, __messages: [], __notifications: [], __closed: false,
    root, variables: variablesApi, __unloadPages() { pages.forEach(p => { if (p !== current) p.__own.unload() }) },
    get currentPage() { return current }, set currentPage(v) { dynFail('set_currentPage', 'figma.setCurrentPageAsync') },
    async loadAllPagesAsync() { dyn.allLoaded = true; for (const pg of pages) pg.loaded = true },
    getNodeById() { dynFail('getNodeById', 'figma.getNodeByIdAsync') }, getStyleById() { dynFail('getStyleById', 'figma.getStyleByIdAsync') },
    async getNodeByIdAsync(id) { let f = null; (function w(x) { if (x.id === id) f = x; else x.children && x.children.forEach(w) })(root); return f },
    async setCurrentPageAsync(p) { if (!pages.includes(p)) fail('setCurrentPageAsync: unknown page'); current = p; p.loaded = true },
    createPage() { const p = makePage('Page ' + (pages.length + 1)); attach(p); return p },
    showUI() { }, notify(m) { figma.__notifications.push(m) }, closePlugin() { figma.__closed = true },
    ui: { onmessage: null, postMessage(m) { figma.__messages.push(m) } }, viewport: { scrollAndZoomIntoView() { } },
    async loadFontAsync(f) { if (!f || !f.family || !f.style) fail('loadFontAsync: bad font'); if (!o.installedFonts.some(x => x[0] === f.family && x[1] === f.style)) fail('The font "' + f.family + ' ' + f.style + '" could not be loaded'); loaded.add(f.family + '|' + f.style); hit('loadFontAsync') },
    createFrame() { return place(frameLike('FRAME')) }, createRectangle() { return place(plain('RECTANGLE')) }, createEllipse() { return place(plain('ELLIPSE')) },
    createText() { return place(textNode()) }, createComponent() { return place(component()) },
    createNodeFromSvg(svg) {
      if (typeof svg !== 'string' || !/<svg[\s>]/.test(svg) || !/<\/svg>\s*$|\/>\s*$/.test(svg.trim())) fail('createNodeFromSvg: malformed SVG');
      const tag = svg.match(/<svg\b[^>]*>/)[0], at = k => { const m = tag.match(new RegExp('\\s' + k + '="([^"]*)"')); return m ? m[1] : null };
      const vb = at('viewBox'), vbn = vb ? vb.trim().split(/[\s,]+/).map(Number) : null; let w = parseFloat(at('width')), h = parseFloat(at('height'));
      if (vbn && (vbn.length !== 4 || vbn.some(x => !isFinite(x)))) fail('createNodeFromSvg: bad viewBox');
      if (!(w > 0)) w = vbn ? vbn[2] : NaN; if (!(h > 0)) h = vbn ? vbn[3] : NaN;
      if (!(w > 0 && h > 0 && isFinite(w) && isFinite(h))) fail('createNodeFromSvg: the SVG has no usable size');
      const f = place(frameLike('FRAME', { name: 'svg' })), v = plain('VECTOR'); v.name = 'Vector'; f.appendChild(v); f.__own.width = w; f.__own.height = h; v.__own.width = w; v.__own.height = h; return f },
    createComponentFromNode(n) { const c = component(); c.x = n.x; c.y = n.y; c.resize(n.width, n.height); n.children.slice().forEach(k => c.appendChild(k)); n.remove(); place(c); return c },
    combineAsVariants(nodes, parent) {
      if (!Array.isArray(nodes) || !nodes.length) fail('combineAsVariants: no nodes'); if (!parent || parent.removed || !parent.appendChild) fail('combineAsVariants needs a valid parent'); if (['TEXT', 'RECTANGLE', 'ELLIPSE', 'VECTOR', 'COMPONENT_SET'].includes(parent.type)) fail('combineAsVariants: ' + parent.type + ' cannot be the parent'); nodes.forEach(n => { if (n.removed) fail('combineAsVariants: ' + n.name + ' was removed') });
      nodes.forEach(n => { if (n.type !== 'COMPONENT') fail('combineAsVariants: ' + n.name + ' is not a component') });
      const props = n => n.name.split(',').map(s => s.trim()).map(s => { const i = s.indexOf('='); if (i < 1 || !s.slice(i + 1).length) fail('Variant name must be Property=Value: ' + n.name); return [s.slice(0, i), s.slice(i + 1)] });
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
  ['getLocalTextStyles', 'getLocalEffectStyles', 'getLocalPaintStyles', 'getLocalGridStyles'].forEach(k => { figma[k] = () => dynFail(k, 'figma.' + k + 'Async') });
  figma.getLocalPaintStylesAsync = async () => []; figma.getLocalGridStylesAsync = async () => [];
  const vApi = { getVariableById: 'getVariableByIdAsync', getVariableCollectionById: 'getVariableCollectionByIdAsync', getLocalVariables: 'getLocalVariablesAsync', getLocalVariableCollections: 'getLocalVariableCollectionsAsync' };
  Object.keys(vApi).forEach(k => { variablesApi[k] = () => dynFail('variables.' + k, 'figma.variables.' + vApi[k]) });
  variablesApi.getVariableByIdAsync = async id => variables.find(v => v.id === id) || null; variablesApi.getVariableCollectionByIdAsync = async id => collections.find(c => c.id === id) || null;
  figma.getLocalCustomAnimationStyles = () => dynFail('getLocalCustomAnimationStyles', 'figma.getLocalCustomAnimationStylesAsync');
  /* the plugin's message handler runs with the document traps armed; tests that read figma.root directly stay free to */
  { let handler = null; figma.ui = { postMessage(m) { figma.__messages.push(m) }, get onmessage() { return handler }, set onmessage(fn) { handler = typeof fn === 'function' ? async (...a) => { dyn.inPlugin++; try { return await fn(...a) } finally { dyn.inPlugin-- } } : fn } } }
  return figma;
}
const walk = (n, f) => { f(n); n.children.forEach(c => walk(c, f)) };
/* Figma's plugin main thread has only these console methods (see @figma/plugin-typings). Anything else, console.table included,
   is undefined there and throws "not a function". Output is forwarded to whatever console.log is at call time, so tests can capture it. */
function sandboxConsole() {
  const out = (...a) => console.log(...a);
  return { log: out, info: out, warn: out, error: out, assert: (c, ...a) => { if (!c) out('Assertion failed:', ...a) }, clear: () => { } };
}
module.exports = { createFigma, walk, sandboxConsole };
