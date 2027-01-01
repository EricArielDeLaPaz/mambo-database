/* ===== taxonomy: how token and code names are written =====
   One deterministic engine for the editor, the exporters, the manifest and the Figma plugin (which carries a copy of fmt/cssName,
   checked against this file by the tests). A rule is plain data:
     { prefix, pd, casing, delims, bem, prefixNs }
   prefix    text before the first segment, for example "ds" or "--acme". prefixNs keeps a leading "--" or "$" and adds the namespace at export time.
   pd        the delimiter between the prefix and the first segment
   casing    lower, upper, camel or pascal
   delims    one delimiter for every boundary, or one per boundary ("mixed"); the last one repeats for deeper tokens
   bem       block__element--modifier layout: delims are [element, modifier, modifier join] */
const TAX = (() => {
  const DELIMS = ['-', '/', '.', '_', ':', '--', '__', ''];
  const CASINGS = ['lower', 'upper', 'camel', 'pascal'];
  const REF = ['color', 'button', 'primary', 'background', 'default'];
  const DELIM_HELP = 'Use one of - / . _ : -- __ or nothing between the words.';
  const words = seg => String(seg).split(/[^A-Za-z0-9]+/).filter(Boolean);
  const cap = w => w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w;
  const nsSlug = v => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const INNER = { '-': '-', '_': '_', '': '', '--': '-', '__': '_' };

  const PRESETS = [
    { id: 'kebab', label: 'Kebab-case', rule: { casing: 'lower', delims: ['-'] } },
    { id: 'slash', label: 'Slash-grouped', rule: { casing: 'lower', delims: ['/'] } },
    { id: 'dot', label: 'Dot-notation', rule: { casing: 'lower', delims: ['.'] } },
    { id: 'snake', label: 'Snake_case', rule: { casing: 'lower', delims: ['_'] } },
    { id: 'camel', label: 'CamelCase', rule: { casing: 'camel', delims: [''] } },
    { id: 'bem', label: 'BEM-style', rule: { casing: 'lower', delims: ['__', '--', '-'], bem: true } },
    { id: 'cssvar', label: 'CSS Custom Property', rule: { casing: 'lower', delims: ['-'], prefixNs: '--', pd: '-' } },
    { id: 'hybrid', label: 'Hybrid Component.State', rule: { casing: 'lower', delims: ['/', '-', '.', '-'] } }
  ];
  const presetById = id => PRESETS.find(p => p.id === id) || PRESETS[0];

  /* Safe, complete rule from anything that was stored. Unknown or broken pieces fall back to kebab-case. */
  function clean(raw, ns) {
    const r = raw && typeof raw === 'object' ? raw : presetById('kebab').rule;
    const delims = (Array.isArray(r.delims) && r.delims.length ? r.delims : ['-']).map(d => DELIMS.includes(d) ? d : '-');
    const lead = typeof r.prefixNs === 'string' ? r.prefixNs.replace(/[^-_$]/g, '') : null;
    const prefix = lead !== null ? lead + (ns || 'ds') : String(r.prefix || '').replace(/[^A-Za-z0-9_$-]/g, '');
    return { bem: !!r.bem, casing: CASINGS.includes(r.casing) ? r.casing : 'lower', delims: r.bem ? [0, 1, 2].map(i => delims[i] === undefined ? ['__', '--', '-'][i] : delims[i]) : delims, prefix, pd: DELIMS.includes(r.pd) ? r.pd : '' };
  }
  const nsOf = s => nsSlug(s && s.taxonomy && s.taxonomy.ns) || nsSlug(s && s.name) || 'design-system';
  const resolve = s => clean(s && s.taxonomy && s.taxonomy.rule, nsOf(s));

  const wordCase = (rule, w, first) => rule.casing === 'upper' ? w.toUpperCase() : rule.casing === 'pascal' ? cap(w) : rule.casing === 'camel' ? (first ? w.toLowerCase() : cap(w)) : w.toLowerCase();
  const innerJoin = rule => rule.casing === 'camel' || rule.casing === 'pascal' ? '' : (rule.delims.every(d => d === rule.delims[0]) && rule.delims[0] in INNER ? INNER[rule.delims[0]] : '-');
  const part = (rule, seg, first) => words(seg).map((w, i) => wordCase(rule, w, first && i === 0)).join(innerJoin(rule));
  const delimAt = (rule, i) => rule.delims.length === 1 ? rule.delims[0] : rule.delims[Math.min(i, rule.delims.length - 1)];
  const pre = rule => rule.prefix ? rule.prefix + rule.pd : '';

  /* The written name for a token path. */
  function fmt(rule, path) {
    const segs = path.map(String), n = segs.length;
    if (rule.bem) {
      const [d0, d1, d2] = rule.delims, p = (x, i) => part(rule, x, i === 0);
      if (n <= 2) return pre(rule) + segs.map((x, i) => p(x, i)).join(d2);
      if (n === 3) return pre(rule) + p(segs[1], 0) + d0 + p(segs[2], 1);
      return pre(rule) + p(segs[1], 0) + d0 + p(segs[n - 2], 1) + d1 + segs.slice(2, n - 2).concat(segs[n - 1]).map((x, i) => p(x, 1 + i)).join(d2);
    }
    let out = part(rule, segs[0], true);
    for (let i = 1; i < n; i++) out += delimAt(rule, i - 1) + part(rule, segs[i], false);
    return pre(rule) + out;
  }
  /* A CSS custom property name: only letters, digits, hyphen and underscore survive. */
  const cssName = name => '--' + String(name).replace(/[^A-Za-z0-9_-]/g, '-').replace(/^-+/, '');
  const prefixWords = rule => words(rule.prefix);
  const android = (rule, path) => prefixWords(rule).concat(path.flatMap(words)).join('_').toLowerCase();
  const ios = (rule, path) => prefixWords(rule).concat(path.flatMap(words)).map((w, i) => i ? cap(w) : w.toLowerCase()).join('');

  /* Every token gets a unique written name. Collisions (for example a BEM layout that drops the category) get -2, -3. */
  function names(rule, tokens) {
    const used = { name: new Set(), css: new Set(), android: new Set(), ios: new Set() }, out = new Map();
    const uniq = (kind, v, sep) => { let n = v, i = 2; while (used[kind].has(n)) n = v + sep + i++; used[kind].add(n); return n };
    tokens.forEach(t => {
      const name = uniq('name', fmt(rule, t.path), '-'), css = uniq('css', cssName(name), '-');
      out.set(t.key, { name, css, android: uniq('android', android(rule, t.path), '_'), ios: uniq('ios', ios(rule, t.path), '') });
    });
    return out;
  }
  /* Every canonical --a-b-c variable in a text becomes its written name. The greedy match means --color-a never clips --color-a-b. */
  const rewriteCss = (text, map) => map ? String(text).replace(/--[A-Za-z0-9_-]+/g, v => map.has(v) ? map.get(v) : v) : text;
  const cssMap = (tokens, nm) => { const o = new Map(); tokens.forEach(t => { const n = nm.get(t.key); if (n && n.css !== t.css) o.set(t.css, n.css) }); return o };

  /* ---------- pattern by example ---------- */
  const norm = w => String(w).replace(/[^A-Za-z0-9]/g, '');
  function parseOrder(text, order) {
    const low = text.toLowerCase(), first = norm(order[0]).toLowerCase(), at = low.indexOf(first);
    if (at < 0) return { err: `Could not find "${order[0]}" in your example. Write every word of the reference example, in the same order.` };
    const typed = [], ds = [];
    let pos = at;
    for (let k = 0; k < order.length; k++) {
      const w = norm(order[k]).toLowerCase();
      if (k > 0) {
        const d = DELIMS.slice().sort((a, b) => b.length - a.length).find(x => text.substr(pos, x.length) === x && low.startsWith(w, pos + x.length));
        if (d === undefined) return { err: `Expected a separator and then "${order[k]}" after "${order[k - 1]}". ${DELIM_HELP}` };
        ds.push(d); pos += d.length;
      }
      if (!low.startsWith(w, pos)) return { err: `Could not find "${order[k]}" at the expected place.` };
      typed.push(text.substr(pos, w.length)); pos += w.length;
    }
    if (pos < text.length) return { err: `Extra text after "${order[order.length - 1]}": "${text.slice(pos)}".` };
    return { typed, ds, prefixStr: text.slice(0, at) };
  }
  function prefixParts(str) {
    if (!str) return { prefix: '', pd: '' };
    const m = str.match(/^(.*?)(--|__|[-_.:/])$/);
    return m && m[1] && !/^[-_]+$/.test(m[1]) ? { prefix: m[1], pd: m[2] } : { prefix: str, pd: '' };
  }
  function casingOf(typed) {
    const a = typed.filter(w => /[a-z]/i.test(w));
    if (!a.length) return 'lower';
    const up = w => w === w.toUpperCase(), lo = w => w === w.toLowerCase(), cp = w => w[0] === w[0].toUpperCase() && lo(w.slice(1));
    if (a.every(up) && a.some(w => w.length > 1)) return 'upper';
    if (a.every(lo)) return 'lower';
    if (a.every(cp)) return 'pascal';
    if (lo(a[0]) && a.slice(1).every(cp)) return 'camel';
    return null;
  }
  /* Reads what a person typed for the reference example and returns { ok, rule, issues, formatted }. Never throws. */
  function infer(input, ref) {
    ref = ref && ref.length > 1 ? ref : REF;
    const text = String(input == null ? '' : input).trim();
    if (!text) return { ok: false, issues: ['Type how you want the example above to be written.'] };
    const issues = [];
    if (/\s/.test(text)) issues.push('Spaces are not allowed in token names. ' + DELIM_HELP);
    const bad = [...new Set(text.replace(/\s/g, '').match(/[^A-Za-z0-9_\-/.:$]/g) || [])];
    if (bad.length) issues.push(`These characters are not code-safe: ${bad.join(' ')}. ${DELIM_HELP}`);
    if (issues.length) return { ok: false, issues };
    let r = parseOrder(text, ref), bem = false;
    if (r.err && ref.length === 5) { const b = parseOrder(text, [ref[1], ref[3], ref[2], ref[4]]); if (!b.err) { r = b; bem = true } }
    if (r.err) return { ok: false, issues: [r.err] };
    const casing = casingOf(r.typed);
    if (!casing) return { ok: false, issues: ['Mixed capitalization. Use all lowercase, UPPER CASE, camelCase or PascalCase.'] };
    const p = prefixParts(r.prefixStr), uniform = r.ds.every(d => d === r.ds[0]);
    const rule = { casing, delims: bem ? r.ds : uniform ? [r.ds[0]] : r.ds, prefix: p.prefix, pd: p.pd };
    if (bem) rule.bem = true;
    if (rule.prefix && /[^A-Za-z0-9_$-]/.test(rule.prefix)) return { ok: false, issues: ['The prefix may only use letters, digits, - and _ (a leading $ or -- is fine).'] };
    const full = clean(rule, ''), formatted = fmt(full, ref);
    return { ok: true, rule: full, issues: [], formatted, style: describe(full), bem, exact: formatted === text };
  }
  function describe(rule) {
    if (rule.bem) return 'BEM layout (block, element, modifier)';
    const uniform = rule.delims.every(d => d === rule.delims[0]), d = rule.delims[0];
    const word = { lower: 'lowercase', upper: 'UPPER CASE', camel: 'camelCase', pascal: 'PascalCase' }[rule.casing];
    const style = !uniform ? `mixed separators (${rule.delims.map(x => x || 'none').join(' ')})` : d === '' ? `joined words, ${word}` : `separator ${d}, ${word}`;
    return (rule.prefix ? `prefix ${rule.prefix}${rule.pd}, ` : '') + style;
  }

  /* Six real rows for the live preview: a primitive color, a semantic text color, a component state, a motion duration, the CSS variable and the Figma Dev Mode syntax. */
  function sampleRows(rule, tokens, pick) {
    const by = (f, fallback) => tokens.find(f) || fallback;
    const prim = by(t => t.set === 'Primitives' && t.path[0] === 'color' && t.path[1] === 'base', tokens[0]);
    const sem = by(t => t.set === 'Semantic' && t.path[0] === 'color' && t.path[1] === 'text', tokens[0]);
    const comp = by(t => t.set === 'Component' && t.path[0] === 'button' && t.path.length >= 3, by(t => t.set === 'Component', tokens[0]));
    const mo = by(t => t.set === 'Primitives' && t.path[0] === 'duration', tokens[0]);
    return [['Primitive color', prim], ['Semantic text', sem], ['Component state', comp], ['Motion duration', mo]].filter(x => x[1]).map(([label, t]) => ({ label, path: t.path.join('/'), name: fmt(rule, t.path), css: cssName(fmt(rule, t.path)), web: `var(${cssName(fmt(rule, t.path))})`, android: android(rule, t.path), ios: ios(rule, t.path) }));
  }

  return { DELIMS, CASINGS, REF, PRESETS, presetById, clean, nsOf, resolve, fmt, cssName, android, ios, names, rewriteCss, cssMap, infer, describe, sampleRows, words };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = TAX;
