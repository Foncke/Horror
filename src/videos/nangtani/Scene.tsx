import React, {useMemo} from 'react';
import * as THREE from 'three';
import {Spot} from '../../three/Common';
import {canvasTexture} from '../../three/textures';
import {clamp, easeInOut, hash, lerp} from '../../lib/timeline';
import {HangingLocks, Human} from '../phipop/Human';
import {Box, Mist, StiltHouse, m, plain} from '../phipop/Village';
import {
  BOY, GRAN, H, HER_TREE, Mood, OVER_TREE, PORCH_Y, SHRINE, SetName, ShotId, TANI, TANI_YAW, YARD_TANI, cue, floatY, manAt, shotStart,
} from './cues';

type V3 = [number, number, number];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// ============================================================== textures
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** A wild banana leaf: a stalk, then a long oblong blade with a pale midrib, fine parallel veins,
 *  wind-torn slits running in from the edge, browned edges and tip. Light: tinted by the material. */
const bananaLeafTex = (dead: boolean) =>
  canvasTexture(`nt-banana-leaf-${dead ? 'dead' : 'live'}`, 256, 1024, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const r = rng(dead ? 91 : 37);
    const stalk = h * 0.14;
    const cx = w / 2;
    // the blade outline: widest past the middle, a rounded tip (v grows up the leaf; canvas y grows down)
    const half = (y: number) => {
      const v = (h - y - stalk) / (h - stalk);
      if (v <= 0) return 0;
      return w * 0.46 * Math.pow(Math.sin(Math.min(1, v * 1.04) * Math.PI), 0.55) * (v < 0.08 ? v / 0.08 : 1);
    };
    const base = dead ? ['#6a5030', '#7a5c36', '#5a4226'] : ['#3c6b2a', '#447634', '#355f25'];
    // blade
    ctx.beginPath();
    for (let y = 0; y <= h - stalk; y += 4) ctx.lineTo(cx + half(y), y);
    for (let y = h - stalk; y >= 0; y -= 4) ctx.lineTo(cx - half(y), y);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, base[2]);
    g.addColorStop(0.5, base[1]);
    g.addColorStop(1, base[0]);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.save();
    ctx.clip();
    // parallel veins running out from the midrib towards the tip
    for (let y = 0; y < h - stalk; y += 5) {
      ctx.strokeStyle = r() > 0.5 ? 'rgba(20,40,14,0.35)' : 'rgba(140,180,90,0.18)';
      if (dead) ctx.strokeStyle = r() > 0.5 ? 'rgba(40,24,10,0.4)' : 'rgba(170,130,80,0.2)';
      ctx.lineWidth = 1.2;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx, y);
        ctx.quadraticCurveTo(cx + s * w * 0.25, y - 18, cx + s * w * 0.5, y - 40);
        ctx.stroke();
      }
    }
    // blotches, and a browned rim (more on a dead leaf)
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = dead ? 'rgba(50,30,14,0.35)' : 'rgba(90,80,30,0.18)';
      ctx.beginPath();
      ctx.ellipse(r() * w, r() * (h - stalk), 3 + r() * 12, 2 + r() * 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.lineWidth = dead ? 26 : 10;
    ctx.strokeStyle = dead ? 'rgba(60,36,16,0.8)' : 'rgba(110,90,40,0.55)';
    ctx.beginPath();
    for (let y = 0; y <= h - stalk; y += 4) ctx.lineTo(cx + half(y), y);
    for (let y = h - stalk; y >= 0; y -= 4) ctx.lineTo(cx - half(y), y);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    // midrib and stalk
    const rib = ctx.createLinearGradient(cx - 6, 0, cx + 6, 0);
    rib.addColorStop(0, dead ? '#5a4428' : '#7c9c4c');
    rib.addColorStop(0.5, dead ? '#9a7a4c' : '#c6d690');
    rib.addColorStop(1, dead ? '#5a4428' : '#6a8a40');
    ctx.fillStyle = rib;
    ctx.beginPath();
    ctx.moveTo(cx - 3, 0);
    ctx.lineTo(cx + 3, 0);
    ctx.lineTo(cx + 9, h);
    ctx.lineTo(cx - 9, h);
    ctx.closePath();
    ctx.fill();
    // wind-torn slits from the edge in towards the midrib
    ctx.globalCompositeOperation = 'destination-out';
    for (let k = 0; k < (dead ? 30 : 22); k++) {
      const y = r() * (h - stalk) * 0.95 + 10;
      const s = r() > 0.5 ? 1 : -1;
      const depth = 0.25 + r() * 0.7;
      ctx.lineWidth = 2 + r() * (dead ? 5 : 3);
      ctx.beginPath();
      ctx.moveTo(cx + s * w * 0.5, y - 30);
      ctx.lineTo(cx + s * w * 0.5 * (1 - depth), y + (r() - 0.5) * 8);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  });

const stemTex = () =>
  canvasTexture(
    'nt-banana-stem',
    256,
    512,
    (ctx, w, h) => {
      const r = rng(5);
      ctx.fillStyle = '#5d6e38';
      ctx.fillRect(0, 0, w, h);
      // the overlapping leaf sheaths: long vertical bands, some browned and peeling
      for (let x = 0; x < w; x += 18 + r() * 22) {
        const brown = r() > 0.6;
        ctx.fillStyle = brown ? `rgba(${110 + r() * 40},${80 + r() * 20},${40 + r() * 20},0.55)` : `rgba(${70 + r() * 40},${100 + r() * 40},${50 + r() * 20},0.45)`;
        ctx.fillRect(x, 0, 10 + r() * 20, h);
        ctx.fillStyle = 'rgba(30,30,14,0.45)';
        ctx.fillRect(x, 0, 2, h);
      }
      // dark blotches
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = `rgba(${30 + r() * 30},${20 + r() * 20},10,${0.3 + r() * 0.4})`;
        ctx.beginPath();
        ctx.ellipse(r() * w, r() * h, 2 + r() * 8, 3 + r() * 16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    {repeat: [2, 1]},
  );

const earthTex = () =>
  canvasTexture(
    'nt-earth',
    512,
    512,
    (ctx, w, h) => {
      const r = rng(3);
      ctx.fillStyle = '#3e3022';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 4200; i++) {
        ctx.fillStyle = ['#2c2218', '#4a3a28', '#56442c', '#2e3a1e', '#3a4a22', '#6a5232'][i % 6];
        ctx.beginPath();
        ctx.ellipse(r() * w, r() * h, 1.5 + r() * 6, 1 + r() * 3.5, r() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    {repeat: [30, 30]},
  );

const pathTex = () =>
  canvasTexture(
    'nt-path',
    256,
    1024,
    (ctx, w, h) => {
      const r = rng(17);
      ctx.fillStyle = '#5a4630';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) {
        ctx.fillStyle = ['#4a3a28', '#6a5438', '#3c2e20', '#74603e'][i % 4];
        ctx.beginPath();
        ctx.ellipse(r() * w, r() * h, 1 + r() * 4, 1 + r() * 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // two worn wheel/foot ruts
      for (const x of [w * 0.32, w * 0.68]) {
        ctx.fillStyle = 'rgba(30,22,14,0.25)';
        ctx.fillRect(x - 14, 0, 28, h);
      }
      // grassy edges fading in
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, 'rgba(40,52,24,1)');
      g.addColorStop(0.16, 'rgba(40,52,24,0)');
      g.addColorStop(0.84, 'rgba(40,52,24,0)');
      g.addColorStop(1, 'rgba(40,52,24,1)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    {repeat: [1, 8]},
  );

const puffTex = () =>
  canvasTexture('nt-puff', 128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.5)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

const glowTex = () =>
  canvasTexture('nt-glow', 128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.2, 'rgba(255,255,255,0.6)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

// ============================================================== banana trees
/** Leaf geometry: the base at the origin, the leaf out along +z, rising a little then drooping, folded at the midrib. */
const leafGeos = new Map<string, THREE.BufferGeometry>();
const leafGeo = (len: number, wid: number, droop: number) => {
  const k = `${len.toFixed(2)}-${wid.toFixed(2)}-${droop.toFixed(2)}`;
  if (!leafGeos.has(k)) {
    const g = new THREE.PlaneGeometry(1, 1, 4, 18);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) * wid;
      const v = p.getY(i) + 0.5; // 0 at the base .. 1 at the tip
      const y = len * (0.22 * v * (1 - v) - droop * v * v) - Math.abs(x) * 0.18;
      p.setXYZ(i, x, y, v * len);
    }
    g.computeVertexNormals();
    leafGeos.set(k, g);
  }
  return leafGeos.get(k)!;
};
const leafMat = (dead: boolean) =>
  m(`nt-leaf-${dead}`, () => new THREE.MeshStandardMaterial({map: bananaLeafTex(dead), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.7, color: dead ? '#d8c0a0' : '#ffffff'}));
const leafDepth = (dead: boolean) =>
  m(`nt-leaf-depth-${dead}`, () => new THREE.MeshDepthMaterial({map: bananaLeafTex(dead), alphaTest: 0.45, depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide}));
const stemGeo = new THREE.CylinderGeometry(0.075, 0.12, 1, 16, 1);
const ball = new THREE.SphereGeometry(1, 18, 12);
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 12);

const Leaf: React.FC<{yaw: number; pitch: number; roll?: number; len: number; wid: number; droop: number; dead?: boolean; y: number}> = ({yaw, pitch, roll = 0, len, wid, droop, dead = false, y}) => (
  <group position={[0, y, 0]} rotation={[0, yaw, 0]}>
    <mesh geometry={leafGeo(len, wid, droop)} material={leafMat(dead)} customDepthMaterial={leafDepth(dead) as THREE.MeshDepthMaterial} rotation={[pitch, 0, roll]} castShadow receiveShadow />
  </group>
);

/** A wild banana: a soft layered trunk, a crown of big torn leaves stirring in the wind, dead leaves hanging,
 *  sometimes a hanging bunch with its purple flower. `cloth`: the coloured cloth and offerings of a shrine tree. */
export const WildBanana: React.FC<{p: V3; h?: number; s?: number; t: number; seed?: number; wind?: number; bunch?: boolean; cloth?: boolean}> = ({p, h = 2.6, s = 1, t, seed = 0, wind = 1, bunch = false, cloth = false}) => {
  const stem = m('nt-stem', () => new THREE.MeshStandardMaterial({map: stemTex(), roughness: 0.85}));
  const n = 7 + Math.floor(hash(seed * 3.1) * 3);
  return (
    <group position={p} scale={s} rotation={[0, hash(seed) * 6, 0]}>
      <mesh geometry={stemGeo} material={stem} position={[0, h / 2, 0]} scale={[1, h, 1]} castShadow receiveShadow />
      {/* suckers at the foot */}
      {[0, 1].map((k) => (
        <group key={k} position={[Math.cos(k * 2.6 + seed) * 0.28, 0, Math.sin(k * 2.6 + seed) * 0.28]} scale={0.35 + k * 0.1}>
          <mesh geometry={stemGeo} material={stem} position={[0, 0.5, 0]} castShadow />
          {[0, 1, 2].map((j) => (
            <Leaf key={j} y={0.95} yaw={j * 2.1 + seed} pitch={-0.9 + Math.sin(t * 0.9 * wind + j + seed) * 0.05 * wind} len={1.0} wid={0.34} droop={0.4} />
          ))}
        </group>
      ))}
      {/* the crown */}
      {Array.from({length: n}, (_, i) => {
        const a = (i / n) * Math.PI * 2 + hash(i * 7 + seed) * 0.6;
        const young = i === 0;
        const sway = (Math.sin(t * (0.8 + hash(i + seed) * 0.5) * wind + i * 1.7 + seed) * 0.06 + Math.sin(t * 2.3 * wind + i) * 0.015) * wind;
        return (
          <Leaf
            key={i}
            y={h - 0.05}
            yaw={a}
            pitch={young ? -1.25 + sway * 0.4 : -0.55 - hash(i * 3 + seed) * 0.45 + sway}
            roll={(hash(i * 5 + seed) - 0.5) * 0.4 + sway * 0.6}
            len={young ? 1.4 : 1.9 + hash(i * 2 + seed) * 0.6}
            wid={0.52 + hash(i * 4 + seed) * 0.1}
            droop={young ? 0.1 : 0.45 + hash(i * 6 + seed) * 0.35}
          />
        );
      })}
      {/* (no dead leaves hanging on the trunk: seen hanging they read as pods) */}
      {[].map((k: number) => (
        <Leaf key={`d${k}`} y={h - 0.3 - k * 0.3} yaw={k * 2.2 + seed * 1.3} pitch={1.38 + k * 0.05} roll={(k - 1) * 0.15} len={1.3 + k * 0.15} wid={0.26} droop={-0.02} dead />
      ))}
      {bunch && (
        // the bunch: a drooping stalk, hands of small green bananas, the dark purple flower at the end
        <group position={[0, h - 0.1, 0]} rotation={[0, 0.8, 0]}>
          <mesh geometry={cylGeo} material={plain('#6a7a3a', 0.7)} position={[0, 0.0, 0.3]} rotation={[1.0, 0, 0]} scale={[0.03, 0.7, 0.03]} />
          {Array.from({length: 5}, (_, k) => (
            <group key={k} position={[0, -0.05 - k * 0.09, 0.55 + k * 0.03]}>
              {Array.from({length: 7}, (_, j) => (
                <mesh key={j} geometry={cylGeo} material={plain('#5f8a34', 0.6)} position={[Math.cos(j * 0.9) * 0.08, 0.04, Math.sin(j * 0.9) * 0.08]} rotation={[Math.sin(j * 0.9) * 0.6, 0, -Math.cos(j * 0.9) * 0.6]} scale={[0.018, 0.13, 0.018]} />
              ))}
            </group>
          ))}
          <mesh geometry={cylGeo} material={plain('#5a6a30', 0.7)} position={[0, -0.6, 0.62]} scale={[0.015, 0.3, 0.015]} />
          <mesh material={plain('#4a1424', 0.55)} position={[0, -0.82, 0.62]} rotation={[Math.PI, 0, 0]}>
            <coneGeometry args={[0.07, 0.24, 14]} />
          </mesh>
        </group>
      )}
      {cloth && (
        <group>
          {/* lengths of coloured cloth wound round the trunk, the knot ends hanging */}
          {[['#b51f1f', 0.95], ['#d8a628', 0.82], ['#2f7a3a', 0.7]].map(([c, y], k) => (
            <group key={k}>
              <mesh geometry={cylGeo} material={plain(c as string, 0.7)} position={[0, y as number, 0]} scale={[0.122 - (y as number) * 0.02, 0.09, 0.122 - (y as number) * 0.02]} />
              <mesh material={m(`cloth-${c}`, () => new THREE.MeshStandardMaterial({color: c as string, roughness: 0.7, side: THREE.DoubleSide}))} position={[0.1, (y as number) - 0.16, 0.06]} rotation={[0.1, 0.6, 0.12 + Math.sin(t * 1.3 + k) * 0.05]}>
                <planeGeometry args={[0.07, 0.28]} />
              </mesh>
            </group>
          ))}
          {/* a garland of marigolds */}
          {Array.from({length: 16}, (_, k) => (
            <mesh key={k} geometry={ball} material={plain(k % 3 ? '#e08a1c' : '#f2c040', 0.8)} position={[Math.cos((k / 16) * Math.PI * 2) * 0.13, 1.15 - Math.abs(Math.sin((k / 16) * Math.PI)) * 0.16, Math.sin((k / 16) * Math.PI * 2) * 0.13]} scale={0.028} />
          ))}
        </group>
      )}
    </group>
  );
};

/** The little altar at the foot of the shrine tree: incense in a sand bowl, candles, offerings, rising smoke. */
const Offerings: React.FC<{p: V3; t: number}> = ({p, t}) => {
  const smoke = useMemo(() => Array.from({length: 10}, () => new THREE.SpriteMaterial({map: puffTex(), color: '#c8ccd0', transparent: true, depthWrite: false})), []);
  return (
    <group position={p}>
      <Box p={[0, 0.3, 0]} s={[0.5, 0.04, 0.32]} mat={plain('#5a3a22', 0.7)} />
      {[[-0.22, -0.13], [0.22, -0.13], [-0.22, 0.13], [0.22, 0.13]].map(([x, z], i) => (
        <Box key={i} p={[x, 0.15, z]} s={[0.03, 0.3, 0.03]} mat={plain('#4a2e1a', 0.7)} />
      ))}
      {/* sand bowl with incense sticks, glowing tips */}
      <mesh material={plain('#7a6a5a', 0.5)} position={[0, 0.36, 0]}>
        <cylinderGeometry args={[0.06, 0.045, 0.07, 20]} />
      </mesh>
      {[-0.02, 0, 0.02].map((x, i) => (
        <group key={i} position={[x, 0.46, (i - 1) * 0.01]} rotation={[0, 0, x * 3]}>
          <mesh geometry={cylGeo} material={plain('#8a2a1a', 0.8)} scale={[0.003, 0.2, 0.003]} />
          <mesh geometry={ball} material={m('ember', () => new THREE.MeshBasicMaterial({color: '#ff7a2a'}))} position={[0, 0.1, 0]} scale={0.005} />
        </group>
      ))}
      {/* two small candles, a plate of fruit, a glass of red drink, a jasmine garland */}
      {[-0.17, 0.17].map((x) => (
        <group key={x} position={[x, 0.32, 0.06]}>
          <mesh geometry={cylGeo} material={plain('#efe6cf', 0.6)} position={[0, 0.04, 0]} scale={[0.012, 0.08, 0.012]} />
          <mesh geometry={ball} material={m('flame', () => new THREE.MeshBasicMaterial({color: '#ffd27a'}))} position={[0, 0.095, 0]} scale={[0.008, 0.016, 0.008]} />
        </group>
      ))}
      <mesh material={plain('#c8c0b0', 0.4)} position={[0.08, 0.33, -0.07]}>
        <cylinderGeometry args={[0.08, 0.07, 0.012, 24]} />
      </mesh>
      {[0, 1, 2].map((k) => (
        <mesh key={k} geometry={cylGeo} material={plain('#d8c23a', 0.6)} position={[0.06 + k * 0.025, 0.35, -0.07]} rotation={[0, 0, 1.3]} scale={[0.012, 0.09, 0.012]} />
      ))}
      <mesh material={m('red-drink', () => new THREE.MeshStandardMaterial({color: '#c8142a', roughness: 0.1, transparent: true, opacity: 0.85}))} position={[-0.08, 0.36, -0.07]}>
        <cylinderGeometry args={[0.022, 0.02, 0.07, 16]} />
      </mesh>
      {Array.from({length: 12}, (_, k) => (
        <mesh key={k} geometry={ball} material={plain('#f4f1e6', 0.8)} position={[Math.cos((k / 12) * Math.PI * 2) * 0.07 - 0.05, 0.33, Math.sin((k / 12) * Math.PI * 2) * 0.05 + 0.07]} scale={0.012} />
      ))}
      <pointLight position={[0, 0.5, 0.1]} intensity={0.9} distance={2.2} decay={1.8} color="#ffb060" />
      {smoke.map((mm, i) => {
        const a = ((t * 0.35 + i / 10) % 1 + 1) % 1;
        mm.opacity = 0.11 * Math.sin(a * Math.PI);
        return <sprite key={i} material={mm} position={[Math.sin(a * 6 + i) * 0.05 * a, 0.58 + a * 1.2, Math.cos(a * 5 + i) * 0.04 * a]} scale={[0.08 + a * 0.35, 0.12 + a * 0.45, 1]} />;
      })}
    </group>
  );
};

/** Fireflies drifting over the path. */
const Fireflies: React.FC<{t: number; area: [number, number, number, number]; count?: number}> = ({t, area, count = 40}) => {
  const mats = useMemo(() => Array.from({length: count}, () => new THREE.SpriteMaterial({map: glowTex(), color: '#d8ff9a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false})), [count]);
  return (
    <>
      {mats.map((mm, i) => {
        const x = lerp(area[0], area[1], hash(i * 3.3)) + Math.sin(t * 0.4 + i) * 0.4;
        const z = lerp(area[2], area[3], hash(i * 5.9)) + Math.cos(t * 0.33 + i * 2) * 0.4;
        const y = 0.4 + hash(i * 7.7) * 1.6 + Math.sin(t * 0.7 + i * 3) * 0.15;
        // slow, smooth blinking (never a hard on/off)
        mm.opacity = 0.15 + 0.85 * Math.max(0, Math.sin(t * (0.9 + hash(i) * 0.8) + i * 2.1)) ** 2;
        return <sprite key={i} material={mm} position={[x, y, z]} scale={[0.06, 0.06, 1]} />;
      })}
    </>
  );
};

/** Dark trees behind the banana grove. */
const BackTree: React.FC<{p: V3; s?: number}> = ({p, s = 1}) => (
  <group position={p} scale={s}>
    <mesh geometry={cylGeo} material={plain('#231a12', 0.9)} position={[0, 3, 0]} scale={[0.32, 6, 0.32]} castShadow />
    {[[0, 7, 0, 3], [1.6, 6.2, 0.4, 2.2], [-1.5, 6.4, -0.3, 2.4], [0.3, 8.3, 0.2, 2]].map(([x, y, z, r], i) => (
      <mesh key={i} geometry={ball} material={plain('#14221a', 0.95)} position={[x, y, z]} scale={[r, r * 0.8, r]} castShadow />
    ))}
  </group>
);

// ============================================================== sky
const SKIES: Record<Mood, {top: string; horizon: string; stars: number; fog: string; density: number}> = {
  night: {top: '#02060a', horizon: '#12262a', stars: 1, fog: '#0e1c1e', density: 0.05},
  day: {top: '#4a78b0', horizon: '#9fb0a0', stars: 0, fog: '#8fa08a', density: 0.03},
  dusk: {top: '#1d2440', horizon: '#c0704c', stars: 0, fog: '#5a4440', density: 0.04},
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
        float y = clamp(vDir.y * 1.4, 0.0, 1.0);
        vec3 c = mix(uHorizon, uTop, y);
        vec2 g = floor(vDir.xz / max(vDir.y, 0.05) * 90.0);
        c += vec3(step(0.995, h(g)) * uStars * smoothstep(0.1, 0.5, vDir.y)) * 0.8;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
const Sky: React.FC<{mood: Mood; at: V3}> = ({mood, at}) => {
  const mat = useMemo(skyMat, []);
  const s = SKIES[mood];
  mat.uniforms.uTop.value.set(s.top);
  mat.uniforms.uHorizon.value.set(s.horizon);
  mat.uniforms.uStars.value = s.stars;
  return (
    <group position={at}>
      <mesh material={mat} scale={90} frustumCulled={false}>
        <sphereGeometry args={[1, 32, 16]} />
      </mesh>
      {mood === 'night' && (
        <>
          <mesh position={[-30, 48, -60]} material={m('moon', () => new THREE.MeshBasicMaterial({color: '#e8eedc', fog: false}))}>
            <circleGeometry args={[2.6, 40]} />
          </mesh>
          <sprite position={[-30, 48, -60.5]} scale={[24, 24, 1]} material={m('moon-halo', () => new THREE.SpriteMaterial({map: glowTex(), color: '#6f8a8a', transparent: true, opacity: 0.35, depthWrite: false, fog: false})) as THREE.SpriteMaterial} />
        </>
      )}
    </group>
  );
};

const SceneFog: React.FC<{mood: Mood; boost?: number}> = ({mood, boost = 1}) => {
  const s = SKIES[mood];
  return (
    <>
      <color attach="background" args={[s.fog]} />
      <fogExp2 attach="fog" args={[s.fog, s.density * boost]} />
    </>
  );
};

// ============================================================== the grove and the path
const GROVE_TREES: {p: V3; h: number; s: number; bunch?: boolean}[] = (() => {
  const out: {p: V3; h: number; s: number; bunch?: boolean}[] = [];
  for (let i = 0; i < 64; i++) {
    const side = i % 2 ? 1 : -1;
    const z = 12 - i * 0.82 + (hash(i * 4.3) - 0.5) * 0.6;
    const x = side * (1.55 + hash(i * 2.7) * 1.6 + (i % 4 < 2 ? 0 : 2.2));
    // keep clear of her tree, the shrine and the path
    if (Math.hypot(x - HER_TREE[0], z - HER_TREE[2]) < 1.6 || Math.hypot(x - SHRINE[0], z - SHRINE[2]) < 1.5) continue;
    if (Math.hypot(x - TANI[0], z - TANI[2]) < 1.1) continue;
    out.push({p: [x, 0, z], h: 2.2 + hash(i * 9.1) * 1.2, s: 0.85 + hash(i * 3.9) * 0.4, bunch: hash(i * 6.1) > 0.8});
  }
  // a second, deeper row each side
  for (let i = 0; i < 30; i++) {
    const side = i % 2 ? 1 : -1;
    out.push({p: [side * (5.5 + hash(i * 8.3) * 3), 0, 12 - i * 1.7], h: 2.6 + hash(i) * 1.2, s: 1.0 + hash(i * 1.9) * 0.3});
  }
  return out;
})();

const Grove: React.FC<{t: number; shot: ShotId; mood: Mood}> = ({t, shot, mood}) => {
  const ground = m('nt-ground', () => new THREE.MeshStandardMaterial({map: earthTex(), roughness: 0.9, color: '#a89880'}));
  const path = m('nt-path', () => new THREE.MeshStandardMaterial({map: pathTex(), roughness: 0.85}));
  const wind = shot === 'grove' || shot === 'follow' || shot === 'nobody' ? 1.6 : 1;
  const night = mood === 'night';
  const man = manAt(t);
  const showTani = night && !['grove', 'shrine', 'trunk', 'run'].includes(shot);
  const taniLight = shot === 'appear' ? easeInOut(clamp((t - cue.appears + 0.2) / 1.4)) : 1;
  const taniFace = 'tani';
  const pointU = shot === 'point' ? easeInOut(clamp((t - cue.pointed + 0.75) / 1.3)) : 0;
  const showMan = ['walk', 'sees', 'asks', 'point', 'closer', 'strange', 'remember', 'smile', 'silent', 'feet', 'run'].includes(shot);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={ground} receiveShadow>
        <planeGeometry args={[160, 160]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, -14]} material={path} receiveShadow>
        <planeGeometry args={[1.8, 56]} />
      </mesh>
      {/* leaf litter: fallen dead banana leaves either side of the path */}
      {Array.from({length: 40}, (_, i) => {
        const side = i % 2 ? 1 : -1;
        return (
          <mesh key={i} geometry={leafGeo(1.3, 0.4, 0.0)} material={leafMat(true)} position={[side * (1.0 + hash(i * 3.1) * 2.5), 0.02, 10 - i * 1.0]} rotation={[0, hash(i * 7.7) * 6, 0]} receiveShadow />
        );
      })}
      {GROVE_TREES.map((g, i) => (
        <WildBanana key={i} p={g.p} h={g.h} s={g.s} t={t} seed={i} wind={wind} bunch={g.bunch} />
      ))}
      <WildBanana p={HER_TREE} h={3.1} s={1.25} t={t} seed={101} wind={wind * 0.8} bunch />
      <WildBanana p={SHRINE} h={2.7} s={1.1} t={t} seed={202} wind={wind} cloth />
      <Offerings p={add(SHRINE, [0.15, 0, 0.55])} t={t} />
      {shot === 'shrine' && <Spot position={add(SHRINE, [1.8, 3.2, 2.4])} target={add(SHRINE, [0, 0.9, 0])} angle={0.5} penumbra={0.9} intensity={10} color="#9fc0d0" distance={8} decay={1.3} />}
      {shot === 'trunk' && <Spot position={add(HER_TREE, [-2.2, 4.5, 2.0])} target={add(HER_TREE, [0, 1.5, 0])} angle={0.35} penumbra={0.9} intensity={16} color="#a8c8d0" distance={10} decay={1.3} />}
      {shot === 'trunk' && <pointLight position={add(HER_TREE, [-0.3, 1.2, 0.35])} intensity={1.4} distance={1.6} decay={1.8} color="#9ae0a8" />}
      {[[-12, 0, -4], [12, 0, -10], [-11, 0, -22], [11, 0, 2], [-12, 0, 10], [12, 0, -28], [-8, 0, -36], [8, 0, -40], [0, 0, -46], [-4, 0, -44]].map((p, i) => (
        <BackTree key={i} p={p as V3} s={0.9 + hash(i * 3) * 0.5} />
      ))}
      <Mist t={t} color={night ? '#2a4446' : '#efe6cc'} opacity={night ? 0.28 : 0.1} area={[-16, -3.5, -40, 14]} count={24} />
      <Mist t={t} color={night ? '#2a4446' : '#efe6cc'} opacity={night ? 0.28 : 0.1} area={[3.5, 16, -40, 14]} count={24} />
      {night && ['grove', 'follow', 'walk', 'appear', 'point', 'run'].includes(shot) && <Fireflies t={t} area={[-3.5, 3.5, -16, -3.5]} />}

      {/* the follow shot: far down the path, a woman in green walking into the trees and a man following her */}
      {shot === 'follow' && (
        <>
          <Human outfit="tani" face="tani" position={[0.9, floatY(t), -12.5 - (t - shotStart('follow')) * 0.45]} rotationY={Math.PI + 0.35} hairDrift={t} />
          <Human outfit="man" face="neutral" position={[0.35, 0, -10.2 - (t - shotStart('follow')) * 0.55]} rotationY={Math.PI + 0.2} walk={t * 3.4} stride={0.24} />
          <pointLight position={[0.9, 1.8, -12]} intensity={1.5} distance={4} decay={1.6} color="#b8e0c0" />
        </>
      )}

      {/* Nang Tani beneath her tree */}
      {showTani && shot !== 'follow' && (
        <group>
          <Human
            outfit="tani"
            face={taniFace}
            position={[TANI[0], floatY(t), TANI[2]]}
            rotationY={TANI_YAW + (shot === 'point' ? pointU * 0.25 : 0)}
            knee={0.12}
            armL={0.05}
            armR={shot === 'point' ? lerp(0.05, 0.55, pointU) : 0.05}
            outR={shot === 'point' ? lerp(0, 1.0, pointU) : 0}
            elbowR={shot === 'point' ? lerp(-0.1, -0.05, pointU) : -0.1}
            elbowL={-0.12}
            curl={shot === 'point' ? 0.15 : 0.3}
            headPitch={0.04}
            headYaw={shot === 'point' ? pointU * 0.55 : 0}
            breathe={t * 0.7}
            hairDrift={t}
          />
          {/* a soft pale light on her, as if from nowhere */}
          <pointLight position={add(TANI, [-0.7, 2.1, 1.0])} intensity={1.5 * taniLight} distance={3.4} decay={1.6} color="#d8ead8" />
          <pointLight position={add(TANI, [0.5, 1.4, -0.7])} intensity={0.9 * taniLight} distance={2.2} decay={1.6} color="#7ab890" />
          {shot === 'feet' && <pointLight position={add(TANI, [-0.5, 0.25, 0.5])} intensity={1.1} distance={1.8} decay={1.6} color="#b8dcc0" />}
        </group>
      )}

      {/* the young man and his lantern */}
      {showMan && (
        <group>
          <Human
            outfit="man"
            face={['strange', 'remember', 'run'].includes(shot) ? 'scared' : 'neutral'}
            position={man.pos}
            rotationY={man.yaw}
            walk={man.walk}
            stride={man.stride}
            armL={shot === 'asks' ? -0.85 : -0.35}
            elbowL={shot === 'asks' ? -0.7 : -0.9}
            armR={0.05}
            headPitch={shot === 'feet' || (shot === 'strange' && t > cue.strange) ? 0.25 : 0}
            breathe={t}
          />
          <Lantern man={man} lifted={shot === 'asks'} t={t} />
        </group>
      )}
      {/* far behind him as he runs: she hasn't moved */}
      {shot === 'run' && (
        <>
          <Human outfit="tani" face="tani" position={[TANI[0], floatY(t), TANI[2]]} rotationY={TANI_YAW - 0.3} knee={0.12} hairDrift={t} />
          <pointLight position={add(TANI, [-0.6, 1.9, 0.8])} intensity={2.2} distance={3.2} decay={1.6} color="#cfe8d8" />
        </>
      )}
    </group>
  );
};

/** His oil lantern, hanging from his left hand (computed from the arm pose). */
type Pose = {pos: V3; yaw: number; walk: number; stride: number};
const Lantern: React.FC<{man: Pose; lifted: boolean; t: number; power?: number}> = ({man, lifted, t, power = 1}) => {
  const hand = useMemo(() => new THREE.Vector3(), []);
  // forward kinematics of Human's left arm: shoulder, upper arm 0.27, forearm 0.25, to the palm
  const pitch = (lifted ? -0.85 : -0.35) + Math.sin(man.walk) * man.stride * 0.6;
  const elbow = lifted ? -0.7 : -0.9;
  const e1 = new THREE.Euler(pitch, 0, -1 * 0.05);
  const q1 = new THREE.Quaternion().setFromEuler(e1);
  const q2 = q1.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(elbow, 0, 0)));
  hand.set(-0.155, 0.88 + 0.05 + 0.44, 0);
  hand.add(new THREE.Vector3(0, -0.27, 0).applyQuaternion(q1));
  hand.add(new THREE.Vector3(0, -0.3, 0).applyQuaternion(q2));
  const swing = Math.sin(man.walk * 2) * man.stride * 0.6 + Math.sin(t * 1.7) * 0.04;
  return (
    <group position={man.pos} rotation={[0, man.yaw, 0]}>
      <group position={[hand.x, hand.y + (man.stride > 0 ? Math.abs(Math.cos(man.walk)) * 0.025 : 0), hand.z]} rotation={[swing, 0, 0]}>
        {/* wire handle, cap, glass with the flame, base */}
        <mesh material={plain('#2a2420', 0.4)} position={[0, -0.04, 0]} rotation={[0, 0, 0]}>
          <torusGeometry args={[0.04, 0.003, 6, 20, Math.PI]} />
        </mesh>
        <mesh material={plain('#3a3630', 0.4)} position={[0, -0.075, 0]}>
          <coneGeometry args={[0.05, 0.05, 16]} />
        </mesh>
        <mesh material={m('lantern-glass', () => new THREE.MeshStandardMaterial({color: '#ffd9a0', emissive: new THREE.Color('#ffb860'), emissiveIntensity: 0.5, transparent: true, opacity: 0.85, roughness: 0.2}))} position={[0, -0.16, 0]}>
          <cylinderGeometry args={[0.04, 0.045, 0.12, 20]} />
        </mesh>
        <mesh material={plain('#3a3630', 0.4)} position={[0, -0.235, 0]}>
          <cylinderGeometry args={[0.055, 0.055, 0.035, 20]} />
        </mesh>
        <pointLight position={[0, -0.16, 0.05]} intensity={(2.6 + Math.sin(t * 9) * 0.08 + Math.sin(t * 13.7) * 0.05) * power} distance={6} decay={1.6} color="#ffb060" />
      </group>
    </group>
  );
};

// ============================================================== grandmother's house
/** Running home: across the yard to the foot of the steps, up them, along the porch to her. */
const boyHome = (t: number): Pose => {
  const k = t - shotStart('home');
  const A: V3 = [2.6, 0, 9.6];
  const B: V3 = [-2.6, 0, 2.2];
  const yard = 2.2;
  const climb = 1.0;
  if (k < yard) {
    const u = k / yard;
    return {pos: [lerp(A[0], B[0], u), 0, lerp(A[2], B[2], u)], yaw: Math.atan2(B[0] - A[0], B[2] - A[2]), walk: t * 9.5, stride: 0.5};
  }
  if (k < yard + climb) {
    const u = (k - yard) / climb;
    const x = lerp(-2.6, -0.95, u);
    // the steps rise from x = -2.4 (0.15 m) to x = -1.15 (1.55 m); then the porch at 1.76
    const y = clamp((x + 2.55) / 1.45) * PORCH_Y;
    return {pos: [x, y, 2.2], yaw: Math.PI / 2, walk: t * 8, stride: 0.38};
  }
  const u = easeInOut(clamp((k - yard - climb) / 0.5));
  return {pos: [lerp(-0.95, BOY[0], u), PORCH_Y, lerp(2.2, BOY[2], u)], yaw: lerp(Math.PI / 2, Math.PI, u), walk: t * 6, stride: 0.25 * (1 - u)};
};

const YARD_TREES: V3[] = [[-3.3, 0, 4.2], [3.6, 0, 6.2], [-1.6, 0, 8.9], [1.5, 0, 8.6], [-4.6, 0, 7.4], [4.8, 0, 3.2], [-0.2, 0, 10.4], [3.2, 0, 10.6], [-3.6, 0, 11], [5.6, 0, 8.8], [-6, 0, 3]];

const House: React.FC<{t: number; shot: ShotId; mood: Mood}> = ({t, shot, mood}) => {
  const ground = m('nt-ground', () => new THREE.MeshStandardMaterial({map: earthTex(), roughness: 0.9, color: '#a89880'}));
  const memory = shot === 'warning';
  const night = mood === 'night';
  const grab = shot === 'grab' ? easeInOut(clamp((t - cue.grabbed - 0.1) / 0.5)) : ['sawher', 'nod', 'cry', 'why', 'behind'].includes(shot) ? 1 : 0;
  // grandmother's face through the scene
  const granFace = shot === 'cry' || shot === 'why' ? 'elderCry' : 'elderFear';
  // she looks out at the leaves, then up
  const granYaw = shot === 'leaves' ? easeInOut(clamp((t - shotStart('leaves') - 0.6) / 1.4)) * 0.75 : shot === 'ohno' ? 0.75 : shot === 'above' ? 0.55 : 0;
  const granPitch = shot === 'above' ? -0.6 : shot === 'ohno' ? -easeInOut(clamp((t - shotStart('ohno')) / 0.8)) * 0.55 : shot === 'leaves' ? -easeInOut(clamp((t - shotStart('leaves') - 1.6) / 1.2)) * 0.2 : shot === 'terrified' || shot === 'home' ? 0 : 0.08;
  // he turns round to face the yard
  const boyYaw = Math.PI + (shot === 'turn' ? easeInOut(clamp((t - cue.turned) / 1.4)) * Math.PI * 0.92 : shot === 'nobody' || shot === 'leaves' || shot === 'rustle' || shot === 'ohno' || shot === 'above' ? Math.PI * 0.92 : 0);
  const nodPitch = shot === 'nod' ? Math.max(0, Math.sin((t - shotStart('nod')) * 7)) * 0.25 : 0.06;
  const overWind = shot === 'rustle' || shot === 'ohno' || shot === 'above' ? 2.2 : 1;
  return (
    <group position={[80, 0, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={ground} receiveShadow>
        <planeGeometry args={[120, 120]} />
      </mesh>
      {/* swept earth of the yard */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 5]} material={plain('#5a4632', 0.95)} receiveShadow>
        <circleGeometry args={[4.2, 40]} />
      </mesh>
      <StiltHouse p={[0, 0, 0]} lit={night || memory ? 0.4 : 0} />
      {/* the oil lamp inside the doorway, lighting her from behind and the porch */}
      <pointLight position={[0.2, PORCH_Y + 1.5, 0.35]} intensity={memory ? 1.0 : 1.0} distance={4} decay={1.6} color="#ffb060" />
      {/* moonlight on the porch from the yard: their faces read against the lamp behind */}
      {!memory && <Spot position={[2.6, PORCH_Y + 3.4, 6.5]} target={[0.25, PORCH_Y + 1.3, 1.9]} angle={0.35} penumbra={0.9} intensity={7} color="#9fbccc" distance={12} decay={1.2} />}
      {/* a hanging lamp on the porch post in the memory */}
      {memory && (
        <group position={[1.2, PORCH_Y + 1.55, 2.5]}>
          <mesh material={m('lamp-glass', () => new THREE.MeshStandardMaterial({color: '#ffd9a0', emissive: new THREE.Color('#ffb860'), emissiveIntensity: 1.8, roughness: 0.3}))}>
            <cylinderGeometry args={[0.05, 0.055, 0.13, 18]} />
          </mesh>
          <pointLight intensity={2.4} distance={4} decay={1.5} color="#ffb060" />
        </group>
      )}
      {YARD_TREES.map((p, i) => (
        <WildBanana key={i} p={p} h={2.4 + hash(i * 2.1) * 1.0} s={0.95 + hash(i * 1.3) * 0.3} t={t} seed={300 + i} bunch={i % 4 === 1} />
      ))}
      <WildBanana p={OVER_TREE} h={3.3} s={1.25} t={t} seed={404} wind={overWind} bunch />
      {[[-9, 0, -6], [9, 0, -8], [-11, 0, 6], [11, 0, 4], [0, 0, -12], [-6, 0, -14], [7, 0, 15], [-7, 0, 16]].map((p, i) => (
        <BackTree key={i} p={p as V3} s={0.9 + hash(i * 5) * 0.4} />
      ))}
      <Mist t={t} color={night ? '#2a4446' : '#8a6a60'} opacity={night ? 0.25 : 0.15} area={[-16, -5, -14, 18]} count={18} />
      <Mist t={t} color={night ? '#2a4446' : '#8a6a60'} opacity={night ? 0.25 : 0.15} area={[5, 16, -14, 18]} count={18} />
      {night && ['home', 'nobody', 'turn'].includes(shot) && <Fireflies t={t} area={[-4, 4, 5, 12]} count={26} />}

      {/* grandmother */}
      {memory ? (
        // the memory: sitting on the porch at dusk, a finger raised in warning
        <Human outfit="granny" face="elder" position={[0.2, PORCH_Y, 2.0]} rotationY={0} hipY={0.14} thigh={-1.45} knee={2.7} spread={0.5} armL={-0.5} elbowL={-0.9} armR={-1.0 + Math.sin(t * 3) * 0.06} elbowR={-1.5} curl={0.75} headPitch={0.05} breathe={t} />
      ) : (
        <Human
          outfit="granny"
          face={granFace}
          position={GRAN}
          rotationY={granYaw}
          armR={grab > 0 ? lerp(0, -0.95, grab) : 0}
          elbowR={grab > 0 ? lerp(-0.1, -0.4, grab) : -0.1}
          outR={grab > 0 ? -0.08 * grab : 0}
          curl={grab > 0 ? 0.7 : 0.3}
          armL={shot === 'cry' || shot === 'why' ? -0.9 : 0}
          elbowL={shot === 'cry' || shot === 'why' ? -1.6 : -0.1}
          headPitch={granPitch}
          breathe={t * (shot === 'cry' || shot === 'why' ? 2.2 : 1.2)}
        />
      )}
      {/* him */}
      {!memory && (() => {
        const pose: Pose = shot === 'home' ? boyHome(t) : {pos: BOY, yaw: boyYaw, walk: 0, stride: 0};
        return (
          <group>
            <Human outfit="man" face="scared" position={pose.pos} rotationY={pose.yaw} walk={pose.walk} stride={pose.stride} armL={-0.35} elbowL={-0.9} armR={0.05} headPitch={nodPitch} breathe={t * 2.4} />
            <Lantern man={pose} lifted={false} t={t} power={shot === 'home' ? 1 : 0.4} />
          </group>
        );
      })()}
      {/* behind him, out in the yard: her */}
      {shot === 'behind' && (
        <group>
          <Human outfit="tani" face="tani" position={[YARD_TANI[0], floatY(t), YARD_TANI[2]]} rotationY={Math.PI - 0.1} knee={0.12} headPitch={-0.08} hairDrift={t} />
          <pointLight position={add(YARD_TANI, [0.3, 2.0, -0.8])} intensity={2.2} distance={3.4} decay={1.6} color="#cfe8d8" />
        </group>
      )}
      {/* the last shot, from among the leaves above them: her long hair hangs past us */}
      {shot === 'above' && (
        <group position={[0.46, 4.9 - easeInOut(clamp((t - shotStart('above')) / 2.2)) * 0.18, 2.45]}>
          <HangingLocks count={11} length={0.75} spread={0.09} sway={t * 1.3} />
        </group>
      )}
      {/* lights */}
      {night && <hemisphereLight args={['#1d3a44', '#080604', 1.0]} />}
      {night && (
        <directionalLight position={[-6, 12, 14]} intensity={1.0} color="#8fb4c8" castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-bias={-0.0004} />
      )}
      {night && <Spot position={[-6, 9, 9]} target={[0, 1, 2]} intensity={6} angle={0.7} penumbra={0.8} distance={30} decay={1.0} color="#8fb4c8" shadow />}
      {night && <Spot position={[-3, 11, 16]} target={[1, 0, 7.5]} intensity={14} angle={0.55} penumbra={1} distance={30} decay={1.0} color="#8fb0c4" />}
      {memory && <hemisphereLight args={['#8a6a70', '#1a100a', 1.1]} />}
      {memory && <directionalLight position={[-10, 4, 8]} intensity={1.6} color="#ff9a60" />}
      {memory && <pointLight position={[0.45, PORCH_Y + 1.1, 3.1]} intensity={2.6} distance={3.5} decay={1.5} color="#ffc890" />}
    </group>
  );
};

// ============================================================== the scene
export const NangTaniScene: React.FC<{t: number; shot: ShotId; set: SetName; mood: Mood}> = ({t, shot, set, mood}) => {
  if (set === 'black') return <color attach="background" args={['#000000']} />;
  const at: V3 = set === 'grove' ? [0, 0, 0] : H([0, 0, 0]);
  return (
    <group>
      <SceneFog mood={mood} boost={set === 'grove' && shot === 'grove' ? 0.8 : 1} />
      <Sky mood={mood} at={at} />
      {set === 'grove' && (
        <>
          <Grove t={t} shot={shot} mood={mood} />
          <hemisphereLight args={[mood === 'day' ? '#cfe2f5' : '#1d3a44', mood === 'day' ? '#a0805a' : '#080604', mood === 'day' ? 2.2 : 0.85]} />
          <directionalLight
            position={mood === 'day' ? [-8, 12, 6] : [-7, 12, -10]}
            intensity={mood === 'day' ? 4.5 : 1.1}
            color={mood === 'day' ? '#ffe0b0' : '#8fb4c8'}
            castShadow
            shadow-mapSize-width={2048}
            shadow-mapSize-height={2048}
            shadow-camera-left={-14}
            shadow-camera-right={14}
            shadow-camera-top={14}
            shadow-camera-bottom={-14}
            shadow-bias={-0.0004}
          />
        </>
      )}
      {set !== 'grove' && <House t={t} shot={shot} mood={mood} />}
    </group>
  );
};

export const _keep = {GRAN, BOY, Box, lerp};
