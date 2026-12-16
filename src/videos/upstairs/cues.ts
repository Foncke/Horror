import timingsJson from '../../../projects/upstairs/timings.json';
import {Cam} from '../../three/Common';
import {Timings, clamp, easeInOut, hash, lerp, makeCues} from '../../lib/timeline';

export const timings = timingsJson as unknown as Timings;
const c = makeCues(timings);
export const L = (i: number) => c.line(i).start;
export const LE = (i: number) => c.line(i).end;
export const W = (i: number, p: string, n = 0) => c.word(i, p, n).start;

export type V3 = [number, number, number];
export const add = (...vs: V3[]): V3 => vs.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0]);
export const lerp3 = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];

// ============================================================== story beats (all from the voiceover)
const STEP = 0.85;
export const cue = {
  // the footsteps above: slow and heavy, one every STEP s, from "footsteps" until the TV goes off
  steps: Array.from({length: 40}, (_, k) => W(4, 'footsteps') + 0.35 + k * STEP).filter((s) => s < L(10) + 0.4),
  tvOff: W(10, 'television') + 0.1,
  creak: L(12) + 0.15,
  knocks: [0, 1, 2].map((k) => LE(13) + 0.55 + k * 1.05), // three slow knocks, in the silence after the line
  ring: L(22) - 1.1, // the first ring lands before "His phone started ringing"
  answer: W(24, 'answered') - 0.05,
  // the knocking goes on under her warning, then stops
  knocks2: [L(26) + 0.6, L(26) + 2.1, LE(26) + 0.6],
  shadow: L(29) + 0.2, // a shadow passes the gap under the door
  handle: L(33) + 0.2, // the handle starts to turn
  reveal: L(36) + 0.15, // what stands behind him steps into the light
  black: LE(36) + 0.06, // cut to black on "YOU?"
  knock: LE(36) + 1.5, // one quiet knock on the black
  end: LE(36) + 3.4,
};
/** How far each footstep has pushed the ceiling (0 = still): a sharp push that settles. */
export const stepAt = (t: number) => cue.steps.reduce((a, s) => (t >= s && t < s + 0.8 ? Math.max(a, Math.exp(-(t - s) * 5)) : a), 0);

// ============================================================== the world
// A one-storey house. The living room: x -3.5..3, z 0..5 (the front wall and the street at +z). The hallway runs north
// from the living room, x -0.6..0.6, z 0..-5.6, to the bedroom door at its end; the bathroom door is on its east wall.
export const H = 2.5;
export const LIV = {x0: -3.5, x1: 3.0, z0: 0, z1: 5.0};
export const HALL = {x0: -0.6, x1: 0.6, z0: -5.6, z1: 0};
export const BED_DOOR: V3 = [0, 0, HALL.z0];
export const BATH_DOOR = {x: HALL.x1, z: -2.2};
export const COUCH: V3 = [1.9, 0, 2.6];
export const DANIEL_SIT: V3 = [1.72, 0, 2.6]; // on the couch, facing the TV on the west wall
export const TV: V3 = [-3.38, 1.05, 2.6];
export const PHOTO: V3 = [-2.0, 1.05, 0.22]; // his mother's photo on the sideboard against the north wall
export const D_MOUTH: V3 = [0.05, 0, 0.9]; // standing at the mouth of the hallway
export const D_HALL: V3 = [0.0, 0, -3.3]; // standing in the hallway, facing the bedroom door
export const MUM_OUT: V3 = [-1.5, 0, 9.6]; // on the front lawn, in the dark, facing the house
export const THING: V3 = [0.02, 0, -0.35]; // what stands behind him at the end: at the mouth of the hallway

// ============================================================== shots
export type SetName = 'world' | 'phone' | 'black';
export type ShotId =
  | 'house' | 'ceiling' | 'look' | 'couch' | 'hall' | 'tv' | 'steps' | 'slow' | 'heavy' | 'track' | 'outside' | 'roof' | 'off'
  | 'silence' | 'creak' | 'knocks' | 'frozen' | 'voice' | 'photo' | 'dead' | 'whisper' | 'mum' | 'answer' | 'yes' | 'ring'
  | 'answered' | 'terrified' | 'warning' | 'stopped' | 'behindDoor' | 'who' | 'connected' | 'face' | 'lawn' | 'handle' | 'last'
  | 'ifout' | 'behind' | 'black';
export type Shot = {id: ShotId; set: SetName; start: number; end: number};
const S = (i: number) => L(i) - 0.15;
const order: [ShotId, SetName, number][] = [
  ['house', 'world', 0], // the house at night, alone at the end of its street (title)
  ['ceiling', 'world', W(0, 'walking') - 0.1], // the ceiling of the living room
  ['look', 'world', S(1)], // Daniel's eyes go up
  ['couch', 'world', S(2)], // Daniel on the couch, TV light
  ['hall', 'world', S(3)], // the dark hallway, the bedroom door at its end
  ['tv', 'world', S(4)], // watching television
  ['steps', 'world', W(4, 'footsteps') - 0.1], // the light shade sways
  ['slow', 'world', S(5)], // dust shaken out of the ceiling
  ['heavy', 'world', S(6)], // his face, looking up
  ['track', 'world', S(7)], // along the ceiling, following the steps towards the hallway
  ['outside', 'world', S(8)], // the house from the street: one storey
  ['roof', 'world', S(9)], // from above: just a roof
  ['off', 'world', S(10)], // the TV goes off
  ['silence', 'world', S(11)], // Daniel in the dark (in the far corner of the frame, a pale shape: for rewatches)
  ['creak', 'world', S(12)], // into the hallway
  ['knocks', 'world', S(13)], // the bedroom door shakes: three slow knocks
  ['frozen', 'world', S(14)], // Daniel at the mouth of the hallway
  ['voice', 'world', S(15)], // the door: "Daniel? It's me. Open up."
  ['photo', 'world', S(16)], // her photo on the sideboard
  ['dead', 'world', S(17)], // the black ribbon, the memorial card
  ['whisper', 'world', S(18)], // Daniel, close
  ['mum', 'world', S(19)], // "...Mum?"
  ['answer', 'world', S(20)], // the door
  ['yes', 'world', S(21)], // the gap under the door: "Yes, Daniel."
  ['ring', 'phone', cue.ring - 0.1], // the phone lights up: MUM
  ['answered', 'world', S(24)], // he lifts it to his ear
  ['terrified', 'world', S(25)],
  ['warning', 'phone', S(26)], // the call: "DON'T OPEN THAT DOOR"
  ['stopped', 'world', S(27)], // the door, still
  ['behindDoor', 'world', S(28)],
  ['who', 'world', S(29)], // the gap under the door: a shadow passes
  ['connected', 'phone', S(30)], // the call is still connected
  ['face', 'world', S(31)], // his face in the phone light
  ['lawn', 'world', S(32)], // outside: she stands on the lawn, phone to her ear
  ['handle', 'world', S(33)], // the handle turns
  ['last', 'world', S(34)],
  ['ifout', 'world', S(35)], // from the door: Daniel, and the dark hallway behind him
  ['behind', 'world', cue.reveal - 0.05], // something steps into the light behind him
  ['black', 'black', cue.black],
];
export const shots: Shot[] = order.map(([id, set, start], i) => ({id, set, start: Math.max(0, start), end: i + 1 < order.length ? order[i + 1][2] : cue.end}));
export const shotAt = (t: number) => shots.find((s) => t >= s.start && t < s.end) ?? shots[shots.length - 1];
export const shotOf = (id: ShotId) => shots.find((s) => s.id === id)!;

// ============================================================== cameras
const P = (pos: V3, target: V3, fov = 40): Cam => ({pos, target, fov});
const sway = (t: number, amp: number): V3 => [
  (Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3 + 1) * 0.25) * amp,
  (Math.sin(t * 1.1 + 2) * 0.6 + Math.sin(t * 2.9) * 0.2) * amp,
  Math.sin(t * 0.7 + 4) * 0.4 * amp,
];
const jolt = (t: number, hits: number[], amp: number): V3 => {
  let x = 0;
  let y = 0;
  for (const k of hits) {
    const d = t - k;
    if (d >= 0 && d < 0.4) {
      const e = Math.exp(-d * 12) * amp;
      x += (hash(Math.floor(d * 30) + k) - 0.5) * e;
      y += (hash(Math.floor(d * 30) * 1.7 + k) - 0.5) * e;
    }
  }
  return [x, y, 0];
};
const push = (a: Cam, b: Cam, u: number, t: number, amp = 0.005, ease = easeInOut): Cam => {
  const e = ease(u);
  const h = sway(t, amp);
  return {pos: add(lerp3(a.pos, b.pos, e), h), target: add(lerp3(a.target, b.target, e), [h[0] * 0.4, h[1] * 0.4, 0]), fov: lerp(a.fov ?? 40, b.fov ?? 40, e), roll: Math.sin(t * 0.6) * amp * 0.25};
};
const lin = (u: number) => u;
const head = (p: V3, y = 1.45): V3 => [p[0], y, p[2]];

export const cameraAt = (t: number): Cam => {
  const s = shotAt(t);
  const u = clamp((t - s.start) / (s.end - s.start));
  const k = jolt(t, [...cue.knocks, ...cue.knocks2], 0.035);
  switch (s.id) {
    case 'house':
      return push(P([1.2, 1.5, 21], [-0.6, 1.9, 5], 42), P([0.7, 1.45, 15.5], [-0.6, 1.8, 5], 40), u, t, 0.006, lin);
    case 'ceiling':
      return push(P([0.0, 1.2, 4.1], [-0.7, 2.45, 2.5], 52), P([-0.05, 1.25, 3.9], [-0.7, 2.45, 2.3], 50), u, t, 0.003);
    case 'look':
    case 'heavy':
      return push(P([-0.4, 1.3, 2.75], head(DANIEL_SIT, 1.25), 42), P([-0.3, 1.3, 2.73], head(DANIEL_SIT, 1.27), 38), u, t, 0.003);
    case 'couch':
      return push(P([-1.6, 1.55, 4.4], [1.5, 0.85, 2.3], 46), P([-1.35, 1.5, 4.2], [1.5, 0.85, 2.3], 44), u, t, 0.004);
    case 'hall':
      return push(P([0.1, 1.45, 3.2], [0, 1.1, -5.6], 40), P([0.08, 1.42, 2.2], [0, 1.1, -5.6], 36), u, t, 0.004, lin);
    case 'tv':
      return push(P([0.2, 1.25, 1.2], [1.7, 0.95, 2.6], 44), P([0.3, 1.22, 1.35], [1.7, 0.95, 2.6], 40), u, t, 0.004);
    case 'steps':
      return push(P([0.25, 1.1, 3.95], [-0.7, 2.15, 2.7], 44), P([0.2, 1.12, 3.85], [-0.7, 2.2, 2.7], 42), u, t, 0.002);
    case 'slow':
      return push(P([-1.7, 1.2, 3.7], [-0.7, 2.2, 2.7], 46), P([-1.65, 1.22, 3.6], [-0.7, 2.25, 2.7], 42), u, t, 0.002);
    case 'track':
      return push(P([-0.7, 1.3, 2.2], head(DANIEL_SIT, 1.15), 46), P([-0.55, 1.3, 2.1], head(DANIEL_SIT, 1.17), 42), u, t, 0.003);
    case 'outside':
      return push(P([4.6, 1.6, 19], [0, 1.6, 5], 46), P([4.0, 1.6, 17.6], [0, 1.6, 5], 44), u, t, 0.005, lin);
    case 'roof':
      return push(P([2.8, 0.55, 12.5], [-0.3, 3.4, 4.0], 50), P([2.5, 0.6, 11.8], [-0.3, 3.5, 4.0], 48), u, t, 0.004, lin);
    case 'off':
      return push(P([-0.4, 1.15, 3.6], [-3.4, 1.05, 2.6], 40), P([-0.6, 1.12, 3.5], [-3.4, 1.05, 2.6], 38), u, t, 0.003);
    case 'silence':
      return push(P([-2.95, 1.45, 4.6], [0.9, 1.0, 1.4], 62), P([-2.8, 1.43, 4.5], [0.9, 1.0, 1.4], 60), u, t, 0.003, lin);
    case 'creak':
      return push(P([0.1, 1.5, 2.6], [0, 1.15, -5.6], 40), P([0.05, 1.48, 1.1], [0, 1.15, -5.6], 38), u, t, 0.004, lin);
    case 'knocks': {
      const p = push(P([0.05, 1.35, -1.6], [0, 1.1, -5.6], 40), P([0.04, 1.33, -2.2], [0, 1.1, -5.6], 38), u, t, 0.003);
      return {...p, pos: add(p.pos, k)};
    }
    case 'frozen':
      return push(P([0.15, 1.45, -1.6], head(D_MOUTH), 40), P([0.12, 1.45, -1.4], head(D_MOUTH), 36), u, t, 0.003);
    case 'voice':
    case 'answer':
    case 'stopped':
      return push(P([0.12, 1.4, -2.4], [0, 1.1, -5.6], 44), P([0.1, 1.36, -3.0], [0, 1.1, -5.6], 40), u, t, 0.003, lin);
    case 'photo':
      return push(P([-1.7, 1.3, 1.4], add(PHOTO, [0, 0.05, 0]), 36), P([-1.8, 1.25, 1.1], add(PHOTO, [0, 0.03, 0]), 30), u, t, 0.003);
    case 'dead':
      return push(P([-1.45, 1.2, 1.0], [-1.72, 0.84, 0.3], 30), P([-1.5, 1.15, 0.85], [-1.72, 0.84, 0.3], 26), u, t, 0.002, lin);
    case 'whisper':
    case 'mum':
      return push(P([0.12, 1.45, -1.0], head(D_MOUTH), 30), P([0.1, 1.45, -0.85], head(D_MOUTH), 26), u, t, 0.003);
    case 'yes':
    case 'who':
      return push(P([0.25, 0.22, -4.4], [0, 0.05, HALL.z0], 40), P([0.2, 0.2, -4.65], [0, 0.04, HALL.z0], 36), u, t, 0.002);
    case 'answered':
    case 'terrified':
      return push(P([-0.35, 1.3, -5.15], head(D_HALL, 1.3), 44), P([-0.32, 1.32, -5.05], head(D_HALL, 1.35), 40), u, t, 0.003);
    case 'behindDoor':
      return push(P([0.15, 1.25, -3.4], [0, 0.85, -5.6], 44), P([0.12, 1.2, -3.9], [0, 0.8, -5.6], 42), u, t, 0.002, lin);
    case 'face':
    case 'last':
      return push(P([0.35, 1.5, -5.0], head(D_HALL, 1.48), 34), P([0.3, 1.5, -4.9], head(D_HALL, 1.48), 30), u, t, 0.003);
    case 'lawn':
      return push(P([0.6, 1.35, 14.6], [-1.4, 1.5, 7.5], 42), P([0.3, 1.35, 13.3], [-1.4, 1.5, 7.5], 40), u, t, 0.004, lin);
    case 'handle':
      return push(P([0.05, 1.12, -4.85], [-0.33, 0.98, HALL.z0], 38), P([0.0, 1.1, -5.0], [-0.33, 0.98, HALL.z0], 30), u, t, 0.002, lin);
    case 'ifout':
    case 'behind':
      return push(P([-0.38, 1.5, -5.25], [0.2, 1.42, -1.0], 42), P([-0.36, 1.5, -5.2], [0.2, 1.42, -1.0], 40), u, t, 0.002, lin);
    default:
      return P([0, 1.5, 3], [0, 1.5, 0], 40);
  }
};
