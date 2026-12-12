import timingsJson from '../../../projects/lasthouse/timings.json';
import {Cam} from '../../three/Common';
import {Timings, clamp, easeInOut, lerp, makeCues} from '../../lib/timeline';

export const timings = timingsJson as unknown as Timings;
const c = makeCues(timings);
export const L = (i: number) => c.line(i).start;
export const LE = (i: number) => c.line(i).end;
const W = (i: number, p: string, n = 0) => c.word(i, p, n).start;

// ============================================================== story beats
export const cue = {
  open: W(5, 'opened') - 0.2, // he draws the curtain back
  lift: L(6) + 0.2, // the double's face lifts into the light
  shut: L(14) + 0.1, // he pulls the curtains shut
  buzz: L(15) + 0.25, // the phone vibrates
  text1: L(17) - 0.2, // "Why won't you let me in?"
  snap: L(25) + 0.05, // the selfie is taken
  turn: L(34), // the reflection's eyes start to slide
  doorLook: L(36), // its head turns to the bedroom door
  back: L(38) - 0.1, // its eyes come back to him
  run: L(40),
  text2: L(44) - 0.25, // "Thank you for letting me wear your face."
  bedOpen: W(45, 'open') - 0.3, // the bedroom door swings open
  black: LE(47) + 0.3, // cut to black: a full second of silence, then the whisper
  end: LE(48) + 2.6,
};

// ============================================================== shots
export type SetName = 'world' | 'phone' | 'black';
export type ShotId =
  | 'zoom' | 'curtain' | 'knocks' | 'moves' | 'stares' | 'open' | 'myself' | 'dream' | 'street' | 'woods' | 'clothes' | 'haircut' | 'face'
  | 'expression' | 'shut' | 'vibrate' | 'message' | 'again' | 'gone' | 'prints' | 'bedroom' | 'alone' | 'call' | 'selfie' | 'sent'
  | 'callback' | 'dont' | 'froze' | 'quietly' | 'photo' | 'mirror' | 'nobody' | 'reflection' | 'notme' | 'door' | 'realdoor' | 'scream'
  | 'shout' | 'ended' | 'run' | 'final' | 'opens' | 'inside' | 'voice' | 'black';
export type Shot = {id: ShotId; set: SetName; start: number; end: number};

const order: [ShotId, SetName, number][] = [
  ['zoom', 'world', 0], // from down the street, a slow push towards the figure in his yard (title)
  ['curtain', 'world', L(1) - 0.15], // inside: its shadow on the curtains
  ['knocks', 'world', L(2) - 0.15], // the front door, the porch light: nobody knocks
  ['moves', 'world', L(3) - 0.15], // it stands in the rain, not moving
  ['stares', 'world', L(4) - 0.15], // behind it, looking up at his window
  ['open', 'world', L(5) - 0.15], // he draws the curtain back
  ['myself', 'world', L(6) - 0.15], // through the glass: its face lifts -- his face
  ['dream', 'world', L(7) - 0.15], // him at the window
  ['street', 'world', L(8) - 0.15], // the street from above: his is the last house, against the woods
  ['woods', 'world', L(9) - 0.15], // the woods
  ['clothes', 'world', L(10) - 0.15], // it is wearing his clothes
  ['haircut', 'world', L(11) - 0.15],
  ['face', 'world', L(12) - 0.15],
  ['expression', 'world', L(13) - 0.15], // him, the same stare
  ['shut', 'world', L(14) - 0.15],
  ['vibrate', 'world', L(15) - 0.15], // the phone on the nightstand, 3:34
  ['message', 'phone', L(16) - 0.15], // Unknown: "Why won't you let me in?"
  ['again', 'world', L(18) - 0.15], // through the gap: the yard is empty
  ['gone', 'world', L(19) - 0.15], // outside: footprints in the mud, to the front door
  ['prints', 'world', L(20) - 0.15], // inside: muddy prints appear one by one down the hall
  ['bedroom', 'world', L(21) - 0.15], // ...into his bedroom, right up behind him
  ['alone', 'world', L(22) - 0.15], // he turns: they stop at his heels
  ['call', 'phone', L(23) - 0.15], // calling Mark
  ['selfie', 'phone', L(24) - 0.15], // the front camera: him in the dark room (something behind him)
  ['sent', 'phone', L(25) + 0.4], // the photo sent
  ['callback', 'phone', L(26) - 0.15], // Mark calling
  ['dont', 'world', L(27) - 0.15], // "Don't turn around." -- his face in the phone light
  ['froze', 'world', L(28) - 0.15],
  ['quietly', 'world', L(29) - 0.15],
  ['photo', 'phone', L(30) - 0.15], // the photo: someone standing behind him
  ['mirror', 'world', L(32) - 0.15], // he raises his eyes to the mirror
  ['nobody', 'world', L(33) - 0.15], // nobody behind him
  ['reflection', 'world', L(34) - 0.15], // his reflection...
  ['notme', 'world', L(35) - 0.15], // ...its eyes slide away from him
  ['door', 'world', L(36) - 0.15], // it is staring at the bedroom door
  ['realdoor', 'world', LE(36) - 0.25], // the door, ajar on the dark
  ['scream', 'phone', L(37) - 0.15], // Mark screaming through the phone
  ['shout', 'world', L(38) - 0.15], // the reflection's eyes come back to him
  ['ended', 'phone', L(39) - 0.15], // Call Ended
  ['run', 'world', L(40) - 0.15], // he runs down the hall
  ['final', 'phone', L(41) - 0.15], // a message from his own number
  ['opens', 'world', L(45) - 0.15], // behind him, the bedroom door opens
  ['inside', 'world', L(46) - 0.15], // the dark room
  ['voice', 'world', L(47) - 0.15],
  ['black', 'black', cue.black],
];
export const shots: Shot[] = order.map(([id, set, start], i) => ({id, set, start: Math.max(0, start), end: i + 1 < order.length ? order[i + 1][2] : cue.end}));
export const shotAt = (t: number) => shots.find((s) => t >= s.start && t < s.end) ?? shots[shots.length - 1];
export const shotOf = (id: ShotId) => shots.find((s) => s.id === id)!;
/** Shots whose phone screen shows the 3D view (the selfie camera, the photo, the photo in the thread). */
export const CANVAS_IN_PHONE: ShotId[] = ['selfie', 'photo', 'sent'];
/** Lines whose words are on the phone screen (no captions over them). */
export const PHONE_LINES = [17, 44];

// ============================================================== the house and the yard
// The house faces the street (+z); its front wall is at z = 0. Bedroom x -6..-1.6, z -4.2..0 (window in the front wall
// at x -3.8, door in its east wall at z -2.6); hallway x -1.6..0, z -5..0 (front door at x -0.8).
export type V3 = [number, number, number];
export const H = 2.6;
export const WIN = {x: -3.8, w: 1.4, y0: 0.9, y1: 2.2};
export const FRONT = {x: -0.8, w: 0.9};
export const BEDDOOR = {x: -1.6, z: -2.6, w: 0.86};
export const MIRROR = {x: -3.4, y: 0.99, z: -4.14, w: 0.62, h: 1.62}; // y = its centre
export const DOUBLE_OUT: V3 = [-3.8, 0, 4.2]; // where it stands in the yard
export const AT_WINDOW: V3 = [-3.8, 0, -0.62]; // him at the window
export const AT_MIRROR: V3 = [-3.4, 0, -2.7]; // him facing the mirror
export const DOUBLE_IN: V3 = [-2.6, 0, -1.1]; // behind him in the selfie (only the photo sees it)
export const LAMP: V3 = [-6.6, 0, 9.7]; // the street lamp
/** The selfie camera: his phone held out at arm's length, looking back at him. */
export const SELFIE_CAM: Cam = {pos: [-3.33, 1.6, -3.32], target: [-3.38, 1.38, -2.4], fov: 72, near: 0.02, far: 60};

/** The muddy footprints: from the yard, through the front door, down the hall, into his room, up behind him. */
const ROUTE: V3[] = [[-3.6, 0, 3.8], [-2.2, 0, 2.6], [-1.0, 0, 1.4], [-0.82, 0, 0.3], [-0.8, 0, -0.5], [-0.82, 0, -2.4], [-1.25, 0, -2.62], [-2.1, 0, -2.4], [-3.0, 0, -1.6], [-3.62, 0, -1.08]];
export type Print = {x: number; z: number; yaw: number; left: boolean; d: number};
export const PRINTS: Print[] = (() => {
  const out: Print[] = [];
  let carry = 0;
  let total = 0;
  let k = 0;
  for (let i = 0; i < ROUTE.length - 1; i++) {
    const a = ROUTE[i];
    const b = ROUTE[i + 1];
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const len = Math.hypot(dx, dz);
    const yaw = Math.atan2(dx, dz);
    for (let s = carry; s < len; s += 0.36) {
      const u = s / len;
      const left = k % 2 === 0;
      const side = left ? -0.09 : 0.09;
      out.push({x: lerp(a[0], b[0], u) + Math.cos(yaw) * side, z: lerp(a[2], b[2], u) - Math.sin(yaw) * side, yaw, left, d: total + s});
      k++;
      carry = s + 0.36 - len;
    }
    total += len;
  }
  return out;
})();
export const PRINTS_INSIDE = PRINTS.findIndex((p) => p.z < 0.05);
/** How many prints have appeared by time t (inside the house they appear one by one; outside they are already there). */
export const printsShown = (t: number) => {
  if (t < shotOf('gone').start) return 0;
  if (t < shotOf('prints').start + 0.4) return PRINTS_INSIDE;
  const inside = PRINTS.length - PRINTS_INSIDE;
  const a = shotOf('prints').start + 0.4;
  const b = shotOf('alone').start + 0.35;
  return PRINTS_INSIDE + Math.min(inside, Math.floor(((t - a) / (b - a)) * inside) + 1);
};
/** When print i appeared (for its fade-in and its footstep sound). */
export const printTime = (i: number) => {
  const inside = PRINTS.length - PRINTS_INSIDE;
  const a = shotOf('prints').start + 0.4;
  const b = shotOf('alone').start + 0.35;
  return i < PRINTS_INSIDE ? 0 : a + ((i - PRINTS_INSIDE) / inside) * (b - a);
};

/** The curtains: 1 = closed, 0 = drawn back. */
export const curtainAt = (t: number) => {
  if (t < cue.open) return 1;
  if (t < cue.shut) return 1 - easeInOut(clamp((t - cue.open) / 0.9)) * 0.85;
  if (t < shotOf('again').start) return 0.15 + 0.85 * easeInOut(clamp((t - cue.shut) / 0.8));
  if (t < shotOf('prints').start) return 0.82; // a gap to look through
  return 1;
};
/** The reflection: how far its eyes have slid (0..3) and its head turned to the door (0..1). */
export const reflectionAt = (t: number) => {
  const eyes = t < cue.turn + 0.6 ? 0 : t < cue.back ? Math.min(3, Math.floor((t - cue.turn - 0.6) * 2.2) + 1) : 0;
  const head = t < cue.back ? easeInOut(clamp((t - cue.doorLook - 0.2) / 1.6)) : 1 - easeInOut(clamp((t - cue.back) / 0.35));
  return {eyes, head};
};
export const bedDoorOpen = (t: number) => (t < cue.bedOpen ? 0.32 : 0.32 + 0.95 * easeInOut(clamp((t - cue.bedOpen) / 2.6)));

// ============================================================== cameras
const lerp3 = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const add = (...vs: V3[]): V3 => vs.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0]);
const drift = (t: number, amp: number): V3 => [Math.sin(t * 0.7) * amp, Math.sin(t * 0.9 + 1) * amp * 0.7, Math.sin(t * 0.5 + 2) * amp * 0.5];
const push = (from: Cam, to: Cam, u: number, t: number, amp = 0.0015): Cam => {
  const e = easeInOut(u * 0.9 + 0.05);
  const d = drift(t, amp);
  return {pos: add(lerp3(from.pos, to.pos, e), d), target: add(lerp3(from.target, to.target, e), [d[0] * 0.4, d[1] * 0.4, 0]), fov: lerp(from.fov ?? 40, to.fov ?? 40, e), near: 0.02, far: 160};
};
const P = (pos: V3, target: V3, fov: number): Cam => ({pos, target, fov});
const DH: V3 = add(DOUBLE_OUT, [0, 1.48, 0]); // its head
const MH: V3 = add(AT_MIRROR, [0, 1.48, 0]); // his head at the mirror
const RH: V3 = [MH[0], MH[1], 2 * MIRROR.z - MH[2]]; // his reflection's head, behind the glass
const hand = (t: number, amp: number): V3 => [Math.sin(t * 1.3) * amp + Math.sin(t * 3.7 + 1) * amp * 0.4, Math.sin(t * 1.1 + 2) * amp * 0.8, 0];

export const cameraAt = (t: number): Cam => {
  const s = shotAt(t);
  const u = clamp((t - s.start) / (s.end - s.start));
  switch (s.id) {
    case 'zoom':
      return push(P([10, 1.7, 15.5], add(DH, [0, -0.25, 0]), 30), P([1.2, 1.6, 10.8], add(DH, [0, -0.1, 0]), 22), u, t, 0.002);
    case 'curtain':
      return push(P([-3.8, 1.45, -2.9], [WIN.x, 1.45, 0], 46), P([-3.8, 1.45, -2.2], [WIN.x, 1.45, 0], 42), u, t);
    case 'knocks':
      return push(P([0.8, 1.35, 3.2], [FRONT.x, 1.1, 0], 40), P([0.55, 1.33, 2.8], [FRONT.x, 1.1, 0], 38), u, t);
    case 'moves':
      return push(P([-1.2, 1.25, 6.6], add(DH, [0, -0.55, 0]), 40), P([-1.4, 1.25, 6.4], add(DH, [0, -0.55, 0]), 38), u, t);
    case 'stares':
      return push(P([-3.0, 0.55, 7.6], [WIN.x, 1.75, 0], 44), P([-3.05, 0.6, 7.2], [WIN.x, 1.75, 0], 42), u, t);
    case 'open':
      return push(P([-2.55, 1.55, -1.75], [-3.95, 1.35, 0.3], 48), P([-2.65, 1.55, -1.6], [-3.95, 1.35, 0.3], 46), u, t);
    case 'myself':
      return push(P([-3.8, 1.55, -0.32], add(DH, [0, -0.15, 0]), 26), P([-3.8, 1.55, -0.2], DH, 13), u, t, 0.0006);
    case 'dream':
      return push(P([-3.0, 1.7, -1.9], [-3.9, 1.1, 3.6], 42), P([-3.05, 1.68, -1.75], [-3.9, 1.1, 3.6], 40), u, t);
    case 'street':
      return push(P([18, 11, 20], [-2, 0, 0], 44), P([15, 9.5, 17], [-3, 0, 0], 42), u, t, 0.002);
    case 'woods':
      return push(P([-4.5, 1.4, 12.9], [-15, 2.2, 12.2], 44), P([-6.0, 1.4, 12.8], [-15, 2.2, 12.2], 42), u, t, 0.002);
    case 'clothes':
      return push(P([-3.8, 1.6, -0.3], add(DOUBLE_OUT, [0, 0.85, 0]), 26), P([-3.8, 1.6, -0.25], add(DOUBLE_OUT, [0, 0.9, 0]), 24), u, t, 0.0006);
    case 'haircut':
      return push(P([-2.85, 1.72, 3.3], DH, 34), P([-2.92, 1.7, 3.4], DH, 32), u, t, 0.0008);
    case 'face':
      return push(P([-3.75, 1.42, 2.75], DH, 34), P([-3.76, 1.43, 2.95], DH, 31), u, t, 0.0008);
    case 'expression':
      return push(P([-3.8, 1.45, 0.95], add(AT_WINDOW, [0, 1.48, 0]), 34), P([-3.8, 1.46, 0.75], add(AT_WINDOW, [0, 1.48, 0]), 31), u, t, 0.0008);
    case 'shut':
      return push(P([-2.5, 1.6, -1.45], [WIN.x - 0.25, 1.4, 0], 48), P([-2.6, 1.58, -1.35], [WIN.x - 0.25, 1.4, 0], 46), u, t);
    case 'vibrate':
      return push(P([-5.05, 1.0, -1.35], [-5.62, 0.56, -1.82], 36), P([-5.15, 0.95, -1.42], [-5.62, 0.56, -1.82], 33), u, t, 0.0008);
    case 'again':
      return push(P([-3.72, 1.55, -0.32], add(DOUBLE_OUT, [0, 0.8, 0]), 34), P([-3.72, 1.55, -0.26], add(DOUBLE_OUT, [0, 0.8, 0]), 30), u, t, 0.0008);
    case 'gone':
      return push(P([-1.6, 1.9, 7.6], [-1.2, 0.2, 1.0], 42), P([-1.5, 1.8, 7.0], [-1.1, 0.2, 1.0], 40), u, t);
    case 'prints':
      return push(P([-0.72, 0.72, -4.4], [-0.86, 0.05, -0.4], 52), P([-0.72, 0.68, -4.15], [-0.86, 0.05, -0.6], 50), u, t);
    case 'bedroom':
      return push(P([-3.3, 0.75, -0.55], [-1.75, 0.05, -2.45], 54), P([-3.32, 0.72, -0.6], [-1.85, 0.05, -2.4], 52), u, t);
    case 'alone':
      return push(P([-3.75, 0.85, -2.35], [-3.8, 1.15, -0.62], 48), P([-3.75, 0.9, -2.2], [-3.8, 1.2, -0.62], 46), u, t);
    case 'selfie':
    case 'sent':
    case 'photo': {
      if (s.id === 'photo') {
        // the photo: a slow zoom from his face to what stands behind him
        const k = easeInOut(clamp((t - shotOf('photo').start - 0.6) / 4.0));
        return {...SELFIE_CAM, target: lerp3(SELFIE_CAM.target, add(DOUBLE_IN, [0, 1.45, 0]), k), fov: lerp(72, 24, k)};
      }
      return SELFIE_CAM;
    }
    case 'dont':
      return push(P(add(MH, [0.06, -0.02, -1.25]), MH, 34), P(add(MH, [0.05, -0.02, -1.12]), MH, 32), u, t, 0.001);
    case 'froze':
      return push(P([-2.75, 1.6, -3.85], add(AT_MIRROR, [0, 1.15, 0]), 50), P([-2.8, 1.6, -3.75], add(AT_MIRROR, [0, 1.15, 0]), 48), u, t, 0.001);
    case 'quietly':
      return push(P(add(MH, [1.25, 0.05, -1.05]), add(MH, [0, -0.12, 0]), 40), P(add(MH, [1.18, 0.05, -1.0]), add(MH, [0, -0.12, 0]), 38), u, t, 0.001);
    case 'mirror':
      return push(P([-2.95, 1.66, -1.9], [MIRROR.x, 1.3, MIRROR.z], 44), P([-3.0, 1.64, -2.0], [MIRROR.x, 1.32, MIRROR.z], 42), u, t);
    case 'nobody':
      return push(P([-2.85, 1.58, -1.95], [MIRROR.x - 0.05, 1.1, MIRROR.z], 42), P([-2.9, 1.57, -2.05], [MIRROR.x - 0.05, 1.12, MIRROR.z], 40), u, t);
    case 'reflection':
      return push(P([-3.0, 1.56, -2.3], add(RH, [0, -0.08, 0]), 30), P([-3.01, 1.56, -2.35], add(RH, [0, -0.08, 0]), 26), u, t, 0.0006);
    case 'notme':
      return push(P([-3.01, 1.56, -2.35], add(RH, [0, -0.04, 0]), 24), P([-3.02, 1.56, -2.38], add(RH, [0, -0.04, 0]), 19), u, t, 0.0004);
    case 'door':
      return push(P([-2.98, 1.57, -2.25], add(RH, [0.05, -0.2, 0]), 32), P([-3.0, 1.57, -2.3], add(RH, [0.05, -0.2, 0]), 29), u, t, 0.0006);
    case 'realdoor':
      return push(P([-3.2, 1.45, -1.85], [BEDDOOR.x, 1.1, BEDDOOR.z + 0.32], 42), P([-3.0, 1.43, -1.95], [BEDDOOR.x, 1.1, BEDDOOR.z + 0.32], 38), u, t, 0.001);
    case 'shout':
      return push(P([-3.01, 1.56, -2.35], add(RH, [0, -0.04, 0]), 22), P([-3.02, 1.56, -2.38], add(RH, [0, -0.04, 0]), 17), u, t, 0.0004);
    case 'run': {
      const h = hand(t, 0.012);
      return push(P(add([-0.8, 1.55, -4.6], h), [-0.82, 1.25, 0], 52), P(add([-0.8, 1.55, -3.6], h), [-0.82, 1.25, 0], 50), u, t);
    }
    case 'opens':
      return push(P([-0.15, 1.5, -1.05], [BEDDOOR.x, 1.0, BEDDOOR.z], 42), P([-0.18, 1.5, -1.2], [BEDDOOR.x, 1.0, BEDDOOR.z], 40), u, t, 0.001);
    case 'inside':
      return push(P([-0.55, 1.5, -1.6], [-2.4, 1.2, -2.6], 44), P([-0.7, 1.48, -1.95], [-2.4, 1.2, -2.6], 42), u, t, 0.001);
    case 'voice':
      return push(P([-0.7, 1.48, -1.95], [-2.4, 1.2, -2.6], 42), P([-0.92, 1.46, -2.3], [-2.6, 1.15, -2.6], 38), u, t, 0.001);
    default:
      return P([-3, 1.5, -2], [-3.8, 1.2, 0], 46);
  }
};
