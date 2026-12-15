/* ===== store: design systems saved in this browser ===== */
const ROLE_GROUPS = { 'Brand': ['Primary', 'Secondary', 'Tertiary', 'Accent'], 'Neutral': ['Background', 'Surface', 'Surface variant', 'Neutral', 'Border', 'Border subtle', 'Text', 'Text secondary', 'Inverse text', 'On accent', 'Disabled', 'Overlay'], 'Feedback': ['Success', 'Warning', 'Danger', 'Info'], 'Other': ['Link', 'Highlight', 'Other'] };
const ROLES = Object.values(ROLE_GROUPS).flat();
const BRAND = ROLE_GROUPS.Brand, NEUTRAL = ROLE_GROUPS.Neutral, FEEDBACK = ROLE_GROUPS.Feedback, BGROLES = ['Background', 'Surface', 'Surface variant', 'Overlay'];
const STATE_LIST = [['default', 'Default'], ['hover', 'Hover (pointer devices)'], ['focus', 'Focus (keyboard)'], ['pressed', 'Pressed / active'], ['disabled', 'Disabled'], ['loading', 'Loading'], ['error', 'Error'], ['selected', 'Selected']];
const KEY = 'mambo-database.systems.v2', OLD = 'mambo-database.systems.v1';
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
const seedColor = role => ({ id: uid(), name: role, hex: ROLE_DEFAULTS[role], role, seed: true });
function newSystem(o = {}) {
  return hydrateColors({ id: uid(), name: 'Untitled system', folder: 'Unsorted', platforms: ['desktop-web', 'mobile-web', 'ios', 'android'], industries: ['all'], hidden: [], colors: ['Background', 'Text', 'Success', 'Warning', 'Danger', 'Info'].map(seedColor), fonts: [], states: ['default', 'focus', 'disabled', 'error'], spacing: '4', radii: '4, 8, 12', shadows: SHADOW_PRESETS['Soft (subtle, most apps)'](), components: [], icons: [], ...o })
}
function loadStore() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d && d.systems) {
      S.folders = d.folders && d.folders.length ? d.folders : ['Unsorted']; if (!S.folders.includes('Unsorted')) S.folders.unshift('Unsorted'); S.systems = d.systems; S.active = d.active || null; S.last = d.last || S.active;
      S.systems.forEach(sy => { hydrateColors(sy); sy.fonts = sy.fonts || []; sy.states = sy.states || ['default', 'focus', 'disabled', 'error']; sy.spacing = String(sy.spacing || '4'); if (sy.radii === undefined) sy.radii = '4, 8, 12'; sy.shadows = sy.shadows || []; sy.icons = sy.icons || []; sy.components = sy.components || []; sy.hidden = sy.hidden || []; if (!sy.industries) sy.industries = [sy.industry && sy.industry !== 'all' ? sy.industry : 'all']; sy.platforms = [...new Set((sy.platforms || []).flatMap(p => p === 'desktop' ? ['desktop-web', 'desktop-app'] : p === 'mobile-app' ? ['ios', 'android'] : [p]))]; sy.components.forEach(c => { c.os = c.os || [] }); sy.fonts.forEach(f => { if (!Array.isArray(f.weights)) f.weights = String(f.weights || '').split(',').map(x => parseInt(x, 10)).filter(Boolean) }) }); return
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

function tokenModel(s) {
  s = hydrateColors(JSON.parse(JSON.stringify({ ...s, colors: s.colors || [] })));
  const prim = [], sem = [], comp = [], byKey = new Map(), cssNames = new Set();
  const add = (list, setName, path, type, light, dark, scopes, extra = {}) => {
    const key = path.join('.'), css = '--' + path.join('-');
    if (byKey.has(key) || cssNames.has(css)) throw new Error('Duplicate token ' + key);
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
  [['none', 0], ['fast', .1], ['quick', .15], ['base', .2], ['moderate', .3], ['slow', .5]].forEach(([n, v]) => P(['duration', n], 'duration', v, []));
  P(['motion', 'reduced'], 'number', 0, [], { boolean: true });
  [['base', 0], ['dropdown', 1000], ['sticky', 1100], ['overlay', 1200], ['dialog', 1300], ['toast', 1400], ['tooltip', 1500]].forEach(([n, v]) => P(['z', n], 'number', v, []));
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
  own.forEach(o => add(sem, 'Semantic', ['color', 'custom', o.n], 'color', { ref: o.l.key }, { ref: o.d.key }, SC.any, { desc: o.c.role + (o.c.source ? ' (from ' + o.c.source + ')' : '') }));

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
  return { prim, sem, comp, byKey, resolve, shadows, styles, easing, fonts };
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
  const doc = { $extensions: { 'com.figma.modeName': modeName } };
  list.forEach(tk => {
    const ext = { 'com.figma.scopes': tk.scopes, 'com.figma.codeSyntax': { WEB: `var(${tk.css})` } };
    if (tk.set === 'Primitives') ext['com.figma.hiddenFromPublishing'] = true;
    if (tk.weights) ext['com.mambo.weights'] = tk.weights;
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
function tokensCss(s) {
  const m = tokenModel(s), lines = (list, mode, pad = '  ') => list.map(t => `${pad}${t.css}: ${cssValue(m, t, mode)};`).join('\n');
  const themed = [...m.sem, ...m.comp];
  const extra = [...Object.entries(STACKS).map(([k, v]) => `  --font-fallback-${k}: ${v};`), ...m.shadows.map(sh => `  --shadow-${sh.key}: ${shadowCss(sh)};`), ...Object.entries(m.easing).map(([k, v]) => `  --easing-${k}: cubic-bezier(${v.join(', ')});`), '  --gradient-brand: linear-gradient(135deg, var(--color-action-primary-default), var(--color-action-secondary-default));'].join('\n');
  const classes = [...m.shadows.map(sh => `.shadow-${sh.key} { box-shadow: var(--shadow-${sh.key}); }`), ...m.styles.map(t => `.text-${t.name} { font-family: var(--font-family-${t.font}); font-size: var(--font-size-${t.size}); line-height: var(--font-line-height-${t.size}); letter-spacing: var(--font-letter-spacing-${t.size}); font-weight: ${t.weight}; }`)].join('\n');
  const still = m.prim.filter(t => t.type === 'duration').map(t => `    ${t.css}: 0s;`).join('\n');
  return `/* Generated by Mambo Database. Light is the default; set data-theme="dark" for dark mode. */\n:root {\n${lines(m.prim, 'light')}\n${extra}\n}\n\n:root, [data-theme="light"] {\n  color-scheme: light;\n${lines(themed, 'light')}\n}\n\n[data-theme="dark"] {\n  color-scheme: dark;\n${lines(themed, 'dark')}\n}\n\n@media (prefers-reduced-motion: reduce) {\n  :root {\n${still}\n    --motion-reduced: 1;\n  }\n}\n\n${classes}\n`;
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
  return `/* Tailwind CSS v4. Import after "tailwindcss". */\n@import "./tokens.css";\n\n@theme inline reference {\n${out.join('\n')}\n}\n`;
}
const cssVars = tokensCss;

function systemReadme(s) {
  const fg = s.colors.filter(c => !BGROLES.includes(c.role)), bg = s.colors.filter(c => BGROLES.includes(c.role));
  const rows = []; fg.forEach(f => bg.forEach(b => [['Light', f.hex, b.hex], ['Dark', f.dark, b.dark]].forEach(([mode, x, y]) => { if (!x || !y) return; const r = ratio(x, y); rows.push(`| ${mode} | ${f.name} ${x} | ${b.name} ${y} | ${fmtRatio(r)}:1 | ${r >= 4.5 ? 'Pass' : 'Fail'} | ${r >= 7 ? 'Pass' : 'Fail'} | ${r >= 3 ? 'Pass' : 'Fail'} |`) })));
  return `# ${s.name}\n\nFor: ${s.platforms.map(p => PLAT[p]).join(', ') || 'not set'}\nIndustry: ${indSummary(s)}\nSpacing base: ${s.spacing}px\nCorner radius: ${s.radii}\nStates: ${s.states.join(', ')}\n\n## Files\n- figma/: Figma variables (W3C design tokens 2025.10), primitives, then semantic and component files for Light and Dark. 04 holds shadows, gradient, easing and text styles.\n- code/tokens.css: the same names as CSS variables. code/tailwind-theme.css maps them for Tailwind v4.\n\n## Colors\n${s.colors.map(c => `- ${c.name} (${c.role}): light ${c.hex}, dark ${c.dark}`).join('\n')}\nShadows: ${(s.shadows || []).length ? s.shadows.map(sh => sh.name + ' ' + shadowCss(sh)).join('; ') : 'none (flat, uses borders)'}\n\n## Typography\n${s.fonts.map(f => `- ${f.role}: ${f.family} (${f.weights.join(', ')})`).join('\n') || '- none yet'}\n\n## Components\n${s.components.map(c => { const e = compById(c.id); return e ? `- ${e.name} (states: ${['default', ...c.states.filter(x => x !== 'default')].join(', ')})` : '' }).join('\n') || '- none yet'}\n\n## Contrast report\nForeground colors on background colors. AA needs 4.5:1 for text, AAA 7:1, UI parts 3:1.\n\n| Mode | Foreground | Background | Ratio | AA | AAA | UI 3:1 |\n|---|---|---|---|---|---|---|\n${rows.join('\n') || '| | (add background and foreground colors) | | | | | |'}\n`;
}
function systemFiles(s, folder = slug(s.name)) {
  hydrateColors(s);
  const css = tokensCss(s), files = [...figmaFiles(s), { name: 'code/tokens.css', data: css }, { name: 'code/tailwind-theme.css', data: tailwindCss(s) }, { name: 'README.md', data: systemReadme(s) }];
  const name = uniqueNamer();
  (s.icons || []).forEach(i => files.push({ name: `icons/${name(i.setId + '-' + slug(i.name))}.svg`, data: i.svg }));
  s.components.forEach(c => { const e = compById(c.id); if (e) files.push({ name: `components/${e.id}.html`, data: compDoc(e, c.states, c.os, css) }) });
  return files.map(f => ({ name: folder + '/' + f.name, data: f.data }));
}
function exportZip(s) { return makeZip(systemFiles(s)) }
/* Several systems: one folder each, even when names repeat. */
function exportManyZip(list) { const name = uniqueNamer(); return makeZip(list.flatMap(s => systemFiles(s, name(slug(s.name))))) }
