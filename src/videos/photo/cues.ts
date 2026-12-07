import timingsJson from '../../../projects/photo/timings.json';
import {Cam} from '../../three/Common';
import {Timings, clamp, easeInOut, hash, lerp, makeCues} from '../../lib/timeline';

export const timings = timingsJson as unknown as Timings;
const c = makeCues(timings);
const L = (i: number) => c.line(i).start;
const LE = (i: number) => c.line(i).end;
const W = (i: number, p: string, n = 0) => c.word(i, p, n).start;

/** Story beats, from the narration. */
export const cue = {
  flash: W(0, 'together') - 0.05, // the timer goes off: the flash
  five: W(1, 'five'),
  behind: L(2),
  zoomed: W(5, 'zoomed'),
  dress: L(6),
  hidden: L(7),
  shoulder: W(8, 'shoulder'),
  deleted: W(10, 'deleted'),
  received: W(11, 'received'),
  closer: W(14, 'closer'),
  visible: W(15, 'visible'),
  smiling: W(16, 'smiling'),
  called: L(17),
  nobody: L(18),
  arrived: W(19, 'arrived'),
  dropped: W(21, 'dropped'),
  notif: W(24, 'notification'),
  above: W(27, 'above'),
  ran: L(28),
  time: W(30, 'time'),
  t316: W(31, '3'),
  clock: L(32),
  morning: L(33),
  four: L(35),
  gone: L(36),
  woman: L(37),
  place: W(38, 'place'),
  cut: LE(38) + 2.0, // hold the final photograph two seconds, then cut to black
  end: LE(38) + 2.0 + 3.8,
};

export type SetName = 'house' | 'bedroom' | 'black';
/** Which photograph the 3D canvas shows (inside the phone), or a live shot. */
export type Photo = 'P1' | 'P2' | 'P3' | 'P4' | 'P5';
export type ShotId =
  | 'house' | 'p1' | 'puzzled' | 'laugh' | 'zoom' | 'sarah' | 'delete' | 'night' | 'msg1' | 'p2' | 'call' | 'msg2' | 'p3' | 'drop'
  | 'look' | 'empty' | 'floorphone' | 'p4' | 'ceiling' | 'run' | 'info' | 'clock' | 'morning' | 'final' | 'black';
export type Shot = {id: ShotId; set: SetName; photo?: Photo; start: number; end: number};

const order: [ShotId, SetName, number, Photo?][] = [
  ['house', 'house', 0], // the abandoned house at dusk; the four friends pose, the phone on a fence post; the flash
  ['p1', 'house', L(1) - 0.15, 'P1'], // "there were five people" -- counted; then the one behind them
  ['puzzled', 'house', L(3) - 0.15], // nobody remembered seeing her
  ['laugh', 'house', L(4) - 0.15], // they laughed
  ['zoom', 'house', L(5) - 0.15, 'P1'], // they zoomed in: the dress, the hidden face, the hand on her shoulder
  ['sarah', 'house', L(9) - 0.15], // "A girl named Sarah."
  ['delete', 'house', L(10) - 0.15, 'P1'], // she deletes it
  ['night', 'bedroom', L(11) - 0.15], // that night, in bed: the phone lights up
  ['msg1', 'house', L(12) - 0.15, 'P2'], // a message from an unknown number: the same photograph
  ['p2', 'house', L(13) - 0.15, 'P2'], // closer; her face; smiling (a slow zoom into her face)
  ['call', 'bedroom', L(17) - 0.15], // she calls her friends; nobody answers
  ['msg2', 'bedroom', L(19) - 0.15, 'P3'], // another photograph arrives
  ['p3', 'bedroom', L(20) - 0.1, 'P3'], // the woman inside her bedroom
  ['drop', 'bedroom', L(21) - 0.15], // she drops her phone
  ['look', 'bedroom', L(22) - 0.15], // she looks around
  ['empty', 'bedroom', L(23) - 0.15], // the room is empty
  ['floorphone', 'bedroom', L(24) - 0.15], // the phone on the floor lights up
  ['p4', 'bedroom', L(25) - 0.15, 'P4'], // a new photograph: her asleep, from directly above
  ['ceiling', 'bedroom', L(27) - 0.15], // she looks up at the ceiling
  ['run', 'bedroom', L(28) - 0.1], // she runs out of the bedroom
  ['info', 'bedroom', L(29) - 0.15, 'P4'], // the photo's details: 3:16 AM
  ['clock', 'bedroom', L(32) - 0.15], // her clock: 3:12
  ['morning', 'house', L(33) - 0.15, 'P5'], // the next morning: the friends' phones
  ['final', 'house', L(34) - 0.15, 'P5'], // the photograph from the abandoned house: four people
  ['black', 'black', cue.cut],
];
export const shots: Shot[] = order.map(([id, set, start, photo], i) => ({id, set, photo, start: Math.max(0, start), end: i + 1 < order.length ? order[i + 1][2] : cue.end}));
export const shotAt = (t: number) => shots.find((s) => t >= s.start && t < s.end) ?? shots[shots.length - 1];
export const shotOf = (id: ShotId) => shots.find((s) => s.id === id)!;
/** Shots that show her phone's screen (HTML), with the 3D canvas only inside the photograph on it. */
export const PHONE: ShotId[] = ['p1', 'zoom', 'delete', 'msg1', 'p2', 'call', 'msg2', 'p3', 'p4', 'info', 'morning', 'final'];
export const isPhone = (s: ShotId) => PHONE.includes(s);

// --- the house: the friends stand on the path, facing the phone on the fence post -----------------------------------
type V3 = [number, number, number];
export type Friend = {name: string; outfit: 'hiker' | 'tenant' | 'brother' | 'jack'; x: number};
export const FRIENDS: Friend[] = [
  {name: 'Mia', outfit: 'hiker', x: -0.95},
  {name: 'Sarah', outfit: 'tenant', x: -0.32},
  {name: 'Leo', outfit: 'brother', x: 0.32},
  {name: 'Jake', outfit: 'jack', x: 0.95},
];
export const SARAH_X = -0.32;
/** The phone on the fence post, on a timer (the camera that takes the photographs at the house). */
export const POST: V3 = [0.15, 0, 3.55];
// the photo shows the middle 3:4 of the canvas, so the vertical fov is wide to give a normal phone-camera view
export const PHOTO_CAM: Cam = {pos: [0.15, 1.42, 3.5], target: [-0.05, 1.3, 0], fov: 82, near: 0.05, far: 120};
/** Where the woman stands in each photograph at the house. */
export const WOMAN_P1: V3 = [-0.68, 0, -0.62];
export const WOMAN_P2: V3 = [-0.66, 0, -0.52]; // far enough back that her skirt stays behind Sarah's legs
export const WOMAN_P5: V3 = [SARAH_X, 0, 0];
/** She is a head taller than them. */
export const WOMAN_SCALE = 1.2;

// --- Sarah's bedroom (x -2..2, z -2.25..2.25): bed against the north wall, door in the south wall ----------------------
export const ROOM = {W: 4.0, D: 4.5, H: 2.5};
export const BED = {x: 0.6, z: -1.2, len: 2.0, wid: 1.4};
/** She sits up against the headboard, facing the door. */
export const SIT: V3 = [0.6, -0.02, -1.45];
export const HEAD: V3 = [0.6, 1.42, -1.42];
export const DOOR: V3 = [-1.2, 0, 2.25];
export const CLOCK: V3 = [-0.42, 0.56, -1.95];
/** In the third photograph she stands in the corner between the foot of the bed and the desk, facing the door. */
export const WOMAN_ROOM: V3 = [1.3, 0, 0.1];
/** The third photograph is taken from the doorway; the fourth from directly above her bed. */
export const DOOR_CAM: Cam = {pos: [-0.35, 1.7, 1.65], target: [0.95, 1.05, -0.6], fov: 86, near: 0.05, far: 60};
export const ABOVE_CAM: Cam = {pos: [0.6, 2.42, -1.15], target: [0.6, 0, -1.2], fov: 92, near: 0.05, far: 60};
/** Where her dropped phone lands, screen up, on the rug beside the bed. */
export const FLOOR_PHONE: V3 = [-0.75, 0.012, 0.05];

/** The time on her phone and clock: a few minutes past three. */
export const clockAt = (t: number) => {
  if (t < cue.received - 0.3) return '3:04';
  if (t < cue.called) return '3:06';
  if (t < cue.arrived - 0.3) return '3:08';
  if (t < cue.notif - 0.3) return '3:10';
  return '3:12';
};

// --- cameras -----------------------------------------------------------------------------------------------------------
const lerp3 = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const add = (...vs: V3[]): V3 => vs.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0]);
const drift = (t: number, amp: number): V3 => [Math.sin(t * 0.7) * amp, Math.sin(t * 0.9 + 1) * amp * 0.7, 0];
const push = (from: Cam, to: Cam, u: number, t: number, amp = 0.002): Cam => {
  const e = easeInOut(u * 0.9 + 0.05);
  const d = drift(t, amp);
  return {pos: add(lerp3(from.pos, to.pos, e), d), target: add(lerp3(from.target, to.target, e), [d[0] * 0.4, d[1] * 0.4, 0]), fov: lerp(from.fov ?? 40, to.fov ?? 40, e), near: 0.03, far: 120};
};
export const hand = (t: number, amp: number): V3 => [
  (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 3.7 + 1) * 0.25 + (hash(Math.floor(t * 20)) - 0.5) * 0.06) * amp,
  (Math.sin(t * 1.1 + 2) * 0.6 + Math.sin(t * 4.1) * 0.2) * amp,
  0,
];
/** Sarah's head when she sits in bed; she turns to look round. */
export const lookAt = (t: number) => {
  const s = shotOf('look');
  const u = clamp((t - s.start) / (s.end - s.start));
  return Math.sin(u * Math.PI * 1.5) * 0.9; // left, then right
};

export const cameraAt = (t: number): Cam => {
  const s = shotAt(t);
  const u = clamp((t - s.start) / (s.end - s.start));
  if (s.photo) {
    // the photographs: taken by a phone (a flash in the dark)
    if (s.photo === 'P3') return DOOR_CAM;
    if (s.photo === 'P4') return ABOVE_CAM;
    return PHOTO_CAM;
  }
  switch (s.id) {
    case 'house':
      // the house at dusk, wide; a slow push past the phone on its post towards the four of them
      return push({pos: [2.2, 1.65, 8.0], target: [0, 2.2, -3], fov: 46}, {pos: [1.0, 1.55, 5.4], target: [-0.1, 1.5, -0.5], fov: 40}, u, t, 0.003);
    case 'puzzled':
      // the four of them crowded round Jake's phone, puzzled
      return push({pos: [0.7, 1.72, 3.4], target: [0.05, 1.3, 0.3], fov: 42}, {pos: [0.65, 1.7, 3.1], target: [0.05, 1.3, 0.3], fov: 40}, u, t, 0.0015);
    case 'laugh':
      return push({pos: [-1.9, 1.6, 3.0], target: [0.1, 1.35, 0.3], fov: 44}, {pos: [-1.75, 1.6, 2.8], target: [0.1, 1.35, 0.3], fov: 42}, u, t, 0.0015);
    case 'sarah':
      // Sarah, close: her smile fading
      return push({pos: [SARAH_X + 0.35, 1.5, 1.9], target: [SARAH_X, 1.47, 0.35], fov: 30}, {pos: [SARAH_X + 0.3, 1.5, 1.7], target: [SARAH_X, 1.47, 0.35], fov: 28}, u, t, 0.001);
    case 'night':
      // her bedroom at night, wide from the doorway side: she sits up in bed, the phone lights up
      return push({pos: [-1.5, 1.7, 1.9], target: [0.4, 1.05, -1.3], fov: 50}, {pos: [-1.2, 1.65, 1.4], target: [0.5, 1.1, -1.35], fov: 46}, u, t, 0.0015);
    case 'drop':
      // low by the bed: her phone falls and lands on the rug, still lit
      return push({pos: add(FLOOR_PHONE, [-0.55, 0.85, 0.75]), target: add(FLOOR_PHONE, [0.05, 0.25, -0.1]), fov: 44}, {pos: add(FLOOR_PHONE, [-0.5, 0.8, 0.7]), target: add(FLOOR_PHONE, [0.05, 0.2, -0.1]), fov: 42}, u, t, 0.001);
    case 'look':
      // her face as she looks round the dark room
      return push({pos: [0.55, 1.45, 0.35], target: add(HEAD, [0, -0.02, 0]), fov: 32}, {pos: [0.55, 1.45, 0.2], target: add(HEAD, [0, -0.02, 0]), fov: 30}, u, t, 0.001);
    case 'empty': {
      // what she sees: the corner where the woman stood -- nothing
      const h = hand(t, 0.003);
      return {pos: add(HEAD, [0.05, 0.05, 0.2], h), target: add(WOMAN_ROOM, [0, 1.25, 0]), fov: 44, near: 0.03, far: 60};
    }
    case 'floorphone':
      // the phone on the floor, face up, lighting up with the new notification
      return push({pos: add(FLOOR_PHONE, [0.05, 0.55, 0.42]), target: FLOOR_PHONE, fov: 36}, {pos: add(FLOOR_PHONE, [0.04, 0.45, 0.34]), target: FLOOR_PHONE, fov: 34}, u, t, 0.0008);
    case 'ceiling':
      // she looks up: the dark ceiling right above her bed
      return push({pos: [0.25, 1.35, -0.7], target: [0.6, 2.5, -1.3], fov: 50}, {pos: [0.3, 1.3, -0.8], target: [0.6, 2.5, -1.3], fov: 46}, u, t, 0.0015);
    case 'run':
      // from the corner by the window: she scrambles out of bed and runs out through the door
      return push({pos: [1.7, 1.55, -1.9], target: [-0.6, 1.0, 1.4], fov: 52}, {pos: [1.65, 1.55, -1.8], target: [-0.9, 1.0, 1.7], fov: 50}, u, t, 0.002);
    case 'clock':
      // the clock on the nightstand: 3:12; the bed empty behind it
      return push({pos: add(CLOCK, [0.38, 0.1, 0.45]), target: add(CLOCK, [0, 0.02, 0]), fov: 30}, {pos: add(CLOCK, [0.3, 0.08, 0.36]), target: add(CLOCK, [0, 0.02, 0]), fov: 28}, u, t, 0.0006);
    default:
      return PHOTO_CAM;
  }
};

/** Sarah runs: out of bed, across the room, through the door. 0..1 */
export const runAt = (t: number) => clamp((t - cue.ran - 0.25) / 1.6);
export const RUN_PATH: V3[] = [[0.0, 0, -0.6], [-0.9, 0, 0.9], [-1.2, 0, 2.6]];
export const runPos = (u: number): V3 => (u < 0.5 ? lerp3(RUN_PATH[0], RUN_PATH[1], u * 2) : lerp3(RUN_PATH[1], RUN_PATH[2], (u - 0.5) * 2));
