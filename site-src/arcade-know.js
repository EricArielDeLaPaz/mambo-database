/* ===== Arcade: Design Know-How ===== */

/* ============ Name That Font ============ */
const A_FONT_EASY = ['Inter', 'Roboto', 'Open Sans', 'Lato', 'Montserrat', 'Poppins', 'Playfair Display', 'Lora', 'Merriweather', 'Oswald', 'Raleway', 'Pacifico', 'Lobster', 'Bebas Neue', 'Dancing Script', 'Press Start 2P', 'Orbitron', 'Caveat', 'Anton', 'Cinzel'];
const A_FONT_MED = [...A_FONT_EASY, 'Nunito', 'Work Sans', 'Rubik', 'DM Sans', 'Source Sans 3', 'PT Serif', 'Libre Baskerville', 'Josefin Sans', 'Quicksand', 'Karla', 'Barlow', 'Fira Sans', 'Space Grotesk', 'Manrope', 'Outfit', 'Archivo', 'Cabin', 'IBM Plex Sans', 'EB Garamond', 'Crimson Pro', 'Bitter', 'Noto Sans', 'Noto Serif', 'Mulish', 'Urbanist', 'Fredoka', 'Abril Fatface', 'Righteous', 'Bangers', 'Amatic SC'];
const aFontNorm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const A_W_NAME = { 400: 'Regular', 700: 'Bold' };
aDef({
  id: 'name-that-font', time: 10, cat: 'know', name: 'Name That Font', points: 130, diff: true, about: 'Look at a sample and type the name of the font.',
  how: 'A sample is set in a Google Font in Regular or Bold. Type the font family name and press Enter. Capital letters and spaces do not matter, so "playfairdisplay" works. You can also add the weight, such as "Inter Bold". Easy: 20 well-known fonts with a list to help you. Medium: about 50 fonts. Hard: any font in the Mambo library.',
  make(level) {
    const all = DATA.filter(e => e.type === 'typeface' && !/^Noto (Sans|Serif) (JP|KR|SC|Arabic|Devanagari|Hebrew|Thai)|Naskh/.test(e.name) && e.category !== 'monospace'), names = level === 1 ? A_FONT_EASY : level === 2 ? A_FONT_MED : all.map(e => e.name), pick = aPick(names.filter(n => all.some(x => x.name === n))), e = all.find(x => x.name === pick), w = (e.weights || []).includes(700) && Math.random() < .5 ? 700 : (e.weights || []).includes(400) ? 400 : e.weights[0];
    return {
      key: e.name + w + level,
      build(host, done) {
        loadFontCss(e.name); const id = 'ntf' + Math.random().toString(36).slice(2, 6);
        host.innerHTML = `<p class="arc-q">Name this font.</p><div class="arc-fontbox" id="${id}-s"><p class="note">Loading the font</p></div><form id="${id}-f" class="arc-fontform"><label class="f"><span class="f-t">Font name</span><input type="text" id="${id}-i" autocomplete="off" autocapitalize="off" spellcheck="false" ${level === 1 ? `list="${id}-l"` : ''} required></label>${level === 1 ? `<datalist id="${id}-l">${aShuffle(A_FONT_EASY).map(n => `<option value="${esc(n)}">`).join('')}</datalist>` : ''}<button type="submit" class="btn solid">Check</button></form><p class="note">Shown in ${A_W_NAME[w] || w}. Press Enter to check.</p>`;
        const show = () => { $(`#${id}-s`, host).innerHTML = `<div style="font:${w} 56px/1.1 '${e.name}',${aFall(e)};word-break:break-word">Hamburgefonstiv</div><div style="font:${w} 24px/1.4 '${e.name}',${aFall(e)};margin-top:12px">Quick zephyrs blow, vexing daft Jim. 0123456789</div>` };
        (document.fonts ? Promise.race([document.fonts.load(`${w} 40px "${e.name}"`), new Promise(r => setTimeout(r, 2500))]) : Promise.resolve()).catch(() => { }).then(show);
        const inp = $(`#${id}-i`, host); inp.focus();
        $(`#${id}-f`, host).onsubmit = ev => {
          ev.preventDefault(); const v = aFontNorm(inp.value), n = aFontNorm(e.name), wn = aFontNorm(A_W_NAME[w] || ''), ok = v === n || v === n + wn || v === wn + n; if (!v) return;
          done({ ok, explain: `<p>It is <b>${esc(e.name)}</b> in ${A_W_NAME[w] || w}. ${esc(e.summary)} You typed "${esc(inp.value)}".</p>` });
        };
      }
    };
  }
});

/* ============ UX Law Match ============ */
const A_LAWS = [
  ['Fitts\'s Law', 'The time to reach a target depends on how far away and how big it is. Make important targets large and close.', ['A checkout screen moves its main button to the bottom corner and makes it three times larger.', 'A mobile app puts its most used action at the bottom, within reach of the thumb, and makes it full width.']],
  ['Hick\'s Law', 'The time to decide grows with the number and complexity of choices.', ['A settings screen with 40 equal options is split into a few short groups so people can decide faster.', 'A phone menu with twelve choices is cut down to four main ones, with the rest under More.']],
  ['Jakob\'s Law', 'People spend most of their time on other products, so they expect yours to work like those.', ['A designer keeps the shopping cart icon in the top right of the page because that is where shoppers expect it.', 'A new banking app uses a familiar bottom tab bar and standard form controls instead of a fresh invention.']],
  ['Miller\'s Law', 'People can hold only a small number of items in working memory, so chunk information into groups.', ['A long card number is shown in groups of four digits so it is easier to read and remember.', 'A phone number field splits the digits into three short groups.']],
  ['Law of Proximity', 'Things that are close together are seen as related.', ['In a form, each label sits close to its own field and farther from the field above.', 'A product card puts the price right under the product name, with a large gap before the next product.']],
  ['Law of Similarity', 'Elements that look alike are seen as belonging to the same group.', ['All links in a footer share one color and underline, so they read as a single group.', 'Every clickable chip uses the same shape and color, so people know they behave the same way.']],
  ['Law of Common Region', 'Elements inside a shared boundary are seen as grouped.', ['A settings page puts related options inside a bordered card, so they read as one group.', 'A dashboard places each metric group on its own panel with a background color.']],
  ['Von Restorff Effect', 'When several similar items are shown, the one that is different is the one people remember.', ['On a pricing page, the recommended plan has a bold outline and a label while the others are plain.', 'The single primary button on a screen is filled with the brand color while the rest are outlined.']],
  ['Doherty Threshold', 'People stay engaged when the system responds in under about 400 milliseconds.', ['A team shows a skeleton screen and instant feedback so the interface feels responsive while data loads.', 'An engineer speeds up a search so results appear almost as fast as people type.']],
  ['Postel\'s Law', 'Be liberal in what you accept from others and conservative in what you send.', ['A phone field accepts spaces, dashes and brackets, then saves the number in one clean format.', 'A date field accepts 3/4/26 and March 4, 2026, and stores one standard date.']],
  ['Tesler\'s Law', 'Every system has some complexity that cannot be removed. Someone has to deal with it, the designer or the user.', ['A team decides to build a smart default for a complicated tax form so users do not have to understand it.', 'The designers take on the work of detecting the person\'s country so the form does not have to ask.']],
  ['Peak-End Rule', 'People judge an experience mostly by its most intense moment and by how it ended.', ['After a long sign-up, a team adds a warm, clear confirmation screen so the experience ends on a good note.', 'A delivery app focuses on making the last step, the handoff and the thank you, feel great.']],
  ['Zeigarnik Effect', 'People remember unfinished tasks better than finished ones.', ['A to-do app keeps unfinished tasks pinned at the top, where they stay on people\'s minds.', 'A learning app shows an unfinished lesson on the home screen to bring learners back.']],
  ['Goal-Gradient Effect', 'The closer people get to a goal, the more motivated they are to finish.', ['A loyalty card comes with two stamps already filled in, so it feels closer to done.', 'A checkout shows "Step 3 of 4" so people feel they are almost there.']],
  ['Serial Position Effect', 'People remember the first and last items in a list best.', ['A navigation bar puts the most important links at the start and the end, with less important ones in the middle.', 'A mobile tab bar puts Home first and Account last, and the less used tabs between them.']],
  ['Aesthetic-Usability Effect', 'People see attractive designs as easier to use, and are more forgiving of small problems.', ['A team polishes the look of a prototype and testers say it feels simpler, even though the flow did not change.', 'Users forgive a slow page more readily when the design looks clean and well made.']],
  ['Pareto Principle', 'Roughly 80 percent of the effects come from 20 percent of the causes.', ['A team finds that a handful of features account for most of the usage and focuses its redesign on them.', 'Designers fix the few screens where most users drop off before touching the rest.']],
  ['Parkinson\'s Law', 'A task expands to fill the time available for it.', ['A product manager sets short deadlines for design reviews so the work does not drag on.', 'A team that has two weeks for a simple task notices it takes the whole two weeks.']],
];
aDef({
  id: 'ux-law-match', time: 6, cat: 'know', name: 'UX Law Match', points: 100, diff: true, about: 'Match a design decision to the UX law behind it.',
  how: 'Each round describes a design decision. Pick the law, effect or principle that explains it. The laws come from psychology and design, and the explanations list what each one says.',
  make(level) {
    const i = aInt(0, A_LAWS.length - 1), L = A_LAWS[i], s = aInt(0, L[2].length - 1), clash = [[1, 3], [4, 5, 6, 7], [8, 15], [9, 10], [11, 12, 13, 14], [16, 17]].find(c => c.includes(i)) || [], skip = clash.map(k => A_LAWS[k]);
    fam = [[0, 1, 2, 3], [4, 5, 6, 7], [8, 15, 9, 10], [11, 12, 13, 14], [16, 17]].find(c => c.includes(i)) || [], ok = A_LAWS.filter(x => !skip.includes(x) && x !== L), same = ok.filter(x => fam.includes(A_LAWS.indexOf(x))), other = ok.filter(x => !fam.includes(A_LAWS.indexOf(x)));
    const wrong = (level === 1 ? [...aShuffle(other), ...aShuffle(same)] : level === 2 ? aShuffle(ok) : [...aShuffle(same), ...aShuffle(other)]).slice(0, 3), opts = aShuffle([L, ...wrong]);
    return {
      key: i + '.' + s,
      build(host, done) {
        host.innerHTML = `<p class="arc-q">Which law explains this?</p><p class="arc-scn">${esc(L[2][s])}</p><div class="arc-opts">${opts.map((o, k) => `<button type="button" class="btn" data-i="${k}">${esc(o[0])}</button>`).join('')}</div>`;
        host.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const k = +b.dataset.i, ok = opts[k] === L; b.classList.add(ok ? 'right' : 'wrong'); host.querySelector(`[data-i="${opts.indexOf(L)}"]`).classList.add('right'); done({ ok, explain: `<p>It is <b>${esc(L[0])}</b>. ${esc(L[1])}${ok ? '' : ` You chose ${esc(opts[k][0])}: ${esc(opts[k][1])}`}</p>` }) });
      }
    };
  }
});

/* ============ Pattern Name ============ */
const aPx = (x, w) => `<div style="font:400 14px/1.4 Inter,system-ui,sans-serif;color:#0a0a0a;${w ? `width:${w}px;max-width:100%` : ''}">${x}</div>`;
const aPill = (t, o = '') => `<span style="display:inline-flex;align-items:center;min-height:32px;padding:0 12px;border-radius:999px;font:600 13px Inter,sans-serif;${o}">${t}</span>`;
const A_PATTERNS = [
  { n: 'Breadcrumb', g: 'nav', d: 'A trail of links showing where the page sits in the site, so people can step back up.', m: () => aPx('<span style="color:#1D4ED8">Home</span> › <span style="color:#1D4ED8">Shop</span> › <span style="color:#1D4ED8">Shoes</span> › <b>Running</b>') },
  { n: 'Pagination', g: 'nav', d: 'Numbered links that split a long list into pages.', m: () => aPx(`<div style="display:flex;gap:8px;align-items:center">${['‹', 1, 2, 3, 4, '›'].map(x => `<span style="display:grid;place-items:center;min-width:36px;height:36px;border-radius:8px;border:1.5px solid ${x === 3 ? '#0a0a0a' : '#A3A3A3'};${x === 3 ? 'background:#0a0a0a;color:#fff' : ''}">${x}</span>`).join('')}</div>`) },
  { n: 'Stepper', g: 'nav', d: 'A row of numbered steps that shows progress through a multi-step flow.', m: () => aPx(`<div style="display:flex;align-items:center;gap:8px">${['Account', 'Details', 'Review'].map((x, i) => `${i ? '<span style="width:24px;height:2px;background:#737373"></span>' : ''}<span style="display:grid;place-items:center;width:28px;height:28px;border-radius:50%;background:${i < 2 ? '#0a0a0a' : '#fff'};color:${i < 2 ? '#fff' : '#0a0a0a'};border:2px solid #0a0a0a;font-weight:700">${i + 1}</span><span style="font-weight:${i === 1 ? 700 : 400}">${x}</span>`).join('')}</div>`) },
  { n: 'Tabs', g: 'nav', d: 'A row of labels that switches between views of related content on the same page.', m: () => aPx(`<div style="display:flex;gap:16px;border-bottom:1px solid #D4D4D4">${['Overview', 'Activity', 'Settings'].map((x, i) => `<span style="padding:8px 0;font-weight:600;${i === 1 ? 'border-bottom:3px solid #0a0a0a' : 'color:#525252'}">${x}</span>`).join('')}</div>`) },
  { n: 'Segmented control', g: 'nav', d: 'A joined set of options where exactly one is chosen, often to change a view or a setting.', m: () => aPx(`<div style="display:inline-flex;padding:4px;border-radius:10px;background:#E5E5E5">${['Day', 'Week', 'Month'].map((x, i) => `<span style="padding:6px 16px;border-radius:8px;font-weight:600;${i === 1 ? 'background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.25)' : 'color:#404040'}">${x}</span>`).join('')}</div>`) },
  { n: 'Modal dialog', g: 'over', d: 'A window over a dimmed page that asks for a decision and blocks the rest of the page until it is answered.', m: () => `<div style="background:rgba(0,0,0,.55);padding:20px;border-radius:12px">${aPx('<div style="background:#fff;border-radius:12px;padding:16px;display:grid;gap:12px"><b style="font-size:16px">Delete this file?</b><span style="color:#404040">This cannot be undone.</span><div style="display:flex;gap:8px;justify-content:flex-end"><span style="padding:8px 12px;border:1.5px solid #404040;border-radius:8px;font-weight:600">Cancel</span><span style="padding:8px 12px;background:#B91C1C;color:#fff;border-radius:8px;font-weight:600">Delete</span></div></div>')}</div>` },
  { n: 'Popover', g: 'over', d: 'A small panel attached to the control that opened it, holding extra options or details, and closing when you click away.', m: () => aPx('<div style="display:grid;gap:8px;justify-items:start"><span style="padding:8px 12px;border:1.5px solid #404040;border-radius:8px;font-weight:600">Share</span><div style="border:1px solid #A3A3A3;border-radius:12px;padding:8px;box-shadow:0 4px 12px rgba(0,0,0,.18);display:grid;min-width:160px"><span style="padding:8px">Copy link</span><span style="padding:8px">Email</span><span style="padding:8px">Embed</span></div></div>') },
  { n: 'Tooltip', g: 'over', d: 'A tiny label that appears on hover or focus to name or explain a control.', m: () => aPx('<div style="display:grid;gap:4px;justify-items:center;width:120px"><span style="padding:4px 8px;border-radius:6px;background:#0a0a0a;color:#fff;font-size:12px">Archive</span><span style="display:grid;place-items:center;width:40px;height:40px;border:1.5px solid #404040;border-radius:8px">▤</span></div>') },
  { n: 'Toast', g: 'over', d: 'A brief message that appears and fades away on its own to confirm something, often with an Undo.', m: () => aPx('<div style="display:inline-flex;gap:16px;align-items:center;padding:12px 16px;border-radius:10px;background:#0a0a0a;color:#fff">Photo deleted <b style="text-decoration:underline">Undo</b></div>') },
  { n: 'Banner', g: 'over', d: 'A full-width message at the top of a page about something that affects the whole site or account.', m: () => aPx('<div style="padding:12px 16px;background:#FEF3C7;border:1px solid #B45309;border-radius:8px;color:#451A03">Scheduled maintenance tonight from 10 p.m. to midnight.</div>') },
  { n: 'Accordion', g: 'content', d: 'Stacked headings that expand and collapse to reveal their content, one section at a time.', m: () => aPx(`<div style="border:1px solid #A3A3A3;border-radius:10px;overflow:hidden">${['Shipping', 'Returns', 'Warranty'].map((x, i) => `<div style="padding:12px 16px;${i ? 'border-top:1px solid #D4D4D4;' : ''}display:flex;justify-content:space-between;font-weight:600"><span>${x}</span><span>${i === 1 ? '⌃' : '⌄'}</span></div>${i === 1 ? '<div style="padding:0 16px 12px;color:#404040">Return within 30 days.</div>' : ''}`).join('')}</div>`, 260) },
  { n: 'Carousel', g: 'content', d: 'A row of items shown one or a few at a time, moved with arrows or swipes.', m: () => aPx('<div style="display:grid;gap:8px;justify-items:center"><div style="display:flex;align-items:center;gap:8px"><span>‹</span><span style="width:160px;height:80px;border-radius:10px;background:linear-gradient(135deg,#1D4ED8,#BFDBFE)"></span><span>›</span></div><div style="display:flex;gap:6px"><i style="width:8px;height:8px;border-radius:50%;background:#0a0a0a"></i><i style="width:8px;height:8px;border-radius:50%;background:#A3A3A3"></i><i style="width:8px;height:8px;border-radius:50%;background:#A3A3A3"></i></div></div>') },
  { n: 'Chips', g: 'content', d: 'Compact labels that show a tag, filter or choice, often with a way to remove them.', m: () => aPx(`<div style="display:flex;gap:8px;flex-wrap:wrap">${['Design ✕', 'Remote ✕', 'Full time ✕'].map(x => aPill(x, 'border:1.5px solid #404040')).join('')}</div>`) },
  { n: 'Avatar group', g: 'content', d: 'Overlapping profile pictures that show who is involved, with a count for the rest.', m: () => aPx(`<div style="display:flex;align-items:center">${['#1D4ED8', '#047857', '#B91C1C'].map((c, i) => `<span style="width:36px;height:36px;border-radius:50%;background:${c};border:2px solid #fff;margin-left:${i ? -10 : 0}px"></span>`).join('')}<span style="display:grid;place-items:center;width:36px;height:36px;border-radius:50%;background:#E5E5E5;border:2px solid #fff;margin-left:-10px;font-weight:700;font-size:12px">+4</span></div>`) },
  { n: 'Autocomplete', g: 'content', d: 'A field that suggests matching options as you type.', m: () => aPx('<div style="width:220px"><div style="border:1.5px solid #404040;border-radius:8px;padding:10px 12px">lis<span style="opacity:.5">|</span></div><div style="border:1px solid #A3A3A3;border-top:0;border-radius:0 0 8px 8px"><div style="padding:8px 12px;background:#F0F0F0">Lisbon</div><div style="padding:8px 12px">Lisieux</div><div style="padding:8px 12px">Listowel</div></div></div>') },
  { n: 'Skeleton screen', g: 'feed', d: 'Gray placeholder shapes that mimic the layout while the real content loads.', m: () => aPx('<div style="display:flex;gap:12px;align-items:center"><span style="width:48px;height:48px;border-radius:50%;background:#E5E5E5"></span><div style="display:grid;gap:8px"><span style="width:140px;height:12px;border-radius:6px;background:#E5E5E5"></span><span style="width:100px;height:12px;border-radius:6px;background:#E5E5E5"></span></div></div>') },
  { n: 'Progress bar', g: 'feed', d: 'A bar that fills to show how much of a task is done.', m: () => aPx('<div style="width:220px;display:grid;gap:4px"><span style="font-weight:600">Uploading 60%</span><span style="height:10px;border-radius:5px;background:#E5E5E5;overflow:hidden"><span style="display:block;width:60%;height:100%;background:#1D4ED8"></span></span></div>') },
  { n: 'Empty state', g: 'feed', d: 'A friendly screen shown when there is nothing to display yet, with a clear next step.', m: () => aPx('<div style="display:grid;gap:8px;justify-items:center;text-align:center;padding:12px"><span style="font-size:28px">▢</span><b>No projects yet</b><span style="color:#404040">Create one to get started.</span><span style="padding:8px 16px;background:#0a0a0a;color:#fff;border-radius:8px;font-weight:600">New project</span></div>') },
  { n: 'Badge', g: 'feed', d: 'A small count or dot on an icon that signals something new or unread.', m: () => aPx('<span style="position:relative;display:inline-grid;place-items:center;width:44px;height:44px;border:1.5px solid #404040;border-radius:10px">🔔<span style="position:absolute;top:-8px;right:-8px;min-width:20px;height:20px;padding:0 4px;box-sizing:border-box;border-radius:10px;background:#B91C1C;color:#fff;font:700 12px/20px Inter,sans-serif;text-align:center">3</span></span>') },
];
aDef({
  id: 'pattern-name', time: 4, cat: 'know', name: 'Pattern Name', points: 100, diff: true, about: 'Name the UI pattern you are looking at.',
  how: 'A small interface piece is shown. Pick its name. Easy: the choices are very different. Medium and hard: the choices come from the same family, such as the overlays or the navigation patterns, so you need to know the exact name.',
  make(level) {
    const P = aPick(A_PATTERNS), same = A_PATTERNS.filter(x => x !== P && x.g === P.g), diff = A_PATTERNS.filter(x => x !== P && x.g !== P.g), wrong = (level === 1 ? aShuffle(diff) : [...aShuffle(same).slice(0, level === 3 ? 3 : 2), ...aShuffle(diff)]).slice(0, 3), opts = aShuffle([P, ...wrong]);
    return {
      key: P.n + level + opts.map(o => o.n).join(''),
      build(host, done) {
        host.innerHTML = `<div class="arc-miniui arc-solo">${P.m()}</div><p class="arc-q">What is this pattern called?</p><div class="arc-opts">${opts.map((o, i) => `<button type="button" class="btn" data-i="${i}">${esc(o.n)}</button>`).join('')}</div>`;
        host.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { const i = +b.dataset.i, ok = opts[i] === P; b.classList.add(ok ? 'right' : 'wrong'); host.querySelector(`[data-i="${opts.indexOf(P)}"]`).classList.add('right'); done({ ok, explain: `<p>It is a <b>${esc(P.n.toLowerCase())}</b>. ${esc(P.d)}${ok ? '' : ` A ${esc(opts[i].n.toLowerCase())} is: ${esc(opts[i].d.charAt(0).toLowerCase() + opts[i].d.slice(1))}`}</p>` }) });
      }
    };
  }
});

/* ============ Word Choice ============ */
const aWBtn = (t, d) => `<span style="display:inline-flex;align-items:center;min-height:44px;padding:0 20px;border-radius:8px;background:${d ? '#fff' : '#0a0a0a'};color:${d ? '#0a0a0a' : '#fff'};${d ? 'border:1.5px solid #404040;' : ''}font:600 15px Inter,system-ui,sans-serif">${esc(t)}</span>`;
const A_WORDS = {
  button: x => aPx(`<div style="display:grid;gap:8px"><span style="color:#525252">${esc(x.ctx)}</span>${aWBtn(x.t)}</div>`),
  error: x => aPx(`<div style="border:1.5px solid #B91C1C;border-radius:8px;padding:12px 16px;background:#FEF2F2;color:#450A0A"><b>✕</b> ${esc(x.t)}</div>`),
  empty: x => aPx(`<div style="display:grid;gap:8px;justify-items:center;text-align:center"><b style="font-size:16px">${esc(x.t)}</b><span style="color:#404040">${esc(x.b)}</span>${x.c ? aWBtn(x.c) : ''}</div>`),
  dialog: x => aPx(`<div style="border:1px solid #737373;border-radius:12px;padding:16px;display:grid;gap:12px"><b style="font-size:16px">${esc(x.t)}</b><span style="color:#404040">${esc(x.b)}</span><div style="display:flex;gap:8px;justify-content:flex-end">${aWBtn(x.c1, 1)}${aWBtn(x.c2)}</div></div>`),
  toast: x => aPx(`<div style="display:inline-flex;gap:16px;align-items:center;padding:12px 16px;border-radius:10px;background:#0a0a0a;color:#fff">${esc(x.t)}</div>`),
  hint: x => aPx(`<div style="display:grid;gap:4px"><b>${esc(x.l)}</b><span style="border:1.5px solid #737373;border-radius:8px;padding:10px 12px;color:#737373">••••••••</span><span style="font-size:13px;color:#404040">${esc(x.t)}</span></div>`),
};
const A_WORD_PAIRS = [
  ['button', 'Finishing a sign-up form', { t: 'Create account' }, { t: 'Submit' }, 'It says what will happen. "Submit" describes the person\'s action, not the result.'],
  ['button', 'The last step of checkout', { t: 'Pay $63.00' }, { t: 'Continue' }, 'It names the action and the cost, so there are no surprises.'],
  ['button', 'Confirming a delete', { t: 'Delete file' }, { t: 'Yes' }, 'A specific verb makes the consequence clear even if the question above is missed.'],
  ['button', 'Starting a free trial', { t: 'Start 7-day trial' }, { t: 'Click here' }, 'Say what you get. "Click here" wastes the label and tells nothing.'],
  ['button', 'Saving a settings page', { t: 'Save changes' }, { t: 'OK' }, '"OK" does not say what is being confirmed. Verb plus object does.'],
  ['button', 'Linking to the plans page', { t: 'See pricing' }, { t: 'Learn more' }, 'A specific destination beats a vague label.'],
  ['button', 'Moving to a yearly plan', { t: 'Switch to annual' }, { t: 'Change' }, 'It says what changes, not just that something does.'],
  ['error', 'A password that is too short', { t: 'Use at least 8 characters.' }, { t: 'Invalid input.' }, 'Say what is wrong and how to fix it. "Invalid" leaves people guessing.'],
  ['error', 'A declined card', { t: 'Your card was declined. Try another card or contact your bank.' }, { t: 'Error 402: payment failure.' }, 'Plain words and a next step beat an internal code.'],
  ['error', 'A username that is already taken', { t: 'That username is taken. Try ana_silva2.' }, { t: 'Username not available. You must choose a different one.' }, 'Offer a way forward and avoid commanding the person.'],
  ['error', 'A page that does not exist', { t: 'We cannot find that page. Check the address or go back home.' }, { t: 'Oops! Something went terribly wrong!!!' }, 'Be calm and specific. Jokes and panic make people feel worse.'],
  ['error', 'A file that is too large', { t: 'This file is 12 MB. The limit is 10 MB.' }, { t: 'File too big.' }, 'Give the numbers so people know how much to cut.'],
  ['error', 'Losing the internet connection', { t: 'You are offline. We will send this when you reconnect.' }, { t: 'Network error.' }, 'Explain what happens next, and do not leave people unsure if their work is safe.'],
  ['empty', 'A saved items page with nothing saved', { t: 'Nothing saved yet', b: 'Tap the heart on any item to keep it here.', c: 'Browse items' }, { t: 'No data', b: 'There are no records.' }, 'An empty state should explain and offer the first step.'],
  ['empty', 'A search with no matches', { t: 'No results for "lamp"', b: 'Try a shorter word or check the spelling.' }, { t: 'Zero results.', b: '' }, 'Echo the search and suggest what to try.'],
  ['empty', 'An inbox with no messages', { t: 'You are all caught up', b: 'New messages will show up here.' }, { t: 'Inbox empty', b: '' }, 'A warm, clear message tells people this is expected, not broken.'],
  ['dialog', 'Leaving a draft', { t: 'Discard this draft?', b: 'You will lose your changes.', c1: 'Keep editing', c2: 'Discard' }, { t: 'Are you sure?', b: 'This action cannot be undone.', c1: 'Cancel', c2: 'OK' }, 'Name the thing, the result and use button labels that match the question.'],
  ['dialog', 'Signing out', { t: 'Sign out of Tempo?', b: 'You can sign back in anytime.', c1: 'Stay signed in', c2: 'Sign out' }, { t: 'Warning', b: 'Do you wish to proceed?', c1: 'No', c2: 'Yes' }, 'Yes and No force people to re-read the question. Use clear verbs.'],
  ['dialog', 'Cancelling a plan', { t: 'Cancel your plan?', b: 'You keep access until June 30.', c1: 'Keep plan', c2: 'Cancel plan' }, { t: 'Confirm cancellation', b: 'Proceed?', c1: 'No', c2: 'Yes' }, 'Tell people what they get to keep and what the buttons do.'],
  ['toast', 'After sending a message', { t: 'Message sent' }, { t: 'Your message has been successfully sent to the recipient!' }, 'Short confirmations are read in a glance. Skip words that add nothing.'],
  ['toast', 'After deleting a photo', { t: 'Photo deleted. Undo' }, { t: 'Operation completed.' }, 'Say what happened and offer the way back.'],
  ['toast', 'After copying a link', { t: 'Link copied' }, { t: 'Copying to clipboard completed successfully.' }, 'Use everyday words people would say aloud.'],
  ['hint', 'Help under a password field', { l: 'Password', t: 'Use 8 or more characters with a number.' }, { l: 'Password', t: 'Password must satisfy complexity requirements.' }, 'Say the rule in plain words before people break it.'],
];
aDef({
  id: 'word-choice', time: 4, cat: 'know', name: 'Word Choice', points: 100, diff: true, about: 'Two ways to say it. Pick the words that serve people best.',
  how: 'Each round shows the same interface moment with two different texts. Pick the one that is clearer, kinder and more useful. Good microcopy is specific, says what happens next, uses everyday words and never blames the person.',
  make(level) {
    const tier = [[2, 3, 6, 9, 12, 16, 19, 21], [0, 1, 5, 7, 10, 15, 17], [4, 8, 11, 13, 14, 18, 20]][level - 1], i = aPick(tier), [kind, ctx, good, bad, why] = A_WORD_PAIRS[i], flip = aSide();
    return {
      key: i + (flip ? 'f' : ''),
      build(host, done) {
        const pair = flip ? [bad, good] : [good, bad], ans = flip ? 1 : 0, draw = x => `<div class="arc-miniui">${A_WORDS[kind]({ ...x, ctx })}</div>`;
        aPicks(host, `${esc(ctx)}. Which wording is better?`, pair.map(draw), ans, () => `<p>Design ${'AB'[ans]} is better. ${esc(why)}</p>`, done);
      }
    };
  }
});
