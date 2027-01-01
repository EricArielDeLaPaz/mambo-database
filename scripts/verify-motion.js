/* Unit and schema tests for the motion library (site-src/motion.js): presets, tokens, CSS, DTCG 2025.10 and Figma payloads. */
const M = require('../site-src/motion.js');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('  FAIL ' + m) } };
const FEELS = Object.keys(M.FEELS);

ok(M.PRESETS.length >= 12 && M.PRESETS.length <= 16, 'catalog has 12 to 16 presets: ' + M.PRESETS.length);
ok(new Set(M.PRESETS.map(p => p.id)).size === M.PRESETS.length, 'preset ids are unique');
ok(M.GROUPS.every(g => M.PRESETS.some(p => p.group === g)), 'every group has presets');
ok(['button-press', 'card-hover-lift', 'toggle-slide', 'checkbox-check-draw', 'focus-ring-appear', 'modal-enter-exit', 'drawer-slide', 'popover-scale-fade', 'toast-enter-dismiss', 'accordion-expand', 'skeleton-shimmer', 'error-shake', 'success-badge-pop'].every(id => M.PRESETS.some(p => p.id === id)), 'all requested patterns exist');
M.PRESETS.forEach(p => {
  ok(p.name && p.summary && p.group && M.ROLES.includes(p.role) && p.reduced && p.reduced.strategy && Array.isArray(p.match) && p.match.length === 2 && p.tip, p.id + ': has name, summary, role, reduced-motion rule, layer matching');
  ok(p.style === 'state' ? p.rest && p.active && p.sel.length : p.keyframes, p.id + ': has its animation body');
  ok(!p.spring || (p.spring.mass > 0 && p.spring.stiffness > 0 && p.spring.damping > 0 && p.spring.preset), p.id + ': spring values are positive');
});
const fixed = JSON.stringify(M.PRESETS) + JSON.stringify(M.FEELS);
ok(!/[\u2013\u2014\u2705\u274c\u2713\u2714]|\ud83d|\ud83c/.test(fixed), 'no dashes or emojis in preset copy');

FEELS.forEach(f => {
  const t = M.resolve({ feel: f }), label = 'feel ' + f;
  ok(M.KEYS.every(k => Number.isInteger(t.durations[k]) && t.durations[k] >= 0) && t.durations.instant <= t.durations.fast && t.durations.fast <= t.durations.base && t.durations.base <= t.durations.slow, label + ': durations are ordered');
  ok(Object.values(t.easings).every(b => b.length === 4 && b[0] >= 0 && b[0] <= 1 && b[2] >= 0 && b[2] <= 1), label + ': easing x values are in 0..1');
  ok(M.audit(t).length === 0, label + ': passes the duration limits ' + M.audit(t).join('; '));
  const doc = M.dtcgTokens(t), bad = M.validateDtcg(doc); ok(bad.length === 0, label + ': DTCG tokens are valid ' + bad.join('; '));
  const css = M.tokensCss(t);
  ok(/--motion-duration-fast: \d+ms;/.test(css) && /--motion-easing-standard: cubic-bezier\(/.test(css) && /@media \(prefers-reduced-motion: reduce\)/.test(css), label + ': token CSS has variables and a reduced-motion block');
  ok((css.match(/\{/g) || []).length === (css.match(/\}/g) || []).length, label + ': token CSS braces balance');
  M.PRESETS.forEach(p => {
    const c = M.css(p, t), cv = M.css(p, t, { vars: false });
    ok((c.match(/\{/g) || []).length === (c.match(/\}/g) || []).length && (cv.match(/\{/g) || []).length === (cv.match(/\}/g) || []).length, `${label} ${p.id}: CSS braces balance`);
    ok(/@media \(prefers-reduced-motion: reduce\)/.test(c), `${label} ${p.id}: CSS has a reduced-motion override`);
    ok(p.style === 'anim' ? new RegExp('@keyframes mo-' + p.id).test(c) && new RegExp('animation: mo-' + p.id).test(c) : /transition:/.test(c), `${label} ${p.id}: CSS has ${p.style === 'anim' ? 'keyframes and an animation rule' : 'a transition'}`);
    ok(/var\(--motion-duration-/.test(c) || p.loop, `${label} ${p.id}: uses the motion variables`);
    ok(/\d+ms/.test(cv), `${label} ${p.id}: plain-number CSS has milliseconds`);
    const ds = M.dtcgPreset(p, t), dbad = M.validateDtcg(Object.assign({}, doc, { motion: Object.assign({}, doc.motion, ds.motion) }));
    ok(dbad.length === 0, `${label} ${p.id}: DTCG snippet is valid ${dbad.join('; ')}`);
    const fs = M.figmaSpec(p, t);
    ok(fs.transition === 'SMART_ANIMATE' && fs.durationMs === M.timing(p, t).ms && fs.easing.type === 'CUSTOM_CUBIC_BEZIER' && fs.easing.x1 >= 0 && fs.easing.x1 <= 1 && fs.layerMatching.variants.length === 2 && fs.reducedMotion.strategy, `${label} ${p.id}: Figma Smart Animate payload`);
    ok(!p.spring || (fs.spring.mass === p.spring.mass && fs.spring.stiffness === p.spring.stiffness && fs.spring.damping === p.spring.damping), `${label} ${p.id}: spring values pass through`);
    ok(M.figmaText(p, t).includes('Smart animate') && !/[\u2013\u2014]/.test(M.figmaText(p, t) + c + JSON.stringify(ds)), `${label} ${p.id}: copy text is clean`);
  });
});
/* edits are respected and clamped */
const t2 = M.resolve({ feel: 'standard', durations: { fast: 90, slow: -5 }, easings: { standard: [0.5, 0.1, 0.5, 1] }, roles: { interactive: ['slow', 'nope'] } });
ok(t2.durations.fast === 90 && t2.durations.slow === 300, 'custom durations apply and a bad value falls back');
ok(t2.easings.standard.join() === '0.5,0.1,0.5,1', 'custom easing applies');
ok(t2.roles.interactive.duration === 'slow' && t2.roles.interactive.easing === 'standard', 'role mapping applies and a bad easing key falls back');
ok(M.resolve({ easings: { standard: [2, 0, 0, 1] } }).easings.standard[0] === 0.2, 'an easing with x outside 0..1 is rejected');
ok(M.audit(M.resolve({ durations: { fast: 400 } })).some(x => /interactive/.test(x)), 'audit flags a micro-interaction over 300ms');
ok(M.audit(M.resolve({ feel: 'standard', durations: { base: 600 } })).some(x => /overlay/.test(x)), 'audit flags an overlay over 500ms');
/* the validator itself rejects bad documents */
const badDoc = { motion: { duration: { a: { $type: 'duration', $value: '150ms' }, b: { $type: 'duration', $value: { value: 150, unit: 'px' } } }, easing: { c: { $type: 'cubicBezier', $value: [1.5, 0, 0, 1] } }, transition: { d: { $type: 'transition', $value: { duration: '{motion.duration.zzz}', timingFunction: '{motion.easing.c}' } } } } };
ok(M.validateDtcg(badDoc).length >= 6, 'validator catches bare strings, bad units, x out of range, missing fields and dead aliases: ' + M.validateDtcg(badDoc).length);

/* Browse: the build exposes every preset as an Animation entry, with generated Markdown */
const fs = require('fs'), path = require('path'), lib = path.join(__dirname, '..', 'dist', 'data', 'library.json');
if (fs.existsSync(lib)) {
  const L = JSON.parse(fs.readFileSync(lib, 'utf8')).filter(e => e.type === 'animation');
  ok(L.length === M.PRESETS.length && L.every(e => e.id.startsWith('motion-') && e.summary && e.category), 'library.json lists every preset as an Animation entry');
  const dir = path.join(__dirname, '..', 'dist', 'entries', 'animations'); const files = fs.existsSync(dir) ? fs.readdirSync(dir) : [];
  ok(files.length === M.PRESETS.length && files.every(f => { const t = fs.readFileSync(path.join(dir, f), 'utf8'); return /## CSS/.test(t) && /## DTCG 2025\.10/.test(t) && /## Figma/.test(t) && /prefers-reduced-motion/.test(t) && !/[\u2013\u2014]/.test(t) }), 'each animation has Markdown with CSS, DTCG and Figma sections and no dashes');
}
{
  const REG = require('../site-src/registry.js'), names = M.figmaStyles(M.resolve({ feel: 'standard' })).map(x => x.name.replace(/^Motion\//, ''));
  ok(Object.values(REG.MOTION_MAP).every(m => m.preset ? M.PRESETS.some(p => p.id === m.preset) : M.ROLES.includes(m.role)), 'every motion map entry points at a real preset or a role');
  const PT = M.presetTimings(M.resolve({ feel: 'standard' }));
  ok(PT.length === M.PRESETS.length && PT.every(p => p.durationMs >= 0 && p.bezier.length === 4 && p.exitBezier.length === 4 && p.bezier[0] >= 0 && p.bezier[0] <= 1), 'presetTimings gives every preset a duration and valid curves');
  ok(['Button', 'Select', 'Checkbox', 'Navbar', 'Dialog', 'Card'].every(c => PT.some(p => p.id === REG.MOTION_MAP[c].preset)), 'the interactive components all have a preset timing to read');
  ok(Object.values(REG.MOTION_MAP).every(m => [m.hover, m.open].filter(Boolean).every(n => names.includes(n))), 'every named animation style in the motion map exists');
  ok(REG.BREAKPOINTS.modes.join() === 'Mobile,Tablet,Desktop' && Object.values(REG.BREAKPOINTS.booleans).every(v => v.length === 3 && v.filter(Boolean).length >= 1), 'breakpoint booleans have one value per mode');
  ok(REG.BREAKPOINTS.floats['breakpoint/width'].values.join() === '390,768,1440' && REG.BREAKPOINTS.floats['breakpoint/nav-height'].values.join() === '56,64,72', 'breakpoint widths and nav heights');
  ok(Object.values(REG.BREAKPOINTS.floats).every(f => f.values.length === 3 && ['GAP', 'WIDTH_HEIGHT'].includes(f.scope)), 'float breakpoint variables carry valid scopes');
  ok(!/[\u2013\u2014]/.test(JSON.stringify(REG.manifestPart({ components: [] }))), 'registry payload has no dashes');
  const bp = REG.BREAKPOINTS;
  ok(bp.modes.join() === 'Mobile,Tablet,Desktop' && Object.keys(bp.floats).length === 4 && Object.keys(bp.booleans).length === 5 && bp.strings['breakpoint/name'].join() === 'Mobile,Tablet,Desktop', 'the breakpoint registry has 3 modes, 1 string, 4 floats and 5 booleans');
  ok(bp.floats['breakpoint/width'].values.join() === '390,768,1440' && Object.values(bp.floats).every(f => f.values.length === 3 && ['WIDTH_HEIGHT', 'GAP'].includes(f.scope)), 'breakpoint floats have a value per mode and a valid scope');
  ok(Object.values(bp.booleans).every(v => Array.isArray(v) && v.length === 3 && !('scope' in v) && !('scopes' in v)), 'the registry defines no scopes for BOOLEAN variables');
  ok(!/mambo/i.test(JSON.stringify(M.dtcgTokens(M.resolve({})))) && !/mambo/i.test(M.tokensCss(M.resolve({}))), 'motion tokens carry no tool name in keys, extensions or CSS');
  ok(bp.floats['breakpoint/padding-x'].values.concat(bp.floats['breakpoint/gap'].values).every(v => v % 4 === 0), 'padding and gap values sit on the 4-point scale');

}
const site = path.join(__dirname, '..', 'dist', 'site', 'index.html');
if (fs.existsSync(site)) { const h = fs.readFileSync(site, 'utf8'); ok(/function animDetails/.test(h) && /role="tablist"/.test(h) && /data-mo-speed/.test(h) && /mo-all-red/.test(h), 'site has the animation card, speed buttons, tabs and the category-wide reduced-motion toggle'); }
console.log(`${pass} of ${pass + fail} motion checks passed`); process.exit(fail ? 1 : 0);
