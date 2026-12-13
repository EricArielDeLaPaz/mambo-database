/* ===== Arcade: Accessibility Games ===== */

/* ============ Keyboard Only ============ */
const A_KB_LABELS = ['Email alerts', 'Dark mode', 'Weekly summary', 'Sound effects', 'Auto-save', 'Location sharing', 'Two-step sign-in', 'Public profile', 'Offline mode', 'Reminders', 'Order updates', 'Tips and offers'];
const A_KB_RADIOS = [
  ['Delivery speed', ['Standard', 'Express', 'Overnight', 'Pickup']], ['Plan', ['Free', 'Plus', 'Pro', 'Team']], ['Size', ['Small', 'Medium', 'Large', 'Extra large']],
  ['Seat', ['Window', 'Aisle', 'Middle', 'Exit row']], ['Roast', ['Light', 'Medium', 'Dark', 'Decaf']], ['Payment', ['Card', 'Bank transfer', 'Gift card', 'Cash on delivery']],
];
const A_KB_SELECTS = [
  ['Country', ['Canada', 'Brazil', 'France', 'Japan', 'Kenya', 'Mexico', 'Norway', 'Spain']], ['Language', ['Arabic', 'Dutch', 'English', 'Hindi', 'Korean', 'Polish', 'Swahili', 'Turkish']],
  ['Time zone', ['Pacific', 'Mountain', 'Central', 'Eastern', 'Atlantic', 'Alaska', 'Hawaii']], ['Category', ['Books', 'Games', 'Garden', 'Kitchen', 'Music', 'Sports', 'Travel']],
];
const A_KB_MENUS = ['Profile', 'Billing', 'Settings', 'Help', 'Team', 'Invoices', 'Security', 'Sign out'];
const A_KB_TABS = [['Overview', 'Activity', 'Billing', 'Members'], ['General', 'Privacy', 'Alerts', 'Advanced'], ['Photos', 'Videos', 'Albums', 'Shared'], ['Inbox', 'Sent', 'Drafts', 'Spam']];
const A_KB_NAV = ['Home', 'Products', 'Pricing', 'Blog', 'Support', 'About', 'Careers'];
const A_KB_MAIN = ['Start the lesson', 'Compose a message', 'Search the library', 'Join the meeting', 'Track my order'];
const aKbId = (() => { let n = 0; return () => 'kb' + (++n) })();

/* Each task builds a tiny interface from real HTML controls. fin(ok, why) ends the round. */
const A_KB_TASKS = {
  toggle(k) {
    const labels = aShuffle(A_KB_LABELS).slice(0, 4), t = aInt(0, 3), want = Math.random() < .5, st = labels.map((_, i) => i === t ? !want : Math.random() < .5), id = aKbId();
    return {
      key: 'toggle' + labels.join('') + want,
      task: `Turn ${want ? 'on' : 'off'} <b>${esc(labels[t])}</b>, then press <b>Save</b>.`,
      html: `<fieldset class="arc-kbf"><legend>Notifications</legend>${labels.map((l, i) => `<label class="chk"><input type="checkbox" ${st[i] ? 'checked' : ''} data-i="${i}"> ${esc(l)}</label>`).join('')}</fieldset><div class="arc-acts"><button type="button" class="btn solid" data-act="save">Save</button><button type="button" class="btn" data-act="cancel">Cancel</button><button type="button" class="btn danger" data-act="del">Delete account</button></div>`,
      wire(root, fin) {
        root.onclick = e => { const b = e.target.closest('[data-act]'); if (!b) return; const a = b.dataset.act; if (a !== 'save') return fin(false, `You pressed ${a === 'del' ? 'Delete account' : 'Cancel'} instead of Save.`); const now = [...root.querySelectorAll('input')].map(x => x.checked); fin(now.every((v, i) => v === (i === t ? want : st[i])), 'Saved with the wrong switches.') };
      },
      how: `Tab to the switch, press Space to toggle it, then Tab to Save and press Enter. Space toggles a checkbox and Enter presses a button.`,
    };
  },
  radio() {
    const [name, opts] = aPick(A_KB_RADIOS), t = aInt(0, 3), group = 'kbr' + aKbId();
    return {
      key: 'radio' + name + opts[t],
      task: `Choose <b>${esc(opts[t])}</b> for ${esc(name.toLowerCase())}, then press <b>Continue</b>.`,
      html: `<fieldset class="arc-kbf"><legend>${esc(name)}</legend>${opts.map((o, i) => `<label class="chk"><input type="radio" name="${group}" data-i="${i}"> ${esc(o)}</label>`).join('')}</fieldset><div class="arc-acts"><button type="button" class="btn solid" data-act="go">Continue</button><button type="button" class="btn" data-act="back">Go back</button></div>`,
      wire(root, fin) { root.onclick = e => { const b = e.target.closest('[data-act]'); if (!b) return; if (b.dataset.act === 'back') return fin(false, 'You pressed Go back.'); const c = root.querySelector('input:checked'); fin(!!c && +c.dataset.i === t, c ? `You chose ${opts[+c.dataset.i]}.` : 'Nothing was chosen.') } },
      how: `Tab enters the group once. Then the arrow keys move between the options and choose them, so you do not Tab through each radio. Tab again to Continue.`,
    };
  },
  select() {
    const [name, opts] = aPick(A_KB_SELECTS), list = aShuffle(opts).slice(0, 6), t = aInt(0, list.length - 1), id = aKbId();
    return {
      key: 'select' + name + list.join('') + t,
      task: `Set <b>${esc(name)}</b> to <b>${esc(list[t])}</b>, then press <b>Apply</b>.`,
      html: `<div class="f"><label class="f-t" for="${id}">${esc(name)}</label><select id="${id}"><option value="">Choose one</option>${list.map(o => `<option>${esc(o)}</option>`).join('')}</select></div><div class="arc-acts"><button type="button" class="btn solid" data-act="go">Apply</button><button type="button" class="btn" data-act="no">Reset</button></div>`,
      wire(root, fin) { root.onclick = e => { const b = e.target.closest('[data-act]'); if (!b) return; if (b.dataset.act === 'no') return fin(false, 'You pressed Reset.'); const v = root.querySelector('select').value; fin(v === list[t], v ? `You chose ${v}.` : 'Nothing was chosen.') } },
      how: `Tab to the list. Press the arrow keys to change the value, or type the first letters of the option. Then Tab to Apply and press Enter.`,
    };
  },
  menu() {
    const items = aShuffle(A_KB_MENUS).slice(0, 5), t = aInt(0, 4);
    return {
      key: 'menu' + items.join(''),
      task: `Open the <b>Account</b> menu and choose <b>${esc(items[t])}</b>.`,
      html: `<div class="arc-kbmenu"><button type="button" class="btn" aria-haspopup="menu" aria-expanded="false" data-m="btn">Account</button><div class="arc-kbpop" role="menu" aria-label="Account" hidden>${items.map((o, i) => `<button type="button" role="menuitem" tabindex="-1" data-i="${i}">${esc(o)}</button>`).join('')}</div></div>`,
      wire(root, fin) {
        const btn = root.querySelector('[data-m=btn]'), pop = root.querySelector('.arc-kbpop'), its = [...pop.children];
        const open = (i = 0) => { pop.hidden = false; btn.setAttribute('aria-expanded', 'true'); its[i].focus() }, close = () => { pop.hidden = true; btn.setAttribute('aria-expanded', 'false'); btn.focus() };
        btn.onclick = () => pop.hidden ? open() : close();
        btn.onkeydown = e => { if (e.key === 'ArrowDown') { e.preventDefault(); open(0) } else if (e.key === 'ArrowUp') { e.preventDefault(); open(its.length - 1) } };
        pop.onkeydown = e => { const i = its.indexOf(document.activeElement); if (e.key === 'ArrowDown') { e.preventDefault(); its[(i + 1) % its.length].focus() } else if (e.key === 'ArrowUp') { e.preventDefault(); its[(i + its.length - 1) % its.length].focus() } else if (e.key === 'Home') { e.preventDefault(); its[0].focus() } else if (e.key === 'End') { e.preventDefault(); its[its.length - 1].focus() } else if (e.key === 'Escape') { e.preventDefault(); close() } };
        its.forEach(b => b.onclick = () => fin(+b.dataset.i === t, `You chose ${items[+b.dataset.i]}.`));
      },
      how: `Focus the Account button and press Enter, Space or the Down arrow to open it. Use the arrow keys to move through the items, press Enter on the one you want, and press Escape to close a menu without choosing.`,
    };
  },
  skip() {
    const nav = aShuffle(A_KB_NAV).slice(0, aInt(5, 7)), main = aPick(A_KB_MAIN);
    return {
      key: 'skip' + nav.join('') + main, skip: true,
      task: `Get to <b>${esc(main)}</b> in the main content without tabbing through every menu link. You get two Tab presses.`,
      html: `<a href="#" class="arc-skip" data-skip>Skip to main content</a><nav aria-label="Main" class="arc-kbnav">${nav.map(n => `<a href="#" data-nav>${esc(n)}</a>`).join('')}</nav><main tabindex="-1" id="kbmain"><h3>Welcome back</h3><p class="note">Everything you need is right here.</p><button type="button" class="btn solid" data-target>${esc(main)}</button></main>`,
      wire(root, fin, st) {
        root.querySelectorAll('a[href="#"]').forEach(a => a.onclick = e => { e.preventDefault(); if (a.dataset.skip !== undefined) root.querySelector('main').focus() });
        root.querySelector('[data-target]').addEventListener('focus', () => fin(st.tabs <= 2, st.tabs <= 2 ? '' : `It took ${st.tabs} Tab presses.`));
      },
      how: `The first link on a page can be a skip link that stays hidden until it gets focus. Press Tab once to see it, press Enter to jump to the main content, then press Tab again to reach the button. Without it you would tab through every menu link first.`,
    };
  },
  slider() {
    const name = aPick(['Volume', 'Brightness', 'Text size', 'Zoom']), cur = aInt(0, 10), t = (() => { let v; do { v = aInt(0, 10) } while (Math.abs(v - cur) < 3); return v })(), id = aKbId();
    return {
      key: 'slider' + name + cur + t,
      task: `Set <b>${esc(name)}</b> to <b>${t}</b>, then press <b>Apply</b>. The value is shown beside the slider.`,
      html: `<div class="f"><label class="f-t" for="${id}">${esc(name)}</label><div class="arc-kbslide"><input type="range" id="${id}" min="0" max="10" step="1" value="${cur}"><output for="${id}" data-o>${cur}</output></div></div><div class="arc-acts"><button type="button" class="btn solid" data-act="go">Apply</button><button type="button" class="btn" data-act="no">Reset</button></div>`,
      wire(root, fin) {
        const r = root.querySelector('input'), o = root.querySelector('[data-o]'); r.addEventListener('input', () => { o.textContent = r.value });
        root.onclick = e => { const b = e.target.closest('[data-act]'); if (!b) return; if (b.dataset.act === 'no') return fin(false, 'You pressed Reset.'); fin(+r.value === t, `You set it to ${r.value}.`) };
      },
      how: `Tab to the slider. The Right and Up arrow keys raise the value by one step and Left and Down lower it. Home jumps to the minimum and End to the maximum. Then Tab to Apply and press Enter.`,
    };
  },
  accordion() {
    const names = aShuffle(['Shipping', 'Returns', 'Payment', 'Warranty', 'Sizing']).slice(0, 4), t = aInt(0, 3), id = aKbId();
    return {
      key: 'accordion' + names.join('') + t,
      task: `Open <b>${esc(names[t])}</b>, then press the <b>Mark as read</b> button inside it.`,
      html: `<div class="arc-kbacc">${names.map((n, i) => `<h3><button type="button" aria-expanded="false" aria-controls="${id}p${i}" data-i="${i}">${esc(n)}</button></h3><div id="${id}p${i}" role="region" aria-label="${esc(n)}" hidden><p class="note">Details about ${esc(n.toLowerCase())}.</p><button type="button" class="btn" data-read="${i}">Mark as read</button></div>`).join('')}</div>`,
      wire(root, fin) {
        root.querySelectorAll('[aria-expanded]').forEach(b => b.onclick = () => { const open = b.getAttribute('aria-expanded') === 'true'; b.setAttribute('aria-expanded', !open); root.querySelector('#' + b.getAttribute('aria-controls')).hidden = open });
        root.querySelectorAll('[data-read]').forEach(b => b.onclick = () => fin(+b.dataset.read === t, `You marked ${names[+b.dataset.read]} as read.`));
      },
      how: `Each heading is a button. Tab to the one you want and press Enter or Space to expand it. Collapsed panels are skipped by Tab, so after it opens, press Tab once to reach the button inside.`,
    };
  },
  tabs() {
    const set = aPick(A_KB_TABS), t = aInt(1, 3), id = aKbId();
    return {
      key: 'tabs' + set.join('') + t,
      task: `Open the <b>${esc(set[t])}</b> tab. Press Enter or Space to choose a tab.`,
      html: `<div role="tablist" aria-label="Sections" class="arc-kbtabs">${set.map((x, i) => `<button type="button" role="tab" id="${id}t${i}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-i="${i}">${esc(x)}</button>`).join('')}</div><div role="tabpanel" class="arc-kbpanel" tabindex="0" aria-live="polite"><p class="note" data-p>This is the ${esc(set[0])} panel.</p></div>`,
      wire(root, fin) {
        const tabs = [...root.querySelectorAll('[role=tab]')], sel = i => { tabs.forEach((b, j) => { b.setAttribute('aria-selected', j === i); b.tabIndex = j === i ? 0 : -1 }); root.querySelector('[data-p]').textContent = `This is the ${set[i]} panel.`; if (i === t) fin(true, '') };
        tabs.forEach((b, i) => { b.onclick = () => sel(i); b.onkeydown = e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : e.key === 'Home' ? 'h' : e.key === 'End' ? 'e' : 0; if (!d) return; e.preventDefault(); const n = d === 'h' ? 0 : d === 'e' ? tabs.length - 1 : (i + d + tabs.length) % tabs.length; tabs[n].focus() } });
      },
      how: `Only the selected tab is in the Tab order, so Tab lands on the tab list once. The Left and Right arrow keys move between tabs, and Enter or Space opens the one that has focus.`,
    };
  },
};
aDef({
  id: 'keyboard-only', time: 15, cat: 'access', name: 'Keyboard Only', points: 120, diff: true, about: 'The mouse is off. Finish the task with the keyboard alone.',
  how: 'Each round shows a small interface and a task. The mouse does not work here, as for many people who cannot use one. Use Tab and Shift+Tab to move, Space and Enter to press things, and the arrow keys inside groups, lists and menus. If you are stuck, use Show me how.',
  make(level) {
    const name = aPick([['toggle', 'select'], ['radio', 'tabs', 'slider'], ['menu', 'skip', 'accordion']][level - 1]), T = A_KB_TASKS[name]();
    return {
      key: T.key,
      build(host, done) {
        host.innerHTML = `<p class="arc-q">${T.task}</p><div class="arc-kbwrap"><div class="arc-kb" tabindex="-1" aria-label="Practice interface">${T.html}</div></div><p class="arc-kbmsg note" role="status"></p><p><button type="button" class="btn" data-stuck>Show me how</button></p>`;
        const kb = $('.arc-kb', host), wrap = $('.arc-kbwrap', host), msg = $('.arc-kbmsg', host), st = { tabs: 0 }; let over = false;
        const fin = (ok, why) => { if (over) return; over = true; done({ ok, explain: `<p>${ok ? '' : why + ' '}${T.how}</p>${aSrc({ tabs: 'apg-tabs', radio: 'apg-radio', menu: 'apg-menu-button', slider: 'apg-slider', accordion: 'apg-accordion' }[name])}` }) };
        wrap.addEventListener('mousedown', e => { e.preventDefault(); msg.textContent = 'The mouse is off in this game. Press Tab to move to the first control.'; kb.focus({ preventScroll: true }) });
        kb.addEventListener('keydown', e => { if (e.key === 'Tab') st.tabs++ }, true);
        T.wire(kb, fin, st);
        $('[data-stuck]', host).onclick = () => fin(false, 'You asked for help.');
        kb.focus({ preventScroll: true });
      }
    };
  }
});

/* ============ Colorblind Lens ============ */
const A_CVD_TYPES = ['protanopia', 'deuteranopia', 'tritanopia'];
const aInk = h => ratio(h, '#FFFFFF') >= ratio(h, '#000000') ? '#FFFFFF' : '#000000';
function aCvdSet(type, level) {
  const near = [10, 11, 12][level - 1], far = [45, 36, 28][level - 1], rnd = () => aHex(aHsl(aInt(0, 359), aInt(45, 90), aInt(32, 68)));
  const sim = h => simHex(h, type), d = (a, b) => deltaE(sim(a), sim(b));
  for (let t = 0; t < 6000; t++) {
    const a = rnd(), b = rnd();
    if (deltaE(a, b) < far || d(a, b) > near) continue;
    const rest = []; for (let k = 0; k < 400 && rest.length < 2; k++) { const c = rnd(); if (d(c, a) > 30 && d(c, b) > 30 && rest.every(r => d(r, c) > 30) && deltaE(c, a) > 20 && deltaE(c, b) > 20) rest.push(c) }
    if (rest.length === 2) return [a, b, ...rest];
  }
  return null;
}
const A_STATUS = [
  ['Payments', 'Search', 'Sign in', 'Uploads'], ['Kitchen', 'Bar', 'Patio', 'Takeout'], ['Line 1', 'Line 2', 'Line 3', 'Line 4'], ['Server A', 'Server B', 'Server C', 'Server D'],
  ['Library', 'Gym', 'Lab', 'Cafe'], ['Flight 208', 'Flight 410', 'Flight 77', 'Flight 311'],
];
const A_STATUS_WORDS = [['Good', '#15803D', '✓'], ['Slow', '#B45309', '▲'], ['Down', '#B91C1C', '✕']];
const A_ACCESS_LENS = {};
aDef({
  id: 'colorblind-lens', time: 5, cat: 'access', name: 'Colorblind Lens', points: 100, diff: true, about: 'Spot the colors and designs that fail for people with color vision differences.',
  how: 'You get a type of color blindness, such as deuteranopia (no green cones). Some rounds show four colors and ask which two look almost the same to that person. Others ask which design still works when color is not enough. Red-green color vision differences affect about 1 in 12 men and 1 in 200 women of Northern European ancestry.',
  make(level) {
    const r = Math.random(), kind = r < .5 ? 'pair' : r < .75 ? 'status' : 'legend', type = kind === 'pair' ? aPick(A_CVD_TYPES) : aPick(['protanopia', 'deuteranopia']), c = CVD[type], who = `${c.label} (${c.about})`;
    if (kind === 'pair') {
      const cols = aCvdSet(type, level);
      if (cols) {
        const order = aShuffle([0, 1, 2, 3]), sw = order.map(i => cols[i]), ans = [order.indexOf(0), order.indexOf(1)].sort();
        return {
          key: cols.join('') + type,
          build(host, done) {
            host.innerHTML = `<p class="arc-q">With <b>${esc(who)}</b>, which <b>two</b> colors look alike?</p><div class="arc-opts sw big">${sw.map((h, i) => `<button type="button" class="arc-sw" data-i="${i}" aria-pressed="false" aria-label="Color ${i + 1}, ${h}" style="background:${h};color:${aInk(h)}"><span aria-hidden="true">${i + 1}</span></button>`).join('')}</div><p class="note">Choose two colors.</p>`;
            const sel = []; host.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
              const i = +b.dataset.i, k = sel.indexOf(i); if (k >= 0) { sel.splice(k, 1); b.setAttribute('aria-pressed', 'false'); return } if (sel.length >= 2) return; sel.push(i); b.setAttribute('aria-pressed', 'true');
              if (sel.length === 2) { const got = sel.slice().sort(), ok = got[0] === ans[0] && got[1] === ans[1]; done({ ok, explain: `<p>Colors ${ans[0] + 1} and ${ans[1] + 1} are the pair. With ${esc(c.label.toLowerCase())} they become the nearly identical colors below, so color alone cannot tell them apart.</p><div class="arc-opts sw">${sw.map(h => `<span class="arc-sw show" style="background:${simHex(h, type)}"></span>`).join('')}</div>${aSrc('nih-cvd')}` }) }
            });
          }
        };
      }
    }
    if (type === 'tritanopia') return A_ACCESS_LENS.make(level);
    const rows = aPick(A_STATUS).slice(0, 3), stat = rows.map(() => aInt(0, 2)), flip = aSide();
    const bad = `<div class="arc-stat-list">${rows.map((n, i) => `<div><span>${esc(n)}</span><span class="dot" style="background:${A_STATUS_WORDS[stat[i]][1]}"></span></div>`).join('')}</div>`;
    const good = `<div class="arc-stat-list">${rows.map((n, i) => { const w = A_STATUS_WORDS[stat[i]]; return `<div><span>${esc(n)}</span><span class="tag" style="color:${w[1]};border-color:${w[1]}">${w[2]} ${w[0]}</span></div>` }).join('')}</div>`;
    const lines = (dash) => `<svg viewBox="0 0 240 120" width="100%" role="img" aria-hidden="true"><rect width="240" height="120" fill="#fff"/><path d="M10 100 L70 70 L130 78 L190 40 L230 30" fill="none" stroke="#B91C1C" stroke-width="3"/><path d="M10 90 L70 60 L130 50 L190 74 L230 66" fill="none" stroke="#15803D" stroke-width="3" ${dash ? 'stroke-dasharray="8 5"' : ''}/>${dash ? '<text x="196" y="26" font-size="11" fill="#7F1D1D" font-family="sans-serif">Sales</text><text x="196" y="84" font-size="11" fill="#14532D" font-family="sans-serif">Costs</text>' : ''}</svg>${dash ? '' : '<p class="arc-leg"><span style="color:#B91C1C">■ Sales</span> <span style="color:#15803D">■ Costs</span></p>'}`;
    const useLegend = kind === 'legend', badH = useLegend ? lines(false) : bad, goodH = useLegend ? lines(true) : good;
    return {
      key: kind + type + rows.join('') + stat.join(''),
      build(host, done) {
        const pair = flip ? [goodH, badH] : [badH, goodH], ans = flip ? 0 : 1;
        aPicks(host, `Which ${useLegend ? 'chart' : 'status list'} works with <b>${esc(who)}</b>?`, pair.map(h => `<div class="arc-miniui">${h}</div>`), ans, () => `<p>Design ${ans + 1} works. ${useLegend ? 'The lines differ by dash pattern and have labels at their ends, so nobody has to tell red from green.' : 'Each status has a word and a shape next to its color.'} The other uses red and green alone, and for ${esc(c.label.toLowerCase())} those colors can look alike. Color should never be the only way to show something.</p>${aSrc('wcag-141')}`, done);
      }
    };
  }
});

Object.assign(A_ACCESS_LENS, aMini('colorblind-lens'));

/* ============ Tap Target Trial ============ */
function aTapLoop(arena, badge, level) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (calm || !arena.dataset.shake) return;
  const amp = [6, 10, 14][level - 1]; badge.hidden = false;
  /* the shake never pauses until the round ends, the way a tremor does not */
  const step = () => {
    if (!arena.isConnected || arena.dataset.done) { arena.style.transform = ''; return }
    arena.style.transform = `translate(${(Math.random() * 2 - 1) * amp}px,${(Math.random() * 2 - 1) * amp}px)`;
    setTimeout(() => requestAnimationFrame(step), 70);
  };
  requestAnimationFrame(step);
}
aDef({
  id: 'tap-target-trial', time: 6, cat: 'access', name: 'Tap Target Trial', points: 200, diff: true, about: 'Hit small buttons, sometimes with shaky hands. Feel why target size matters.',
  how: 'You are told which icon to tap. The buttons get smaller and closer together on harder levels. With Shaky hands on, which is the default, the screen never stops jittering, the way a hand tremor can make a finger drift. Many people have tremors, limited movement, or use a phone one-handed on a bus. This game gives extra points because it is hard on purpose.',
  make(level) {
    const size = [48, 32, 24][level - 1], gap = [16, 8, 4][level - 1], icons = aShuffle(DATA.filter(e => e.type === 'icon' && e.set === 'Lucide')).slice(0, 6), t = aInt(0, 5), sizes = icons.map((_, i) => i === t ? size : size + aPick([0, 4, 8, 12]));
    return {
      key: icons.map(i => i.id).join('') + t + level,
      build(host, done) {
        const tremor = aLoad().tremor !== false && !matchMedia('(prefers-reduced-motion: reduce)').matches;
        host.innerHTML = `<p class="arc-q">Tap the <b>${esc(icons[t].name)}</b> icon.</p><div class="arc-tapwrap"><div class="arc-tap" style="gap:${gap}px" ${tremor ? 'data-shake="1"' : ''}>${icons.map((ic, i) => `<button type="button" class="arc-tapb" data-i="${i}" style="width:${sizes[i]}px;height:${sizes[i]}px" aria-label="${esc(ic.name)}">${ic.svg.replace('<svg', '<svg width="20" height="20" aria-hidden="true"')}</button>`).join('')}</div></div><p class="arc-tapbadge note" role="status" hidden>Shaky hands: the screen keeps moving until you tap.</p><label class="chk"><input type="checkbox" id="tt-shake" ${aLoad().tremor !== false ? 'checked' : ''}> Shaky hands, nonstop. Turn this off if movement bothers you.${matchMedia('(prefers-reduced-motion: reduce)').matches ? ' It is off because your device asks for reduced motion.' : ''}</label>`;
        const arena = $('.arc-tap', host), badge = $('.arc-tapbadge', host);
        $('#tt-shake', host).onchange = e => aSet('tremor', e.target.checked);
        host.querySelectorAll('.arc-tapb').forEach(b => b.onclick = () => {
          arena.dataset.done = '1'; arena.style.transform = ''; badge.hidden = true; const i = +b.dataset.i, ok = i === t; b.classList.add(ok ? 'right' : 'wrong'); host.querySelector(`[data-i="${t}"]`).classList.add('right');
          done({ ok, explain: `<p>The ${esc(icons[t].name)} button was <b>${size}px</b> wide. WCAG 2.2 Target Size (Minimum, level AA) asks for at least 24 by 24 CSS pixels, or enough space around a smaller target. Target Size (Enhanced, level AAA) asks for 44 by 44. Small targets packed tightly cause mistaps, and they are much harder for people with tremors, limited fine motor control or large fingers. Space around a target counts too.</p>${aSrc(['wcag-258', 'wcag-255'])}` });
        });
        aTapLoop(arena, badge, level);
      }
    };
  }
});

/* ============ Contrast Doctor ============ */
const A_DOC_KINDS = [
  { id: 'body', req: 4.5, label: 'normal body text', sample: (t, c) => `<p style="margin:0;font:400 16px/1.5 Inter,system-ui,sans-serif;color:${c}">${esc(t.sub)} ${esc(t.title)}.</p>` },
  { id: 'large', req: 3, label: 'a large heading (28px bold)', sample: (t, c) => `<p style="margin:0;font:700 28px/1.2 Inter,system-ui,sans-serif;color:${c}">${esc(t.title)}</p>` },
  { id: 'ui', req: 3, label: 'a button outline and icon (a user interface part; its text is already fine)', sample: (t, c, bg) => `<span style="display:inline-flex;align-items:center;gap:8px;height:48px;padding:0 20px;border:2px solid ${c};border-radius:8px;color:${aInk(bg)};font:600 16px Inter,system-ui,sans-serif"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>${esc(t.cta)}</span>` },
];
aDef({
  id: 'contrast-doctor', time: 10, cat: 'access', name: 'Contrast Doctor', points: 120, diff: true, about: 'Fix failing text colors with the smallest change that passes.',
  how: 'The text color on this page fails WCAG contrast. Move the slider to change its lightness until it passes, then press Check. Make the smallest change you can: the color should stay close to the original. Normal text needs 4.5:1. Large text and interface parts need 3:1. Easy shows the ratio live. Medium and hard do not.',
  make(level) {
    const k = aPick(A_DOC_KINDS), t = aPick(AUI.topics), dark = Math.random() < .35, hue = aInt(0, 359), sat = aInt(35, 85);
    const bgL = dark ? aInt(8, 18) : aInt(92, 98), bg = aHex(aHsl(hue, aInt(15, 55), bgL)), dir = dark ? 1 : -1, col = l => aHex(aHsl(hue, sat, l));
    let start = null;
    for (let tries = 0; tries < 200 && start === null; tries++) { const l = dark ? aInt(22, 48) : aInt(52, 80), r = ratio(col(l), bg); if (r < k.req - .5 && r > 1.4) start = l }
    if (start === null) start = dark ? 35 : 65;
    let need = start; while (need >= 0 && need <= 100 && ratio(col(need), bg) < k.req) need += dir;
    const tol = [18, 12, 8][level - 1];
    return {
      key: bg + hue + sat + k.id + start,
      build(host, done) {
        host.innerHTML = `<p class="arc-q">Fix this ${k.label} with the smallest change.${level === 1 ? ` Needs <b>${k.req}:1</b>.` : ''}</p><div class="arc-sample doc" style="background:${bg}" id="cd-sample">${k.sample(t, col(start), bg)}</div><div class="f"><label class="f-t" for="cd-l">Text lightness</label><input type="range" id="cd-l" min="0" max="100" step="1" value="${start}" aria-describedby="cd-r"><output id="cd-r" class="mono" for="cd-l">${level === 1 ? `${fmtRatio(ratio(col(start), bg))}:1` : 'Hidden'}</output></div><p><button type="button" class="btn solid" id="cd-check">Check</button></p>`;
        const sl = $('#cd-l', host), draw = () => { const c = col(+sl.value); $('#cd-sample', host).innerHTML = k.sample(t, c, bg); if (level === 1) $('#cd-r', host).textContent = `${fmtRatio(ratio(c, bg))}:1` };
        sl.oninput = draw;
        $('#cd-check', host).onclick = () => {
          const l = +sl.value, r = ratio(col(l), bg), passes = r >= k.req, close = Math.abs(l - need) <= tol, ok = passes && close;
          done({ ok, explain: `<p>${passes ? (close ? '' : `It passes at ${fmtRatio(r)}:1, but you changed it more than needed, so the color drifted from the original. `) : `It is ${fmtRatio(r)}:1 and needs ${k.req}:1. `}The color just passes at a lightness of about <b>${need}</b> (started at ${start}). For ${k.label}, ${k.req}:1 is the WCAG AA minimum.</p>${aSrc(k.id === 'ui' ? 'wcag-1411' : 'wcag-143')}` });
        };
      }
    };
  }
});

/* ============ Audit the Page ============ */
const A_AUD_ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';
const A_AUD = [
  { id: 'alt', name: 'Team photo', why: 'The image has no alt text, so a screen reader user gets nothing.', bad: ['<span class="arc-img"></span>', '<img src="team.jpg">'], good: ['<span class="arc-img"></span>', '<img src="team.jpg" alt="The team at the 2026 offsite">'] },
  { id: 'iconbtn', name: 'Bell button', why: 'An icon-only button has no accessible name.', bad: [`<span class="arc-ibtn">${A_AUD_ICON}</span>`, '<button><svg>...</svg></button>'], good: [`<span class="arc-ibtn">${A_AUD_ICON}</span>`, '<button aria-label="Notifications"><svg aria-hidden="true">...</svg></button>'] },
  { id: 'link', name: 'Link', why: '"Click here" says nothing out of context. Links should describe where they go.', bad: ['<span class="arc-mocklink">Click here</span>', '<a href="/pricing">Click here</a>'], good: ['<span class="arc-mocklink">Read the pricing guide</span>', '<a href="/pricing">Read the pricing guide</a>'] },
  { id: 'label', name: 'Email field', why: 'The field uses a placeholder as its only label. The hint disappears as soon as you type, is usually low contrast, and is not a dependable accessible name. Use a visible label.', bad: ['<span class="arc-fld">Email</span>', '<input placeholder="Email">'], good: ['<span class="arc-fldl">Email</span><span class="arc-fld"></span>', '<label for="e">Email</label><input id="e">'] },
  { id: 'contrast', name: 'Caption text', why: 'The gray text is about 2.5:1 on white. Normal text needs 4.5:1.', bad: ['<span style="color:#A3A3A3;font:400 16px Inter,system-ui,sans-serif">Updated 3 days ago</span>', 'color: #A3A3A3'], good: ['<span style="color:#525252;font:400 16px Inter,system-ui,sans-serif">Updated 3 days ago</span>', 'color: #525252'] },
  { id: 'heading', name: 'Section titles', why: 'The page jumps from h1 to h4. Skipped levels make the outline that screen reader users navigate by confusing. Headings should follow the page structure.', bad: ['<b class="arc-h1">Our plans</b><b class="arc-h4">Compare options</b>', '<h1>Our plans</h1><h4>Compare options</h4>'], good: ['<b class="arc-h1">Our plans</b><b class="arc-h4">Compare options</b>', '<h1>Our plans</h1><h2>Compare options</h2>'] },
  { id: 'focus', name: 'Button when focused', why: 'The focus outline is removed, so keyboard users cannot see where they are.', bad: ['<span class="arc-fbtn">Save</span>', 'button:focus { outline: none; }'], good: ['<span class="arc-fbtn ring">Save</span>', 'button:focus-visible { outline: 2px solid; }'] },
  { id: 'target', name: 'Close icon', why: 'The target is 16px wide with no space around it. WCAG 2.2 AA asks for 24px (or spacing), and 44px is the enhanced size.', bad: ['<span class="arc-tiny" style="width:16px;height:16px">✕</span>', 'width: 16px; height: 16px;'], good: ['<span class="arc-tiny" style="width:44px;height:44px">✕</span>', 'width: 44px; height: 44px;'] },
  { id: 'error', name: 'Form error', why: 'The error is shown only with a red border. Color alone is not enough.', bad: ['<span class="arc-fld" style="border-color:#B91C1C"></span>', 'input.error { border-color: red; }'], good: ['<span class="arc-fld" style="border-color:#B91C1C"></span><span class="arc-err">✕ Enter a valid email</span>', '<p role="alert">Enter a valid email</p>'] },
  { id: 'video', name: 'Hero video', why: 'It autoplays and loops with no way to pause. Moving content that lasts over 5 seconds needs a pause control.', bad: ['<span class="arc-vid">▶ Playing</span>', '<video autoplay loop muted>'], good: ['<span class="arc-vid">Ⅱ Pause</span>', '<video controls>'] },
  { id: 'div', name: 'Submit button', why: 'It is a div with a click handler, so it cannot be reached or pressed with the keyboard.', bad: ['<span class="arc-fbtn">Submit</span>', '<div class="btn" onclick="send()">Submit</div>'], good: ['<span class="arc-fbtn">Submit</span>', '<button type="submit">Submit</button>'] },
  { id: 'table', name: 'Price table', why: 'The header cells are plain td cells, so screen readers cannot tie data to its heading.', bad: ['<span class="arc-tab"><b>Plan</b><b>Price</b><i>Pro</i><i>$12</i></span>', '<tr><td>Plan</td><td>Price</td></tr>'], good: ['<span class="arc-tab"><b>Plan</b><b>Price</b><i>Pro</i><i>$12</i></span>', '<tr><th scope="col">Plan</th><th scope="col">Price</th></tr>'] },
  { id: 'clip', name: 'Notice text', why: 'The text sits in a fixed height box with hidden overflow, so it is cut off when people enlarge text.', bad: ['<span class="arc-clip">Your order ships in two to three days.</span>', 'height: 20px; overflow: hidden;'], good: ['<span class="arc-clip free">Your order ships in two to three days.</span>', 'min-height: 20px;'] },
  { id: 'zoom', name: 'Viewport tag', why: 'It blocks pinch zoom, which many low vision users rely on.', bad: ['<span class="arc-note">Pinch to zoom is off</span>', '<meta name="viewport" content="width=device-width, user-scalable=no">'], good: ['<span class="arc-note">Pinch to zoom works</span>', '<meta name="viewport" content="width=device-width, initial-scale=1">'] },
];
const A_AUD_SRC = { alt: ['wai-alt'], iconbtn: ['wcag-412'], link: ['wcag-244'], label: ['wai-forms', 'wcag-332'], contrast: ['wcag-143'], heading: ['wai-headings'], focus: ['wcag-247'], target: ['wcag-258'], error: ['wcag-141'], video: ['wcag-222'], div: ['wcag-412'], table: ['wai-tables'], clip: ['wcag-144'], zoom: ['wcag-144'] };
aDef({
  id: 'audit-the-page', time: 20, cat: 'access', name: 'Audit the Page', points: 150, diff: true, about: 'Parts of a web page, some with accessibility bugs. Flag the bugs.',
  how: 'The mini browser shows parts of a page, each with a few lines of its markup. Press Flag on the ones you think have a bug. Wrong flags turn red. Easy: 8 parts and 4 bugs. Medium: 10 parts and 5 bugs. Hard: 12 parts and 6 bugs, the markup is hidden until you press Show markup, and you only get two wrong flags.',
  make(level) {
    const parts = [8, 10, 12][level - 1], nb = [4, 5, 6][level - 1], maxWrong = [3, 3, 2][level - 1], picks = aShuffle(A_AUD).slice(0, parts), bugs = new Set(aShuffle(picks.map(p => p.id)).slice(0, nb)), topic = aPick(AUI.topics);
    return {
      key: level + [...bugs].sort().join('') + picks.map(p => p.id).sort().join(''),
      build(host, done) {
        host.innerHTML = `<p class="arc-q">Flag the ${nb} accessibility bugs on <b>${esc(topic.n)}</b>.</p><div class="arc-br"><div class="arc-brbar" aria-hidden="true"><i></i><i></i><i></i><span>example.com/${esc(topic.n.toLowerCase().replace(/[^a-z]+/g, '-'))}</span></div><div class="arc-brpage">${picks.map((p, i) => { const v = bugs.has(p.id) ? p.bad : p.good; return `<div class="arc-part" data-i="${i}"><div class="arc-parthead"><b>${esc(p.name)}</b><button type="button" class="arc-flag" aria-pressed="false" aria-label="Flag ${esc(p.name)} as a bug">Flag</button></div><div class="arc-demo">${v[0]}</div>${level === 3 ? `<button type="button" class="arc-src" aria-expanded="false" aria-label="Show markup for ${esc(p.name)}">Show markup</button><code hidden>${esc(v[1])}</code>` : `<code>${esc(v[1])}</code>`}<span class="arc-res" aria-live="polite"></span></div>` }).join('')}</div></div><p class="note" id="au-count">Found 0 of ${nb}. Wrong flags: 0 of ${maxWrong}.</p>`;
        let found = 0, wrong = 0, over = false;
        host.querySelectorAll('.arc-src').forEach(b => b.onclick = () => { const c = b.nextElementSibling, on = c.hidden; c.hidden = !on; b.setAttribute('aria-expanded', on); b.textContent = on ? 'Hide markup' : 'Show markup' });
        const finish = () => { over = true; picks.forEach((p, i) => { const part = $(`[data-i="${i}"]`, host), b = bugs.has(p.id); if (b && !part.classList.contains('hit')) { part.classList.add('missed'); $('.arc-res', part).textContent = 'Missed bug' } const c = $('code', part); if (c) c.hidden = false }); const list = picks.filter(p => bugs.has(p.id)); done({ ok: found === nb, explain: `<p>The ${nb} bugs were:</p><ul>${list.map(p => `<li><b>${esc(p.name)}</b>: ${esc(p.why)}</li>`).join('')}</ul>${aSrc(list.flatMap(p => A_AUD_SRC[p.id]))}` }) };
        host.querySelectorAll('.arc-flag').forEach(b => b.onclick = () => {
          if (over) return; const part = b.closest('.arc-part'), p = picks[+part.dataset.i]; if (b.getAttribute('aria-pressed') === 'true') return;
          b.setAttribute('aria-pressed', 'true'); b.disabled = true; const bug = bugs.has(p.id); part.classList.add(bug ? 'hit' : 'miss'); $('.arc-res', part).textContent = bug ? 'Bug found' : 'Not a bug';
          if (bug) found++; else wrong++; $('#au-count', host).textContent = `Found ${found} of ${nb}. Wrong flags: ${wrong} of ${maxWrong}.`;
          if (found === nb || wrong >= maxWrong) finish();
        });
      }
    };
  }
});
