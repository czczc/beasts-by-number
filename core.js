/* A beast is a row of numbers. This file turns the row into a skeleton, a skin and its weights.
   It runs twice: as a script in the page (for the gene list) and as a worker (for the heavy part).
   Axes: metres, Y up, the beast faces +Z. */
(function core(root) {
'use strict';

// key, label, group, least, most, step
const GENES = [
  ['age', 'Age', 'Body', 0, 1, .01], ['size', 'Size', 'Body', .7, 1.35, .01], ['length', 'Back length', 'Body', .45, 1.15, .01],
  ['chest', 'Chest depth', 'Body', .1, .24, .002], ['waist', 'Waist', 'Body', .5, 1, .01], ['width', 'Width', 'Body', .6, 1.05, .01],
  ['leg', 'Leg length', 'Legs', .3, .95, .01], ['bone', 'Leg thickness', 'Legs', .018, .05, .001], ['paw', 'Foot size', 'Legs', .6, 1.6, .01],
  ['hoof', 'Paw to hoof', 'Legs', 0, 1, .01], ['sock', 'Sock height', 'Legs', 0, .8, .01],
  ['neck', 'Neck length', 'Head', .12, .6, .01], ['lift', 'Neck angle', 'Head', 15, 75, 1], ['head', 'Head size', 'Head', .085, .17, .001],
  ['snout', 'Snout length', 'Head', .15, 1.5, .01], ['muzzle', 'Snout depth', 'Head', .6, 1.4, .01], ['eye', 'Eye size', 'Head', .6, 1.5, .01],
  ['slant', 'Eye slant', 'Head', -12, 28, 1],
  ['ear', 'Ear length', 'Crown', .3, 3.2, .01], ['earw', 'Ear width', 'Crown', .25, 1, .01], ['earout', 'Ear spread', 'Crown', 0, 1, .01],
  ['horn', 'Horn length', 'Crown', 0, 4, .01], ['curl', 'Horn curl', 'Crown', -1, 1, .01], ['tines', 'Antler tines', 'Crown', 0, 4, 1],
  ['mane', 'Mane length', 'Crown', 0, .36, .005], ['ruff', 'Chest ruff', 'Crown', 0, .28, .005],
  ['tails', 'Tails', 'Tail', 1, 9, 1], ['tail', 'Tail length', 'Tail', .1, 1.5, .01], ['fluff', 'Tail fluff', 'Tail', .012, .16, .002],
  ['tuft', 'Brush to tuft', 'Tail', 0, 1, .01], ['raise', 'Tail carriage', 'Tail', -60, 70, 1], ['wing', 'Wing span', 'Tail', 0, 1.3, .01],
  ['hue', 'Coat hue', 'Coat', 0, 360, 1], ['sat', 'Coat colour', 'Coat', 0, 1, .01], ['light', 'Coat lightness', 'Coat', .12, .97, .01],
  ['hue2', 'Under hue', 'Coat', 0, 360, 1], ['sat2', 'Under colour', 'Coat', 0, 1, .01], ['light2', 'Under lightness', 'Coat', .12, .98, .01],
  ['hue3', 'Marking hue', 'Coat', 0, 360, 1], ['sat3', 'Marking colour', 'Coat', 0, 1, .01], ['light3', 'Marking lightness', 'Coat', .08, .95, .01],
  ['iris', 'Eye hue', 'Coat', 0, 360, 1], ['stripe', 'Stripes', 'Coat', 0, 1, .01], ['glow', 'Night glow', 'Coat', 0, 1, .01],
  // Added later, so they stay at the end: a code is read in this order, and older, shorter codes must still load.
  ['cat', 'Fox to cat face', 'Head', 0, 1, .01], ['fold', 'Ear fold', 'Crown', 0, 1, .01], ['shag', 'Coat length', 'Body', 0, .2, .005],
  ['point', 'Colour points', 'Coat', 0, 1, .01], ['spot', 'Rosettes', 'Coat', 0, 1, .01], ['patch', 'Patches', 'Coat', 0, 1, .01], ['white', 'Under reach', 'Coat', 0, 1, .01],
  ['pupil', 'Pupil size', 'Head', 0, 1, .01], ['clip', 'Clipped left ear', 'Crown', 0, 1, .01], ['locket', 'Chest spot', 'Coat', 0, 1, .01],
  ['dog', 'Fox to dog face', 'Head', 0, 1, .01], ['tongue', 'Tongue', 'Head', 0, 1, .01], ['flop', 'Hanging ears', 'Crown', 0, 1, .01], ['roll', 'Tail curl', 'Tail', 0, 1, .01],
  ['saddle', 'Saddle', 'Coat', 0, 1, .01], ['mask', 'Face mask', 'Coat', 0, 1, .01], ['brow', 'Eyebrow spots', 'Coat', 0, 1, .01], ['dots', 'Rings to dots', 'Coat', 0, 1, .01],
  ['talon', 'Paw to talon', 'Legs', 0, 1, .01], ['claw', 'Claws out', 'Legs', 0, 1, .01], ['hind', 'Long hind feet', 'Legs', 0, 1, .01],
];
const HELD = [44, 51, 54, 62]; // how many numbers the codes held before each addition

const N = { pelvis: 0, spine: 1, chest: 2, neck1: 3, neck2: 4, head: 5, legs: 6, ears: 22, wings: 26, mane: 64, tails: 97, count: 169 };
const FEATHERS = 16, CREST = 8, MANES = 11, TB = 8;

// ---------- small vector kit
const V = (x, y, z) => [x, y, z], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], mad = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => a + (b - a) * t, mixv = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, step = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const RAD = Math.PI / 180;
const pitchX = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c]; };
const random = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/** Cubs are not small adults: the head and eyes are large, the legs and snout short, the horns still to come. */
function grown(g) {
  const a = g.age, k = (cub) => mix(cub, 1, a), o = Object.assign({}, g);
  o.size *= k(.62); o.length *= k(.8); o.leg *= k(.72); o.bone *= k(1.22); o.paw *= k(1.12); o.neck *= k(.62); o.head *= k(1.42);
  o.snout *= k(.5); o.eye *= k(1.16); o.ear *= k(.85); o.horn *= a * a; o.mane *= k(.55); o.ruff *= k(.7); o.tail *= k(.66);
  o.fluff *= k(.8); o.wing *= k(.55); o.shag *= k(.75); o.chest *= k(.92); o.waist = Math.min(1, o.waist * k(1.12));
  return o;
}

/** Where every joint rests. */
function skeleton(raw) {
  const g = grown(raw), L = g.leg, B = g.length, c = g.chest, h = g.head, rest = new Float32Array(N.count * 3);
  const put = (i, p) => { rest[i * 3] = p[0]; rest[i * 3 + 1] = p[1]; rest[i * 3 + 2] = p[2]; };
  const back = L + .22 * c, pelvis = V(0, back + .02, -B / 2), spine = V(0, back, -B * .12), chest = V(0, back - .02 * c, B * .32);
  const w = c * g.width * .62, legs = [];
  for (let i = 0; i < 4; i++) {
    const s = i % 2 ? -1 : 1, front = i < 2, z = front ? B / 2 - .1 * c : -B / 2, k = g.hoof;
    const j = front
      ? [V(s * w, L, z + .1 * c), V(s * w * 1.05, .60 * L, z - .11 * L), V(s * w * .92, .235 * L, z - .015 * L), V(s * w * .92, .055 * L + .012, z - .005 * L)]
      : [V(s * w * .8, L, z), V(s * w * 1.05, .57 * L, z + .15 * L), V(s * w * .95, .285 * L, z - .165 * L), V(s * w * .92, .055 * L + .012, z - .10 * L)];
    legs.push({ joints: j, front, side: s });
    j.forEach((p, q) => put(N.legs + i * 4 + q, p));
  }
  put(0, pelvis); put(1, spine); put(2, chest);
  const a = g.lift * RAD, n0 = V(0, back + .25 * c, B / 2 + .02 * c), dir = q => V(0, Math.sin(q), Math.cos(q));
  const n1 = mad(n0, dir(a - .12), g.neck * .5), n2 = mad(n1, dir(a + .16), g.neck * .5);
  put(3, n0); put(4, n1); put(5, n2);
  const pitch = .16 + .12 * step(.3, 1, g.snout), at = q => add(n2, pitchX(mul(add(q, V(0, .30, .55)), h), pitch));
  const turn = q => pitchX(q, pitch);
  // ears
  const ears = [];
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1, o = g.earout, root = at(V(s * (.44 + .2 * o), .60 - .16 * o, -.2 - .08 * o));
    const d = norm(turn(V(s * (.16 + .85 * o), 1 - .3 * o, -.12 - .28 * o))), l = g.ear * h;
    // an ear is a leaf along a bent line: straight, folded forward, or hung down the side of the head
    const face = norm(mixv(turn(V(s * mix(.35, .75, o), .1, 1)), V(s, 0, .06), g.flop)), n = norm(mad(face, d, -dot(face, d))), most = Math.max(g.fold * 2.45, g.flop * 2.12), from = mix(.16, .0, g.flop), to = mix(.62, .46, g.flop);
    const bend = t => { let p = root, a = 0; for (let q = 0; q < 14; q++) { const x = (q + .5) / 14; if (x > t) { break; } a = most * step(from, to, x); p = add(p, add(mul(d, Math.cos(a) * l / 14), mul(n, Math.sin(a) * l / 14))); } p = mad(p, add(mul(d, Math.cos(a)), mul(n, Math.sin(a))), l * (t - Math.min(14, Math.round(t * 14)) / 14)); return { p, n: norm(sub(mul(n, Math.cos(a)), mul(d, Math.sin(a)))) }; };
    const mid = bend(.5).p; ears.push({ root, d, l, s, n, bend, seg: len(sub(mid, root)), end: norm(sub(bend(1).p, mid)) }); put(N.ears + i * 2, root); put(N.ears + i * 2 + 1, mid);
  }
  // wings: every feather is a joint, so that it can fan
  const W = g.wing, wings = [];
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1, root = add(chest, V(s * c * g.width * .62, c * .62, .02 * B));
    const e = add(root, V(s * .26 * W, 0, 0)), f = add(e, V(s * .30 * W, 0, 0)), b = N.wings + i * 19;
    put(b, root); put(b + 1, e); put(b + 2, f);
    const f0 = [];
    for (let q = 0; q < FEATHERS; q++) {
      const t = q / (FEATHERS - 1), p = t < .28 ? mixv(root, e, t / .28) : t < .62 ? mixv(e, f, (t - .28) / .34) : mad(f, V(s, 0, 0), (t - .62) / .38 * .16 * W);
      put(b + 3 + q, p); f0.push(p);
    }
    wings.push({ s, root, f0 });
  }
  // the crest of the neck from forelock to withers, then three chains down the chest
  const crestAt = t => {
    if (t < .3) { const q = t / .3; return { p: at(V(0, mix(.72, .62, q), mix(.42, -.62, q))), n: turn(norm(V(0, 1, mix(.45, -.8, q)))), b: 5 }; }
    const q = (t - .3) / .7, r0 = h * .72, r1 = c * .62, p = q < .5 ? mixv(n2, n1, q * 2) : mixv(n1, add(n0, V(0, .05 * c, -.35 * c)), q * 2 - 1);
    const n = dir(a + Math.PI / 2 - .1); return { p: mad(p, n, mix(r0, r1, q * q) * .82), n, b: q < .33 ? 5 : q < .7 ? 4 : 3 };
  };
  const manes = [];
  for (let i = 0; i < MANES; i++) {
    let root, d, l, parent;
    if (i < CREST) {
      const c0 = crestAt(i / (CREST - 1) * .96 + .02), away = i % 2 ? 1 : -1; root = c0.p; parent = i < 3 ? 5 : i < 6 ? 4 : 3;
      d = norm(add(mul(c0.n, .55), i === 0 ? V(.35, -.1, .3) : V(away * .4, -.45, -.75))); l = g.mane;
    } else {
      const s = i - CREST - 1; root = add(n0, V(s * c * .55 * g.width, -.42 * c, .62 * c * (1 - .35 * Math.abs(s)))); parent = 3;
      d = norm(V(s * .35, -1, .22)); l = g.ruff;
    }
    manes.push({ root, d, l, parent });
    for (let q = 0; q < 3; q++) { put(N.mane + i * 3 + q, mad(root, d, l * q / 3)); }
  }
  // tails fan out of one root
  const count = Math.round(g.tails), tails = [];
  for (let i = 0; i < 9; i++) {
    const f = count > 1 ? (i % count) / (count - 1) * 2 - 1 : 0, yaw = f * mix(.35, 1.0, step(2, 9, count)), up = g.raise * RAD + (1 - f * f) * (count > 1 ? .42 : 0);
    const pts = [add(pelvis, V(f * .03, .30 * c, -.62 * c))];
    for (let q = 0; q < TB; q++) {
      const t = q / (TB - 1), e = up + (count > 1 ? 1 : .75) * (Math.sin(t * 2.6) * .55 - .12) - (1 - t) * .15 - g.cat * .75 * step(.45, 1, t) + g.roll * 4.3 * Math.pow(t, .9), y = yaw * (1 + .35 * t) + g.roll * .16;
      pts.push(mad(pts[q], V(Math.sin(y) * Math.cos(e), Math.sin(e), -Math.cos(y) * Math.cos(e)), g.tail / TB));
      put(N.tails + i * TB + q, pts[q]);
    }
    tails.push({ pts, on: i < count, side: V(Math.cos(yaw), 0, Math.sin(yaw)) });
  }
  return { g, rest, L, B, c, h, w, back, pelvis, spine, chest, legs, n0, n1, n2, pitch, at, turn, ears, wings, manes, tails, count, crestAt, dir, a };
}

/** The bare body as one solid: rounded cones melted together. Each knows the bone that carries it. */
function solid(k) {
  const { g, B, c, h, L, legs, n0, n1, n2, at } = k, P = [];
  const cone = (a, b, ra, rb, bone, melt, sx = 1, side = 0) => {
    const d = sub(b, a); P.push({ a, d, ra, dr: rb - ra, i: 1 / Math.max(1e-9, dot(d, d)), bone, k: melt, sx, m: Math.min(1, sx), side });
  };
  const bt = g.bone, x = g.width, y = k.back;
  cone(V(0, y - .02, -B / 2 - .02), V(0, y + .02, -B * .22), c * .78, c * mix(.7, .95, g.waist) * .92, 0, .05, x * .95);
  cone(V(0, y + .1 * c, -B * .24), V(0, y, B * .1), c * g.waist * .88, c * .93, 1, .06, x);
  cone(V(0, y - .02 * c, B * .12), V(0, y - .1 * c, B / 2 - .1 * c), c * .97, c * .9, 2, .05, x);
  cone(V(0, y + .1 * c, B / 2 - .1 * c), n1, c * .74, mix(h * .74, c * .62, .4), 3, .07, .9);
  cone(n1, mad(n2, k.dir(k.a), .1 * h), mix(h * .74, c * .60, .35), h * .74, 4, .05, .92);
  // head
  const H = (a, b, ra, rb, m, sx) => cone(at(a), at(b), ra * h, rb * h, 5, m * h, sx);
  const s = g.snout, m = g.muzzle;
  H(V(0, .02, -.12), V(0, .02, .10), .92, .90, .2, 1.0);
  const cat = g.cat, e = .70 + 1.18 * s - .10 * cat, blunt = mix(mix(mix(.40, .26, step(.2, .9, s)), .24, cat), .37, g.dog);
  H(V(0, mix(-.16, -.22, g.dog), .40), V(0, mix(-.28, -.36, step(.2, .9, s)) + .02 * s, e), .56 * mix(.9, m, .5) * mix(1, .90, g.dog), blunt * m, .38, .92);
  H(V(0, -.46, .3), V(0, -.54, e - .16), .34, .18 * m, .2, .95);
  if (g.dog > .02) { // lips that hang a little at the sides, and a bigger nose
    for (const q of [-1, 1]) { H(V(q * .13, -.44, e - .02), V(q * .20, -.46, mix(.5, e, .35)), .24 * g.dog * m, .26 * g.dog * m, .14, .9); }
    H(V(0, -.20, e + blunt * m - .08), V(0, -.22, e + blunt * m - .02), .18 * g.dog, .17 * g.dog, .05, 1.15);
  }
  if (cat > .02) { // whisker pads, a small chin and full cheeks
    for (const q of [-1, 1]) {
      H(V(q * .15, -.33, e + .10), V(q * .17, -.33, e + .02), .20 * cat * mix(.8, m, .6), .20 * cat, .10, 1);
      H(V(q * .50, -.26, .16), V(q * .40, -.30, .42), .50 * cat * mix(.62, m, .8), .34 * cat, .3, 1);
    }
    H(V(0, -.56, e - .02), V(0, -.55, e - .2), .15 * cat, .2 * cat, .12, 1);
  }
  for (const q of [-1, 1]) {
    H(V(q * .42, -.24, .08), V(q * .30, -.30, .42), .50, .34, .25, 1);
    H(V(q * .34, .30, .42), V(q * .2, .22, .72), .32, .16, .3, 1);
  }
  H(V(0, -.24, e + blunt * m - .10), V(0, -.27, e + blunt * m - .07), .14 - .06 * cat, .12 - .06 * cat, .06, 1.2);
  // legs
  legs.forEach((l, i) => {
    const b = N.legs + i * 4, j = l.joints, f = l.front, q = l.side, r = bt, hf = g.hoof;
    if (f) {
      cone(add(j[0], V(-q * .02, .1 * c, -.1 * c)), add(j[1], V(-q * .012, .02, 0)), c * .52, r * 1.75, b, .05, .8, q);
      cone(j[1], j[2], r * 1.55, r * .98, b + 1, .035, 1, q);
    } else {
      cone(add(j[0], V(-q * .015, .06 * c, .1 * c)), add(j[1], V(0, .02, -.02)), c * .72, r * 2.1, b, .06, .74, q);
      cone(j[1], j[2], r * 2.0, r * .95, b + 1, .04, .95, q);
    }
    cone(j[2], j[3], r * mix(1.0, .86, hf), r * mix(1.02, .9, hf), b + 2, .022, 1, q);
  });
  return P;
}
/** Feet by kind, in units of the foot's own radius. A cat's is round and bunched, claws put away. A fox's is narrow, with the
    middle toes well ahead. A dog's is deep, with arched toes and blunt claws always showing. A talon is spread and hooked. */
const FEET = {
  fox: { wide: .92, palm: .84, gap: .54, toe: .36, mid: 2.12, side: 1.62, arch: .74, claw: .32, thick: .10 },
  cat: { wide: 1.16, palm: .96, gap: .60, toe: .42, mid: 1.62, side: 1.36, arch: .92, claw: 0, thick: .085 },
  dog: { wide: 1.10, palm: .98, gap: .64, toe: .42, mid: 2.06, side: 1.68, arch: 1.02, claw: .22, thick: .12 },
};
const footOf = g => { const o = {}; for (const k in FEET.fox) { o[k] = mix(mix(FEET.fox[k], FEET.dog[k], g.dog), FEET.cat[k], g.cat); } o.R = g.bone * 1.04 * g.paw * mix(1, .9, g.hoof); return o; };
function paw(k, i) {
  const { g } = k, l = k.legs[i], f = footOf(g), R = f.R, j = l.joints, b = N.legs + i * 4, u = 1 - g.hoof, T = g.talon, at = j[3], r = g.bone, long = l.front ? 1 : 1 + 1.15 * g.hind, P = [], claws = [];
  const cone = (a, c, ra, rb, bone, melt, sx = 1) => { const d = sub(c, a); P.push({ a, d, ra, dr: rb - ra, i: 1 / Math.max(1e-9, dot(d, d)), bone, k: melt, sx, m: Math.min(1, sx), side: l.side }); };
  const q = (x, y, z) => V(at[0] + x * R, y * R, at[2] + z * R * long);
  const up = mixv(at, j[2], .5); cone(up, at, r * .97, r * 1.0, b + 2, .01);
  cone(q(0, f.palm * .92, -.02), q(0, f.palm * .74, .62 * u), R * f.palm, R * f.palm * .80, b + 3, R * .55, f.wide);
  if (T < .5) {
    for (const t of [-1.5, -.5, .5, 1.5]) {
      const inner = Math.abs(t) < 1, x = t * f.gap, z = (inner ? f.mid : f.side) - f.toe, h = f.arch * (inner ? 1 : .88), w = f.toe * (inner ? 1 : .94) * R;
      cone(q(x * .72, h * .80, .45 * u), q(x, h * .80, z * .66 * u), w * .95, w * 1.04, b + 3, R * .10);
      cone(q(x, h * .80, z * .66 * u), q(x * 1.02, f.toe * .92, z * u), w * 1.04, w * .92, b + 3, R * .07);
      const cl = (f.claw + g.claw * mix(.55, .75, g.cat)) * u; if (cl > .06) { claws.push({ p: q(x * 1.02, f.toe * .92, z + f.toe * .60), d: norm(V(t * .05, -.10, 1)), l: cl * R + f.toe * R * .4, r: f.thick * R, hook: .34, bone: b + 3 }); }
    }
  } else {
    for (const [a, len2, y] of [[-.62, 2.3, 1], [0, 2.75, 1.08], [.62, 2.3, 1], [Math.PI - .25 * l.side, 1.35, .8]]) {
      const S = Math.sin(a), C = Math.cos(a), e = (d, h) => q(S * d * u, h, C * d * u);
      cone(e(.35, .72), e(len2 * .55, .74 * y), R * .42, R * .40, b + 3, R * .12); cone(e(len2 * .55, .74 * y), e(len2, .30), R * .40, R * .27, b + 3, R * .06);
      claws.push({ p: e(len2 + .02, .36), d: norm(V(S, .22, C)), l: R * (1.05 + .5 * g.claw), r: R * .20, hook: .95, bone: b + 3 });
    }
  }
  P.floor = true; return { P, claws };
}
const one = (p, x, y, z) => {
  const X = (x) / p.sx - p.a[0] / p.sx, Y = y - p.a[1], Z = z - p.a[2], dx = p.d[0] / p.sx;
  let t = (X * dx + Y * p.d[1] + Z * p.d[2]) * p.i; t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ax = X - dx * t, ay = Y - p.d[1] * t, az = Z - p.d[2] * t;
  return (Math.sqrt(ax * ax + ay * ay + az * az) - p.ra - p.dr * t) * p.m;
};
const field = (P, x, y, z) => {
  let d = 1e3;
  for (let i = 0; i < P.length; i++) { const e = one(P[i], x, y, z), k = P[i].k, q = Math.abs(d - e); d = d < e ? d : e; if (q < k) { const m = k - q; d -= m * m / k * .25; } }
  return P.floor && d < -y ? -y : d; // a sole is flat where it meets the ground
};

/** Growing lists of points, and the ways to add to them. */
function sculpt() {
  const o = { pos: [], nrm: [], paint: [], bone: [], weight: [], misc: [], index: [] };
  o.point = (p, n, paint, w, mat, ao, t, r) => {
    o.pos.push(p[0], p[1], p[2]); o.nrm.push(n[0], n[1], n[2]); o.paint.push(paint[0], paint[1], paint[2]);
    for (let i = 0; i < 4; i++) { o.bone.push(w[i] ? w[i][0] : 0); }
    let s = 0; const q = [0, 0, 0, 0]; for (let i = 0; i < 4; i++) { q[i] = w[i] ? w[i][1] : 0; s += q[i]; }
    let left = 255; for (let i = 3; i > 0; i--) { q[i] = Math.round(q[i] / s * 255); left -= q[i]; } q[0] = left; o.weight.push(q[0], q[1], q[2], q[3]);
    o.misc.push(mat, clamp(ao, 0, 1) * 255 | 0, clamp(t, 0, 1) * 255 | 0, r * 255 | 0);
    return o.pos.length / 3 - 1;
  };
  /** A closed tube of rings. ring(j) gives {p, u, v, ru, rv, w, t, n?}: centre, two axes, two radii. */
  o.loft = (rings, sides, ring, mat, ao, r, paint, soft) => {
    const base = o.pos.length / 3; let before = null;
    for (let j = 0; j <= rings; j++) {
      const q = ring(j / rings), next = ring(Math.min(1, (j + .5) / rings)), prev = ring(Math.max(0, (j - .5) / rings));
      const along = sub(next.p, prev.p), al = len(along) || 1, sl = clamp((prev.ru - next.ru) / al, -3, 3);
      const T = mul(along, 1 / al);
      for (let i = 0; i < sides; i++) {
        const a = i / sides * 2 * Math.PI, C = Math.cos(a), S = Math.sin(a);
        const off = q.shape ? q.shape(C, S) : [C * q.ru, S * q.rv], p = mad(mad(q.p, q.u, off[0]), q.v, off[1]);
        let n = norm(mad(mad(mul(q.u, C * q.rv), q.v, S * q.ru), T, sl * Math.min(q.ru, q.rv)));
        if (q.shapeN) { n = q.shapeN(C, S, n); }
        if (soft) { n = norm(mixv(n, soft.n, soft.k)); }
        o.point(p, n, paint || p, q.w, mat, typeof ao === 'function' ? ao(j / rings) : ao, j / rings, r);
      }
      if (before !== null) {
        const A = base + (j - 1) * sides, D = base + j * sides;
        for (let i = 0; i < sides; i++) { const e = (i + 1) % sides; o.index.push(A + i, D + i, A + e, A + e, D + i, D + e); }
      }
      before = q;
    }
    return base;
  };
  /** One lock of fur: a lens that swells, then ends in a point. */
  o.lock = (p0, d, n, l, wide, bend, w, mat, ao, r, paint, soft, rings = 6, sides = 6) => {
    const at = t => mad(mad(p0, d, l * t), bend, l * t * t);
    o.loft(rings, sides, t => {
      const p = at(t), T = norm(sub(at(Math.min(1, t + .05)), at(Math.max(0, t - .05)))), u = norm(cross(T, n)), v = cross(u, T);
      const f = Math.pow(Math.sin(Math.PI * Math.pow(mix(.16, 1, t), .72)), .85) + .002;
      return { p, u, v, ru: wide * f, rv: wide * f * .42, w: w(t) };
    }, mat, ao, r, paint, { n, k: soft });
  };
  return o;
}
const MAT = { coat: 0, mane: 1, tail: 2, ear: 3, horn: 4, feather: 5, covert: 6, hoof: 7, ruff: 8, whisker: 9, tongue: 10 };

/** Turns the solid into triangles (surface nets), looking only at the blocks its skin runs through. */
function skin(k, P, cell, out) {
  let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of P) {
    const r = Math.max(p.ra, p.ra + p.dr) + p.k * .3;
    for (const e of [p.a, add(p.a, p.d)]) { for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], e[i] - r * (i ? 1 : Math.max(1, p.sx))); hi[i] = Math.max(hi[i], e[i] + r * (i ? 1 : Math.max(1, p.sx))); } }
  }
  const Q = 6, n = [0, 0, 0]; for (let i = 0; i < 3; i++) { lo[i] -= cell * 2; n[i] = Math.ceil((hi[i] + cell * 2 - lo[i]) / cell / Q) * Q + 1; }
  const [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz).fill(1), near = new Array(Math.ceil(nx / Q) * Math.ceil(ny / Q) * Math.ceil(nz / Q));
  const bx = Math.ceil(nx / Q), by = Math.ceil(ny / Q), half = Q * cell * .5, reach = half * 1.7321 + cell;
  for (let z = 0; z < nz; z += Q) { for (let y = 0; y < ny; y += Q) { for (let x = 0; x < nx; x += Q) {
    const X = lo[0] + x * cell + half, Y = lo[1] + y * cell + half, Z = lo[2] + z * cell + half, ds = P.map(p => one(p, X, Y, Z)); let m = 1e9;
    for (const d of ds) { m = Math.min(m, d); }
    if (m > reach + .02) { continue; }
    const list = P.filter((p, i) => ds[i] < m + 2.4 * reach + p.k); list.floor = P.floor; const d = field(list, X, Y, Z);
    if (Math.abs(d) > reach * 1.25) { if (d < 0) { for (let c = z; c < Math.min(z + Q, nz); c++) { for (let b = y; b < Math.min(y + Q, ny); b++) { F.fill(-1, x + nx * (b + ny * c), Math.min(x + Q, nx) + nx * (b + ny * c)); } } } continue; }
    near[(x / Q) + bx * ((y / Q) + by * (z / Q))] = list;
    for (let c = z; c < Math.min(z + Q, nz); c++) { for (let b = y; b < Math.min(y + Q, ny); b++) { for (let a = x; a < Math.min(x + Q, nx); a++) {
      F[a + nx * (b + ny * c)] = field(list, lo[0] + a * cell, lo[1] + b * cell, lo[2] + c * cell);
    } } }
  } } }
  const id = new Int32Array(nx * ny * nz).fill(-1), sy = nx, sz = nx * ny, corner = [0, 1, sy, sy + 1, sz, sz + 1, sz + sy, sz + sy + 1];
  const edges = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], v = new Float32Array(8);
  const g3 = (L, p, e) => { // the slope, from four corners of a tetrahedron
    const a = field(L, p[0] + e, p[1] - e, p[2] - e), b = field(L, p[0] - e, p[1] - e, p[2] + e), c = field(L, p[0] - e, p[1] + e, p[2] - e), d = field(L, p[0] + e, p[1] + e, p[2] + e);
    return [(a - b - c + d) / (4 * e), (-a - b + c + d) / (4 * e), (-a + b - c + d) / (4 * e)];
  };
  const sigma = .013;
  for (let z = 0; z < nz - 1; z++) { for (let y = 0; y < ny - 1; y++) { for (let x = 0; x < nx - 1; x++) {
    const o = x + sy * y + sz * z; let inside = 0;
    for (let i = 0; i < 8; i++) { v[i] = F[o + corner[i]]; if (v[i] < 0) { inside++; } }
    if (inside === 0 || inside === 8) { continue; }
    let px = 0, py = 0, pz = 0, c = 0;
    for (const [a, b] of edges) { if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); px += mix(a & 1, b & 1, t); py += mix(a >> 1 & 1, b >> 1 & 1, t); pz += mix(a >> 2, b >> 2, t); c++; } }
    let p = [lo[0] + (x + px / c) * cell, lo[1] + (y + py / c) * cell, lo[2] + (z + pz / c) * cell];
    const L = near[(x / Q | 0) + bx * ((y / Q | 0) + by * (z / Q | 0))] || P;
    let s = [0, 1, 0];
    for (let i = 0; i < 2; i++) { const d = field(L, p[0], p[1], p[2]); s = g3(L, p, .003); const l = dot(s, s); if (l > .05) { p = mad(p, s, -clamp(d / l, -cell, cell)); } }
    const nrm = norm(g3(L, p, .004));
    // how closed in a spot is: walk out along the normal and see how slowly the skin falls away
    let ao = 1; for (const [e, w] of [[.03, 7], [.07, 4], [.13, 2]]) { ao -= Math.max(0, e - field(P, p[0] + nrm[0] * e, p[1] + nrm[1] * e, p[2] + nrm[2] * e)) * w; }
    const ws = {}; let m = 1e9; const ds = L.map(q => { let d = one(q, p[0], p[1], p[2]); if (q.side && q.side * p[0] < -.004) { d += .06; } m = Math.min(m, d); return d; });
    L.forEach((q, i) => { const e = (ds[i] - m) / sigma; if (e < 5) { ws[q.bone] = Math.max(ws[q.bone] || 0, Math.exp(-e)); } });
    const w = Object.entries(ws).map(([a, b]) => [+a, b]).sort((a, b) => b[1] - a[1]).slice(0, 4);
    id[o] = out.point(p, nrm, p, w, MAT.coat, ao, 0, .5);
  } } }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) { return; } f ? out.index.push(a, b, c, a, c, d) : out.index.push(a, c, b, a, d, c); };
  for (let z = 1; z < nz - 1; z++) { for (let y = 1; y < ny - 1; y++) { for (let x = 1; x < nx - 1; x++) {
    const o = x + sy * y + sz * z, a = F[o] < 0;
    if (a !== F[o + 1] < 0) { quad(id[o - sy - sz], id[o - sz], id[o], id[o - sy], a); }
    if (a !== F[o + sy] < 0) { quad(id[o - 1 - sz], id[o - 1], id[o], id[o - sz], a); }
    if (a !== F[o + sz] < 0) { quad(id[o - 1 - sy], id[o - sy], id[o], id[o - 1], a); }
  } } }
}

/** Everything: fine = 1 for the finished skin, lower while numbers are moving. */
function grow(raw, fine = 1) {
  const k = skeleton(raw), { g, c, h, B, L } = k, P = solid(k), out = sculpt(), rnd = random(7);
  skin(k, P, mix(.021, .0115, fine) * (1 + .25 * step(.5, .95, L)), out);
  if (g.hoof < .98) {
    for (let i = 0; i < 4; i++) {
      const f = paw(k, i); skin(k, f.P, footOf(g).R * mix(.30, .135, fine), out);
      for (const c of f.claws) { const at = t => add(mad(c.p, c.d, c.l * t), V(0, -c.l * c.hook * t * t, 0)); out.loft(6, 7, t => { const T = norm(sub(at(Math.min(1, t + .05)), at(Math.max(0, t - .05)))), u = V(1, 0, 0), r = c.r * Math.pow(1 - t, .6) + .0003; return { p: at(t), u, v: cross(u, T), ru: r * .8, rv: r * 1.15, w: [[c.bone, 1]] }; }, g.cat > .5 ? MAT.horn : MAT.hoof, 1, .5); }
    }
  }
  const onSkin = (p, d) => { let t = 0; for (let i = 0; i < 24; i++) { const e = field(P, p[0] + d[0] * t, p[1] + d[1] * t, p[2] + d[2] * t); t += e * .8; if (Math.abs(e) < .0006) { break; } } return mad(p, d, t); };
  const slope = p => { const e = .004; return norm([field(P, p[0] + e, p[1], p[2]) - field(P, p[0] - e, p[1], p[2]), field(P, p[0], p[1] + e, p[2]) - field(P, p[0], p[1] - e, p[2]), field(P, p[0], p[1], p[2] + e) - field(P, p[0], p[1], p[2] - e)]); };
  const chain = (first, n) => t => { const x = clamp(t * n - .5, 0, n - 1), i = Math.min(n - 2, Math.floor(x)), f = x - i; return [[first + i, 1 - f], [first + i + 1, f]]; };
  const fixed = b => () => [[b, 1]];

  // ---- mane: locks along the crest, each hung on the nearest chain
  if (g.mane > .012) {
    const rows = Math.round(mix(18, 30, step(.05, .3, g.mane)) * mix(.75, 1, fine));
    for (let i = 0; i < rows; i++) { for (const s of [-1, 0, 1]) {
      const t = (i + (s ? .5 : 0) + rnd() * .3) / rows, q = k.crestAt(t), l = g.mane * mix(.7, 1.12, rnd()) * mix(.34, 1, step(.02, .34, t)) * mix(1, .6, step(.75, 1, t));
      const spread = Math.abs(t < .3 ? h * .42 : mix(h * .4, c * .36, (t - .3) / .7)), base0 = add(q.p, V(s * spread, -Math.abs(s) * spread * .35, 0));
      const p = onSkin(mad(base0, q.n, .06), mul(q.n, -1)), front = t < .055 ? 1 : 0;
      const d = norm(add(mul(q.n, mix(.75, .5, rnd())), V(s * .5 + (rnd() - .5) * .3, -.1, front ? .25 : -.75))), n = norm(add(q.n, V(s * .9, 0, .1)));
      const ch = Math.min(CREST - 1, Math.round(clamp((t - .02) / .96, 0, 1) * (CREST - 1))), move = chain(N.mane + ch * 3, 3), root = k.manes[ch].parent;
      out.lock(mad(p, q.n, -.012), d, n, l, l * mix(.17, .24, rnd()), V(s * .14, -.75, front ? .1 : -.05), x => { const e = move(x), f = step(0, .35, x); return [[root, 1 - f + .001], [e[0][0], e[0][1] * f], [e[1][0], e[1][1] * f]]; }, MAT.mane, mix(.8, 1, rnd()), rnd(), null, .5, 7);
    } }
  }
  // ---- ruff on the chest, tufts on the cheeks, feathering behind the legs
  if (g.ruff > .045) {
    const rows = 5;
    for (let r = 0; r < rows; r++) { const across = 5 + r; for (let i = 0; i < across; i++) {
      const u = (i + .5 + (rnd() - .5) * .35) / across * 2 - 1, f = r / (rows - 1), a = u * 1.25, from = mixv(mad(k.n1, k.dir(k.a - Math.PI / 2), h * .3), add(k.n0, V(0, -.55 * c, 0)), f);
      const d0 = norm(V(Math.sin(a), -.12, Math.cos(a))), p = onSkin(mad(from, d0, .3), mul(d0, -1)), n = slope(p);
      const l = g.ruff * mix(.65, 1.05, rnd()) * mix(.8, 1, f), d = norm(add(mul(n, .42), V(u * .12, -1, .0)));
      const ch = N.mane + (CREST + (u < -.34 ? 0 : u > .34 ? 2 : 1)) * 3, move = chain(ch, 3);
      out.lock(mad(p, n, -.01), d, n, l, l * mix(.2, .27, rnd()), V(0, -.15, -.12), x => { const e = move(x), q = step(0, .4, x); return [[f < .4 ? 4 : 3, 1 - q + .001], [e[0][0], e[0][1] * q], [e[1][0], e[1][1] * q]]; }, MAT.ruff, .96, rnd(), null, .6);
    } }
    for (const s of [-1, 1]) { for (let i = 0; i < (g.cat > .5 ? 3 : 4); i++) {
      const p = k.at(V(s * .72, .02 - i * .2, -.02 + i * .05)), n = k.turn(norm(V(s, -.1, .1))), l = h * mix(.5, .95, step(0, .16, g.ruff)) * (1 - .1 * Math.abs(i - 1.5));
      out.lock(p, k.turn(norm(V(s * .55, -.35 - i * .12, -.8 + i * .12))), n, l, l * .27, V(0, -.2, 0), fixed(5), MAT.ruff, .95, rnd(), p, .5);
    } }
  }
  // ---- a long coat: overlapping locks down both flanks
  if (g.shag > .01) {
    const along = 11, round = 8;
    for (let i = 0; i < along; i++) { for (let j = 0; j < round; j++) { for (const s of [-1, 1]) {
      const z = mix(B * .50, -B * .60, (i + rnd() * .5) / along), a = mix(.10, 2.35, (j + rnd() * .6) / round), d0 = V(Math.sin(a) * s, Math.cos(a), 0), p = onSkin(add(V(0, k.back, z), mul(d0, .34)), mul(d0, -1)), n = slope(p);
      const l = g.shag * mix(.75, 1.1, rnd()) * mix(.7, 1.1, a / 2.35), f = clamp((z / B + .5) * 2, 0, 1.999), b = f | 0;
      out.lock(mad(p, n, -.014), norm(add(mul(n, .22), V(0, -.25 - .45 * Math.sin(a), -.85))), n, l, l * mix(.30, .40, rnd()), mul(n, -.10), () => [[b, 1 - (f - b) + .001], [b + 1, f - b + .001]], MAT.coat, .97, rnd(), p, .78, 5);
    } } }
  }
  // ---- whiskers
  if (g.cat > .1) {
    for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) {
      const p0 = k.at(V(s * .24, -.28 - i * .055, .70 + 1.18 * g.snout + .05)), d = norm(k.turn(V(s * 1, .16 - i * .17, -.12))), l = h * (1.25 - .12 * Math.abs(i - 1)) * g.cat, at = t => add(mad(p0, d, l * t), V(0, -l * .20 * t * t, -l * .22 * t * t));
      out.loft(8, 4, t => { const T = norm(sub(at(Math.min(1, t + .05)), at(Math.max(0, t - .05)))), u = norm(cross(T, V(0, 1, .1))), r = .0016 * (1 - t * .8); return { p: at(t), u, v: cross(u, T), ru: r, rv: r, w: [[5, 1]] }; }, MAT.whisker, 1, .5);
    } }
  }
  const shag = Math.max(g.ruff, g.mane * .6, g.shag * 1.5), sleek = Math.max(g.cat, g.dog) > .5 && shag < .05;
  k.legs.forEach((l, i) => {
    const b = N.legs + i * 4, s = l.side;
    for (let q = 0; q < (sleek ? 0 : 5); q++) { // behind thigh and elbow
      const t = q / 4, p0 = mixv(l.joints[0], l.joints[1], l.front ? mix(.7, 1.15, t) : mix(.35, 1.1, t)), d0 = V(s * .25, 0, -1), p = onSkin(mad(p0, d0, .25), norm(mul(d0, -1))), n = slope(p), ln = mix(.03, .3, shag / .3) * mix(1, .62, t) * .42 + .02;
      out.lock(mad(p, n, -.008), norm(add(mul(n, .45), V(0, -1, -.15))), n, ln, ln * .26, V(0, -.1, .1), fixed(t > .8 ? b + 1 : b), MAT.coat, .9, rnd(), p, .7, 5);
    }
    if (g.hoof > .3) { // hair over the hoof
      const f = step(.3, .8, g.hoof), j = l.joints[3], R = g.bone * .9;
      for (let q = 0; q < 9; q++) { const a = q / 9 * 6.283, n = V(Math.sin(a), .1, -Math.cos(a)), back = .5 + .5 * Math.cos(a), ln = (.035 + .05 * back) * f * (g.bone / .026); out.lock(add(j, V(n[0] * R * .75, .018, n[2] * R * .75)), norm(V(n[0] * .5, -1, n[2] * .5)), n, ln, ln * .3, V(0, 0, 0), fixed(b + 3), MAT.coat, .95, rnd(), j, .5, 4); }
    }
    if (g.hoof > .02) {
      const f = g.hoof, j = l.joints[3], R = g.bone * 1.12 * g.paw, top = Math.max(.03, j[1] * 1.05);
      out.loft(5, 14, t => { const e = t < .999 ? 1 : .02; return { p: V(j[0], top * (1 - Math.min(1, t * 1.02)) * f + .001, j[2] + R * .55 * t * f), u: V(0, 0, 1), v: V(1, 0, 0), rv: R * mix(.78, 1.12, t) * e * step(0, .2, f), ru: R * mix(.8, 1.3, t) * e * step(0, .2, f), w: [[b + 3, 1]] }; }, MAT.hoof, 1, .5);
    }
  });

  // ---- ears: a leaf, hollow in front
  k.ears.forEach((e, i) => {
    const b = N.ears + i * 2, bend = e.bend, u = norm(cross(e.d, e.n)), wide = Math.min(e.l * g.earw * .42, h * .62);
    // a clipped ear is the same leaf, cut straight across: the last ring closes the cut
    const cut = e.s > 0 ? g.clip * .34 : 0;
    out.loft(13, 14, x => {
      const t = cut > .01 ? Math.min(1, x / (12 / 13)) * (1 - cut) : x, shut = cut > .01 && x > .999 ? .03 : 1;
      const f = shut * Math.pow(Math.sin(Math.PI * mix(.24, 1, Math.pow(t, mix(1, .8, g.earw)))), .9) + .004, w = wide * f, bent = bend(t), n = bent.n;
      return { p: add(mad(bent.p, e.d, -.02), mul(n, -e.l * .10 * Math.sin(t * 2.4))), u, v: n, ru: w, rv: w, w: chain(b, 2)(t).concat(t < .25 ? [[5, 1 - t * 4]] : []),
        shape: (C, S) => [C * w, S > 0 ? -S * w * .28 : S * w * .62], shapeN: (C, S) => norm(add(mul(u, C * (S > 0 ? -.4 : 1)), mul(n, S > 0 ? 1 : S))) };
    }, MAT.ear, t => mix(.7, 1, step(0, .3, t)), i, null);
    const m = out.misc.length / 4; for (let q = m - 14 * 14; q < m; q++) { const a = (q - (m - 14 * 14)) % 14 / 14 * 2 * Math.PI; out.misc[q * 4 + 3] = Math.sin(a) > .05 ? 128 + 127 * (1 - Math.abs(Math.cos(a))) | 0 : 0; }
  });

  // ---- horns and antlers
  if (g.horn > .08) {
    for (const s of [-1, 1]) {
      const l = g.horn * h, r0 = Math.min(.24, .1 + g.horn * .05) * h, root = k.at(V(s * .30, .70, .22)), cl = g.curl, deer = g.tines >= .5;
      const pts = [root]; let ang = 1.05 - .5 * Math.max(0, cl), out0 = .30;
      for (let i = 0; i < 24; i++) { const t = i / 23; ang += cl * (deer ? 1.2 : 4.4) / 24; const o = out0 + (deer ? .55 * Math.sin(t * 2.4) : .25 * t); pts.push(mad(pts[i], norm(k.turn(V(s * o, Math.sin(ang), -Math.cos(ang) * (deer ? .9 : 1)))), l / 24)); }
      const at = t => { const x = clamp(t, 0, 1) * 24, i = Math.min(23, x | 0); return mixv(pts[i], pts[i + 1], x - i); };
      const horn = (f, r, rings, ridges) => out.loft(rings, 9, t => { const p = f(t), T = norm(sub(f(Math.min(1, t + .03)), f(Math.max(0, t - .03)))), u = norm(cross(T, V(.1, .2, 1))), v = cross(u, T), w = r * Math.pow(1 - t, .72) * (1 + ridges * .13 * Math.sin(t * l * 190)) + .0008; return { p, u, v, ru: w, rv: w, w: [[5, 1]] }; }, MAT.horn, 1, .5);
      horn(at, r0, 34, deer ? 0 : 1);
      const tines = Math.round(g.tines);
      for (let i = 0; i < tines; i++) { const t = .18 + .62 * i / Math.max(1, tines - .4), p = at(t), d = norm(k.turn(V(s * (.1 + .12 * i), .75, .8 - .25 * i))), ln = l * (.36 - .045 * i); horn(q => add(mad(p, d, ln * q), V(0, ln * .35 * q * q, 0)), r0 * .62 * Math.pow(1 - t, .5), 9, 0); }
    }
  }

  // ---- wings: a covered arm, long feathers, and two rows of short ones over them
  if (g.wing > .06) {
    k.wings.forEach((w, i) => {
      const b = N.wings + i * 19, W = g.wing, s = w.s, up = V(0, 1, 0);
      [[0, .26, .042, .034], [1, .30, .036, .026], [2, .17, .027, .008]].forEach(([q, l, a, e]) => { const r = b + q, p0 = V(k.rest[r * 3], k.rest[r * 3 + 1], k.rest[r * 3 + 2]); out.loft(18, 12, x => { const t = .5 - .5 * Math.cos(x * Math.PI), ru = mix(a, e, t) * W * Math.sqrt(Math.max(.0004, 1 - Math.pow(Math.abs(t * 2 - 1), 5))); return { p: mad(p0, V(s, 0, 0), l * W * mix(-.09, 1.09, t)), u: V(0, 0, s), v: up, ru: ru * 1.5, rv: ru * 1.1, w: [[r, 1]] }; }, MAT.covert, .95, .02); });
      w.f0.forEach((p, q) => {
        const t = q / (FEATHERS - 1), l = W * mix(.40, .80, Math.pow(t, 1.15)) * (t > .93 ? .93 : 1), back = V(0, 0, -1);
        [[1, .080, MAT.feather, 0], [.52, .078, MAT.covert, .010], [.28, .070, MAT.covert, .019]].forEach(([f, wide, mat, lift]) => {
          const e = l * f, r = .12 + rnd() * .3 + (f < .3 ? .55 : 0);
          out.loft(8, 6, x => { const v = Math.pow(Math.sin(Math.PI * Math.min(1, mix(.18, 1, Math.pow(x, 1.7)))), .55) + .01; return { p: add(mad(p, back, e * x), V(0, lift * W + (t * .006) - x * x * e * .05, 0)), u: V(1, 0, 0), v: up, ru: wide * W * v * mix(.75, 1, f) * .62, rv: .006 * W * v + .0012, w: [[b + 3 + q, 1]] }; }, mat, .97, r, null);
        });
      });
    });
  }

  // ---- tails: a brush round eight bones, and locks that break its outline
  k.tails.forEach((T, i) => {
    if (!T.on) { return; }
    const b = N.tails + i * TB, at = t => { const x = clamp(t, 0, 1) * TB, q = Math.min(TB - 1, x | 0), f = x - q, p = T.pts, P0 = p[Math.max(0, q - 1)], P3 = p[Math.min(TB, q + 2)], a = p[q], d = p[q + 1], f2 = f * f, f3 = f2 * f; return [0, 1, 2].map(e => .5 * (2 * a[e] + (d[e] - P0[e]) * f + (2 * P0[e] - 5 * a[e] + 4 * d[e] - P3[e]) * f2 + (3 * a[e] - P0[e] - 3 * d[e] + P3[e]) * f3)); };
    // A fox's brush swells and ends in a flame. A cat's tail keeps its width and ends round; a long coat makes it a plume.
    const kin = Math.max(g.cat, g.dog), plume = step(.05, .09, g.fluff), F = Math.min(g.fluff, g.tail * .34) * mix(1, .82, step(1, 9, k.count));
    const R = F * mix(.80, .86, plume), t0 = mix(1, 1 - Math.min(.45, R * mix(1.0, 1.5, plume) / g.tail), kin), round = t => t > t0 ? Math.sqrt(Math.max(.0008, 1 - Math.pow((t - t0) / (1 - t0), 2))) : 1;
    const steady = t => R * mix(mix(1.12, .80, Math.pow(t, .8)), mix(.58, 1, step(0, .30, t)) * mix(1, .60, step(.34, 1, t)), plume) * round(t), radius = t => kin > .999 ? steady(t) : mix(brushy(t), kin > 0 ? steady(t) : 0, kin), brushy = t => { const brush = Math.pow(Math.sin(Math.PI * Math.pow(mix(.05, 1, t), 1.15)), .85), tuft = Math.min(.24, .03 / F) * (1 - .5 * t) + step(.66, .82, t) * (1 - step(.86, 1.0, t)) * .75; return F * mix(brush, tuft, g.tuft) * (t > .995 ? .02 : 1) + .002; };
    const frame = t => { const d = norm(sub(at(Math.min(1, t + .03)), at(Math.max(0, t - .03)))), u = norm(mad(T.side, d, -dot(T.side, d))), v = cross(u, d); return { d, u, v }; }, w = chain(b, TB); // measured from the side, so a tail may stand straight up without twisting
    const rings = Math.round(mix(20, 34, fine)), place = x => kin > 0 ? mix(x, x < .72 ? x / .72 * t0 : t0 + (1 - t0) * Math.sin((x - .72) / .28 * Math.PI / 2), kin) : x, first = out.misc.length / 4;
    out.loft(rings, 14, x => { const t = place(x), f = frame(t), r = radius(t); return { p: at(t), u: f.u, v: f.v, ru: r, rv: r, w: t < .08 ? w(t).concat([[0, .6 - t * 7]]) : w(t) }; }, MAT.tail, t => mix(.62, 1, step(0, .25, t)), i / 9);
    for (let j = 0; j <= rings; j++) { for (let q = 0; q < 14; q++) { out.misc[(first + j * 14 + q) * 4 + 2] = clamp(place(j / rings), 0, 1) * 255 | 0; } }
    const locks = kin > .5 && plume < .15 ? 0 : Math.round(mix(20, 34, fine) * mix(1, .7, step(1, 9, k.count)) * (g.fluff > .03 ? 1 : .6));
    for (let q = 0; q < locks; q++) {
      const t = g.tuft > .5 ? mix(.62, .9, q / locks) : mix(.12, mix(.93, .78, kin), Math.pow(q / locks, .85)), f = frame(t), a = q * 2.4 + rnd(), n = add(mul(f.u, Math.cos(a)), mul(f.v, Math.sin(a))), r = radius(t), full = Math.max(F * 1.25, .03) * mix(.8, 1.25, rnd()) * mix(1, .75, t), l = mix(full, Math.min(full, (1 - t) * g.tail * .92), kin), // a cat's locks never run past the tip
         p = mad(at(t), n, r * mix(.74, .86, kin)), e = Math.min(1 - t, l / g.tail);
      out.lock(p, norm(add(f.d, mul(n, mix(.32, .12, kin)))), n, l, l * mix(.24, .34, kin), mul(n, mix(-.10, -.16, kin)), x => w(t + e * x), MAT.tail, .98, i / 9, null, .55, 5);
    }
    const m = out.misc; // locks keep the place on the tail they grow from, for the painted tip
    for (let e = m.length / 4 - locks * 36, q = 0; q < locks * 36; q++, e++) { const lock = q / 36 | 0, t = g.tuft > .5 ? mix(.62, .9, lock / locks) : mix(.12, .93, Math.pow(lock / locks, .85)); m[e * 4 + 2] = clamp(t + (q % 36 / 36) * .13, 0, 1) * 255 | 0; }
  });

  // ---- a tongue, out over the lower lip
  if (g.tongue > .05) {
    const p0 = mad(onSkin(k.at(V(.05, -.47, 2.2 + g.snout * 1.3)), k.turn(V(0, 0, -1))), k.turn(V(0, 0, -1)), .20 * h), l = h * .56 * g.tongue, fw = k.turn(V(0, 0, 1)), dn = V(0, -1, 0);
    const at = t => add(mad(p0, fw, h * .27 * Math.sin(Math.min(1, t * 1.9) * 1.57)), mul(dn, l * Math.pow(t, 1.5)));
    out.loft(12, 10, t => { const T = norm(sub(at(Math.min(1, t + .04)), at(Math.max(0, t - .04)))), u = V(1, 0, 0), w = h * .155 * (t > .72 ? Math.sqrt(Math.max(.004, 1 - Math.pow((t - .72) / .28, 2))) : 1); return { p: at(t), u, v: cross(u, T), ru: w, rv: h * .032 * Math.min(1, w / (h * .1)), w: [[5, 1]] }; }, MAT.tongue, 1, .5);
  }

  // where the eye, nose and mouth lie on the finished head, in head units
  const local = p => { const q = pitchX(sub(p, k.n2), -k.pitch); return [q[0] / h, q[1] / h - .30, q[2] / h - .55]; };
  const en = norm(mixv(mixv(V(.80, .16, .60), V(.64, .14, .76), g.dog), V(.52, .10, .84), g.cat)), eye = local(onSkin(k.at(mad(V(mix(.30, .34, g.cat), mix(.10, .04, g.cat), .40), en, 1.2)), k.turn(mul(en, -1)))), S = g.size;
  const nose = local(onSkin(k.at(V(0, -.18, 2.2 + g.snout * 1.3)), k.turn(V(0, -.06, -1))));
  const spot = onSkin(V(.10 * c, k.back - .12 * c, B / 2 + .9), V(0, 0, -1));
  for (let i = 0; i < out.pos.length; i++) { out.pos[i] *= S; }
  for (let i = 0; i < k.rest.length; i++) { k.rest[i] *= S; }
  let top = 0, tall = 0; for (let i = 1; i < out.pos.length; i += 3) { top = Math.max(top, out.pos[i]); }
  tall = (k.n2[1] + h) * S;
  const count = out.pos.length / 3;
  return {
    pos: new Float32Array(out.pos), nrm: new Float32Array(out.nrm), paint: new Float32Array(out.paint), bone: new Uint8Array(out.bone), weight: new Uint8Array(out.weight), misc: new Uint8Array(out.misc), index: new Uint32Array(out.index),
    rest: k.rest, count, triangles: out.index.length / 3,
    info: { L: L * S, B: B * S, c: c * S, h: h * S, S, top, tall, tails: k.count, wing: g.wing * S, tail: g.tail * S, mane: g.mane * S, ruff: g.ruff * S, ear: k.ears[0].seg * S, flop: g.flop, roll: g.roll, feet: [].concat(...k.legs.map(l => [l.joints[3][0], l.joints[3][2], footOf(g).R, l.front ? 1 : 1 + 1.15 * g.hind])), toe: [footOf(g).gap, footOf(g).mid, footOf(g).side, g.hoof < .5 && g.talon < .5 ? 1 : 0], cat: g.cat, dog: g.dog, print: [g.talon > .5 ? 3 : g.hoof > .5 ? 2 : g.cat > .5 ? 0 : 1, footOf(g).R * S], tailR: Math.min(g.fluff, g.tail * .34) * S, raise: g.raise, hoof: g.hoof, legRaw: L, cRaw: c, backRaw: k.back, BRaw: B,
      headO: k.n2, headPitch: k.pitch, hRaw: h, eye, eyeN: en, nose, spot, front: (B / 2 + g.neck * Math.cos(k.a) + h * (1.9 + g.snout)) * S,
      restDir: { tails: k.tails.map(t => norm(sub(t.pts[TB], t.pts[TB - 1]))), manes: k.manes.map(m => m.d), ears: k.ears.map(e => e.end) }, parents: k.manes.map(m => m.parent) },
  };
}

const CORE = { GENES, HELD, N, FEATHERS, CREST, MANES, TB, grow, random, mix, clamp, step, vec: { V, add, sub, mul, mad, dot, cross, norm, len, mix: mixv } };
if (typeof module !== 'undefined') { module.exports = CORE; }
if (typeof window === 'undefined' && typeof postMessage === 'function' && typeof module === 'undefined') {
  root.onmessage = e => { const t = performance.now(), m = grow(e.data.genes, e.data.fine); m.id = e.data.id; m.fine = e.data.fine; m.ms = performance.now() - t; root.postMessage(m, [m.pos, m.nrm, m.paint, m.bone, m.weight, m.misc, m.index, m.rest].map(a => a.buffer)); };
} else { CORE.source = core.toString(); root.CORE = CORE; }
})(typeof self !== 'undefined' ? self : globalThis);
