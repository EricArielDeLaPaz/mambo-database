/* ===== Design Systems ===== */
const FONT_ROLES = ['Display', 'Heading', 'Subheading', 'Body', 'Caption', 'Label', 'Button', 'Quote', 'Mono'];
const FILL_ORDER = ['Body', 'Display', 'Heading', 'Mono', 'Caption', 'Label'];
const WEIGHTS = [[100, 'Thin'], [200, 'Extra Light'], [300, 'Light'], [400, 'Regular'], [500, 'Medium'], [600, 'Semi Bold'], [700, 'Bold'], [800, 'Extra Bold'], [900, 'Black']];
const WPRIORITY = [400, 700, 600, 500, 300, 800, 200, 900, 100];
const keepThree = a => WPRIORITY.filter(w => a.includes(w)).slice(0, 3).sort((x, y) => x - y);
/* Ranges are guidance drawn from published design-system writing (EightShapes, UXPin), not a single study. */
const LIMITS = { brand: { min: 1, rec: 3, max: 4 }, neutral: { min: 3, max: 8 }, feedback: { min: 2, max: 4 }, colors: { min: 6, rec: 14, max: 16 }, families: 2, weights: 3, radii: 4, shadows: { min: 2, rec: 5, max: 6 } };
const DEFAULT_HEX = { Primary: '#1d4ed8', Secondary: '#0f766e', Tertiary: '#7c3aed', Accent: '#b45309', Background: '#ffffff', Surface: '#fafafa', Border: '#8a8a8a', Text: '#0a0a0a', 'Text secondary': '#525252', Success: '#166534', Warning: '#92400e', Danger: '#b91c1c', Info: '#0369a1' };
const FONTMAP = new Map(FONTS.map(f => [f[0], f]));
const NON_FIGMA = [['SF Pro', 'https://developer.apple.com/fonts/', 'Apple fonts for Apple platforms'], ['Segoe UI', 'https://learn.microsoft.com/en-us/typography/font-list/segoe-ui', 'Windows system font'], ['Helvetica Neue', null], ['Avenir Next', null], ['Proxima Nova', null], ['Futura', null], ['Gotham', null]];
const NOT_IN_FIGMA = 'This typeface isn\'t built into Figma. If you plan to use it, download it and install it on your computer (or have an admin upload it) before using it in Figma.';
const findLink = n => 'https://www.google.com/search?q=' + encodeURIComponent(n + ' font download');
const dragging = { type: null, ids: [] };

/* Suggested things open in a right-hand panel, like Browse, so you never leave your system. */
let sysDetailId = null;
function showSysDetail() {
  const lay = $('#slay'), d = $('#detail'); if (!lay) return;
  const e = sysDetailId && DATA.find(x => x.id === sysDetailId);
  lay.classList.toggle('has-detail', !!e); d.hidden = !e; $('.rz-r', lay).hidden = !e; $('#dbd').hidden = !e; document.body.classList.toggle('sheet-open', !!e);
  if (!e) { d.innerHTML = ''; return }
  if (!d._cap) { d._cap = true; d.addEventListener('click', ev => { const t = ev.target.closest('[data-open], a[href^="#/entry/"]'); if (!t || !d.contains(t)) return; ev.preventDefault(); ev.stopPropagation(); openSysDetail(t.dataset.open || t.getAttribute('href').slice(8)) }, true) }
  fillDetail(d, e, closeSysDetail); $('#dbd').onclick = closeSysDetail;
}
const openSysDetail = id => { sysDetailId = id; showSysDetail() };
const closeSysDetail = () => { sysDetailId = null; showSysDetail() };
onEntryAdded = () => { renderTree(); renderEditor() };
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && sysDetailId && route().view === 'systems' && !document.querySelector('dialog.mdl') && !ddOpen && !ctxEl && !ev.defaultPrevented) closeSysDetail() });
function renderSystems() {
  sysDetailId = null;
  $('#app').innerHTML = `<div class="sys-layout" id="slay"><aside class="sys-side" id="sside" aria-label="Your design systems"></aside><div class="rz" data-rz="left" role="separator" aria-orientation="vertical" aria-label="Resize your systems panel. Use left and right arrow keys." tabindex="0"></div><main id="main" tabindex="-1"></main><div class="rz rz-r" data-rz="right" role="separator" aria-orientation="vertical" aria-label="Resize details panel. Use left and right arrow keys." tabindex="0" hidden></div><aside id="detail" class="dpanel" aria-label="Details" hidden></aside></div><div class="sheet-bd" id="dbd" hidden></div>`;
  initPanes($('#slay')); renderTree(); renderEditor();
}
async function deleteSystems(ids) {
  const names = S.systems.filter(s => ids.includes(s.id)).map(s => s.name);
  const ok = await ask({ title: ids.length > 1 ? `Delete ${ids.length} design systems?` : `Delete "${names[0]}"?`, body: 'This permanently removes ' + (ids.length > 1 ? 'them' : 'it') + ' from this browser. This cannot be undone.', confirm: 'Delete', danger: true });
  if (!ok) return; S.systems = S.systems.filter(s => !ids.includes(s.id)); ids.forEach(i => S.checked.delete(i)); if (!cur()) S.active = null; saveStore(); renderTree(); renderEditor();
}
async function deleteFolder(f) {
  const n = S.systems.filter(s => s.folder === f).length;
  if (!await ask({ title: `Delete folder "${f}"?`, body: n ? `It holds ${n} design system${n > 1 ? 's' : ''}. They move to Unsorted.` : 'The folder is empty.', confirm: 'Delete folder', danger: true })) return;
  S.systems.forEach(s => { if (s.folder === f) s.folder = 'Unsorted' }); S.folders = S.folders.filter(x => x !== f); saveStore(); renderTree(); renderEditor();
}
async function renameFolderPrompt(o) { const n = await ask({ title: 'Rename folder', input: { label: 'Folder name', value: o }, confirm: 'Rename' }); if (n) commitFolderName(o, n) }
function commitFolderName(o, n) { n = (n || '').trim(); if (!n || n === o) return renderTree(); if (S.folders.includes(n)) { toast('That folder already exists.'); return renderTree() } S.folders = S.folders.map(f => f === o ? n : f); S.systems.forEach(s => { if (s.folder === o) s.folder = n }); saveStore(); renderTree(); renderEditor() }
function inlineEdit(btn, value, commit) {
  const input = document.createElement('input'); input.type = 'text'; input.value = value; input.className = 'inl'; input.setAttribute('aria-label', 'Name'); input.maxLength = 60;
  btn.replaceWith(input); input.focus(); input.setSelectionRange(0, 0); let done = false;
  const fin = ok => { if (done) return; done = true; ok ? commit(input.value) : renderTree() };
  input.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); fin(true) } else if (e.key === 'Escape') { e.preventDefault(); fin(false) } e.stopPropagation() };
  input.onblur = () => fin(true);
}
function moveSystems(ids, folder, beforeId) {
  const moving = S.systems.filter(s => ids.includes(s.id)); if (!moving.length) return;
  moving.forEach(s => s.folder = folder); S.systems = S.systems.filter(s => !ids.includes(s.id));
  const idx = beforeId ? S.systems.findIndex(s => s.id === beforeId) : -1;
  if (idx >= 0) S.systems.splice(idx, 0, ...moving); else S.systems.push(...moving);
  saveStore(); renderTree();
}
const figmaZip = s => makeZip(figmaFiles(s).map(f => ({ name: slug(s.name) + '/' + f.name, data: f.data })));
/* One page with every component: the system's tokens, each component's device variants and its script. */
function componentsDoc(s) {
  const parts = s.components.map(c => { const e = compById(c.id); return e ? `<section><h2 class="c-title">${esc(e.name)}</h2><style>${tokenizeCss(compCss(e, c.states, c.os))}</style>${compBody(e, c.os)}${e.code.js ? '<script>{\n' + e.code.js.replace(/<\/script/gi, '<\\/script') + '\n}<\/script>' : ''}</section>` : '' }).join('\n');
  return TAX.rewriteCss(`<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>${esc(s.name)} components</title>\n<style>\n${tokensCss(s, { canonical: true })}\nbody{margin:0;padding:32px;font-family:system-ui,sans-serif;background:var(--color-surface-canvas);color:var(--color-text-primary)}section{margin-bottom:48px}.c-title{font:700 14px ui-monospace,monospace;text-transform:uppercase;color:var(--color-text-secondary, #525252)}.os-block{margin-bottom:32px}\n</style>\n</head>\n<body>\n${parts}\n${THEME_SCRIPT}</body>\n</html>\n`, tokenModel(s).cssMap);
}
function exportMenu(s, x, y) {
  ctxMenu(x, y, [
    { label: 'Everything (.zip)', act: () => gateExport([s], () => { download(slug(s.name) + '.zip', exportZip(s)); showFigma('plugin') }) },
    { label: 'Figma plugin steps', act: () => showFigma('plugin') },
    { label: 'Figma tokens (.zip)', act: () => gateExport([s], () => { download(slug(s.name) + '-figma-tokens.zip', figmaZip(s)); showFigma('tokens') }) },
    { label: 'CSS tokens (.css)', act: () => gateExport([s], () => download('tokens.css', tokensCss(s), 'text/css')) },
    { label: 'Tailwind theme (.zip)', act: () => gateExport([s], () => download(slug(s.name) + '-tailwind.zip', makeZip([{ name: 'tokens.css', data: tokensCss(s) }, { name: 'tailwind-theme.css', data: tailwindCss(s) }, { name: 'tokens.ts', data: tokensTs(s) }]))) },
    { label: 'Components (.html)', disabled: !s.components.length, why: 'Add a component first', act: () => { download(slug(s.name) + '-components.html', componentsDoc(s), 'text/html'); showFigma('html') } },
    { label: 'Summary (.md)', act: () => download(slug(s.name) + '.md', systemReadme(s), 'text/markdown') }
  ]);
}
function systemMenu(s, x, y) {
  ctxMenu(x, y, [
    { label: 'Open', act: () => { S.active = s.id; renderTree(); renderEditor() } },
    { label: 'Rename', act: () => { const b = $(`[data-open="${s.id}"]`); b ? inlineEdit(b, s.name, v => { s.name = v.trim() || s.name; saveStore(); renderTree(); renderEditor() }) : 0 } },
    { label: 'Export everything (.zip)', act: () => gateExport([s], () => { download(slug(s.name) + '.zip', exportZip(s)); showFigma('plugin') }) },
    { label: 'Export Figma tokens (.zip)', act: () => gateExport([s], () => { download(slug(s.name) + '-figma-tokens.zip', figmaZip(s)); showFigma('tokens') }) },
    '-', { label: 'Delete', danger: true, act: () => deleteSystems([s.id]) }
  ]);
}
function renderTree() {
  const folderOf = f => S.systems.filter(s => s.folder === f);
  $('#sside').innerHTML = `<p class="wordmark"><img src="mambo.png" alt="" decoding="async">Mambo Database</p>
  <div class="row" style="margin-top:0"><button class="btn solid sm" id="newsys">+ New system</button><button class="btn sm" id="newfolder">+ New folder</button></div>
  ${S.systems.length ? '<p class="note" style="margin:0 0 6px">Double-click to rename, right-click for more, drag to move.</p>' : '<p class="empty">No systems yet. Create one to get started.</p>'}
  ${S.folders.map(f => { const items = folderOf(f), open = !S.collapsed.has(f); return `<div class="folder" data-folder="${esc(f)}"><div class="folder-h" ${f !== 'Unsorted' ? 'draggable="true"' : ''} data-fh="${esc(f)}"><input type="checkbox" aria-label="Select all in ${esc(f)}" data-folder-all="${esc(f)}" ${items.length && items.every(s => S.checked.has(s.id)) ? 'checked' : ''} ${items.length ? '' : 'disabled'}>
   <button class="fold" data-fold="${esc(f)}" aria-expanded="${open}"><span class="foldc ${open ? '' : 'closed'}">${CHEV}</span><span class="fname">${esc(f)}</span> <span class="n">(${items.length})</span></button></div>
   ${open ? items.map(s => `<div class="sysrow" draggable="true" data-sid="${s.id}" ${S.active === s.id ? 'aria-current="true"' : ''}><input type="checkbox" aria-label="Select ${esc(s.name)}" data-check="${s.id}" ${S.checked.has(s.id) ? 'checked' : ''}><button data-open="${s.id}">${esc(s.name)}</button></div>`).join('') || '<p class="empty dropnote">Empty. Drop a system here.</p>' : ''}</div>` }).join('')}
  ${S.checked.size ? `<div class="bulk" role="group" aria-label="Actions for ${S.checked.size} selected"><b>${S.checked.size} selected</b>
   <label class="f"><span class="f-t">Move to folder</span><select id="moveto"><option value="">Choose a folder</option>${S.folders.map(f => `<option>${esc(f)}</option>`).join('')}</select></label>
   <div class="row" style="margin:0"><button class="btn sm" id="bzip">Download .zip</button><button class="btn sm danger" id="bdel">Delete</button></div></div>` : ''}`;
  const q = s => $(s, $('#sside')), qa = s => $$(s, $('#sside'));
  upgradeSelects($('#sside'));
  q('#newsys').onclick = () => { const s = newSystem(); S.systems.push(s); S.active = s.id; saveStore(); renderTree(); renderEditor(); $('#main').focus() };
  q('#newfolder').onclick = async () => { const n = await ask({ title: 'New folder', input: { label: 'Folder name' }, confirm: 'Create' }); if (!n) return; if (S.folders.includes(n)) return toast('That folder already exists.'); S.folders.push(n); saveStore(); renderTree() };
  qa('[data-open]').forEach(b => { b.onclick = () => { if (S.active === b.dataset.open) return; S.active = b.dataset.open; saveStore(); qa('.sysrow').forEach(r => r.removeAttribute('aria-current')); b.closest('.sysrow').setAttribute('aria-current', 'true'); renderEditor() }; b.ondblclick = () => { const s = S.systems.find(x => x.id === b.dataset.open); inlineEdit(b, s.name, v => { s.name = v.trim() || s.name; saveStore(); renderTree(); renderEditor() }) } });
  qa('[data-check]').forEach(i => i.onchange = () => { i.checked ? S.checked.add(i.dataset.check) : S.checked.delete(i.dataset.check); renderTree(); renderEditor() });
  qa('[data-folder-all]').forEach(i => i.onchange = () => { folderOf(i.dataset.folderAll).forEach(s => i.checked ? S.checked.add(s.id) : S.checked.delete(s.id)); renderTree(); renderEditor() });
  qa('[data-fold]').forEach(b => { const f = b.dataset.fold; let t = 0; b.onclick = () => { clearTimeout(t); t = setTimeout(() => { S.collapsed.has(f) ? S.collapsed.delete(f) : S.collapsed.add(f); renderTree() }, 230) }; if (f !== 'Unsorted') b.ondblclick = () => { clearTimeout(t); S.collapsed.delete(f); inlineEdit(b, f, v => commitFolderName(f, v)) } });
  /* right-click */
  qa('.sysrow').forEach(r => r.oncontextmenu = e => { e.preventDefault(); const s = S.systems.find(x => x.id === r.dataset.sid); if (S.checked.size > 1 && S.checked.has(s.id)) ctxMenu(e.clientX, e.clientY, [{ label: `Delete ${S.checked.size} selected`, danger: true, act: () => deleteSystems([...S.checked]) }]); else systemMenu(s, e.clientX, e.clientY) });
  qa('.folder-h').forEach(h => h.oncontextmenu = e => { e.preventDefault(); const f = h.dataset.fh; const items = [{ label: 'New system here', act: () => { const s = newSystem({ folder: f }); S.systems.push(s); S.active = s.id; saveStore(); renderTree(); renderEditor() } }]; if (f !== 'Unsorted') items.push({ label: 'Rename', act: () => { const b = $(`[data-fold="${CSS.escape(f)}"]`, $('#sside')); b && inlineEdit(b, f, v => commitFolderName(f, v)) } }, '-', { label: 'Delete folder', danger: true, act: () => deleteFolder(f) }); ctxMenu(e.clientX, e.clientY, items) });
  /* drag and drop */
  qa('.sysrow').forEach(r => { r.ondragstart = e => { const id = r.dataset.sid; dragging.type = 'sys'; dragging.ids = S.checked.has(id) ? [...S.checked] : [id]; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', id); r.classList.add('dragging') }; r.ondragend = () => { dragging.type = null; qa('.over,.dragging').forEach(x => x.classList.remove('over', 'dragging')) };
    r.ondragover = e => { if (dragging.type === 'sys') { e.preventDefault(); r.classList.add('over-row') } }; r.ondragleave = () => r.classList.remove('over-row');
    r.ondrop = e => { if (dragging.type !== 'sys') return; e.preventDefault(); e.stopPropagation(); const t = S.systems.find(x => x.id === r.dataset.sid); if (!dragging.ids.includes(t.id)) moveSystems(dragging.ids, t.folder, t.id) } });
  qa('.folder-h[draggable]').forEach(h => { h.ondragstart = e => { dragging.type = 'folder'; dragging.ids = [h.dataset.fh]; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', h.dataset.fh) }; h.ondragend = () => { dragging.type = null } });
  qa('.folder').forEach(fd => { const f = fd.dataset.folder;
    fd.ondragover = e => { if (dragging.type === 'sys' || (dragging.type === 'folder' && dragging.ids[0] !== f && f !== 'Unsorted')) { e.preventDefault(); fd.classList.add('over') } }; fd.ondragleave = e => { if (!fd.contains(e.relatedTarget)) fd.classList.remove('over') };
    fd.ondrop = e => { e.preventDefault(); fd.classList.remove('over'); if (dragging.type === 'sys') moveSystems(dragging.ids, f); else if (dragging.type === 'folder') { const a = dragging.ids[0]; S.folders = S.folders.filter(x => x !== a); S.folders.splice(S.folders.indexOf(f), 0, a); saveStore(); renderTree() } } });
  const mv = q('#moveto'); if (mv) mv.onchange = () => { if (!mv.value) return; moveSystems([...S.checked], mv.value); toast('Moved'); renderEditor() };
  const bz = q('#bzip'); if (bz) { bz.onclick = () => { const L = S.systems.filter(s => S.checked.has(s.id)); gateExport(L, () => { download('design-systems.zip', exportManyZip(L)); showFigma('plugin') }) }; q('#bdel').onclick = () => deleteSystems([...S.checked]) }
}

/* ---- editor pieces ---- */
let curSys = null;
const isHid = k => !!(curSys && (curSys.hidden || []).includes(k));
const advice = (ok, label, text, fix, key) => {
  if (key && isHid(key)) return `<div class="advice hid"><span class="txt empty">Hidden: ${esc(label)}</span><button type="button" class="lnk" data-unhide="${esc(key)}">Unhide</button></div>`;
  return `<div class="advice ${ok ? '' : 'warn'}" role="note"><b aria-hidden="true">${ok ? '✓' : '✕'}</b><span class="sr">${ok ? 'Good: ' : 'Needs attention: '}</span><span class="txt"><strong>${esc(label)}.</strong> ${esc(text)}</span>${fix ? `<button class="fixbtn" data-fix="${esc(fix.k)}" ${fix.d ? `data-d="${esc(fix.d)}"` : ''} aria-label="Fix: ${esc(fix.l)}" data-tiptext="${esc(fix.l)}">${WRENCH}</button>` : ''}${key ? `<button type="button" class="lnk" data-hide="${esc(key)}" aria-label="Hide this note: ${esc(label)}">Hide</button>` : ''}</div>`;
};
function rangeAdvice(label, n, L, hint, roles, addRole, key) {
  const rec = L.rec || L.max, ok = n >= L.min && n <= rec;
  const text = n < L.min ? `Add at least ${L.min}. ${hint}` : n > L.max ? `Over the maximum of ${L.max}. Remove or merge some.` : n > rec ? `Above the recommended ${rec} (maximum ${L.max}).` : `${L.min} to ${rec} is the healthy range. ${hint}`;
  return advice(ok, `${n} ${label.toLowerCase()}`, text, n < L.min && addRole ? { k: 'addrole', l: 'Add a ' + addRole + ' color', d: addRole } : null, key);
}
let SYS_MODE = 'light', PAIRS = [], READY = null;
/* Role-aware checks for one color, for the mode being edited. Text needs 4.5:1 and UI parts 3:1. */
function contrastBlock(c, s) {
  const list = PAIRS.filter(p => p.mode === SYS_MODE && (p.fgRole === c.role || p.bgRole === c.role));
  if (!list.length) return '<p class="note">No role-based checks for this color. The tokens do not use it as text or place it on a surface.</p>';
  return list.map(p => {
    const bd = (l, ok) => `<span class="bd ${ok ? '' : 'no'}">${l} ${ok ? 'Pass' : 'Fail'}</span>`, t = fixTarget(s, p); let fix = '';
    if (!p.ok && t) { const f = fixFg(p.fg, p.bg, p.need), d = { n: t.name, from: p.fg, to: f, r0: fmtRatio(p.r), r1: fmtRatio(ratio(f, p.bg)), bg: p.bg, bgn: pairName(p.bk) }; fix = `<button class="fixbtn" data-fixpair="${t.id}" data-mode="${p.mode}" data-hex="${f}" aria-label="Fix: change ${esc(t.name)} (${p.mode}) to ${f}" data-tipfix="${esc(JSON.stringify(d))}">${WRENCH}</button>` }
    return `<div class="cr"><div class="aa" style="background:${p.bg};color:${p.fg}" aria-hidden="true">Aa</div><div class="meta"><b>${esc(pairName(p.fk))}</b> on ${esc(pairName(p.bk))} ${esc(p.fg)} on ${esc(p.bg)} · <b>${fmtRatio(p.r)}:1</b> (needs ${p.need}:1)
     <div class="badges">${p.kind === 'text' ? bd('AA 4.5:1', p.ok) + bd('AAA 7:1', p.aaa) : bd('UI 3:1', p.ok)}${fix}</div>
     <div class="note"><a class="lnk" href="${webaimUrl(p.fg, p.bg)}" target="_blank" rel="noopener">Check on WebAIM<span class="sr"> (opens in a new tab): ${esc(pairName(p.fk))} on ${esc(pairName(p.bk))}</span></a></div></div></div>`
  }).join('');
}
const modeSeg = () => `<div class="seg" role="radiogroup" aria-label="Mode to check and preview">${[['light', 'Light'], ['dark', 'Dark']].map(([k, l]) => `<button type="button" role="radio" aria-checked="${SYS_MODE === k}" data-sysmode="${k}">${l}</button>`).join('')}</div>`;
/* Required component icons: a warning with a jump to the Icons section, and the icon set picker. */
let IC_SET = '';
const iconSetCounts = () => { const n = {}; DATA.forEach(e => { if (e.type === 'icon') n[e.setId] = (n[e.setId] || 0) + 1 }); return n };
function iconWarn(s) {
  const miss = SYSREG.missing(s); if (!miss.length) return '';
  return `<div class="advice warn icwarn" role="note"><b aria-hidden="true">!</b><span class="sr">Needs attention: </span><span class="txt"><strong>Missing required icons.</strong> ${esc(SYSREG.missingText(miss))}</span><button type="button" class="btn sm" data-rjump="#ic-set">Pick icons</button></div>`;
}
function iconBar() {
  const n = iconSetCounts(), sets = ICON_SETS.filter(x => n[x.id]); if (!IC_SET || !sets.some(x => x.id === IC_SET)) IC_SET = sets.length ? sets[0].id : '';
  return `<div class="icbar"><label class="f"><span class="f-t">Icon set</span><select id="ic-set">${sets.map(x => `<option value="${esc(x.id)}" ${x.id === IC_SET ? 'selected' : ''}>${esc(x.name)} (${n[x.id]} icons)</option>`).join('')}</select></label><button type="button" class="btn solid" id="ic-add">Add</button></div><p class="note" id="ic-msg" role="status" aria-live="polite"></p>`;
}
const RLAB = { pass: 'Pass', warn: 'Warn', fail: 'Fail' };
function readyPanel(r) {
  return `<div class="panel ready st-${r.status}" id="p-ready" role="region" aria-labelledby="ready-h"><div class="h2row"><h2 id="ready-h">Export readiness</h2><span class="rstat st-${r.status}">${RLAB[r.status]}</span></div><p class="note" style="margin-top:0">${r.fail} fail, ${r.warn} warn, ${r.pass} pass. Checked before every export.</p><ul class="rlist">${r.checks.map(c => `<li class="rc st-${c.status}"><div class="rc-h"><span class="rstat st-${c.status}">${RLAB[c.status]}</span><b>${esc(c.label)}</b><span class="note">${esc(c.summary)}</span></div>${c.lines.length ? `<ul class="rl">${c.lines.map(l => `<li>${esc(l.text)}${l.jump ? ` <button type="button" class="btn sm" data-rjump="${esc(l.jump)}" aria-label="Pick icons for ${esc(l.text)}">Pick icons</button>` : ''}${l.fix ? ` <button type="button" class="btn sm" data-readyfix="${l.fix.id}" data-mode="${l.fix.mode}" data-need="${l.fix.need}" data-fg="${l.fix.fg}" data-bg="${l.fix.bg}" aria-label="Fix: ${esc(l.text)}">Fix</button>` : ''}</li>`).join('')}</ul>` : ''}</li>`).join('')}</ul></div>`;
}
/* The tokens.css variables, limited to a preview box so they never touch the rest of the page. */
const pvScope = css => css.split('\n@media')[0].replace(':root, [data-theme="light"] {', '.sysprev[data-pv="light"] {').replace('[data-theme="dark"] {', '.sysprev[data-pv="dark"] {').replace(':root {', '.sysprev {');
const PV_HTML = `<div class="pv-grid"><section aria-label="Buttons"><h3 class="pv-h">Buttons</h3><div class="pv-row"><button type="button" class="pv-btn p">Primary</button><button type="button" class="pv-btn p hov">Hover</button><button type="button" class="pv-btn p foc">Focus</button><button type="button" class="pv-btn p" disabled>Disabled</button><button type="button" class="pv-btn s">Secondary</button><button type="button" class="pv-btn d">Delete</button></div></section>
<section aria-label="Input"><h3 class="pv-h">Input</h3><label class="pv-l">Email<input class="pv-in" type="text" value="name@example.com"></label><label class="pv-l">Email with error<input class="pv-in err" type="text" value="name@" aria-invalid="true" aria-describedby="pv-err"></label><p class="pv-err" id="pv-err">Enter a full email address.</p></section>
<section aria-label="Card"><h3 class="pv-h">Card</h3><div class="pv-card"><b>Card title</b><p>Body text on the surface color, with a <a href="#" class="pv-a" tabindex="-1">link</a>.</p><button type="button" class="pv-btn g">Ghost action</button></div></section>
<section aria-label="Badges and focus ring"><h3 class="pv-h">Badge and focus ring</h3><div class="pv-row"><span class="pv-badge">Neutral</span><span class="pv-al ok">Success</span><span class="pv-al wa">Warning</span><span class="pv-al da">Danger</span><span class="pv-al in">Info</span></div><div class="pv-row"><span class="pv-ring">Focus ring</span></div></section></div>`;
const INSP = { tab: 'figma', file: {} };
const INSP_TABS = [['figma', 'Figma DTCG JSON', 'figma/'], ['code', 'Code (CSS, Tailwind, TypeScript)', 'code/'], ['ai', 'AI Handoff Pack', 'ai/']];
function inspBody(s) {
  const files = previewFiles(s), pre = INSP_TABS.find(x => x[0] === INSP.tab)[2], list = files.filter(x => x.name.startsWith(pre));
  const cur = list.find(x => x.name === INSP.file[INSP.tab]) || list[0]; INSP.file[INSP.tab] = cur.name;
  const big = cur.data.length > 150000;
  return { cur, html: `<div class="insp-files" role="group" aria-label="Files">${list.map(x => `<button type="button" class="chip" data-inspfile="${esc(x.name)}" aria-pressed="${x === cur}">${esc(x.name.slice(pre.length))}</button>`).join('')}</div><pre class="insp-pre" tabindex="0" aria-label="${esc(cur.name)}">${esc(big ? cur.data.slice(0, 150000) : cur.data)}</pre>${big ? '<p class="note">Preview is cut at 150,000 characters. Copy and the zip include the whole file.</p>' : ''}` };
}
/* Motion section of the Design Systems tab. All values come from MOTION_LIB. */
const moCurve = b => { const w = 120, h = 120, x = v => 10 + v * (w - 20), y = v => h - 10 - v * (h - 20); return `<svg class="mo-curve" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="Easing curve cubic-bezier ${b.join(', ')}"><path d="M${x(0)} ${y(0)}L${x(1)} ${y(1)}" class="mo-diag"/><path class="mo-bez" d="M${x(0)} ${y(0)} C${x(b[0])} ${y(b[1])} ${x(b[2])} ${y(b[3])} ${x(1)} ${y(1)}"/><circle cx="${x(b[0])}" cy="${y(b[1])}" r="3" class="mo-hnd"/><circle cx="${x(b[2])}" cy="${y(b[3])}" r="3" class="mo-hnd"/></svg>` };
function motionPanel(s) {
  const t = MOTION_LIB.resolve(s.motion), K = MOTION_LIB.KEYS, E = MOTION_LIB.EASINGS, issues = MOTION_LIB.audit(t);
  const sel = (id, opts, v, label) => `<select id="${id}" aria-label="${esc(label)}">${opts.map(o => `<option value="${o}" ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  return `<h2>8. Motion</h2><p class="note" style="margin-top:0">How things move. Pick a feel, then tune the durations and curves. Everything here is exported as --motion-* CSS variables, DTCG 2025.10 tokens and Figma Smart Animate values. Reduced motion is always included.</p>
  <div class="scope" role="group" aria-label="Motion feel">${Object.entries(MOTION_LIB.FEELS).map(([k, f]) => `<button type="button" class="chip" data-mofeel="${k}" aria-pressed="${t.feel === k}">${esc(f.label)}</button>`).join('')}</div>
  <p class="note">${esc(MOTION_LIB.FEELS[t.feel].note)} Choosing a feel resets your edits.</p>
  <h3 class="mo-h">Durations (milliseconds)</h3><div class="grid2">${K.map(k => `<label class="f"><span class="f-t">${k}</span><input type="number" min="0" max="1000" step="10" data-modur="${k}" value="${t.durations[k]}"></label>`).join('')}</div>
  <h3 class="mo-h">Easing curves</h3><div class="mo-ease">${Object.keys(E).map(k => `<div class="mo-erow" data-moease="${k}">${moCurve(t.easings[k])}<div><b>${esc(E[k].label)}</b><span class="note" style="display:block">${esc(E[k].use)}</span><div class="mo-bz">${[0, 1, 2, 3].map(i => `<input type="number" step="0.01" ${i % 2 ? '' : 'min="0" max="1"'} data-mobz="${i}" value="${t.easings[k][i]}" aria-label="${esc(E[k].label)} ${['x1', 'y1', 'x2', 'y2'][i]}">`).join('')}</div><code class="note">--motion-easing-${k}</code></div></div>`).join('')}</div>
  <p class="note">The x values must stay between 0 and 1. The y values may go beyond 1 for an overshoot.</p>
  <h3 class="mo-h">Roles</h3><div class="mo-roles">${MOTION_LIB.ROLES.map(r => `<div class="mo-role"><b>${r}</b><label class="f"><span class="f-t">Duration</span>${sel('mr-d-' + r, K, t.roles[r].duration, r + ' duration')}</label><label class="f"><span class="f-t">Easing</span>${sel('mr-e-' + r, Object.keys(E), t.roles[r].easing, r + ' easing')}</label><span class="note">${t.durations[t.roles[r].duration]}ms, limit ${MOTION_LIB.LIMITS[r]}ms</span></div>`).join('')}</div>
  <h3 class="mo-h">Reduced motion</h3><p class="note">People who turn on reduce motion get an opacity change or an instant change, in ${t.reduced.durationMs}ms or less. Preview both:</p>
  <div class="mo-rprev"><div class="mo-rbox" id="mo-rbox" aria-hidden="true"></div><button type="button" class="btn sm" id="mo-rplay">Play</button><label class="chk"><input type="checkbox" id="mo-rtoggle"><span>Show reduced motion</span></label></div>
  ${advice(!issues.length, issues.length ? 'Motion needs attention' : 'Motion is within limits', issues.length ? issues.join(' ') : `Micro-interactions stay within ${MOTION_LIB.LIMITS.interactive}ms and overlays within ${MOTION_LIB.LIMITS.overlay}ms. A reduced-motion fallback is exported.`)}`;
}
function inspPanel(s) {
  const b = inspBody(s);
  return `<h2>10. Export preview</h2><p class="note" style="margin-top:0">What goes in the zip. Copy any file or download everything.</p><div class="insp-tabs" role="tablist" aria-label="Export preview">${INSP_TABS.map(([k, l]) => `<button type="button" role="tab" id="itab-${k}" aria-selected="${INSP.tab === k}" aria-controls="ipanel" tabindex="${INSP.tab === k ? 0 : -1}" data-insptab="${k}">${l}</button>`).join('')}</div><div id="ipanel" role="tabpanel" aria-labelledby="itab-${INSP.tab}">${b.html}</div><div class="row"><button type="button" class="btn sm" id="insp-copy">Copy this file</button><button type="button" class="btn solid sm" id="insp-zip">Download .zip</button></div>`;
}
/* Ask before exporting a system that fails a readiness check. */
async function gateExport(list, go) {
  const bad = list.map(s => [s, readiness(s)]).filter(([, r]) => r.fail);
  if (bad.length && !await ask({ title: 'Export with failing checks?', body: bad.map(([s, r]) => `${s.name}: ${r.fail} failing ${r.fail === 1 ? 'check' : 'checks'}`).join('. ') + '. See Export readiness in the editor. You can export anyway.', confirm: 'Export anyway' })) return;
  go();
}
function checklist(s) {
  const has = r => s.colors.some(c => c.role === r), fam = s.fonts.filter(f => f.family.trim());
  const items = [[s.name.trim() && s.name !== 'Untitled system', 'Name your system', '#f-name'], [s.platforms.length > 0, 'Choose what it is for', '[data-plat]'], [has('Primary'), 'A Primary color', '#addcolor'], [has('Background') && has('Text'), 'A Background and a Text color', '#addcolor'], [has('Danger') && has('Success'), 'Success and Danger colors for feedback', '#addcolor'], [fam.some(f => f.role === 'Display' || f.role === 'Body'), 'At least a Body typeface', '#addfont'], [s.states.includes('focus'), 'A Focus state (always required for keyboard users)', '[data-state=focus]'], [!!s.spacing, 'A spacing base unit', '#f-space'], [(s.shadows || []).length === 0 || (s.shadows || []).length >= LIMITS.shadows.min, 'Shadows: none (flat) or at least 2 levels', '#addshadow']];
  const done = items.filter(i => i[0]).length;
  return `<div class="panel"><h2>Setup checklist: ${done} of ${items.length}</h2><ul class="check">${items.map(([ok, l, t]) => `<li><b aria-hidden="true">${ok ? '✓' : '○'}</b><button type="button" class="lnk jump ${ok ? '' : 'empty'}" data-jump="${esc(t)}" aria-label="${ok ? 'Done' : 'Still needed'}: ${esc(l)}. Go to it.">${ok ? 'Done: ' : 'Still needed: '}${esc(l)}</button></li>`).join('')}</ul><p class="note" style="margin:8px 0 0">Select an item to jump to it.</p></div>`;
}
function jump(sel) {
  const el = $(sel, $('#main')); if (!el) return; let t = el; if (el.tagName === 'SELECT') { const b = el.closest('.f') && $('.dd-btn', el.closest('.f')); if (b) t = b }
  t.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); t.focus({ preventScroll: true });
  const pn = t.closest('.panel'); if (pn) { pn.classList.add('flash'); setTimeout(() => pn.classList.remove('flash'), 1600) }
}
/* components that most products need, in the order we suggest them */
const ESSENTIALS = ['button', 'text-input', 'checkbox', 'radio', 'toggle-switch', 'select', 'link', 'card', 'modal-dialog', 'tabs', 'toast', 'inline-alert', 'badge', 'top-navigation-bar'];
const PLAT_ESSENTIALS = { ios: ['ios-navigation-bar', 'bottom-tab-bar', 'ios-action-sheet', 'ios-swipe-actions', 'pull-to-refresh'], android: ['android-top-app-bar', 'android-navigation-bar', 'android-snackbar', 'floating-action-button', 'pull-to-refresh'], 'mobile-web': ['bottom-sheet', 'bottom-tab-bar'], tablet: ['navigation-rail', 'sidebar-navigation'], 'desktop-web': ['sidebar-navigation', 'table', 'menu'], 'desktop-app': ['sidebar-navigation', 'toolbar', 'menu'] };
const compOsDefault = (e, s) => ['ios', 'android'].filter(o => s.platforms.includes(o) && e.os && e.os[o]);
function suggestComponents(s) {
  const have = new Set(s.components.map(c => c.id)), seen = new Set(), ids = [];
  [...ESSENTIALS, ...s.platforms.flatMap(p => PLAT_ESSENTIALS[p] || [])].forEach(id => { if (seen.has(id)) return; seen.add(id); const e = compById(id); if (!e || have.has(id)) return; if (s.platforms.length && !(e.platforms || []).some(x => s.platforms.includes(x))) return; ids.push(id) });
  if (!ids.length) return s.components.length ? '' : '';
  return `<div class="dbhead" style="margin:18px 0 4px"><h3 style="margin:0">Suggested components</h3><button type="button" class="btn sm" id="addallcomp">Add all ${ids.length}</button></div><p class="note" style="margin:0 0 8px">The usual building blocks for ${s.platforms.length ? esc(s.platforms.map(p => PLAT[p]).join(', ')) : 'any product'}. Add the ones you need.</p>
  <div class="sugg">${ids.slice(0, 12).map(id => { const e = compById(id); return `<div class="sugg-card"><button type="button" class="name-btn" data-viewsug="${esc(id)}" aria-label="View ${esc(e.name)}">${esc(e.name)}</button><span class="note">${esc(e.summary)}</span><div class="row" style="margin:6px 0 0"><button type="button" class="btn sm" data-sugcomp="${esc(id)}" aria-label="Add ${esc(e.name)}">Add</button><button type="button" class="btn sm" data-viewsug="${esc(id)}" aria-label="View ${esc(e.name)}">View</button></div></div>` }).join('')}</div>${ids.length > 12 ? `<p class="note">${ids.length - 12} more suggested. Add all to include them.</p>` : ''}`;
}
function viewComponent(c) {
  const e = compById(c.id); if (!e) return;
  const api = openDialog(`<div class="mdl-f"><h2 id="mdl-t">${esc(e.name)}</h2><p>${esc(e.summary)}</p><p class="note">The states you ticked${(c.os || []).length ? ', with the ' + c.os.map(o => OS_LABEL[o]).join(' and ') + ' variant' + (c.os.length > 1 ? 's' : '') : ''}, side by side.</p><div id="vf" class="frames"></div><div class="row" style="justify-content:flex-end"><a class="btn sm" href="#/entry/${esc(e.id)}">Open in Browse</a><button type="button" class="btn solid sm" id="vclose">Close</button></div></div>`, 'wide');
  renderFrames($('#vf', api.el), e, c.states, [''].concat(c.os || [])); $('#vclose', api.el).onclick = () => api.close(null); $('a', api.el).onclick = () => api.close(null);
}
function suggestColors(s) {
  const sets = DATA.filter(e => e.type === 'color' && industryMatch(e));
  return `<div class="dbhead" style="margin:18px 0 4px"><h3 style="margin:0">Suggested for ${sysInds(s).includes('all') ? 'any industry' : esc(indSummary(s))}</h3><button class="viewall" data-viewall="color">View all <span aria-hidden="true">→</span></button></div>
  <div class="sugg">${sets.slice(0, 4).map(e => { const keys = Object.keys(e.roles); return `<div class="sugg-card"><button type="button" class="name-btn" data-viewsug="${esc(e.id)}" aria-label="View ${esc(e.name)}">${esc(e.name)}</button><span class="note">${esc(e.mood || '')}</span><div class="swatchrow">${['primary', 'accent', 'ink', 'surface'].filter(k => e.roles[k]).map(k => `<button class="chip nob" data-addcolor="${esc(e.roles[k])}" data-src="${esc(e.name)}" data-role="${SET_ROLE[k] || 'Other'}" aria-label="Add ${esc(e.name)} ${k} ${esc(e.roles[k])}"><i style="background:${esc(e.roles[k])}"></i></button>`).join('')}</div><button class="btn sm" data-addset="${esc(e.id)}" ${Object.entries(e.roles).every(([k, v]) => s.colors.some(c => c.hex === v && c.source === e.name)) ? 'disabled' : ''}>Add whole set</button> <button type="button" class="btn sm" data-viewsug="${esc(e.id)}" aria-label="View ${esc(e.name)}">View</button></div>` }).join('') || '<p class="empty">No suggestions for this industry yet.</p>'}</div>`;
}
function suggestFonts(s) {
  const pairs = []; DATA.filter(e => e.type === 'typeface' && industryMatch(e)).forEach(e => e.pairings.filter(p => p.role === 'body').forEach(p => pairs.push({ d: e, b: DATA.find(x => x.id === p.id), p })));
  const picks = pairs.sort((x, y) => x.d.name.localeCompare(y.d.name)).filter((x, i, a) => a.findIndex(z => z.d.id === x.d.id) === i).slice(0, 4);
  return `<div class="dbhead" style="margin:18px 0 4px"><h3 style="margin:0">Suggested pairings</h3><button class="viewall" data-viewall="typeface">View all <span aria-hidden="true">→</span></button></div><div class="sugg">${picks.map(x => `<div class="sugg-card"><b><button type="button" class="name-btn" data-viewsug="${esc(x.d.id)}" aria-label="View ${esc(x.d.name)}">${esc(x.d.name)}</button> + <button type="button" class="name-btn" data-viewsug="${esc(x.p.id)}" aria-label="View ${esc(x.p.family)}">${esc(x.p.family)}</button></b><span class="note">Header / display + body. ${esc(x.p.why)}</span><div class="row" style="margin:8px 0 0"><button class="btn sm" data-usepair="${esc(x.d.id)}|${esc(x.p.id)}">Use this pairing</button><button type="button" class="btn sm" data-viewsug="${esc(x.d.id)}" aria-label="View ${esc(x.d.name)}">View</button></div></div>`).join('') || '<p class="empty">No pairings for this industry yet.</p>'}</div>`;
}
const sortColors = s => { const idx = r => { const i = ROLES.indexOf(r); return i < 0 ? 999 : i }; s.colors = s.colors.map((c, i) => [c, i]).sort((a, b) => idx(a[0].role) - idx(b[0].role) || a[1] - b[1]).map(x => x[0]) };
const GRIP = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>';
function revealColor(id) { const el = document.getElementById('cc-' + id); if (!el) return; const r = el.getBoundingClientRect(); if (r.top < 90 || r.bottom > innerHeight - 10) el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1300) }
const cvdBox = s => { const bg = (s.colors.find(c => c.role === 'Background') || {}).hex; return cvdNotice(s.colors.filter(c => !['Overlay', 'Disabled'].includes(c.role)), '', { fix: true, bg }) };
function colorCard(c, s) {
  const same = s.colors.filter(o => o.role === c.role && (o.source || '') === (c.source || '')), pos = same.indexOf(c);
  return `<div class="colorcard" data-grp="${esc(c.source || '')}" data-cid="${c.id}" id="cc-${c.id}"><div class="colortop"><div class="mv"><button type="button" class="grip" data-grip="${c.id}" aria-label="Drag ${esc(c.name)} to reorder" data-tiptext="Drag to reorder. Dropping on another role changes the role.">${GRIP}</button><button type="button" data-mv="-1" data-id="${c.id}" aria-label="Move ${esc(c.name)} up" ${pos <= 0 ? 'disabled' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 15 12 9 18 15"/></svg></button><button type="button" data-mv="1" data-id="${c.id}" aria-label="Move ${esc(c.name)} down" ${pos >= same.length - 1 ? 'disabled' : ''}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></button></div><span class="pick"><input type="color" value="${normHex(c.hex) || '#000000'}" data-cf="picker" aria-label="Pick color for ${esc(c.name)}"></span>
   <label class="f"><span class="f-t">Name</span><input type="text" data-cf="name" value="${esc(c.name)}"></label><label class="f"><span class="f-t">Light ${colorFmt}</span><input type="text" data-cf="hex" value="${esc(fmtColor(c.hex))}" aria-label="${esc(c.name)} color value in ${colorFmt}" autocomplete="off" spellcheck="false"></label>
   <label class="f"><span class="f-t">Role</span><select data-cf="role">${Object.entries(ROLE_GROUPS).map(([g, rs]) => `<optgroup label="${g}">${rs.map(r => `<option ${c.role === r ? 'selected' : ''}>${r}</option>`).join('')}</optgroup>`).join('')}</select></label><button class="btn sm" data-rmcolor="${c.id}">Remove</button></div>
   <div class="darkrow"><span class="pick"><input type="color" value="${normHex(c.dark) || '#000000'}" data-cf="dpicker" aria-label="Dark value for ${esc(c.name)}"></span><label class="f"><span class="f-t">Dark ${colorFmt}</span><input type="text" data-cf="dhex" value="${esc(fmtColor(c.dark))}" aria-label="${esc(c.name)} dark value in ${colorFmt}" autocomplete="off" spellcheck="false"></label><span class="tag" data-dstate>${c.darkAuto === false ? 'Manual' : 'Auto'}</span><button type="button" class="btn sm" data-dreset="${c.id}" ${c.darkAuto === false ? '' : 'disabled'}>Reset to auto</button></div>
   <div class="contrast-box" data-cb="${c.id}">${contrastBlock(c, s)}</div></div>`;
}
function colorGroups(s) {
  const srcs = [...new Set(s.colors.filter(c => c.source).map(c => c.source))], mine = s.colors.filter(c => !c.source);
  const groups = []; if (mine.length || !srcs.length) groups.push({ title: 'Your colors', items: mine }); srcs.forEach(src => groups.push({ title: 'From ' + src, src, items: s.colors.filter(c => c.source === src) }));
  return groups.map(g => `<section class="cgroup"><div class="cg-h"><h3>${esc(g.title)} <span class="tag">${g.items.length}</span></h3>${g.src ? `<button class="btn sm" data-rmsource="${esc(g.src)}">Remove set</button>` : ''}</div>${g.items.map(c => colorCard(c, s)).join('') || '<p class="empty">No colors yet. Add one below.</p>'}</section>`).join('');
}
/* font picker (searchable listbox) */
function loadFontCss(fam) { const g = FONTMAP.get(fam); if (!g || document.getElementById('gf-' + slug(fam))) return; const w = [400, 700].filter(x => g[2].includes(x)); const l = document.createElement('link'); l.id = 'gf-' + slug(fam); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=' + encodeURIComponent(fam).replace(/%20/g, '+') + ':wght@' + (w.length ? w : [g[2][0]]).join(';') + '&display=swap'; document.head.appendChild(l) }
function fontPicker(f) {
  const inF = FONTMAP.has(f.family), known = inF || NON_FIGMA.some(n => n[0] === f.family);
  return `<div class="fp" data-fp="${f.id}"><button type="button" class="dd-btn fp-btn" aria-haspopup="listbox" aria-expanded="false" aria-label="Typeface: ${esc(f.family || 'none chosen')}"><span class="dd-val">${esc(f.family || 'Choose a typeface')}</span>${CHEV}</button>
   ${f.family && !inF ? `<a class="dlbtn" href="${esc((NON_FIGMA.find(n => n[0] === f.family) || [])[1] || findLink(f.family))}" target="_blank" rel="noopener" data-tiptext="${esc(NOT_IN_FIGMA)}" data-figmafont aria-label="Download ${esc(f.family)}. Not built into Figma.">${DL}</a>` : ''}
   <div class="dd-list fp-list" hidden><input type="search" class="fp-search" placeholder="Search ${FONTS.length.toLocaleString()} fonts" aria-label="Search typefaces"><div class="fp-cats" role="group" aria-label="Category">${['all', 'sans-serif', 'serif', 'display', 'handwriting', 'monospace'].map(c => `<button type="button" class="chip" data-fcat="${c}" aria-pressed="${c === 'all'}">${c === 'all' ? 'All' : c}</button>`).join('')}</div><div class="fp-opts" role="listbox" aria-label="Typefaces"></div></div></div>`;
}
function wireFontPicker(root, s, onPick) {
  $$('.fp', root).forEach(fp => {
    const f = s.fonts.find(x => x.id === fp.dataset.fp), btn = $('.fp-btn', fp), list = $('.fp-list', fp), search = $('.fp-search', fp), opts = $('.fp-opts', fp); let cat = 'all';
    const close = focus => { list.hidden = true; btn.setAttribute('aria-expanded', 'false'); fp.classList.remove('open'); if (ddOpen && ddOpen.wrap === fp) ddOpen = null; if (focus) btn.focus() };
    const draw = () => {
      const q = search.value.trim().toLowerCase();
      const g = FONTS.filter(x => (cat === 'all' || x[1] === cat) && (!q || x[0].toLowerCase().includes(q)));
      const n = NON_FIGMA.filter(x => cat === 'all' && (!q || x[0].toLowerCase().includes(q)));
      const row = (name, extra = '') => `<div class="dd-opt" role="option" tabindex="-1" data-fam="${esc(name)}" aria-selected="${f.family === name}"><span>${esc(name)}</span>${extra}</div>`;
      opts.innerHTML = `<div class="dd-grp" role="presentation">Built into Figma (Google Fonts) · ${g.length}</div>` + g.slice(0, 80).map(x => row(x[0], `<span class="tag">${esc(x[1])}</span>${f.family === x[0] ? CHECK : ''}`)).join('') + (g.length > 80 ? `<div class="dd-more">Showing 80 of ${g.length}. Keep typing to narrow it down.</div>` : '') +
        (n.length ? `<div class="dd-grp" role="presentation">Not built into Figma</div>` + n.map(x => row(x[0], `<a class="dlbtn" href="${esc(x[1] || findLink(x[0]))}" target="_blank" rel="noopener" data-tiptext="${esc(NOT_IN_FIGMA)}" data-figmafont aria-label="Download ${esc(x[0])}. Not built into Figma.">${DL}</a>`)).join('') : '') +
        (q && !g.length && !n.length ? row(search.value.trim(), `<a class="dlbtn" href="${esc(findLink(search.value.trim()))}" target="_blank" rel="noopener" data-tiptext="${esc(NOT_IN_FIGMA)}" data-figmafont aria-label="Find a download for ${esc(search.value.trim())}. Not built into Figma.">${DL}</a>`).replace('<span>', '<span>Use "').replace('</span>', '"</span>') : '');
    };
    const open = () => { if (ddOpen) ddOpen.close(); list.hidden = false; btn.setAttribute('aria-expanded', 'true'); fp.classList.add('open'); ddOpen = { wrap: fp, close }; draw(); list.classList.remove('up'); const r = list.getBoundingClientRect(); if (r.bottom > innerHeight - 8 && btn.getBoundingClientRect().top > r.height + 16) list.classList.add('up'); search.focus() };
    btn.onclick = () => list.hidden ? open() : close(true);
    btn.onkeydown = e => { if (e.key === 'ArrowDown') { e.preventDefault(); open() } };
    search.oninput = draw;
    $$('[data-fcat]', fp).forEach(b => b.onclick = () => { cat = b.dataset.fcat; $$('[data-fcat]', fp).forEach(x => x.setAttribute('aria-pressed', x === b)); draw() });
    const pick = el => { onPick(f, el.dataset.fam); close(false) };
    opts.onclick = e => { if (e.target.closest('.dlbtn')) { showFigma('font'); return } const o = e.target.closest('.dd-opt'); if (o) pick(o) };
    list.onkeydown = e => {
      const os = $$('.dd-opt', opts), i = os.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); (i < 0 ? os[0] : os[Math.min(os.length - 1, i + 1)])?.focus() } else if (e.key === 'ArrowUp') { e.preventDefault(); i <= 0 ? search.focus() : os[i - 1].focus() }
      else if (e.key === 'Enter' && i >= 0) { e.preventDefault(); pick(os[i]) } else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true) } else if (e.key === 'Tab') close(false)
    };
    wrap_close: fp._close = close;
  });
}
function pickFont(s, f, fam) {
  f.family = fam; const g = FONTMAP.get(fam);
  if (g && g[2].length) { f.weights = f.weights.filter(w => g[2].includes(w)); if (!f.weights.length) f.weights = [g[2].includes(400) ? 400 : g[2][0]] }
  loadFontCss(fam); saveStore(); renderEditor();
}
const WHERE = '<p class="note" style="margin-top:6px">Guidance drawn from published design-system writing, not a single study: <a href="https://eightshapes.com/articles/color-in-design-systems/">EightShapes</a> (one to a few brand colors, a few neutrals, four feedback colors, roughly 10 to 14 base colors) and <a href="https://www.uxpin.com/studio/blog/choose-color-pallete/">UXPin</a> (1 to 2 primary, 1 accent, a neutral scale, four feedback colors, 5 to 7 base hues). Treat them as sensible limits, not rules.</p>';

/* ---------- Taxonomy: how token and code names are written ---------- */
const TAX_NOTE = 'Ask your developers if your codebase already uses a specific naming taxonomy so design tokens, Figma Dev Mode, and production code stay consistent.';
const taxInput = s => { const t = s.taxonomy || {}; return typeof t.input === 'string' && t.input ? t.input : TAX.fmt(TAX.resolve(s), TAX.REF) };
function taxTable(s) {
  const m = tokenModel(s), all = [...m.prim, ...m.sem, ...m.comp], rows = TAX.sampleRows(m.tax, all), by = l => rows.find(r => r.label === l) || rows[0];
  const sem = by('Semantic text'), comp = by('Component state');
  const line = (k, v) => `<div><span class="taxk">${k}</span> <code>${esc(v)}</code></div>`;
  const out = [...rows.map(r => [r.label, r.path, r.name]), ['CSS variable', comp.path, comp.css], ['Figma Dev Mode code syntax', sem.path, line('Web', sem.web) + line('Android', sem.android) + line('iOS', sem.ios)]];
  return `<table class="taxtable"><caption class="sr">Live preview of written token names</caption><thead><tr><th scope="col">Item</th><th scope="col">Figma variable</th><th scope="col">Written as</th></tr></thead><tbody>${out.map(([a, b, c], i) => `<tr><th scope="row">${esc(a)}</th><td><code>${esc(b)}</code></td><td>${i === 5 ? c : `<code>${esc(c)}</code>`}</td></tr>`).join('')}</tbody></table>`;
}
function taxPanel(s) {
  const t = s.taxonomy || {}, cur = t.preset || 'kebab', ns = TAX.nsOf(s), rule = id => TAX.clean(TAX.presetById(id).rule, ns);
  return `<h2>10. Taxonomy (token and code naming)</h2>
  <div class="taxnote" role="note"><b>Developer consistency.</b> ${TAX_NOTE}</div>
  <div class="taxbar"><label class="f"><span class="f-t">Common taxonomies</span><select id="tax-preset">${TAX.PRESETS.map(p => `<option value="${p.id}" ${p.id === cur ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}${cur === 'custom' ? '<option value="custom" selected>Custom (from your example)</option>' : ''}</select></label><button class="btn" id="tax-apply" type="button">Apply taxonomy</button>
   <label class="f"><span class="f-t">Namespace for prefixes</span><input type="text" id="tax-ns" value="${esc(t.ns || '')}" placeholder="${esc(ns)}" maxlength="24" autocomplete="off" spellcheck="false" aria-describedby="tax-nsh"></label></div>
  <p class="note" id="tax-nsh" style="margin-top:0">The namespace is used by the CSS Custom Property taxonomy. Leave it blank to use ${esc(ns)}, taken from your system name. <span id="tax-pex">Example: <code>${esc(TAX.fmt(rule(cur === 'custom' ? 'kebab' : cur), TAX.REF))}</code></span></p>
  <p class="f-t" id="tax-ref-l">Reference example (five levels)</p><p class="taxref" aria-labelledby="tax-ref-l"><code>${TAX.REF.join('  ')}</code></p>
  <label class="f"><span class="f-t">Write that example the way you want it named</span><input type="text" id="tax-ex" value="${esc(taxInput(s))}" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="tax-msg tax-style"></label>
  <p class="note taxmsg" id="tax-msg" role="status" aria-live="polite"></p>
  <p class="note" id="tax-style">Detected: ${esc(TAX.describe(TAX.resolve(s)))}</p>
  <div class="taxwrap" tabindex="0" role="region" aria-label="Live preview of written names" id="tax-prev">${taxTable(s)}</div>`;
}
function wireTax(s, live) {
  const m = $('#main'), ex = $('#tax-ex', m), pre = $('#tax-preset', m), msg = $('#tax-msg', m); if (!ex) return;
  const save = (o) => { s.taxonomy = Object.assign({ preset: 'kebab' }, s.taxonomy || {}, o); saveStore() };
  const paint = () => { $('#tax-prev', m).innerHTML = taxTable(s); $('#tax-style', m).textContent = 'Detected: ' + TAX.describe(TAX.resolve(s)); live() };
  const presetOf = rule => (TAX.PRESETS.find(p => JSON.stringify(TAX.clean(p.rule, TAX.nsOf(s))) === JSON.stringify(rule)) || {}).id || 'custom';
  const showPex = () => { const id = pre.value, p = TAX.presetById(id === 'custom' ? 'kebab' : id); $('#tax-pex', m).innerHTML = 'Example: <code>' + esc(TAX.fmt(TAX.clean(p.rule, TAX.nsOf(s)), TAX.REF)) + '</code>' };
  pre.onchange = showPex;
  $('#tax-apply', m).onclick = () => {
    const p = TAX.presetById(pre.value === 'custom' ? 'kebab' : pre.value), txt = TAX.fmt(TAX.clean(p.rule, TAX.nsOf(s)), TAX.REF);
    save({ preset: p.id, rule: p.rule, input: txt }); ex.value = txt; ex.removeAttribute('aria-invalid'); msg.textContent = 'Applied ' + p.label + '. Every export uses this naming now.'; paint(); toast('Taxonomy set to ' + p.label);
  };
  ex.oninput = () => {
    const r = TAX.infer(ex.value);
    if (!r.ok) { ex.setAttribute('aria-invalid', 'true'); msg.textContent = r.issues.join(' ') + ' The preview keeps the last valid pattern.'; return }
    ex.removeAttribute('aria-invalid');
    const id = presetOf(r.rule);
    save({ preset: id, rule: id === 'custom' ? r.rule : TAX.presetById(id).rule, input: ex.value.trim() });
    msg.textContent = r.exact ? 'Pattern recognized: ' + r.style + '.' : 'Pattern recognized and written as ' + r.formatted + '.';
    paint();
  };
  $('#tax-ns', m).oninput = e => {
    const v = slug(e.target.value); save({ ns: e.target.value.trim() ? v : '' }); $('#tax-ns', m).placeholder = TAX.nsOf(s);
    if ((s.taxonomy.rule || {}).prefixNs) { ex.value = TAX.fmt(TAX.resolve(s), TAX.REF); save({ input: ex.value }) }
    showPex(); paint();
  };
}
function renderEditor() {
  const main = $('#main'); const s = cur(); curSys = s; tip.hidden = true;
  if (S.checked.size > 1) { main.innerHTML = `<p class="eyebrow">Selection</p><h1>${S.checked.size} systems selected</h1><p>Use the actions at the bottom of the left panel to move, download or delete them. Click a system name to open and edit one.</p><ul class="plain">${S.systems.filter(x => S.checked.has(x.id)).map(x => `<li>${esc(x.name)} <span class="tag">${esc(x.folder)}</span></li>`).join('')}</ul>`; return }
  if (!s) { main.innerHTML = `<p class="eyebrow">Design Systems</p><h1>Build and keep your design systems</h1><p>Create a system from our template. It tells you what is needed, warns you when you add too much, and checks color contrast as you pick colors. Everything is saved in this browser only. Nothing is uploaded.</p><div class="row"><button class="btn solid" id="empty-new">+ New system</button></div>`; $('#empty-new').onclick = () => $('#newsys').click(); return }
  s.fonts.forEach(f => loadFontCss(f.family)); sortColors(s); READY = readiness(s); PAIRS = READY.pairs;
  const cntR = rs => s.colors.filter(c => rs.includes(c.role)).length;
  const mob = mobileOnly(s), brand = cntR(BRAND), neu = cntR(NEUTRAL), fb = cntR(FEEDBACK), fams = [...new Set(s.fonts.filter(f => f.role !== 'Mono' && f.family.trim()).map(f => f.family.trim().toLowerCase()))].length;
  const radii = String(s.radii).split(',').map(x => x.trim()).filter(Boolean).length;
  main.innerHTML = `<div class="dbhead"><div><p class="eyebrow">Design system</p><h1>${esc(s.name)}</h1></div><button class="btn solid" id="exp" aria-haspopup="menu">Export <span style="display:inline-flex">${CHEV}</span></button></div>
  ${checklist(s)}
  <div id="ready-box">${readyPanel(READY)}</div>
  <div class="panel" id="p-about"><h2>1. About this system</h2><div class="grid2">
   <label class="f"><span class="f-t">Name</span><input type="text" id="f-name" value="${esc(s.name)}"></label>
   <label class="f"><span class="f-t">Folder</span><select id="f-folder">${S.folders.map(f => `<option ${s.folder === f ? 'selected' : ''}>${esc(f)}</option>`).join('')}</select></label>
   <div class="f"><span class="f-t" id="f-ind-l">Industry</span><div class="dd ms" id="f-ind"><button type="button" class="dd-btn" id="f-ind-btn" aria-haspopup="true" aria-expanded="false" aria-labelledby="f-ind-l f-ind-v"><span class="dd-val" id="f-ind-v">${esc(indSummary(s))}</span>${CHEV}</button><div class="dd-list ms-list" role="group" aria-label="Industries" hidden>${INDUSTRIES.map(([k, l]) => `<label class="dd-opt ms-opt"><span class="ms-l"><input type="checkbox" data-ind="${k}" ${sysInds(s).includes(k) ? 'checked' : ''}>${esc(l)}</span></label>`).join('')}</div></div></div></div>
   <fieldset><legend class="eyebrow">What is it for?</legend><div class="states">${Object.entries(PLAT).map(([k, l]) => `<label class="chk"><input type="checkbox" data-plat="${k}" ${s.platforms.includes(k) ? 'checked' : ''}>${l}</label>`).join('')}</div></fieldset>
   ${mob ? advice(true, 'Mobile only', 'No hover states needed, so they are hidden below. Use 44px touch targets and 16px minimum body text.', null, 'plat') : s.platforms.length ? advice(true, 'Includes desktop', 'Design hover and keyboard focus states. Keep body text 16px or larger on mobile.', null, 'plat') : advice(false, 'Nothing selected', 'Choose at least one platform so we can tailor the advice.', { k: 'plat', l: 'Select all platforms' }, 'plat')}</div>
  <div class="panel"><div class="h2row"><h2>2. Colors</h2><button type="button" class="btn sm cx-btn" id="sys-extract">${PIPETTE_ICON}Color Extract</button>${cfmtSelect()}</div>
   <div class="row modebar"><span class="f-t">Edit, check and preview</span><span data-modeseg>${modeSeg()}</span></div>
   <p class="note" style="margin-top:0">Each color has a Light value and a Dark value. Dark follows Light automatically until you set it yourself. Reset to auto brings that back.</p>
   ${rangeAdvice('Brand colors', brand, LIMITS.brand, 'Primary, Secondary, Tertiary and Accent.', BRAND, 'Primary', 'brand')}
   ${rangeAdvice('Neutrals', neu, LIMITS.neutral, 'Background, Surface, Border, Text and similar.', NEUTRAL, 'Border', 'neutral')}
   ${rangeAdvice('Feedback colors', fb, LIMITS.feedback, 'Success, Warning, Danger and Info. Four is the common set.', FEEDBACK, !s.colors.some(c => c.role === 'Success') ? 'Success' : !s.colors.some(c => c.role === 'Danger') ? 'Danger' : 'Warning', 'feedback')}
   ${rangeAdvice('All colors', s.colors.length, LIMITS.colors, 'Core colors, before tints and shades.', null, null, 'allcolors')}
   <div id="cvd-box">${cvdBox(s)}</div>
   <details class="src"><summary>Where these numbers come from <span class="foldc closed" style="display:inline-flex">${CHEV}</span></summary>${WHERE}</details>
   ${s.colors.length ? `<div class="strip" role="group" aria-label="Your colors.">${s.colors.map(c => `<button class="swb" style="background:${esc(c.hex)}" data-goto="${c.id}" aria-label="${esc(c.name)} ${esc(c.hex)}"></button>`).join('')}</div>` : ''}
   <div id="colorlist">${colorGroups(s)}</div>
   <div class="row"><button class="btn solid sm" id="addcolor">+ Add color</button></div>
   ${suggestColors(s)}</div>
  <div class="panel" id="p-preview"><div class="h2row"><h2>Live preview</h2><span data-modeseg>${modeSeg()}</span></div><p class="note" style="margin-top:0">Built from this system's own tokens.css variables. Edit a color and it updates here.</p><style id="pv-style">${pvScope(tokensCss(s, { canonical: true }))}</style><div class="sysprev" id="pv" data-pv="${SYS_MODE}">${PV_HTML}</div></div>
  <div class="panel"><h2>3. Typography</h2>
   ${fams === 0 ? advice(false, 'No typeface yet', 'Add at least a Body typeface.', { k: 'addfont', l: 'Add a Body typeface' }, 'fonts') : advice(fams <= LIMITS.families, fams + ' typeface' + (fams === 1 ? '' : 's'), fams <= LIMITS.families ? `We advise ${LIMITS.families} or fewer, plus one mono if you show code.` : `We advise ${LIMITS.families} or fewer. More slows loading and looks busy.`, null, 'fonts')}
   ${s.fonts.map(f => { const custom = !FONT_ROLES.includes(f.role), g = FONTMAP.get(f.family); return `<div class="fontrow" data-fid="${f.id}"><div class="f"><label class="f"><span class="f-t">Role</span><select data-ff="rolesel">${FONT_ROLES.map(r => `<option ${f.role === r ? 'selected' : ''}>${r}</option>`).join('')}<option value="__custom" ${custom ? 'selected' : ''}>Custom</option></select></label>${custom ? `<input type="text" data-ff="rolecustom" aria-label="Custom role name" value="${esc(f.role === 'Custom' ? '' : f.role)}" placeholder="Role name" style="margin-top:6px">` : ''}</div>
    <div class="f"><span class="f-t">Typeface</span>${fontPicker(f)}</div><button class="btn sm" data-rmfont="${f.id}">Remove</button>
    ${f.family ? `<div class="wide fsample" style="font-family:'${esc(f.family)}',system-ui,sans-serif">Aa Quick brown fox jumps over the lazy dog</div>` : ''}
    ${f.family && !g ? `<div class="wide note">Not built into Figma. Use the download icon beside the name.</div>` : ''}
    <div class="wide"><span class="eyebrow">Weights</span><div class="wchips" role="group" aria-label="Weights for ${esc(f.family || f.role)}">${WEIGHTS.map(([n, l]) => { const off = g && !g[2].includes(n); return `<label class="${off ? 'off' : ''}"><input type="checkbox" data-fw="${n}" ${f.weights.includes(n) ? 'checked' : ''} ${off ? 'disabled' : ''}>${n} ${l}</label>` }).join('')}</div>
    ${f.weights.length > LIMITS.weights ? advice(false, f.weights.length + ' weights', `We advise ${LIMITS.weights} or fewer per typeface, for example 400 Regular, 600 Semi Bold, 700 Bold.`, { k: 'weights', l: 'Keep the best 3 weights', d: f.id }, 'w-' + f.id) : ''}</div></div>` }).join('') || '<p class="empty">No typefaces yet.</p>'}
   <div class="row"><button class="btn solid sm" id="addfont">+ Add typeface</button></div>${suggestFonts(s)}
   <p class="note" style="margin-top:12px">Only fonts under the SIL Open Font License are listed. They are free for commercial use and built into Figma. Showing a preview loads the font from Google's servers. Credits and licenses are at the bottom of every page. <a href="https://fonts.google.com/knowledge" target="_blank" rel="noopener">About Google Fonts</a></p></div>
  <div class="panel"><h2>4. Interaction states</h2><div class="states">${STATE_LIST.map(([k, l]) => { const off = k === 'hover' && mob; return `<label class="chk" ${off ? 'title="Not needed for mobile-only"' : ''}><input type="checkbox" data-state="${k}" ${s.states.includes(k) && !off ? 'checked' : ''} ${off ? 'disabled' : ''}>${l}${off ? ' (not needed on mobile)' : ''}</label>` }).join('')}</div>
   ${s.states.includes('focus') ? '' : advice(false, 'Focus is missing', 'Keyboard and switch users need a visible focus state on every interactive element (WCAG 2.4.7).', { k: 'focus', l: 'Add the Focus state' }, 'focus')}</div>
  <div class="panel" id="p-comps"><h2>5. Components</h2>
   ${s.components.length ? s.components.map(c => { const e = compById(c.id); if (!e) return ''; c.os = c.os || []; const osk = ['ios', 'android'].filter(o => e.os && e.os[o]); return `<div class="compline" data-comp="${esc(c.id)}" title="Click to view"><div><b>${esc(e.name)}</b> <span class="tag">${esc(e.category)}</span><div class="states" style="margin-top:6px" role="group" aria-label="States for ${esc(e.name)}">${(e.states || []).map(st => `<label class="chk"><input type="checkbox" data-cst="${esc(st.id)}" ${c.states.includes(st.id) ? 'checked' : ''}>${esc(st.label.split(' (')[0])}</label>`).join('')}</div>${osk.length ? `<div class="states" style="margin-top:6px" role="group" aria-label="Device variants for ${esc(e.name)}"><span class="note">Device variants:</span>${osk.map(o => `<label class="chk"><input type="checkbox" data-cos="${o}" ${c.os.includes(o) ? 'checked' : ''}>${OS_LABEL[o]}</label>`).join('')}</div>` : ''}</div><div class="row" style="margin:0"><button class="btn sm" data-viewcomp="${esc(c.id)}">View</button><button class="btn sm" data-rmcomp="${esc(c.id)}">Remove</button></div></div>` }).join('') : '<p class="empty">No components yet. Add some from Browse and they are included when you export.</p>'}
   ${iconWarn(s)}
   <div class="row"><button class="btn solid sm" id="browsecomp">Browse components</button></div>${suggestComponents(s)}</div>
  <div class="panel"><h2>6. Spacing and corners</h2><div class="grid2"><label class="f"><span class="f-t">Spacing base unit</span><select id="f-space"><option value="4" ${s.spacing === '4' ? 'selected' : ''}>4px (fine control)</option><option value="8" ${s.spacing === '8' ? 'selected' : ''}>8px (simple and common)</option></select></label>
   <label class="f"><span class="f-t">Corner radius (comma separated)</span><input type="text" id="f-radii" value="${esc(s.radii)}"></label></div>
   ${advice(radii <= LIMITS.radii, radii + ' corner radius value' + (radii === 1 ? '' : 's'), `We advise ${LIMITS.radii} or fewer values. Pills are for buttons; tags and cards use small or medium radii.`, radii > LIMITS.radii ? { k: 'radii', l: 'Keep the first ' + LIMITS.radii + ' radius values' } : null, 'radii')}</div>
  <div class="panel" id="p-shadows"><h2>7. Shadows (elevation)</h2><p class="note" style="margin-top:0">Shadows show how high a surface floats above the page. In Figma this is the Drop shadow effect (X, Y, Blur, Spread and a color). Smaller levels are for things close to the page, like cards; larger ones for things that float, like dialogs.</p>
   <div class="row" style="align-items:end"><label class="f" style="min-width:240px"><span class="f-t">Start from a preset</span><select id="shpreset" aria-label="Shadow preset"><option value="">Choose a preset</option>${Object.keys(SHADOW_PRESETS).map(k => `<option>${k}</option>`).join('')}</select></label><button class="btn" id="addshadow" type="button" ${(s.shadows || []).length >= LIMITS.shadows.max ? 'disabled' : ''}>Add a shadow level</button></div>
   <div class="shlist">${(s.shadows || []).map((sh, i) => `<div class="shrow" data-shid="${sh.id}"><div class="shprev"><div class="shbox" style="box-shadow:${esc(shadowCss(sh))}">${esc(sh.name)}</div></div><div class="shf"><label class="f"><span class="f-t">Name</span><input type="text" data-sh="name" value="${esc(sh.name)}" maxlength="20"></label>${[['x', 'X'], ['y', 'Y'], ['blur', 'Blur'], ['spread', 'Spread']].map(([k, l]) => `<label class="f"><span class="f-t">${l} (px)</span><input type="number" data-sh="${k}" value="${sh[k]}" ${k === 'blur' ? 'min="0"' : ''}></label>`).join('')}<label class="f"><span class="f-t">Opacity (%)</span><input type="number" data-sh="opacity" min="0" max="100" value="${sh.opacity}"></label><label class="f"><span class="f-t">Color</span><input type="color" data-sh="color" value="${normHex(sh.color) || '#000000'}" aria-label="Shadow color for ${esc(sh.name)}"></label><button class="btn sm danger" type="button" data-shdel="${sh.id}" aria-label="Remove ${esc(sh.name)} shadow">Remove</button></div><code class="shcss">box-shadow: ${esc(shadowCss(sh))};</code></div>`).join('') || '<p class="note">No shadows. This is a flat style that uses borders and color to show layers. That is a valid choice.</p>'}</div>
   ${(() => { const n = (s.shadows || []).length, L = LIMITS.shadows, up = (s.shadows || []).every((sh, i, a) => !i || (sh.y >= a[i - 1].y && sh.blur >= a[i - 1].blur)); return advice(n === 0 || (n >= L.min && n <= L.rec), n + ' shadow level' + (n === 1 ? '' : 's'), n === 0 ? 'Flat is fine. Make sure borders and color separate layers, and remember a shadow alone does not make a button or field visible to everyone (UI parts need 3:1 contrast).' : n < L.min ? `Add at least ${L.min} levels so small and floating surfaces look different.` : n > L.max ? `Over the maximum of ${L.max}. Merge some levels.` : n > L.rec ? `Above the recommended ${L.rec} (maximum ${L.max}).` : `${L.min} to ${L.rec} levels is the healthy range. Most products use 3 to 5.`, null, 'shadows') + advice(up, up ? 'Levels grow as they go up' : 'Levels do not grow in order', up ? 'Each level is larger (more Y and Blur) than the one before, so higher surfaces look higher.' : 'Order the levels from smallest to largest so a higher level always looks higher.', null, 'shorder') })()}</div>
  <div class="panel" id="p-motion">${motionPanel(s)}</div>
  <div class="panel" id="p-icons"><h2>9. Icons</h2><p class="note" style="margin-top:0">Icons added from Browse. They are exported as SVG files in an icons folder. Pick one style and one library for a product when you can.</p>
   ${iconWarn(s)}${iconBar()}
   ${(s.icons || []).length ? `<ul class="sysicons">${s.icons.map(i => `<li><span class="si" aria-hidden="true">${i.svg.replace('<svg ', '<svg width="24" height="24" ')}</span><span><b>${esc(i.name)}</b><br><span class="note">${esc(i.set)} · ${esc(i.style)}</span></span><button class="btn sm" data-rmicon="${esc(i.id)}" aria-label="Remove ${esc(i.name)} icon from ${esc(s.name)}">Remove</button></li>`).join('')}</ul>` : '<p class="empty">No icons yet. In Browse, choose Icons, tick the ones you want and use Export, then Add to design system.</p>'}</div>
  <div class="panel" id="p-tax">${taxPanel(s)}</div>
  <div class="panel" id="p-insp">${inspPanel(s)}</div>
  <div class="row"><button class="btn danger" id="x-del">Delete this system</button></div>`;
  upgradeSelects(main); wireEditor(s);
}
function wireEditor(s) {
  const m = $('#main'), set = (k, v) => { s[k] = v; saveStore() }, rerender = () => { renderEditor() };
  $('#exp').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); exportMenu(s, r.left - 120, r.bottom + 6) };
  $$('[data-fix]', m).forEach(b => b.onclick = () => {
    const k = b.dataset.fix, d = b.dataset.d;
    if (k === 'weights') { const f = s.fonts.find(x => x.id === d); f.weights = keepThree(f.weights) }
    else if (k === 'radii') s.radii = String(s.radii).split(',').map(x => x.trim()).filter(Boolean).slice(0, LIMITS.radii).join(', ');
    else if (k === 'focus') s.states = [...new Set([...s.states, 'focus'])]; else if (k === 'plat') s.platforms = Object.keys(PLAT);
    else if (k === 'addfont') s.fonts.push({ id: uid(), role: FILL_ORDER.find(r => !s.fonts.some(f => f.role === r)) || 'Custom', family: '', weights: [400, 700] });
    else if (k === 'addrole') s.colors.push({ id: uid(), name: d, hex: DEFAULT_HEX[d] || '#6b7280', role: d });
    saveStore(); tip.hidden = true; rerender(); toast('Fixed');
  });
  const bindFixColor = root => $$('[data-fixpair]', root).forEach(b => b.onclick = () => { const c = s.colors.find(x => x.id === b.dataset.fixpair); applyFix(c, b.dataset.mode, b.dataset.hex); saveStore(); tip.hidden = true; rerender(); toast(c.name + ' (' + b.dataset.mode + ') updated to ' + b.dataset.hex) });
  bindFixColor(m);
  const bindReady = () => { $$('[data-rjump]', m).forEach(b => b.onclick = () => jump(b.dataset.rjump)); $$('[data-readyfix]', m).forEach(b => b.onclick = () => { const c = s.colors.find(x => x.id === b.dataset.readyfix); if (!c) return; const hex = fixFg(b.dataset.fg, b.dataset.bg, +b.dataset.need); applyFix(c, b.dataset.mode, hex); saveStore(); rerender(); toast(c.name + ' (' + b.dataset.mode + ') updated to ' + hex) }) };
  bindReady();
  const updReady = () => { const box = $('#ready-box', m); if (box) { box.innerHTML = readyPanel(READY); bindReady() } };
  const updPreview = () => { const st = $('#pv-style', m), pv = $('#pv', m); if (st) st.textContent = pvScope(tokensCss(s, { canonical: true })); if (pv) pv.dataset.pv = SYS_MODE; $$('[data-modeseg]', m).forEach(x => x.innerHTML = modeSeg()) };
  const wireInsp = () => {
    const p = $('#p-insp', m); if (!p) return; let cur = null;
    const draw = () => { p.innerHTML = inspPanel(s); cur = inspBody(s).cur; wire() };
    const wire = () => {
      $$('[data-insptab]', p).forEach(b => { b.onclick = () => { INSP.tab = b.dataset.insptab; draw(); $('#itab-' + INSP.tab, p).focus() }; b.onkeydown = e => { const k = INSP_TABS.map(x => x[0]), i = k.indexOf(INSP.tab), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); INSP.tab = k[(i + d + k.length) % k.length]; draw(); $('#itab-' + INSP.tab, p).focus() } } });
      $$('[data-inspfile]', p).forEach(b => b.onclick = () => { INSP.file[INSP.tab] = b.dataset.inspfile; draw(); $('[data-inspfile][aria-pressed=true]', p).focus() });
      $('#insp-copy', p).onclick = () => { const f = inspBody(s).cur; copy(f.data, f.name) };
      $('#insp-zip', p).onclick = () => gateExport([s], () => { download(slug(s.name) + '.zip', exportZip(s)); showFigma('plugin') });
    };
    wire(); return draw;
  };
  const drawInsp = wireInsp(), updInsp = () => { const p = $('#p-insp', m); if (p && !p.contains(document.activeElement)) drawInsp() };
  let liveT = 0; const live = () => { clearTimeout(liveT); liveT = setTimeout(() => { READY = readiness(s); updReady(); updPreview(); updInsp() }, 150) };
  $$('[data-modeseg]', m).forEach(w => w.addEventListener('click', e => { const b = e.target.closest('[data-sysmode]'); if (!b) return; SYS_MODE = b.dataset.sysmode; $$('[data-modeseg]', m).forEach(x => x.innerHTML = modeSeg()); $('#pv', m).dataset.pv = SYS_MODE; $$('[data-cb]', m).forEach(el => { const c = s.colors.find(x => x.id === el.dataset.cb); if (c) el.innerHTML = contrastBlock(c, s) }); bindFixColor(m) }));
  $$('[data-goto]', m).forEach(b => b.onclick = () => { const el = document.getElementById('cc-' + b.dataset.goto); el.scrollIntoView({ block: 'center' }); $('[data-cf=name]', el).focus() });
  $$('[data-viewall]', m).forEach(b => b.onclick = () => { B.types = new Set([b.dataset.viewall]); B.inds = new Set(sysInds(s).filter(x => x !== 'all')); B.cats.clear(); B.plats.clear(); B.q = ''; go('#/') });
  $('#f-name').oninput = e => { set('name', e.target.value || 'Untitled system'); $('h1', m).textContent = s.name }; $('#f-name').onchange = () => renderTree();
  $('#f-folder').onchange = e => { set('folder', e.target.value); renderTree() };
  { /* multi-select industry dropdown: stays open while ticking; closes on outside click, the arrow/button, or choosing All */
    const wrap = $('#f-ind'), btn = $('#f-ind-btn'), list = $('.ms-list', wrap), boxes = $$('input[data-ind]', wrap); let dirty = false;
    const sync = () => { boxes.forEach(b => b.checked = sysInds(s).includes(b.dataset.ind)); $('#f-ind-v').textContent = indSummary(s) };
    const close = focusBtn => { if (list.hidden) return; list.hidden = true; btn.setAttribute('aria-expanded', 'false'); wrap.classList.remove('open'); if (ddOpen && ddOpen.wrap === wrap) ddOpen = null; if (dirty) { dirty = false; rerender() } else if (focusBtn) btn.focus() };
    const open = () => { if (ddOpen) ddOpen.close(); list.hidden = false; btn.setAttribute('aria-expanded', 'true'); wrap.classList.add('open'); ddOpen = { wrap, close } };
    btn.onclick = () => list.hidden ? open() : close(true);
    wrap.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !list.hidden) { ev.preventDefault(); ev.stopPropagation(); close(true) } });
    boxes.forEach(b => b.onchange = () => { const k = b.dataset.ind; let a = sysInds(s).filter(x => x !== 'all');
      if (k === 'all') { set('industries', ['all']); dirty = true; sync(); close(true); return }
      b.checked ? a.push(k) : (a = a.filter(x => x !== k)); if (!a.length) a = ['all']; set('industries', a); dirty = true; sync() });
  }
  $$('[data-plat]', m).forEach(i => i.onchange = () => { const a = new Set(s.platforms); i.checked ? a.add(i.dataset.plat) : a.delete(i.dataset.plat); set('platforms', [...a]); if (i.checked && POINTER.includes(i.dataset.plat) && !s.states.includes('hover')) set('states', [...s.states, 'hover']); rerender() });
  $$('[data-state]', m).forEach(i => i.onchange = () => { const a = new Set(s.states); i.checked ? a.add(i.dataset.state) : a.delete(i.dataset.state); set('states', [...a]); rerender() });
  const shUpdate = card => { const sh = s.shadows.find(x => x.id === card.dataset.shid); $('.shbox', card).style.boxShadow = shadowCss(sh); $('.shbox', card).textContent = sh.name; $('.shcss', card).textContent = 'box-shadow: ' + shadowCss(sh) + ';' };
  $$('.shrow', m).forEach(card => { const sh = s.shadows.find(x => x.id === card.dataset.shid); $$('[data-sh]', card).forEach(i => { const k = i.dataset.sh;
    i.oninput = () => { sh[k] = k === 'name' ? i.value : k === 'color' ? i.value : (parseFloat(i.value) || 0); if (k === 'opacity') sh.opacity = Math.max(0, Math.min(100, sh.opacity)); saveStore(); shUpdate(card) }; i.onchange = () => rerender() });
    $('[data-shdel]', card).onclick = () => { s.shadows = s.shadows.filter(x => x.id !== sh.id); saveStore(); rerender() } });
  $$('[data-rmicon]', m).forEach(b => b.onclick = () => { s.iconsRemoved = (s.iconsRemoved || []).concat(b.dataset.rmicon); s.icons = (s.icons || []).filter(i => i.id !== b.dataset.rmicon); saveStore(); rerender() });
  $$('[data-rjump]', m).forEach(b => b.onclick = () => jump(b.dataset.rjump));
  const icAdd = $('#ic-add', m); if (icAdd) { const sel = $('#ic-set', m); sel.onchange = () => { IC_SET = sel.value }; icAdd.onclick = () => { IC_SET = sel.value; const set = ICON_SETS.find(x => x.id === IC_SET); if (!set) return; const r = SYSREG.addSet(s, IC_SET, DATA), msg = SYSREG.addMessage(r, set.name); saveStore(); rerender(); const el = $('#ic-msg'); if (el) el.textContent = msg; toast(msg) } }
  wireTax(s, live);
  $('#addshadow').onclick = () => { const l = s.shadows[s.shadows.length - 1]; s.shadows.push(l ? mkSh('level ' + (s.shadows.length + 1), 0, l.y + 8, l.blur + 12, l.spread - 2, Math.min(40, l.opacity + 4)) : mkSh('sm', 0, 1, 2, 0, 8)); saveStore(); rerender() };
  $('#shpreset').addEventListener('change', e => { const f = SHADOW_PRESETS[e.target.value]; if (f) { s.shadows = f(); saveStore(); rerender(); toast('Shadows set to ' + e.target.value.split(' (')[0]) } });
  /* Motion */
  const moSet = fn => { const mo = JSON.parse(JSON.stringify(s.motion || { feel: 'standard' })); fn(mo); set('motion', mo); rerender() };
  $$('[data-mofeel]', m).forEach(b => b.onclick = () => moSet(mo => { Object.keys(mo).forEach(k => delete mo[k]); mo.feel = b.dataset.mofeel }));
  $$('[data-modur]', m).forEach(i => i.onchange = () => moSet(mo => { mo.durations = mo.durations || {}; const v = Math.round(+i.value); mo.durations[i.dataset.modur] = isFinite(v) && v >= 0 ? Math.min(v, 1000) : 0 }));
  $$('[data-moease]', m).forEach(row => { const k = row.dataset.moease, ins = $$('[data-mobz]', row);
    const read = () => ins.map(x => +x.value), valid = b => b.every(isFinite) && b[0] >= 0 && b[0] <= 1 && b[2] >= 0 && b[2] <= 1;
    ins.forEach(i => { i.oninput = () => { const b = read(); if (valid(b)) { const n = document.createElement('div'); n.innerHTML = moCurve(b); row.replaceChild(n.firstChild, $('.mo-curve', row)) } };
      i.onchange = () => { const b = read(); moSet(mo => { mo.easings = mo.easings || {}; if (valid(b)) mo.easings[k] = b }) } }) });
  MOTION_LIB.ROLES.forEach(r => { const d = $('#mr-d-' + r, m), e = $('#mr-e-' + r, m); const ch = () => moSet(mo => { mo.roles = mo.roles || {}; mo.roles[r] = [d.value, e.value] }); if (d) d.onchange = ch; if (e) e.onchange = ch });
  { const box = $('#mo-rbox', m), tg = $('#mo-rtoggle', m), t = MOTION_LIB.resolve(s.motion);
    $('#mo-rplay', m).onclick = () => { const red = tg.checked, ms = red ? t.reduced.durationMs : t.durations.slow; box.style.transition = 'none'; box.style.opacity = '1'; box.style.transform = 'translateX(0)'; void box.offsetWidth; box.style.transition = red ? `opacity ${ms}ms linear` : `transform ${ms}ms ${MOTION_LIB.cubic(t.easings.emphasized)}`; requestAnimationFrame(() => { if (red) box.style.opacity = '0.3'; else box.style.transform = 'translateX(160px)' }) } }
  $('#f-space').onchange = e => { set('spacing', e.target.value); rerender() }; $('#f-radii').onchange = e => { set('radii', e.target.value); rerender() };
  $('#sys-extract').onclick = () => openColorExtract({ system: s, onAdd: rerender }); wireCfmt(m, rerender);
  $('#addcolor').onclick = () => { const nid = uid(); s.colors.push({ id: nid, name: 'Color ' + (s.colors.length + 1), hex: '#1d4ed8', role: 'Other' }); sortColors(s); saveStore(); rerender(); const last = document.getElementById('cc-' + nid); $('[data-cf=name]', last).focus({ preventScroll: true }); revealColor(nid) };
  $$('[data-addcolor]', m).forEach(b => b.onclick = () => { placeColor(s, { role: b.dataset.role, name: b.dataset.role, hex: b.dataset.addcolor, source: b.dataset.src }); saveStore(); rerender(); toast('Added to ' + b.dataset.src) });
  $$('[data-addset]', m).forEach(b => b.onclick = () => { const e = DATA.find(x => x.id === b.dataset.addset); Object.entries(e.roles).forEach(([k, v]) => { const role = SET_ROLE[k] || 'Other'; if (!s.colors.some(c => c.hex === v && c.role === role && c.source === e.name)) placeColor(s, { role, name: role, hex: v, source: e.name }) }); saveStore(); rerender(); toast('Added ' + e.name) });
  $$('[data-rmsource]', m).forEach(b => b.onclick = async () => { if (await ask({ title: `Remove "${b.dataset.rmsource}" colors?`, body: 'Only the colors added from this set are removed.', confirm: 'Remove', danger: true })) { s.colors = s.colors.filter(c => c.source !== b.dataset.rmsource); saveStore(); rerender() } });
  $$('[data-rmcolor]', m).forEach(b => b.onclick = () => { s.colors = s.colors.filter(c => c.id !== b.dataset.rmcolor); saveStore(); rerender() });
  const syncTips = () => { $$('.swb', m).forEach(el => { const c = s.colors.find(x => x.id === el.dataset.goto); el.style.background = c.hex }) };
  const syncDark = () => $$('.colorcard', m).forEach(card => { const c = s.colors.find(x => x.id === card.dataset.cid); if (!c) return; const h = $('[data-cf=dhex]', card); if (document.activeElement !== h) h.value = fmtColor(c.dark); $('[data-cf=dpicker]', card).value = normHex(c.dark) || '#000000'; $('[data-dstate]', card).textContent = c.darkAuto === false ? 'Manual' : 'Auto'; $('[data-dreset]', card).disabled = c.darkAuto !== false });
  const refresh = () => { PAIRS = semanticPairs(s); $$('[data-cb]', m).forEach(el => { const c = s.colors.find(x => x.id === el.dataset.cb); if (c) el.innerHTML = contrastBlock(c, s) }); bindFixColor(m); syncTips(); syncDark(); updCvd(); live() };
  const wireCvd = () => $$('[data-cvdfix]', m).forEach(b => b.onclick = () => { const c = s.colors.find(x => x.id === b.dataset.cvdfix); if (!c) return; c.hex = b.dataset.hex; saveStore(); toast(c.name + ' updated'); rerender() });
  const updCvd = () => { const box = $('#cvd-box', m); if (box) { box.innerHTML = cvdBox(s); wireCvd() } };
  wireCvd();
  $$('.colorcard', m).forEach(card => { const c = s.colors.find(x => x.id === card.dataset.cid);
    $('[data-cf=picker]', card).oninput = e => { c.hex = e.target.value; $('[data-cf=hex]', card).value = fmtColor(c.hex); saveStore(); refresh() };
    $('[data-cf=hex]', card).oninput = e => { const h = parseColor(e.target.value); e.target.toggleAttribute('aria-invalid', !h); if (h) { c.hex = h; $('[data-cf=picker]', card).value = h; saveStore(); refresh() } };
    $('[data-cf=dpicker]', card).oninput = e => { c.dark = e.target.value; c.darkAuto = false; saveStore(); refresh() };
    $('[data-cf=dhex]', card).oninput = e => { const h = parseColor(e.target.value); e.target.toggleAttribute('aria-invalid', !h); if (h) { c.dark = h; c.darkAuto = false; saveStore(); refresh() } };
    $('[data-dreset]', card).onclick = () => { $('[data-cf=dhex]', card).blur(); c.darkAuto = true; saveStore(); refresh(); toast(c.name + ' dark value is automatic again') };
    $('[data-cf=name]', card).oninput = e => { c.name = e.target.value; saveStore() }; $('[data-cf=name]', card).onchange = () => refresh();
    $('[data-cf=role]', card).onchange = e => { c.role = e.target.value; sortColors(s); saveStore(); rerender(); revealColor(c.id) } });
  const afterMove = id => { saveStore(); rerender(); revealColor(id) };
  $$('[data-mv]', m).forEach(b => b.onclick = () => {
    const c = s.colors.find(x => x.id === b.dataset.id), d = +b.dataset.mv, same = s.colors.filter(o => o.role === c.role && (o.source || '') === (c.source || '')), j = same.indexOf(c) + d, o = same[j]; if (!o) return;
    const a = s.colors.indexOf(c), z = s.colors.indexOf(o); s.colors[a] = o; s.colors[z] = c; afterMove(c.id);
    const nb = $(`[data-mv="${d}"][data-id="${c.id}"]`, m); (nb && !nb.disabled ? nb : $(`[data-mv="${-d}"][data-id="${c.id}"]`, m))?.focus();
  });
  let dragId = null;
  $$('.colorcard', m).forEach(card => {
    const grip = $('[data-grip]', card); grip.onmousedown = () => card.draggable = true; grip.onmouseup = () => card.draggable = false;
    card.ondragstart = e => { dragId = card.dataset.cid; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); card.classList.add('dragging'); tip.hidden = true };
    card.ondragend = () => { dragId = null; card.draggable = false; $$('.dragging,.over-top,.over-bot', m).forEach(x => x.classList.remove('dragging', 'over-top', 'over-bot')) };
    card.ondragover = e => { if (!dragId || dragId === card.dataset.cid) return; const dg = s.colors.find(x => x.id === dragId); if ((dg.source || '') !== card.dataset.grp) return; e.preventDefault(); const r = card.getBoundingClientRect(), top = e.clientY < r.top + r.height / 2; card.classList.toggle('over-top', top); card.classList.toggle('over-bot', !top); if (e.clientY < 90) scrollBy(0, -18); else if (e.clientY > innerHeight - 70) scrollBy(0, 18) };
    card.ondragleave = () => card.classList.remove('over-top', 'over-bot');
    card.ondrop = e => { if (!dragId) return; e.preventDefault(); const dg = s.colors.find(x => x.id === dragId), tg = s.colors.find(x => x.id === card.dataset.cid); if (!dg || dg === tg || (dg.source || '') !== (tg.source || '')) return; const before = card.classList.contains('over-top'); const changed = dg.role !== tg.role; s.colors = s.colors.filter(x => x !== dg); const i = s.colors.indexOf(tg); s.colors.splice(before ? i : i + 1, 0, dg); dg.role = tg.role; sortColors(s); afterMove(dg.id); if (changed) toast('Role changed to ' + dg.role) };
  });
  $('#addfont').onclick = () => { s.fonts.push({ id: uid(), role: FILL_ORDER.find(r => !s.fonts.some(f => f.role === r)) || 'Custom', family: '', weights: [400, 700] }); saveStore(); rerender() };
  $$('[data-rmfont]', m).forEach(b => b.onclick = () => { s.fonts = s.fonts.filter(f => f.id !== b.dataset.rmfont); saveStore(); rerender() });
  $$('.fontrow', m).forEach(row => { const f = s.fonts.find(x => x.id === row.dataset.fid);
    $('[data-ff=rolesel]', row).onchange = e => { f.role = e.target.value === '__custom' ? 'Custom' : e.target.value; saveStore(); rerender() };
    const rc = $('[data-ff=rolecustom]', row); if (rc) rc.onchange = e => { f.role = e.target.value.trim() || 'Custom'; saveStore(); rerender() };
    $$('[data-fw]', row).forEach(i => i.onchange = () => { const w = new Set(f.weights); i.checked ? w.add(+i.dataset.fw) : w.delete(+i.dataset.fw); f.weights = [...w].sort((a, b) => a - b); saveStore(); rerender() }) });
  wireFontPicker(m, s, (f, fam) => pickFont(s, f, fam));
  $$('[data-figmafont]', m).forEach(a => a.onclick = () => showFigma('font'));
  $$('[data-usepair]', m).forEach(b => b.onclick = () => { const [di, bi] = b.dataset.usepair.split('|'), d = DATA.find(x => x.id === di), p = d.pairings.find(x => x.id === bi); const mk = (role, fam, w) => ({ id: uid(), role, family: fam, weights: w.slice() }); s.fonts = s.fonts.filter(f => !['Display', 'Body'].includes(f.role)); s.fonts.unshift(mk('Display', d.name, p.displayWeights), mk('Body', p.family, p.bodyWeights)); saveStore(); rerender(); toast('Applied ' + d.name + ' + ' + p.family) });
  $$('[data-cst]', m).forEach(i => i.onchange = () => { const id = i.dataset.cst; s.components.forEach(c => { const e = compById(c.id); if (!e || !(e.states || []).some(x => x.id === id)) return; const a = new Set(c.states); i.checked ? a.add(id) : a.delete(id); c.states = [...a] }); saveStore(); syncComps() });
  $$('[data-viewsug]', m).forEach(b => b.onclick = () => openSysDetail(b.dataset.viewsug));
  $$('[data-hide]', m).forEach(b => b.onclick = () => { s.hidden = [...new Set([...(s.hidden || []), b.dataset.hide])]; saveStore(); rerender() });
  $$('[data-unhide]', m).forEach(b => b.onclick = () => { s.hidden = (s.hidden || []).filter(x => x !== b.dataset.unhide); saveStore(); rerender() });
  $$('[data-jump]', m).forEach(b => b.onclick = () => jump(b.dataset.jump));
  /* a tick on one component is applied to every other component that has it, so update the boxes in place (keeps keyboard focus) */
  const syncComps = () => $$('.compline', m).forEach(r => { const c = s.components.find(x => x.id === r.dataset.comp); if (!c) return; $$('[data-cst]', r).forEach(b => b.checked = c.states.includes(b.dataset.cst)); $$('[data-cos]', r).forEach(b => b.checked = (c.os || []).includes(b.dataset.cos)) });
  $$('[data-cos]', m).forEach(i => i.onchange = () => { const o = i.dataset.cos; s.components.forEach(c => { const e = compById(c.id); if (!e || !e.os || !e.os[o]) return; const a = new Set(c.os || []); i.checked ? a.add(o) : a.delete(o); c.os = ['ios', 'android'].filter(x => a.has(x)) }); saveStore(); syncComps() });
  $$('[data-viewcomp]', m).forEach(b => b.onclick = () => viewComponent(s.components.find(c => c.id === b.dataset.viewcomp)));
  $$('.compline', m).forEach(r => r.onclick = ev => { if (ev.target.closest('button,input,label,a')) return; viewComponent(s.components.find(c => c.id === r.dataset.comp)) });
  const addSug = id => { const e = compById(id); if (e && !s.components.some(c => c.id === id)) s.components.push({ id, states: statesFor(e, s), os: compOsDefault(e, s) }) };
  $$('[data-sugcomp]', m).forEach(b => b.onclick = () => { addSug(b.dataset.sugcomp); saveStore(); rerender(); toast('Component added') });
  const aa = $('#addallcomp'); if (aa) aa.onclick = () => { [...ESSENTIALS, ...s.platforms.flatMap(p => PLAT_ESSENTIALS[p] || [])].forEach(id => { const e = compById(id); if (e && (!s.platforms.length || (e.platforms || []).some(x => s.platforms.includes(x)))) addSug(id) }); saveStore(); rerender(); toast('Suggested components added') };
  $$('[data-rmcomp]', m).forEach(b => b.onclick = () => { s.components = s.components.filter(c => c.id !== b.dataset.rmcomp); saveStore(); rerender() });
  $('#browsecomp').onclick = () => { B.types = new Set(['component']); B.cats.clear(); B.plats.clear(); B.q = ''; B.inds.clear(); go('#/') };
  $('#x-del').onclick = () => deleteSystems([s.id]);
}
