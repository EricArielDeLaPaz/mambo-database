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
const A_DEV = {
  watch: { name: 'Smartwatch', why: 'It is glanced at for a second, so it shows one big number and no navigation.' },
  phone: { name: 'Phone', why: 'It is held in one hand: a single column, large touch targets and navigation at the bottom, within reach of the thumb.' },
  tablet: { name: 'Tablet', why: 'It has room for two panes, a list on one side and the details on the other.' },
  desktop: { name: 'Desktop monitor', why: 'It can hold dense information: a sidebar, a table and small, precise controls for a mouse.' },
  tv: { name: 'Television', why: 'It is read from across the room, so it has huge text, very few choices and a clear focus highlight for the remote.' },
};
const aDevUI = {
  watch: (a, f, t) => `<div style="width:120px;height:120px;border-radius:50%;background:#0A0A0A;color:#fff;display:grid;place-items:center;text-align:center;border:6px solid #3A3A3A;font-family:${f}"><div><div style="font:800 18px ${f}">${esc(t.value.split(' ')[0])}</div><div style="font:500 11px ${f};color:#D4D4D4">${esc(t.stats[0][0])}</div></div></div>`,
  phone: (a, f, t) => `<div style="width:124px;height:212px;border-radius:20px;border:4px solid #1F1F1F;background:#fff;overflow:hidden;display:flex;flex-direction:column;font-family:${f};color:#0A0A0A"><div style="padding:12px 10px 6px;font:700 13px ${f}">${esc(t.title)}</div><div style="margin:0 10px;border-radius:10px;background:${a}22;padding:10px;font:400 11px/1.4 ${f}">${esc(t.sub)}</div><div style="margin:10px;height:40px;border-radius:10px;background:${a};color:#fff;display:grid;place-items:center;font:600 12px ${f}">${esc(t.cta)}</div><div style="margin-top:auto;display:flex;justify-content:space-around;padding:10px;border-top:1px solid #E5E5E5">${[0, 1, 2].map(i => `<span style="width:16px;height:16px;border-radius:50%;background:${i ? '#D4D4D4' : a}"></span>`).join('')}</div></div>`,
  tablet: (a, f, t) => `<div style="width:240px;height:160px;border-radius:12px;border:4px solid #1F1F1F;background:#fff;display:flex;overflow:hidden;font-family:${f};color:#0A0A0A"><div style="width:92px;border-right:1px solid #E5E5E5;padding:8px;display:grid;gap:6px;align-content:start">${t.items.map((x, i) => `<div style="padding:6px;border-radius:6px;font:600 10px ${f};background:${i ? 'transparent' : a + '22'}">${esc(x)}</div>`).join('')}</div><div style="flex:1;padding:12px"><div style="font:700 14px ${f}">${esc(t.title)}</div><div style="font:400 10px/1.4 ${f};color:#525252;margin:4px 0 8px">${esc(t.sub)}</div><div style="font:800 20px ${f}">${esc(t.value)}</div><div style="margin-top:8px;width:84px;height:26px;border-radius:6px;background:${a};color:#fff;display:grid;place-items:center;font:600 10px ${f}">${esc(t.cta)}</div></div></div>`,
  desktop: (a, f, t) => `<div style="width:240px;height:140px;border-radius:6px;border:3px solid #1F1F1F;background:#fff;display:flex;flex-direction:column;overflow:hidden;font-family:${f}"><div style="display:flex;gap:8px;align-items:center;padding:4px 8px;border-bottom:1px solid #E5E5E5;font:700 8px ${f}"><span style="width:8px;height:8px;border-radius:50%;background:${a}"></span>${esc(t.n)}<span style="margin-left:auto;color:#525252;font:400 7px ${f}">Search · Help · Account</span></div><div style="display:flex;flex:1"><div style="width:58px;background:#F5F5F5;padding:6px;display:grid;gap:4px;align-content:start;font:400 7px ${f};color:#404040">${t.tabs.concat(t.items).map(x => `<span>${esc(x)}</span>`).join('')}</div><div style="flex:1;padding:6px;display:grid;gap:3px;align-content:start">${[0, 1, 2, 3, 4, 5, 6].map(i => `<div style="display:grid;grid-template-columns:2fr 1fr 1fr 1fr;gap:6px;align-items:center;height:12px"><span style="height:5px;border-radius:2px;background:${i ? '#D4D4D4' : '#525252'}"></span><span style="height:5px;border-radius:2px;background:#E5E5E5"></span><span style="height:5px;border-radius:2px;background:#E5E5E5"></span><span style="height:5px;border-radius:2px;background:${a}66"></span></div>`).join('')}</div></div></div>`,
  tv: (a, f, t) => `<div style="width:240px;height:135px;border-radius:6px;border:5px solid #1F1F1F;background:#0F172A;color:#fff;padding:12px;font-family:${f}"><div style="font:800 20px ${f}">${esc(t.n)}</div><div style="display:flex;gap:10px;margin-top:14px">${[0, 1, 2].map(i => `<div style="width:68px;height:56px;border-radius:8px;background:${i ? '#1E293B' : a};outline:${i ? 'none' : '3px solid #fff'};outline-offset:2px;display:grid;place-items:center;font:700 13px ${f}">${esc(t.items[i].split(' ')[0])}</div>`).join('')}</div></div>`,
};
aDef({
  id: 'device-match', time: 12, cat: 'taste', name: 'Device Match', about: 'Drag each design onto the device it was made for.', diff: true,
  how: 'Three designs are shown. Drag each one onto the device it suits, or pick a device from the list under it. Then press Check. Think about screen size, how far away people are, and whether they use a finger, a mouse or a remote.',
  make(level) {
    const devs = aShuffle(level === 1 ? aPick([['watch', 'phone', 'tv'], ['watch', 'desktop', 'phone'], ['watch', 'tablet', 'tv'], ['tv', 'phone', 'desktop']]) : level === 2 ? Object.keys(A_DEV) : ['phone', 'tablet', 'desktop']).slice(0, 3), t = aPick(AUI.topics), a = aPick(AUI.accents), f = aPick(AUI.fonts), order = aShuffle(devs.slice());
    return {
      key: devs.slice().sort().join('') + t.n + a,
      build(host, done) {
        const sel = {};
        host.innerHTML = `<p class="arc-q">Which device is each design for?</p><div class="arc-dev">${order.map((d, i) => `<div class="arc-devtile" draggable="true" data-d="${d}"><div class="arc-devshot" aria-hidden="true">${aDevUI[d](a, f, t)}</div><label class="f"><span class="f-t">Design ${i + 1} is for</span><select data-d="${d}"><option value="">Choose a device</option>${devs.slice().sort().map(x => `<option value="${x}">${A_DEV[x].name}</option>`).join('')}</select></label></div>`).join('')}</div><div class="arc-slots" aria-label="Devices">${devs.slice().sort().map(x => `<div class="arc-slot" data-slot="${x}"><b>${A_DEV[x].name}</b><span data-on="${x}">Drop a design here</span></div>`).join('')}</div><p><button type="button" class="btn solid" id="dm-check" disabled>Check</button></p>`;
        const paint = () => { devs.forEach(x => { const who = order.findIndex(d => sel[d] === x); $(`[data-on="${x}"]`, host).textContent = who >= 0 ? 'Design ' + (who + 1) : 'Drop a design here' }); $('#dm-check', host).disabled = !(order.every(d => sel[d]) && new Set(Object.values(sel)).size === 3) };
        const set = (d, x) => { Object.keys(sel).forEach(k => { if (sel[k] === x && k !== d) { sel[k] = ''; $(`select[data-d="${k}"]`, host).value = '' } }); sel[d] = x; $(`select[data-d="${d}"]`, host).value = x; paint() };
        host.querySelectorAll('select').forEach(s => s.onchange = () => set(s.dataset.d, s.value));
        host.querySelectorAll('.arc-devtile').forEach(tl => tl.ondragstart = e => { e.dataTransfer.setData('text/plain', tl.dataset.d); e.dataTransfer.effectAllowed = 'move' });
        host.querySelectorAll('.arc-slot').forEach(sl => { sl.ondragover = e => { e.preventDefault(); sl.classList.add('over') }; sl.ondragleave = () => sl.classList.remove('over'); sl.ondrop = e => { e.preventDefault(); sl.classList.remove('over'); const d = e.dataTransfer.getData('text/plain'); if (d) set(d, sl.dataset.slot) } });
        $('#dm-check', host).onclick = () => {
          const ok = order.every(d => sel[d] === d);
          done({ ok, explain: `<ul>${order.map((d, i) => `<li><b>Design ${i + 1}</b> is for the ${A_DEV[d].name.toLowerCase()}. ${A_DEV[d].why}${sel[d] === d ? '' : ` You chose the ${A_DEV[sel[d]].name.toLowerCase()}.`}</li>`).join('')}</ul>` });
        };
      }
    };
  }
});
