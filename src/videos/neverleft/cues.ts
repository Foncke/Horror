import timingsJson from '../../../projects/neverleft/timings.json';
import {Cam} from '../../three/Common';
import {Timings, clamp, easeInOut, lerp, makeCues} from '../../lib/timeline';

export const timings = timingsJson as unknown as Timings;
const c = makeCues(timings);
export const L = (i: number) => c.line(i).start;
export const LE = (i: number) => c.line(i).end;
const W = (i: number, p: string, n = 0) => c.word(i, p, n).start;

// ============================================================== story beats (from the narration)
const KNOCK1 = LE(43) + 1.15;
export const cue = {
  lockClick: W(0, 'locked') + 0.15, // his hand turns the deadbolt: click
  insideClick: L(3) + 0.55, // at night, a grey hand turns it back
  doorOpen: W(23, 'door') - 0.35, // the footage: the bedroom door swings open
  out: W(24, 'walked') - 0.45, // a man walks out
  look: L(25) - 0.1, // he looks around the apartment
  approach: W(26, 'walked') - 0.1, // he walks straight at the camera
  arrive: LE(26) + 0.1,
  freeze: L(27) + 0.5, // he looks into the lens: the picture freezes
  police: L(29),
  home: L(36),
  knocks: [KNOCK1, KNOCK1 + 1.4, KNOCK1 + 2.8],
  cut: KNOCK1 + 2.8, // the screen goes black on the third knock; the sound rings on
  end: KNOCK1 + 2.8 + 1.9,
};

// ============================================================== shots
export type SetName = 'flat' | 'office' | 'motel' | 'black';
/** The light in the apartment: a night, a grey morning, the police lights, the evening, the footage (night-mode). */
export type Mood = 'night' | 'morning' | 'police' | 'evening' | 'footage' | 'none';
export type ShotId =
  | 'door' | 'lock' | 'morning' | 'unlocked' | 'inside' | 'alone' | 'check' | 'intact' | 'shoes' | 'wall' | 'bathroom' | 'msg1'
  | 'callscreen' | 'silence' | 'office' | 'landlord1' | 'saidno' | 'landlord2' | 'file' | 'neverfound' | 'leave' | 'shelf' | 'motel'
  | 'footage' | 'police' | 'search' | 'nothing' | 'prints' | 'evidence' | 'noone' | 'over' | 'home' | 'light' | 'doorway' | 'msg2'
  | 'under' | 'never' | 'bedroomdoor' | 'knock' | 'black';
export type Shot = {id: ShotId; set: SetName; mood: Mood; start: number; end: number};

const order: [ShotId, SetName, Mood, number][] = [
  ['door', 'flat', 'night', 0], // a slow push on the locked front door (title)
  ['lock', 'flat', 'night', 3.55], // his hand turns the deadbolt: click
  ['morning', 'flat', 'morning', L(1) - 0.15], // last week: him at the door in the morning
  ['unlocked', 'flat', 'morning', L(2) - 0.15], // the deadbolt open, the chain hanging loose
  ['inside', 'flat', 'night', L(3) - 0.15], // at night, a grey hand turns it from the inside
  ['alone', 'flat', 'morning', L(4) - 0.15], // I live alone (the bedroom door ajar behind him: a face in the gap)
  ['check', 'flat', 'morning', L(5) - 0.15], // he checks the lock
  ['intact', 'flat', 'morning', L(6) - 0.15], // nothing broken
  ['shoes', 'flat', 'morning', L(7) - 0.15], // his shoes, facing the door
  ['wall', 'flat', 'morning', L(8) - 0.15], // him looking down at them
  ['bathroom', 'flat', 'morning', L(9) - 0.15], // into the bathroom
  ['msg1', 'flat', 'morning', L(10) - 0.3], // the mirror: I KNOW YOU CAN SEE ME
  ['callscreen', 'black', 'none', L(11) - 0.15], // calling the landlord
  ['silence', 'flat', 'morning', L(12) - 0.15], // on the couch, the phone on speaker: silence
  ['office', 'office', 'none', L(13) - 0.15], // the landlord at his desk, the keys on the wall behind him
  ['landlord1', 'office', 'none', L(14) - 0.15],
  ['saidno', 'flat', 'morning', L(15) - 0.15],
  ['landlord2', 'office', 'none', L(17) - 0.15],
  ['file', 'office', 'none', L(18) - 0.15], // the old tenant's card: MOVED OUT left blank
  ['neverfound', 'flat', 'night', L(19) - 0.15], // a slow push on his closed bedroom door
  ['leave', 'flat', 'night', L(20) - 0.15], // he leaves with a bag
  ['shelf', 'flat', 'night', L(21) - 0.15], // the old phone on the shelf, recording
  ['motel', 'motel', 'none', L(22) - 0.15], // a motel room: he watches the footage
  ['footage', 'flat', 'footage', L(23) - 0.15], // 02:17: the bedroom door opens... he walks to the camera; freeze
  ['police', 'flat', 'police', L(29) - 0.15],
  ['search', 'flat', 'police', L(30) - 0.15],
  ['nothing', 'flat', 'police', L(31) - 0.2],
  ['prints', 'flat', 'police', L(32) - 0.15],
  ['evidence', 'flat', 'police', L(33) - 0.15],
  ['noone', 'flat', 'police', L(34) - 0.15],
  ['over', 'flat', 'morning', L(35) - 0.15],
  ['home', 'flat', 'evening', L(36) - 0.15], // he comes home in the evening
  ['light', 'flat', 'evening', L(37) - 0.15], // the bathroom light is on
  ['doorway', 'flat', 'evening', L(38) - 0.15],
  ['msg2', 'flat', 'evening', L(39) - 0.3], // YOU WERE SUPPOSED TO LEAVE.
  ['under', 'flat', 'evening', L(40) - 0.15], // underneath it...
  ['never', 'flat', 'evening', L(41) - 0.3], // I NEVER DID.
  ['bedroomdoor', 'flat', 'evening', L(42) - 0.15], // the closed bedroom door; the music stops
  ['knock', 'flat', 'evening', L(43) - 0.15], // three knocks, from the inside
  ['black', 'black', 'none', cue.cut],
];
export const shots: Shot[] = order.map(([id, set, mood, start], i) => ({id, set, mood, start: Math.max(0, start), end: i + 1 < order.length ? order[i + 1][3] : cue.end}));
export const shotAt = (t: number) => shots.find((s) => t >= s.start && t < s.end) ?? shots[shots.length - 1];
export const shotOf = (id: ShotId) => shots.find((s) => s.id === id)!;

/** Lines whose words are on the mirror (no captions over them). */
export const MIRROR_LINES = [10, 39, 41];

// ============================================================== the apartment
// living room x 0..5, z 0..4.5 (front door in the east wall, window in the south wall);
// bedroom x -3.6..0, z -0.6..3 (its door in the living room's west wall); bathroom x 1.8..3.8, z -2.2..0.
export type V3 = [number, number, number];
export const H = 2.55;
export const FRONT = {x: 5, z: 3.4, w: 0.9}; // hinge at z 2.95, lock side at z 3.85
export const BEDDOOR = {x: 0, z: 1.0, w: 0.86}; // hinge at z 0.57 (north), swings into the bedroom
export const BATHDOOR = {x: 2.3, z: 0, w: 0.8}; // hinge at x 1.9, swings into the bathroom
export const MIRROR = {x: 3.1, y: 1.55, z: -2.165, w: 0.82, h: 0.92};
export const DEADBOLT: V3 = [FRONT.x - 0.06, 1.12, FRONT.z + 0.31];
export const SHOES: V3 = [4.3, 0, 4.02];
export const PHONE_CAM: V3 = [4.64, 1.335, 1.5]; // the old phone on the shelf, looking into the room
export const OFFICE: V3 = [40, 0, 0];
export const MOTEL: V3 = [-40, 0, 0];

/** The front door's opening (radians) at a time. */
export const frontOpen = (t: number, shot: ShotId) => {
  if (shot === 'leave') return 1.25 * easeInOut(clamp((t - shotOf('leave').start - 0.3) / 1.1));
  if (shot === 'home') return 1.2 * easeInOut(clamp((t - shotOf('home').start - 0.1) / 1.2));
  if (shot === 'police') return 1.3;
  return 0;
};
/** The bedroom door: shut, ajar in 'alone', and opening in the footage. */
export const bedOpen = (t: number, shot: ShotId) => {
  if (shot === 'alone') return 0.3;
  if (shot === 'footage') return 1.05 * easeInOut(clamp((t - cue.doorOpen) / 2.6));
  if (['search', 'nothing'].includes(shot)) return 1.4;
  return 0;
};

// ============================================================== the man in the footage
const PATH: V3[] = [[-0.55, 0, 1.0], [1.05, 0, 1.1], [1.95, 0, 1.22], [2.85, 0, 1.36], [3.72, 0, 1.46]];
/** Where he is and which way he faces in the footage; his head turns as he looks around, then lowers to the lens. */
export const lodgerAt = (t: number) => {
  const step = easeInOut(clamp((t - cue.out) / 1.6)); // out of the dark into the room
  const walk2 = clamp((t - cue.approach) / (cue.arrive - cue.approach));
  let p: V3;
  if (walk2 <= 0) p = [lerp(PATH[0][0], PATH[1][0], step), 0, lerp(PATH[0][2], PATH[1][2], step)];
  else {
    const u = walk2 * 3;
    const k = Math.min(2, Math.floor(u));
    const f = u - k;
    p = [lerp(PATH[1 + k][0], PATH[2 + k][0], f), 0, lerp(PATH[1 + k][2], PATH[2 + k][2], f)];
  }
  const moving = (t > cue.out && t < cue.out + 1.6) || (walk2 > 0 && walk2 < 1);
  const phase = t > cue.approach ? (t - cue.approach) * 6.2 : (t - cue.out) * 6.2;
  // looking around: left to the window, right to the kitchen, then back to the camera
  const lk = clamp((t - cue.look) / 2.0);
  const headYaw = walk2 > 0 ? 0 : Math.sin(lk * Math.PI * 2) * 0.75 * (1 - clamp((t - cue.approach + 0.4) / 0.4));
  const lean = easeInOut(clamp((t - cue.arrive) / 0.9));
  return {pos: p, yaw: Math.PI / 2, walk: moving ? phase : 0, headYaw, lean};
};

// ============================================================== cameras
const lerp3 = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const add = (...vs: V3[]): V3 => vs.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0]);
const drift = (t: number, amp: number): V3 => [Math.sin(t * 0.7) * amp, Math.sin(t * 0.9 + 1) * amp * 0.7, Math.sin(t * 0.5 + 2) * amp * 0.5];
const push = (from: Cam, to: Cam, u: number, t: number, amp = 0.0015): Cam => {
  const e = easeInOut(u * 0.9 + 0.05);
  const d = drift(t, amp);
  return {pos: add(lerp3(from.pos, to.pos, e), d), target: add(lerp3(from.target, to.target, e), [d[0] * 0.4, d[1] * 0.4, 0]), fov: lerp(from.fov ?? 40, to.fov ?? 40, e), near: 0.02, far: 120};
};
const P = (pos: V3, target: V3, fov: number): Cam => ({pos, target, fov});
const O = (v: V3): V3 => add(OFFICE, v);
const M = (v: V3): V3 => add(MOTEL, v);
/** The phone's camera on the shelf (fixed). */
export const FOOTAGE_CAM: Cam = {pos: PHONE_CAM, target: [0, 1.2, 1.06], fov: 64, near: 0.02, far: 40};
const MIR = (dx: number, dy: number): V3 => [MIRROR.x + dx, MIRROR.y + dy, MIRROR.z];

export const cameraAt = (t: number): Cam => {
  const s = shotAt(t);
  const u = clamp((t - s.start) / (s.end - s.start));
  const db = DEADBOLT;
  switch (s.id) {
    case 'door':
      return push(P([2.7, 1.4, 3.3], [5, 1.15, 3.42], 42), P([3.45, 1.32, 3.36], [5, 1.13, 3.42], 36), u, t, 0.001);
    case 'lock':
      return push(P(add(db, [-0.85, 0.22, -0.38]), add(db, [0, 0.05, -0.04]), 30), P(add(db, [-0.74, 0.19, -0.33]), add(db, [0, 0.05, -0.04]), 28), u, t, 0.0006);
    case 'morning':
      return push(P([2.3, 1.6, 2.0], [4.8, 1.05, 3.4], 46), P([2.55, 1.58, 2.15], [4.8, 1.05, 3.4], 44), u, t);
    case 'unlocked':
      return push(P(add(db, [-0.88, 0.3, -0.42]), add(db, [0, 0.1, -0.02]), 30), P(add(db, [-0.78, 0.27, -0.37]), add(db, [0, 0.1, -0.02]), 28), u, t, 0.0006);
    case 'inside':
      return push(P(add(db, [-0.8, 0.12, -0.42]), add(db, [0, 0.0, -0.04]), 28), P(add(db, [-0.7, 0.1, -0.37]), add(db, [0, 0.0, -0.04]), 26), u, t, 0.0005);
    case 'alone':
      return push(P([4.85, 1.55, 3.95], [0.1, 1.12, 0.95], 50), P([4.8, 1.55, 3.85], [0.1, 1.12, 0.95], 48), u, t);
    case 'check':
      return push(P([3.2, 1.6, 1.55], [4.75, 1.05, 3.4], 42), P([3.3, 1.58, 1.65], [4.75, 1.05, 3.4], 40), u, t);
    case 'intact':
      return push(P(add(db, [-0.62, 0.14, -0.12]), add(db, [0, -0.1, 0.04]), 40), P(add(db, [-0.55, 0.12, -0.1]), add(db, [0, -0.1, 0.04]), 37), u, t, 0.0005);
    case 'shoes':
      return push(P([3.5, 0.55, 4.38], [4.55, 0.05, 3.85], 50), P([3.62, 0.5, 4.33], [4.55, 0.05, 3.85], 46), u, t, 0.0008);
    case 'wall':
      return push(P([4.75, 0.72, 4.35], [3.5, 1.42, 3.5], 42), P([4.7, 0.74, 4.3], [3.5, 1.44, 3.5], 40), u, t, 0.0008);
    case 'bathroom':
      return push(P([3.42, 1.62, -1.85], [2.35, 1.3, 0.6], 50), P([3.4, 1.6, -1.75], [2.35, 1.3, 0.6], 48), u, t);
    case 'msg1':
      return push(P([3.3, 1.66, -0.62], MIR(-0.04, 0.0), 58), P([3.28, 1.64, -0.82], MIR(-0.03, 0.0), 54), u, t, 0.0008);
    case 'silence':
      return push(P([1.75, 1.4, 2.15], [2.0, 1.12, 3.95], 40), P([1.8, 1.38, 2.3], [2.0, 1.12, 3.95], 37), u, t);
    case 'office':
      return push(P(O([0.95, 1.45, 1.9]), O([0, 1.0, -0.55]), 46), P(O([0.85, 1.42, 1.7]), O([0, 1.0, -0.55]), 44), u, t);
    case 'landlord1':
      return push(P(O([0.2, 1.3, 0.5]), O([0, 1.24, -0.6]), 34), P(O([0.16, 1.3, 0.38]), O([0, 1.24, -0.6]), 32), u, t, 0.0008);
    case 'saidno':
      return push(P([2.3, 1.36, 2.55], [2.0, 1.3, 3.95], 34), P([2.27, 1.35, 2.7], [2.0, 1.3, 3.95], 32), u, t, 0.0008);
    case 'landlord2':
      return push(P(O([0.32, 1.32, 0.8]), O([0, 1.25, -0.6]), 32), P(O([0.22, 1.3, 0.45]), O([0, 1.25, -0.6]), 28), u, t, 0.0008);
    case 'file':
      return push(P(O([-0.24, 1.32, 0.02]), O([-0.28, 0.767, -0.22]), 42), P(O([-0.26, 1.2, -0.04]), O([-0.29, 0.767, -0.22]), 38), u, t, 0.0006);
    case 'neverfound':
      return push(P([2.6, 1.5, 1.35], [0, 1.1, 1.0], 46), P([1.5, 1.45, 1.15], [0, 1.1, 1.0], 42), u, t, 0.001);
    case 'leave':
      return push(P([2.6, 1.55, 4.15], [5, 1.15, 3.3], 48), P([2.75, 1.53, 4.1], [5, 1.15, 3.3], 46), u, t);
    case 'shelf':
      return push(P([3.85, 1.5, 1.72], add(PHONE_CAM, [0.06, -0.06, 0]), 30), P([4.02, 1.46, 1.66], add(PHONE_CAM, [0.06, -0.06, 0]), 28), u, t, 0.0006);
    case 'motel':
      return push(P(M([0.55, 1.28, 2.25]), M([0, 1.12, 0.95]), 40), P(M([0.45, 1.25, 2.0]), M([0, 1.12, 0.95]), 36), u, t);
    case 'footage':
      return FOOTAGE_CAM;
    case 'police':
      return push(P([1.5, 1.6, 4.1], [4.8, 1.15, 3.1], 50), P([1.65, 1.58, 4.05], [4.8, 1.15, 3.1], 48), u, t, 0.002);
    case 'search':
      return push(P([-0.1, 1.6, 0.85], [-2.6, 0.7, 1.3], 50), P([-0.25, 1.58, 0.85], [-2.6, 0.7, 1.3], 48), u, t, 0.002);
    case 'nothing':
      return push(P([-1.3, 1.6, 2.5], [-1.6, 1.05, -0.4], 56), P([-1.33, 1.58, 2.3], [-1.6, 1.05, -0.4], 54), u, t, 0.0015);
    case 'prints':
      return push(P(add(db, [-0.82, 0.2, -0.36]), add(db, [0, 0.0, -0.04]), 30), P(add(db, [-0.72, 0.17, -0.32]), add(db, [0, 0.0, -0.04]), 28), u, t, 0.0006);
    case 'evidence':
      return push(P([4.05, 1.62, 4.25], [3.2, 1.2, 1.5], 52), P([4.0, 1.6, 4.15], [3.2, 1.2, 1.5], 50), u, t);
    case 'noone':
      return push(P([2.3, 1.6, 0.55], [2.8, 1.1, -2.0], 50), P([2.3, 1.58, 0.35], [2.8, 1.1, -2.0], 48), u, t, 0.002);
    case 'over':
      return push(P([2.55, 1.35, 2.35], [2.0, 1.15, 3.95], 40), P([2.48, 1.34, 2.5], [2.0, 1.15, 3.95], 38), u, t);
    case 'home':
      return push(P([2.7, 1.5, 4.15], [5, 1.15, 3.3], 48), P([2.85, 1.5, 4.1], [5, 1.15, 3.3], 46), u, t);
    case 'light':
      return push(P([3.7, 1.55, 3.8], [2.3, 1.0, 0], 44), P([3.3, 1.5, 3.0], [2.3, 1.0, 0], 42), u, t, 0.0015);
    case 'doorway':
      return push(P([3.3, 1.5, -1.85], [2.3, 1.38, 0.25], 46), P([3.25, 1.5, -1.75], [2.3, 1.4, 0.25], 44), u, t);
    case 'msg2':
      return push(P([3.3, 1.72, -0.62], MIR(-0.02, 0.17), 48), P([3.29, 1.7, -0.78], MIR(0, 0.17), 44), u, t, 0.0008);
    case 'under': {
      const k = easeInOut(clamp(u * 1.3));
      return push(P([3.29, 1.7, -0.78], MIR(0, lerp(0.17, -0.2, k)), 44), P([3.29, 1.66, -0.82], MIR(0, -0.2), 43), u, t, 0.0008);
    }
    case 'never':
      return push(P([3.29, 1.64, -0.82], MIR(0, -0.2), 43), P([3.25, 1.58, -1.15], MIR(0, -0.21), 38), u, t, 0.0008);
    case 'bedroomdoor':
      return push(P([3.3, 1.5, 1.05], [0, 1.0, 1.0], 46), P([3.05, 1.48, 1.03], [0, 1.0, 1.0], 44), u, t, 0.0012);
    case 'knock':
      return push(P([2.55, 1.0, 1.03], [0, 0.95, 1.0], 52), P([2.25, 0.98, 1.02], [0, 0.93, 1.0], 50), u, t, 0.0008);
    default:
      return P([2.5, 1.5, 3], [0, 1, 1], 46);
  }
};
