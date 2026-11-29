import timingsJson from '../../../projects/grandma/timings.json';
import {Cam} from '../../three/Common';
import {Timings, clamp, easeInOut, lerp, makeCues} from '../../lib/timeline';

export const timings = timingsJson as Timings;
const c = makeCues(timings);
const L = (i: number) => c.line(i).start;
const LE = (i: number) => c.line(i).end;
const W = (li: number, w: string, nth = 0) => c.word(li, w, nth).start;
const LEAD = 0.12;

/** Named moments, all taken from the voiceover. */
export const cue = {
  shutter: 0.35,
  received: W(0, 'received'),
  photo1: L(1) - 0.05,
  closetMsg: L(8) - 0.08,
  ajar: W(12, 'slightly'),
  breathing: W(13, 'breathing'),
  buzz2: W(15, 'buzzed'),
  photo2: L(16) - 0.05,
  grandma: W(20, 'grandmother'),
  bubble1: L(23) - 0.08,
  bubble2: L(24) - 0.08,
  ring: L(25),
  answered: W(27, 'answered'),
  final: LE(29),
  end: LE(29) + 1.8, // cut to black after her last word
};

export type SetId = 'funeral' | 'house' | 'room';
export type ShotId =
  | 'funeral' | 'buzz' | 'photo1' | 'face' | 'police' | 'closetLock' | 'key' | 'msg2' | 'stare' | 'locked' | 'ajar' | 'breath'
  | 'run' | 'photo2' | 'alone' | 'window' | 'dead' | 'final' | 'house' | 'ring' | 'answer' | 'upstairs' | 'black';

export type Shot = {id: ShotId; set: SetId; start: number; end: number};

const order: [ShotId, SetId, number][] = [
  ['funeral', 'funeral', 0],
  ['buzz', 'funeral', W(0, 'i') - LEAD],
  ['photo1', 'room', L(1) - LEAD],
  ['face', 'funeral', L(2) - LEAD],
  ['police', 'house', L(3) - LEAD],
  ['closetLock', 'room', L(5) - LEAD],
  ['key', 'room', W(6, 'and') - LEAD],
  ['msg2', 'room', L(7) - LEAD],
  ['stare', 'room', L(9) - LEAD],
  ['locked', 'room', L(10) - LEAD],
  ['ajar', 'room', L(11) - LEAD],
  ['breath', 'room', L(13) - LEAD],
  ['run', 'house', L(14) - LEAD],
  ['photo2', 'house', L(16) - LEAD],
  ['alone', 'house', L(18) - LEAD],
  ['window', 'house', L(19) - LEAD],
  ['dead', 'funeral', L(21) - LEAD],
  ['final', 'house', L(22) - LEAD],
  ['house', 'house', L(24) - LEAD],
  ['ring', 'house', L(25) - LEAD],
  ['answer', 'house', L(27) - LEAD],
  ['upstairs', 'house', L(29) - LEAD],
  ['black', 'house', cue.final + 0.05],
];

export const shots: Shot[] = order.map(([id, set, start], i) => ({
  id,
  set,
  start: Math.max(0, start),
  end: i + 1 < order.length ? order[i + 1][2] : cue.end,
}));

export const shotAt = (t: number) => shots.find((s) => t >= s.start && t < s.end) ?? shots[shots.length - 1];
export const shotStart = (id: ShotId) => shots.find((s) => s.id === id)!.start;

/** Shots that are photos on his phone: the 3D scene is frozen and seen through the message app. */
export const isPhoto = (id: ShotId) => ['photo1', 'msg2', 'photo2', 'final', 'window'].includes(id);

type V3 = [number, number, number];
export const ORIGIN: Record<SetId, V3> = {funeral: [-40, 0, 0], house: [0, 0, 0], room: [40, 0, 0]};
const at = (set: SetId, p: V3): V3 => [ORIGIN[set][0] + p[0], ORIGIN[set][1] + p[1], ORIGIN[set][2] + p[2]];

// key positions (set-local)
export const FUN = {him: [0.1, 0, 2.3] as V3, himHead: [0.1, 1.48, 2.3] as V3, coffin: [0, 0.6, 0] as V3, portrait: [1.75, 1.25, -0.2] as V3};
export const HOUSE = {
  window: [1.6, 4.1, 0] as V3, // his bedroom window, upstairs
  granny: [1.6, 2.7, -0.55] as V3, // where she stands inside it
  street: [1.0, 0, 7.2] as V3, // where he stands in the photo
  door: [-1.2, 0, 0] as V3,
};
export const ROOM = {
  sleeper: [-1.1, 0.78, -1.62] as V3, // the head on the pillow
  closet: [0.6, 1.05, 2.0] as V3, // middle of the closet doors (front wall)
  lock: [0.66, 1.05, 1.97] as V3,
  him: [-0.15, 0, -0.2] as V3,
  himHead: [-0.15, 1.48, -0.2] as V3,
};

const mix3 = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const add = (...vs: V3[]): V3 => vs.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0]);
const handheld = (t: number, amp: number): V3 => [
  (Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3 + 1) * 0.25) * amp,
  (Math.sin(t * 1.1 + 2) * 0.6 + Math.sin(t * 2.9) * 0.2) * amp,
  0,
];
const linear = (u: number) => u;

const move = (set: SetId, from: Cam, to: Cam, u: number, t: number, amp = 0.004, ease = linear): Cam => {
  const e = ease(u);
  const h = handheld(t, amp);
  return {
    pos: add(at(set, mix3(from.pos, to.pos, e)), h),
    target: add(at(set, mix3(from.target, to.target, e)), [h[0] * 0.5, h[1] * 0.5, 0]),
    fov: lerp(from.fov ?? 40, to.fov ?? 40, e),
    roll: lerp(from.roll ?? 0, to.roll ?? 0, e) + Math.sin(t * 0.7) * amp * 0.3,
    near: 0.02,
    far: 120,
  };
};

/** The photo of him asleep, taken from the dark gap of the closet. */
const PHOTO1: Cam = {pos: [0.55, 1.55, 1.85], target: add([-1.1, 0.78, -1.62], [0.25, -0.1, 0]), fov: 40};
/** The photo of him in front of the house, taken from across the street. */
const PHOTO2: Cam = {pos: [0.6, 1.55, 15.5], target: [1.0, 2.6, 2.0], fov: 44};

export const cameraAt = (t: number): Cam => {
  const s = shotAt(t);
  const u = clamp((t - s.start) / (s.end - s.start));
  const set = s.set;
  const m = (from: Cam, to: Cam, amp?: number, ease?: (u: number) => number) => move(set, from, to, u, t, amp, ease);
  switch (s.id) {
    case 'funeral':
      return m({pos: [-4.2, 2.2, 7.2], target: [0.2, 0.9, 0], fov: 46}, {pos: [-3.6, 2.0, 6.4], target: [0.2, 0.9, 0], fov: 44}, 0.003);
    case 'buzz':
      return m({pos: add(FUN.himHead, [0.6, 0.0, -1.5]), target: add(FUN.himHead, [0, -0.3, 0]), fov: 42}, {pos: add(FUN.himHead, [0.5, -0.02, -1.25]), target: add(FUN.himHead, [0, -0.3, 0]), fov: 40}, 0.003);
    case 'face':
      return m({pos: add(FUN.himHead, [0.15, -0.1, -1.3]), target: add(FUN.himHead, [0, -0.08, 0]), fov: 40}, {pos: add(FUN.himHead, [0.1, -0.1, -1.0]), target: add(FUN.himHead, [0, -0.07, 0]), fov: 37}, 0.002);
    case 'dead':
      // the portrait by the empty grave, after everyone has gone
      return m({pos: add(FUN.portrait, [-0.5, 0.05, 2.0]), target: FUN.portrait, fov: 34}, {pos: add(FUN.portrait, [-0.35, 0.03, 1.45]), target: FUN.portrait, fov: 32}, 0.002, easeInOut);
    case 'photo1':
    case 'msg2':
      return {...PHOTO1, pos: at('room', PHOTO1.pos), target: at('room', PHOTO1.target), near: 0.02, far: 60};
    case 'closetLock':
      return m({pos: [-0.2, 1.4, 0.6], target: ROOM.lock, fov: 40}, {pos: [0.0, 1.32, 1.0], target: ROOM.lock, fov: 34}, 0.003, easeInOut);
    case 'key':
      return m({pos: [0.32, 1.62, 0.32], target: [0.15, 0.94, 0.92], fov: 34}, {pos: [0.3, 1.55, 0.4], target: [0.15, 0.94, 0.92], fov: 31}, 0.0015);
    case 'stare':
      // behind him, the closet doors ahead
      return m({pos: [-0.9, 1.6, -1.6], target: add(ROOM.closet, [0, 0.0, 0]), fov: 46}, {pos: [-0.8, 1.58, -1.35], target: add(ROOM.closet, [0, 0.0, 0]), fov: 44}, 0.003);
    case 'locked':
      return m({pos: add(ROOM.himHead, [0.15, -0.02, 1.25]), target: add(ROOM.himHead, [0, -0.06, 0]), fov: 40}, {pos: add(ROOM.himHead, [0.1, -0.02, 1.0]), target: add(ROOM.himHead, [0, -0.05, 0]), fov: 37}, 0.002);
    case 'ajar':
      return m({pos: [-0.5, 1.45, 0.0], target: [0.66, 1.1, 2.0], fov: 44}, {pos: [-0.15, 1.42, 0.55], target: [0.66, 1.15, 2.0], fov: 38}, 0.002, easeInOut);
    case 'breath':
      // into the gap: something breathing in there, the light catching a pair of glasses
      return m({pos: [0.12, 1.44, 1.1], target: [0.72, 1.4, 2.12], fov: 34}, {pos: [0.25, 1.43, 1.4], target: [0.74, 1.4, 2.12], fov: 27}, 0.0015);
    case 'police':
      return m({pos: [7.5, 1.7, 11.5], target: [0.5, 2.2, 0], fov: 46}, {pos: [7.0, 1.65, 10.4], target: [0.5, 2.2, 0], fov: 44}, 0.003);
    case 'run':
      return m({pos: [-3.4, 1.5, 9.6], target: [-0.6, 1.3, 2.6], fov: 50}, {pos: [-3.2, 1.45, 9.2], target: [0.2, 1.2, 5.2], fov: 50}, 0.005);
    case 'photo2':
    case 'final':
      return {...PHOTO2, pos: at('house', PHOTO2.pos), target: at('house', PHOTO2.target), near: 0.05, far: 120};
    case 'window': {
      // pinch-zoom into the photo: same viewpoint, closing in on the bedroom window
      const e = easeInOut(clamp((t - s.start - 0.3) / 3.2));
      const tgt = mix3(PHOTO2.target, add(HOUSE.window, [0.24, -0.05, 0]), e);
      return {pos: at('house', PHOTO2.pos), target: at('house', tgt), fov: lerp(44, 5.5, e), near: 0.05, far: 120};
    }
    case 'alone':
      return m({pos: add(HOUSE.street, [2.2, 1.4, 4.6]), target: add(HOUSE.street, [0, 1.1, 0]), fov: 46}, {pos: add(HOUSE.street, [2.0, 1.38, 4.2]), target: add(HOUSE.street, [0, 1.1, 0]), fov: 44}, 0.004);
    case 'house':
      return m({pos: [4.8, 1.6, 12.0], target: [1.6, 3.9, 0], fov: 38}, {pos: [4.5, 1.6, 11.2], target: [1.6, 3.9, 0], fov: 34}, 0.002, easeInOut);
    case 'ring':
      return m({pos: add(HOUSE.street, [0.0, 1.4, 2.5]), target: add(HOUSE.street, [0, 1.3, 0]), fov: 44}, {pos: add(HOUSE.street, [0.0, 1.4, 2.4]), target: add(HOUSE.street, [0, 1.3, 0]), fov: 44}, 0.001);
    case 'answer':
      return m({pos: add(HOUSE.street, [0.5, 1.5, 1.4]), target: add(HOUSE.street, [0, 1.45, 0]), fov: 40}, {pos: add(HOUSE.street, [0.42, 1.5, 1.15]), target: add(HOUSE.street, [0, 1.45, 0]), fov: 37}, 0.002);
    case 'upstairs':
    case 'black':
      // from the street, slowly up into her window
      return m({pos: add(HOUSE.street, [0.6, 1.5, 1.8]), target: add(HOUSE.window, [0.2, -0.15, 0]), fov: 24}, {pos: add(HOUSE.street, [0.6, 1.6, 1.0]), target: add(HOUSE.window, [0.24, -0.1, 0]), fov: 12}, 0.0015, easeInOut);
    default:
      return {pos: [0, 2, 10], target: [0, 1.5, 0], fov: 40};
  }
};
