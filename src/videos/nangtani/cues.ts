import timingsJson from '../../../projects/nangtani/timings.json';
import {Cam} from '../../three/Common';
import {Timings, clamp, easeInOut, hash, lerp, makeCues} from '../../lib/timeline';

export const timings = timingsJson as unknown as Timings;
const c = makeCues(timings);
const w = (li: number, p: string, n = 0) => c.word(li, p, n).start;
const L = (i: number) => c.line(i).start;
const LE = (i: number) => c.line(i).end;
const LEAD = 0.12;

export const cue = {
  follow: w(0, 'follow'),
  appears: w(5, 'appears'),
  wearing: w(5, 'wearing'),
  saw: w(6, 'saw'),
  pointed: w(10, 'pointed'),
  strange: w(12, 'strange'),
  feet: w(13, 'feet'),
  ran: w(16, 'ran'),
  grabbed: w(19, 'grabbed'),
  turned: w(25, 'slowly'),
  /** Hard cut to black after "She's not behind you anymore." (picture and sound), then 3 s of silent black (owner's choice: no whisper). */
  cut: LE(30) + 0.12,
  whisper: L(31),
  end: LE(30) + 0.12 + 3.0,
};

export type SetName = 'grove' | 'house' | 'memory' | 'black';
export type ShotId =
  | 'grove' | 'follow' | 'shrine' | 'name' | 'trunk' | 'day' | 'appear' | 'dress' | 'walk' | 'sees' | 'smile' | 'asks'
  | 'silent' | 'point' | 'closer' | 'strange' | 'feet' | 'remember' | 'warning' | 'run' | 'home' | 'terrified' | 'grab'
  | 'sawher' | 'nod' | 'cry' | 'why' | 'behind' | 'turn' | 'nobody' | 'leaves' | 'rustle' | 'ohno' | 'above' | 'black';
export type Shot = {id: ShotId; set: SetName; start: number; end: number};

const order: [ShotId, SetName, number][] = [
  ['grove', 'grove', 0],
  ['follow', 'grove', cue.follow - 1.0],
  ['shrine', 'grove', L(1) - LEAD],
  ['name', 'grove', L(2) - LEAD],
  ['trunk', 'grove', L(3) - LEAD],
  ['day', 'grove', L(4) - LEAD],
  ['appear', 'grove', L(5) - LEAD],
  ['dress', 'grove', cue.wearing - 0.15],
  ['walk', 'grove', L(6) - LEAD],
  ['sees', 'grove', cue.saw - 0.1],
  ['smile', 'grove', L(7) - 0.05],
  ['asks', 'grove', L(8) - 0.05],
  ['silent', 'grove', L(9) - LEAD],
  ['point', 'grove', L(10) - LEAD],
  ['closer', 'grove', L(11) - 0.05],
  ['strange', 'grove', L(12) - LEAD],
  ['feet', 'grove', L(13) - LEAD],
  ['remember', 'grove', L(14) - LEAD],
  ['warning', 'memory', L(15) - 0.2],
  ['run', 'grove', L(16) - LEAD],
  ['home', 'house', L(17) - LEAD],
  ['terrified', 'house', L(18) - LEAD],
  ['grab', 'house', L(19) - LEAD],
  ['sawher', 'house', L(20) - 0.2],
  ['nod', 'house', L(21) - 0.1],
  ['cry', 'house', L(22) - LEAD],
  ['why', 'house', L(23) - 0.2],
  ['behind', 'house', L(24) - 0.15],
  ['turn', 'house', L(25) - LEAD],
  ['nobody', 'house', L(26) - 0.1],
  ['leaves', 'house', L(27) - LEAD],
  ['rustle', 'house', L(28) - 0.1],
  ['ohno', 'house', L(29) - 0.25],
  ['above', 'house', L(30) - 0.15],
  ['black', 'black', cue.cut],
];

export const shots: Shot[] = order.map(([id, set, start], i) => ({id, set, start: Math.max(0, start), end: i + 1 < order.length ? order[i + 1][2] : cue.end}));
export const shotAt = (t: number) => shots.find((s) => t >= s.start && t < s.end) ?? shots[shots.length - 1];
export const shotStart = (id: ShotId) => shots.find((s) => s.id === id)!.start;

export type Mood = 'night' | 'day' | 'dusk';
export const moodOf = (s: ShotId): Mood => (s === 'day' ? 'day' : s === 'warning' ? 'dusk' : 'night');

// --- places ---------------------------------------------------------------------------
type V3 = [number, number, number];
/** The banana grove and its path (x ~ 0, running along z). */
export const HER_TREE: V3 = [1.95, 0, -6.3];
export const TANI: V3 = [1.15, 0, -5.55];
export const SHRINE: V3 = [-2.3, 0, 3.6];
/** Grandmother's house, far from the grove so the sets never overlap. */
export const HOUSE: V3 = [80, 0, 0];
export const H = (p: V3): V3 => [HOUSE[0] + p[0], HOUSE[1] + p[1], HOUSE[2] + p[2]];
export const PORCH_Y = 1.76;
export const GRAN: V3 = [0.2, PORCH_Y, 1.64]; // just out of the doorway
export const BOY: V3 = [0.32, PORCH_Y, 2.32]; // on the porch, facing her
export const YARD_TANI: V3 = [1.25, 0, 7.6]; // behind him, among the banana trees in the yard
export const OVER_TREE: V3 = [1.95, 0, 3.05]; // the banana tree whose leaves hang over the porch

/** Nang Tani floats a hand's breadth above the ground, rising and settling slowly. */
export const floatY = (t: number) => 0.27 + Math.sin(t * 1.1) * 0.025;
/** She faces the young man on the path. */
export const TANI_YAW = -0.5;

// --- the young man on the path ---------------------------------------------------------
const WALK_SPEED = 1.15;
const STOP_Z = -3.3;
/** Where he is on the path, which way he faces, and his walk phase. */
export const manAt = (t: number): {pos: V3; yaw: number; walk: number; stride: number} => {
  const walkStart = shotStart('walk');
  const stopAt = cue.saw + 0.25;
  if (t < shotStart('closer') || t >= shotStart('run')) {
    if (t >= shotStart('run')) {
      // he turns and runs back up the path
      const k = t - shotStart('run');
      const turn = easeInOut(clamp(k / 0.35));
      const z = STOP_Z - 0.45 + Math.max(0, k - 0.25) * 3.6;
      return {pos: [lerp(0.25, 0.0, turn), 0, z], yaw: lerp(Math.PI - 0.45, 0, turn), walk: k * 9.5, stride: 0.55 * turn};
    }
    if (t < stopAt) {
      const z = STOP_Z + (stopAt - t) * WALK_SPEED;
      const slow = clamp((stopAt - t) / 0.5);
      return {pos: [0, 0, z], yaw: Math.PI, walk: (t - walkStart) * 4.4, stride: 0.3 * slow};
    }
    return {pos: [0, 0, STOP_Z], yaw: Math.PI - easeInOut(clamp((t - stopAt) / 0.8)) * 0.45, walk: 0, stride: 0};
  }
  // one hesitant step closer
  const u = easeInOut(clamp((t - shotStart('closer') - 0.1) / 0.9));
  return {pos: [lerp(0, 0.25, u), 0, lerp(STOP_Z, STOP_Z - 0.45, u)], yaw: Math.PI - 0.45, walk: u * Math.PI, stride: 0.22 * Math.sin(u * Math.PI)};
};

// --- cameras ----------------------------------------------------------------------------
const lerp3 = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const add = (...vs: V3[]): V3 => vs.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0]);
const drift = (t: number, amp: number): V3 => [Math.sin(t * 0.7) * amp, Math.sin(t * 0.9 + 1) * amp * 0.7, 0];
const shake = (t: number, amp: number): V3 => [
  (Math.sin(t * 13.1) * 0.5 + Math.sin(t * 23.7 + 1) * 0.3 + (hash(Math.floor(t * 30)) - 0.5) * 0.2) * amp,
  (Math.sin(t * 11.3 + 2) * 0.5 + Math.sin(t * 19.1) * 0.3) * amp,
  0,
];
/** Slow push-in on every shot. */
const push = (from: Cam, to: Cam, u: number, t: number, amp = 0.003): Cam => {
  const e = easeInOut(u * 0.85 + 0.075);
  const d = drift(t, amp);
  return {
    pos: add(lerp3(from.pos, to.pos, e), d),
    target: add(lerp3(from.target, to.target, e), [d[0] * 0.4, d[1] * 0.4, 0]),
    fov: lerp(from.fov ?? 40, to.fov ?? 40, e),
    near: 0.03,
    far: 200,
  };
};

/** Head heights (feet at the origin): standing ~1.59; hers floats higher. */
const HEAD = 1.59;
export const taniHead = (t: number): V3 => [TANI[0], HEAD + floatY(t), TANI[2]];

export const cameraAt = (t: number): Cam => {
  const s = shotAt(t);
  const u = clamp((t - s.start) / (s.end - s.start));
  const th = taniHead(t);
  const man = manAt(t);
  const mh: V3 = [man.pos[0], HEAD, man.pos[2]];
  switch (s.id) {
    case 'grove':
      // over the banana grove at night, the path running into the dark
      return push({pos: [0.4, 2.6, 12], target: [0.2, 1.8, -10], fov: 50}, {pos: [0.3, 2.3, 8.5], target: [0.2, 1.8, -10], fov: 46}, u, t, 0.004);
    case 'follow':
      // far down the path: a woman in green walking into the trees, a man following her
      return push({pos: [-0.3, 1.7, 4.0], target: [0.6, 1.3, -14], fov: 34}, {pos: [-0.25, 1.7, 3.0], target: [0.6, 1.3, -14], fov: 30}, u, t, 0.002);
    case 'shrine':
      return push({pos: add(SHRINE, [2.3, 1.35, 2.9]), target: add(SHRINE, [0, 0.8, 0.25]), fov: 40}, {pos: add(SHRINE, [1.9, 1.25, 2.4]), target: add(SHRINE, [0, 0.85, 0.25]), fov: 38}, u, t, 0.002);
    case 'name':
      return push({pos: add(th, [-0.95, 0.0, 1.75]), target: add(th, [0, -0.12, 0]), fov: 36}, {pos: add(th, [-0.8, 0.0, 1.5]), target: add(th, [0, -0.1, 0]), fov: 34}, u, t, 0.0015);
    case 'trunk':
      return push({pos: add(HER_TREE, [-1.9, 1.4, 2.3]), target: add(HER_TREE, [0, 1.6, 0]), fov: 44}, {pos: add(HER_TREE, [-1.1, 1.3, 1.4]), target: add(HER_TREE, [0, 1.5, 0]), fov: 40}, u, t, 0.002);
    case 'day':
      return push({pos: [-0.6, 1.7, 2.0], target: [1.4, 1.6, -6.3], fov: 46}, {pos: [-0.45, 1.7, 1.2], target: [1.4, 1.6, -6.3], fov: 44}, u, t, 0.002);
    case 'appear':
      // locked off on the tree; a leaf in the foreground swings aside and she is standing there
      return push({pos: [-0.9, 1.55, -1.6], target: add(TANI, [0, 1.25, 0]), fov: 40}, {pos: [-0.8, 1.55, -1.9], target: add(TANI, [0, 1.3, 0]), fov: 38}, u, t, 0.0015);
    case 'dress': {
      // up the green dress to her face
      const e = easeInOut(u);
      return {pos: add(TANI, [-0.95, lerp(0.75, 1.5, e), 1.45]), target: add(TANI, [0, lerp(0.6, 1.6, e), 0]), fov: 34, near: 0.03, far: 200};
    }
    case 'walk':
      // beside him as he walks home, his lantern swinging
      return {pos: add(mh, [-1.6, -0.1, -1.1]), target: add(mh, [0.2, -0.2, 0.4]), fov: 44, near: 0.03, far: 200};
    case 'sees':
      // over his shoulder: her, beside the banana tree ahead
      return push({pos: add(mh, [-0.95, 0.38, 1.2]), target: add(th, [0, -0.45, 0]), fov: 40}, {pos: add(mh, [-0.9, 0.36, 1.05]), target: add(th, [0, -0.35, 0]), fov: 36}, u, t, 0.002);
    case 'smile':
    case 'silent':
      return push({pos: add(th, [-0.62, -0.02, 1.05]), target: add(th, [0, -0.07, 0]), fov: 32}, {pos: add(th, [-0.52, -0.02, 0.9]), target: add(th, [0, -0.06, 0]), fov: 30}, u, t, 0.0012);
    case 'asks':
      // over her shoulder to him, lantern raised
      return push({pos: add(th, [-0.2, 0.06, -0.75]), target: add(mh, [0, -0.15, 0]), fov: 38}, {pos: add(th, [-0.17, 0.06, -0.62]), target: add(mh, [0, -0.12, 0]), fov: 35}, u, t, 0.0015);
    case 'point':
      // wider: she lifts her arm and points into the dark behind her; we drift towards it
      return push({pos: [-0.95, 1.95, -2.2], target: add(TANI, [0.2, 1.2, -0.1]), fov: 44}, {pos: [-0.75, 1.95, -2.7], target: add(HER_TREE, [0.3, 1.4, -0.4]), fov: 38}, u, t, 0.002);
    case 'closer':
      // over her shoulder: he steps towards her
      return push({pos: [1.3, 1.6, -6.95], target: [0.05, 1.15, -3.6], fov: 42}, {pos: [1.28, 1.6, -6.8], target: [0.05, 1.15, -3.65], fov: 40}, u, t, 0.002);
    case 'strange':
    case 'remember': {
      // his face, close, lit by his lantern
      const tr = s.id === 'remember' ? shake(t, 0.002) : ([0, 0, 0] as V3);
      return push({pos: add(mh, [0.95, -0.05, -1.1], tr), target: add(mh, [0, -0.06, 0]), fov: 32}, {pos: add(mh, [0.8, -0.05, -0.92], tr), target: add(mh, [0, -0.05, 0]), fov: 30}, u, t, 0.0012);
    }
    case 'feet': {
      // down to the hem: her feet hang above the ground
      const e = easeInOut(clamp(u * 1.15));
      return {pos: add(TANI, [-1.15, lerp(1.0, 0.16, e), 0.95]), target: add(TANI, [0, lerp(0.8, 0.22, e), 0]), fov: 36, near: 0.03, far: 200};
    }
    case 'run':
      // low on the path in front of him as he runs at us; far behind, she has not moved
      return {pos: [0.25 + Math.sin(t * 9) * 0.01, 0.75, man.pos[2] + 2.6], target: [0.25, 1.05, man.pos[2] - 4], fov: 46, near: 0.03, far: 200};
    // --- the memory: his grandmother on the porch at dusk ------------------------------------
    case 'warning': {
      const head = H([0.2, PORCH_Y + 0.85, 2.0]);
      return push({pos: add(head, [0.3, 0.0, 1.75]), target: add(head, [0, -0.18, 0]), fov: 36}, {pos: add(head, [0.25, 0.0, 1.5]), target: add(head, [0, -0.16, 0]), fov: 34}, u, t, 0.0015);
    }
    // --- home ----------------------------------------------------------------------------------
    case 'home':
      return push({pos: H([4.2, 2.0, 11.0]), target: H([-0.6, 1.8, 2.0]), fov: 46}, {pos: H([3.8, 2.0, 9.8]), target: H([-0.6, 1.9, 2.0]), fov: 44}, u, t, 0.003);
    case 'terrified':
    case 'sawher':
    case 'cry':
    case 'why': {
      const head = H(add(GRAN, [0, HEAD, 0]));
      return push({pos: add(head, [1.05, -0.05, 0.8]), target: add(head, [0, -0.14, 0]), fov: 32}, {pos: add(head, [0.92, -0.05, 0.7]), target: add(head, [0, -0.12, 0]), fov: 30}, u, t, 0.0012);
    }
    case 'grab':
      return push({pos: H([2.35, PORCH_Y + 1.5, 2.45]), target: H([0.25, PORCH_Y + 1.15, 1.98]), fov: 40}, {pos: H([2.2, PORCH_Y + 1.48, 2.4]), target: H([0.25, PORCH_Y + 1.15, 1.98]), fov: 38}, u, t, 0.0015);
    case 'nod': {
      const head = H(add(BOY, [0, HEAD, 0]));
      return push({pos: add(head, [-0.45, -0.05, -1.3]), target: add(head, [0, -0.14, 0]), fov: 32}, {pos: add(head, [-0.4, -0.05, -1.15]), target: add(head, [0, -0.12, 0]), fov: 30}, u, t, 0.0012);
    }
    case 'behind':
      // over her shoulder: him at the door, and out in the yard behind him, her
      return push({pos: H([0.45, PORCH_Y + 1.55, 1.28]), target: H([0.6, 2.75, 4.8]), fov: 46}, {pos: H([0.46, PORCH_Y + 1.55, 1.36]), target: H([0.62, 2.7, 4.8]), fov: 43}, u, t, 0.0015);
    case 'turn':
      // from the yard: he turns round towards us
      return push({pos: H([0.4, PORCH_Y + 1.3, 5.2]), target: H(add(BOY, [0, HEAD - 0.1, 0])), fov: 34}, {pos: H([0.38, PORCH_Y + 1.3, 4.7]), target: H(add(BOY, [0, HEAD - 0.1, 0])), fov: 32}, u, t, 0.0015);
    case 'nobody':
      // what he sees: the yard, the banana trees, no one
      return push({pos: H(add(BOY, [0.02, HEAD + 0.02, 0.3])), target: H([1.1, 1.3, 7.6]), fov: 46}, {pos: H(add(BOY, [0.02, HEAD + 0.02, 0.36])), target: H([1.12, 1.3, 7.6]), fov: 42}, u, t, 0.003);
    case 'leaves':
    case 'ohno': {
      const head = H(add(GRAN, [0, HEAD, 0]));
      return push({pos: add(head, [1.0, -0.2, 1.0]), target: add(head, [0, -0.05, 0]), fov: 32}, {pos: add(head, [0.9, -0.2, 0.9]), target: add(head, [0, -0.04, 0]), fov: 30}, u, t, 0.0012);
    }
    case 'rustle':
      // the banana leaves over the porch, stirring
      return push({pos: H([0.5, PORCH_Y + 1.5, 2.3]), target: H([1.7, 4.6, 2.9]), fov: 46}, {pos: H([0.55, PORCH_Y + 1.5, 2.35]), target: H([1.7, 4.7, 2.9]), fov: 42}, u, t, 0.002);
    case 'above':
      // from up among the leaves, looking down on them both; her hair hangs past us
      return push({pos: H([0.62, 4.5, 2.6]), target: H([0.22, PORCH_Y + 1.3, 1.8]), fov: 54}, {pos: H([0.6, 4.38, 2.55]), target: H([0.22, PORCH_Y + 1.3, 1.8]), fov: 51}, u, t, 0.0012);
    default:
      return {pos: [0, 1.5, 5], target: [0, 1.2, 0], fov: 40, near: 0.03, far: 200};
  }
};
