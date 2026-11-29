import timingsJson from '../../../projects/sister/timings.json';
import {Cam} from '../../three/Common';
import {Timings, clamp, easeInOut, lerp, makeCues} from '../../lib/timeline';

export const timings = timingsJson as Timings;
const c = makeCues(timings);
const L = (i: number) => c.line(i).start;
const LE = (i: number) => c.line(i).end;
const W = (li: number, w: string, nth = 0) => c.word(li, w, nth).start;
const E = (li: number, w: string, nth = 0) => c.word(li, w, nth).end;
const LEAD = 0.12;

/** Named moments, all taken from the voiceover. */
export const cue = {
  ring: 0.6,
  smiling: W(22, 'smiling'),
  dontListen: W(15, 'don'),
  flashOn: W(10, 'flashlight') + 0.1,
  flashOut: E(25, 'out') - 0.08,
  lightsOn: L(28) - 0.13, // on with the cut into the living room
  vibrate: W(39, 'vibrated'),
  bubble1: L(42),
  bubble2: L(43),
  bubble3: L(44),
  final: LE(48),
  end: LE(48) + 2.2, // a completely black screen after "WHO WAS IN MY ROOM?"
};

export type SetId = 'bro' | 'hall' | 'sis' | 'liv';
export type ShotId =
  | 'clock' | 'call' | 'answer' | 'laugh' | 'cold' | 'please' | 'run' | 'door' | 'where' | 'point' | 'flash' | 'under'
  | 'whisper' | 'voice' | 'underPush' | 'sounded' | 'still' | 'smile' | 'shouldnt' | 'out' | 'steps' | 'chase'
  | 'living' | 'crying' | 'scream' | 'understand' | 'grab' | 'mom' | 'lookup' | 'someone' | 'me' | 'vibrate'
  | 'outside' | 'message' | 'only' | 'who' | 'black';

export type Shot = {id: ShotId; set: SetId; start: number; end: number};

const order: [ShotId, SetId, number][] = [
  ['clock', 'bro', 0],
  ['call', 'bro', W(0, 'my') - LEAD],
  ['answer', 'bro', L(1) - LEAD],
  ['laugh', 'bro', L(3) - LEAD],
  ['cold', 'bro', L(4) - LEAD],
  ['please', 'sis', L(5) - LEAD],
  ['run', 'hall', L(6) - LEAD],
  ['door', 'sis', L(7) - LEAD],
  ['where', 'sis', L(8) - LEAD],
  ['point', 'sis', L(9) - LEAD],
  ['flash', 'sis', L(10) - LEAD],
  ['under', 'sis', L(11) - LEAD],
  ['whisper', 'sis', L(13) - LEAD],
  ['voice', 'sis', L(15) - LEAD],
  ['underPush', 'sis', L(17) - LEAD],
  ['sounded', 'sis', L(18) - LEAD],
  ['still', 'sis', L(19) - LEAD],
  ['smile', 'sis', L(21) - LEAD],
  ['shouldnt', 'sis', L(23) - LEAD],
  ['out', 'sis', L(25) - LEAD],
  ['steps', 'hall', L(26) - LEAD],
  ['chase', 'hall', L(27) - LEAD],
  ['living', 'liv', L(28) - LEAD],
  ['crying', 'liv', L(29) - LEAD],
  ['scream', 'liv', L(31) - LEAD],
  ['understand', 'liv', L(32) - LEAD],
  ['grab', 'liv', L(34) - LEAD],
  ['mom', 'liv', L(35) - LEAD],
  ['lookup', 'liv', L(36) - LEAD],
  ['someone', 'liv', L(37) - LEAD],
  ['me', 'liv', L(38) - LEAD],
  ['vibrate', 'liv', L(39) - LEAD],
  ['outside', 'liv', L(42) - LEAD],
  ['message', 'liv', L(43) - LEAD],
  ['only', 'liv', L(45) - LEAD],
  ['who', 'hall', L(47) - LEAD],
  ['black', 'hall', cue.final + 0.06],
];

export const shots: Shot[] = order.map(([id, set, start], i) => ({
  id,
  set,
  start: Math.max(0, start),
  end: i + 1 < order.length ? order[i + 1][2] : cue.end,
}));

export const shotAt = (t: number) => shots.find((s) => t >= s.start && t < s.end) ?? shots[shots.length - 1];

// --- where each set sits in the world (they never share a frame) -----------------
type V3 = [number, number, number];
export const ORIGIN: Record<SetId, V3> = {bro: [-30, 0, 0], hall: [0, 0, 0], sis: [30, 0, 0], liv: [60, 0, 0]};
const at = (set: SetId, p: V3): V3 => [ORIGIN[set][0] + p[0], ORIGIN[set][1] + p[1], ORIGIN[set][2] + p[2]];

// key positions (set-local)
export const BRO = {head: [-0.9, 1.41, -1.3] as V3, clock: [-0.08, 0.55, -1.5] as V3, phone: [0.12, 0.51, -1.45] as V3};
export const SIS = {
  head: [0.35, 1.17, -0.9] as V3, // the sister sitting on her bed (scale 0.72)
  door: [-0.9, 0, 1.8] as V3,
  broDoor: [-0.9, 1.48, 1.45] as V3, // his head, standing in the doorway
  broFloor: [0.35, 0.25, 0.5] as V3, // his head, lying on the floor at the foot of the bed
  eyes: [0.42, 0.13, -1.62] as V3, // whatever is under the bed
};
export const LIV = {
  sisHead: [0.6, 0.64, -1.08] as V3, // crouched behind the sofa
  bro: [0.0, 0, 1.15] as V3,
  broHead: [0.0, 1.48, 1.15] as V3,
  double: [-2.1, 2.8, -1.95] as V3, // on the landing at the top of the stairs
  doubleHead: [-2.1, 4.28, -1.95] as V3,
  door: [1.4, 1.25, 2.6] as V3,
};

const mix3 = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const add = (...vs: V3[]): V3 => vs.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0]);
const handheld = (t: number, amp: number): V3 => [
  (Math.sin(t * 0.9) * 0.6 + Math.sin(t * 2.3 + 1) * 0.25) * amp,
  (Math.sin(t * 1.1 + 2) * 0.6 + Math.sin(t * 2.9) * 0.2) * amp,
  0,
];
const linear = (u: number) => u;

/** A camera move inside one set (positions are set-local). */
const move = (set: SetId, from: Cam, to: Cam, u: number, t: number, amp = 0.004, ease = linear): Cam => {
  const e = ease(u);
  const h = handheld(t, amp);
  return {
    pos: add(at(set, mix3(from.pos, to.pos, e)), h),
    target: add(at(set, mix3(from.target, to.target, e)), [h[0] * 0.5, h[1] * 0.5, 0]),
    fov: lerp(from.fov ?? 40, to.fov ?? 40, e),
    roll: lerp(from.roll ?? 0, to.roll ?? 0, e) + Math.sin(t * 0.7) * amp * 0.3,
  };
};

/** Door opening (radians) for the shots that show a door swinging. */
export const sisDoorOpen = (t: number, id: ShotId) => (id === 'door' ? lerp(0.05, 1.35, easeInOut(clamp((t - shots.find((s) => s.id === 'door')!.start - 0.15) / 1.6))) : 1.35);
export const whoDoorOpen = (t: number) => lerp(0, 0.9, easeInOut(clamp((t - (shots.find((s) => s.id === 'who')!.start + 0.4)) / 2.4)));

export const cameraAt = (t: number): Cam => {
  const s = shotAt(t);
  const u = clamp((t - s.start) / (s.end - s.start));
  const set = s.set;
  const m = (from: Cam, to: Cam, amp?: number, ease?: (u: number) => number) => move(set, from, to, u, t, amp, ease);
  switch (s.id) {
    // his bedroom
    case 'clock':
      return m({pos: add(BRO.clock, [0.1, 0.16, 0.62]), target: add(BRO.clock, [0.04, -0.02, 0]), fov: 34}, {pos: add(BRO.clock, [0.09, 0.14, 0.5]), target: add(BRO.clock, [0.04, -0.02, 0]), fov: 32}, 0.002);
    case 'call':
      return m({pos: add(BRO.phone, [0.0, 0.34, 0.12]), target: BRO.phone, fov: 36}, {pos: add(BRO.phone, [0.0, 0.29, 0.1]), target: BRO.phone, fov: 34}, 0.002);
    case 'answer':
      return m({pos: [-0.25, 1.55, 0.25], target: add(BRO.head, [0.1, -0.2, 0]), fov: 44}, {pos: [-0.3, 1.52, 0.1], target: add(BRO.head, [0.1, -0.18, 0]), fov: 42});
    case 'laugh':
      return m({pos: add(BRO.head, [0.3, 0.05, 1.3]), target: add(BRO.head, [0, -0.08, 0]), fov: 40}, {pos: add(BRO.head, [0.28, 0.05, 1.18]), target: add(BRO.head, [0, -0.08, 0]), fov: 38}, 0.003);
    case 'cold':
      return m({pos: add(BRO.head, [0.1, 0.02, 1.3]), target: add(BRO.head, [0, -0.06, 0]), fov: 40}, {pos: add(BRO.head, [0.06, 0.01, 0.95]), target: add(BRO.head, [0, -0.04, 0]), fov: 36}, 0.002);
    // her bedroom
    case 'please':
      return m({pos: add(SIS.head, [0.32, 0.02, 1.15]), target: add(SIS.head, [0, -0.14, 0]), fov: 42}, {pos: add(SIS.head, [0.28, 0.02, 1.0]), target: add(SIS.head, [0, -0.13, 0]), fov: 40}, 0.002);
    case 'door':
      return m({pos: [-0.62, 1.5, 1.62], target: [0.3, 0.95, -0.9], fov: 48}, {pos: [-0.55, 1.47, 1.35], target: [0.32, 0.95, -0.9], fov: 44}, 0.004);
    case 'where':
      return m({pos: [0.35, 1.3, -0.25], target: add(SIS.broDoor, [0, -0.2, 0]), fov: 44}, {pos: [0.25, 1.3, -0.05], target: add(SIS.broDoor, [0, -0.2, 0]), fov: 40}, 0.003);
    case 'point':
      return m({pos: [0.75, 0.95, 0.75], target: [0.5, 0.75, -0.8], fov: 46}, {pos: [0.72, 0.9, 0.62], target: [0.55, 0.65, -0.75], fov: 44}, 0.003);
    case 'flash':
      // from under the bed, looking out at him as the light comes on
      return m({pos: [0.38, 0.17, -0.85], target: add(SIS.broFloor, [0, 0.02, 0]), fov: 44}, {pos: [0.38, 0.17, -0.7], target: add(SIS.broFloor, [0, 0.02, 0]), fov: 42}, 0.002);
    case 'under':
    case 'voice':
      return m({pos: [0.36, 0.19, 0.24], target: [0.38, 0.13, -1.7], fov: 56}, {pos: [0.36, 0.18, 0.12], target: [0.4, 0.13, -1.7], fov: 52}, 0.0015);
    case 'underPush':
      return m({pos: [0.36, 0.18, 0.12], target: SIS.eyes, fov: 50}, {pos: [0.38, 0.16, -0.45], target: SIS.eyes, fov: 40}, 0.0015, easeInOut);
    case 'whisper':
      // three-quarters from his side, the bed edge beside him
      return m({pos: [1.05, 0.46, -0.2], target: add(SIS.broFloor, [0, 0.02, 0]), fov: 54}, {pos: [1.0, 0.45, -0.12], target: add(SIS.broFloor, [0, 0.02, 0]), fov: 50}, 0.002);
    case 'sounded':
      // from under the bed, close on his face in the light
      return m({pos: [0.37, 0.17, -0.6], target: add(SIS.broFloor, [0, 0.0, 0]), fov: 54}, {pos: [0.37, 0.17, -0.48], target: add(SIS.broFloor, [0, 0.0, 0]), fov: 50}, 0.0015);
    case 'still':
      // low, from beside his head on the floor, up at her on the bed
      return m({pos: add(SIS.broFloor, [0.32, 0.3, 0.25]), target: add(SIS.head, [0, -0.15, 0]), fov: 50}, {pos: add(SIS.broFloor, [0.3, 0.32, 0.12]), target: add(SIS.head, [0, -0.1, 0]), fov: 46}, 0.002);
    case 'smile':
      return m({pos: add(SIS.head, [0.08, -0.12, 1.0]), target: add(SIS.head, [0, -0.04, 0]), fov: 36}, {pos: add(SIS.head, [0.06, -0.12, 0.85]), target: add(SIS.head, [0, -0.03, 0]), fov: 34}, 0.0015);
    case 'shouldnt':
      return m({pos: add(SIS.head, [0.03, -0.18, 1.05]), target: add(SIS.head, [0, -0.04, 0]), fov: 34}, {pos: add(SIS.head, [0.02, -0.17, 0.88]), target: add(SIS.head, [0, -0.03, 0]), fov: 32}, 0.0012);
    case 'out':
      return m({pos: [1.1, 0.6, 0.7], target: [0.35, 0.8, -0.8], fov: 50}, {pos: [1.05, 0.6, 0.62], target: [0.35, 0.8, -0.8], fov: 48}, 0.003);
    // upstairs hallway
    case 'run':
      return m({pos: [0.2, 1.4, 3.4], target: [0, 1.25, -2.0], fov: 48}, {pos: [0.15, 1.38, 3.2], target: [0, 1.25, -2.0], fov: 46}, 0.006);
    case 'steps':
      return m({pos: [-0.25, 1.35, -3.4], target: [0.1, 0.8, 3.0], fov: 50}, {pos: [-0.22, 1.33, -3.2], target: [0.1, 0.8, 3.0], fov: 48}, 0.003);
    case 'chase':
      return m({pos: [0.15, 1.5, -2.6], target: [0, 1.1, 4.0], fov: 52}, {pos: [0.1, 1.5, -1.1], target: [0, 1.1, 4.0], fov: 52}, 0.008);
    case 'who':
    case 'black':
      return m({pos: [0.35, 1.45, 0.9], target: [-0.7, 1.15, -2.5], fov: 44}, {pos: [0.28, 1.44, 0.25], target: [-0.7, 1.12, -2.5], fov: 40}, 0.002, easeInOut);
    // living room
    case 'living':
      // the light comes on; the camera drifts round the end of the sofa until she is there, crouched behind it
      return m({pos: [2.0, 1.75, 1.6], target: [0.4, 0.6, -0.6], fov: 50}, {pos: [1.75, 1.35, -0.2], target: LIV.sisHead, fov: 42}, 0.003, easeInOut);
    case 'crying':
    case 'mom':
      return m({pos: add(LIV.sisHead, [1.2, 0.1, 0.12]), target: add(LIV.sisHead, [0, -0.08, 0]), fov: 38}, {pos: add(LIV.sisHead, [1.05, 0.08, 0.1]), target: add(LIV.sisHead, [0, -0.08, 0]), fov: 36}, 0.0015);
    case 'scream':
      return m({pos: add(LIV.sisHead, [1.05, 0.38, 0.08]), target: add(LIV.sisHead, [0, -0.05, 0]), fov: 38}, {pos: add(LIV.sisHead, [0.95, 0.35, 0.06]), target: add(LIV.sisHead, [0, -0.05, 0]), fov: 36}, 0.004);
    case 'understand':
    case 'only':
      return m({pos: add(LIV.broHead, [0.15, 0.02, -1.35]), target: add(LIV.broHead, [0, -0.08, 0]), fov: 40}, {pos: add(LIV.broHead, [0.1, 0.01, -1.05]), target: add(LIV.broHead, [0, -0.06, 0]), fov: 37}, 0.002);
    case 'grab':
      // behind the sofa, from the back wall: the two of them in profile, her hand on his arm
      return m({pos: [0.92, 0.9, -2.3], target: [0.9, 0.62, -1.08], fov: 44}, {pos: [0.92, 0.88, -2.15], target: [0.9, 0.62, -1.08], fov: 42}, 0.002);
    case 'lookup':
      return m({pos: [0.95, 1.15, 2.1], target: [-1.6, 3.2, -1.6], fov: 54}, {pos: [0.9, 1.1, 2.0], target: [-1.6, 3.25, -1.6], fov: 52}, 0.003);
    case 'someone':
      // straight up the stairs from the bottom step
      return m({pos: [-2.1, 1.25, 2.35], target: add(LIV.double, [0, 0.95, 0]), fov: 42}, {pos: [-2.1, 1.45, 1.95], target: add(LIV.double, [0, 1.0, 0]), fov: 36}, 0.002, easeInOut);
    case 'me':
      return m({pos: add(LIV.doubleHead, [0.08, -0.35, 1.35]), target: add(LIV.doubleHead, [0, -0.08, 0]), fov: 36}, {pos: add(LIV.doubleHead, [0.06, -0.3, 1.1]), target: add(LIV.doubleHead, [0, -0.06, 0]), fov: 34}, 0.0015);
    case 'vibrate':
      return m({pos: [0.55, 1.25, 0.85], target: [0.28, 1.0, 0.75], fov: 34}, {pos: [0.52, 1.22, 0.86], target: [0.28, 1.0, 0.75], fov: 32}, 0.002);
    case 'outside':
    case 'message':
      return m({pos: [0.5, 1.4, 0.4], target: LIV.door, fov: 44}, {pos: [0.6, 1.38, 0.8], target: LIV.door, fov: 40}, 0.002, easeInOut);
    default:
      return {pos: [0, 1.5, 3], target: [0, 1.2, 0], fov: 40};
  }
};
