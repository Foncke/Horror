import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect} from 'react';
import * as THREE from 'three';
import {Character} from '../../three/Character';
import {Box, Spot, std} from '../../three/Common';
import {FaceKind, boardsTexture, brickTexture, canvasTexture, cityTexture, paintingTexture} from '../../three/textures';
import {clamp, easeInOut, hash, lerp} from '../../lib/timeline';
import {
  BED, BED_DOOR, CAM_POS, CLOCK, DOUBLE_LIVE, FRONT_DOOR, H, LIE, OUTSIDE, SIT, SPEAKER, STAND, SetName, ShotId, add, cue, footageWalk, shotOf, speaking,
  turnAt, walkPos,
} from './cues';

type V3 = [number, number, number];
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
const wallTex = () =>
  canvasTexture(
    'sp-wall',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#8c8a86';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 2400; i++) {
        const v = 120 + Math.floor(hash(i * 3.1) * 30);
        ctx.fillStyle = `rgba(${v},${v},${v - 4},0.05)`;
        ctx.fillRect(hash(i * 1.7) * w, hash(i * 2.3) * h, 2 + hash(i) * 3, 2 + hash(i + 1) * 3);
      }
    },
    {repeat: [4, 2]},
  );
/** The speaker's fabric grille: a fine knit. */
const grilleTex = () =>
  canvasTexture(
    'sp-grille',
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#3a3c40';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      for (let y = 0; y < h; y += 4) for (let x = (y / 4) % 2 ? 2 : 0; x < w; x += 4) ctx.fillRect(x, y, 2, 2);
    },
    {repeat: [6, 2]},
  );
const clockTex = (text: string) =>
  canvasTexture(`sp-clock-${text}`, 256, 112, (ctx, w, h) => {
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
const rugTex = (key: string, a: string, b: string) =>
  canvasTexture(`sp-rug-${key}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = a;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = b;
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    for (let i = 0; i < 3000; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.04 + hash(i) * 0.06})`;
      ctx.fillRect(hash(i * 1.3) * w, hash(i * 2.9) * h, 2, 2);
    }
  });
/** A family photo in a frame (blurred shapes: two people and a sky). */
const photoTex = (v: number) =>
  canvasTexture(`sp-photo-${v}`, 128, 160, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, ['#8ab0d8', '#d8a878', '#9ac0a0'][v % 3]);
    g.addColorStop(1, '#4a4a3a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(40,30,30,0.85)';
    [[44, 60], [84, 66]].forEach(([x, y]) => {
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - 16, y + 12, 32, 70);
    });
  });

// ============================================================== the smart speaker
/** A cylinder in grey fabric with a glowing ring on top. glow 0..1; cord on/off. */
const SmartSpeaker: React.FC<{glow: number; t: number}> = ({glow, t}) => {
  const fabric = m('sp-fabric', () => new THREE.MeshStandardMaterial({map: grilleTex(), roughness: 0.95}));
  const ring = 0.25 + 0.75 * glow;
  const swirl = (t * 1.6) % (Math.PI * 2);
  return (
    <group>
      <mesh material={fabric} position={[0, 0.05, 0]} castShadow>
        <cylinderGeometry args={[0.052, 0.056, 0.1, 40]} />
      </mesh>
      <mesh material={std('#1a1b1e', 0.4)} position={[0, 0.102, 0]}>
        <cylinderGeometry args={[0.05, 0.052, 0.006, 40]} />
      </mesh>
      {/* the light ring: a blue band that swirls while it listens and talks */}
      <mesh position={[0, 0.104, 0]} rotation={[-Math.PI / 2, 0, swirl]}>
        <ringGeometry args={[0.036, 0.046, 48, 1, 0, Math.PI * 2]} />
        <meshBasicMaterial color={glow > 0.01 ? new THREE.Color().setRGB(0.15 * ring * 3, 0.6 * ring * 3, 1.0 * ring * 3) : '#101216'} toneMapped={false} />
      </mesh>
      {glow > 0.01 && (
        <mesh position={[0, 0.106, 0]} rotation={[-Math.PI / 2, 0, swirl]}>
          <ringGeometry args={[0.036, 0.046, 24, 1, 0, Math.PI * 0.5]} />
          <meshBasicMaterial color={new THREE.Color().setRGB(1.6, 2.4, 3.0)} toneMapped={false} />
        </mesh>
      )}
      {[0, 1, 2, 3].map((k) => (
        <mesh key={k} material={std('#2a2c30', 0.5)} position={[Math.cos(k * 1.57 + 0.78) * 0.022, 0.106, Math.sin(k * 1.57 + 0.78) * 0.022]}>
          <cylinderGeometry args={[0.004, 0.004, 0.002, 10]} />
        </mesh>
      ))}
      {glow > 0.01 && <pointLight position={[0, 0.2, 0]} intensity={0.9 * glow} distance={2.6} decay={1.6} color="#4aa8ff" />}
    </group>
  );
};

// ============================================================== the apartment
const Bedroom: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const wall = m('sp-wallmat', () => new THREE.MeshStandardMaterial({map: wallTex(), roughness: 0.95}));
  const floor = m('sp-floor', () => new THREE.MeshStandardMaterial({map: boardsTexture(), roughness: 0.8, color: '#8a7462'}));
  const night2 = t >= cue.night2 - 0.5;
  const clock = night2 ? '3:00' : t < cue.wake - 0.6 ? '2:59' : '3:00';
  const unplugged = t >= cue.unplug + 0.25;
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={floor} receiveShadow>
        <planeGeometry args={[4, 4]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, H, 0]} material={std('#3a3a40', 0.95)}>
        <planeGeometry args={[4, 4]} />
      </mesh>
      {/* walls: west (bed), south (closet), north (window), east (door to the hallway) */}
      <Box size={[0.1, H, 4]} position={[-2.05, H / 2, 0]} material={wall} />
      <Box size={[4, H, 0.1]} position={[0, H / 2, 2.05]} material={wall} />
      <Box size={[1.4, H, 0.1]} position={[-1.3, H / 2, -2.05]} material={wall} />
      <Box size={[1.0, H, 0.1]} position={[1.5, H / 2, -2.05]} material={wall} />
      <Box size={[1.6, 0.85, 0.1]} position={[0.2, 0.425, -2.05]} material={wall} />
      <Box size={[1.6, 0.45, 0.1]} position={[0.2, H - 0.225, -2.05]} material={wall} />
      <Box size={[0.1, H, BED_DOOR.z + 2 - 0.45]} position={[2.05, H / 2, (-2 + BED_DOOR.z - 0.45) / 2]} material={wall} />
      <Box size={[0.1, H, 2 - BED_DOOR.z - 0.45]} position={[2.05, H / 2, (2 + BED_DOOR.z + 0.45) / 2]} material={wall} />
      <Box size={[0.1, H - 2.1, 0.9]} position={[2.05, 2.1 + (H - 2.1) / 2, BED_DOOR.z]} material={wall} />
      {/* the window: blinds, the city behind */}
      <mesh position={[0.2, 1.45, -2.6]}>
        <planeGeometry args={[3.5, 2.2]} />
        <meshBasicMaterial map={cityTexture()} color="#6a7088" toneMapped={false} />
      </mesh>
      {Array.from({length: 18}, (_, k) => (
        <mesh key={k} position={[0.2, 2.0 - k * 0.064, -1.98]} rotation={[0.6, 0, 0]} material={std('#d8d6d0', 0.6)} castShadow>
          <boxGeometry args={[1.55, 0.004, 0.05]} />
        </mesh>
      ))}
      {/* the bedroom door, open into the dark hallway */}
      <group position={[2.02, 0, BED_DOOR.z - 0.45]} rotation={[0, 1.2, 0]}>
        <Box size={[0.04, 2.08, 0.9]} position={[0, 1.04, 0.45]} material={std('#d8d4cc', 0.6)} />
        <mesh position={[0.04, 1.0, 0.8]} material={std('#b8b4aa', 0.3, 0.6)}>
          <sphereGeometry args={[0.03, 12, 8]} />
        </mesh>
      </group>
      {/* the bed: headboard on the west wall, a grey duvet, two pillows */}
      <group position={[BED.x, 0, BED.z]}>
        <Box size={[BED.len, 0.3, BED.wid]} position={[0, 0.15, 0]} material={std('#3a3530', 0.7)} />
        <Box size={[BED.len - 0.06, 0.2, BED.wid - 0.06]} position={[0, 0.4, 0]} material={std('#d8d4cc', 0.9)} />
        <Box size={[0.08, 1.0, BED.wid + 0.06]} position={[-BED.len / 2 - 0.02, 0.6, 0]} material={std('#3a3530', 0.7)} />
        <mesh position={[0.35, 0.56, 0]} scale={[0.68, 0.1, BED.wid * 0.52]} material={std('#4a5260', 0.95)} castShadow receiveShadow>
          <sphereGeometry args={[1, 28, 16]} />
        </mesh>
        <Box size={[1.3, 0.1, BED.wid + 0.04]} position={[0.35, 0.53, 0]} material={std('#4a5260', 0.95)} />
        {[-0.34, 0.34].map((z) => (
          <mesh key={z} position={[-BED.len / 2 + 0.22, 0.58, z]} rotation={[0, 0, 0.2]} scale={[0.14, 0.08, 0.3]} material={std('#e6e2da', 0.9)}>
            <sphereGeometry args={[1, 20, 12]} />
          </mesh>
        ))}
      </group>
      {/* nightstand: the speaker (until he grabs it), the clock, a lamp (off), a book, a charging phone */}
      <group position={STAND}>
        <Box size={[0.42, 0.5, 0.38]} position={[0, 0.25, 0]} material={std('#3a3530', 0.65)} />
        <Box size={[0.38, 0.015, 0.02]} position={[0.21, 0.36, 0]} material={std('#2a2420', 0.5)} cast={false} />
        <mesh position={[0.06, 0.52, 0.12]} material={std('#6a2a24', 0.8)} rotation={[0, 0.3, 0]}>
          <boxGeometry args={[0.15, 0.03, 0.2]} />
        </mesh>
        <mesh position={[-0.12, 0.52, -0.12]} material={std('#2a2c30', 0.4, 0.6)}>
          <cylinderGeometry args={[0.05, 0.06, 0.03, 18]} />
        </mesh>
        <mesh position={[-0.12, 0.65, -0.12]} material={std('#2a2c30', 0.4, 0.6)}>
          <cylinderGeometry args={[0.007, 0.007, 0.24, 8]} />
        </mesh>
        <mesh position={[-0.12, 0.78, -0.12]} material={std('#d8d0bc', 0.9, 0, {side: THREE.DoubleSide})}>
          <cylinderGeometry args={[0.06, 0.1, 0.12, 22, 1, true]} />
        </mesh>
      </group>
      <group position={CLOCK} rotation={[0, -0.55, 0]}>
        <Box size={[0.17, 0.08, 0.07]} position={[0, 0.04, 0]} material={std('#0c0c0e', 0.4)} />
        <mesh position={[0.0355, 0.04, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[0.055, 0.15]} />
          <meshBasicMaterial color="#000" />
        </mesh>
        <mesh position={[0.0365, 0.04, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[0.15, 0.066]} />
          <meshBasicMaterial map={clockTex(clock)} toneMapped={false} />
        </mesh>
        <pointLight position={[0.15, 0.06, 0]} intensity={0.07} distance={1.2} decay={2} color="#ff3a20" />
      </group>
      {/* the speaker on the nightstand, its cord running down to the outlet behind */}
      {t < cue.grab + 0.35 && (
        <group position={SPEAKER}>
          <SmartSpeaker glow={speakerGlow(t)} t={t} />
        </group>
      )}
      <Cord unplugged={unplugged} t={t} />
      {/* closet: sliding doors on the south wall, one left open a hand's width on the black inside */}
      <group position={[-0.4, 0, 1.98]}>
        <Box size={[1.4, 2.1, 0.05]} position={[-0.75, 1.05, -0.04]} material={std('#e4e0d8', 0.6)} cast={false} />
        <Box size={[1.4, 2.1, 0.05]} position={[0.55, 1.05, -0.1]} material={std('#e4e0d8', 0.6)} cast={false} />
        <mesh position={[-0.12, 1.05, -0.01]}>
          <planeGeometry args={[0.2, 2.1]} />
          <meshBasicMaterial color="#020203" />
        </mesh>
        {[-0.2, 0.0].map((x, i) => (
          <Box key={i} size={[0.02, 0.3, 0.02]} position={[x + (i ? 0.62 : -0.15), 1.0, -0.13 + i * 0.06]} material={std('#9a968c', 0.3, 0.7)} cast={false} />
        ))}
      </group>
      {/* desk and chair by the window, a laptop, a plant; a laundry basket; posters */}
      <group position={[1.55, 0, -1.4]}>
        <Box size={[0.7, 0.04, 1.0]} position={[0, 0.74, 0]} material={std('#6a5a48', 0.6)} />
        {[[-0.3, -0.45], [-0.3, 0.45], [0.3, -0.45], [0.3, 0.45]].map(([x, z], i) => (
          <Box key={i} size={[0.04, 0.72, 0.04]} position={[x, 0.36, z]} material={std('#222', 0.5, 0.5)} />
        ))}
        <Box size={[0.32, 0.02, 0.24]} position={[0, 0.77, 0.1]} rotation={[0, 0.3, 0]} material={std('#8a8e96', 0.35, 0.7)} />
        <mesh position={[0.15, 0.85, -0.35]} material={std('#3a5a2e', 0.9)}>
          <sphereGeometry args={[0.12, 12, 10]} />
        </mesh>
        <mesh position={[0.15, 0.77, -0.35]} material={std('#8a5a3a', 0.8)}>
          <cylinderGeometry args={[0.07, 0.06, 0.1, 14]} />
        </mesh>
      </group>
      <mesh position={[1.4, 0.22, 1.5]} material={std('#b8a888', 0.9)}>
        <cylinderGeometry args={[0.22, 0.19, 0.44, 18, 1, true]} />
      </mesh>
      <mesh position={[1.4, 0.4, 1.5]} material={std('#6a7a8a', 0.95)} scale={[0.2, 0.08, 0.2]}>
        <sphereGeometry args={[1, 12, 8]} />
      </mesh>
      {[[-2.0, 1.55, 0.95, Math.PI / 2, 2], [-2.0, 1.6, -0.95, Math.PI / 2, 4]].map(([x, y, z, r, v], i) => (
        <group key={i} position={[x as number, y as number, z as number]} rotation={[0, r as number, 0]}>
          <Box size={[0.5, 0.64, 0.02]} material={std('#141416', 0.6)} />
          <mesh position={[0, 0, 0.012]}>
            <planeGeometry args={[0.45, 0.58]} />
            <meshStandardMaterial map={paintingTexture(v as number)} roughness={0.7} />
          </mesh>
        </group>
      ))}
      <mesh position={[0.3, 0.006, 0.3]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[1.8, 1.3]} />
        <meshStandardMaterial map={rugTex('bed', '#3a3440', '#5a4e58')} roughness={0.95} />
      </mesh>
      {/* ceiling light (off) */}
      <mesh position={[0, H - 0.04, 0]} material={std('#d8d4cc', 0.7)}>
        <cylinderGeometry args={[0.17, 0.19, 0.05, 24]} />
      </mesh>
      {shot === 'drop' && <DroppedSpeaker t={t} />}
    </group>
  );
};

/** The ring's glow: on while the speaker talks (and a moment before), dark once unplugged except... it isn't. */
export const speakerGlow = (t: number) => {
  if (t >= cue.dark) return 0; // unplugged: the light is gone (the voice goes on)
  if (speaking(t)) return 0.75 + 0.25 * Math.sin(t * 9) * Math.sin(t * 5.3);
  // listening: a faint swirl before it speaks
  const first = clamp((t - cue.wake) / 0.4) * (1 - clamp((t - 12.6) / 0.6));
  const second = t >= cue.night2 - 0.2 && t < cue.dark ? 0.6 : 0;
  return Math.max(first * 0.6, second * 0.6);
};

/** The power cord from the speaker down the back of the nightstand to the wall outlet; pulled out, it lies on the floor. */
const Cord: React.FC<{unplugged: boolean; t: number}> = ({unplugged}) => {
  const outlet: V3 = [-1.98, 0.3, -1.45];
  const pts = unplugged
    ? [new THREE.Vector3(-1.55, 0.52, -1.0), new THREE.Vector3(-1.5, 0.25, -0.95), new THREE.Vector3(-1.6, 0.01, -1.15), new THREE.Vector3(-1.85, 0.01, -1.35)]
    : [new THREE.Vector3(...add(SPEAKER, [-0.04, 0.02, -0.03])), new THREE.Vector3(-1.85, 0.45, -1.3), new THREE.Vector3(-1.95, 0.2, -1.4), new THREE.Vector3(outlet[0] + 0.04, outlet[1], outlet[2])];
  return (
    <group>
      {/* the outlet plate */}
      <Box size={[0.02, 0.11, 0.07]} position={outlet} material={std('#e8e4dc', 0.5)} cast={false} />
      <mesh material={std('#1a1a1a', 0.7)}>
        <tubeGeometry args={[new THREE.CatmullRomCurve3(pts), 24, 0.004, 6, false]} />
      </mesh>
      {/* the plug: in the outlet, or lying loose at the cord's end */}
      <Box size={[0.03, 0.03, 0.02]} position={unplugged ? [-1.85, 0.015, -1.35] : [outlet[0] + 0.025, outlet[1], outlet[2]]} material={std('#1a1a1a', 0.5)} />
    </group>
  );
};

/** The speaker falling from his hand to the floor, rolling a little, dark. */
const DroppedSpeaker: React.FC<{t: number}> = ({t}) => {
  const k = clamp((t - cue.drop) / 0.38);
  const roll = clamp((t - cue.drop - 0.38) / 1.2);
  const p: V3 = k < 1 ? [lerp(-1.2, -0.85, k), lerp(1.0, 0.056, k * k), lerp(-0.75, -1.15, k)] : [-0.85 + easeInOut(roll) * 0.2, 0.056, -1.15 - easeInOut(roll) * 0.06];
  const lying = k >= 1;
  return (
    <group position={p} rotation={lying ? [Math.PI / 2, 0, -roll * 3] : [k * 1.6, 0, k * 0.8]}>
      <group position={[0, -0.05, 0]}>
        <SmartSpeaker glow={0} t={t} />
      </group>
    </group>
  );
};

/** The hallway from the bedroom door to the living room: a runner, framed photos, the bathroom door. */
const Hallway: React.FC = () => {
  const wall = m('sp-wallmat', () => new THREE.MeshStandardMaterial({map: wallTex(), roughness: 0.95}));
  const floor = m('sp-floor', () => new THREE.MeshStandardMaterial({map: boardsTexture(), roughness: 0.8, color: '#8a7462'}));
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[4.5, 0, 1.3]} material={floor} receiveShadow>
        <planeGeometry args={[5, 1.1]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[4.5, H, 1.3]} material={std('#3a3a40', 0.95)}>
        <planeGeometry args={[5, 1.1]} />
      </mesh>
      <Box size={[5, H, 0.1]} position={[4.5, H / 2, 0.75]} material={wall} />
      <Box size={[5, H, 0.1]} position={[4.5, H / 2, 1.85]} material={wall} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[4.5, 0.005, 1.3]} receiveShadow>
        <planeGeometry args={[4.4, 0.6]} />
        <meshStandardMaterial map={rugTex('hall', '#4a2e2a', '#7a5a3a')} roughness={0.95} />
      </mesh>
      {/* framed photos down the wall */}
      {[3.0, 3.9, 5.4].map((x, i) => (
        <group key={x} position={[x, 1.55 + (i % 2) * 0.08, 1.79]} rotation={[0, Math.PI, 0]}>
          <Box size={[0.3, 0.38, 0.02]} material={std('#141416', 0.6)} />
          <mesh position={[0, 0, 0.012]}>
            <planeGeometry args={[0.25, 0.32]} />
            <meshStandardMaterial map={photoTex(i)} roughness={0.7} />
          </mesh>
        </group>
      ))}
      {/* the bathroom door (shut) */}
      <group position={[4.6, 0, 0.81]}>
        <Box size={[0.9, 2.08, 0.04]} position={[0, 1.04, 0]} material={std('#d8d4cc', 0.6)} />
        <mesh position={[0.36, 1.0, 0.04]} material={std('#b8b4aa', 0.3, 0.6)}>
          <sphereGeometry args={[0.03, 12, 8]} />
        </mesh>
      </group>
      {/* a narrow table with a bowl for keys */}
      <Box size={[0.5, 0.04, 0.25]} position={[6.2, 0.82, 0.92]} material={std('#3a3530', 0.6)} />
      {[[6.0, 0.85], [6.4, 0.85]].map(([x, z], i) => (
        <Box key={i} size={[0.03, 0.8, 0.03]} position={[x, 0.4, z]} material={std('#3a3530', 0.6)} />
      ))}
      <mesh position={[6.2, 0.86, 0.93]} material={std('#a8a094', 0.4)}>
        <sphereGeometry args={[0.08, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
      </mesh>
    </group>
  );
};

/** The front door in the footage: it swings open just before each of them comes in, and closes behind. */
const doorAt = (t: number) => {
  const c1 = shotOf('cctv1').start;
  const open = (a: number) => easeInOut(clamp((t - a) / 0.45)) * (1 - easeInOut(clamp((t - a - 1.6) / 0.6)));
  return 1.25 * Math.max(open(c1 + 0.0), open(cue.entered - 0.65));
};

/** The living room: couch, TV, kitchenette, the front door with its chain, the security camera in the corner. */
const LivingRoom: React.FC<{t: number; lightsOn: boolean; day: boolean}> = ({t, lightsOn, day}) => {
  const wall = m('sp-wallmat', () => new THREE.MeshStandardMaterial({map: wallTex(), roughness: 0.95}));
  const floor = m('sp-floor', () => new THREE.MeshStandardMaterial({map: boardsTexture(), roughness: 0.8, color: '#8a7462'}));
  const doorOpen = doorAt(t);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[9.5, 0, 0.5]} material={floor} receiveShadow>
        <planeGeometry args={[5, 5]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[9.5, H, 0.5]} material={std('#3a3a40', 0.95)}>
        <planeGeometry args={[5, 5]} />
      </mesh>
      {/* walls: west (hallway opening), north (kitchenette + window), south, east (front door) */}
      <Box size={[0.1, H, 2.75]} position={[7.0, H / 2, -0.625]} material={wall} />
      <Box size={[0.1, H, 1.15]} position={[7.0, H / 2, 2.425]} material={wall} />
      <Box size={[5, H, 0.1]} position={[9.5, H / 2, -2.05]} material={wall} />
      <Box size={[5, H, 0.1]} position={[9.5, H / 2, 3.05]} material={wall} />
      <Box size={[0.1, H, 2.05]} position={[12.05, H / 2, -1.025]} material={wall} />
      <Box size={[0.1, H, 2.05]} position={[12.05, H / 2, 2.025]} material={wall} />
      <Box size={[0.1, H - 2.1, 1.0]} position={[12.05, 2.1 + (H - 2.1) / 2, 0.5]} material={wall} />
      {/* the window in the south wall: blinds, the city */}
      <mesh position={[9.8, 1.5, 3.5]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[3, 2]} />
        <meshBasicMaterial map={cityTexture()} color={day ? '#e8dcc8' : '#5a6078'} toneMapped={false} />
      </mesh>
      {Array.from({length: 16}, (_, k) => (
        <mesh key={k} position={[9.8, 2.0 - k * 0.064, 2.98]} rotation={[-0.6, 0, 0]} material={std('#d8d6d0', 0.6)} castShadow>
          <boxGeometry args={[1.4, 0.004, 0.05]} />
        </mesh>
      ))}
      {/* the front door: deadbolt, chain, a peephole; a coat on a hook, shoes on a mat */}
      <group position={[FRONT_DOOR[0] - 0.02, 0, FRONT_DOOR[2]]} rotation={[0, -Math.PI / 2, 0]}>
        <group position={[-0.47, 0, 0]} rotation={[0, -doorOpen, 0]}>
          <Box size={[0.92, 2.08, 0.045]} position={[0.47, 1.04, 0]} material={std('#c8c2b6', 0.6)} />
          <mesh position={[0.82, 1.0, 0.05]} rotation={[Math.PI / 2, 0, 0]} material={std('#b8b2a4', 0.35, 0.3)}>
            <cylinderGeometry args={[0.03, 0.025, 0.06, 16]} />
          </mesh>
          <Box size={[0.13, 0.022, 0.012]} position={[0.75, 1.5, 0.03]} material={std('#a39d90', 0.4, 0.3)} />
        </group>
        <mesh position={[0, 0.006, 0.4]} rotation={[-Math.PI / 2, 0, 0]} material={std('#3a3028', 0.95)}>
          <planeGeometry args={[0.8, 0.5]} />
        </mesh>
      </group>
      <group position={[11.95, 1.62, -0.6]}>
        <Box size={[0.06, 0.03, 0.03]} material={std('#2a2a2a', 0.4, 0.6)} />
        <mesh position={[-0.06, -0.36, 0]} scale={[0.09, 0.38, 0.22]} material={std('#3a4048', 0.95)}>
          <sphereGeometry args={[1, 16, 12]} />
        </mesh>
      </group>
      {/* the couch, a coffee table with a mug and a remote, the TV on a low unit */}
      <group position={[8.4, 0, 2.3]}>
        <Box size={[2.0, 0.42, 0.85]} position={[0, 0.21, 0]} material={std('#4a5260', 0.9)} />
        <Box size={[2.0, 0.5, 0.2]} position={[0, 0.6, 0.35]} material={std('#4a5260', 0.9)} />
        {[-1, 1].map((s) => (
          <Box key={s} size={[0.2, 0.55, 0.85]} position={[s * 1.0, 0.3, 0]} material={std('#4a5260', 0.9)} />
        ))}
        {[-0.5, 0.5].map((x) => (
          <Box key={x} size={[0.9, 0.12, 0.6]} position={[x, 0.48, -0.05]} material={std('#555e6c', 0.9)} />
        ))}
      </group>
      <Box size={[1.1, 0.06, 0.55]} position={[8.6, 0.42, 1.2]} material={std('#6a5a48', 0.6)} />
      <mesh position={[8.4, 0.5, 1.15]} material={std('#e8e4dc', 0.6)}>
        <cylinderGeometry args={[0.04, 0.035, 0.09, 16]} />
      </mesh>
      <group position={[9.0, 0, -1.75]}>
        <Box size={[1.4, 0.45, 0.4]} position={[0, 0.225, 0]} material={std('#2a2420', 0.6)} />
        <Box size={[1.2, 0.7, 0.05]} position={[0, 0.85, 0.05]} material={std('#08080a', 0.2, 0.3)} />
        <mesh position={[0.55, 0.53, 0.2]}>
          <boxGeometry args={[0.008, 0.008, 0.004]} />
          <meshBasicMaterial color="#ff2a1a" toneMapped={false} />
        </mesh>
      </group>
      {/* kitchenette in the north-east corner: counter, fridge, coffee machine */}
      <group position={[11.0, 0, -1.7]}>
        <Box size={[1.6, 0.9, 0.6]} position={[-0.6, 0.45, 0]} material={std('#3e4248', 0.6)} />
        <Box size={[1.64, 0.04, 0.63]} position={[-0.6, 0.92, 0]} material={std('#8a8680', 0.4)} />
        <Box size={[0.7, 1.8, 0.65]} position={[0.55, 0.9, 0.02]} material={std('#c9c9c6', 0.35, 0.3)} />
        <Box size={[0.2, 0.3, 0.22]} position={[-1.0, 1.09, 0]} material={std('#1a1a1c', 0.4, 0.4)} />
        <Box size={[1.6, 0.6, 0.35]} position={[-0.6, 1.9, -0.12]} material={std('#3e4248', 0.6)} />
      </group>
      {/* a floor lamp; the hall ceiling light */}
      <mesh position={[7.5, 0.8, 2.6]} material={std('#2a2c30', 0.4, 0.6)}>
        <cylinderGeometry args={[0.015, 0.015, 1.6, 8]} />
      </mesh>
      <mesh position={[7.5, 1.65, 2.6]} material={std('#e8dcc0', 0.9, 0, {side: THREE.DoubleSide})}>
        <cylinderGeometry args={[0.15, 0.22, 0.25, 22, 1, true]} />
      </mesh>
      <mesh position={[9.5, H - 0.04, 0.5]} material={std('#e8e4dc', 0.7)}>
        <cylinderGeometry args={[0.2, 0.22, 0.05, 24]} />
      </mesh>
      {/* the security camera in the corner: a small white body, a black lens, a red light */}
      <group position={CAM_POS} rotation={[0.45, -2.35, 0]}>
        <Box size={[0.09, 0.07, 0.13]} position={[0, 0, 0]} material={std('#e8e6e0', 0.4)} />
        <mesh position={[0, 0, 0.068]} rotation={[Math.PI / 2, 0, 0]} material={std('#08080a', 0.1, 0.5)}>
          <cylinderGeometry args={[0.022, 0.022, 0.01, 18]} />
        </mesh>
        <mesh position={[0.03, 0.025, 0.066]}>
          <sphereGeometry args={[0.004, 8, 6]} />
          <meshBasicMaterial color={Math.floor(t * 1.2) % 2 ? '#ff2020' : '#400808'} toneMapped={false} />
        </mesh>
      </group>
      {lightsOn && <pointLight position={[9.5, H - 0.25, 0.5]} intensity={6} distance={9} decay={1.6} color="#ffd8a8" castShadow />}
      {day && <Spot position={[9.8, 2.6, 6]} target={[9.2, 0.6, -0.6]} angle={0.55} penumbra={0.6} intensity={30} distance={14} decay={1.2} color="#ffe0b0" shadow />}
    </group>
  );
};

/** The street outside his building at night. */
const Outside: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const brick = m('sp-brick', () => new THREE.MeshStandardMaterial({map: brickTexture(), roughness: 0.9}));
  return (
    <group position={OUTSIDE}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[60, 40]} />
        <meshStandardMaterial color="#2a2a2e" roughness={0.6} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 1.2]} receiveShadow>
        <planeGeometry args={[30, 3]} />
        <meshStandardMaterial color="#5a5856" roughness={0.9} />
      </mesh>
      {/* the building: brick, a lit glass entrance, windows above (his dark) */}
      <mesh position={[0, 6, -1.0]} material={brick}>
        <boxGeometry args={[20, 12, 1.2]} />
      </mesh>
      <group position={[-1.8, 0, -0.38]}>
        <Box size={[1.6, 2.4, 0.06]} position={[0, 1.2, 0]} material={std('#9ab0c0', 0.1, 0.3, {transparent: true, opacity: 0.6})} cast={false} />
        <mesh position={[0, 1.2, -0.05]}>
          <planeGeometry args={[1.5, 2.3]} />
          <meshBasicMaterial color="#ffdca8" toneMapped={false} />
        </mesh>
        <pointLight position={[0, 1.6, 0.8]} intensity={1.0} distance={5} decay={1.6} color="#ffd8a0" />
      </group>
      {Array.from({length: 4}, (_, r) =>
        Array.from({length: 8}, (_, c) => {
          const lit = hash(r * 11 + c * 3) > 0.55 && !(r === 1 && c === 4);
          return (
            <mesh key={`${r}${c}`} position={[-8 + c * 2.2, 3.6 + r * 2.4, -0.38]}>
              <planeGeometry args={[1.0, 1.4]} />
              <meshBasicMaterial color={lit ? '#e8c890' : '#0a0c12'} toneMapped={false} />
            </mesh>
          );
        }),
      )}
      {/* the street lamp */}
      <mesh position={[2.6, 2.4, 2.4]} material={std('#2a2c30', 0.5, 0.6)}>
        <cylinderGeometry args={[0.05, 0.07, 4.8, 10]} />
      </mesh>
      <mesh position={[2.3, 4.8, 2.4]}>
        <sphereGeometry args={[0.18, 16, 12]} />
        <meshBasicMaterial color="#ffe0a8" toneMapped={false} />
      </mesh>
      <Spot position={[2.3, 4.7, 2.4]} target={[0.5, 0, 1.6]} angle={0.75} penumbra={0.6} intensity={22} distance={12} decay={1.3} color="#ffd8a0" shadow />
      {/* a parked car, dark */}
      <group position={[-5, 0, 3.6]}>
        <Box size={[4.2, 0.7, 1.8]} position={[0, 0.55, 0]} material={std('#2a3038', 0.4, 0.5)} />
        <Box size={[2.2, 0.6, 1.6]} position={[-0.2, 1.15, 0]} material={std('#1a1e24', 0.2, 0.5)} />
      </group>
      {/* him, on the pavement, phone in hand */}
      <Character
        outfit="reader"
        face={shot === 'outside' ? 'fear' : 'stare'}
        faceHi
        position={[0.2, 0, 1.2]}
        rotationY={0.2}
        armR={-1.05}
        armROut={-0.32}
        breathe={t * 1.8}
        inHandR={<HeldPhone glow={1} />}
      />
    </group>
  );
};

/** His phone, held up in front of him, its light on his face. */
const HeldPhone: React.FC<{glow: number}> = ({glow}) => (
  <group position={[0, -0.53, 0.075]} rotation={[Math.PI / 2 - 0.35, Math.PI, 0]}>
    <Box size={[0.08, 0.165, 0.011]} material={std('#1c1d22', 0.35, 0.5)} />
    <mesh position={[0, 0, 0.006]}>
      <planeGeometry args={[0.072, 0.155]} />
      <meshBasicMaterial color={glow ? '#d8dce4' : '#050506'} toneMapped={false} />
    </mesh>
    {glow > 0 && <pointLight position={[0, 0.02, 0.12]} intensity={0.3 * glow} distance={1.2} decay={1.8} color="#d8e6ff" />}
  </group>
);

/** His phone's torch: a beam from the hand, lighting what it points at. */
const Torch: React.FC<{from: V3; to: V3}> = ({from, to}) => <Spot position={from} target={to} angle={0.35} penumbra={0.5} intensity={14} distance={9} decay={1.3} color="#f0f4ff" shadow />;

// ============================================================== people
const People: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const lyingShots: ShotId[] = ['speaker', 'bed', 'push', 'says1', 'night2', 'said', 'pretend'];
  const sittingShots: ShotId[] = ['alone', 'situp', 'answer', 'cantsee', 'continues', 'drop', 'grab', 'off'];
  let face: FaceKind = 'tired';
  if (shot === 'pretend') face = 'fear';
  if (['situp', 'answer', 'cantsee', 'grab', 'off', 'continues', 'drop'].includes(shot)) face = 'fear';
  if (shot === 'alone') face = 'stare';
  const sp = lyingShots.includes(shot);
  return (
    <group>
      {sp && (
        // lying on his back, head on the pillow; the duvet over him
        <group position={LIE} rotation={[0, Math.PI / 2, 0]}>
          <group rotation={[-Math.PI / 2, 0, 0]}>
            <Character outfit="reader" face={shot === 'pretend' ? 'fear' : shot === 'bed' ? 'tired' : 'tired'} faceHi armL={0.05} armR={0.05} headYaw={0} breathe={t} />
          </group>
        </group>
      )}

      {sittingShots.includes(shot) && (
        <group position={SIT} rotation={[0, Math.PI / 2, 0]}>
          <Character
            outfit="reader"
            face={face}
            faceHi
            sit
            armR={shot === 'continues' || shot === 'off' ? -1.05 : shot === 'drop' ? -0.6 : -0.15}
            armROut={shot === 'continues' || shot === 'off' ? -0.32 : 0}
            armL={-0.15}
            headYaw={shot === 'cantsee' || shot === 'answer' ? -0.5 : 0}
            headPitch={shot === 'alone' ? 0.1 : 0}
            breathe={t * 2}
            inHandR={
              shot === 'continues' || shot === 'off' ? (
                <group position={[0, -0.6, 0.02]} rotation={[Math.PI - 0.5, 0, 0]}>
                  <SmartSpeaker glow={speakerGlow(t)} t={t} />
                </group>
              ) : undefined
            }
          />
        </group>
      )}
      
      {/* checking the flat with his torch: down the hallway, then the living room */}
      {shot === 'check' && (() => {
        const u = clamp((t - shotOf('check').start) / 2.6);
        const p: V3 = [lerp(2.9, 4.8, u), 0, 1.3];
        return (
          <group>
            <Character outfit="reader" face="stare" faceHi position={p} rotationY={Math.PI / 2} walk={t * 6} stride={0.35} armR={-1.05} armROut={-0.32} breathe={t} inHandR={<HeldPhone glow={1} />} />
            <Torch from={add(p, [0.3, 1.1, -0.1])} to={add(p, [4, 0.6, 0])} />
          </group>
        );
      })()}
      {shot === 'nobody' && <Torch from={[7.6, 1.2, 1.9]} to={[lerp(9.5, 11.8, clamp((t - shotOf('nobody').start) / 1.3)), 1.0, lerp(1.8, 0.5, clamp((t - shotOf('nobody').start) / 1.3))]} />}
      {/* morning: coffee */}
      {shot === 'tired' && (
        <Character
          outfit="reader"
          face="tired"
          faceHi
          position={[9.4, 0, -0.9]}
          rotationY={0.55}
          armR={-1.0}
          armROut={-0.3}
          headPitch={0.15}
          breathe={t}
          inHandR={
            <group position={[0, -0.55, 0.06]}>
              <mesh material={std('#e8e4dc', 0.6)}>
                <cylinderGeometry args={[0.04, 0.035, 0.09, 16]} />
              </mesh>
              <mesh position={[0, 0.044, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.036, 16]} />
                <meshStandardMaterial color="#3a2414" roughness={0.3} />
              </mesh>
            </group>
          }
        />
      )}
      {/* the hallway: for the whisper, something standing in the dark at the far end (barely there) */}
      {shot === 'hallway' && t >= cue.whisper - 0.4 && <Character outfit="reader" face="blank" position={[7.6, 0, 1.3]} rotationY={-Math.PI / 2} armL={0.02} armR={0.02} breathe={0} shadows={false} />}
      {/* the footage: him coming home; five minutes later, it does the same, never looking up */}
      {shot === 'grab' && <GrabbingHand t={t} />}
      {(shot === 'cctv1' || shot === 'cctv2' || shot === 'cctvzoom' || shot === 'cctvaway') && (() => {
        const u = footageWalk(t, shot);
        const p = walkPos(u);
        const nx = walkPos(Math.min(1, u + 0.02));
        const yaw = Math.atan2(nx[0] - p[0], nx[2] - p[2]);
        const visible = shot !== 'cctv2' || t >= cue.entered - 0.2;
        const moving = shot === 'cctv1' || shot === 'cctv2' || shot === 'cctvaway';
        const isDouble = shot !== 'cctv1';
        if (!visible || u >= 1) return null;
        return (
          <Character
            outfit="reader"
            face={isDouble ? 'stare' : 'tired'}
            faceHi
            position={p}
            rotationY={yaw}
            walk={moving ? t * (isDouble ? 4.6 : 6) : 0}
            stride={moving ? 0.35 : 0}
            headPitch={isDouble ? 0.12 : 0.1}
            headYaw={isDouble ? 0.4 : 0}
            armR={0.05}
            armL={0.05}
            breathe={t}
          />
        );
      })()}
      {/* the live feed: it stands in his living room, its back to us; then it turns and looks */}
      {shot === 'live' && (() => {
        const k = turnAt(t);
        const away = Math.PI / 2; // facing the front door
        const toCam = Math.atan2(CAM_POS[0] - DOUBLE_LIVE[0], CAM_POS[2] - DOUBLE_LIVE[2]);
        const body = lerp(away, toCam + Math.PI * 2 * (toCam < 0 ? 1 : 0), clamp((k - 0.35) / 0.65));
        const head = k < 0.6 ? -1.2 * (k / 0.6) : -1.2 * (1 - (k - 0.6) / 0.4);
        return <Character outfit="reader" face={k > 0.5 ? 'voidGrin' : 'blank'} faceHi position={DOUBLE_LIVE} rotationY={body} headYaw={head} armL={0.02} armR={0.02} breathe={0} />;
      })()}
    </group>
  );
};

/** In the close shots of the nightstand: his arm reaching in (toy hand, grey sleeve) and lifting the speaker. */
const GrabbingHand: React.FC<{t: number}> = ({t}) => {
  const reach = easeInOut(clamp((t - cue.grab + 0.5) / 0.8));
  const lift = easeInOut(clamp((t - cue.grab - 0.35) / 0.6));
  const pull = easeInOut(clamp((t - cue.unplug) / 0.3));
  const hand: V3 = add(SPEAKER, [lerp(0.12, 0.0, reach), lerp(0.5, 0.16, reach) + 0.45 * lift + 0.05 * pull, lerp(-0.25, 0.0, reach)]);
  const elbow: V3 = add(hand, [0.12, 0.42, -0.28]);
  const a = new THREE.Vector3(...hand);
  const b = new THREE.Vector3(...elbow);
  const d = b.clone().sub(a);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
  const holding = t >= cue.grab + 0.35;
  return (
    <group>
      <mesh position={a.clone().add(b).multiplyScalar(0.5)} quaternion={q} material={std('#6a6e74', 0.95)} castShadow>
        <capsuleGeometry args={[0.06, d.length(), 6, 12]} />
      </mesh>
      <mesh position={hand} material={std('#ebe4da', 0.38)} castShadow>
        <sphereGeometry args={[0.065, 20, 14]} />
      </mesh>
      {holding && (
        <group position={add(hand, [0, -0.16, 0])}>
          <SmartSpeaker glow={speakerGlow(t)} t={t} />
        </group>
      )}
    </group>
  );
};

// ============================================================== lights
const NightLights: React.FC<{shot: ShotId; t: number}> = ({shot, t}) => {
  const cctvLive = shot === 'live';
  return (
    <>
      <hemisphereLight args={['#3a4466', '#141418', cctvLive ? 2.4 : shot === 'hallway' || shot === 'check' ? 1.2 : 1.1]} />
      {(shot === 'hallway' || shot === 'check' || shot === 'cantsee') && <pointLight position={[7.6, 1.9, 1.3]} intensity={1.2} distance={5} decay={1.5} color="#7a8ab8" />}
      {/* moonlight through the bedroom blinds */}
      <Spot position={[0.2, 3.0, -5]} target={[-0.6, 0.4, 0.6]} angle={0.5} penumbra={0.7} intensity={26} distance={12} decay={1.3} color="#8aa0d0" shadow />
      {/* the city glow from the living-room window, the faint light at the far end of the hallway */}
      <pointLight position={[9.8, 1.8, 2.6]} intensity={cctvLive ? 3 : 1.4} distance={7} decay={1.5} color="#7a8ab8" />
      {cctvLive && <pointLight position={[CAM_POS[0] - 0.3, CAM_POS[1] - 0.2, CAM_POS[2] - 0.3]} intensity={3} distance={8} decay={1.4} color="#e8e8f0" />}
      {shot === 'drop' && <pointLight position={[-0.4, 1.2, -1.3]} intensity={1.4} distance={3} decay={1.5} color="#8aa0d0" />}
      {(shot === 'pretend' || shot === 'situp') && <pointLight position={[-1.5, 0.7, -0.75]} intensity={0.5} distance={1.8} decay={1.6} color="#4aa8ff" />}
      {shot === 'cantsee' && <pointLight position={[1.5, 1.4, 0.6]} intensity={0.2 + 0.05 * Math.sin(t)} distance={3} decay={1.6} color="#8aa0d0" />}
    </>
  );
};

export const SpeakerScene: React.FC<{t: number; shot: ShotId; set: SetName}> = ({t, shot, set}) => {
  if (set === 'black') return <Atmos color="#000000" density={0} />;
  if (set === 'outside') {
    return (
      <group>
        <Atmos color="#0c0e14" density={0.02} />
        <Outside t={t} shot={shot} />
        <hemisphereLight args={['#2a3550', '#101014', 0.8]} />
      </group>
    );
  }
  const footage = shot === 'cctv1' || shot === 'cctv2' || shot === 'cctvzoom' || shot === 'cctvaway';
  const day = shot === 'tired';
  return (
    <group>
      <Atmos color="#06060a" density={0} />
      <Bedroom t={t} shot={shot} />
      <Hallway />
      <LivingRoom t={t} lightsOn={footage} day={day} />
      <People t={t} shot={shot} />
      {day ? <hemisphereLight args={['#e8e0d0', '#6a5a4a', 1.6]} /> : footage ? <hemisphereLight args={['#c8c4bc', '#4a4440', 1.0]} /> : <NightLights shot={shot} t={t} />}
    </group>
  );
};

export const _keep = {easeInOut};
