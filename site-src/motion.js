/* ===== Motion library: the single source of truth for motion presets and tokens =====
   Browse, the Design Systems tab, the exporters, the ai/ files and the Figma plugin all read from here.
   Durations are stored in milliseconds. Written so it runs in the page and under Node (require). */
const MOTION_LIB = (() => {
  const KEYS = ['instant', 'fast', 'base', 'slow'], ROLES = ['interactive', 'overlay', 'feedback'];
  /* x values of a cubic-bezier must stay in 0..1 (DTCG 2025.10); y may overshoot. */
  const EASINGS = {
    standard: { v: [0.2, 0, 0, 1], label: 'Standard', use: 'Most movement on screen' },
    enter: { v: [0, 0, 0, 1], label: 'Enter', use: 'Things arriving' },
    exit: { v: [0.3, 0, 1, 1], label: 'Exit', use: 'Things leaving' },
    emphasized: { v: [0.3, 0, 0, 1], label: 'Emphasized', use: 'Large moves with a soft landing' },
    overshoot: { v: [0.34, 1.56, 0.64, 1], label: 'Overshoot', use: 'Playful pop and settle' }
  };
  /* Global motion feel. Each feel sets the four duration tokens, the three role mappings and the reduced-motion behavior. */
  const FEELS = {
    crisp: { label: 'Crisp', note: 'Fast and tight. Dense tools and dashboards.', durations: { instant: 50, fast: 100, base: 150, slow: 250 }, roles: { interactive: ['fast', 'standard'], overlay: ['base', 'enter'], feedback: ['base', 'standard'] } },
    standard: { label: 'Standard', note: 'Balanced. Most products.', durations: { instant: 75, fast: 150, base: 200, slow: 300 }, roles: { interactive: ['fast', 'standard'], overlay: ['base', 'enter'], feedback: ['base', 'emphasized'] } },
    expressive: { label: 'Expressive', note: 'Softer and more playful. Consumer apps.', durations: { instant: 100, fast: 200, base: 300, slow: 450 }, roles: { interactive: ['fast', 'emphasized'], overlay: ['base', 'emphasized'], feedback: ['base', 'overshoot'] } },
    reduced: { label: 'Reduced', note: 'Almost no movement. Opacity changes only.', durations: { instant: 0, fast: 50, base: 100, slow: 150 }, roles: { interactive: ['fast', 'standard'], overlay: ['base', 'standard'], feedback: ['base', 'standard'] } }
  };
  /* Longest a role may run. Micro-interactions 300ms, overlays 500ms, feedback 500ms. */
  const LIMITS = { interactive: 300, overlay: 500, feedback: 500 };
  const REDUCED = { strategy: 'opacity', durationMs: 100, curve: 'standard' };
  const GROUPS = ['Micro-interactions', 'Overlays and layout', 'Feedback and state'];

  /* ---- presets. state: CSS for the resting element and the active state; anim: a keyframes block. ---- */
  const P = (o) => Object.assign({ delay: 0, loop: false }, o);
  const PRESETS = [
    P({ id: 'button-press', name: 'Button press and release', group: GROUPS[0], role: 'interactive', trigger: 'press', summary: 'The button sinks slightly while pressed and springs back on release.', props: 'transform, background-color', style: 'state', rest: 'transform: scale(1)', active: 'transform: scale(0.96)', sel: [':active'], reduced: { strategy: 'opacity', active: 'opacity: 0.8' }, spring: { preset: 'quick', mass: 1, stiffness: 600, damping: 40 }, match: ['Button, State=Default', 'Button, State=Active'], tip: 'Keep the layer names identical in both variants.' }),
    P({ id: 'card-hover-lift', name: 'Card hover lift', group: GROUPS[0], role: 'interactive', trigger: 'hover', summary: 'A card rises a few pixels and gains a deeper shadow on hover.', props: 'transform, box-shadow', style: 'state', rest: 'transform: translateY(0); box-shadow: var(--shadow-sm, 0 1px 2px rgba(0,0,0,.12))', active: 'transform: translateY(-4px); box-shadow: var(--shadow-lg, 0 12px 28px rgba(0,0,0,.18))', sel: [':hover', ':focus-visible'], reduced: { strategy: 'opacity', active: 'box-shadow: var(--shadow-lg, 0 12px 28px rgba(0,0,0,.18))' }, spring: { preset: 'gentle', mass: 1, stiffness: 300, damping: 30 }, match: ['Card, Variant=Default', 'Card, Variant=Elevated'], tip: 'Use the shadow effect styles in both variants so Smart Animate can tween them.' }),
    P({ id: 'toggle-slide', name: 'Toggle switch slide', group: GROUPS[0], role: 'interactive', trigger: 'click', summary: 'The knob slides across the track and the track changes color.', props: 'transform, background-color', style: 'state', rest: 'transform: translateX(0)', active: 'transform: translateX(20px)', sel: ['[aria-checked="true"] &'], reduced: { strategy: 'instant', active: 'transform: translateX(20px)' }, spring: { preset: 'quick', mass: 1, stiffness: 500, damping: 38 }, match: ['Toggle, On=False', 'Toggle, On=True'], tip: 'Name the knob layer "knob" in both variants.' }),
    P({ id: 'checkbox-check-draw', name: 'Checkbox check draw', group: GROUPS[0], role: 'interactive', trigger: 'click', summary: 'The check mark draws itself in when the box is ticked.', props: 'stroke-dashoffset', style: 'anim', dur: 'base', keyframes: { from: 'stroke-dashoffset: 24', to: 'stroke-dashoffset: 0' }, reduced: { strategy: 'instant', active: 'stroke-dashoffset: 0' }, spring: null, match: ['Checkbox, Checked=False', 'Checkbox, Checked=True'], tip: 'Use a stroked path for the check so the stroke can animate.' }),
    P({ id: 'focus-ring-appear', name: 'Focus ring appear', group: GROUPS[0], role: 'interactive', trigger: 'focus', summary: 'The focus ring fades in and moves out to its offset.', props: 'outline-offset, outline-color', style: 'state', rest: 'outline: 2px solid transparent; outline-offset: 0', active: 'outline: 2px solid var(--focus-ring-color, #1d4ed8); outline-offset: 2px', sel: [':focus-visible'], dur: 'instant', reduced: { strategy: 'instant', active: 'outline: 2px solid var(--focus-ring-color, #1d4ed8); outline-offset: 2px' }, spring: null, match: ['Input, State=Default', 'Input, State=Focus'], tip: 'The ring must stay visible with reduced motion. Only the movement is removed.' }),
    P({ id: 'modal-enter-exit', name: 'Modal enter and exit', group: GROUPS[1], role: 'overlay', trigger: 'open', summary: 'The dialog fades in while scaling up from 96 percent, over a fading scrim.', props: 'opacity, transform', style: 'state', rest: 'opacity: 0; transform: scale(0.96)', active: 'opacity: 1; transform: scale(1)', sel: ['[open]', '.is-open'], reduced: { strategy: 'opacity', active: 'opacity: 1' }, spring: { preset: 'gentle', mass: 1, stiffness: 300, damping: 30 }, match: ['Dialog, Open=False', 'Dialog, Open=True'], tip: 'Fade the scrim as its own layer so it matches by name.' }),
    P({ id: 'drawer-slide', name: 'Drawer and sheet slide', group: GROUPS[1], role: 'overlay', trigger: 'open', summary: 'A panel slides in from the edge and out again.', props: 'transform', style: 'state', rest: 'transform: translateX(100%)', active: 'transform: translateX(0)', sel: ['.is-open'], dur: 'slow', ease: 'emphasized', reduced: { strategy: 'opacity', rest: 'opacity: 0; transform: none', active: 'opacity: 1; transform: none' }, spring: { preset: 'gentle', mass: 1, stiffness: 260, damping: 30 }, match: ['Drawer, Open=False', 'Drawer, Open=True'], tip: 'Place the closed variant just outside the frame so it slides in.' }),
    P({ id: 'popover-scale-fade', name: 'Popover and dropdown scale-fade', group: GROUPS[1], role: 'overlay', trigger: 'open', summary: 'A menu grows from its trigger with a short fade.', props: 'opacity, transform', style: 'state', rest: 'opacity: 0; transform: scale(0.95); transform-origin: top left', active: 'opacity: 1; transform: scale(1); transform-origin: top left', sel: ['.is-open'], dur: 'fast', reduced: { strategy: 'opacity', rest: 'opacity: 0; transform: none', active: 'opacity: 1; transform: none' }, spring: { preset: 'quick', mass: 1, stiffness: 500, damping: 36 }, match: ['Select, State=Default', 'Select, State=Open'], tip: 'Set the same pivot corner in both variants.' }),
    P({ id: 'toast-enter-dismiss', name: 'Toast enter and dismiss', group: GROUPS[1], role: 'overlay', trigger: 'open', summary: 'A toast rises into view, waits, then slides away.', props: 'opacity, transform', style: 'state', rest: 'opacity: 0; transform: translateY(16px)', active: 'opacity: 1; transform: translateY(0)', sel: ['.is-open'], reduced: { strategy: 'opacity', rest: 'opacity: 0; transform: none', active: 'opacity: 1; transform: none' }, spring: { preset: 'gentle', mass: 1, stiffness: 320, damping: 30 }, match: ['Toast, Visible=False', 'Toast, Visible=True'], tip: 'Use an after-delay reaction in Figma to dismiss it.' }),
    P({ id: 'accordion-expand', name: 'Accordion expand and collapse', group: GROUPS[1], role: 'overlay', trigger: 'click', summary: 'The panel grows to its content height while the chevron turns.', props: 'grid-template-rows, transform', style: 'state', rest: 'grid-template-rows: 0fr', active: 'grid-template-rows: 1fr', sel: ['[aria-expanded="true"] + &', '.is-open'], reduced: { strategy: 'instant', active: 'grid-template-rows: 1fr' }, spring: { preset: 'gentle', mass: 1, stiffness: 300, damping: 32 }, match: ['Accordion, Open=False', 'Accordion, Open=True'], tip: 'Use Auto Layout with a hugging height so the content pushes the siblings.' }),
    P({ id: 'skeleton-shimmer', name: 'Skeleton shimmer', group: GROUPS[2], role: 'feedback', trigger: 'load', summary: 'A soft highlight sweeps across placeholder blocks while content loads.', props: 'background-position', style: 'anim', dur: 'slow', loop: true, loopMs: 1500, keyframes: { from: 'background-position: 200% 0', to: 'background-position: -200% 0' }, reduced: { strategy: 'static', active: 'animation: none' }, spring: null, match: ['Skeleton, State=A', 'Skeleton, State=B'], tip: 'Prototype it with a looping after-delay reaction between two variants.' }),
    P({ id: 'error-shake', name: 'Subtle error shake', group: GROUPS[2], role: 'feedback', trigger: 'error', summary: 'A field nudges side to side once to say the entry was rejected.', props: 'transform', style: 'anim', dur: 'base', keyframes: { steps: ['0%{transform:translateX(0)}', '20%{transform:translateX(-6px)}', '40%{transform:translateX(6px)}', '60%{transform:translateX(-4px)}', '80%{transform:translateX(4px)}', '100%{transform:translateX(0)}'] }, reduced: { strategy: 'opacity', active: 'animation: none; outline: 2px solid var(--color-feedback-danger-border, #b91c1c)' }, spring: { preset: 'bouncy', mass: 1, stiffness: 700, damping: 18 }, match: ['Input, State=Default', 'Input, State=Error'], tip: 'The error must also show as text and a border, never movement alone.' }),
    P({ id: 'success-badge-pop', name: 'Success badge pop', group: GROUPS[2], role: 'feedback', trigger: 'success', summary: 'A badge pops slightly past its size and settles.', props: 'transform, opacity', style: 'anim', dur: 'base', ease: 'overshoot', keyframes: { steps: ['0%{transform:scale(0.8);opacity:0}', '100%{transform:scale(1);opacity:1}'] }, reduced: { strategy: 'opacity', active: 'animation: none; opacity: 1' }, spring: { preset: 'bouncy', mass: 1, stiffness: 400, damping: 20 }, match: ['Badge, Variant=Neutral', 'Badge, Variant=Success'], tip: 'Spring easing gives the overshoot. A cubic-bezier with a y above 1 also works.' })
  ];

  /* ---- tokens from a system's motion settings ---- */
  const num = (v, d) => (typeof v === 'number' && isFinite(v) && v >= 0 ? Math.round(v) : d);
  const bez = (v, d) => Array.isArray(v) && v.length === 4 && v.every(isFinite) && v[0] >= 0 && v[0] <= 1 && v[2] >= 0 && v[2] <= 1 ? v.map(Number) : d;
  /* settings: { feel, durations: {key: ms}, easings: {key: [x1,y1,x2,y2]}, roles: {role: [durKey, easeKey]}, reducedMs } */
  function resolve(settings) {
    const st = settings || {}, feel = FEELS[st.feel] ? st.feel : 'standard', f = FEELS[feel];
    const durations = {}; KEYS.forEach(k => { durations[k] = num((st.durations || {})[k], f.durations[k]) });
    const easings = {}; Object.keys(EASINGS).forEach(k => { easings[k] = bez((st.easings || {})[k], EASINGS[k].v.slice()) });
    const roles = {}; ROLES.forEach(r => { const c = (st.roles || {})[r], d = f.roles[r]; roles[r] = { duration: KEYS.includes(c && c[0]) ? c[0] : d[0], easing: easings[c && c[1]] ? c[1] : d[1] } });
    const reduced = { strategy: REDUCED.strategy, durationMs: num(st.reducedMs, REDUCED.durationMs), curve: REDUCED.curve };
    return { feel, durations, easings, roles, reduced };
  }
  /* Resolved timing for one preset under a token set. */
  function timing(p, t) {
    const dk = p.dur || t.roles[p.role].duration, ek = p.ease || t.roles[p.role].easing;
    return { durKey: dk, easeKey: ek, ms: p.loop ? p.loopMs : t.durations[dk], bezier: t.easings[ek], delay: p.delay };
  }
  /* Local Figma animation styles. Names are folder paths under Motion/. kinds say which first-party animation to use. */
  const STYLE_TABLE = [
    ['Interactive/Button Press', 'button-press', ['scale']], ['Interactive/Card Lift', 'card-hover-lift', ['slide']],
    ['Interactive/Toggle Slide', 'toggle-slide', ['slide']], ['Interactive/Focus Ring Appear', 'focus-ring-appear', ['fade']],
    ['Overlay/Modal Enter', 'modal-enter-exit', ['fade', 'scale']], ['Overlay/Modal Exit', 'modal-enter-exit', ['fade', 'scale'], 'exit'],
    ['Overlay/Drawer Slide', 'drawer-slide', ['slide']], ['Overlay/Popover Enter', 'popover-scale-fade', ['fade', 'scale']],
    ['Overlay/Toast Enter', 'toast-enter-dismiss', ['fade', 'slide']],
    ['Feedback/Fade In', null, ['fade']], ['Feedback/Success Pop', 'success-badge-pop', ['scale']], ['Feedback/Reduced Motion Crossfade', null, ['fade'], 'reduced']
  ];
  /* Timing of every preset for the active feel. The plugin reads this to wire prototype reactions. */
  function presetTimings(t) {
    return PRESETS.map(p => { const f = figmaSpec(p, t), m = timing(p, t); return { id: p.id, name: p.name, role: p.role, durationMs: f.durationMs, delayMs: f.delayMs || 0, easing: m.easeKey, bezier: m.bezier.slice(), exitBezier: t.easings.exit.slice(), spring: f.spring } });
  }
  function figmaStyles(t) {
    return STYLE_TABLE.map(([name, id, kinds, phase]) => {
      const p = id ? PRESETS.find(x => x.id === id) : null, role = p ? p.role : 'feedback';
      let ms, ek;
      if (phase === 'reduced') { ms = t.reduced.durationMs; ek = t.reduced.curve; }
      else { const m = p ? timing(p, t) : { ms: t.durations[t.roles.feedback.duration], easeKey: t.roles.feedback.easing }; ms = m.ms; ek = phase === 'exit' ? 'exit' : m.easeKey }
      const useSpring = !!(p && p.spring) && phase !== 'exit' && phase !== 'reduced';
      return { name: 'Motion/' + name, token: '--motion-' + (phase === 'reduced' ? 'feedback' : role), role: phase === 'reduced' ? 'reduced' : role, kinds, durationMs: ms, easing: ek, bezier: (t.easings[ek] || t.easings.standard).slice(), spring: useSpring ? { preset: p.spring.preset, mass: p.spring.mass, stiffness: p.spring.stiffness, damping: p.spring.damping } : null, reduced: { strategy: t.reduced.strategy, durationMs: t.reduced.durationMs } };
    });
  }
  const cubic = b => `cubic-bezier(${b.join(', ')})`;
  const kebab = s => String(s).replace(/[^a-z0-9]+/gi, '-').toLowerCase();

  /* ---- CSS ---- */
  function tokensCss(t) {
    const d = KEYS.map(k => `  --motion-duration-${k}: ${t.durations[k]}ms;`), e = Object.keys(EASINGS).map(k => `  --motion-easing-${k}: ${cubic(t.easings[k])};`);
    const r = ROLES.map(x => `  --motion-${x}: var(--motion-duration-${t.roles[x].duration}) var(--motion-easing-${t.roles[x].easing});`);
    const still = KEYS.map(k => `    --motion-duration-${k}: ${Math.min(t.durations[k], t.reduced.durationMs)}ms;`);
    return `:root {\n${d.join('\n')}\n${e.join('\n')}\n${r.join('\n')}\n}\n@media (prefers-reduced-motion: reduce) {\n  :root {\n${still.join('\n')}\n    --motion-easing-standard: ${cubic(t.easings[t.reduced.curve])};\n  }\n}`;
  }
  /* css(preset, tokens, { vars: true }) writes custom properties when vars is set, plain numbers otherwise. */
  function css(p, t, o) {
    const m = timing(p, t), vars = !o || o.vars !== false, cls = '.mo-' + p.id, emu = o && o.emulate;
    /* emulate: the reduced-motion rules apply under .mo-stage.reduce, so a page can preview them without the system setting */
    const wrapRed = rules => emu ? rules.map(r => r.split('\n').map(l => l).join('\n')).join('\n') : `@media (prefers-reduced-motion: reduce) {\n${rules.join('\n')}\n}`;
    const pre = emu ? '.mo-stage.reduce ' : '';
    const dur = vars ? `var(--motion-duration-${m.durKey})` : m.ms + 'ms', ease = vars ? `var(--motion-easing-${m.easeKey})` : cubic(m.bezier);
    const out = []; const rd = p.reduced || {};
    if (p.style === 'state') {
      const pr = p.props.split(',').map(x => x.trim()).filter(Boolean);
      const sels = p.sel.map(s => s.includes('&') ? s.replace('&', cls) : cls + s), all = sels.concat(cls + '.is-on');
      out.push(`${cls} { ${p.rest}; transition: ${pr.map(x => `${x} ${dur} ${ease}${m.delay ? ' ' + m.delay + 'ms' : ''}`).join(', ')}; }`);
      out.push(`${all.join(',\n')} { ${p.active}; }`);
      const red = [];
      if (rd.rest) red.push(`  ${pre}${cls} { ${rd.rest}; transition: opacity ${rd.strategy === 'instant' ? '0ms' : 'var(--motion-duration-fast)'} linear; }`);
      else red.push(`  ${pre}${cls} { transition-property: ${rd.strategy === 'opacity' ? 'opacity, box-shadow' : 'none'}; transition-duration: ${rd.strategy === 'instant' ? '0ms' : vars ? 'var(--motion-duration-fast)' : t.reduced.durationMs + 'ms'}; }`);
      red.push(`  ${all.map(x => pre + x).join(',\n  ')} { ${rd.active}; }`);
      out.push(wrapRed(red));
    } else {
      const name = 'mo-' + p.id, body = p.keyframes.steps ? p.keyframes.steps.join('\n  ') : `from { ${p.keyframes.from}; }\n  to { ${p.keyframes.to}; }`;
      out.push(`@keyframes ${name} {\n  ${body}\n}`);
      const extra = p.id === 'skeleton-shimmer' ? 'background: linear-gradient(90deg, var(--color-surface-surface-sunken, #eee) 25%, var(--color-surface-surface, #f7f7f7) 50%, var(--color-surface-surface-sunken, #eee) 75%); background-size: 200% 100%; ' : p.id === 'checkbox-check-draw' ? 'stroke-dasharray: 24; ' : '';
      out.push(`${cls}.is-on { ${extra}animation: ${name} ${p.loop ? m.ms + 'ms' : dur} ${ease} ${p.loop ? 'infinite' : '1 both'}; }`);
      out.push(wrapRed([`  ${pre}${cls}.is-on { ${rd.active}; }`]));
    }
    return out.join('\n');
  }

  /* ---- DTCG 2025.10 ---- */
  const dur = ms => ({ value: ms, unit: 'ms' });
  function dtcgTokens(t) {
    const g = { duration: {}, easing: {}, transition: {} };
    KEYS.forEach(k => { g.duration[k] = { $type: 'duration', $value: dur(t.durations[k]) } });
    Object.keys(EASINGS).forEach(k => { g.easing[k] = { $type: 'cubicBezier', $value: t.easings[k].slice(), $description: EASINGS[k].use } });
    ROLES.forEach(r => { g.transition[r] = { $type: 'transition', $value: { duration: `{motion.duration.${t.roles[r].duration}}`, delay: dur(0), timingFunction: `{motion.easing.${t.roles[r].easing}}` }, $extensions: { 'com.designsystem.motion': { reducedMotion: { strategy: t.reduced.strategy, durationMs: t.reduced.durationMs, fallback: { timingFunction: `{motion.easing.${t.reduced.curve}}`, rule: 'Replace movement and scale with an opacity change' } } } } } });
    return { motion: g };
  }
  function dtcgPreset(p, t) {
    const m = timing(p, t);
    return { motion: { transition: { [p.id]: { $type: 'transition', $description: p.summary, $value: { duration: { value: m.ms, unit: 'ms' }, delay: dur(m.delay), timingFunction: m.bezier.slice() }, $extensions: { 'com.designsystem.motion': { role: p.role, properties: p.props, smartAnimate: figmaSpec(p, t).spring ? { preset: p.spring.preset, mass: p.spring.mass, stiffness: p.spring.stiffness, damping: p.spring.damping } : null, reducedMotion: { strategy: (p.reduced || {}).strategy || 'opacity', durationMs: t.reduced.durationMs, fallback: { timingFunction: `{motion.easing.${t.reduced.curve}}`, rule: 'Replace movement and scale with an opacity change' } } } } } } } };
  }
  /* The Figma transition: durations in milliseconds here, seconds when the plugin writes a reaction. */
  function figmaSpec(p, t) {
    const m = timing(p, t), spring = p.spring ? { type: 'CUSTOM_SPRING', preset: p.spring.preset, mass: p.spring.mass, stiffness: p.spring.stiffness, damping: p.spring.damping } : null;
    return {
      preset: p.id, transition: 'SMART_ANIMATE', trigger: p.trigger, durationMs: m.ms, delayMs: m.delay,
      easing: { type: 'CUSTOM_CUBIC_BEZIER', x1: m.bezier[0], y1: m.bezier[1], x2: m.bezier[2], y2: m.bezier[3] },
      spring: p.spring ? { preset: p.spring.preset, mass: p.spring.mass, stiffness: p.spring.stiffness, damping: p.spring.damping } : null,
      springEasing: spring,
      layerMatching: { variants: p.match, rule: 'Smart Animate matches layers by name and type. Keep names identical in both variants.', tip: p.tip },
      reducedMotion: { strategy: (p.reduced || {}).strategy || 'opacity', durationMs: t.reduced.durationMs, note: 'Provide an opacity-only variant, or set the transition to Instant, for people who turn motion off.' }
    };
  }
  /* The same material as plain text, for the copy buttons and the ai/ files. */
  const figmaText = (p, t) => { const f = figmaSpec(p, t); return [`Figma Smart Animate: ${p.name}`, `Transition: Smart animate, ${f.durationMs}ms${f.delayMs ? ', delay ' + f.delayMs + 'ms' : ''}`, `Easing: custom cubic-bezier(${[f.easing.x1, f.easing.y1, f.easing.x2, f.easing.y2].join(', ')})`, f.spring ? `Or spring (${f.spring.preset}): mass ${f.spring.mass}, stiffness ${f.spring.stiffness}, damping ${f.spring.damping}` : 'No spring preset: use the cubic-bezier.', `Variants to connect: ${p.match.join(' -> ')}`, f.layerMatching.rule, f.layerMatching.tip, `Reduced motion: ${f.reducedMotion.note}`].join('\n') };

  /* ---- validation, used by the tests and the readiness panel ---- */
  function validateDtcg(doc) {
    const bad = [], get = path => path.split('.').reduce((o, k) => o && o[k], doc), isDur = v => v && typeof v === 'object' && typeof v.value === 'number' && v.value >= 0 && (v.unit === 'ms' || v.unit === 's');
    const walk = (o, path) => Object.keys(o || {}).forEach(k => { const v = o[k]; if (!v || typeof v !== 'object') return; if ('$value' in v) check(v, path + k); else walk(v, path + k + '.') });
    const alias = (s, where) => { const m = /^\{([^}]+)\}$/.exec(s); if (!m) return bad.push(where + ': expected a curly-brace alias, got ' + JSON.stringify(s)); const tgt = get(m[1]); if (!tgt || !('$value' in tgt)) bad.push(where + ': alias ' + s + ' does not resolve') };
    const check = (v, where) => {
      if (v.$type === 'duration' && !isDur(v.$value)) bad.push(where + ': duration must be {value, unit}');
      if (v.$type === 'cubicBezier' && !(Array.isArray(v.$value) && v.$value.length === 4 && v.$value.every(isFinite) && v.$value[0] >= 0 && v.$value[0] <= 1 && v.$value[2] >= 0 && v.$value[2] <= 1)) bad.push(where + ': cubicBezier needs four numbers with x in 0..1');
      if (v.$type === 'transition') { const x = v.$value || {}; ['duration', 'delay', 'timingFunction'].forEach(k => { if (!(k in x)) bad.push(where + ': transition is missing ' + k) });
        if (typeof x.duration === 'string') alias(x.duration, where + '.duration'); else if (!isDur(x.duration)) bad.push(where + ': transition.duration invalid');
        if (!isDur(x.delay)) bad.push(where + ': transition.delay invalid');
        if (typeof x.timingFunction === 'string') alias(x.timingFunction, where + '.timingFunction'); else if (!(Array.isArray(x.timingFunction) && x.timingFunction.length === 4 && x.timingFunction.every(isFinite) && x.timingFunction[0] >= 0 && x.timingFunction[0] <= 1 && x.timingFunction[2] >= 0 && x.timingFunction[2] <= 1)) bad.push(where + ': transition.timingFunction invalid');
        const mm = v.$extensions && v.$extensions['com.designsystem.motion']; if (!mm || !mm.reducedMotion || !mm.reducedMotion.strategy || !isDur(dur(mm.reducedMotion.durationMs))) bad.push(where + ': missing com.designsystem.motion reducedMotion') }
      if (/^\d+(\.\d+)?m?s$/.test(JSON.stringify(v.$value))) bad.push(where + ': bare duration string');
    };
    walk(doc, ''); return bad;
  }
  /* Role limits for the readiness panel: returns the problems found. */
  function audit(t, settings) {
    const out = [];
    ROLES.forEach(r => { const ms = t.durations[t.roles[r].duration]; if (ms > LIMITS[r]) out.push(`The ${r} role runs ${ms}ms. Keep it at ${LIMITS[r]}ms or less.`) });
    PRESETS.filter(p => !p.loop).forEach(p => { const ms = timing(p, t).ms; if (ms > LIMITS[p.role]) out.push(`${p.name} runs ${ms}ms, over the ${LIMITS[p.role]}ms limit for ${p.role}.`) });
    KEYS.forEach(k => { if (t.durations[k] > 1000) out.push(`motion/duration/${k} is over a second.`) });
    if (!(t.reduced.durationMs >= 0 && t.reduced.durationMs <= 200)) out.push('The reduced-motion duration should be 200ms or less.');
    return out;
  }
  /* Plain data for the Browse entries and the plugin: no functions. */
  const entries = () => PRESETS.map(p => ({ id: 'motion-' + p.id, type: 'animation', name: p.name, category: p.group, summary: p.summary, keywords: [p.trigger, p.role, p.props].join(' '), presetId: p.id }));
  return { KEYS, ROLES, EASINGS, FEELS, LIMITS, REDUCED, GROUPS, PRESETS, resolve, timing, tokensCss, css, dtcgTokens, dtcgPreset, figmaSpec, figmaText, figmaStyles, presetTimings, validateDtcg, audit, entries, cubic, kebab };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = MOTION_LIB;
