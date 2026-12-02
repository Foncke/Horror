import timingsJson from '../../../projects/tent/timings.json';
import {Cam} from '../../three/Common';
import {Timings, clamp, easeInOut, hash, lerp, makeCues} from '../../lib/timeline';

export const timings = timingsJson as unknown as Timings;
const c = makeCues(timings);
const L = (i: number) => c.line(i).start;
const LE = (i: number) => c.line(i).end;

type Narr = {text: string; start: number; end: number};
/** The narrator's lines (Luca): words carry line 100 + k. */
const narration = (timingsJson as unknown as {narration: Narr[]}).narration;
const N = (k: number) => narration[k].start;
const NE = (k: number) => narration[k].end;
/** A word of a narration line (by its first letters). */
const NW = (k: number, prefix: string) => {
  const w = timings.words.find((x) => x.line === 100 + k && x.text.toLowerCase().replace(/[^a-z']/g, '').startsWith(prefix));
  if (!w) throw new Error(`No word "${prefix}" in narration ${k}`);
  return w;
};

/** Story beats (version 2: Jack tells the story), from the narration and the dialogue. */
export const cue = {
  watch: NE(2) + 0.5, // something watches them from the trees
  night: NE(2) + 2.4, // 3:00 AM ("But at exactly three in the morning...")
  knocks: [NE(3) + 0.5, NE(3) + 1.1, NE(3) + 1.7], // "...I heard three knocks." then the knocks themselves, denting the wall
  rec: LE(1) + 0.3, // after waking Mike, Jack starts recording on his phone (the police find it)
  shadow: L(3) + 0.1, // a shape passes across the fabric ("Jack... I know you are awake.")
  turn: NW(7, 'slowly').start, // "I slowly turned toward Mike"
  grab: NW(8, 'grabbed').start, // "Mike grabbed my arm."
  press: L(5) - 0.6, // the real Mike outside, his hand against the wall: "Jack... I'm outside."
  flash: NW(9, 'turned').start, // "I slowly turned my flashlight toward Mike"
  smile: NW(9, 'smiling').start, // "He was smiling."
  reveal: NE(9) + 0.15, // "...His eyes were completely black." -- the loudest hit
  out: NW(11, 'out').end + 0.05, // "The flashlight suddenly went out."
  scream: NW(11, 'out').end + 0.3, // in the dark
  morning: N(12) - 0.4, // THE NEXT MORNING
  silence: NE(13) + 0.1, // "Then another voice whispered:" ... 2+ s of complete silence
  cut: LE(8) + 0.12, // hard cut to black
  text: LE(8) + 0.5, // NEVER CAMP ALONE
  end: LE(8) + 3.6,
};

export type ShotId =
  | 'woods' | 'setup' | 'fireside' | 'promise' | 'breathe' | 'laugh' | 'watch' | 'night' | 'taps' | 'wake' | 'what' | 'letme' | 'name' | 'awake'
  | 'turn' | 'whos' | 'grab' | 'itsme' | 'flash' | 'notsupposed' | 'dark' | 'morning' | 'phone' | 'recording'
  | 'silence' | 'whisper' | 'black';
export type Shot = {id: ShotId; start: number; end: number};

const order: [ShotId, number][] = [
  ['woods', 0], // "We went camping in the middle of the forest,"
  ['setup', NW(0, 'just').start - 0.2], // "just me and my best friend Mike."
  ['fireside', N(1) - 0.3], // across the flames: "Before going to sleep, Mike told me something strange."
  ['promise', L(0) - 0.3], // Mike: "If you hear someone outside the tent tonight..."
  ['laugh', N(2) - 0.25], // "I laughed and went to sleep."
  ['watch', cue.watch],
  ['night', cue.night],
  ['taps', NW(3, 'heard').start - 0.5], // inside: the knocks dent the wall above Jack
  ['wake', N(4) - 0.25], // "I whispered: Mike, wake up. Someone's outside."
  ['what', LE(1) + 0.25], // Mike opens his eyes
  ['letme', N(5) - 0.2], // outside: "Then a strange voice whispered: Guys... let me in."
  ['name', N(6) - 0.2], // "I froze. Nobody knew we were camping here."
  ['awake', NW(6, 'then').start - 0.2], // through his phone: "Then the voice said: Jack... I know you are awake."
  ['turn', N(7) - 0.2], // "My blood ran cold. I slowly turned toward Mike and whispered:"
  ['whos', L(4) - 0.2], // Mike, eyes open, says nothing: "How does it know my name?"
  ['grab', N(8) - 0.2], // "Mike grabbed my arm."
  ['itsme', cue.press - 0.3], // the hand against the wall: "Jack... I'm outside."
  ['breathe', N(9) - 0.2], // "I couldn't breathe."
  ['flash', cue.flash - 0.3], // "I slowly turned my flashlight toward Mike..."
  ['notsupposed', N(10) - 0.2], // "Then he whispered: You weren't supposed to hear that."
  ['dark', cue.out],
  ['morning', cue.morning], // "The next morning, police found our empty tent,"
  ['phone', NW(12, 'but').start - 0.1], // "but they also found my phone."
  ['recording', NW(12, 'on').start - 0.2], // "On the last recording you could hear me screaming: Please..."
  ['silence', LE(7) + 0.3], // "Then another voice whispered:" -- and silence
  ['whisper', L(8) - 0.35], // "There's two of us now."
  ['black', cue.cut],
];
export const shots: Shot[] = order.map(([id, start], i) => ({id, start: Math.max(0, start), end: i + 1 < order.length ? order[i + 1][1] : cue.end}));
export const shotAt = (t: number) => shots.find((s) => t >= s.start && t < s.end) ?? shots[shots.length - 1];
export const shotStart = (id: ShotId) => shots.find((s) => s.id === id)!.start;

export type Mood = 'dusk' | 'night' | 'morning';
export const moodOf = (s: ShotId): Mood => (['woods', 'setup', 'fireside', 'promise', 'laugh', 'watch'].includes(s) ? 'dusk' : ['morning', 'phone', 'recording', 'silence', 'whisper'].includes(s) ? 'morning' : 'night');
/** Shots seen through Jack's phone camera (REC overlay). */
export const PHONE_REC: Partial<Record<ShotId, boolean>> = {awake: true};

// --- the campsite --------------------------------------------------------------------------------------
type V3 = [number, number, number];
export const TENT: V3 = [0, 0, 0]; // dome tent, door facing +z
export const TENT_W = 1.6; // dome radius
export const TENT_H = 1.45; // dome height
export const FIRE: V3 = [0.6, 0, 3.2];
/** Inside the tent: heads at the back (-z), feet to the door. Jack on the left (-x), Mike on the right. */
export const JACK_HEAD: V3 = [-0.6, 0.2, -0.8];
export const MIKE_HEAD: V3 = [0.6, 0.2, -0.8];
/** Where the hand presses through the fabric beside Jack's head (a direction on the unit dome). */
export const PRESS_DIR: V3 = [-0.85, 0.3, -0.35];
export const TAP_DIR: V3 = [-0.76, 0.56, -0.25];
/** Standing either side of the fire at dusk, turned a little towards us. */
export const JACK_DUSK: V3 = [-0.5, 0, 3.7];
export const MIKE_DUSK: V3 = [1.75, 0, 3.7];
export const JACK_DUSK_YAW = 1.0;
export const MIKE_DUSK_YAW = -1.0;
/** The morning: the officer with the phone, and where Jack stands among the trees behind him. */
export const OFFICER: V3 = [0.9, 0, 2.4];
export const OFFICER_YAW = 0.35;
export const JACK_BEHIND: V3 = [1.81, 0, -5.38]; // just behind the tent, at the edge of the trees
export const JACK_BEHIND_YAW = -0.034; // facing the officer (and us)
/** In the morning Mike (the thing) stands at JACK_BEHIND and Jack (taken) just behind his shoulder. */
export const JACK_TAKEN: V3 = [2.36, 0, -5.85];
/** Where Jack's phone lay in the leaves, by the tent door. */
export const PHONE_SPOT: V3 = [0.32, 0.012, 2.05];
/** A point in the officer's own frame (he faces +z at yaw 0), in the world. */
export const offi = (p: V3): V3 => {
  const c = Math.cos(OFFICER_YAW);
  const s = Math.sin(OFFICER_YAW);
  return [OFFICER[0] + p[0] * c + p[2] * s, OFFICER[1] + p[1], OFFICER[2] - p[0] * s + p[2] * c];
};
/** In front of a standing figure (yaw), at a distance, at eye height. */
const facing = (at: V3, yaw: number, d: number, side: number, y: number): V3 => [at[0] + Math.sin(yaw) * d + Math.cos(yaw) * side, y, at[2] + Math.cos(yaw) * d - Math.sin(yaw) * side];
/** Where the hand presses, as a point on the fabric (for aiming cameras). */
export const PRESS_POINT: V3 = (() => {
  const l = Math.hypot(...PRESS_DIR);
  return [(PRESS_DIR[0] / l) * TENT_W, (PRESS_DIR[1] / l) * TENT_H, (PRESS_DIR[2] / l) * TENT_W];
})();

/** How far Jack has turned his head to Mike (0 = face up, 1 = facing Mike). */
export const TURN_SECS = 1.7;
export const jackTurn = (t: number) => {
  if (t < cue.turn) return 0.15;
  return lerp(0.15, 1, easeInOut(clamp((t - cue.turn) / TURN_SECS)));
};

// --- cameras -----------------------------------------------------------------------------------------
const lerp3 = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const add = (...vs: V3[]): V3 => vs.reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], [0, 0, 0]);
const drift = (t: number, amp: number): V3 => [Math.sin(t * 0.7) * amp, Math.sin(t * 0.9 + 1) * amp * 0.7, 0];
/** A held phone: small, slow wobble plus a faint tremor. */
const hand = (t: number, amp: number): V3 => [
  (Math.sin(t * 1.3) * 0.6 + Math.sin(t * 3.7 + 1) * 0.25 + (hash(Math.floor(t * 20)) - 0.5) * 0.08) * amp,
  (Math.sin(t * 1.1 + 2) * 0.6 + Math.sin(t * 4.1) * 0.2) * amp,
  0,
];
const push = (from: Cam, to: Cam, u: number, t: number, amp = 0.003): Cam => {
  const e = easeInOut(u * 0.85 + 0.075);
  const d = drift(t, amp);
  return {pos: add(lerp3(from.pos, to.pos, e), d), target: add(lerp3(from.target, to.target, e), [d[0] * 0.4, d[1] * 0.4, 0]), fov: lerp(from.fov ?? 40, to.fov ?? 40, e), near: 0.02, far: 160};
};

export const cameraAt = (t: number): Cam => {
  const s = shotAt(t);
  const u = clamp((t - s.start) / (s.end - s.start));
  const jh = JACK_HEAD;
  const mh = MIKE_HEAD;
  const head = (p: V3): V3 => [p[0], 1.42, p[2]];
  switch (s.id) {
    case 'woods':
      // through the trees towards the campsite at dusk
      return push({pos: [-3.2, 1.6, 12.0], target: [0.4, 0.9, 2.4], fov: 46}, {pos: [-2.5, 1.5, 9.8], target: [0.4, 0.9, 2.4], fov: 42}, u, t, 0.003);
    case 'setup':
      // the two of them by the fire, the tent behind
      return push({pos: [0.6, 1.6, 9.6], target: [0.6, 1.0, 3.3], fov: 50}, {pos: [0.6, 1.55, 9.0], target: [0.6, 1.0, 3.3], fov: 48}, u, t, 0.002);
    case 'promise':
      return push({pos: facing(MIKE_DUSK, MIKE_DUSK_YAW, 2.1, 0.25, 1.45), target: head(MIKE_DUSK), fov: 32}, {pos: facing(MIKE_DUSK, MIKE_DUSK_YAW, 1.8, 0.2, 1.44), target: head(MIKE_DUSK), fov: 32}, u, t, 0.0015);
    case 'fireside':
      // low, beside the fire: Mike across the flames, lit from below, staring into them
      return push({pos: add(FIRE, [-0.95, 0.72, -0.32]), target: add(MIKE_DUSK, [0, 1.36, 0]), fov: 32}, {pos: add(FIRE, [-0.85, 0.86, -0.28]), target: add(MIKE_DUSK, [0, 1.38, 0]), fov: 30}, u, t, 0.0015);
    case 'laugh':
      return push({pos: facing(JACK_DUSK, JACK_DUSK_YAW, 2.1, -0.25, 1.45), target: head(JACK_DUSK), fov: 32}, {pos: facing(JACK_DUSK, JACK_DUSK_YAW, 1.8, -0.2, 1.44), target: head(JACK_DUSK), fov: 32}, u, t, 0.0015);
    case 'watch':
      // from deep in the trees, low behind a trunk: the campsite, small and far off
      return push({pos: [5.5, 1.1, -9.0], target: [0.6, 0.8, 2.2], fov: 30}, {pos: [5.3, 1.1, -8.4], target: [0.6, 0.8, 2.2], fov: 28}, u, t, 0.0015);
    case 'night':
      return push({pos: [2.8, 1.7, 7.8], target: [0, 0.7, 0], fov: 42}, {pos: [2.4, 1.6, 6.6], target: [0, 0.7, 0], fov: 40}, u, t, 0.0015);
    case 'taps':
      // inside: both asleep, the wall above Jack's head
      return push({pos: [0.35, 1.15, 0.8], target: [-0.8, 0.55, -0.6], fov: 58}, {pos: [0.3, 1.12, 0.68], target: [-0.8, 0.55, -0.6], fov: 56}, u, t, 0.0015);
    case 'wake':
    case 'name':
    case 'breathe':
      // Jack, close, from the foot of the tent
      return push({pos: add(jh, [0.45, 0.88, 0.75]), target: add(jh, [0.0, 0.0, 0.05]), fov: 50}, {pos: add(jh, [0.4, 0.82, 0.66]), target: add(jh, [0.0, 0.0, 0.05]), fov: 48}, u, t, 0.0012);
    case 'what':
      return push({pos: add(mh, [-0.45, 0.88, 0.75]), target: add(mh, [0.0, 0.0, 0.05]), fov: 50}, {pos: add(mh, [-0.4, 0.82, 0.66]), target: add(mh, [0.0, 0.0, 0.05]), fov: 48}, u, t, 0.0012);
    case 'awake': {
      // through Jack's phone: the wall of the tent, a shape passing outside
      const h = hand(t, 0.006);
      return {pos: add(jh, [0.15, 0.5, 0.45], h), target: add([-1.5, 0.62, -0.35], [h[0] * 2, h[1] * 2, 0]), fov: 56, near: 0.02, far: 160};
    }
    case 'letme':
      // outside in the dark trees: the tent glowing with the phone light inside
      return push({pos: [-4.8, 1.0, 1.2], target: [0, 0.6, -0.1], fov: 40}, {pos: [-4.3, 0.98, 1.1], target: [0, 0.6, -0.1], fov: 38}, u, t, 0.0015);
    case 'itsme':
      // over Jack to the wall beside his head: the hand pressing in
      return push({pos: [0.25, 1.05, 0.25], target: lerp3(PRESS_POINT, jh, 0.4), fov: 46}, {pos: [0.18, 1.0, 0.12], target: lerp3(PRESS_POINT, jh, 0.4), fov: 44}, u, t, 0.0012);
    case 'turn':
      // from Mike's side: Jack slowly turns his head from the wall until he is looking straight at him (at us)
      return push({pos: add(jh, [0.66, 0.86, 0.62]), target: add(jh, [0.02, 0.0, 0.04]), fov: 46}, {pos: add(jh, [0.58, 0.78, 0.54]), target: add(jh, [0.02, 0.0, 0.04]), fov: 44}, u, t, 0.0008);
    case 'whos':
      return push({pos: add(mh, [-0.5, 0.85, 0.75]), target: mh, fov: 44}, {pos: add(mh, [-0.4, 0.7, 0.6]), target: mh, fov: 42}, u, t, 0.0008);
    case 'grab':
      // between them, from above: Mike's hand closes round Jack's arm
      return push({pos: [0.05, 0.98, 0.3], target: [-0.36, 0.3, -0.22], fov: 40}, {pos: [0.0, 0.9, 0.22], target: [-0.36, 0.3, -0.22], fov: 38}, u, t, 0.0008);
    case 'flash':
    case 'notsupposed':
      // the flashlight finds his face: close, from Jack's side
      return push({pos: add(mh, [-0.58, 0.72, 0.66]), target: add(mh, [0, 0.02, 0]), fov: 42}, {pos: add(mh, [-0.5, 0.62, 0.56]), target: add(mh, [0, 0.02, 0]), fov: 40}, u, t, 0.001);
    case 'morning':
      return push({pos: [-3.6, 1.6, 8.5], target: [0.4, 0.8, 0.6], fov: 46}, {pos: [-3.2, 1.6, 7.6], target: [0.4, 0.8, 0.6], fov: 44}, u, t, 0.003);
    case 'phone':
      // his phone, face up in the wet leaves by the tent door, an evidence marker beside it
      return push({pos: add(PHONE_SPOT, [-0.42, 0.55, 0.62]), target: add(PHONE_SPOT, [0.02, 0.0, -0.02]), fov: 38}, {pos: add(PHONE_SPOT, [-0.36, 0.48, 0.54]), target: add(PHONE_SPOT, [0.02, 0.0, -0.02]), fov: 36}, u, t, 0.0008);
    case 'recording':
      // looking down past the officer's shoulder at the phone in his hand, the recording playing
      return push({pos: offi([0.46, 1.5, 0.12]), target: offi([0.1, 1.11, 0.47]), fov: 32}, {pos: offi([0.42, 1.46, 0.16]), target: offi([0.1, 1.11, 0.47]), fov: 30}, u, t, 0.0008);
    case 'silence':
      // the officer, from the front; far behind him, just past the tent at the edge of the trees, the two of them, standing still
      return push({pos: [1.44, 1.45, 5.61], target: [1.04, 1.25, -0.38], fov: 40}, {pos: [1.43, 1.45, 5.25], target: [1.04, 1.25, -0.38], fov: 38}, u, t, 0.001);
    case 'whisper':
      // Mike (the thing) with the grin, Jack just behind his shoulder: two of them now
      return push({pos: facing(JACK_BEHIND, JACK_BEHIND_YAW, 3.4, 0.22, 1.5), target: add(head(JACK_BEHIND), [0.24, -0.05, -0.1]), fov: 30}, {pos: facing(JACK_BEHIND, JACK_BEHIND_YAW, 2.8, 0.2, 1.48), target: add(head(JACK_BEHIND), [0.24, -0.05, -0.1]), fov: 30}, u, t, 0.0008);
    default:
      return {pos: [0, 1.5, 5], target: [0, 0.8, 0], fov: 40, near: 0.02, far: 160};
  }
};
