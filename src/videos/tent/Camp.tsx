import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {Character} from '../../three/Character';
import {Box, Spot, glow, std} from '../../three/Common';
import {FaceKind, canvasTexture} from '../../three/textures';
import {clamp, easeInOut, easeOut, hash, lerp} from '../../lib/timeline';
import {
  FIRE, JACK_BEHIND, JACK_BEHIND_YAW, JACK_TAKEN, PHONE_SPOT, JACK_DUSK, JACK_DUSK_YAW, JACK_HEAD, MIKE_DUSK, MIKE_DUSK_YAW, MIKE_HEAD, Mood, OFFICER, OFFICER_YAW, PRESS_DIR, ShotId, TAP_DIR, TENT, TENT_H, TENT_W, TURN_SECS, cue, jackTurn,
} from './cues';

type V3 = [number, number, number];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// ============================================================== sky and fog
const SKY: Record<Mood, {top: string; horizon: string; fog: string; density: number; stars: number}> = {
  dusk: {top: '#2a3456', horizon: '#c4744a', fog: '#4a3e44', density: 0.035, stars: 0},
  night: {top: '#020408', horizon: '#0c1620', fog: '#070b10', density: 0.06, stars: 1},
  morning: {top: '#8a98a8', horizon: '#c8ccc8', fog: '#a8b0b0', density: 0.07, stars: 0},
};
const skyMat = () =>
  new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {uTop: {value: new THREE.Color()}, uHorizon: {value: new THREE.Color()}, uStars: {value: 0}},
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 uTop, uHorizon; uniform float uStars; varying vec3 vDir;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        float y = clamp(vDir.y * 1.6, 0.0, 1.0);
        vec3 c = mix(uHorizon, uTop, pow(y, 0.7));
        vec2 g = floor(vDir.xz / max(vDir.y, 0.05) * 110.0);
        c += vec3(step(0.996, h(g)) * uStars * smoothstep(0.15, 0.5, vDir.y)) * 0.9;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
const Sky: React.FC<{mood: Mood}> = ({mood}) => {
  const scene = useThree((st) => st.scene);
  const s = SKY[mood];
  useLayoutEffect(() => {
    scene.background = new THREE.Color(s.fog);
    scene.fog = new THREE.FogExp2(s.fog, s.density);
  }, [scene, s.fog, s.density]);
  const mat = useMemo(skyMat, []);
  mat.uniforms.uTop.value.set(s.top);
  mat.uniforms.uHorizon.value.set(s.horizon);
  mat.uniforms.uStars.value = s.stars;
  return (
    <group>
      <mesh material={mat} scale={120} frustumCulled={false}>
        <sphereGeometry args={[1, 32, 16]} />
      </mesh>
      {mood === 'night' && (
        <mesh position={[-40, 60, -70]} material={m('moon', () => new THREE.MeshBasicMaterial({color: '#dfe6ee', fog: false}))}>
          <circleGeometry args={[3, 40]} />
        </mesh>
      )}
    </group>
  );
};

const mats = new Map<string, THREE.Material>();
const m = (key: string, make: () => THREE.Material) => {
  if (!mats.has(key)) mats.set(key, make());
  return mats.get(key)!;
};

// ============================================================== textures
const floorTex = () =>
  canvasTexture(
    'nc-floor',
    512,
    512,
    (ctx, w, h) => {
      const r = rng(13);
      ctx.fillStyle = '#3a3022';
      ctx.fillRect(0, 0, w, h);
      // pine needles and dead leaves
      for (let i = 0; i < 2600; i++) {
        ctx.strokeStyle = ['#5a4628', '#6e5432', '#4a3a22', '#7a6038', '#3a4a24'][i % 5];
        ctx.lineWidth = 1 + r() * 1.5;
        const x = r() * w;
        const y = r() * h;
        const a = r() * Math.PI;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(a) * (6 + r() * 10), y + Math.sin(a) * (6 + r() * 10));
        ctx.stroke();
      }
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = ['#6a4a22', '#8a5a28', '#4a3a1e', '#2f3a1e'][i % 4];
        ctx.beginPath();
        ctx.ellipse(r() * w, r() * h, 4 + r() * 7, 2 + r() * 4, r() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    {repeat: [40, 40]},
  );

const fabricTex = () =>
  canvasTexture(
    'nc-fabric',
    512,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#9aa860';
      ctx.fillRect(0, 0, w, h);
      // panels with seams; a darker band at the base
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = i % 2 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.04)';
        ctx.fillRect((i * w) / 8, 0, w / 8, h);
        ctx.fillStyle = 'rgba(40,46,20,0.6)';
        ctx.fillRect((i * w) / 8, 0, 2, h);
      }
      ctx.fillStyle = '#4a5a2a';
      ctx.fillRect(0, h * 0.86, w, h * 0.14);
      // ripstop grid
      ctx.strokeStyle = 'rgba(0,0,0,0.05)';
      for (let x = 0; x < w; x += 8) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 8) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    },
    {repeat: [1, 1]},
  );

/** A tall shadow (head, shoulders) seen through the fabric; and a hand with spread fingers. */
const shadowTex = () =>
  canvasTexture('nc-shadow', 256, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.filter = 'blur(14px)';
    ctx.fillStyle = 'rgba(0,0,0,0.85)';
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.16, w * 0.16, h * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w * 0.42, h * 0.24);
    ctx.lineTo(w * 0.58, h * 0.24);
    ctx.lineTo(w * 0.9, h * 0.36);
    ctx.lineTo(w * 0.78, h);
    ctx.lineTo(w * 0.22, h);
    ctx.lineTo(w * 0.1, h * 0.36);
    ctx.closePath();
    ctx.fill();
    ctx.filter = 'none';
  });
const handTex = () =>
  canvasTexture('nc-hand', 256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.filter = 'blur(2.5px)';
    ctx.fillStyle = 'rgba(0,0,0,0.9)';
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.64, w * 0.2, h * 0.17, 0, 0, Math.PI * 2);
    ctx.fill();
    // long fingers, too long, with knuckles
    for (let i = 0; i < 4; i++) {
      const x = w * (0.305 + i * 0.13);
      const top = h * (0.1 + (i === 0 || i === 3 ? 0.07 : 0));
      ctx.beginPath();
      ctx.moveTo(x - w * 0.045, h * 0.62);
      ctx.quadraticCurveTo(x - w * 0.045, h * 0.35, x - w * 0.012, top);
      ctx.quadraticCurveTo(x, top - h * 0.03, x + w * 0.012, top);
      ctx.quadraticCurveTo(x + w * 0.05, h * 0.35, x + w * 0.045, h * 0.62);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.ellipse(w * 0.2, h * 0.68, w * 0.04, h * 0.13, -0.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.filter = 'none';
  });

const tapeTex = () =>
  canvasTexture(
    'nc-tape',
    512,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = '#f2cc1a';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#111';
      ctx.font = '800 34px Inter';
      ctx.textBaseline = 'middle';
      ctx.fillText('POLICE LINE  DO NOT CROSS', 18, h / 2 + 1);
    },
    {repeat: [3, 1]},
  );

const recPlaybackTex = () =>
  canvasTexture('nc-playback', 240, 480, (ctx, w, h) => {
    ctx.fillStyle = '#05070a';
    ctx.fillRect(0, 0, w, h);
    // the frozen frame of the recording: green fabric in phone light, a dark shape
    const g = ctx.createRadialGradient(w * 0.5, h * 0.35, 10, w * 0.5, h * 0.35, 170);
    g.addColorStop(0, '#5a6a34');
    g.addColorStop(1, '#0a0c06');
    ctx.fillStyle = g;
    ctx.fillRect(10, 40, w - 20, h * 0.55);
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.beginPath();
    ctx.ellipse(w * 0.62, h * 0.24, 22, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(w * 0.52, h * 0.29, 44, 120);
    ctx.fillStyle = '#fff';
    ctx.font = '600 16px Inter';
    ctx.fillText('VID_0302.mp4', 14, 28);
    ctx.fillStyle = '#d23a2a';
    ctx.fillRect(14, h * 0.7, (w - 28) * 0.86, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(14 + (w - 28) * 0.86, h * 0.7, (w - 28) * 0.14, 4);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(14 + (w - 28) * 0.86, h * 0.7 + 2, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '600 15px Inter';
    ctx.fillText('0:47', 14, h * 0.7 + 26);
    ctx.fillText('0:52', w - 52, h * 0.7 + 26);
    ctx.font = '800 30px Inter';
    ctx.textAlign = 'center';
    ctx.fillText('❚❚', w / 2, h * 0.84);
  });

/** Jack's phone as the police find it: the lock screen with the last recording, a crack across the glass. */
const crackedTex = () =>
  canvasTexture('nc-cracked', 240, 480, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0e1420');
    g.addColorStop(1, '#05070c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '700 56px Inter';
    ctx.textAlign = 'center';
    ctx.fillText('3:14', w / 2, 110);
    ctx.font = '600 15px Inter';
    ctx.fillText('Saturday', w / 2, 136);
    ctx.fillStyle = 'rgba(40,44,52,0.85)';
    ctx.fillRect(16, 170, w - 32, 64);
    ctx.fillStyle = '#e02020';
    ctx.beginPath();
    ctx.arc(36, 202, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.textAlign = 'left';
    ctx.font = '700 14px Inter';
    ctx.fillText('Recording saved', 52, 196);
    ctx.font = '500 13px Inter';
    ctx.fillText('VID_0302.mp4  0:52', 52, 216);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(w / 2 - 40, h - 22, 80, 4);
    // the crack: a star of thin lines from one corner
    ctx.strokeStyle = 'rgba(230,235,245,0.55)';
    ctx.lineWidth = 1.4;
    const cx = w * 0.72;
    const cy = h * 0.62;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3;
      let x = cx;
      let y = cy;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += Math.cos(a + Math.sin(i * 3 + k) * 0.3) * (18 + ((i * 7 + k * 3) % 11) * 3);
        y += Math.sin(a + Math.cos(i * 5 + k) * 0.3) * (18 + ((i * 5 + k * 7) % 13) * 3);
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  });

// ============================================================== the forest
const cone = new THREE.ConeGeometry(1, 1, 9);
const cyl = new THREE.CylinderGeometry(1, 1, 1, 10);
const rock = new THREE.DodecahedronGeometry(1, 0);

const Pine: React.FC<{p: V3; s: number; seed: number}> = ({p, s, seed}) => {
  const bark = std('#2e231a', 0.95);
  const needles = std(seed % 3 === 0 ? '#1c2c1e' : seed % 3 === 1 ? '#22321f' : '#182619', 0.95);
  const tiers = 5;
  return (
    <group position={p} scale={s} rotation={[0, hash(seed) * 6, 0]}>
      <mesh geometry={cyl} material={bark} position={[0, 2.2, 0]} scale={[0.14, 4.4, 0.14]} castShadow />
      {Array.from({length: tiers}, (_, k) => (
        <mesh key={k} geometry={cone} material={needles} position={[0, 1.6 + k * 0.9, 0]} scale={[1.5 - k * 0.24, 1.5, 1.5 - k * 0.24]} rotation={[0, k * 0.7, 0]} castShadow />
      ))}
    </group>
  );
};

const TREES: {p: V3; s: number}[] = (() => {
  const out: {p: V3; s: number}[] = [];
  const r = rng(77);
  for (let i = 0; i < 150; i++) {
    const a = r() * Math.PI * 2;
    const d = 6.5 + Math.pow(r(), 0.7) * 30;
    const p: V3 = [Math.cos(a) * d, 0, Math.sin(a) * d - 1];
    const s = 0.8 + r() * 0.7;
    // keep the trees out of the cameras' way (the opening shot through the woods, the watcher's view)
    // the corridor the opening shot looks down (camera (-3.2, 12) to the camp (0.4, 2.4))
    const segT = clamp(((p[0] + 3.2) * 3.6 + (p[2] - 12) * -9.6) / (3.6 * 3.6 + 9.6 * 9.6));
    if (Math.hypot(p[0] - (-3.2 + 3.6 * segT), p[2] - (12 - 9.6 * segT)) < 3.0) continue;
    if (Math.hypot(p[0] + 2.9, p[2] - 11) < 3.6 || Math.hypot(p[0] + 4.6, p[2] - 10) < 3 || Math.hypot(p[0] - 0.6, p[2] - 9.4) < 2.4 || Math.hypot(p[0] - 5.4, p[2] + 8.7) < 2.6 || Math.hypot(p[0] - 1.7, p[2] + 2.5) < 1.8) continue;
    out.push({p, s});
  }
  // a pine beside where Jack stands in the morning, and one framing the watcher's view
  out.push({p: [2.8, 0, -7.6], s: 1.1});
  return out;
})();

const Fern: React.FC<{p: V3; seed: number}> = ({p, seed}) => (
  <group position={p} rotation={[0, hash(seed) * 6, 0]}>
    {Array.from({length: 7}, (_, k) => (
      <mesh key={k} rotation={[-0.9 - hash(seed + k) * 0.4, (k / 7) * Math.PI * 2, 0]} position={[0, 0.05, 0]} material={m('fern', () => new THREE.MeshStandardMaterial({color: '#2f4a24', roughness: 0.9, side: THREE.DoubleSide}))}>
        <planeGeometry args={[0.12, 0.6]} />
      </mesh>
    ))}
  </group>
);

const Forest: React.FC<{mood: Mood}> = ({mood}) => {
  const ground = useMemo(() => std('#ffffff', 0.95, 0, {map: floorTex()}), []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={ground} receiveShadow>
        <circleGeometry args={[70, 48]} />
      </mesh>
      {TREES.map((tr, i) => (
        <Pine key={i} p={tr.p} s={tr.s} seed={i} />
      ))}
      {Array.from({length: 34}, (_, i) => {
        const a = hash(i * 3.3) * Math.PI * 2;
        const d = 3.2 + hash(i * 7.1) * 6;
        return <Fern key={i} p={[Math.cos(a) * d, 0, Math.sin(a) * d]} seed={i} />;
      })}
      {Array.from({length: 14}, (_, i) => {
        const a = hash(i * 5.7) * Math.PI * 2;
        const d = 3.5 + hash(i * 2.3) * 5;
        return <mesh key={i} geometry={rock} material={std('#5a5850', 0.9)} position={[Math.cos(a) * d, 0.08, Math.sin(a) * d]} scale={[0.25 + hash(i) * 0.3, 0.16 + hash(i * 2) * 0.15, 0.22 + hash(i * 3) * 0.3]} rotation={[hash(i) * 3, hash(i * 4) * 3, 0]} castShadow receiveShadow />;
      })}
      {/* a fallen log, a stump with an axe in it */}
      <mesh geometry={cyl} material={std('#3a2c20', 0.95)} position={[-3.4, 0.22, 3.6]} rotation={[0, 0.6, Math.PI / 2]} scale={[0.22, 3.0, 0.22]} castShadow receiveShadow />
      <group position={[3.4, 0, 0.6]}>
        <mesh geometry={cyl} material={std('#4a3626', 0.9)} position={[0, 0.22, 0]} scale={[0.32, 0.44, 0.32]} castShadow />
        <mesh material={std('#b8a27a', 0.8)} position={[0, 0.445, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[0.31, 24]} />
        </mesh>
        <mesh geometry={cyl} material={std('#6a4a2a', 0.7)} position={[0.05, 0.7, 0.02]} rotation={[0, 0, 0.5]} scale={[0.02, 0.6, 0.02]} />
        <Box size={[0.03, 0.12, 0.18]} position={[-0.08, 0.48, 0.02]} rotation={[0, 0, 0.5]} material={std('#8a8c90', 0.3, 0.8)} />
      </group>
      <Sky mood={mood} />
    </group>
  );
};

// ============================================================== the campfire
const Campfire: React.FC<{t: number; mood: Mood}> = ({t, mood}) => {
  const lit = mood === 'dusk';
  const flick = 0.85 + 0.1 * Math.sin(t * 9.1) + 0.05 * Math.sin(t * 23.7 + 1); // smooth, never single-frame
  const ember = 0.6 + 0.2 * Math.sin(t * 1.7);
  return (
    <group position={FIRE}>
      {Array.from({length: 12}, (_, i) => {
        const a = (i / 12) * Math.PI * 2;
        return <mesh key={i} geometry={rock} material={std(i % 2 ? '#5e5a52' : '#4a4740', 0.9)} position={[Math.cos(a) * 0.45, 0.07, Math.sin(a) * 0.45]} scale={[0.13, 0.09, 0.11]} rotation={[i, i * 2, 0]} castShadow />;
      })}
      {[0, 1, 2, 3].map((k) => (
        <mesh key={k} geometry={cyl} material={std(lit ? '#3a2416' : '#1a1210', 0.9)} position={[0, 0.12, 0]} rotation={[0.55, (k / 4) * Math.PI * 2, 0]} scale={[0.05, 0.62, 0.05]} castShadow />
      ))}
      {/* the coals: glowing even when the flames are out */}
      <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]} material={mood === 'morning' ? std('#2a2624', 0.95) : glow('#ff5a1a', lit ? 1.6 : 0.55 * ember)}>
        <circleGeometry args={[0.22, 20]} />
      </mesh>
      {lit &&
        [0, 1, 2, 3, 4].map((k) => (
          <mesh key={k} position={[Math.cos(k * 1.3) * 0.08, 0.28 + k * 0.03, Math.sin(k * 1.3) * 0.08]} scale={[0.12 - k * 0.012, (0.42 + 0.12 * Math.sin(t * 7 + k * 1.7)) * (1 - k * 0.1), 0.12 - k * 0.012]} material={m(`flame${k}`, () => new THREE.MeshBasicMaterial({color: k < 2 ? '#ffb040' : '#ff6a1a', transparent: true, opacity: 0.85, depthWrite: false}))}>
            <coneGeometry args={[1, 1, 12]} />
          </mesh>
        ))}
      <pointLight position={[0, 0.6, 0]} intensity={lit ? 6 * flick : mood === 'morning' ? 0 : 0.6 * ember} distance={lit ? 9 : 3} decay={1.6} color="#ff9a48" castShadow={lit} />
    </group>
  );
};

// ============================================================== the tent: a dome whose fabric dents when something presses on it
const W = TENT_W;
const HGT = TENT_H;
type Dent = {dir: V3; depth: number; width: number};
const unit = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
};
const azEl = (v: V3): [number, number] => [Math.atan2(v[0], v[2]), Math.asin(clamp(v[1], -1, 1))];

/** How hard the hand presses (0..1), and where its palm is on the unit dome: it creeps slowly towards his head. */
const handAt = (t: number) => {
  const p = easeInOut(clamp((t - cue.press) / 1.2)) * (1 - easeInOut(clamp((t - cue.flash + 0.3) / 0.9)));
  const slide = easeInOut(clamp((t - cue.press) / 10)) * 0.18;
  return {p, base: unit([PRESS_DIR[0], PRESS_DIR[1] + slide * 0.25, PRESS_DIR[2] - slide])};
};
/** The three taps: each a soft push in and out. */
const tapAt = (t: number) => {
  let d = 0;
  for (const k of cue.knocks) {
    const a = t - k;
    if (a > -0.05 && a < 0.35) d = Math.max(d, Math.sin(clamp((a + 0.05) / 0.4) * Math.PI));
  }
  return d;
};

/** Everything pressing on the tent at time t (taps, then the hand beside Jack's head). */
const dentsAt = (t: number): Dent[] => {
  const out: Dent[] = [];
  const tp = tapAt(t);
  if (tp > 0) {
    out.push({dir: unit(TAP_DIR), depth: 0.04 * tp, width: 0.06});
    // knuckles: bumps side by side
    for (let i = -1.5; i <= 1.5; i++) out.push({dir: unit([TAP_DIR[0], TAP_DIR[1] + 0.04, TAP_DIR[2] + i * 0.035]), depth: 0.025 * tp, width: 0.02});
  }
  const {p, base} = handAt(t);
  if (p > 0) {
    out.push({dir: base, depth: 0.07 * p, width: 0.065});
    for (let i = 0; i < 4; i++) {
      for (const k of [0.07, 0.12]) {
        const f = unit([base[0], base[1] + k + (i === 1 || i === 2 ? 0.02 : 0), base[2] + (i - 1.5) * 0.04]);
        out.push({dir: f, depth: 0.045 * p, width: 0.022});
      }
    }
    out.push({dir: unit([base[0], base[1] - 0.01, base[2] + 0.1]), depth: 0.035 * p, width: 0.024}); // thumb
  }
  return out;
};

/** Shadows cast on the fabric by what stands outside: drawn on a layer just inside the dome, sharing its dents. */
const shadowMat = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    uniforms: {
      uBodyTex: {value: shadowTex()},
      uHandTex: {value: handTex()},
      uBody: {value: new THREE.Vector4()},
      uBodyA: {value: 0},
      uHand: {value: new THREE.Vector4()},
      uHandA: {value: 0},
      uTap: {value: new THREE.Vector4()},
      uTapA: {value: 0},
    },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform sampler2D uBodyTex, uHandTex; uniform vec4 uBody, uHand, uTap; uniform float uBodyA, uHandA, uTapA; varying vec3 vP;
      float take(sampler2D tx, vec4 c, vec2 ae){
        vec2 uv = vec2((ae.x - c.x) / c.z + 0.5, (ae.y - c.y) / c.w + 0.5);
        if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return 0.0;
        return texture2D(tx, uv).a;
      }
      void main(){
        vec3 d = normalize(vP);
        vec2 ae = vec2(atan(d.x, d.z), asin(clamp(d.y, -1.0, 1.0)));
        float a = take(uBodyTex, uBody, ae) * uBodyA;
        a = max(a, take(uHandTex, uHand, ae) * uHandA);
        a = max(a, take(uHandTex, uTap, ae) * uTapA);
        if (a < 0.003) discard;
        gl_FragColor = vec4(0.0, 0.0, 0.0, a);
      }`,
  });

const Dome: React.FC<{t: number; open: boolean; shot: ShotId; mood: Mood}> = ({t, open, shot, mood}) => {
  const {geo, rest} = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 128, 48, 0, Math.PI * 2, 0, Math.PI / 2);
    return {geo: g, rest: Float32Array.from(g.attributes.position.array as Float32Array)};
  }, []);
  const dents = dentsAt(t);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = rest[i * 3];
    const y = rest[i * 3 + 1];
    const z = rest[i * 3 + 2];
    let d = 0;
    for (const dn of dents) {
      const dot = clamp(x * dn.dir[0] + y * dn.dir[1] + z * dn.dir[2], -1, 1);
      if (dot < 0.8) continue;
      const ang = Math.acos(dot);
      d += dn.depth * Math.exp(-((ang / dn.width) ** 2));
    }
    // the fabric sags a touch between the poles, and the base is pegged
    const sag = 0.012 * Math.max(0, Math.sin(Math.atan2(x, z) * 2)) ** 2 * y;
    pos.setXYZ(i, x * (1 - d - sag), y * (1 - d - sag), z * (1 - d - sag));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  const fabric = m('nc-fabric-mat', () => new THREE.MeshStandardMaterial({map: fabricTex(), emissiveMap: fabricTex(), roughness: 0.85, side: THREE.DoubleSide})) as THREE.MeshStandardMaterial;
  // at night the moon (and later the phone) shows through the fabric
  const inside = mood === 'night' && !['night', 'letme'].includes(shot);
  const phone = t >= cue.rec && t < cue.flash;
  fabric.emissive.set(mood !== 'night' ? '#000000' : inside ? '#3a5a6a' : phone ? '#c8d8e8' : '#2a3a4a');
  // (through the phone's camera the wall reads brighter: its sensor gain)
  fabric.emissiveIntensity = mood !== 'night' ? 0 : shot === 'awake' ? 1.3 : inside ? 0.62 : phone ? 0.1 : 0.05;
  const sh = m('nc-shadow-mat', shadowMat) as THREE.ShaderMaterial;
  const pass = shot === 'awake' ? clamp((t - cue.shadow) / 2.8) : -1;
  sh.uniforms.uBodyA.value = pass >= 0 && pass < 1 ? 0.85 * Math.sin(pass * Math.PI) ** 0.6 : 0;
  sh.uniforms.uBody.value.set(lerp(-1.2, -2.4, pass), 0.36, 0.55, 1.1);
  const {p, base} = handAt(t);
  const [haz, hel] = azEl(base);
  sh.uniforms.uHand.value.set(haz, hel + 0.16 * 0.36, 0.3, 0.36);
  sh.uniforms.uHandA.value = 0.9 * p;
  const [taz, tel] = azEl(unit(TAP_DIR));
  sh.uniforms.uTap.value.set(taz, tel + 0.16 * 0.3, 0.25, 0.3);
  sh.uniforms.uTapA.value = 0.75 * clamp((t - cue.knocks[0] + 0.5) / 0.4) * (1 - clamp((t - cue.knocks[2] - 0.3) / 0.5));
  return (
    <group position={TENT}>
      <mesh geometry={geo} material={fabric} scale={[W, HGT, W]} castShadow receiveShadow />
      {mood === 'night' && <mesh geometry={geo} material={sh} scale={[W * 0.996, HGT * 0.996, W * 0.996]} renderOrder={2} />}
      {/* two poles crossing over the top, in sleeves on the outside */}
      {[Math.PI / 4, -Math.PI / 4].map((r) => (
        <mesh key={r} rotation={[0, r, 0]} scale={[W + 0.012, HGT + 0.012, 1]} material={std('#3c4424', 0.6)}>
          <torusGeometry args={[1, 0.012, 6, 64, Math.PI]} />
        </mesh>
      ))}
      {/* the door: a zipped arch in the front, or open (in the morning) */}
      <group position={[0, 0, W * 0.995]}>
        <mesh position={[0, 0.5, 0.004]} scale={[0.46, 0.4, 1]} material={open ? std('#060606', 1) : std('#6e7a40', 0.85)}>
          <circleGeometry args={[1, 32, 0, Math.PI]} />
        </mesh>
        <mesh position={[0, 0.25, 0.004]} scale={[0.46, 0.25, 1]} material={open ? std('#060606', 1) : std('#6e7a40', 0.85)}>
          <planeGeometry args={[2, 2]} />
        </mesh>
        {!open && <Box size={[0.014, 0.9, 0.012]} position={[0, 0.45, 0.01]} material={std('#2a2c22', 0.5)} cast={false} />}
        {!open && <Box size={[0.03, 0.05, 0.012]} position={[0, 0.22, 0.016]} material={std('#b8b8b8', 0.3, 0.8)} cast={false} />}
        {open && (
          // the door flap pulled open and hanging to one side
          <mesh position={[0.62, 0.42, 0.02]} rotation={[0, 0.5, 0.06]} material={m('flap', () => new THREE.MeshStandardMaterial({color: '#6e7a40', roughness: 0.85, side: THREE.DoubleSide}))}>
            <planeGeometry args={[0.36, 0.86]} />
          </mesh>
        )}
      </group>
      {/* a vent flap near the top at the back */}
      <mesh position={[0, HGT * 0.82, -W * 0.56]} rotation={[-0.75, 0, 0]} material={std('#5a6630', 0.85)}>
        <planeGeometry args={[0.36, 0.14]} />
      </mesh>
      {/* guy lines and stakes */}
      {[0.6, 2.2, 3.8, 5.4].map((a, i) => (
        <group key={i}>
          <mesh geometry={cyl} material={std('#c8c2b0', 0.8)} position={[Math.cos(a) * (W + 0.42), 0.48, Math.sin(a) * (W + 0.42)]} rotation={[0, -a, Math.PI / 2 - 0.62]} scale={[0.004, 1.15, 0.004]} />
          <mesh geometry={cyl} material={std('#9aa0a8', 0.3, 0.8)} position={[Math.cos(a) * (W + 0.85), 0.05, Math.sin(a) * (W + 0.85)]} rotation={[0, 0, 0.4]} scale={[0.008, 0.16, 0.008]} />
        </group>
      ))}
      {/* the groundsheet inside */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]} material={std('#2a3a4a', 0.9)} receiveShadow>
        <circleGeometry args={[W * 0.995, 64]} />
      </mesh>
    </group>
  );
};

// ============================================================== people
const SLEEP_SCALE = 0.8;
/** A head lying on a pillow, the body inside a sleeping bag (feet toward the door). */
const Sleeper: React.FC<{outfit: 'jack' | 'mike'; head: V3; face: FaceKind; yaw: number; bag: string; tremble?: number; children?: React.ReactNode}> = ({outfit, head, face, yaw, bag, tremble = 0, children}) => (
  <group position={head} scale={SLEEP_SCALE}>
    {/* the bag: a long padded capsule, flattened, with quilted bands and the hood round the head */}
    <mesh position={[0, -0.12, 0.98]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 1, 0.62]} material={std(bag, 0.8)} castShadow receiveShadow>
      <capsuleGeometry args={[0.27, 1.25, 10, 24]} />
    </mesh>
    {[0.55, 0.85, 1.15, 1.45].map((z) => (
      <mesh key={z} position={[0, -0.12, z]} scale={[1, 0.62, 1]} material={std(bag, 0.85)}>
        <torusGeometry args={[0.272, 0.012, 6, 32]} />
      </mesh>
    ))}
    <mesh position={[0, -0.12, 0.26]} scale={[1.08, 0.7, 1]} material={std(bag, 0.8)}>
      <torusGeometry args={[0.24, 0.07, 10, 28]} />
    </mesh>
    {/* the pillow (a rolled-up jacket) */}
    <mesh position={[0, -0.2, -0.04]} scale={[0.32, 0.08, 0.2]} material={std(outfit === 'jack' ? '#5a4632' : '#3a3a42', 0.95)} receiveShadow>
      <sphereGeometry args={[1, 24, 12]} />
    </mesh>
    <group position={[tremble ? Math.sin(tremble * 31) * 0.0025 : 0, 0, 0]} rotation={[-Math.PI / 2 + 0.14, 0, 0]}>
      <group position={[0, -1.47, 0]}>
        <Character outfit={outfit} face={face} faceHi={!['sleepwalk', 'void', 'voidGrin'].includes(face)} headOnly headYaw={yaw} shadows={false} />
      </group>
    </group>
    {children}
  </group>
);

const People: React.FC<{t: number; shot: ShotId; mood: Mood}> = ({t, shot, mood}) => {
  if (mood === 'dusk') {
    return (
      <group>
        {/* either side of the fire; Mike serious with his warning, Jack laughing it off */}
        <Character outfit="jack" face="smirk" faceHi position={add(JACK_DUSK, [0, shot === 'laugh' ? Math.abs(Math.sin(t * 9)) * 0.012 : 0, 0])} rotationY={JACK_DUSK_YAW} armR={shot === 'laugh' ? -0.45 : -0.25} armL={-0.15} armROut={0.1} breathe={t} headPitch={shot === 'laugh' ? -0.14 + Math.sin(t * 9) * 0.03 : 0} headYaw={shot === 'laugh' ? 0.12 : 0} />
        <Character outfit="mike" face={shot === 'promise' ? 'stare' : 'tired'} faceHi position={MIKE_DUSK} rotationY={MIKE_DUSK_YAW} armR={-0.15} armL={-0.35} breathe={t + 1.3} headPitch={shot === 'promise' ? -0.04 : 0.03} headYaw={shot === 'promise' ? -0.1 : 0} />
      </group>
    );
  }
  if (mood === 'morning') {
    const holding = ['recording', 'silence', 'whisper'].includes(shot);
    return (
      <group>
        <group position={OFFICER} rotation={[0, OFFICER_YAW, 0]}>
          <Character outfit="officer" face="stare" faceHi armR={-0.2} armL={holding ? -1.05 : -0.15} armLOut={holding ? -0.35 : 0} headPitch={holding ? 0.22 : 0.05} breathe={t * 0.6} />
          {holding && (
            // his phone, found in the leaves; the last recording paused near the end
            <group position={[0.1, 1.13, 0.47]} rotation={[0, -0.876, 0]}>
            <group rotation={[1.1, Math.PI, 0]}>
              <Box size={[0.08, 0.16, 0.01]} material={std('#0c0c0e', 0.35, 0.3)} />
              <mesh position={[0, 0, 0.0055]}>
                <planeGeometry args={[0.072, 0.15]} />
                <meshStandardMaterial map={recPlaybackTex()} emissiveMap={recPlaybackTex()} emissive={new THREE.Color('#ffffff')} emissiveIntensity={0.7} roughness={0.3} />
              </mesh>
            </group>
            </group>
          )}
        </group>
        <Character outfit="officer2" face="tired" faceHi position={[-1.9, 0, 3.4]} rotationY={0.7} armR={-0.2} armL={-0.2} breathe={t * 0.6} headYaw={0.3} />
        {!holding && (
          // Jack's phone, face up in the leaves where it fell, a crack across the glass; an evidence marker beside it
          <group position={PHONE_SPOT} rotation={[-Math.PI / 2, 0, 0.5]}>
            <Box size={[0.08, 0.16, 0.01]} position={[0, 0, 0.005]} material={std('#0c0c0e', 0.35, 0.3)} cast={false} />
            <mesh position={[0, 0, 0.0106]}>
              <planeGeometry args={[0.072, 0.15]} />
              <meshStandardMaterial map={crackedTex()} roughness={0.15} metalness={0.2} />
            </mesh>
          </group>
        )}
        {!holding && (
          <group position={add(PHONE_SPOT, [0.34, 0, -0.3])}>
            <mesh position={[0, 0.06, 0]} rotation={[0, 0.4, 0]} material={std('#f2cc1a', 0.5)}>
              <coneGeometry args={[0.05, 0.12, 3]} />
            </mesh>
          </group>
        )}
        {['silence', 'whisper'].includes(shot) && (
          <group>
            {/* the thing that was Mike, grinning; Jack beside him, taken */}
            <Character outfit="mike" face="voidGrin" position={JACK_BEHIND} rotationY={JACK_BEHIND_YAW} armR={0.02} armL={0.02} headRoll={0.1} headPitch={0.04} breathe={0} />
            <Character outfit="jack" face="void" position={JACK_TAKEN} rotationY={JACK_BEHIND_YAW - 0.15} armR={0.02} armL={0.02} headRoll={-0.14} headPitch={0.06} breathe={0} />
          </group>
        )}
      </group>
    );
  }
  // --- night, inside the tent
  const awake = !['night', 'taps'].includes(shot) || (shot === 'taps' && t > cue.knocks[2] + 0.25);
  let jackFace: FaceKind = awake ? 'stare' : 'sleepwalk';
  if (['name', 'turn', 'whos', 'grab', 'itsme', 'breathe', 'flash', 'notsupposed'].includes(shot)) jackFace = 'fear';
  // Mike (the thing beside him): asleep, woken, then staring at Jack without a word; the smile; the eyes
  let mikeFace: FaceKind = 'sleepwalk';
  if (['what', 'letme', 'name', 'awake', 'turn'].includes(shot)) mikeFace = 'tired';
  if (['whos', 'grab', 'itsme', 'breathe'].includes(shot)) mikeFace = 'stare';
  if (shot === 'flash') mikeFace = t >= cue.reveal ? 'voidGrin' : t >= cue.smile ? 'smirk' : 'stare';
  if (shot === 'notsupposed') mikeFace = 'voidGrin';
  const jYaw =
    shot === 'turn' ? lerp(-0.1, 0.85, easeInOut(clamp((t - cue.turn) / TURN_SECS))) : ['whos', 'grab', 'breathe', 'flash', 'notsupposed'].includes(shot) ? 0.85 : shot === 'wake' ? 0.6 : shot === 'itsme' ? lerp(0.85, -0.45, easeInOut(clamp((t - cue.press - 0.3) / 0.5))) : 0.05;
  const mYaw = shot === 'what' ? -0.5 : ['whos', 'grab', 'itsme', 'breathe', 'flash', 'notsupposed'].includes(shot) ? -0.6 : ['letme', 'name', 'awake', 'turn'].includes(shot) ? -0.3 : 0;
  // Mike's hand round Jack's arm, from "Mike grabbed my arm" until the flashlight
  const grip = ['grab', 'itsme', 'breathe'].includes(shot) ? easeOut(clamp((t - cue.grab) / 0.3)) : 0;
  const recording = t >= cue.rec && t < cue.flash;
  const flashOn = shot === 'flash' || shot === 'notsupposed';
  // the flashlight stutters and dies on the last word (steps of 5 frames, never single-frame blips)
  const flashFlicker = shot === 'notsupposed' && t > cue.out - 0.75 ? [1, 0.35, 0.9, 0.15, 0.6, 0.05, 0, 0, 0][Math.min(8, Math.floor((t - (cue.out - 0.75)) / (5 / 60)))] : 1;
  const flashAim = shot === 'flash' ? easeInOut(clamp((t - cue.flash) / 1.0)) : 1;
  return (
    <group>
      <Sleeper outfit="jack" head={JACK_HEAD} face={jackFace} yaw={jYaw} bag="#7a2e24" tremble={jackFace === 'fear' ? t : 0}>
        {/* his phone, held up over his chest, recording from the moment he hears it */}
        {recording && (
          <group position={[0.14, 0.13, 0.5]} rotation={[-1.25, 0, 0.15]}>
            <Box size={[0.085, 0.17, 0.012]} material={std('#0c0c0e', 0.35, 0.3)} />
            <mesh position={[0, 0, -0.0065]} rotation={[0, Math.PI, 0]} material={glow('#cfe0ff', 0.45)}>
              <planeGeometry args={[0.077, 0.16]} />
            </mesh>
          </group>
        )}
      </Sleeper>
      <Sleeper outfit="mike" head={MIKE_HEAD} face={mikeFace} yaw={mYaw} bag="#24405e" />
      {['whos', 'grab', 'itsme', 'breathe'].includes(shot) && <Arm from={JACK_SHOULDER} to={JACK_HAND} r={0.042} sleeve="#56633a" />}
      {grip > 0 && <Arm from={MIKE_SHOULDER} to={lerp3V([0.2, 0.36, -0.3], GRIP, grip)} r={0.04} sleeve="#6a6e74" grip={grip} />}
      {/* the flashlight, from Jack's hand: swung onto Mike's face */}
      {flashOn && (
        <Spot position={add(JACK_HEAD, [0.25, 0.4, 0.3])} target={lerp3V([-0.9, 1.1, -0.3], add(MIKE_HEAD, [0, 0.08, 0]), flashAim)} angle={0.3} penumbra={0.7} intensity={1.1 * flashFlicker} color="#fff2d8" distance={4} decay={1.6} />
      )}
      {/* things in the tent: a backpack, water bottle, a book, boots by the door */}
      <group>
        <Box size={[0.36, 0.44, 0.22]} position={[1.0, 0.22, 0.4]} rotation={[0, -0.5, 0.05]} material={std('#4a3a5a', 0.8)} />
        <mesh position={[-1.05, 0.13, 0.3]} material={std('#2a6a8a', 0.3, 0.3)}>
          <cylinderGeometry args={[0.04, 0.04, 0.26, 14]} />
        </mesh>
        <Box size={[0.14, 0.03, 0.2]} position={[0.02, 0.02, -1.15]} rotation={[0, 0.3, 0]} material={std('#8a2a2a', 0.7)} />
        {[-0.12, 0.12].map((x) => (
          <Box key={x} size={[0.11, 0.13, 0.27]} position={[x, 0.065, 1.3]} rotation={[0, x, 0]} material={std('#3a2a1e', 0.7)} />
        ))}
      </group>
    </group>
  );
};
const lerp3V = (a: V3, b: V3, u: number): V3 => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];

// Arms out of the sleeping bags (world positions): Jack's right arm lies on top of his bag; Mike's hand closes round it.
const JACK_SHOULDER: V3 = [-0.44, 0.25, -0.5];
const JACK_HAND: V3 = [-0.36, 0.27, -0.02];
const GRIP: V3 = [-0.37, 0.3, -0.2];
const MIKE_SHOULDER: V3 = [0.44, 0.25, -0.48];
/** A sleeve from one point to another, with a hand at the end (fingers curled round when it grips). */
const Arm: React.FC<{from: V3; to: V3; r: number; sleeve: string; grip?: number}> = ({from, to, r, sleeve, grip = 0}) => {
  const d = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  const mid: V3 = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2];
  const skin = std('#e2b48e', 0.7);
  return (
    <group>
      <mesh position={mid} quaternion={q} material={std(sleeve, 0.85)} castShadow>
        <capsuleGeometry args={[r, Math.max(0.01, len - 2 * r), 6, 14]} />
      </mesh>
      <group position={to} quaternion={q}>
        <mesh position={[0, r * 0.9, 0]} scale={[1, 1.15, 0.7]} material={skin}>
          <sphereGeometry args={[r * 0.95, 16, 12]} />
        </mesh>
      </group>
      {grip > 0.6 &&
        [-1.5, -0.5, 0.5, 1.5].map((k) => (
          // long fingers over the top of his sleeve and curling down the far side
          <group key={k} position={[to[0] - 0.005, to[1] - 0.004, to[2] + k * 0.021]}>
            <mesh position={[-0.024, 0.0, 0]} rotation={[0, 0, Math.PI / 2 + 0.35]} material={skin}>
              <capsuleGeometry args={[0.009, 0.05, 4, 8]} />
            </mesh>
            <mesh position={[-0.05, -0.04, 0]} rotation={[0, 0, 0.25]} material={skin}>
              <capsuleGeometry args={[0.008, 0.04, 4, 8]} />
            </mesh>
          </group>
        ))}
    </group>
  );
};

// ============================================================== the camp around the tent
const Gear: React.FC<{t: number; mood: Mood}> = ({t, mood}) => (
  <group>
    {/* two camp chairs by the fire, a cooler with a lantern on it, backpacks */}
    {[[1.7, 1.9, -2.6], [2.4, 4.7, -2.4]].map(([x, z, r], i) => (
      <group key={i} position={[x, i === 0 && mood === 'morning' ? 0.25 : 0, z]} rotation={i === 0 && mood === 'morning' ? [0, r, 1.45] : [0, r, 0]}>
        <Box size={[0.5, 0.04, 0.45]} position={[0, 0.4, 0]} material={std(i ? '#2a4a7a' : '#7a2a2a', 0.8)} />
        <Box size={[0.5, 0.5, 0.04]} position={[0, 0.68, -0.22]} rotation={[-0.2, 0, 0]} material={std(i ? '#2a4a7a' : '#7a2a2a', 0.8)} />
        {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => <mesh key={`${sx}${sz}`} geometry={cyl} material={std('#1a1a1c', 0.4, 0.6)} position={[sx * 0.22, 0.2, sz * 0.2]} rotation={[sz * 0.25, 0, sx * 0.1]} scale={[0.012, 0.42, 0.012]} />))}
      </group>
    ))}
    <group position={[-2.0, 0, 2.7]}>
      <Box size={[0.6, 0.4, 0.38]} position={[0, 0.2, 0]} material={std('#c83a2a', 0.5)} />
      <Box size={[0.62, 0.05, 0.4]} position={[0, 0.42, 0]} material={std('#e8e4dc', 0.4)} />
      <group position={[0.12, 0.45, 0]}>
        <mesh material={std('#2a2c30', 0.4, 0.6)} position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.07, 0.08, 0.04, 16]} />
        </mesh>
        <mesh material={mood === 'dusk' ? glow('#ffd9a0', 1.2) : std('#d8d4c8', 0.2, 0, {transparent: true, opacity: 0.6})} position={[0, 0.12, 0]}>
          <cylinderGeometry args={[0.05, 0.05, 0.16, 16]} />
        </mesh>
        <mesh material={std('#2a2c30', 0.4, 0.6)} position={[0, 0.22, 0]}>
          <coneGeometry args={[0.07, 0.06, 16]} />
        </mesh>
        {mood === 'dusk' && <pointLight position={[0, 0.15, 0]} intensity={1.2} distance={3} decay={1.6} color="#ffcf90" />}
      </group>
    </group>
    <Box size={[0.38, 0.6, 0.26]} position={[2.0, 0.3, -1.3]} rotation={[0.15, 0.6, 0]} material={std('#3a5a3a', 0.8)} />
    {/* a pot on a rock by the fire, a pair of mugs */}
    <mesh material={std('#2a2c30', 0.35, 0.7)} position={[FIRE[0] + 0.62, 0.18, FIRE[2] + 0.1]}>
      <cylinderGeometry args={[0.1, 0.09, 0.14, 18]} />
    </mesh>
    {[0, 1].map((k) => (
      <mesh key={k} material={std(k ? '#d8d4c8' : '#2a5a8a', 0.4)} position={[FIRE[0] - 0.7 + k * 0.12, 0.05, FIRE[2] + 0.3]}>
        <cylinderGeometry args={[0.04, 0.035, 0.09, 14]} />
      </mesh>
    ))}
    {/* the morning: police tape round the tent, evidence markers, the cruiser on the trail, its lights pulsing softly */}
    {mood === 'morning' && (
      <group>
        {[[-2.2, -1.8], [2.2, -1.8], [2.4, 2.0], [-2.4, 2.0]].map(([x, z], i) => (
          <mesh key={i} geometry={cyl} material={std('#c8b878', 0.8)} position={[x, 0.5, z]} scale={[0.025, 1.0, 0.025]} />
        ))}
        {[[[-2.2, -1.8], [2.2, -1.8]], [[2.2, -1.8], [2.4, 2.0]], [[2.4, 2.0], [-2.4, 2.0]], [[-2.4, 2.0], [-2.2, -1.8]]].map(([a, b], i) => {
          const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
          return (
            <mesh key={i} position={[(a[0] + b[0]) / 2, 0.85 - (i % 2) * 0.05, (a[1] + b[1]) / 2]} rotation={[0, -Math.atan2(b[1] - a[1], b[0] - a[0]), 0.02]}>
              <planeGeometry args={[len, 0.08]} />
              <meshStandardMaterial map={tapeTex()} side={THREE.DoubleSide} roughness={0.6} />
            </mesh>
          );
        })}
        {[[1.2, 1.6], [-0.8, 2.6], [0.2, 1.35]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.07, z]} rotation={[0, i, 0]} material={std('#f2cc1a', 0.5)}>
            <coneGeometry args={[0.07, 0.14, 3]} />
          </mesh>
        ))}
        <group position={[-5.5, 0, 8.5]} rotation={[0, 0.9, 0]}>
          <Box size={[1.8, 0.7, 4.3]} position={[0, 0.65, 0]} material={std('#e8e8ec', 0.35, 0.3)} />
          <Box size={[1.82, 0.3, 1.4]} position={[0, 0.65, 0.2]} material={std('#1a2a4a', 0.4, 0.3)} />
          <Box size={[1.6, 0.55, 2.2]} position={[0, 1.25, -0.2]} material={std('#101418', 0.15, 0.5)} />
          {[-0.35, 0.35].map((x, i) => {
            const pulse = 0.5 + 0.5 * Math.sin(t * 5 + i * Math.PI);
            return <Box key={x} size={[0.6, 0.1, 0.25]} position={[x, 1.58, -0.2]} material={glow(i ? '#2a5cff' : '#ff2424', 0.6 + pulse * 1.4)} />;
          })}
          {[[-0.85, 1.3], [0.85, 1.3], [-0.85, -1.3], [0.85, -1.3]].map(([x, z], i) => (
            <mesh key={i} position={[x, 0.33, z]} rotation={[0, 0, Math.PI / 2]} material={std('#0a0a0b', 0.8)}>
              <cylinderGeometry args={[0.33, 0.33, 0.22, 20]} />
            </mesh>
          ))}
          <pointLight position={[0, 1.8, -0.2]} intensity={1.2 + Math.sin(t * 5) * 0.4} distance={6} decay={1.6} color="#8a7aff" />
        </group>
        {/* his phone lay here in the leaves until the officer picked it up */}
      </group>
    )}
  </group>
);

// ============================================================== lights per mood
const Lights: React.FC<{mood: Mood; shot: ShotId; t: number}> = ({mood, shot, t}) => {
  if (mood === 'dusk')
    return (
      <>
        <hemisphereLight args={['#8a7aa0', '#3a2a1e', 0.8]} />
        <directionalLight position={[-18, 6, -10]} intensity={1.6} color="#ff9a60" castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-bias={-0.0004} />
      </>
    );
  if (mood === 'morning')
    return (
      <>
        <hemisphereLight args={['#c8d0d8', '#4a4a3e', 1.4]} />
        <directionalLight position={[8, 14, 10]} intensity={1.2} color="#e8ecf0" castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-bias={-0.0004} />
      </>
    );
  // night: the moon outside; inside, only a faint blue glow through the fabric (and the phone / flashlight)
  const inside = !['night', 'letme'].includes(shot);
  return (
    <>
      <hemisphereLight args={['#1a2a40', '#05070a', inside ? 0.35 : 0.8]} />
      <directionalLight position={[-14, 20, -12]} intensity={inside ? 0.25 : 2.0} color="#8fa8c8" castShadow={!inside} shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10} />
      {inside && <pointLight position={[0, 1.25, -0.1]} intensity={1.6} distance={3.4} decay={1.3} color="#6a8ab0" />}
      {inside && shot === 'taps' && <pointLight position={[-0.4, 0.9, -0.2]} intensity={0.25 + 0.02 * Math.sin(t)} distance={2} decay={1.6} color="#7a9ac8" />}
    </>
  );
};

export const Camp: React.FC<{t: number; shot: ShotId; mood: Mood}> = ({t, shot, mood}) => (
  <group>
    <Forest mood={mood} />
    <Campfire t={t} mood={mood} />
    <Dome t={t} open={mood === 'morning'} shot={shot} mood={mood} />
    <Gear t={t} mood={mood} />
    <People t={t} shot={shot} mood={mood} />
    <Lights mood={mood} shot={shot} t={t} />
  </group>
);

