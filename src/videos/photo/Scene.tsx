import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect} from 'react';
import * as THREE from 'three';
import {Character} from '../../three/Character';
import {Box, Spot, std} from '../../three/Common';
import {FaceKind, boardsTexture, canvasTexture, paintingTexture} from '../../three/textures';
import {clamp, easeInOut, hash, lerp} from '../../lib/timeline';
import {
  BED, CLOCK, DOOR, FLOOR_PHONE, WOMAN_SCALE, FRIENDS, PHOTO_CAM, POST, Photo, ROOM, SARAH_X, SIT, SetName, ShotId, WOMAN_P1, WOMAN_P2, WOMAN_P5, WOMAN_ROOM, add,
  clockAt, cue, lookAt, runAt, runPos, shotOf,
} from './cues';

type V3 = [number, number, number];
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const mats = new Map<string, THREE.Material>();
const m = (key: string, make: () => THREE.Material) => {
  if (!mats.has(key)) mats.set(key, make());
  return mats.get(key)!;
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

// ============================================================== textures
/** Weathered clapboard: grey-white boards, paint peeling to dark wood, streaks of damp. */
const clapTex = () =>
  canvasTexture(
    'ph-clap',
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#9a968c';
      ctx.fillRect(0, 0, w, h);
      const r = rng(3);
      for (let y = 0; y < h; y += 32) {
        ctx.fillStyle = 'rgba(40,36,30,0.55)';
        ctx.fillRect(0, y + 29, w, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(0, y, w, 6);
      }
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = `rgba(${60 + r() * 30},${48 + r() * 20},${36},${0.35 + r() * 0.4})`;
        const x = r() * w;
        const y = Math.floor(r() * 16) * 32 + 4 + r() * 18;
        ctx.beginPath();
        ctx.ellipse(x, y, 6 + r() * 30, 2 + r() * 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < 40; i++) {
        const x = r() * w;
        const g = ctx.createLinearGradient(x, 0, x, h);
        g.addColorStop(0, 'rgba(30,30,24,0.22)');
        g.addColorStop(1, 'rgba(30,30,24,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 3 + r() * 8, h * (0.3 + r() * 0.6));
      }
    },
    {repeat: [2, 2]},
  );
const shingleTex = () =>
  canvasTexture(
    'ph-shingle',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#2a2724';
      ctx.fillRect(0, 0, w, h);
      const r = rng(5);
      for (let y = 0; y < h; y += 16) {
        for (let x = (y / 16) % 2 ? 10 : 0; x < w; x += 20) {
          if (r() < 0.06) continue; // a missing shingle
          const v = 30 + r() * 25;
          ctx.fillStyle = `rgb(${v},${v - 2},${v - 4})`;
          ctx.fillRect(x + 1, y + 1, 18, 14);
        }
      }
    },
    {repeat: [4, 3]},
  );
const grassTex = () =>
  canvasTexture(
    'ph-grass',
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#3a3e2a';
      ctx.fillRect(0, 0, w, h);
      const r = rng(7);
      for (let i = 0; i < 6000; i++) {
        ctx.strokeStyle = ['#4a4e32', '#2e3222', '#56553a', '#3e3826', '#5a5438'][i % 5];
        const x = r() * w;
        const y = r() * h;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (r() - 0.5) * 4, y - 4 - r() * 8);
        ctx.stroke();
      }
    },
    {repeat: [20, 20]},
  );
const wallpaperTex = () =>
  canvasTexture(
    'ph-wallpaper',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#b9a8b4';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      for (let y = 16; y < h; y += 32)
        for (let x = (y / 32) % 2 ? 16 : 0; x < w; x += 32) {
          ctx.beginPath();
          ctx.arc(x, y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
    },
    {repeat: [6, 3]},
  );
const clockTex = (text: string) =>
  canvasTexture(`ph-clock-${text}`, 256, 112, (ctx, w, h) => {
    ctx.fillStyle = '#060404';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ff2a1a';
    ctx.shadowColor = '#ff2a1a';
    ctx.shadowBlur = 14;
    ctx.font = '700 84px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 4);
    ctx.shadowBlur = 0;
    ctx.font = '700 16px monospace';
    ctx.fillText('AM', w - 26, 24);
  });
/** The phone's screen as seen in the room: dark, a message with a photo, or the lock screen with a notification. */
const screenTex = (mode: 'msg' | 'lock' | 'call') =>
  canvasTexture(`ph-screen-${mode}`, 128, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, mode === 'call' ? '#2b3a4e' : '#1d2740');
    g.addColorStop(1, '#0a0c14');
    ctx.fillStyle = mode === 'msg' ? '#f2f2f4' : g;
    ctx.fillRect(0, 0, w, h);
    if (mode === 'msg') {
      ctx.fillStyle = '#dcdce2';
      ctx.fillRect(0, 0, w, 30);
      ctx.fillStyle = '#e5e5ea';
      ctx.fillRect(12, 60, 80, 100);
      ctx.fillStyle = '#5a5e68';
      ctx.fillRect(18, 66, 68, 88);
    } else if (mode === 'lock') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(34, 40, 60, 18);
      ctx.fillStyle = 'rgba(230,236,245,0.8)';
      ctx.fillRect(10, 96, 108, 34);
    } else {
      ctx.fillStyle = '#8a98aa';
      ctx.beginPath();
      ctx.arc(w / 2, 70, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8402f';
      ctx.beginPath();
      ctx.arc(w / 2, 212, 14, 0, Math.PI * 2);
      ctx.fill();
    }
  });

// ============================================================== the abandoned house
const House: React.FC = () => {
  const clap = m('ph-clapmat', () => new THREE.MeshStandardMaterial({map: clapTex(), roughness: 0.95}));
  const shingle = m('ph-shinglemat', () => new THREE.MeshStandardMaterial({map: shingleTex(), roughness: 0.9}));
  const trim = std('#6e6a62', 0.85);
  const board = m('ph-boardmat', () => new THREE.MeshStandardMaterial({map: boardsTexture(), roughness: 0.9, color: '#8a7a64'}));
  const dark = std('#08080a', 1);
  const W = 8.4;
  const D = 7;
  const z0 = -6.5; // front face
  const windows: [number, number, boolean][] = [
    [-2.6, 1.6, true],
    [2.6, 1.6, true],
    [-2.6, 4.4, false],
    [0, 4.4, true],
    [2.6, 4.4, false],
  ];
  return (
    <group>
      {/* the body of the house, two storeys of clapboard */}
      <Box size={[W, 5.8, D]} position={[0, 2.9, z0 - D / 2]} material={clap} />
      {/* the roof: two steep slopes, shingles missing, a sagging ridge, a broken chimney */}
      {[-1, 1].map((s) => (
        <mesh key={s} material={shingle} position={[(s * W) / 4, 7.2, z0 - D / 2]} rotation={[0, 0, -s * 0.78]} castShadow receiveShadow>
          <boxGeometry args={[6.1, 0.14, D + 0.6]} />
        </mesh>
      ))}
      <mesh material={clap} position={[0, 7.1, z0 + 0.01]}>
        <shapeGeometry args={[new THREE.Shape([new THREE.Vector2(-W / 2, -1.3), new THREE.Vector2(W / 2, -1.3), new THREE.Vector2(0, 2.95)])]} />
      </mesh>
      <Box size={[0.7, 2.2, 0.7]} position={[2.2, 8.1, z0 - 4.5]} material={std('#4a3a32', 0.9)} />
      {/* windows: dark glass, broken panes, boards nailed across the lower ones */}
      {windows.map(([x, y, boarded], i) => (
        <group key={i} position={[x, y, z0 + 0.02]}>
          <Box size={[1.25, 1.65, 0.08]} position={[0, 0, 0]} material={trim} cast={false} />
          <mesh position={[0, 0, 0.05]} material={dark}>
            <planeGeometry args={[1.05, 1.45]} />
          </mesh>
          {/* the jagged hole in the upper-middle window */}
          {i === 3 && (
            <mesh position={[0.1, -0.1, 0.06]} material={std('#3a4048', 0.1, 0.2, {transparent: true, opacity: 0.35})}>
              <shapeGeometry args={[new THREE.Shape([new THREE.Vector2(-0.5, 0.7), new THREE.Vector2(0.4, 0.7), new THREE.Vector2(0.1, 0.2), new THREE.Vector2(0.4, -0.3), new THREE.Vector2(-0.2, 0.05), new THREE.Vector2(-0.5, -0.2)])]} />
            </mesh>
          )}
          <Box size={[0.05, 1.45, 0.04]} position={[0, 0, 0.07]} material={trim} cast={false} />
          <Box size={[1.05, 0.05, 0.04]} position={[0, 0.05, 0.07]} material={trim} cast={false} />
          {boarded &&
            [-0.45, -0.05, 0.38].map((by, k) => (
              <Box key={k} size={[1.4, 0.2, 0.04]} position={[0, by, 0.12]} rotation={[0, 0, (k - 1) * 0.12 + 0.05]} material={board} />
            ))}
          <Box size={[1.4, 0.08, 0.18]} position={[0, -0.86, 0.06]} material={trim} />
        </group>
      ))}
      {/* the porch: a sagging roof on thin posts, a broken railing, three steps, the front door hanging open */}
      <group position={[0, 0, z0]}>
        <Box size={[4.4, 0.25, 2.2]} position={[0, 0.25, 1.1]} material={board} />
        {[0, 1, 2].map((k) => (
          <Box key={k} size={[1.6, 0.16, 0.35]} position={[0, 0.08 + k * 0.0, 2.35 + k * 0.0 - k * 0.3]} material={board} />
        ))}
        <mesh material={shingle} position={[0, 2.95, 1.2]} rotation={[0.22, 0, 0.04]} castShadow>
          <boxGeometry args={[4.8, 0.1, 2.7]} />
        </mesh>
        {[-2.0, -0.7, 0.7, 2.0].map((x, i) => (
          <Box key={x} size={[0.14, 2.6, 0.14]} position={[x, 1.6, 2.1]} rotation={[0, 0, i === 3 ? 0.06 : 0]} material={trim} />
        ))}
        {[-1, 1].map((s) => (
          <group key={s}>
            <Box size={[1.2, 0.07, 0.07]} position={[s * 1.4, 1.05, 2.1]} rotation={[0, 0, s > 0 ? -0.35 : 0]} material={trim} />
            {Array.from({length: 5}, (_, k) => (k === 2 && s > 0 ? null : <Box key={k} size={[0.05, 0.6, 0.05]} position={[s * (0.9 + k * 0.25), 0.7, 2.1]} material={trim} />))}
          </group>
        ))}
        {/* the doorway: black inside, the door swung half open */}
        <mesh position={[0, 1.4, 0.03]} material={dark}>
          <planeGeometry args={[1.0, 2.2]} />
        </mesh>
        <group position={[-0.5, 0, 0.05]} rotation={[0, -1.0, 0]}>
          <Box size={[1.0, 2.15, 0.05]} position={[0.5, 1.42, 0]} material={std('#5a4a3e', 0.85)} />
        </group>
      </group>
    </group>
  );
};

const DeadTree: React.FC<{p: V3; s?: number}> = ({p, s = 1}) => {
  const bark = std('#2a2420', 0.95);
  const branches = (depth: number, len: number, seed: number): React.ReactNode =>
    depth === 0
      ? null
      : [0, 1, 2].map((k) => {
          const a = (k - 1) * 0.55 + (hash(seed + k) - 0.5) * 0.4;
          const yaw = hash(seed * 3 + k) * 6;
          return (
            <group key={k} position={[0, len, 0]} rotation={[0, yaw, a]}>
              <mesh material={bark} position={[0, len * 0.35, 0]} castShadow>
                <cylinderGeometry args={[0.02 * depth, 0.035 * depth, len * 0.7, 6]} />
              </mesh>
              {branches(depth - 1, len * 0.7, seed * 2 + k)}
            </group>
          );
        });
  return (
    <group position={p} scale={s}>
      <mesh material={bark} position={[0, 1.5, 0]} castShadow>
        <cylinderGeometry args={[0.12, 0.2, 3, 8]} />
      </mesh>
      <group position={[0, 1.5, 0]}>{branches(3, 1.5, 7)}</group>
    </group>
  );
};

/** The yard: long grass, a dirt path, a broken picket fence (the phone sits on one of its posts), a rusty mailbox. */
const Yard: React.FC<{t: number; phoneOn: boolean}> = ({t, phoneOn}) => {
  const grass = m('ph-grassmat', () => new THREE.MeshStandardMaterial({map: grassTex(), roughness: 1}));
  const wood = std('#6a645a', 0.9);
  // the phone's timer light: blinking twice a second (each blink held 15 frames)
  const blink = t < cue.flash && Math.floor(t * 2) % 2 === 0;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={grass} receiveShadow>
        <planeGeometry args={[160, 160]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]} material={std('#4a4034', 1)} receiveShadow>
        <planeGeometry args={[1.6, 11]} />
      </mesh>
      {/* clumps of long grass and weeds */}
      {Array.from({length: 90}, (_, i) => {
        const x = (hash(i * 2.3) - 0.5) * 22;
        const z = -6 + hash(i * 3.1) * 14;
        if (Math.abs(x) < 1.4 && z > -6 && z < 4.5) return null;
        return (
          <mesh key={i} material={std(['#3e4228', '#4a4a30', '#36321e'][i % 3], 1)} position={[x, 0.18, z]} scale={[0.25 + hash(i) * 0.25, 0.22 + hash(i * 5) * 0.3, 0.25]}>
            <coneGeometry args={[1, 1.6, 5]} />
          </mesh>
        );
      })}
      {/* the fence: grey pickets, some missing, the gate gone */}
      {Array.from({length: 26}, (_, k) => {
        const x = -6.5 + k * 0.5;
        if (Math.abs(x) < 0.9 || k % 7 === 3) return null;
        return <Box key={k} size={[0.08, 0.9 - (k % 5 === 1 ? 0.25 : 0), 0.04]} position={[x, 0.45, 4.0]} rotation={[0, 0, (hash(k) - 0.5) * 0.15]} material={wood} />;
      })}
      <Box size={[13, 0.07, 0.05]} position={[0, 0.65, 4.03]} material={wood} />
      {/* the post the phone stands on */}
      <Box size={[0.12, 1.32, 0.12]} position={[POST[0], 0.66, POST[2]]} material={wood} />
      {phoneOn && (
        <group position={[POST[0], 1.4, POST[2] - 0.02]} rotation={[0, Math.PI, 0]}>
          <Box size={[0.075, 0.155, 0.01]} position={[0, 0, 0]} material={std('#1c1d22', 0.35, 0.5)} />
          <mesh position={[0.02, 0.055, -0.006]}>
            <sphereGeometry args={[0.006, 8, 6]} />
            <meshBasicMaterial color={blink ? '#ff3a1a' : '#300806'} toneMapped={false} />
          </mesh>
        </group>
      )}
      <group position={[-1.6, 0, 3.9]}>
        <Box size={[0.08, 1.1, 0.08]} position={[0, 0.55, 0]} material={wood} />
        <Box size={[0.22, 0.2, 0.42]} position={[0, 1.15, 0]} material={std('#5a3a2a', 0.6, 0.4)} />
      </group>
      <DeadTree p={[-5.2, 0, -3.2]} s={1.6} />
      <DeadTree p={[6.2, 0, -1.8]} s={1.3} />
      {/* far trees: a dark line under the dusk sky */}
      {Array.from({length: 30}, (_, i) => (
        <mesh key={i} material={std('#14161a', 1)} position={[-40 + i * 2.8, 3 + hash(i) * 3, -30 - hash(i * 3) * 10]} scale={[2.4, 4 + hash(i * 7) * 4, 2.4]}>
          <sphereGeometry args={[1, 10, 8]} />
        </mesh>
      ))}
    </group>
  );
};

/** The four friends and the woman, for each moment at the house. */
const AtHouse: React.FC<{t: number; shot: ShotId; photo?: Photo}> = ({t, shot, photo}) => {
  const posing = photo === 'P1' || photo === 'P2' || photo === 'P5' || shot === 'house';
  const flashOn = shot === 'house' && t >= cue.flash && t < cue.flash + 0.14;
  const faceOf = (name: string): FaceKind => {
    if (shot === 'laugh') return 'laugh';
    if (shot === 'puzzled') return 'worried';
    if (shot === 'sarah') return name === 'Sarah' ? (t > shotOf('sarah').start + 0.6 ? 'scared' : 'worried') : 'worried';
    return name === 'Mia' || name === 'Leo' ? 'laugh' : 'calm';
  };
  const woman = photo === 'P1' || photo === 'P2' || photo === 'P5' || flashOn;
  const wPos = photo === 'P2' ? WOMAN_P2 : photo === 'P5' ? WOMAN_P5 : WOMAN_P1;
  const veiled = photo === 'P1' || flashOn;
  return (
    <group>
      {posing &&
        FRIENDS.map((f) => {
          if (photo === 'P5' && f.name === 'Sarah') return null;
          return (
            <Character
              key={f.name}
              outfit={f.outfit}
              face={faceOf(f.name)}
              faceHi
              position={[f.x, 0, 0]}
              rotationY={0}
              armL={f.name === 'Jake' ? -0.1 : 0.05}
              armR={f.name === 'Mia' ? -0.15 : 0.05}
              armROut={f.name === 'Leo' ? 0.25 : 0}
              armLOut={f.name === 'Leo' ? 0.25 : 0}
              headRoll={f.name === 'Mia' ? 0.12 : f.name === 'Leo' ? -0.08 : 0}
              breathe={shot === 'house' ? t + f.x : 0}
            />
          );
        })}
      {shot === 'puzzled' || shot === 'laugh' ? (
        // crowded round Jake's phone
        <group>
          {[
            ['Mia', [-0.55, 0, 0.45], 0.55],
            ['Sarah', [-0.15, 0, 0.0], 0.2],
            ['Leo', [0.55, 0, 0.05], -0.35],
            ['Jake', [0.25, 0, 0.55], -0.9],
          ].map(([name, p, yaw]) => {
            const f = FRIENDS.find((x) => x.name === name)!;
            const jake = name === 'Jake';
            const shake = shot === 'laugh' ? Math.sin(Math.floor(t * 15) * 2.3 + f.x * 9) * 0.01 : 0;
            return (
              <Character
                key={f.name}
                outfit={f.outfit}
                face={faceOf(f.name)}
                faceHi
                position={add(p as V3, [0, shake, 0])}
                rotationY={yaw as number}
                headPitch={shot === 'puzzled' ? 0.35 : 0.05}
                armR={jake ? -1.05 : 0.05}
                armROut={jake ? -0.3 : 0}
                breathe={t + f.x}
                inHandR={
                  jake ? (
                    <group position={[0, -0.53, 0.075]} rotation={[Math.PI / 2 - 0.35, Math.PI, 0]}>
                      <Box size={[0.08, 0.165, 0.011]} material={std('#1c1d22', 0.35, 0.5)} />
                      <mesh position={[0, 0, 0.006]}>
                        <planeGeometry args={[0.072, 0.155]} />
                        <meshBasicMaterial color="#c8c8cc" toneMapped={false} />
                      </mesh>
                      <pointLight position={[0, 0.02, 0.12]} intensity={0.5} distance={1.4} decay={1.6} color="#d8e6ff" />
                    </group>
                  ) : undefined
                }
              />
            );
          })}
        </group>
      ) : null}
      {shot === 'sarah' &&
        FRIENDS.map((f) => (
          <Character key={f.name} outfit={f.outfit} face={faceOf(f.name)} faceHi position={[f.x, 0, 0]} rotationY={f.name === 'Sarah' ? 0.15 : 0} headPitch={f.name === 'Sarah' ? 0.05 : 0.3} breathe={t + f.x} />
        ))}
      {/* the woman in white: behind Sarah, her hand on Sarah's shoulder; closer; then in Sarah's place */}
      {woman && (
        <group scale={WOMAN_SCALE}>
        <Character
          outfit="lady"
          face={veiled ? 'blank' : 'grin'}
          faceHi
          veil={veiled}
          position={[wPos[0] / WOMAN_SCALE, 0, wPos[2] / WOMAN_SCALE]}
          rotationY={photo === 'P2' ? 0.12 : 0}
          armR={0.02}
          armROut={0}
          armL={0.02}
          hunch={photo === 'P2' ? 0.22 : 0}
          neckRoll={photo === 'P2' ? -0.22 : photo === 'P5' ? 0.12 : 0}
          headRoll={photo === 'P2' ? -0.1 : 0}
          faceGlow={-0.75}
          breathe={0}
        />
        </group>
      )}
      {woman && photo !== 'P5' && <ReachingArm from={[wPos[0] + 0.25 * WOMAN_SCALE, 1.22 * WOMAN_SCALE, wPos[2]]} to={[SARAH_X - 0.2, 1.3, -0.05]} />}
    </group>
  );
};

/** Her arm reaching forward from behind, the long pale hand resting on top of Sarah's shoulder, fingers over the front. */
const ReachingArm: React.FC<{from: V3; to: V3}> = ({from, to}) => {
  const a = new THREE.Vector3(...from);
  const b = new THREE.Vector3(...to);
  const d = b.clone().sub(a);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  const mid = a.clone().add(b).multiplyScalar(0.5);
  const sleeve = std('#e6e1d4', 0.95);
  const skin = std('#cfcfc9', 0.5);
  return (
    <group>
      <mesh position={mid} quaternion={q} material={sleeve} castShadow>
        <capsuleGeometry args={[0.062, d.length(), 6, 14]} />
      </mesh>
      {/* the hand: a long palm on the shoulder, four thin fingers curling over its front */}
      <group position={to}>
        <mesh material={skin} position={[0, 0.0, 0.03]} scale={[0.06, 0.025, 0.08]} castShadow>
          <sphereGeometry args={[1, 16, 10]} />
        </mesh>
        {[-0.045, -0.015, 0.015, 0.045].map((x, i) => (
          <group key={i} position={[x, -0.005, 0.09]} rotation={[0.9, 0, 0]}>
            <mesh material={skin} position={[0, -0.05, 0]} castShadow>
              <capsuleGeometry args={[0.011, 0.09 - Math.abs(i - 1.5) * 0.01, 4, 8]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
};

// ============================================================== Sarah's bedroom
const Bedroom: React.FC<{t: number; shot: ShotId; photo?: Photo}> = ({t, shot, photo}) => {
  const {W, D, H} = ROOM;
  const wall = m('ph-wallmat', () => new THREE.MeshStandardMaterial({map: wallpaperTex(), roughness: 0.95}));
  const floor = m('ph-floormat', () => new THREE.MeshStandardMaterial({map: boardsTexture(), roughness: 0.8, color: '#9a8470'}));
  const sheet = std('#e7dfe6', 0.9);
  const duvet = std('#b58aa0', 0.95);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={floor} receiveShadow>
        <planeGeometry args={[W, D]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, H, 0]} material={std('#5a5460', 0.95)}>
        <planeGeometry args={[W, D]} />
      </mesh>
      <mesh position={[-0.6, H - 0.04, 0.9]} material={std('#d8d4cc', 0.7)}>
        <cylinderGeometry args={[0.16, 0.18, 0.05, 28]} />
      </mesh>
      {/* walls: north (bed), east (desk), west (window), south (door) */}
      <Box size={[W, H, 0.1]} position={[0, H / 2, -D / 2 - 0.05]} material={wall} />
      <Box size={[0.1, H, D]} position={[W / 2 + 0.05, H / 2, 0]} material={wall} />
      {/* west wall with a window */}
      <Box size={[0.1, H, 1.2]} position={[-W / 2 - 0.05, H / 2, -1.65]} material={wall} />
      <Box size={[0.1, H, 1.9]} position={[-W / 2 - 0.05, H / 2, 1.3]} material={wall} />
      <Box size={[0.1, 0.9, 1.4]} position={[-W / 2 - 0.05, 0.45, -0.35]} material={wall} />
      <Box size={[0.1, 0.6, 1.4]} position={[-W / 2 - 0.05, H - 0.3, -0.35]} material={wall} />
      <mesh position={[-W / 2 - 0.4, 1.4, -0.35]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[3, 2]} />
        <meshBasicMaterial color="#1a2238" toneMapped={false} />
      </mesh>
      {/* curtains, half drawn, lit by the moon */}
      {[-1, 1].map((s) => (
        <mesh key={s} material={std('#5a4a6a', 0.95)} position={[-W / 2 + 0.06, 1.35, -0.35 + s * 0.6]} scale={[0.05, 1.0, 0.25]}>
          <boxGeometry args={[1, 2.0, 1]} />
        </mesh>
      ))}
      {/* south wall with the door to the hallway (open) */}
      <Box size={[W / 2 + DOOR[0] - 0.5, H, 0.1]} position={[(-W / 2 + DOOR[0] - 0.5) / 2, H / 2, D / 2 + 0.05]} material={wall} />
      <Box size={[W / 2 - DOOR[0] - 0.5, H, 0.1]} position={[(W / 2 + DOOR[0] + 0.5) / 2, H / 2, D / 2 + 0.05]} material={wall} />
      <Box size={[1.0, H - 2.1, 0.1]} position={[DOOR[0], 2.1 + (H - 2.1) / 2, D / 2 + 0.05]} material={wall} />
      <group position={[DOOR[0] + 0.5, 0, D / 2 - 0.02]} rotation={[0, -1.3, 0]}>
        <Box size={[0.95, 2.08, 0.04]} position={[-0.47, 1.04, 0]} material={std('#e4e0d8', 0.6)} />
      </group>
      <mesh position={[DOOR[0], 1.05, D / 2 + 0.6]}>
        <boxGeometry args={[1.2, 2.2, 1]} />
        <meshStandardMaterial color="#0c0c10" side={THREE.BackSide} />
      </mesh>
      {/* the bed: frame, mattress, pink duvet, pillows, a stuffed bear */}
      <group position={[BED.x, 0, BED.z]}>
        <Box size={[BED.wid, 0.32, BED.len]} position={[0, 0.16, 0]} material={std('#e8e2da', 0.7)} />
        <Box size={[BED.wid - 0.06, 0.2, BED.len - 0.06]} position={[0, 0.42, 0]} material={sheet} />
        <Box size={[BED.wid + 0.08, 1.0, 0.08]} position={[0, 0.6, -BED.len / 2 - 0.02]} material={std('#e8e2da', 0.7)} />
        <mesh position={[0, 0.6, 0.35]} scale={[BED.wid * 0.52, 0.1, 0.72]} material={duvet} castShadow receiveShadow>
          <sphereGeometry args={[1, 28, 16]} />
        </mesh>
        <Box size={[BED.wid + 0.04, 0.1, 1.3]} position={[0, 0.55, 0.32]} material={duvet} />
        {[-0.32, 0.32].map((x) => (
          <mesh key={x} position={[x, 0.6, -0.82]} scale={[0.27, 0.07, 0.15]} material={std('#f2eef0', 0.9)}>
            <sphereGeometry args={[1, 18, 10]} />
          </mesh>
        ))}
        <group position={[0.48, 0.6, -0.5]} rotation={[0, -0.5, 0]}>
          <mesh material={std('#8a5a3a', 1)} position={[0, 0.08, 0]} scale={[0.09, 0.11, 0.07]}>
            <sphereGeometry args={[1, 14, 10]} />
          </mesh>
          <mesh material={std('#8a5a3a', 1)} position={[0, 0.24, 0]} scale={0.07}>
            <sphereGeometry args={[1, 14, 10]} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} material={std('#8a5a3a', 1)} position={[s * 0.05, 0.3, 0]} scale={0.025}>
              <sphereGeometry args={[1, 8, 6]} />
            </mesh>
          ))}
        </group>
      </group>
      {/* nightstand: lamp (off), the digital clock, a glass of water, the charging cable */}
      <group position={[CLOCK[0], 0, CLOCK[2]]}>
        <Box size={[0.42, 0.5, 0.38]} position={[0, 0.25, 0]} material={std('#e8e2da', 0.7)} />
        <Box size={[0.2, 0.09, 0.07]} position={[0, 0.555, 0]} material={std('#0c0c0e', 0.4)} />
        <mesh position={[0, 0.555, 0.0355]}>
          <planeGeometry args={[0.18, 0.075]} />
          <meshBasicMaterial map={clockTex(clockAt(t))} toneMapped={false} />
        </mesh>
        <pointLight position={[0, 0.58, 0.2]} intensity={0.09} distance={1.3} decay={2} color="#ff3a20" />
        <mesh position={[-0.12, 0.54, -0.08]} material={std('#e8e4dc', 0.6)}>
          <cylinderGeometry args={[0.05, 0.06, 0.06, 16]} />
        </mesh>
        <mesh position={[-0.12, 0.72, -0.08]} material={std('#f0e8d8', 0.9, 0, {side: THREE.DoubleSide})}>
          <cylinderGeometry args={[0.07, 0.11, 0.14, 20, 1, true]} />
        </mesh>
        <mesh position={[0.13, 0.56, -0.08]} material={std('#a8c0d0', 0.05, 0, {transparent: true, opacity: 0.35})}>
          <cylinderGeometry args={[0.03, 0.028, 0.11, 14]} />
        </mesh>
      </group>
      {/* the desk, a chair, a laptop; posters and fairy lights (off) */}
      <group position={[W / 2 - 0.32, 0, 1.0]}>
        <Box size={[0.6, 0.04, 1.2]} position={[0, 0.74, 0]} material={std('#e8e2da', 0.6)} />
        {[[-0.26, -0.56], [-0.26, 0.56], [0.26, -0.56], [0.26, 0.56]].map(([x, z], i) => (
          <Box key={i} size={[0.04, 0.72, 0.04]} position={[x, 0.36, z]} material={std('#c8c2ba', 0.5)} />
        ))}
        <Box size={[0.24, 0.02, 0.34]} position={[0.02, 0.77, 0.1]} rotation={[0, 0.2, 0]} material={std('#b8bcc4', 0.35, 0.7)} />
        <group position={[-0.5, 0, 0.1]} rotation={[0, 1.5, 0]}>
          <Box size={[0.44, 0.05, 0.44]} position={[0, 0.46, 0]} material={std('#d8d2ca', 0.6)} />
          <Box size={[0.44, 0.5, 0.05]} position={[0, 0.75, -0.2]} material={std('#d8d2ca', 0.6)} />
        </group>
      </group>
      {[[W / 2 - 0.02, 1.6, 0.9, -Math.PI / 2, 3], [-0.2, 1.65, -D / 2 + 0.02, 0, 5], [0.95, 1.7, -D / 2 + 0.02, 0, 6]].map(([x, y, z, r, v], i) => (
        <group key={i} position={[x, y, z]} rotation={[0, r, 0]}>
          <Box size={[0.48, 0.62, 0.02]} material={std('#1a1a1c', 0.6)} />
          <mesh position={[0, 0, 0.012]}>
            <planeGeometry args={[0.44, 0.58]} />
            <meshStandardMaterial map={paintingTexture(v)} roughness={0.7} />
          </mesh>
        </group>
      ))}
      {Array.from({length: 16}, (_, k) => (
        <mesh key={k} position={[-0.2 + k * 0.13, H - 0.12 - Math.sin((k / 15) * Math.PI) * 0.12, -D / 2 + 0.05]}>
          <sphereGeometry args={[0.012, 6, 4]} />
          <meshStandardMaterial color="#d8c8a0" roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[-0.2, 0.006, 0.0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[0.95, 40]} />
        <meshStandardMaterial color="#c8b8c8" roughness={1} />
      </mesh>
      {/* closet doors in the east wall */}
      <group position={[W / 2 - 0.01, 0, -0.9]}>
        <Box size={[0.04, 2.1, 1.2]} position={[0, 1.05, 0]} material={std('#ece6de', 0.6)} cast={false} />
        <Box size={[0.03, 2.1, 0.02]} position={[-0.02, 1.05, 0]} material={std('#b8b2a8', 0.6)} cast={false} />
      </group>
      <People t={t} shot={shot} photo={photo} />
    </group>
  );
};

/** Her phone, in her hand (the hand's frame: +y runs up the arm), its screen lit towards her face. */
const Phone: React.FC<{t: number; mode: 'msg' | 'lock' | 'call'; on: boolean}> = ({t, mode, on}) => {
  const buzz = t >= cue.received - 0.05 && t < cue.received + 0.4 ? Math.sin(t * 2 * Math.PI * 30) * 0.002 : 0;
  return (
    <group position={[buzz, -0.53, 0.075]} rotation={[Math.PI / 2 - 0.35, Math.PI, 0]}>
      <Box size={[0.08, 0.165, 0.011]} material={std('#e4d4d8', 0.35, 0.3)} />
      <mesh position={[0, 0, 0.006]}>
        <planeGeometry args={[0.072, 0.155]} />
        <meshBasicMaterial map={screenTex(mode)} color={on ? '#ffffff' : '#060608'} toneMapped={false} />
      </mesh>
      {on && <pointLight position={[0, 0.02, 0.12]} intensity={0.75} distance={1.6} decay={1.6} color="#d8e6ff" />}
    </group>
  );
};

const People: React.FC<{t: number; shot: ShotId; photo?: Photo}> = ({t, shot, photo}) => {
  const dropped = t >= cue.dropped;
  const asleep = photo === 'P4';
  const gone = shot === 'clock' || (shot === 'run' && runAt(t) > 0.02);
  const mode: 'msg' | 'lock' | 'call' = t >= cue.called && t < cue.arrived - 0.3 ? 'call' : t >= cue.received ? 'msg' : 'lock';
  const phoneOn = t >= cue.received - 0.05;
  let face: FaceKind = 'calm';
  if (t >= cue.received) face = 'worried';
  if (t >= cue.closer || photo === 'P3') face = 'scared';
  if (photo === 'P3') face = 'worried';
  const headYaw = shot === 'look' ? lookAt(t) : 0;
  const headPitch = shot === 'ceiling' ? -0.75 * easeInOut(clamp((t - shotOf('ceiling').start) / 0.8)) : shot === 'look' || shot === 'empty' ? 0 : 0.25;
  // her dropped phone: falls from her hand to the rug, then lies face up
  const fall = clamp((t - cue.dropped) / 0.42);
  const fallPos: V3 = [lerp(0.28, FLOOR_PHONE[0], fall), lerp(1.0, FLOOR_PHONE[1], fall * fall), lerp(-0.95, FLOOR_PHONE[2], fall)];
  const bounce = fall >= 1 ? Math.max(0, Math.sin((t - cue.dropped - 0.42) * 18) * 0.02 * Math.exp(-(t - cue.dropped - 0.42) * 8)) : 0;
  const floorOn = t >= cue.notif - 0.05;
  return (
    <group>
      {asleep ? (
        // asleep on her back, the duvet to her chest (seen from above)
        <group position={[SIT[0], 0.6, -0.45]} rotation={[-Math.PI / 2, 0, 0]}>
          <Character outfit="tenant" face="sleepwalk" faceHi noLongHair position={[0, 0, 0]} armL={0.05} armR={0.05} breathe={t} />
        </group>
      ) : (
        !gone &&
        shot !== 'run' && (
          <group position={SIT}>
            <Character
              outfit="tenant"
              face={face}
              faceHi
              sit
              armR={dropped ? -0.3 : -1.05}
              armROut={-0.32}
              armL={-0.15}
              headPitch={headPitch}
              headYaw={headYaw}
              breathe={t * (t > cue.arrived ? 1.8 : 1)}
              inHandR={dropped ? undefined : <Phone t={t} mode={mode} on={phoneOn} />}
            />
          </group>
        )
      )}
      {asleep && <Box size={[BED.wid + 0.04, 0.16, 1.25]} position={[BED.x, 0.6, BED.z + 0.4]} material={std('#b58aa0', 0.95)} />}
      {/* running out of the room */}
      {shot === 'run' && (() => {
        const u = runAt(t);
        const p = runPos(u);
        const nxt = runPos(Math.min(1, u + 0.02));
        const yaw = Math.atan2(nxt[0] - p[0], nxt[2] - p[2]);
        return u <= 0.02 ? (
          <group position={SIT}>
            <Character outfit="tenant" face="scared" faceHi sit armR={-0.3} armL={-0.15} breathe={t * 2} />
          </group>
        ) : (
          <Character outfit="tenant" face="scared" faceHi position={p} rotationY={yaw} walk={t * 16} stride={0.7} armR={-0.3} armL={-0.3} breathe={t * 2} />
        );
      })()}
      {dropped && !asleep && (
        <group position={fall < 1 ? fallPos : [FLOOR_PHONE[0], FLOOR_PHONE[1] + bounce, FLOOR_PHONE[2]]} rotation={[lerp(0, -Math.PI / 2 - Math.PI * 2, fall), 0, lerp(0, 0.5, fall)]}>
          <Box size={[0.08, 0.165, 0.011]} material={std('#e4d4d8', 0.35, 0.3)} />
          <mesh position={[0, 0, 0.006]}>
            <planeGeometry args={[0.072, 0.155]} />
            <meshBasicMaterial map={screenTex(floorOn ? 'lock' : 'msg')} color={floorOn ? '#c4c8d4' : '#9a9ca4'} toneMapped={false} />
          </mesh>
          <pointLight position={[0, 0, 0.15]} intensity={floorOn ? 0.32 : 0.2} distance={1.2} decay={1.8} color="#d8e6ff" />
        </group>
      )}
      {/* the woman, in the third photograph: in the corner, facing the door, smiling */}
      {photo === 'P3' && <Character outfit="lady" face="grin" faceHi position={WOMAN_ROOM} rotationY={Math.atan2(-1.15 - WOMAN_ROOM[0], 2.0 - WOMAN_ROOM[2])} armL={0.02} armR={0.02} faceGlow={-0.75} breathe={0} />}
    </group>
  );
};

// ============================================================== the whole scene
export const PhotoScene: React.FC<{t: number; shot: ShotId; set: SetName; photo?: Photo}> = ({t, shot, set, photo}) => {
  if (set === 'black') return <Atmos color="#000000" density={0} />;
  // a photograph taken with a flash: a hard white light from the camera, falling off fast
  const flash = !!photo || (shot === 'house' && t >= cue.flash && t < cue.flash + 0.14);
  if (set === 'house') {
    const flashPos = PHOTO_CAM.pos;
    return (
      <group>
        <Atmos color="#3a3846" density={flash ? 0.03 : 0.035} />
        <SkyDome />
        <House />
        <Yard t={t} phoneOn={shot === 'house'} />
        <AtHouse t={t} shot={shot} photo={photo} />
        {/* dusk: a cold grey sky, the last light low in the west */}
        <hemisphereLight args={['#7a7c98', '#2a2620', flash ? 0.55 : 1.25]} />
        <directionalLight position={[-12, 5, 6]} intensity={flash ? 0.4 : 1.1} color="#c89a88" castShadow shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10} />
        {flash && <pointLight position={flashPos} intensity={14} distance={14} decay={1.6} color="#f4f6ff" castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} />}
      </group>
    );
  }
  return (
    <group>
      <Atmos color="#06060a" density={0} />
      <Bedroom t={t} shot={shot} photo={photo} />
      <hemisphereLight args={['#4a5070', '#18141a', flash ? 0.35 : shot === 'ceiling' || shot === 'run' || shot === 'look' || shot === 'empty' ? 1.6 : 1.1]} />
      {(shot === 'ceiling' || shot === 'run') && <pointLight position={[-1.2, 2.0, 2.8]} intensity={1.6} distance={6} decay={1.4} color="#ffd8a8" />}
      {shot === 'ceiling' && <pointLight position={[0.4, 1.2, -0.6]} intensity={2.2} distance={4} decay={1.5} color="#8aa0d0" />}
      {/* moonlight through the window */}
      <Spot position={[-ROOM.W / 2 - 1.5, 2.4, -0.35]} target={[0.6, 0.4, -0.8]} angle={0.55} penumbra={0.7} intensity={flash ? 6 : 14} distance={8} decay={1.3} color="#8aa0d0" shadow />
      {flash && photo === 'P3' && <pointLight position={[-1.1, 1.6, 1.95]} intensity={7} distance={8} decay={1.6} color="#f4f6ff" castShadow />}
      {flash && photo === 'P4' && <pointLight position={[0.6, 2.38, -1.15]} intensity={4.5} distance={5} decay={1.7} color="#f4f6ff" />}
    </group>
  );
};

/** Dusk sky: grey-violet, a smear of dull light low in the west. */
const SkyDome: React.FC = () => {
  const tex = canvasTexture('ph-sky', 64, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#12141e');
    g.addColorStop(0.45, '#3a3a50');
    g.addColorStop(0.62, '#6a5a64');
    g.addColorStop(0.7, '#3a3846');
    g.addColorStop(1, '#3a3846');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  return (
    <mesh scale={100} renderOrder={-10}>
      <sphereGeometry args={[1, 32, 16]} />
      <meshBasicMaterial map={tex} side={THREE.BackSide} fog={false} depthWrite={false} />
    </mesh>
  );
};

export const _keep = {SARAH_X, WOMAN_P1};
