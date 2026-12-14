/* ===== Arcade: Component Games ===== */
const A_STATE_INFO = {
  default: ['Default', 'The resting state, before anyone interacts with it.'],
  hover: ['Hover', 'The pointer is over it. A small change shows it can be used. Touch screens have no hover, so never hide anything behind it.'],
  focus: ['Focus', 'Keyboard focus. It needs a clearly visible ring, at least 3:1 against its surroundings.'],
  pressed: ['Pressed', 'The moment it is being pressed. It is usually a little darker or lower than hover.'],
  disabled: ['Disabled', 'Not available right now. It looks muted and cannot be used. Explain why nearby when you can.'],
  loading: ['Loading', 'Work is in progress. It shows progress and blocks repeat presses.'],
  selected: ['Selected', 'The current choice. It needs more than color to show it, such as a check, a line or a filled shape.'],
  error: ['Error', 'Something is wrong. Show it with text and an icon, not only a red color.'],
  filled: ['Filled', 'It holds a value the person entered.'],
};
const A_STATE_SRC = { focus: ['wcag-247', 'wcag-1411'], selected: ['wcag-141'], error: ['wcag-141'] };
const A_RING = 'outline:3px solid #1D4ED8;outline-offset:2px;';
const aSpin = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9" opacity=".9"/></svg>';
const A_COMP = {
  button: { name: 'button', states: ['default', 'hover', 'focus', 'pressed', 'disabled', 'loading'], draw(s, a) {
    const bg = s === 'disabled' ? '#E5E5E5' : s === 'hover' ? `color-mix(in srgb, ${a} 85%, #000)` : s === 'pressed' ? `color-mix(in srgb, ${a} 65%, #000)` : a, col = s === 'disabled' ? '#737373' : '#fff';
    return `<span style="display:inline-flex;align-items:center;gap:8px;min-height:44px;padding:0 20px;border-radius:999px;background:${bg};color:${col};font:600 16px Inter,system-ui,sans-serif;${s === 'focus' ? A_RING : ''}${s === 'pressed' ? 'box-shadow:inset 0 2px 4px rgba(0,0,0,.35);' : ''}">${s === 'loading' ? aSpin + 'Saving' : 'Save'}</span>`;
  } },
  input: { name: 'text field', states: ['default', 'hover', 'focus', 'filled', 'error', 'disabled'], draw(s, a) {
    const br = s === 'error' ? '#B91C1C' : s === 'hover' ? '#404040' : s === 'focus' ? '#1D4ED8' : '#737373', bg = s === 'disabled' ? '#F0F0F0' : '#fff', txt = s === 'filled' || s === 'error' ? 'ana@example' : 'Email', col = s === 'default' || s === 'hover' || s === 'focus' ? '#737373' : s === 'disabled' ? '#8A8A8A' : '#0A0A0A';
    return `<span style="display:grid;gap:4px;font-family:Inter,system-ui,sans-serif"><span style="display:flex;align-items:center;width:180px;height:44px;padding:0 12px;box-sizing:border-box;border:${s === 'focus' ? 2 : 1.5}px solid ${br};border-radius:8px;background:${bg};color:${col};font-size:16px;${s === 'focus' ? 'box-shadow:0 0 0 3px #BFDBFE;' : ''}">${txt}</span>${s === 'error' ? '<span style="font:600 12px Inter,sans-serif;color:#7F1D1D">✕ Enter a full email</span>' : ''}</span>`;
  } },
  checkbox: { name: 'checkbox', states: ['default', 'hover', 'focus', 'selected', 'disabled', 'error'], draw(s, a) {
    const on = s === 'selected', br = s === 'error' ? '#B91C1C' : s === 'hover' ? '#0A0A0A' : '#525252', bg = on ? '#0A0A0A' : s === 'disabled' ? '#E5E5E5' : s === 'hover' ? '#F0F0F0' : '#fff';
    return `<span style="display:inline-flex;align-items:center;gap:12px;font:500 16px Inter,system-ui,sans-serif;color:${s === 'disabled' ? '#8A8A8A' : '#0A0A0A'}"><span style="display:grid;place-items:center;width:24px;height:24px;box-sizing:border-box;border:2px solid ${s === 'disabled' ? '#BDBDBD' : br};border-radius:6px;background:${bg};color:#fff;font-size:15px;${s === 'focus' ? A_RING : ''}">${on ? '✓' : ''}</span>Remember me${s === 'error' ? '<span style="font:600 12px Inter,sans-serif;color:#7F1D1D">✕ Required</span>' : ''}</span>`;
  } },
  toggle: { name: 'toggle switch', states: ['default', 'hover', 'focus', 'selected', 'disabled'], draw(s, a) {
    const on = s === 'selected', bg = s === 'disabled' ? '#E5E5E5' : on ? a : s === 'hover' ? '#8A8A8A' : '#737373';
    return `<span style="display:inline-flex;align-items:center;gap:12px;font:500 16px Inter,system-ui,sans-serif;color:${s === 'disabled' ? '#8A8A8A' : '#0A0A0A'}"><span style="position:relative;width:48px;height:28px;border-radius:14px;background:${bg};${s === 'focus' ? A_RING : ''}"><span style="position:absolute;top:3px;${on ? 'right' : 'left'}:3px;width:22px;height:22px;border-radius:50%;background:${s === 'disabled' ? '#F5F5F5' : '#fff'}"></span></span>Notifications</span>`;
  } },
  tab: { name: 'tab', states: ['default', 'hover', 'focus', 'selected', 'disabled'], draw(s, a) {
    return `<span style="display:inline-flex;align-items:center;min-height:44px;padding:0 16px;font:600 16px Inter,system-ui,sans-serif;color:${s === 'disabled' ? '#8A8A8A' : s === 'selected' ? '#0A0A0A' : '#525252'};border-bottom:3px solid ${s === 'selected' ? a : 'transparent'};background:${s === 'hover' ? '#F0F0F0' : 'transparent'};${s === 'focus' ? A_RING : ''}">Billing</span>`;
  } },
  row: { name: 'list row', states: ['default', 'hover', 'focus', 'pressed', 'selected', 'disabled'], draw(s, a) {
    const bg = s === 'selected' ? `color-mix(in srgb, ${a} 14%, #fff)` : s === 'hover' ? '#F0F0F0' : s === 'pressed' ? '#E0E0E0' : '#fff';
    return `<span style="display:flex;align-items:center;gap:12px;width:200px;min-height:56px;padding:0 12px;box-sizing:border-box;border:1px solid #D4D4D4;border-radius:12px;background:${bg};font:500 16px Inter,system-ui,sans-serif;color:${s === 'disabled' ? '#8A8A8A' : '#0A0A0A'};${s === 'selected' ? `border-left:4px solid ${a};` : ''}${s === 'focus' ? A_RING : ''}"><span style="width:32px;height:32px;border-radius:50%;background:${s === 'disabled' ? '#E5E5E5' : a};opacity:.9"></span>Invoice 1042</span>`;
  } },
};
const A_COMP_IDS = Object.keys(A_COMP);
const aStateName = s => A_STATE_INFO[s][0];
const aTile = (c, s, a, scale = 1) => `<span class="arc-tilein" style="zoom:${scale}">${A_COMP[c].draw(s, a)}</span>`;

/* ============ Component States Bingo ============ */
aDef({
  id: 'component-states-bingo', time: 10, cat: 'know', name: 'Component States Bingo', points: 120, diff: true, about: 'Find every tile in the state that was called.',
  how: 'A card of nine components appears and a state is called, such as Disabled. Select every tile that is in that state, then press Bingo. Easy: one kind of component. Medium: three kinds. Hard: all kinds, and more look-alike states such as hover, pressed and focus.',
  make(level) {
    const a = aPick(AUI.accents), comps = aShuffle(A_COMP_IDS).slice(0, level === 1 ? 1 : level === 2 ? 3 : 6), pool = level === 3 ? ['hover', 'focus', 'pressed', 'selected', 'default'] : ['focus', 'disabled', 'selected', 'error', 'loading', 'filled', 'hover', 'default'];
    const supports = c => A_COMP[c].states, targets = [...new Set(comps.flatMap(c => supports(c).filter(s => pool.includes(s))))].filter(s => s !== 'default' || level === 3), target = aPick(targets), k = aInt(1, 3), tiles = [];
    const withT = comps.filter(c => supports(c).includes(target));
    for (let i = 0; i < k; i++) tiles.push({ c: aPick(withT), s: target });
    while (tiles.length < 9) { const c = aPick(comps), s = aPick(supports(c).filter(x => x !== target)); tiles.push({ c, s }) }
    const order = aShuffle(tiles.map((t, i) => i));
    return {
      key: target + a + level + tiles.map(t => t.c + t.s).join('.'),
      build(host, done) {
        host.innerHTML = `<p class="arc-q">Select every <b>${esc(aStateName(target))}</b> tile.</p><div class="arc-bingo">${order.map((ti, n) => `<button type="button" class="arc-btile" data-t="${ti}" aria-pressed="false" aria-label="Tile ${n + 1}, ${A_COMP[tiles[ti].c].name}">${aTile(tiles[ti].c, tiles[ti].s, a)}</button>`).join('')}</div><p><button type="button" class="btn solid" id="bi-go">Bingo</button></p>`;
        const sel = new Set(); host.querySelectorAll('.arc-btile').forEach(b => b.onclick = () => { const i = +b.dataset.t; sel.has(i) ? sel.delete(i) : sel.add(i); b.setAttribute('aria-pressed', sel.has(i)) });
        $('#bi-go', host).onclick = () => {
          const want = new Set(tiles.map((t, i) => t.s === target ? i : -1).filter(i => i >= 0)), ok = want.size === sel.size && [...want].every(i => sel.has(i));
          host.querySelectorAll('.arc-btile').forEach(b => { const i = +b.dataset.t; if (want.has(i)) b.classList.add('right'); else if (sel.has(i)) b.classList.add('wrong') });
          done({ ok, explain: `<p>${want.size} tile${want.size > 1 ? 's were' : ' was'} in the ${esc(aStateName(target).toLowerCase())} state. ${esc(A_STATE_INFO[target][1])}${ok ? '' : ` You selected ${sel.size}.`}</p>${aSrc(A_STATE_SRC[target])}` });
        };
      }
    };
  }
});

/* ============ State Detective ============ */
const A_CONFUSE = { hover: ['focus', 'pressed'], focus: ['hover', 'selected'], pressed: ['hover', 'selected'], selected: ['focus', 'hover'], disabled: ['default', 'filled'], loading: ['disabled', 'pressed'], error: ['filled', 'focus'], filled: ['default', 'error'], default: ['disabled', 'hover'] };
aDef({
  id: 'state-detective', time: 4, cat: 'know', name: 'State Detective', points: 100, diff: true, about: 'Look closely and name the state this component is in.',
  how: 'One component is shown. Pick the state it is in. Easy: the choices are very different. Medium and hard: the wrong choices are states that look similar, so look at the border, the fill, the ring and the text.',
  make(level) {
    const c = aPick(A_COMP_IDS), st = aPick(A_COMP[c].states), a = aPick(AUI.accents), all = A_COMP[c].states.filter(s => s !== st), near = (A_CONFUSE[st] || []).filter(s => all.includes(s));
    const wrong = level === 1 ? aShuffle(all).slice(0, 3) : [...near, ...aShuffle(all.filter(s => !near.includes(s)))].slice(0, 3), opts = aShuffle([st, ...wrong]);
    return {
      key: c + st + a + level,
      build(host, done) {
        host.innerHTML = `<div class="arc-detective">${aTile(c, st, a, 1.4)}</div><p class="arc-q">What state is this ${esc(A_COMP[c].name)} in?</p><div class="arc-opts">${opts.map((o, i) => `<button type="button" class="btn" data-i="${i}">${esc(aStateName(o))}</button>`).join('')}</div>`;
        host.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i, ok = opts[i] === st; b.classList.add(ok ? 'right' : 'wrong'); host.querySelector(`[data-i="${opts.indexOf(st)}"]`).classList.add('right'); done({ ok, explain: `<p>It is the <b>${esc(aStateName(st).toLowerCase())}</b> state. ${esc(A_STATE_INFO[st][1])}</p>${aSrc(A_STATE_SRC[st])}` }) });
      }
    };
  }
});

/* ============ Missing State ============ */
const A_MISS_POOL = ['default', 'hover', 'focus', 'pressed', 'disabled', 'loading', 'selected', 'error', 'filled'];
aDef({
  id: 'missing-state', time: 4, cat: 'know', name: 'Missing State', points: 100, diff: true, about: 'A component spec is missing one state. Which one?',
  how: 'The set shows a component in each of its states, with one slot empty. Pick the state that belongs in the empty slot. A complete spec covers every state a person can meet. Easy: the other choices do not apply to this component. Hard: they are real states for other components.',
  make(level) {
    const c = aPick(A_COMP_IDS), a = aPick(AUI.accents), states = A_COMP[c].states, miss = aPick(states.filter(s => s !== 'default')), others = A_MISS_POOL.filter(s => !states.includes(s)), hard = level === 3 ? A_MISS_POOL.filter(s => s !== miss && !states.includes(s)) : others;
    const wrong = aShuffle(level === 1 ? others : hard.length >= 3 ? hard : others).slice(0, 3), opts = aShuffle([miss, ...wrong]), idx = states.indexOf(miss);
    return {
      key: c + miss + a + level,
      build(host, done) {
        host.innerHTML = `<p class="arc-q">Which state is missing from this ${esc(A_COMP[c].name)}?</p><div class="arc-specrow">${states.map((s, i) => `<div class="arc-spec${i === idx ? ' gap' : ''}"><div class="arc-specbox">${i === idx ? '<span aria-hidden="true">?</span><span class="sr">Missing state</span>' : aTile(c, s, a)}</div><span class="arc-speclab">${i === idx ? 'Missing' : esc(aStateName(s))}</span></div>`).join('')}</div><div class="arc-opts">${opts.map((o, i) => `<button type="button" class="btn" data-i="${i}">${esc(aStateName(o))}</button>`).join('')}</div>`;
        host.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i, ok = opts[i] === miss; b.classList.add(ok ? 'right' : 'wrong'); host.querySelector(`[data-i="${opts.indexOf(miss)}"]`).classList.add('right'); $('.arc-spec.gap .arc-specbox', host).innerHTML = aTile(c, miss, a); done({ ok, explain: `<p>The missing state is <b>${esc(aStateName(miss).toLowerCase())}</b>. ${esc(A_STATE_INFO[miss][1])}</p>${aSrc(A_STATE_SRC[miss])}` }) });
      }
    };
  }
});
