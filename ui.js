/* The page. The leading animal is `now`, a plain row of numbers; a friend may walk beside it; the family remembers everyone. */
{
const { GENES, mix, clamp, step } = CORE, { ANCESTORS, CATS, DOGS, encode, decode, blend, cross, wild, name } = BEASTS, { Sound, Family, key } = LIFE, $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touchy = matchMedia('(max-width:660px)');
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* the page works without it */ } };
// the last choice wins; without one, the browser's own language
let lang = 'en'; try { lang = localStorage.getItem('beasts-lang') || (/^zh/i.test(navigator.language) ? 'zh' : 'en'); } catch (e) { lang = /^zh/i.test(navigator.language) ? 'zh' : 'en'; } if (!LANG.WORDS[lang]) { lang = 'en'; }
const PACKS = { beasts: ANCESTORS, cats: CATS, dogs: DOGS }, ALL = ANCESTORS.concat(CATS, DOGS), BORN = new Map(ALL.map(([n, g]) => [key(g), n]));
const W = () => LANG.WORDS[lang];
let stage = null;
try { stage = new DRAW.Stage($('view'), { grass: innerWidth < 700 ? .55 : 1 }); }
catch (e) { $('facts').textContent = W().nogl; console.error(e); }

if (stage) {
const start = saved => {
  if (LANG.WORDS[saved.lang]) { lang = saved.lang; }
  const V = $('view'), live = { hour: saved.hour ?? 0, wantHour: saved.hour ?? 0, season: [0, 0, 0], wantSeason: saved.season ?? 0, time: 0, travel: 0, speed: 0 }; if (live.wantSeason) { live.season[live.wantSeason - 1] = 1; }
  let now = decode(saved.code || location.hash.slice(1)) || Object.assign({}, ANCESTORS[0][1]), morph = null, ripen = null, tab = 'Body', picking = '', past = [], next = [], litter = null, grownBy = null, called = '';
  let pack = saved.pack || Object.keys(PACKS).find(p => PACKS[p].some(a => encode(a[1]) === encode(now))) || 'beasts', want = saved.pace ?? (calm ? 0 : 1);
  const animal = () => { const a = { body: null, genes: null, full: null, mover: new MOVE.Mover(), open: 1, happy: false, gaze: [0, 0], at: [0, 0, 0], to: [0, 0, 0], blink: 2, wander: [0, 0], again: 0, regard: false, stroked: -9, content: 0, heart: 0 }; a.mover.want = want; a.mover.pace = Math.max(0, want); a.mover.sit = want < 0 ? 1 : 0; return a; };
  let lead = animal(), pals = []; const MOST = touchy.matches ? 7 : 11, everyone = () => [lead, ...pals], both = () => everyone().filter(a => a.body);
  const family = new Family(() => { if (ready) { strip(); if (!$('tree').hidden && document.activeElement?.id !== 'given') { tree(focus); } } }), sound = new Sound(read('beasts-sound', true)); let ready = false, focus = null;

  // ---- growing happens in workers; only the newest wish is kept
  const grower = done => {
    const w = new Worker(location.protocol === 'file:' ? URL.createObjectURL(new Blob([`(${CORE.source})(self)`], { type: 'text/javascript' })) : 'core.js'); let busy = false, wish = null, id = 0;
    const send = () => { if (!busy && wish) { busy = wish; w.postMessage({ genes: wish.genes, fine: wish.fine, id: ++id }); wish = null; } };
    w.onmessage = e => { const b = busy; busy = false; done(e.data, b); send(); };
    return { ask(genes, fine, more) { wish = { genes: Object.assign({}, genes), fine, more }; send(); }, get busy() { return !!busy || !!wish; } };
  };
  const dress = (m, wish) => { const a = wish.more; if (!everyone().includes(a)) { return; } if (a.body) { stage.free(a.body); } a.body = stage.beast(m); a.genes = wish.genes; a.mover.body(m); if (a === lead) { grownBy = m; } facts(); place(); };
  let settle = 0, address = 0; const main = grower(dress); let waiting = []; const second = grower((m, wish) => { dress(m, wish); more(); }), more = () => { if (!second.busy && waiting.length) { const a = waiting.shift(); if (pals.includes(a)) { second.ask(a.full, a.fine, a); } else { more(); } } }, hatch = (a, fine) => { a.fine = fine; waiting = waiting.filter(q => q !== a).concat(a); setTimeout(more); }, grow = fine => main.ask(now, fine, lead);
  const names = () => pals.length === 1 ? W().two(called, nameOf(pals[0].full)) : pals.length ? W().many(called, pals.length) : called;
  const facts = () => { const n = names(); $('facts').textContent = meter ? meter : grownBy ? W().facts(n, both().reduce((s, a) => s + a.body.count / 3, 0).toLocaleString('en'), Math.max(1, Math.round(grownBy.ms))) : W().first; };
  const regrow = () => { grow(0); clearTimeout(settle); settle = setTimeout(() => { if (!morph && !ripen) { grow(1); } }, 220); };

  // ---- names, code and history
  const nameOf = g => { const k = key(g), r = family.get(k); return r && r.n || (BORN.has(k) ? LANG.title(BORN.get(k), lang) : name(g, lang)); };
  const label = () => { called = nameOf(now); const c = encode(now); if (document.activeElement !== $('codebox')) { $('codebox').value = c; } clearTimeout(address); address = setTimeout(() => { try { history.replaceState(null, '', '#' + encode(now)); } catch (e) { /* a frame may refuse */ } }, 600); document.querySelectorAll('#strip .card').forEach(b => b.setAttribute('aria-current', b.dataset.code === c)); };
  const whole = () => Object.assign({}, morph ? morph.to : now, ripen || morph && morph.grow ? { age: 1 } : {});
  const remember = () => { past.push(encode(whole())); if (past.length > 80) { past.shift(); } next = []; buttons(); };
  const buttons = () => { $('undo').disabled = !past.length; $('redo').disabled = !next.length; };
  const become = (g, { grow: up = false, quiet = false } = {}) => { if (!quiet) { remember(); } ripen = null; const to = Object.assign({}, g); if (up) { to.age = .12; } morph = { from: Object.assign({}, now), to, t: calm ? 1 : 0, grow: up }; };
  const say = t => { $('say').textContent = t; };

  // ---- the friend beside it
  /** Everyone gets a spot: the tall ones on the far side, the small ones near, each lane staggered so that faces show. */
  const place = () => {
    const all = both(); if (all.length < 2 || !lead.body) { if (lead) { lead.to = [0, 0, 0]; } return; } const long = i => [Math.max(i.front, .4), i.B / 2 + Math.min(i.tail * .7, .55)], sorted = all.slice().sort((a, b) => b.body.info.tall - a.body.info.tall || a.nth - b.nth), n = all.length;
    const lanes = n < 4 ? 2 : n < 8 ? 3 : 4, rows = Array.from({ length: lanes }, () => []); sorted.forEach((a, k) => rows[Math.min(lanes - 1, Math.floor(k * lanes / n))].push(a));
    let x = 0; const at = rows.map((r, k) => { const w = Math.max(...r.map(a => a.body.info.c + (n < 4 ? a.body.info.wing * .14 : 0))); if (k) { x += w; } const here = x; x += w + (n > 3 ? .46 : .24); return here; }), mid = (at[0] + at[lanes - 1]) / 2;
    rows.forEach((r, k) => {
      r.sort((a, b) => (a === lead ? -1 : b === lead ? 1 : a.nth - b.nth)); const gap = n < 3 ? 0 : .10, total = r.reduce((s, a) => s + long(a.body.info)[0] + long(a.body.info)[1] + gap, 0); let z = total / 2 + (lanes === 2 && n < 3 ? (k ? -.11 : .21) * r[0].body.info.B * 2 : (k % 2 ? -.30 : .30) - (k - (lanes - 1) / 2) * .22);
      r.forEach(a => { const [f, b] = long(a.body.info); a.to = n < 3 ? [at[k] - mid, 0, (k ? -.22 : .42) * a.body.info.B] : [at[k] - mid, 0, z - f]; z -= f + b + gap; if (a.fresh) { a.fresh = false; a.at = [a.to[0], 0, a.to[2] - 2.6 - Math.random()]; } });
    });
  };
  /** A crowd is looked at from higher up and more from the front, as for a family portrait. The first drag gives the view back. */
  let posed = false, turnTo = null; const pose = () => { const crowd = pals.length > 2; if (crowd !== posed) { posed = crowd; turnTo = crowd ? [-.66, .22, .92] : [-.88, .035, 1]; } };
  let nth = 0; const detail = n => n < 3 ? 1 : n < 5 ? .5 : .12;
  const drop = a => { if (a.body) { stage.free(a.body); a.body = null; } }, home = a => { const gone = a ? [a] : pals; pals = a ? pals.filter(q => q !== a) : []; gone.forEach(drop); pose(); place(); label(); facts(); roll(); tip(); strip(); };
  const join = (g, n) => { const a = animal(); a.full = Object.assign({}, g); a.mover.follow = 0; a.fresh = true; a.nth = ++nth; if (pals.length >= MOST) { drop(pals.shift()); } pals.push(a); hatch(a, detail(n || pals.length + 1)); pose(); return a; };
  const invite = g => { join(g); say(W().two(called, nameOf(g))); facts(); roll(); tip(); strip(); };
  /** A friend steps forward: from now on the sliders, the code and the crossing are about it. */
  const swap = a => {
    if (!a || !a.body || morph || ripen) { return; } remember(); const old = lead, was = Object.assign({}, now); pals[pals.indexOf(a)] = old; lead = a; now = Object.assign({}, lead.full); old.full = was; [old.nth, a.nth] = [a.nth || ++nth, old.nth || 0]; lead.mover.follow = null; lead.mover.want = want; old.mover.follow = lead.mover.speed; if (pals.length < 4) { grow(1); }
    litter = null; place(); label(); sync(); strip(); facts(); roll(); say(W().swapped(called));
  };
  /** A cub grows up beside the parent that stood here; the parent stays with it. */
  const raise = cub => {
    const { a, b } = litter; family.set(key(cub), { p: [key(a), key(b)], x: 0 }); say(W().growing(nameOf(cub)));
    if (key(whole()) !== key(a) || !lead.body) { become(cub, { grow: true }); return; }
    remember(); const old = lead; old.full = whole(); old.nth = ++nth; if (pals.length >= MOST) { drop(pals.shift()); } pals.push(old); lead = animal(); lead.mover.pace = old.mover.pace; lead.at = [old.at[0] + .5, 0, old.at[2] + .1]; old.mover.follow = old.mover.speed; now = Object.assign({}, cub, { age: .12 }); morph = null; ripen = { t: 0 };
    if (key(old.genes) !== key(old.full) || old.genes.age !== old.full.age) { hatch(old, detail(pals.length + 1)); } grow(0); pose(); label(); sync(); roll(); tip(); strip();
  };
  /** Everyone tied to this one by blood or by a cub they share, nearest first. */
  const relatives = k => { const seen = new Set([k]), line = [k]; for (let i = 0; i < line.length; i++) { const c = line[i], r = family.get(c), near = [...(r && r.p || [])]; for (const y of family.children(c)) { near.push(y.c, ...y.p); } for (const q of near) { if (!seen.has(q)) { seen.add(q); line.push(q); } } } return line.slice(1); };
  const gather = k => {
    const kin = relatives(k), come = kin.slice(0, MOST), self = decode(k); pals.forEach(drop); pals = []; waiting = []; if (key(whole()) !== k) { become(self); } come.forEach(c => join(decode(c), come.length + 1)); litter = null; picking = ''; facts(); roll(); tip(); strip();
    say(kin.length > come.length ? W().some(come.length, kin.length) : W().many(nameOf(self), come.length)); if (kin.length > come.length) { note(W().some(come.length, kin.length)); }
  };
  /** Who is along, each with a way to send it home; a crowd gets one button for all. */
  const roll = () => {
    const box = $('pals'); box.textContent = ''; if (!pals.length) { return; } const chip = (t, f) => { const b = Object.assign(document.createElement('button'), { onclick: f }); b.append(t + ' ', Object.assign(document.createElement('b'), { textContent: '×' })); b.setAttribute('aria-label', W().send(t)); box.append(b); };
    if (pals.length < 4) { pals.forEach(a => chip(nameOf(a.full), () => home(a))); } else { const b = Object.assign(document.createElement('button'), { textContent: W().sendAll(pals.length), onclick: () => home() }); box.append(b); }
  };
  let noted = 0; const note = t => { $('tip').hidden = false; $('tip').textContent = t; clearTimeout(noted); noted = setTimeout(() => tip(), 6000); };

  // ---- the numbers
  const TABS = ['Body', 'Legs', 'Head', 'Crown', 'Tail', 'Coat'];
  const tabs = () => { $('tabs').innerHTML = TABS.map(t => `<button role="tab" id="tab-${t}" data-t="${t}">${W().tabs[t]}</button>`).join(''); };
  const show = (k, v) => { const g = GENES.find(q => q[0] === k); return g[5] >= 1 ? String(Math.round(v)) : v.toFixed(g[5] < .01 ? 3 : 2); };
  const track = (k, el) => {
    el.style.setProperty('--p', (el.value - el.min) / (el.max - el.min) * 100 + '%');
    const css = c => `rgb(${c.map(x => Math.round(x * 255)).join()})`, ramp = f => 'linear-gradient(to right,' + [0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => css(f(i / 8))).join() + ')';
    const n = (k.match(/^(hue|sat|light)(\d?)$/) || [])[2]; if (n !== undefined) { const h = now['hue' + n], s = now['sat' + n], l = now['light' + n]; el.style.setProperty('--track', k[0] === 'h' ? ramp(t => DRAW.paintOf(t * 360, Math.max(.35, s), clamp(l, .4, .8))) : k[0] === 's' ? ramp(t => DRAW.paintOf(h, t, l)) : ramp(t => DRAW.paintOf(h, s, mix(.12, .97, t)))); }
    if (k === 'iris') { el.style.setProperty('--track', ramp(t => DRAW.paintOf(t * 360, 1, .62))); }
  };
  const sync = () => { for (const el of $('genes').querySelectorAll('input')) { const k = el.dataset.k; if (document.activeElement !== el || morph || ripen) { el.value = now[k]; } el.parentNode.querySelector('output').textContent = show(k, now[k]); track(k, el); } };
  const table = () => {
    $('genes').innerHTML = GENES.filter(g => g[2] === tab).map(([k, l, , lo, hi, st]) => `<div class="gene"><label for="g-${k}">${LANG.gene(k, l, lang)}</label><output for="g-${k}"></output><input type="range" id="g-${k}" data-k="${k}" min="${lo}" max="${hi}" step="${st}"></div>`).join('');
    document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === tab)); $('genes').scrollTop = 0; sync();
  };
  $('tabs').onclick = e => { const t = e.target.dataset.t; if (t) { tab = t; table(); } };
  let held = null;
  $('genes').addEventListener('input', e => { const k = e.target.dataset.k; if (held !== k) { if (morph) { now = whole(); } morph = null; ripen = null; remember(); held = k; } now[k] = +e.target.value; label(); sync(); regrow(); });
  $('genes').addEventListener('change', () => { held = null; });

  // ---- code, keep, undo
  const load = c => { const g = decode(c.trim().toLowerCase().replace(/^.*#/, '')); if (g) { become(g); } return g; };
  $('codebox').addEventListener('input', () => { if ($('codebox').value.trim() !== encode(now)) { load($('codebox').value); } });
  $('codebox').addEventListener('blur', () => { if (!decode($('codebox').value.trim().toLowerCase())) { say(W().bad); $('codebox').value = encode(whole()); } });
  $('codebox').addEventListener('focus', () => $('codebox').select());
  const flash = (b, t, k) => { b.textContent = t; clearTimeout(b.timer); b.timer = setTimeout(() => { b.textContent = W()[k]; }, 1400); };
  $('copy').onclick = async () => { try { await navigator.clipboard.writeText(encode(whole())); flash($('copy'), W().copied, 'copy'); } catch (e) { $('codebox').focus(); $('codebox').select(); flash($('copy'), W().press, 'copy'); } };
  $('keep').onclick = () => { const k = key(whole()), r = family.get(k); if (!(r && r.k) && !BORN.has(k)) { if (!litter) { pack = 'kept'; } family.set(k, { k: Date.now(), x: 0 }); } flash($('keep'), W().keptNow, 'keep'); };
  const jump = (a, b) => { const c = a.pop(); if (c) { b.push(encode(whole())); become(decode(c), { quiet: true }); buttons(); } };
  $('undo').onclick = () => jump(past, next); $('redo').onclick = () => jump(next, past);

  // ---- portraits, grown one by one in a worker of their own
  const album = new Map(), queue = []; let sitting = null;
  const painter = grower((m, wish) => {
    const b = stage.beast(m), mv = new MOVE.Mover(); mv.body(m); mv.want = mv.pace = 0; mv.lookAt = [.45, -.05]; mv.spread = .5; for (let i = 0; i < 40; i++) { mv.update(1 / 40); }
    const c = stage.portrait(b, wish.genes, mv, 216); stage.free(b); album.set(wish.more, c); document.querySelectorAll('.card').forEach(el => { if (el.dataset.face === wish.more) { put(el); } }); sitting = null; sit();
  });
  const sit = () => { while (!sitting && queue.length) { const f = queue.shift(); if (document.querySelector(`.card[data-face="${f}"]`)) { sitting = f; painter.ask(decode(f), .35, f); } } };
  const put = el => { const c = album.get(el.dataset.face); if (c) { const d = document.createElement('canvas'); d.width = d.height = 216; d.getContext('2d').drawImage(c, 0, 0); el.replaceChild(d, el.firstChild); } else if (!queue.includes(el.dataset.face) && sitting !== el.dataset.face) { queue.push(el.dataset.face); setTimeout(sit); } };
  const card = (into, title, code, face, act) => { const b = document.createElement('button'); b.className = 'card'; b.dataset.code = code; b.dataset.face = face; b.append(document.createElement('i'), Object.assign(document.createElement('span'), { textContent: title })); b.onclick = act; into.append(b); put(b); return b; };

  // ---- the strip: ancestors and keepsakes, or a litter
  const strip = () => {
    const kept = family.list(r => r.k).sort((a, b) => b.k - a.k), S = $('strip'), along = S.dataset.pack === pack + !!litter ? S.scrollLeft : 0; S.textContent = ''; S.dataset.pack = pack + !!litter; if (pack === 'kept' && !kept.length) { pack = 'beasts'; }
    document.body.classList.toggle('pick', !!picking); $('cross').textContent = litter ? W().again : picking === 'cross' ? W().cancel : W().cross; $('friend').textContent = picking === 'friend' ? W().done : W().friend; $('wild').textContent = litter ? W().back : W().wild;
    $('packs').style.display = litter ? 'none' : ''; $('packs').innerHTML = Object.keys(PACKS).concat(kept.length ? 'kept' : []).map(p => `<button data-p="${p}" aria-pressed="${p === pack}">${W().packs[p]}</button>`).join(''); label();
    if (litter) { $('hint').textContent = W().litter(nameOf(litter.a), nameOf(litter.b)); litter.cubs.forEach(g => card(S, nameOf(g), encode(g), encode(Object.assign({}, g, { age: .25 })), () => raise(g))); }
    else {
      $('hint').textContent = picking === 'cross' ? W().partner(called) : picking === 'friend' ? W().ask(called) : '';
      (pack === 'kept' ? kept.map(r => decode(r.c)) : PACKS[pack].map(a => a[1])).forEach(g => { const c = encode(g); card(S, nameOf(g), c, c, () => { if (picking === 'cross') { breed(g); } else if (picking === 'friend') { invite(g); if (pals.length >= MOST) { picking = ''; strip(); } } else { become(g); } }); });
    }
    S.scrollLeft = along; label();
  };
  $('packs').onclick = e => { if (e.target.dataset.p) { pack = e.target.dataset.p; strip(); } };
  const four = (a, b) => { const seed = Math.random() * 1e9 | 0; return [0, 1, 2, 3].map(i => cross(a, b, seed + i * 7919)); };
  const breed = other => { picking = ''; const a = whole(); litter = { a, b: Object.assign({}, other), cubs: four(a, other) }; strip(); say(W().four); };
  const leave = () => { litter = null; picking = ''; strip(); };
  $('cross').onclick = () => { if (litter) { litter.cubs = four(litter.a, litter.b); } else { picking = picking === 'cross' ? '' : 'cross'; } strip(); };
  $('friend').onclick = () => { if (picking === 'friend') { picking = ''; } else { litter = null; picking = 'friend'; } strip(); };
  $('wild').onclick = () => { if (litter) { leave(); } else { picking = ''; strip(); become(wild(Math.random() * 1e9 | 0, pack)); } };

  // ---- the family tree
  const tree = k => {
    focus = k; const w = W(), kin = $('kin'), at = decode(k), rec = c => family.get(c), up = [[k]]; $('tree').hidden = false; $('treeof').textContent = w.familyOf(nameOf(at)); kin.textContent = '';
    for (let i = 0; i < 3; i++) { const row = []; up[i].forEach(c => { const p = c && rec(c) && rec(c).p; row.push(p ? p[0] : null, p ? p[1] : null); }); if (!row.some(Boolean)) { break; } up.push(row); }
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.id = 'lines'; svg.setAttribute('aria-hidden', 'true'); kin.append(svg); const seat = up.map(() => []), line = (title, cls) => { const d = document.createElement('div'); d.className = 'gen'; if (title) { d.append(Object.assign(document.createElement('p'), { textContent: title })); } kin.append(d); return d; };
    for (let i = up.length - 1; i > 0; i--) { const d = line([0, w.parents, w.grand, w.great][i]); up[i].forEach((c, j) => { seat[i][j] = c ? card(d, nameOf(decode(c)), c, c, () => tree(c)) : null; }); }
    const mid = line(), self = document.createElement('div'), form = document.createElement('div'); self.id = 'self'; const pic = card(self, nameOf(at), k, k, () => visit()); pic.setAttribute('aria-label', nameOf(at)); const l = Object.assign(document.createElement('label'), { textContent: w.rename }), given = Object.assign(document.createElement('input'), { id: 'given', maxLength: 16, value: nameOf(at), autocomplete: 'off' }); l.append(given); form.append(l);
    const visit = () => { shut(); if (key(whole()) !== k) { become(at); } }, go = Object.assign(document.createElement('button'), { className: 'plain', textContent: w.visit, onclick: visit }); form.append(go); if (relatives(k).length) { form.append(Object.assign(document.createElement('button'), { className: 'plain all', textContent: w.gather, onclick: () => { shut(); gather(k); } })); } if (rec(k) && !family.children(k).length) { form.append(Object.assign(document.createElement('button'), { className: 'plain', textContent: w.remove, onclick: () => { family.set(k, { x: 1, k: 0, n: '' }); tree(key(whole())); } })); }
    const call = () => { const n = given.value.trim(); if (n === nameOf(at)) { return; } family.set(k, { n: BORN.has(k) && n === LANG.title(BORN.get(k), lang) ? '' : n, x: 0 }); given.value = nameOf(at); $('treeof').textContent = w.familyOf(nameOf(at)); label(); facts(); crowd(); };
    given.onchange = call; given.onkeydown = e => { if (e.key === 'Enter') { given.blur(); } }; self.append(form); mid.append(self); seat[0][0] = self;
    const young = family.children(k); let below = [], later = []; if (young.length) { const d = line(w.cubs); below = young.map(r => card(d, nameOf(decode(r.c)), r.c, r.c, () => tree(r.c)));
      const next = new Map(); young.forEach((r, i) => family.children(r.c).forEach(q => { if (!next.has(q.c)) { next.set(q.c, i); } })); if (next.size) { const e = line(w.grandcubs); later = [...next].map(([c, i]) => [card(e, nameOf(decode(c)), c, c, () => tree(c)), below[i]]); } }
    if (up.length === 1 && !young.length) { kin.append(Object.assign(document.createElement('p'), { id: 'none', textContent: w.noFamily })); }
    const wire = () => { // each child hangs from its two parents
      const box = kin.getBoundingClientRect(), pt = (el, low) => { const r = el.getBoundingClientRect(); return [r.left - box.left + kin.scrollLeft + r.width / 2, (low ? r.bottom : r.top) - box.top + kin.scrollTop]; }, join = (a, b) => { const [x, y] = pt(a, true), [u, v] = pt(b, false), m = (y + v) / 2; return `M${x} ${y}V${m}H${u}V${v}`; }; let d = '';
      for (let i = 1; i < seat.length; i++) { seat[i].forEach((el, j) => { if (el && seat[i - 1][j >> 1]) { d += join(el, seat[i - 1][j >> 1]); } }); } below.forEach(el => { d += join(self, el); }); later.forEach(([el, up]) => { if (up) { d += join(up, el); } }); svg.setAttribute('width', kin.scrollWidth); svg.setAttribute('height', kin.scrollHeight); svg.innerHTML = '<path/>'; svg.firstChild.setAttribute('d', d);
    }; wire(); tree.wire = wire;
    crowd();
  };
  const crowd = () => { const all = family.list(() => true).sort((a, b) => b.t - a.t); $('all').hidden = !all.length; $('allof').textContent = W().everyone(all.length); $('crowd').textContent = ''; all.slice(0, 120).forEach(r => card($('crowd'), nameOf(decode(r.c)), r.c, r.c, () => tree(r.c))); };
  const shut = () => { $('tree').hidden = true; $('family').focus(); strip(); };
  $('family').onclick = () => { picking = ''; strip(); tree(key(whole())); $('shut').focus(); }; $('shut').onclick = shut; addEventListener('resize', () => { if (!$('tree').hidden) { tree.wire(); } });

  // ---- pace, hour, season, view, sound
  const set = (id, names, get, put) => { const el = $(id); el.innerHTML = W()[names].map((n, i) => `<button data-i="${i}">${n}</button>`).join(''); const mark = () => [...el.children].forEach((b, i) => b.setAttribute('aria-pressed', i === get())); el.onclick = e => { if (e.target.dataset.i) { put(+e.target.dataset.i); mark(); } }; mark(); return mark; };
  let paces = null, shape = 0; const SHAPES = [[16, 9], [1, 1], [9, 16]];
  const pace = p => { want = p; lead.mover.want = p; };
  const sets = () => {
    paces = set('paces', 'paces', () => want + 1, i => pace(i - 1)); // -1 is sitting
    set('hours', 'hours', () => live.wantHour, i => { live.wantHour = i; }); set('seasons', 'seasons', () => live.wantSeason, i => { live.wantSeason = i; sound.wake(); });
    set('modes', 'modes', () => stage.mode - 1, i => { stage.mode = i + 1; }); set('shapes', 'shapes', () => shape, i => { shape = i; frameIt(); });
  };
  $('sound').onclick = () => { sound.on = !sound.on; write('beasts-sound', sound.on); $('sound').setAttribute('aria-pressed', sound.on); sound.wake(); };
  $('menu').onclick = () => { const o = document.body.classList.toggle('open'); $('menu').setAttribute('aria-expanded', o); $('menu').textContent = o ? W().done : W().numbers; };

  // ---- photographs
  let downloads = null, picture = null; if (!window.claude) { downloads = { save: async r => { const a = Object.assign(document.createElement('a'), { href: picture.url, download: r.filename }); document.body.append(a); a.click(); a.remove(); } }; } // on a site of its own, the browser saves it try { window.claude?.use?.('downloads').then(d => { downloads = d; }).catch(() => {}); } catch (e) { /* no saving here */ }
  const frameIt = () => { if (!document.body.classList.contains('photo')) { V.removeAttribute('style'); return; } const [a, b] = SHAPES[shape], w = innerWidth - 24, h = innerHeight - $('dock').offsetHeight - 24, k = Math.min(w / a, h / b); Object.assign(V.style, { width: a * k + 'px', height: b * k + 'px', left: (innerWidth - a * k) / 2 + 'px', top: 12 + (h - b * k) / 2 + 'px' }); };
  const camera = on => { document.body.classList.toggle('photo', on); document.body.classList.remove('open'); if (on) { picking = ''; stage.mode = 1; if (touchy.matches) { shape = 2; } sets(); } frameIt(); stage.fit = null; $(on ? 'shoot' : 'photo').focus(); };
  $('photo').onclick = () => camera(true); $('leave').onclick = () => camera(false); $('caption').onclick = () => $('caption').setAttribute('aria-pressed', $('caption').getAttribute('aria-pressed') !== 'true'); addEventListener('resize', frameIt);
  $('shoot').onclick = () => {
    const [a, b] = SHAPES[shape], long = touchy.matches ? 1920 : 2560, k = long / Math.max(a, b), c = stage.photo(both(), live, a * k, b * k, V.clientHeight); if (!c) { say(W().noPhoto); $('how').textContent = W().noPhoto; $('print').hidden = true; $('store').hidden = true; $('shot').hidden = false; return; }
    if ($('caption').getAttribute('aria-pressed') === 'true') { const x = c.getContext('2d'), u = Math.min(c.width, c.height) * .062; x.font = lang === 'zh' ? `900 ${u}px "Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif` : `${u}px "Dela Gothic One","Noto Sans SC",sans-serif`; x.lineJoin = 'round'; x.lineWidth = u * .26; x.strokeStyle = '#1d1a26'; x.fillStyle = '#fffefb'; const at = [u * .9, c.height - u * .95]; x.strokeText(names(), ...at); x.fillText(names(), ...at); }
    c.toBlob(f => { if (picture) { URL.revokeObjectURL(picture.url); } picture = { file: f, url: URL.createObjectURL(f), name: names().replace(/[^\p{L}\p{N} ]/gu, '') + '.png' }; $('print').src = picture.url; $('print').alt = names(); $('print').hidden = false; $('store').hidden = !downloads; $('store').textContent = W().saveIt; $('how').textContent = downloads ? '' : W().hold; $('shot').hidden = false; $(downloads ? 'store' : 'back').focus(); }, 'image/png');
  };
  $('store').onclick = async () => { try { await downloads.save({ filename: picture.name, data: picture.file }); $('store').textContent = W().saved; } catch (e) { if (e && e.code !== 'declined' && e.code !== 'rate_limited') { $('store').hidden = true; $('how').textContent = W().hold; } } };
  $('back').onclick = () => { $('shot').hidden = true; $('shoot').focus(); };

  // ---- the language: everything with words in it is written again
  const tip = () => { const t = pals.length ? read('beasts-swapped', 0) ? '' : W().tipTwo : read('beasts-petted', 0) ? '' : W().tip; $('tip').hidden = !t; $('tip').textContent = t; };
  const speak = () => {
    const w = W(); document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en'; document.title = w.title; $('title').textContent = w.title; V.setAttribute('aria-label', w.view); $('side').setAttribute('aria-label', w.side); $('genes').setAttribute('aria-label', w.side);
    $('codelabel').textContent = w.code(GENES.length * 2); for (const k of ['copy', 'keep', 'undo', 'redo', 'photo', 'sound', 'family', 'caption', 'shoot', 'leave']) { $(k).textContent = w[k]; } $('shut').textContent = $('back').textContent = w.close; $('sound').setAttribute('aria-pressed', sound.on);
    for (const [id, k] of [['paces', 'pace'], ['hours', 'hour'], ['seasons', 'season'], ['modes', 'show'], ['packs', 'group'], ['shapes', 'shape']]) { $(id).setAttribute('aria-label', w[k]); }
    $('menu').textContent = document.body.classList.contains('open') ? w.done : w.numbers; $('lang').textContent = w.other; $('lang').lang = lang === 'zh' ? 'en' : 'zh-CN'; $('lang').setAttribute('aria-label', w.otherLabel);
    const at = $('genes').scrollTop; tabs(); table(); sets(); strip(); tip(); roll(); $('genes').scrollTop = at; facts(); if (!$('tree').hidden) { tree(focus); }
  };
  $('lang').onclick = () => { lang = lang === 'zh' ? 'en' : 'zh'; try { localStorage.setItem('beasts-lang', lang); } catch (e) { /* not remembered, still switched */ } speak(); };

  // ---- hands on the scene: on a head they stroke, anywhere else they turn the view
  const touch = new Map(), clock = () => performance.now() / 1000; let pinch = 0, pointer = null, spin = 0, stroke = null;
  const face = a => { const p = a.mover.P, r = a.mover.R; if (!p || !p[5]) { return null; } const h = a.body.info.h, m = r[5], v = [0, .25 * h, .62 * h]; return [0, 1, 2].map(i => p[5][i] + m[i * 3] * v[0] + m[i * 3 + 1] * v[1] + m[i * 3 + 2] * v[2] + a.at[i]); };
  const under = (x, y) => { let best = null, d = 1; for (const a of both()) { const f = face(a); if (!f || !stage.view) { continue; } const s = stage.spot(f), r = Math.max(30, a.body.info.h * 1.7 * s.scale), q = Math.hypot(x - s.x, y - s.y) / r; if (s.ahead && q < d) { d = q; best = a; } } return best; };
  const here = e => { const b = V.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  V.addEventListener('pointerdown', e => { V.setPointerCapture(e.pointerId); const p = here(e); touch.set(e.pointerId, p); pinch = 0; spin = 0; sound.wake(); if (picking === 'friend' && pals.length) { picking = ''; strip(); } const a = touch.size === 1 ? under(...p) : null; stroke = a ? { a, way: 0, t: clock() } : null; pointer = [...p, clock()]; });
  V.addEventListener('pointermove', e => {
    const q = here(e); pointer = [...q, clock()]; const p = touch.get(e.pointerId); if (!p) { V.classList.toggle('on', !!under(...q)); return; } const dx = q[0] - p[0], dy = q[1] - p[1]; touch.set(e.pointerId, q);
    if (stroke && touch.size === 1) { const f = face(stroke.a), s = f && stage.spot(f); stroke.way += Math.hypot(dx, dy); if (stroke.way > 7) { stroke.a.stroked = clock(); if (s) { stroke.a.lean = clamp((q[0] - s.x) / Math.max(30, stroke.a.body.info.h * 1.5 * s.scale), -1, 1) * -Math.cos(stage.yaw); } } }
    else if (touch.size === 1) { stage.yaw += dx * .007; spin = dx * .007; stage.pitch = clamp(stage.pitch + dy * .005, -.10, 1.2); }
    else { stroke = null; const [a, b] = [...touch.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) { stage.zoom = clamp(stage.zoom * pinch / d, .35, 2.2); } pinch = d; }
  });
  for (const t of ['pointerup', 'pointercancel']) { V.addEventListener(t, e => { touch.delete(e.pointerId); pinch = 0; if (stroke && t === 'pointerup' && stroke.way <= 7 && clock() - stroke.t < .4) { if (stroke.a !== lead) { write('beasts-swapped', 1); swap(stroke.a); tip(); } else { stroke.a.stroked = clock(); } } stroke = null; }); }
  V.addEventListener('wheel', e => { e.preventDefault(); stage.zoom = clamp(stage.zoom * Math.exp(e.deltaY * .0011), .35, 2.2); }, { passive: false });
  V.addEventListener('dblclick', e => { if (!under(...here(e))) { stage.yaw = -.88; stage.pitch = .035; stage.zoom = 1; } });
  addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (!$('shot').hidden) { $('back').click(); } else if (!$('tree').hidden) { shut(); } else if (document.body.classList.contains('photo')) { camera(false); } else if (picking || litter) { leave(); } return; }
    if (/INPUT|TEXTAREA/.test(e.target.tagName) || !$('tree').hidden || !$('shot').hidden) { return; } if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { pace(clamp(want + (e.key === 'ArrowRight' ? 1 : -1), -1, 3)); paces(); e.preventDefault(); }
    if ((e.metaKey || e.ctrlKey) && e.key === 'z') { (e.shiftKey ? $('redo') : $('undo')).click(); e.preventDefault(); } else if (e.key === 'p') { sound.wake(); lead.stroked = clock() + .6; } else if (e.key === 'f') { meter = meter ? '' : '…'; facts(); }
  });
  addEventListener('hashchange', () => { if (location.hash.slice(1) !== encode(now)) { load(location.hash); } });
  const heart = a => { const f = face(a); if (!f || calm) { return; } const s = stage.spot(f), b = V.getBoundingClientRect(), n = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); n.setAttribute('viewBox', '0 0 26 24'); n.innerHTML = '<path d="M13 22C4 15 2 11 2 7.500 2 4 4.500 2 7.500 2 10 2 12 3.500 13 5.500 14 3.500 16 2 18.500 2 21.500 2 24 4 24 7.500 24 11 22 15 13 22Z"/>'; n.style.left = b.left + s.x + (Math.random() - .5) * 50 + 'px'; n.style.top = b.top + s.y - a.body.info.h * s.scale * 1.1 + 'px'; n.style.setProperty('--dx', (Math.random() - .5) * 60 + 'px'); n.onanimationend = () => n.remove(); $('love').append(n); };

  // ---- what each of them feels and looks at
  const feel = (a, dt) => {
    const m = a.mover, other = a.friend, t = clock(), liked = t - a.stroked < .9; m.pet += ((liked ? 1 : 0) - m.pet) * (1 - Math.exp(-dt * (liked ? 5 : 2.2))); m.lean += ((a.lean || 0) - m.lean) * (1 - Math.exp(-dt * 6)); a.content = m.pet > .6 ? a.content + dt : 0;
    if (a.content > .4 && !a.told) { a.told = true; say(W().happy(a === lead ? called : nameOf(a.full))); if (!read('beasts-petted', 0)) { write('beasts-petted', 1); tip(); } } if (!liked && m.pet < .1) { a.told = false; }
    m.knead += ((a.content > 2 && a.body && a.body.info.cat > .5 ? 1 : 0) - m.knead) * (1 - Math.exp(-dt * 3)); a.heart -= dt; if (m.pet > .55 && a.heart < 0) { a.heart = .55; heart(a); }
    a.blink -= dt; if (a.blink < 0) { a.blink = Math.random() < .2 ? .25 : 2 + Math.random() * 4; } a.open = Math.min(a.blink < .16 ? Math.abs(a.blink / .08 - 1) : 1, mix(1, .1, step(.12, .34, m.pet))); a.happy = m.pet > .34; m.droop = live.season[2] * .55;
    // it watches the pointer, looks about when there is none, and now and then at its friend
    a.again -= dt; if (a.again < 0) { a.again = 2 + Math.random() * 3; a.wander = [(Math.random() - .5) * 1.1, (Math.random() - .5) * .3]; a.regard = Math.random() < .5; const o = both().filter(q => q !== a); a.friend = o.length ? o[Math.random() * o.length | 0] : null; }
    let see = a.wander; const head = m.P && m.P[5] && m.P[5].map((v, i) => v + a.at[i]);
    if (m.pet > .3) { see = [0, -.05]; }
    else if (pointer && t - pointer[2] < 4 && head && stage.view && !stroke) { const e = stage.eye, s = stage.spot(head), H = V.clientHeight, dx = (pointer[0] - s.x) / H * 2, dy = (s.y - pointer[1]) / H * 2, to = [(e[0] - head[0]) * .45 + Math.cos(stage.yaw) * dx * 2, dy * 1.3, (e[2] - head[2]) * .45 + Math.sin(stage.yaw) * dx * 2]; let yaw = Math.atan2(to[0], to[2]); if (Math.abs(yaw) > 2.2) { yaw *= .3; } see = [clamp(yaw, -1.05, 1.05), clamp(-Math.atan2(to[1], Math.hypot(to[0], to[2])), -.5, .6)]; }
    else if (a.regard && other && other.body && everyone().includes(other) && head && other.mover.P) { const o = other.mover.P[5].map((v, i) => v + other.at[i] - head[i]); see = [clamp(Math.atan2(o[0], Math.max(.05, o[2] + .25)), -1.15, 1.15), clamp(-Math.atan2(o[1], Math.hypot(o[0], o[2])), -.5, .6)]; }
    const eager = mix(1, .35, clamp(m.pace / 3, 0, 1)); m.lookAt = [see[0] * eager, see[1] * eager]; a.gaze = [clamp((see[0] - m.look[0]) * 1.2, -1, 1), clamp(-(see[1] - m.look[1]) * 1.2, -1, 1)];
  };

  // ---- every frame
  let before = 0, meter = '', slow = 0, count = 0, spent = 0;
  const frame = t => {
    requestAnimationFrame(frame); const gone = Math.min(.25, (t - before) / 1000), dt = Math.min(.05, gone); if (dt < 1 / 63) { return; } before = t; // `gone` keeps fades on time on slow machines
    if (morph) { morph.t = Math.min(1, morph.t + gone / 1.3); now = blend(morph.from, morph.to, step(0, 1, morph.t)); if (morph.t >= 1) { const m = morph; morph = null; now = Object.assign({}, m.to); if (m.grow) { ripen = { t: 0 }; } grow(m.grow ? 0 : 1); } else if (!main.busy) { grow(0); } label(); sync(); }
    else if (ripen) { ripen.t += gone / (calm ? .01 : 5); now.age = mix(.12, 1, step(.12, 1, ripen.t)); if (ripen.t >= 1) { ripen = null; now.age = 1; grow(1); } else if (!main.busy) { grow(0); } label(); sync(); }
    if (!lead.body) { return; }
    live.time += calm ? 0 : dt; live.hour += clamp(live.wantHour - live.hour, -gone * .9, gone * .9); live.season = live.season.map((v, i) => v + clamp((live.wantSeason === i + 1 ? 1 : 0) - v, -gone * .8, gone * .8)); document.body.classList.toggle('night', live.hour > 1.45);
    if (!touch.size && Math.abs(spin) > .0002) { stage.yaw += spin; spin *= Math.exp(-dt * 4); }
    if (turnTo) { if (touch.size) { turnTo = null; } else { const k = 1 - Math.exp(-gone * 2.4), near = [stage.yaw, stage.pitch, stage.zoom].map((v, i) => { const d = turnTo[i] - v; return i ? d : (d % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI; }); stage.yaw += near[0] * k; stage.pitch += near[1] * k; stage.zoom += near[2] * k; if (Math.max(...near.map(Math.abs)) < .004) { turnTo = null; } } }
    const all = both(), tuck = all.length > 3; for (const a of all) { feel(a, dt); a.mover.spread = tuck ? mix(.06, .55, step(1.4, 2.8, a.mover.pace)) : undefined; }
    const near = 1 - Math.exp(-dt * 2.2); for (const a of all) { a.was = a.at[2]; a.at = a.at.map((v, i) => v + (a.to[i] - v) * near); }
    lead.mover.hold = all.some(a => a.mover.pet > .15); lead.mover.wait = pals.some(a => a.body && a.mover.sit > .02); lead.mover.update(dt); live.speed = lead.mover.speed; live.travel += live.speed * dt;
    for (const a of pals) { if (!a.body) { continue; } if (a.mover.want !== want) { a.later = (a.later || 0) + dt; if (a.later > (a.lag || (a.lag = .2 + Math.random() * .9))) { a.mover.want = want; a.later = 0; a.lag = 0; } } a.mover.follow = Math.max(0, live.speed + clamp((a.at[2] - a.was) / dt, 0, 3)); a.mover.update(dt); }
    stage.tread(all, live.travel);
    const voice = { rain: live.season[2] }; for (const a of all) { const i = a.body.info, k = i.cat > .5 ? 'cat' : i.dog > .5 ? 'dog' : 'beast'; voice[k] = Math.max(voice[k] || 0, a.mover.pet); } sound.tick(voice);
    const shot = document.body.classList.contains('photo'), small = touchy.matches, side = shot || small ? 0 : $('side').offsetWidth / innerWidth, low = shot || small && document.body.classList.contains('open') ? 0 : $('dock').offsetHeight / innerHeight * .92; stage.shift[0] += (-side - stage.shift[0]) * .2; stage.shift[1] += (low - stage.shift[1]) * .2;
    if ($('tree').hidden && $('shot').hidden) { stage.frame(all, live, dt); }
    // when frames are really being missed, and only then, draw fewer pixels and blades
    if (!main.busy && !second.busy && !painter.busy && !document.hidden) { count++; spent += gone; if (count >= 90) { const fps = count / spent; if (meter) { meter = `${Math.round(fps)} fps · ${V.width}×${V.height}`; facts(); } slow = fps < 40 ? slow + 1 : 0; if (slow >= 2 && stage.scale > .55 && !stage.steady) { stage.scale *= .82; slow = 0; } count = 0; spent = 0; } } else { count = 0; spent = 0; }
  };
  stage.shift = touchy.matches ? [0, .2] : [-.3, .2];
  const along = (saved.pals || (saved.mate ? [saved.mate] : [])).map(c => decode(c)).filter(Boolean).slice(0, MOST); called = nameOf(now); along.forEach(g => join(g, along.length + 1));
  ready = true; speak(); roll(); grow(1); requestAnimationFrame(frame);
  window.claude?.hot?.snapshot?.(() => ({ code: encode(whole()), pace: want, hour: live.wantHour, season: live.wantSeason, lang, pack, pals: pals.map(a => encode(a.full)) }));
  window.__beast = { become, live, stage, family, sound, swap, invite, gather, face, relatives, get lead() { return lead; }, get pals() { return pals; }, get mate() { return pals[0]; }, get body() { return lead.body; }, get busy() { return main.busy || second.busy || !!waiting.length || !!morph || !!ripen || painter.busy; } };
};
const hot = window.claude?.hot; hot?.ready ? hot.ready(d => start(d || {})) : start(hot?.data ?? {});
}
}
