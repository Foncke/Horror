import timingsJson from '../../../projects/speaker/timings.json';
import {Cam} from '../../three/Common';
import {Timings, clamp, easeInOut, hash, lerp, makeCues} from '../../lib/timeline';

export const timings = timingsJson as unknown as Timings;
const VOICES = (timingsJson as unknown as {lines: {start: number; end: number; voice: string}[]}).lines;
const c = makeCues(timings);
const L = (i: number) => c.line(i).start;
const LE = (i: number) => c.line(i).end;
const W = (i: number, p: string, n = 0) => c.word(i, p, n).start;

/** Story beats, from the narration. */
export const cue = {
  wake: W(0, 'talking') - 0.25, // the speaker lights up
  night2: L(12),
  grab: W(18, 'grabbed'),
  unplug: W(18, 'unplugged'),
  dark: W(19, 'disappeared'), // the blue light goes out
  drop: W(22, 'dropped'),
  whisper: L(25),
  footage: L(29),
  later: L(30),
  entered: W(31, 'entered'),
  connected: W(36, 'connected'),
  notif: L(38) - 0.2,
  turn: L(40), // the double turns to the camera
  cut: LE(40) + 0.7,
  end: LE(40) + 0.7 + 3.8,
};
/** Is the speaker talking right now (its ring pulses)? */
export const speaking = (t: number) => VOICES.some((l) => (l.voice === 'speaker' || l.voice === 'both') && t >= l.start - 0.05 && t < l.end + 0.1);

export type SetName = 'flat' | 'outside' | 'black';
export type ShotId =
  | 'speaker' | 'bed' | 'push' | 'says1' | 'alone' | 'check' | 'nobody' | 'history' | 'tired' | 'night2' | 'said' | 'pretend' | 'situp'
  | 'answer' | 'cantsee' | 'grab' | 'off' | 'continues' | 'drop' | 'hallway' | 'outside' | 'call' | 'app' | 'cctv1' | 'cctv2' | 'cctvzoom'
  | 'cctvaway' | 'connect' | 'notif' | 'live' | 'black';
export type Shot = {id: ShotId; set: SetName; start: number; end: number};

const order: [ShotId, SetName, number][] = [
  ['speaker', 'flat', 0], // the smart speaker in the dark: 2:59 ... 3:00, its ring lights up
  ['bed', 'flat', L(1) - 0.15], // him in bed, half awake, the blue light on his face
  ['push', 'flat', L(2) - 0.15], // a slow push in on the ring
  ['says1', 'flat', L(3) - 0.15], // "He's sleeping. You can come out now." -- past the speaker, the closet door ajar
  ['alone', 'flat', L(4) - 0.15], // "I live alone." -- the room, him sitting up
  ['check', 'flat', L(5) - 0.15], // down the hallway with his phone's torch
  ['nobody', 'flat', L(6) - 0.15], // the living room: nobody; the chain on the door
  ['history', 'flat', L(7) - 0.15], // the assistant's activity history: nothing
  ['tired', 'flat', L(11) - 0.15], // morning, coffee, tired
  ['night2', 'flat', L(12) - 0.15], // the next night: 3:00 again
  ['said', 'flat', L(13) - 0.15], // the ring lights up
  ['pretend', 'flat', L(14) - 0.15], // "He's pretending to sleep." -- his eyes wide open in the dark
  ['situp', 'flat', L(15) - 0.15], // he sits bolt upright
  ['answer', 'flat', L(16) - 0.15], // as if answering someone...
  ['cantsee', 'flat', L(17) - 0.15], // "Don't worry. He can't see you." -- the dark doorway
  ['grab', 'flat', L(18) - 0.15], // he grabs it and pulls the plug
  ['off', 'flat', L(19) - 0.15], // the light goes out
  ['continues', 'flat', L(20) - 0.15], // "Why did you turn me off?"
  ['drop', 'flat', L(22) - 0.15], // he drops it
  ['hallway', 'flat', L(23) - 0.15], // the hallway: a whisper from the dark
  ['outside', 'outside', L(26) - 0.15], // outside the building, calling his friend
  ['call', 'outside', L(27) - 0.15], // the call
  ['app', 'outside', L(28) - 0.15], // the camera app
  ['cctv1', 'flat', L(29) - 0.15], // the footage: he comes home alone
  ['cctv2', 'flat', L(30) - 0.15], // five minutes later... someone else comes in
  ['cctvzoom', 'flat', L(32) - 0.15], // zoomed in: his clothes, his face
  ['cctvaway', 'flat', L(35) - 0.15], // never once looks at the camera
  ['connect', 'outside', L(36) - 0.15], // his phone connects to the speaker
  ['notif', 'outside', L(37) - 0.15], // "New voice profile detected."
  ['live', 'flat', L(39) - 0.15], // the live feed: it turns to the camera
  ['black', 'black', cue.cut],
];
export const shots: Shot[] = order.map(([id, set, start], i) => ({id, set, start: Math.max(0, start), end: i + 1 < order.length ? order[i + 1][2] : cue.end}));
export const shotAt = (t: number) => shots.find((s) => t >= s.start && t < s.end) ?? shots[shots.length - 1];
export const shotOf = (id: ShotId) => shots.find((s) => s.id === id)!;

/** Phone screens (HTML), and the security-camera shots (the CCTV look). */
export const PHONE: ShotId[] = ['history', 'call', 'app', 'connect', 'notif'];
export const isPhone = (s: ShotId) => PHONE.includes(s);
export const CCTV: ShotId[] = ['cctv1', 'cctv2', 'cctvzoom', 'cctvaway', 'live'];
export const isCctv = (s: ShotId) => CCTV.includes(s);

// --- the apartment ------------------------------------------------------------------------------------------------
// bedroom x -2..2, z -2..2; hallway x 2..7, z 0.8..1.8; living room x 7..12, z -2..3 (front door in its east wall)
type V3 = [number, number, number];
export const H = 2.5;
export const BED = {x: -1.0, z: 0, len: 2.0, wid: 1.4}; // headboard on the west wall (x = -2)
export const STAND: V3 = [-1.72, 0, -1.12];
export const SPEAKER: V3 = [-1.64, 0.505, -1.08];
export const CLOCK: V3 = [-1.79, 0.505, -1.24];
/** Lying in bed (head on the pillow, face up), or sitting up against the headboard facing the room (+x). */
export const LIE: V3 = [-0.25, 0.6, 0];
export const SIT: V3 = [-1.55, 0.04, 0];
export const HEAD_SIT: V3 = [-1.55, 1.48, 0];
export const BED_DOOR = {x: 2, z: 1.3};
export const FRONT_DOOR: V3 = [12, 0, 0.5];
/** The living-room camera, high in the corner by the hallway, looking at the front door. */
export const CAM_POS: V3 = [7.25, 2.35, 2.75];
/** The footage: he comes in, crosses the room and goes down the hallway; five minutes later, it does the same. */
export const WALK_IN: V3[] = [[11.4, 0, 0.5], [9.6, 0, 0.45], [7.8, 0, 0.55], [7.2, 0, 1.3], [6.0, 0, 1.3]];
export const walkPos = (u: number): V3 => {
  const n = WALK_IN.length - 1;
  const k = Math.min(n - 1, Math.floor(u * n));
  const f = u * n - k;
  const a = WALK_IN[k];
  const b = WALK_IN[k + 1];
  return [lerp(a[0], b[0], f), 0, lerp(a[2], b[2], f)];
};
/** The live feed at the end: it stands in the middle of his living room, its back to the camera, then turns. */
export const DOUBLE_LIVE: V3 = [9.3, 0, 0.6];
export const turnAt = (t: number) => easeInOut(clamp((t - cue.turn - 0.2) / 1.6));
export const OUTSIDE: V3 = [60, 0, 0];

// --- cameras ---------------------------------------------------------------------------------------------------------
const lerp3 = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const add = (...vs: V3[]): V3 => vs.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0]);
const drift = (t: number, amp: number): V3 => [Math.sin(t * 0.7) * amp, Math.sin(t * 0.9 + 1) * amp * 0.7, 0];
const push = (from: Cam, to: Cam, u: number, t: number, amp = 0.0015): Cam => {
  const e = easeInOut(u * 0.9 + 0.05);
  const d = drift(t, amp);
  return {pos: add(lerp3(from.pos, to.pos, e), d), target: add(lerp3(from.target, to.target, e), [d[0] * 0.4, d[1] * 0.4, 0]), fov: lerp(from.fov ?? 40, to.fov ?? 40, e), near: 0.02, far: 200};
};
export const hand = (t: number, amp: number): V3 => [
  (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 3.7 + 1) * 0.25 + (hash(Math.floor(t * 20)) - 0.5) * 0.06) * amp,
  (Math.sin(t * 1.1 + 2) * 0.6 + Math.sin(t * 4.1) * 0.2) * amp,
  0,
];
/** The security camera: fixed, wide, a little fish-eye; the zoom is digital (a narrower fov). */
const SEC: Cam = {pos: CAM_POS, target: [10.2, 0.9, 0.6], fov: 72, near: 0.05, far: 60};

export const cameraAt = (t: number): Cam => {
  const s = shotAt(t);
  const u = clamp((t - s.start) / (s.end - s.start));
  const spk = add(SPEAKER, [0, 0.09, 0]);
  switch (s.id) {
    case 'speaker':
      // extreme close: the speaker on the nightstand in the dark, the clock beside it
      return push({pos: add(spk, [0.6, 0.24, 0.12]), target: add(spk, [-0.05, -0.01, -0.06]), fov: 32}, {pos: add(spk, [0.46, 0.19, 0.09]), target: add(spk, [-0.05, -0.01, -0.06]), fov: 29}, u, t, 0.0006);
    case 'bed':
      // over the foot of the bed: him lying there, the blue glow on his face
      return push({pos: [-0.45, 1.75, 0.15], target: [-1.62, 0.66, 0], fov: 38}, {pos: [-0.55, 1.68, 0.12], target: [-1.62, 0.66, 0], fov: 35}, u, t, 0.001);
    case 'push':
    case 'said':
      return push({pos: add(spk, [0.85, 0.35, 0.2]), target: add(spk, [-0.04, -0.01, -0.05]), fov: 32}, {pos: add(spk, [0.5, 0.2, 0.12]), target: add(spk, [-0.04, -0.01, -0.05]), fov: 28}, u, t, 0.0008);
    case 'says1':
      // past the glowing speaker to the closet door, left ajar on the dark
      return push({pos: [-1.83, 0.78, -1.52], target: [-0.3, 0.55, 2.0], fov: 52}, {pos: [-1.82, 0.8, -1.5], target: [-0.3, 0.62, 2.0], fov: 46}, u, t, 0.001);
    case 'alone':
      return push({pos: [1.75, 1.75, -1.75], target: [-1.3, 0.8, 0.2], fov: 52}, {pos: [1.6, 1.72, -1.6], target: [-1.3, 0.8, 0.2], fov: 50}, u, t, 0.0015);
    case 'check':
      // behind him down the hallway, his torch beam ahead
      return push({pos: [6.7, 1.55, 1.45], target: [3.0, 1.15, 1.25], fov: 50}, {pos: [6.6, 1.55, 1.45], target: [3.6, 1.15, 1.25], fov: 48}, u, t, 0.003);
    case 'nobody':
      // the living room: the beam crosses an empty room to the chained front door
      return push({pos: [7.4, 1.65, 2.3], target: [11.5, 1.1, 0.2], fov: 52}, {pos: [7.6, 1.65, 2.1], target: [11.8, 1.2, 0.6], fov: 50}, u, t, 0.002);
    case 'tired':
      // morning in the kitchen corner: coffee, red eyes
      return push({pos: [10.9, 1.6, 0.7], target: [9.35, 1.2, -0.9], fov: 40}, {pos: [10.7, 1.6, 0.5], target: [9.35, 1.22, -0.9], fov: 38}, u, t, 0.001);
    case 'night2':
      // wide from the doorway: the dark bedroom, the speaker's ring lighting up
      return push({pos: [1.8, 1.65, 1.6], target: [-1.5, 0.6, -0.8], fov: 50}, {pos: [1.55, 1.62, 1.4], target: [-1.5, 0.6, -0.8], fov: 46}, u, t, 0.0015);
    case 'pretend':
      // his face on the pillow, eyes wide open, lit blue
      return push({pos: [-0.85, 1.55, 0.1], target: [-1.66, 0.68, 0], fov: 30}, {pos: [-0.95, 1.45, 0.08], target: [-1.66, 0.68, 0], fov: 27}, u, t, 0.0008);
    case 'off':
      // the speaker in his hands: the ring goes out
      return push({pos: [-0.35, 1.22, 0.1], target: [-1.2, 0.98, -0.12], fov: 42}, {pos: [-0.45, 1.2, 0.08], target: [-1.2, 0.98, -0.12], fov: 40}, u, t, 0.001);
    case 'situp':
    case 'continues':
      // him sitting up, from across the bed
      return push({pos: [0.55, 1.55, 0.6], target: add(HEAD_SIT, [0, -0.15, 0]), fov: 34}, {pos: [0.4, 1.53, 0.5], target: add(HEAD_SIT, [0, -0.15, 0]), fov: 32}, u, t, 0.001);
    case 'answer':
      // the speaker glowing in the foreground, him behind it, looking to the doorway
      return push({pos: add(spk, [-0.05, 0.32, -0.3]), target: [1.0, 0.75, 1.0], fov: 54}, {pos: add(spk, [-0.02, 0.32, -0.26]), target: [1.5, 0.8, 1.2], fov: 50}, u, t, 0.001);
    case 'cantsee': {
      // what he sees: the doorway into the dark hallway; a slow creep towards it
      const h = hand(t, 0.002);
      return push({pos: add(HEAD_SIT, [0.3, 0, 0.1], h), target: [2.3, 1.1, 1.3], fov: 44}, {pos: add(HEAD_SIT, [0.7, -0.02, 0.25], h), target: [2.4, 1.1, 1.3], fov: 40}, u, t, 0.001);
    }
    case 'grab':
      // close on the speaker: his hand comes down on it and snatches it away, the plug pulled from the wall
      return push({pos: add(spk, [0.5, 0.24, 0.4]), target: add(spk, [0, 0.02, 0]), fov: 36}, {pos: add(spk, [0.46, 0.22, 0.37]), target: add(spk, [0, 0.04, 0]), fov: 35}, u, t, 0.0008);
    case 'drop':
      return push({pos: [0.3, 0.75, -0.55], target: [-0.7, 0.12, -1.25], fov: 46}, {pos: [0.25, 0.72, -0.6], target: [-0.7, 0.12, -1.25], fov: 44}, u, t, 0.001);
    case 'hallway':
      // the hallway from his bedroom door: a slow push into the dark (owner: empty hallway, distant whisper, slow move)
      return push({pos: [1.6, 1.6, 1.3], target: [7.5, 1.15, 1.3], fov: 44}, {pos: [2.6, 1.58, 1.3], target: [7.5, 1.15, 1.3], fov: 40}, u, t, 0.0015);
    case 'outside':
      // outside the building at night, under the street lamp
      return push({pos: add(OUTSIDE, [1.6, 1.5, 4.2]), target: add(OUTSIDE, [0, 1.3, 1.0]), fov: 40}, {pos: add(OUTSIDE, [1.3, 1.5, 3.6]), target: add(OUTSIDE, [0, 1.35, 1.0]), fov: 38}, u, t, 0.0015);
    case 'cctv1':
    case 'cctv2':
    case 'cctvaway':
      return SEC;
    case 'cctvzoom': {
      // a digital zoom on its face (the camera never moves)
      // the zoom follows its head along the walk
      const k = easeInOut(clamp(u * 1.4));
      const p = walkPos(footageWalk(t, 'cctvzoom'));
      return {...SEC, target: [lerp(10.2, p[0], k), lerp(0.9, 1.3, k), lerp(0.6, p[2], k)], fov: lerp(72, 32, k)};
    }
    case 'live': {
      const k = easeInOut(clamp((t - cue.turn) / 2.2));
      return {...SEC, target: [lerp(10.2, DOUBLE_LIVE[0], k), lerp(0.9, 1.4, k), lerp(0.6, DOUBLE_LIVE[2], k)], fov: lerp(72, 34, k)};
    }
    default:
      return {pos: [1.6, 1.6, 1.4], target: [-1.5, 0.7, -0.5], fov: 46, near: 0.02, far: 200};
  }
};

/** Where the figure is in each footage shot (time along its walk, 0..1). */
export const footageWalk = (t: number, id: ShotId) => {
  if (id === 'cctv1') return clamp((t - shotOf('cctv1').start - 0.45) / 3.6);
  if (id === 'cctv2') return clamp((t - cue.entered + 0.2) / 3.8);
  if (id === 'cctvzoom') return 0.28 + 0.06 * clamp((t - shotOf('cctvzoom').start) / 5);
  if (id === 'cctvaway') return lerp(0.34, 1, clamp((t - shotOf('cctvaway').start) / 2.4));
  return 0;
};
