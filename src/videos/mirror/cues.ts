import timingsJson from '../../../projects/mirror/timings.json';
import {Cam} from '../../three/Common';
import {Timings, clamp, easeInOut, hash, lerp, makeCues} from '../../lib/timeline';

export const timings = timingsJson as unknown as Timings;
const c = makeCues(timings);
const L = (i: number) => c.line(i).start;
const LE = (i: number) => c.line(i).end;
const W = (i: number, prefix: string) => c.word(i, prefix).start;

/** Story beats, from the narration. */
export const cue = {
  appear: W(0, 'woman') - 0.2, // "...a woman appeared outside my bedroom window."
  shutter: LE(5) - 0.1, // he takes the picture
  photo: L(6) - 0.2, // "But when I checked my phone..."
  clock: W(7, '3') + 0.05, // the clock turns to 3:00
  closer: L(9), // "But this time, she was closer to the glass."
  mouth: W(10, 'opened'), // "Her mouth slowly opened."
  fog: W(11, 'then') - 0.2, // the condensation spreads over the glass
  write: L(12) - 1.1, // the letters are drawn, one stroke after another
  written: LE(12) + 0.6,
  ran: L(13), // he runs out of the room
  momIn: L(14) + 0.2, // she comes running in
  pale: W(16, 'pale'), // the colour drains from her face
  turn: L(19) + 0.1, // he turns round to face the glass
  twins: W(21, 'two'), // "there were two mothers"
  smile: W(22, 'smiling') - 0.3, // her smile widens
  cut: LE(22) + 1.6, // hold the reflection, then complete darkness
  end: LE(23) + 2.6,
};

export type ShotId =
  | 'tower' | 'glass' | 'down' | 'wake' | 'herface' | 'twoshot' | 'raise' | 'checkphone' | 'stillthere' | 'clock'
  | 'again' | 'closer' | 'mouth' | 'hear' | 'fog' | 'letmein' | 'hallway' | 'doorway' | 'told' | 'pale' | 'momline'
  | 'react' | 'turn' | 'beside' | 'reflection' | 'smile' | 'black';
export type Shot = {id: ShotId; start: number; end: number};

const order: [ShotId, number][] = [
  ['tower', 0], // the tower at night, up to the 14th floor
  ['glass', cue.appear], // "...a woman appeared outside my bedroom window."
  ['down', L(1) - 0.2], // "I lived on the 14th floor." -- nothing beneath her feet
  ['wake', L(2) - 0.2], // "At first, I thought I was dreaming."
  ['herface', L(3) - 0.2], // "She never moved. Never blinked."
  ['twoshot', L(4) - 0.2], // "She just stood there, staring at me through the glass."
  ['raise', L(5) - 0.2], // "...gathered the courage to take a picture."
  ['checkphone', cue.photo], // "But when I checked my phone... the window was empty."
  ['stillthere', W(6, 'empty') + 0.35], // and yet there she is
  ['clock', L(7) - 0.3], // "The next night, I stayed awake until 3 AM."
  ['again', L(8) - 0.2], // "And there she was again."
  ['closer', L(9) - 0.2], // "But this time, she was closer to the glass."
  ['mouth', L(10) - 0.2], // "Her mouth slowly opened."
  ['hear', L(11) - 0.2], // "I couldn't hear anything..."
  ['fog', cue.fog], // "Then I noticed words appearing in the condensation on the glass:"
  ['letmein', cue.write - 0.3], // "LET ME IN." -- a slow zoom on the letters
  ['hallway', L(13) - 0.2], // "I ran out of my bedroom and called my mother."
  ['doorway', L(14) - 0.2], // "She came running into my room."
  ['told', L(15) - 0.2], // "I told her everything."
  ['pale', L(16) - 0.2], // "She went completely pale. Then she whispered:"
  ['momline', L(18) - 0.2], // "Honey... there's no window in your room."
  ['react', W(18, 'that') - 0.15], // "That's a mirror."
  ['turn', L(19) - 0.3], // "I slowly turned around."
  ['beside', L(20) - 0.2], // "My mother was standing beside me."
  ['reflection', L(21) - 0.2], // "But in the mirror... there were two mothers."
  ['smile', L(22) - 0.2], // "And the one standing behind me was smiling."
  ['black', cue.cut], // complete darkness; "Which one is your mother?"
];
export const shots: Shot[] = order.map(([id, start], i) => ({id, start: Math.max(0, start), end: i + 1 < order.length ? order[i + 1][1] : cue.end}));
export const shotAt = (t: number) => shots.find((s) => t >= s.start && t < s.end) ?? shots[shots.length - 1];

/** From "That's a mirror" on, the glass is what it always was: a mirror. */
export const isMirror = (s: ShotId) => ['turn', 'beside', 'reflection', 'smile', 'black'].includes(s);
/** Scenes in the hallway and the tower outside are placed away from the bedroom. */
export const isHall = (s: ShotId) => s === 'hallway';
export const isTower = (s: ShotId) => s === 'tower';
/** The second night (from the clock on): she is closer, the fog, the letters. */
export const secondNight = (t: number) => t >= L(7) - 0.3;

// --- the bedroom (x: -2..2, z: -2.3..2.3), the glass on the north wall ----------------------------------------
type V3 = [number, number, number];
export const ROOM = {W: 4.0, D: 4.6, H: 2.6};
export const GLASS = {w: 1.7, h: 1.55, y: 0.75 + 1.55 / 2, x: 0};
export const GLASS_Z = -ROOM.D / 2 + 0.02;
/** He sits up in bed against the headboard (south-east), looking across at the glass. */
export const SON_BED: V3 = [1.25, -0.06, 1.55];
export const SON_BED_YAW = Math.atan2(GLASS.x - SON_BED[0], GLASS_Z - SON_BED[2]);
/** Her place outside the glass: further off the first nights, close against it the next. */
export const WOMAN_FAR: V3 = [0.0, 0, GLASS_Z - 0.95];
export const WOMAN_NEAR: V3 = [0.0, 0, GLASS_Z - 0.3];
/** The end: the two of them in front of the mirror; the other one behind them, only in the reflection. */
export const SON_STAND: V3 = [-0.27, 0, -0.18];
export const MOM_STAND: V3 = [0.29, 0, -0.08];
export const SECOND: V3 = [-0.78, 0, 0.72]; // behind his left shoulder
/** Facing each other while she tells him, then (both) the mirror. */
export const SON_TO_MOM = Math.atan2(MOM_STAND[0] - SON_STAND[0], MOM_STAND[2] - SON_STAND[2]);
export const MOM_TO_SON = Math.atan2(SON_STAND[0] - MOM_STAND[0], SON_STAND[2] - MOM_STAND[2]);
/** The bedroom door (west wall) onto the hallway. */
export const DOOR: V3 = [-ROOM.W / 2, 0, 1.3];
export const MOM_IN_FROM: V3 = [-2.6, 0, 1.3];
export const MOM_IN_TO: V3 = [0.29, 0, -0.08];
/** The hallway lies away to the west; the tower stands far off. */
export const HALL: V3 = [-14, 0, 0];
export const TOWER: V3 = [70, 0, -40];

export const momInAt = (t: number) => easeInOut(clamp((t - cue.momIn) / 1.3));
/** He turns from his mother to the glass. 0 = facing her, 1 = facing the mirror. */
export const turnAt = (t: number) => easeInOut(clamp((t - cue.turn) / 1.6));

// --- cameras ---------------------------------------------------------------------------------------------------
const lerp3 = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const add = (...vs: V3[]): V3 => vs.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0]);
const drift = (t: number, amp: number): V3 => [Math.sin(t * 0.7) * amp, Math.sin(t * 0.9 + 1) * amp * 0.7, 0];
const hand = (t: number, amp: number): V3 => [
  (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 3.7 + 1) * 0.25 + (hash(Math.floor(t * 20)) - 0.5) * 0.06) * amp,
  (Math.sin(t * 1.1 + 2) * 0.6 + Math.sin(t * 4.1) * 0.2) * amp,
  0,
];
const push = (from: Cam, to: Cam, u: number, t: number, amp = 0.002): Cam => {
  const e = easeInOut(u * 0.85 + 0.075);
  const d = drift(t, amp);
  return {pos: add(lerp3(from.pos, to.pos, e), d), target: add(lerp3(from.target, to.target, e), [d[0] * 0.4, d[1] * 0.4, 0]), fov: lerp(from.fov ?? 40, to.fov ?? 40, e), near: 0.02, far: 400};
};
const G = (dx: number, dy: number, dz: number): V3 => [GLASS.x + dx, GLASS.y + dy, GLASS_Z + dz];
/** In front of a standing figure (yaw), at a distance, offset sideways, at a height. */
const facing = (at: V3, yaw: number, d: number, side: number, y: number): V3 => [at[0] + Math.sin(yaw) * d + Math.cos(yaw) * side, y, at[2] + Math.cos(yaw) * d - Math.sin(yaw) * side];

export const cameraAt = (t: number): Cam => {
  const s = shotAt(t);
  const u = clamp((t - s.start) / (s.end - s.start));
  const sonHead: V3 = add(SON_BED, [0, 1.47, 0]);
  const womanAt = secondNight(t) && t >= cue.closer ? WOMAN_NEAR : WOMAN_FAR;
  const herHead: V3 = add(womanAt, [0, 1.47, 0]);
  switch (s.id) {
    case 'tower': {
      // the tower at night: from the street, tilting slowly up the face to the 14th floor
      const base = TOWER;
      return push({pos: add(base, [-14, 3, 46]), target: add(base, [0, 14, 7.5]), fov: 44}, {pos: add(base, [-11, 6, 40]), target: add(base, [0, 41.5, 7.5]), fov: 40}, u, t, 0.004);
    }
    case 'glass':
    case 'again':
    case 'stillthere':
      // from his bed: the dark room, the glass, the city lights, and her
      return push({pos: [1.15, 1.42, 1.35], target: G(0, -0.05, 0), fov: 46}, {pos: [1.05, 1.42, 1.05], target: G(0, -0.05, 0), fov: 44}, u, t, 0.0015);
    case 'down':
      // at the glass, looking down: her head and shoulders, and fourteen floors of nothing beneath her
      // just inside the glass, low, looking down: her bare feet on nothing, the street fourteen floors below
      // outside, beside her, looking down: her bare feet on nothing, the street fourteen floors below
      return push({pos: add(WOMAN_FAR, [0.42, 2.35, 0.55]), target: add(WOMAN_FAR, [-0.05, -6, -2.2]), fov: 58}, {pos: add(WOMAN_FAR, [0.4, 2.3, 0.5]), target: add(WOMAN_FAR, [-0.05, -7, -2.2]), fov: 58}, u, t, 0.001);
    case 'wake':
    case 'hear':
      // him, sitting up in bed, the glass light on his face
      return push({pos: add(SON_BED, [-0.55, 1.5, -1.75]), target: add(sonHead, [0, -0.04, 0]), fov: 34}, {pos: add(SON_BED, [-0.5, 1.5, -1.55]), target: add(sonHead, [0, -0.04, 0]), fov: 32}, u, t, 0.0012);
    case 'herface':
    case 'mouth':
      // her face through the glass: from inside the room, close to the pane
      return push({pos: G(0.12, 0.0, 1.55), target: herHead, fov: 30}, {pos: G(0.1, 0.0, 1.3), target: herHead, fov: 28}, u, t, 0.0008);
    case 'twoshot':
      // from beside his bed, a slow creep towards the glass and her
      return push({pos: [0.78, 1.46, 1.05], target: G(0, -0.08, 0), fov: 40}, {pos: [0.6, 1.47, 0.35], target: G(0, -0.05, 0), fov: 38}, u, t, 0.0012);
    case 'raise':
      // from the side: he lifts his phone at the glass
      return push({pos: add(SON_BED, [0.55, 1.55, -1.6]), target: add(SON_BED, [-0.25, 1.2, -0.35]), fov: 44}, {pos: add(SON_BED, [0.5, 1.55, -1.42]), target: add(SON_BED, [-0.25, 1.2, -0.35]), fov: 42}, u, t, 0.0012);
    case 'checkphone': {
      // the photo on his phone: the window, empty
      const h = hand(t, 0.0015);
      return {pos: add(PHONE_IN_HAND, [0.02, 0.2, 0.32], h), target: add(PHONE_IN_HAND, [0, 0, 0]), fov: 34, near: 0.01, far: 400};
    }
    case 'clock':
      // the alarm clock on the nightstand: 2:59, then 3:00
      return push({pos: add(CLOCK, [-0.32, 0.12, -0.42]), target: add(CLOCK, [0, 0.03, 0]), fov: 30}, {pos: add(CLOCK, [-0.26, 0.1, -0.34]), target: add(CLOCK, [0, 0.03, 0]), fov: 28}, u, t, 0.0006);
    case 'closer':
      // a slow push towards the glass; she is right against it now
      return push({pos: [0.45, 1.45, 0.6], target: G(0, -0.02, 0), fov: 44}, {pos: [0.25, 1.48, -0.6], target: G(0, 0.0, 0), fov: 42}, u, t, 0.0012);
    case 'fog':
      // the pane: the condensation spreading, the first strokes
      return push({pos: G(0.25, 0.08, 1.4), target: G(0, 0.05, 0), fov: 40}, {pos: G(0.18, 0.08, 1.15), target: G(0, 0.05, 0), fov: 38}, u, t, 0.001);
    case 'letmein':
      // a slow zoom on the words, her face dim behind them
      return push({pos: G(0.02, 0.06, 2.5), target: G(0, 0.1, 0), fov: 40}, {pos: G(0.0, 0.1, 1.55), target: G(0, 0.1, 0), fov: 36}, u, t, 0.0006);
    case 'hallway':
      // the hallway: he runs to her door and bangs on it
      return push({pos: add(HALL, [0.35, 1.55, 3.6]), target: add(HALL, [-0.1, 1.2, -1.5]), fov: 40}, {pos: add(HALL, [0.3, 1.55, 3.2]), target: add(HALL, [-0.1, 1.2, -1.5]), fov: 38}, u, t, 0.002);
    case 'doorway':
      // from inside the room: she comes in from the lit hallway
      return push({pos: [1.25, 1.58, -1.45], target: [-1.3, 1.15, 1.0], fov: 44}, {pos: [1.15, 1.58, -1.3], target: [-1.0, 1.2, 0.8], fov: 42}, u, t, 0.0015);
    case 'told':
      // the two of them by the bed; he points at the glass
      // from beside the glass: he points at it, she looks
      return push({pos: G(0.78, -0.05, 0.45), target: [0.0, 1.35, -0.12], fov: 50}, {pos: G(0.72, -0.05, 0.55), target: [0.0, 1.35, -0.12], fov: 48}, u, t, 0.0012);
    case 'pale':
    case 'momline':
      // her face, close: the colour draining out of it
      return push({pos: facing(MOM_STAND, MOM_TO_SON, 1.7, 1.3, 1.55), target: add(MOM_STAND, [0, 1.45, 0]), fov: 30}, {pos: facing(MOM_STAND, MOM_TO_SON, 1.55, 1.2, 1.55), target: add(MOM_STAND, [0, 1.45, 0]), fov: 28}, u, t, 0.0008);
    case 'react':
      // him: "That's a mirror."
      return push({pos: facing(SON_STAND, SON_TO_MOM, 1.7, -1.3, 1.55), target: add(SON_STAND, [0, 1.45, 0]), fov: 30}, {pos: facing(SON_STAND, SON_TO_MOM, 1.55, -1.2, 1.55), target: add(SON_STAND, [0, 1.45, 0]), fov: 28}, u, t, 0.0008);
    case 'turn':
    case 'beside':
      // from the mirror: he turns slowly to face it, his mother beside him (the real room: no one behind them)
      return push({pos: G(0.02, -0.02, 0.22), target: [0.01, 1.32, -0.12], fov: 58}, {pos: G(0.02, -0.02, 0.32), target: [0.01, 1.34, -0.12], fov: 56}, u, t, 0.0008);
    case 'reflection':
      // the mirror seen over their shoulders: in it, the two of them... and her, behind
      return push({pos: [1.5, 1.78, 1.9], target: G(-0.12, -0.08, 0), fov: 40}, {pos: [1.35, 1.76, 1.6], target: G(-0.12, -0.08, 0), fov: 38}, u, t, 0.0008);
    case 'smile': {
      // closer on the reflection: the one behind them, smiling
      const virt: V3 = [SECOND[0], 1.5, 2 * GLASS_Z - SECOND[2]];
      return push({pos: [0.75, 1.92, 0.6], target: virt, fov: 30}, {pos: [0.6, 1.9, 0.2], target: virt, fov: 24}, u, t, 0.0006);
    }
    default:
      return {pos: [0, 1.5, 1.5], target: G(0, 0, 0), fov: 40, near: 0.02, far: 400};
  }
};

// props the cameras look at
export const CLOCK: V3 = [0.42, 0.6, 1.98];
export const PHONE_IN_HAND: V3 = add(SON_BED, [-0.12, 1.12, -0.38]);
