import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect} from 'react';
import * as THREE from 'three';
import {Character} from '../../three/Character';
import {Box, Spot, glow, std, woodTrim} from '../../three/Common';
import {FaceKind, portraitTexture} from '../../three/textures';
import {clamp, easeInOut, hash, lerp} from '../../lib/timeline';
import {FUN, HOUSE, ORIGIN, ROOM, SetId, ShotId, cue, isPhoto, runAt, shotStart} from './cues';

type V3 = [number, number, number];

/** Sets the scene's background colour and fog (a <color attach> inside a group would not reach the scene). */
const Sky: React.FC<{color: string; fog: string; density: number}> = ({color, fog, density}) => {
  const scene = useThree((st) => st.scene);
  useLayoutEffect(() => {
    scene.background = new THREE.Color(color);
    scene.fog = new THREE.FogExp2(fog, density);
  }, [scene, color, fog, density]);
  return null;
};

const Phone: React.FC<{glowAmt?: number; color?: string}> = ({glowAmt = 0.6, color = '#cfe0ff'}) => (
  <group>
    <Box size={[0.074, 0.152, 0.009]} material={std('#0c0c0e', 0.35, 0.3)} />
    <mesh position={[0, 0, 0.0048]} material={glow(color, glowAmt)}>
      <planeGeometry args={[0.066, 0.142]} />
    </mesh>
  </group>
);

/** 5-frame twitches (never single-frame blips). */
const twitch = (t: number, rate = 0.88) => {
  const k = Math.floor(t * 12);
  return hash(k * 1.7) > rate ? (hash(k) - 0.5) * 0.1 : 0;
};

// ================================================================== the funeral
const Headstone: React.FC<{position: V3; r?: number; h?: number}> = ({position, r = 0, h = 0.8}) => (
  <group position={position} rotation={[0, r, 0]}>
    <Box size={[0.55, h, 0.14]} position={[0, h / 2, 0]} material={std('#6f716f', 0.95)} />
    <mesh position={[0, h, 0]} rotation={[Math.PI / 2, 0, 0]} material={std('#6f716f', 0.95)}>
      <cylinderGeometry args={[0.275, 0.275, 0.14, 24, 1, false, 0, Math.PI]} />
    </mesh>
  </group>
);

const Tree: React.FC<{position: V3; s?: number}> = ({position, s = 1}) => (
  <group position={position} scale={s}>
    <mesh position={[0, 1.6, 0]} material={std('#1c1814', 1)}>
      <cylinderGeometry args={[0.1, 0.16, 3.2, 10]} />
    </mesh>
    {[[0, 3.6, 0, 1.3], [0.6, 3.1, 0.2, 0.9], [-0.6, 3.2, -0.2, 1.0]].map(([x, y, z, r], i) => (
      <mesh key={i} position={[x, y, z]} material={std('#1a231c', 1)}>
        <sphereGeometry args={[r, 18, 14]} />
      </mesh>
    ))}
  </group>
);

const Funeral: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const after = shot === 'dead'; // everyone gone, the grave filled in
  const looking = shot === 'buzz' ? easeInOut(clamp((t - shotStart('buzz') - 0.3) / 0.8)) : shot === 'face' ? 1 : 0;
  return (
    <group>
      <Sky color="#59606a" fog="#59606a" density={0.07} />
      <hemisphereLight args={['#aab4c2', '#2a2620', 0.9]} />
      <Spot position={[-4, 8, 6]} target={[0, 0, 0]} angle={0.7} penumbra={1} intensity={30} color="#c6cfdc" distance={20} decay={1.2} shadow />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={std('#323a2c', 1)}>
        <planeGeometry args={[60, 60]} />
      </mesh>
      {/* the grave: an open pit with a green cloth around it, or filled in afterwards */}
      {after ? (
        <mesh position={[0, 0.06, 0]} scale={[1.1, 0.12, 0.55]} material={std('#3b2c20', 1)} receiveShadow>
          <sphereGeometry args={[1, 32, 12]} />
        </mesh>
      ) : (
        <>
          <Box size={[2.6, 0.03, 1.3]} position={[0, 0.015, 0]} material={std('#2f4a2c', 1)} />
          {/* coffin on its stand */}
          <Box size={[2.1, 0.42, 0.7]} position={[0, 0.81, 0]} material={std('#3a2218', 0.35)} />
          <Box size={[2.14, 0.06, 0.74]} position={[0, 1.04, 0]} material={std('#4a2c1f', 0.3)} />
          {[-0.9, 0.9].map((x) => [-0.3, 0.3].map((z) => <Box key={`${x}${z}`} size={[0.05, 0.6, 0.05]} position={[x, 0.3, z]} material={std('#8c8c90', 0.3, 0.8)} />))}
          {/* white flowers on the lid */}
          {Array.from({length: 9}, (_, i) => (
            <mesh key={i} position={[-0.4 + (i % 3) * 0.4 + (hash(i) - 0.5) * 0.1, 1.12, -0.15 + Math.floor(i / 3) * 0.15]} material={std(i % 2 ? '#eeeae2' : '#d8d2c8', 0.8)}>
              <sphereGeometry args={[0.075, 12, 10]} />
            </mesh>
          ))}
        </>
      )}
      {/* her portrait on an easel */}
      <group position={[FUN.portrait[0], 0, FUN.portrait[2]]} rotation={[0, -0.35, 0]}>
        {[-0.28, 0.28].map((x) => (
          <mesh key={x} position={[x, 0.75, 0.05]} rotation={[0.1, 0, x > 0 ? -0.08 : 0.08]} material={woodTrim()}>
            <boxGeometry args={[0.04, 1.6, 0.04]} />
          </mesh>
        ))}
        <mesh position={[0, 0.75, -0.12]} rotation={[-0.25, 0, 0]} material={woodTrim()}>
          <boxGeometry args={[0.04, 1.6, 0.04]} />
        </mesh>
        <mesh position={[0, 1.25, 0.1]} rotation={[-0.1, 0, 0]}>
          <planeGeometry args={[0.58, 0.72]} />
          <meshStandardMaterial map={portraitTexture()} roughness={0.6} />
        </mesh>
        {/* flowers at its foot */}
        {[-0.2, 0, 0.2].map((x) => (
          <mesh key={x} position={[x, 0.12, 0.25]} material={std('#e7e1d6', 0.8)}>
            <sphereGeometry args={[0.1, 12, 10]} />
          </mesh>
        ))}
      </group>
      {/* headstones and trees behind */}
      {[[-3.2, -3.5, 0.1], [-1.4, -4.2, -0.1], [0.8, -3.8, 0.05], [2.9, -4.4, 0.15], [-4.6, -6.5, 0], [-0.4, -7.0, -0.1], [2.2, -6.8, 0.1], [4.4, -6.0, -0.2], [-2.5, -9.5, 0], [1.2, -10.0, 0.1]].map(([x, z, r], i) => (
        <Headstone key={i} position={[x, 0, z]} r={r} h={0.6 + hash(i) * 0.4} />
      ))}
      <Tree position={[-6.5, 0, -5]} s={1.2} />
      <Tree position={[6.5, 0, -7]} s={1.4} />
      <Tree position={[-1.5, 0, -14]} s={1.6} />

      {/* mourners in black around the grave, and him */}
      {!after && (
        <>
          {[[-1.7, 1.3, 0.5, 'mourner'], [-0.85, 1.75, 0.2, 'mourner2'], [1.05, 1.8, -0.2, 'mourner'], [1.9, 1.3, -0.5, 'mourner2'], [-2.3, 0.2, 1.3, 'mourner2']].map(([x, z, r, o], i) => (
            <group key={i} position={[x as number, 0, z as number]} rotation={[0, Math.PI + (r as number), 0]}>
              <Character outfit={o as 'mourner'} face="tired" faceHi headPitch={0.32} breathe={t * 0.4 + i} />
            </group>
          ))}
          <group position={FUN.him} rotation={[0, Math.PI, 0]}>
            <Character outfit="suit" face={shot === 'face' ? 'fear' : shot === 'buzz' && looking > 0.5 ? 'stare' : 'tired'} faceHi armR={lerp(0, -1.25, looking)} headPitch={lerp(0.3, 0.55, looking)} breathe={t * 0.5} />
            {looking > 0 && (
              <group position={[0.23, 1.04, 0.47]} rotation={[-2.0, 0, 0]} scale={1.5 * looking}>
                <Phone glowAmt={0.5} />
              </group>
            )}
          </group>
          {looking > 0 && <pointLight position={[FUN.him[0] - 0.2, 1.1, FUN.him[2] - 0.35]} intensity={0.15} distance={0.9} decay={2} color="#cfe0ff" />}
        </>
      )}
    </group>
  );
};

// ================================================================== the house from the street (night)
const HouseWindow: React.FC<{position: V3; lit?: number; inside?: React.ReactNode}> = ({position, lit = 0, inside}) => (
  <group position={position}>
    {/* the room behind the glass */}
    <mesh position={[0, 0, -0.75]} material={lit > 0 ? std('#5a4a35', 1, 0, {side: THREE.BackSide, emissive: new THREE.Color('#e8b06a'), emissiveIntensity: 0.12 * lit}) : std('#0b0c10', 1, 0, {side: THREE.BackSide})}>
      <boxGeometry args={[1.3, 1.5, 1.5]} />
    </mesh>
    {inside}
    {/* dark glass with a faint sheen */}
    <mesh position={[0, 0, 0.02]} renderOrder={3}>
      <planeGeometry args={[1.0, 1.3]} />
      <meshStandardMaterial color="#9fb2d0" transparent opacity={0.12} roughness={0.1} metalness={0.4} depthWrite={false} />
    </mesh>
    <Box size={[1.1, 0.06, 0.08]} position={[0, 0.68, 0.03]} material={std('#d8d4cc', 0.6)} />
    <Box size={[1.1, 0.06, 0.08]} position={[0, -0.68, 0.03]} material={std('#d8d4cc', 0.6)} />
    <Box size={[0.06, 1.4, 0.08]} position={[-0.53, 0, 0.03]} material={std('#d8d4cc', 0.6)} />
    <Box size={[0.06, 1.4, 0.08]} position={[0.53, 0, 0.03]} material={std('#d8d4cc', 0.6)} />
    <Box size={[0.04, 1.3, 0.05]} position={[0, 0, 0.03]} material={std('#d8d4cc', 0.6)} />
    <Box size={[1.2, 0.06, 0.18]} position={[0, -0.71, 0.08]} material={std('#d8d4cc', 0.6)} />
  </group>
);

/** Thicker posts either side of the garden gate and of the driveway opening. */
const GATE_POSTS = [-1.75, -0.65, 2.3, 4.9];
const WINDOWS: [number, number][] = [[1.8, 1.45], [-3.0, 1.45], [-2.0, 4.1], [1.6, 4.1]];
const facadeGeo = (() => {
  const s = new THREE.Shape([new THREE.Vector2(-4, 0), new THREE.Vector2(4, 0), new THREE.Vector2(4, 5.4), new THREE.Vector2(-4, 5.4)]);
  for (const [x, y] of WINDOWS) {
    const h = new THREE.Path();
    h.moveTo(x - 0.5, y - 0.65);
    h.lineTo(x + 0.5, y - 0.65);
    h.lineTo(x + 0.5, y + 0.65);
    h.lineTo(x - 0.5, y + 0.65);
    h.closePath();
    s.holes.push(h);
  }
  return new THREE.ShapeGeometry(s);
})();
/** Front wall of the house with holes for the windows, and clapboard lines that stop at the windows. */
const Facade: React.FC = () => {
  const lines: [number, number, number][] = []; // x0, x1, y
  for (let i = 1; i <= 17; i++) {
    const y = 0.3 * i;
    let cuts = WINDOWS.filter(([, wy]) => Math.abs(y - wy) < 0.7).map(([wx]) => wx).sort((a, b) => a - b);
    let x0 = -4;
    for (const wx of cuts) {
      lines.push([x0, wx - 0.56, y]);
      x0 = wx + 0.56;
    }
    lines.push([x0, 4, y]);
    cuts = [];
  }
  return (
    <group>
      <mesh geometry={facadeGeo} material={std('#8b8579', 0.95)} receiveShadow />
      {/* the wall between the rooms behind the windows and the rest of the house */}
      {lines.map(([a, b, y], i) => (
        <Box key={i} size={[b - a, 0.02, 0.02]} position={[(a + b) / 2, y, 0.012]} material={std('#6f6a60', 0.95)} cast={false} />
      ))}
    </group>
  );
};

const House: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const police = shot === 'police';
  const flashBlue = Math.floor(t * 12) % 2 === 0; // 5-frame steps
  const photoGranny = ['photo2', 'final', 'window'].includes(shot); // she is only in the photo... and at the very end
  const liveGranny = shot === 'upstairs' || shot === 'black';
  const bedroomLit = shot === 'house' ? (t > shotStart('house') + 0.9 ? 1 : 0) : liveGranny ? 0.6 : 0;
  const k = t - shotStart(shot);
  // him: standing on the street (photo, alone, ring, answer), or running out of the front door
  let himPos: V3 = HOUSE.street;
  let himRot = 0;
  let walk = 0;
  if (shot === 'run') {
    const r = runAt(k);
    himPos = r.pos;
    himRot = r.dir;
    walk = r.moving ? k * 13 : 0;
  }
  if (shot === 'alone') himRot = lerp(0, Math.PI * 0.9, easeInOut(clamp((k - 0.4) / 0.9)));
  const showHim = ['run', 'photo2', 'final', 'window', 'alone', 'ring', 'answer'].includes(shot);

  return (
    <group>
      <Sky color="#05070d" fog="#070a12" density={0.035} />
      <hemisphereLight args={['#334466', '#0b0a08', 0.45]} />
      {/* moonlight */}
      <Spot position={[-10, 14, 14]} target={[1, 2, 0]} angle={0.5} penumbra={1} intensity={60} color="#8ea2d6" distance={40} decay={1.1} shadow />
      {/* street light on the far side of the lawn, porch light */}
      <Spot position={[-4.4, 4.6, 6.4]} target={[-2.5, 0, 6.8]} angle={0.75} penumbra={0.9} intensity={22} color="#ffc27a" distance={10} decay={1.4} />
      <pointLight position={[-1.2, 2.5, 0.5]} intensity={1.6} distance={4} decay={1.6} color="#ffc98f" />
      {/* the photo's flash, from across the street */}
      {isPhoto(shot) && <Spot position={[0.6, 1.6, 15.2]} target={[1.0, 1.4, 7.2]} angle={0.25} penumbra={1} intensity={14} color="#e9efff" distance={14} decay={1.0} />}
      {/* police lights */}
      {police && (
        <>
          <pointLight position={[3.6, 1.7, 2.9]} intensity={9} distance={9} decay={1.4} color={flashBlue ? '#2a5cff' : '#ff2020'} />
          <pointLight position={[1.8, 1.5, -1.0]} intensity={2.2} distance={3} decay={1.8} color="#dfe6ff" />
        </>
      )}

      {/* ground: lawn, path, sidewalk, street */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 4]} receiveShadow material={std('#1f2a1c', 1)}>
        <planeGeometry args={[40, 12]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1.2, 0.01, 2.6]} receiveShadow material={std('#5a5650', 0.95)}>
        <planeGeometry args={[1.0, 5.2]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1.2, 0.012, 5.25]} receiveShadow material={std('#5a5650', 0.95)}>
        <planeGeometry args={[1.0, 0.6]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[3.6, 0.01, 3.0]} receiveShadow material={std('#3e3c3a', 0.95)}>
        <planeGeometry args={[2.6, 6.0]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 5.6]} receiveShadow material={std('#6a6762', 0.95)}>
        <planeGeometry args={[40, 1.4]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 13]} receiveShadow material={std('#1e1f22', 0.85)}>
        <planeGeometry args={[40, 13]} />
      </mesh>
      {[-12, -8, -4, 0, 4, 8, 12].map((x) => (
        <mesh key={x} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.01, 11]} material={std('#cfc8a0', 0.8)}>
          <planeGeometry args={[1.6, 0.12]} />
        </mesh>
      ))}

      {/* the house: two floors, gable roof */}
      <Box size={[8, 5.4, 4.4]} position={[0, 2.7, -3.8]} material={std('#8b8579', 0.95)} />
      <Facade />
      <mesh position={[0, 5.4, -3]} rotation={[0, 0, 0]} material={std('#2a2523', 0.9)} castShadow>
        <extrudeGeometry args={[new THREE.Shape([new THREE.Vector2(-4.4, 0), new THREE.Vector2(4.4, 0), new THREE.Vector2(0, 2.4)]), {depth: 6.6, bevelEnabled: false}]} />
      </mesh>
      <Box size={[8.2, 0.1, 0.4]} position={[0, 2.7, 0.15]} material={std('#d8d4cc', 0.6)} />
      {/* front door, porch */}
      <Box size={[1.0, 2.1, 0.08]} position={[HOUSE.door[0], 1.05, 0.04]} material={std('#3b1f1c', 0.5)} />
      <mesh position={[HOUSE.door[0] + 0.35, 1.05, 0.1]} material={std('#c9a45c', 0.3, 0.9)}>
        <sphereGeometry args={[0.035, 12, 10]} />
      </mesh>
      <mesh position={[HOUSE.door[0], 2.45, 0.15]} material={glow('#ffd29a', 2)}>
        <sphereGeometry args={[0.07, 12, 10]} />
      </mesh>
      <Box size={[2.2, 0.15, 1.2]} position={[HOUSE.door[0], 0.075, 0.6]} material={std('#6a6560', 0.9)} />
      {/* windows: downstairs (glowing in the police shot as they search), upstairs; his bedroom is upstairs right */}
      <HouseWindow position={[1.8, 1.45, 0]} lit={police ? 0.6 + 0.4 * Math.sin(t * 3.1) : 0} />
      <HouseWindow position={[-3.0, 1.45, 0]} lit={police ? 0.5 + 0.5 * Math.sin(t * 2.3 + 1) : 0} />
      <HouseWindow position={[-2.0, 4.1, 0]} lit={police ? 0.4 + 0.4 * Math.sin(t * 1.7 + 2) : 0} />
      <HouseWindow
        position={HOUSE.window}
        lit={police ? 0.5 : bedroomLit}
        inside={
          (photoGranny || liveGranny) && (
            <group position={[0.24, -1.4, -0.55]} scale={0.95}>
              <Character
                outfit="grandma"
                face="grannyDead"
                faceHi
                armR={-0.1}
                armL={-0.1}
                headRoll={0.1 + (liveGranny ? twitch(t) : 0)}
                headPitch={liveGranny ? 0.22 : 0.08}
                breathe={liveGranny ? t * 0.3 : 0}
              />
              {/* a faint cold light on her face from inside the room */}
              <pointLight position={[0, 1.7, 0.6]} intensity={photoGranny ? 0.5 : 0.25} distance={1.6} decay={2} color="#b8c4e8" />
            </group>
          )
        }
      />
      {/* garden fence, street light, police car */}
      {/* picket fence with an open gateway where the garden path meets it (x -1.7 .. -0.7) */}
      {[-8, -7, -6, -5, -4, -3, -2, -1.75, -0.65, 0, 1, 2, 2.3, 4.9, 6, 7, 8].map((x) => (
        <Box key={x} size={[GATE_POSTS.includes(x) ? 0.11 : 0.07, GATE_POSTS.includes(x) ? 1.05 : 0.9, GATE_POSTS.includes(x) ? 0.11 : 0.07]} position={[x, GATE_POSTS.includes(x) ? 0.525 : 0.45, 5.0]} material={std('#d8d4cc', 0.7)} />
      ))}
      <Box size={[6.25, 0.06, 0.05]} position={[-4.875, 0.75, 5.0]} material={std('#d8d4cc', 0.7)} />
      <Box size={[2.95, 0.06, 0.05]} position={[0.825, 0.75, 5.0]} material={std('#d8d4cc', 0.7)} />
      <Box size={[3.1, 0.06, 0.05]} position={[6.45, 0.75, 5.0]} material={std('#d8d4cc', 0.7)} />
      <Box size={[6.25, 0.06, 0.05]} position={[-4.875, 0.3, 5.0]} material={std('#d8d4cc', 0.7)} />
      <Box size={[2.95, 0.06, 0.05]} position={[0.825, 0.3, 5.0]} material={std('#d8d4cc', 0.7)} />
      <Box size={[3.1, 0.06, 0.05]} position={[6.45, 0.3, 5.0]} material={std('#d8d4cc', 0.7)} />
      <mesh position={[-4.4, 2.3, 6.4]} material={std('#2a2a2e', 0.5, 0.6)}>
        <cylinderGeometry args={[0.06, 0.08, 4.6, 12]} />
      </mesh>
      <mesh position={[-4.4, 4.62, 6.4]} material={glow('#ffd59a', 2.5)}>
        <sphereGeometry args={[0.14, 16, 12]} />
      </mesh>
      {police && (
        <group position={[3.6, 0, 2.7]} rotation={[0, 0, 0]}>
          <Box size={[1.8, 0.7, 4.2]} position={[0, 0.6, 0]} material={std('#e8e6e1', 0.4, 0.2)} />
          <Box size={[1.6, 0.55, 2.0]} position={[0, 1.2, -0.2]} material={std('#15171c', 0.2, 0.3)} />
          <Box size={[1.82, 0.25, 1.6]} position={[0, 0.65, 0.4]} material={std('#121418', 0.4)} />
          <Box size={[0.5, 0.1, 0.25]} position={[-0.3, 1.53, -0.2]} material={glow(flashBlue ? '#3a6aff' : '#3a0d0d', flashBlue ? 3 : 0.4)} />
          <Box size={[0.5, 0.1, 0.25]} position={[0.3, 1.53, -0.2]} material={glow(flashBlue ? '#3a0d0d' : '#ff2a2a', flashBlue ? 0.4 : 3)} />
          {[-0.85, 0.85].map((x) => [-1.4, 1.4].map((z) => (
            <mesh key={`${x}${z}`} position={[x, 0.32, z]} rotation={[0, 0, Math.PI / 2]} material={std('#0c0c0e', 0.8)}>
              <cylinderGeometry args={[0.32, 0.32, 0.2, 20]} />
            </mesh>
          )))}
        </group>
      )}
      {police && (
        <>
          <group position={[-0.2, 0, 1.4]} rotation={[0, Math.PI - 0.4, 0]}>
            <Character outfit="cop" face="stare" faceHi armR={-1.1} breathe={t * 0.5} />
          </group>
          <group position={[-1.9, 0, 3.2]} rotation={[0, 0.6, 0]}>
            <Character outfit="suit" face="fear" faceHi headPitch={-0.15} breathe={t * 0.6} />
          </group>
        </>
      )}

      {/* for 0.6 s: her, in black, just inside the gate behind him, head tilted, dead eyes on us */}
      {shot === 'alone' && t >= cue.ghostOn && t < cue.ghostOff && (
        <>
          <group position={[-1.2, 0, 4.55]} rotation={[0, 0.62, 0]} scale={0.97}>
            <Character outfit="grandmaGhost" face="grannyDead" faceHi headRoll={0.38} headPitch={0.04} armL={0.05} armR={0.05} />
          </group>
          <Spot position={[0.2, 2.6, 7.2]} target={[-1.2, 1.35, 4.55]} angle={0.16} penumbra={1} intensity={9} color="#c6d2ee" distance={7} decay={1.3} />
        </>
      )}
      {/* him */}
      {showHim && (
        <group position={himPos} rotation={[0, himRot, 0]}>
          <Character
            outfit="suit"
            face={shot === 'run' || shot === 'answer' || shot === 'alone' ? 'fear' : 'stare'}
            faceHi
            walk={walk}
            stride={walk ? 0.75 : 0}
            hunch={walk ? 0.15 : 0}
            armR={shot === 'ring' || shot === 'answer' ? -1.2 : 0}
            headPitch={shot === 'ring' || shot === 'answer' ? 0.4 : 0}
            breathe={t * 0.9}
          />
          {(shot === 'ring' || shot === 'answer') && (
            <>
              <group position={[0.23, 1.04, 0.47]} rotation={[-2.0, 0, 0]} scale={1.5}>
                <Phone glowAmt={0.45} />
              </group>
              <pointLight position={[0.18, 1.12, 0.36]} intensity={0.12} distance={0.8} decay={2} color="#cfe0ff" />
            </>
          )}
        </group>
      )}
    </group>
  );
};

// ================================================================== his bedroom
const Room: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const wall = std('#3a3f4a', 0.95);
  const photo = shot === 'photo1' || shot === 'msg2';
  // the right-hand closet door: shut, then open a crack, breathing
  let leaf = 0;
  if (['ajar', 'breath'].includes(shot)) leaf = 0.3 + (shot === 'breath' ? 0.03 * Math.sin((t - cue.breathing) * 2.4) : 0);
  if (shot === 'ajar') leaf *= easeInOut(clamp((t - cue.ajar + 0.4) / 0.9));
  const glint = shot === 'breath' ? easeInOut(clamp((t - cue.breathing - 0.2) / 0.5)) : 0;
  const searchBeam = shot === 'closetLock';
  const beamSweep = Math.sin((t - shotStart('closetLock')) * 1.1) * 0.25;
  let face: FaceKind = 'stare';
  if (shot === 'locked') face = 'fear';
  return (
    <group>
      <Sky color="#020203" fog="#05060a" density={0.05} />
      <hemisphereLight args={['#33405c', '#0b0a08', photo ? 0.25 : 0.45]} />
      {/* moonlight through the window on the right */}
      <Spot position={[1.8, 2.0, -0.6]} target={[-0.6, 0.8, 0.6]} angle={0.8} penumbra={0.9} intensity={10} color="#8ea6dc" distance={8} decay={1.3} shadow />
      {/* the photo's flash, from inside the closet */}
      {photo && <Spot position={[0.55, 1.55, 1.8]} target={[-1.0, 0.7, -1.5]} angle={0.55} penumbra={0.6} intensity={9} color="#f2f5ff" distance={6} decay={1.4} shadow />}
      {/* a police flashlight sweeping the room */}
      {searchBeam && <Spot position={[-0.6, 1.5, -0.6]} target={[ROOM.lock[0] + beamSweep, 1.05, 2.0]} angle={0.2} penumbra={0.8} intensity={3.5} color="#eef3ff" distance={6} decay={1.4} />}
      {['ajar', 'breath', 'stare'].includes(shot) && <Spot position={[-0.3, 2.3, 0.2]} target={[0.6, 1.0, 2.0]} angle={0.5} penumbra={1} intensity={3.5} color="#8fa2d4" distance={5} decay={1.3} />}
      {shot === 'key' && <Spot position={[0.5, 1.6, 0.4]} target={[0.15, 0.95, 0.92]} angle={0.3} penumbra={1} intensity={1.4} color="#eef3ff" distance={3} decay={1.4} />}
      {/* a cold key on his face in the close-ups */}
      {['locked', 'stare', 'key'].includes(shot) && <Spot position={[0.9, 2.1, 1.0]} target={ROOM.himHead} angle={0.4} penumbra={1} intensity={2.5} color="#a9b6dc" distance={5} decay={1.4} />}

      {/* shell (room 3.8 x 4.0 x 2.6) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={std('#2a2019', 0.7)}>
        <planeGeometry args={[3.8, 4.0]} />
      </mesh>
      <mesh position={[0, 2.6, 0]} rotation={[Math.PI / 2, 0, 0]} material={std('#1b1c21', 1)}>
        <planeGeometry args={[3.8, 4.0]} />
      </mesh>
      <mesh position={[0, 1.3, -2]} receiveShadow material={wall}>
        <planeGeometry args={[3.8, 2.6]} />
      </mesh>
      <mesh position={[-1.9, 1.3, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow material={wall}>
        <planeGeometry args={[4.0, 2.6]} />
      </mesh>
      <mesh position={[1.9, 1.3, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow material={wall}>
        <planeGeometry args={[4.0, 2.6]} />
      </mesh>
      {/* front wall with the closet opening (x 0..1.2) */}
      {[[-1.0, 1.3, 1.8, 2.6], [1.55, 1.3, 0.7, 2.6], [0.6, 2.38, 1.2, 0.44]].map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, 2]} rotation={[0, Math.PI, 0]} receiveShadow material={wall}>
          <planeGeometry args={[w, h]} />
        </mesh>
      ))}
      {/* closet: dark inside, two leaves, a lock on the right one */}
      <mesh position={[0.6, 1.08, 2.42]} material={std('#020203', 1, 0, {side: THREE.BackSide})}>
        <boxGeometry args={[1.2, 2.16, 0.8]} />
      </mesh>
      <Box size={[0.6, 2.12, 0.04]} position={[0.3, 1.06, 1.99]} material={std('#cfc8bb', 0.7)} />
      <group position={[1.2, 0, 1.99]} rotation={[0, -leaf, 0]}>
        <Box size={[0.6, 2.12, 0.04]} position={[-0.3, 1.06, 0]} material={std('#cfc8bb', 0.7)} />
        {/* the handle and the lock just above it: both on the leaf, so they move with the door */}
        <mesh position={[-0.52, 1.02, -0.032]} rotation={[Math.PI / 2, 0, 0]} material={std('#c9a45c', 0.3, 0.9)}>
          <cylinderGeometry args={[0.012, 0.016, 0.03, 16]} />
        </mesh>
        <mesh position={[-0.52, 1.02, -0.055]} material={std('#c9a45c', 0.3, 0.9)}>
          <sphereGeometry args={[0.026, 16, 12]} />
        </mesh>
        <mesh position={[-0.52, 1.13, -0.025]} rotation={[Math.PI / 2, 0, 0]} material={std('#c9a45c', 0.3, 0.9)}>
          <cylinderGeometry args={[0.018, 0.018, 0.012, 20]} />
        </mesh>
        <mesh position={[-0.52, 1.13, -0.0315]} rotation={[0, Math.PI, 0]} material={std('#0a0806', 1)}>
          <planeGeometry args={[0.006, 0.018]} />
        </mesh>
        {/* door panels */}
        <Box size={[0.42, 0.8, 0.01]} position={[-0.3, 1.55, -0.024]} material={std('#c3bcae', 0.7)} cast={false} />
        <Box size={[0.42, 0.8, 0.01]} position={[-0.3, 0.55, -0.024]} material={std('#c3bcae', 0.7)} cast={false} />
      </group>
      {/* what is in the closet: two small round glints, the light on a pair of glasses */}
      {glint > 0 &&
        [-1, 1].map((s) => (
          <mesh key={s} position={[0.8 + s * 0.05, 1.42, 2.2]} rotation={[0, Math.PI - 0.5, 0]} material={std('#d8d2c2', 1, 0, {emissive: new THREE.Color('#d8d2c2'), emissiveIntensity: 0.75 * glint, transparent: true, opacity: 0.9 * glint})}>
            <circleGeometry args={[0.015, 20]} />
          </mesh>
        ))}
      {/* window */}
      <group position={[1.88, 1.5, -0.6]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[0, 0, -0.01]} material={glow('#4a62a0', 0.6)}>
          <planeGeometry args={[0.9, 1.15]} />
        </mesh>
        <Box size={[0.03, 1.15, 0.03]} material={std('#d8d4cc', 0.6)} />
        <Box size={[0.4, 1.9, 0.06]} position={[-0.62, -0.12, 0.06]} material={std('#2b2833', 1)} />
        <Box size={[0.4, 1.9, 0.06]} position={[0.62, -0.12, 0.06]} material={std('#2b2833', 1)} />
      </group>
      {/* bed (head against the back wall), nightstand */}
      <Box size={[1.4, 0.34, 2.1]} position={[-1.1, 0.17, -0.95]} material={woodTrim()} />
      <Box size={[1.34, 0.22, 2.04]} position={[-1.1, 0.45, -0.97]} material={std('#d6d0c4', 0.95)} />
      <Box size={[1.46, 1.05, 0.08]} position={[-1.1, 0.52, -1.98]} material={std('#2a1d16', 0.7)} />
      <mesh position={[-1.1, 0.64, -1.72]} scale={[0.42, 0.08, 0.17]} material={std('#e7e1d6', 0.95)}>
        <sphereGeometry args={[1, 32, 16]} />
      </mesh>
      <Box size={[1.38, 0.08, 1.55]} position={[-1.1, 0.6, -0.55]} material={std('#2e3546', 1)} />
      <mesh position={[-1.1, 0.62, -0.95]} scale={[0.42, 0.16, 0.62]} material={std('#2e3546', 1)}>
        <sphereGeometry args={[1, 32, 16]} />
      </mesh>
      <Box size={[0.42, 0.5, 0.38]} position={[-0.1, 0.25, -1.75]} material={woodTrim()} />
      {/* the one asleep in his bed (only in the photo) */}
      {photo && (
        <group position={[ROOM.sleeper[0], ROOM.sleeper[1] - 1.48 * Math.cos(-Math.PI / 2 + 0.42), ROOM.sleeper[2] - 1.48 * Math.sin(-Math.PI / 2 + 0.42)]} rotation={[-Math.PI / 2 + 0.42, 0, 0]}>
          <Character outfit="suit" face="sleepwalk" faceHi headOnly shadows={false} />
        </group>
      )}
      {/* him, standing facing the closet */}
      {['stare', 'locked', 'closetLock'].includes(shot) && (
        <group position={shot === 'closetLock' ? [0.05, 0, 0.55] : ROOM.him} rotation={[0, 0.05, 0]}>
          <Character outfit="suit" face={face} faceHi breathe={t * 0.8} />
        </group>
      )}
      {/* the key in his hand */}
      {shot === 'key' && (
        <>
        <group position={[0.15, 0.92, 0.92]}>
          {/* his open palm */}
          <mesh position={[0, -0.03, 0]} scale={[1.25, 0.55, 1.1]} material={std('#ebe7df', 0.4)}>
            <sphereGeometry args={[0.068, 24, 16]} />
          </mesh>
          <mesh position={[0.02, -0.04, -0.17]} rotation={[Math.PI / 2 - 0.2, 0, 0]} material={std('#1d1f25', 0.9)}>
            <capsuleGeometry args={[0.058, 0.2, 8, 16]} />
          </mesh>
        </group>
        <group position={[0.15, 0.965, 0.92]} rotation={[-Math.PI / 2 + 0.15, 0, 0.5]} scale={2.2}>
          <mesh material={std('#c9a45c', 0.25, 0.95)}>
            <torusGeometry args={[0.018, 0.005, 8, 20]} />
          </mesh>
          <Box size={[0.006, 0.05, 0.004]} position={[0, -0.042, 0]} material={std('#c9a45c', 0.25, 0.95)} />
          <Box size={[0.012, 0.006, 0.004]} position={[0.006, -0.058, 0]} material={std('#c9a45c', 0.25, 0.95)} />
        </group>
        </>
      )}
    </group>
  );
};

export const Scenes: React.FC<{t: number; shot: ShotId; set: SetId}> = ({t, shot, set}) => (
  <group position={ORIGIN[set]}>
    {set === 'funeral' && <Funeral t={t} shot={shot} />}
    {set === 'house' && <House t={t} shot={shot} />}
    {set === 'room' && <Room t={t} shot={shot} />}
  </group>
);
