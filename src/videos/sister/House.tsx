import React from 'react';
import * as THREE from 'three';
import {Character} from '../../three/Character';
import {Box, Door, Spot, WallWithDoors, glow, std, woodTrim} from '../../three/Common';
import {FaceKind, canvasTexture, clockTexture, phoneScreenUB} from '../../three/textures';
import {clamp, easeInOut, hash, lerp} from '../../lib/timeline';
import {LIV, ORIGIN, SIS, SetId, ShotId, cue, shotAt, shots, sisDoorOpen, whoDoorOpen} from './cues';

type V3 = [number, number, number];
const SIS_SCALE = 0.72;

/** Floor, ceiling and the walls that have no doors. Walls listed in `skip` are drawn by the set itself. */
const Shell: React.FC<{w: number; d: number; h: number; wall: THREE.Material; floor: THREE.Material; skip?: ('front' | 'back' | 'left' | 'right')[]; ceiling?: boolean}> = ({
  w,
  d,
  h,
  wall,
  floor,
  skip = [],
  ceiling = true,
}) => (
  <group>
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={floor}>
      <planeGeometry args={[w, d]} />
    </mesh>
    {ceiling && (
      <mesh position={[0, h, 0]} rotation={[Math.PI / 2, 0, 0]} material={std('#17181d', 1)}>
        <planeGeometry args={[w, d]} />
      </mesh>
    )}
    {!skip.includes('back') && (
      <mesh position={[0, h / 2, -d / 2]} receiveShadow material={wall}>
        <planeGeometry args={[w, h]} />
      </mesh>
    )}
    {!skip.includes('front') && (
      <mesh position={[0, h / 2, d / 2]} rotation={[0, Math.PI, 0]} receiveShadow material={wall}>
        <planeGeometry args={[w, h]} />
      </mesh>
    )}
    {!skip.includes('left') && (
      <mesh position={[-w / 2, h / 2, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow material={wall}>
        <planeGeometry args={[d, h]} />
      </mesh>
    )}
    {!skip.includes('right') && (
      <mesh position={[w / 2, h / 2, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow material={wall}>
        <planeGeometry args={[d, h]} />
      </mesh>
    )}
  </group>
);

/** A window: cold glass between dark curtains, facing local +z. */
const Window: React.FC<{position: V3; rotationY: number; glass?: string}> = ({position, rotationY, glass = '#4d64a0'}) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    <mesh position={[0, 0, -0.01]} material={glow(glass, 0.6)}>
      <planeGeometry args={[0.8, 1.05]} />
    </mesh>
    <Box size={[0.03, 1.05, 0.03]} material={std('#15161a', 0.8)} />
    <Box size={[0.8, 0.03, 0.03]} position={[0, 0.08, 0]} material={std('#15161a', 0.8)} />
    <Box size={[0.36, 1.9, 0.06]} position={[-0.56, -0.12, 0.06]} material={std('#1d2231', 1)} />
    <Box size={[0.36, 1.9, 0.06]} position={[0.56, -0.12, 0.06]} material={std('#1d2231', 1)} />
  </group>
);

/** A phone held or lying with its screen facing local +y. */
const Phone: React.FC<{screen: string; glowAmt?: number; flash?: boolean}> = ({screen, glowAmt = 0.18, flash = false}) => (
  <group>
    <Box size={[0.074, 0.009, 0.152]} material={std('#0c0c0e', 0.35, 0.3)} />
    <mesh position={[0, 0.0048, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[0.068, 0.144]} />
      <meshStandardMaterial map={phoneScreenUB(screen)} emissiveMap={phoneScreenUB(screen)} emissive={new THREE.Color('#ffffff')} emissiveIntensity={screen === 'off' ? 0 : glowAmt} roughness={0.7} />
    </mesh>
    {/* the flashlight on the back */}
    {flash && (
      <mesh position={[0.022, -0.0052, -0.058]} rotation={[Math.PI / 2, 0, 0]} material={glow('#ffffff', 6)}>
        <circleGeometry args={[0.006, 16]} />
      </mesh>
    )}
  </group>
);

const twitch = (t: number, rate = 0.86) => {
  const k = Math.floor(t * 12); // 5-frame holds
  return hash(k * 1.7) > rate ? (hash(k) - 0.5) * 0.12 : 0;
};

// ================================================================== his bedroom
const BroRoom: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const wall = std('#363b47', 0.95);
  const ringing = t < shots.find((s) => s.id === 'answer')!.start;
  const buzz = ringing && Math.floor(t * 6) % 3 !== 2 ? Math.sin(t * 160) * 0.003 : 0;
  let face: FaceKind = 'stare';
  if (shot === 'laugh') face = 'smirk';
  if (shot === 'cold') face = t > cue.ring + 13 ? 'fear' : 'stare';
  return (
    <group>
      <hemisphereLight args={['#33405c', '#0b0a08', 0.5]} />
      <Spot position={[1.6, 1.9, -0.4]} target={[-0.8, 0.8, -1.2]} angle={0.8} penumbra={0.9} intensity={9} color="#8ea6dc" distance={7} decay={1.3} shadow />
      <pointLight position={[-0.08, 0.62, -1.38]} intensity={0.22} distance={1.1} decay={2} color="#ff3020" />
      <Shell w={3.4} d={3.6} h={2.5} wall={wall} floor={std('#2a2019', 0.7)} />
      <Window position={[1.68, 1.45, -0.4]} rotationY={-Math.PI / 2} />
      {/* door, shut */}
      <group position={[0.9, 0, 1.8]} rotation={[0, Math.PI, 0]}>
        <Door x={0} width={0.85} height={2.05} paint="#6f6459" />
      </group>
      {/* bed */}
      <Box size={[1.15, 0.32, 2.05]} position={[-0.9, 0.16, -0.78]} material={woodTrim()} />
      <Box size={[1.08, 0.2, 1.98]} position={[-0.9, 0.42, -0.8]} material={std('#cfc9bc', 0.95)} />
      <Box size={[1.2, 1.0, 0.07]} position={[-0.9, 0.5, -1.78]} material={std('#2a1d16', 0.7)} />
      <mesh position={[-0.9, 0.6, -1.58]} scale={[0.36, 0.08, 0.16]} material={std('#e4ded2', 0.95)}>
        <sphereGeometry args={[1, 32, 16]} />
      </mesh>
      {/* blanket over his legs */}
      <Box size={[1.12, 0.09, 1.3]} position={[-0.9, 0.55, -0.45]} material={std('#2e3b52', 1)} />
      <mesh position={[-0.9, 0.58, -0.75]} scale={[0.34, 0.1, 0.42]} material={std('#2e3b52', 1)}>
        <sphereGeometry args={[1, 32, 16]} />
      </mesh>
      {/* nightstand, clock, phone */}
      <Box size={[0.42, 0.5, 0.38]} position={[0.0, 0.25, -1.55]} material={woodTrim()} />
      <Box size={[0.2, 0.09, 0.08]} position={[-0.08, 0.545, -1.54]} material={std('#0b0b0c', 0.5)} />
      <mesh position={[-0.08, 0.547, -1.4985]}>
        <planeGeometry args={[0.18, 0.078]} />
        <meshStandardMaterial map={clockTexture('3:17')} emissiveMap={clockTexture('3:17')} emissive={new THREE.Color('#ffffff')} emissiveIntensity={0.8} />
      </mesh>
      {ringing && (
        <group position={[0.12 + buzz, 0.51, -1.45]} rotation={[0, 0.2, 0]}>
          <Phone screen="call" glowAmt={0.3} />
        </group>
      )}
      {/* him, sitting up in bed */}
      <group position={[-0.9, 0.05, -1.3]}>
        <Character outfit="brother" face={face} faceHi sit armL={ringing ? 0 : -0.15} armR={ringing ? 0 : -1.25} headPitch={ringing ? 0.1 : 0.16} breathe={t * 0.5} />
        {!ringing && (
          <>
            <group position={[0.24, 0.96, 0.44]} rotation={[-1.2, Math.PI, 0]}>
              <Phone screen="call" glowAmt={0.25} />
            </group>
            <pointLight position={[0.18, 1.08, 0.3]} intensity={0.12} distance={0.9} decay={2} color="#cddcff" />
          </>
        )}
      </group>
    </group>
  );
};

// ================================================================== upstairs hallway
const Hall: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const wall = std('#383b44', 0.95);
  const s = shotAt(t);
  const k = t - s.start;
  return (
    <group>
      <hemisphereLight args={['#2c3550', '#0a0908', 0.35]} />
      {/* moonlight from the small window at the far end, and a night light near the floor */}
      <Spot position={[0, 2.1, -3.9]} target={[0, 0, 0.5]} angle={0.55} penumbra={1} intensity={6} color="#8095c8" distance={9} decay={1.2} shadow />
      {shot === 'run' && <Spot position={[0.3, 2.3, 3.6]} target={[0, 1.2, 0]} angle={0.45} penumbra={1} intensity={2.2} color="#9aa6c8" distance={7} decay={1.3} />}
      {(shot === 'who' || shot === 'black') && <Spot position={[0.6, 2.4, 0.6]} target={[-0.7, 1.0, -2.5]} angle={0.35} penumbra={1} intensity={9} color="#8d9cc8" distance={6} decay={1.3} />}
      <pointLight position={[0.62, 0.25, 1.0]} intensity={0.9} distance={2.6} decay={1.8} color="#ffb070" />
      <mesh position={[0.69, 0.25, 1.0]} rotation={[0, -Math.PI / 2, 0]} material={glow('#ffc890', 2)}>
        <circleGeometry args={[0.035, 20]} />
      </mesh>
      <Shell w={1.4} d={8} h={2.5} wall={wall} floor={std('#2b2119', 0.6)} skip={['left', 'right', 'front']} />
      {/* left wall with his door (at z -2.5) and the bathroom (z 1.5); right wall with her door (z -0.5) */}
      <group position={[-0.7, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <WallWithDoors length={8} height={2.5} doors={[{x: 2.5, width: 0.85, height: 2.05}, {x: -1.5, width: 0.8, height: 2.05}]} material={wall} base={std('#17181c', 0.6)} />
        <Door x={2.5} width={0.85} height={2.05} paint="#6f6459" open={shot === 'who' || shot === 'black' ? whoDoorOpen(t) : 0} />
        <Door x={-1.5} width={0.8} height={2.05} paint="#6f6459" />
      </group>
      <group position={[0.7, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        <WallWithDoors length={8} height={2.5} doors={[{x: 0.5, width: 0.85, height: 2.05}]} material={wall} base={std('#17181c', 0.6)} />
        <Door x={0.5} width={0.85} height={2.05} paint="#6f6459" open={0.9} />
      </group>
      {/* the far end: the top of the stairs, dark */}
      <group position={[0, 0, 4]} rotation={[0, Math.PI, 0]}>
        <WallWithDoors length={1.4} height={2.5} doors={[{x: 0, width: 1.0, height: 2.2}]} material={wall} />
        <mesh position={[0, 1.1, -1.0]} material={std('#030304', 1, 0, {side: THREE.BackSide})}>
          <boxGeometry args={[1.3, 2.4, 2.0]} />
        </mesh>
      </group>
      <Window position={[0, 1.55, -3.98]} rotationY={0} glass="#3e5288" />
      {/* runner rug */}
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={std('#3b2a2a', 1)}>
        <planeGeometry args={[0.7, 6.5]} />
      </mesh>

      {/* him running to her room, toward us */}
      {shot === 'run' && (
        <group position={[0, 0, lerp(-2.6, 1.4, clamp(k / 2.6))]}>
          <Character outfit="brother" face="fear" faceHi walk={k * 13} stride={0.75} hunch={0.18} headPitch={-0.12} />
        </group>
      )}
      {/* small footsteps running away to the stairs */}
      {shot === 'steps' && k > 0.5 && k < 2.4 && (
        <group position={[0.1, 0, lerp(-0.4, 3.9, clamp((k - 0.5) / 1.8))]} rotation={[0, 0, 0]} scale={SIS_SCALE}>
          <Character outfit="sis" face="sisSmile" faceHi walk={k * 16} stride={0.8} hunch={0.15} />
        </group>
      )}
      {/* him chasing, away from us */}
      {shot === 'chase' && (
        <group position={[0, 0, lerp(-0.4, 3.6, clamp(k / 2.2))]}>
          <Character outfit="brother" face="fear" faceHi walk={k * 13} stride={0.75} hunch={0.2} />
        </group>
      )}
      {/* behind his own door: nothing but black (the Door's dark interior) */}
    </group>
  );
};

// ================================================================== her bedroom
const SisRoom: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const wall = std('#463d4b', 0.95);
  const flashOn = t > cue.flashOn && t < cue.flashOut;
  const dark = t >= cue.flashOut;
  const onFloor = ['flash', 'under', 'whisper', 'voice', 'underPush', 'sounded', 'still', 'smile', 'shouldnt', 'out'].includes(shot);
  // the light points under the bed, then up at her once he turns round
  const atHer = ['still', 'smile', 'shouldnt', 'out'].includes(shot);
  const lightPos: V3 = [0.33, 0.14, 0.3];

  // her face
  let face: FaceKind = 'sisScared';
  if (shot === 'please') face = 'sisWhisper';
  if (['still'].includes(shot)) face = 'sisWhisper';
  if (shot === 'smile') face = t > cue.smiling - 0.05 ? 'sisSmile' : 'sisWhisper';
  if (['shouldnt', 'out'].includes(shot)) face = 'sisSmile';
  const shaking = ['door', 'where', 'point', 'please'].includes(shot) ? Math.sin(t * 38) * 0.004 : 0;
  const tilt = shot === 'shouldnt' ? 0.08 + 0.3 * easeInOut(clamp((t - shots.find((s) => s.id === 'shouldnt')!.start) / 2.5)) : shot === 'smile' || shot === 'out' ? 0.08 : 0;
  const pointing = shot === 'point' ? easeInOut(clamp((t - shots.find((s) => s.id === 'point')!.start - 0.2) / 1.4)) : 0;
  const eyes = shot === 'voice' ? easeInOut(clamp((t - cue.dontListen + 0.1) / 0.6)) : shot === 'underPush' ? 1 : 0;
  const turnK = shot === 'still' ? easeInOut(clamp((t - shots.find((s) => s.id === 'still')!.start - 0.3) / 1.6)) : atHer ? 1 : 0;
  const under: V3 = [0.4, 0.08, -1.7];
  const herFace: V3 = [0.35, 1.1, -0.9];
  const lightTarget: V3 = [lerp(under[0], herFace[0], turnK), lerp(under[1], herFace[1], turnK), lerp(under[2], herFace[2], turnK)];

  return (
    <group>
      <hemisphereLight args={['#2f3550', '#0b0908', dark ? 0.15 : 0.3]} />
      {/* moonlight through the window on the left */}
      <Spot position={[-1.5, 1.9, -0.4]} target={[0.4, 0.6, -0.9]} angle={0.8} penumbra={0.9} intensity={dark ? 2.5 : 7} color="#8ea6dc" distance={7} decay={1.3} shadow />
      {/* her star night light */}
      {!dark && <pointLight position={[-0.55, 0.62, -1.5]} intensity={0.7} distance={2.4} decay={1.8} color="#ffb070" />}
      <mesh position={[-0.55, 0.58, -1.55]} material={dark ? std('#3a3020', 0.8) : glow('#ffc070', 1.6)}>
        <octahedronGeometry args={[0.05, 0]} />
      </mesh>
      {!dark && <Spot position={[1.1, 2.3, 0.9]} target={SIS.head} angle={0.35} penumbra={1} intensity={atHer ? 0.5 : 1.6} color="#a9b6dc" distance={5} decay={1.4} />}
      {['door', 'where'].includes(shot) && <Spot position={[0.3, 2.2, -0.2]} target={SIS.broDoor} angle={0.3} penumbra={1} intensity={2.2} color="#a9b6dc" distance={4} decay={1.4} />}
      {/* the hallway light behind him when he opens the door */}
      {['door', 'where'].includes(shot) && <Spot position={[-0.9, 2.1, 2.6]} target={[-0.6, 0, 0.4]} angle={0.5} penumbra={0.8} intensity={5} color="#9aa6c4" distance={6} decay={1.4} />}
      {/* his phone's flashlight */}
      {flashOn && (
        <>
          <Spot position={lightPos} target={lightTarget} angle={atHer ? 0.3 : 0.38} penumbra={0.8} intensity={atHer ? 2.6 : 2.2} color="#eef3ff" distance={4} decay={1.8} shadow />
          <pointLight position={[0.36, 0.2, 0.02]} intensity={0.1} distance={0.8} decay={2} color="#eef3ff" />
        </>
      )}

      <Shell w={3.2} d={3.6} h={2.5} wall={wall} floor={std('#2c241e', 0.75)} skip={['front']} />
      {/* front wall with the door (local x = -world x) */}
      <group position={[0, 0, 1.8]} rotation={[0, Math.PI, 0]}>
        <WallWithDoors length={3.2} height={2.5} doors={[{x: 0.9, width: 0.85, height: 2.05}]} material={wall} base={std('#17181c', 0.6)} />
        <Door x={0.9} width={0.85} height={2.05} paint="#d9d2c6" open={sisDoorOpen(t, shot)} />
      </group>
      <Window position={[-1.58, 1.45, -0.4]} rotationY={Math.PI / 2} />
      {/* rug, toys */}
      <mesh position={[0.1, 0.004, 0.6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={std('#5a3d52', 1)}>
        <circleGeometry args={[0.75, 40]} />
      </mesh>
      <mesh position={[-1.2, 0.14, 1.2]} material={std('#b37a52', 0.9)} castShadow>
        <sphereGeometry args={[0.14, 24, 16]} />
      </mesh>
      <mesh position={[-1.2, 0.3, 1.2]} material={std('#b37a52', 0.9)} castShadow>
        <sphereGeometry args={[0.09, 24, 16]} />
      </mesh>
      {/* bed on legs: dark open space underneath */}
      {[-0.12, 0.82].map((x) => [-1.75, -0.05].map((z) => <Box key={`${x}${z}`} size={[0.05, 0.3, 0.05]} position={[x, 0.15, z]} material={woodTrim()} />))}
      <Box size={[1.0, 0.08, 1.75]} position={[0.35, 0.34, -0.9]} material={woodTrim()} />
      <Box size={[0.96, 0.17, 1.7]} position={[0.35, 0.465, -0.9]} material={std('#e9e1d6', 0.95)} />
      <Box size={[1.0, 0.07, 1.2]} position={[0.35, 0.56, -0.62]} material={std('#c77ea0', 1)} />
      <Box size={[1.04, 0.62, 0.06]} position={[0.35, 0.64, -1.78]} material={std('#f0e9df', 0.7)} />
      {/* storage boxes and a dropped doll far back under the bed, mostly in the dark */}
      <Box size={[0.32, 0.2, 0.28]} position={[0.05, 0.1, -1.45]} rotation={[0, 0.2, 0]} material={std('#5b4a38', 0.95)} />
      <Box size={[0.26, 0.16, 0.3]} position={[0.7, 0.08, -1.4]} rotation={[0, -0.3, 0]} material={std('#4a3d30', 0.95)} />
      <mesh position={[0.62, 0.05, -0.95]} rotation={[0, 0, 1.4]} material={std('#d9c7b5', 0.8)}>
        <capsuleGeometry args={[0.035, 0.08, 6, 12]} />
      </mesh>
      <mesh position={[0.35, 0.6, -1.55]} scale={[0.32, 0.07, 0.14]} material={std('#f4efe6', 0.95)}>
        <sphereGeometry args={[1, 32, 16]} />
      </mesh>
      {/* the floor under the bed is darker */}
      <mesh position={[0.35, 0.003, -0.9]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={std('#18130f', 1)}>
        <planeGeometry args={[0.95, 1.7]} />
      </mesh>
      {/* nightstand */}
      <Box size={[0.36, 0.5, 0.34]} position={[-0.55, 0.25, -1.55]} material={std('#e3dbcf', 0.8)} />

      {/* what is under the bed: two small pale eyes, far back in the dark */}
      {eyes > 0 &&
        [-1, 1].map((s) => (
          <mesh key={s} position={[SIS.eyes[0] + s * 0.035, SIS.eyes[1], SIS.eyes[2]]} scale={[1, eyes, 1]} material={glow('#d9dccf', 1.4)}>
            <sphereGeometry args={[0.0085, 16, 12]} />
          </mesh>
        ))}

      {/* her, sitting on the bed */}
      <group position={[0.35 + shaking, 0.55 - 0.5 * SIS_SCALE, -0.9]} scale={SIS_SCALE}>
        <Character
          outfit="sis"
          face={face}
          faceHi
          sit
          armL={shot === 'please' ? -1.3 : -0.35}
          armR={shot === 'please' ? -1.3 : lerp(-0.35, -0.75, pointing)}
          armROut={0.55 * pointing}
          headPitch={shot === 'please' ? 0.05 : atHer ? 0.32 : 0.12}
          headRoll={tilt + (face === 'sisSmile' ? twitch(t) : 0)}
          headYaw={pointing * 0.35}
          breathe={t * 0.6}
        />
        {shot === 'please' && (
          <group position={[0.1, 0.86, 0.36]} rotation={[-1.25, Math.PI, 0]}>
            <Phone screen="call" glowAmt={0.25} />
          </group>
        )}
      </group>
      {shot === 'please' && <pointLight position={[0.42, 1.0, -0.5]} intensity={0.1} distance={0.8} decay={2} color="#cddcff" />}

      {/* him: standing in the doorway, then lying on the floor at the foot of the bed */}
      {['door', 'where'].includes(shot) && (
        <group position={[-0.9, 0, 1.45]} rotation={[0, Math.PI, 0]}>
          <Character outfit="brother" face="stare" faceHi armL={-0.1} armR={-0.1} breathe={t * 0.7} />
        </group>
      )}
      {onFloor && (
        <group>
          <group position={[SIS.broFloor[0], SIS.broFloor[1] - 1.48, SIS.broFloor[2]]} rotation={[0, Math.PI, 0]}>
            <Character
              outfit="brother"
              face={shot === 'flash' || shot === 'under' ? 'stare' : 'fear'}
              faceHi
              headOnly
              headPitch={-0.25 * turnK}
              headYaw={0.9 * turnK}
            />
          </group>
          {/* his body lying behind his head */}
          <mesh position={[SIS.broFloor[0], 0.15, SIS.broFloor[2] + 0.55]} rotation={[Math.PI / 2, 0, 0]} scale={[1.05, 1, 0.8]} material={std('#3e5068', 0.92)} castShadow>
            <capsuleGeometry args={[0.19, 0.5, 8, 20]} />
          </mesh>
          <group position={[0.3, 0.11, 0.3]} rotation={[0.25, 0, 0]}>
            <Phone screen={flashOn ? 'flash' : 'off'} glowAmt={0.12} flash={flashOn} />
          </group>
        </group>
      )}
    </group>
  );
};

// ================================================================== living room
const frostTexture = () =>
  canvasTexture('frosted-door', 256, 512, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h * 0.3, 10, w / 2, h * 0.4, h * 0.6);
    g.addColorStop(0, '#f3d7a6');
    g.addColorStop(1, '#6f5c44');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // a soft dark shape standing right behind the glass
    ctx.filter = 'blur(14px)';
    ctx.fillStyle = 'rgba(25,18,14,0.92)';
    ctx.beginPath();
    ctx.ellipse(w * 0.52, h * 0.3, 46, 58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w * 0.52, h * 0.78, 92, 200, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.filter = 'none';
  });

const Living: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const wall = std('#3d3a36', 0.95);
  const lights = t > cue.lightsOn ? 1 : 0;
  // the steps: 14 risers from the front of the room up to the landing at the back
  const steps = Array.from({length: 14}, (_, i) => i);
  let sisFace: FaceKind = 'sisCry';
  if (shot === 'scream') sisFace = 'sisScream';
  if (shot === 'mom') sisFace = 'sisWhisper';
  let broFace: FaceKind = 'fear';
  if (shot === 'understand') broFace = 'stare';
  const vib = shot === 'vibrate' && t > cue.vibrate && Math.floor((t - cue.vibrate) * 6) % 3 !== 2 ? Math.sin(t * 170) * 0.0025 : 0;
  return (
    <group>
      <hemisphereLight args={['#3a3e4a', '#0c0a08', lights ? 0.55 : 0.9]} />
      {/* ceiling light (switched on as he comes in) */}
      {lights > 0 && (
        <>
          <pointLight position={[0.5, 2.55, -0.2]} intensity={8} distance={8} decay={1.4} color="#ffc98f" castShadow />
          {['understand', 'only', 'vibrate'].includes(shot) && <Spot position={[0.4, 1.7, -0.4]} target={LIV.broHead} angle={0.4} penumbra={1} intensity={2.2} color="#ffd7ae" distance={4} decay={1.4} />}
          {['living', 'crying', 'scream', 'grab', 'mom'].includes(shot) && <Spot position={[1.9, 1.3, -1.1]} target={LIV.sisHead} angle={0.4} penumbra={1} intensity={1.8} color="#ffd2a6" distance={4} decay={1.4} />}
          <Spot position={[0.5, 2.7, 0.4]} target={[0.4, 0, -0.6]} angle={0.9} penumbra={1} intensity={4} color="#ffd2a0" distance={6} decay={1.4} />
        </>
      )}
      <mesh position={[0.5, 2.78, 0.4]} rotation={[Math.PI / 2, 0, 0]} material={lights ? glow('#ffe2bb', 2.2) : std('#9a948a', 0.9)}>
        <circleGeometry args={[0.24, 32]} />
      </mesh>
      {/* porch light outside the front door, glowing through the frosted glass */}
      <pointLight position={[1.4, 1.6, 2.2]} intensity={1.0} distance={2.4} decay={1.8} color="#ffc88a" />
      {/* a faint cold light up on the landing, so the shape up there is just barely there */}
      <Spot position={[-1.2, 2.4, 0.6]} target={[-2.1, 3.9, -1.95]} angle={0.3} penumbra={1} intensity={['me', 'someone'].includes(shot) ? 0.9 : 0.4} color="#8d9bc2" distance={5} decay={1.3} />

      {/* floor; the room is 5.2 x 5.2, ceiling 2.8, and opens up over the stairs (x < -1.6) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={std('#3a2b20', 0.6)}>
        <planeGeometry args={[5.2, 5.2]} />
      </mesh>
      <mesh position={[1.0, 2.8, 0]} rotation={[Math.PI / 2, 0, 0]} material={std('#1d1c1f', 1)}>
        <planeGeometry args={[3.2, 5.2]} />
      </mesh>
      <mesh position={[-2.1, 5.4, 0]} rotation={[Math.PI / 2, 0, 0]} material={std('#101014', 1)}>
        <planeGeometry args={[1.0, 5.2]} />
      </mesh>
      {/* fascia where the ceiling stops over the stairs */}
      <mesh position={[-1.6, 4.1, 0]} rotation={[0, -Math.PI / 2, 0]} material={wall}>
        <planeGeometry args={[5.2, 2.6]} />
      </mesh>
      {/* walls */}
      <mesh position={[-2.6, 2.7, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow material={wall}>
        <planeGeometry args={[5.2, 5.4]} />
      </mesh>
      <mesh position={[2.6, 1.4, 0]} rotation={[0, -Math.PI / 2, 0]} receiveShadow material={wall}>
        <planeGeometry args={[5.2, 2.8]} />
      </mesh>
      <mesh position={[0.5, 1.4, -2.6]} receiveShadow material={wall}>
        <planeGeometry args={[4.2, 2.8]} />
      </mesh>
      <mesh position={[-2.1, 2.7, -2.6]} receiveShadow material={wall}>
        <planeGeometry args={[1.0, 5.4]} />
      </mesh>
      <group position={[0, 0, 2.6]} rotation={[0, Math.PI, 0]}>
        <WallWithDoors length={5.2} height={2.8} doors={[{x: -1.4, width: 0.95, height: 2.1}]} material={wall} base={std('#17181c', 0.6)} />
        <Door x={-1.4} width={0.95} height={2.1} paint="#5b4a3c" />
        {/* frosted glass in the front door, with someone standing behind it */}
        <mesh position={[-1.4, 1.42, 0.04]}>
          <planeGeometry args={[0.5, 0.95]} />
          <meshStandardMaterial map={frostTexture()} emissiveMap={frostTexture()} emissive={new THREE.Color('#ffffff')} emissiveIntensity={0.9} roughness={0.4} />
        </mesh>
      </group>
      {/* the upper wall above the front of the stairs */}
      <mesh position={[-2.1, 4.1, 2.6]} rotation={[0, Math.PI, 0]} material={wall}>
        <planeGeometry args={[1.0, 2.6]} />
      </mesh>

      {/* stairs, landing and the dark upstairs doorway */}
      {steps.map((i) => (
        <Box key={i} size={[1.0, 0.2 * (i + 1), 0.215]} position={[-2.1, 0.1 * (i + 1), 1.5 - i * 0.215]} material={woodTrim()} />
      ))}
      <Box size={[1.0, 0.1, 1.2]} position={[-2.1, 2.75, -2.0]} material={woodTrim()} />
      <Box size={[1.0, 2.75, 1.2]} position={[-2.1, 1.375, -2.0]} material={std('#2b2620', 0.9)} />
      <mesh position={[-2.1, 3.85, -2.58]} material={std('#020203', 1)}>
        <planeGeometry args={[0.8, 2.0]} />
      </mesh>
      {/* banister */}
      <mesh position={[-1.62, 2.0, 0.0]} rotation={[-Math.atan2(2.8, 3.0), 0, 0]} material={woodTrim()}>
        <boxGeometry args={[0.05, 0.05, 4.1]} />
      </mesh>
      {steps.filter((i) => i % 2 === 0).map((i) => (
        <Box key={`p${i}`} size={[0.025, 0.85, 0.025]} position={[-1.62, 0.2 * (i + 1) + 0.42, 1.5 - i * 0.215]} material={woodTrim()} />
      ))}

      {/* sofa, its back to the stairs side of the room */}
      <group position={[0.6, 0, -0.2]}>
        <Box size={[2.0, 0.42, 0.85]} position={[0, 0.21, 0]} material={std('#4c4f5c', 0.95)} />
        <Box size={[2.0, 0.5, 0.2]} position={[0, 0.65, -0.33]} material={std('#454856', 0.95)} />
        <Box size={[0.2, 0.62, 0.85]} position={[-1.0, 0.31, 0]} material={std('#454856', 0.95)} />
        <Box size={[0.2, 0.62, 0.85]} position={[1.0, 0.31, 0]} material={std('#454856', 0.95)} />
      </group>
      {/* side table and lamp, rug */}
      <Box size={[0.4, 0.55, 0.4]} position={[2.0, 0.275, -1.0]} material={woodTrim()} />
      <mesh position={[0.6, 0.004, 0.6]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={std('#4a3530', 1)}>
        <planeGeometry args={[2.4, 1.6]} />
      </mesh>

      {/* the real little sister, crouched behind the sofa (facing +x) */}
      {['living', 'crying', 'scream', 'grab', 'mom'].includes(shot) && (
        <group position={[0.6, -0.5 * SIS_SCALE + 0.02, -1.08]} rotation={[0, Math.PI / 2, 0]} scale={SIS_SCALE}>
          <Character
            outfit="sis"
            face={sisFace}
            faceHi
            sit
            armL={-0.9}
            armR={shot === 'grab' ? -1.35 : -0.9}
            hunch={shot === 'scream' ? -0.05 : 0.2}
            headPitch={shot === 'scream' || shot === 'crying' ? -0.25 : shot === 'mom' ? -0.15 : 0.15}
            headYaw={shot === 'crying' || shot === 'scream' || shot === 'mom' ? 0.0 : 0}
            breathe={t * 1.4}
          />
        </group>
      )}
      {/* he crouches by her behind the sofa; she grabs his arm */}
      {shot === 'grab' && (
        <group position={[1.2, -0.12, -1.08]} rotation={[0, -Math.PI / 2, 0]}>
          <Character outfit="brother" face="stare" faceHi sit hunch={0.25} armL={-0.35} armR={-0.75} headPitch={0.35} breathe={t * 1.2} />
        </group>
      )}
      {/* him, standing in front of the sofa (facing -z, toward it and the stairs) */}
      {['understand', 'only', 'lookup', 'vibrate'].includes(shot) && (
        <group position={LIV.bro} rotation={[0, Math.PI, 0]}>
          <Character
            outfit="brother"
            face={broFace}
            faceHi
            armL={0}
            armR={shot === 'vibrate' ? -1.0 : 0}
            headPitch={shot === 'lookup' ? -0.45 : shot === 'vibrate' ? 0.5 : 0}
            headYaw={shot === 'lookup' ? 0.5 : 0}
            breathe={t * 1.2}
          />
        </group>
      )}
      {/* his phone, buzzing in his hand */}
      {shot === 'vibrate' && (
        <group position={[0.28 + vib, 1.0, 0.75]} rotation={[0.9, 0.3, 0]}>
          <Phone screen={t > cue.vibrate ? 'mom' : 'off'} glowAmt={0.3} />
        </group>
      )}
      {/* the one at the top of the stairs: him, with black eyes and a grin */}
      {['lookup', 'someone', 'me'].includes(shot) && (
        <group position={LIV.double} rotation={[0, 0, 0]}>
          <Character outfit="brother" face="doubleWide" faceHi headPitch={0.25} headRoll={0.08 + twitch(t, 0.9)} breathe={t * 0.3} />
        </group>
      )}
    </group>
  );
};

export const House: React.FC<{t: number; shot: ShotId; set: SetId}> = ({t, shot, set}) => (
  <group>
    <color attach="background" args={['#020203']} />
    <fogExp2 attach="fog" args={['#04050a', 0.05]} />
    <group position={ORIGIN[set]}>
      {set === 'bro' && <BroRoom t={t} shot={shot} />}
      {set === 'hall' && <Hall t={t} shot={shot} />}
      {set === 'sis' && <SisRoom t={t} shot={shot} />}
      {set === 'liv' && <Living t={t} shot={shot} />}
    </group>
  </group>
);

