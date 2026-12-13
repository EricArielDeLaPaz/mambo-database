/* ===== Arcade: Taste Games ===== */

/* two or more designs side by side; the player picks one */
function aPicks(host, prompt, cards, ans, why, done, o = {}) {
  host.innerHTML = `<p class="arc-q">${prompt}</p><div class="arc-pair${cards.length > 2 ? ' four' : ''}">${cards.map((h, i) => `<button type="button" class="arc-pick" data-i="${i}"><span class="sr">Design ${i + 1}: </span><span class="arc-tag" aria-hidden="true">${o.numbers ? i + 1 : 'AB'[i]}</span><span class="arc-in" style="${o.style || ''}">${h}</span></button>`).join('')}</div>`;
  host.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i; b.classList.add(i === ans ? 'right' : 'wrong'); host.querySelector(`[data-i="${ans}"]`).classList.add('right'); done({ ok: i === ans, explain: why(i) }) });
}
const aLetter = (i, numbers) => numbers ? i + 1 : 'AB'[i];
const aSide = () => Math.random() < .5;
const aLvl = level => Math.max(1, Math.min(3, level));

/* ============ Which is Better? ============ */
aDef({
  id: 'which-is-better', time: 3, cat: 'taste', name: 'Which is Better?', about: 'Two designs, one brief. Pick the one that does the job better.', diff: true,
  how: 'Read the brief, then choose the design that suits it best. The designs change every round: different components, brands, colors, fonts and flaws. Look at contrast, spacing, alignment, consistency and touch targets.',
  make(level) {
    let fid, f, good, s = aLvl(level), bad; for (let t = 0; t < 30; t++) { fid = aPick(aui.flawIds.filter(f => f !== 'offscale')); f = aui.flaws[fid]; good = aui.base(); bad = f.apply(good, s); if (aui.render(good) !== aui.render(bad)) break }
    const flip = aSide();
    return {
      key: aui.sig(good) + fid + s,
      build(host, done) {
        const pair = flip ? [bad, good] : [good, bad], ans = flip ? 1 : 0;
        aPicks(host, `${esc(aPick(f.briefs))}. Which ${aui.noun(good)} is better?`, pair.map(aui.render), ans, () => `<p>Design ${'AB'[ans]} is better. ${f.why(good, bad)}</p>`, done);
      }
    };
  }
});

/* ============ Cleaner Wins ============ */
aDef({
  id: 'cleaner-wins', time: 8, cat: 'taste', name: 'Cleaner Wins', about: 'Four versions of one design. Rank them from cleanest to messiest.', diff: true,
  how: 'Click the designs in order, starting with the cleanest and ending with the messiest. Each version has more problems than the one before it.',
  make(level) {
    let ids, v, st = Math.min(2, aLvl(level));
    for (let t = 0; t < 30; t++) { ids = aShuffle(aui.flawIds.filter(f => !['offscale', 'hierarchy'].includes(f))).slice(0, 3); v = [aui.base()]; ids.forEach(id => v.push(aui.flaws[id].apply(v[v.length - 1], st))); if (new Set(v.map(aui.render)).size === 4) break }
    const order = aShuffle([0, 1, 2, 3]);
    return {
      key: aui.sig(v[0]) + ids.join(''),
      build(host, done) {
        let picked = [];
        host.innerHTML = `<p class="arc-q">Click from cleanest to messiest.</p><div class="arc-pair four">${order.map((k, i) => `<button type="button" class="arc-pick" data-k="${k}"><span class="arc-tag rank" aria-hidden="true"></span><span class="sr">Design ${i + 1}</span><span class="arc-in">${aui.render(v[k])}</span></button>`).join('')}</div>`;
        const paint = () => host.querySelectorAll('[data-k]').forEach(b => { const n = picked.indexOf(+b.dataset.k); b.querySelector('.rank').textContent = n >= 0 ? n + 1 : ''; b.classList.toggle('picked', n >= 0); b.setAttribute('aria-pressed', n >= 0) });
        host.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
          const k = +b.dataset.k; if (picked.includes(k)) return; picked.push(k); paint();
          if (picked.length === 4) {
            const ok = picked.every((x, i) => x === i), names = ['no problems', ...ids.map((id, i) => `${aui.flaws[id].name}`)];
            done({ ok, explain: `<p>From cleanest to messiest: ${v.map((_, i) => `<b>version ${order.indexOf(i) + 1}</b>${i ? ' (adds ' + names[i] + ')' : ' (no problems)'}`).join(', then ')}. Each step adds one more problem.</p>` });
          }
        });
      }
    };
  }
});

/* ============ Spot the Off One ============ */
aDef({
  id: 'spot-the-off-one', time: 4, cat: 'taste', name: 'Spot the Off One', about: 'Four designs that look the same. One has a flaw.', diff: true,
  how: 'Three of the designs are identical and one has a design flaw. Click the odd one. On easy the flaw is clear. On hard it is subtle.',
  make(level) {
    const fid = aPick(aui.flawIds.filter(f => !['hierarchy'].includes(f))), f = aui.flaws[fid], b = aui.base(), odd = aInt(0, 3), bad = f.apply(b, aLvl(level));
    return {
      key: aui.sig(b) + fid + level,
      build(host, done) {
        const cards = [0, 1, 2, 3].map(i => aui.render(i === odd ? bad : b));
        aPicks(host, `Which one has ${f.name}?`, cards, odd, () => `<p>Design ${odd + 1} was the odd one. ${f.why(b, bad)}</p>`, done, { numbers: true });
      }
    };
  }
});

/* ============ Squint Test ============ */
aDef({
  id: 'squint-test', time: 3, cat: 'taste', name: 'Squint Test', about: 'Blur the details. Which design still shows you where to look?', diff: true,
  how: 'Both designs are blurred, like squinting at them. Without reading the words, decide which one makes the main action easiest to find. Size, weight, color and a filled button guide the eye even when the text is fuzzy.',
  make(level) {
    const kinds = ['card', 'notice', 'pricing', 'product', 'tabs', 'player'], good = { ...aui.base(), kind: aPick(kinds) }, bad = aui.flaws.hierarchy.apply(good, aLvl(level)), flip = aSide();
    return {
      key: aui.sig(good) + level,
      build(host, done) {
        const pair = flip ? [bad, good] : [good, bad], ans = flip ? 1 : 0;
        aPicks(host, 'Squint. Which main action stands out most?', pair.map(aui.render), ans, () => `<p>Design ${'AB'[ans]} is clearer. ${aui.flaws.hierarchy.why(good, bad)} Here they are without the blur:</p><div class="arc-pair">${pair.map(aui.render).map(h => `<div class="arc-in">${h}</div>`).join('')}</div>`, done, { style: 'filter:blur(2.6px) grayscale(.25)' });
      }
    };
  }
});

/* ============ Spacing Sense ============ */
aDef({
  id: 'spacing-sense', time: 3, cat: 'taste', name: 'Spacing Sense', about: 'Which design has the better rhythm?', diff: true,
  how: 'One design uses steady spacing on the 4-point scale (4, 8, 12, 16, 20, 24, 32). The other has gaps that jump around or sit between the steps. Pick the one with the better rhythm. On hard the difference is a pixel or two.',
  make(level) {
    const fid = aPick(['uneven', 'offscale']), f = aui.flaws[fid], good = { ...aui.base(), kind: aPick(['list', 'form', 'stats', 'toggles', 'pricing', 'tabs', 'card', 'profile']) }, bad = f.apply(good, aLvl(level)), flip = aSide();
    return {
      key: aui.sig(good) + fid + level,
      build(host, done) {
        const pair = flip ? [bad, good] : [good, bad], ans = flip ? 1 : 0;
        aPicks(host, 'Which one has better spacing?', pair.map(aui.render), ans, () => `<p>Design ${'AB'[ans]} is better. ${f.why(good, bad)}</p>`, done);
      }
    };
  }
});

/* ============ Mood Match ============ */
aDef({
  id: 'mood-match', time: 4, cat: 'taste', name: 'Mood Match', about: 'Match the design to the brand it was made for.', diff: true,
  how: 'You get a brand. Four designs show the same content in different styles. Pick the one whose colors, type and shapes fit the brand.',
  make(level) {
    const mood = aPick(A_MOODS), gap = m => Math.abs(Math.log(ratio(m.p.bg, mood.p.bg))) * 2 + Math.abs(m.p.r - mood.p.r) / 12 + (m.p.font === mood.p.font ? 0 : 1) + (m.p.acc === mood.p.acc ? 0 : .5);
    const far = A_MOODS.filter(m => m !== mood).sort((a, b) => gap(b) - gap(a)), others = (level === 1 ? aShuffle(far.slice(0, 6)) : level === 2 ? aShuffle(far) : aShuffle(far.slice(-5))).slice(0, 3), all = aShuffle([mood, ...others]), base = aui.base(), kind = aPick(['card', 'notice', 'list', 'pricing', 'product', 'profile', 'tabs', 'stats']);
    const draw = m => aui.render({ ...base, accInk: '#FFFFFF', ...m.p, kind, ghost: false }), ans = all.indexOf(mood);
    return {
      key: mood.id + kind + base.t.n + all.map(m => m.id).join(''),
      build(host, done) { aPicks(host, `Which design fits ${esc(mood.name)}?`, all.map(draw), ans, () => `<p>Design ${ans + 1} fits ${esc(mood.name)}: ${mood.cues}.</p>`, done, { numbers: true }) }
    };
  }
});

/* ============ Palette Fit ============ */
const aWord = s => s.replace(/-/g, ' and ').replace('food and beverage', 'food and drink');
aDef({
  id: 'palette-fit', time: 4, cat: 'taste', name: 'Palette Fit', about: 'Pick the color set that suits the product.', diff: true,
  how: 'Read what the product is and the feeling it needs. Pick the color set that fits. The palettes come from the Mambo color library, which lists the industries and moods each one suits.',
  make(level) {
    const sets = DATA.filter(e => e.type === 'color' && (e.industries || []).some(i => i !== 'all') && e.mood), ans = aPick(sets), ind = ans.industries.find(i => i !== 'all'), mood = ans.mood.split(',')[0].trim().toLowerCase();
    const words = e => e.mood.toLowerCase().split(/[\s,]+/);
    const pool = level === 1 ? sets.filter(e => e !== ans && !e.industries.includes(ind) && !words(e).some(w => words(ans).includes(w)) && e.category !== ans.category) : level === 2 ? sets.filter(e => e !== ans && !e.industries.includes(ind) && !words(e).some(w => words(ans).includes(w))) : sets.filter(e => e !== ans && !e.industries.includes(ind) && !words(e).some(w => words(ans).includes(w)) && e.category === ans.category), others = aShuffle(pool.length >= 3 ? pool : sets.filter(e => e !== ans && !e.industries.includes(ind) && !words(e).some(w => words(ans).includes(w)))).slice(0, 3), all = aShuffle([ans, ...others]), base = { ...aui.base(), kind: aPick(['card', 'notice', 'list', 'pricing', 'product', 'tabs', 'stats', 'profile']) };
    const draw = e => { const r = e.roles; return aui.render({ ...base, bg: r.bg, ink: r.ink, sub: r['text-secondary'], line: r.surface, acc: r.primary, accInk: r['primary-text'], ghost: false }) };
    return {
      key: ans.id + base.kind,
      build(host, done) { aPicks(host, `Best palette for a ${esc(aWord(ind))} product that feels ${esc(mood)}?`, all.map(draw), all.indexOf(ans), () => `<p>Design ${all.indexOf(ans) + 1} is <b>${esc(ans.name)}</b>. ${esc(ans.summary)} It suits ${esc(ans.industries.filter(i => i !== 'all').map(aWord).join(', '))} and reads as ${esc(ans.mood.toLowerCase())}.</p>`, done, { numbers: true }) }
    };
  }
});

/* ============ Readability Duel ============ */
const A_PASSAGES = [
  'A good interface does not make people think about the interface. It lets them finish what they came to do, and then it gets out of the way.',
  'Spacing is the quietest tool a designer has. A little extra room around a heading can do more for clarity than a bolder color ever could.',
  'Before choosing a font, decide what the text needs to do. Headlines catch the eye, body text carries the message, and labels help people find their way.',
  'People rarely read a page from top to bottom. They scan for the thing they need, so the shape of the page should tell them where to look.',
  'Color alone should never carry meaning. Pair it with a label, a shape or an icon so everyone can understand it, however they see.',
  'Short lines are easier to follow than long ones. When the eye travels too far across a page, it loses its place on the way back to the next line.',
  'Consistency saves effort. When buttons, labels and spacing behave the same everywhere, people learn the pattern once and stop noticing it.',
  'A design system is a shared language. It lets a team make a hundred small choices the same way without having to meet about each one.',
  'Good error messages say what happened, why it matters and what to do next. They never blame the person or hide behind a code.',
  'Motion should explain, not decorate. A panel that slides in from the side tells people where it came from and where it will go.',
  'White space is not wasted space. It separates ideas, rests the eye and tells people which things belong together.',
  'Testing with five people will show you most of the big problems. The trick is to watch what they do and not to defend the design.',
];
aui.readFlaws = {
  size: { name: 'tiny text', apply: (s) => ({ size: [10, 12, 13][s - 1] }), why: (s, g) => `Text at ${[10, 12, 13][s - 1]}px is hard to read. Body text should be about ${g.size}px or larger.` },
  leading: { name: 'cramped line spacing', apply: s => ({ lh: [1.0, 1.15, 1.28][s - 1] }), why: (s, g) => `A line height of ${[1.0, 1.15, 1.28][s - 1]} packs the lines together. Around ${g.lh} lets the eye find the next line.` },
  contrast: { name: 'low contrast', apply: s => ({ color: ['#BDBDBD', '#9C9C9C', '#858585'][s - 1] }), why: s => `The text color ${['#BDBDBD', '#9C9C9C', '#858585'][s - 1]} on white is about ${ratio(['#BDBDBD', '#9C9C9C', '#858585'][s - 1], '#FFFFFF').toFixed(1)}:1. WCAG AA needs 4.5:1 for body text.` + aSrc('wcag-143') },
  weight: { name: 'hairline weight', apply: s => ({ wt: [100, 200, 300][s - 1] }), why: s => `A very thin weight (${[100, 200, 300][s - 1]}) fades into the background at small sizes. Regular weight (400) holds up better.` },
  tracking: { name: 'squeezed letters', apply: s => ({ ls: ['-0.07em', '-0.05em', '-0.03em'][s - 1] }), why: () => 'Pulling the letters too close makes them run together. Normal spacing keeps each letter clear.' },
  caps: { name: 'all capitals', apply: s => ({ caps: true, ls: s === 1 ? '0' : '0.02em' }), why: () => 'A full paragraph in capitals is slower to read because words lose their varied shapes. Sentence case is faster.' },
  justify: { name: 'justified text in a narrow column', apply: () => ({ align: 'justify' }), why: () => 'Justified text in a narrow column leaves uneven gaps between words. Left-aligned text keeps the spacing steady.' },
};
aDef({
  id: 'readability-duel', time: 3, cat: 'taste', name: 'Readability Duel', about: 'Same words, two ways to set them. Which is easier to read?', diff: true,
  how: 'Both blocks say exactly the same thing. Pick the one that is easier to read. Look at size, line spacing, contrast, weight and letter spacing. On hard the difference is small.',
  make(level) {
    const fid = aPick(Object.keys(aui.readFlaws)), f = aui.readFlaws[fid], txt = aPick(A_PASSAGES), font = aPick(AUI.fonts), s = fid === 'caps' || fid === 'justify' ? 1 : aLvl(level);
    const good = { size: aPick([15, 16, 17]), lh: aPick([1.5, 1.55, 1.6]), color: aPick(['#1F1F1F', '#262626', '#333333']), wt: 400, ls: '0', caps: false, align: 'left' }, bad = { ...good, ...f.apply(s) }, flip = aSide();
    const draw = p => `<div style="background:#fff;border:1px solid #E5E5E5;border-radius:12px;padding:20px;font:${p.wt} ${p.size}px/${p.lh} ${font};color:${p.color};letter-spacing:${p.ls};text-align:${p.align};${p.caps ? 'text-transform:uppercase;' : ''}hyphens:none">${esc(txt)}</div>`;
    return {
      key: fid + s + font + txt.slice(0, 18),
      build(host, done) { const pair = flip ? [bad, good] : [good, bad], ans = flip ? 1 : 0; aPicks(host, 'Which is easier to read?', pair.map(draw), ans, () => `<p>Design ${'AB'[ans]} is easier to read. The other has ${f.name}. ${f.why(s, good)}</p>`, done) }
    };
  }
});

/* ============ Type Pair ============ */
const aFall = e => ({ serif: 'serif', monospace: 'monospace', handwriting: 'cursive', display: 'serif' })[e.category] || 'sans-serif';
aDef({
  id: 'type-pair', time: 5, cat: 'taste', name: 'Type Pair', about: 'Pick the body font that pairs best with a headline font.', diff: true,
  how: 'A headline is set in one font. Choose the body font that works best with it. Good pairs differ clearly in role or feel without clashing. Poor pairs are too alike, too decorative to read, or fight for attention. Read the guide on typefaces for the full story.',
  make(level) {
    const faces = DATA.filter(e => e.type === 'typeface'), byName = new Map(faces.map(e => [e.name, e]));
    const heads = faces.filter(e => (e.pairings || []).some(p => p.role === 'body' && byName.has(p.family)) && !(e.category === 'monospace'));
    const head = aPick(heads), goodP = aPick(head.pairings.filter(p => p.role === 'body' && byName.has(p.family))), good = byName.get(goodP.family), partners = new Set(head.pairings.map(p => p.family));
    const pool = faces.filter(e => e !== head && e !== good && !partners.has(e.name) && (e.weights || []).length);
    const twin = aPick(pool.filter(e => e.category === head.category)) || aPick(pool), fancy = aPick(pool.filter(e => ['handwriting', 'display'].includes(e.category) && e !== twin)) || aPick(pool), mono = aPick(pool.filter(e => e.category === 'monospace' && e !== twin && e !== fancy)) || aPick(pool);
    const twins = aShuffle(pool.filter(e => e.category === head.category && e !== twin)), alike = e => ({ e, why: `${esc(e.name)} is a ${esc(e.category)} like ${esc(head.name)}, so the two look like a near miss: too alike to show a clear hierarchy.` }), swap = good.category !== head.category;
    const opts = aShuffle([{ e: good, why: `${esc(good.name)} is a recommended partner. ${esc(goodP.why)}` }, { e: twin, why: `${esc(twin.name)} is a ${esc(twin.category)} like ${esc(head.name)}, so the two look like a near miss: too alike to show a clear hierarchy.` }, level === 3 && swap && twins[0] ? alike(twins[0]) : { e: fancy, why: `${esc(fancy.name)} is a ${esc(fancy.category)} face. It is too decorative for paragraphs, and two statement fonts compete.` }, level >= 2 && swap && twins[level === 3 ? 1 : 0] ? alike(twins[level === 3 ? 1 : 0]) : { e: mono, why: `${esc(mono.name)} is a ${esc(mono.category)} face. Its even letter widths suit code, not long reading, and it clashes with ${esc(head.name)}.` }].filter(o => o.e)).slice(0, 4);
    [head, ...opts.map(o => o.e)].forEach(e => loadFontCss(e.name));
    const ans = opts.findIndex(o => o.e === good), line = aPick(['Fresh bread, baked every morning', 'Plan your week with calm', 'The city after dark', 'Quiet tools for loud ideas', 'Grow something good']), body = aPick(['We bake in small batches and sell out most days, so come early and say hello.', 'Everything you need to plan, track and finish the week without the noise.', 'Maps, stories and good places to eat, picked by people who live there.', 'Simple software that stays out of your way and gets better every month.']);
    return {
      key: head.id + good.id + opts.map(o => o.e.id).join(''),
      build(host, done) {
        aPicks(host, `Best body font to pair with <b>${esc(head.name)}</b>?`, opts.map(o => `<div style="background:#fff;border:1px solid #E5E5E5;border-radius:12px;padding:20px;color:#0A0A0A"><div style="font:${(head.weights || []).includes(700) ? 700 : (head.weights || [400])[0]} 26px/1.2 '${head.name}', ${aFall(head)};margin-bottom:8px">${esc(line)}</div><div style="font:400 15px/1.55 '${o.e.name}', ${aFall(o.e)};color:#262626">${esc(body)}</div></div>`), ans, () => `<p>Design ${ans + 1} pairs best. ${opts.map((o, i) => `<b>Design ${i + 1}</b> uses ${esc(o.e.name)}: ${o.why}`).join(' ')}</p>`, done, { numbers: true });
      }
    };
  }
});

/* ============ Device Match ============ */
/* One feature, one question: which device was it designed for? Each drawing is a small stand-in, not a screenshot. */
const A_DEVS = [['phone', 'Phone'], ['desktop', 'Desktop'], ['tv', 'Television'], ['watch', 'Smartwatch']];
const aPhone = (a, f, inner) => `<div style="width:132px;height:220px;border-radius:22px;border:4px solid #1F1F1F;background:#fff;overflow:hidden;position:relative;display:flex;flex-direction:column;font-family:${f};color:#0A0A0A">${inner}</div>`;
const aWin = (a, f, inner, bar = true) => `<div style="width:264px;height:164px;border-radius:8px;border:3px solid #1F1F1F;background:#fff;overflow:hidden;position:relative;display:flex;flex-direction:column;font-family:${f};color:#0A0A0A">${bar ? `<div style="display:flex;gap:4px;padding:5px 8px;border-bottom:1px solid #E5E5E5;background:#F5F5F5"><i style="width:7px;height:7px;border-radius:50%;background:#B91C1C"></i><i style="width:7px;height:7px;border-radius:50%;background:#B45309"></i><i style="width:7px;height:7px;border-radius:50%;background:#15803D"></i></div>` : ''}${inner}</div>`;
const aTvF = (a, f, inner) => `<div style="width:264px;height:150px;border-radius:8px;border:6px solid #1F1F1F;background:#0F172A;color:#fff;overflow:hidden;position:relative;font-family:${f}">${inner}</div>`;
const aWatchF = (a, f, inner) => `<div style="width:128px;height:128px;border-radius:34px;border:6px solid #3A3A3A;background:#000;color:#fff;overflow:hidden;display:grid;place-items:center;text-align:center;font-family:${f}">${inner}</div>`;
const aBar = (w, c = '#E5E5E5', h = 6) => `<span style="display:block;width:${w};height:${h}px;border-radius:3px;background:${c}"></span>`;
const aLines = n => Array.from({ length: n }, (_, i) => aBar(i % 3 === 2 ? '60%' : '100%')).join('');
const aCursor = (x, y) => `<span style="position:absolute;left:${x}px;top:${y}px;font-size:18px;line-height:1;color:#0A0A0A;text-shadow:0 0 2px #fff">↖</span>`;
const A_FEATS = [
  { id: 'bottom-sheet', dev: 'phone', lvl: 1, n: 'bottom sheet', d: 'a panel sliding up from the bottom edge with a handle and three actions',
    draw: (a, f) => aPhone(a, f, `<div style="padding:12px;display:grid;gap:6px;opacity:.45">${aLines(5)}</div><div style="position:absolute;inset:0;background:rgba(0,0,0,.35)"></div><div style="position:absolute;left:0;right:0;bottom:0;background:#fff;border-radius:16px 16px 0 0;padding:8px 12px 14px;display:grid;gap:8px"><span style="justify-self:center;width:32px;height:4px;border-radius:2px;background:#A3A3A3"></span>${['Share', 'Rename', 'Delete'].map(x => `<span style="font:600 11px ${f};padding:6px 0;border-bottom:1px solid #EEE">${x}</span>`).join('')}</div>`),
    why: 'A bottom sheet is anchored to the bottom edge of a phone screen and shows extra details or actions without leaving the page. Give it a visible Close button, since swiping and the grab handle are easy to miss.', alt: 'On a wide screen the same content usually opens as a dialog or a side panel.', src: ['nng-sheet'] },
  { id: 'tab-bar', dev: 'phone', lvl: 1, n: 'bottom tab bar', d: 'a row of four icons with labels along the bottom of the screen',
    draw: (a, f) => aPhone(a, f, `<div style="padding:14px 12px;display:grid;gap:6px">${aBar('50%', '#525252', 8)}${aLines(4)}</div><div style="margin-top:auto;display:flex;justify-content:space-around;padding:8px 4px;border-top:1px solid #E5E5E5">${['Home', 'Search', 'Saved', 'Me'].map((x, i) => `<span style="display:grid;gap:3px;justify-items:center;font:600 8px ${f};color:${i ? '#525252' : a}"><i style="width:16px;height:16px;border-radius:5px;background:${i ? '#A3A3A3' : a}"></i>${x}</span>`).join('')}</div>`),
    why: 'A bottom tab bar keeps a few main sections one tap away on a small screen, where there is no room for a wide menu.', alt: 'A desktop has the width for a sidebar or a top navigation bar.' },
  { id: 'fab', dev: 'phone', lvl: 1, n: 'floating action button', d: 'a round plus button floating over a list in the bottom right corner',
    draw: (a, f) => aPhone(a, f, `<div style="padding:14px 12px;display:grid;gap:10px">${[0, 1, 2, 3].map(() => `<div style="display:grid;gap:4px">${aBar('70%', '#525252', 7)}${aBar('90%')}</div>`).join('')}</div><span style="position:absolute;right:12px;bottom:12px;width:44px;height:44px;border-radius:50%;background:${a};color:#fff;display:grid;place-items:center;font:600 24px ${f};box-shadow:0 3px 8px rgba(0,0,0,.35)">+</span>`),
    why: 'A floating action button puts the one main action on top of the content so it is always in reach on a small screen.', alt: 'On a desktop the same action is usually a labeled button in the toolbar.' },
  { id: 'pull-refresh', dev: 'phone', lvl: 2, n: 'pull to refresh', d: 'a list pulled down to show a spinner above it',
    draw: (a, f) => aPhone(a, f, `<div style="display:grid;place-items:center;height:56px;background:#F5F5F5"><span style="width:22px;height:22px;border-radius:50%;border:3px solid ${a};border-top-color:transparent"></span></div><div style="padding:12px;display:grid;gap:10px">${[0, 1, 2].map(() => `<div style="display:grid;gap:4px">${aBar('70%', '#525252', 7)}${aBar('90%')}</div>`).join('')}</div>`),
    why: 'Pull to refresh is a drag gesture, which suits a finger on a touch screen. A mouse user needs a visible Refresh button instead.', alt: 'Desktop apps use a Refresh button, a shortcut such as F5, or update on their own.' },
  { id: 'swipe-row', dev: 'phone', lvl: 2, n: 'swipe actions on a row', d: 'a list row slid to the left to reveal a red Delete button',
    draw: (a, f) => aPhone(a, f, `<div style="padding:12px 0;display:grid;gap:8px">${['Invoice 1042', 'Invoice 1043', 'Invoice 1044'].map((x, i) => `<div style="position:relative;height:40px;overflow:hidden"><span style="position:absolute;right:0;top:0;bottom:0;width:56px;background:#B91C1C;color:#fff;display:grid;place-items:center;font:700 10px ${f}">Delete</span><div style="position:absolute;inset:0;right:${i === 1 ? 56 : 0}px;background:#fff;border-bottom:1px solid #E5E5E5;padding:0 12px;display:flex;align-items:center;font:600 11px ${f}">${x}</div></div>`).join('')}</div>`),
    why: 'Swiping a row to reveal actions is a touch gesture, and it is hard to discover. Whatever the device, offer a visible alternative such as a menu button on the row.', alt: 'Desktop lists show the actions as buttons or in a menu on the row.' },
  { id: 'sticky-cta', dev: 'phone', lvl: 2, n: 'sticky bottom button', d: 'a full-width button fixed to the bottom of a product page',
    draw: (a, f) => aPhone(a, f, `<div style="height:70px;background:#E5E5E5"></div><div style="padding:10px 12px;display:grid;gap:6px">${aBar('60%', '#525252', 9)}${aLines(4)}</div><div style="margin-top:auto;padding:10px 12px;border-top:1px solid #E5E5E5;background:#fff"><span style="display:grid;place-items:center;height:36px;border-radius:10px;background:${a};color:#fff;font:700 12px ${f}">Add to cart</span></div>`),
    why: 'A full-width button pinned to the bottom keeps the main action in view while a long page scrolls on a short screen.', alt: 'A wide screen can show the product and its button side by side, so nothing needs pinning.' },
  { id: 'hover-card', dev: 'desktop', lvl: 1, n: 'hover card', d: 'a small preview card that appears when the pointer rests on a username',
    draw: (a, f) => aWin(a, f, `<div style="padding:14px;position:relative"><div style="font:400 11px/1.6 ${f}">Reviewed by <u style="color:${a};font-weight:600">@maya</u> and two others.</div><div style="position:absolute;left:92px;top:34px;width:120px;padding:8px;border-radius:8px;background:#fff;border:1px solid #D4D4D4;box-shadow:0 4px 12px rgba(0,0,0,.2);display:grid;gap:5px"><div style="display:flex;gap:6px;align-items:center"><i style="width:20px;height:20px;border-radius:50%;background:${a}"></i><b style="font:700 10px ${f}">Maya Chen</b></div>${aBar('90%')}${aBar('60%')}</div>${aCursor(98, 20)}</div>`),
    why: 'A hover card shows a preview when the pointer rests on a link. Touch screens have no hover, so the same details need a tap or a page of their own. WCAG asks hover content to be dismissible, hoverable and persistent.', alt: 'On a phone a tap opens the profile, or a sheet with the details.', src: ['wcag-1413'] },
  { id: 'context-menu', dev: 'desktop', lvl: 1, n: 'right-click menu', d: 'a small menu of Copy, Paste and Rename opened beside the pointer',
    draw: (a, f) => aWin(a, f, `<div style="padding:14px;display:grid;gap:6px;opacity:.6">${aLines(3)}</div><div style="position:absolute;left:96px;top:46px;width:108px;border-radius:6px;background:#fff;border:1px solid #D4D4D4;box-shadow:0 4px 12px rgba(0,0,0,.2);padding:4px;display:grid">${[['Copy', '⌘C'], ['Paste', '⌘V'], ['Rename', '↵']].map((x, i) => `<span style="display:flex;justify-content:space-between;padding:4px 6px;border-radius:4px;font:500 10px ${f};background:${i === 2 ? a + '22' : 'transparent'}"><span>${x[0]}</span><span style="color:#525252">${x[1]}</span></span>`).join('')}</div>${aCursor(90, 44)}`),
    why: 'A right-click menu needs a mouse with a second button. Touch uses a long press, which few people discover, so the actions also need a visible route.', alt: 'On a phone the same actions sit in a "more" button or a bottom sheet.' },
  { id: 'menu-bar', dev: 'desktop', lvl: 1, n: 'menu bar', d: 'a row of File, Edit, View and Help menus across the top of a window',
    draw: (a, f) => aWin(a, f, `<div style="display:flex;gap:14px;padding:6px 10px;border-bottom:1px solid #E5E5E5;font:600 10px ${f}"><span>File</span><span>Edit</span><span>View</span><span>Help</span></div><div style="padding:12px;display:grid;gap:7px">${aBar('40%', '#525252', 9)}${aLines(6)}</div>`),
    why: 'A menu bar with File, Edit and View is a desktop-app convention. It is built for a pointer and keyboard shortcuts, and it holds far more commands than a small screen could show.', alt: 'A phone app puts its few main actions in a toolbar and the rest in a "more" menu.' },
  { id: 'sidebar', dev: 'desktop', lvl: 2, n: 'permanent sidebar', d: 'a left column listing every section, beside the page content',
    draw: (a, f) => aWin(a, f, `<div style="display:flex;flex:1"><div style="width:68px;background:#F5F5F5;padding:8px;display:grid;gap:6px;align-content:start;font:600 8px ${f}">${['Overview', 'Reports', 'Team', 'Billing', 'Settings'].map((x, i) => `<span style="padding:4px 5px;border-radius:4px;background:${i ? 'transparent' : a + '22'};color:${i ? '#404040' : '#0A0A0A'}">${x}</span>`).join('')}</div><div style="flex:1;padding:10px;display:grid;gap:6px;align-content:start">${aBar('45%', '#525252', 9)}${aLines(6)}</div></div>`),
    why: 'A permanent sidebar uses spare width to keep every section visible at once. On a phone it would crowd out the content, so it collapses into a menu or a tab bar.', alt: 'On a phone it becomes a menu button or a bottom tab bar.' },
  { id: 'data-table', dev: 'desktop', lvl: 2, n: 'wide sortable table', d: 'a table with six columns and sortable headers',
    draw: (a, f) => aWin(a, f, `<div style="padding:8px;display:grid;gap:4px">${[0, 1, 2, 3, 4, 5, 6].map(r => `<div style="display:grid;grid-template-columns:1.6fr 1fr 1fr 1fr 1fr 1fr;gap:6px;align-items:center;height:14px">${[0, 1, 2, 3, 4, 5].map(c => r === 0 ? `<span style="font:700 7px ${f};color:${c === 2 ? a : '#404040'}">${['Name', 'Plan', 'Seats ▲', 'Region', 'Status', 'Spend'][c]}</span>` : aBar(c ? '70%' : '90%', c === 0 ? '#A3A3A3' : '#E5E5E5', 5)).join('')}</div>`).join('')}</div>`),
    why: 'A wide table with many sortable columns needs a lot of width and a precise pointer. On a phone it would be cut down to a list of cards that show only the key fields.', alt: 'A phone shows a list of cards, with details one tap away.' },
  { id: 'shortcuts', dev: 'desktop', lvl: 2, n: 'command palette', d: 'a search box in the middle of the screen listing commands with keyboard shortcuts',
    draw: (a, f) => aWin(a, f, `<div style="margin:16px auto 0;width:190px;border-radius:8px;border:1px solid #D4D4D4;box-shadow:0 4px 14px rgba(0,0,0,.2);overflow:hidden"><div style="padding:6px 8px;border-bottom:1px solid #E5E5E5;font:500 9px ${f};color:#525252">Type a command…</div>${[['New file', '⌘N'], ['Open recent', '⌘O'], ['Toggle sidebar', '⌘B']].map((x, i) => `<span style="display:flex;justify-content:space-between;padding:5px 8px;font:500 9px ${f};background:${i ? 'transparent' : a + '22'}"><span>${x[0]}</span><kbd style="font:600 8px ${f};color:#525252">${x[1]}</kbd></span>`).join('')}</div>`),
    why: 'A command palette and keyboard shortcuts suit a desktop with a physical keyboard, where people repeat the same actions all day. A phone has no shortcut keys to speak of.', alt: 'A phone relies on visible buttons and gestures instead.' },
  { id: 'hover-actions', dev: 'desktop', lvl: 3, n: 'row actions on hover', d: 'a table row where Edit and Delete icons appear only under the pointer',
    draw: (a, f) => aWin(a, f, `<div style="padding:10px;display:grid;gap:6px">${['Maya Chen', 'Leo Park', 'Ana Ruiz', 'Sam Lee'].map((x, i) => `<div style="display:flex;align-items:center;gap:8px;height:24px;padding:0 8px;border-radius:6px;background:${i === 1 ? '#F0F0F0' : 'transparent'};font:600 10px ${f}"><span style="flex:1">${x}</span>${i === 1 ? `<i style="width:14px;height:14px;border-radius:4px;background:${a}"></i><i style="width:14px;height:14px;border-radius:4px;background:#B91C1C"></i>` : ''}</div>`).join('')}</div>${aCursor(150, 62)}`),
    why: 'Buttons that appear when the pointer is over a row keep a dense list calm. Touch has no hover, so those actions also need a visible route, and keyboard focus should reveal them too.', alt: 'On a phone the row has a "more" button that is always visible.' },
  { id: 'tv-focus', dev: 'tv', lvl: 2, n: 'focus highlight on a tile row', d: 'a row of large tiles with one scaled up and outlined in white',
    draw: (a, f) => aTvF(a, f, `<div style="padding:12px 14px"><b style="font:800 16px ${f}">Continue watching</b><div style="display:flex;gap:10px;margin-top:16px;align-items:center">${[0, 1, 2].map(i => `<div style="width:${i === 1 ? 84 : 66}px;height:${i === 1 ? 62 : 48}px;border-radius:8px;background:${i === 1 ? a : '#1E293B'};outline:${i === 1 ? '3px solid #fff' : 'none'};outline-offset:2px"></div>`).join('')}</div></div>`),
    why: 'A remote moves focus one step at a time, so the focused tile needs a bold ring and a size change that can be seen from across the room.', alt: 'A phone has no focus to move: you tap what you want, and a mouse shows a hover state.' },
  { id: 'tv-hero', dev: 'tv', lvl: 2, n: 'big title with two large buttons', d: 'huge text and two wide buttons, one of them focused',
    draw: (a, f) => aTvF(a, f, `<div style="padding:16px 18px;display:grid;gap:10px"><b style="font:800 26px ${f}">Planet Earth</b><span style="font:500 11px ${f};color:#CBD5E1">New season, streaming now</span><div style="display:flex;gap:10px"><span style="padding:8px 18px;border-radius:8px;background:${a};outline:3px solid #fff;outline-offset:2px;font:700 13px ${f}">Play</span><span style="padding:8px 18px;border-radius:8px;background:#1E293B;font:700 13px ${f}">Details</span></div></div>`),
    why: 'A television is read from a couch, so it shows huge text, very few choices and big buttons with a clear focus ring.', alt: 'A desktop can show many small choices because the viewer sits at arm\'s length.' },
  { id: 'tv-keyboard', dev: 'tv', lvl: 3, n: 'on-screen letter grid', d: 'a grid of letters with one highlighted, used to type a search',
    draw: (a, f) => aTvF(a, f, `<div style="padding:10px 14px;display:grid;gap:8px"><span style="padding:5px 8px;border-radius:6px;background:#1E293B;font:600 11px ${f}">Search: pla|</span><div style="display:grid;grid-template-columns:repeat(9,1fr);gap:4px">${'ABCDEFGHIJKLMNOPQRSTUVWXYZ1'.split('').slice(0, 27).map((x, i) => `<span style="display:grid;place-items:center;height:16px;border-radius:4px;font:700 9px ${f};background:${i === 11 ? a : '#1E293B'};outline:${i === 11 ? '2px solid #fff' : 'none'}">${x}</span>`).join('')}</div></div>`),
    why: 'A letter grid is moved through with the remote\'s arrow keys, one key at a time. It is slow, so television apps keep typing to a minimum and suggest results early.', alt: 'A phone or desktop has a real keyboard, so people type directly.' },
  { id: 'watch-stat', dev: 'watch', lvl: 3, n: 'one big number', d: 'a single large heart rate figure with a small label',
    draw: (a, f) => aWatchF(a, f, `<div><div style="font:800 34px ${f};color:#fff">72</div><div style="font:600 11px ${f};color:#D4D4D4">BPM</div></div>`),
    why: 'A glance at a watch lasts a second or two, so the screen shows one large number and nothing to navigate.', alt: 'A phone can show the number with a chart and history beneath it.' },
  { id: 'watch-reply', dev: 'watch', lvl: 3, n: 'two-button quick reply', d: 'a short message with two large buttons, Yes and Later',
    draw: (a, f) => aWatchF(a, f, `<div style="display:grid;gap:5px;width:100%;padding:0 8px"><span style="font:600 9px ${f};color:#D4D4D4">Dinner at 7?</span><span style="padding:7px;border-radius:12px;background:${a};font:700 12px ${f}">Yes</span><span style="padding:7px;border-radius:12px;background:#333;font:700 12px ${f}">Later</span></div>`),
    why: 'On a tiny screen a reply is one tap on one of a few big buttons. There is no room for a keyboard.', alt: 'A phone or desktop has a keyboard for a free-text reply.' },
  { id: 'watch-timer', dev: 'watch', lvl: 3, n: 'running timer with one Stop button', d: 'a large running time above a single red Stop button',
    draw: (a, f) => aWatchF(a, f, `<div style="display:grid;gap:6px;justify-items:center"><div style="font:800 26px ${f}">04:32</div><span style="padding:5px 20px;border-radius:14px;background:#B91C1C;font:700 11px ${f}">Stop</span></div>`),
    why: 'One running time and one large Stop button: nothing else fits on the screen, and nothing else is needed mid-workout.', alt: 'A phone can show laps, splits and a map as well.' },
];
aDef({
  id: 'device-match', time: 4, cat: 'taste', name: 'Device Match', points: 100, about: 'A feature is shown. Which device was it designed for?', diff: true,
  how: 'Each round names a feature, such as a bottom sheet or a right-click menu, and shows a small picture of it. Pick the device it was designed for. Think about how people use that device: a finger, a mouse and keyboard, a remote control, or a glance at a wrist. Easy: phone or desktop. Medium: adds television. Hard: adds smartwatch and trickier features.',
  make(level) {
    const devs = A_DEVS.slice(0, [2, 3, 4][level - 1]), dev = aPick(devs)[0], feat = aPick(A_FEATS.filter(x => x.dev === dev && x.lvl <= level)), a = aPick(AUI.accents), f = aPick(AUI.fonts);
    return {
      key: feat.id + a + level,
      build(host, done) {
        host.innerHTML = `<p class="arc-q">This is a <b>${esc(feat.n)}</b>. Which device was it designed for?</p><div class="arc-devshot" role="img" aria-label="${esc(feat.n)}: ${esc(feat.d)}">${feat.draw(a, f)}</div><div class="arc-opts">${devs.map((x, i) => `<button type="button" class="btn" data-i="${i}">${x[1]}</button>`).join('')}</div>`;
        host.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
          const i = +b.dataset.i, ok = devs[i][0] === dev; b.classList.add(ok ? 'right' : 'wrong'); host.querySelector(`[data-i="${devs.findIndex(x => x[0] === dev)}"]`).classList.add('right');
          done({ ok, explain: `<p>The ${esc(feat.n)} is made for the <b>${esc(devs.find(x => x[0] === dev)[1].toLowerCase())}</b>. ${esc(feat.why)} ${esc(feat.alt)}${ok ? '' : ` You chose the ${esc(devs[i][1].toLowerCase())}.`}</p>${aSrc(feat.src)}` });
        });
      }
    };
  }
});
