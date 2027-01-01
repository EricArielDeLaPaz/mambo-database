/* Loads the built site code (tokenmap, core, store, browse, systems) in a vm sandbox with a stand-in page.
   Used by scripts/verify-exports.js and scripts/verify-plugin.js. Run scripts/build.js first. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..', '..'), P = (...a) => path.join(root, ...a);
function loadSite() {
const html = fs.readFileSync(P('dist/site/index.html'), 'utf8');
const dataJson = /<script type="application\/json" id="mambo-data">([\s\S]*?)<\/script>/.exec(html)[1].replace(/<\\\/script/g, '</script');
const stub = () => new Proxy(function () { }, { get: (t, k) => k === Symbol.toPrimitive ? () => '' : k === 'length' ? 0 : k === Symbol.iterator ? function* () { } : stub(), apply: () => stub(), construct: () => stub(), set: () => true });
const mem = new Map(), ls = { getItem: k => mem.has(k) ? mem.get(k) : null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
const doc = new Proxy({ getElementById: id => id === 'mambo-data' ? { textContent: dataJson } : stub(), addEventListener() { }, createElement: () => stub(), querySelector: () => null, querySelectorAll: () => [], body: stub(), head: stub(), documentElement: stub() }, { get: (t, k) => k in t ? t[k] : stub() });
const ctx = vm.createContext({ document: doc, localStorage: ls, console, setTimeout, clearTimeout, TextEncoder, URL, Blob, Math, JSON, navigator: stub(), location: { hash: '' }, matchMedia: () => ({ matches: false, addEventListener() { } }), addEventListener() { }, innerWidth: 1280, innerHeight: 900, indexedDB: stub(), IntersectionObserver: stub(), requestAnimationFrame: f => f(), fetch: () => Promise.reject(new Error('no network')) });
ctx.window = ctx; ctx.self = ctx;
const src = f => fs.readFileSync(P('site-src', f), 'utf8');
for (const f of ['tokenmap.js', 'motion.js', 'registry.js', 'taxonomy.js', 'core.js', 'store.js', 'browse.js', 'systems.js']) vm.runInContext(src(f), ctx, { filename: f });
const run = code => vm.runInContext(code, ctx);

  return { run, ls, ctx, src, P };
}
module.exports = { loadSite };
