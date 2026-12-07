#!/usr/bin/env node
/* Checks every http(s) "url" field in entries/**.json (documents first) and reports links that do not load.
   Usage: node scripts/check-links.mjs [--type documents] [--json out.json] [url ...]  (urls given: check only those)
   Exit code 1 when any link is broken. 401/403/429 and timeouts are reported as "unverified", not broken,
   because many sites refuse automated requests while working fine in a browser. */
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = n => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null };
const only = opt('--type'), outFile = opt('--json');
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36 mambo-link-check';

const walk = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.json') ? [p] : [] });
const items = [];
const extra = args.filter(a => /^https?:\/\//.test(a));
for (const u of extra) items.push({ file: 'arg', id: 'arg', url: u });
for (const f of extra.length ? [] : walk('entries')) {
  if (only && !f.split(/[\\/]/).includes(only)) continue;
  let d; try { d = JSON.parse(readFileSync(f, 'utf8')) } catch { continue }
  const urls = new Set();
  const scan = (v, k) => { if (typeof v === 'string' && /^https?:\/\//.test(v) && /url|link|href|source|store/i.test(k || 'url')) urls.add(v); else if (Array.isArray(v)) v.forEach(x => scan(x, k)); else if (v && typeof v === 'object') for (const [kk, vv] of Object.entries(v)) scan(vv, kk) };
  scan(d);
  for (const u of urls) items.push({ file: f, id: d.id, url: u });
}

async function probe(url, method) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), 25000);
  try { return await fetch(url, { method, redirect: 'follow', signal: c.signal, headers: { 'user-agent': UA, accept: 'text/html,*/*' } }) }
  finally { clearTimeout(t) }
}
async function check(it) {
  let last;
  for (let a = 0; a < 2; a++) {
    try {
      let r = await probe(it.url, 'HEAD');
      if (r.status === 405 || r.status === 404 || r.status === 400 || r.status >= 500) r = await probe(it.url, 'GET');
      last = r;
      if (r.status < 400) return { ...it, status: 'ok', code: r.status, final: r.url };
      if ([401, 403, 429].includes(r.status)) return { ...it, status: 'unverified', code: r.status };
    } catch (e) { last = { error: String(e.cause?.code || e.message) } }
  }
  if (last && last.status) return { ...it, status: 'broken', code: last.status, final: last.url };
  return { ...it, status: /ENOTFOUND|ECONNREFUSED|CERT/.test(last?.error || '') ? 'broken' : 'unverified', code: last?.error };
}

const res = []; let i = 0;
await Promise.all(Array.from({ length: 8 }, async () => { while (i < items.length) { const it = items[i++]; res.push(await check(it)) } }));
res.sort((a, b) => a.id.localeCompare(b.id));
const by = s => res.filter(r => r.status === s);
const moved = res.filter(r => r.status === 'ok' && r.final && r.final.replace(/\/$/, '') !== r.url.replace(/\/$/, ''));
console.log(`Checked ${res.length} links: ${by('ok').length} ok, ${by('unverified').length} unverified, ${by('broken').length} broken, ${moved.length} redirected`);
for (const r of by('broken')) console.log(`BROKEN ${r.id} ${r.url} -> ${r.code}`);
for (const r of by('unverified')) console.log(`UNVERIFIED ${r.id} ${r.url} -> ${r.code}`);
for (const r of moved) console.log(`REDIRECT ${r.id} ${r.url} -> ${r.final}`);
if (outFile) writeFileSync(outFile, JSON.stringify(res, null, 1));
process.exit(by('broken').length ? 1 : 0);
