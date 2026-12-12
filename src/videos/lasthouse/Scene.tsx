import {useFrame, useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {Character} from '../../three/Character';
import {Box, Spot, std} from '../../three/Common';
import {FaceKind, boardsTexture, canvasTexture} from '../../three/textures';
import {clamp, easeInOut, hash, lerp} from '../../lib/timeline';
import {Atmos, DoorLeaf, HandPhone, Painting, WallX, WallZ, noisy} from '../neverleft/Scene';
import {
  AT_MIRROR, AT_WINDOW, BEDDOOR, DOUBLE_IN, DOUBLE_OUT, FRONT, H, LAMP, MIRROR, PRINTS, PRINTS_INSIDE, SELFIE_CAM, ShotId, V3, WIN, add,
  bedDoorOpen, cue, curtainAt, printTime, printsShown, reflectionAt, shotOf,
} from './cues';

const mats = new Map<string, THREE.Material>();
const m = (key: string, make: () => THREE.Material) => {
  if (!mats.has(key)) mats.set(key, make());
  return mats.get(key)!;
};
const basic = (key: string, color: string, extra: THREE.MeshBasicMaterialParameters = {}) => m(`lh-b-${key}`, () => new THREE.MeshBasicMaterial({color, toneMapped: false, ...extra}));

// ============================================================== layers: the mirror sees layer 1, the main camera layer 2
/** Puts everything inside on one render layer (re-applied every render, as children change). */
const OnLayer: React.FC<{layer: number; children: React.ReactNode}> = ({layer, children}) => {
  const ref = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    ref.current?.traverse((o) => o.layers.set(layer));
  });
  return <group ref={ref}>{children}</group>;
};
const MainLayers: React.FC = () => {
  const camera = useThree((s) => s.camera);
  useFrame(() => {
    camera.layers.set(0);
    camera.layers.enable(2);
  }, -1);
  useLayoutEffect(() => {
    camera.layers.set(0);
    camera.layers.enable(2);
  });
  return null;
};

// ============================================================== textures
const sidingTex = () =>
  canvasTexture(
    'lh-siding',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#8e969c';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) {
        const g = ctx.createLinearGradient(0, y, 0, y + 16);
        g.addColorStop(0, 'rgba(255,255,255,0.08)');
        g.addColorStop(0.85, 'rgba(0,0,0,0.05)');
        g.addColorStop(1, 'rgba(0,0,0,0.35)');
        ctx.fillStyle = g;
        ctx.fillRect(0, y, w, 16);
      }
      noisy(ctx, w, h, 1500, 0.08, 4);
      // grime running down from the eaves
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = `rgba(30,32,30,${0.04 + hash(i) * 0.06})`;
        ctx.fillRect(hash(i * 3.3) * w, 0, 2 + hash(i * 1.1) * 4, h * (0.3 + hash(i * 2.7) * 0.6));
      }
    },
    {repeat: [4, 1.3]},
  );
const grassTex = () =>
  canvasTexture(
    'lh-grass',
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#26301f';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) {
        const v = 30 + Math.floor(hash(i * 1.7) * 40);
        ctx.fillStyle = `rgba(${v - 6},${v + 6},${v - 12},0.5)`;
        ctx.fillRect(hash(i * 2.3) * w, hash(i * 3.1) * h, 1.5, 3 + hash(i) * 5);
      }
      // bare, muddy patches
      for (let i = 0; i < 14; i++) {
        const g = ctx.createRadialGradient(hash(i * 5.1) * w, hash(i * 7.3) * h, 4, hash(i * 5.1) * w, hash(i * 7.3) * h, 30 + hash(i) * 60);
        g.addColorStop(0, 'rgba(48,36,24,0.9)');
        g.addColorStop(1, 'rgba(48,36,24,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
    },
    {repeat: [6, 6]},
  );
const concreteTex = () =>
  canvasTexture(
    'lh-concrete',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#5c5e5c';
      ctx.fillRect(0, 0, w, h);
      noisy(ctx, w, h, 3000, 0.12, 9);
      ctx.strokeStyle = 'rgba(20,20,20,0.55)';
      ctx.lineWidth = 3;
      for (let y = 0; y <= h; y += 128) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    },
    {repeat: [1, 8]},
  );
const asphaltTex = () =>
  canvasTexture(
    'lh-asphalt',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#1e2022';
      ctx.fillRect(0, 0, w, h);
      noisy(ctx, w, h, 5000, 0.18, 2);
    },
    {repeat: [20, 3]},
  );
/** A bare, muddy footprint (toes up): the sole, the heel, five toes, a smear. */
const footTex = () =>
  canvasTexture('lh-foot', 128, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const mud = (a: number) => `rgba(52,36,22,${a})`;
    ctx.fillStyle = mud(0.85);
    ctx.beginPath();
    ctx.ellipse(64, 182, 30, 52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(70, 104, 36, 46, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mud(0.75);
    ctx.fillRect(56, 120, 34, 50);
    [[44, 46, 13], [64, 38, 10], [80, 40, 9], [93, 48, 8], [102, 60, 7]].forEach(([x, y, r]) => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = `rgba(0,0,0,${hash(i * 1.3) * 0.5})`;
      ctx.fillRect(hash(i * 2.1) * w, hash(i * 3.9) * h, 3, 3);
    }
    ctx.globalCompositeOperation = 'source-over';
  });
/** The street lamp's glow through the curtains, and the shape of someone standing in it. */
const silhouetteTex = () =>
  canvasTexture('lh-silhouette', 512, 512, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w * 0.3, h * 0.25, 20, w * 0.4, h * 0.45, w * 0.8);
    g.addColorStop(0, 'rgba(255,190,120,1)');
    g.addColorStop(1, 'rgba(120,80,60,1)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.filter = 'blur(10px)';
    ctx.fillStyle = 'rgba(14,10,10,0.92)';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.36, 52, 60, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 120, h);
    ctx.quadraticCurveTo(w * 0.5 - 120, h * 0.5, w * 0.5, h * 0.48);
    ctx.quadraticCurveTo(w * 0.5 + 120, h * 0.5, w * 0.5 + 120, h);
    ctx.fill();
    ctx.filter = 'none';
  });
const clockTex = (text: string) =>
  canvasTexture(`lh-clock-${text}`, 256, 112, (ctx, w, h) => {
    ctx.fillStyle = '#060404';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ff2a1a';
    ctx.shadowColor = '#ff2a1a';
    ctx.shadowBlur = 14;
    ctx.font = '700 84px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 4);
  });
/** A family photo on the dresser: him and his brother, grinning. */
const brothersTex = () =>
  canvasTexture('lh-brothers', 160, 128, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#8ab4d8');
    g.addColorStop(1, '#5a7a4a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    [[56, 60, '#2a1d14'], [104, 56, '#3a2a1a']].forEach(([x, y, hair]) => {
      ctx.fillStyle = '#ebe2d6';
      ctx.beginPath();
      ctx.arc(x as number, y as number, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hair as string;
      ctx.beginPath();
      ctx.arc(x as number, (y as number) - 4, 18, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#111';
      ctx.fillRect((x as number) - 7, y as number, 3, 3);
      ctx.fillRect((x as number) + 4, y as number, 3, 3);
      ctx.fillStyle = (x as number) < 80 ? '#8d9096' : '#4a5a3a';
      ctx.fillRect((x as number) - 20, (y as number) + 20, 40, 60);
    });
  });

// ============================================================== rain
const Rain: React.FC<{t: number; center: V3; size: V3; n: number}> = ({t, center, size, n}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new THREE.BoxGeometry(0.0025, 0.26, 0.0025), []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({color: '#9cb0cc', transparent: true, opacity: 0.2, depthWrite: false}), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const camera = useThree((st) => st.camera);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const cp = camera.position;
    for (let i = 0; i < n; i++) {
      const x = center[0] + (hash(i * 1.31) - 0.5) * size[0];
      const z = center[2] + (hash(i * 2.17) - 0.5) * size[2];
      const y = center[1] + (((hash(i * 3.71) * size[1] - t * 9) % size[1]) + size[1]) % size[1];
      dummy.position.set(x, y, z);
      dummy.rotation.set(0.08, 0, 0.04);
      // never right in front of the lens: a drop there is a giant one-frame streak
      const near = Math.hypot(x - cp.x, y - cp.y, z - cp.z) < 1.6;
      dummy.scale.setScalar(near ? 0 : 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geo, mat, n]} frustumCulled={false} />;
};

// ============================================================== trees
const TREES: {x: number; z: number; s: number}[] = (() => {
  const out: {x: number; z: number; s: number}[] = [];
  let i = 0;
  while (out.length < 110 && i < 2000) {
    i++;
    const x = -46 + hash(i * 1.37) * 92;
    const z = -40 + hash(i * 2.91) * 80;
    const s = 0.8 + hash(i * 4.1) * 0.6;
    const inWoods = x < -8.5 || z < -11 || z > 19;
    const clearStreet = !(z > 7 && z < 18.5 && x > -12);
    const clearHouses = !(x > -8 && x < 40 && z > -11 && z < 7.5);
    if (inWoods && clearStreet && clearHouses) out.push({x, z, s});
  }
  return out;
})();
const Pine: React.FC<{x: number; z: number; s: number}> = ({x, z, s}) => (
  <group position={[x, 0, z]} scale={s}>
    <mesh material={std('#1e1814', 0.9)} position={[0, 1.2, 0]}>
      <cylinderGeometry args={[0.14, 0.22, 2.4, 8]} />
    </mesh>
    {[[2.2, 2.4, 2.6], [3.6, 1.9, 2.2], [4.9, 1.35, 1.9], [6.0, 0.8, 1.5]].map(([y, r, hh]) => (
      <mesh key={y} material={std('#121a15', 0.95)} position={[0, y, 0]}>
        <coneGeometry args={[r, hh, 9]} />
      </mesh>
    ))}
  </group>
);

// ============================================================== the house, the yard, the street
const NeighbourHouse: React.FC<{x: number; lit?: boolean}> = ({x, lit}) => (
  <group position={[x, 0, -1]}>
    <Box size={[9, 2.8, 8]} position={[0, 1.4, -4]} material={std('#6a6e6c', 0.9)} />
    <mesh position={[0, 3.9, -4]} rotation={[0, Math.PI / 4, 0]} material={std('#1e1e22', 0.9)}>
      <coneGeometry args={[7, 2.2, 4]} />
    </mesh>
    {[-2.5, 2.5].map((wx) => (
      <mesh key={wx} position={[wx, 1.5, 0.01]}>
        <planeGeometry args={[1.2, 1.1]} />
        <meshBasicMaterial color={lit && wx > 0 ? '#5a4a30' : '#0e1014'} toneMapped={false} />
      </mesh>
    ))}
  </group>
);

const Exterior: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const siding = m('lh-sidingmat', () => new THREE.MeshStandardMaterial({map: sidingTex(), roughness: 0.85}));
  const trim = std('#c8cac6', 0.6);
  const roof = std('#24262a', 0.85);
  return (
    <group>
      {/* the yard, the path to the door, the sidewalk and the street */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 0]} receiveShadow>
        <planeGeometry args={[120, 120]} />
        <meshStandardMaterial map={grassTex()} roughness={0.95} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[FRONT.x, 0.004, 4.6]} receiveShadow>
        <planeGeometry args={[1.1, 9.0]} />
        <meshStandardMaterial map={concreteTex()} roughness={0.7} color="#8a8a86" />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[14, 0.006, 9.15]} receiveShadow>
        <planeGeometry args={[60, 1.3]} />
        <meshStandardMaterial map={concreteTex()} roughness={0.7} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[16, 0.002, 12.6]} receiveShadow>
        <planeGeometry args={[60, 5.6]} />
        <meshStandardMaterial map={asphaltTex()} roughness={0.4} />
      </mesh>
      {/* puddles in the low spots */}
      {[[-2.6, 6.5, 1.0, 0.6], [-5.2, 3.0, 0.8, 0.5], [3.0, 12.4, 1.6, 0.7], [-7.5, 12.9, 1.2, 0.6], [9, 11.8, 1.4, 0.5]].map(([x, z, sx, sz], i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.008, z]} scale={[sx, sz, 1]} material={std('#0c1016', 0.06)}>
          <circleGeometry args={[1, 28]} />
        </mesh>
      ))}
      {/* the dead end: the road stops at the trees */}
      <Box size={[0.1, 0.9, 6]} position={[-12, 0.45, 12.6]} material={std('#c8c4b8', 0.6)} />
      {[11, 12.6, 14.2].map((z) => (
        <Box key={z} size={[0.12, 0.3, 1.1]} position={[-11.95, 0.75, z]} material={std('#b83020', 0.6)} cast={false} />
      ))}
      <group position={[-9.5, 0, 9.3]}>
        <mesh material={std('#8a8a8c', 0.4, 0.4)} position={[0, 1.2, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 2.4, 8]} />
        </mesh>
        <Box size={[0.75, 0.75, 0.02]} position={[0, 2.25, 0.03]} rotation={[0, 0, Math.PI / 4]} material={std('#d8b828', 0.5)} />
      </group>
      {/* the low fence, the gate, the mailbox */}
      {Array.from({length: 26}, (_, k) => -10 + k * 0.5)
        .filter((x) => Math.abs(x - FRONT.x) > 0.6)
        .map((x) => (
          <Box key={x} size={[0.07, 0.9, 0.04]} position={[x, 0.45, 8.5]} material={std('#b8b6b0', 0.7)} />
        ))}
      <Box size={[9.2, 0.06, 0.04]} position={[-5.4, 0.7, 8.5]} material={std('#b8b6b0', 0.7)} cast={false} />
      <Box size={[3.4, 0.06, 0.04]} position={[1.6, 0.7, 8.5]} material={std('#b8b6b0', 0.7)} cast={false} />
      <group position={[1.4, 0, 8.9]}>
        <Box size={[0.08, 1.1, 0.08]} position={[0, 0.55, 0]} material={std('#3a2a1e', 0.8)} />
        <mesh material={std('#2a2c30', 0.5, 0.3)} position={[0, 1.2, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.12, 0.12, 0.45, 16, 1, false, 0, Math.PI]} />
        </mesh>
        <Box size={[0.24, 0.12, 0.45]} position={[0, 1.14, 0]} material={std('#2a2c30', 0.5, 0.3)} />
      </group>
      {/* the street lamp, a sodium glow */}
      <group position={LAMP}>
        <mesh material={std('#3a3c40', 0.5, 0.4)} position={[0, 2.3, 0]}>
          <cylinderGeometry args={[0.06, 0.09, 4.6, 10]} />
        </mesh>
        <mesh material={std('#3a3c40', 0.5, 0.4)} position={[0.3, 4.55, -0.15]} rotation={[0.35, 0, 0]}>
          <boxGeometry args={[0.08, 0.06, 0.8]} />
        </mesh>
        <mesh position={[0.3, 4.48, -0.48]} material={basic('lamp', '#ffc070')}>
          <boxGeometry args={[0.24, 0.05, 0.36]} />
        </mesh>
      </group>
      <NeighbourHouse x={18} />
      <NeighbourHouse x={32} lit />
      {TREES.map((tr, i) => (
        <Pine key={i} {...tr} />
      ))}

      {/* ------------------------------------------------ the house: siding, trim, the roof, the porch */}
      <WallZ z={0.075} x0={-6.1} x1={6.1} mat={siding} h={H + 0.1}
        holes={[{a: WIN.x - WIN.w / 2, b: WIN.x + WIN.w / 2, y0: WIN.y0, y1: WIN.y1}, {a: FRONT.x - FRONT.w / 2 - 0.02, b: FRONT.x + FRONT.w / 2 + 0.02, y0: 0, y1: 2.14}, {a: 1.8, b: 3.2, y0: 0.9, y1: 2.2}, {a: 4.0, b: 5.4, y0: 0.9, y1: 2.2}]} />
      <WallX x={-6.1} z0={-8.1} z1={0.15} mat={siding} h={H + 0.1} />
      <WallX x={6.1} z0={-8.1} z1={0.15} mat={siding} h={H + 0.1} />
      <WallZ z={-8.1} x0={-6.1} x1={6.1} mat={siding} h={H + 0.1} />
      <mesh position={[0, H + 0.95, -2.1]} rotation={[-0.55, 0, 0]} material={roof}>
        <boxGeometry args={[12.8, 0.1, 5.0]} />
      </mesh>
      <mesh position={[0, H + 0.95, -6.0]} rotation={[0.55, 0, 0]} material={roof}>
        <boxGeometry args={[12.8, 0.1, 5.0]} />
      </mesh>
      {[-6.1, 6.1].map((x) => (
        <mesh key={x} position={[x, H + 0.1, -4.05]} rotation={[0, x < 0 ? -Math.PI / 2 : Math.PI / 2, 0]} material={siding}>
          <shapeGeometry args={[new THREE.Shape([new THREE.Vector2(-4.15, 0), new THREE.Vector2(4.15, 0), new THREE.Vector2(0, 2.0)])]} />
        </mesh>
      ))}
      <Box size={[12.4, 0.12, 0.2]} position={[0, H + 0.1, 0.2]} material={trim} />
      {/* window trims, shutters */}
      {[WIN.x, 2.5, 4.7].map((x) => (
        <group key={x}>
          <Box size={[1.6, 0.1, 0.12]} position={[x, WIN.y1 + 0.05, 0.15]} material={trim} />
          <Box size={[1.6, 0.08, 0.2]} position={[x, WIN.y0 - 0.04, 0.17]} material={trim} />
          {[-1, 1].map((sx) => (
            <Box key={sx} size={[0.42, 1.36, 0.04]} position={[x + sx * 0.95, (WIN.y0 + WIN.y1) / 2, 0.14]} material={std('#2a3238', 0.7)} />
          ))}
        </group>
      ))}
      {/* the living room windows: curtains drawn, dark */}
      {[2.5, 4.7].map((x) => (
        <mesh key={x} position={[x, (WIN.y0 + WIN.y1) / 2, -0.12]} material={std('#2e2824', 0.95)}>
          <planeGeometry args={[1.4, 1.3]} />
        </mesh>
      ))}
      {/* the porch: a little roof on posts, two steps, the light */}
      <group position={[FRONT.x, 0, 0]}>
        <mesh position={[0, 2.62, 0.9]} rotation={[0.18, 0, 0]} material={roof}>
          <boxGeometry args={[2.2, 0.08, 1.9]} />
        </mesh>
        {[-0.95, 0.95].map((x) => (
          <Box key={x} size={[0.1, 2.5, 0.1]} position={[x, 1.25, 1.7]} material={trim} />
        ))}
        <Box size={[2.2, 0.16, 1.8]} position={[0, 0.08, 0.9]} material={std('#6a6a66', 0.8)} />
        <Box size={[1.4, 0.08, 0.4]} position={[0, 0.04, 2.0]} material={std('#6a6a66', 0.8)} />
        <mesh position={[0.62, 2.0, 0.16]} material={basic('porch', '#ffd690')}>
          <sphereGeometry args={[0.06, 12, 10]} />
        </mesh>
        <Box size={[0.12, 0.2, 0.06]} position={[0.62, 2.0, 0.11]} material={std('#1a1a1a', 0.5)} />
      </group>
    </group>
  );
};

// ============================================================== inside: bedroom, hallway
const Interior: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const wall = m('lh-wall', () => new THREE.MeshStandardMaterial({color: '#6e7680', roughness: 0.95}));
  const hallwall = m('lh-hallwall', () => new THREE.MeshStandardMaterial({color: '#8a8270', roughness: 0.95}));
  const floor = m('lh-floor', () => new THREE.MeshStandardMaterial({map: boardsTexture(), roughness: 0.7, color: '#8a705a'}));
  const curtain = curtainAt(t);
  const doublePresent = t < shotOf('again').start;
  const clock = t < shotOf('vibrate').start ? '3:33' : '3:34';
  const buzz = t > cue.buzz && t < cue.buzz + 1.4 ? Math.sin(t * 90) * 0.003 : 0;
  const phoneOnStand = t < shotOf('call').start;
  return (
    <group>
      {/* floors and ceilings */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-3.8, 0.002, -2.1]} material={floor} receiveShadow>
        <planeGeometry args={[4.4, 4.2]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-0.8, 0.002, -2.5]} material={floor} receiveShadow>
        <planeGeometry args={[1.6, 5]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[-3.8, H, -2.1]} material={std('#b8b4ac', 0.95)}>
        <planeGeometry args={[4.4, 4.2]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[-0.8, H, -2.5]} material={std('#b8b4ac', 0.95)}>
        <planeGeometry args={[1.6, 5]} />
      </mesh>
      {/* inner faces of the outer walls, and the partitions */}
      <WallZ z={-0.05} x0={-6} x1={0} mat={wall} holes={[{a: WIN.x - WIN.w / 2, b: WIN.x + WIN.w / 2, y0: WIN.y0, y1: WIN.y1}, {a: FRONT.x - FRONT.w / 2 - 0.02, b: FRONT.x + FRONT.w / 2 + 0.02, y0: 0, y1: 2.14}]} />
      <WallX x={-5.97} z0={-4.2} z1={0} mat={wall} />
      <WallZ z={-4.2} x0={-6} x1={-1.55} mat={wall} />
      <WallX x={-1.6} z0={-5} z1={0} mat={hallwall} holes={[{a: BEDDOOR.z - BEDDOOR.w / 2, b: BEDDOOR.z + BEDDOOR.w / 2, y0: 0, y1: 2.1}]} />
      <WallX x={0.05} z0={-5} z1={0} mat={hallwall} />
      <WallZ z={-5} x0={-1.6} x1={0.05} mat={hallwall} />
      {/* baseboards */}
      <Box size={[4.4, 0.1, 0.02]} position={[-3.8, 0.05, -4.18]} material={std('#d8d4ca', 0.6)} cast={false} />
      <Box size={[0.02, 0.1, 4.2]} position={[-5.95, 0.05, -2.1]} material={std('#d8d4ca', 0.6)} cast={false} />

      {/* the window from inside: the sill, the curtain rod, two curtains (the glow and a shape behind them) */}
      <Box size={[1.6, 0.05, 0.2]} position={[WIN.x, WIN.y0 - 0.02, -0.15]} material={std('#d8d4ca', 0.6)} />
      <mesh position={[WIN.x, 2.42, -0.2]} rotation={[0, 0, Math.PI / 2]} material={std('#2a2a2a', 0.4, 0.5)}>
        <cylinderGeometry args={[0.012, 0.012, 2.2, 8]} />
      </mesh>
      {curtain > 0.6 && doublePresent && (
        <mesh position={[WIN.x, (WIN.y0 + WIN.y1) / 2, -0.11]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[WIN.w, WIN.y1 - WIN.y0]} />
          <meshBasicMaterial map={silhouetteTex()} toneMapped={false} color="#9a8070" transparent opacity={clamp((curtain - 0.6) / 0.38)} depthWrite={false} />
        </mesh>
      )}
      {[-1, 1].map((s) => {
        const wpanel = 0.86;
        const closedX = WIN.x + s * (wpanel / 2 - 0.02);
        const openX = WIN.x + s * (WIN.w / 2 + 0.25);
        const x = lerp(openX, closedX, curtain);
        return (
          <mesh key={s} position={[x, 1.42, -0.2]} castShadow>
            <boxGeometry args={[wpanel * lerp(0.55, 1, curtain), 2.0, 0.03]} />
            <meshStandardMaterial color="#c8bca8" roughness={0.95} transparent opacity={0.84} />
          </mesh>
        );
      })}

      {/* the bed: headboard on the west wall, a rumpled duvet, pillows */}
      <group position={[-5.0, 0, -2.9]}>
        <Box size={[2.0, 0.3, 1.45]} position={[0, 0.15, 0]} material={std('#2a221c', 0.6)} />
        <Box size={[1.94, 0.2, 1.4]} position={[0, 0.4, 0]} material={std('#d8d4ca', 0.9)} />
        <Box size={[0.08, 1.05, 1.5]} position={[-1.02, 0.6, 0]} material={std('#2a221c', 0.6)} />
        <mesh position={[0.3, 0.56, 0.05]} scale={[0.72, 0.1, 0.76]} rotation={[0, 0.1, 0]} material={std('#3a3e4a', 0.95)} castShadow receiveShadow>
          <sphereGeometry args={[1, 28, 16]} />
        </mesh>
        <mesh position={[0.6, 0.6, -0.3]} scale={[0.35, 0.09, 0.3]} rotation={[0, 0.5, 0]} material={std('#3a3e4a', 0.95)} castShadow>
          <sphereGeometry args={[1, 20, 12]} />
        </mesh>
        {[-0.35, 0.35].map((z) => (
          <mesh key={z} position={[-0.72, 0.6, z]} rotation={[0, 0, 0.25]} scale={[0.16, 0.08, 0.3]} material={std('#e6e2da', 0.9)} castShadow>
            <sphereGeometry args={[1, 20, 12]} />
          </mesh>
        ))}
      </group>
      {/* the nightstand: a lamp (off), the clock, the phone (until he picks it up) */}
      <group position={[-5.7, 0, -1.85]}>
        <Box size={[0.42, 0.5, 0.38]} position={[0, 0.25, 0]} material={std('#2a221c', 0.6)} />
        <mesh material={std('#c8b89a', 0.6)} position={[-0.1, 0.6, -0.08]}>
          <cylinderGeometry args={[0.035, 0.05, 0.2, 14]} />
        </mesh>
        <mesh material={std('#e0d6c0', 0.9)} position={[-0.1, 0.78, -0.08]}>
          <cylinderGeometry args={[0.08, 0.12, 0.16, 20, 1, true]} />
        </mesh>
        <group position={[0.08, 0.5, -0.1]} rotation={[0, 0.5, 0]}>
          <Box size={[0.16, 0.08, 0.06]} position={[0, 0.04, 0]} material={std('#111', 0.4)} />
          <mesh position={[0, 0.04, 0.031]}>
            <planeGeometry args={[0.14, 0.062]} />
            <meshBasicMaterial map={clockTex(clock)} toneMapped={false} />
          </mesh>
        </group>
        {phoneOnStand && (
          <group position={[0.04 + buzz, 0.505, 0.08]} rotation={[0, 0.3, 0]}>
            <Box size={[0.075, 0.009, 0.155]} material={std('#111114', 0.3)} />
            <mesh position={[0, 0.0052, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.069, 0.146]} />
              <meshBasicMaterial color={t > cue.buzz ? '#c8d8f4' : '#08090c'} toneMapped={false} />
            </mesh>
          </group>
        )}
        {phoneOnStand && t > cue.buzz && <pointLight position={[0.04, 0.65, 0.08]} intensity={0.35} distance={1.4} decay={1.6} color="#b8ccf0" />}
        <pointLight position={[0.08, 0.6, 0.0]} intensity={0.08} distance={0.8} decay={2} color="#ff3020" />
      </group>
      {/* the dresser by the window: the photo of him and his brother, a few things */}
      <group position={[-5.45, 0, -0.42]}>
        <Box size={[0.9, 0.85, 0.5]} position={[0, 0.425, 0]} material={std('#3a2e24', 0.6)} />
        {[0.25, 0.5, 0.75].map((y) => (
          <Box key={y} size={[0.84, 0.012, 0.01]} position={[0, y, -0.253]} material={std('#221a14', 0.5)} cast={false} />
        ))}
        <group position={[0.15, 0.95, 0.05]} rotation={[-0.15, 0.4, 0]}>
          <Box size={[0.2, 0.16, 0.02]} material={std('#1a1410', 0.5)} />
          <mesh position={[0, 0, 0.011]}>
            <planeGeometry args={[0.17, 0.13]} />
            <meshStandardMaterial map={brothersTex()} roughness={0.6} />
          </mesh>
        </group>
        <mesh material={std('#6a5a4a', 0.8)} position={[-0.2, 0.9, 0]}>
          <cylinderGeometry args={[0.05, 0.06, 0.1, 12]} />
        </mesh>
      </group>
      <Painting position={[-5.94, 1.6, -0.9]} rotationY={Math.PI / 2} v={5} size={[0.5, 0.65]} />
      <mesh position={[-3.6, 0.004, -2.0]} rotation={[-Math.PI / 2, 0, 0]} material={std('#3a3434', 1)} receiveShadow>
        <planeGeometry args={[1.8, 1.3]} />
      </mesh>
      {/* the full-length mirror on the back wall */}
      <Box size={[MIRROR.w + 0.08, MIRROR.h + 0.08, 0.03]} position={[MIRROR.x, MIRROR.y, MIRROR.z - 0.03]} material={std('#1a1410', 0.5)} />

      {/* the bedroom door (ajar, then opening at the end) */}
      <group position={[BEDDOOR.x, 0, BEDDOOR.z]} rotation={[0, Math.PI / 2, 0]}>
        <DoorLeaf w={BEDDOOR.w} hinge={1} open={bedDoorOpen(t)} color="#d8d2c4" />
      </group>
      {/* the front door from both sides */}
      <group position={[FRONT.x, 0, 0]}>
        <DoorLeaf w={FRONT.w} hinge={-1} open={0} color="#4a2a24" />
        <mesh position={[0, 1.55, 0.03]} material={std('#b8984e', 0.3, 0.45)} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.014, 0.014, 0.012, 16]} />
        </mesh>
      </group>
      {/* the hallway: a runner, a little table with a key bowl, coats, photos */}
      <mesh position={[-0.8, 0.005, -2.6]} rotation={[-Math.PI / 2, 0, 0]} material={std('#4a2e28', 1)} receiveShadow>
        <planeGeometry args={[0.7, 3.6]} />
      </mesh>
      <group position={[-0.2, 0, -1.5]}>
        <Box size={[0.3, 0.8, 0.8]} position={[0, 0.4, 0]} material={std('#3a2e24', 0.6)} />
        <mesh material={std('#c8b8a0', 0.5)} position={[0, 0.83, 0.1]}>
          <cylinderGeometry args={[0.1, 0.06, 0.06, 16]} />
        </mesh>
      </group>
      {[[-0.02, 1.5, -3.4], [-0.02, 1.7, -4.2]].map((p, i) => (
        <Painting key={i} position={p as V3} rotationY={-Math.PI / 2} v={i + 2} size={[0.3, 0.38]} />
      ))}
      <group position={[-1.55, 1.7, -0.6]}>
        <Box size={[0.03, 0.06, 0.5]} material={std('#3a2a1e', 0.5)} />
        <mesh material={std('#2a3040', 0.9)} position={[0.06, -0.38, 0.1]} scale={[0.45, 1, 1]}>
          <capsuleGeometry args={[0.15, 0.5, 8, 16]} />
        </mesh>
      </group>
    </group>
  );
};

// ============================================================== the mirror: a real reflection that sees layer 1
const BedMirror: React.FC = () => {
  const mirror = useMemo(() => {
    const r = new Reflector(new THREE.PlaneGeometry(MIRROR.w, MIRROR.h), {textureWidth: 1600, textureHeight: 4180, color: new THREE.Color('#5c5e62'), clipBias: 0.002, multisample: 4});
    const get = r.getReflectionCamera;
    r.getReflectionCamera = function (camera: THREE.Camera) {
      const c = get.call(this, camera);
      c.layers.set(0);
      c.layers.enable(1);
      return c;
    };
    return r;
  }, []);
  return <primitive object={mirror} position={[MIRROR.x, MIRROR.y, MIRROR.z]} />;
};

// ============================================================== footprints
const Footprints: React.FC<{t: number}> = ({t}) => {
  const n = printsShown(t);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({map: footTex(), transparent: true, depthWrite: false, roughness: 0.2, color: '#4a3a2c', polygonOffset: true, polygonOffsetFactor: -2}), []);
  const matStd = useMemo(() => new THREE.MeshStandardMaterial({map: footTex(), transparent: true, depthWrite: false, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2}), []);
  void matStd;
  return (
    <group>
      {PRINTS.slice(0, n).map((p, i) => {
        const age = i < PRINTS_INSIDE ? 1 : clamp((t - printTime(i)) / 0.12);
        return (
          <mesh key={i} position={[p.x, i >= PRINTS_INSIDE ? 0.006 : p.z < 1.82 && Math.abs(p.x - FRONT.x) < 1.1 ? 0.166 : p.z < 2.2 && Math.abs(p.x - FRONT.x) < 0.7 ? 0.086 : 0.012, p.z]} rotation={[-Math.PI / 2, 0, p.yaw + Math.PI]} scale={[p.left ? -1 : 1, 1, 1]} material={i < PRINTS_INSIDE ? matStd : mat}>
            <planeGeometry args={[(i < PRINTS_INSIDE ? 0.15 : 0.12) * (0.6 + 0.4 * age), (i < PRINTS_INSIDE ? 0.31 : 0.25) * (0.6 + 0.4 * age)]} />
          </mesh>
        );
      })}
    </group>
  );
};

// ============================================================== the people
const me = (pos: V3, yaw: number, t: number, extra: Partial<React.ComponentProps<typeof Character>> = {}) => (
  <Character outfit="pjs" face="stare" faceHi position={pos} rotationY={yaw} breathe={t} {...extra} />
);
const PHONE_HOLD = {armR: -1.15, armROut: -0.35, inHandR: <HandPhone />};

const People: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const st = shotOf(shot);
  const u = clamp((t - st.start) / (st.end - st.start));
  // it, in the yard: its head lifts into the light on "And I saw myself"
  const lift = easeInOut(clamp((t - cue.lift) / 1.4));
  const outside = t < shotOf('again').start && (
    <Character outfit="pjs" face="stare" faceHi position={DOUBLE_OUT} rotationY={Math.PI} headPitch={t < cue.lift ? 0.25 : lerp(0.25, -0.2, lift)} breathe={0} />
  );
  const atWindow = ['open', 'myself', 'dream', 'clothes', 'expression', 'shut', 'again', 'bedroom'].includes(shot);
  let inside: React.ReactNode = null;
  if (atWindow) {
    const reach = shot === 'open' ? easeInOut(clamp((t - cue.open + 0.4) / 0.6)) * (1 - easeInOut(clamp((t - cue.open - 0.9) / 0.6))) : 0;
    const shutReach = shot === 'shut' ? Math.sin(Math.PI * clamp((t - st.start) / 1.4)) : 0;
    inside = me(AT_WINDOW, 0, t, {face: shot === 'expression' || shot === 'myself' ? 'stare' : 'fear', armR: -1.6 * Math.max(reach, shutReach), armL: -1.6 * shutReach, headPitch: shot === 'myself' || shot === 'clothes' ? 0.12 : 0});
  }
  if (shot === 'alone') inside = me(AT_WINDOW, Math.PI, t, {face: 'fear', headPitch: 0.45});
  const mirrorPose = ['dont', 'froze', 'quietly', 'mirror', 'nobody', 'reflection', 'notme', 'door', 'realdoor', 'shout', 'selfie', 'photo', 'sent'].includes(shot);
  const lookUp = shot === 'mirror' ? easeInOut(clamp(u * 1.5)) : ['nobody', 'reflection', 'notme', 'door', 'realdoor', 'shout'].includes(shot) ? 1 : 0;
  const selfie = ['selfie', 'photo', 'sent'].includes(shot);
  const pose = {face: (selfie ? 'stare' : 'fear') as FaceKind, headPitch: selfie ? -0.05 : lerp(0.32, -0.02, lookUp), ...(selfie ? {armR: -1.75, armROut: -0.15} : PHONE_HOLD)};
  // his reflection (layer 1, only the mirror sees it): the same pose, but its eyes slide and its head turns to the door
  const r = reflectionAt(t);
  const rface: FaceKind = shot === 'shout' ? 'stare' : r.eyes === 0 ? pose.face : (['stareSide1', 'stareSide2', 'stareSide3'] as FaceKind[])[r.eyes - 1];
  if (shot === 'run') {
    const k = clamp((t - st.start - 0.1) / 1.4);
    const p: V3 = k < 0.35 ? [lerp(-1.9, -0.82, k / 0.35), 0, lerp(-2.6, -2.35, k / 0.35)] : [-0.82, 0, lerp(-2.35, -0.6, (k - 0.35) / 0.65)];
    inside = me(p, k < 0.35 ? Math.PI / 2 - 0.4 : 0, t, {face: 'fear', walk: t * 11, stride: 0.6, ...PHONE_HOLD});
  }
  return (
    <group>
      {outside}
      <OnLayer layer={2}>
        {inside}
        {mirrorPose && me(AT_MIRROR, Math.PI, t, {...pose})}
        {/* it, behind him: only the photo ever sees it */}
        {selfie && <Character outfit="pjs" face="stare" faceHi position={DOUBLE_IN} rotationY={Math.atan2(AT_MIRROR[0] - DOUBLE_IN[0], AT_MIRROR[2] - DOUBLE_IN[2])} headPitch={0.05} />}
      </OnLayer>
      {mirrorPose && (
        <OnLayer layer={1}>
          {me(AT_MIRROR, Math.PI, t, {...pose, face: rface, headYaw: -0.95 * r.head})}
        </OnLayer>
      )}
    </group>
  );
};

// ============================================================== light
const Lights: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const phoneLit = t > shotOf('call').start && t < cue.black;
  const selfie = ['selfie', 'photo', 'sent'].includes(shot);
  const flash = ['photo', 'sent'].includes(shot) ? 1 : shot === 'selfie' ? clamp(1 - Math.abs(t - cue.snap - 0.05) / 0.08) : 0;
  const phonePos: V3 = add(AT_MIRROR, [0.1, 0.92, -0.55]);
  const dark = ['opens', 'inside', 'voice'].includes(shot);
  const outdoor = OUTDOOR.includes(shot);
  return (
    <group>
      {!dark && <hemisphereLight args={['#2a3448', '#0a0a0c', 0.18]} />}
      {/* the moon, low behind the trees */}
      {!dark && <directionalLight position={[-20, 18, 25]} intensity={0.35} color="#8aa0c8" />}
      {/* the street lamp: a cone of sodium light over the yard */}
      <Spot position={add(LAMP, [0.3, 4.4, -0.5])} target={[-4.2, 0, 5.0]} color="#ffc88e" intensity={50} angle={0.75} penumbra={0.8} distance={20} decay={1.6} shadow={outdoor} />
      {/* a cold fill from the house onto the yard, so its face can be seen */}
      <Spot position={[WIN.x + 0.6, 2.6, 0.8]} target={add(DOUBLE_OUT, [0, 1.3, 0])} color="#a8b8d8" intensity={t > cue.lift - 0.2 ? 5 : 2.5} angle={0.28} penumbra={1} distance={9} />
      {/* the porch light */}
      <pointLight position={[FRONT.x + 0.62, 1.95, 0.4]} intensity={2.2} distance={6} decay={1.6} color="#ffd08a" />
      {/* the yard's light coming in through the window */}
      {!['opens', 'inside', 'voice'].includes(shot) && <Spot position={[WIN.x + 0.4, 2.4, 4.0]} target={[WIN.x - 0.2, 0.3, -2.4]} color="#c8a078" intensity={curtainAt(t) > 0.5 ? 2 : 3.5} angle={0.35} penumbra={1} distance={9} />}
      {!['opens', 'inside', 'voice'].includes(shot) && <pointLight position={[-3.6, 1.8, -2.3]} intensity={0.3} distance={4} decay={1.4} color="#7a8ab0" />}
      {/* the hall light, on from the footprints to the end */}
      {t > shotOf('prints').start - 0.05 && <pointLight position={[-0.8, 2.4, -1.6]} intensity={1.6} distance={dark ? 2.1 : 5} decay={1.5} color="#ffd8a8" />}
      {['realdoor', 'door'].includes(shot) && <pointLight position={[-2.3, 1.9, -2.1]} intensity={0.25} distance={2} decay={1.6} color="#8a9ac0" />}
      {/* the hallway: porch light through the door's edges, faint */}
      <pointLight position={[-0.8, 1.9, -0.6]} intensity={0.25} distance={4} decay={1.6} color="#c8b8a0" />
      {/* his phone lights his face */}
      {phoneLit && !selfie && shot !== 'run' && <pointLight position={phonePos} intensity={MIRROR_SHOTS.includes(shot) ? 0.55 : 0.35} distance={1.6} decay={1.6} color="#b8ccf4" />}
      {shot === 'run' && <pointLight position={[-0.82, 1.3, -1.2]} intensity={0.5} distance={2} decay={1.6} color="#b8ccf4" />}
      {selfie && <pointLight position={add(SELFIE_CAM.pos, [0, 0.1, 0.05])} intensity={0.3 + flash * 0.9} distance={5 + flash * 2} decay={1.5} color="#e8eeff" />}
      {/* the dark room past the opening door */}
    </group>
  );
};

const OUTDOOR: ShotId[] = ['zoom', 'knocks', 'moves', 'stares', 'haircut', 'face', 'expression', 'gone', 'woods', 'street'];
const RAIN_SHOTS: ShotId[] = ['zoom', 'knocks', 'moves', 'stares', 'myself', 'clothes', 'haircut', 'face', 'expression', 'again', 'gone', 'woods', 'street'];
const MIRROR_SHOTS: ShotId[] = ['mirror', 'nobody', 'reflection', 'notme', 'door', 'shout'];

export const LastHouseScene: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const rainCenter: V3 = shot === 'zoom' || shot === 'street' ? [2, 0, 9] : shot === 'woods' ? [-10, 0, 5] : shot === 'knocks' ? [0, 0, 2.5] : [-3, 0, 4];
  const rainSize: V3 = shot === 'zoom' || shot === 'street' ? [24, 7, 16] : [9, 6, 9];
  return (
    <>
      <Atmos color={shot === 'woods' ? '#1a2432' : '#0b111c'} density={shot === 'street' ? 0.022 : shot === 'woods' ? 0.05 : 0.035} />
      <MainLayers />
      <Exterior t={t} shot={shot} />
      <Interior t={t} shot={shot} />
      {MIRROR_SHOTS.includes(shot) ? (
        <BedMirror />
      ) : (
        <mesh position={[MIRROR.x, MIRROR.y, MIRROR.z]} material={std('#2a2c30', 0.1, 0.4)}>
          <planeGeometry args={[MIRROR.w, MIRROR.h]} />
        </mesh>
      )}
      <Footprints t={t} />
      <People t={t} shot={shot} />
      <Lights t={t} shot={shot} />
      {RAIN_SHOTS.includes(shot) && <Rain t={t} center={rainCenter} size={rainSize} n={2200} />}
    </>
  );
};
