/* What makes them more than shapes: their voices, and who belongs to whom. */
(function () {
'use strict';
const { encode, decode } = BEASTS;

/** Purring, panting and rain, all made from noise and a little arithmetic. Nothing sounds until the first touch. */
class Sound {
  constructor(on) { this.on = on; this.ctx = null; this.g = {}; }
  wake() {
    if (this.ctx) { if (this.ctx.state === 'suspended') { this.ctx.resume(); } return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) { return; }
    try {
      const c = this.ctx = new A(), rate = c.sampleRate, loop = (sec, f, chain) => { const b = c.createBuffer(1, rate * sec, rate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) { d[i] = f(i / rate, Math.random() * 2 - 1); } const s = c.createBufferSource(); s.buffer = b; s.loop = true; let at = s; for (const [type, hz, q] of chain) { const n = c.createBiquadFilter(); n.type = type; n.frequency.value = hz; n.Q.value = q || .7; at.connect(n); at = n; } const g = c.createGain(); g.gain.value = 0; at.connect(g); g.connect(c.destination); s.start(); return g; };
      const throat = (hz, tone) => (t, r) => { const p = t * hz % 1, breath = .62 + .38 * Math.sin(t * Math.PI); return (r * .55 + Math.sin(t * tone * 2 * Math.PI) * .6) * Math.exp(-p * 4.5) * breath; };
      this.g.cat = loop(2, throat(25, 104), [['lowpass', 460], ['highpass', 38]]); this.g.beast = loop(2, throat(17, 66), [['lowpass', 320], ['highpass', 30]]);
      this.g.dog = loop(2, (t, r) => r * Math.pow(Math.max(0, Math.sin(t * Math.PI * 6)), 2) * (Math.floor(t * 6) % 2 ? .55 : 1), [['bandpass', 1500, .8]]);
      this.g.rain = loop(3, (t, r) => r, [['lowpass', 2400], ['highpass', 520]]);
    } catch (e) { this.ctx = null; }
  }
  /** level: how loud each voice should be, 0 to 1. */
  tick(level) { if (!this.ctx) { return; } const most = { cat: .30, beast: .34, dog: .07, rain: .035 }; for (const k in this.g) { this.g[k].gain.setTargetAtTime(this.on && !document.hidden ? (level[k] || 0) * most[k] : 0, this.ctx.currentTime, .18); } }
}

const key = g => encode(Object.assign({}, g, { age: 1 }));
const mark = s => { let a = 2166136261, b = 5381; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) ^ c; } return 'b' + (a >>> 0).toString(36) + '-' + (b >>> 0).toString(36); };
/** Everyone who was raised, kept or named: {c: code, p: [parent, parent] or null, n: given name, k: when kept, t: last change, x: removed}.
    Held in this browser at once, and in the viewer's own private part of the page's store when there is one. */
class Family {
  constructor(changed) {
    this.all = new Map(); this.changed = changed; this.store = null; this.line = Promise.resolve();
    try { for (const r of JSON.parse(localStorage.getItem('beasts-family')) || []) { this.take(r); } } catch (e) { /* none yet */ }
    try { (JSON.parse(localStorage.getItem('beasts-kept')) || []).reverse().forEach((c, i) => { const g = decode(c), k = g && key(g); if (k && !this.all.has(k)) { this.all.set(k, { c: k, p: null, n: '', k: 1 + i, t: 1 }); } }); } catch (e) { /* none kept */ }
    this.cloud();
  }
  /** Reads a record from outside; anything that is not one is dropped. */
  take(r) {
    const g = r && typeof r.c === 'string' && decode(r.c); if (!g) { return null; } const k = key(g), old = this.all.get(k), t = +r.t || 0; if (old && old.t >= t) { return null; }
    const p = Array.isArray(r.p) && r.p.length === 2 ? r.p.map(c => { const q = typeof c === 'string' && decode(c); return q ? key(q) : null; }) : null, rec = { c: k, p: p && p[0] && p[1] ? p : null, n: typeof r.n === 'string' ? r.n.slice(0, 16) : '', k: +r.k || 0, t, x: r.x ? 1 : 0 }; this.all.set(k, rec); return rec;
  }
  get(k) { const r = this.all.get(k); return r && !r.x ? r : null; }
  set(k, patch) { const r = Object.assign({ c: k, p: null, n: '', k: 0, x: 0 }, this.all.get(k), patch, { t: Date.now() }); this.all.set(k, r); this.save(); this.send(r); this.changed(); return r; }
  save() { try { localStorage.setItem('beasts-family', JSON.stringify([...this.all.values()])); } catch (e) { /* kept for this visit */ } }
  list(test) { return [...this.all.values()].filter(r => !r.x && test(r)); }
  children(k) { return this.list(r => r.p && r.p.includes(k)); }
  send(r) { if (this.store) { this.line = this.line.then(() => this.store.doc(mark(r.c)).set(Object.assign({}, r))).catch(() => {}); } }
  async cloud() {
    try {
      const use = window.claude && window.claude.use; if (!use) { return; } const [db, user] = await Promise.all([use('db'), use('user')]), id = user && await user.id(); if (!db || !id) { return; }
      const mine = db.collection('data/users/' + id); let sent = false;
      mine.onSnapshot(s => {
        let news = false; const there = new Map(); for (const d of s.docs) { const r = d.data(); if (r) { there.set(r.c, +r.t || 0); news = !!this.take(r) || news; } } if (news) { this.save(); this.changed(); }
        if (!s.metadata.fromCache && !sent) { sent = true; this.store = mine; for (const r of this.all.values()) { if ((there.get(r.c) || 0) < r.t) { this.send(r); } } } // what this browser knew and the store did not
      }, () => { this.store = null; });
    } catch (e) { /* this browser alone, then */ }
  }
}
window.LIFE = { Sound, Family, key };
})();
