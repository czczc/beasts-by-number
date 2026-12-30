/* Movement. Paces are a table, legs are solved to reach the ground, and all that hangs is on springs. */
(function () {
'use strict';
const { N, FEATHERS, CREST, MANES, TB, mix, clamp, step, vec } = CORE;
const { add, sub, mul, mad, dot, cross, norm, len } = vec;

// Each row: share of the cycle a foot stands, ground covered while it stands and height it lifts (both in leg lengths),
// seconds per cycle, bounce, pitch, roll, bend of the back, nod, and when each foot lands: FL FR HL HR.
const PACES = [
  { name: 'Stand', duty: .80, reach: 0, lift: 0, time: 1.1, bounce: 0, pitch: 0, roll: 0, bend: 0, nod: 0, at: [.25, .75, 0, .5] },
  { name: 'Walk', duty: .64, reach: .62, lift: .13, time: .98, bounce: .012, pitch: .012, roll: .035, bend: .02, nod: .05, at: [.25, .75, 0, .5] },
  { name: 'Trot', duty: .44, reach: .62, lift: .22, time: .60, bounce: .045, pitch: .015, roll: .02, bend: .03, nod: .03, at: [.5, 1, 0, .5] },
  { name: 'Gallop', duty: .28, reach: .78, lift: .27, time: .46, bounce: .085, pitch: .13, roll: .01, bend: .24, nod: .10, at: [.52, .64, 0, .12] },
];

// 3x3 turns, row by row
const I = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const M = (a, b) => [a[0] * b[0] + a[1] * b[3] + a[2] * b[6], a[0] * b[1] + a[1] * b[4] + a[2] * b[7], a[0] * b[2] + a[1] * b[5] + a[2] * b[8], a[3] * b[0] + a[4] * b[3] + a[5] * b[6], a[3] * b[1] + a[4] * b[4] + a[5] * b[7], a[3] * b[2] + a[4] * b[5] + a[5] * b[8], a[6] * b[0] + a[7] * b[3] + a[8] * b[6], a[6] * b[1] + a[7] * b[4] + a[8] * b[7], a[6] * b[2] + a[7] * b[5] + a[8] * b[8]];
const T = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const RX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; };
const RY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; };
const RZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; };
/** The shortest turn from one direction to another. */
const between = (a, b) => {
  const c = dot(a, b); if (c < -.9995) { return RX(Math.PI); }
  const v = cross(a, b), k = 1 / (1 + c);
  return [v[0] * v[0] * k + c, v[1] * v[0] * k - v[2], v[2] * v[0] * k + v[1], v[0] * v[1] * k + v[2], v[1] * v[1] * k + c, v[2] * v[1] * k - v[0], v[0] * v[2] * k - v[1], v[1] * v[2] * k + v[0], v[2] * v[2] * k + c];
};
const basis = (x, y, z) => [x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]];
const wave = x => Math.sin(x * 6.28318);
const frac = x => x - Math.floor(x);

// seated: how much of the tilt each part of the back takes, and how far the shoulder blades slide down the chest
const RUMP = 1.32, LOIN = 1.02, CHEST = .62, SLIDE = .60, ARCH = .13; // and how much shorter a rounded back is

class Mover {
  constructor() { this.data = new Float32Array(N.count * 12); this.pace = 1; this.want = 1; this.phase = .1; this.clock = 0; this.travel = 0; this.speed = 0; this.look = [0, 0]; this.lookAt = [0, 0]; this.springs = null; this.flick = [0, 0]; this.sit = 0;
    this.follow = null; this.hold = false; this.wait = false; this.pet = 0; this.lean = 0; this.knead = 0; this.droop = 0; this.steps = []; this.was = [1, 1, 1, 1]; }
  body(m) {
    const r = m.rest, before = this.info; this.info = m.info; this.rest = i => [r[i * 3], r[i * 3 + 1], r[i * 3 + 2]];
    if (this.springs && before.tails === m.info.tails) { const s = m.info.S / before.S; void s; } else { this.springs = null; }
  }
  /** Sitting: the rump goes down to the ground and the back is tilted just far enough to keep the shoulders over the front feet. */
  seat(s) {
    const { info, rest } = this, r = [0, 1, 2, N.legs, N.legs + 3].map(rest), y = mix(r[0][1], info.c * .86, s), high = mix(r[3][1], r[3][1] * .955 + SLIDE * info.c, s), ahead = mix(r[3][2], r[4][2] + .03 * info.L, s);
    const reach = a => { const p1 = T(RX(-a * RUMP), mul(sub(r[1], r[0]), 1 - ARCH * s)), p2 = T(RX(-a * LOIN), mul(sub(r[2], r[1]), 1 - ARCH * s)), p3 = T(RX(-a * CHEST), sub(r[3], r[2])); return [y + p1[1] + p2[1] + p3[1], p1[2] + p2[2] + p3[2]]; };
    let lo = 0, hi = 1.12; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (reach(m)[0] < high) { lo = m; } else { hi = m; } }
    return { y, z: ahead - reach(lo)[1], a: lo };
  }
  /** How fast this body goes at a pace, and the pace at which it goes so fast: small ones trot where large ones walk. */
  natural(p) { const g = this.gait(p), L = this.info.L; return g.reach * L / (g.duty * g.time * Math.sqrt(L / .58)); }
  paceFor(v) { let lo = 0, hi = 3; if (v < .02) { return 0; } for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (this.natural(m) < v) { lo = m; } else { hi = m; } } return hi; }
  gait(at = this.pace) {
    const p = clamp(at, 0, 3), i = Math.min(2, p | 0), f = step(0, 1, p - i), a = PACES[i], b = PACES[i + 1], o = {};
    for (const k in a) { if (typeof a[k] === 'number') { o[k] = mix(a[k], b[k], f); } } o.at = a.at.map((x, q) => mix(x, b.at[q], f)); return o;
  }
  update(dt) {
    const { info, rest } = this, L = info.L, d = this.data; dt = Math.min(dt, .05);
    const led = this.follow !== null, want = this.hold ? Math.min(this.want, 0) : this.want; this.clock += dt; // stop first, then sit; get up first, then go
    const down = want < 0 && this.pace < .02; this.sit = clamp(this.sit + (down ? 1 : -1.5) * dt * 1.25, 0, 1); if (led) { this.pace += clamp((this.sit > .02 ? 0 : this.paceFor(this.follow)) - this.pace, -dt * 4, dt * 4); } else if (want <= 0 || this.sit <= .02 && !this.wait) { this.pace += clamp(Math.max(0, want) - this.pace, -dt * 1.5, dt * 1.5); }
    const sat = step(0, 1, this.sit), seat = sat > 0 ? this.seat(sat) : null, tilt = seat ? seat.a : 0;
    const g = this.gait(), reach = g.reach * L; let time = g.time * Math.sqrt(L / .58); if (led && this.follow > .02) { time = clamp(reach / (g.duty * this.follow), .14, 3); } // led by another, it keeps the ground's speed and changes its own step
    this.speed = led ? this.follow : reach / (g.duty * time);
    this.phase = frac(this.phase + dt / time * step(0, .25, this.pace + (want > 0 && this.sit < .02 ? .1 : 0))); this.travel += this.speed * dt;
    for (let i = 0; i < 2; i++) { this.look[i] += (this.lookAt[i] - this.look[i]) * (1 - Math.exp(-dt * 5)); }
    const P = [], R = [], t = this.clock, ph = this.phase, still = 1 - step(0, .8, this.pace), breath = Math.sin(t * 1.9);
    const set = (i, p, m) => { P[i] = p; R[i] = m; const o = i * 12, q = T(m, rest(i)); for (let e = 0; e < 3; e++) { d[o + e * 4] = m[e * 3]; d[o + e * 4 + 1] = m[e * 3 + 1]; d[o + e * 4 + 2] = m[e * 3 + 2]; d[o + e * 4 + 3] = p[e] - q[e]; } };
    const child = (i, p, m, k = 1) => set(i, add(P[p], T(R[p], mul(sub(rest(i), rest(p)), k))), M(R[p], m)), arch = 1 - ARCH * sat;
    const galop = step(2, 3, this.pace), two = mix(2, 1, galop);
    // trunk
    const bounce = g.bounce * L * (galop > 0 ? mix(-Math.cos(ph * 2 * 6.283 + .6), wave(ph + .08), galop) : -Math.cos(ph * 12.566 + .6));
    const pitch = g.pitch * wave(ph * two - .02), bend = g.bend * wave(ph + .30), roll = g.roll * wave(ph + .1);
    set(0, add(seat ? [0, seat.y, seat.z] : rest(0), [roll * L * .25 + still * Math.sin(t * .5) * .006, bounce - .035 * L * step(.3, 1.5, this.pace) - .03 * L * galop + still * breath * .0015 + this.pet * Math.sin(t * 61) * .0007, 0]), M(RX(pitch + bend * .6 - tilt * RUMP), M(RZ(roll), RY(roll * .8))));
    child(1, 0, M(RX(-bend * .5 + tilt * (RUMP - LOIN)), RY(-roll * .8)), arch); child(2, 1, M(RX(-bend * .7 - pitch * .2 + tilt * (LOIN - CHEST)), M(RZ(-roll * 1.6), RY(-roll * .8))), arch);
    const nod = g.nod * wave(ph * two + .18), ly = this.look[0], lp = this.look[1], low = .16 * step(1.6, 3, this.pace);
    const level = tilt * CHEST; // what the chest tips up, the neck gives back, so the head stays level
    child(3, 2, M(RX(level * .42), M(RY(ly * .28), RX(nod * .6 + low + lp * .3 + still * breath * .010)))); child(4, 3, M(RX(level * .24), M(RY(ly * .32), RX(nod * .3 + low * .6 + lp * .25))));
    child(5, 4, M(RX(level * .34), M(RY(ly * .4), M(RX(-nod * .7 - low * 1.3 - pitch * .8 + lp * .45 - still * breath * .012 - this.pet * .16 + this.droop * .10), RZ(still * Math.sin(t * .37) * .06 * (1 - this.pet) - ly * .12 + this.lean * .30 * this.pet)))));
    // legs: the foot goes where the ground takes it, then the leg is solved to reach it
    for (let i = 0; i < 4; i++) {
      const b = N.legs + i * 4, front = i < 2, r0 = rest(b), r1 = rest(b + 1), r2 = rest(b + 2), r3 = rest(b + 3), from = front ? 2 : 0, q = frac(ph - g.at[i] + 1), alive = step(0, .55, this.pace);
      const joint = add(P[from], T(R[from], sub(r0, rest(from)))); if (front) { joint[1] -= SLIDE * info.c * sat; } let z, y = 0, fold = 0, toe = 0;
      if (q < g.duty) { const s = q / g.duty; z = reach * (.5 - s); toe = .62 * alive * Math.pow(step(.66, 1.05, s), 1.3); }
      else {
        const u = (q - g.duty) / (1 - g.duty), m = -reach / g.duty * (1 - g.duty), u2 = u * u, u3 = u2 * u; // same place and speed as the ground at both ends
        z = (2 * u3 - 3 * u2 + 1) * -reach / 2 + (u3 - 2 * u2 + u) * m + (-2 * u3 + 3 * u2) * reach / 2 + (u3 - u2) * m;
        const s = Math.sin(Math.PI * Math.pow(u, .86)); y = g.lift * L * s * s * mix(1, .85, front ? 0 : 1); fold = s * s * alive; toe = alive * mix(.60, -.22, step(0, .8, u)) * (1 - step(.86, 1, u)) + fold * .5;
      }
      if (this.pace > .12 && this.was[i] >= g.duty && q < g.duty && this.steps.length < 40) { this.steps.push([r3[0], r3[2] + reach * .5, front ? 1 : .94]); } this.was[i] = q;
      if (front && this.knead > .01 && sat > .9) { const push = Math.max(0, Math.sin(t * 4.2 + i * Math.PI)); y += this.knead * push * .10 * L; z += this.knead * push * .06 * L; toe += this.knead * push * .5; }
      const lean = -z / L * .55, k = info.hoof > .5 ? .7 : 1, foot = [r3[0], r3[1] + y + Math.max(0, Math.sin(Math.max(0, toe))) * r3[1] * .9 * k, r3[2] + z + (front ? 0 : -.04 * L * galop)];
      const metaRest = sub(r3, r2), folded = !front && sat > 0; let bentTo = null, turnBy = lean + fold * (front ? 1.25 : .75) * mix(.75, 1.1, galop);
      if (folded) { // the hind foot slides forward under the knee and its long bone lies down flat
        const m = len(metaRest), thigh = len(sub(r1, r0)), shin = len(sub(r2, r1)), side = i % 2 ? -1 : 1, low = r3[1] + .006; const room = clamp((rest(N.legs + 3)[2] - .10 * L - joint[2]) / thigh, .35, .92); bentTo = norm([side * .28, Math.max(.32, Math.sqrt(1 - room * room) * 1.05), room]); /* the knee rises when there is no room in front */ const kneeAt = mad(joint, bentTo, thigh), ax = joint[0] + side * .16 * info.c;
        const heel = kneeAt[2] - Math.sqrt(Math.max(.0004, shin * shin - (kneeAt[1] - low) ** 2 - (kneeAt[0] - ax) ** 2));
        turnBy = mix(turnBy, Math.atan2(metaRest[2], -metaRest[1]) - 1.5, sat); foot[0] = mix(foot[0], ax, sat); foot[1] = mix(foot[1], low - m * Math.cos(1.5), sat) + Math.sin(sat * Math.PI) * .05 * L; foot[2] = mix(foot[2], heel + m * Math.sin(1.5), sat);
      }
      const meta = T(RX(turnBy), metaRest); let ankle = sub(foot, meta);
      const a = len(sub(r1, r0)), c = len(sub(r2, r1)); let way = sub(ankle, joint), l = len(way); const most = (a + c) * .992;
      if (l > most) { ankle = mad(joint, way, most / l); way = sub(ankle, joint); l = most; } l = Math.max(l, Math.abs(a - c) + (folded ? .001 : .01));
      const u = norm(way), pole = folded ? norm(vec.mix([0, 0, 1], bentTo, sat)) : [0, 0, front ? -1 : 1], h = norm(mad(pole, u, -dot(pole, u))), x = (a * a - c * c + l * l) / (2 * l), knee = add(mad(joint, u, x), mul(h, Math.sqrt(Math.max(0, a * a - x * x))));
      const last = add(ankle, meta);
      set(b, joint, between(norm(sub(r1, r0)), norm(sub(knee, joint)))); set(b + 1, knee, between(norm(sub(r2, r1)), norm(sub(ankle, knee)))); set(b + 2, ankle, between(norm(metaRest), norm(meta))); set(b + 3, last, RX(toe * k));
    }
    // wings
    const open = info.wing > .05 ? clamp(this.spread === undefined ? mix(.34, 1, step(1.2, 2.6, this.pace)) : this.spread, 0, 1) : 0, flap = (Math.sin(ph * 6.283 + 1) * .42 + .20) * step(1.5, 3, this.pace) + Math.sin(t * 1.4) * .035;
    if (info.wing > .05) { for (let i = 0; i < 2; i++) {
      const b = N.wings + i * 19, s = i ? -1 : 1, W = info.wing, o = step(0, 1, open), root = add(P[2], T(R[2], sub(rest(b), rest(2)))), sk = v => T(R[2], [v[0] * s, v[1], v[2]]);
      const lift = (v, k) => T(RZ(flap * k), v), way = (a, m, c, k) => sk(norm(lift(o < .5 ? vec.mix(a, m, o * 2) : vec.mix(m, c, o * 2 - 1), k)));
      const d0 = way([.30, .45, -.85], [.55, .80, -.45], [.80, .52, -.18], .8), d1 = way([.12, .45, .9], [.45, .85, .30], [.86, .42, .25], 1), d2 = way([.12, -.35, -.95], [.50, .55, -.65], [.95, .22, -.12], 1.25);
      const l0 = .26 * W, l1 = .30 * W, e = mad(root, d0, l0), f = mad(e, d1, l1), nr = way([1, .25, .1], [.75, -.55, .35], [-.35, .92, .1], 1), X = [s, 0, 0];
      const turn = dir => { const z = norm(cross(dir, nr)); return M(basis(dir, cross(z, dir), z), [s, 0, 0, 0, 1, 0, 0, 0, s]); };
      set(b, root, turn(d0)); set(b + 1, e, turn(d1)); set(b + 2, f, turn(d2)); void X;
      const near = way([.05, -.35, -1], [.10, -.25, -1], [.05, -.10, -1], .5), far = way([.06, -.22, -1], [.42, .60, -.72], [.96, .20, -.30], 1.3);
      for (let q = 0; q < FEATHERS; q++) {
        const x = q / (FEATHERS - 1), at = x < .28 ? mad(root, d0, l0 * x / .28) : x < .62 ? mad(e, d1, l1 * (x - .28) / .34) : mad(f, d2, (x - .62) / .38 * .16 * W);
        const z = norm(mul(vec.mix(near, far, Math.pow(x, mix(1.2, 1.7, o))), -1)), n0 = norm(mad(nr, z, -dot(nr, z)));
        set(b + 3 + q, mad(at, n0, (x - .5) * .006), basis(cross(n0, z), n0, z));
      }
    } } else { for (let i = N.wings; i < N.mane; i++) { set(i, P[2], R[2]); } }
    this.swing(dt, P, R, set, still, t);
    this.P = P; this.R = R; this.bounceNow = bounce;
    return d;
  }
  /** Ears, mane and tails: damped springs that pull each joint to where the body would hold it. */
  swing(dt, P, R, set, still, t) {
    const { info, rest } = this, chains = this.chains || (this.chains = []); chains.length = 0;
    if (Math.random() < dt * .35) { this.flick[Math.random() * 2 | 0] = 1; } for (const i of [0, 1]) { this.flick[i] *= Math.exp(-dt * 9); }
    for (let i = 0; i < 2; i++) { chains.push({ first: N.ears + i * 2, n: 2, parent: 5, end: info.restDir.ears[i], l: info.ear, stiff: [mix(34, 19, info.flop), mix(20, 11, info.flop)], damp: .55, wind: mix(.35, .55, info.flop), extra: this.flick[i], kind: 0 }); }
    for (let i = 0; i < MANES; i++) { chains.push({ first: N.mane + i * 3, n: 3, parent: info.parents[i], end: info.restDir.manes[i], l: (i < CREST ? info.mane : info.ruff) / 3, stiff: i < CREST ? [20, 11] : [24, 14], damp: .6, wind: .8, kind: 1, id: i }); }
    for (let i = 0; i < 9; i++) { chains.push({ first: N.tails + i * TB, n: TB, parent: 0, end: info.restDir.tails[i], l: info.tail / TB, stiff: [15, 7.5], damp: .62, wind: .8, kind: 2, id: i, off: i >= info.tails }); }
    if (!this.springs) { this.springs = new Float32Array(N.count * 6); this.fresh = true; }
    const sitting = this.sit > .5, S = this.springs, steps = this.fresh ? 1 : Math.max(1, Math.ceil(dt / .009)), h = dt / steps, air = this.speed;
    for (const c of chains) {
      let p = add(P[c.parent], T(R[c.parent], sub(rest(c.first), rest(c.parent)))), m = R[c.parent];
      for (let j = 0; j < c.n; j++) {
        const i = c.first + j, f = c.n > 1 ? j / (c.n - 1) : 0, r = j + 1 < c.n ? norm(sub(rest(i + 1), rest(i))) : c.end; let goal = T(m, c.l > 1e-5 ? r : [0, 0, -1]);
        if (c.off) { set(i, p, m); continue; }
        if (c.kind === 2) { const q = t * mix(1.5, 3.4, step(0, 3, this.pace)) - j * .55 + c.id * 1.3, sway = mix(.075, .05, still) * (1 + f) + .02; goal = norm(add(goal, [Math.sin(q) * sway + (this.phase ? wave(this.phase - j * .07) * .03 : 0), Math.sin(q * .73 + 2) * sway * .7, 0])); }
        if (c.kind === 2 && this.sit > 0) { // the tail lies down and goes round to one side
          const s = step(.3, 1, this.sit) * (1 - info.roll), one = info.tails === 1, g = T(RY(-(one ? .34 : 0) * s), goal), y = one ? mix(g[1], -.10, s) : g[1] - s * .10, flat = Math.hypot(g[0], g[2]) || 1, k = Math.sqrt(Math.max(.05, 1 - Math.min(.9, y * y))) / flat; const laid = norm([g[0] * k, y, g[2] * k]); m = M(between(goal, laid), m); goal = laid; // the joint turns with it, and hands the turn on to the next
        }
        if (c.kind === 2 && this.pet > .01) { const w = info.dog > .5 ? Math.sin(t * 15 - j * .4) * .62 : Math.sin(t * 2.2 - j * .5) * .16; goal = norm(add(goal, [w * this.pet * (1 - f * .4), info.dog > .5 || sitting ? 0 : .30 * this.pet, 0])); } // a dog wags, a cat's tail goes up
        if (c.kind === 0) { const b = Math.max(this.pet * .8, this.droop); if (b > .01) { goal = norm(add(goal, [0, -.22 * b, -.42 * b])); } }
        if (c.kind === 0 && c.extra > .01) { goal = norm(add(goal, [0, -.5 * c.extra * Math.abs(Math.sin(t * 38)), -.4 * c.extra])); }
        const o = i * 6, k = mix(c.stiff[0], c.stiff[1], f), l = Math.max(c.l, .02);
        if (this.fresh) { for (let e = 0; e < 3; e++) { S[o + e] = goal[e]; S[o + 3 + e] = 0; } }
        // the tip is kept as a direction, so a change of length never jolts it; the joint's own travel comes in as wind
        const gust = (Math.sin(t * 1.7 + i * .4) * .5 + Math.sin(t * 2.9 + i * .9) * .3) * .7, wx = gust * c.wind * 1.1, wy = gust * .3 * c.wind + (c.kind === 2 ? air * .5 : 0) * (.3 + f), wz = -(air * 2.6 + .5) * c.wind * (.4 + f), move = this.last && this.last[i] ? mul(sub(p, this.last[i]), 1 / Math.max(dt, 1e-3)) : [0, 0, 0];
        const push = [wx - move[0] * 9, wy - clamp(move[1], -2, 2) * 9, wz - clamp(move[2], -2, 2) * 6];
        for (let e = 0; e < 3; e++) { for (let s = 0; s < steps; s++) { const acc = (goal[e] - S[o + e]) * k * k - 2 * c.damp * k * S[o + 3 + e] + clamp(push[e], -30, 30); S[o + 3 + e] += acc * h; S[o + e] += S[o + 3 + e] * h; } }
        let way = norm([S[o], S[o + 1], S[o + 2]]); const most = c.kind === 2 ? .42 : .5, cs = dot(way, goal), lim = Math.cos(most);
        if (cs < lim) { const side = norm(mad(way, goal, -cs)); way = add(mul(goal, lim), mul(side, Math.sin(most))); }
        if (c.kind === 2) { const tip = p[1] + way[1] * c.l, floor = mix(.05 + .5 * Math.min(.1, info.tail * .06), info.tailR * .85 + .006, this.sit); if (tip < floor) { way = norm([way[0], way[1] + (floor - tip) / Math.max(c.l, .01), way[2]]); } }
        for (let e = 0; e < 3; e++) { S[o + e] = way[e]; }
        const turn = M(between(goal, way), m); (this.next || (this.next = []))[i] = p; set(i, p, turn); p = mad(p, way, l < .021 && c.l < 1e-5 ? 0 : c.l); m = turn;
      }
    }
    this.last = this.next; this.next = []; this.fresh = false;
  }
}
window.MOVE = { Mover, PACES };
})();
