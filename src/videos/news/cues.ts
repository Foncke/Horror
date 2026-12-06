import timingsJson from '../../../projects/news/timings.json';
import {Cam} from '../../three/Common';
import {Timings, clamp, easeInOut, hash, lerp, makeCues} from '../../lib/timeline';

export const timings = timingsJson as unknown as Timings;
const c = makeCues(timings);
const L = (i: number) => c.line(i).start;
const LE = (i: number) => c.line(i).end;
const W = (i: number, prefix: string) => c.word(i, prefix).start;

/** Story beats, from the narration. */
export const cue = {
  notif: 0.9, // the phone lights up in the dark, before he speaks
  dated: W(3, 'tomorrow'), // "It was dated tomorrow."
  open: W(5, 'opened'), // he taps the notification
  name: L(6), // "There was my full name."
  photo: L(7), // "My photograph."
  headline: L(8), // "And a headline that read:"
  laugh: L(10),
  body: L(11), // "Until I read the article."
  final: L(15), // "Then I reached the final paragraph."
  entry: L(17), // "Police found no signs of forced entry."
  dial: L(18) - 0.1, // he calls his best friend
  answer: L(18) + 1.6, // the call connects
  ask: L(22), // "Are you alone right now?"
  quiet: L(20), // "He went quiet."
  breathe: L(25), // "Then who's breathing next to you?"
  turn: L(26) - 0.05, // "I turned around."
  nothing: L(27), // "Nothing."
  back: L(28) + 0.1, // he looks back at the phone
  updated: W(28, 'article'), // the page refreshes
  headline2: L(29),
  photo2: L(31), // "And beneath it was a photograph."
  me: L(32), // "A picture of me..."
  behind: W(33, 'taken'), // "Taken from behind me."
  buzz: L(34) - 0.35, // the phone buzzes again
  breaking: L(35) + 0.2, // the new notification drops
  whispered: L(37),
  cut: LE(37) + 0.35, // cut to black: no music, one slow breath, then the whisper
  end: LE(38) + 2.6,
};
/** The single frame the owner asked for: a shadow standing in the corner on "Nothing." */
export const SHADOW_FRAME = Math.round((L(27) + 0.22) * 60);

export type ShotId =
  | 'room' | 'lock' | 'joke' | 'article' | 'laugh' | 'read' | 'apt' | 'clothes' | 'glass' | 'final' | 'door' | 'dial' | 'call'
  | 'ask' | 'callq' | 'yes' | 'whisper' | 'turn' | 'nothing' | 'back' | 'updated' | 'behind' | 'breaking' | 'frozen' | 'black';
export type Shot = {id: ShotId; start: number; end: number};

const order: [ShotId, number][] = [
  ['room', 0], // the dark studio, a slow zoom; the phone lights up in his hand
  ['lock', L(1) - 0.15], // "It was an article about my death." -- the notification; "dated tomorrow"
  ['joke', L(4) - 0.2], // "I thought it was some kind of sick joke."
  ['article', L(5) - 0.15], // "So I opened it." -- the name, the photograph, the headline
  ['laugh', L(10) - 0.2], // "I started laughing nervously."
  ['read', L(11) - 0.2], // "Until I read the article."
  ['apt', L(12) - 0.15], // "It described my apartment."
  ['clothes', L(13) - 0.1], // "My clothes."
  ['glass', L(14) - 0.1], // "Even the glass of water sitting beside my bed."
  ['final', L(15) - 0.2], // "Then I reached the final paragraph. And it said:"
  ['door', L(17) - 0.15], // "Police found no signs of forced entry." -- the chain is on
  ['dial', L(18) - 0.2], // "I immediately called my best friend."
  ['call', L(19) - 0.2], // "I told him everything. He went quiet."
  ['ask', L(21) - 0.2], // "Then he asked me one question:"
  ['callq', L(22) - 0.15], // "Are you alone right now?"
  ['yes', L(23) - 0.2], // "I said yes."
  ['whisper', L(24) - 0.2], // "He whispered: Then who's breathing next to you?"
  ['turn', L(26) - 0.25], // "I turned around."
  ['nothing', L(27) - 0.1], // "Nothing." (one frame: the shadow)
  ['back', L(28) - 0.15], // "But when I looked back at my phone..."
  ['updated', W(28, 'phone') + 0.25], // "...the article had updated." -- the new headline, the photograph from behind
  ['behind', L(34) - 0.45], // "My phone just buzzed again." -- seen from behind him, where the photo was taken
  ['breaking', L(35) - 0.15], // "A new notification. BREAKING NEWS..."
  ['frozen', L(37) - 0.2], // "Then someone behind me whispered:"
  ['black', LE(37) + 0.35], // black; one slow breath; "You weren't supposed to read that."
];
export const shots: Shot[] = order.map(([id, start], i) => ({id, start: Math.max(0, start), end: i + 1 < order.length ? order[i + 1][1] : cue.end}));
export const shotAt = (t: number) => shots.find((s) => t >= s.start && t < s.end) ?? shots[shots.length - 1];
export const shotOf = (id: ShotId) => shots.find((s) => s.id === id)!;

/** Shots that show his phone's screen (HTML), with the 3D canvas only inside a photo on the page. */
export const PHONE: ShotId[] = ['lock', 'article', 'read', 'final', 'call', 'callq', 'updated', 'breaking'];
export const isPhone = (s: ShotId) => PHONE.includes(s);
/** The article's photo of him is a portrait taken somewhere else; the scene shows only that set. */
export const isPortrait = (s: ShotId) => s === 'article' || s === 'read' || s === 'final';

// --- the studio apartment (x: -2.5..2.5, z: -2.75..2.75) ---------------------------------------------------------
type V3 = [number, number, number];
export const ROOM = {W: 5.0, D: 5.5, H: 2.6};
/** The bed: headboard against the east wall, foot towards the front door. */
export const BED = {x: 1.45, z: 0.5, len: 2.05, wid: 1.5};
/** He sits up in the middle of the bed, legs out, facing west (the door), reading his phone. */
export const SIT: V3 = [1.42, -0.04, 0.5];
export const SIT_YAW = -Math.PI / 2;
export const HEAD: V3 = [SIT[0], 1.3, SIT[2]];
/** The nightstand by the head of the bed (south side): the glass of water. */
export const STAND: V3 = [2.18, 0, 1.62];
export const WATER: V3 = [STAND[0] - 0.08, 0.56, STAND[2] + 0.05];
/** The window with blinds in the north wall; the shadow stands in front of it, behind his right shoulder. */
export const WINDOW = {x0: 0.85, x1: 2.3, y0: 0.85, y1: 2.25};
export const SHADOW: V3 = [1.62, 0, -1.85];
/** The front door in the west wall, opposite the bed: deadbolt and chain. */
export const DOOR: V3 = [-ROOM.W / 2, 0, 0.55];
/** The portrait (the article's photo of him) is a set far away: him outside a brick wall in daylight. */
export const PORTRAIT: V3 = [60, 0, 0];

/** He turns round over his right shoulder: 0 = facing the phone, 1 = looking into the corner behind him. */
export const turnAt = (t: number) => {
  if (t < cue.turn) return 0;
  const out = easeInOut(clamp((t - cue.turn) / 1.0));
  const back = easeInOut(clamp((t - cue.back) / 0.7));
  return out * (1 - back);
};

// --- cameras ---------------------------------------------------------------------------------------------------
const lerp3 = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const add = (...vs: V3[]): V3 => vs.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0]);
const drift = (t: number, amp: number): V3 => [Math.sin(t * 0.7) * amp, Math.sin(t * 0.9 + 1) * amp * 0.7, 0];
export const hand = (t: number, amp: number): V3 => [
  (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 3.7 + 1) * 0.25 + (hash(Math.floor(t * 20)) - 0.5) * 0.06) * amp,
  (Math.sin(t * 1.1 + 2) * 0.6 + Math.sin(t * 4.1) * 0.2) * amp,
  0,
];
const push = (from: Cam, to: Cam, u: number, t: number, amp = 0.002): Cam => {
  const e = easeInOut(u * 0.85 + 0.075);
  const d = drift(t, amp);
  return {pos: add(lerp3(from.pos, to.pos, e), d), target: add(lerp3(from.target, to.target, e), [d[0] * 0.4, d[1] * 0.4, 0]), fov: lerp(from.fov ?? 40, to.fov ?? 40, e), near: 0.02, far: 200};
};
/** In front of him (he faces -x): at a distance d, offset sideways (+ = towards the south), at a height. */
const front = (d: number, side: number, y: number): V3 => [HEAD[0] - d, y, HEAD[2] + side];
/** The camera that took the photo: behind him, above the pillows, looking over his head at the phone. */
export const BEHIND_CAM: Cam = {pos: [2.42, 2.36, 1.3], target: [0.8, 0.78, 0.38], fov: 50, near: 0.02, far: 200};

export const cameraAt = (t: number): Cam => {
  const s = shotAt(t);
  const u = clamp((t - s.start) / (s.end - s.start));
  const face: V3 = add(HEAD, [0, 0.0, 0]);
  switch (s.id) {
    case 'room':
      // from beside the front door: the dark studio, him on the bed, a slow zoom in as the phone lights his face
      return push({pos: [-2.15, 1.72, 1.85], target: [1.2, 1.05, 0.45], fov: 50}, {pos: [-1.55, 1.66, 1.5], target: [1.3, 1.15, 0.5], fov: 38}, u, t, 0.002);
    case 'joke':
    case 'laugh':
      // him in the phone light, medium
      return push({pos: front(2.3, 0.6, 1.45), target: add(face, [0, -0.18, 0]), fov: 40}, {pos: front(2.15, 0.55, 1.45), target: add(face, [0, -0.16, 0]), fov: 38}, u, t, 0.0012);
    case 'apt':
      // the studio, as the article described it: a slow pan from the kitchenette to the door
      return push({pos: [0.35, 1.62, 2.05], target: [-1.6, 1.05, -2.2], fov: 50}, {pos: [0.15, 1.62, 1.95], target: [-2.4, 1.05, 0.3], fov: 48}, u, t, 0.0015);
    case 'clothes':
      // him from the side: the grey hoodie, the dark jeans; he looks down at himself
      return push({pos: [HEAD[0] - 1.25, 1.2, HEAD[2] + 1.15], target: [HEAD[0] - 0.1, 0.95, HEAD[2]], fov: 40}, {pos: [HEAD[0] - 1.1, 1.18, HEAD[2] + 1.0], target: [HEAD[0] - 0.1, 0.95, HEAD[2]], fov: 38}, u, t, 0.001);
    case 'glass':
      // the glass of water on the nightstand, close, a slow push
      return push({pos: add(WATER, [-0.55, 0.16, 0.32]), target: add(WATER, [0, 0.04, 0]), fov: 32}, {pos: add(WATER, [-0.36, 0.12, 0.2]), target: add(WATER, [0, 0.04, 0]), fov: 28}, u, t, 0.0006);
    case 'door':
      // the front door: the deadbolt turned, the chain on
      return push({pos: add(DOOR, [0.62, 1.62, -0.05]), target: add(DOOR, [0.04, 1.42, -0.4]), fov: 36}, {pos: add(DOOR, [0.5, 1.6, -0.12]), target: add(DOOR, [0.04, 1.42, -0.4]), fov: 33}, u, t, 0.0008);
    case 'dial':
      // he calls: tighter
      return push({pos: front(2.0, 0.5, 1.42), target: add(face, [0, -0.1, 0]), fov: 36}, {pos: front(1.9, 0.45, 1.42), target: add(face, [0, -0.09, 0]), fov: 34}, u, t, 0.001);
    case 'ask':
      return push({pos: front(1.9, -0.5, 1.38), target: add(face, [0, -0.05, 0]), fov: 33}, {pos: front(1.82, -0.46, 1.38), target: add(face, [0, -0.05, 0]), fov: 31}, u, t, 0.0009);
    case 'yes':
      return push({pos: front(1.8, 0.42, 1.36), target: add(face, [0, -0.03, 0]), fov: 30}, {pos: front(1.74, 0.4, 1.36), target: add(face, [0, -0.03, 0]), fov: 28.5}, u, t, 0.0008);
    case 'whisper':
      // very close: his face, and the dark bed behind him
      return push({pos: front(1.75, -0.7, 1.36), target: add(face, [0.15, -0.02, -0.05]), fov: 30}, {pos: front(1.7, -0.68, 1.36), target: add(face, [0.15, -0.02, -0.05]), fov: 27}, u, t, 0.0007);
    case 'turn':
    case 'back':
      // from in front: he turns round to look into the dark behind him
      return push({pos: front(2.2, 0.45, 1.42), target: add(face, [0.3, -0.12, -0.15]), fov: 40}, {pos: front(2.15, 0.43, 1.42), target: add(face, [0.3, -0.12, -0.15]), fov: 39}, u, t, 0.0012);
    case 'nothing': {
      // what he sees: the corner behind him, the window and its blinds, the empty dark
      const h = hand(t, 0.004);
      return {pos: add(HEAD, [0.12, 0.12, -0.12], h), target: add(SHADOW, [0.0, 1.38, -0.2]), fov: 54, near: 0.02, far: 200};
    }
    case 'updated': {
      // the photo on the page: taken from behind him (only the middle band of the frame shows in the photo)
      const k = clamp((t - cue.behind) / 2.2);
      return {...BEHIND_CAM, pos: add(BEHIND_CAM.pos, [-0.05 * k, -0.02 * k, 0]), fov: 64 - 6 * easeInOut(k)};
    }
    case 'breaking':
      return BEHIND_CAM;
    case 'behind': {
      // live, from where the photo was taken: someone is standing on his bed, looking down over his head
      const d = drift(t, 0.0015);
      return {pos: add(BEHIND_CAM.pos, [-0.05 - 0.12 * u, -0.02, 0], d), target: BEHIND_CAM.target, fov: 52 - 4 * easeInOut(u), near: 0.02, far: 200};
    }
    case 'frozen':
      // his face, closest of all; he does not move
      return push({pos: front(1.7, 0.25, 1.33), target: add(face, [0, -0.01, 0]), fov: 27}, {pos: front(1.66, 0.24, 1.33), target: add(face, [0, -0.01, 0]), fov: 24}, u, t, 0.0005);
    case 'article':
    case 'read':
    case 'final':
      // the portrait: him outside, smiling, in daylight
      return {pos: add(PORTRAIT, [0.25, 1.55, 2.6]), target: add(PORTRAIT, [0, 1.35, 0]), fov: 60, near: 0.02, far: 200};
    default:
      return {pos: front(2.0, 0.4, 1.5), target: face, fov: 34, near: 0.02, far: 200};
  }
};
