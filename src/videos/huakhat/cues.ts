import timingsJson from '../../../projects/huakhat/timings.json';
import {Cam} from '../../three/Common';
import {Timings, clamp, easeInOut, hash, lerp, makeCues} from '../../lib/timeline';

export const timings = timingsJson as unknown as Timings;
const c = makeCues(timings);
export const L = (i: number) => c.line(i).start;
export const LE = (i: number) => c.line(i).end;
const W = (i: number, p: string, n = 0) => c.word(i, p, n).start;

// ============================================================== story beats
const K1 = LE(37) + 0.45;
export const cue = {
  flash: W(3, 'light') - 0.15, // the headlight flashes back on: the figure revealed
  died: W(10, 'died') - 0.1, // the engine dies (headlight out)
  gone: L(25) - 0.12, // cut to the empty road
  knocks: [K1, K1 + 1.0, K1 + 2.0],
  ring: L(31) - 0.1,
  msg: W(42, 'message') - 0.2,
  hit: W(50, 'niran'),
  cut: LE(50) + 0.35,
  end: LE(50) + 0.35 + 2.4,
};

// ============================================================== shots
export type SetName = 'road' | 'house' | 'phone' | 'black';
export type ShotId =
  | 'ride' | 'man' | 'flash' | 'realize' | 'nohead' | 'holding' | 'name' | 'niran' | 'empty' | 'dark' | 'died' | 'streetlight' | 'soaked'
  | 'norain' | 'arms' | 'head' | 'staring' | 'kick' | 'nothing' | 'footsteps' | 'approach' | 'lookup' | 'closer' | 'lookdown' | 'lookback'
  | 'gone' | 'push' | 'gate' | 'door' | 'window' | 'bedroom' | 'ring' | 'call' | 'listen' | 'froze' | 'province' | 'knocks' | 'turn'
  | 'voice' | 'seep' | 'stepaway' | 'message' | 'photo' | 'black';
export type Shot = {id: ShotId; set: SetName; start: number; end: number};

const order: [ShotId, SetName, number][] = [
  ['ride', 'road', 0], // POV: a slow ride into the fog (title)
  ['man', 'road', L(1) - 0.15], // a man standing in the road, far off
  ['flash', 'road', L(2) - 0.15], // the headlight flickers... and flashes on him
  ['realize', 'road', L(3) + 0.2],
  ['nohead', 'road', L(4) - 0.15], // no head
  ['holding', 'road', L(5) - 0.15], // he is holding it
  ['name', 'road', L(6) - 0.15], // ผีหัวขาด / PHI HUA KHAT
  ['niran', 'road', L(7) - 0.15], // Niran riding home
  ['empty', 'road', L(8) - 0.15], // the empty road
  ['dark', 'road', L(9) - 0.15], // not one light on
  ['died', 'road', L(10) - 0.15], // the engine dies
  ['streetlight', 'road', L(11) - 0.15], // beneath the flickering streetlight
  ['soaked', 'road', L(12) - 0.15], // soaked through
  ['norain', 'road', L(13) - 0.15], // the road bone dry round the puddle at its feet
  ['arms', 'road', L(14) - 0.15],
  ['head', 'road', L(15) - 0.15], // the head under its arm...
  ['staring', 'road', L(16) - 0.15], // ...staring at him
  ['kick', 'road', L(17) - 0.15], // he kicks the starter
  ['nothing', 'road', L(18) - 0.15],
  ['footsteps', 'road', L(19) - 0.15], // footsteps
  ['approach', 'road', L(20) - 0.15],
  ['lookup', 'road', L(21) - 0.15],
  ['closer', 'road', L(22) - 0.15], // closer
  ['lookdown', 'road', L(23) - 0.15],
  ['lookback', 'road', L(24) - 0.15],
  ['gone', 'road', cue.gone], // quick cut: the empty road, a few seconds of silence (owner)
  ['push', 'road', L(26) - 0.15], // he pushes the bike home
  ['gate', 'house', L(27) - 0.15], // the gate
  ['door', 'house', L(28) - 0.15], // the front door
  ['window', 'house', L(29) - 0.15], // the shutters
  ['bedroom', 'house', L(30) - 0.15], // his bedroom door, locked from inside
  ['ring', 'phone', cue.ring], // แม่ calling
  ['call', 'phone', L(33) - 0.15], // she whispers
  ['froze', 'house', L(35) - 0.15],
  ['province', 'house', L(36) - 0.15], // her photo on the shelf
  ['knocks', 'house', L(37) - 0.15], // three heavy knocks
  ['turn', 'house', L(38) - 0.15], // he slowly turns
  ['voice', 'house', L(39) - 0.15],
  ['seep', 'house', L(40) - 0.15], // "Please... I need a new head." -- water seeping under the door
  ['stepaway', 'house', L(41) - 0.15],
  ['message', 'phone', L(42) - 0.15], // a message from an unknown number
  ['photo', 'phone', L(43) - 0.15], // the photograph: slowly, then into the corner
  ['black', 'black', cue.cut],
];
export const shots: Shot[] = order.map(([id, set, start], i) => ({id, set, start: Math.max(0, start), end: i + 1 < order.length ? order[i + 1][2] : cue.end}));
export const shotAt = (t: number) => shots.find((s) => t >= s.start && t < s.end) ?? shots[shots.length - 1];
export const shotOf = (id: ShotId) => shots.find((s) => s.id === id)!;
export const PHONE_LINES = [34, 40];

// ============================================================== the road
export type V3 = [number, number, number];
/** The streetlight: a concrete pole on the right of the road, a fluorescent tube on an arm over the road. */
export const LAMP: V3 = [1.75, 0, -8.0];
/** It stands in the road under the lamp, facing the way he comes (+z). */
export const GHOST: V3 = [0.15, 0, -8.6];
/** Where the bike stops when the engine dies. */
export const STOP: V3 = [-0.25, 0, -1.4];
/** Where it stands when he looks up (closer). */
export const GHOST_NEAR: V3 = [-0.05, 0, -4.4];

/** The fluorescent tube: flickering in steps of 5 frames (never a single-frame blip). */
export const lampAt = (t: number) => {
  const k = Math.floor(t * 12);
  const h = hash(k * 3.7 + 11);
  return h < 0.16 ? 0.08 : h < 0.3 ? 0.55 : 1;
};
/** The headlight: steady, then flickering out and flashing back on the figure (hook); dead once the engine dies. */
export const headlightAt = (t: number) => {
  if (t < L(2) - 0.15) return 1;
  if (t < cue.flash) return [1, 0.15, 0.7, 0, 0, 0.4, 0, 0, 0, 0][Math.floor((t - (L(2) - 0.15)) * 6) % 10] ?? 0;
  if (t < cue.flash + 0.25) return 1.8;
  if (t < shotOf('niran').start) return 1.15;
  if (t < cue.died) return 1;
  if (t < cue.died + 0.5) return [0.6, 0, 0.3][Math.floor((t - cue.died) * 6)] ?? 0;
  return 0;
};
/** The hook's ride (you): along the road towards it. */
export const hookRide = (t: number): number => {
  const a = shotOf('ride').start;
  const b = shotOf('nohead').start;
  return lerp(26, 6.5, easeInOut(clamp((t - a) / (b - a)) * 0.92 + 0.04));
};
/** Niran's ride: from far back to where the engine dies, coasting the last metres. */
export const niranRide = (t: number): number => {
  const a = shotOf('niran').start;
  const b = cue.died + 1.6;
  const u = clamp((t - a) / (b - a));
  return lerp(26, STOP[2], 1 - Math.pow(1 - u, 1.6));
};
/** It walks towards him (footsteps, approach), from under the lamp to closer. */
export const ghostAt = (t: number): {pos: V3; walk: number} => {
  if (t < shotOf('footsteps').start) return {pos: GHOST, walk: 0};
  const a = shotOf('footsteps').start;
  const b = shotOf('lookup').start + 0.3;
  const u = clamp((t - a) / (b - a));
  return {pos: [lerp(GHOST[0], GHOST_NEAR[0], u), 0, lerp(GHOST[2], GHOST_NEAR[2], u)], walk: u > 0 && u < 1 ? (t - a) * 4.2 : 0};
};

// ============================================================== the house (its own place, x + 80)
export const HOUSE: V3 = [80, 0, 0];
const at = (v: V3): V3 => [HOUSE[0] + v[0], v[1], HOUSE[2] + v[2]];
// house-local: the front wall at z 2.4 (front door at x 0); the living room z -1.6..2.4; his bedroom behind it, x -2..2,
// z -5.6..-1.6, its door in the wall between them (z -1.6) at x 0.6; the bed against the bedroom's west wall
export const BED_DOOR = {x: 0.6, z: -1.6, w: 0.86};
export const NIRAN_ROOM: V3 = [0.35, 0, -2.75]; // standing, facing the door (+z)
export const NIRAN_BED: V3 = [-1.05, 0, -3.3]; // sitting on the bed's edge, facing into the room (+x)
export const GHOST_ROOM: V3 = [-1.45, 0, -5.05]; // in the far corner behind him (only the photo sees it)
export const GHOST_ROOM_YAW = 0.72; // turned to the camera in the corner by the door
/** The photo: taken from high in the corner by the door, looking at his face -- and past him into the room. */
export const PHOTO_CAM: Cam = {pos: at([1.75, 2.3, -1.85]), target: at([-0.6, 1.0, -4.2]), fov: 74, near: 0.02, far: 40};

// ============================================================== cameras
const lerp3 = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const add = (...vs: V3[]): V3 => vs.reduce((p, q) => [p[0] + q[0], p[1] + q[1], p[2] + q[2]], [0, 0, 0]);
const drift = (t: number, amp: number): V3 => [Math.sin(t * 0.7) * amp, Math.sin(t * 0.9 + 1) * amp * 0.7, Math.sin(t * 0.5 + 2) * amp * 0.5];
const push = (from: Cam, to: Cam, u: number, t: number, amp = 0.002): Cam => {
  const e = easeInOut(u * 0.9 + 0.05);
  const d = drift(t, amp);
  return {pos: add(lerp3(from.pos, to.pos, e), d), target: add(lerp3(from.target, to.target, e), [d[0] * 0.4, d[1] * 0.4, 0]), fov: lerp(from.fov ?? 40, to.fov ?? 40, e), near: 0.03, far: 200};
};
const P = (pos: V3, target: V3, fov: number): Cam => ({pos, target, fov});
const bump = (t: number, amp: number): V3 => [Math.sin(t * 7.1) * amp * 0.5, Math.abs(Math.sin(t * 9.3)) * amp, 0];
const GH: V3 = add(GHOST, [0, 1.25, 0]); // its chest (no head)
export const HELD: V3 = [-0.24, 0.715, 0.03]; // hanging from its hand by the hair // the head under its arm, relative to its feet (facing +z)
const HEADW: V3 = add(GHOST, HELD);
const NH = (p: V3): V3 => add(p, [0, 1.42, 0]); // Niran's head on the bike

export const cameraAt = (t: number): Cam => {
  const s = shotAt(t);
  const u = clamp((t - s.start) / (s.end - s.start));
  switch (s.id) {
    case 'ride':
    case 'man':
    case 'flash':
    case 'realize': {
      // your eyes on the bike, the road ahead, a little bump in the ride
      const z = hookRide(t);
      const b = bump(t, 0.012);
      return {pos: add([-0.2, 1.42, z], b), target: add([0.05, 1.05, z - 12], [b[0] * 0.5, 0, 0]), fov: s.id === 'realize' ? lerp(44, 34, easeInOut(u)) : 46, near: 0.03, far: 200};
    }
    case 'nohead':
      return push(P([0.9, 1.35, -4.6], GH, 36), P([0.75, 1.38, -5.3], add(GH, [0, 0.15, 0]), 32), u, t);
    case 'holding':
      return push(P([0.6, 1.6, -6.2], HEADW, 32), P([0.45, 1.35, -6.6], HEADW, 26), u, t, 0.001);
    case 'name':
      return push(P([2.4, 1.15, -2.4], add(GHOST, [0, 1.0, 0]), 38), P([2.1, 1.15, -3.0], add(GHOST, [0, 1.0, 0]), 36), u, t);
    case 'niran': {
      const z = niranRide(t);
      return push(P([-1.85, 1.2, z + 1.6], add([0, 0.95, z], [0, 0, -0.6]), 40), P([-1.85, 1.2, z + 1.3], add([0, 0.95, z], [0, 0, -0.6]), 40), u, t);
    }
    case 'empty':
      return push(P([0.2, 7.5, 16], [0, 0, -2], 44), P([0.2, 7.0, 13], [0, 0, -4], 42), u, t);
    case 'dark':
      return push(P([-1.0, 1.8, 3.2], [-4.6, 2.6, 2.0], 40), P([-1.2, 1.8, 2.9], [-4.6, 2.6, 2.0], 38), u, t);
    case 'died': {
      const z = niranRide(t);
      return push(P([1.4, 1.2, z - 1.6], add([-0.25, 1.15, z], [0, 0, -0.2]), 38), P([1.2, 1.2, z - 1.5], add([-0.25, 1.2, z], [0, 0, -0.2]), 36), u, t);
    }
    case 'streetlight':
      return push(P(add(STOP, [0.55, 1.65, 1.6]), add(GHOST, [0, 1.6, 0]), 42), P(add(STOP, [0.5, 1.62, 1.3]), add(GHOST, [0, 1.6, 0]), 38), u, t);
    case 'soaked':
      return push(P(add(GHOST, [0.6, 1.2, 2.4]), add(GHOST, [0, 0.95, 0]), 38), P(add(GHOST, [0.5, 1.15, 2.1]), add(GHOST, [0, 0.95, 0]), 36), u, t, 0.001);
    case 'norain':
      return push(P(add(GHOST, [0.9, 0.35, 1.8]), add(GHOST, [0, 0.1, 0]), 44), P(add(GHOST, [0.75, 0.3, 1.5]), add(GHOST, [0, 0.12, 0]), 42), u, t, 0.001);
    case 'arms':
      return push(P(add(GHOST, [-0.7, 1.1, 2.3]), add(GHOST, [0, 1.0, 0]), 40), P(add(GHOST, [-0.6, 1.1, 2.0]), add(GHOST, [0, 1.0, 0]), 38), u, t);
    case 'head':
      return push(P(add(HEADW, [0.1, 0.2, 1.3]), HEADW, 32), P(add(HEADW, [0.05, 0.12, 1.0]), HEADW, 30), u, t, 0.0008);
    case 'staring':
      return push(P(add(HEADW, [0.02, 0.03, 0.62]), add(HEADW, [0, 0.01, 0]), 30), P(add(HEADW, [0.01, 0.02, 0.48]), add(HEADW, [0, 0.01, 0]), 26), u, t, 0.0005);
    case 'kick':
      return push(P(add(STOP, [1.3, 1.25, 0.9]), NH(STOP), 40), P(add(STOP, [1.15, 1.22, 0.8]), NH(STOP), 38), u, t);
    case 'nothing':
      return push(P(add(STOP, [0.45, 1.1, -1.75]), add(STOP, [0, 1.05, -0.6]), 38), P(add(STOP, [0.4, 1.1, -1.6]), add(STOP, [0, 1.08, -0.6]), 36), u, t, 0.0008);
    case 'footsteps': {
      const g = ghostAt(t).pos;
      return push(P(add(g, [0.5, 0.25, 1.6]), add(g, [0, 0.15, 0]), 46), P(add(g, [0.5, 0.25, 1.5]), add(g, [0, 0.15, 0]), 44), u, t, 0.001);
    }
    case 'approach':
    case 'closer':
      return push(P(add(STOP, [-0.15, 1.45, 0.1]), add(ghostAt(t).pos, [0, 1.1, 0]), 40), P(add(STOP, [-0.15, 1.45, 0.05]), add(ghostAt(t).pos, [0, 1.1, 0]), s.id === 'closer' ? 34 : 38), u, t, 0.0015);
    case 'lookup':
    case 'lookback':
      return push(P(add(STOP, [0.75, 1.45, -1.55]), NH(STOP), 36), P(add(STOP, [0.68, 1.45, -1.45]), NH(STOP), 34), u, t, 0.001);
    case 'lookdown':
      return push(P(add(STOP, [0.85, 1.75, -0.9]), add(STOP, [0, 0.95, -0.45]), 40), P(add(STOP, [0.8, 1.7, -0.85]), add(STOP, [0, 0.95, -0.45]), 38), u, t, 0.001);
    case 'gone':
      return push(P(add(STOP, [-0.15, 1.45, 0.1]), add(GHOST_NEAR, [0, 1.1, 0]), 34), P(add(STOP, [-0.15, 1.45, 0.08]), add(GHOST_NEAR, [0, 1.1, 0]), 33), u, t, 0.0006);
    case 'push': {
      const z = lerp(STOP[2] - 0.5, STOP[2] - 4.5, u);
      return push(P([-1.7, 1.3, z + 2.4], [-0.3, 1.0, z - 0.6], 44), P([-1.7, 1.3, z + 2.0], [-0.3, 1.0, z - 0.8], 44), u, t);
    }
    // --- the house
    case 'gate':
      return push(P(at([-0.9, 1.55, 4.4]), at([0.35, 1.05, 6.6]), 44), P(at([-0.75, 1.52, 4.6]), at([0.35, 1.05, 6.6]), 42), u, t);
    case 'door':
      return push(P(at([1.0, 1.45, 0.4]), at([0.0, 1.1, 2.4]), 42), P(at([0.85, 1.42, 0.6]), at([0.0, 1.1, 2.4]), 40), u, t);
    case 'window':
      return push(P(at([1.7, 1.6, -0.3]), at([3.5, 1.4, 1.0]), 44), P(at([1.85, 1.6, -0.1]), at([3.5, 1.4, 1.0]), 42), u, t);
    case 'bedroom':
      return push(P(at([-0.7, 1.55, -4.5]), at([BED_DOOR.x, 1.1, BED_DOOR.z]), 46), P(at([-0.6, 1.55, -4.3]), at([BED_DOOR.x, 1.1, BED_DOOR.z]), 44), u, t);
    case 'froze':
      return push(P(at([0.35, 1.25, -3.05]), at(add(NIRAN_BED, [0, 1.15, 0])), 36), P(at([0.2, 1.24, -3.1]), at(add(NIRAN_BED, [0, 1.15, 0])), 34), u, t, 0.001);
    case 'province':
      return push(P(at([1.0, 1.45, -3.1]), at([1.92, 1.3, -2.6]), 36), P(at([1.15, 1.42, -3.0]), at([1.92, 1.3, -2.6]), 32), u, t, 0.0008);
    case 'knocks':
      return push(P(at([BED_DOOR.x - 0.1, 1.15, -3.55]), at([BED_DOOR.x, 1.05, BED_DOOR.z]), 46), P(at([BED_DOOR.x - 0.1, 1.12, -3.3]), at([BED_DOOR.x, 1.05, BED_DOOR.z]), 44), u, t, 0.001);
    case 'turn':
      return push(P(at([BED_DOOR.x + 0.2, 1.45, -1.9]), at(add(NIRAN_BED, [0, 1.15, 0])), 40), P(at([BED_DOOR.x + 0.15, 1.45, -1.95]), at(add(NIRAN_BED, [0, 1.15, 0])), 38), u, t, 0.001);
    case 'voice':
      return push(P(at([0.95, 1.62, -3.75]), at([BED_DOOR.x, 1.05, BED_DOOR.z]), 46), P(at([0.9, 1.6, -3.55]), at([BED_DOOR.x, 1.02, BED_DOOR.z]), 44), u, t, 0.0008);
    case 'seep':
      return push(P(at([-0.45, 0.55, -2.35]), at([BED_DOOR.x, 0.02, -1.85]), 46), P(at([-0.35, 0.5, -2.3]), at([BED_DOOR.x, 0.02, -1.85]), 44), u, t, 0.0008);
    case 'stepaway':
      return push(P(at([-1.6, 1.55, -4.9]), at([0.4, 1.1, -2.2]), 46), P(at([-1.5, 1.55, -4.75]), at([0.4, 1.1, -2.2]), 44), u, t);
    case 'photo': {
      // the photograph: held, then a slow zoom into the corner -- to what stands behind him, then to what it holds
      const st = shotOf('photo').start;
      const k1 = easeInOut(clamp((t - L(45)) / (L(47) - L(45))));
      const k2 = easeInOut(clamp((t - L(48)) / (cue.hit - L(48))));
      const ghostChest = at(add(GHOST_ROOM, [0, 1.2, 0]));
      const y = GHOST_ROOM_YAW;
      const head = at(add(GHOST_ROOM, [HELD[0] * Math.cos(y) + HELD[2] * Math.sin(y), HELD[1], -HELD[0] * Math.sin(y) + HELD[2] * Math.cos(y)]));
      const tgt = lerp3(lerp3(PHOTO_CAM.target, ghostChest, k1), head, k2);
      void st;
      return {...PHOTO_CAM, target: tgt, fov: lerp(lerp(78, 40, k1), 16, k2)};
    }
    default:
      return {...PHOTO_CAM};
  }
};
