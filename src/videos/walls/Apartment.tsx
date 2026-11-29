import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {Character} from '../../three/Character';
import {Box, Spot, glow, std, woodTrim} from '../../three/Common';
import {FaceKind, boardsTexture, brickTexture, canTexture, canvasTexture, cityTexture, damaskTexture, paintingTexture, sleepPhotoTexture} from '../../three/textures';
import {clamp, easeInOut, hash, lerp} from '../../lib/timeline';
import {BED, ORIGIN, SetId, ShotId, cue, isPhoto, shotStart, wallOpen} from './cues';

type V3 = [number, number, number];

/** Background colour and fog on the scene itself. */
const Sky: React.FC<{color: string; fog: string; density: number}> = ({color, fog, density}) => {
  const scene = useThree((st) => st.scene);
  useLayoutEffect(() => {
    scene.background = new THREE.Color(color);
    scene.fog = new THREE.FogExp2(fog, density);
  }, [scene, color, fog, density]);
  return null;
};

// shared materials
const mats = {
  wallpaper: () => std('#ffffff', 0.92, 0, {map: damaskTexture()}),
  boards: () => std('#ffffff', 0.62, 0, {map: boardsTexture()}),
  plaster: () => std('#d9d2c4', 0.95),
  trim: () => std('#e6e1d6', 0.6),
  ceiling: () => std('#cfc9bd', 1),
  stud: () => std('#8a6b48', 0.9),
  rough: () => std('#5e5446', 1),
};

/** A plane of wallpaper on a wall (local +z faces into the room). */
const Paper: React.FC<{w: number; h: number; position: V3; rotationY?: number}> = ({w, h, position, rotationY = 0}) => {
  const m = useMemo(() => {
    const tex = damaskTexture().clone();
    tex.needsUpdate = true;
    tex.repeat.set(w / 1.4, h / 1.9);
    return std('#ffffff', 0.92, 0, {map: tex});
  }, [w, h]);
  return (
    <mesh position={position} rotation={[0, rotationY, 0]} material={m} receiveShadow>
      <planeGeometry args={[w, h]} />
    </mesh>
  );
};

const Floor: React.FC<{w: number; d: number; position?: V3}> = ({w, d, position = [0, 0, 0]}) => {
  const m = useMemo(() => {
    const tex = boardsTexture().clone();
    tex.needsUpdate = true;
    tex.repeat.set(w / 1.6, d / 1.6);
    return std('#ffffff', 0.6, 0, {map: tex});
  }, [w, d]);
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} material={m} receiveShadow>
      <planeGeometry args={[w, d]} />
    </mesh>
  );
};

/** Skirting board and crown moulding along a wall of length `len` (local x), facing local +z. */
const Trims: React.FC<{len: number; h: number; position: V3; rotationY?: number}> = ({len, h, position, rotationY = 0}) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    <Box size={[len, 0.12, 0.02]} position={[0, 0.06, 0.01]} material={mats.trim()} cast={false} />
    <Box size={[len, 0.07, 0.04]} position={[0, h - 0.035, 0.02]} material={mats.trim()} cast={false} />
  </group>
);

/** A framed picture (local +z faces out). */
const Frame: React.FC<{position: V3; rotationY?: number; w?: number; h?: number; art?: number; tilt?: number}> = ({position, rotationY = 0, w = 0.42, h = 0.32, art = 0, tilt = 0}) => (
  <group position={position} rotation={[0, rotationY, tilt]}>
    <Box size={[w + 0.05, h + 0.05, 0.025]} material={std('#3a2a1c', 0.45)} cast={false} />
    <mesh position={[0, 0, 0.0135]} material={std('#e8e2d4', 0.8)}>
      <planeGeometry args={[w - 0.01, h - 0.01]} />
    </mesh>
    <mesh position={[0, 0, 0.0145]}>
      <planeGeometry args={[w - 0.07, h - 0.07]} />
      <meshStandardMaterial map={paintingTexture(art)} roughness={0.7} />
    </mesh>
  </group>
);

const Phone: React.FC<{glowAmt?: number}> = ({glowAmt = 0.45}) => (
  <group>
    <Box size={[0.074, 0.152, 0.009]} material={std('#0c0c0e', 0.35, 0.3)} />
    <mesh position={[0, 0, 0.0048]} material={glow('#cfe0ff', glowAmt)}>
      <planeGeometry args={[0.066, 0.142]} />
    </mesh>
  </group>
);

/** A table lamp. */
const Lamp: React.FC<{position: V3; on?: number}> = ({position, on = 0}) => (
  <group position={position}>
    <mesh position={[0, 0.02, 0]} material={std('#3b3530', 0.4, 0.5)}>
      <cylinderGeometry args={[0.07, 0.08, 0.04, 24]} />
    </mesh>
    <mesh position={[0, 0.17, 0]} material={std('#c9b892', 0.35, 0.3)}>
      <sphereGeometry args={[0.07, 24, 16]} />
    </mesh>
    <mesh position={[0, 0.36, 0]} material={on ? glow('#ffd9a6', 0.9 * on) : std('#d8cdb6', 0.9, 0, {side: THREE.DoubleSide})}>
      <cylinderGeometry args={[0.09, 0.14, 0.18, 28, 1, true]} />
    </mesh>
  </group>
);

// ================================================================== bedroom + the room inside the wall
const W = 4.2; // x -2.1 .. 2.1
const D = 4.6; // z -2.3 .. 2.3
const H = 2.7;
const HOLE = {z0: -0.32, z1: 0.52, y0: 0.22, y1: 1.98};

/** The left wall, either whole or with the hole the police broke (wall faces +x into the room). */
const LeftWall: React.FC<{open: boolean}> = ({open}) => {
  const x = -W / 2;
  if (!open)
    return (
      <>
        <Paper w={D} h={H} position={[x, H / 2, 0]} rotationY={Math.PI / 2} />
        <Trims len={D} h={H} position={[x, 0, 0]} rotationY={Math.PI / 2} />
      </>
    );
  // the wall around the hole, in four pieces (z runs along the wall)
  const pieces: [number, number, number, number][] = [
    [-D / 2, HOLE.z0, 0, H], // z0..z1, y0..y1 (left part)
    [HOLE.z1, D / 2, 0, H],
    [HOLE.z0, HOLE.z1, 0, HOLE.y0],
    [HOLE.z0, HOLE.z1, HOLE.y1, H],
  ];
  return (
    <>
      {pieces.map(([a, b, y0, y1], i) => (
        <Paper key={i} w={b - a} h={y1 - y0} position={[x, (y0 + y1) / 2, -(a + b) / 2]} rotationY={Math.PI / 2} />
      ))}
      <Trims len={D / 2 + HOLE.z0} h={H} position={[x, 0, -(-D / 2 + HOLE.z0) / 2]} rotationY={Math.PI / 2} />
      <Trims len={D / 2 - HOLE.z1} h={H} position={[x, 0, -(HOLE.z1 + D / 2) / 2]} rotationY={Math.PI / 2} />
      {/* the thickness of the broken wall: plaster and lath round the edge of the hole, with ragged chunks */}
      {[
        [0.13, HOLE.y1 - HOLE.y0, 0.04, -HOLE.z0 + 0.02, (HOLE.y0 + HOLE.y1) / 2],
        [0.13, HOLE.y1 - HOLE.y0, 0.04, -HOLE.z1 - 0.02, (HOLE.y0 + HOLE.y1) / 2],
      ].map(([bx, by, bz, z, y], i) => (
        <Box key={i} size={[bx, by, bz]} position={[x - 0.06, y, z]} material={mats.plaster()} />
      ))}
      <Box size={[0.13, 0.04, HOLE.z1 - HOLE.z0 + 0.08]} position={[x - 0.06, HOLE.y1 + 0.02, -(HOLE.z0 + HOLE.z1) / 2]} material={mats.plaster()} />
      <Box size={[0.13, 0.04, HOLE.z1 - HOLE.z0 + 0.08]} position={[x - 0.06, HOLE.y0 - 0.02, -(HOLE.z0 + HOLE.z1) / 2]} material={mats.plaster()} />
      {/* plaster rubble and dust on the floor below the hole */}
      {Array.from({length: 16}, (_, i) => (
        <mesh key={`r${i}`} position={[x + 0.12 + hash(i * 1.3) * 0.5, 0.02, -lerp(HOLE.z0 - 0.15, HOLE.z1 + 0.15, hash(i * 2.9))]} rotation={[hash(i) * 3, hash(i * 4) * 3, hash(i * 6) * 3]} material={mats.plaster()}>
          <boxGeometry args={[0.04 + hash(i * 8) * 0.07, 0.025, 0.04 + hash(i * 9) * 0.06]} />
        </mesh>
      ))}
      <mesh position={[x + 0.4, 0.004, -(HOLE.z0 + HOLE.z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} material={std('#d9d2c4', 1, 0, {transparent: true, opacity: 0.35, depthWrite: false})}>
        <circleGeometry args={[0.55, 32]} />
      </mesh>
    </>
  );
};

/** The room inside the wall: bare studs and boards, a mattress, food cans, her photos pinned to the back. */
const HiddenRoom: React.FC<{t: number; shot: ShotId; taken: boolean}> = ({t, shot, taken}) => {
  const x0 = -W / 2 - 0.12; // inner face of the bedroom wall
  const x1 = -3.32; // back of the hidden room
  const z0 = -1.15;
  const z1 = 0.95;
  const h = 2.3;
  const cx = (x0 + x1) / 2;
  const cz = (z0 + z1) / 2;
  // the grid of photos on the back wall; one is lifted off in 'pickup'
  const photos = useMemo(() => {
    const out: {y: number; z: number; r: number; v: number}[] = [];
    for (let row = 0; row < 4; row++)
      for (let col = 0; col < 6; col++)
        out.push({y: 0.92 + row * 0.2 + (hash(row * 7 + col) - 0.5) * 0.04, z: -0.5 + col * 0.2 + (hash(row * 3 + col * 5) - 0.5) * 0.04, r: (hash(row + col * 11) - 0.5) * 0.3, v: (row * 6 + col) % 5});
    return out;
  }, []);
  const lift = shot === 'pickup' ? easeInOut(clamp((t - cue.pickup) / 1.2)) : 0;
  return (
    <group>
      {/* rough floorboards, low ceiling of joists, back wall of planks */}
      <mesh position={[cx, 0.003, cz]} rotation={[-Math.PI / 2, 0, 0]} material={std('#4a3c2c', 1)} receiveShadow>
        <planeGeometry args={[x0 - x1, z1 - z0]} />
      </mesh>
      {Array.from({length: 7}, (_, i) => (
        <Box key={`fb${i}`} size={[x0 - x1, 0.006, 0.01]} position={[cx, 0.005, z0 + (i + 0.5) * ((z1 - z0) / 7)]} material={std('#2e241a', 1)} cast={false} />
      ))}
      <mesh position={[x1, h / 2, cz]} rotation={[0, Math.PI / 2, 0]} material={std('#6b5844', 1)} receiveShadow>
        <planeGeometry args={[z1 - z0, h]} />
      </mesh>
      {Array.from({length: 9}, (_, i) => (
        <Box key={`pl${i}`} size={[0.01, h, 0.008]} position={[x1 + 0.005, h / 2, z0 + (i + 0.5) * ((z1 - z0) / 9)]} material={std('#3b2f22', 1)} cast={false} />
      ))}
      <mesh position={[cx, h, cz]} rotation={[Math.PI / 2, 0, 0]} material={std('#2c241c', 1)}>
        <planeGeometry args={[x0 - x1, z1 - z0]} />
      </mesh>
      {[z0, z1].map((z, i) => (
        <mesh key={`sw${i}`} position={[cx, h / 2, z]} rotation={[0, i === 0 ? 0 : Math.PI, 0]} material={std('#5a4a39', 1)}>
          <planeGeometry args={[x0 - x1, h]} />
        </mesh>
      ))}
      {/* studs along the back of the bedroom wall, and ceiling joists */}
      {Array.from({length: 6}, (_, i) => {
        const z = z0 + 0.05 + i * 0.4;
        const inHole = -z > HOLE.z0 - 0.05 && -z < HOLE.z1 + 0.05;
        return inHole ? (
          <group key={`st${i}`}>
            <Box size={[0.09, HOLE.y0, 0.045]} position={[x0 - 0.05, HOLE.y0 / 2, z]} material={mats.stud()} />
            <Box size={[0.09, h - HOLE.y1, 0.045]} position={[x0 - 0.05, (h + HOLE.y1) / 2, z]} material={mats.stud()} />
          </group>
        ) : (
          <Box key={`st${i}`} size={[0.09, h, 0.045]} position={[x0 - 0.05, h / 2, z]} material={mats.stud()} />
        );
      })}
      {Array.from({length: 5}, (_, i) => (
        <Box key={`jo${i}`} size={[x0 - x1, 0.12, 0.05]} position={[cx, h - 0.06, z0 + 0.2 + i * 0.45]} material={mats.stud()} />
      ))}
      {/* cobwebs in the corners */}
      {[[x1 + 0.02, h - 0.02, z0 + 0.02], [x1 + 0.02, h - 0.02, z1 - 0.02]].map((p, i) => (
        <mesh key={`cw${i}`} position={p as V3} rotation={[0, Math.PI / 4 + i * Math.PI / 2, 0]} material={std('#d8d4cc', 1, 0, {transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false})}>
          <circleGeometry args={[0.28, 6, 0, Math.PI / 2]} />
        </mesh>
      ))}
      {/* a bare bulb on a wire (off), candle stubs, matches */}
      <mesh position={[cx, h - 0.35, cz + 0.2]} material={std('#1a1a1a', 0.6)}>
        <cylinderGeometry args={[0.004, 0.004, 0.6, 6]} />
      </mesh>
      <mesh position={[cx, h - 0.68, cz + 0.2]} material={std('#d8d4c8', 0.2, 0, {transparent: true, opacity: 0.8})}>
        <sphereGeometry args={[0.04, 16, 12]} />
      </mesh>
      {[[-2.45, 0.6], [-2.5, 0.72], [-2.38, 0.78]].map(([x, z], i) => (
        <group key={`cd${i}`} position={[x, 0, z]}>
          <mesh position={[0, 0.03 + i * 0.01, 0]} material={std('#efe7d4', 0.6)}>
            <cylinderGeometry args={[0.018, 0.02, 0.06 + i * 0.02, 12]} />
          </mesh>
          <mesh position={[0, 0.0, 0]} rotation={[-Math.PI / 2, 0, 0]} material={std('#efe7d4', 0.6)}>
            <circleGeometry args={[0.04, 12]} />
          </mesh>
        </group>
      ))}
      {/* the thin, stained mattress and a rumpled blanket, with a hollow where someone lies */}
      <group position={BED.mattress}>
        <Box size={[0.78, 0.12, 1.72]} position={[0, 0, 0]} material={std('#b8ab90', 0.95)} />
        {[[0.1, 0.4, 0.16], [-0.15, -0.3, 0.2], [0.2, -0.55, 0.12]].map(([x, z, r], i) => (
          <mesh key={i} position={[x, 0.062, z]} rotation={[-Math.PI / 2, 0, 0]} material={std('#7d6a48', 1, 0, {transparent: true, opacity: 0.55, depthWrite: false})}>
            <circleGeometry args={[r, 24]} />
          </mesh>
        ))}
        <mesh position={[0.08, 0.09, -0.4]} scale={[0.3, 0.05, 0.36]} rotation={[0, 0.35, 0]} material={std('#5b5a66', 1)}>
          <sphereGeometry args={[1, 24, 16]} />
        </mesh>
        <mesh position={[0, 0.09, 0.62]} scale={[0.26, 0.06, 0.14]} material={std('#9a9286', 1)}>
          <sphereGeometry args={[1, 20, 12]} />
        </mesh>
      </group>
      {/* empty food cans, some on their side */}
      {Array.from({length: 11}, (_, i) => {
        const x = -2.35 - hash(i * 2.1) * 0.6;
        const z = 0.25 + hash(i * 3.7) * 0.6;
        const lying = hash(i * 5.3) > 0.55;
        return (
          <mesh key={`can${i}`} position={[x, lying ? 0.045 : 0.06, z]} rotation={lying ? [Math.PI / 2, 0, hash(i) * 3] : [0, hash(i) * 3, 0]} castShadow>
            <cylinderGeometry args={[0.042, 0.042, 0.12, 20]} />
            <meshStandardMaterial map={canTexture(i)} roughness={0.5} metalness={0.3} />
          </mesh>
        );
      })}
      {/* her photos, pinned in rows to the back wall */}
      {photos.map((p, i) => {
        const lifted = i === 9 && (taken || lift > 0);
        if (lifted && taken && shot !== 'pickup') return null;
        const pos: V3 = lifted ? [x1 + 0.012 + lift * 0.6, p.y + lift * 0.05, p.z + lift * 0.25] : [x1 + 0.012, p.y, p.z];
        return (
          <group key={i} position={pos} rotation={[0, Math.PI / 2 - lift * 0.6, p.r * (1 - lift)]}>
            <mesh>
              <planeGeometry args={[0.13, 0.152]} />
              <meshStandardMaterial map={sleepPhotoTexture(p.v)} roughness={0.5} />
            </mesh>
            <mesh position={[0, 0.065, 0.004]} material={std('#b51c1c', 0.4, 0.3)}>
              <sphereGeometry args={[0.007, 8, 6]} />
            </mesh>
          </group>
        );
      })}
      {/* the hand that takes one */}
      {shot === 'pickup' && lift > 0 && (
        <mesh position={[x1 + 0.03 + lift * 0.6, 0.92 + 0.2 * 1 + lift * 0.05 - 0.08, -0.5 + 0.2 * 3 + lift * 0.25 + 0.05]} material={std('#ebe2d6', 0.4)}>
          <sphereGeometry args={[0.05, 20, 14]} />
        </mesh>
      )}
    </group>
  );
};

const Bedroom: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const photo = isPhoto(shot);
  const open = photo || wallOpen(t);
  const police = t >= cue.sirens && !photo;
  const lightsUp = t >= cue.breach && !photo; // the police switch the ceiling light on
  const pulse = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 1.4); // smooth red <-> blue
  const policeCol = new THREE.Color('#ff2424').lerp(new THREE.Color('#2a5cff'), pulse);
  // the picture frame jumps on each knock
  const knockAt = [0, 1, 2].map((k) => cue.knock1 + k * cue.knockStep).concat([cue.backKnock + 0.05, cue.backKnock + 0.05 + cue.knockStep, cue.backKnock + 0.05 + 2 * cue.knockStep]);
  const jolt = knockAt.reduce((acc, k) => acc + (t >= k && t < k + 0.12 ? 1 - (t - k) / 0.12 : 0), 0);
  const herKnock = shot === 'knockback' ? Math.max(0, Math.sin(clamp((t - cue.herKnock) / (3 * cue.knockStep)) * Math.PI * 3)) : 0;
  const inBed = ['hook', 'whisper', 'wall', 'knocks'].includes(shot);
  let face: FaceKind = 'sisScared';
  if (shot === 'hook') face = 'sisWhisper';
  if (shot === 'never') face = 'sisScared';
  // flashlights carried by the officers
  const beams = ['breach', 'room', 'mattress', 'silent', 'pickup', 'sir', 'another', 'date', 'eleven'].includes(shot);
  return (
    <group>
      <Sky color="#020203" fog="#05060a" density={0.04} />
      <hemisphereLight args={['#2c3550', '#0b0908', photo ? 0.25 : lightsUp ? 0.55 : 0.32]} />
      {/* city glow through the window */}
      <Spot position={[2.0, 1.9, -0.3]} target={[-0.6, 0.6, -0.9]} angle={0.8} penumbra={0.9} intensity={lightsUp ? 4 : 8} color="#7d90c8" distance={8} decay={1.3} shadow />
      {/* police lights through the window */}
      {police && <Spot position={[2.4, 1.6, -0.3]} target={[-2.0, 1.4, 0.2]} angle={0.7} penumbra={0.9} intensity={lightsUp ? 2.2 : 9} color={'#' + policeCol.getHexString()} distance={9} decay={1.2} />}
      {/* the ceiling light, once the police are in */}
      {lightsUp && <pointLight position={[0, 2.5, 0]} intensity={2.4} distance={7} decay={1.5} color="#ffd6a0" castShadow />}
      {/* officers' flashlights, into the hole */}
      {beams && (
        <>
          <Spot position={[-1.35, 1.45, 0.3]} target={[-3.3, 1.2, -0.2]} angle={0.3} penumbra={0.8} intensity={4} color="#eef3ff" distance={6} decay={1.6} shadow />
          <Spot position={[-1.1, 1.5, 0.9]} target={[-3.3, 1.35, 0.4]} angle={0.28} penumbra={0.8} intensity={3} color="#eef3ff" distance={6} decay={1.6} />
          {/* light bouncing back off the hole onto their faces */}
          <Spot position={[-1.95, 1.7, -0.05]} target={[-1.1, 1.5, 0.0]} angle={0.8} penumbra={1} intensity={2.6} color="#b9c4e0" distance={3} decay={1.5} />
        </>
      )}
      {/* her phone's glow when she calls */}
      {shot === 'police' && <pointLight position={[BED.her[0] - 0.35, 1.3, BED.her[2] - 0.2]} intensity={0.05} distance={0.7} decay={2} color="#cfe0ff" />}
      {/* the old photo's flash: hers, pointed at the hole */}
      {photo && <pointLight position={[-0.1, 1.6, 0.05]} intensity={0.7} distance={4} decay={1.6} color="#fff6e6" />}
      {photo && <Spot position={[-2.6, 1.4, 0.12]} target={[-0.45, 1.35, 0.08]} angle={0.3} penumbra={0.9} intensity={2.6} color="#fff3e0" distance={6} decay={1.4} />}
      {['knockback', 'something'].includes(shot) && <Spot position={[-1.9, 2.25, -1.7]} target={[-1.62, 1.4, -0.45]} angle={0.45} penumbra={1} intensity={6} color="#9fb2e2" distance={4} decay={1.4} />}
      {shot === 'mattress' && <Spot position={[-1.95, 1.65, 0.05]} target={[BED.mattress[0], 0.1, BED.mattress[2]]} angle={0.32} penumbra={0.7} intensity={6} color="#eef3ff" distance={4} decay={1.4} />}
      {['knocks', 'wall'].includes(shot) && <Spot position={[0.6, 2.4, 0.4]} target={[-2.1, 1.7, -0.3]} angle={0.55} penumbra={1} intensity={3.5} color="#9fb2e2" distance={5} decay={1.4} />}
      {/* close key on her face in the bed shots */}
      {inBed && <Spot position={[1.2, 2.3, -0.8]} target={BED.pillowHead} angle={0.35} penumbra={1} intensity={2.4} color="#9fb2e2" distance={4} decay={1.4} />}

      {/* shell */}
      <Floor w={W} d={D} />
      <mesh position={[0, H, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.ceiling()}>
        <planeGeometry args={[W, D]} />
      </mesh>
      <Paper w={W} h={H} position={[0, H / 2, -D / 2]} />
      <Trims len={W} h={H} position={[0, 0, -D / 2]} />
      <Paper w={D} h={H} position={[W / 2, H / 2, 0]} rotationY={-Math.PI / 2} />
      <Trims len={D} h={H} position={[W / 2, 0, 0]} rotationY={-Math.PI / 2} />
      <LeftWall open={open} />
      {/* front wall with the door to the hall (x 0.85 .. 1.75) */}
      {[[-0.65, 2.9, H], [1.97, 0.45, H], [1.3, 0.9, 0.6]].map(([x, w, h], i) => (
        <Paper key={i} w={w} h={i === 2 ? h : H} position={[x, i === 2 ? H - h / 2 : H / 2, D / 2]} rotationY={Math.PI} />
      ))}
      <mesh position={[1.3, 1.05, D / 2 + 0.5]} material={std('#040405', 1, 0, {side: THREE.BackSide})}>
        <boxGeometry args={[0.9, 2.1, 1.0]} />
      </mesh>
      <group position={[0.85, 0, D / 2 - 0.02]} rotation={[0, -1.3, 0]}>
        <Box size={[0.9, 2.06, 0.04]} position={[0.45, 1.03, 0]} material={std('#e3ddd1', 0.6)} />
        <mesh position={[0.8, 1.0, 0.035]} material={std('#c9a45c', 0.3, 0.9)}>
          <sphereGeometry args={[0.028, 12, 10]} />
        </mesh>
      </group>
      {/* ceiling fixture */}
      <mesh position={[0, H - 0.08, 0]} material={lightsUp ? glow('#fff0d8', 0.7) : std('#e8e2d6', 0.4, 0, {transparent: true, opacity: 0.85})}>
        <sphereGeometry args={[0.16, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
      </mesh>
      {/* window with the city beyond, curtains, sill, radiator */}
      <group position={[W / 2 - 0.02, 1.5, -0.3]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[0, 0, -0.05]}>
          <planeGeometry args={[1.0, 1.3]} />
          <meshStandardMaterial map={cityTexture()} emissiveMap={cityTexture()} emissive={new THREE.Color('#ffffff')} emissiveIntensity={0.75} />
        </mesh>
        <Box size={[1.1, 0.06, 0.08]} position={[0, 0.68, 0]} material={mats.trim()} />
        <Box size={[1.2, 0.05, 0.2]} position={[0, -0.68, 0.06]} material={mats.trim()} />
        <Box size={[0.06, 1.4, 0.08]} position={[-0.53, 0, 0]} material={mats.trim()} />
        <Box size={[0.06, 1.4, 0.08]} position={[0.53, 0, 0]} material={mats.trim()} />
        <Box size={[0.04, 1.3, 0.05]} position={[0, 0, 0]} material={mats.trim()} />
        {[-0.72, 0.72].map((x) => (
          <group key={x} position={[x, -0.2, 0.1]}>
            {Array.from({length: 5}, (_, i) => (
              <mesh key={i} position={[(i - 2) * 0.06, 0, Math.sin(i * 1.7) * 0.02]} material={std('#3a2c3c', 1)}>
                <cylinderGeometry args={[0.04, 0.05, 2.1, 10]} />
              </mesh>
            ))}
          </group>
        ))}
        <Box size={[0.9, 0.5, 0.08]} position={[0, -1.05, 0.08]} material={std('#d8d4cc', 0.4, 0.2)} />
      </group>
      {/* bed: frame, mattress, duvet, pillows, headboard */}
      <group position={[0.5, 0, -1.25]}>
        <Box size={[1.66, 0.3, 2.14]} position={[0, 0.15, 0]} material={woodTrim()} />
        <Box size={[1.58, 0.2, 2.06]} position={[0, 0.4, 0]} material={std('#e9e4da', 0.95)} />
        <Box size={[1.74, 1.1, 0.08]} position={[0, 0.55, -1.03]} material={std('#3a2a20', 0.6)} />
        {[-0.38, 0.38].map((x) => (
          <mesh key={x} position={[x, 0.58, -0.78]} scale={[0.33, 0.09, 0.17]} material={std('#f1ede4', 0.95)}>
            <sphereGeometry args={[1, 32, 16]} />
          </mesh>
        ))}
        <Box size={[1.64, 0.1, 1.45]} position={[0, 0.54, 0.28]} material={std('#59607a', 1)} />
        <mesh position={[0, 0.56, 0.0]} scale={[0.45, 0.13, 0.6]} material={std('#59607a', 1)}>
          <sphereGeometry args={[1, 32, 16]} />
        </mesh>
        <Box size={[1.66, 0.05, 0.25]} position={[0, 0.6, -0.52]} rotation={[0.15, 0, 0]} material={std('#e8e2d8', 0.95)} />
      </group>
      {/* nightstand: lamp, clock, glass of water, book, phone */}
      <group position={[1.6, 0, -2.0]}>
        <Box size={[0.46, 0.55, 0.4]} position={[0, 0.275, 0]} material={woodTrim()} />
        <Box size={[0.4, 0.02, 0.01]} position={[0, 0.4, 0.205]} material={std('#1d150f', 0.5)} />
        <Lamp position={[0.1, 0.55, -0.05]} on={0} />
        <Box size={[0.12, 0.06, 0.05]} position={[-0.12, 0.58, 0.06]} material={std('#0d0d0f', 0.5)} />
        <mesh position={[-0.12, 0.58, 0.087]} material={glow('#ff3b30', 0.7)}>
          <planeGeometry args={[0.09, 0.03]} />
        </mesh>
        <mesh position={[0.13, 0.6, 0.1]} material={std('#cfe6ff', 0.05, 0, {transparent: true, opacity: 0.35})}>
          <cylinderGeometry args={[0.03, 0.026, 0.1, 16]} />
        </mesh>
        <Box size={[0.16, 0.03, 0.22]} position={[-0.08, 0.565, -0.08]} rotation={[0, 0.3, 0]} material={std('#6b2a2a', 0.8)} />
      </group>
      {/* wardrobe, chair with clothes, rug, plant, pictures */}
      <group position={[-1.55, 0, 1.85]}>
        <Box size={[0.95, 2.1, 0.55]} position={[0, 1.05, 0]} material={woodTrim()} />
        <Box size={[0.01, 1.9, 0.005]} position={[0, 1.05, -0.28]} material={std('#140d08', 0.5)} cast={false} />
        {[-0.08, 0.08].map((x) => (
          <mesh key={x} position={[x, 1.1, -0.29]} material={std('#c9a45c', 0.3, 0.9)}>
            <sphereGeometry args={[0.018, 10, 8]} />
          </mesh>
        ))}
      </group>
      <group position={[1.6, 0, 1.4]} rotation={[0, -0.6, 0]}>
        <Box size={[0.44, 0.04, 0.42]} position={[0, 0.45, 0]} material={woodTrim()} />
        <Box size={[0.44, 0.5, 0.04]} position={[0, 0.72, -0.2]} material={woodTrim()} />
        {[-0.19, 0.19].map((x) => [-0.18, 0.18].map((z) => <Box key={`${x}${z}`} size={[0.03, 0.45, 0.03]} position={[x, 0.225, z]} material={woodTrim()} />))}
        <mesh position={[0, 0.52, 0]} scale={[0.22, 0.07, 0.2]} material={std('#7b2f3a', 1)}>
          <sphereGeometry args={[1, 16, 12]} />
        </mesh>
      </group>
      <mesh position={[0.5, 0.005, -0.4]} rotation={[-Math.PI / 2, 0, 0]} material={std('#5b3b3b', 1)} receiveShadow>
        <planeGeometry args={[2.4, 1.6]} />
      </mesh>
      <group position={[1.75, 0, 0.55]}>
        <mesh position={[0, 0.15, 0]} material={std('#a5532f', 0.8)}>
          <cylinderGeometry args={[0.12, 0.09, 0.3, 20]} />
        </mesh>
        {Array.from({length: 7}, (_, i) => (
          <mesh key={i} position={[Math.cos(i) * 0.08, 0.5 + hash(i) * 0.2, Math.sin(i) * 0.08]} rotation={[Math.cos(i) * 0.5, 0, Math.sin(i) * 0.5]} scale={[0.06, 0.24, 0.02]} material={std('#2f4a2e', 0.9)}>
            <sphereGeometry args={[1, 10, 8]} />
          </mesh>
        ))}
      </group>
      <Frame position={[0.5, 1.75, -D / 2 + 0.02]} w={0.8} h={0.5} art={2} />
      <Frame position={[1.65, 1.6, -D / 2 + 0.02]} w={0.3} h={0.4} art={1} />
      {/* the picture on the left wall that jumps when something knocks */}
      <group position={[BED.frame[0] + 0.012 + jolt * 0.015, BED.frame[1] + jolt * 0.012, BED.frame[2]]} rotation={[0, Math.PI / 2, jolt * 0.05]}>
        <Frame position={[0, 0, 0]} w={0.36} h={0.46} art={0} tilt={0.03} />
      </group>
      <Frame position={[-2.08, 1.55, -1.75]} rotationY={Math.PI / 2} w={0.3} h={0.3} art={3} />

      <HiddenRoom t={t} shot={shot} taken={t > cue.pickup + 1.2} />
      {/* the air vent near the ceiling, and for a moment, an eye behind its slats */}
      {!open && (
        <group position={[-2.085, 2.15, 0.15]} rotation={[0, Math.PI / 2, 0]}>
          {/* frame, a dark gap behind, and slats in front */}
          <Box size={[0.36, 0.03, 0.03]} position={[0, 0.095, 0.01]} material={std('#d9d4c8', 0.5, 0.2)} />
          <Box size={[0.36, 0.03, 0.03]} position={[0, -0.095, 0.01]} material={std('#d9d4c8', 0.5, 0.2)} />
          <Box size={[0.03, 0.22, 0.03]} position={[-0.165, 0, 0.01]} material={std('#d9d4c8', 0.5, 0.2)} />
          <Box size={[0.03, 0.22, 0.03]} position={[0.165, 0, 0.01]} material={std('#d9d4c8', 0.5, 0.2)} />
          <mesh position={[0, 0, -0.01]} material={std('#020203', 1)}>
            <planeGeometry args={[0.3, 0.16]} />
          </mesh>
          {Array.from({length: 5}, (_, i) => (
            <Box key={i} size={[0.3, 0.014, 0.004]} position={[0, -0.064 + i * 0.032, 0.02]} rotation={[0.6, 0, 0]} material={std('#cfc9bc', 0.5, 0.2)} cast={false} />
          ))}
          {shot === 'wall' && t > cue.ventEye && t < cue.ventEye + 0.7 && [-1, 1].map((s) => (
            <mesh key={s} position={[s * 0.045, 0.002, 0.0]} material={std('#e8e4d8', 1, 0, {emissive: new THREE.Color('#e8e4d8'), emissiveIntensity: 0.6})}>
              <circleGeometry args={[0.012, 16]} />
            </mesh>
          ))}
        </group>
      )}

      {/* her: in bed, at the wall, on the phone, watching the police */}
      {inBed && (
        <group position={[BED.pillowHead[0], BED.pillowHead[1] - 1.48 * Math.cos(-Math.PI / 2 + 0.25), BED.pillowHead[2] - 1.48 * Math.sin(-Math.PI / 2 + 0.25)]} rotation={[-Math.PI / 2 + 0.25, 0, 0]}>
          <Character outfit="tenant" face={face} faceHi headOnly noLongHair shadows={false} />
          {/* her hair, over the top of her head and down to the hairline above her brows */}
          <mesh position={[0, 1.48, 0]} rotation={[0.12, 0, 0]} material={std('#553624', 0.85)}>
            <sphereGeometry args={[0.218, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.355]} />
          </mesh>
        </group>
      )}
      {inBed && (
        <group>
          <mesh position={[BED.pillowHead[0], BED.pillowHead[1] - 0.11, BED.pillowHead[2] - 0.15]} rotation={[-0.25, 0, 0]} scale={[0.44, 0.06, 0.26]} material={std('#553624', 0.85)}>
            <sphereGeometry args={[1, 32, 16]} />
          </mesh>
        </group>
      )}
      {['knockback', 'something'].includes(shot) && (
        <group position={[-1.66, 0, -0.45]} rotation={[0, -Math.PI / 2 + 0.12, 0]}>
          <Character outfit="tenant" face={shot === 'something' ? 'sisScared' : 'sisWhisper'} faceHi armR={-1.35 - 0.12 * herKnock} armL={-0.1} headPitch={0.05} breathe={t * 0.9} />
        </group>
      )}
      {['police', 'breach', 'sir', 'never', 'another', 'date', 'silent'].includes(shot) && (
        <group position={BED.her} rotation={[0, shot === 'police' ? -2.4 : -Math.PI / 2 - 0.35, 0]}>
          <Character outfit="tenant" face={shot === 'never' ? 'sisScared' : 'sisWhisper'} faceHi armR={shot === 'police' ? -1.2 : -0.45} armL={shot === 'police' ? 0 : -0.45} armROut={0} headPitch={shot === 'police' ? 0.35 : 0} breathe={t * 1.0} />
          {shot === 'police' && (
            <group position={[0.23, 1.04, 0.47]} rotation={[-2.0, 0, 0]} scale={1.5}>
              <Phone glowAmt={0.2} />
            </group>
          )}
        </group>
      )}
      {/* in the old photo: her, standing in this room, pointing a camera at the hole */}
      {photo && (
        <group position={[-0.45, 0, 0.08]} rotation={[0, -Math.PI / 2, 0]}>
          <Character outfit="tenant" face="sisWhisper" faceHi armR={-1.5} armL={-1.5} breathe={0} />
          <group position={[0, 1.4, 0.3]}>
            <Box size={[0.16, 0.1, 0.07]} material={std('#1a1a1c', 0.4)} />
            <mesh position={[0, 0, 0.05]} rotation={[Math.PI / 2, 0, 0]} material={std('#0a0a0b', 0.2, 0.4)}>
              <cylinderGeometry args={[0.03, 0.03, 0.04, 20]} />
            </mesh>
            <mesh position={[0.05, 0.035, 0.037]} material={glow('#fffaf0', 1.4)}>
              <planeGeometry args={[0.035, 0.018]} />
            </mesh>
          </group>
        </group>
      )}
      {/* the two officers */}
      {['breach', 'silent', 'sir', 'another', 'date'].includes(shot) && (
        <>
          <group position={['silent', 'another', 'date'].includes(shot) ? [-1.3, 0, -0.32] : BED.cop1} rotation={[0, shot === 'sir' ? Math.PI / 2 + 0.6 : -Math.PI / 2 + 0.15, 0]}>
            <Character outfit="officer" face={['silent', 'sir', 'another', 'date'].includes(shot) ? 'stare' : 'tired'} faceHi armR={shot === 'breach' ? -1.6 + 0.4 * Math.sin(t * 6) : shot === 'sir' ? -1.25 : -1.1} armL={shot === 'breach' ? -1.4 + 0.4 * Math.sin(t * 6 + 1) : -0.2} breathe={t * 0.6} />
            {shot === 'breach' && (
              <mesh position={[0.05, 1.1, 0.55]} rotation={[0.9, 0, 0.3]} material={std('#2a2a2e', 0.4, 0.7)}>
                <cylinderGeometry args={[0.016, 0.016, 0.75, 10]} />
              </mesh>
            )}
            {shot === 'sir' && (
              <group position={[0.24, 1.02, 0.5]} rotation={[-0.3, 0, 0]}>
                <mesh>
                  <planeGeometry args={[0.13, 0.152]} />
                  <meshStandardMaterial map={sleepPhotoTexture(1)} roughness={0.5} />
                </mesh>
              </group>
            )}
          </group>
          <group position={['silent', 'another', 'date'].includes(shot) ? [-0.95, 0, 0.3] : BED.cop2} rotation={[0, shot === 'another' || shot === 'date' ? -Math.PI / 2 - 0.5 : -Math.PI / 2 + 0.35, 0]}>
            <Character outfit="officer2" face={['silent', 'another', 'date'].includes(shot) ? 'fear' : 'stare'} faceHi armR={-1.2} armL={-0.1} headRoll={shot === 'another' ? 0.18 : 0} breathe={t * 0.6} />
            {/* his flashlight */}
            <mesh position={[0.25, 1.0, 0.5]} rotation={[Math.PI / 2 - 0.2, 0, 0]} material={std('#121214', 0.4, 0.6)}>
              <cylinderGeometry args={[0.022, 0.018, 0.22, 12]} />
            </mesh>
            <mesh position={[0.25, 1.02, 0.61]} material={glow('#f4f8ff', 3)}>
              <circleGeometry args={[0.02, 16]} />
            </mesh>
          </group>
        </>
      )}
    </group>
  );
};

// ================================================================== moving-in day (bright)
const Box3: React.FC<{position: V3; size: V3; r?: number}> = ({position, size, r = 0}) => (
  <group position={position} rotation={[0, r, 0]}>
    <Box size={size} position={[0, size[1] / 2, 0]} material={std('#b48a5a', 0.95)} />
    <Box size={[size[0] + 0.004, 0.006, 0.07]} position={[0, size[1] + 0.001, 0]} material={std('#c8b88a', 0.4)} cast={false} />
    <Box size={[0.07, size[1] * 0.4, size[2] + 0.004]} position={[0, size[1] * 0.8, 0]} material={std('#c8b88a', 0.4)} cast={false} />
  </group>
);

const Living: React.FC<{t: number}> = ({t}) => (
  <group>
    <Sky color="#cfd8e2" fog="#cfd8e2" density={0.015} />
    <hemisphereLight args={['#f2efe8', '#6b5a48', 1.3]} />
    <Spot position={[3.5, 3.2, -1.0]} target={[0.6, 0, -1.2]} angle={0.55} penumbra={0.7} intensity={32} color="#fff1d6" distance={12} decay={1.1} shadow />
    <Floor w={6} d={6} />
    <Paper w={6} h={H} position={[0, H / 2, -3]} />
    <Trims len={6} h={H} position={[0, 0, -3]} />
    <Paper w={6} h={H} position={[-3, H / 2, 0]} rotationY={Math.PI / 2} />
    <Trims len={6} h={H} position={[-3, 0, 0]} rotationY={Math.PI / 2} />
    <mesh position={[0, H, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.ceiling()}>
      <planeGeometry args={[6, 6]} />
    </mesh>
    {/* big window, sunlit */}
    <group position={[1.2, 1.45, -2.98]}>
      <mesh material={glow('#e9f2ff', 1.4)}>
        <planeGeometry args={[1.6, 1.5]} />
      </mesh>
      <Box size={[1.7, 0.06, 0.08]} position={[0, 0.78, 0]} material={mats.trim()} />
      <Box size={[1.8, 0.05, 0.2]} position={[0, -0.78, 0.06]} material={mats.trim()} />
      <Box size={[0.05, 1.5, 0.06]} position={[0, 0, 0.01]} material={mats.trim()} />
    </group>
    {/* sofa under a dust sheet, rolled rug, lamp, plant, stacked boxes */}
    <group position={[-1.4, 0, -1.6]}>
      <mesh position={[0, 0.45, 0]} scale={[1.1, 0.45, 0.48]} material={std('#e7e3db', 1)} castShadow>
        <sphereGeometry args={[1, 32, 16]} />
      </mesh>
      <mesh position={[0, 0.75, -0.3]} scale={[1.05, 0.35, 0.2]} material={std('#e7e3db', 1)} castShadow>
        <sphereGeometry args={[1, 32, 16]} />
      </mesh>
    </group>
    <mesh position={[1.6, 0.12, 0.8]} rotation={[0, 0.3, Math.PI / 2]} material={std('#7a3d3d', 1)} castShadow>
      <cylinderGeometry args={[0.12, 0.12, 1.8, 20]} />
    </mesh>
    <Lamp position={[-2.4, 0, -2.5]} />
    <Box3 position={[0.2, 0, -0.6]} size={[0.6, 0.45, 0.45]} r={0.1} />
    <Box3 position={[0.2, 0.45, -0.6]} size={[0.5, 0.4, 0.4]} r={-0.15} />
    <Box3 position={[0.95, 0, -0.9]} size={[0.55, 0.5, 0.5]} r={0.35} />
    <Box3 position={[-0.6, 0, 0.6]} size={[0.7, 0.35, 0.5]} r={-0.2} />
    <Box3 position={[1.9, 0, -2.1]} size={[0.5, 0.6, 0.5]} r={0.2} />
    <Box3 position={[1.9, 0.6, -2.1]} size={[0.45, 0.35, 0.4]} r={-0.1} />
    {/* her, carrying a box, smiling */}
    <group position={[-0.2, 0, 1.0]} rotation={[0, 0.5, 0]}>
      <Character outfit="tenant" face="laugh" faceHi armR={-1.2} armL={-1.2} walk={t * 5} stride={0.2} breathe={t} />
      <group position={[0, 0.95, 0.45]}>
        <Box3 position={[0, -0.18, 0]} size={[0.5, 0.36, 0.36]} />
      </group>
    </group>
  </group>
);

// ================================================================== the hallway at night: slow zoom into the dark
const Hall: React.FC<{t: number}> = ({t}) => {
  const L = 7.5; // z +3.5 .. -4
  const sway = Math.sin(t * 1.3) * 0.04;
  return (
    <group>
      <Sky color="#020203" fog="#04050a" density={0.035} />
      <hemisphereLight args={['#33405c', '#0b0908', 0.75]} />
      {/* moonlight from a small window half way, and the faint glow of the bedroom door at our back */}
      <Spot position={[0.68, 1.9, 0.2]} target={[-0.4, 0, -0.6]} angle={0.75} penumbra={0.9} intensity={24} color="#7d90c8" distance={8} decay={1.1} shadow />
      <pointLight position={[0, 1.8, 2.8]} intensity={3.5} distance={4} decay={1.6} color="#6a7aa8" />
      <pointLight position={[0, 1.4, -2.0]} intensity={0.7} distance={3} decay={1.8} color="#4a5680" />
      <Floor w={1.4} d={L} position={[0, 0, -0.25]} />
      <mesh position={[0, 0.006, -0.25]} rotation={[-Math.PI / 2, 0, 0]} material={std('#4d2f2f', 1)} receiveShadow>
        <planeGeometry args={[0.7, L - 0.6]} />
      </mesh>
      <mesh position={[0, H, -0.25]} rotation={[Math.PI / 2, 0, 0]} material={mats.ceiling()}>
        <planeGeometry args={[1.4, L]} />
      </mesh>
      <Paper w={L} h={H} position={[-0.7, H / 2, -0.25]} rotationY={Math.PI / 2} />
      <Paper w={L} h={H} position={[0.7, H / 2, -0.25]} rotationY={-Math.PI / 2} />
      <Trims len={L} h={H} position={[-0.7, 0, -0.25]} rotationY={Math.PI / 2} />
      <Trims len={L} h={H} position={[0.7, 0, -0.25]} rotationY={-Math.PI / 2} />
      {/* doors along both sides */}
      {[[-0.69, -1.2, Math.PI / 2], [0.69, -2.6, -Math.PI / 2], [-0.69, 1.6, Math.PI / 2]].map(([x, z, r], i) => (
        <group key={i} position={[x, 0, z]} rotation={[0, r, 0]}>
          <Box size={[0.9, 2.05, 0.04]} position={[0, 1.025, 0.02]} material={std('#d9d2c4', 0.6)} />
          <Box size={[1.0, 0.06, 0.05]} position={[0, 2.08, 0.03]} material={mats.trim()} />
          <mesh position={[0.36, 1.0, 0.05]} material={std('#c9a45c', 0.3, 0.9)}>
            <sphereGeometry args={[0.026, 12, 10]} />
          </mesh>
        </group>
      ))}
      {/* the small window */}
      <group position={[0.69, 1.6, 0.2]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh material={glow('#3e5288', 0.6)}>
          <planeGeometry args={[0.6, 0.7]} />
        </mesh>
        <Box size={[0.66, 0.04, 0.05]} position={[0, 0.36, 0]} material={mats.trim()} />
        <Box size={[0.66, 0.04, 0.12]} position={[0, -0.36, 0.04]} material={mats.trim()} />
      </group>
      {/* framed photos, a coat rack with coats, a console with keys, a swaying ceiling lamp (footsteps above) */}
      <Frame position={[-0.68, 1.55, 0.4]} rotationY={Math.PI / 2} w={0.32} h={0.42} art={1} />
      <Frame position={[-0.68, 1.6, -2.4]} rotationY={Math.PI / 2} w={0.4} h={0.3} art={2} />
      <Frame position={[0.68, 1.5, -0.9]} rotationY={-Math.PI / 2} w={0.3} h={0.3} art={3} />
      <group position={[0.5, 0, 2.6]}>
        <mesh position={[0, 0.9, 0]} material={woodTrim()}>
          <cylinderGeometry args={[0.02, 0.025, 1.8, 10]} />
        </mesh>
        <mesh position={[0, 1.4, 0.06]} scale={[0.16, 0.38, 0.1]} material={std('#2b2f3a', 1)}>
          <sphereGeometry args={[1, 16, 12]} />
        </mesh>
      </group>
      <Box size={[0.3, 0.8, 0.9]} position={[-0.55, 0.4, -0.2]} material={woodTrim()} />
      <group position={[0, H - 0.3, -0.6]} rotation={[sway, 0, sway * 0.5]}>
        <mesh position={[0, 0.15, 0]} material={std('#1a1a1a', 0.6)}>
          <cylinderGeometry args={[0.004, 0.004, 0.3, 6]} />
        </mesh>
        <mesh position={[0, 0, 0]} material={std('#c8bfae', 0.8, 0, {side: THREE.DoubleSide})}>
          <coneGeometry args={[0.16, 0.14, 24, 1, true]} />
        </mesh>
      </group>
      {/* the far end: a black doorway */}
      <pointLight position={[0, 1.9, -3.4]} intensity={0.6} distance={2.2} decay={1.8} color="#5a6690" />
      <mesh position={[0, 1.1, -4.0]} material={std('#010102', 1)}>
        <planeGeometry args={[1.4, 2.7]} />
      </mesh>
    </group>
  );
};

// ================================================================== the kitchen at night: a cupboard opening by itself
const Kitchen: React.FC<{t: number}> = ({t}) => {
  const k = t - shotStart('cupboards');
  const openA = easeInOut(clamp((k - 0.5) / 1.6)) * 1.25;
  const openB = easeInOut(clamp((k - 1.3) / 1.4)) * 0.9;
  return (
    <group>
      <Sky color="#020203" fog="#05060a" density={0.05} />
      <hemisphereLight args={['#2c3550', '#0b0908', 0.35]} />
      <Spot position={[1.8, 2.0, 0.6]} target={[-1.2, 1.6, -1.3]} angle={0.7} penumbra={0.9} intensity={16} color="#7d90c8" distance={7} decay={1.2} shadow />
      <pointLight position={[-1.6, 1.9, -0.7]} intensity={0.9} distance={2} decay={1.8} color="#8a9cc8" />
      {/* the cold light of the open fridge? no: only the moon and the microwave clock */}
      <Floor w={4} d={4} />
      <Paper w={4} h={H} position={[0, H / 2, -1.5]} />
      <Paper w={4} h={H} position={[-2, H / 2, 0]} rotationY={Math.PI / 2} />
      <mesh position={[0, H, 0]} rotation={[Math.PI / 2, 0, 0]} material={mats.ceiling()}>
        <planeGeometry args={[4, 4]} />
      </mesh>
      {/* tiles behind the counter */}
      {Array.from({length: 4}, (_, r) =>
        Array.from({length: 16}, (_, c) => (
          <Box key={`${r}-${c}`} size={[0.145, 0.145, 0.008]} position={[-1.65 + c * 0.15, 0.98 + r * 0.15, -1.495]} material={std(r % 2 === c % 2 ? '#d8d6d0' : '#c9c6bd', 0.3)} cast={false} />
        )),
      )}
      {/* base cabinets and counter, sink, kettle, plates, knife block */}
      <Box size={[3.2, 0.86, 0.6]} position={[-0.4, 0.43, -1.2]} material={std('#3c4a52', 0.7)} />
      {Array.from({length: 5}, (_, i) => (
        <Box key={i} size={[0.6, 0.78, 0.01]} position={[-1.65 + i * 0.63, 0.44, -0.895]} material={std('#435259', 0.6)} cast={false} />
      ))}
      <Box size={[3.25, 0.05, 0.64]} position={[-0.4, 0.885, -1.2]} material={std('#b9b3a6', 0.35)} />
      <Box size={[0.55, 0.02, 0.4]} position={[0.3, 0.91, -1.2]} material={std('#9aa0a6', 0.25, 0.8)} />
      <mesh position={[0.3, 1.1, -1.42]} rotation={[0.3, 0, 0]} material={std('#9aa0a6', 0.25, 0.8)}>
        <torusGeometry args={[0.1, 0.012, 8, 24, Math.PI]} />
      </mesh>
      <mesh position={[-0.9, 1.0, -1.25]} material={std('#2a2a2e', 0.3, 0.6)}>
        <cylinderGeometry args={[0.08, 0.1, 0.2, 20]} />
      </mesh>
      <Box size={[0.12, 0.22, 0.12]} position={[-1.4, 1.02, -1.3]} rotation={[0, 0.3, 0]} material={woodTrim()} />
      {/* wall cabinets: the left door swings open, then the next one */}
      <Box size={[3.2, 0.75, 0.35]} position={[-0.4, 1.95, -1.32]} material={std('#2f3a40', 0.7)} />
      <mesh position={[-0.4, 1.95, -1.15]} material={std('#050506', 1)}>
        <planeGeometry args={[3.1, 0.7]} />
      </mesh>
      {/* jars inside */}
      {[-1.6, -1.3, -0.95].map((x, i) => (
        <mesh key={i} position={[x, 1.75, -1.3]} material={std('#a88a5a', 0.4, 0, {transparent: true, opacity: 0.8})}>
          <cylinderGeometry args={[0.05, 0.05, 0.16, 16]} />
        </mesh>
      ))}
      {Array.from({length: 5}, (_, i) => {
        const ang = i === 0 ? openA : i === 1 ? openB : 0;
        return (
          <group key={i} position={[-1.95 + i * 0.63, 1.95, -1.14]} rotation={[0, -ang, 0]}>
            <Box size={[0.6, 0.72, 0.025]} position={[0.3, 0, 0]} material={std('#3f4f57', 0.6)} />
            <Box size={[0.015, 0.12, 0.02]} position={[0.54, -0.22, 0.02]} material={std('#b0b4b8', 0.3, 0.8)} />
          </group>
        );
      })}
      {/* fridge and window */}
      <Box size={[0.75, 1.85, 0.7]} position={[1.6, 0.925, -1.15]} material={std('#d8dad8', 0.4, 0.1)} />
      <Box size={[0.03, 0.4, 0.03]} position={[1.3, 1.35, -0.79]} material={std('#a0a4a8', 0.3, 0.8)} />
      <group position={[1.99, 1.55, 0.3]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh material={glow('#3e5288', 0.6)}>
          <planeGeometry args={[0.9, 0.9]} />
        </mesh>
        <Box size={[0.96, 0.04, 0.12]} position={[0, -0.47, 0.04]} material={mats.trim()} />
      </group>
      {/* hanging lamp over a small table */}
      <Box size={[0.9, 0.04, 0.7]} position={[0.2, 0.75, 0.6]} material={woodTrim()} />
      {[-0.4, 0.4].map((x) => [-0.3, 0.3].map((z) => <Box key={`${x}${z}`} size={[0.04, 0.73, 0.04]} position={[0.2 + x, 0.365, 0.6 + z]} material={woodTrim()} />))}
      <mesh position={[0.2, 2.25, 0.6]} material={std('#2c2c30', 0.6, 0, {side: THREE.DoubleSide})}>
        <coneGeometry args={[0.2, 0.2, 24, 1, true]} />
      </mesh>
    </group>
  );
};

// ================================================================== outside: her building at night, top floor
const windowTex = () =>
  canvasTexture('walls-window-lit', 64, 96, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#ffd9a0');
    g.addColorStop(1, '#c98a4a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(60,30,20,0.5)';
    ctx.fillRect(0, 0, 12, h);
    ctx.fillRect(w - 12, 0, 12, h);
  });

const Exterior: React.FC = () => {
  const floors = 5;
  const fh = 2.8;
  const brick = useMemo(() => {
    const tex = brickTexture().clone();
    tex.needsUpdate = true;
    tex.repeat.set(5, 9);
    return std('#ffffff', 0.95, 0, {map: tex});
  }, []);
  return (
    <group>
      <Sky color="#060812" fog="#0a0c16" density={0.012} />
      <hemisphereLight args={['#33405c', '#0b0a08', 0.5]} />
      <Spot position={[-6, 18, 14]} target={[1, 8, 0]} angle={0.5} penumbra={1} intensity={90} color="#8ea2d6" distance={40} decay={1.1} />
      <Spot position={[4.5, 4.5, 6.5]} target={[3.5, 0, 6]} angle={0.7} penumbra={0.9} intensity={18} color="#ffc27a" distance={9} decay={1.4} />
      {/* sky with a few stars */}
      {Array.from({length: 40}, (_, i) => (
        <mesh key={i} position={[-12 + hash(i) * 26, 16 + hash(i * 2.3) * 12, -10]} material={glow('#e8ecff', 1.2)}>
          <sphereGeometry args={[0.03 + hash(i * 5) * 0.03, 6, 4]} />
        </mesh>
      ))}
      {/* street and sidewalk */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 9]} receiveShadow material={std('#1c1d20', 0.85)}>
        <planeGeometry args={[40, 14]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 2.2]} receiveShadow material={std('#55524d', 0.95)}>
        <planeGeometry args={[40, 4.4]} />
      </mesh>
      {/* the building */}
      <mesh position={[0, (floors * fh) / 2, -3]} material={brick}>
        <boxGeometry args={[9, floors * fh, 6]} />
      </mesh>
      {Array.from({length: floors}, (_, f) =>
        [-3, -1, 1.4, 3.2].map((x, i) => {
          if (f === 0 && Math.abs(x) < 1.6) return null; // the entrance is here
          const top = f === floors - 1;
          const lit = top ? i === 2 : hash(f * 4 + i) > 0.7;
          return (
            <group key={`${f}-${i}`} position={[x, f * fh + 1.5, 0.02]}>
              <mesh>
                <planeGeometry args={[0.9, 1.3]} />
                {lit ? <meshStandardMaterial map={windowTex()} emissiveMap={windowTex()} emissive={new THREE.Color('#ffffff')} emissiveIntensity={top ? 1.1 : 0.6} /> : <meshStandardMaterial color="#0a0c12" roughness={0.2} metalness={0.4} />}
              </mesh>
              <Box size={[1.05, 0.1, 0.12]} position={[0, -0.7, 0.05]} material={std('#8a8276', 0.8)} />
              <Box size={[1.0, 0.08, 0.06]} position={[0, 0.69, 0.03]} material={std('#8a8276', 0.8)} />
              <Box size={[0.04, 1.3, 0.04]} position={[0, 0, 0.02]} material={std('#1a1a1c', 0.6)} />
            </group>
          );
        }),
      )}
      {/* string courses between floors, the roof parapet, a water tank and an antenna (and nothing above) */}
      {Array.from({length: floors}, (_, f) => (
        <Box key={f} size={[9.1, 0.12, 0.1]} position={[0, (f + 1) * fh - 0.06, 0.03]} material={std('#6f685e', 0.9)} />
      ))}
      <Box size={[9.2, 0.5, 6.2]} position={[0, floors * fh + 0.25, -3]} material={std('#5a534a', 0.9)} />
      <mesh position={[2.5, floors * fh + 1.3, -4]} material={std('#3a3430', 0.9)}>
        <cylinderGeometry args={[0.7, 0.7, 1.3, 20]} />
      </mesh>
      <mesh position={[-2.5, floors * fh + 1.6, -3]} material={std('#2a2a2e', 0.5, 0.6)}>
        <cylinderGeometry args={[0.025, 0.025, 2.4, 8]} />
      </mesh>
      {/* entrance with a lit glass door, a street lamp, a parked car */}
      {/* entrance: a lit glass double door in a dark frame, a step, a canopy on brackets, a lamp */}
      <Box size={[1.5, 2.3, 0.04]} position={[0, 1.15 + 0.15, 0.02]} material={glow('#e3c48e', 0.32)} />
      {[-0.77, 0.77].map((x) => <Box key={x} size={[0.08, 2.4, 0.1]} position={[x, 1.2 + 0.15, 0.05]} material={std('#1b1c1f', 0.4, 0.4)} />)}
      <Box size={[1.62, 0.08, 0.1]} position={[0, 2.42 + 0.15, 0.05]} material={std('#1b1c1f', 0.4, 0.4)} />
      <Box size={[0.04, 2.3, 0.06]} position={[0, 1.15 + 0.15, 0.06]} material={std('#1b1c1f', 0.4, 0.4)} />
      {[-0.1, 0.1].map((x) => <Box key={x} size={[0.02, 0.35, 0.03]} position={[x, 1.25, 0.1]} material={std('#b0a68e', 0.3, 0.8)} />)}
      <Box size={[2.0, 0.15, 0.7]} position={[0, 0.075, 0.35]} material={std('#6a655e', 0.9)} />
      <Box size={[2.1, 0.1, 0.8]} position={[0, 2.85, 0.42]} material={std('#2a2523', 0.8)} />
      {[-0.95, 0.95].map((x) => <mesh key={x} position={[x, 2.7, 0.2]} rotation={[-0.8, 0, 0]} material={std('#1b1c1f', 0.5, 0.5)}><boxGeometry args={[0.04, 0.04, 0.5]} /></mesh>)}
      <mesh position={[1.05, 2.1, 0.12]} material={glow('#ffd9a0', 1.6)}><sphereGeometry args={[0.07, 12, 10]} /></mesh>
      <mesh position={[4.5, 2.3, 6.5]} material={std('#2a2a2e', 0.5, 0.6)}>
        <cylinderGeometry args={[0.06, 0.08, 4.6, 12]} />
      </mesh>
      <mesh position={[4.5, 4.62, 6.5]} material={glow('#ffd59a', 2.5)}>
        <sphereGeometry args={[0.14, 16, 12]} />
      </mesh>
      <group position={[-3.0, 0, 6.2]}>
        <Box size={[4.0, 0.65, 1.7]} position={[0, 0.55, 0]} material={std('#2a3442', 0.35, 0.3)} />
        <Box size={[2.2, 0.5, 1.55]} position={[-0.2, 1.1, 0]} material={std('#10131a', 0.15, 0.4)} />
      </group>
    </group>
  );
};

export const Apartment: React.FC<{t: number; shot: ShotId; set: SetId}> = ({t, shot, set}) => (
  <group position={ORIGIN[set]}>
    {set === 'bed' && <Bedroom t={t} shot={shot} />}
    {set === 'living' && <Living t={t} />}
    {set === 'hall' && <Hall t={t} />}
    {set === 'kitchen' && <Kitchen t={t} />}
    {set === 'ext' && <Exterior />}
  </group>
);
