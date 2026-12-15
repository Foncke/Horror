import React from 'react';
import * as THREE from 'three';
import {clamp, easeInOut, easeOut, hash, lerp} from '../../lib/timeline';
import {Character} from '../../three/Character';
import {Box, Door, Sconce, Spot, WallWithDoors, glow, std} from '../../three/Common';
import {brickTexture, canvasTexture, carpetTexture, clockTexture, drawCard, wallpaperTexture} from '../../three/textures';
import {Atmos, Painting, Plant, noisy, paperTex} from '../neverleft/Scene';
import {
  BATH_DOOR, BH_414, CX, EAST_DOORS, GUESTS, H, LOBBY, PILLOW, ROOM, STREET, ShotId, V3, WEST_DOORS, YOU_BED, YOU_DOOR, add, bellhopAt, cue, doorOpen,
  guestAt, shotOf,
} from './cues';

// ============================================================== materials and textures
const brassM = () => std('#c49a52', 0.32, 0.45);
const woodM = () => std('#3a2418', 0.5);
const darkWood = () => std('#24160f', 0.5);
const roomCarpet = () =>
  canvasTexture(
    'r414-roomcarpet',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#2c3433';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(170,140,90,0.22)';
      ctx.lineWidth = 3;
      for (let i = -1; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 128, 0);
        ctx.lineTo(i * 128 + 128, h);
        ctx.moveTo(i * 128 + 128, 0);
        ctx.lineTo(i * 128, h);
        ctx.stroke();
      }
      noisy(ctx, w, h, 4000, 0.08, 3);
    },
    {repeat: [8, 8]},
  );
const tileTex = () =>
  canvasTexture(
    'r414-tile',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#d8d6cf';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#9a978e';
      for (let i = 0; i <= 4; i++) {
        ctx.fillRect(i * 64 - 2, 0, 4, h);
        ctx.fillRect(0, i * 64 - 2, w, 4);
      }
      noisy(ctx, w, h, 1500, 0.06, 5);
    },
    {repeat: [4, 4]},
  );
const marbleTex = () =>
  canvasTexture(
    'r414-marble',
    512,
    512,
    (ctx, w, h) => {
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          ctx.fillStyle = (x + y) % 2 ? '#1c1a18' : '#d6d0c2';
          ctx.fillRect(x * 64, y * 64, 64, 64);
        }
      ctx.strokeStyle = 'rgba(120,110,100,0.25)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 30; i++) {
        ctx.beginPath();
        ctx.moveTo(hash(i) * w, hash(i + 9) * h);
        ctx.bezierCurveTo(hash(i + 2) * w, hash(i + 3) * h, hash(i + 4) * w, hash(i + 5) * h, hash(i + 6) * w, hash(i + 7) * h);
        ctx.stroke();
      }
    },
    {repeat: [3, 3]},
  );
/** The rule card: blank at first (no logo, no number), then the rule typed out word by word. */
const cardTex = (chars: number) => canvasTexture(`r414-card-${Math.floor(chars)}`, 512, 720, (ctx, w, h) => drawCard(ctx, w, h, chars));
const cardBlank = () => canvasTexture('r414-card-blank', 512, 720, (ctx, w, h) => drawCard(ctx, w, h, -1));
const fobTex = () =>
  canvasTexture('r414-fob', 256, 384, (ctx, w, h) => {
    ctx.fillStyle = '#7a1a1c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d8b46a';
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.fillStyle = '#e8c47a';
    ctx.textAlign = 'center';
    ctx.font = '700 120px Oswald';
    ctx.fillText('414', w / 2, h / 2 + 50);
    ctx.font = '700 30px Oswald';
    ctx.fillText('HOTEL', w / 2, 90);
  });
const dndTex = () =>
  canvasTexture('r414-dnd', 128, 320, (ctx, w, h) => {
    ctx.fillStyle = '#e8dcc0';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e8dcc0';
    ctx.fillStyle = '#20202a';
    ctx.beginPath();
    ctx.arc(w / 2, 46, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a1a1c';
    ctx.textAlign = 'center';
    ctx.font = '700 30px Oswald';
    ['DO', 'NOT', 'DISTURB'].forEach((s, i) => ctx.fillText(s, w / 2, 150 + i * 44));
  });
const planTex = () =>
  canvasTexture('r414-plan', 256, 340, (ctx, w, h) => {
    ctx.fillStyle = '#ece6d6';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b02020';
    ctx.font = '700 22px Oswald';
    ctx.textAlign = 'center';
    ctx.fillText('FIRE EXIT PLAN', w / 2, 34);
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 3;
    ctx.strokeRect(30, 60, w - 60, h - 110);
    ctx.beginPath();
    ctx.moveTo(w / 2, 60);
    ctx.lineTo(w / 2, h - 50);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      ctx.strokeRect(36, 66 + i * 36, w / 2 - 42, 30);
      ctx.strokeRect(w / 2 + 6, 66 + i * 36, w / 2 - 42, 30);
    }
    ctx.fillStyle = '#b02020';
    ctx.beginPath();
    ctx.arc(w / 2 + 40, 66 + 15, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#333';
    ctx.font = '700 16px Inter';
    ctx.fillText('YOU ARE HERE: 414', w / 2, h - 22);
  });
const signTex = () =>
  canvasTexture('r414-sign', 128, 640, (ctx, w, h) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.font = '700 104px Oswald';
    ctx.fillStyle = '#ff5a3c';
    ['H', 'O', 'T', 'E', 'L'].forEach((s, i) => ctx.fillText(s, w / 2, 112 + i * 120));
  });
/** The light that spills under the door onto the carpet. Canvas x runs across the doorway, canvas y from the far end
 * (top) to the door (bottom). With `feet`, his two shoes block the gap and throw two long shadows into the room. */
const SPILL = {w: 1.5, d: 1.2};
const FEET_Z = [-0.1, 0.1];
const stripTex = (feet: boolean) =>
  canvasTexture(`r414-spill-${feet}`, 512, 512, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const door = ENTRY_W / SPILL.w;
    // the fan of light: as wide as the door at the gap, wider and fainter as it reaches into the room
    ctx.save();
    ctx.filter = 'blur(10px)';
    ctx.beginPath();
    ctx.moveTo(w * (0.5 - door / 2), h);
    ctx.lineTo(w * (0.5 + door / 2), h);
    ctx.lineTo(w * 0.95, 0);
    ctx.lineTo(w * 0.05, 0);
    ctx.closePath();
    const g = ctx.createLinearGradient(0, h, 0, 0);
    g.addColorStop(0, 'rgba(255,214,160,1)');
    g.addColorStop(0.12, 'rgba(255,196,138,0.75)');
    g.addColorStop(0.45, 'rgba(255,180,120,0.28)');
    g.addColorStop(1, 'rgba(255,170,110,0)');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
    if (feet) {
      // two shoe shadows: narrow at the gap, long and spreading as they fall into the room
      ctx.save();
      ctx.globalCompositeOperation = 'destination-out';
      ctx.filter = 'blur(4px)';
      for (const z of FEET_Z) {
        const c = 0.5 + z / SPILL.w;
        ctx.beginPath();
        ctx.moveTo(w * (c - 0.04), h);
        ctx.lineTo(w * (c + 0.04), h);
        ctx.lineTo(w * (c + 0.04 + z * 0.55), h * 0.05);
        ctx.lineTo(w * (c - 0.09 + z * 0.55), h * 0.05);
        ctx.closePath();
        ctx.fillStyle = 'rgba(0,0,0,0.96)';
        ctx.fill();
      }
      ctx.restore();
    }
  });
/** The bright gap itself, broken where his shoes stand. */
const gapTex = (feet: boolean) =>
  canvasTexture(`r414-gap-${feet}`, 512, 8, (ctx, w, h) => {
    ctx.fillStyle = '#ffe4c0';
    ctx.fillRect(0, 0, w, h);
    if (feet)
      for (const z of FEET_Z) {
        const c = 0.5 + z / ENTRY_W;
        ctx.fillStyle = '#000';
        ctx.fillRect(w * (c - 0.06), 0, w * 0.12, h);
      }
  });

// ============================================================== small props
const Lamp: React.FC<{position: V3; on?: number; shade?: string}> = ({position, on = 1, shade = '#f2d8a8'}) => (
  <group position={position}>
    <mesh material={brassM()} position={[0, 0.02, 0]}>
      <cylinderGeometry args={[0.07, 0.08, 0.04, 20]} />
    </mesh>
    <mesh material={brassM()} position={[0, 0.2, 0]}>
      <cylinderGeometry args={[0.012, 0.012, 0.36, 8]} />
    </mesh>
    <mesh position={[0, 0.42, 0]} material={glow(shade, 0.55 * on)}>
      <cylinderGeometry args={[0.09, 0.14, 0.18, 24, 1, true]} />
    </mesh>
  </group>
);
const Suitcase: React.FC<{position: V3; yaw?: number}> = ({position, yaw = 0}) => (
  <group position={position} rotation={[0, yaw, 0]}>
    <Box size={[0.42, 0.6, 0.24]} position={[0, 0.34, 0]} material={std('#2a3346', 0.45)} />
    {[-0.12, 0.12].map((x) => (
      <Box key={x} size={[0.015, 0.6, 0.25]} position={[x, 0.34, 0]} material={std('#1c2230', 0.45)} cast={false} />
    ))}
    <Box size={[0.16, 0.03, 0.03]} position={[0, 0.66, 0]} material={std('#111', 0.5)} />
    {[-0.16, 0.16].map((x) => (
      <mesh key={x} material={std('#111', 0.6)} position={[x, 0.03, 0.08]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.025, 0.025, 0.03, 12]} />
      </mesh>
    ))}
  </group>
);
/** Suitcase carried in the hand (the hand's frame: +y up the arm). */
const Carried: React.FC = () => (
  <group position={[0, -0.86, 0]}>
    <Box size={[0.12, 0.5, 0.4]} material={std('#2a3346', 0.45)} />
    <Box size={[0.03, 0.03, 0.14]} position={[0, 0.27, 0]} material={std('#111', 0.5)} />
  </group>
);
const KeyFob: React.FC<{position: V3; rotation?: V3}> = ({position, rotation = [0, 0, 0]}) => (
  <group position={position} rotation={rotation}>
    {/* a heavy brass key on a ring, and its red fob */}
    <mesh material={brassM()} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.006, -0.04]}>
      <torusGeometry args={[0.018, 0.004, 8, 24]} />
    </mesh>
    <Box size={[0.012, 0.006, 0.08]} position={[0, 0.006, -0.1]} material={brassM()} cast={false} />
    <Box size={[0.03, 0.006, 0.012]} position={[0.01, 0.006, -0.135]} material={brassM()} cast={false} />
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0.03]} material={std('#7a1a1c', 0.5)}>
      <planeGeometry args={[0.06, 0.09]} />
    </mesh>
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0095, 0.03]}>
      <planeGeometry args={[0.058, 0.088]} />
      <meshStandardMaterial map={fobTex()} roughness={0.5} />
    </mesh>
  </group>
);
const Cart: React.FC<{position: V3; yaw?: number}> = ({position, yaw = 0}) => (
  <group position={position} rotation={[0, yaw, 0]}>
    {/* a room-service trolley: white cloth to the floor, a silver cloche, a folded napkin, a single rose */}
    <Box size={[0.5, 0.78, 0.8]} position={[0, 0.39, 0]} material={std('#e8e4da', 0.9)} />
    <mesh material={std('#c8ccd0', 0.25, 0.45)} position={[0, 0.79, 0.1]}>
      <cylinderGeometry args={[0.19, 0.19, 0.012, 32]} />
    </mesh>
    <mesh material={std('#c8ccd0', 0.22, 0.45)} position={[0, 0.8, 0.1]} scale={[1, 0.75, 1]}>
      <sphereGeometry args={[0.16, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
    </mesh>
    <mesh material={std('#c8ccd0', 0.22, 0.45)} position={[0, 0.93, 0.1]}>
      <sphereGeometry args={[0.018, 12, 8]} />
    </mesh>
    <Box size={[0.14, 0.02, 0.2]} position={[0.12, 0.8, -0.22]} material={std('#f2efe8', 0.9)} />
    <mesh material={std('#1e3a1e', 0.6)} position={[-0.14, 0.86, -0.24]}>
      <cylinderGeometry args={[0.004, 0.004, 0.14, 6]} />
    </mesh>
    <mesh material={std('#8a1418', 0.6)} position={[-0.14, 0.94, -0.24]}>
      <sphereGeometry args={[0.022, 10, 8]} />
    </mesh>
  </group>
);
const Slipper: React.FC<{position: V3; yaw: number}> = ({position, yaw}) => (
  <group position={position} rotation={[0, yaw, 0]}>
    <mesh material={std('#f2efe8', 0.9)} position={[0, 0.02, 0]} scale={[0.05, 0.025, 0.13]}>
      <sphereGeometry args={[1, 16, 10]} />
    </mesh>
  </group>
);

// ============================================================== the street (title shot)
const Street: React.FC<{t: number}> = ({t}) => {
  const brick = std('#6a3a2c', 0.9);
  const bt = brickTexture();
  const flick = hash(Math.floor(t * 12)) > 0.72 ? 0.08 : 1; // the 'T' stutters, 5-frame steps
  return (
    <group position={STREET}>
      <Atmos color="#05070c" density={0.035} />
      <hemisphereLight args={['#4a5878', '#0a0806', 1.0]} />
      <directionalLight position={[-6, 14, 12]} intensity={0.7} color="#8a9ac0" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 10]} receiveShadow>
        <planeGeometry args={[60, 40]} />
        <meshStandardMaterial color="#111316" roughness={0.18} metalness={0.2} />
      </mesh>
      {/* the facade: brick, six floors of windows, one lit on the fourth */}
      <mesh position={[0, 9, -0.2]}>
        <boxGeometry args={[18, 18, 0.4]} />
        <meshStandardMaterial map={bt} color="#8a5a4a" roughness={0.9} />
      </mesh>
      {Array.from({length: 6}, (_, f) =>
        [-6, -3.6, -1.2, 1.2, 3.6, 6].map((x, i) => {
          const lit = (f === 3 && i === 4) || (f === 1 && i === 1) || (f === 4 && i === 0);
          const y = 2.6 + f * 2.6 + 1.2;
          return (
            <group key={`${f}-${i}`} position={[x, y, 0.02]}>
              <Box size={[1.1, 1.5, 0.08]} material={std('#1a1410', 0.6)} cast={false} />
              <mesh position={[0, 0, 0.05]} material={lit ? glow('#ffb46a', 0.9) : std('#07090c', 0.15, 0.3)}>
                <planeGeometry args={[0.95, 1.35]} />
              </mesh>
              <Box size={[1.3, 0.12, 0.2]} position={[0, -0.82, 0.08]} material={brick} cast={false} />
            </group>
          );
        }),
      )}
      {/* the entrance: a canopy, brass doors, two lamps */}
      <Box size={[4.2, 0.25, 2.4]} position={[0, 3.0, 1.1]} material={std('#3a0c10', 0.7)} />
      <mesh position={[0, 1.3, 0.05]} material={glow('#ffbe78', 0.35)}>
        <planeGeometry args={[2.0, 2.4]} />
      </mesh>
      {[-1.0, -0.02, 0.02, 1.0].map((x) => (
        <Box key={x} size={[0.07, 2.5, 0.08]} position={[x, 1.25, 0.1]} material={std('#2a1c10', 0.5)} />
      ))}
      <Box size={[2.14, 0.1, 0.08]} position={[0, 2.5, 0.1]} material={std('#2a1c10', 0.5)} />
      {[-0.5, 0.5].map((x) => (
        <Box key={x} size={[0.04, 0.4, 0.05]} position={[x * 0.3, 1.1, 0.16]} material={brassM()} />
      ))}
      {[-1.4, 1.4].map((x) => (
        <group key={x} position={[x, 2.2, 0.2]}>
          <mesh material={glow('#ffd29a', 3)}>
            <sphereGeometry args={[0.12, 16, 12]} />
          </mesh>
        </group>
      ))}
      <pointLight position={[0, 2.4, 1.6]} intensity={6} distance={9} decay={1.6} color="#ffb070" />
      {/* the vertical sign; the T keeps dying */}
      <group position={[3.6, 5.4, 0.6]}>
        <Box size={[0.9, 4.4, 0.25]} material={std('#140c0c', 0.6)} />
        <mesh position={[0, 0, 0.13]}>
          <planeGeometry args={[0.8, 4.0]} />
          <meshBasicMaterial map={signTex()} color={new THREE.Color(2.2, 2.2, 2.2)} toneMapped={false} />
        </mesh>
        {/* the dead letter covered with black when it flickers */}
        {flick < 1 && (
          <mesh position={[0, 0.07, 0.135]}>
            <planeGeometry args={[0.6, 0.7]} />
            <meshBasicMaterial color="#000" />
          </mesh>
        )}
      </group>
      <pointLight position={[3.6, 5.4, 2.0]} intensity={8} distance={10} decay={1.6} color="#ff6a40" />
      {/* a street lamp and the rain */}
      <group position={[-4.5, 0, 5.5]}>
        <mesh material={std('#141618', 0.5)} position={[0, 2.5, 0]}>
          <cylinderGeometry args={[0.06, 0.08, 5, 12]} />
        </mesh>
        <mesh material={glow('#ffd8a0', 3)} position={[0, 5.0, 0]}>
          <sphereGeometry args={[0.2, 16, 12]} />
        </mesh>
      </group>
      <Spot position={[-4.5, 5, 5.5]} target={[-3, 0, 7]} color="#ffc890" intensity={30} angle={0.7} distance={14} decay={1.4} />
      <Rain t={t} />
    </group>
  );
};
const Rain: React.FC<{t: number}> = ({t}) => {
  const drops = React.useMemo(() => Array.from({length: 420}, (_, i) => ({x: (hash(i) - 0.5) * 16, z: hash(i + 0.5) * 12 - 1, y0: hash(i + 0.7) * 12, v: 9 + hash(i + 0.3) * 3})), []);
  const geo = React.useMemo(() => new THREE.CylinderGeometry(0.004, 0.004, 0.32, 3), []);
  const m = React.useMemo(() => new THREE.MeshBasicMaterial({color: '#9aa6b8', transparent: true, opacity: 0.35}), []);
  return (
    <group>
      {drops.map((d, i) => {
        const y = 12 - ((d.y0 + t * d.v) % 12);
        // never right in front of the lens (a drop there streaks across one frame)
        if (d.z > 7.6) return null;
        return <mesh key={i} geometry={geo} material={m} position={[d.x, y, d.z]} />;
      })}
    </group>
  );
};

// ============================================================== the lobby
const Lobby: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const slide = shot === 'slide' ? easeInOut(clamp((t - cue.slide) / 1.0)) : shot === 'fob' ? 1 : 0;
  const keyZ = lerp(-0.18, 0.2, slide);
  return (
    <group position={LOBBY}>
      <Atmos color="#080506" density={0.02} />
      <hemisphereLight args={['#5a4030', '#0a0606', 0.4]} />
      {/* floor, walls, ceiling */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[14, 14]} />
        <meshStandardMaterial map={marbleTex()} roughness={0.25} />
      </mesh>
      <mesh position={[0, 1.6, -2.0]}>
        <planeGeometry args={[14, 3.2]} />
        <meshStandardMaterial map={wallpaperTexture()} roughness={0.8} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 4, 1.6, 2]} rotation={[0, -s * Math.PI / 2, 0]}>
          <planeGeometry args={[10, 3.2]} />
          <meshStandardMaterial map={wallpaperTexture()} roughness={0.8} />
        </mesh>
      ))}
      <mesh position={[0, 3.2, 1]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[14, 8]} />
        <meshStandardMaterial color="#1a120e" />
      </mesh>
      {/* the desk: dark wood, a marble top */}
      <Box size={[2.8, 1.02, 0.6]} position={[0, 0.51, 0]} material={darkWood()} />
      {[-1.0, -0.33, 0.33, 1.0].map((x) => (
        <Box key={x} size={[0.56, 0.7, 0.02]} position={[x, 0.5, 0.305]} material={woodM()} cast={false} />
      ))}
      <Box size={[2.95, 0.05, 0.72]} position={[0, 1.045, 0.02]} material={std('#d8d2c4', 0.25)} />
      {/* on the counter: the ledger, a pen, the bell, a banker's lamp */}
      <group position={[0.35, 1.075, -0.05]} rotation={[0, -0.15, 0]}>
        <Box size={[0.46, 0.03, 0.34]} material={std('#3a1a14', 0.6)} />
        <Box size={[0.44, 0.012, 0.32]} position={[0, 0.02, 0]} material={std('#e8dfca', 0.9)} cast={false} />
        <Box size={[0.004, 0.014, 0.3]} position={[0, 0.022, 0]} material={std('#9a8a70', 0.9)} cast={false} />
      </group>
      <mesh material={brassM()} position={[-0.6, 1.1, 0.12]} scale={[1, 0.65, 1]}>
        <sphereGeometry args={[0.06, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <group position={[-1.05, 1.07, -0.05]}>
        <mesh material={brassM()} position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.07, 0.08, 0.03, 20]} />
        </mesh>
        <mesh material={brassM()} position={[0, 0.17, 0]}>
          <cylinderGeometry args={[0.01, 0.01, 0.3, 8]} />
        </mesh>
        <mesh material={std('#1e4a2e', 0.3)} position={[0, 0.33, 0.04]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.6]}>
          <cylinderGeometry args={[0.08, 0.08, 0.32, 24, 1, false, 0, Math.PI]} />
        </mesh>
        <mesh material={glow('#fff0c8', 2.5)} position={[0, 0.3, 0.04]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.02, 0.02, 0.26, 12]} />
        </mesh>
      </group>
      <pointLight position={[-1.05, 1.32, 0.05]} intensity={1.0} distance={3.5} decay={1.6} color="#ffe2b0" castShadow />
      <KeyFob position={[0.02, 1.07, keyZ]} rotation={[0, 0.2, 0]} />
      {/* the key board behind him: pigeonholes, a hook per room, 414's hook empty */}
      <group position={[0, 1.2, -1.95]}>
        <Box size={[2.2, 1.6, 0.08]} material={darkWood()} />
        {Array.from({length: 6}, (_, r) =>
          Array.from({length: 10}, (_, k) => {
            const n = 400 + r * 10 + k + 1;
            return (
              <group key={`${r}-${k}`} position={[-0.95 + k * 0.21, 0.6 - r * 0.24, 0.05]}>
                <Box size={[0.18, 0.2, 0.02]} material={std('#140c08', 0.7)} cast={false} />
                <mesh material={brassM()} position={[0, 0.06, 0.03]}>
                  <sphereGeometry args={[0.008, 8, 6]} />
                </mesh>
                {n !== 414 && <Box size={[0.035, 0.07, 0.006]} position={[0, 0.01, 0.035]} material={std('#7a1a1c', 0.5)} cast={false} />}
              </group>
            );
          }),
        )}
      </group>
      {/* the clock above it: 3:00 */}
      <group position={[0, 2.5, -1.92]}>
        <mesh material={brassM()} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.32, 0.32, 0.05, 40]} />
        </mesh>
        <mesh position={[0, 0, 0.03]} material={std('#efe6d2', 0.6)}>
          <circleGeometry args={[0.28, 40]} />
        </mesh>
        {Array.from({length: 12}, (_, i) => (
          <Box key={i} size={[0.012, 0.04, 0.004]} position={[Math.sin((i / 12) * Math.PI * 2) * 0.24, Math.cos((i / 12) * Math.PI * 2) * 0.24, 0.034]} rotation={[0, 0, -(i / 12) * Math.PI * 2]} material={std('#1a1410', 0.5)} cast={false} />
        ))}
        {/* hands: the hour on 3, the minute on 12; the second hand ticks */}
        <Box size={[0.13, 0.02, 0.004]} position={[0.065, 0, 0.037]} material={std('#1a1410', 0.5)} cast={false} />
        <Box size={[0.014, 0.2, 0.004]} position={[0, 0.1, 0.039]} material={std('#1a1410', 0.5)} cast={false} />
        <group rotation={[0, 0, -Math.floor(t) * (Math.PI / 30)]} position={[0, 0, 0.041]}>
          <Box size={[0.005, 0.22, 0.003]} position={[0, 0.09, 0]} material={std('#8a1418', 0.5)} cast={false} />
        </group>
      </group>
      <Spot position={[0, 3.0, 1.2]} target={[0, 2.3, -1.9]} color="#ffd8a8" intensity={6} angle={0.5} distance={6} decay={1.4} />
      {/* columns, a palm, a portrait */}
      {[-2.6, 2.6].map((x) => (
        <group key={x} position={[x, 0, -1.4]}>
          <mesh material={std('#d6cfbf', 0.4)} position={[0, 1.6, 0]} castShadow>
            <cylinderGeometry args={[0.2, 0.22, 3.2, 24]} />
          </mesh>
          <Box size={[0.55, 0.2, 0.55]} position={[0, 0.1, 0]} material={std('#c8c0b0', 0.4)} />
        </group>
      ))}
      <Plant position={[-1.9, 0, -1.4]} />
      <Painting position={[2.0, 1.9, -1.97]} rotationY={0} v={2} size={[0.7, 0.9]} />
      {/* the night clerk, head down, writing; in the key shot his own arm slides it over */}
      <Character outfit="nightclerk" face="oldman" faceHi position={[0.15, 0, -0.8]} headPitch={0.55} hunch={0.2} armR={-1.5} armL={-1.5} armROut={-0.12} armLOut={-0.12} breathe={t} />
      <pointLight position={[0.8, 2.4, 1.6]} intensity={1.2} distance={7} decay={1.6} color="#ffcf98" />
      <Spot position={[0.5, 2.9, 0.4]} target={[0.2, 1.0, -0.2]} color="#ffd8a8" intensity={4} angle={0.6} distance={6} decay={1.4} shadow />
    </group>
  );
};

// ============================================================== the fourth floor
const Z_NEAR = 7;
const Z_FAR = -46;
const ZC = (Z_NEAR + Z_FAR) / 2;
const LEN = Z_NEAR - Z_FAR;
const RoomDoor: React.FC<{t: number}> = ({t}) => {
  // Room 414's own door (both faces): seen from the corridor (local +z) and from inside the room (local -z)
  const w = ENTRY_W;
  const shake = cue.knocks1.reduce((a, k) => {
    const d = t - k;
    return d >= 0 && d < 0.3 ? a + 0.006 * Math.exp(-d * 16) * Math.cos(d * 70) : a;
  }, 0);
  const trim = woodM();
  return (
    <group position={[CX, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
      {[-1, 1].map((f) => (
        <group key={f}>
          <Box size={[0.09, 2.24, 0.05]} position={[-w / 2 - 0.045, 1.12, f * 0.045]} material={trim} />
          <Box size={[0.09, 2.24, 0.05]} position={[w / 2 + 0.045, 1.12, f * 0.045]} material={trim} />
          <Box size={[w + 0.18, 0.09, 0.05]} position={[0, 2.2, f * 0.045]} material={trim} />
        </group>
      ))}
      <group position={[0, 0.012, shake]}>
        <Box size={[w, 2.14, 0.045]} position={[0, 1.08, 0]} material={darkWood()} />
        {[-1, 1].map((f) =>
          [0.73, 0.29].map((y) => <Box key={`${f}${y}`} size={[w * 0.7, 2.14 * 0.36, 0.012]} position={[0, 2.14 * y, f * 0.027]} material={woodM()} cast={false} />),
        )}
        {/* corridor side: the number, the peephole, the handle, a do-not-disturb hanger */}
        <mesh position={[0, 1.78, 0.034]}>
          <planeGeometry args={[0.22, 0.11]} />
          <meshStandardMaterial color="#c49a52" roughness={0.35} metalness={0.4} />
        </mesh>
        <mesh position={[0, 1.78, 0.035]}>
          <planeGeometry args={[0.2, 0.09]} />
          <meshBasicMaterial map={plate414()} transparent toneMapped={false} />
        </mesh>
        {[-1, 1].map((f) => (
          <group key={f}>
            <mesh position={[0, 1.55, f * 0.03]} rotation={[Math.PI / 2, 0, 0]} material={brassM()}>
              <cylinderGeometry args={[0.016, 0.016, 0.02, 20]} />
            </mesh>
            <mesh position={[0, 1.55, f * 0.041]} material={std('#0a0c10', 0.05, 0.3)}>
              <circleGeometry args={[0.008, 16]} />
            </mesh>
            <Box size={[0.05, 0.2, 0.02]} position={[w / 2 - 0.1, 1.0, f * 0.035]} material={brassM()} />
            <Box size={[0.13, 0.025, 0.04]} position={[w / 2 - 0.15, 1.0, f * 0.06]} material={brassM()} />
          </group>
        ))}
        <group position={[w / 2 - 0.1, 0.86, 0.06]}>
          <mesh position={[0, 0, 0.002]}>
            <planeGeometry args={[0.1, 0.25]} />
            <meshStandardMaterial map={dndTex()} roughness={0.8} />
          </mesh>
        </group>
        <Box size={[w - 0.08, 0.2, 0.004]} position={[0, 0.12, -0.025]} material={brassM()} cast={false} />
        {/* room side: the deadbolt, the chain, the fire plan */}
        <Box size={[0.07, 0.07, 0.03]} position={[w / 2 - 0.1, 1.18, -0.04]} material={brassM()} />
        <Box size={[0.012, 0.045, 0.02]} position={[w / 2 - 0.1, 1.18, -0.06]} material={brassM()} />
        <Box size={[0.025, 0.07, 0.02]} position={[w / 2 - 0.12, 1.38, -0.035]} material={brassM()} />
        {Array.from({length: 8}, (_, i) => (
          <mesh key={i} material={brassM()} position={[w / 2 - 0.13 - i * 0.018, 1.36 - Math.sin((i / 7) * Math.PI) * 0.03, -0.055]} rotation={[0, Math.PI / 2, i % 2 ? Math.PI / 2 : 0]}>
            <torusGeometry args={[0.008, 0.002, 6, 12]} />
          </mesh>
        ))}
        <mesh position={[0, 1.15, -0.034]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.3, 0.4]} />
          <meshStandardMaterial map={planTex()} roughness={0.6} />
        </mesh>
      </group>
    </group>
  );
};
const ENTRY_W = 0.95;
const plate414 = () =>
  canvasTexture('r414-plate', 256, 112, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#1a1006';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 84px Oswald';
    ctx.fillText('414', w / 2, h / 2 + 4);
  });

const Corridor: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const wall = std('#ffffff', 0.85, 0, {map: wallpaperTexture()});
  const base = std('#1e120c', 0.6);
  const carpet = std('#ffffff', 0.95, 0, {map: carpetTexture()});
  const after = t >= cue.empty - 0.3;
  const peep = ['peep', 'smile', 'moves', 'back'].includes(shot);
  // the far lamps flicker once the hall is empty (5-frame steps)
  const far = shot === 'empty' && hash(Math.floor(t * 12) + 3) > 0.7 ? 0.25 : 1;
  const eastHoles = EAST_DOORS.map((d) => ({x: d.z - ZC}));
  const westHoles = WEST_DOORS.map((d) => ({x: -(d.z - ZC)}));
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, ZC]} material={carpet} receiveShadow>
        <planeGeometry args={[CX * 2, LEN]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, H, ZC]}>
        <planeGeometry args={[CX * 2, LEN]} />
        <meshStandardMaterial color="#2a201a" roughness={0.9} />
      </mesh>
      {/* walls: east (doors 412, 414, 416...) and west (413, 415...) */}
      <group position={[CX, 0, ZC]} rotation={[0, -Math.PI / 2, 0]}>
        <WallWithDoors length={LEN} height={H} doors={eastHoles} material={wall} base={base} />
      </group>
      <group position={[-CX, 0, ZC]} rotation={[0, Math.PI / 2, 0]}>
        <WallWithDoors length={LEN} height={H} doors={westHoles} material={wall} base={base} />
      </group>
      {/* chair rails and crown moulding */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box size={[0.03, 0.05, LEN]} position={[s * (CX - 0.015), 0.95, ZC]} material={woodM()} cast={false} />
          <Box size={[0.08, 0.1, LEN]} position={[s * (CX - 0.04), H - 0.05, ZC]} material={std('#d8cfbc', 0.7)} cast={false} />
        </group>
      ))}
      <mesh position={[0, H / 2, Z_FAR]}>
        <planeGeometry args={[CX * 2, H]} />
        <meshStandardMaterial color="#0a0606" />
      </mesh>
      <mesh position={[0, H / 2, Z_NEAR]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[CX * 2, H]} />
        <meshStandardMaterial color="#2a1a14" />
      </mesh>
      {/* the doors; 414 is drawn on its own */}
      {EAST_DOORS.filter((d) => d.n !== 414).map((d) => (
        <group key={d.n} position={[CX, 0, d.z]} rotation={[0, -Math.PI / 2, 0]}>
          <Door x={0} number={String(d.n)} open={after ? doorOpen(d.z, 1, Math.max(t, cue.empty)) : doorOpen(d.z, 1, t)} />
        </group>
      ))}
      {WEST_DOORS.map((d) => (
        <group key={d.n} position={[-CX, 0, d.z]} rotation={[0, Math.PI / 2, 0]}>
          <Door x={0} number={String(d.n)} open={after ? doorOpen(d.z, -1, Math.max(t, cue.empty)) : doorOpen(d.z, -1, t)} />
        </group>
      ))}
      <RoomDoor t={t} />
      {/* a DND hanger on 418, a tray left out at 417 */}
      <group position={[CX - 0.06, 0.86, -8 + 0.36]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh>
          <planeGeometry args={[0.1, 0.25]} />
          <meshStandardMaterial map={dndTex()} roughness={0.8} />
        </mesh>
      </group>
      <group position={[-CX + 0.35, 0, -6.7]}>
        <Box size={[0.45, 0.03, 0.32]} position={[0, 0.015, 0]} material={std('#c8ccd0', 0.3, 0.4)} />
        <mesh material={std('#e8e4da', 0.6)} position={[0.08, 0.05, 0]}>
          <cylinderGeometry args={[0.1, 0.08, 0.03, 20]} />
        </mesh>
      </group>
      {/* sconces between the doors, on to the far end where they look like stars */}
      {Array.from({length: 14}, (_, i) => 6 - i * 4).map((z, i) => (
        <group key={z}>
          <Sconce position={[CX - 0.005, 1.85, z]} rotationY={-Math.PI / 2} intensity={z < -24 ? far : 1} />
          <Sconce position={[-CX + 0.005, 1.85, z - 2]} rotationY={Math.PI / 2} intensity={z < -24 ? far : 1} />
          {i < 9 && <pointLight position={[0, 2.2, z - 1]} intensity={peep ? 1.4 : 1.8} distance={5.5} decay={1.8} color="#ffc488" />}
        </group>
      ))}
      {/* paintings between doors */}
      {[3, -5, -13].map((z, i) => (
        <Painting key={z} position={[-CX + 0.02, 1.55, z]} rotationY={Math.PI / 2} v={i} size={[0.6, 0.45]} />
      ))}
      {/* the room-service cart he brought (not there until he is) */}
      {t > cue.service - 2 && <Cart position={[0.72, 0, 0.85]} yaw={0.05} />}
      {/* after they've gone: a slipper left on the carpet */}
      {after && <Slipper position={[0.15, 0, -5.2]} yaw={0.6} />}
      <hemisphereLight args={['#6a4a34', '#140a08', 0.45]} />
    </group>
  );
};

// ============================================================== room 414
const Room414Set: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const paper = std('#ffffff', 0.85, 0, {map: paperTex('r414room', '#6a5a48', '#5e4f3e')});
  const carpet = std('#ffffff', 0.95, 0, {map: roomCarpet()});
  const tile = std('#2e2e2c', 0.4, 0, {map: tileTex()});
  const {x0, x1, z0, z1, h, passage, bathZ, wardZ} = ROOM;
  const xc = (x0 + x1) / 2;
  // the bathroom door stands a hand's width open; fingers curl round its edge on the whisper
  const bathOpen = 0.17;
  const fingers = easeOut(clamp((t - cue.fingers) / 1.4));
  const showFingers = ['gap', 'choiceB'].includes(shot) && t > cue.fingers;
  // the light under the door: on while someone stands in the corridor light; dims on "dark", two shadows on "two"
  const stripOn = t < cue.dark ? 1 : t < cue.two ? lerp(1, 0.12, easeInOut(clamp((t - cue.dark) / 0.25))) : 0.85;
  const feet = (t > cue.service - 0.5 && t < cue.moves + 0.6) || t > cue.two;
  const cardChars = shot === 'rule' ? ((t - shotOf('rule').start) / (shotOf('rule').end - shotOf('rule').start - 0.25)) * 78 : shot === 'card' ? -1 : 78;
  const bdx = BATH_DOOR.x - BATH_DOOR.w / 2;
  return (
    <group>
      {/* floor and ceiling */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(passage + x1) / 2, 0.002, 0]} material={carpet} receiveShadow>
        <planeGeometry args={[x1 - passage, z1 - z0]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(x0 + passage) / 2, 0.002, (wardZ + bathZ) / 2]} material={carpet} receiveShadow>
        <planeGeometry args={[passage - x0, bathZ - wardZ]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[xc, h, 0]}>
        <planeGeometry args={[x1 - x0, z1 - z0]} />
        <meshStandardMaterial color="#d8d0c0" roughness={0.9} />
      </mesh>
      {/* walls: the entry wall (west, with the door hole), north, south, east */}
      <group position={[x0 + 0.002, 0, (wardZ + bathZ) / 2]} rotation={[0, Math.PI / 2, 0]}>
        <WallWithDoors length={bathZ - wardZ} height={h} doors={[{x: -(0 - (wardZ + bathZ) / 2), width: ENTRY_W}]} material={paper} base={std('#2a1c14', 0.6)} />
      </group>
      <mesh position={[xc + (passage - x0) / 2, h / 2, z1]} rotation={[0, Math.PI, 0]} material={paper}>
        <planeGeometry args={[x1 - passage, h]} />
      </mesh>
      <mesh position={[xc + (passage - x0) / 2, h / 2, z0]} material={paper}>
        <planeGeometry args={[x1 - passage, h]} />
      </mesh>
      <mesh position={[x1, h / 2, 0]} rotation={[0, -Math.PI / 2, 0]} material={paper}>
        <planeGeometry args={[z1 - z0, h]} />
      </mesh>
      {/* the bathroom's wall on the passage, with its door hole; its east wall in the bedroom */}
      <group position={[(x0 + passage) / 2, 0, bathZ]} rotation={[0, Math.PI, 0]}>
        <WallWithDoors length={passage - x0} height={h} doors={[{x: -(BATH_DOOR.x - (x0 + passage) / 2), width: BATH_DOOR.w, height: 2.05}]} material={paper} base={std('#2a1c14', 0.6)} />
      </group>
      <mesh position={[passage, h / 2, (bathZ + z1) / 2]} rotation={[0, Math.PI / 2, 0]} material={paper}>
        <planeGeometry args={[z1 - bathZ, h]} />
      </mesh>
      {/* the wardrobe wall: two sliding doors */}
      <mesh position={[(x0 + passage) / 2, h / 2, wardZ]} material={paper}>
        <planeGeometry args={[passage - x0, h]} />
      </mesh>
      {[0, 1].map((k) => (
        <Box key={k} size={[0.82, 2.2, 0.03]} position={[x0 + 0.55 + k * 0.84, 1.1, wardZ + 0.02 + k * 0.03]} material={woodM()} />
      ))}
      <mesh position={[passage, h / 2, (z0 + wardZ) / 2]} rotation={[0, Math.PI / 2, 0]} material={paper}>
        <planeGeometry args={[wardZ - z0, h]} />
      </mesh>
      {/* inside the bathroom: dark tile, the sink, the mirror (nothing in it), a shower curtain */}
      <group>
        <mesh position={[(x0 + passage) / 2, h / 2, z1 - 0.002]} rotation={[0, Math.PI, 0]} material={tile}>
          <planeGeometry args={[passage - x0, h]} />
        </mesh>
        <mesh position={[x0 + 0.003, h / 2, (bathZ + z1) / 2]} rotation={[0, Math.PI / 2, 0]} material={tile}>
          <planeGeometry args={[z1 - bathZ, h]} />
        </mesh>
        <mesh position={[passage - 0.003, h / 2, (bathZ + z1) / 2]} rotation={[0, -Math.PI / 2, 0]} material={tile}>
          <planeGeometry args={[z1 - bathZ, h]} />
        </mesh>
        <mesh position={[(x0 + passage) / 2, 0.003, (bathZ + z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} material={tile}>
          <planeGeometry args={[passage - x0, z1 - bathZ]} />
        </mesh>
        <mesh position={[(x0 + passage) / 2, h - 0.003, (bathZ + z1) / 2]} rotation={[Math.PI / 2, 0, 0]}>
          <planeGeometry args={[passage - x0, z1 - bathZ]} />
          <meshStandardMaterial color="#cfccc4" />
        </mesh>
        <Box size={[0.6, 0.85, 0.45]} position={[2.5, 0.43, z1 - 0.25]} material={std('#e8e6e0', 0.3)} />
        <Box size={[0.7, 0.9, 0.02]} position={[2.5, 1.55, z1 - 0.012]} material={std('#3a4048', 0.1, 0.3)} />
        <mesh material={std('#d8dcd8', 0.8)} position={[1.45, 1.2, (bathZ + z1) / 2]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[1.3, 2.0]} />
        </mesh>
      </group>
      {/* the bathroom door, hinged at its west end, ajar into the dark */}
      <group position={[bdx, 0, bathZ]} rotation={[0, -bathOpen, 0]}>
        <Box size={[BATH_DOOR.w, 2.05, 0.04]} position={[BATH_DOOR.w / 2, 1.025, 0.02]} material={std('#d8d0c0', 0.6)} />
        <mesh material={brassM()} position={[BATH_DOOR.w - 0.08, 1.0, -0.03]}>
          <sphereGeometry args={[0.028, 16, 12]} />
        </mesh>
        {/* pale fingers curling round the edge of the door, from inside */}
        {showFingers &&
          [0, 1, 2, 3].map((k) => (
            <group key={k} position={[BATH_DOOR.w + 0.004, 1.13 + k * 0.026, 0.02 + 0.03 * (1 - fingers)]}>
              <mesh material={std('#c9c5bb', 0.6)} rotation={[0, 0.5, Math.PI / 2]} position={[-0.008 * fingers, 0, -0.022]}>
                <capsuleGeometry args={[0.0065, 0.026 + (k === 1 || k === 2 ? 0.01 : 0), 6, 10]} />
              </mesh>
              <mesh material={std('#c9c5bb', 0.6)} rotation={[0, -0.6, Math.PI / 2]} position={[-0.022 * fingers, 0, -0.038]}>
                <capsuleGeometry args={[0.006, 0.014, 6, 10]} />
              </mesh>
              <mesh material={std('#4a3a34', 0.5)} position={[-0.03 * fingers, 0, -0.044]} scale={[0.6, 1, 1]}>
                <sphereGeometry args={[0.005, 8, 6]} />
              </mesh>
            </group>
          ))}
      </group>
      {/* casing round the bathroom door */}
      <Box size={[0.06, 2.1, 0.03]} position={[bdx - 0.03, 1.05, bathZ - 0.015]} material={std('#d8d0c0', 0.6)} />
      <Box size={[0.06, 2.1, 0.03]} position={[bdx + BATH_DOOR.w + 0.03, 1.05, bathZ - 0.015]} material={std('#d8d0c0', 0.6)} />
      <Box size={[BATH_DOOR.w + 0.12, 0.06, 0.03]} position={[BATH_DOOR.x, 2.08, bathZ - 0.015]} material={std('#d8d0c0', 0.6)} />
      {/* the bed: headboard on the east wall, white duvet, four pillows, a red runner; the card on the pillow */}
      <group position={[5.15, 0, 0]}>
        <Box size={[2.1, 0.32, 1.75]} position={[0, 0.16, 0]} material={darkWood()} />
        <Box size={[2.0, 0.24, 1.66]} position={[0, 0.44, 0]} material={std('#efece4', 0.85)} />
        <Box size={[1.6, 0.08, 1.74]} position={[-0.2, 0.58, 0]} material={std('#f4f1ea', 0.9)} />
        <Box size={[0.5, 0.09, 1.76]} position={[-0.55, 0.63, 0]} material={std('#6e1a1c', 0.8)} />
        {[-0.42, 0.42].map((z) => (
          <group key={z}>
            <mesh material={std('#f4f1ea', 0.9)} position={[0.82, 0.72, z]} rotation={[0, 0, 0.55]} scale={[0.08, 0.2, 0.34]}>
              <sphereGeometry args={[1, 24, 16]} />
            </mesh>
            <mesh material={std('#ffffff', 0.9)} position={[0.66, 0.68, z]} rotation={[0, 0, 0.32]} scale={[0.07, 0.17, 0.33]}>
              <sphereGeometry args={[1, 24, 16]} />
            </mesh>
          </group>
        ))}
        <Box size={[0.08, 1.3, 1.9]} position={[1.03, 0.65, 0]} material={std('#4a2a22', 0.8)} />
      </group>
      {/* the card, propped on the pillow */}
      <group position={PILLOW} rotation={[0, -Math.PI / 2, 0.0]}>
        <group rotation={[-0.35, 0, 0]}>
          <Box size={[0.13, 0.18, 0.003]} material={std('#efe6d2', 0.8)} />
          <mesh position={[0, 0, 0.0025]}>
            <planeGeometry args={[0.125, 0.175]} />
            <meshStandardMaterial map={cardChars < 0 ? cardBlank() : cardTex(clamp(cardChars, 0, 78))} roughness={0.8} />
          </mesh>
        </group>
      </group>
      {/* nightstands, lamps, the phone, a clock */}
      {[-1.2, 1.2].map((z) => (
        <group key={z} position={[5.9, 0, z]}>
          <Box size={[0.45, 0.55, 0.45]} position={[0, 0.275, 0]} material={darkWood()} />
          <Lamp position={[0.05, 0.55, z > 0 ? 0.05 : -0.05]} />
        </group>
      ))}
      <Box size={[0.16, 0.06, 0.2]} position={[5.85, 0.58, -1.05]} material={std('#1c1c1e', 0.4)} />
      <group position={[5.8, 0.6, 1.05]} rotation={[0, -Math.PI / 2, 0]}>
        <Box size={[0.16, 0.07, 0.06]} material={std('#111', 0.4)} />
        <mesh position={[0, 0, 0.031]}>
          <planeGeometry args={[0.14, 0.05]} />
          <meshBasicMaterial map={clockTexture('3:14')} toneMapped={false} />
        </mesh>
      </group>
      <Painting position={[x1 - 0.02, 1.75, 0]} rotationY={-Math.PI / 2} v={4} size={[1.0, 0.6]} />
      {/* the desk, its chair, the TV on the dresser */}
      <group position={[4.4, 0, z1 - 0.3]}>
        <Box size={[1.2, 0.05, 0.55]} position={[0, 0.75, 0]} material={woodM()} />
        {[-0.55, 0.55].map((x) => (
          <Box key={x} size={[0.05, 0.75, 0.5]} position={[x, 0.375, 0]} material={woodM()} />
        ))}
        <Lamp position={[0.42, 0.775, 0.05]} on={0.6} />
        <Box size={[0.25, 0.01, 0.33]} position={[-0.2, 0.78, 0.0]} material={std('#e8e2d2', 0.8)} />
        <Box size={[0.5, 0.05, 0.45]} position={[0, 0.46, -0.55]} material={std('#4a2a22', 0.8)} />
        <Box size={[0.5, 0.55, 0.05]} position={[0, 0.75, -0.78]} material={std('#4a2a22', 0.8)} />
      </group>
      <group position={[3.7, 0, z0 + 0.3]}>
        <Box size={[1.2, 0.75, 0.5]} position={[0, 0.375, 0]} material={darkWood()} />
        <Box size={[0.95, 0.56, 0.04]} position={[0, 1.08, -0.05]} material={std('#0a0a0c', 0.15)} />
      </group>
      {/* the window: heavy curtains, a thin line of city glow between them */}
      <group position={[5.1, 0, z0 + 0.02]}>
        <mesh position={[0, 1.5, 0]} material={glow('#3a4a6a', 0.35)}>
          <planeGeometry args={[0.1, 2.0]} />
        </mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} material={std('#5a1a1c', 0.9)} position={[s * 0.45, 1.3, 0.08]} scale={[0.42, 1.25, 0.06]}>
            <cylinderGeometry args={[1, 1, 2, 24]} />
          </mesh>
        ))}
      </group>
      <Suitcase position={[3.3, 0, -0.55]} yaw={0.2} />
      {/* the entry: the light from the corridor spilling under the door */}
      <mesh rotation={[-Math.PI / 2, 0, -Math.PI / 2]} position={[x0 + SPILL.d / 2, 0.006, 0]}>
        <planeGeometry args={[SPILL.w, SPILL.d]} />
        <meshBasicMaterial map={stripTex(feet)} transparent opacity={stripOn} color={new THREE.Color(1.15, 0.92, 0.66)} toneMapped={false} depthWrite={false} />
      </mesh>
      <mesh position={[x0 + 0.004, 0.007, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[ENTRY_W - 0.02, 0.012]} />
        <meshBasicMaterial map={gapTex(feet)} color={new THREE.Color(2.0 * stripOn, 1.6 * stripOn, 1.15 * stripOn)} toneMapped={false} />
      </mesh>
      {['service', 'under', 'knock'].includes(shot) && <pointLight position={[2.1, 0.55, 0.45]} intensity={0.32} distance={2.6} decay={1.8} color="#d8b890" />}
    </group>
  );
};

// ============================================================== people
const People: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const bh = bellhopAt(t);
  const inRoom = ['room', 'card', 'rule', 'laugh', 'knock', 'service', 'order', 'lean', 'behind', 'bathroom', 'gap', 'alone', 'under', 'choice', 'choiceA', 'choiceB', 'final'].includes(shot);
  const corridor = ['hall', 'doors', 'peep', 'smile', 'moves', 'hallKnock', 'opens', 'nextOnes', 'procession', 'follows', 'empty', 'back'].includes(shot);
  const out: React.ReactNode[] = [];
  // you
  if (shot === 'hall') {
    const u = clamp((t - shotOf('hall').start) / 6);
    out.push(<Character key="you" outfit="traveler" face="stare" faceHi position={[0.25, 0, lerp(4.4, 1.2, u)]} rotationY={Math.PI} walk={t * 5.4} stride={0.35} armR={0.05} inHandR={<Carried />} breathe={t} />);
  }
  if (shot === 'room' || shot === 'card') {
    const u = easeOut(clamp((t - shotOf('room').start) / 2.2));
    out.push(<Character key="you" outfit="traveler" face="stare" faceHi position={[lerp(2.6, 3.9, u), 0, lerp(-0.2, 0.2, u)]} rotationY={Math.PI / 2 - 0.1} walk={u < 1 ? t * 5 : 0} stride={0.3 * (1 - u)} headPitch={0.25} breathe={t} />);
  }
  if (shot === 'laugh' || shot === 'knock' || shot === 'rule') {
    const snap = shot === 'knock' ? easeOut(clamp((t - cue.knocks1[0]) / 0.25)) : 0;
    out.push(<Character key="you" outfit="traveler" face={shot === 'knock' ? 'fear' : 'smirk'} faceHi sit position={YOU_BED} rotationY={-Math.PI / 2} headPitch={shot === 'laugh' ? 0.15 - snap * 0.1 : -0.05} armL={-0.5} armR={-0.5} breathe={t} />);
  }
  if (shot === 'order' || shot === 'service') {
    out.push(<Character key="you" outfit="traveler" face="stare" faceHi position={[3.8, 0, 0.05]} rotationY={-Math.PI / 2} headPitch={0.05} breathe={t} />);
  }
  if (['behind', 'alone', 'choice', 'final'].includes(shot)) {
    const turn = shot === 'behind' ? easeInOut(clamp((t - cue.behind) / 0.9)) : 1;
    const yaw = shot === 'choice' || shot === 'final' ? Math.PI / 2 : shot === 'alone' ? Math.PI / 2 - 0.1 : -Math.PI / 2 + turn * 1.0;
    const p: V3 = shot === 'choice' || shot === 'final' ? [2.9, 0, 0.27] : shot === 'alone' ? [1.95, 0, -0.15] : YOU_DOOR;
    out.push(<Character key="you" outfit="traveler" face={shot === 'behind' && turn < 0.5 ? 'stare' : 'fear'} faceHi position={p} rotationY={yaw} headYaw={shot === 'behind' ? turn * 0.5 : 0} breathe={t * 1.6} />);
  }
  // the bellhop
  if (corridor && t < cue.empty - 0.3 && shot !== 'hall' && shot !== 'doors') {
    const lean = shot === 'back';
    const knockArm = -1.5 * bh.knock;
    out.push(
      <Character
        key="bh"
        outfit="bellboy"
        face="bellhopGrin"
        faceHi
        position={lean ? [CX - 0.85, 0, 0] : [bh.x, 0, bh.z]}
        rotationY={bh.yaw}
        walk={bh.walk}
        stride={bh.walk ? 0.32 : 0}
        armR={knockArm || 0}
        hunch={lean ? 0.12 : 0}
        headPitch={lean ? -0.08 : 0}
        breathe={0}
      />,
    );
  }
  if (shot === 'back') {
    out.push(<Character key="bh" outfit="bellboy" face="bellhopGrin" faceHi position={[CX - 0.85, 0, 0]} rotationY={Math.PI / 2} hunch={0.12} headPitch={-0.08} breathe={0} />);
  }
  // the guests
  if (corridor && t < cue.empty - 0.3 && t > cue.opens) {
    GUESTS.forEach((g, i) => {
      const p = guestAt(i, t);
      if (!p.shown || p.z < -40) return;
      out.push(<Character key={`g${i}`} outfit={g.outfit} face="sleepwalker" faceHi position={[p.x, 0, p.z]} rotationY={p.yaw} walk={p.walk} stride={p.walk ? 0.22 : 0} headPitch={0.18} hunch={0.06} armL={0.04} armR={0.04} breathe={t} />);
    });
  }
  return <group>{out}</group>;
};

// ============================================================== lights per shot
const RoomLights: React.FC<{t: number; shot: ShotId}> = ({shot}) => {
  const lamps = shot === 'choice' || shot === 'final' || shot.startsWith('choice') ? 0.75 : 1;
  return (
    <group>
      <hemisphereLight args={['#5a4a3a', '#140c08', 0.42]} />
      {[-1.2, 1.2].map((z) => (
        <pointLight key={z} position={[5.95, 1.05, z]} intensity={2.6 * lamps} distance={6} decay={1.6} color="#ffc080" castShadow={z > 0} />
      ))}
      <pointLight position={[4.8, 1.3, 2.0]} intensity={1.0 * lamps} distance={4} decay={1.6} color="#ffc890" />
      {/* the small light over the entry */}
      <pointLight position={[1.9, 2.45, -0.1]} intensity={0.9} distance={3.2} decay={1.8} color="#ffd0a0" />
      <mesh position={[1.9, ROOM.h - 0.01, -0.1]} rotation={[Math.PI / 2, 0, 0]} material={glow('#ffe0b8', 1.2)}>
        <circleGeometry args={[0.08, 20]} />
      </mesh>
    </group>
  );
};

export const Room414Scene: React.FC<{t: number; shot: ShotId; set: 'street' | 'lobby' | 'hotel' | 'black'}> = ({t, shot, set}) => {
  if (set === 'street') return <Street t={t} />;
  if (set === 'lobby') return <Lobby t={t} shot={shot} />;
  if (set !== 'hotel') return null;
  const corridorShot = ['hall', 'doors', 'peep', 'smile', 'moves', 'hallKnock', 'opens', 'nextOnes', 'procession', 'follows', 'empty', 'back'].includes(shot);
  return (
    <group>
      <Atmos color={corridorShot ? '#0a0605' : '#070504'} density={corridorShot ? 0.03 : 0.0} />
      <Corridor t={t} shot={shot} />
      <Room414Set t={t} shot={shot} />
      {!corridorShot && <RoomLights t={t} shot={shot} />}
      {(shot === 'card' || shot === 'rule') && <pointLight position={[PILLOW[0] - 0.7, PILLOW[1] + 0.6, PILLOW[2] - 0.3]} intensity={1.1} distance={2.2} decay={1.8} color="#ffe2b8" />}
      <People t={t} shot={shot} />
      {['peep', 'smile', 'moves', 'back', 'service'].includes(shot) && <Spot position={[0.98, 1.95, 0.45]} target={[0.4, 1.4, 0]} color="#ffd2a0" intensity={3} angle={0.5} penumbra={0.8} distance={4} decay={1.4} />}
      {corridorShot && <Spot position={[0, H - 0.1, 2.2]} target={[0, 0, -2]} color="#ffcf98" intensity={6} angle={0.9} distance={9} decay={1.5} shadow />}
    </group>
  );
};

void BH_414;
void add;
