import timingsJson from '../../../projects/gasstation/timings.json';
import {Cam} from '../../three/Common';
import {Timings, clamp, easeInOut, hash, lerp, makeCues} from '../../lib/timeline';

export const timings = timingsJson as unknown as Timings;
const c = makeCues(timings);
const w = (li: number, p: string, n = 0) => c.word(li, p, n).start;
const L = (i: number) => c.line(i).start;
const LE = (i: number) => c.line(i).end;
const LEAD = 0.1;

export const cue = {
  gone: w(7, 'gone'),
  raised: w(9, 'raised'),
  black: w(10, 'black'),
  rang: w(11, 'rang'),
  knocks: [LE(14) + 0.12, LE(14) + 0.55, LE(14) + 0.98],
  turned: w(16, 'turned'),
  stretched: w(17, 'stretched'),
  grey: w(22, 'grey'),
  pointed: w(23, 'pointed'),
  grabbed: w(26, 'grabbed'),
  /** hard cut to black right after the last word; then the question on the black screen */
  cut: LE(27) + 0.06,
  question: LE(27) + 0.6,
  end: LE(27) + 3.6,
};

export type ShotId =
  | 'enter' | 'wet' | 'whisper' | 'only' | 'other' | 'points' | 'please' | 'gone' | 'pump' | 'raise' | 'eyes' | 'ring' | 'call'
  | 'died' | 'knocks' | 'voice' | 'behind' | 'mouth' | 'getout' | 'monitor' | 'notwoman' | 'old' | 'reveal' | 'pointmon'
  | 'sign' | 'signclose' | 'grab' | 'save' | 'black';
export type Shot = {id: ShotId; start: number; end: number};

const order: [ShotId, number][] = [
  ['enter', 0],
  ['wet', L(1) - LEAD],
  ['whisper', L(2) - LEAD],
  ['only', L(3) - LEAD],
  ['other', L(4) - LEAD],
  ['points', L(5) - LEAD],
  ['please', L(6) - 0.05],
  ['gone', L(7) - 0.05],
  ['pump', L(8) - LEAD],
  ['raise', L(9) - LEAD],
  ['eyes', L(10) - LEAD],
  ['ring', L(11) - LEAD],
  ['call', L(12) - LEAD],
  ['died', L(13) - 0.05],
  ['knocks', L(14) - LEAD],
  ['voice', L(15) - LEAD],
  ['behind', L(16) - 0.05],
  ['mouth', L(17) - LEAD],
  ['getout', L(18) - LEAD],
  ['monitor', L(19) - LEAD],
  ['notwoman', L(20) - 0.05],
  ['old', L(21) - LEAD],
  ['reveal', L(22) - LEAD],
  ['pointmon', L(23) - 0.05],
  ['sign', L(24) - LEAD],
  ['signclose', L(25) - LEAD],
  ['grab', L(26) - LEAD],
  ['save', L(27) - LEAD],
  ['black', LE(27) + 0.06],
];
export const shots: Shot[] = order.map(([id, start], i) => ({id, start: Math.max(0, start), end: i + 1 < order.length ? order[i + 1][1] : cue.end}));
export const shotAt = (t: number) => shots.find((s) => t >= s.start && t < s.end) ?? shots[shots.length - 1];
export const shotStart = (id: ShotId) => shots.find((s) => s.id === id)!.start;

/** Security-camera shots: shown through the CCTV look (grey, noisy, timestamp), and which camera. */
export const CCTV: Partial<Record<ShotId, {cam: number; label: string}>> = {
  enter: {cam: 1, label: 'CAM 01  ENTRANCE'},
  gone: {cam: 2, label: 'CAM 02  REGISTER'},
  pump: {cam: 4, label: 'CAM 04  PUMP 6'},
  raise: {cam: 4, label: 'CAM 04  PUMP 6'},
  eyes: {cam: 4, label: 'CAM 04  PUMP 6  [ZOOM 4x]'},
  notwoman: {cam: 2, label: 'CAM 02  REGISTER'},
  old: {cam: 2, label: 'CAM 02  REGISTER  [ZOOM 3x]'},
  sign: {cam: 3, label: 'CAM 03  AISLES'},
};
/** Static on the feed when she vanishes (0.5 s from just before "gone"). */
export const staticAt = (t: number) => {
  const a = cue.gone - 0.12;
  return t >= a && t < a + 0.5 ? 1 - Math.max(0, (t - a - 0.38) / 0.12) : 0;
};

// --- the store (x across, z from the back wall -3 to the glass front +4), the forecourt beyond ------------------
type V3 = [number, number, number];
export const NARR: V3 = [-3.55, 0, -1.75]; // behind the counter, facing the doors (+z)
export const WOMAN: V3 = [-3.35, 0, 0.95]; // in front of the counter
export const BEHIND: V3 = [-2.85, 0, -2.45]; // right behind him, by the cigarette rack
export const OLD: V3 = BEHIND; // the old night-shift man stands where she stood: right behind him
export const STORAGE: V3 = [-1.25, 0, -3.0]; // the storage room door in the back wall
export const MONITOR: V3 = [-4.55, 1.08, -1.05];
export const PUMP6: V3 = [3.6, 0, 10.9];
export const AT_PUMP: V3 = [2.2, 0, 9.4];
export const OUTSIDE_DOOR: V3 = [0.45, 0, 4.66]; // just outside the glass, holding the sign against it
export const HEAD = 1.47; // head centre height of a standing figure

/** Her walk in from the forecourt, through the doors, to the counter (the first shot). */
export const walkIn = (t: number): {pos: V3; yaw: number; walk: number} => {
  const u = clamp(t / 4.4);
  const pts: V3[] = [[0.4, 0, 7.5], [0.1, 0, 3.8], [-1.6, 0, 1.6], WOMAN];
  const k = Math.min(2, Math.floor(u * 3));
  const f = u * 3 - k;
  const a = pts[k];
  const b = pts[k + 1];
  const p: V3 = [lerp(a[0], b[0], f), 0, lerp(a[2], b[2], f)];
  const yaw = Math.atan2(b[0] - a[0], b[2] - a[2]); // facing the way she walks (figures face +z at yaw 0)
  return {pos: p, yaw: u >= 1 ? Math.PI : yaw, walk: u < 1 ? t * 5.5 : 0};
};
/** The automatic doors: open (0..1) while she comes in. */
export const doorsOpen = (t: number, shot: ShotId) => (shot === 'enter' ? clamp((t - 0.8) / 0.6) * (1 - clamp((t - 3.4) / 0.7)) : 0);

// --- cameras ----------------------------------------------------------------------------------------
const lerp3 = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const add = (...vs: V3[]): V3 => vs.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0]);
const drift = (t: number, amp: number): V3 => [Math.sin(t * 0.7) * amp, Math.sin(t * 0.9 + 1) * amp * 0.7, 0];
const shake = (t: number, amp: number): V3 => [
  (Math.sin(t * 13.1) * 0.5 + Math.sin(t * 23.7 + 1) * 0.3 + (hash(Math.floor(t * 30)) - 0.5) * 0.2) * amp,
  (Math.sin(t * 11.3 + 2) * 0.5 + Math.sin(t * 19.1) * 0.3) * amp,
  0,
];
const push = (from: Cam, to: Cam, u: number, t: number, amp = 0.003): Cam => {
  const e = easeInOut(u * 0.85 + 0.075);
  const d = drift(t, amp);
  return {pos: add(lerp3(from.pos, to.pos, e), d), target: add(lerp3(from.target, to.target, e), [d[0] * 0.4, d[1] * 0.4, 0]), fov: lerp(from.fov ?? 40, to.fov ?? 40, e), near: 0.02, far: 150};
};
/** The security cameras: fixed, wide; a zoom narrows the view. */
export const CAMS: Record<number, {pos: V3; target: V3; fov: number}> = {
  1: {pos: [3.6, 2.85, 3.7], target: [-1.6, 0.9, 0.4], fov: 74},
  2: {pos: [-5.2, 2.85, 1.9], target: [-3.1, 0.9, -0.5], fov: 80},
  3: {pos: [2.6, 2.85, 0.6], target: [0.45, 1.15, 4.3], fov: 58},
  4: {pos: [6.2, 4.4, 14.6], target: [3.0, 0.9, 10.6], fov: 60},
};

export const cameraAt = (t: number): Cam => {
  const s = shotAt(t);
  const u = clamp((t - s.start) / (s.end - s.start));
  const cc = CCTV[s.id];
  const wh: V3 = [WOMAN[0], HEAD, WOMAN[2]];
  const nh: V3 = [NARR[0], HEAD + 0.08, NARR[2]];
  if (cc) {
    const k = CAMS[cc.cam];
    if (s.id === 'raise') return {pos: k.pos, target: add(AT_PUMP, [0, 1.1, 0]), fov: lerp(34, 26, easeInOut(u)), near: 0.05, far: 150};
    if (s.id === 'eyes') return {pos: k.pos, target: add(AT_PUMP, [0, HEAD, 0]), fov: lerp(9, 7.5, easeInOut(u)), near: 0.05, far: 150};
    if (s.id === 'old') return {pos: k.pos, target: add(BEHIND, [0, HEAD - 0.1, 0]), fov: lerp(24, 18, easeInOut(u)), near: 0.05, far: 150};
    return {pos: k.pos, target: k.target, fov: k.fov, near: 0.05, far: 150};
  }
  switch (s.id) {
    case 'wet': {
      // from her bare, muddy feet in the puddle up to her dripping hair
      const e = easeInOut(u);
      return {pos: add(WOMAN, [0.5, lerp(0.4, 1.4, e), -1.25]), target: add(WOMAN, [0, lerp(0.12, 1.3, e), 0]), fov: 42, near: 0.02, far: 150};
    }
    case 'whisper':
    case 'please':
      return push({pos: add(wh, [0.25, 0.0, -1.6]), target: add(wh, [0, -0.12, 0]), fov: 34}, {pos: add(wh, [0.22, 0.0, -1.4]), target: add(wh, [0, -0.1, 0]), fov: 32}, u, t, 0.0015);
    case 'other':
      return push({pos: add(wh, [-0.35, 0.0, -1.6]), target: add(wh, [0, -0.12, 0]), fov: 34}, {pos: add(wh, [-0.3, 0.0, -1.4]), target: add(wh, [0, -0.1, 0]), fov: 32}, u, t, 0.0015);
    case 'only':
      return push({pos: add(nh, [-0.35, -0.1, 2.2]), target: add(nh, [0, -0.25, 0]), fov: 34}, {pos: add(nh, [-0.32, -0.1, 1.95]), target: add(nh, [0, -0.22, 0]), fov: 32}, u, t, 0.0015);
    case 'points':
      // over her shoulder: she points past him at the storage room door
      // beside her: her arm out, pointing past him at the storage room door
      return push({pos: [-3.0, 1.75, 2.5], target: [-2.2, 1.1, -2.6], fov: 56}, {pos: [-2.95, 1.73, 2.3], target: [-2.1, 1.1, -2.6], fov: 52}, u, t, 0.002);
    case 'ring':
      // his phone face up on the counter, buzzing, the screen lit
      return push({pos: [-3.75, 1.5, -0.6], target: [-3.85, 1.04, -0.95], fov: 36}, {pos: [-3.78, 1.44, -0.66], target: [-3.85, 1.04, -0.95], fov: 34}, u, t, 0.0012);
    case 'call':
    case 'died':
      return push({pos: add(nh, [0.05, -0.06, 2.0]), target: add(nh, [0.1, -0.12, 0]), fov: 34}, {pos: add(nh, [0.05, -0.06, 1.75]), target: add(nh, [0.1, -0.1, 0]), fov: 32}, u, t, 0.0015);
    case 'knocks': {
      const k = cue.knocks.reduce((a, kt) => a + (t >= kt && t < kt + 0.18 ? 1 - (t - kt) / 0.18 : 0), 0);
      return push({pos: add(STORAGE, [-1.3, 1.62, 2.3]), target: add(STORAGE, [0, 1.1, 0]), fov: 40}, {pos: add(STORAGE, [-1.15, 1.6, 2.0]), target: add(STORAGE, [0, 1.1, 0]), fov: 38}, u, t, 0.002 + k * 0.01);
    }
    case 'voice':
      // low, on the strip of light under the door
      // low on the floor: the light under the door, and the shadows of two feet on the other side
      return push({pos: add(STORAGE, [-0.45, 0.42, 1.55]), target: add(STORAGE, [0, 0.1, 0.15]), fov: 42}, {pos: add(STORAGE, [-0.38, 0.38, 1.3]), target: add(STORAGE, [0, 0.1, 0.15]), fov: 40}, u, t, 0.0015);
    case 'behind':
      // over his shoulder as he turns round: she is right there
      return push({pos: add(nh, [-0.35, 0.28, 1.45]), target: add(BEHIND, [0, HEAD - 0.12, 0]), fov: 42}, {pos: add(nh, [-0.3, 0.26, 1.25]), target: add(BEHIND, [0, HEAD - 0.12, 0]), fov: 38}, u, t, 0.002);
    case 'mouth': {
      const bh = add(BEHIND, [0, HEAD, 0]);
      return push({pos: add(bh, [0.1, 0.0, 1.3]), target: add(bh, [0, -0.1, 0]), fov: 32}, {pos: add(bh, [0.08, 0.0, 1.05]), target: add(bh, [0, -0.1, 0]), fov: 30}, u, t, 0.0015);
    }
    case 'getout':
      return {...push({pos: add(nh, [-0.05, -0.05, -1.05]), target: add(nh, [0.08, -0.15, 0]), fov: 40}, {pos: add(nh, [-0.05, -0.05, -1.05]), target: add(nh, [0.08, -0.15, 0]), fov: 40}, u, t, 0.0015), pos: add(nh, [-0.05, -0.05, -1.05], shake(t, 0.012))};
    case 'monitor':
      // over his shoulder to the monitor
      return push({pos: [-3.85, 1.38, -0.42], target: add(MONITOR, [0, 0.06, 0]), fov: 38}, {pos: [-3.95, 1.34, -0.52], target: add(MONITOR, [0, 0.06, 0]), fov: 32}, u, t, 0.0012);
    case 'reveal': {
      // from his eyes: the old man behind the counter, up from the blood on his uniform to the empty eyes
      const e = easeInOut(clamp(u * 1.25));
      const oh = add(OLD, [0, HEAD, 0]);
      return {pos: add(nh, [0.05, 0.12, -0.3]), target: add(oh, [0, lerp(-0.6, -0.05, e), 0]), fov: lerp(54, 48, e), near: 0.02, far: 150};
    }
    case 'pointmon':
      return push({pos: [-3.2, 1.7, -0.95], target: [-3.1, 1.3, -2.3], fov: 50}, {pos: [-3.22, 1.7, -1.05], target: [-3.1, 1.3, -2.3], fov: 48}, u, t, 0.002);
    case 'signclose':
      // through the glass from inside: the sign, her face above it, the forecourt behind her
      return push({pos: add(OUTSIDE_DOOR, [-0.1, 1.25, -2.2]), target: add(OUTSIDE_DOOR, [0, 1.2, 0]), fov: 38}, {pos: add(OUTSIDE_DOOR, [-0.08, 1.25, -1.9]), target: add(OUTSIDE_DOOR, [0, 1.2, 0]), fov: 36}, u, t, 0.0015);
    case 'grab':
      // the grey hand closing on his shoulder
      // over the old man's shoulder: his grey hand on him, his face
      return push({pos: [-1.85, 1.85, -2.45], target: [-3.25, 1.35, -2.05], fov: 50}, {pos: [-1.92, 1.83, -2.42], target: [-3.25, 1.35, -2.05], fov: 48}, u, t, 0.0012);
    case 'save':
      // at his ear: the old man whispering; past them, through the glass, a car pulls up at the pumps
      // side on: the old man at his ear
      // over the old man's shoulder: his mouth at the ear, the attendant's face
      return push({pos: [-3.7, 1.75, -2.8], target: [-3.5, 1.45, -1.75], fov: 42}, {pos: [-3.68, 1.73, -2.76], target: [-3.5, 1.45, -1.75], fov: 40}, u, t, 0.0012);
    default:
      return {pos: [0, 1.6, 3], target: [0, 1.2, 0], fov: 40, near: 0.02, far: 150};
  }
};
