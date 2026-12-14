/* ===== Arcade: Craft Games (more) ===== */

/* ============ Dark Pattern Spotter ============ */
const aMB = (a, txt, o = {}) => `<span style="display:inline-flex;align-items:center;justify-content:center;min-height:${o.h || 44}px;padding:0 ${o.px || 16}px;border-radius:8px;font:${o.w || 600} ${o.sz || 14}px Inter,system-ui,sans-serif;${o.ghost ? `color:${o.c || '#525252'};${o.line ? 'border:1.5px solid #737373;' : ''}` : `background:${a};color:#fff`}">${txt}</span>`;
const aMBox = (inner, w) => `<div style="font:400 14px/1.45 Inter,system-ui,sans-serif;color:#0a0a0a;display:grid;gap:12px;${w ? `max-width:${w}px` : ''}">${inner}</div>`;
const A_DARK = [
  { id: 'confirmshaming', name: 'Confirmshaming', what: 'The decline option is worded to make you feel bad about saying no.', fix: 'Honest version: a neutral "No thanks".',
    bad: (t, a) => aMBox(`<b style="font-size:16px">Get 10% off your first order</b>${aMB(a, 'Yes, I want to save money')}${aMB(a, `No thanks, I like paying full price`, { ghost: 1 })}`),
    good: (t, a) => aMBox(`<b style="font-size:16px">Get 10% off your first order</b>${aMB(a, 'Get 10% off')}${aMB(a, 'No thanks', { ghost: 1, line: 1 })}`) },
  { id: 'urgency', name: 'False urgency', what: 'A countdown and scarcity claims push you to decide fast, and they reset or are invented.', fix: 'Honest version: real stock and delivery information.',
    bad: (t, a) => aMBox(`<b style="font-size:16px">${esc(t.title)}</b><span style="color:#B91C1C;font-weight:700">Only 2 left! Offer ends in 04:59</span><span style="color:#B91C1C">14 people are looking at this right now</span>${aMB(a, esc(t.cta))}`),
    good: (t, a) => aMBox(`<b style="font-size:16px">${esc(t.title)}</b><span style="color:#525252">In stock. Ships in 2 days.</span>${aMB(a, esc(t.cta))}`) },
  { id: 'hidden-costs', name: 'Hidden costs', what: 'Fees appear only at the last step, in tiny faint text.', fix: 'Honest version: the full price is shown up front.',
    bad: (t, a) => aMBox(`<div style="display:flex;justify-content:space-between"><span>Subtotal</span><b>$48.00</b></div><div style="display:flex;justify-content:space-between;font-size:11px;color:#A3A3A3"><span>Service and handling</span><span>$15.00</span></div><div style="display:flex;justify-content:space-between"><b>Total</b><b>$63.00</b></div>${aMB(a, 'Pay now')}`),
    good: (t, a) => aMBox(`<div style="display:flex;justify-content:space-between"><span>Subtotal</span><b>$48.00</b></div><div style="display:flex;justify-content:space-between"><span>Service and handling</span><span>$15.00</span></div><div style="display:flex;justify-content:space-between"><b>Total</b><b>$63.00</b></div>${aMB(a, 'Pay $63.00')}`) },
  { id: 'roach-motel', name: 'Roach motel', what: 'Joining takes one click, but leaving is buried or takes a phone call.', fix: 'Honest version: cancel is as easy to find as sign up.',
    bad: (t, a) => aMBox(`<b style="font-size:16px">${esc(t.n)} Plus</b>${aMB(a, 'Start now, one click')}<span style="font-size:11px;color:#A3A3A3">To cancel, call 1-800-555-0100 on Tuesdays from 9 to 10 a.m.</span>`),
    good: (t, a) => aMBox(`<b style="font-size:16px">${esc(t.n)} Plus</b>${aMB(a, 'Start now')}${aMB(a, 'Cancel anytime in Settings', { ghost: 1, line: 1 })}`) },
  { id: 'trick-question', name: 'Trick question', what: 'Double negatives make you tick the opposite of what you want.', fix: 'Honest version: a plain, positive choice, unchecked by default.',
    bad: (t, a) => aMBox(`<label style="display:flex;gap:12px;align-items:flex-start"><span style="flex:none;width:20px;height:20px;border:2px solid #404040;border-radius:4px"></span>Uncheck this box if you prefer not to not receive emails from us.</label>${aMB(a, 'Continue')}`),
    good: (t, a) => aMBox(`<label style="display:flex;gap:12px;align-items:flex-start"><span style="flex:none;width:20px;height:20px;border:2px solid #404040;border-radius:4px"></span>Send me emails about new features.</label>${aMB(a, 'Continue')}`) },
  { id: 'sneak', name: 'Sneak into basket', what: 'An extra paid item is already selected and easy to miss.', fix: 'Honest version: extras start unchecked.',
    bad: (t, a) => aMBox(`<div style="display:flex;justify-content:space-between"><span>${esc(t.title)}</span><b>$68</b></div><label style="display:flex;gap:12px;align-items:center"><span style="flex:none;width:20px;height:20px;border-radius:4px;background:#404040;color:#fff;display:grid;place-items:center;font-size:13px">✓</span><span>Add protection plan <b>+$19</b></span></label>${aMB(a, 'Checkout')}`),
    good: (t, a) => aMBox(`<div style="display:flex;justify-content:space-between"><span>${esc(t.title)}</span><b>$68</b></div><label style="display:flex;gap:12px;align-items:center"><span style="flex:none;width:20px;height:20px;border-radius:4px;border:2px solid #404040"></span><span>Add protection plan <b>+$19</b></span></label>${aMB(a, 'Checkout')}`) },
  { id: 'misdirection', name: 'Misdirection', what: 'Size and color steer you to the option the company wants, while the other choice fades away.', fix: 'Honest version: equal choices with equal weight.',
    bad: (t, a) => aMBox(`<b>We use cookies to track you across sites.</b>${aMB(a, 'Accept all', { h: 52, sz: 16 })}<span style="font-size:11px;color:#BDBDBD">Manage settings</span>`),
    good: (t, a) => aMBox(`<b>We use cookies to track you across sites.</b><div style="display:flex;gap:12px">${aMB(a, 'Accept all')}${aMB(a, 'Reject all')}</div>`) },
  { id: 'nagging', name: 'Nagging', what: 'The same request comes back again and again, with no way to say never.', fix: 'Honest version: let people say no for good.',
    bad: (t, a) => aMBox(`<b style="font-size:16px">Enjoying ${esc(t.n)}? Rate us now!</b>${aMB(a, 'Rate now')}${aMB(a, 'Remind me tomorrow', { ghost: 1 })}`),
    good: (t, a) => aMBox(`<b style="font-size:16px">Enjoying ${esc(t.n)}?</b>${aMB(a, 'Rate the app')}<div style="display:flex;gap:12px">${aMB(a, 'Not now', { ghost: 1, line: 1 })}${aMB(a, 'Never ask', { ghost: 1, line: 1 })}</div>`) },
  { id: 'disguised-ad', name: 'Disguised ads', what: 'Ads are styled to look like the real content or the real button.', fix: 'Honest version: ads are labeled and the real button is clear.',
    bad: (t, a) => aMBox(`<b style="font-size:16px">Download your file</b>${aMB('#15803D', 'Download now')}<span style="font-size:11px;color:#A3A3A3;text-decoration:underline">Save file</span>`),
    good: (t, a) => aMBox(`<b style="font-size:16px">Download your file</b>${aMB(a, 'Save file')}<div style="border:1px dashed #737373;border-radius:8px;padding:8px 12px"><span style="font-size:11px;color:#525252">Ad</span><div>Fast file cleaner</div></div>`) },
  { id: 'forced-continuity', name: 'Forced continuity', what: 'A free trial quietly turns into a paid plan, with the charge in fine print and no warning.', fix: 'Honest version: clear price and a reminder before charging.',
    bad: (t, a) => aMBox(`<b style="font-size:22px">Free for 7 days</b>${aMB(a, 'Start free trial')}<span style="font-size:10px;color:#BDBDBD">Then $79.99 per year, billed automatically.</span>`),
    good: (t, a) => aMBox(`<b style="font-size:22px">Free for 7 days</b><span>Then $79.99 per year. We will email you 3 days before you are charged.</span>${aMB(a, 'Start free trial')}`) },
];

/* second layouts for the best-known patterns, based on documented real cases (FTC "Bringing Dark Patterns to Light", CNIL cookie banner rulings) */
const A_DARK_ALT = {
  confirmshaming: { bad: (t, a) => aMBox(`<b style="font-size:16px">Never miss an update</b><span>Join the ${esc(t.n)} newsletter.</span>${aMB(a, 'Sign me up')}${aMB(a, 'No, I would rather stay uninformed', { ghost: 1 })}`),
    good: (t, a) => aMBox(`<b style="font-size:16px">Never miss an update</b><span>Join the ${esc(t.n)} newsletter.</span>${aMB(a, 'Sign me up')}${aMB(a, 'No thanks', { ghost: 1, line: 1 })}`) },
  urgency: { bad: (t, a) => aMBox(`<b style="font-size:16px">Your cart</b><span style="color:#B91C1C;font-weight:700">Hurry! Your cart is reserved for 04:59</span><span style="color:#B91C1C">Prices go up when the timer ends</span>${aMB(a, 'Check out now')}`),
    good: (t, a) => aMBox(`<b style="font-size:16px">Your cart</b><span style="color:#525252">Items in your cart are not reserved. Stock can change.</span>${aMB(a, 'Check out')}`) },
  'hidden-costs': { bad: (t, a) => aMBox(`<b style="font-size:16px">Concert ticket</b><div style="display:flex;justify-content:space-between"><span>Ticket</span><b>$40.00</b></div><span style="font-size:11px;color:#BDBDBD">Fees and taxes are added at payment.</span>${aMB(a, 'Continue')}`),
    good: (t, a) => aMBox(`<b style="font-size:16px">Concert ticket</b><div style="display:flex;justify-content:space-between"><span>Ticket</span><span>$40.00</span></div><div style="display:flex;justify-content:space-between"><span>Fees and taxes</span><span>$12.50</span></div><div style="display:flex;justify-content:space-between"><b>Total</b><b>$52.50</b></div>${aMB(a, 'Continue')}`) },
  'roach-motel': { bad: (t, a) => aMBox(`<b style="font-size:16px">Cancel ${esc(t.n)} Plus?</b><span>Wait. You will lose your saved items and 40% off.</span>${aMB(a, 'Keep my plan', { h: 52, sz: 16 })}<span style="font-size:11px;color:#A3A3A3;text-decoration:underline">Continue to cancel (step 1 of 6)</span>`),
    good: (t, a) => aMBox(`<b style="font-size:16px">Cancel ${esc(t.n)} Plus?</b><span>You keep access until the end of this month.</span><div style="display:flex;gap:12px">${aMB(a, 'Keep my plan', { ghost: 1, line: 1 })}${aMB(a, 'Cancel plan')}</div>`) },
  misdirection: { bad: (t, a) => aMBox(`<b>Your privacy</b><span>We and our partners store data on your device.</span>${aMB(a, 'Agree and continue', { h: 52, sz: 16 })}<span style="font-size:11px;color:#BDBDBD;text-decoration:underline">I decline non-essential purposes</span>`),
    good: (t, a) => aMBox(`<b>Your privacy</b><span>We and our partners store data on your device.</span><div style="display:flex;gap:12px">${aMB(a, 'Accept')}${aMB(a, 'Reject')}</div>`) },
};
for (const p of A_DARK) if (A_DARK_ALT[p.id]) p.alt = A_DARK_ALT[p.id];
aDef({
  id: 'dark-pattern-spotter', time: 5, cat: 'access', name: 'Dark Pattern Spotter', points: 120, diff: true, about: 'Spot the tricks that work against the people using them.',
  how: 'Some rounds show a screen and ask you to name the dark pattern from four choices. Others show two versions of the same screen and ask which one treats people honestly. Dark patterns, also called deceptive patterns, trick people into choices they did not mean to make.',
  make(level) {
    const p0 = aPick(A_DARK), v = p0.alt && Math.random() < .5 ? 1 : 0, p = v ? { ...p0, bad: p0.alt.bad, good: p0.alt.good } : p0, t = aPick(AUI.topics), a = aPick(AUI.accents), kind = level === 1 ? 'fair' : level === 3 ? 'name' : Math.random() < .5 ? 'name' : 'fair', flip = aSide();
    return {
      key: p0.id + v + kind + t.n + a,
      build(host, done) {
        if (kind === 'fair') {
          const pair = flip ? [p.bad, p.good] : [p.good, p.bad], ans = flip ? 1 : 0;
          return aPicks(host, 'Which screen is honest?', pair.map(f => `<div class="arc-miniui">${f(t, a)}</div>`), ans, () => `<p>Design ${'AB'[ans]} is the honest one. The other is <b>${esc(p.name)}</b>: ${esc(p.what)}</p>`, done);
        }
        const opts = aShuffle([p0, ...aShuffle(A_DARK.filter(x => x !== p0)).slice(0, 3)]);
        host.innerHTML = `<div class="arc-miniui arc-solo">${p.bad(t, a)}</div><p class="arc-q">Which dark pattern is this?</p><div class="arc-opts">${opts.map((o, i) => `<button type="button" class="btn" data-i="${i}">${esc(o.name)}</button>`).join('')}</div>`;
        host.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i, ok = opts[i] === p0; b.classList.add(ok ? 'right' : 'wrong'); host.querySelector(`[data-i="${opts.indexOf(p0)}"]`).classList.add('right'); done({ ok, explain: `<p>It is <b>${esc(p.name)}</b>. ${esc(p.what)} ${esc(p.fix)}</p>${aSrc([...(['urgency', 'disguised-ad', 'hidden-costs', 'roach-motel', 'sneak'].includes(p0.id) ? ['ftc-dark'] : []), 'edpb-dark'])}` }) });
      }
    };
  }
});

/* ============ Responsive Squeeze ============ */
/* Each layout draws a real mobile version at 200px. mode: good, shrunk (desktop layout squeezed), clipped (desktop widths, cut off), tight (stacked but cramped, subtle) */
const A_RS = {
  nav: { desk: 'a logo with five links in a row', render(m, a, t) {
    const links = ['Home', 'Shop', 'Journal', 'About', 'Contact'], logo = `<b style="font:800 16px Inter,sans-serif">${esc(t.n)}</b>`;
    if (m === 'good') return `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">${logo}<span style="display:grid;place-items:center;width:44px;height:44px;border:1.5px solid #404040;border-radius:8px" aria-hidden="true">☰</span></div>`;
    if (m === 'shrunk') return `<div style="display:flex;flex-wrap:wrap;gap:4px 6px;align-items:center">${logo}${links.map(l => `<span style="font:400 9px Inter,sans-serif">${l}</span>`).join('')}</div>`;
    if (m === 'clipped') return `<div style="display:flex;gap:16px;align-items:center;width:420px;white-space:nowrap">${logo}${links.map(l => `<span style="font:400 14px Inter,sans-serif">${l}</span>`).join('')}</div>`;
    return `<div style="display:flex;justify-content:space-between;align-items:center;gap:4px">${logo}<span style="display:grid;place-items:center;width:20px;height:20px;border:1px solid #404040;border-radius:4px;font-size:11px" aria-hidden="true">☰</span></div>`;
  } },
  cards: { desk: 'three cards side by side', render(m, a, t) {
    const card = (w, sz, pad) => `<div style="width:${w};border:1px solid #D4D4D4;border-radius:12px;padding:${pad}px;box-sizing:border-box"><div style="height:${m === 'shrunk' ? 24 : 48}px;border-radius:8px;background:${a}55"></div><div style="font:700 ${sz}px Inter,sans-serif;margin-top:8px;word-break:break-word">${esc(t.items[0])}</div><div style="font:400 ${m === 'good' ? sz : sz - 1}px Inter,sans-serif;color:#525252">${esc(t.meta[0])}</div></div>`;
    if (m === 'good') return `<div style="display:grid;gap:12px">${card('100%', 16, 12)}${card('100%', 16, 12)}</div>`;
    if (m === 'shrunk') return `<div style="display:flex;gap:4px">${card('33%', 8, 4)}${card('33%', 8, 4)}${card('33%', 8, 4)}</div>`;
    if (m === 'clipped') return `<div style="display:flex;gap:12px;width:560px">${card('180px', 15, 12)}${card('180px', 15, 12)}${card('180px', 15, 12)}</div>`;
    return `<div style="display:grid;gap:4px">${card('100%', 12, 4)}${card('100%', 12, 4)}</div>`;
  } },
  sidebar: { desk: 'a sidebar next to the main content', render(m, a, t) {
    const side = w => `<div style="width:${w};flex:none;display:grid;gap:8px;align-content:start;font:600 ${m === 'tight' ? 12 : 14}px Inter,sans-serif">${t.items.map(x => `<span style="padding:${m === 'tight' ? 2 : 8}px 0">${esc(x)}</span>`).join('')}</div>`, main = `<div style="min-width:0"><div style="font:700 16px Inter,sans-serif">${esc(t.title)}</div><div style="font:400 ${m === 'good' ? 16 : 14}px/1.5 Inter,sans-serif;color:#525252">${esc(t.sub)} ${esc(t.sub)}</div></div>`;
    if (m === 'good') return `<div style="display:grid;gap:12px"><div style="display:flex;gap:8px;overflow:hidden;font:600 16px Inter,sans-serif">${t.items.map((x, i) => `<span style="flex:none;min-height:44px;display:inline-flex;align-items:center;padding:0 12px;border-radius:999px;${i ? 'border:1.5px solid #737373' : `background:${a};color:#fff`}">${esc(x)}</span>`).join('')}</div>${main}</div>`;
    if (m === 'shrunk') return `<div style="display:flex;gap:8px">${side('45%')}<div style="font:400 11px/1.3 Inter,sans-serif;min-width:0;word-break:break-all">${esc(t.title)} ${esc(t.sub)}</div></div>`;
    if (m === 'clipped') return `<div style="display:flex;gap:16px;width:420px">${side('140px')}${main}</div>`;
    return `<div style="display:grid;gap:4px"><div style="display:flex;gap:4px;font:600 12px Inter,sans-serif">${t.items.map(x => `<span style="padding:2px 6px;border:1px solid #737373;border-radius:4px">${esc(x)}</span>`).join('')}</div>${main}</div>`;
  } },
  table: { desk: 'a table with four columns', render(m, a, t) {
    const rows = [0, 1, 2].map(i => [t.items[i], t.meta[i], t.stats[i][1], t.stats[i][0]]), heads = ['Item', 'When', 'Value', 'Type'];
    if (m === 'good') return `<div style="display:grid;gap:8px">${rows.slice(0, 2).map(r => `<div style="border:1px solid #D4D4D4;border-radius:12px;padding:12px;font:400 16px/1.5 Inter,sans-serif">${r.map((c, i) => `<div style="display:flex;justify-content:space-between;gap:8px"><span style="color:#525252">${heads[i]}</span><b>${esc(c)}</b></div>`).join('')}</div>`).join('')}</div>`;
    const sz = m === 'shrunk' ? 7 : m === 'tight' ? 11 : 14, w = m === 'clipped' ? 'width:460px;' : '';
    return `<table style="${w}border-collapse:collapse;font:400 ${sz}px Inter,sans-serif;table-layout:${m === 'clipped' ? 'auto' : 'fixed'};width:${m === 'clipped' ? '460px' : '100%'}"><tr>${heads.map(h => `<th style="text-align:left;padding:${m === 'tight' ? 2 : 4}px;border-bottom:1px solid #737373">${h}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td style="padding:${m === 'tight' ? 2 : 4}px;word-break:break-all">${esc(c)}</td>`).join('')}</tr>`).join('')}</table>`;
  } },
  form: { desk: 'two fields side by side and a small button', render(m, a, t) {
    const fld = (l, h) => `<div style="min-width:0"><div style="font:600 ${m === 'shrunk' ? 8 : m === 'good' ? 14 : 12}px Inter,sans-serif">${l}</div><div style="margin-top:4px;height:${m === 'tight' ? 24 : m === 'shrunk' ? 20 : 44}px;border:1px solid #737373;border-radius:6px;padding:0 8px;display:flex;align-items:center;font:400 ${m === 'shrunk' ? 8 : m === 'good' ? 16 : 14}px Inter,sans-serif;color:#525252;overflow:hidden">${h}</div></div>`;
    if (m === 'good') return `<div style="display:grid;gap:12px">${fld('First name', 'Ana')}${fld('Last name', 'Silva')}<span style="display:flex;justify-content:center;align-items:center;min-height:48px;border-radius:8px;background:${a};color:#fff;font:600 16px Inter,sans-serif">${esc(t.cta)}</span></div>`;
    if (m === 'clipped') return `<div style="display:flex;gap:12px;align-items:end;width:440px">${fld('First name', 'Ana')}${fld('Last name', 'Silva')}<span style="flex:none;display:inline-flex;align-items:center;height:44px;padding:0 20px;border-radius:8px;background:${a};color:#fff;font:600 14px Inter,sans-serif;white-space:nowrap">${esc(t.cta)}</span></div>`;
    if (m === 'shrunk') return `<div style="display:flex;gap:4px;align-items:end">${fld('First', 'Ana')}${fld('Last', 'Silva')}<span style="font:600 8px Inter,sans-serif;padding:6px;background:${a};color:#fff;border-radius:4px">${esc(t.cta).slice(0, 6)}</span></div>`;
    return `<div style="display:grid;gap:4px">${fld('First name', 'Ana')}${fld('Last name', 'Silva')}<span style="display:flex;justify-content:center;align-items:center;min-height:24px;border-radius:4px;background:${a};color:#fff;font:600 11px Inter,sans-serif">${esc(t.cta)}</span></div>`;
  } },
  pricing: { desk: 'three plan cards in a row', render(m, a, t) {
    const plan = (n, p, w, sz) => `<div style="width:${w};flex:none;box-sizing:border-box;border:1.5px solid ${n === 'Pro' ? a : '#D4D4D4'};border-radius:12px;padding:${m === 'tight' ? 8 : 12}px;font-family:Inter,sans-serif"><div style="font:700 ${sz}px Inter,sans-serif">${n}</div><div style="font:800 ${sz + 6}px Inter,sans-serif">${p}</div></div>`;
    if (m === 'good') return `<div style="display:grid;gap:12px">${plan('Pro', '$12', '100%', 16)}${plan('Free', '$0', '100%', 16)}</div>`;
    if (m === 'shrunk') return `<div style="display:flex;gap:2px">${plan('Free', '$0', '33%', 8)}${plan('Pro', '$12', '33%', 8)}${plan('Team', '$30', '33%', 8)}</div>`;
    if (m === 'clipped') return `<div style="display:flex;gap:12px;width:500px">${plan('Free', '$0', '150px', 16)}${plan('Pro', '$12', '150px', 16)}${plan('Team', '$30', '150px', 16)}</div>`;
    return `<div style="display:grid;gap:4px">${plan('Free', '$0', '100%', 12)}${plan('Pro', '$12', '100%', 12)}</div>`;
  } },
};
const A_RS_WHY = {
  shrunk: 'It keeps the desktop layout and squeezes everything smaller, so text and touch targets become too small to use.',
  clipped: 'It keeps the desktop widths, so part of the layout is cut off and people would have to scroll sideways.',
  tight: 'It stacks correctly but the text, spacing and touch targets are too small. Body text should be at least 16px and touch targets about 44px.',
};
aDef({
  id: 'responsive-squeeze', time: 5, cat: 'access', name: 'Responsive Squeeze', points: 120, diff: true, about: 'Pick the layout that adapts best to a small phone screen.',
  how: 'You are told how a layout looks on desktop. Each option shows it on a 320px phone. Pick the one that adapts well: content stacked, text still readable, touch targets large, nothing cut off. Wrong answers squeeze the desktop layout, let it run off the edge, or (on hard) stack it with text and targets that are too small.',
  make(level) {
    const kind = aPick(Object.keys(A_RS)), t = aPick(AUI.topics), a = aPick(AUI.accents), bads = level === 1 ? ['shrunk', 'clipped'] : level === 2 ? ['shrunk', 'clipped', 'tight'] : ['tight', 'shrunk'], opts = aShuffle(['good', ...bads]), ans = opts.indexOf('good'), K = A_RS[kind];
    return {
      key: kind + t.n + a + opts.join('') + level,
      build(host, done) {
        aPicks(host, `Desktop: ${K.desk}. Best on a 320px phone?`, opts.map(m => `<div class="arc-phone"><div class="arc-phonein">${K.render(m, a, t)}</div></div>`), ans, () => `<p><b>Design ${ans + 1} works.</b> Here is why each one is right or wrong:</p><ul class="arc-why">${opts.map((m, i) => i === ans ? `<li class="ok"><b>Design ${i + 1}.</b> Right. It stacks the content, keeps body text at 16px or larger and uses touch targets of about 44px.</li>` : `<li class="no"><b>Design ${i + 1}.</b> Wrong. ${A_RS_WHY[m]}</li>`).join('')}</ul>`, done, { numbers: true });
      }
    };
  }
});
