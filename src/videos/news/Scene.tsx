import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect} from 'react';
import * as THREE from 'three';
import {Character} from '../../three/Character';
import {Box, Spot, glow, std} from '../../three/Common';
import {FaceKind, boardsTexture, brickTexture, canvasTexture, cityTexture, paintingTexture} from '../../three/textures';
import {clamp, hash, lerp} from '../../lib/timeline';
import {BED, DOOR, PORTRAIT, ROOM, SHADOW, SHADOW_FRAME, SIT, SIT_YAW, STAND, ShotId, WATER, WINDOW, add, cue, isPortrait, turnAt} from './cues';

type V3 = [number, number, number];
const {W, D, H} = ROOM;
const mats = new Map<string, THREE.Material>();
const m = (key: string, make: () => THREE.Material) => {
  if (!mats.has(key)) mats.set(key, make());
  return mats.get(key)!;
};

// ============================================================== textures
/** Plain painted plaster, a faint roller texture. */
const wallTex = () =>
  canvasTexture(
    'nw-wall',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#5a5d66';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 2200; i++) {
        const v = 80 + Math.floor(hash(i * 3.1) * 30);
        ctx.fillStyle = `rgba(${v},${v},${v + 6},0.05)`;
        ctx.fillRect(hash(i * 1.7) * w, hash(i * 2.3) * h, 2 + hash(i) * 3, 2 + hash(i + 1) * 3);
      }
    },
    {repeat: [5, 3]},
  );

/** Green digits of the microwave clock. */
const greenClock = (text: string) =>
  canvasTexture(`nw-micro-${text}`, 192, 72, (ctx, w, h) => {
    ctx.fillStyle = '#030604';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#4dff7a';
    ctx.shadowColor = '#4dff7a';
    ctx.shadowBlur = 10;
    ctx.font = '700 54px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 3);
  });

/** What is on his phone, seen in the room: a bright page (the article) or the call screen. */
const screenTex = (mode: 'article' | 'call' | 'lock' | 'red') =>
  canvasTexture(`nw-screen-${mode}`, 128, 256, (ctx, w, h) => {
    if (mode === 'call') {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#2b3a4e');
      g.addColorStop(1, '#0d1118');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#8a98aa';
      ctx.beginPath();
      ctx.arc(w / 2, 70, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8402f';
      ctx.beginPath();
      ctx.arc(w / 2, 212, 14, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (mode === 'lock') {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#1d2740');
      g.addColorStop(1, '#0a0c14');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(34, 40, 60, 18);
      ctx.fillStyle = 'rgba(230,236,245,0.75)';
      ctx.fillRect(10, 96, 108, 34);
      return;
    }
    ctx.fillStyle = '#f2f0ea';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#111';
    ctx.fillRect(10, 10, 108, 12);
    if (mode === 'red') {
      ctx.fillStyle = '#c8241c';
      ctx.fillRect(0, 26, w, 34);
    }
    ctx.fillStyle = '#1a1a1a';
    for (let i = 0; i < 3; i++) ctx.fillRect(10, 70 + i * 14, 100 - i * 18, 9);
    ctx.fillStyle = '#4a4e58';
    ctx.fillRect(10, 120, 108, 60);
    ctx.fillStyle = '#9a9a9a';
    for (let i = 0; i < 6; i++) ctx.fillRect(10, 190 + i * 9, 108 - (i % 3) * 14, 4);
  });

const rugTex = () =>
  canvasTexture('nw-rug', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#3a3440';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#5a4e58';
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.strokeStyle = '#4a3e48';
    ctx.lineWidth = 4;
    ctx.strokeRect(34, 34, w - 68, h - 68);
    for (let i = 0; i < 3000; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.05 + hash(i) * 0.06})`;
      ctx.fillRect(hash(i * 1.3) * w, hash(i * 2.9) * h, 2, 2);
    }
  });

// ============================================================== the studio
/** The north wall, with the window opening (blinds) at the east end. */
const NorthWall: React.FC<{mat: THREE.Material}> = ({mat}) => {
  const z = -D / 2 - 0.06;
  const {x0, x1, y0, y1} = WINDOW;
  return (
    <group>
      <Box size={[x0 + W / 2, H, 0.12]} position={[(-W / 2 + x0) / 2, H / 2, z]} material={mat} />
      <Box size={[W / 2 - x1, H, 0.12]} position={[(x1 + W / 2) / 2, H / 2, z]} material={mat} />
      <Box size={[x1 - x0, y0, 0.12]} position={[(x0 + x1) / 2, y0 / 2, z]} material={mat} />
      <Box size={[x1 - x0, H - y1, 0.12]} position={[(x0 + x1) / 2, (y1 + H) / 2, z]} material={mat} />
    </group>
  );
};

/** The window: frame, sill, the city behind, horizontal blinds half-tilted (they throw stripes into the room). */
const Window: React.FC = () => {
  const {x0, x1, y0, y1} = WINDOW;
  const z = -D / 2;
  const cx = (x0 + x1) / 2;
  const slats = Math.floor((y1 - y0 - 0.1) / 0.06);
  return (
    <group>
      {/* the city at night, far off, and the dark sky */}
      <mesh position={[cx, 1.4, z - 9]}>
        <planeGeometry args={[14, 7]} />
        <meshBasicMaterial map={cityTexture()} color="#9aa2b8" toneMapped={false} />
      </mesh>
      {/* frame and sill */}
      <Box size={[x1 - x0 + 0.1, 0.05, 0.2]} position={[cx, y0 - 0.02, z + 0.04]} material={std('#d9d6cf', 0.6)} />
      {[x0, x1].map((x) => (
        <Box key={x} size={[0.05, y1 - y0, 0.1]} position={[x, (y0 + y1) / 2, z - 0.02]} material={std('#d9d6cf', 0.6)} />
      ))}
      <Box size={[x1 - x0, 0.05, 0.1]} position={[cx, y1, z - 0.02]} material={std('#d9d6cf', 0.6)} />
      <Box size={[0.03, y1 - y0, 0.05]} position={[cx, (y0 + y1) / 2, z - 0.04]} material={std('#d9d6cf', 0.6)} cast={false} />
      <mesh position={[cx, (y0 + y1) / 2, z - 0.04]} material={std('#0a0e18', 0.05, 0, {transparent: true, opacity: 0.18})}>
        <planeGeometry args={[x1 - x0, y1 - y0]} />
      </mesh>
      {/* the blinds' head rail and slats */}
      <Box size={[x1 - x0 + 0.06, 0.05, 0.06]} position={[cx, y1 - 0.04, z + 0.07]} material={std('#e4e2dc', 0.5)} />
      {Array.from({length: slats}, (_, k) => (
        <mesh key={k} position={[cx, y1 - 0.11 - k * 0.06, z + 0.07]} rotation={[0.55, 0, 0]} material={std('#dcdad4', 0.55)} castShadow receiveShadow>
          <boxGeometry args={[x1 - x0 - 0.02, 0.003, 0.05]} />
        </mesh>
      ))}
      {[-0.4, 0.4].map((dx) => (
        <mesh key={dx} position={[cx + dx * (x1 - x0), (y0 + y1) / 2, z + 0.095]} material={std('#cfcac0', 0.7)}>
          <cylinderGeometry args={[0.002, 0.002, y1 - y0 - 0.06, 4]} />
        </mesh>
      ))}
      {/* the pull cord */}
      <mesh position={[x1 - 0.06, y1 - 0.5, z + 0.11]} material={std('#e4e2dc', 0.6)}>
        <cylinderGeometry args={[0.003, 0.003, 0.9, 4]} />
      </mesh>
    </group>
  );
};

/** The front door (west wall, opening into the room): deadbolt turned, the chain on, a peephole. */
const FrontDoor: React.FC = () => {
  const paint = std('#cfcbc2', 0.55);
  return (
    <group position={[DOOR[0] + 0.02, 0, DOOR[2]]} rotation={[0, Math.PI / 2, 0]}>
      {/* casing */}
      <Box size={[0.08, 2.18, 0.05]} position={[-0.5, 1.09, 0.01]} material={paint} />
      <Box size={[0.08, 2.18, 0.05]} position={[0.5, 1.09, 0.01]} material={paint} />
      <Box size={[1.08, 0.08, 0.05]} position={[0, 2.16, 0.01]} material={paint} />
      {/* the leaf */}
      <Box size={[0.92, 2.1, 0.045]} position={[0, 1.05, 0.0]} material={std('#bdb8ae', 0.6)} />
      {[[0, 1.55, 0.6], [0, 0.6, 0.85]].map(([x, y, hgt], i) => (
        <Box key={i} size={[0.64, hgt, 0.01]} position={[x, y, 0.027]} material={std('#b4afa5', 0.65)} cast={false} />
      ))}
      {/* knob and lock */}
      <mesh position={[0.36, 1.0, 0.06]} rotation={[Math.PI / 2, 0, 0]} material={std('#b8b2a4', 0.35, 0.25)}>
        <cylinderGeometry args={[0.032, 0.026, 0.06, 20]} />
      </mesh>
      <mesh position={[0.36, 1.0, 0.03]} rotation={[Math.PI / 2, 0, 0]} material={std('#a8a294', 0.35, 0.25)}>
        <cylinderGeometry args={[0.04, 0.04, 0.01, 20]} />
      </mesh>
      {/* the deadbolt: a round rose and the thumb-turn, turned horizontal (locked) */}
      <mesh position={[0.36, 1.32, 0.03]} rotation={[Math.PI / 2, 0, 0]} material={std('#a8a294', 0.35, 0.25)}>
        <cylinderGeometry args={[0.035, 0.035, 0.012, 20]} />
      </mesh>
      <Box size={[0.06, 0.016, 0.022]} position={[0.36, 1.32, 0.045]} material={std('#b8b2a4', 0.35, 0.25)} />
      {/* the chain: a track on the leaf, a keeper on the frame, the links hanging between */}
      <Box size={[0.012, 0.11, 0.012]} position={[0.3, 1.5, 0.03]} rotation={[0, 0, Math.PI / 2]} material={std('#b0aa9c', 0.35, 0.25)} />
      <Box size={[0.13, 0.022, 0.012]} position={[0.3, 1.5, 0.03]} material={std('#a39d90', 0.4, 0.25)} />
      <Box size={[0.03, 0.06, 0.012]} position={[0.53, 1.5, 0.045]} material={std('#a39d90', 0.4, 0.25)} />
      {Array.from({length: 9}, (_, k) => {
        const u = k / 8;
        const x = lerp(0.36, 0.52, u);
        const y = 1.5 - Math.sin(Math.PI * u) * 0.035;
        return (
          <mesh key={k} position={[x, y, 0.05]} rotation={[k % 2 ? Math.PI / 2 : 0, 0, 0]} scale={[1.6, 1, 1]} material={std('#c0baac', 0.35, 0.3)}>
            <torusGeometry args={[0.007, 0.0022, 6, 12]} />
          </mesh>
        );
      })}
      {/* peephole */}
      <mesh position={[0, 1.58, 0.03]} rotation={[Math.PI / 2, 0, 0]} material={std('#a8a294', 0.35, 0.25)}>
        <cylinderGeometry args={[0.012, 0.012, 0.01, 16]} />
      </mesh>
      {/* the gap under the door: a thread of light from the hallway */}
      <mesh position={[0, 0.006, 0.04]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.86, 0.05]} />
        <meshBasicMaterial color="#ffd9a0" transparent opacity={0.35} toneMapped={false} />
      </mesh>
      {/* a doormat, a hook with a jacket */}
      <mesh position={[0, 0.008, 0.45]} rotation={[-Math.PI / 2, 0, 0]} material={std('#3a3028', 0.95)} receiveShadow>
        <planeGeometry args={[0.8, 0.5]} />
      </mesh>
      <group position={[-0.85, 1.62, 0.06]}>
        <Box size={[0.03, 0.03, 0.06]} position={[0, 0, 0]} material={std('#2a2a2a', 0.4, 0.6)} />
        <mesh position={[0, -0.36, 0.08]} scale={[0.22, 0.38, 0.09]} material={std('#2c3340', 0.95)} castShadow>
          <sphereGeometry args={[1, 18, 12]} />
        </mesh>
      </group>
    </group>
  );
};

/** The bed: frame, mattress, rumpled duvet over the foot, pillows at the headboard (east). */
const Bed: React.FC = () => {
  const frame = std('#2e2620', 0.65);
  const x0 = BED.x - BED.len / 2;
  return (
    <group position={[BED.x, 0, BED.z]}>
      <Box size={[BED.len, 0.3, BED.wid]} position={[0, 0.15, 0]} material={frame} />
      <Box size={[BED.len - 0.06, 0.22, BED.wid - 0.06]} position={[0, 0.41, 0]} material={std('#d6d2ca', 0.9)} />
      <Box size={[0.07, 1.0, BED.wid + 0.06]} position={[BED.len / 2 + 0.01, 0.6, 0]} material={frame} />
      {/* fitted sheet edge */}
      <Box size={[BED.len - 0.04, 0.03, BED.wid - 0.04]} position={[0, 0.535, 0]} material={std('#c9c5bc', 0.95)} cast={false} />
      {/* the duvet: thrown back over the foot half */}
      <mesh position={[x0 + 0.48 - BED.x + BED.x, 0.6, 0]} scale={[0.5, 0.09, BED.wid * 0.52]} material={std('#3b4658', 0.95)} castShadow receiveShadow>
        <sphereGeometry args={[1, 28, 16]} />
      </mesh>
      <Box size={[0.9, 0.1, BED.wid + 0.04]} position={[-BED.len / 2 + 0.47, 0.58, 0]} material={std('#3b4658', 0.95)} />
      <mesh position={[-BED.len / 2 + 0.96, 0.62, 0.15]} rotation={[0, 0.3, 0.1]} scale={[0.22, 0.07, 0.62]} material={std('#3b4658', 0.95)} castShadow>
        <sphereGeometry args={[1, 20, 12]} />
      </mesh>
      {/* pillows */}
      {[-0.36, 0.36].map((z) => (
        <mesh key={z} position={[BED.len / 2 - 0.24, 0.6, z]} rotation={[0, 0, 0.25]} scale={[0.14, 0.08, 0.3]} material={std('#e6e2da', 0.9)} castShadow receiveShadow>
          <sphereGeometry args={[1, 20, 12]} />
        </mesh>
      ))}
      {/* a dent in the empty side of the bed behind him, as if someone had been lying there */}
      <mesh position={[BED.len / 2 - 0.55, 0.535, -0.42]} rotation={[-Math.PI / 2, 0, 0.2]} scale={[0.5, 0.18, 1]} material={std('#b9b5ac', 0.95, 0, {transparent: true, opacity: 0.5})}>
        <circleGeometry args={[1, 24]} />
      </mesh>
    </group>
  );
};

/** The nightstand (south side of the bed's head): lamp (off), the glass of water, a book, the charger. */
const Nightstand: React.FC<{t: number}> = () => (
  <group>
    <group position={STAND}>
      <Box size={[0.44, 0.5, 0.4]} position={[0, 0.25, 0]} material={std('#2e2620', 0.65)} />
      <Box size={[0.4, 0.004, 0.36]} position={[0, 0.502, 0]} material={std('#3a3028', 0.5)} cast={false} />
      <Box size={[0.38, 0.015, 0.02]} position={[-0.221, 0.36, 0]} material={std('#1e1814', 0.5)} cast={false} />
      {/* lamp, off */}
      <mesh position={[0.08, 0.52, -0.08]} material={std('#2a2a2c', 0.4, 0.6)}>
        <cylinderGeometry args={[0.06, 0.07, 0.03, 20]} />
      </mesh>
      <mesh position={[0.08, 0.66, -0.08]} material={std('#2a2a2c', 0.4, 0.6)}>
        <cylinderGeometry args={[0.008, 0.008, 0.26, 8]} />
      </mesh>
      <mesh position={[0.08, 0.8, -0.08]} material={std('#d8d0bc', 0.9, 0, {side: THREE.DoubleSide})}>
        <cylinderGeometry args={[0.07, 0.12, 0.14, 24, 1, true]} />
      </mesh>
      {/* a book */}
      <Box size={[0.15, 0.03, 0.22]} position={[0.05, 0.52, 0.09]} rotation={[0, 0.3, 0]} material={std('#6a2a24', 0.8)} />
    </group>
    {/* the glass of water: clear, half full, a ring of light on the meniscus */}
    <group position={WATER}>
      <mesh position={[0, 0.06, 0]} material={m('nw-glass', () => new THREE.MeshPhysicalMaterial({color: '#dfe8f0', roughness: 0.05, transmission: 0, transparent: true, opacity: 0.22, metalness: 0, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false}))}>
        <cylinderGeometry args={[0.034, 0.03, 0.12, 32, 1, true]} />
      </mesh>
      <mesh position={[0, 0.035, 0]} material={m('nw-water', () => new THREE.MeshPhysicalMaterial({color: '#a9c4d8', roughness: 0.02, transparent: true, opacity: 0.35, clearcoat: 1, depthWrite: false}))}>
        <cylinderGeometry args={[0.031, 0.029, 0.066, 32]} />
      </mesh>
      <mesh position={[0, 0.002, 0]} material={std('#cfd8e0', 0.1, 0, {transparent: true, opacity: 0.4})}>
        <cylinderGeometry args={[0.03, 0.03, 0.004, 32]} />
      </mesh>
      <mesh position={[0, 0.0685, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.026, 0.031, 32]} />
        <meshBasicMaterial color="#cfe0ff" transparent opacity={0.35} toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.032, 0.035, 32]} />
        <meshBasicMaterial color="#cfe0ff" transparent opacity={0.3} toneMapped={false} />
      </mesh>
    </group>
    {/* the second nightstand (north side): the charger cable trailing to the bed */}
    <group position={[STAND[0], 0, BED.z - BED.wid / 2 - 0.3]}>
      <Box size={[0.44, 0.5, 0.4]} position={[0, 0.25, 0]} material={std('#2e2620', 0.65)} />
      <Box size={[0.12, 0.08, 0.12]} position={[-0.05, 0.54, 0.05]} material={std('#1a1a1c', 0.6)} />
    </group>
  </group>
);

/** The kitchenette along the north wall (west end): fridge, cabinets, sink, two-ring hob, microwave with its clock. */
const Kitchen: React.FC<{t: number}> = ({t}) => {
  const z = -D / 2 + 0.3;
  const cab = std('#3e4248', 0.6);
  const top = std('#7a7670', 0.4);
  const clock = t < cue.updated ? '2:47' : '2:51';
  return (
    <group>
      {/* fridge */}
      <Box size={[0.66, 1.8, 0.64]} position={[-W / 2 + 0.36, 0.9, z + 0.02]} material={std('#c9c9c6', 0.35, 0.3)} />
      <Box size={[0.02, 0.5, 0.03]} position={[-W / 2 + 0.64, 1.25, z + 0.35]} material={std('#9a9a98', 0.3, 0.8)} />
      <Box size={[0.66, 0.008, 0.01]} position={[-W / 2 + 0.36, 1.2, z + 0.345]} material={std('#555', 0.5)} cast={false} />
      {/* base cabinets and counter */}
      <Box size={[1.9, 0.86, 0.6]} position={[-W / 2 + 1.67, 0.43, z]} material={cab} />
      <Box size={[1.94, 0.04, 0.63]} position={[-W / 2 + 1.67, 0.88, z + 0.01]} material={top} />
      {[0, 1, 2, 3].map((k) => (
        <Box key={k} size={[0.004, 0.78, 0.01]} position={[-W / 2 + 0.72 + k * 0.48, 0.45, z + 0.305]} material={std('#2a2c30', 0.6)} cast={false} />
      ))}
      {[0, 1, 2, 3].map((k) => (
        <Box key={k} size={[0.1, 0.015, 0.02]} position={[-W / 2 + 0.95 + k * 0.48, 0.78, z + 0.315]} material={std('#9a9a98', 0.3, 0.8)} cast={false} />
      ))}
      {/* sink and tap */}
      <Box size={[0.46, 0.01, 0.36]} position={[-W / 2 + 1.25, 0.903, z]} material={std('#9aa0a6', 0.25, 0.9)} cast={false} />
      <mesh position={[-W / 2 + 1.25, 1.0, z - 0.22]} material={std('#b0b4b8', 0.2, 0.9)}>
        <cylinderGeometry args={[0.012, 0.012, 0.2, 10]} />
      </mesh>
      <Box size={[0.02, 0.02, 0.16]} position={[-W / 2 + 1.25, 1.1, z - 0.15]} material={std('#b0b4b8', 0.2, 0.9)} />
      {/* hob */}
      {[-0.12, 0.12].map((dx) => (
        <mesh key={dx} position={[-W / 2 + 2.15 + dx, 0.905, z]} rotation={[-Math.PI / 2, 0, 0]} material={std('#111', 0.3)}>
          <circleGeometry args={[0.09, 24]} />
        </mesh>
      ))}
      {/* kettle, mugs, a dish rack */}
      <mesh position={[-W / 2 + 1.75, 0.98, z - 0.05]} material={std('#2a2c30', 0.3, 0.5)}>
        <cylinderGeometry args={[0.07, 0.08, 0.17, 20]} />
      </mesh>
      {[0, 1].map((k) => (
        <mesh key={k} position={[-W / 2 + 0.8 + k * 0.12, 0.945, z + 0.15]} material={std(k ? '#8a3a30' : '#e6e2da', 0.6)}>
          <cylinderGeometry args={[0.04, 0.035, 0.09, 16]} />
        </mesh>
      ))}
      {/* upper cabinets */}
      <Box size={[1.9, 0.7, 0.34]} position={[-W / 2 + 1.67, 1.9, -D / 2 + 0.17]} material={cab} />
      {/* the microwave on the counter, its green clock */}
      <group position={[-W / 2 + 2.35, 0.9, z - 0.06]}>
        <Box size={[0.48, 0.28, 0.36]} position={[0, 0.14, 0]} material={std('#1c1d20', 0.4, 0.3)} />
        <Box size={[0.3, 0.2, 0.005]} position={[-0.06, 0.14, 0.181]} material={std('#08090a', 0.1, 0.2)} cast={false} />
        <mesh position={[0.16, 0.2, 0.182]}>
          <planeGeometry args={[0.09, 0.034]} />
          <meshBasicMaterial map={greenClock(clock)} toneMapped={false} />
        </mesh>
        <pointLight position={[0.16, 0.2, 0.3]} intensity={0.04} distance={0.8} decay={2} color="#4dff7a" />
      </group>
    </group>
  );
};

/** Desk with a closed laptop, a chair, a TV on a low unit, shelves, a plant, prints. */
const Furniture: React.FC<{t: number}> = ({t}) => {
  const led = Math.floor(t * 2) % 4 === 0; // the laptop's sleep light breathes (held >= 15 frames)
  return (
    <group>
      {/* desk against the south wall, west */}
      <group position={[-1.5, 0, D / 2 - 0.32]}>
        <Box size={[1.1, 0.04, 0.58]} position={[0, 0.74, 0]} material={std('#5a4a3a', 0.6)} />
        {[[-0.5, -0.24], [-0.5, 0.24], [0.5, -0.24], [0.5, 0.24]].map(([x, z], i) => (
          <Box key={i} size={[0.04, 0.72, 0.04]} position={[x, 0.36, z]} material={std('#222', 0.5, 0.5)} />
        ))}
        <Box size={[0.34, 0.02, 0.24]} position={[0.05, 0.77, -0.02]} rotation={[0, 0.15, 0]} material={std('#8a8e96', 0.35, 0.7)} />
        <mesh position={[0.2, 0.775, 0.08]}>
          <boxGeometry args={[0.006, 0.004, 0.006]} />
          <meshBasicMaterial color={led ? '#ffffff' : '#555555'} toneMapped={false} />
        </mesh>
        <mesh position={[-0.38, 0.84, 0.1]} material={std('#2a2c30', 0.5, 0.4)}>
          <cylinderGeometry args={[0.012, 0.05, 0.16, 12]} />
        </mesh>
        {/* chair */}
        <group position={[0.05, 0, -0.55]} rotation={[0, 0.35, 0]}>
          <Box size={[0.44, 0.05, 0.44]} position={[0, 0.46, 0]} material={std('#2a2c30', 0.6)} />
          <Box size={[0.44, 0.5, 0.05]} position={[0, 0.74, -0.2]} material={std('#2a2c30', 0.6)} />
          {[[-0.19, -0.19], [-0.19, 0.19], [0.19, -0.19], [0.19, 0.19]].map(([x, z], i) => (
            <Box key={i} size={[0.03, 0.45, 0.03]} position={[x, 0.22, z]} material={std('#1a1a1a', 0.5, 0.5)} />
          ))}
        </group>
      </group>
      {/* TV on a low unit (south wall), standby light */}
      <group position={[0.55, 0, D / 2 - 0.25]}>
        <Box size={[1.3, 0.45, 0.4]} position={[0, 0.225, 0]} material={std('#2a2420', 0.6)} />
        <Box size={[1.05, 0.62, 0.04]} position={[0, 0.82, 0.05]} material={std('#08080a', 0.2, 0.3)} />
        <mesh position={[0.47, 0.53, -0.025]}>
          <boxGeometry args={[0.008, 0.008, 0.004]} />
          <meshBasicMaterial color="#ff2a1a" toneMapped={false} />
        </mesh>
        <mesh position={[-0.5, 0.5, 0]} material={std('#3a3a3c', 0.6)}>
          <cylinderGeometry args={[0.07, 0.06, 0.12, 16]} />
        </mesh>
        <mesh position={[-0.5, 0.66, 0]} material={std('#2e4a2a', 0.9)}>
          <sphereGeometry args={[0.13, 14, 10]} />
        </mesh>
      </group>
      {/* bookshelf on the west wall, south of the door */}
      <group position={[-W / 2 + 0.17, 0, 1.95]}>
        <Box size={[0.3, 1.8, 0.8]} position={[0, 0.9, 0]} material={std('#2e2620', 0.65)} />
        {[0.4, 0.85, 1.3].map((y) =>
          Array.from({length: 7}, (_, k) => (
            <Box key={`${y}-${k}`} size={[0.2, 0.2 + hash(k + y * 7) * 0.08, 0.05]} position={[0.03, y + 0.12, -0.32 + k * 0.1]} material={std(['#7a2a2a', '#2a4a6a', '#5a5a3a', '#d8d0c0', '#3a3a4a'][(k + Math.round(y * 3)) % 5], 0.8)} />
          )),
        )}
      </group>
      {/* rug */}
      <mesh position={[-0.6, 0.006, 0.6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1.9, 1.5]} />
        <meshStandardMaterial map={rugTex()} roughness={0.95} />
      </mesh>
      {/* prints over the bed and by the kitchen */}
      {[
        [W / 2 - 0.02, 1.6, 0.5, -Math.PI / 2, 2, 0.6, 0.45],
        [-0.15, 1.55, -D / 2 + 0.02, 0, 4, 0.42, 0.54],
      ].map(([x, y, z, ry, v, w, h], i) => (
        <group key={i} position={[x, y, z]} rotation={[0, ry, 0]}>
          <Box size={[w + 0.04, h + 0.04, 0.025]} material={std('#141416', 0.6)} />
          <mesh position={[0, 0, 0.014]}>
            <planeGeometry args={[w, h]} />
            <meshStandardMaterial map={paintingTexture(v)} roughness={0.7} />
          </mesh>
        </group>
      ))}
      {/* ceiling light (off) and the smoke detector's red light (blinks every 2 s, held 12 frames) */}
      <mesh position={[0, H - 0.04, 0]} material={std('#d8d4cc', 0.7)}>
        <cylinderGeometry args={[0.18, 0.2, 0.06, 24]} />
      </mesh>
      <group position={[0.6, H - 0.02, -0.6]}>
        <mesh material={std('#e6e2da', 0.7)}>
          <cylinderGeometry args={[0.06, 0.06, 0.03, 20]} />
        </mesh>
        <mesh position={[0.03, -0.016, 0]}>
          <sphereGeometry args={[0.004, 8, 6]} />
          <meshBasicMaterial color={t % 2 < 0.2 ? '#ff2a1a' : '#3a0a08'} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
};

/** The shadow: a tall, thin shape of pure dark, a little hunched, head tilted, long arms. */
const Shadow: React.FC = () => {
  const dark = std('#030304', 1);
  return (
    <group position={SHADOW} rotation={[0, Math.atan2(SIT[0] - SHADOW[0], SIT[2] - SHADOW[2]), 0]}>
      {[-0.09, 0.09].map((x) => (
        <mesh key={x} position={[x, 0.5, 0]} scale={[0.07, 0.5, 0.07]} material={dark}>
          <capsuleGeometry args={[1, 1.2, 4, 10]} />
        </mesh>
      ))}
      <mesh position={[0, 1.38, 0.03]} rotation={[0.18, 0, 0]} scale={[0.19, 0.42, 0.12]} material={dark}>
        <sphereGeometry args={[1, 18, 14]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.22, 1.12, 0.05]} rotation={[0.1, 0, s * 0.08]} scale={[0.045, 0.48, 0.045]} material={dark}>
          <capsuleGeometry args={[1, 1.3, 4, 10]} />
        </mesh>
      ))}
      <mesh position={[0.03, 1.94, 0.12]} rotation={[0.35, 0, 0.32]} scale={[0.12, 0.16, 0.13]} material={dark}>
        <sphereGeometry args={[1, 18, 14]} />
      </mesh>
    </group>
  );
};

/** His phone, held in his right hand (the hand's frame: +y runs up the arm), its screen lit towards him. */
const Phone: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const on = t >= cue.notif;
  let mode: 'article' | 'call' | 'lock' | 'red' = 'lock';
  if (t >= cue.open) mode = 'article';
  if (t >= cue.dial && t < cue.turn) mode = 'call';
  if (t >= cue.breaking) mode = 'red';
  const buzz = (t >= cue.buzz && t < cue.buzz + 0.5) || (t >= cue.notif && t < cue.notif + 0.45) ? Math.sin(t * 2 * Math.PI * 30) * 0.002 : 0;
  const bright = on ? 1 : 0;
  return (
    <group position={[buzz, -0.53, 0.075]} rotation={[Math.PI / 2 - 0.35, Math.PI, 0]}>
      <Box size={[0.08, 0.165, 0.011]} material={std('#1c1d22', 0.35, 0.5)} />
      <mesh position={[0, 0, 0.006]}>
        <planeGeometry args={[0.072, 0.155]} />
        <meshBasicMaterial map={screenTex(mode)} color={on ? '#ffffff' : '#050506'} toneMapped={false} />
      </mesh>
      {/* the screen's light on his face and hands */}
      <pointLight position={[0, 0.02, 0.12]} intensity={(mode === 'article' || mode === 'red' ? 0.85 : 0.55) * bright} distance={1.6} decay={1.6} color={mode === 'red' ? '#ffd0cc' : '#d8e6ff'} />
      {shot === 'room' && <pointLight position={[0, 0.02, 0.3]} intensity={0.4 * bright} distance={2.5} decay={1.4} color="#d8e6ff" />}
    </group>
  );
};

const Him: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const k = turnAt(t);
  let face: FaceKind = 'tired';
  if (['lock', 'article'].includes(shot)) face = 'stare';
  if (shot === 'joke' || shot === 'laugh') face = 'smirk';
  if (['read', 'apt', 'clothes', 'glass', 'final', 'door', 'dial', 'call', 'ask', 'callq'].includes(shot)) face = 'stare';
  if (['yes', 'whisper', 'turn', 'nothing', 'back', 'updated', 'behind', 'breaking', 'frozen'].includes(shot)) face = 'fear';
  // a nervous laugh: small quick shakes of the shoulders (held >= 4 frames)
  const laughing = shot === 'laugh' ? Math.sin(Math.floor(t * 15) * 2.1) * 0.012 : 0;
  const lookDown = shot === 'clothes' ? 0.45 : 0.22;
  return (
    <group position={add(SIT, [0, laughing, 0])} rotation={[0, SIT_YAW - 0.95 * k, 0]}>
      <Character
        outfit="reader"
        face={face}
        faceHi
        sit
        armR={-1.05 + 0.5 * k}
        armROut={-0.32}
        armL={-0.15}
        headPitch={lerp(lookDown, 0.05, k)}
        headYaw={-0.75 * k}
        breathe={t}
        inHandR={<Phone t={t} shot={shot} />}
      />
    </group>
  );
};

const Studio: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const wall = m('nw-wallmat', () => new THREE.MeshStandardMaterial({map: wallTex(), roughness: 0.95}));
  const floor = m('nw-floor', () => new THREE.MeshStandardMaterial({map: boardsTexture(), roughness: 0.8, color: '#8a7462'}));
  const shadowNow = Math.round(t * 60) === SHADOW_FRAME;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={floor} receiveShadow>
        <planeGeometry args={[W, D]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, H, 0]} material={std('#2a2c33', 0.95)}>
        <planeGeometry args={[W, D]} />
      </mesh>
      <NorthWall mat={wall} />
      <Box size={[W, H, 0.12]} position={[0, H / 2, D / 2 + 0.06]} material={wall} />
      <Box size={[0.12, H, D]} position={[W / 2 + 0.06, H / 2, 0]} material={wall} />
      <Box size={[0.12, H, D]} position={[-W / 2 - 0.06, H / 2, 0]} material={wall} />
      {/* skirting */}
      {[
        [0, D / 2 - 0.01, W, 0],
        [W / 2 - 0.01, 0, D, Math.PI / 2],
        [-W / 2 + 0.01, 0, D, Math.PI / 2],
      ].map(([x, z, len, ry], i) => (
        <Box key={i} size={[len, 0.08, 0.02]} position={[x, 0.04, z]} rotation={[0, ry, 0]} material={std('#d8d4cc', 0.6)} cast={false} />
      ))}
      <Window />
      <FrontDoor />
      <Bed />
      <Nightstand t={t} />
      <Kitchen t={t} />
      <Furniture t={t} />
      <Him t={t} shot={shot} />
      {shadowNow && <Shadow />}
    </group>
  );
};

const StudioLights: React.FC<{shot: ShotId}> = ({shot}) => (
  <>
    <hemisphereLight args={['#33415f', '#101018', shot === 'apt' || shot === 'door' ? 2.2 : shot === 'room' ? 1.7 : 1.45]} />
    {/* the city's light through the blinds: stripes across the bed and the floor */}
    <Spot position={[1.55, 3.3, -6.5]} target={[1.2, 0.3, 1.2]} angle={0.42} penumbra={0.5} intensity={55} distance={16} decay={1.2} color="#8ea8d8" shadow />
    <pointLight position={[1.6, 1.7, -2.2]} intensity={0.7} distance={4.5} decay={1.5} color="#7088b8" />
    {/* seen from behind him (the photograph): a faint cold light over his shoulders and the bed */}
    {['updated', 'behind', 'breaking'].includes(shot) && <pointLight position={[2.3, 2.2, 0.9]} intensity={0.9} distance={2.6} decay={1.5} color="#8ea4d0" />}
    {/* a cold fill over the west half (the door, the kitchenette): the city glow bouncing off the ceiling */}
    <pointLight position={[-1.2, 2.3, 0.2]} intensity={shot === 'door' || shot === 'apt' ? 1.1 : 0.55} distance={5} decay={1.4} color="#6a80b0" />
    {/* light from the hallway under the front door */}
    <pointLight position={[-2.35, 0.08, 0.55]} intensity={0.35} distance={1.6} decay={1.8} color="#ffcf94" />
  </>
);

/** The article's photo of him: outside a brick wall on a bright day, smiling. */
const Portrait: React.FC<{t: number}> = ({t}) => (
  <group position={PORTRAIT}>
    <mesh position={[0, 1.6, -0.9]}>
      <planeGeometry args={[8, 4]} />
      <meshStandardMaterial map={brickTexture()} roughness={0.9} color="#ffffff" />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[8, 6]} />
      <meshStandardMaterial color="#8a8680" roughness={0.9} />
    </mesh>
    {/* a planter with a small tree */}
    <Box size={[0.5, 0.5, 0.5]} position={[-1.1, 0.25, -0.5]} material={std('#5a5a5c', 0.8)} />
    <mesh position={[-1.1, 1.0, -0.5]} material={std('#4a6a3a', 0.9)}>
      <sphereGeometry args={[0.45, 16, 12]} />
    </mesh>
    <Character outfit="reader" face="laugh" faceHi position={[0, 0, 0]} rotationY={0.12} armR={0.05} armL={0.05} breathe={t} />
    <hemisphereLight args={['#e8eef8', '#7a6a5a', 2.4]} />
    <directionalLight position={[3, 6, 5]} intensity={3.2} color="#fff2dc" />
  </group>
);

/** The scene's background (a <color attach> inside a group does nothing). */
const Sky: React.FC<{color: string}> = ({color}) => {
  const {scene} = useThree();
  useLayoutEffect(() => {
    scene.background = new THREE.Color(color);
  }, [scene, color]);
  return null;
};

export const Scene: React.FC<{t: number; shot: ShotId}> = ({t, shot}) =>
  isPortrait(shot) ? (
    <group>
      <Sky color="#9ab0c8" />
      <Portrait t={t} />
    </group>
  ) : (
    <group>
      <Sky color="#000000" />
      <Studio t={t} shot={shot} />
      <StudioLights shot={shot} />
    </group>
  );

export const _unused = {clamp, glow};
