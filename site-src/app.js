/* ===== app shell ===== */
/* On narrow screens the tabs scroll sideways: centre the current one without moving the page. */
function showTab() {
  const n = $('.nav'), t = $('.tab[aria-selected=true]'); if (!t) return;
  const a = n.getBoundingClientRect(), b = t.getBoundingClientRect();
  n.scrollLeft += b.left - a.left - (a.width - b.width) / 2;
  navEdges();
}
function navEdges() {
  const n = $('.nav');
  n.classList.toggle('more-l', n.scrollLeft > 1);
  n.classList.toggle('more-r', n.scrollLeft < n.scrollWidth - n.clientWidth - 1);
}
$('.nav').addEventListener('scroll', navEdges, { passive: true });
window.addEventListener('resize', navEdges);
document.fonts.ready.then(showTab); /* tab widths change when the web font arrives */
/* keyboard focus on a half-hidden tab brings all of it, and its outline, into view */
$('.nav').addEventListener('focusin', e => e.target.scrollIntoView({ inline: 'nearest', block: 'nearest' }));
function render() {
  if (/^#\/feed\/?$/.test(location.hash)) { location.replace('feed/'); return } /* the Feed is its own page; #/feed is the same address style as the other tabs */
  closeCtx(); tip.hidden = true; if (ddOpen) ddOpen.close(); closeToolMenu();
  const r = route();
  $$('.tab').forEach(t => t.setAttribute('aria-selected', t.dataset.view === r.view));
  showTab();
  if (r.view === 'systems') renderSystems();
  else if (r.view === 'guides') renderGuides();
  else if (r.view === 'tools') renderTools();
  else if (r.view === 'arcade') renderArcade();
  else if ($('#lay')) showDetail(); /* same Browse page: only the right panel changes */
  else renderBrowse();
}
$$('.tab').forEach(t => t.onclick = () => { if (t.dataset.view === 'feed') { location.hash = '#/feed'; return } go({ systems: '#/systems', guides: '#/guides', tools: '#/tools', arcade: '#/arcade' }[t.dataset.view] || '#/') });
window.addEventListener('hashchange', render);
function renderFooter() {
  const fonts = DATA.filter(e => e.type === 'typeface').sort((a, b) => a.name.localeCompare(b.name));
  $('#foot').innerHTML = `<details class="foot-in"><summary><h2>Credits and licenses</h2></summary>
  <p><b>Typefaces.</b> Every typeface in this database is open source software licensed under the <a href="licenses/OFL-1.1.txt">SIL Open Font License, Version 1.1</a>. Each is copyright its own authors, listed below. The fonts are provided through <a href="https://fonts.google.com" target="_blank" rel="noopener">Google Fonts</a>. This site links to Google's servers for previews and does not host or sell font files. You may use, study, share and embed them in commercial work. Fonts may not be sold by themselves, and a modified font with a Reserved Font Name must be renamed. Read the <a href="https://openfontlicense.org/" target="_blank" rel="noopener">license FAQ</a>.</p>
  <p><b>Icons.</b> The icons come from free, open source libraries, grouped by the design system they belong to. All of them may be used in personal and commercial work; keep the copyright notice and license when you redistribute the files. ${ICON_SETS.filter(s => !s.base).map(s => `<a href="${s.website}" target="_blank" rel="noopener">${esc(s.name)}</a> (<a href="licenses/icons/${s.id}-LICENSE.txt">${esc(s.license)}</a>, ${esc(s.copyright)})`).join('; ')}. Names and trademarks belong to their owners, and this project is not affiliated with them. Apple's SF Symbols are not included because Apple's license does not allow redistribution.</p>
  <p><b>Profiles</b> are all CC0 1.0 (public domain). <b>Illustrated</b> is Open Peeps by Pablo Stanley and <b>Drawing</b> is Notionists by Zoish, both made with DiceBear (MIT). No credit is needed for any of them.</p>
  <p><b>Accessible color sets</b> are based on published color-blind safe palettes (Okabe and Ito; Paul Tol). The numbers in a palette are facts that anyone may list, and each entry links to its original source; if an author asks for a change, we will make it. Each set links to its source. <b>Documents</b> only link to official documentation; that content belongs to its publishers and keeps its own license.</p>
  <p><b>Language support</b> is calculated from the fonts' character sets using the <a href="https://github.com/googlefonts/lang" target="_blank" rel="noopener">Google Fonts language data</a>.</p>
  <p><b>Mambo Database</b> code and original entries are © 2026 Eric Ariel De La Paz, <a href="https://github.com/EricArielDeLaPaz/mambo-database/blob/main/LICENSE" target="_blank" rel="noopener">MIT License</a>. That license covers only this project's own code and writing. It does not replace the licenses of the fonts, icons, pictures and palettes above, which keep their own terms. Google Fonts is a trademark of Google LLC, and this project is not affiliated with or endorsed by Google or by any font author. Font names belong to their owners.</p>
  <details><summary>Font copyright notices (${fonts.length})</summary><ul class="notices">${fonts.map(f => `<li><a href="#/entry/${esc(f.id)}"><b>${esc(f.name)}</b></a> · ${esc(f.copyright)} · designer ${esc(f.designer)} · SIL OFL 1.1</li>`).join('')}</ul><p class="note">The same list is in <a href="https://github.com/EricArielDeLaPaz/mambo-database/blob/main/THIRD_PARTY_NOTICES.md" target="_blank" rel="noopener">THIRD_PARTY_NOTICES.md</a>.</p></details></details>`;
}
loadStore(); renderFooter(); render();
