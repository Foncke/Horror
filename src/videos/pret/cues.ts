import timingsJson from '../../../projects/pret/timings.json';
import {Cam} from '../../three/Common';
import {Timings, clamp, easeInOut, hash, lerp, makeCues} from '../../lib/timeline';
import {PretPose, headLocal} from './Pret';

export const timings = timingsJson as unknown as Timings;
const c = makeCues(timings);
const L = (i: number) => c.line(i).start;
const LE = (i: number) => c.line(i).end;
const W = (i: number, p: string, n = 0) => c.word(i, p, n).start;

/** Story beats, from the narration. */
export const cue = {
  ghost: W(0, 'ghost'),
  tower: W(0, 'tower'),
  mouth0: W(0, 'mouth'),
  title: L(1),
  pret1: W(1, 'pret'),
  greedy: W(3, 'greedy'),
  cruel: W(3, 'cruel'),
  raised: W(3, 'raised'),
  tall: W(4, 'tall'),
  thin: W(4, 'thin'),
  neck: W(4, 'neck'),
  sky: W(4, 'sky'),
  mouth: W(4, 'mouth'),
  needle: W(4, 'needle'),
  imagine: L(5),
  but5: W(5, 'but'),
  temple: L(6),
  trapped: W(6, 'trapped'),
  torment: W(6, 'torment'),
  once: L(7),
  gates: W(7, 'gates'),
  open: W(7, 'open'),
  ret: W(7, 'return'),
  begging: W(7, 'begging'),
  merit: L(8),
  dedicate: W(8, 'dedicate'),
  hoping: W(8, 'hoping'),
  next: L(9),
  scream: LE(9) + 0.05, // "...in the middle of the night." -- the scream, far off
  remember: L(10),
  because: L(11),
  rest: W(11, 'rest'),
  cut: LE(11) + 0.42, // the head comes down at us; cut to black
  end: LE(11) + 0.42 + 4.4, // the question on black
};

export type SetName = 'forest' | 'sins' | 'temple' | 'hell' | 'black';
export type ShotId =
  | 'forest' | 'shadow' | 'tower' | 'tinymouth' | 'title' | 'legs' | 'wanders' | 'greedy' | 'cruel' | 'parents' | 'reveal' | 'ribs'
  | 'neck' | 'face' | 'needle' | 'hunger' | 'futile' | 'temple' | 'gate' | 'torment' | 'moon' | 'hellgate' | 'procession' | 'begging'
  | 'merit' | 'offerings' | 'watching' | 'night' | 'approach' | 'lunge' | 'black';
export type Shot = {id: ShotId; set: SetName; start: number; end: number};

const order: [ShotId, SetName, number][] = [
  ['forest', 'forest', 0], // a dark forest, mist, a slow push
  ['shadow', 'forest', cue.ghost - 0.25], // a gigantic shadow rises behind the trees
  ['tower', 'forest', cue.tower - 0.2], // from the forest floor: it towers over the trees
  ['tinymouth', 'forest', cue.mouth0 - 0.12], // its tiny mouth
  ['title', 'forest', cue.title - 0.15], // wide: it walks through the mist -- PRET
  ['legs', 'forest', L(2) - 0.15], // its legs stride past through the ferns
  ['wanders', 'forest', W(2, 'condemned') - 0.25], // walking away into the mist
  ['greedy', 'sins', cue.greedy - 0.25], // a man hoarding gold and rice
  ['cruel', 'sins', cue.cruel - 0.25], // a man knocking a beggar's bowl away
  ['parents', 'sins', W(3, 'those') - 0.2], // a son's hand raised over his old mother
  ['reveal', 'forest', L(4) - 0.15], // "extremely tall": the whole of it, from below
  ['ribs', 'forest', cue.thin - 0.35], // "frighteningly thin": up its ribs
  ['neck', 'forest', cue.neck - 0.2], // "a neck that stretches high into the sky"
  ['face', 'forest', cue.mouth - 0.6], // its face, the sunken eyes
  ['needle', 'forest', cue.needle - 0.3], // the mouth, no bigger than the eye of a needle
  ['hunger', 'forest', cue.imagine - 0.15], // it tears at a banana tree
  ['futile', 'forest', cue.but5 - 0.25], // the food to its mouth: it cannot eat
  ['temple', 'temple', cue.temple - 0.15], // a lonely temple at night
  ['gate', 'temple', cue.trapped - 0.25], // a silhouette beyond the temple gates
  ['torment', 'temple', cue.torment - 0.6], // its face in torment
  ['moon', 'temple', cue.once - 0.15], // the moon of the tenth month, red
  ['hellgate', 'hell', cue.gates - 0.35], // the gates of hell open
  ['procession', 'hell', W(7, 'and') - 0.2], // the Pret walk out through the red mist
  ['begging', 'temple', cue.begging - 0.3], // hands reaching over the temple wall
  ['merit', 'temple', cue.merit - 0.15], // villagers kneel with offerings
  ['offerings', 'temple', cue.dedicate - 0.25], // candles, incense, food for the dead
  ['watching', 'temple', cue.hoping - 0.2], // beyond the gate, it watches
  ['night', 'forest', cue.next - 0.15], // the forest at night, still; the scream
  ['approach', 'forest', cue.remember - 0.15], // slowly towards the gigantic shadow
  ['lunge', 'forest', cue.rest - 0.25], // its head comes down at us
  ['black', 'black', cue.cut],
];
export const shots: Shot[] = order.map(([id, set, start], i) => ({id, set, start: Math.max(0, start), end: i + 1 < order.length ? order[i + 1][2] : cue.end}));
export const shotAt = (t: number) => shots.find((s) => t >= s.start && t < s.end) ?? shots[shots.length - 1];
export const shotOf = (id: ShotId) => shots.find((s) => s.id === id)!;
const uOf = (t: number, id: ShotId) => {
  const s = shotOf(id);
  return clamp((t - s.start) / (s.end - s.start));
};

/** Glitches on the sudden cuts (held 3-5 frames, never single-frame blips). */
export const GLITCHES: [number, number][] = [
  [shotOf('tinymouth').start, 0.08],
  [shotOf('greedy').start, 0.07],
  [shotOf('cruel').start, 0.06],
  [shotOf('parents').start, 0.07],
  [shotOf('reveal').start, 0.06],
  [shotOf('needle').start, 0.08],
  [shotOf('torment').start, 0.07],
  [shotOf('hellgate').start, 0.08],
  [cue.scream + 0.1, 0.1],
  [shotOf('lunge').start, 0.06],
];
export const glitchAt = (t: number) => {
  for (const [a, d] of GLITCHES) if (t >= a && t < a + d) return 1 - ((t - a) / d) * 0.5;
  return 0;
};

// --- where it is, and how it stands, shot by shot ---------------------------------------------------------------
type V3 = [number, number, number];
export type PretPlace = {pos: V3; yaw: number; pose: PretPose};
const add = (...vs: V3[]): V3 => vs.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0]);
const lerp3 = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const yawTo = (from: V3, to: V3) => Math.atan2(to[0] - from[0], to[2] - from[2]);
/** Slow walk: one stride every ~2.6 s (it is huge), so the phase runs at ~2.4 rad/s. */
const WALK = 2.4;

/** Where it stands in each shot (world), its facing and its pose. */
export const pretAt = (t: number, id: ShotId): PretPlace | null => {
  const u = uOf(t, id);
  switch (id) {
    case 'shadow': {
      // far beyond the trees, rising into view as it walks out of a hollow
      const p: V3 = [-3.6, lerp(-5.5, 0, easeInOut(clamp((t - shotOf('shadow').start) / 1.5))), -30];
      return {pos: p, yaw: 0.15, pose: {t, walk: t * WALK, stride: 0.22, neckBend: 0.35, headPitch: 0.2, eyes: 0.9}};
    }
    case 'tower':
      return {pos: [2.5, 0, lerp(-36, -33, u)], yaw: 0.05, pose: {t, walk: t * WALK, stride: 0.25, neckBend: 0.5, headPitch: 0.45, eyes: 1}};
    case 'tinymouth':
    case 'face':
    case 'needle':
      return {pos: [0, 0, -20], yaw: 0, pose: {t, neckBend: 0.62, headPitch: 0.3, eyes: id === 'face' ? 1 : 0.9, strain: id === 'needle' ? 0.6 + 0.4 * Math.sin(t * 7) : 0.2, armL: 0.06, armR: 0.06}};
    case 'title':
      return {pos: [lerp(-9, -3, u), 0, -34], yaw: Math.PI / 2 - 0.25, pose: {t, walk: t * WALK, stride: 0.28, neckBend: 0.55, headPitch: 0.35, eyes: 0.8}};
    case 'legs':
      return {pos: [lerp(-7, 7, u), 0, -3.8], yaw: Math.PI / 2, pose: {t, walk: t * WALK * 1.1, stride: 0.34, eyes: 0.8}};
    case 'wanders':
      return {pos: [lerp(1, 2, u), 0, lerp(-10, -19, u)], yaw: Math.PI + 0.12, pose: {t, walk: t * WALK, stride: 0.3, neckBend: 0.5, eyes: 0.8}};
    case 'reveal':
    case 'ribs':
    case 'neck':
      return {pos: [0, 0, -20], yaw: 0, pose: {t, neckBend: id === 'neck' ? 0.3 : 0.55, headPitch: id === 'neck' ? 0.25 : 0.55, eyes: 1, armL: 0.06, armR: 0.08, curl: 0.45}};
    case 'hunger': {
      // crouched by the banana trees, its right hand closing round a bunch and tearing it away
      const reach = easeInOut(clamp((t - shotOf('hunger').start) / 1.6));
      return {pos: [0, 0, -12], yaw: 0.25, pose: {t, kneel: 0.55, neckBend: 0.7, headPitch: 0.5, armR: lerp(-0.4, -1.15, reach), elbowR: lerp(-0.2, -0.5, reach), outR: 0.2, curl: lerp(0.2, 0.95, clamp((t - shotOf('hunger').start - 1.4) / 0.6)), eyes: 1}};
    }
    case 'futile':
      // its hand at its face, pressing food at a mouth that cannot open
      return {pos: [0, 0, -12], yaw: 0.25, pose: {t, kneel: 0.55, neckBend: 0.75, headPitch: 0.1, armR: -2.05, elbowR: -1.75, outR: -0.05, curl: 0.9, armL: -0.5, elbowL: -0.6, eyes: 1, strain: 0.7 + 0.3 * Math.sin(t * 9)}};
    case 'temple':
      return {pos: [-14, 0, 46], yaw: Math.PI - 0.4, pose: {t, neckBend: 0.5, headPitch: 0.6, eyes: 0.7}};
    case 'gate':
      return {pos: [1.5, 0, 36], yaw: Math.PI, pose: {t, neckBend: 0.6, headPitch: 0.75, eyes: 0.8, armL: 0.05, armR: 0.05}};
    case 'watching':
      return {pos: [7.5, 0, 26], yaw: Math.PI - 0.3, pose: {t, neckBend: 0.75, headPitch: 0.45, eyes: 1, armL: 0.05, armR: 0.05}};
    case 'torment':
      return {pos: [1.5, 0, 36], yaw: Math.PI, pose: {t, neckBend: 0.6, headPitch: 0.25, headYaw: Math.sin(t * 1.7) * 0.12, eyes: 1, strain: 0.8 + 0.2 * Math.sin(t * 11)}};
    case 'begging':
      // bent over the temple wall, both hands reaching into the courtyard
      return {pos: [7, 0, 14.2], yaw: Math.PI, pose: {t, kneel: 0.35, hunch: 0.75, neckBend: 0.9, headPitch: 0.6, armL: -0.95, armR: -1.05, elbowL: -0.35, elbowR: -0.3, outL: 0.12, outR: 0.1, curl: lerp(0.2, 0.7, 0.5 + 0.5 * Math.sin(t * 1.3)), eyes: 1}};
    case 'approach':
      return {pos: [0, 0, -32], yaw: 0, pose: {t, neckBend: 0.5, headPitch: 0.45, eyes: lerp(0.4, 1, u), armL: 0.06, armR: 0.06}};
    case 'lunge': {
      // the neck bends right down, the head swinging in at the camera
      const k = easeInOut(clamp((t - shotOf('lunge').start) / 0.75));
      return {pos: [0, 0, -12], yaw: 0, pose: {t, neckBend: lerp(0.6, 1.6, k), headPitch: lerp(0.4, 0.15, k), hunch: lerp(0.22, 0.55, k), eyes: 1, strain: 1}};
    }
    default:
      return null;
  }
};

/** Many of them, in the red mist beyond the gates of hell. */
export const PROCESSION: {pos: V3; yaw: number; phase: number; s: number}[] = Array.from({length: 7}, (_, i) => ({
  pos: [(i % 2 ? -1 : 1) * (2.5 + hash(i * 3.3) * 6), 0, 3 + i * 2.2],
  yaw: (hash(i * 7.1) - 0.5) * 0.4,
  phase: hash(i * 5.7) * 6,
  s: 0.75 + hash(i * 1.9) * 0.3,
}));

/** Its head (world) in a shot, for cameras that look it in the face. */
export const headWorld = (pl: PretPlace): V3 => {
  const h = headLocal(pl.pose);
  const cy = Math.cos(pl.yaw);
  const sy = Math.sin(pl.yaw);
  return [pl.pos[0] + h[0] * cy + h[2] * sy, pl.pos[1] + h[1], pl.pos[2] - h[0] * sy + h[2] * cy];
};
const facing = (pl: PretPlace, d: number, up: number, side = 0): V3 => {
  const h = headWorld(pl);
  return [h[0] + Math.sin(pl.yaw) * d + Math.cos(pl.yaw) * side, h[1] + up, h[2] + Math.cos(pl.yaw) * d - Math.sin(pl.yaw) * side];
};

// --- cameras ---------------------------------------------------------------------------------------------------
const drift = (t: number, amp: number): V3 => [Math.sin(t * 0.7) * amp, Math.sin(t * 0.9 + 1) * amp * 0.7, 0];
const push = (from: Cam, to: Cam, u: number, t: number, amp = 0.004): Cam => {
  const e = easeInOut(u * 0.9 + 0.05);
  const d = drift(t, amp);
  return {pos: add(lerp3(from.pos, to.pos, e), d), target: add(lerp3(from.target, to.target, e), [d[0] * 0.4, d[1] * 0.4, 0]), fov: lerp(from.fov ?? 40, to.fov ?? 40, e), near: 0.05, far: 260};
};
/** A small shake for the lunge. */
const shake = (t: number, amp: number): V3 => [(hash(Math.floor(t * 30)) - 0.5) * amp, (hash(Math.floor(t * 30) + 7) - 0.5) * amp, 0];

export const cameraAt = (t: number): Cam => {
  const s = shotAt(t);
  const u = clamp((t - s.start) / (s.end - s.start));
  const pl = pretAt(t, s.id);
  switch (s.id) {
    case 'forest':
      return push({pos: [0.4, 1.7, 10], target: [0, 3.5, -30], fov: 50}, {pos: [0.2, 1.75, 5.5], target: [0.5, 4.5, -30], fov: 46}, u, t, 0.006);
    case 'shadow':
      return push({pos: [0, 1.4, 4.5], target: [-3.2, 11, -30], fov: 50}, {pos: [0, 1.4, 3.6], target: [-3.4, 12.5, -30], fov: 40}, u, t, 0.004);
    case 'tower':
      return push({pos: [1.0, 0.5, -10], target: [2.5, 10.5, -34], fov: 58}, {pos: [1.0, 0.45, -11.5], target: [2.5, 11.5, -34], fov: 56}, u, t, 0.004);
    case 'tinymouth': {
      const h = headWorld(pl!);
      return push({pos: facing(pl!, 3.4, -0.45), target: add(h, [0, -0.35, 0]), fov: 24}, {pos: facing(pl!, 2.9, -0.45), target: add(h, [0, -0.4, 0]), fov: 20}, u, t, 0.002);
    }
    case 'title':
      return push({pos: [10, 2.2, -8], target: [-6, 7, -34], fov: 52}, {pos: [9, 2.4, -10], target: [-4, 7.5, -34], fov: 50}, u, t, 0.005);
    case 'legs':
      return push({pos: [1.5, 0.55, 6.5], target: [0, 3.4, -3.8], fov: 58}, {pos: [1.3, 0.55, 5.9], target: [0, 3.6, -3.8], fov: 57}, u, t, 0.004);
    case 'wanders':
      return push({pos: [-1.5, 1.8, 6], target: [1.5, 7, -16], fov: 50}, {pos: [-1.2, 1.8, 4.5], target: [2, 7.5, -18], fov: 48}, u, t, 0.005);
    case 'greedy':
      return push({pos: [0.9, 1.0, 1.4], target: [0, 0.45, -0.15], fov: 38}, {pos: [0.75, 0.95, 1.15], target: [0, 0.45, -0.15], fov: 36}, u, t, 0.002);
    case 'cruel':
      return push({pos: [0.1, 1.0, 2.7], target: [-0.1, 0.75, -0.5], fov: 50}, {pos: [0.1, 1.0, 2.4], target: [-0.1, 0.75, -0.5], fov: 48}, u, t, 0.002);
    case 'parents':
      return push({pos: [1.8, 0.75, 1.8], target: [-0.1, 1.15, -0.5], fov: 46}, {pos: [1.6, 0.75, 1.55], target: [-0.1, 1.2, -0.5], fov: 44}, u, t, 0.002);
    case 'reveal':
      return push({pos: [0.5, 0.5, -9.0], target: [0, 9, -20], fov: 66}, {pos: [0.5, 0.5, -10.0], target: [0, 10, -20], fov: 64}, u, t, 0.003);
    case 'ribs':
      return push({pos: [0.8, 7.2, -14.8], target: [0, 7.0, -19.4], fov: 38}, {pos: [0.8, 8.4, -14.8], target: [0, 8.7, -19.4], fov: 36}, u, t, 0.002);
    case 'neck': {
      const h = headWorld(pl!);
      return push({pos: [2.2, 9.6, -12.5], target: [0, 10.4, -19], fov: 44}, {pos: [2.2, 10.6, -12.8], target: add(h, [0, -0.3, 0]), fov: 42}, u, t, 0.002);
    }
    case 'face': {
      const h = headWorld(pl!);
      return push({pos: facing(pl!, 4.6, -0.3, 0.3), target: add(h, [0, -0.15, 0]), fov: 28}, {pos: facing(pl!, 4.0, -0.3, 0.25), target: add(h, [0, -0.15, 0]), fov: 26}, u, t, 0.0015);
    }
    case 'needle': {
      const h = headWorld(pl!);
      return push({pos: facing(pl!, 2.4, -0.55), target: add(h, [0, -0.5, 0]), fov: 16}, {pos: facing(pl!, 2.0, -0.55), target: add(h, [0, -0.5, 0]), fov: 13}, u, t, 0.001);
    }
    case 'hunger':
      return push({pos: [7.5, 2.4, -1.0], target: [0.3, 4.2, -11], fov: 54}, {pos: [7.0, 2.4, -1.8], target: [0.3, 4.4, -11], fov: 52}, u, t, 0.004);
    case 'futile': {
      const h = headWorld(pl!);
      return push({pos: facing(pl!, 4.2, -0.6, 1.3), target: add(h, [0, -0.6, 0]), fov: 34}, {pos: facing(pl!, 3.7, -0.6, 1.1), target: add(h, [0, -0.6, 0]), fov: 32}, u, t, 0.002);
    }
    case 'temple':
      return push({pos: [16, 2.2, 30], target: [0, 4, -10], fov: 46}, {pos: [14, 2.3, 26], target: [0, 4, -10], fov: 44}, u, t, 0.004);
    case 'gate':
      return push({pos: [0.3, 1.55, -2.5], target: [1, 6, 30], fov: 46}, {pos: [0.3, 1.55, 0.5], target: [1, 6.5, 30], fov: 42}, u, t, 0.003);
    case 'torment': {
      const h = headWorld(pl!);
      return push({pos: facing(pl!, 4.4, -0.3, -0.3), target: add(h, [0, -0.2, 0]), fov: 28}, {pos: facing(pl!, 3.9, -0.3, -0.25), target: add(h, [0, -0.2, 0]), fov: 26}, u, t, 0.002);
    }
    case 'moon':
      return push({pos: [8, 1.6, 14], target: [-14, 39, -60], fov: 40}, {pos: [8, 1.6, 14], target: [-14, 40, -60], fov: 30}, u, t, 0.002);
    case 'hellgate':
      return push({pos: [0.5, 2.0, 30], target: [0, 8, 0], fov: 50}, {pos: [0.4, 1.9, 24], target: [0, 8, 0], fov: 50}, u, t, 0.004);
    case 'procession':
      return push({pos: [9, 1.3, 26], target: [0, 6, -10], fov: 52}, {pos: [8, 1.3, 23], target: [0, 6.5, -10], fov: 50}, u, t, 0.004);
    case 'begging':
      return push({pos: [2.0, 1.3, 1.0], target: [7, 5.5, 12], fov: 60}, {pos: [2.4, 1.35, 3.0], target: [7, 5.8, 12], fov: 58}, u, t, 0.003);
    case 'merit':
      return push({pos: [4.5, 1.6, 3.2], target: [0, 0.8, -3.2], fov: 44}, {pos: [3.8, 1.5, 2.4], target: [0, 0.8, -3.4], fov: 42}, u, t, 0.003);
    case 'offerings':
      return push({pos: [0.8, 1.0, -1.9], target: [0, 0.45, -3.4], fov: 36}, {pos: [0.65, 0.95, -2.3], target: [0, 0.45, -3.4], fov: 34}, u, t, 0.0015);
    case 'watching':
      return push({pos: [-1.6, 1.3, -1.0], target: [6.5, 9, 26], fov: 42}, {pos: [-1.4, 1.35, 1.2], target: [6.8, 10.5, 26], fov: 34}, u, t, 0.002);
    case 'night':
      return push({pos: [-2, 1.6, 6], target: [0, 3, -30], fov: 48}, {pos: [-2, 1.6, 6], target: [0, 9, -30], fov: 48}, u, t, 0.004);
    case 'approach':
      return push({pos: [0, 1.7, 8], target: [0, 9, -32], fov: 46}, {pos: [0, 2.6, -14], target: [0, 12, -32], fov: 44}, u, t, 0.004);
    case 'lunge': {
      const h = headWorld(pl!);
      return {pos: add([0.3, 3.2, -4], shake(t, 0.04)), target: add(h, [0, -0.25, 0]), fov: 40, near: 0.05, far: 260};
    }
    default:
      return {pos: [0, 1.6, 6], target: [0, 4, -20], fov: 45, near: 0.05, far: 260};
  }
};
