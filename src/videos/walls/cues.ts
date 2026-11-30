import timingsJson from '../../../projects/walls/timings.json';
import {Cam} from '../../three/Common';
import {Timings, clamp, easeInOut, lerp, makeCues} from '../../lib/timeline';

export const timings = timingsJson as Timings;
const c = makeCues(timings);
const L = (i: number) => c.line(i).start;
const LE = (i: number) => c.line(i).end;
const W = (li: number, w: string, nth = 0) => c.word(li, w, nth).start;
const LEAD = 0.12;

/** The three sledgehammer blows on the wall (from the start of the 'breach' shot); the third breaks through. */
export const STRIKES = [0.35, 1.0, 1.65].map((k) => Math.max(0, L(12) - LEAD) + k);

/** Named moments, all taken from the voiceover. */
export const cue = {
  knock1: LE(7) + 0.25, // three knocks from inside the wall
  knockStep: 0.42,
  herKnock: W(8, 'knocked'),
  backKnock: W(10, 'knocked'),
  sirens: L(11),
  breach: STRIKES[2], // the wall is broken open on the third blow
  ventEye: W(1, 'walls') - 0.1, // an eye behind the vent, for 0.7 s
  silent: W(15, 'silent'),
  pickup: W(16, 'picked'),
  flip: L(22) - 0.02,
  cut: LE(23) + 0.08, // hard cut to black, then the whisper
  end: LE(24) + 1.4,
};

export type SetId = 'bed' | 'living' | 'hall' | 'kitchen' | 'ext';
export type ShotId =
  | 'hook' | 'wall' | 'moved' | 'hallway' | 'cupboards' | 'whisper' | 'topfloor' | 'knocks' | 'knockback' | 'something'
  | 'police' | 'breach' | 'room' | 'mattress' | 'silent' | 'pickup' | 'sir' | 'photo' | 'photoZoom' | 'never' | 'another'
  | 'date' | 'eleven' | 'black';

export type Shot = {id: ShotId; set: SetId; start: number; end: number};

const order: [ShotId, SetId, number][] = [
  ['hook', 'bed', 0],
  ['wall', 'bed', L(1) - LEAD],
  ['moved', 'living', L(2) - LEAD],
  ['hallway', 'hall', L(3) - LEAD],
  ['cupboards', 'kitchen', L(4) - LEAD],
  ['whisper', 'bed', L(5) - LEAD],
  ['topfloor', 'ext', L(6) - LEAD],
  ['knocks', 'bed', L(7) - LEAD],
  ['knockback', 'bed', L(8) - LEAD],
  ['something', 'bed', L(10) - LEAD],
  ['police', 'bed', L(11) - LEAD],
  ['breach', 'bed', L(12) - LEAD],
  ['room', 'bed', L(13) - LEAD],
  ['mattress', 'bed', L(14) - LEAD],
  ['silent', 'bed', L(15) - LEAD],
  ['pickup', 'bed', L(16) - LEAD],
  ['sir', 'bed', L(17) - LEAD],
  ['photo', 'bed', L(18) - LEAD],
  ['photoZoom', 'bed', L(19) - LEAD],
  ['never', 'bed', L(20) - LEAD],
  ['another', 'bed', L(21) - LEAD],
  ['date', 'bed', L(22) - LEAD],
  ['eleven', 'bed', L(23) - LEAD],
  ['black', 'bed', cue.cut],
];

export const shots: Shot[] = order.map(([id, set, start], i) => ({
  id,
  set,
  start: Math.max(0, start),
  end: i + 1 < order.length ? order[i + 1][2] : cue.end,
}));

export const shotAt = (t: number) => shots.find((s) => t >= s.start && t < s.end) ?? shots[shots.length - 1];
export const shotStart = (id: ShotId) => shots.find((s) => s.id === id)!.start;

/** From the moment the police break in, the wall has a hole in it. */
export const wallOpen = (t: number) => t >= cue.breach;
/** How many blows have landed by time t (0..3). */
export const blows = (t: number) => STRIKES.filter((s) => t >= s).length;
/** Shake after each blow, decaying fast (0..1). */
export const blowShake = (t: number) => STRIKES.reduce((a, s) => a + (t >= s && t < s + 0.3 ? (1 - (t - s) / 0.3) ** 2 : 0), 0);
/** The old photo (taken from inside the wall): the bedroom with the wall open, her pointing a camera at it. */
export const isPhoto = (id: ShotId) => id === 'photo' || id === 'photoZoom';

type V3 = [number, number, number];
export const ORIGIN: Record<SetId, V3> = {bed: [0, 0, 0], living: [40, 0, 0], hall: [80, 0, 0], kitchen: [120, 0, 0], ext: [160, 0, 0]};
const at = (set: SetId, p: V3): V3 => [ORIGIN[set][0] + p[0], ORIGIN[set][1] + p[1], ORIGIN[set][2] + p[2]];

// bedroom layout (set-local): the hidden room is behind the left wall (x < -2.1)
export const BED = {
  pillowHead: [0.5, 0.82, -1.95] as V3, // her head on the pillow
  hole: [-2.1, 1.1, 0.1] as V3, // centre of the hole the police make
  frame: [-2.08, 1.62, -0.85] as V3, // the picture on the wall that jumps when it knocks
  her: [0.15, 0, 1.1] as V3, // where she stands while they search
  herHead: [0.15, 1.48, 1.1] as V3,
  cop1: [-1.45, 0, 0.0] as V3, // at the hole
  cop2: [-1.05, 0, 0.95] as V3,
  photos: [-3.28, 1.35, 0.0] as V3, // photos pinned on the back of the hidden room
  mattress: [-2.75, 0.06, -0.55] as V3,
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

/** The old photo's viewpoint: from inside the hidden room, through the hole, at her. */
export const PHOTO: Cam = {pos: [-2.5, 1.42, -0.5], target: [-0.45, 1.36, -0.27], fov: 56, roll: 0.05};

export const cameraAt = (t: number): Cam => {
  const s = shotAt(t);
  const u = clamp((t - s.start) / (s.end - s.start));
  const set = s.set;
  const m = (from: Cam, to: Cam, amp?: number, ease?: (u: number) => number) => move(set, from, to, u, t, amp, ease);
  const head = BED.pillowHead;
  switch (s.id) {
    // ---------------------------------------------------------------- bedroom
    case 'hook':
      return m({pos: add(head, [0.25, 1.15, 1.75]), target: add(head, [0, 0, 0.35]), fov: 42}, {pos: add(head, [0.2, 1.0, 1.45]), target: add(head, [0, 0, 0.3]), fov: 40}, 0.002);
    case 'wall':
      // a slow push on the wall, up to the small vent near the ceiling
      return m({pos: [0.4, 1.5, 0.9], target: [-2.1, 1.55, 0.1], fov: 46}, {pos: [-0.7, 1.75, 0.35], target: [-2.1, 2.1, 0.15], fov: 30}, 0.002, easeInOut);
    case 'whisper':
      return m({pos: add(head, [0.9, 0.75, 1.35]), target: add(head, [0, 0.0, 0.1]), fov: 40}, {pos: add(head, [0.8, 0.68, 1.15]), target: add(head, [0, 0.0, 0.1]), fov: 37}, 0.0015);
    case 'knocks':
      return m({pos: [-0.85, 1.55, -0.1], target: BED.frame, fov: 40}, {pos: [-1.05, 1.55, -0.25], target: BED.frame, fov: 36}, 0.002);
    case 'knockback':
      // she stands at the wall and knocks: from behind her shoulder
      // from the side: her knuckles on the wallpaper
      return m({pos: [-1.92, 1.5, -1.95], target: [-1.8, 1.3, -0.4], fov: 46}, {pos: [-1.92, 1.5, -1.8], target: [-1.8, 1.3, -0.4], fov: 43}, 0.002);
    case 'something':
      return m({pos: [-1.93, 1.5, -1.6], target: [-1.65, 1.42, -0.42], fov: 40}, {pos: [-1.93, 1.5, -1.5], target: [-1.65, 1.42, -0.42], fov: 37}, 0.004);
    case 'police':
      // her on the phone in the dark, red and blue through the window
      return m({pos: add(BED.herHead, [-1.0, 0.05, -1.75]), target: add(BED.herHead, [0, -0.2, 0]), fov: 42}, {pos: add(BED.herHead, [-0.9, 0.05, -1.55]), target: add(BED.herHead, [0, -0.2, 0]), fov: 40}, 0.002);
    case 'breach': {
      // from the side: the officer swings, the wall cracks and caves in
      const c = m({pos: [-1.5, 1.5, -2.15], target: [-1.68, 1.22, -0.1], fov: 60}, {pos: [-1.55, 1.48, -2.0], target: [-1.72, 1.2, -0.1], fov: 56}, 0.004);
      const k = blowShake(t) * 0.012;
      return {...c, pos: add(c.pos, [Math.sin(t * 71) * k, Math.sin(t * 53) * k, 0]), roll: (c.roll ?? 0) + Math.sin(t * 61) * k * 0.6};
    }
    case 'room':
      // the flashlight goes in: along the photos pinned to the back wall
      return m({pos: [-2.25, 1.45, 0.45], target: [-3.28, 1.4, -0.35], fov: 52}, {pos: [-2.3, 1.42, 0.35], target: [-3.28, 1.35, 0.55], fov: 48}, 0.004, easeInOut);
    case 'mattress':
      // down through the hole onto the mattress, in a flashlight beam
      return m({pos: [-1.9, 1.85, 0.05], target: add(BED.mattress, [0, 0.0, 0.1]), fov: 56}, {pos: [-1.95, 1.8, 0.0], target: add(BED.mattress, [0, 0.0, 0.0]), fov: 52}, 0.004);
    case 'silent':
      // from inside the wall: the two officers staring in, behind their own flashlights
      return m({pos: [-2.2, 1.45, -0.05], target: [-1.1, 1.5, 0.0], fov: 72}, {pos: [-2.2, 1.45, -0.05], target: [-1.1, 1.5, 0.0], fov: 64}, 0.002);
    case 'pickup':
      return m({pos: [-2.6, 1.45, 0.5], target: [-3.25, 1.4, 0.1], fov: 44}, {pos: [-2.65, 1.44, 0.45], target: [-3.2, 1.42, 0.12], fov: 42}, 0.002);
    case 'sir':
      // over her shoulder: the officer at the hole turns to her with the photo
      return m({pos: [-0.4, 1.4, -1.0], target: [-1.45, 1.48, 0.05], fov: 40}, {pos: [-0.47, 1.4, -0.9], target: [-1.45, 1.48, 0.05], fov: 37}, 0.002);
    case 'photo':
      return {...PHOTO, pos: at('bed', PHOTO.pos), target: at('bed', PHOTO.target), near: 0.01, far: 60};
    case 'photoZoom': {
      const e = easeInOut(clamp((t - s.start - 0.2) / 2.2));
      return {pos: at('bed', PHOTO.pos), target: at('bed', mix3(PHOTO.target, [-0.42, 1.44, -0.3], e)), fov: lerp(56, 22, e), roll: PHOTO.roll, near: 0.01, far: 60};
    }
    case 'never':
      return m({pos: add(BED.herHead, [-1.3, 0.0, -0.65]), target: add(BED.herHead, [0, -0.12, 0]), fov: 40}, {pos: add(BED.herHead, [-1.1, 0.0, -0.55]), target: add(BED.herHead, [0, -0.1, 0]), fov: 38}, 0.0015);
    case 'another':
      return m({pos: [-2.2, 1.5, -0.05], target: [-1.05, 1.5, 0.05], fov: 68}, {pos: [-2.2, 1.5, -0.05], target: [-1.05, 1.5, 0.05], fov: 60}, 0.002);
    case 'date':
      return m({pos: [-0.2, 1.55, 0.95], target: [-1.25, 1.45, 0.45], fov: 37}, {pos: [-0.2, 1.55, 0.95], target: [-1.25, 1.45, 0.45], fov: 37}, 0.001);
    case 'eleven':
    case 'black':
      // slowly into the black hole in the wall
      return m({pos: [0.2, 1.3, 0.12], target: [-3.3, 1.15, 0.1], fov: 44}, {pos: [-1.2, 1.2, 0.1], target: [-3.3, 1.12, 0.1], fov: 36}, 0.0015, easeInOut);
    // ---------------------------------------------------------------- moving-in day
    case 'moved':
      return m({pos: [1.9, 1.55, 3.6], target: [-0.1, 0.95, 0.4], fov: 50}, {pos: [1.7, 1.5, 3.3], target: [-0.1, 0.95, 0.4], fov: 47}, 0.003);
    // ---------------------------------------------------------------- hallway: slow zoom into the dark
    case 'hallway':
      return m({pos: [0.1, 1.5, 3.4], target: [0, 1.3, -4.0], fov: 48}, {pos: [0.05, 1.48, 2.2], target: [0, 1.3, -4.0], fov: 40}, 0.002, easeInOut);
    // ---------------------------------------------------------------- kitchen
    case 'cupboards':
      return m({pos: [0.3, 1.5, 1.6], target: [-1.3, 1.65, -1.15], fov: 44}, {pos: [0.2, 1.5, 1.35], target: [-1.35, 1.7, -1.15], fov: 40}, 0.002);
    // ---------------------------------------------------------------- the building at night, up to the top floor
    case 'topfloor':
      return m({pos: [3.0, 1.6, 16.0], target: [1.4, 4.0, 0], fov: 50}, {pos: [3.0, 1.6, 16.0], target: [1.4, 13.2, 0], fov: 42}, 0.002, easeInOut);
    default:
      return {pos: [0, 1.5, 3], target: [0, 1.2, 0], fov: 40};
  }
};
