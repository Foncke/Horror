import timingsJson from '../../../projects/room414/timings.json';
import {Cam} from '../../three/Common';
import {Timings, clamp, easeInOut, hash, lerp, makeCues} from '../../lib/timeline';

export const timings = timingsJson as Timings;
const c = makeCues(timings);
export const L = (i: number) => c.line(i).start;
export const LE = (i: number) => c.line(i).end;
export const W = (i: number, p: string, n = 0) => c.word(i, p, n).start;

export type V3 = [number, number, number];
export const add = (...vs: V3[]): V3 => vs.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0]);
export const lerp3 = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];

// ============================================================== story beats (all from the voiceover)
export const cue = {
  slide: W(1, 'slides') - 0.25, // the key slides across the counter
  knocks1: [0, 1, 2].map((i) => W(6, 'knock', i)),
  service: L(7),
  moves: W(10, 'again') + 0.1, // the bellhop turns from your door to the one across the hall
  knocks2: [1, 2, 3].map((i) => W(10, 'knock', i)), // (the first 'knock' is "doesn't knock again")
  opens: W(11, 'opens') - 0.35, // door 415 opens
  next1: W(12, 'next') - 0.25,
  next2: W(12, 'next', 1) - 0.25,
  every: W(12, 'every'),
  empty: L(13),
  behind: L(14) + 0.15, // you turn round
  fingers: L(15) + 0.5, // pale fingers curl round the edge of the bathroom door
  dark: W(17, 'dark') - 0.2, // the light under the door goes dark
  two: W(17, 'two') - 0.1, // two shadows: his feet
  back: W(17, 'he') - 0.08, // his face fills the peephole
  choiceA: L(19),
  choiceB: L(20),
  black: LE(21) + 0.35, // cut to black: "A or B?"
  end: LE(21) + 0.35 + 3.4,
};

// ============================================================== the world
// The fourth floor: a corridor along z (x -1.1..1.1), doors every 4 m on each wall. Room 414 opens off the east wall at
// z = 0 and runs east to x = 6.2: an entry passage with the bathroom on its north side (door ajar) and the wardrobe on
// its south side, then the bedroom. The lobby and the street outside are separate sets far away.
export const H = 2.7;
export const CX = 1.1;
export const ROOM = {x0: CX, x1: 6.2, z0: -2.3, z1: 2.3, h: 2.6, passage: 3.0, bathZ: 0.8, wardZ: -0.8};
export const BATH_DOOR = {x: 2.2, w: 0.75}; // on the wall z = ROOM.bathZ, hinged at its east end
export const ENTRY = {x: CX, z: 0, w: 0.95};
export const LOBBY: V3 = [-40, 0, 0];
export const STREET: V3 = [40, 0, 0];
/** East doors: 412 at z 4, 414 at 0, 416 at -4 ...; west doors: 413 at 2, 415 at -2, 417 at -6 ... */
export const EAST_DOORS = Array.from({length: 13}, (_, i) => ({z: 4 - i * 4, n: 412 + i * 2}));
export const WEST_DOORS = Array.from({length: 13}, (_, i) => ({z: 6 - i * 4, n: 411 + i * 2}));

// the bellhop: at your door, across to 415, then away down the hall; back at your door at the end
export const BH_414: V3 = [0.36, 0, 0];
export const BH_415: V3 = [-0.42, 0, -2];
const WALK = 0.55;
type V2 = [number, number];
/** Walk along a polyline at constant speed: position and heading. */
export const follow = (pts: V2[], speed: number, elapsed: number) => {
  let d = Math.max(0, elapsed) * speed;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const seg = Math.hypot(bx - ax, bz - az);
    if (d <= seg || i === pts.length - 2) {
      const u = Math.min(1, d / seg);
      return {x: ax + (bx - ax) * u, z: az + (bz - az) * u, yaw: Math.atan2(bx - ax, bz - az), moving: elapsed > 0 && d < seg};
    }
    d -= seg;
  }
  const [x, z] = pts[pts.length - 1];
  return {x, z, yaw: 0, moving: false};
};

export const bellhopAt = (t: number) => {
  if (t >= cue.dark - 0.4) return {x: BH_414[0], z: BH_414[2], yaw: Math.PI / 2, walk: 0, knock: 0};
  if (t < cue.moves) return {x: BH_414[0], z: BH_414[2], yaw: Math.PI / 2, walk: 0, knock: 0};
  const leave = cue.opens + 0.9;
  if (t < leave) {
    const f = follow([[BH_414[0], BH_414[2]], [-0.2, -1.2], [BH_415[0], BH_415[2]]], 0.75, t - cue.moves);
    const knock = cue.knocks2.reduce((a, k) => (t > k - 0.18 && t < k + 0.22 ? Math.max(a, Math.sin(clamp((t - k + 0.18) / 0.4) * Math.PI)) : a), 0);
    return {x: f.x, z: f.z, yaw: f.moving ? f.yaw : -Math.PI / 2, walk: f.moving ? (t - cue.moves) * 6 : 0, knock};
  }
  const f = follow([[BH_415[0], BH_415[2]], [0, -3.2], [0, -60]], WALK, t - leave);
  return {x: f.x, z: f.z, yaw: f.yaw, walk: (t - leave) * 4.8, knock: 0};
};

/** The guests: each door opens, a sleeper stands in it, steps out and follows him down the hall. */
// only doors he has already passed open, so every guest falls in behind him: 415, then 413 and 412 (right next to
// yours), 411 at the end of the hall, and 416 as he walks past it
export const GUESTS: {side: -1 | 1; z: number; open: number; outfit: 'robe' | 'robe2' | 'pjs' | 'tenant' | 'mom' | 'reader'; lane: number}[] = [
  {side: -1, z: -2, open: cue.opens, outfit: 'robe', lane: -0.22},
  {side: -1, z: 2, open: cue.next1, outfit: 'tenant', lane: -0.26},
  {side: 1, z: 4, open: cue.next2, outfit: 'robe2', lane: -0.25},
  {side: -1, z: 6, open: cue.next2 + 0.6, outfit: 'pjs', lane: 0.2},
  {side: 1, z: -4, open: cue.next2 + 1.1, outfit: 'mom', lane: -0.2},
];
export const guestAt = (i: number, t: number) => {
  const g = GUESTS[i];
  const doorX = g.side * (CX + 0.25);
  const out = g.open + 1.1 + i * 0.15;
  if (t < out) return {x: doorX, z: g.z, yaw: -g.side * Math.PI / 2, walk: 0, shown: t > g.open + 0.25};
  const f = follow([[doorX, g.z], [g.lane, g.z - 0.6], [g.lane, -60]], 0.62, t - out);
  return {x: f.x, z: f.z, yaw: f.yaw, walk: (t - out) * 5.2, shown: true};
};
/** How far a guest's door has swung open (into the room, away from the corridor). */
export const doorOpen = (z: number, side: -1 | 1, t: number) => {
  const g = GUESTS.find((q) => q.z === z && q.side === side);
  if (!g || t < g.open) return 0;
  return 1.25 * easeInOut(clamp((t - g.open) / 1.1));
};

// you
export const YOU_DOOR: V3 = [CX + 0.34, 0, 0]; // at the door, eye to the peephole
export const YOU_BED: V3 = [4.0, 0, 0.0]; // sitting on the foot of the bed, facing the door
export const PILLOW: V3 = [5.55, 0.72, 0.3];

// ============================================================== shots
export type SetName = 'street' | 'lobby' | 'hotel' | 'black';
export type ShotId =
  | 'street' | 'clock' | 'clerk' | 'slide' | 'fob' | 'hall' | 'doors' | 'room' | 'card' | 'rule' | 'laugh' | 'knock' | 'service'
  | 'order' | 'lean' | 'peep' | 'smile' | 'moves' | 'hallKnock' | 'opens' | 'nextOnes' | 'procession' | 'follows' | 'empty'
  | 'behind' | 'bathroom' | 'gap' | 'alone' | 'under' | 'back' | 'choice' | 'choiceA' | 'choiceB' | 'final' | 'black';
export type Shot = {id: ShotId; set: SetName; start: number; end: number};
const S = (i: number) => L(i) - 0.12;
const order: [ShotId, SetName, number][] = [
  ['street', 'street', 0], // the hotel at 3 a.m.: rain, the sign with a dead letter (title)
  ['clock', 'lobby', W(0, '3') - 0.3], // the lobby clock: 3:00
  ['clerk', 'lobby', S(1)], // the night clerk writing in the ledger, never looking up
  ['slide', 'lobby', W(1, 'he') - 0.1], // his hand slides the key across the counter
  ['fob', 'lobby', W(1, 'room') - 0.12], // the brass fob: 414
  ['hall', 'hotel', S(2)], // the corridor: so long the lamps at the end look like stars
  ['doors', 'hotel', W(2, 'every') - 0.15], // every door shut
  ['room', 'hotel', S(3)], // into the room: the card on the pillow
  ['card', 'hotel', W(3, 'no') - 0.12], // no logo, no number
  ['rule', 'hotel', S(4)], // the rule, typed out word by word
  ['laugh', 'hotel', S(5)],
  ['knock', 'hotel', S(6)], // the door shakes on each knock
  ['service', 'hotel', S(7)], // under the door: the light, a pair of feet
  ['order', 'hotel', S(8)],
  ['lean', 'hotel', S(9)], // you put your eye to the peephole
  ['peep', 'hotel', W(9, 'a') - 0.1], // through it: a bellhop, perfectly still
  ['smile', 'hotel', W(9, 'smiling') - 0.12], // his smile, too wide
  ['moves', 'hotel', S(10)], // he turns away to the door across the hall
  ['hallKnock', 'hotel', W(10, 'knock', 1) - 0.2], // he knocks on 415
  ['opens', 'hotel', S(11)], // and it opens: a sleeper in a robe
  ['nextOnes', 'hotel', S(12)], // the next door, and the next
  ['procession', 'hotel', W(12, 'every') - 0.12], // every guest steps out
  ['follows', 'hotel', W(12, 'follows') - 0.12], // ...and follows him: towards us, his smile in front
  ['empty', 'hotel', S(13)], // the corridor empty, doors left open
  ['behind', 'hotel', S(14)], // you turn
  ['bathroom', 'hotel', W(14, 'from') - 0.12], // the bathroom door, ajar
  ['gap', 'hotel', S(15)], // the gap: the whisper, fingers on the edge of the door
  ['alone', 'hotel', S(16)],
  ['under', 'hotel', S(17)], // under the door, the light goes dark: two shadows
  ['back', 'hotel', cue.back], // his face fills the peephole
  ['choice', 'hotel', S(18)], // the room: the door, the bathroom, you between them
  ['choiceA', 'hotel', S(19)],
  ['choiceB', 'hotel', S(20)],
  ['final', 'hotel', S(21)],
  ['black', 'black', cue.black],
];
export const shots: Shot[] = order.map(([id, set, start], i) => ({id, set, start: Math.max(0, start), end: i + 1 < order.length ? order[i + 1][2] : cue.end}));
export const shotAt = (t: number) => shots.find((s) => t >= s.start && t < s.end) ?? shots[shots.length - 1];
export const shotOf = (id: ShotId) => shots.find((s) => s.id === id)!;
/** The peephole shots, seen through the fisheye lens. */
export const PEEP: ShotId[] = ['peep', 'smile', 'moves', 'back'];

// ============================================================== cameras
const P = (pos: V3, target: V3, fov = 40): Cam => ({pos, target, fov});
const sway = (t: number, amp: number): V3 => [
  (Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3 + 1) * 0.25) * amp,
  (Math.sin(t * 1.1 + 2) * 0.6 + Math.sin(t * 2.9) * 0.2) * amp,
  (Math.sin(t * 0.7 + 4) * 0.4) * amp,
];
/** A sharp jolt after each knock. */
const jolt = (t: number, knocks: number[], amp: number): V3 => {
  let x = 0;
  let y = 0;
  for (const k of knocks) {
    const d = t - k;
    if (d >= 0 && d < 0.4) {
      const e = Math.exp(-d * 12) * amp;
      x += (hash(Math.floor(d * 30) + k) - 0.5) * e;
      y += (hash(Math.floor(d * 30) * 1.7 + k) - 0.5) * e;
    }
  }
  return [x, y, 0];
};
const push = (a: Cam, b: Cam, u: number, t: number, amp = 0.006, ease = easeInOut): Cam => {
  const e = ease(u);
  const h = sway(t, amp);
  return {pos: add(lerp3(a.pos, b.pos, e), h), target: add(lerp3(a.target, b.target, e), [h[0] * 0.4, h[1] * 0.4, 0]), fov: lerp(a.fov ?? 40, b.fov ?? 40, e), roll: Math.sin(t * 0.6) * amp * 0.25};
};
const at = (o: V3, p: V3): V3 => add(o, p);
const lin = (u: number) => u;

export const cameraAt = (t: number): Cam => {
  const s = shotAt(t);
  const u = clamp((t - s.start) / (s.end - s.start));
  const lb = (p: V3) => at(LOBBY, p);
  const st = (p: V3) => at(STREET, p);
  const bh = bellhopAt(t);
  const peepCam: V3 = [CX - 0.02, 1.55, 0];
  switch (s.id) {
    case 'street':
      return push(P(st([0.6, 1.4, 14]), st([1.2, 4.6, 0]), 52), P(st([0.4, 1.5, 10.5]), st([1.4, 5.0, 0]), 50), u, t, 0.008, lin);
    case 'clock':
      return push(P(lb([0.3, 2.35, 1.1]), lb([0, 2.45, -1.9]), 30), P(lb([0.25, 2.4, 0.7]), lb([0, 2.45, -1.9]), 26), u, t, 0.004);
    case 'clerk':
      return push(P(lb([0.5, 1.55, 2.6]), lb([0, 1.15, -0.6]), 38), P(lb([0.3, 1.5, 1.7]), lb([0, 1.2, -0.6]), 34), u, t, 0.006);
    case 'slide':
      return push(P(lb([0.35, 1.75, 0.95]), lb([0.0, 1.06, 0.1]), 38), P(lb([0.3, 1.6, 0.85]), lb([0.0, 1.06, 0.25]), 34), u, t, 0.004);
    case 'fob':
      return push(P(lb([0.12, 1.32, 0.7]), lb([0.02, 1.07, 0.2]), 30), P(lb([0.1, 1.25, 0.56]), lb([0.02, 1.07, 0.2]), 24), u, t, 0.003);
    case 'hall':
      return push(P([0.1, 1.62, 6.7], [0, 1.35, -40], 46), P([0.05, 1.6, 6.1], [0, 1.35, -40], 44), u, t, 0.007, lin);
    case 'doors':
      return push(P([-0.75, 1.2, 1.2], [1.1, 1.05, -8], 46), P([-0.7, 1.15, -2.2], [1.1, 1.05, -12], 46), u, t, 0.006, lin);
    case 'room':
      return push(P([3.15, 1.62, -1.6], [5.4, 0.8, 0.5], 46), P([3.45, 1.58, -1.3], [5.5, 0.75, 0.45], 42), u, t, 0.006);
    case 'card':
      return push(P(add(PILLOW, [-0.6, 0.32, -0.15]), PILLOW, 32), P(add(PILLOW, [-0.48, 0.26, -0.1]), PILLOW, 28), u, t, 0.003);
    case 'rule':
      return push(P(add(PILLOW, [-0.38, 0.15, 0]), add(PILLOW, [0, 0.0, 0]), 30), P(add(PILLOW, [-0.52, 0.2, 0]), add(PILLOW, [0, -0.01, 0]), 30), u, t, 0.002);
    case 'laugh':
      return push(P([2.15, 1.35, -0.75], add(YOU_BED, [0, 1.05, 0]), 34), P([2.3, 1.33, -0.65], add(YOU_BED, [0, 1.05, 0]), 32), u, t, 0.004);
    case 'knock': {
      const p = push(P([2.75, 1.35, -0.3], [CX, 1.1, 0], 44), P([2.45, 1.32, -0.25], [CX, 1.1, 0], 42), u, t, 0.004);
      return {...p, pos: add(p.pos, jolt(t, cue.knocks1, 0.05))};
    }
    case 'service':
      return push(P([2.15, 0.2, 0.42], [CX, 0.14, -0.02], 48), P([1.9, 0.17, 0.34], [CX, 0.12, -0.02], 42), u, t, 0.002);
    case 'order':
      return push(P([2.15, 1.45, 0.45], [3.8, 1.35, 0.05], 38), P([2.3, 1.43, 0.4], [3.8, 1.35, 0.05], 34), u, t, 0.004);
    case 'lean':
      return push(P([2.3, 1.56, 0.05], [CX, 1.55, 0], 44), P([1.24, 1.55, 0.0], [CX, 1.55, 0], 30), u, t, 0.003);
    case 'peep':
      return push(P(peepCam, [-1.1, 1.25, 0], 112), P(peepCam, [-1.1, 1.3, 0], 100), u, t, 0.0015);
    case 'smile':
      return push(P(peepCam, [BH_414[0], 1.44, 0], 72), P(peepCam, [BH_414[0], 1.42, 0], 50), u, t, 0.0015, lin);
    case 'moves':
      return push(P(peepCam, [-1.1, 1.2, -0.6], 108), P(peepCam, [-1.1, 1.2, -0.9], 106), u, t, 0.0015);
    case 'hallKnock':
      return push(P([0.75, 1.5, 1.6], [-1.1, 1.25, -2.1], 44), P([0.7, 1.48, 1.2], [-1.1, 1.25, -2.1], 40), u, t, 0.005);
    case 'opens':
      return push(P([0.8, 1.5, 0.7], [-1.2, 1.35, -2.0], 38), P([0.75, 1.5, 0.4], [-1.2, 1.38, -2.0], 34), u, t, 0.004);
    case 'nextOnes':
      return push(P([-0.35, 1.5, 3.2], [0.1, 1.1, -10], 50), P([-0.35, 1.45, 2.6], [0.1, 1.1, -10], 50), u, t, 0.005, lin);
    case 'procession':
      return push(P([0.2, 2.35, 7.6 - 0.9], [0, 1.0, -8], 50), P([0.2, 2.3, 6.2], [0, 1.0, -9], 50), u, t, 0.005, lin);
    case 'follows': {
      const z = bh.z - 4.2;
      return push(P([0.35, 1.2, z], [bh.x, 1.45, bh.z], 40), P([0.35, 1.2, z - 0.2], [bh.x, 1.45, bh.z], 40), u, t, 0.004, lin);
    }
    case 'empty':
      return push(P([0.2, 1.55, 3.0], [0, 1.3, -30], 46), P([0.15, 1.55, 2.2], [0, 1.3, -30], 44), u, t, 0.004, lin);
    case 'behind':
      return push(P([1.75, 1.5, 0.72], add(YOU_DOOR, [0, 1.42, 0]), 60), P([1.78, 1.5, 0.7], add(YOU_DOOR, [0, 1.42, 0]), 56), u, t, 0.003);
    case 'bathroom':
      return push(P([1.5, 1.5, -0.5], [BATH_DOOR.x + 0.1, 1.05, ROOM.bathZ], 46), P([1.62, 1.48, -0.3], [BATH_DOOR.x + 0.2, 1.05, ROOM.bathZ], 38), u, t, 0.004, lin);
    case 'gap':
      return push(P([2.05, 1.35, 0.05], [BATH_DOOR.x + 0.33, 1.2, ROOM.bathZ], 30), P([2.15, 1.32, 0.25], [BATH_DOOR.x + 0.34, 1.19, ROOM.bathZ], 24), u, t, 0.003, lin);
    case 'alone':
      return push(P([3.6, 1.52, -0.1], [1.95, 1.42, -0.15], 32), P([3.45, 1.52, -0.12], [1.95, 1.42, -0.15], 28), u, t, 0.004);
    case 'under':
      return push(P([2.2, 0.2, 0.4], [CX, 0.14, -0.02], 48), P([1.85, 0.16, 0.3], [CX, 0.11, -0.02], 40), u, t, 0.002);
    case 'back':
      return push(P(peepCam, [CX - 0.85, 1.36, 0], 74), P(peepCam, [CX - 0.85, 1.38, 0], 64), u, t, 0.0015);
    case 'choice':
    case 'final':
      return push(P([5.2, 1.65, -0.35], [1.8, 1.1, 0.34], 58), P([5.0, 1.63, -0.33], [1.8, 1.1, 0.34], 56), u, t, 0.004);
    case 'choiceA':
      return push(P([3.4, 1.25, -0.35], [CX, 0.6, 0], 44), P([2.75, 1.1, -0.25], [CX, 0.5, 0], 42), u, t, 0.004);
    case 'choiceB':
      return push(P([2.3, 1.45, -0.65], [BATH_DOOR.x + 0.3, 1.1, ROOM.bathZ], 40), P([2.3, 1.4, -0.3], [BATH_DOOR.x + 0.33, 1.1, ROOM.bathZ], 32), u, t, 0.004);
    default:
      return P([0, 1.5, 3], [0, 1.5, 0], 40);
  }
};
