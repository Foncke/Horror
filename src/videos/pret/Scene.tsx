import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {Spot} from '../../three/Common';
import {canvasTexture} from '../../three/textures';
import {clamp, easeInOut, hash, lerp} from '../../lib/timeline';
import {Human} from '../phipop/Human';
import {Mist, fogPuffTexture, m, plain, planksTexture} from '../phipop/Village';
import {WildBanana} from '../nangtani/Scene';
import {Pret} from './Pret';
import {PROCESSION, SetName, ShotId, cue, headWorld, pretAt, shotOf} from './cues';

type V3 = [number, number, number];
const cyl = new THREE.CylinderGeometry(1, 1, 1, 12);
const ballGeo = new THREE.SphereGeometry(1, 20, 14);
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// ============================================================== sky, fog, moon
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
        float y = clamp(vDir.y * 1.3, 0.0, 1.0);
        vec3 c = mix(uHorizon, uTop, pow(y, 0.7));
        vec2 g = floor(vDir.xz / max(vDir.y, 0.05) * 110.0);
        c += vec3(step(0.996, h(g)) * uStars * smoothstep(0.15, 0.5, vDir.y)) * 0.6;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
const SkyDome: React.FC<{top: string; horizon: string; stars: number}> = ({top, horizon, stars}) => {
  const mat = useMemo(skyMat, []);
  mat.uniforms.uTop.value.set(top);
  mat.uniforms.uHorizon.value.set(horizon);
  mat.uniforms.uStars.value = stars;
  return (
    <mesh material={mat} scale={220} frustumCulled={false} renderOrder={-10}>
      <sphereGeometry args={[1, 32, 16]} />
    </mesh>
  );
};

/** The scene's background and fog (a <color attach> inside a group does nothing). */
const Atmos: React.FC<{color: string; density: number}> = ({color, density}) => {
  const {scene} = useThree();
  useLayoutEffect(() => {
    scene.background = new THREE.Color(color);
    scene.fog = density > 0 ? new THREE.FogExp2(color, density) : null;
  }, [scene, color, density]);
  return null;
};

const moonTex = () =>
  canvasTexture('pret-moon', 512, 512, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,240,225,1)');
    g.addColorStop(0.46, 'rgba(240,222,208,1)');
    g.addColorStop(0.5, 'rgba(240,222,208,0)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
const Moon: React.FC<{p: V3; s: number; red?: number}> = ({p, s, red = 0}) => (
  <sprite position={p} scale={[s, s, 1]} renderOrder={-9}>
    <spriteMaterial map={moonTex()} color={new THREE.Color().setRGB(1, lerp(0.95, 0.55, red), lerp(0.92, 0.45, red))} transparent depthWrite={false} fog={false} toneMapped={false} />
  </sprite>
);

/** Thin cloud bands drifting across the moon. */
const Clouds: React.FC<{t: number; center: V3; spread: number}> = ({t, center, spread}) => {
  const tex = fogPuffTexture();
  return (
    <>
      {Array.from({length: 8}, (_, i) => (
        <sprite key={i} position={[center[0] + ((hash(i * 3) - 0.5) * spread + t * 0.6 * (0.5 + hash(i))) % spread, center[1] + (hash(i * 5) - 0.5) * spread * 0.3, center[2] + 2]} scale={[spread * 0.5, spread * 0.12, 1]} renderOrder={-8}>
          <spriteMaterial map={tex} color="#3a2a2c" transparent opacity={0.55} depthWrite={false} fog={false} />
        </sprite>
      ))}
    </>
  );
};

// ============================================================== textures
const leafLitter = () =>
  canvasTexture(
    'pret-litter',
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#2a2219';
      ctx.fillRect(0, 0, w, h);
      const r = rng(3);
      for (let i = 0; i < 4200; i++) {
        ctx.fillStyle = ['#3a2c1c', '#4a3a22', '#2a301c', '#5a4428', '#1c1812', '#5a2a1c'][i % 6];
        ctx.save();
        ctx.translate(r() * w, r() * h);
        ctx.rotate(r() * Math.PI);
        ctx.beginPath();
        ctx.ellipse(0, 0, 3 + r() * 8, 1.5 + r() * 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    },
    {repeat: [40, 40]},
  );
const barkTex = () =>
  canvasTexture(
    'pret-bark',
    256,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#3a332c';
      ctx.fillRect(0, 0, w, h);
      const r = rng(9);
      for (let i = 0; i < 140; i++) {
        const x = r() * w;
        ctx.strokeStyle = r() > 0.5 ? 'rgba(20,16,12,0.5)' : 'rgba(120,110,95,0.25)';
        ctx.lineWidth = 1 + r() * 4;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        for (let y = 0; y < h; y += 30) ctx.lineTo(x + (r() - 0.5) * 10, y);
        ctx.stroke();
      }
      for (let i = 0; i < 200; i++) {
        ctx.fillStyle = 'rgba(70,90,60,0.25)';
        ctx.fillRect(r() * w, r() * h, 6 + r() * 20, 3 + r() * 10);
      }
    },
    {repeat: [2, 3]},
  );
const leafClump = () =>
  canvasTexture('pret-leaves', 256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const r = rng(13);
    for (let i = 0; i < 420; i++) {
      const x = w / 2 + (r() - 0.5) * w * 0.9;
      const y = h / 2 + (r() - 0.5) * h * 0.9;
      if (Math.hypot(x - w / 2, y - h / 2) > w * 0.46) continue;
      ctx.fillStyle = ['#16241a', '#1c2e1e', '#223622', '#101a12', '#2a3a26'][i % 5];
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(r() * Math.PI * 2);
      ctx.beginPath();
      ctx.ellipse(0, 0, 9 + r() * 8, 3 + r() * 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });
const plaster = () =>
  canvasTexture(
    'pret-plaster',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#cfc8bc';
      ctx.fillRect(0, 0, w, h);
      const r = rng(17);
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = `rgba(${60 + r() * 40},${50 + r() * 30},${40},${0.04 + r() * 0.06})`;
        ctx.fillRect(r() * w, r() * h, 2 + r() * 12, 2 + r() * 12);
      }
      for (let i = 0; i < 30; i++) {
        ctx.fillStyle = 'rgba(40,40,30,0.08)';
        const x = r() * w;
        ctx.fillRect(x, 0, 3 + r() * 6, h * (0.3 + r() * 0.7));
      }
    },
    {repeat: [3, 2]},
  );
const roofTiles = () =>
  canvasTexture(
    'pret-tiles',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#5a2216';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) {
        for (let x = (y / 16) % 2 ? 8 : 0; x < w; x += 16) {
          ctx.fillStyle = (x + y) % 48 ? '#6a2a1a' : '#4a1a12';
          ctx.beginPath();
          ctx.ellipse(x + 8, y + 10, 7, 9, 0, 0, Math.PI);
          ctx.fill();
        }
      }
    },
    {repeat: [6, 4]},
  );
const crackedEarth = () =>
  canvasTexture(
    'pret-cracked',
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#1e1614';
      ctx.fillRect(0, 0, w, h);
      const r = rng(23);
      ctx.strokeStyle = 'rgba(200,40,20,0.55)';
      for (let i = 0; i < 90; i++) {
        let x = r() * w;
        let y = r() * h;
        ctx.lineWidth = 0.5 + r() * 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let k = 0; k < 6; k++) {
          x += (r() - 0.5) * 60;
          y += (r() - 0.5) * 60;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    },
    {repeat: [10, 10]},
  );

// ============================================================== the forest
const Tree: React.FC<{p: V3; h: number; seed: number}> = ({p, h, seed}) => {
  const bark = m('pret-barkmat', () => new THREE.MeshStandardMaterial({map: barkTex(), roughness: 0.95, color: '#9a9080'}));
  const leaves = m('pret-leafmat', () => new THREE.MeshStandardMaterial({map: leafClump(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.9, color: '#8a9a88'}));
  const r = 0.28 + hash(seed) * 0.25;
  const lean = (hash(seed * 3) - 0.5) * 0.08;
  return (
    <group position={p} rotation={[lean, hash(seed * 7) * 6, -lean]}>
      <mesh geometry={cyl} material={bark} position={[0, h / 2, 0]} scale={[r * 0.75, h, r * 0.75]} castShadow receiveShadow />
      {/* buttress roots */}
      {[0, 1, 2, 3].map((k) => (
        <mesh key={k} material={bark} position={[Math.cos(k * 1.6 + seed) * r * 1.3, 0.45, Math.sin(k * 1.6 + seed) * r * 1.3]} rotation={[0, -(k * 1.6 + seed), 0.0]} castShadow>
          <boxGeometry args={[r * 2.2, 0.9, 0.08]} />
        </mesh>
      ))}
      {/* branches and the crown: overlapping clumps of leaves */}
      {Array.from({length: 9}, (_, k) => {
        const a = k * 2.3 + seed;
        const y = h * (0.72 + hash(seed + k) * 0.32);
        const d = 0.6 + hash(seed * 2 + k) * 2.2;
        const s = 1.6 + hash(seed * 5 + k) * 1.8;
        return (
          <group key={k}>
            {k < 4 && <mesh geometry={cyl} material={bark} position={[Math.cos(a) * d * 0.5, y - 0.6, Math.sin(a) * d * 0.5]} rotation={[Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9]} scale={[0.08, d * 1.3, 0.08]} castShadow />}
            {[0, 1, 2].map((q) => (
              <mesh key={q} material={leaves} position={[Math.cos(a) * d, y + q * 0.2, Math.sin(a) * d]} rotation={[q * 1.1, a + q, q * 0.7]} scale={[s, s, s]} castShadow>
                <planeGeometry args={[1, 1]} />
              </mesh>
            ))}
          </group>
        );
      })}
      {/* hanging vines */}
      {Array.from({length: 3}, (_, k) => {
        const a = k * 2.1 + seed * 1.3;
        const d = 1 + hash(seed + k * 9) * 1.5;
        const len = 3 + hash(seed * 4 + k) * 4;
        return <mesh key={k} geometry={cyl} material={plain('#1e2618', 0.9)} position={[Math.cos(a) * d, h * 0.75 - len / 2, Math.sin(a) * d]} scale={[0.015, len, 0.015]} />;
      })}
    </group>
  );
};

/** Ferns: a fan of drooping fronds. */
const Fern: React.FC<{p: V3; s: number; t: number}> = ({p, s, t}) => (
  <group position={p} scale={s}>
    {Array.from({length: 7}, (_, k) => {
      const a = (k / 7) * Math.PI * 2;
      return (
        <mesh key={k} material={plain('#1c2c18', 0.9)} position={[Math.cos(a) * 0.35, 0.25, Math.sin(a) * 0.35]} rotation={[0, -a, 0.9 + Math.sin(t * 0.8 + k) * 0.04]} scale={[0.75, 0.04, 0.16]}>
          <sphereGeometry args={[1, 10, 6]} />
        </mesh>
      );
    })}
  </group>
);

const TREES: {p: V3; h: number}[] = (() => {
  const out: {p: V3; h: number}[] = [];
  const r = rng(41);
  for (let i = 0; i < 120; i++) {
    const x = (r() - 0.5) * 90;
    const z = 22 - r() * 100;
    // keep the clearings: around the camera paths, and where it stands
    if (Math.abs(x) < 3.2 && z > -16) continue;
    // a clear line from the opening shots' camera to where it rises (and stands at the end)
    if (z < -6 && z > -46 && Math.abs(x + 1.8 * (-z / 40)) < 5.5) continue;
    if (Math.hypot(x, z + 20) < 6) continue;
    if (Math.hypot(x, z + 12) < 7) continue;
    if (Math.abs(x) < 5 && z < -26 && z > -38) continue;
    if (z > -8 && Math.abs(z + 5.5) < 2.5 && Math.abs(x) < 12) continue;
    out.push({p: [x, 0, z], h: 8 + r() * 4});
  }
  return out;
})();

const Forest: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const ground = m('pret-ground', () => new THREE.MeshStandardMaterial({map: leafLitter(), roughness: 0.9, color: '#9a8a78'}));
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={ground} receiveShadow>
        <planeGeometry args={[220, 220]} />
      </mesh>
      {TREES.map((tr, i) => (
        <Tree key={i} p={tr.p} h={tr.h} seed={i * 1.7 + 0.3} />
      ))}
      {(shot === 'shadow' || shot === 'forest') && [[-7.5, -23], [-5.2, -24.5], [-2.6, -22.5], [-0.2, -24]].map(([x, z], i) => <Tree key={'r' + i} p={[x, 0, z]} h={6.6 + (i % 2) * 0.6} seed={90 + i} />)}
      {Array.from({length: 70}, (_, i) => {
        const x = (hash(i * 2.1) - 0.5) * 30;
        const z = 10 - hash(i * 3.7) * 50;
        return <Fern key={i} p={[x, 0, z]} s={0.7 + hash(i) * 0.9} t={t} />;
      })}
      {/* banana trees in the clearing where it feeds */}
      {[[1.4, 0, -9.4], [2.6, 0, -10.6], [-1.8, 0, -9.0], [-3.4, 0, -12.5], [4.2, 0, -13.5]].map((p, i) => (
        <WildBanana key={i} p={p as V3} h={2.8 + hash(i) * 0.8} t={t} seed={i * 3} bunch={i < 2} />
      ))}
      {/* fallen logs */}
      {[[-6, 0.3, -2, 0.6], [7, 0.35, -15, -0.4], [-9, 0.3, -24, 1.2]].map(([x, y, z, r], i) => (
        <mesh key={i} geometry={cyl} material={m('pret-barkmat', () => new THREE.MeshStandardMaterial({map: barkTex(), roughness: 0.95}))} position={[x, y, z]} rotation={[Math.PI / 2, 0, r]} scale={[0.3, 5, 0.3]} castShadow receiveShadow />
      ))}
      {/* mist low among the trees (never across the camera paths) */}
      <Mist t={t} color="#4a4a52" opacity={0.32} area={[-40, -4, -80, 12]} y={[0.6, 5]} count={40} />
      <Mist t={t} color="#4a4a52" opacity={0.32} area={[4, 40, -80, 12]} y={[0.6, 5]} count={40} />
      <Mist t={t} color="#504448" opacity={shot === 'shadow' || shot === 'approach' || shot === 'title' ? 0.4 : 0.28} area={[-30, 30, -90, -40]} y={[1, 12]} count={40} />
    </group>
  );
};

// ============================================================== the temple
/** One tier of the stacked roof: two steep slopes and the gable ends with chofa and serrated bargeboards. */
const RoofTier: React.FC<{w: number; d: number; y: number; h: number}> = ({w, d, y, h}) => {
  const tile = m('pret-tilemat', () => new THREE.MeshStandardMaterial({map: roofTiles(), roughness: 0.75}));
  const gold = plain('#b8913c', 0.45);
  const slope = Math.atan2(h, w / 2);
  const len = Math.hypot(h, w / 2);
  return (
    <group position={[0, y, 0]}>
      {[-1, 1].map((s) => (
        <mesh key={s} material={tile} position={[(s * w) / 4, h / 2, 0]} rotation={[0, 0, -s * slope]} castShadow receiveShadow>
          <boxGeometry args={[len + 0.3, 0.12, d]} />
        </mesh>
      ))}
      {/* gable ends: triangles of dark wood with gold trim, chofa at the peaks, hang hong at the eaves */}
      {[-1, 1].map((e) => (
        <group key={e} position={[0, 0, (e * d) / 2]}>
          <mesh material={plain('#2a1410', 0.6)} position={[0, h / 2 - 0.05, 0]} rotation={[0, 0, Math.PI / 4]} scale={[w / 2 / Math.SQRT2 * 1.0, h / Math.SQRT2 * 1.0, 1]}>
            <boxGeometry args={[1, 1, 0.08]} />
          </mesh>
          {[-1, 1].map((s) => (
            <group key={s}>
              {/* the naga bargeboard, serrated in gold */}
              <mesh material={gold} position={[(s * w) / 4, h / 2 + 0.12, 0.05 * e]} rotation={[0, 0, -s * slope]}>
                <boxGeometry args={[len + 0.2, 0.14, 0.12]} />
              </mesh>
              {Array.from({length: 9}, (_, k) => (
                <mesh key={k} material={gold} position={[s * (w / 2) * (k / 9), h * (1 - k / 9) + 0.28, 0.05 * e]} rotation={[0, 0, -s * slope - 0.5 * s]}>
                  <coneGeometry args={[0.07, 0.3, 4]} />
                </mesh>
              ))}
              {/* hang hong: the curling tail at the eave */}
              <mesh material={gold} position={[s * (w / 2 + 0.15), 0.35, 0.05 * e]} rotation={[0, 0, s * 0.6]}>
                <torusGeometry args={[0.22, 0.05, 6, 12, Math.PI]} />
              </mesh>
            </group>
          ))}
          {/* chofa: a slender hooked finial at the peak */}
          <group position={[0, h + 0.15, 0.05 * e]}>
            <mesh material={gold} position={[0, 0.4, 0]} rotation={[e * 0.3, 0, 0]}>
              <cylinderGeometry args={[0.03, 0.09, 0.9, 8]} />
            </mesh>
            <mesh material={gold} position={[0, 0.85, e * 0.18]} rotation={[0, Math.PI / 2, 0]}>
              <torusGeometry args={[0.16, 0.04, 6, 12, Math.PI * 1.3]} />
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
};

/** The ordination hall (ubosot): white walls, a pillared porch, three stacked roof tiers. Front faces +z. */
const Ubosot: React.FC<{p: V3}> = ({p}) => {
  const wall = m('pret-plastermat', () => new THREE.MeshStandardMaterial({map: plaster(), roughness: 0.9}));
  const W = 8;
  const D = 13;
  return (
    <group position={p}>
      {/* raised base and steps */}
      <mesh material={wall} position={[0, 0.5, 0]} castShadow receiveShadow>
        <boxGeometry args={[W + 1.6, 1, D + 2.4]} />
      </mesh>
      {[0, 1, 2, 3].map((k) => (
        <mesh key={k} material={wall} position={[0, 0.12 + k * 0.25, D / 2 + 2.2 - k * 0.35]} receiveShadow>
          <boxGeometry args={[3.2, 0.25, 0.35]} />
        </mesh>
      ))}
      <mesh material={wall} position={[0, 3.3, 0]} castShadow receiveShadow>
        <boxGeometry args={[W, 4.6, D]} />
      </mesh>
      {/* tall shuttered windows along the sides, gold-framed; a lit doorway at the front */}
      {[-1, 1].map((s) =>
        [-4, -1.4, 1.2, 3.8].map((z) => (
          <group key={`${s}${z}`} position={[s * (W / 2 + 0.01), 3.2, z]}>
            <mesh material={plain('#b8913c', 0.5)}>
              <boxGeometry args={[0.06, 2.1, 1.1]} />
            </mesh>
            <mesh material={plain('#3a1a12', 0.6)} position={[s * 0.02, 0, 0]}>
              <boxGeometry args={[0.06, 1.9, 0.9]} />
            </mesh>
          </group>
        )),
      )}
      <mesh position={[0, 2.6, D / 2 + 0.02]}>
        <planeGeometry args={[1.6, 3]} />
        <meshBasicMaterial color="#ffb060" toneMapped={false} />
      </mesh>
      <mesh material={plain('#b8913c', 0.5)} position={[0, 2.6, D / 2 + 0.01]}>
        <boxGeometry args={[2.0, 3.4, 0.04]} />
      </mesh>
      {/* porch pillars */}
      {[-3.4, -1.2, 1.2, 3.4].map((x) => (
        <group key={x} position={[x, 0, D / 2 + 1.2]}>
          <mesh material={wall} position={[0, 3.3, 0]} castShadow>
            <boxGeometry args={[0.45, 4.6, 0.45]} />
          </mesh>
          <mesh material={plain('#b8913c', 0.5)} position={[0, 5.55, 0]}>
            <boxGeometry args={[0.6, 0.3, 0.6]} />
          </mesh>
        </group>
      ))}
      <RoofTier w={W + 2.6} d={D + 3.4} y={5.6} h={2.6} />
      <group position={[0, 0, 0.6]}>
        <RoofTier w={W + 1.2} d={D * 0.72} y={6.9} h={2.4} />
      </group>
      <RoofTier w={W * 0.75} d={D * 0.45} y={8.3} h={2.2} />
      {/* the doorway's warm light spilling onto the steps */}
      <pointLight position={[0, 2.4, D / 2 + 1.6]} intensity={6} distance={10} decay={1.6} color="#ffa050" />
    </group>
  );
};

/** A bell-shaped chedi with a gold spire. */
const Chedi: React.FC<{p: V3; s?: number}> = ({p, s = 1}) => {
  const wall = m('pret-plastermat', () => new THREE.MeshStandardMaterial({map: plaster(), roughness: 0.9}));
  return (
    <group position={p} scale={s}>
      {[0, 1, 2].map((k) => (
        <mesh key={k} material={wall} position={[0, 0.3 + k * 0.6, 0]} castShadow receiveShadow>
          <boxGeometry args={[4 - k * 0.8, 0.6, 4 - k * 0.8]} />
        </mesh>
      ))}
      <mesh material={wall} position={[0, 3.0, 0]} scale={[1.6, 1.7, 1.6]} castShadow>
        <sphereGeometry args={[1, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
      </mesh>
      {Array.from({length: 9}, (_, k) => (
        <mesh key={k} material={wall} position={[0, 4.3 + k * 0.32, 0]} castShadow>
          <cylinderGeometry args={[0.55 - k * 0.055, 0.6 - k * 0.055, 0.22, 16]} />
        </mesh>
      ))}
      <mesh material={plain('#b8913c', 0.4)} position={[0, 8.4, 0]}>
        <coneGeometry args={[0.12, 2.2, 10]} />
      </mesh>
    </group>
  );
};

/** The temple's outer wall with its gate (front, z = 10): white, low, the gate arch pointed and tiered. */
const OuterWall: React.FC = () => {
  const wall = m('pret-plastermat', () => new THREE.MeshStandardMaterial({map: plaster(), roughness: 0.9}));
  const H = 2.0;
  const segs: [number, number, number, number][] = [
    // x, z, length, rotY
    [-8.75, 10, 12.5, 0],
    [8.75, 10, 12.5, 0],
    [-15, -7, 34, Math.PI / 2],
    [15, -7, 34, Math.PI / 2],
    [0, -24, 30, 0],
  ];
  return (
    <group>
      {segs.map(([x, z, len, r], i) => (
        <group key={i} position={[x, 0, z]} rotation={[0, r, 0]}>
          <mesh material={wall} position={[0, H / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[len, H, 0.4]} />
          </mesh>
          {/* a coping of gold-edged tiles along the top, posts every few metres */}
          <mesh material={plain('#6a2a1a', 0.7)} position={[0, H + 0.08, 0]}>
            <boxGeometry args={[len, 0.16, 0.55]} />
          </mesh>
          {Array.from({length: Math.floor(len / 3)}, (_, k) => (
            <mesh key={k} material={wall} position={[-len / 2 + 1.5 + k * 3, H + 0.35, 0]}>
              <boxGeometry args={[0.45, 0.5, 0.5]} />
            </mesh>
          ))}
        </group>
      ))}
      {/* the gate: two piers, a lintel, a tiered pointed crown */}
      <group position={[0, 0, 10]}>
        {[-1.6, 1.6].map((x) => (
          <mesh key={x} material={wall} position={[x, 2.0, 0]} castShadow>
            <boxGeometry args={[0.8, 4, 0.8]} />
          </mesh>
        ))}
        <mesh material={wall} position={[0, 4.2, 0]} castShadow>
          <boxGeometry args={[4.2, 0.5, 0.9]} />
        </mesh>
        {[0, 1, 2, 3].map((k) => (
          <mesh key={k} material={k % 2 ? plain('#b8913c', 0.5) : wall} position={[0, 4.7 + k * 0.45, 0]} castShadow>
            <boxGeometry args={[3.4 - k * 0.8, 0.45, 0.8]} />
          </mesh>
        ))}
        <mesh material={plain('#b8913c', 0.4)} position={[0, 7.0, 0]}>
          <coneGeometry args={[0.18, 1.2, 8]} />
        </mesh>
        {/* two red lanterns hanging under the lintel */}
        {[-1.1, 1.1].map((x) => (
          <group key={x} position={[x, 3.4, 0.5]}>
            <mesh>
              <sphereGeometry args={[0.24, 16, 12]} />
              <meshStandardMaterial color="#c4281a" emissive="#ff3a1a" emissiveIntensity={1.4} roughness={0.6} />
            </mesh>
            <pointLight intensity={2.2} distance={6} decay={1.6} color="#ff4a28" />
          </group>
        ))}
      </group>
    </group>
  );
};

/** A small offering table: candles, incense sticks, banana-leaf parcels, rice, fruit, a brass bowl. */
const Offerings: React.FC<{p: V3; t: number}> = ({p, t}) => (
  <group position={p}>
    <mesh material={plain('#3a1c14', 0.6)} position={[0, 0.38, 0]} castShadow receiveShadow>
      <boxGeometry args={[1.6, 0.06, 0.8]} />
    </mesh>
    {[[-0.7, -0.32], [0.7, -0.32], [-0.7, 0.32], [0.7, 0.32]].map(([x, z], i) => (
      <mesh key={i} material={plain('#2a140e', 0.6)} position={[x, 0.18, z]}>
        <boxGeometry args={[0.06, 0.36, 0.06]} />
      </mesh>
    ))}
    {/* candles: wax, the flames flickering */}
    {[-0.55, -0.3, 0.3, 0.55].map((x, i) => {
      const fl = 0.85 + 0.15 * Math.sin(t * 13 + i * 2) * Math.sin(t * 7.3 + i);
      return (
        <group key={i} position={[x, 0.41, 0.25]}>
          <mesh material={plain('#e8dcc0', 0.6)} position={[0, 0.09, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.18, 10]} />
          </mesh>
          <mesh position={[0, 0.2, 0]} scale={[1, fl, 1]}>
            <coneGeometry args={[0.014, 0.05, 8]} />
            <meshBasicMaterial color="#ffd080" toneMapped={false} />
          </mesh>
          <pointLight position={[0, 0.24, 0]} intensity={0.35 * fl} distance={2.2} decay={1.8} color="#ffb060" />
        </group>
      );
    })}
    {/* a brass bowl of rice, fruit, banana-leaf parcels of sticky rice (khao tom) */}
    <mesh material={plain('#b8913c', 0.35)} position={[0, 0.45, 0]}>
      <sphereGeometry args={[0.16, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
    </mesh>
    <mesh material={plain('#efe9dc', 0.9)} position={[0, 0.46, 0]} scale={[0.14, 0.07, 0.14]}>
      <sphereGeometry args={[1, 16, 10]} />
    </mesh>
    {[[-0.35, -0.1], [-0.42, 0.08], [0.38, -0.12]].map(([x, z], i) => (
      <mesh key={i} material={plain('#3a5a2a', 0.8)} position={[x, 0.46, z]} rotation={[0, i, 0]} scale={[0.1, 0.05, 0.05]}>
        <sphereGeometry args={[1, 10, 8]} />
      </mesh>
    ))}
    {[[0.32, 0.08, '#d8a020'], [0.45, 0.02, '#c84a1a'], [0.4, 0.15, '#d8a020']].map(([x, z, c], i) => (
      <mesh key={i} material={plain(c as string, 0.6)} position={[x as number, 0.47, z as number]} scale={0.06}>
        <sphereGeometry args={[1, 10, 8]} />
      </mesh>
    ))}
    {/* incense in a pot, smoke rising */}
    <mesh material={plain('#6a5a48', 0.7)} position={[-0.1, 0.47, -0.25]}>
      <cylinderGeometry args={[0.07, 0.06, 0.1, 14]} />
    </mesh>
    {[-0.02, 0, 0.02].map((dx, i) => (
      <group key={i}>
        <mesh material={plain('#8a3a1a', 0.7)} position={[-0.1 + dx, 0.6, -0.25]} rotation={[0, 0, dx * 4]}>
          <cylinderGeometry args={[0.003, 0.003, 0.22, 4]} />
        </mesh>
        <mesh position={[-0.1 + dx * 1.5, 0.71, -0.25]}>
          <sphereGeometry args={[0.006, 6, 4]} />
          <meshBasicMaterial color="#ff5020" toneMapped={false} />
        </mesh>
      </group>
    ))}
    {Array.from({length: 10}, (_, k) => {
      const u = ((t * 0.25 + k / 10) % 1);
      return (
        <sprite key={k} position={[-0.1 + Math.sin(t * 0.9 + k) * 0.05 * u * 3, 0.75 + u * 1.2, -0.25 + Math.cos(t * 0.7 + k) * 0.03]} scale={[0.1 + u * 0.4, 0.1 + u * 0.4, 1]}>
          <spriteMaterial map={fogPuffTexture()} color="#9a9090" transparent opacity={0.35 * (1 - u)} depthWrite={false} />
        </sprite>
      );
    })}
  </group>
);

/** The bodhi tree in the courtyard: a broad crown, cloth tied round its trunk. */
const Bodhi: React.FC<{p: V3}> = ({p}) => (
  <group position={p}>
    <Tree p={[0, 0, 0]} h={9} seed={77} />
    {[0.8, 1.1].map((y, i) => (
      <mesh key={i} material={plain(i ? '#c4281a' : '#d8a020', 0.8)} position={[0, y, 0]}>
        <cylinderGeometry args={[0.42, 0.42, 0.12, 16, 1, true]} />
      </mesh>
    ))}
  </group>
);

const Temple: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const ground = m('pret-yard', () => new THREE.MeshStandardMaterial({map: leafLitter(), roughness: 0.9, color: '#8a8070'}));
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={ground} receiveShadow>
        <planeGeometry args={[240, 240]} />
      </mesh>
      {/* a paved path from the gate to the hall */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 2]} material={plain('#5a564e', 0.7)} receiveShadow>
        <planeGeometry args={[2.4, 16]} />
      </mesh>
      <Ubosot p={[0, 0, -12]} />
      <Chedi p={[-9.5, 0, -17]} s={1.1} />
      <Chedi p={[10, 0, -19]} s={0.8} />
      <Bodhi p={[9, 0, -2]} />
      <OuterWall />
      {/* sema stones round the hall */}
      {[[-5.5, -4], [5.5, -4], [-5.5, -20], [5.5, -20]].map(([x, z], i) => (
        <mesh key={i} material={plain('#cfc8bc', 0.8)} position={[x, 0.45, z]} scale={[0.3, 0.6, 0.1]}>
          <sphereGeometry args={[1, 12, 10]} />
        </mesh>
      ))}
      {/* candle lanterns along the path */}
      {[-1, 1].map((s) =>
        [8, 5, 2].map((z) => (
          <group key={`${s}${z}`} position={[s * 1.6, 0, z]}>
            <mesh material={plain('#cfc8bc', 0.8)} position={[0, 0.45, 0]}>
              <boxGeometry args={[0.22, 0.9, 0.22]} />
            </mesh>
            <mesh position={[0, 0.98, 0]}>
              <boxGeometry args={[0.18, 0.16, 0.18]} />
              <meshStandardMaterial color="#ffb060" emissive="#ff9040" emissiveIntensity={1.5} />
            </mesh>
            <pointLight position={[0, 1.1, 0]} intensity={0.9} distance={4} decay={1.8} color="#ff9a50" />
          </group>
        )),
      )}
      <Offerings p={[0, 0, -3.4]} t={t} />
      {/* outside: trees round the temple, the road beyond the gate, mist */}
      {TREES.slice(0, 50).map((tr, i) => {
        const x = tr.p[0] * 1.2;
        const z = tr.p[2] * 1.2 - 10;
        if (Math.abs(x) < 20 && z > -30 && z < 16) return null;
        if (Math.abs(x) < 6 && z > 16) return null;
        return <Tree key={i} p={[x, 0, z]} h={tr.h} seed={i * 2.3} />;
      })}
      <Mist t={t} color="#4a4048" opacity={0.3} area={[-30, 30, 18, 60]} y={[0.6, 7]} count={45} />
      <Mist t={t} color="#4a4048" opacity={0.25} area={[-40, -16, -40, 40]} y={[0.6, 5]} count={20} />
      <Mist t={t} color="#4a4048" opacity={0.25} area={[16, 40, -40, 40]} y={[0.6, 5]} count={20} />
      {/* the villagers making merit, kneeling before the hall with their offerings */}
      {(shot === 'merit' || shot === 'offerings' || shot === 'watching') && (
        <group>
          {[
            [-1.6, -1.6, 'granny', 0.2],
            [-0.5, -1.4, 'woman', 0],
            [0.7, -1.5, 'man', -0.1],
            [1.8, -1.7, 'elder', -0.2],
            [-1.1, -0.2, 'woman', 0.1],
            [0.2, -0.1, 'man', 0],
            [1.3, -0.3, 'woman', -0.1],
          ].map(([x, z, o, r], i) => (
            <Human key={i} outfit={o as 'woman'} face={o === 'elder' || o === 'granny' ? 'elder' : 'neutral'} position={[x as number, 0, z as number]} rotationY={Math.PI + (r as number)} hipY={0.14} thigh={-1.45} knee={2.7} spread={0.3} armL={-0.95} armR={-0.95} outL={-0.25} outR={-0.25} elbowL={-1.5} elbowR={-1.5} headPitch={0.35} breathe={t + i} />
          ))}
        </group>
      )}
    </group>
  );
};

// ============================================================== the gates of hell
const HellGate: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const ground = m('pret-crackedmat', () => new THREE.MeshStandardMaterial({map: crackedEarth(), roughness: 0.95, emissive: new THREE.Color('#ff2a10'), emissiveMap: crackedEarth(), emissiveIntensity: 0.25}));
  const stone = plain('#2a2422', 0.9);
  const open = shot === 'hellgate' ? easeInOut(clamp((t - cue.gates - 0.1) / 1.8)) : 1;
  const glow = 0.25 + 0.75 * open;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={ground} receiveShadow>
        <planeGeometry args={[240, 240]} />
      </mesh>
      {/* the gateway: two great pillars carved in bands, a heavy lintel crowned with flames of stone */}
      <group position={[0, 0, 0]}>
        {[-5, 5].map((x) => (
          <group key={x} position={[x, 0, 0]}>
            <mesh material={stone} position={[0, 7, 0]} castShadow>
              <boxGeometry args={[2.2, 14, 2.2]} />
            </mesh>
            {[2, 5, 8, 11].map((y) => (
              <mesh key={y} material={plain('#3a302c', 0.8)} position={[0, y, 0]}>
                <boxGeometry args={[2.5, 0.5, 2.5]} />
              </mesh>
            ))}
            {/* a demon face carved at the top of each pillar */}
            <mesh material={plain('#4a3a34', 0.8)} position={[0, 12.5, 1.15]} scale={[0.8, 0.9, 0.3]}>
              <sphereGeometry args={[1, 16, 12]} />
            </mesh>
            {[-0.3, 0.3].map((ex) => (
              <mesh key={ex} position={[ex, 12.7, 1.42]}>
                <sphereGeometry args={[0.1, 8, 6]} />
                <meshBasicMaterial color="#ff3a14" toneMapped={false} />
              </mesh>
            ))}
          </group>
        ))}
        <mesh material={stone} position={[0, 14.8, 0]} castShadow>
          <boxGeometry args={[14, 1.6, 2.6]} />
        </mesh>
        {Array.from({length: 7}, (_, k) => (
          <mesh key={k} material={plain('#3a302c', 0.8)} position={[-6 + k * 2, 16.2 + (k % 2) * 0.5, 0]}>
            <coneGeometry args={[0.6, 2 + (k % 2), 5]} />
          </mesh>
        ))}
        {/* the doors swing open towards us */}
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 3.9, 0, 0.8]} rotation={[0, -s * open * 1.35, 0]}>
            <mesh material={plain('#1a1412', 0.7)} position={[-s * 1.95, 6.8, 0]} castShadow>
              <boxGeometry args={[3.9, 13.6, 0.35]} />
            </mesh>
            {[3, 6.8, 10.6].map((y) => (
              <mesh key={y} material={plain('#4a2a1a', 0.5)} position={[-s * 1.95, y, 0.2]}>
                <boxGeometry args={[3.7, 0.25, 0.1]} />
              </mesh>
            ))}
            {Array.from({length: 12}, (_, k) => (
              <mesh key={k} material={plain('#5a3a20', 0.4)} position={[-s * (0.5 + (k % 4) * 0.95), 2 + Math.floor(k / 4) * 3.8, 0.24]}>
                <sphereGeometry args={[0.1, 8, 6]} />
              </mesh>
            ))}
          </group>
        ))}
        {/* the red glow beyond the doors */}
        <mesh position={[0, 6.8, -1.2]}>
          <planeGeometry args={[8, 13.6]} />
          <meshBasicMaterial color={new THREE.Color().setRGB(1.6 * glow, 0.22 * glow, 0.08 * glow)} toneMapped={false} />
        </mesh>
        <pointLight position={[0, 5, 2]} intensity={60 * glow} distance={40} decay={1.4} color="#ff2a10" />
        <pointLight position={[0, 1, 8]} intensity={12 * glow} distance={20} decay={1.5} color="#ff4020" />
      </group>
      {/* red mist rolling out of the gate */}
      <Mist t={t} color="#8a1a14" opacity={0.35 * glow} area={[-14, 14, -10, 30]} y={[0.4, 4]} count={45} />
      <Mist t={t} color="#3a1a1a" opacity={0.3} area={[-40, 40, -60, -8]} y={[1, 10]} count={30} />
      {/* the dead trees of the plain */}
      {Array.from({length: 14}, (_, i) => {
        const x = (hash(i * 3.1) - 0.5) * 70;
        const z = -10 - hash(i * 2.7) * 50;
        if (Math.abs(x) < 9) return null;
        return (
          <group key={i} position={[x, 0, z]} rotation={[0, hash(i) * 6, 0]}>
            <mesh geometry={cyl} material={plain('#1a1412', 0.9)} position={[0, 3, 0]} scale={[0.18, 6, 0.18]} />
            {[0, 1, 2].map((k) => (
              <mesh key={k} geometry={cyl} material={plain('#1a1412', 0.9)} position={[Math.cos(k * 2.1) * 0.8, 5 + k * 0.6, Math.sin(k * 2.1) * 0.8]} rotation={[Math.sin(k * 2.1) * 0.9, 0, -Math.cos(k * 2.1) * 0.9]} scale={[0.05, 2.2, 0.05]} />
            ))}
          </group>
        );
      })}
      {/* in the procession: the Pret walking out through the mist */}
      {shot === 'procession' &&
        PROCESSION.map((q, i) => (
          <Pret key={i} position={[q.pos[0], 0, q.pos[2] + (t - shotOf('procession').start) * 1.0]} rotationY={q.yaw} scale={q.s} pose={{t: t + q.phase, walk: (t + q.phase) * 2.4, stride: 0.26, neckBend: 0.5, headPitch: 0.5, eyes: 1}} />
        ))}
      {shot === 'hellgate' && open > 0.5 && <Pret position={[0.5, 0, -4 + (t - cue.gates) * 0.8]} rotationY={0} scale={0.75} pose={{t, walk: t * 2.4, stride: 0.24, neckBend: 0.55, headPitch: 0.5, eyes: 1}} />}
    </group>
  );
};

// ============================================================== the sins (a stilt-house room by an oil lamp)
const SinsRoom: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const wood = m('pret-planks', () => new THREE.MeshStandardMaterial({map: planksTexture(), roughness: 0.9, color: '#8a6a50'}));
  const fl = 0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 6.7);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={wood} receiveShadow>
        <planeGeometry args={[8, 8]} />
      </mesh>
      <mesh material={wood} position={[0, 1.5, -2.2]} receiveShadow>
        <boxGeometry args={[8, 3, 0.1]} />
      </mesh>
      <mesh material={wood} position={[-2.8, 1.5, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <boxGeometry args={[8, 3, 0.1]} />
      </mesh>
      {/* the oil lamp on the floor: its flame throws their shadows big on the wall */}
      <group position={[0.9, 0, 0.9]}>
        <mesh material={plain('#6a4a2a', 0.5)} position={[0, 0.05, 0]}>
          <cylinderGeometry args={[0.07, 0.09, 0.1, 14]} />
        </mesh>
        <mesh position={[0, 0.14, 0]} scale={[1, fl, 1]}>
          <coneGeometry args={[0.02, 0.07, 8]} />
          <meshBasicMaterial color="#ffc070" toneMapped={false} />
        </mesh>
      </group>
      <Spot position={[1.3, 0.3, 1.4]} target={[-0.6, 1.1, -2.1]} angle={1.0} penumbra={0.6} intensity={16 * fl} distance={8} decay={1.3} color="#ff8a4a" shadow />
      <pointLight position={[0.9, 0.4, 0.9]} intensity={1.2 * fl} distance={4} decay={1.6} color="#ff7a3a" />
      <hemisphereLight args={['#5a2a20', '#0a0606', 0.9]} />
      {shot === 'greedy' && (
        <group>
          {/* a man hunched over his hoard: coins heaped high, sacks of rice, a locked chest */}
          <Human outfit="man" face="smile" position={[0, 0, -0.9]} rotationY={0} hipY={0.14} thigh={-1.45} knee={2.7} spread={0.5} hunch={0.45} armL={-1.0} armR={-1.0} outL={-0.1} outR={-0.1} elbowL={-0.6} elbowR={-0.6} curl={0.8} headPitch={0.5} breathe={t} />
          {Array.from({length: 46}, (_, k) => {
            const a = k * 2.39;
            const r = 0.03 + Math.sqrt(k) * 0.03;
            return (
              <mesh key={k} material={plain('#d8a838', 0.3)} position={[Math.cos(a) * r, 0.02 + Math.max(0, 0.22 - r) * 0.9 + (k % 3) * 0.004, -0.15 + Math.sin(a) * r]} rotation={[hash(k) * 0.8, a, hash(k * 2) * 0.6]}>
                <cylinderGeometry args={[0.025, 0.025, 0.006, 14]} />
              </mesh>
            );
          })}
          
        </group>
      )}
      {shot === 'cruel' && (
        <group>
          {/* a man kicks a beggar's bowl away; the rice spills across the boards */}
          <Human outfit="man" face="neutral" position={[0.55, 0, -0.6]} rotationY={-Math.PI / 2 - 0.2} armR={-1.9} elbowR={-1.2} outR={0.2} armL={0.2} breathe={t} />
          <Human outfit="robe" face="neutral" position={[-0.7, 0, -0.5]} rotationY={Math.PI / 2 - 0.2} hipY={0.14} thigh={-1.45} knee={2.7} spread={0.3} armL={-0.7} armR={-0.7} elbowL={-0.8} elbowR={-0.8} headPitch={0.5} breathe={t} />
          <mesh material={plain('#4a3a2a', 0.5)} position={[-0.1, 0.06, 0.1]} rotation={[1.2, 0.3, 0]}>
            <sphereGeometry args={[0.13, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
          </mesh>
          {Array.from({length: 40}, (_, k) => (
            <mesh key={k} material={plain('#efe9dc', 0.9)} position={[-0.1 + hash(k) * 0.7, 0.008, 0.1 + (hash(k * 3) - 0.5) * 0.5]} scale={[0.012, 0.006, 0.006]}>
              <sphereGeometry args={[1, 6, 4]} />
            </mesh>
          ))}
        </group>
      )}
      {shot === 'parents' && (
        <group>
          {/* his old mother on the floor, shielding her face; his hand raised over her */}
          <Human outfit="granny" face="elderFear" position={[-0.4, 0, -0.9]} rotationY={0.5} hipY={0.14} thigh={-1.45} knee={2.7} spread={0.4} armL={-2.2} elbowL={-1.6} armR={-1.0} elbowR={-0.8} headPitch={-0.2} headYaw={0.25} breathe={t * 2} />
          <Human outfit="man" face="neutral" position={[0.7, 0, -0.1]} rotationY={-2.1} armR={-2.9} elbowR={-0.5} outR={0.15} armL={0.15} breathe={t} />
        </group>
      )}
    </group>
  );
};

// ============================================================== the whole scene
export const PretScene: React.FC<{t: number; shot: ShotId; set: SetName}> = ({t, shot, set}) => {
  const pl = pretAt(t, shot);
  if (set === 'black') return <Atmos color="#000000" density={0} />;
  if (set === 'sins') {
    return (
      <group>
        <Atmos color="#0a0403" density={0.02} />
        <SinsRoom t={t} shot={shot} />
      </group>
    );
  }
  if (set === 'hell') {
    return (
      <group>
        <Atmos color="#1a0806" density={0.024} />
        <SkyDome top="#050202" horizon="#3a0c08" stars={0} />
        <HellGate t={t} shot={shot} />
        <hemisphereLight args={['#4a1a14', '#0a0404', 0.8]} />
      </group>
    );
  }
  const temple = set === 'temple';
  // in the forest the moon sits right behind where its head rises over the trees (seen from the opening shots)
  const moonP: V3 = temple ? [-14, 40, -60] : [-9.7, 34.4, -89];
  const backlit = shot === 'shadow' || shot === 'approach' || shot === 'title' || shot === 'night' || shot === 'gate' || shot === 'watching' || shot === 'temple';
  return (
    <group>
      <Atmos color={temple ? '#2c2628' : '#383842'} density={temple ? 0.018 : 0.022} />
      <SkyDome top="#06060a" horizon={temple ? '#3a2a2c' : '#34323c'} stars={0} />
      {shot !== 'reveal' && <Moon p={moonP} s={shot === 'moon' ? 16 : shot === 'shadow' ? 22 : 11} red={shot === 'moon' ? 0.75 : 0.35} />}
      {(shot === 'moon' || shot === 'night') && <Clouds t={t} center={moonP} spread={36} />}
      {set === 'forest' && <Forest t={t} shot={shot} />}
      {temple && <Temple t={t} shot={shot} />}
      {/* cold moonlight from behind (rims it against the mist), a dim red-grey fill */}
      <directionalLight
        position={[moonP[0] * 0.5, moonP[1] * 0.5, moonP[2] * 0.5]}
        intensity={backlit ? 3.2 : 2.6}
        color="#a8b0c8"
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-30}
        shadow-camera-right={30}
        shadow-camera-top={30}
        shadow-camera-bottom={-30}
        shadow-camera-far={120}
      />
      <hemisphereLight args={['#6a6876', '#1c1412', temple ? 1.5 : 1.7]} />
      {/* a faint dark-red glow low in the mist (the owner's colours: black, dark red, grey) */}
      <pointLight position={[0, 3, -40]} intensity={30} distance={60} decay={1.2} color="#7a1a14" />
      {/* a cold key on its face in the close shots (so the sunken eyes read) */}
      {pl && ['tinymouth', 'face', 'needle', 'torment', 'futile', 'ribs', 'neck'].includes(shot) && (
        <Spot position={[pl.pos[0] + 4, 19, pl.pos[2] + 7]} target={[pl.pos[0], 12, pl.pos[2]]} angle={0.45} penumbra={0.7} intensity={120} distance={34} decay={1.2} color="#d8d0d4" />
      )}
      {pl && shot === 'lunge' && <Spot position={[1.2, 2.0, -2.5]} target={[0, 6, -9]} angle={0.5} penumbra={0.8} intensity={60} distance={18} decay={1.3} color="#c8b8b8" />}
      {/* a dim cold fill in front of its face for the close shots, so the sockets and the mouth read */}
      {pl && ['tinymouth', 'face', 'needle', 'torment', 'futile', 'lunge'].includes(shot) && (() => {
        const h = headWorld(pl);
        return <pointLight position={[h[0] + Math.sin(pl.yaw) * 2.6 + 0.6, h[1] - 1.3, h[2] + Math.cos(pl.yaw) * 2.6]} intensity={16} distance={8} decay={1.4} color="#a8b0c0" />;
      })()}
      {pl && (shot === 'legs' || shot === 'hunger') && <Spot position={[-8, 6, 4]} target={[0, 2.5, -8]} angle={0.7} penumbra={0.8} intensity={40} distance={30} decay={1.2} color="#9aa4c0" />}
      {pl && shot === 'reveal' && <Spot position={[3, 1, -11]} target={[0, 10, -20]} angle={0.5} penumbra={0.9} intensity={45} distance={30} decay={1.2} color="#8a4038" />}
      {pl && <Pret position={pl.pos} rotationY={pl.yaw} pose={pl.pose} />}
    </group>
  );
};

export const _keep = {lerp};
