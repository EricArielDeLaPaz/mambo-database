/* ===== store: design systems saved in this browser ===== */
const ROLE_GROUPS = { 'Brand': ['Primary', 'Secondary', 'Tertiary', 'Accent'], 'Neutral': ['Background', 'Surface', 'Surface variant', 'Neutral', 'Border', 'Border subtle', 'Text', 'Text secondary', 'Inverse text', 'On accent', 'Disabled', 'Overlay'], 'Feedback': ['Success', 'Warning', 'Danger', 'Info'], 'Other': ['Link', 'Highlight', 'Other'] };
const ROLES = Object.values(ROLE_GROUPS).flat();
const BRAND = ROLE_GROUPS.Brand, NEUTRAL = ROLE_GROUPS.Neutral, FEEDBACK = ROLE_GROUPS.Feedback, BGROLES = ['Background', 'Surface', 'Surface variant', 'Overlay'];
const STATE_LIST = [['default', 'Default'], ['hover', 'Hover (pointer devices)'], ['focus', 'Focus (keyboard)'], ['pressed', 'Pressed / active'], ['disabled', 'Disabled'], ['loading', 'Loading'], ['error', 'Error'], ['selected', 'Selected']];
const KEY = 'mambo-database.systems.v2', OLD = 'mambo-database.systems.v1';
/* The name used in every generated file. A blank name falls back to Design System so no output is ever untitled or branded. */
const sysName = s => String((s && s.name) || '').trim() || 'Design System';
const S = { last: null, folders: ['Unsorted'], systems: [], active: null, checked: new Set(), collapsed: new Set() };

function flat(o, p = []) { return Object.entries(o || {}).flatMap(([k, v]) => v && typeof v === 'object' && !('$value' in v) ? flat(v, [...p, k]) : [[[...p, k].join('-'), v && v.$value !== undefined ? v.$value : v]]) }
/* Every design system color has a light value (hex) and a dark value (dark). */
const ROLE_DEFAULTS = { Primary: '#1d4ed8', Secondary: '#0f766e', Accent: '#b45309', Background: '#ffffff', Text: '#0a0a0a', Success: '#166534', Warning: '#92400e', Danger: '#b91c1c', Info: '#0369a1' };
const mixHex = (a, b, t) => { const x = rgbOf(a), y = rgbOf(b); return rgbHex(...x.map((v, i) => v + (y[i] - v) * t)) };
const inkFor = bg => ratio('#000000', bg) >= ratio('#ffffff', bg) ? '#000000' : '#ffffff';
/* Keep fg if it reaches the target on every background, else move its lightness until it does. */
function ensureOn(fg, bgs, target) {
  let c = fg; for (let i = 0; i < 3; i++) bgs.forEach(b => { if (ratio(c, b) < target) c = fixFg(c, b, target) });
  return bgs.every(b => ratio(c, b) >= target) ? c : inkFor(bgs[bgs.length - 1]);
}
const tone = (hex, l, maxS = .25) => { const q = hsl(hex); return hslHex(q.h, Math.min(q.s, maxS), l) };
/* Accessible dark value for a color that only has a light one. */
function darkFor(hex, role, canvas = tone(hex, .09, .2), primary) {
  const top = mixHex(canvas, '#ffffff', .1), bgs = [canvas, top];
  switch (role) {
    case 'Background': return tone(hex, .09, .2);
    case 'Surface': return tone(hex, .13, .2);
    case 'Surface variant': return tone(hex, .18, .2);
    case 'Overlay': return tone(hex, .04, .3);
    case 'Text': return ensureOn(tone(hex, .95, .2), bgs, 7);
    case 'Text secondary': return ensureOn(tone(hex, .75, .2), bgs, 4.5);
    case 'Disabled': return tone(hex, .4, .1);
    case 'Border': return ensureOn(tone(hex, .5, .2), bgs, 3);
    case 'Border subtle': return tone(hex, .25, .2);
    case 'Highlight': return tone(hex, .3, 1);
    case 'Inverse text': case 'On accent': return inkFor(primary || canvas);
    default: return ensureOn(normHex(hex), bgs, 4.5);
  }
}
/* Safe defaults for systems saved before dark mode existed. Nothing the person saved is removed. Automatic dark values follow the light color; chosen ones (darkAuto false) are kept. */
function hydrateColors(s) {
  s.colors = Array.isArray(s.colors) ? s.colors : [];
  s.colors.forEach(c => { c.hex = normHex(c.hex) || '#000000'; if (c.seed && c.hex !== ROLE_DEFAULTS[c.role]) delete c.seed });
  const first = r => s.colors.find(c => c.role === r && !c.seed) || s.colors.find(c => c.role === r);
  const fill = (c, canvas, primary) => { if (c.darkAuto === false && normHex(c.dark)) return; c.dark = darkFor(c.hex, c.role, canvas, primary); c.darkAuto = true };
  const bg = first('Background'); if (bg) fill(bg);
  const canvas = bg ? bg.dark : darkFor(ROLE_DEFAULTS.Background, 'Background');
  s.colors.filter(c => !['Background', 'Inverse text', 'On accent'].includes(c.role)).forEach(c => fill(c, canvas));
  s.colors.forEach(c => { const on = { 'Inverse text': 'Primary', 'On accent': 'Accent' }[c.role]; if (on) fill(c, canvas, (first(on) || first('Primary') || {}).dark) });
  return s;
}

/* Shadows (Figma: Drop shadow with X, Y, Blur, Spread and a color). One entry per elevation level. */
const shRgba = sh => { const [r, g, b] = rgbOf(normHex(sh.color) || '#000000'); return `rgba(${r}, ${g}, ${b}, ${Math.round(sh.opacity) / 100})` };
const shadowCss = sh => `${sh.x}px ${sh.y}px ${sh.blur}px ${sh.spread}px ${shRgba(sh)}`;
const mkSh = (name, x, y, blur, spread, opacity, color = '#000000') => ({ id: uid(), name, x, y, blur, spread, color, opacity });
const SHADOW_PRESETS = {
  'Soft (subtle, most apps)': () => [mkSh('sm', 0, 1, 2, 0, 8), mkSh('md', 0, 4, 12, -2, 10), mkSh('lg', 0, 12, 28, -6, 14), mkSh('xl', 0, 24, 48, -12, 18)],
  'Crisp (tight, high contrast)': () => [mkSh('sm', 0, 1, 1, 0, 18), mkSh('md', 0, 2, 4, 0, 20), mkSh('lg', 0, 6, 10, -1, 24), mkSh('xl', 0, 12, 20, -2, 28)],
  'Floating (large and airy)': () => [mkSh('sm', 0, 2, 6, 0, 6), mkSh('md', 0, 10, 24, -4, 10), mkSh('lg', 0, 24, 48, -8, 14), mkSh('xl', 0, 40, 80, -16, 18)],
  'Flat (borders instead of shadows)': () => []
};
/* Add a color. A role that only has its starter placeholder (seed) gets that row replaced in place, so nothing is duplicated. */
function placeColor(s, o) {
  const seed = o.role !== 'Other' && s.colors.find(c => c.role === o.role && c.seed), c = seed || { id: uid() };
  Object.assign(c, { name: o.name || o.role, hex: o.hex, role: o.role }); if (o.source) c.source = o.source; else delete c.source; delete c.seed;
  if (o.dark) { c.dark = o.dark; c.darkAuto = false } else c.darkAuto = true;
  if (!seed) s.colors.push(c); return c;
}
const seedColor = role => ({ id: uid(), name: role, hex: ROLE_DEFAULTS[role], role, seed: true });
function newSystem(o = {}) {
  return hydrateColors({ id: uid(), name: 'Untitled system', folder: 'Unsorted', platforms: ['desktop-web', 'mobile-web', 'ios', 'android'], industries: ['all'], hidden: [], colors: ['Background', 'Text', 'Success', 'Warning', 'Danger', 'Info'].map(seedColor), fonts: [], states: ['default', 'hover', 'focus', 'disabled', 'error'], spacing: '4', radii: '4, 8, 12', shadows: SHADOW_PRESETS['Soft (subtle, most apps)'](), motion: { feel: 'standard' }, components: [], icons: [], ...o })
}
function loadStore() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && d.systems) {
      S.folders = d.folders && d.folders.length ? d.folders : ['Unsorted']; if (!S.folders.includes('Unsorted')) S.folders.unshift('Unsorted'); S.systems = d.systems; S.active = d.active || null; S.last = d.last || S.active;
      S.systems.forEach(sy => { hydrateColors(sy); sy.fonts = sy.fonts || []; sy.states = sy.states || ['default', 'focus', 'disabled', 'error']; sy.spacing = String(sy.spacing || '4'); if (sy.radii === undefined) sy.radii = '4, 8, 12'; sy.shadows = sy.shadows || []; sy.icons = sy.icons || []; sy.components = sy.components || []; sy.hidden = sy.hidden || []; if (!sy.motion || typeof sy.motion !== 'object') sy.motion = { feel: 'standard' }; if (!sy.industries) sy.industries = [sy.industry && sy.industry !== 'all' ? sy.industry : 'all']; sy.platforms = [...new Set((sy.platforms || []).flatMap(p => p === 'desktop' ? ['desktop-web', 'desktop-app'] : p === 'mobile-app' ? ['ios', 'android'] : [p]))]; sy.components.forEach(c => { c.os = c.os || [] }); sy.fonts.forEach(f => { if (!Array.isArray(f.weights)) f.weights = String(f.weights || '').split(',').map(x => parseInt(x, 10)).filter(Boolean) }) }); return
    }
  } catch { }
  try { (JSON.parse(localStorage.getItem(OLD)) || []).forEach(o => { const cols = flat(o.tokens).filter(([k, v]) => normHex(v)).map(([k, v]) => ({ id: uid(), name: k, hex: normHex(v), role: 'Other' })); S.systems.push(newSystem({ name: o.name, colors: cols })) }) } catch { }
}
let prevActive = null;
/* S.last = the system the person last picked or edited. It is the default for every Add to dropdown. */
function saveStore() { S.systems.forEach(hydrateColors); if (S.active && S.systems.some(x => x.id === S.active) && (S.active !== prevActive || (typeof route === 'function' && route().view === 'systems'))) S.last = S.active; prevActive = S.active; try { localStorage.setItem(KEY, JSON.stringify({ folders: S.folders, systems: S.systems, active: S.active, last: S.last })) } catch { toast('Storage unavailable in this browser.') } }
const lastSysId = () => [S.last, S.active].find(id => id && S.systems.some(x => x.id === id)) || (S.systems[0] && S.systems[0].id) || '__new';
const cur = () => S.systems.find(s => s.id === S.active);
const mobileOnly = s => s.platforms.length > 0 && !s.platforms.some(p => POINTER.includes(p));
const sysInds = s => (s && s.industries && s.industries.length ? s.industries : ['all']);
const indSummary = s => sysInds(s).includes('all') ? 'All' : sysInds(s).map(indLabel).join(', ');
const industryMatch = e => { const s = cur(); if (!s || sysInds(s).includes('all')) return true; const i = e.industries || ['all']; return i.includes('all') || sysInds(s).some(x => i.includes(x)) };

/* the states a component should show for a given system */
function statesFor(e, s) {
  const all = (e.states || []).map(x => x.id);
  if (!s) return all;
  return (e.states || []).filter(x => s.states.includes(x.id) && !(x.when === 'pointer' && mobileOnly(s))).map(x => x.id);
}

/* ---------- export builders ----------
   One token list feeds both the Figma JSON and the CSS, so every codeSyntax name exists in code/tokens.css. */
const RAMP_STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900], RAMP_L = [.96, .9, .8, .7, .6, .5, .42, .34, .26, .18];
const rampHex = (hex, i) => { const q = hsl(hex); return hslHex(q.h, Math.max(.35, Math.min(.9, q.s)), RAMP_L[i]) };
/* Semantic CSS name for each role (shared with the Color randomizer). Other colors use --color-custom-<name>. */
const ROLE_VAR = { Primary: 'color-action-primary-default', Secondary: 'color-action-secondary-default', Background: 'color-surface-canvas', Surface: 'color-surface-surface', 'Surface variant': 'color-surface-surface-sunken', Overlay: 'color-surface-overlay', Text: 'color-text-primary', 'Text secondary': 'color-text-secondary', 'Inverse text': 'color-text-on-primary', 'On accent': 'color-text-on-accent', Disabled: 'color-text-disabled', Link: 'color-text-link', Border: 'color-border-default', 'Border subtle': 'color-border-subtle' };
/* Appends -2, -3 ... so two things with the same name never overwrite each other. */
const uniqueNamer = () => { const used = new Set(); return name => { let n = name, i = 2; while (used.has(n)) n = name + '-' + i++; used.add(n); return n } };
const toPx = v => { const n = parseFloat(v); if (!Number.isFinite(n)) return 0; const t = String(v); return /rem|em/.test(t) ? n * 16 : /%/.test(t) ? (n >= 50 ? 9999 : n) : n };
const round4 = n => Math.round(n * 10000) / 10000;
const srgb = (hex, alpha = 1) => ({ colorSpace: 'srgb', components: rgbOf(hex).map(v => round4(v / 255)), alpha: round4(alpha), hex });
const fontStack = family => ({ serif: 'serif', monospace: 'mono' }[(FONTMAP.get(family) || [])[1]] || 'sans');
const STACKS = { sans: 'system-ui, -apple-system, "Segoe UI", sans-serif', serif: 'Georgia, "Times New Roman", serif', mono: 'ui-monospace, Menlo, Consolas, monospace' };

const SC = { fill: ['FRAME_FILL', 'SHAPE_FILL'], text: ['TEXT_FILL'], stroke: ['STROKE_COLOR'], any: ['FRAME_FILL', 'SHAPE_FILL', 'TEXT_FILL', 'STROKE_COLOR'], radius: ['CORNER_RADIUS'], space: ['GAP', 'WIDTH_HEIGHT'], size: ['WIDTH_HEIGHT'], width: ['STROKE_FLOAT'] };

const COMPONENT_MAP = (() => {
  const a = 'color.action.', t = 'color.text.', sf = 'color.surface.', b = 'color.border.', fb = 'color.feedback.';
  const button = {}; ['primary', 'secondary', 'ghost', 'destructive'].forEach(v => { ['default', 'hover', 'active', 'focus-visible', 'disabled'].forEach(st => button[`${v}.bg-${st}`] = `${a}${v}.${st}`); button[`${v}.text`] = `${a}${v}.text`; button[`${v}.text-disabled`] = t + 'disabled' });
  Object.assign(button, { radius: 'radius.md', 'padding-x': 'space.4', gap: 'space.2', 'min-height': 'target.recommended' });
  const field = { bg: sf + 'surface', text: t + 'primary', placeholder: t + 'muted', border: b + 'default', 'border-focus': b + 'focus', 'border-error': fb + 'danger.border', 'error-text': fb + 'danger.text', radius: 'radius.sm', 'padding-x': 'space.3', 'min-height': 'target.recommended' };
  const alert = { radius: 'radius.md', padding: 'space.4' }; ['success', 'warning', 'danger', 'info'].forEach(v => ['bg', 'border', 'text', 'icon'].forEach(p => alert[`${v}.${p}`] = `${fb}${v}.${p}`));
  return {
    button, input: field, select: { ...field, 'menu-bg': sf + 'surface-raised' },
    checkbox: { bg: sf + 'surface', 'bg-checked': a + 'primary.default', border: b + 'default', check: a + 'primary.text', size: 'space.6', radius: 'radius.xs', target: 'target.min-aa' },
    card: { bg: sf + 'surface', text: t + 'primary', border: b + 'subtle', radius: 'radius.lg', padding: 'space.4' },
    badge: { bg: sf + 'surface-sunken', text: t + 'primary', border: b + 'default', radius: 'radius.full', 'padding-x': 'space.2' },
    alert,
    dialog: { bg: sf + 'surface-raised', text: t + 'primary', border: b + 'subtle', scrim: sf + 'overlay', radius: 'radius.xl', padding: 'space.6' },
    tabs: { text: t + 'secondary', 'text-selected': t + 'primary', indicator: a + 'primary.default', border: b + 'subtle', gap: 'space.4', 'min-height': 'target.recommended' },
    navbar: { bg: sf + 'surface', text: t + 'primary', link: t + 'link', border: b + 'subtle', height: 'space.16', 'padding-x': 'space.4' }
  };
})();

/* Figma scopes. Primitives and code-only tokens get none, so they never show in pickers.
   Semantic and Component variables get one narrow purpose each. */
const NON_PICKER_TOPS = new Set(['duration', 'z', 'breakpoint', 'motion']);
const ROLE_SCOPES = { Background: SC.fill, Surface: SC.fill, 'Surface variant': SC.fill, Overlay: SC.fill, Text: SC.text, 'Text secondary': SC.text, 'Inverse text': SC.text, 'On accent': SC.text, Link: SC.text, Disabled: SC.text, Border: SC.stroke, 'Border subtle': SC.stroke };
function scopesFor(set, path, type, given, extra) {
  const top = path[0], leaf = path[path.length - 1];
  if (set === 'Primitives' || NON_PICKER_TOPS.has(top)) return [];
  if (type === 'color') {
    if (extra && extra.role) return ROLE_SCOPES[extra.role] || SC.any;
    if (top === 'color') { const g = path[1]; if (g === 'surface') return SC.fill; if (g === 'text') return SC.text; if (g === 'border') return SC.stroke; if (g === 'action') return leaf === 'text' ? SC.text : SC.fill; if (g === 'feedback') return leaf === 'bg' ? SC.fill : leaf === 'border' ? SC.stroke : leaf === 'text' ? SC.text : ['SHAPE_FILL', 'STROKE_COLOR']; return given }
    if (top === 'focus-ring') return SC.stroke;
    if (leaf === 'indicator' || leaf === 'scrim') return SC.fill;
    if (leaf === 'check' || leaf === 'icon') return ['SHAPE_FILL', 'STROKE_COLOR'];
    if (/^border/.test(leaf)) return SC.stroke;
    if (/^text|-text$|^placeholder$|^link$/.test(leaf)) return SC.text;
    if (/^bg|-bg$/.test(leaf)) return SC.fill;
    return given;
  }
  if (type === 'dimension') {
    if (leaf === 'radius' || path.includes('radius')) return SC.radius;
    if (top === 'focus-ring') return leaf === 'width' ? SC.width : leaf === 'offset' ? ['EFFECT_FLOAT'] : given;
    if (top === 'target') return SC.size;
    if (['padding', 'padding-x', 'gap'].includes(leaf)) return ['GAP'];
    if (['min-height', 'height', 'size', 'target'].includes(leaf)) return SC.size;
  }
  return given;
}

function tokenModel(s) {
  s = hydrateColors(JSON.parse(JSON.stringify({ ...s, colors: s.colors || [] })));
  const prim = [], sem = [], comp = [], byKey = new Map(), cssNames = new Set();
  const add = (list, setName, path, type, light, dark, scopes, extra = {}) => {
    const key = path.join('.'), css = '--' + path.join('-');
    if (byKey.has(key) || cssNames.has(css)) throw new Error('Duplicate token ' + key);
    scopes = scopesFor(setName, path, type, scopes, extra);
    const tk = { set: setName, path, key, css, type, light, dark: dark === undefined ? light : dark, scopes, ...extra };
    byKey.set(key, tk); cssNames.add(css); list.push(tk); return tk;
  };
  const P = (path, type, value, scopes, extra) => add(prim, 'Primitives', path, type, value, value, scopes, extra);
  const col = (hex, a = 1) => ({ hex, a });
  const first = r => s.colors.find(c => c.role === r && !c.seed) || s.colors.find(c => c.role === r);
  const pair = (role, fbHex) => { const c = first(role); return c ? { l: c.hex, d: c.dark } : fbHex ? { l: fbHex, d: darkFor(fbHex, role) } : null };

  /* ----- Tier 1: the person's exact colors, then ramps ----- */
  const nameColor = uniqueNamer(), own = s.colors.map(c => {
    const n = nameColor(slug(c.name));
    return { c, n, l: P(['color', 'base', n, 'light'], 'color', col(c.hex), SC.any), d: P(['color', 'base', n, 'dark'], 'color', col(c.dark), SC.any) };
  });
  const bg = pair('Background', ROLE_DEFAULTS.Background), text = pair('Text', ROLE_DEFAULTS.Text);
  const primary = pair('Primary', ROLE_DEFAULTS.Primary), secondary = pair('Secondary', ROLE_DEFAULTS.Secondary);
  const statusHex = r => pair(r, ROLE_DEFAULTS[r]);
  const neutralHue = hsl(text.l).h, neutral = l => hslHex(neutralHue, .08, l);
  RAMP_STEPS.forEach((st, i) => P(['color', 'ramp', 'neutral', String(st)], 'color', col(neutral(RAMP_L[i])), SC.any));
  [['white', '#ffffff'], ['off-white', neutral(.98)], ['off-black', neutral(.07)], ['black', '#000000']].forEach(([n, h]) => P(['color', 'ramp', 'neutral', n], 'color', col(h), SC.any));
  const ramps = { primary: primary.l, secondary: secondary.l, success: statusHex('Success').l, warning: statusHex('Warning').l, danger: statusHex('Danger').l, info: statusHex('Info').l };
  ['Accent', 'Tertiary'].forEach(r => { const c = first(r); if (c) ramps[r.toLowerCase()] = c.hex });
  Object.entries(ramps).forEach(([n, h]) => RAMP_STEPS.forEach((st, i) => P(['color', 'ramp', n, String(st)], 'color', col(rampHex(h, i)), SC.any)));

  for (let i = 0; i <= 24; i++) P(['space', String(i)], 'dimension', i * 4, SC.space);
  P(['space', 'base'], 'dimension', toPx(s.spacing) || 4, SC.space);
  const radii = String(s.radii).split(',').map(x => x.trim()).filter(Boolean).map(toPx);
  const sm = radii[0] ?? 4, md = radii[1] ?? sm * 2, lg = radii[2] ?? md + 4, xl = radii[3] ?? lg + 4;
  [['none', 0], ['xs', Math.round(sm / 2)], ['sm', sm], ['md', md], ['lg', lg], ['xl', xl], ['full', 9999]].forEach(([n, v]) => P(['radius', n], 'dimension', v, SC.radius));
  radii.slice(4).forEach((v, i) => P(['radius', 'custom-' + (i + 1)], 'dimension', v, SC.radius));
  [1, 2, 4].forEach(v => P(['border-width', String(v)], 'dimension', v, SC.width));

  const nameFont = uniqueNamer(), fonts = (s.fonts || []).filter(f => String(f.family || '').trim()).map(f => ({ ...f, key: nameFont(slug(f.role)) }));
  if (!fonts.some(f => f.key === 'body')) fonts.push({ role: 'Body', key: nameFont('body'), family: 'Inter', weights: [400, 700] });
  fonts.forEach(f => P(['font', 'family', f.key], 'fontFamily', f.family.trim(), ['FONT_FAMILY'], { stack: fontStack(f.family), weights: f.weights }));
  const SIZES = [['xs', 12, 16, .25], ['sm', 14, 20, 0], ['md', 16, 24, 0], ['lg', 18, 28, 0], ['xl', 20, 28, -.25], ['2xl', 24, 32, -.5]];
  SIZES.forEach(([n, size, lh, ls]) => { P(['font', 'size', n], 'dimension', size, ['FONT_SIZE']); P(['font', 'line-height', n], 'dimension', lh, ['LINE_HEIGHT']); P(['font', 'letter-spacing', n], 'dimension', ls, ['LETTER_SPACING']) });
  [...new Set([400, 500, 600, 700, ...fonts.flatMap(f => f.weights || [])])].sort((a, b) => a - b).forEach(w => P(['font', 'weight', String(w)], 'number', Number(w), ['FONT_WEIGHT']));
  [['none', 0], ['fast', .1], ['quick', .15], ['base', .2], ['moderate', .3], ['slow', .5]].forEach(([n, v]) => P(['duration', n], 'duration', v, ['ALL_SCOPES']));
  P(['motion', 'reduced'], 'number', 0, ['ALL_SCOPES'], { boolean: true });
  [['base', 0], ['dropdown', 1000], ['sticky', 1100], ['overlay', 1200], ['dialog', 1300], ['toast', 1400], ['tooltip', 1500]].forEach(([n, v]) => P(['z', n], 'number', v, ['ALL_SCOPES']));
  [['sm', 480], ['md', 768], ['lg', 1024], ['xl', 1280]].forEach(([n, v]) => P(['breakpoint', n], 'dimension', v, SC.size));

  /* ----- Tier 2: semantic, one path per meaning with a light and a dark value ----- */
  const derived = uniqueNamer(), literal = new Map();
  prim.filter(t => t.type === 'color').forEach(t => { const k = t.light.hex + '/' + t.light.a; if (!literal.has(k)) literal.set(k, t.key) });
  const ref = (hex, a, hint) => { const k = hex + '/' + a; if (!literal.has(k)) literal.set(k, P(['color', 'derived', derived(hint)], 'color', col(hex, a), SC.any).key); return { ref: literal.get(k) } };
  const M = (path, l, d, scopes, a = 1, da = a) => { const hint = path.split('.').slice(1).join('-') || path; return add(sem, 'Semantic', path.split('.'), 'color', ref(l, a, hint + '-light'), ref(d, da, hint + '-dark'), scopes) };
  const both = fn => [fn('l'), fn('d')];

  const surfP = pair('Surface'), variantP = pair('Surface variant');
  const surf = { l: surfP ? surfP.l : mixHex(bg.l, text.l, .02), d: surfP ? surfP.d : mixHex(bg.d, '#ffffff', .04) };
  const raised = { l: mixHex(surf.l, '#ffffff', .6), d: mixHex(surf.d, '#ffffff', .05) };
  const sunken = variantP || { l: mixHex(bg.l, text.l, .05), d: mixHex(bg.d, '#000000', .25) };
  const surfaces = m => [bg[m], surf[m], raised[m]];
  const overlay = pair('Overlay', '#000000');
  M('color.surface.canvas', bg.l, bg.d, SC.fill); M('color.surface.surface', surf.l, surf.d, SC.fill);
  M('color.surface.surface-raised', raised.l, raised.d, SC.fill); M('color.surface.surface-sunken', sunken.l, sunken.d, SC.fill);
  M('color.surface.overlay', overlay.l, overlay.d, SC.fill, .6, .7); M('color.surface.inverse', text.l, text.d, SC.fill);

  const derivedText = (fg, target) => both(m => ensureOn(fg(m), surfaces(m), target));
  const second = pair('Text secondary') || (([l, d]) => ({ l, d }))(derivedText(m => mixHex(text[m], bg[m], .25), 4.5));
  const link = pair('Link') || (([l, d]) => ({ l, d }))(derivedText(m => primary[m], 4.5));
  const inv = pair('Inverse text') || { l: inkFor(primary.l), d: inkFor(primary.d) };
  const accent = pair('Accent') || primary;
  const onAccent = pair('On accent') || { l: inkFor(accent.l), d: inkFor(accent.d) };
  const disabled = pair('Disabled') || { l: mixHex(text.l, bg.l, .55), d: mixHex(text.d, bg.d, .55) };
  M('color.text.primary', text.l, text.d, SC.text); M('color.text.secondary', second.l, second.d, SC.text);
  M('color.text.muted', ...derivedText(m => mixHex(text[m], bg[m], .35), 4.5), SC.text);
  M('color.text.disabled', disabled.l, disabled.d, SC.text); M('color.text.inverse', bg.l, bg.d, SC.text);
  M('color.text.on-primary', inv.l, inv.d, SC.text); M('color.text.on-accent', onAccent.l, onAccent.d, SC.text); M('color.text.link', link.l, link.d, SC.text);

  const borderP = pair('Border'), subtleP = pair('Border subtle');
  const border = borderP || (([l, d]) => ({ l, d }))(derivedText(m => mixHex(text[m], bg[m], .5), 3));
  const subtle = subtleP || { l: mixHex(bg.l, text.l, .12), d: mixHex(bg.d, text.d, .15) };
  M('color.border.subtle', subtle.l, subtle.d, SC.stroke); M('color.border.default', border.l, border.d, SC.stroke);
  M('color.border.strong', ...derivedText(m => mixHex(border[m], text[m], .4), 3), SC.stroke);
  const ring = derivedText(m => primary[m], 3);
  M('color.border.focus', ...ring, SC.stroke);

  const shade = (c, amt) => ({ l: mixHex(c.l, '#000000', amt), d: mixHex(c.d, '#ffffff', amt) });
  const action = (name, base, label) => {
    const hover = shade(base, .1), active = shade(base, .2);
    [['default', base], ['hover', hover], ['active', active], ['focus-visible', base]].forEach(([st, c]) => M(`color.action.${name}.${st}`, c.l, c.d, SC.fill));
    M(`color.action.${name}.disabled`, mixHex(base.l, bg.l, .65), mixHex(base.d, bg.d, .65), SC.fill);
    M(`color.action.${name}.text`, label.l, label.d, SC.text);
  };
  const ink = c => ({ l: inkFor(c.l), d: inkFor(c.d) });
  action('primary', primary, inv); action('secondary', secondary, ink(secondary));
  const ghost = { l: bg.l, d: bg.d };
  [['default', ghost, 0], ['hover', sunken, 1], ['active', { l: mixHex(sunken.l, text.l, .08), d: mixHex(sunken.d, text.d, .12) }, 1], ['focus-visible', ghost, 0], ['disabled', ghost, 0]].forEach(([st, c, a]) => M('color.action.ghost.' + st, c.l, c.d, SC.fill, a));
  M('color.action.ghost.text', link.l, link.d, SC.text);
  const danger = statusHex('Danger'); action('destructive', danger, ink(danger));

  ['success', 'warning', 'danger', 'info'].forEach(n => {
    const c = statusHex(n[0].toUpperCase() + n.slice(1)), fill = { l: mixHex(bg.l, c.l, .08), d: mixHex(bg.d, c.d, .14) };
    const on = (target) => both(m => ensureOn(c[m], [fill[m], ...surfaces(m)], target));
    M(`color.feedback.${n}.bg`, fill.l, fill.d, SC.fill); M(`color.feedback.${n}.border`, ...on(3), SC.stroke);
    M(`color.feedback.${n}.text`, ...on(4.5), SC.text); M(`color.feedback.${n}.icon`, ...on(3), ['SHAPE_FILL', 'STROKE_COLOR']);
  });
  own.forEach(o => add(sem, 'Semantic', ['color', 'custom', o.n], 'color', { ref: o.l.key }, { ref: o.d.key }, SC.any, { desc: o.c.role + (o.c.source ? ' (from ' + o.c.source + ')' : ''), role: o.c.role }));

  const alias = (list, setName, path, target, scopes) => add(list, setName, path.split('.'), byKey.get(target).type, { ref: target }, { ref: target }, scopes || byKey.get(target).scopes);
  M('focus-ring.color', ...ring, SC.stroke);
  alias(sem, 'Semantic', 'focus-ring.width', 'border-width.2');
  add(sem, 'Semantic', ['focus-ring', 'offset'], 'dimension', 2, 2, SC.width);
  add(sem, 'Semantic', ['target', 'min-aa'], 'dimension', 24, 24, SC.size);
  add(sem, 'Semantic', ['target', 'recommended'], 'dimension', 44, 44, SC.size);

  /* ----- Tier 3: component tokens ----- */
  Object.entries(COMPONENT_MAP).forEach(([c, map]) => Object.entries(map).forEach(([k, target]) => alias(comp, 'Component', c + '.' + k, target)));

  const resolve = (tk, mode) => { const v = tk[mode]; return v && v.ref ? resolve(byKey.get(v.ref), mode) : v };

  /* ----- composite styles (never part of the variable files) ----- */
  const nameShadow = uniqueNamer(), shadows = (s.shadows || []).map(sh => ({ ...sh, key: nameShadow(slug(sh.name)) }));
  const body = fonts.find(f => f.key === 'body'), heading = fonts.find(f => ['heading', 'display'].includes(f.key)) || body;
  const nameStyle = uniqueNamer(), style = (name, f, size, weight) => ({ name: nameStyle(name), font: f.key, size, weight });
  const have = w => (body.weights || []).includes(w) ? w : (body.weights || [400])[0];
  const styles = [style('display', fonts.find(f => f.key === 'display') || heading, '2xl', 700), style('heading', heading, 'xl', 700), style('title', heading, 'lg', 600), style('body', body, 'md', have(400)), style('body-small', body, 'sm', have(400)), style('label', body, 'sm', 500), style('caption', body, 'xs', have(400))];
  fonts.filter(f => !['body', 'display', 'heading', 'label', 'caption'].includes(f.key)).forEach(f => styles.push(style(f.key, f, 'md', (f.weights || [400])[0])));
  const easing = { standard: [.2, 0, 0, 1], enter: [0, 0, 0, 1], exit: [.3, 0, 1, 1] };
  const tax = TAX.resolve(s), all = [...prim, ...sem, ...comp], names = TAX.names(tax, all);
  return { prim, sem, comp, byKey, resolve, shadows, styles, easing, fonts, motion: MOTION_LIB.resolve(s.motion), tax, names, cssMap: TAX.cssMap(all, names) };
}

const FIGMA_TYPE = { color: 'color', dimension: 'dimension', number: 'number', duration: 'duration', fontFamily: 'fontFamily' };
function figmaValue(type, v) {
  return type === 'color' ? srgb(v.hex, v.a) : type === 'dimension' ? { value: v, unit: 'px' } : type === 'duration' ? { value: v, unit: 's' } : v;
}
const putPath = (root, path, leaf) => {
  let o = root; path.slice(0, -1).forEach(p => { o = o[p] = o[p] || {}; if (o.$type) throw new Error('Token and group share the path ' + path.join('/')) });
  if (o[path[path.length - 1]]) throw new Error('Duplicate path ' + path.join('/'));
  o[path[path.length - 1]] = leaf;
};
function figmaDoc(m, list, mode, modeName) {
  const doc = { $extensions: { 'com.figma.modeName': modeName, 'com.designsystem.taxonomy': { rule: m.tax, style: TAX.describe(m.tax), example: TAX.fmt(m.tax, TAX.REF) } } };
  list.forEach(tk => {
    const nm = m.names.get(tk.key), ext = { 'com.figma.scopes': tk.scopes, 'com.figma.codeSyntax': { WEB: `var(${nm.css})`, ANDROID: nm.android, iOS: nm.ios } };
    if (tk.set === 'Primitives') ext['com.figma.hiddenFromPublishing'] = true;
    if (tk.weights) ext['com.designsystem.weights'] = tk.weights;
    if (tk.boolean) ext['com.figma.type'] = 'boolean';
    const v = tk[mode];
    if (v && v.ref) { const to = m.byKey.get(v.ref); if (to.set !== tk.set) ext['com.figma.aliasData'] = { targetVariableName: to.path.join('/'), targetVariableSetName: to.set } }
    putPath(doc, tk.path, { $type: FIGMA_TYPE[tk.type], $value: figmaValue(tk.type, m.resolve(tk, mode)), ...(tk.desc ? { $description: tk.desc } : {}), $extensions: ext });
  });
  return doc;
}
function figmaComposite(m) {
  const doc = {}, val = k => m.resolve(m.byKey.get(k), 'light'), px = k => ({ value: val(k), unit: 'px' });
  m.shadows.forEach(sh => putPath(doc, ['shadow', sh.key], { $type: 'shadow', $value: { color: srgb(normHex(sh.color) || '#000000', Math.round(sh.opacity) / 100), offsetX: { value: +sh.x || 0, unit: 'px' }, offsetY: { value: +sh.y || 0, unit: 'px' }, blur: { value: +sh.blur || 0, unit: 'px' }, spread: { value: +sh.spread || 0, unit: 'px' } } }));
  putPath(doc, ['gradient', 'brand'], { $type: 'gradient', $value: [['primary', 0], ['secondary', 1]].map(([n, position]) => ({ color: srgb(val(`color.action.${n}.default`).hex), position })) });
  Object.entries(m.easing).forEach(([n, v]) => putPath(doc, ['easing', n], { $type: 'cubicBezier', $value: v }));
  m.styles.forEach(t => putPath(doc, ['typography', t.name], { $type: 'typography', $value: { fontFamily: val('font.family.' + t.font), fontSize: px('font.size.' + t.size), fontWeight: t.weight, lineHeight: round4(val('font.line-height.' + t.size) / val('font.size.' + t.size)), letterSpacing: px('font.letter-spacing.' + t.size) } }));
  return doc;
}
function figmaFiles(s) {
  const m = tokenModel(s), j = d => JSON.stringify(d, null, 2);
  return [['figma/01-primitives.tokens.json', j(figmaDoc(m, m.prim, 'light', 'Value'))],
  ['figma/02-semantic-light.tokens.json', j(figmaDoc(m, m.sem, 'light', 'Light'))], ['figma/02-semantic-dark.tokens.json', j(figmaDoc(m, m.sem, 'dark', 'Dark'))],
  ['figma/03-component-light.tokens.json', j(figmaDoc(m, m.comp, 'light', 'Light'))], ['figma/03-component-dark.tokens.json', j(figmaDoc(m, m.comp, 'dark', 'Dark'))],
  ['figma/04-composite-styles.tokens.json', j(figmaComposite(m))]].map(([name, data]) => ({ name, data }));
}

function cssValue(m, tk, mode) {
  const v = tk[mode];
  if (v && v.ref) return `var(${m.byKey.get(v.ref).css})`;
  if (tk.type === 'color') return v.a === 1 ? v.hex : `rgb(${rgbOf(v.hex).join(' ')} / ${v.a})`;
  if (tk.type === 'dimension') return v + 'px';
  if (tk.type === 'duration') return v + 's';
  if (tk.type === 'fontFamily') return `'${String(v).replace(/['\;{}<>]/g, '')}', var(--font-fallback-${tk.stack})`;
  return String(v);
}
/* opt.canonical keeps the neutral --a-b-c names that the live preview and component CSS are written against. */
function tokensCss(s, opt) {
  const m = tokenModel(s), lines = (list, mode, pad = '  ') => list.map(t => `${pad}${t.css}: ${cssValue(m, t, mode)};`).join('\n');
  const themed = [...m.sem, ...m.comp];
  const extra = [...Object.entries(STACKS).map(([k, v]) => `  --font-fallback-${k}: ${v};`), ...m.shadows.map(sh => `  --shadow-${sh.key}: ${shadowCss(sh)};`), ...Object.entries(m.easing).map(([k, v]) => `  --easing-${k}: cubic-bezier(${v.join(', ')});`), '  --gradient-brand: linear-gradient(135deg, var(--color-action-primary-default), var(--color-action-secondary-default));'].join('\n');
  const classes = [...m.shadows.map(sh => `.shadow-${sh.key} { box-shadow: var(--shadow-${sh.key}); }`), ...m.styles.map(t => `.text-${t.name} { font-family: var(--font-family-${t.font}); font-size: var(--font-size-${t.size}); line-height: var(--font-line-height-${t.size}); letter-spacing: var(--font-letter-spacing-${t.size}); font-weight: ${t.weight}; }`)].join('\n');
  const still = m.prim.filter(t => t.type === 'duration').map(t => `    ${t.css}: 0s;`).join('\n');
  return TAX.rewriteCss(`/* Generated for ${sysName(s)}. Naming: ${TAX.describe(m.tax)}. Light is the default; set data-theme="dark" for dark mode. */\n:root {\n${lines(m.prim, 'light')}\n${extra}\n}\n\n:root, [data-theme="light"] {\n  color-scheme: light;\n${lines(themed, 'light')}\n}\n\n[data-theme="dark"] {\n  color-scheme: dark;\n${lines(themed, 'dark')}\n}\n\n@media (prefers-reduced-motion: reduce) {\n  :root {\n${still}\n    --motion-reduced: 1;\n  }\n}\n\n/* Motion tokens. Reduced-motion overrides are in the block below. */\n${MOTION_LIB.tokensCss(m.motion)}\n\n${classes}\n`, opt && opt.canonical ? null : m.cssMap);
}
/* Tailwind CSS v4. "reference" maps utilities onto tokens.css without declaring the variables a second time. */
function tailwindCss(s) {
  const m = tokenModel(s), short = { surface: '', text: 'fg-', border: 'line-' }, name = uniqueNamer(), out = [];
  m.sem.filter(t => t.type === 'color').forEach(t => { const p = t.path[0] === 'color' ? t.path.slice(1) : t.path; const n = p[0] in short ? short[p[0]] + p.slice(1).join('-') : p.join('-'); out.push(`  --color-${name(n)}: var(${t.css});`) });
  out.push('  --spacing: var(--space-1);');
  m.prim.filter(t => t.path[0] === 'radius').forEach(t => out.push(`  ${t.css}: var(${t.css});`));
  m.fonts.forEach(f => out.push(`  --font-${f.key}: var(--font-family-${f.key});`));
  m.prim.filter(t => t.path[0] === 'font' && t.path[1] === 'size').forEach(t => out.push(`  --text-${t.path[2]}: var(${t.css});`, `  --text-${t.path[2]}--line-height: var(--font-line-height-${t.path[2]});`));
  m.shadows.forEach(sh => out.push(`  --shadow-${sh.key}: var(--shadow-${sh.key});`));
  Object.keys(m.easing).forEach(k => out.push(`  --ease-${k}: var(--easing-${k});`));
  m.prim.filter(t => t.path[0] === 'breakpoint').forEach(t => out.push(`  --breakpoint-${t.path[1]}: ${t.light}px;`));
  return TAX.rewriteCss(`/* Tailwind CSS v4. Import after "tailwindcss". */\n@import "./tokens.css";\n\n@theme inline reference {\n${out.join('\n')}\n}\n`, m.cssMap);
}
const cssVars = tokensCss;

/* ---------- TypeScript names ---------- */
function tokensTs(s) {
  const m = tokenModel(s), all = [...m.prim, ...m.sem, ...m.comp], q = JSON.stringify;
  const vals = mode => [...m.sem, ...m.comp].filter(t => t.type === 'color').map(t => { const v = m.resolve(t, mode); return `    ${q(t.key)}: ${q(v.a === 1 ? v.hex : cssValue(m, { ...t, [mode]: v }, mode))}` }).join(',\n');
  const nm = t => m.names.get(t.key);
  return `/* Generated for ${sysName(s)}. Names match code/tokens.css and the Figma Web code syntax. Naming: ${TAX.describe(m.tax)}. */\nexport const tokens = {\n${all.map(t => `  ${q(t.key)}: ${q(nm(t).css)}`).join(',\n')}\n} as const;\n\n/** The written name of every token under this system's naming taxonomy, plus the Android and iOS forms. */\nexport const tokenNames = {\n${all.map(t => `  ${q(t.key)}: { name: ${q(nm(t).name)}, android: ${q(nm(t).android)}, ios: ${q(nm(t).ios)} }`).join(',\n')}\n} as const;\n\nexport type TokenName = keyof typeof tokens;\nexport type CssVariable = (typeof tokens)[TokenName];\nexport type Theme = 'light' | 'dark';\n\n/** The CSS value for a token, for example cssVar('color.text.primary') gives 'var(--color-text-primary)'. */\nexport const cssVar = (name: TokenName): string => \`var(\${tokens[name]})\`;\n\n/** Resolved semantic and component colors for each theme, for tests and tools that cannot read CSS. */\nexport const colors = {\n  light: {\n${vals('light')}\n  },\n  dark: {\n${vals('dark')}\n  }\n} as const;\n`;
}

/* ---------- role-aware WCAG pairs ---------- */
const trunc2 = r => Math.floor(r * 100 + 1e-9) / 100;
const PAIR_BGS = [['color.surface.canvas', 'Background'], ['color.surface.surface', 'Surface'], ['color.surface.surface-raised', 'Surface']];
/* Text needs 4.5:1 (AA, 7:1 reported as AAA). Borders, focus ring and status icons are UI parts and need 3:1 (WCAG 1.4.11). Both themes. */
function semanticPairs(s, m = tokenModel(s)) {
  const out = [], hasRole = r => s.colors.some(c => c.role === r), has = k => m.byKey.has(k);
  const accent = m.sem.find(t => t.key.startsWith('color.custom.') && /^Accent/.test(t.desc || ''));
  const add = (kind, fk, fgRole, bk, bgRole) => {
    if (!has(fk) || !has(bk)) return;
    ['light', 'dark'].forEach(mode => {
      const fg = m.resolve(m.byKey.get(fk), mode).hex, bg = m.resolve(m.byKey.get(bk), mode).hex, need = kind === 'text' ? 4.5 : 3, r = ratio(fg, bg);
      out.push({ mode, kind, fk, bk, fgRole, bgRole, fg, bg, r, need, ok: trunc2(r) >= need, aaa: kind === 'text' && trunc2(r) >= 7 });
    });
  };
  const text = [['color.text.primary', 'Text'], ['color.text.secondary', 'Text secondary'], ['color.text.link', hasRole('Link') ? 'Link' : 'Primary']];
  ['success', 'warning', 'danger', 'info'].forEach(n => text.push([`color.feedback.${n}.text`, n[0].toUpperCase() + n.slice(1)]));
  text.forEach(([k, r]) => PAIR_BGS.forEach(([b, br]) => add('text', k, r, b, br)));
  ['success', 'warning', 'danger', 'info'].forEach(n => add('text', `color.feedback.${n}.text`, n[0].toUpperCase() + n.slice(1), `color.feedback.${n}.bg`, n[0].toUpperCase() + n.slice(1)));
  add('text', 'color.text.on-primary', 'Inverse text', 'color.action.primary.default', 'Primary');
  add('text', 'color.text.on-accent', 'On accent', accent ? accent.key : 'color.action.primary.default', accent ? 'Accent' : 'Primary');
  add('text', 'color.action.secondary.text', null, 'color.action.secondary.default', 'Secondary');
  add('text', 'color.action.destructive.text', null, 'color.action.destructive.default', 'Danger');
  [['color.border.default', 'Border'], ['color.border.strong', 'Border'], ['focus-ring.color', 'Primary']].forEach(([k, r]) => PAIR_BGS.forEach(([b, br]) => add('ui', k, r, b, br)));
  ['success', 'warning', 'danger', 'info'].forEach(n => ['border', 'icon'].forEach(p => PAIR_BGS.forEach(([b, br]) => add('ui', `color.feedback.${n}.${p}`, n[0].toUpperCase() + n.slice(1), b, br))));
  return out;
}
const pairName = k => k.replace(/^color\./, '').replace(/\./g, ' ');
/* The user color that a failing pair can change. Dark fixes only touch the dark value. */
const fixTarget = (s, p) => p.fgRole && (s.colors.find(c => c.role === p.fgRole && !c.seed) || s.colors.find(c => c.role === p.fgRole));
const applyFix = (c, mode, hex) => { if (mode === 'dark') { c.dark = hex; c.darkAuto = false } else c.hex = hex };

/* ---------- readiness: checks before export ---------- */
function readiness(s) {
  const m = tokenModel(s), pairs = semanticPairs(s, m), files = figmaFiles(s), css = tokensCss(s), checks = [], MODES = [['light', 'Light'], ['dark', 'Dark']];
  const pairLine = p => { const t = fixTarget(s, p); return { text: `${pairName(p.fk)} on ${pairName(p.bk)}: ${fmtRatio(p.r)}:1 (needs ${p.need}:1)`, fix: t ? { id: t.id, mode: p.mode, need: p.need, fg: p.fg, bg: p.bg } : null } };
  MODES.forEach(([mode, label]) => [['text', 'Text contrast', 'AA 4.5:1'], ['ui', 'UI part contrast', '3:1']].forEach(([kind, name, rule]) => {
    const list = pairs.filter(p => p.mode === mode && p.kind === kind), bad = list.filter(p => !p.ok), aaa = list.filter(p => p.aaa).length;
    checks.push({ id: `${kind}-${mode}`, label: `${name}, ${label}`, status: bad.length ? 'fail' : 'pass', summary: bad.length ? `${bad.length} of ${list.length} pairs fail ${rule}` : `${list.length} pairs pass ${rule}` + (kind === 'text' ? `, ${aaa} also reach AAA 7:1` : ''), lines: bad.map(pairLine) });
  }));
  const flatDoc = d => { const o = new Map(), walk = (n, p) => Object.entries(n).forEach(([k, v]) => { if (k[0] === '$') return; if (v && v.$type) o.set([...p, k].join('/'), v); else walk(v, [...p, k]) }); walk(d, []); return o };
  const parsed = Object.fromEntries(files.map(f => [f.name.split('/')[1].replace('.tokens.json', ''), JSON.parse(f.data)]));
  const parity = [];
  [['02-semantic', 'Semantic'], ['03-component', 'Component']].forEach(([k, n]) => {
    const a = flatDoc(parsed[k + '-light']), b = flatDoc(parsed[k + '-dark']);
    [...a.keys()].forEach(p => { if (!b.has(p)) parity.push(`${n}: ${p} is missing in Dark`); else if (a.get(p).$type !== b.get(p).$type) parity.push(`${n}: ${p} has a different type in Dark`) });
    [...b.keys()].forEach(p => { if (!a.has(p)) parity.push(`${n}: ${p} is missing in Light`) });
  });
  checks.push({ id: 'parity', label: 'Light and Dark parity', status: parity.length ? 'fail' : 'pass', summary: parity.length ? `${parity.length} mismatches` : 'Every key and type matches in both modes', lines: parity.slice(0, 20).map(text => ({ text })) });
  const grid = [], warnGrid = [], dim = k => m.resolve(m.byKey.get(k), 'light');
  m.prim.filter(t => t.path[0] === 'space').forEach(t => { if (t.light % 4) grid.push(`${t.key} is ${t.light}px`) });
  m.comp.filter(t => t.type === 'dimension' && /^(space|target)\./.test(t.light.ref || '')).forEach(t => { const v = dim(t.key); if (v % 4) grid.push(`${t.key} is ${v}px`) });
  m.prim.filter(t => t.path[0] === 'radius' && !['none', 'xs', 'full'].includes(t.path[1])).forEach(t => { if (t.light % 4) warnGrid.push(`${t.key} is ${t.light}px, not a multiple of 4`) });
  checks.push({ id: 'grid', label: '4px grid', status: grid.length ? 'fail' : warnGrid.length ? 'warn' : 'pass', summary: grid.length ? `${grid.length} spacing values off the grid` : warnGrid.length ? `${warnGrid.length} corner radii off the grid` : 'Spacing and sizes are multiples of 4px', lines: [...grid, ...warnGrid].map(text => ({ text })) });
  const tgt = dim('target.min-aa'), rec = dim('target.recommended'), small = m.comp.filter(t => /min-height|target$/.test(t.key) && t.type === 'dimension' && dim(t.key) < 24).map(t => t.key);
  checks.push({ id: 'target', label: 'Touch target size', status: tgt < 24 || small.length ? 'fail' : rec < 44 ? 'warn' : 'pass', summary: tgt < 24 || small.length ? 'A target is under 24px (WCAG 2.5.8)' : `Minimum ${tgt}px, recommended ${rec}px`, lines: small.map(text => ({ text: text + ' is under 24px' })) });
  const mo = MOTION_LIB.audit(m.motion), moMiss = [/--motion-duration-base:/, /--motion-easing-standard:/, /@media \(prefers-reduced-motion: reduce\)/].filter(r => !r.test(css)).length;
  checks.push({ id: 'motion', label: 'Motion accessibility', status: moMiss ? 'fail' : mo.length ? 'warn' : 'pass', summary: moMiss ? 'The reduced-motion fallback or a motion token is missing from tokens.css' : mo.length ? `${mo.length} duration${mo.length === 1 ? '' : 's'} over the limit` : `Reduced-motion fallback is defined. Micro-interactions stay within ${MOTION_LIB.LIMITS.interactive}ms and overlays within ${MOTION_LIB.LIMITS.overlay}ms`, lines: mo.map(text => ({ text })) });
  { const tm = tokenModel(s), all = [...tm.prim, ...tm.sem, ...tm.comp], clash = all.filter(t => tm.names.get(t.key).name !== TAX.fmt(tm.tax, t.path));
    checks.push({ id: 'naming', label: 'Token naming taxonomy', status: clash.length ? 'warn' : 'pass', summary: clash.length ? `${clash.length} tokens share a written name, so later ones end in -2` : 'Every token has its own written name (' + TAX.describe(tm.tax) + ')', lines: clash.slice(0, 5).map(t => ({ text: `${t.key} is written ${tm.names.get(t.key).name}`, jump: '#tax-preset' })) }) }
  const icMiss = SYSREG.missing(s); checks.push({ id: 'icons', label: 'Required component icons', status: icMiss.length ? 'warn' : 'pass', summary: icMiss.length ? SYSREG.missingText(icMiss) : 'Every component has the icons it needs', lines: icMiss.map(x => ({ text: `${x.component} needs: ${[...new Set(x.slots.map(sl => sl.slot))].join(', ')}`, jump: '#ic-set' })) });
  const need = ['default', 'focus', 'disabled'], miss = need.filter(x => x !== 'default' && !s.states.includes(x)), warnS = ['error'].filter(x => !s.states.includes(x)).concat(s.platforms.some(p => POINTER.includes(p)) && !s.states.includes('hover') ? ['hover'] : []);
  checks.push({ id: 'states', label: 'Required interactive states', status: miss.length ? 'fail' : warnS.length ? 'warn' : 'pass', summary: miss.length ? `Missing: ${miss.join(', ')}` : warnS.length ? `Recommended: ${warnS.join(', ')}` : 'Default, focus and disabled are present', lines: [...miss.map(x => ({ text: x + ' is required' })), ...warnS.map(x => ({ text: x + ' is recommended' }))] });
  const leaks = [], raw = files.map(f => f.data).join('\n');
  if (/oklch/i.test(raw)) leaks.push('An oklch value is in the Figma JSON');
  if (/"unit":\s*"(rem|em|ms|%)"/.test(raw)) leaks.push('A rem, em, % or ms unit is in the Figma JSON');
  Object.values(parsed).forEach(d => flatDoc(d).forEach((v, p) => { if (v.$type === 'fontFamily' && typeof v.$value !== 'string') leaks.push(p + ' font family is not a single string'); const sc = v.$extensions && v.$extensions['com.figma.scopes'], hidden = v.$extensions && v.$extensions['com.figma.hiddenFromPublishing'] === true, codeOnly = NON_PICKER_TOPS.has(String(p).split('/')[0]); if (!['color', 'dimension', 'number', 'duration', 'fontFamily'].includes(v.$type)) { /* composite styles carry no scopes */ } else if (!Array.isArray(sc)) leaks.push(p + ' has no scopes'); else if (!sc.length && !(hidden || codeOnly)) leaks.push(p + ' has empty scopes but is not a hidden or code-only token'); else if (sc.length && hidden) leaks.push(p + ' is hidden from publishing but still has picker scopes'); else if (sc.length && sc.includes('ALL_SCOPES') && v.$type !== 'boolean') leaks.push(p + ' uses All scopes instead of one purpose'); const a = v.$extensions && v.$extensions['com.figma.aliasData']; if (a) { const to = m.byKey.get(String(a.targetVariableName).replace(/\//g, '.')); if (!to || to.set !== a.targetVariableSetName) leaks.push(p + ' points to a missing variable ' + a.targetVariableName) } }));
  checks.push({ id: 'leaks', label: 'Figma JSON is clean', status: leaks.length ? 'fail' : 'pass', summary: leaks.length ? `${leaks.length} problems` : 'No oklch, rem, ms, array fonts, stray scopes or broken aliases', lines: leaks.slice(0, 20).map(text => ({ text })) });
  const declared = new Set([...css.matchAll(/^\s*(--[a-z0-9-]+):/gm)].map(x => x[1])), syntax = [];
  Object.values(parsed).forEach(d => flatDoc(d).forEach((v, p) => { const w = v.$extensions && v.$extensions['com.figma.codeSyntax'] && v.$extensions['com.figma.codeSyntax'].WEB; if (!w) return; const n = (/var\((--[^)]+)\)/.exec(w) || [])[1]; if (!n || !declared.has(n)) syntax.push(`${p} uses ${w}, which is not in code/tokens.css`) }));
  checks.push({ id: 'syntax', label: 'Code syntax matches tokens.css', status: syntax.length ? 'fail' : 'pass', summary: syntax.length ? `${syntax.length} names missing` : 'Every Figma Web code syntax name exists in code/tokens.css', lines: syntax.slice(0, 20).map(text => ({ text })) });
  const n = st => checks.filter(c => c.status === st).length;
  return { checks, pairs, fail: n('fail'), warn: n('warn'), pass: n('pass'), status: n('fail') ? 'fail' : n('warn') ? 'warn' : 'pass' };
}

function systemReadme(s) {
  const rows = semanticPairs(s).map(p => `| ${p.mode === 'light' ? 'Light' : 'Dark'} | ${pairName(p.fk)} ${p.fg} | ${pairName(p.bk)} ${p.bg} | ${fmtRatio(p.r)}:1 | ${p.need}:1 | ${p.ok ? 'Pass' : 'Fail'} | ${p.kind === 'text' ? (p.aaa ? 'Pass' : 'Fail') : 'n/a'} |`);
  return `# ${sysName(s)}\n\nFor: ${s.platforms.map(p => PLAT[p]).join(', ') || 'not set'}\nIndustry: ${indSummary(s)}\nSpacing base: ${s.spacing}px\nCorner radius: ${s.radii}\nStates: ${s.states.join(', ')}\nNaming: ${TAX.describe(TAX.resolve(s))}, for example ${TAX.fmt(TAX.resolve(s), TAX.REF)}\n\n## Files\n- figma/: Figma variables (W3C design tokens 2025.10), primitives, then semantic and component files for Light and Dark. 04 holds shadows, gradient, easing and text styles.\n- code/tokens.css: the same names as CSS variables. code/tokens.ts has the same names for TypeScript. code/tailwind-theme.css maps them for Tailwind v4.\n- ai/: rules, component manifest and Code Connect starter for AI assistants. Start with ai/FIGMA_SETUP_CHECKLIST.md.\n\n## Colors\n${s.colors.map(c => `- ${c.name} (${c.role}): light ${c.hex}, dark ${c.dark}`).join('\n')}\nShadows: ${(s.shadows || []).length ? s.shadows.map(sh => sh.name + ' ' + shadowCss(sh)).join('; ') : 'none (flat, uses borders)'}\n\n## Typography\n${s.fonts.map(f => `- ${f.role}: ${f.family} (${f.weights.join(', ')})`).join('\n') || '- none yet'}\n\n## Components\n${s.components.map(c => { const e = compById(c.id); return e ? `- ${e.name} (states: ${['default', ...c.states.filter(x => x !== 'default')].join(', ')})` : '' }).join('\n') || '- none yet'}\n\n## Contrast report\nRole-aware pairs in Light and Dark. Text needs 4.5:1 (AA), and 7:1 is reported as AAA. UI parts (borders, focus ring, status icons) need 3:1. Ratios are cut off at 2 decimals, never rounded up.\n\n| Mode | Foreground | Background | Ratio | Needs | Result | AAA |\n|---|---|---|---|---|---|---|\n${rows.join('\n')}\n`;
}

/* ---------- AI handoff pack ---------- */
const CORE_COMPONENTS = [['button', 'Button', 'button'], ['input', 'Input', 'text-input'], ['select', 'Select', 'select'], ['checkbox', 'Checkbox', 'checkbox'], ['card', 'Card', 'card'], ['badge', 'Badge', 'badge'], ['alert', 'Alert', 'inline-alert'], ['dialog', 'Dialog', 'modal-dialog'], ['tabs', 'Tabs', 'tabs'], ['navbar', 'Navbar', 'top-navigation-bar']];
/* The Figma component set built by the plugin for each core component: property names and variant values. */
const FIGMA_SETS = { Button: { Variant: ['Primary', 'Secondary', 'Ghost', 'Destructive'], State: ['Default', 'Hover', 'Active', 'Focus', 'Disabled'] }, Input: { State: ['Default', 'Focus', 'Error', 'Disabled'] }, Select: { State: ['Closed', 'Focus', 'Open', 'Disabled'] }, Checkbox: { Checked: ['False', 'True'], State: ['Default', 'Focus', 'Disabled'] }, Card: { Variant: ['Default', 'Interactive'] }, Badge: { Variant: ['Neutral', 'Success', 'Warning', 'Danger', 'Info'] }, Alert: { Variant: ['Success', 'Warning', 'Danger', 'Info'] }, Dialog: { Variant: ['Default', 'Destructive'] }, Tabs: { State: ['Default', 'Selected', 'Hover', 'Focus'] }, Navbar: { Variant: ['Desktop', 'Mobile', 'Responsive'], State: ['Closed', 'Open'] } };
const FIXED_VARIANTS = { Button: ['primary', 'secondary', 'ghost', 'destructive'], Alert: ['success', 'warning', 'danger', 'info'] };
const pascalCase = id => String(id).split(/[^a-z0-9]+/i).filter(Boolean).map(w => w[0].toUpperCase() + w.slice(1)).join('');
/* The naming rule, in data, so a plugin or an AI tool can write every token name the same way the exports do. */
function taxonomyPart(s, m) {
  const t = s.taxonomy || {}, all = [...m.prim, ...m.sem, ...m.comp];
  return { preset: t.preset || 'kebab', style: TAX.describe(m.tax), namespace: TAX.nsOf(s), rule: m.tax, referencePath: TAX.REF, referenceName: TAX.fmt(m.tax, TAX.REF), referenceCss: TAX.cssName(TAX.fmt(m.tax, TAX.REF)), webSyntax: 'var(<css name>)', examples: TAX.sampleRows(m.tax, all) };
}
function componentManifest(s, m) {
  const bind = key => { const o = {}; m.comp.filter(t => t.path[0] === key).forEach(t => { o[t.path.slice(1).join('.')] = { token: t.key, name: m.names.get(t.key).name, css: m.names.get(t.key).css, resolvesTo: t.light.ref ? m.names.get(t.light.ref).css : null } }); return o };
  const core = CORE_COMPONENTS.map(([key, figma, libId]) => {
    const e = compById(libId), tokenStates = [...new Set(m.comp.filter(t => t.path[0] === key).map(t => t.path[t.path.length - 1].replace(/^bg-/, '')).filter(x => ['default', 'hover', 'active', 'focus-visible', 'disabled'].includes(x)))];
    const states = key === 'button' ? tokenStates : [...new Set(['default', ...(e ? (e.states || []).map(x => x.id).filter(x => s.states.includes(x)) : [])])];
    return { figma, code: figma, libraryId: libId, figmaVariants: FIGMA_SETS[figma], props: { Variant: FIXED_VARIANTS[figma] || (e ? (e.variants || []).map(v => v.id) : []), State: states }, tokens: bind(key) };
  });
  const library = s.components.filter(c => !CORE_COMPONENTS.some(x => x[2] === c.id)).map(c => ({ e: compById(c.id), c })).filter(x => x.e).map(({ e, c }) => ({ figma: e.name, code: pascalCase(e.id), libraryId: e.id, props: { Variant: (e.variants || []).map(v => v.id), State: ['default', ...c.states.filter(x => x !== 'default')] }, devices: c.os || [], tokens: 'Uses the library entry. Style it with the semantic variables in code/tokens.css.' }));
  return { system: sysName(s), taxonomy: taxonomyPart(s, m), platforms: s.platforms.map(p => PLAT[p] || p), industries: indSummary(s), spacingBase: toPx(s.spacing) || 4, iconSets: [...new Set((s.icons || []).map(i => i.setId).filter(Boolean))], tokens: { css: 'code/tokens.css', typescript: 'code/tokens.ts', tailwind: 'code/tailwind-theme.css' }, themeAttribute: 'data-theme', themes: ['light', 'dark'], motion: { file: 'code/motion.tokens.json', feel: m.motion.feel, durationsMs: m.motion.durations, easings: m.motion.easings, roles: m.motion.roles, reducedMotion: { required: true, strategy: m.motion.reduced.strategy, durationMs: m.motion.reduced.durationMs }, limitsMs: MOTION_LIB.LIMITS, animationStyles: MOTION_LIB.figmaStyles(m.motion), presets: MOTION_LIB.presetTimings(m.motion), springs: MOTION_LIB.PRESETS.filter(p => p.spring).map(p => ({ id: p.id, name: p.name, preset: p.spring.preset, mass: p.spring.mass, stiffness: p.spring.stiffness, damping: p.spring.damping })), cssVariables: { durations: MOTION_LIB.KEYS.map(k => '--motion-duration-' + k), easings: Object.keys(m.motion.easings).map(k => '--motion-easing-' + k), roles: MOTION_LIB.ROLES.map(r => '--motion-' + r) } }, ...SYSREG.manifestPart(s), naming: 'Figma variable path with slashes equals the CSS variable name with hyphens. Example: color/text/primary is --color-text-primary.', components: core, library };
}
/* DTCG 2025.10 motion tokens in milliseconds. Kept out of figma/ because Figma's native import only reads seconds. */
const motionDoc = s => { const t = MOTION_LIB.resolve(s.motion), d = MOTION_LIB.dtcgTokens(t); MOTION_LIB.PRESETS.forEach(p => Object.assign(d.motion.transition, MOTION_LIB.dtcgPreset(p, t).motion.transition)); d.$description = 'Motion tokens for ' + sysName(s) + '. Durations are in milliseconds. See ai/AGENTS.md for the reduced-motion rules.'; return d };
function aiFiles(s) {
  const m = tokenModel(s), name = sysName(s), taxo = taxonomyPart(s, m);
  const taxText = `Naming taxonomy: ${taxo.style}. Example: ${taxo.referencePath.join(' ')} is written ${taxo.referenceName}, and as the CSS variable ${taxo.referenceCss}. Figma Dev Mode shows ${'var(' + taxo.referenceCss + ')'} as the Web code syntax, with Android and iOS forms beside it. Follow this taxonomy in new code so tokens, Figma and production stay consistent. ai/component-manifest.json lists the rule and the written name of every component token.`;
  const agents = `# Design system rules for ${name}\n\nSource of truth: code/tokens.css (CSS variables), code/tokens.ts (typed names) and ai/component-manifest.json (components, variants, states, token bindings).\n\n## Naming\n${taxText}\n\n## Rules\n1. Use only variables from code/tokens.css. Never write a hex, rgb, hsl or oklch value in component code.\n2. Take spacing, sizes and corner radius from the space-* and radius-* variables. No arbitrary pixel values. Every spacing value is a multiple of 4px.\n3. Component names, variant props and states match ai/component-manifest.json exactly.\n4. Dark mode: set data-theme="dark" on a parent element. Never branch on color values.\n5. Use semantic HTML first (button, a, label with input, nav, dialog). Add ARIA only where HTML has no equivalent.\n6. Every interactive element works with the keyboard and shows the focus ring (focus-ring-color, focus-ring-width, focus-ring-offset). Targets are at least 24px (target-min-aa), 44px preferred (target-recommended).\n7. Never use color as the only signal. Pair it with text or an icon.\n8. Text needs 4.5:1 and UI parts 3:1. Do not override a token pair.\n9. Motion: use only the --motion-duration-* and --motion-easing-* variables, or the --motion-interactive, --motion-overlay and --motion-feedback shorthands. Never write a raw ms value or cubic-bezier. Micro-interactions run 300ms or less and overlays 500ms or less.\n10. Reduced motion is mandatory. Every animation and transition needs a prefers-reduced-motion: reduce fallback. Replace movement and scale with an opacity change or an instant change, and keep focus rings visible. Never use motion as the only signal.\n\n## Motion tokens\nFeel: ${MOTION_LIB.FEELS[m.motion.feel].label}. Durations: ${MOTION_LIB.KEYS.map(k => `${k} ${m.motion.durations[k]}ms`).join(', ')}.\nEasing: ${Object.keys(m.motion.easings).map(k => `${k} ${MOTION_LIB.cubic(m.motion.easings[k])}`).join('; ')}.\nRoles: ${MOTION_LIB.ROLES.map(r => `${r} uses ${m.motion.roles[r].duration} with ${m.motion.roles[r].easing}`).join('; ')}.\nReduced motion: ${m.motion.reduced.strategy} fallback, ${m.motion.reduced.durationMs}ms. DTCG 2025.10 file: code/motion.tokens.json (durations in milliseconds).\n\n## Figma MCP workflow\nWork in small slices. Never request the whole file.\n1. get_metadata on the page or frame, to list node ids and names.\n2. get_design_context on one small selection, one component or one section at a time.\n3. get_screenshot of the same node, then compare it with your output.\n4. Map Figma variables to CSS variables with their Web code syntax. The names match 1:1.\n5. Repeat for the next slice. If a component has a Code Connect mapping, use it.\n`;
  const checklist = `# Figma setup checklist for ${name}\n\n## Choose a path\nPath A, one step: run the design system importer plugin on this zip (the Figma plugin you installed from the site where you exported it). It builds the Primitives, Semantic and Component variables with Light and Dark modes (Primitives and code-only tokens are hidden, and every other variable only shows in the picker it belongs to), the text and shadow styles, and four pages in this order: Design System (documentation for people and AI), Overview (colors in Light and Dark, typography, shadows, gradient, focus ring, spacing, touch targets, radii, border widths and motion), Icons (24px by default, 16px if you choose it, grouped by set) and Components (the ten bound component sets with spec headers and Light and Dark previews). Skip to section 3.
Path B, native import first: follow section 1, then run the plugin. It reuses your three collections by name and adds the styles, the four pages and the ten bound component sets.

Naming: ${taxText} The plugin writes the same names to each variable's Dev Mode code syntax.\n\nMotion: the Overview page lists the duration scale, easing curves and spring presets. The plugin can also wire Smart Animate prototype interactions for Button, Tabs, Checkbox, Select and the mobile Navbar, timed by the motion presets in ai/component-manifest.json (tick Wire Smart Animate prototype interactions). Durations in Figma are seconds. Breakpoints: the plugin adds a Breakpoint variable collection with Mobile, Tablet and Desktop modes (width, padding-x, gap, nav-height, name and show-nav flags). The Navbar Responsive variant reads it, and three preview frames named Mobile 390px, Tablet 768px and Desktop 1440px each pin one mode. Offer a reduced-motion variant that only changes opacity, and keep the focus ring visible.

## 1. Import the variables (native import)\nFigma reads the W3C design tokens files in the figma folder. Create each collection first and give it exactly this name, with this capitalization. Semantic and Component files link to the collection that is named in them.\n\n1. Open the Variables panel. Create a collection, rename it to Primitives, then drag and drop figma/01-primitives.tokens.json onto it. This is a single mode.\n2. Create a second collection named Semantic. Drag and drop figma/02-semantic-light.tokens.json and figma/02-semantic-dark.tokens.json onto it together. Figma makes one mode per file. Rename the modes to Light and Dark if Figma names them after the files, and keep Light first.\n3. Create a third collection named Component. Drag and drop figma/03-component-light.tokens.json and figma/03-component-dark.tokens.json onto it the same way.\n4. Check that a Semantic variable such as color/surface/canvas shows a Primitives variable as its value, and that the Component variables show Semantic variables. If you see raw colors instead, the collection names did not match. Rename them and import again.\n5. Open a variable and check the Web code syntax. It should read var(--color-surface-canvas) and the like.\n6. figma/04-composite-styles.tokens.json holds shadows, the gradient, easing and text styles. Figma does not import these as variables. Run the importer plugin, which creates them as styles (typography/* and shadow/*), or create the styles by hand.\n\nImporting is available on Professional, Education, Organization, Government and Enterprise plans.\n\n## 2. Build the components\nThe plugin already builds Button, Input, Select, Checkbox, Card, Badge, Alert, Dialog, Tabs and Navbar as bound component sets. The steps below are for any component you add yourself.\n1. Use Auto Layout on every component, with spacing from the space variables.\n2. Bind fills, strokes, text colors, radius and gaps to Component variables, not to Primitives.\n3. Name component sets, variant properties and layers exactly as in ai/component-manifest.json (Button, Input, Select, Checkbox, Card, Badge, Alert, Dialog, Tabs, Navbar).\n4. Use semantic layer names such as label, icon, container, helper-text.\n\n## 3. Hand off\n1. In Dev Mode, add annotations for keyboard behavior, focus order and accessible names.\n2. Publish the library.\n3. Code Connect, UI: in Dev Mode, select a component, choose Connect component to code and paste the snippet.\n4. Code Connect, CLI: install @figma/code-connect, replace the url comment in ai/Button.figma.ts with your component link, then run npx figma connect publish.\n`;
  const btnTpl = `// url=https://www.figma.com/design/<FILE_KEY>/<FILE_NAME>?node-id=<NODE_ID>\n// source=code/tokens.css\n// component=Button\nimport figma from 'figma'\nconst instance = figma.selectedInstance\n\nconst label = instance.getString('Label')\nconst variant = instance.getEnum('Variant', {\n  'Primary': 'primary',\n  'Secondary': 'secondary',\n  'Ghost': 'ghost',\n  'Destructive': 'destructive',\n})\nconst disabled = instance.getBoolean('Disabled')\n\nexport default {\n  example: figma.code\`<button type="button" class="button button-\${variant}" \${disabled ? 'disabled' : ''}>\${label}</button>\`,\n  imports: ['<link rel="stylesheet" href="code/tokens.css">'],\n  id: 'button',\n  metadata: { nestable: true }\n}\n`;
  const config = { codeConnect: { include: ['ai/**/*.figma.ts'], label: 'Web' } };
  return [{ name: 'ai/AGENTS.md', data: agents }, { name: 'ai/component-manifest.json', data: JSON.stringify(componentManifest(s, m), null, 2) + '\n' }, { name: 'ai/figma.config.json', data: JSON.stringify(config, null, 2) + '\n' }, { name: 'ai/Button.figma.ts', data: btnTpl }, { name: 'ai/FIGMA_SETUP_CHECKLIST.md', data: checklist }];
}
function systemFiles(s, folder = slug(sysName(s))) {
  hydrateColors(s);
  const css = tokensCss(s), canon = tokensCss(s, { canonical: true }), cmap = tokenModel(s).cssMap, files = [...figmaFiles(s), { name: 'code/tokens.css', data: css }, { name: 'code/tokens.ts', data: tokensTs(s) }, { name: 'code/motion.tokens.json', data: JSON.stringify(motionDoc(s), null, 2) + '\n' }, { name: 'code/tailwind-theme.css', data: tailwindCss(s) }, ...aiFiles(s), { name: 'README.md', data: systemReadme(s) }];
  const name = uniqueNamer();
  (s.icons || []).forEach(i => files.push({ name: `icons/${name(i.setId + '-' + slug(i.name))}.svg`, data: i.svg }));
  s.components.forEach(c => { const e = compById(c.id); if (e) files.push({ name: `components/${e.id}.html`, data: TAX.rewriteCss(compDoc(e, c.states, c.os, canon), cmap) }) });
  return files.map(f => ({ name: folder + '/' + f.name, data: f.data }));
}
/* Files shown in the export preview, without icons and component pages. */
const previewFiles = s => [...figmaFiles(s), { name: 'code/tokens.css', data: tokensCss(s) }, { name: 'code/tailwind-theme.css', data: tailwindCss(s) }, { name: 'code/tokens.ts', data: tokensTs(s) }, ...aiFiles(s)];
function exportZip(s) { return makeZip(systemFiles(s)) }
/* Several systems: one folder each, even when names repeat. */
function exportManyZip(list) { const name = uniqueNamer(); return makeZip(list.flatMap(s => systemFiles(s, name(slug(sysName(s)))))) }
