import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {Spot} from '../../three/Common';
import {canvasTexture} from '../../three/textures';
import {clamp, easeInOut, hash, lerp} from '../../lib/timeline';
import {HumanFace, Human} from '../phipop/Human';
import {Banana, Box, Mist, Palm, StiltHouse, VillageSet, m, plain} from '../phipop/Village';
import {DoorLeaf} from '../neverleft/Scene';
import {
  BED_DOOR, GHOST, GHOST_NEAR, GHOST_ROOM, GHOST_ROOM_YAW, HELD, HOUSE, L, LAMP, NIRAN_BED, NIRAN_ROOM, STOP, SetName, ShotId, V3, add, cue, ghostAt, headlightAt,
  hookRide, lampAt, niranRide, shotOf,
} from './cues';

const at = (v: V3): V3 => [HOUSE[0] + v[0], v[1], HOUSE[2] + v[2]];

/** Background and fog on the scene itself. */
const Fog: React.FC<{color: string; density: number}> = ({color, density}) => {
  const {scene} = useThree();
  useLayoutEffect(() => {
    scene.fog = new THREE.FogExp2(color, density);
  }, [scene, color, density]);
  return null;
};

// ============================================================== textures
/** A Thai number plate: white, black letters, the province below. */
const plateTex = () =>
  canvasTexture('hk-plate', 256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f2f0e8';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    ctx.fillStyle = '#111';
    ctx.textAlign = 'center';
    ctx.font = '800 50px "Noto Sans Thai"';
    ctx.fillText('กข 4127', w / 2, 62);
    ctx.font = '800 26px "Noto Sans Thai"';
    ctx.fillText('ขอนแก่น', w / 2, 108);
  });
/** His mother's photo on the shelf: a smiling older woman in a lavender blouse. */
const motherTex = () =>
  canvasTexture('hk-mother', 192, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#8aa8c0');
    g.addColorStop(1, '#5a6a5a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#7a5aa0';
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.95, 80, 90, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#b88a64';
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.42, 44, 54, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5a5650';
    ctx.beginPath();
    ctx.ellipse(w / 2, h * 0.34, 48, 40, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#1a1410';
    ctx.fillRect(w / 2 - 22, h * 0.42, 9, 5);
    ctx.fillRect(w / 2 + 13, h * 0.42, 9, 5);
    ctx.strokeStyle = '#6a3a30';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(w / 2, h * 0.5, 16, 0.2, Math.PI - 0.2);
    ctx.stroke();
  });
const tileTex = () =>
  canvasTexture(
    'hk-tile',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#6a625a';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 4; x++) {
          const v = 170 + Math.floor(hash(x * 5 + y * 11) * 20);
          ctx.fillStyle = `rgb(${v},${v - 8},${v - 18})`;
          ctx.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
        }
    },
    {repeat: [4, 4]},
  );
const plasterTex = () =>
  canvasTexture(
    'hk-plaster',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#b8b0a0';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 3000; i++) {
        const v = 150 + Math.floor(hash(i * 1.7) * 60);
        ctx.fillStyle = `rgba(${v},${v - 6},${v - 16},0.25)`;
        ctx.fillRect(hash(i * 2.3) * w, hash(i * 3.1) * h, 3, 3);
      }
      // damp stains low on the wall
      const g = ctx.createLinearGradient(0, h, 0, h * 0.6);
      g.addColorStop(0, 'rgba(60,64,50,0.45)');
      g.addColorStop(1, 'rgba(60,64,50,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, h * 0.6, w, h * 0.4);
    },
    {repeat: [3, 1.5]},
  );
const wetTex = () =>
  canvasTexture('hk-wet', 256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.7, 'rgba(255,255,255,0.9)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const r = w * (0.38 + hash(i * 3.1) * 0.12);
      ctx.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r);
    }
    ctx.fill();
  });

// ============================================================== the streetlight
const Streetlight: React.FC<{t: number}> = ({t}) => {
  const k = lampAt(t);
  const concrete = plain('#7a7670', 0.95);
  return (
    <group position={LAMP}>
      <mesh material={concrete} position={[0, 3.0, 0]} castShadow>
        <cylinderGeometry args={[0.08, 0.13, 6.0, 10]} />
      </mesh>
      {/* the arm over the road, the tube and its tin shade */}
      <mesh material={plain('#4a4a48', 0.6)} position={[-0.85, 4.9, 0]} rotation={[0, 0, Math.PI / 2 - 0.12]}>
        <cylinderGeometry args={[0.025, 0.025, 1.8, 8]} />
      </mesh>
      <mesh material={plain('#3a3a38', 0.6)} position={[-1.55, 4.98, 0]}>
        <boxGeometry args={[0.7, 0.05, 0.16]} />
      </mesh>
      <mesh position={[-1.55, 4.93, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.025, 0.025, 0.62, 10]} />
        <meshBasicMaterial color={new THREE.Color('#d8f0e0').multiplyScalar(0.25 + 1.6 * k)} toneMapped={false} />
      </mesh>
      {/* wires off to the next poles */}
      {[-1, 1].map((s) => (
        <mesh key={s} material={plain('#111', 0.8)} position={[0.05, 5.6, s * 9]} rotation={[Math.PI / 2 + s * 0.02, 0, 0]}>
          <cylinderGeometry args={[0.008, 0.008, 18, 4]} />
        </mesh>
      ))}
      <Spot position={[-1.55, 4.85, 0]} target={[-1.4, 0, -0.4]} color="#cfeedd" intensity={22 * k} angle={0.62} penumbra={0.75} distance={12} decay={1.4} shadow />
      <pointLight position={[-1.55, 4.6, 0]} intensity={0.8 * k} distance={7} decay={1.6} color="#cfeedd" />
    </group>
  );
};

/** A roadside spirit house on its post, garlands, a little light. */
const SpiritHouse: React.FC<{p: V3; rotY: number}> = ({p, rotY}) => (
  <group position={p} rotation={[0, rotY, 0]}>
    <mesh material={plain('#d8d2c4', 0.8)} position={[0, 0.6, 0]} castShadow>
      <cylinderGeometry args={[0.07, 0.09, 1.2, 10]} />
    </mesh>
    <Box p={[0, 1.22, 0]} s={[0.62, 0.06, 0.5]} mat={plain('#c8b070', 0.6)} />
    <Box p={[0, 1.45, 0]} s={[0.4, 0.4, 0.32]} mat={plain('#d8c890', 0.6)} />
    <mesh material={plain('#a83a2a', 0.6)} position={[0, 1.78, 0]} rotation={[0, Math.PI / 4, 0]}>
      <coneGeometry args={[0.36, 0.32, 4]} />
    </mesh>
    {[-0.18, 0.18].map((x) => (
      <mesh key={x} material={plain('#e8b030', 0.5)} position={[x, 1.32, 0.2]}>
        <torusGeometry args={[0.05, 0.015, 6, 14]} />
      </mesh>
    ))}
    <mesh position={[0, 1.4, 0.165]}>
      <planeGeometry args={[0.1, 0.16]} />
      <meshBasicMaterial color="#ff9a50" toneMapped={false} />
    </mesh>
  </group>
);

// ============================================================== the motorbike
/** A small step-through motorbike, facing local +z (rotate it). head: headlight 0..2. */
const Bike: React.FC<{p: V3; yaw: number; head: number; t: number; lean?: number}> = ({p, yaw, head, t, lean = 0}) => {
  const red = plain('#8a1c1c', 0.4);
  const black = plain('#141414', 0.6);
  const chrome = plain('#a8a8aa', 0.3);
  const wheel = (z: number) => (
    <group position={[0, 0.29, z]} rotation={[t * 0, 0, Math.PI / 2]}>
      <mesh material={black} castShadow>
        <torusGeometry args={[0.26, 0.055, 10, 28]} />
      </mesh>
      <mesh material={chrome}>
        <cylinderGeometry args={[0.2, 0.2, 0.04, 20]} />
      </mesh>
    </group>
  );
  return (
    <group position={p} rotation={[0, yaw, lean]}>
      {wheel(0.62)}
      {wheel(-0.6)}
      {/* body: the step-through frame, the leg shield, seat, tail */}
      <mesh material={red} position={[0, 0.62, 0.42]} rotation={[0.35, 0, 0]} castShadow>
        <boxGeometry args={[0.36, 0.55, 0.12]} />
      </mesh>
      <mesh material={black} position={[0, 0.38, 0.05]} castShadow>
        <boxGeometry args={[0.16, 0.1, 0.8]} />
      </mesh>
      <mesh material={red} position={[0, 0.62, -0.42]} castShadow>
        <boxGeometry args={[0.32, 0.32, 0.7]} />
      </mesh>
      <mesh material={black} position={[0, 0.8, -0.32]} castShadow>
        <boxGeometry args={[0.28, 0.08, 0.72]} />
      </mesh>
      <mesh material={chrome} position={[0.16, 0.36, -0.45]} rotation={[Math.PI / 2 - 0.15, 0, 0]}>
        <cylinderGeometry args={[0.04, 0.05, 0.6, 10]} />
      </mesh>
      {/* fork (raked back from the front wheel), handlebars with grips, headlight, mirrors on stalks from the bar ends */}
      <mesh material={chrome} position={[0, 0.645, 0.535]} rotation={[-0.235, 0, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 0.73, 8]} />
      </mesh>
      <mesh material={black} position={[0, 1.0, 0.45]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.016, 0.016, 0.56, 8]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} material={plain('#1c1c1c', 0.9)} position={[s * 0.3, 1.0, 0.45]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.022, 0.022, 0.11, 10]} />
        </mesh>
      ))}
      <mesh material={red} position={[0, 0.97, 0.53]} castShadow>
        <boxGeometry args={[0.28, 0.14, 0.16]} />
      </mesh>
      <mesh position={[0, 0.97, 0.611]}>
        <circleGeometry args={[0.06, 20]} />
        <meshBasicMaterial color={new THREE.Color('#fff2d0').multiplyScalar(0.08 + head * 1.6)} toneMapped={false} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.22, 1.0, 0.45]} rotation={[0, 0, -s * 0.25]}>
          <mesh material={chrome} position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.006, 0.006, 0.24, 6]} />
          </mesh>
          <group position={[0, 0.26, 0]} rotation={[0, 0, s * 0.25]}>
            <mesh material={black} rotation={[Math.PI / 2, 0, 0]} scale={[1.25, 1, 0.85]}>
              <cylinderGeometry args={[0.045, 0.045, 0.02, 16]} />
            </mesh>
            <mesh position={[0, 0, -0.011]} rotation={[0, Math.PI, 0]} scale={[1.2, 0.8, 1]}>
              <circleGeometry args={[0.04, 16]} />
              <meshStandardMaterial color="#7a8a96" roughness={0.15} metalness={0.4} />
            </mesh>
          </group>
        </group>
      ))}
      <mesh position={[0, 0.52, -0.79]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.2, 0.1]} />
        <meshStandardMaterial map={plateTex()} roughness={0.6} />
      </mesh>
      {head > 0.02 && <Spot position={[0, 0.97, 0.63]} target={[0, 0.5, 9]} color="#fff0d0" intensity={26 * head} angle={0.4} penumbra={0.55} distance={26} decay={1.2} shadow />}
    </group>
  );
};

// ============================================================== it
/** Water dripping off its soaked clothes (falling drops, positions from time). */
const Drips: React.FC<{t: number; n?: number}> = ({t, n = 28}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new THREE.SphereGeometry(0.0045, 6, 4), []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({color: '#8aa0a8', roughness: 0.1, transparent: true, opacity: 0.55}), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    for (let i = 0; i < n; i++) {
      const fall = 1.2;
      const period = 0.7 + hash(i * 2.3) * 0.6;
      const u = ((t + hash(i * 5.1) * period) % period) / period;
      const x = (hash(i * 1.7) - 0.5) * 0.5;
      const z = (hash(i * 3.3) - 0.5) * 0.3;
      const y0 = i % 3 === 0 ? 0.95 : 0.55 + hash(i) * 0.3; // from the hem and the cuffs
      dummy.position.set(x, y0 - u * u * fall * 1.6, z);
      dummy.scale.set(1, 2.2, 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geo, mat, n]} frustumCulled={false} />;
};

/** Phi Hua Khat: a man's body, soaked, no head; the stump hidden in a dark wet collar; its head under its arm, eyes open.
 *  heldFace/heldOutfit: whose head it holds (at the end: Niran's). Faces local +z. */
const Headless: React.FC<{p: V3; yaw: number; t: number; walk?: number; heldOutfit?: 'ghost' | 'man'; drip?: boolean; puddle?: boolean}> = ({p, yaw, t, walk = 0, heldOutfit = 'ghost', drip = true, puddle = true}) => (
  <group position={p} rotation={[0, yaw, 0]}>
    <Human outfit="ghost" face="deadstare" noHead walk={walk} stride={walk ? 0.28 : 0} armL={0.0} outL={0.1} elbowL={-0.08} curl={0.95} armR={0.03} outR={0.02} elbowR={-0.08} breathe={0} />
    {/* the collar of the soaked shirt pulled up round the stump, and shadow where a head should be */}
    <mesh material={plain('#1e2220', 0.7)} position={[0, 1.5, 0.01]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.85, 1.2]}>
      <torusGeometry args={[0.055, 0.032, 10, 24]} />
    </mesh>
    <mesh material={plain('#050505', 1)} position={[0, 1.505, 0.01]} scale={[1, 0.45, 0.85]}>
      <sphereGeometry args={[0.06, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
    </mesh>
    {/* its head, held against its side under the arm, eyes open */}
    <group position={HELD}>
      <Human outfit={heldOutfit} face="deadstare" headOnly position={[0, 0, 0]} rotationY={-0.1 + Math.sin(t * 0.7) * 0.05} rotationX={0.06} />
    </group>
    {drip && <Drips t={t} />}
    {puddle && (
      <mesh position={[0, 0.012, 0.02]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.75, 0.55, 1]}>
        <planeGeometry args={[1.4, 1.4]} />
        <meshStandardMaterial map={wetTex()} transparent color="#0e1216" roughness={0.05} metalness={0.2} depthWrite={false} />
      </mesh>
    )}
  </group>
);

// ============================================================== Niran
// hands on the grips: the arm angles are solved so each palm closes round its grip (bar at the bike's z 0.45, y 1.0)
const NIRAN_RIDE = {hipY: 0.82, thigh: -1.25, knee: 1.35, spread: 0.12, armL: -0.945, armR: -0.945, outL: 0.227, outR: 0.227, elbowL: -0.521, elbowR: -0.521, curl: 0.9, hunch: 0.25};
const Niran: React.FC<{p: V3; yaw: number; face?: HumanFace; t: number; pose?: Partial<React.ComponentProps<typeof Human>>}> = ({p, yaw, face = 'neutral', t, pose = {}}) => (
  <Human outfit="man" face={face} position={p} rotationY={yaw} breathe={t * 2} {...pose} />
);

// ============================================================== the road
const Road: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const hook = ['ride', 'man', 'flash', 'realize'].includes(shot);
  const niranZ = niranRide(t);
  const head = headlightAt(t);
  const g = ghostAt(t);
  // where it stands: under the lamp, then closer, then gone
  const ghostShown = !['gone', 'push', 'empty', 'dark'].includes(shot) && !(shot === 'niran');
  const ghostPos: V3 = ['footsteps', 'approach', 'lookup', 'closer', 'lookdown', 'lookback'].includes(shot) ? g.pos : GHOST;
  const hiddenWhileHeLooksDown = shot === 'lookdown' || shot === 'lookback';
  // Niran: riding, then stopped, then pushing
  let niran: React.ReactNode = null;
  let bike: React.ReactNode = null;
  if (['niran', 'empty', 'dark', 'died'].includes(shot)) {
    const z = niranZ;
    bike = <Bike p={[STOP[0], 0, z]} yaw={Math.PI} head={head} t={t} />;
    niran = <Niran p={[STOP[0], 0, z + 0.1]} yaw={Math.PI} face={shot === 'died' ? 'scared' : 'neutral'} t={t} pose={NIRAN_RIDE} />;
  } else if (['streetlight', 'soaked', 'norain', 'arms', 'head', 'staring', 'kick', 'nothing', 'footsteps', 'approach', 'lookup', 'closer', 'lookdown', 'lookback', 'gone'].includes(shot)) {
    const kick = shot === 'kick' ? Math.max(0, Math.sin((t - shotOf('kick').start) * 9)) : 0;
    const lookDown = shot === 'lookdown' ? 0.75 : shot === 'nothing' ? 0.6 : shot === 'lookup' ? lerp(0.6, -0.05, easeInOut(clamp((t - shotOf('lookup').start) / 0.4))) : shot === 'lookback' ? lerp(0.75, -0.05, easeInOut(clamp((t - shotOf('lookback').start) / 0.35))) : -0.02;
    bike = <Bike p={STOP} yaw={Math.PI} head={0} t={t} lean={kick * 0.03} />;
    niran = <Niran p={add(STOP, [0, 0, 0.1])} yaw={Math.PI} face="scared" t={t} pose={{...NIRAN_RIDE, headPitch: lookDown, knee: 1.35 - kick * 0.5}} />;
  } else if (shot === 'push') {
    const z = lerp(STOP[2] - 0.5, STOP[2] - 4.5, clamp((t - shotOf('push').start) / (shotOf('push').end - shotOf('push').start)));
    bike = <Bike p={[STOP[0], 0, z]} yaw={Math.PI} head={0} t={t} />;
    niran = <Niran p={[STOP[0] - 0.55, 0, z + 0.25]} yaw={Math.PI} face="scared" t={t} pose={{walk: t * 5, stride: 0.3, armL: -0.9, armR: -0.9, elbowL: -0.3, elbowR: -0.3, outR: -0.25, hunch: 0.2, headYaw: Math.sin(t * 0.9) * 0.5 + 0.3}} />;
  }
  return (
    <group>
      <VillageSet t={t} day={0} lights={0} />
      <Fog color="#0c1a22" density={0.045} />
      <Streetlight t={t} />
      <SpiritHouse p={[2.1, 0, 4.6]} rotY={-Math.PI / 2} />
      {[[-2.3, 0, -24], [2.4, 0, -28], [-2.6, 0, 18], [2.2, 0, 22], [-2.4, 0, 26]].map((q, i) => (
        <Banana key={i} p={q as V3} s={1 + hash(i * 3) * 0.3} t={t} />
      ))}
      {[[-7, 0, 20], [7.5, 0, 24], [-8, 0, -30], [8, 0, -34]].map((q, i) => (
        <Palm key={i} p={q as V3} h={6.5 + hash(i) * 2} lean={(hash(i * 2) - 0.5) * 0.3} t={t} />
      ))}
      {/* the next poles along the road, the wires sagging between them */}
      {[10, -26].map((z) => (
        <mesh key={z} material={plain('#7a7670', 0.95)} position={[1.75, 3.0, z]}>
          <cylinderGeometry args={[0.08, 0.13, 6.0, 10]} />
        </mesh>
      ))}
      <Mist t={t} color="#2a3e44" opacity={0.3} area={[-12, -3.2, -34, 30]} y={[0.3, 1.6]} count={24} />
      <Mist t={t} color="#2a3e44" opacity={0.3} area={[3.2, 12, -34, 30]} y={[0.3, 1.6]} count={24} />
      <Mist t={t} color="#33484e" opacity={0.18} area={[-2.5, 2.5, -40, -14]} y={[0.5, 2.2]} count={10} />
      {hook && <Bike p={[-0.2, 0, hookRide(t) + 0.4]} yaw={Math.PI} head={headlightAt(t)} t={t} />}
      {ghostShown && !hiddenWhileHeLooksDown && (
        <Headless p={ghostPos} yaw={0} t={t} walk={['footsteps', 'approach'].includes(shot) ? g.walk : 0} />
      )}
      {shot === 'lookdown' && <Headless p={GHOST_NEAR} yaw={0} t={t} />}
      {bike}
      {niran}
      {/* the night: moonlight through the haze */}
      <hemisphereLight args={['#2a4450', '#080806', 0.85]} />
      <directionalLight position={[-12, 18, -16]} intensity={1.0} color="#8fb4c8" />
      <directionalLight position={[10, 12, 20]} intensity={0.35} color="#6a8aa8" />
      {/* a cold glow on its front so it reads in the dark (from the lamp's spill) */}
      {ghostShown && <Spot position={add(ghostPos, [0.4, 2.6, 2.6])} target={add(ghostPos, [0, 1.0, 0])} color="#9fbcc8" intensity={shot === 'staring' || shot === 'head' ? 3.5 : 5} angle={0.4} penumbra={1} distance={8} decay={1.4} />}
      {/* his face: the lamp ahead lights it faintly */}
      {['died', 'lookup', 'lookback', 'kick', 'lookdown', 'nothing', 'push', 'niran'].includes(shot) && <pointLight position={shot === 'push' || shot === 'niran' ? [2.0, 2.2, (shot === 'niran' ? niranZ : STOP[2] - 2.5) - 0.5] : add(STOP, [0.3, 1.9, -1.4])} intensity={0.9} distance={4} decay={1.4} color="#b8d0dc" />}
      {/* at its feet: the road bone dry, dust and dead leaves round the puddle */}
      {Array.from({length: 26}, (_, i) => (
        <mesh key={i} material={plain(i % 2 ? '#5a4630' : '#6a5238', 1)} position={[GHOST[0] + (hash(i * 3.1) - 0.5) * 3, 0.014, GHOST[2] + (hash(i * 4.7) - 0.5) * 3]} rotation={[-Math.PI / 2, 0, hash(i) * 6]} scale={[0.05, 0.022, 1]}>
          <circleGeometry args={[1, 6]} />
        </mesh>
      ))}
      {/* its wet footprints when it walks */}
      {['approach', 'lookup', 'closer', 'lookdown', 'lookback', 'gone'].includes(shot) &&
        Array.from({length: 7}, (_, i) => {
          const z = lerp(GHOST[2] + 0.3, GHOST_NEAR[2] - 0.2, i / 6);
          if (z > g.pos[2] + 0.1 && shot !== 'gone') return null;
          return (
            <mesh key={i} position={[GHOST[0] + (i % 2 ? 0.09 : -0.09), 0.013, z]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.09, 0.2, 1]}>
              <circleGeometry args={[1, 16]} />
              <meshStandardMaterial color="#0d1216" roughness={0.08} transparent opacity={0.85} depthWrite={false} />
            </mesh>
          );
        })}
    </group>
  );
};

// ============================================================== Niran's house
// house-local: the yard and gate at z 6.5; the front wall at z 2.4 (front door at x 0); the living room behind it
// (x -3.3..3.55, z -1.6..2.4, a shuttered window in the east wall); his bedroom behind that (x -2..2, z -5.6..-1.6).
const ThaiHouse: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const plaster = m('hk-plastermat', () => new THREE.MeshStandardMaterial({map: plasterTex(), roughness: 0.95}));
  const tile = m('hk-tilemat', () => new THREE.MeshStandardMaterial({map: tileTex(), roughness: 0.5}));
  const wood = plain('#4a3020', 0.7);
  const H = 2.7;
  const DZ = BED_DOOR.z;
  // the gate slides shut, the bolt shoots home, the shutters close, the knocks shake the bedroom door
  const gate = shot === 'gate' ? easeInOut(clamp((t - shotOf('gate').start - 0.2) / 0.9)) : 1;
  const shut = shot === 'window' ? easeInOut(clamp((t - shotOf('window').start - 0.1) / 0.8)) : 1;
  const bolt = shot === 'door' ? easeInOut(clamp((t - shotOf('door').start - 0.5) / 0.35)) : 1;
  const lockTurn = shot === 'bedroom' ? easeInOut(clamp((t - shotOf('bedroom').start - 0.6) / 0.3)) : 1;
  const shake = cue.knocks.reduce((acc, k) => {
    const d = t - k;
    return d >= 0 && d < 0.3 ? acc - 0.006 * Math.exp(-d * 16) * Math.cos(d * 60) : acc;
  }, 0);
  const seep = shot === 'seep' || shot === 'stepaway' || shot === 'photo' ? easeInOut(clamp((t - L(40) + 0.2) / 3.2)) : shot === 'voice' ? 0.12 : 0;
  const inBed = ['ring', 'call', 'froze', 'province', 'knocks'].includes(shot);
  const tube = (p: V3, rotY: number, on: number) => (
    <group position={p} rotation={[0, rotY, 0]}>
      <Box p={[0, 0, -0.02]} s={[0.7, 0.07, 0.04]} mat={plain('#d8d8d0', 0.5)} />
      <mesh position={[0, -0.03, 0.01]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.018, 0.018, 0.62, 10]} />
        <meshBasicMaterial color={new THREE.Color('#e0f4ea').multiplyScalar(0.2 + on * 1.2)} toneMapped={false} />
      </mesh>
    </group>
  );
  return (
    <group position={HOUSE}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={plain('#3a3428', 1)} receiveShadow>
        <planeGeometry args={[60, 60]} />
      </mesh>
      {/* ---- the yard: its wall and sliding gate with a padlock, the spirit house, a big water jar */}
      <Box p={[-2.6, 0.9, 6.5]} s={[4.2, 1.8, 0.2]} mat={plaster} />
      <Box p={[3.4, 0.9, 6.5]} s={[3.0, 1.8, 0.2]} mat={plaster} />
      <group position={[lerp(-1.4, 0.4, gate), 0, 6.6]}>
        {Array.from({length: 13}, (_, i) => (
          <Box key={i} p={[-0.9 + i * 0.15, 0.85, 0]} s={[0.03, 1.6, 0.03]} mat={plain('#2a2a2c', 0.4)} />
        ))}
        <Box p={[0, 1.62, 0]} s={[1.9, 0.06, 0.05]} mat={plain('#2a2a2c', 0.4)} />
        <Box p={[0, 0.1, 0]} s={[1.9, 0.06, 0.05]} mat={plain('#2a2a2c', 0.4)} />
      </group>
      <group position={[0.9, 1.0, 6.68]}>
        <mesh material={plain('#b8984e', 0.35)}>
          <boxGeometry args={[0.07, 0.08, 0.03]} />
        </mesh>
        {Array.from({length: 6}, (_, i) => (
          <mesh key={i} material={plain('#8a8a8c', 0.4)} position={[-0.06 + i * 0.02, 0.06 + Math.sin(i) * 0.01, 0]} rotation={[0, 0, i % 2 ? 0 : Math.PI / 2]}>
            <torusGeometry args={[0.012, 0.004, 6, 10]} />
          </mesh>
        ))}
      </group>
      <SpiritHouse p={[2.6, 0, 5.2]} rotY={-0.6} />
      <mesh material={plain('#6a3a2a', 0.8)} position={[-2.5, 0.3, 4.7]}>
        <cylinderGeometry args={[0.26, 0.2, 0.6, 16]} />
      </mesh>

      {/* ---- the house: walls with the front door, the roof */}
      <Box p={[-1.85, H / 2, 2.4]} s={[2.9, H, 0.18]} mat={plaster} />
      <Box p={[2.0, H / 2, 2.4]} s={[3.1, H, 0.18]} mat={plaster} />
      <Box p={[0, 2.4, 2.4]} s={[1.0, H - 2.12, 0.18]} mat={plaster} />
      <Box p={[-3.35, H / 2, -1.6]} s={[0.12, H, 8.2]} mat={plaster} />
      <Box p={[3.6, H / 2, 1.4]} s={[0.12, H, 2.0]} mat={plaster} />
      <Box p={[3.6, H / 2, -1.25]} s={[0.12, H, 1.5]} mat={plaster} />
      <Box p={[3.6, 0.4, 0.5]} s={[0.12, 0.8, 1.2]} mat={plaster} />
      <Box p={[3.6, 2.35, 0.5]} s={[0.12, 0.7, 1.2]} mat={plaster} />
      <Box p={[0.1, 3.1, -1.6]} s={[7.6, 0.12, 8.6]} r={[0, 0, 0]} mat={plain('#5a2a22', 0.8)} />
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0.1, H, 0.4]} material={plain('#b0a898', 0.95)}>
        <planeGeometry args={[6.9, 4.0]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.1, 0.005, 0.4]} material={tile} receiveShadow>
        <planeGeometry args={[6.9, 4.0]} />
      </mesh>
      {/* the front door with its sliding bolt (inside face) */}
      <group position={[0, 0, 2.4]}>
        <DoorLeaf w={0.95} hinge={-1} open={0} color="#5a3a24" />
        <Box p={[0.2 + 0.12 * bolt, 1.2, -0.045]} s={[0.18, 0.025, 0.025]} mat={plain('#b8984e', 0.35)} />
        <Box p={[0.42, 1.2, -0.045]} s={[0.05, 0.06, 0.03]} mat={plain('#8a7a5a', 0.4)} />
      </group>
      {/* the window in the east wall, wooden shutters that close from inside */}
      <group position={[3.52, 1.4, 0.5]}>
        {[-1, 1].map((sd) => (
          <group key={sd} position={[0, 0, sd * 0.6]} rotation={[0, -sd * (1 - shut) * 1.3, 0]}>
            <Box p={[-0.02, 0, -sd * 0.3]} s={[0.04, 1.1, 0.6]} mat={wood} />
            {Array.from({length: 8}, (_, k) => (
              <Box key={k} p={[-0.045, -0.45 + k * 0.13, -sd * 0.3]} s={[0.012, 0.04, 0.54]} mat={plain('#3a2418', 0.7)} cast={false} />
            ))}
          </group>
        ))}
        <Box p={[-0.05, 0.0, 0.0]} s={[0.03, 0.04, 0.16]} mat={plain('#b8984e', 0.35)} />
        <mesh position={[0.3, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[1.2, 1.1]} />
          <meshBasicMaterial color="#0c1a24" />
        </mesh>
      </group>
      {/* the living room: a low table, a floor mat, the TV cabinet, a calendar, the tube light on the wall */}
      <Box p={[-1.6, 0.2, 0.6]} s={[1.0, 0.04, 0.6]} mat={wood} />
      {[[-2.05, 0.36], [-1.15, 0.36], [-2.05, 0.84], [-1.15, 0.84]].map(([x, z], i) => (
        <Box key={i} p={[x, 0.1, z]} s={[0.05, 0.2, 0.05]} mat={wood} />
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1.6, 0.008, 0.6]} material={plain('#8a6a3a', 0.95)}>
        <planeGeometry args={[2.0, 1.4]} />
      </mesh>
      <Box p={[-2.9, 0.35, -0.6]} s={[0.6, 0.7, 1.4]} mat={wood} />
      <Box p={[-2.9, 0.95, -0.6]} s={[0.12, 0.5, 0.85]} mat={plain('#0c0c0e', 0.3)} />
      <mesh position={[-3.28, 1.6, 1.4]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.36, 0.5]} />
        <meshStandardMaterial color="#e8e2d2" roughness={0.8} />
      </mesh>
      {tube([0, 2.35, -1.5], 0, 0.7)}

      {/* ---- the wall between, with the bedroom door; his bedroom behind it */}
      <Box p={[-1.565, H / 2, DZ]} s={[3.47, H, 0.12]} mat={plaster} />
      <Box p={[2.29, H / 2, DZ]} s={[2.52, H, 0.12]} mat={plaster} />
      {/* the door casing, on both faces of the wall */}
      {[-1, 1].map((f) => (
        <group key={f}>
          <Box p={[BED_DOOR.x - BED_DOOR.w / 2 - 0.03, 1.06, DZ + f * 0.07]} s={[0.06, 2.12, 0.02]} mat={wood} />
          <Box p={[BED_DOOR.x + BED_DOOR.w / 2 + 0.03, 1.06, DZ + f * 0.07]} s={[0.06, 2.12, 0.02]} mat={wood} />
          <Box p={[BED_DOOR.x, 2.15, DZ + f * 0.07]} s={[BED_DOOR.w + 0.12, 0.06, 0.02]} mat={wood} />
        </group>
      ))}
      <Box p={[BED_DOOR.x, 2.4, DZ]} s={[0.9, H - 2.12, 0.12]} mat={plaster} />
      <group position={[BED_DOOR.x, 0, DZ]} rotation={[0, Math.PI, 0]}>
        <DoorLeaf w={BED_DOOR.w} hinge={1} open={0} color="#6a4a32" shake={shake} />
      </group>
      <Box p={[BED_DOOR.x - 0.33, 1.0, DZ - 0.07]} s={[0.012, 0.05, 0.012]} r={[0, 0, lockTurn * Math.PI / 2]} mat={plain('#b8984e', 0.35)} />
      <Box p={[-2.05, H / 2, -3.6]} s={[0.1, H, 4.0]} mat={plaster} />
      <Box p={[2.05, H / 2, -3.6]} s={[0.1, H, 4.0]} mat={plaster} />
      <Box p={[0, H / 2, -5.65]} s={[4.2, H, 0.1]} mat={plaster} />
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, H, -3.6]} material={plain('#a8a090', 0.95)}>
        <planeGeometry args={[4, 4]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, -3.6]} material={tile} receiveShadow>
        <planeGeometry args={[4, 4]} />
      </mesh>
      {/* the bed against the west wall, a patterned blanket, two pillows, the mosquito net */}
      <group position={[-1.3, 0, -3.6]}>
        <Box p={[0, 0.18, 0]} s={[1.4, 0.36, 2.0]} mat={wood} />
        <Box p={[0, 0.42, 0]} s={[1.32, 0.14, 1.92]} mat={plain('#d8d0c0', 0.9)} />
        <Box p={[0.1, 0.5, 0.2]} s={[1.1, 0.05, 1.3]} mat={plain('#3a5a7a', 0.9)} />
        {[-0.3, 0.3].map((x) => (
          <mesh key={x} material={plain('#e8e2d6', 0.9)} position={[x, 0.55, -0.75]} scale={[0.25, 0.07, 0.16]}>
            <sphereGeometry args={[1, 16, 10]} />
          </mesh>
        ))}
        {/* the mosquito net, tied up in a bundle under the ceiling for the night it never got let down */}
        <mesh position={[-0.2, 2.2, 0]} scale={[0.08, 0.2, 0.08]} material={plain('#8e8a80', 1)}>
          <sphereGeometry args={[1, 14, 10]} />
        </mesh>
        <mesh position={[-0.2, 2.5, 0]} material={plain('#8e8a80', 1)}>
          <cylinderGeometry args={[0.006, 0.006, 0.36, 5]} />
        </mesh>
      </group>
      {/* the standing fan, the shelf with his mother's photo and jasmine, a calendar */}
      <group position={[1.55, 0, -5.0]}>
        <mesh material={plain('#d8d8d0', 0.5)} position={[0, 0.05, 0]}>
          <cylinderGeometry args={[0.18, 0.2, 0.06, 20]} />
        </mesh>
        <mesh material={plain('#d8d8d0', 0.5)} position={[0, 0.6, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 1.1, 8]} />
        </mesh>
        <group position={[0, 1.2, 0.05]} rotation={[0, -0.6, 0]}>
          <mesh material={plain('#4a7aa0', 0.5)}>
            <torusGeometry args={[0.2, 0.012, 6, 24]} />
          </mesh>
          {[0, 1, 2].map((k) => (
            <mesh key={k} material={plain('#7aa0c0', 0.6)} rotation={[0, 0, k * 2.09]} position={[0, 0, 0.01]} scale={[0.07, 0.17, 0.01]}>
              <sphereGeometry args={[1, 10, 6]} />
            </mesh>
          ))}
        </group>
      </group>
      <group position={[1.95, 0, -2.6]}>
        <Box p={[-0.1, 1.05, 0]} s={[0.2, 0.03, 0.8]} mat={wood} />
        <group position={[-0.06, 1.23, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <Box p={[0, 0, 0]} s={[0.22, 0.29, 0.02]} mat={plain('#c8a050', 0.4)} />
          <mesh position={[0, 0, 0.012]}>
            <planeGeometry args={[0.18, 0.25]} />
            <meshStandardMaterial map={motherTex()} roughness={0.6} />
          </mesh>
        </group>
        {Array.from({length: 7}, (_, i) => (
          <mesh key={i} material={plain(i % 3 ? '#f2efe2' : '#d84a4a', 0.7)} position={[-0.08, 1.1, 0.25 + Math.sin(i * 0.9) * 0.05 + i * 0.012]}>
            <sphereGeometry args={[0.018, 8, 6]} />
          </mesh>
        ))}
      </group>
      <mesh position={[-1.99, 1.6, -4.9]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[0.35, 0.5]} />
        <meshStandardMaterial color="#e8e2d2" roughness={0.8} />
      </mesh>
      {/* water seeping in under the bedroom door */}
      {seep > 0 && (
        <mesh position={[BED_DOOR.x, 0.01, DZ - 0.05 - seep * 0.55]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.6 + seep * 0.35, 0.2 + seep * 0.7, 1]}>
          <planeGeometry args={[1, 1]} />
          <meshStandardMaterial map={wetTex()} transparent opacity={0.75} color="#3a4650" roughness={0.03} metalness={0.3} depthWrite={false} />
        </mesh>
      )}

      {/* ---- Niran */}
      {shot === 'gate' && <Niran p={[0.3, 0, 6.05]} yaw={0} face="scared" t={t} pose={{armL: -1.0, armR: -1.0, elbowL: -0.2, elbowR: -0.2, headPitch: 0.1}} />}
      {shot === 'door' && <Niran p={[0.15, 0, 1.85]} yaw={0} face="scared" t={t} pose={{armR: -1.25, elbowR: -0.45, headPitch: 0.1}} />}
      {shot === 'window' && <Niran p={[2.95, 0, 0.5]} yaw={Math.PI / 2} face="scared" t={t} pose={{armL: -1.3, armR: -1.3, elbowL: -0.25, elbowR: -0.25}} />}
      {shot === 'bedroom' && <Niran p={[BED_DOOR.x - 0.1, 0, DZ - 0.5]} yaw={0} face="scared" t={t} pose={{armR: -1.1, elbowR: -0.5}} />}
      {inBed && (
        <Niran p={NIRAN_BED} yaw={shot === 'knocks' ? 1.2 : Math.PI / 2} face="scared" t={t} pose={{hipY: 0.5, thigh: -1.45, knee: 1.5, spread: 0.1, armR: -1.15, elbowR: -0.7, outR: -0.2, curl: 0.8, headPitch: shot === 'froze' ? 0.1 : 0.25}} />
      )}
      {shot === 'turn' && (
        <Niran p={NIRAN_BED} yaw={lerp(Math.PI / 2 + 0.3, 0.75, easeInOut(clamp((t - shotOf('turn').start - 0.2) / 1.2)))} face="scared" t={t} pose={{hipY: 0.5, thigh: -1.45, knee: 1.5, spread: 0.1, armR: -1.0, elbowR: -0.7, headPitch: 0.0}} />
      )}
      {['voice', 'seep'].includes(shot) && <Niran p={NIRAN_ROOM} yaw={0} face="scared" t={t} pose={{armR: -0.9, elbowR: -0.6}} />}
      {shot === 'stepaway' && (
        <Niran p={[NIRAN_ROOM[0], 0, lerp(NIRAN_ROOM[2], NIRAN_ROOM[2] - 0.7, easeInOut(clamp((t - shotOf('stepaway').start) / 1.0)))]} yaw={0} face="scared" t={t} pose={{walk: -(t * 4), stride: 0.18, armR: -0.9, elbowR: -0.6}} />
      )}
      {/* the photograph: him facing the door; behind him, in the far corner, it -- holding his head */}
      {shot === 'photo' && (
        <group>
          <Niran p={NIRAN_ROOM} yaw={0} face="scared" t={L(43)} pose={{armR: -0.9, elbowR: -0.6}} />
          <Headless p={GHOST_ROOM} yaw={GHOST_ROOM_YAW} t={L(43)} heldOutfit="man" drip={false} />
          <pointLight position={[GHOST_ROOM[0] + 0.6, 1.9, GHOST_ROOM[2] + 0.7]} intensity={0.7} distance={2.2} decay={1.6} color="#a8b8c0" />
        </group>
      )}
      {/* light: a bulb in the bedroom, the tube in the living room, the night outside */}
      <hemisphereLight args={['#3a4450', '#0a0806', 1.1]} />
      <pointLight position={[0, 2.4, -3.6]} intensity={3.2} distance={7} decay={1.3} color="#ffd8a8" castShadow />
      <pointLight position={[0, 2.2, 0.6]} intensity={2.6} distance={6} decay={1.3} color="#d8eee4" />
      <Spot position={[-1.0, 6, 12]} target={[0, 0, 5]} color="#8fb4c8" intensity={14} angle={0.6} penumbra={1} distance={20} decay={1.1} />
      <pointLight position={[0.5, 2.3, 3.0]} intensity={2.4} distance={6} decay={1.4} color="#ffd090" />
      {shot === 'gate' && <pointLight position={[0.0, 2.4, 4.9]} intensity={3.0} distance={5} decay={1.3} color="#ffd090" />}
      {inBed && <pointLight position={[NIRAN_BED[0] + 0.4, 1.05, NIRAN_BED[2] + 0.1]} intensity={0.6} distance={1.6} decay={1.6} color="#b8ccf4" />}
    </group>
  );
};

export const HuaKhatScene: React.FC<{t: number; shot: ShotId; set: SetName}> = ({t, shot, set}) => {
  if (set === 'road') return <Road t={t} shot={shot} />;
  return (
    <>
      <Fog color="#0a0c10" density={0.02} />
      <ThaiHouse t={t} shot={shot} />
    </>
  );
};
export const _keep = {at, StiltHouse, NIRAN_BED};
