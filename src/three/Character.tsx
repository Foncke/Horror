import React, {useMemo} from 'react';
import * as THREE from 'three';
import {FaceKind, canvasTexture, faceTexture, faceTextureHi} from './textures';

/** Toy-like vinyl figure: big sphere head, soft capsule body. Feet at the group origin, ~1.6 m tall. */
export type Outfit = 'you' | 'clerk' | 'bellhop' | 'guest' | 'guest2' | 'guest3' | 'pajamas' | 'double' | 'hiker' | 'mimic' | 'sleeper' | 'brother' | 'sis' | 'suit' | 'mourner' | 'mourner2' | 'cop' | 'grandma' | 'grandmaGhost' | 'tenant' | 'officer' | 'officer2' | 'attendant' | 'nightman' | 'drowned' | 'jack' | 'mike' | 'mom' | 'pale' | 'reader' | 'lady' | 'renter' | 'lodger' | 'landlord' | 'pjs' | 'traveler' | 'nightclerk' | 'bellboy' | 'robe' | 'robe2' | 'daniel';

export type Pose = {
  headPitch?: number; // + looks down
  headYaw?: number;
  headRoll?: number;
  armL?: number; // shoulder pitch, - raises forward
  armR?: number;
  armROut?: number;
  armLOut?: number; // left arm swung in (-) or out (+); 0 = as before
  armLength?: number; // 1 = normal; the mimic's arms hang past its knees
  walk?: number; // walk cycle phase in radians (0 = standing)
  stride?: number;
  sit?: boolean;
  breathe?: number; // time in seconds for idle breathing
  hunch?: number;
  neckRoll?: number; // head bends sideways at the neck (+ toward the figure's left shoulder)
};

const geo = {
  head: new THREE.SphereGeometry(0.21, 64, 48),
  face: new THREE.SphereGeometry(0.2112, 64, 32, Math.PI / 2 - 1.25, 2.5, 0.2 * Math.PI, 0.62 * Math.PI),
  torso: new THREE.CapsuleGeometry(0.2, 0.36, 12, 32),
  limb: new THREE.CapsuleGeometry(0.058, 0.4, 8, 16),
  leg: new THREE.CapsuleGeometry(0.075, 0.42, 8, 16),
  hand: new THREE.SphereGeometry(0.068, 24, 16),
  hatTop: new THREE.CylinderGeometry(0.15, 0.16, 0.12, 40),
  hatBand: new THREE.CylinderGeometry(0.162, 0.162, 0.035, 40),
  capCrown: new THREE.SphereGeometry(0.224, 48, 24, 0, Math.PI * 2, 0, Math.PI * 0.53),
  capBrim: new THREE.CylinderGeometry(0.2, 0.2, 0.02, 40, 1, false, -0.9, 1.8),
  button: new THREE.SphereGeometry(0.018, 12, 8),
  eye: new THREE.SphereGeometry(1, 24, 16),
  hairBack: new THREE.CapsuleGeometry(0.2, 0.24, 12, 32),
  hairLock: new THREE.CapsuleGeometry(0.052, 0.28, 8, 16),
  bow: new THREE.SphereGeometry(1, 20, 12),
};
const voidMat = new THREE.MeshBasicMaterial({color: '#000000'});

const mats = new Map<string, THREE.Material>();
const mat = (key: string, make: () => THREE.Material) => {
  if (!mats.has(key)) mats.set(key, make());
  return mats.get(key)!;
};
const vinyl = (color: string, rough = 0.38) =>
  mat(`vinyl-${color}-${rough}`, () => new THREE.MeshPhysicalMaterial({color, roughness: rough, clearcoat: 0.6, clearcoatRoughness: 0.35}));
const cloth = (color: string) => mat(`cloth-${color}`, () => new THREE.MeshStandardMaterial({color, roughness: 0.92}));
/** Hair: cloth, except the drowned woman's, which is soaked (glossy). */
const hairMat = (outfit: Outfit) =>
  outfit === 'drowned' ? mat('wet-hair', () => new THREE.MeshStandardMaterial({color: HAIR[outfit]!, roughness: 0.62})) : cloth(HAIR[outfit]!);
/** A name tag: black letters on a white plastic badge. */
const tagTex = (name: string, faded: boolean) =>
  canvasTexture(`tag-${name}-${faded}`, 256, 96, (ctx, w, h) => {
    ctx.fillStyle = faded ? '#c8c0ae' : '#f4f1ea';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b0201a';
    ctx.fillRect(0, 0, w, 18);
    ctx.fillStyle = faded ? '#3a3630' : '#111';
    ctx.font = '800 52px Inter';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, w / 2, 58);
  });
/** The narrator's red flannel shirt: a woven check. */
const flannel = () =>
  mat('flannel', () => {
    const tex = canvasTexture(
      'flannel',
      128,
      128,
      (ctx, w, h) => {
        ctx.fillStyle = '#7a2a26';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(20,12,12,0.55)';
        ctx.fillRect(0, 40, w, 22);
        ctx.fillRect(40, 0, 22, h);
        ctx.fillStyle = 'rgba(20,12,12,0.35)';
        ctx.fillRect(0, 100, w, 6);
        ctx.fillRect(100, 0, 6, h);
        ctx.fillStyle = 'rgba(230,200,190,0.18)';
        ctx.fillRect(0, 84, w, 3);
        ctx.fillRect(84, 0, 3, h);
      },
      {repeat: [3, 3]},
    );
    return new THREE.MeshStandardMaterial({map: tex, roughness: 0.95});
  });
const bodyMat = (outfit: Outfit, color: string) => (outfit === 'renter' ? flannel() : cloth(color));
/** Plaid pyjama trousers: navy with a green and pale check. */
const plaid = () =>
  mat('plaid', () => {
    const tex = canvasTexture(
      'plaid',
      128,
      128,
      (ctx, w, h) => {
        ctx.fillStyle = '#34445a';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = 'rgba(40,70,52,0.7)';
        ctx.fillRect(0, 30, w, 26);
        ctx.fillRect(30, 0, 26, h);
        ctx.fillStyle = 'rgba(210,214,200,0.28)';
        ctx.fillRect(0, 88, w, 4);
        ctx.fillRect(88, 0, 4, h);
        ctx.fillStyle = 'rgba(10,14,20,0.3)';
        ctx.fillRect(0, 108, w, 10);
        ctx.fillRect(108, 0, 10, h);
      },
      {repeat: [2, 3]},
    );
    return new THREE.MeshStandardMaterial({map: tex, roughness: 0.95});
  });
const legMat = (outfit: Outfit, color: string) => (outfit === 'pjs' ? plaid() : cloth(color));
const gold = () => mat('gold', () => new THREE.MeshStandardMaterial({color: '#c99a45', metalness: 1, roughness: 0.3}));
/** Brass that shows without an environment map (full metal renders black). */
const brassLit = () => mat('brassLit', () => new THREE.MeshStandardMaterial({color: '#c9a04e', metalness: 0.45, roughness: 0.3}));

const OUTFIT: Record<Outfit, {skin: string; body: string; arm: string; legs: string; hands: string}> = {
  you: {skin: '#ebe7df', body: '#5d626c', arm: '#5d626c', legs: '#2c3038', hands: '#ebe7df'},
  clerk: {skin: '#ebe7df', body: '#1d2b25', arm: '#1d2b25', legs: '#151a18', hands: '#ebe7df'},
  bellhop: {skin: '#09090b', body: '#5b1419', arm: '#5b1419', legs: '#1a0c0e', hands: '#f1eee8'},
  guest: {skin: '#ebe7df', body: '#dcd7cd', arm: '#dcd7cd', legs: '#dcd7cd', hands: '#ebe7df'},
  guest2: {skin: '#ebe7df', body: '#8f9db0', arm: '#8f9db0', legs: '#56606d', hands: '#ebe7df'},
  guest3: {skin: '#ebe7df', body: '#b08f7a', arm: '#b08f7a', legs: '#5d4a3d', hands: '#ebe7df'},
  // 3 A.M.: you (a girl) and your double wear the same pink pajamas; the double is paler
  pajamas: {skin: '#ebe7df', body: '#c97ba3', arm: '#c97ba3', legs: '#b26d93', hands: '#ebe7df'},
  double: {skin: '#c4c1b9', body: '#c97ba3', arm: '#c97ba3', legs: '#b26d93', hands: '#c4c1b9'},
  // Found You: the hiker and the thing that copies her (same clothes, paler skin)
  hiker: {skin: '#ebe7df', body: '#2f6a6c', arm: '#2f6a6c', legs: '#3b3a35', hands: '#ebe7df'},
  mimic: {skin: '#aeb0ab', body: '#2f6a6c', arm: '#2f6a6c', legs: '#3b3a35', hands: '#9fa29c'},
  // 17 Seconds: the narrator, a man in a dark t-shirt and grey sweatpants
  sleeper: {skin: '#ebe7df', body: '#262e3b', arm: '#262e3b', legs: '#4a4d55', hands: '#ebe7df'},
  // Under My Bed: the brother (blue hoodie) and his little sister (yellow pajamas)
  brother: {skin: '#ebe7df', body: '#3e5068', arm: '#3e5068', legs: '#2b2f36', hands: '#ebe7df'},
  sis: {skin: '#ebe7df', body: '#e2bd5f', arm: '#e2bd5f', legs: '#d2a84c', hands: '#ebe7df'},
  // Still Upstairs: the grandson in a black funeral suit, mourners, a police officer, the grandmother
  suit: {skin: '#ebe7df', body: '#1d1f25', arm: '#1d1f25', legs: '#16171b', hands: '#ebe7df'},
  mourner: {skin: '#e6e1d8', body: '#141519', arm: '#141519', legs: '#101114', hands: '#e6e1d8'},
  mourner2: {skin: '#e6e1d8', body: '#24222a', arm: '#24222a', legs: '#121216', hands: '#e6e1d8'},
  cop: {skin: '#ebe7df', body: '#1e2a44', arm: '#1e2a44', legs: '#161e30', hands: '#ebe7df'},
  grandma: {skin: '#e9e1d5', body: '#6b5a72', arm: '#6b5a72', legs: '#2f2a33', hands: '#e9e1d5'},
  // her ghost: dressed in black, grey-white skin
  grandmaGhost: {skin: '#c4c1ba', body: '#0e0d11', arm: '#0e0d11', legs: '#0a090c', hands: '#b3b0a9'},
  // Inside My Walls: her (a grey sleep shirt, dark leggings) and two police officers in navy
  tenant: {skin: '#efe6dc', body: '#8a8f99', arm: '#8a8f99', legs: '#2c2f38', hands: '#efe6dc'},
  officer: {skin: '#ebe2d6', body: '#18233b', arm: '#18233b', legs: '#121a2c', hands: '#ebe2d6'},
  officer2: {skin: '#b88a66', body: '#18233b', arm: '#18233b', legs: '#121a2c', hands: '#b88a66'},
  // the gas station: the night attendant (red uniform shirt), the old night-shift man (grey, faded uniform),
  // and the drowned woman (a wet grey dress, bare arms and legs)
  attendant: {skin: '#ebe2d6', body: '#8a2226', arm: '#8a2226', legs: '#25272d', hands: '#ebe2d6'},
  nightman: {skin: '#9c9e99', body: '#7d8a90', arm: '#7d8a90', legs: '#2c2e30', hands: '#8f918c'},
  drowned: {skin: '#d8d5cd', body: '#6f7a7c', arm: '#d8d5cd', legs: '#d2cec4', hands: '#d0ccc4'},
  // Never Camp Alone: Jack (an olive field jacket, jeans) and Mike (a grey hoodie, a dark beanie)
  jack: {skin: '#ebe2d6', body: '#56633a', arm: '#56633a', legs: '#2c3a52', hands: '#ebe2d6'},
  mike: {skin: '#e6dccf', body: '#6a6e74', arm: '#6a6e74', legs: '#25272c', hands: '#e6dccf'},
  reader: {skin: '#ebe4da', body: '#6a6e74', arm: '#6a6e74', legs: '#202329', hands: '#ebe4da'},
  // the mirror: his mother (a dusty-rose dressing gown) and the woman in the glass (a pale nightgown, grey-white skin)
  mom: {skin: '#ecdfd2', body: '#8c5f6a', arm: '#8c5f6a', legs: '#3a2f35', hands: '#ecdfd2'},
  pale: {skin: '#cfd1cc', body: '#c4c6c0', arm: '#cfd1cc', legs: '#bfc1bb', hands: '#c9cbc5'},
  // the fifth person in the photo: an old-fashioned long white dress (high collar, long sleeves), grey-white skin
  lady: {skin: '#d4d4ce', body: '#e6e1d4', arm: '#e6e1d4', legs: '#ddd7c8', hands: '#cfcfc9'},
  // The Person Who Never Left: the narrator (a red flannel shirt, jeans), the man who never left (grey skin, a stained,
  // yellowed vest, bare thin arms, old trousers) and the landlord (grey hair, glasses, a brown cardigan)
  renter: {skin: '#ebe1d4', body: '#7a2a26', arm: '#7a2a26', legs: '#2b3242', hands: '#ebe1d4'},
  lodger: {skin: '#b4b3ab', body: '#a69c84', arm: '#b4b3ab', legs: '#3e3831', hands: '#a9a8a0'},
  landlord: {skin: '#e9dccd', body: '#6a5440', arm: '#6a5440', legs: '#35333a', hands: '#e9dccd'},
  // Room 414 (remake): you, the night clerk, the bellhop, guests in hotel robes
  traveler: {skin: '#ebe2d6', body: '#4a5a78', arm: '#4a5a78', legs: '#2c3038', hands: '#ebe2d6'},
  nightclerk: {skin: '#e6d8c8', body: '#2a2a2e', arm: '#e8e4da', legs: '#1c1c20', hands: '#e6d8c8'},
  bellboy: {skin: '#cfcac0', body: '#7a1418', arm: '#7a1418', legs: '#1a0e10', hands: '#f4f1ea'},
  robe: {skin: '#d2a684', body: '#f6f5f1', arm: '#f6f5f1', legs: '#c69a78', hands: '#d2a684'},
  // There Is No Upstairs: Daniel in an olive knit jumper and grey joggers
  daniel: {skin: '#ead9c8', body: '#56603e', arm: '#56603e', legs: '#4a4d55', hands: '#ead9c8'},
  robe2: {skin: '#8a5c42', body: '#f3f2ee', arm: '#f3f2ee', legs: '#80543c', hands: '#8a5c42'},
  // The Last House on the Street: him (and the thing wearing his face): a heather-grey tee, plaid pyjama trousers
  pjs: {skin: '#ebe2d6', body: '#6c7078', arm: '#6c7078', legs: '#3a4a5e', hands: '#ebe2d6'},
};
const HAIR: Partial<Record<Outfit, string>> = {pajamas: '#3a2418', double: '#3a2418', hiker: '#5a321f', mimic: '#5a321f', sleeper: '#231812', brother: '#2a1c14', sis: '#4b2e1d', suit: '#2a1c14', mourner: '#3a2c22', mourner2: '#8e8a84', grandma: '#c9c4bb', grandmaGhost: '#b8b4ac', tenant: '#2e1c14', officer: '#3a2a1e', officer2: '#16110e', attendant: '#2a1c14', nightman: '#b9b4ab', drowned: '#0f0c0b', jack: '#4a2e1c', mike: '#16120f', mom: '#3b2a20', pale: '#0b0a0a', reader: '#2a1c14', lady: '#0b0a0a', renter: '#2a1b12', lodger: '#141210', landlord: '#cdc8c0', pjs: '#2a1d14', traveler: '#2a1c14', nightclerk: '#7e7a74', bellboy: '#0c0a0a', robe: '#3a2a1e', robe2: '#151110', daniel: '#3a2618'};
/** Knit beanie and backpack for the hiking outfits. */
const HIKING: Partial<Record<Outfit, boolean>> = {hiker: true, mimic: true};
/** Outfits drawn as a girl: long hair, a bow, lashes and blush. */
const GIRLY: Partial<Record<Outfit, boolean>> = {pajamas: true, double: true, hiker: true, mimic: true, sis: true, tenant: true, drowned: true, mom: true, pale: true, lady: true};
/** Grown women: long hair, but no hair bow. */
const NO_BOW: Partial<Record<Outfit, boolean>> = {tenant: true, drowned: true, mom: true, pale: true, lady: true};
/** Police officers: cap, badge, shoulder radio, duty belt. */
const POLICE: Partial<Record<Outfit, boolean>> = {officer: true, officer2: true};

type Props = Pose & {
  outfit: Outfit;
  face?: FaceKind;
  position?: [number, number, number];
  rotationY?: number;
  faceGlow?: number;
  faceOpacity?: number;
  shadows?: boolean;
  /** draw only the head (e.g. someone tucked under a blanket) */
  headOnly?: boolean;
  /** face texture at double resolution (extreme close-ups) */
  faceHi?: boolean;
  /** leave the long hair off (lying down: it is drawn spread on the pillow instead) */
  noLongHair?: boolean;
  /** something held in the right hand (drawn in the hand's own frame: the arm runs along +y to the shoulder) */
  inHandR?: React.ReactNode;
  /** a sheer white veil over the whole face (the face is hidden) */
  veil?: boolean;
};

export const Character: React.FC<Props> = ({outfit, face = 'calm', position = [0, 0, 0], rotationY = 0, faceGlow = 0, faceOpacity = 1, shadows = true, headOnly = false, faceHi = false, noLongHair = false, inHandR, veil = false, ...pose}) => {
  const o = OUTFIT[outfit];
  const walk = pose.walk ?? 0;
  const stride = pose.stride ?? (walk ? 0.45 : 0);
  const swing = Math.sin(walk) * stride;
  const bob = walk ? Math.abs(Math.cos(walk)) * 0.03 : 0;
  const breathe = Math.sin((pose.breathe ?? 0) * 1.6) * 0.008;
  const sit = pose.sit ?? false;
  const hip = sit ? 0.5 : 0.62;
  const hunch = pose.hunch ?? 0;

  const faceMat = useMemo(() => {
    const girlyFace = (GIRLY[outfit] ?? false) && outfit !== 'drowned' && outfit !== 'pale' && outfit !== 'lady';
    const tex = faceHi ? faceTextureHi(face, girlyFace) : faceTexture(face, girlyFace);
    if (face === 'grin') {
      return new THREE.MeshStandardMaterial({
        map: tex,
        emissiveMap: tex,
        emissive: new THREE.Color('#ffffff'),
        transparent: true,
        depthWrite: false,
        roughness: 0.2,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      });
    }
    return new THREE.MeshStandardMaterial({map: tex, transparent: true, depthWrite: false, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2});
  }, [face, outfit, faceHi]);
  faceMat.opacity = faceOpacity;
  if (face === 'grin') faceMat.emissiveIntensity = (0.9 + faceGlow) * faceOpacity;

  const cast = shadows;
  return (
    <group position={position} rotation={[0, rotationY, 0]}>
      <group position={[0, bob, 0]}>
        {/* legs */}
        {!headOnly && [-1, 1].map((s) => (
          <group key={s} position={[s * 0.1, hip, 0]} rotation={[sit ? -Math.PI / 2 : s * swing, 0, 0]}>
            <mesh geometry={geo.leg} material={legMat(outfit, o.legs)} position={[0, -0.27, 0]} castShadow={cast} />
          </group>
        ))}
        {/* the long white dress: a full skirt to the ground, a ruffled hem, a band of lace at the waist */}
        {outfit === 'lady' && !headOnly && !sit && (
          <group>
            <mesh material={cloth(o.legs)} position={[0, hip / 2 + 0.02, 0]} castShadow={cast}>
              <cylinderGeometry args={[0.19, 0.33, hip + 0.04, 32, 1, true]} />
            </mesh>
            <mesh material={cloth('#d8d2c2')} position={[0, 0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.33, 0.025, 8, 40]} />
            </mesh>
            <mesh material={cloth('#d8d2c2')} position={[0, hip + 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.19, 0.018, 8, 32]} />
            </mesh>
          </group>
        )}
        {/* torso */}
        <group position={[0, hip, 0]} rotation={[hunch, 0, 0]}>
          {!headOnly && <mesh geometry={geo.torso} material={bodyMat(outfit, o.body)} position={[0, 0.36, 0]} scale={[1, 1 + breathe, 0.82]} castShadow={cast} />}
          {outfit === 'bellhop' &&
            [0.5, 0.38, 0.26].map((y) => <mesh key={y} geometry={geo.button} material={gold()} position={[0, y, 0.165]} />)}
          {outfit === 'bellboy' && !headOnly && (
            <group>
              {/* two rows of brass buttons, gold piping down the front, a stiff collar, epaulettes */}
              {[0.52, 0.42, 0.32, 0.22].map((y) => [-1, 1].map((sx) => <mesh key={`${y}${sx}`} geometry={geo.button} material={brassLit()} position={[sx * 0.055, y, 0.163 - Math.abs(0.37 - y) * 0.03]} />))}
              <mesh material={brassLit()} position={[0, 0.37, 0.168]}>
                <boxGeometry args={[0.008, 0.36, 0.004]} />
              </mesh>
              <mesh material={cloth('#5a0e12')} position={[0, 0.6, 0.02]} rotation={[0.2, 0, 0]} scale={[1, 0.55, 0.82]}>
                <torusGeometry args={[0.1, 0.03, 8, 24]} />
              </mesh>
              {[-1, 1].map((sx) => (
                <mesh key={sx} material={brassLit()} position={[sx * 0.2, 0.6, 0]} scale={[0.09, 0.02, 0.1]}>
                  <boxGeometry args={[1, 1, 1]} />
                </mesh>
              ))}
            </group>
          )}
          {(outfit === 'robe' || outfit === 'robe2') && !headOnly && (
            <group>
              {/* a hotel bathrobe: shawl collar crossing at the chest, a tied belt, the skirt of the robe to the knee */}
              <mesh material={cloth(o.body)} position={[0, -0.15, 0]} castShadow={cast}>
                <cylinderGeometry args={[0.2, 0.25, 0.36, 24, 1, true]} />
              </mesh>
              {[-1, 1].map((sx) => (
                <mesh key={sx} material={cloth('#f2efe8')} position={[sx * 0.05, 0.44, 0.15]} rotation={[0.15, 0, sx * 0.55]} scale={[0.035, 0.2, 0.02]}>
                  <sphereGeometry args={[1, 10, 8]} />
                </mesh>
              ))}
              <mesh material={cloth('#8e9298')} position={[0, 0.14, 0]} scale={[1, 1, 0.84]}>
                <torusGeometry args={[0.205, 0.022, 8, 32]} />
              </mesh>
              <mesh material={cloth('#8e9298')} position={[0.06, 0.06, 0.17]} rotation={[0, 0, 0.3]} scale={[0.02, 0.09, 0.012]}>
                <sphereGeometry args={[1, 8, 6]} />
              </mesh>
            </group>
          )}
          {outfit === 'nightclerk' && !headOnly && (
            <group>
              {/* a dark waistcoat over a white shirt: the shirt collar and a black bow tie */}
              <mesh material={cloth('#e8e4da')} position={[0, 0.6, 0.03]} rotation={[0.25, 0, 0]} scale={[1, 0.5, 0.82]}>
                <torusGeometry args={[0.1, 0.028, 8, 24]} />
              </mesh>
              {[-1, 1].map((sx) => (
                <mesh key={sx} material={cloth('#111114')} position={[sx * 0.028, 0.585, 0.15]} rotation={[0, 0, sx * 0.4]} scale={[0.028, 0.016, 0.01]}>
                  <sphereGeometry args={[1, 8, 6]} />
                </mesh>
              ))}
              {[0.46, 0.38, 0.3].map((y) => <mesh key={y} geometry={geo.button} material={vinyl('#0c0c0e', 0.3)} position={[0, y, 0.165]} scale={0.7} />)}
            </group>
          )}
          {POLICE[outfit] && !headOnly && (
            <group>
              {/* badge */}
              <mesh material={gold()} position={[-0.09, 0.5, 0.158]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.03, 0.03, 0.008, 6]} />
              </mesh>
              {/* shoulder radio */}
              <mesh material={vinyl('#0c0c0e', 0.5)} position={[0.12, 0.56, 0.14]} castShadow={cast}>
                <boxGeometry args={[0.05, 0.08, 0.03]} />
              </mesh>
              <mesh material={vinyl('#0c0c0e', 0.5)} position={[0.135, 0.63, 0.14]}>
                <cylinderGeometry args={[0.005, 0.005, 0.06, 6]} />
              </mesh>
              {/* duty belt with a holster and a pouch */}
              <mesh material={vinyl('#0b0b0d', 0.45)} position={[0, 0.06, 0]} scale={[1, 1, 0.84]}>
                <torusGeometry args={[0.2, 0.025, 8, 32]} />
              </mesh>
              <mesh material={vinyl('#0b0b0d', 0.45)} position={[0.21, 0.0, 0.05]} castShadow={cast}>
                <boxGeometry args={[0.05, 0.13, 0.07]} />
              </mesh>
              <mesh material={gold()} position={[0, 0.06, 0.168]}>
                <boxGeometry args={[0.04, 0.03, 0.01]} />
              </mesh>
            </group>
          )}
          {/* arms */}
          {!headOnly && [-1, 1].map((s) => {
            const base = s === -1 ? (pose.armL ?? 0) : (pose.armR ?? 0);
            const out = s === 1 ? (pose.armROut ?? 0) : (pose.armLOut ?? 0);
            return (
              <group key={s} position={[s * 0.25, 0.6, 0]} rotation={[base - s * swing * 0.8, 0, s * (0.1 + out)]} scale={[1, pose.armLength ?? 1, 1]}>
                <mesh geometry={geo.limb} material={outfit === 'lodger' ? vinyl(o.arm, 0.6) : bodyMat(outfit, o.arm)} position={[0, -0.25, 0]} castShadow={cast} />
                <mesh geometry={geo.hand} material={vinyl(o.hands)} position={[0, -0.5, 0]} castShadow={cast} />
                {s === 1 && inHandR}
              </group>
            );
          })}
          {(outfit === 'attendant' || outfit === 'nightman') && !headOnly && (
            <group>
              {/* name tag, a pen in the pocket, a collar */}
              <mesh material={cloth(outfit === 'attendant' ? '#f2efe6' : '#bdb6a8')} position={[-0.09, 0.5, 0.163]} rotation={[0.08, 0, 0]}>
                <boxGeometry args={[0.075, 0.028, 0.006]} />
              </mesh>
              <mesh position={[-0.09, 0.5003, 0.1665]} rotation={[0.08, 0, 0]}>
                <planeGeometry args={[0.072, 0.026]} />
                <meshStandardMaterial map={tagTex(outfit === 'attendant' ? 'NATE' : 'EARL', outfit !== 'attendant')} roughness={0.5} />
              </mesh>
              <mesh material={cloth('#1a1a1c')} position={[0.09, 0.53, 0.16]} rotation={[0.1, 0, 0]}>
                <cylinderGeometry args={[0.005, 0.005, 0.06, 6]} />
              </mesh>
              <mesh material={cloth(outfit === 'attendant' ? '#6e1a1d' : '#5e6a70')} position={[0, 0.6, 0.02]} rotation={[0.25, 0, 0]} scale={[1, 0.4, 0.82]}>
                <torusGeometry args={[0.105, 0.028, 8, 24]} />
              </mesh>
            </group>
          )}
          {(outfit === 'mike' || outfit === 'reader') && !headOnly && (
            <group>
              {/* the hood bunched at the neck, two drawstrings, a front pocket */}
              <mesh material={cloth('#5e6268')} position={[0, 0.58, -0.04]} rotation={[0.4, 0, 0]} scale={[1, 0.6, 0.9]}>
                <torusGeometry args={[0.13, 0.05, 10, 28]} />
              </mesh>
              {[-0.035, 0.035].map((x) => (
                <mesh key={x} material={cloth('#d8d4cc')} position={[x, 0.47, 0.165]}>
                  <cylinderGeometry args={[0.005, 0.005, 0.12, 6]} />
                </mesh>
              ))}
              <mesh material={cloth('#5c6066')} position={[0, 0.22, 0.17]} scale={[1, 0.6, 0.2]}>
                <sphereGeometry args={[0.13, 16, 10]} />
              </mesh>
            </group>
          )}
          {outfit === 'pjs' && !headOnly && (
            <group>
              {/* the tee's crew neck and a little henley placket */}
              <mesh material={cloth('#7d8086')} position={[0, 0.6, 0.02]} rotation={[0.25, 0, 0]} scale={[1, 0.42, 0.85]}>
                <torusGeometry args={[0.1, 0.018, 8, 24]} />
              </mesh>
              <mesh material={cloth('#7a7d83')} position={[0, 0.52, 0.163]}>
                <boxGeometry args={[0.03, 0.12, 0.006]} />
              </mesh>
              {[0.55, 0.5].map((y) => (
                <mesh key={y} geometry={geo.button} material={vinyl('#d8d4cc', 0.4)} position={[0, y, 0.167]} scale={[0.45, 0.45, 0.3]} />
              ))}
            </group>
          )}
          {outfit === 'renter' && !headOnly && (
            <group>
              {/* a collar, a button placket, a breast pocket, a white t-shirt at the neck */}
              <mesh material={cloth('#e8e4dc')} position={[0, 0.6, 0.03]} rotation={[0.25, 0, 0]} scale={[1, 0.4, 0.85]}>
                <torusGeometry args={[0.1, 0.022, 8, 24]} />
              </mesh>
              <mesh material={cloth('#5e1e1b')} position={[0, 0.61, 0.01]} rotation={[0.35, 0, 0]} scale={[1, 0.5, 0.9]}>
                <torusGeometry args={[0.122, 0.03, 8, 24, Math.PI * 1.4]} />
              </mesh>
              <mesh material={cloth('#5a1c19')} position={[0, 0.34, 0.166]}>
                <boxGeometry args={[0.03, 0.44, 0.006]} />
              </mesh>
              {[0.5, 0.4, 0.3, 0.2].map((y) => (
                <mesh key={y} geometry={geo.button} material={vinyl('#e8e0d0', 0.4)} position={[0, y, 0.17]} scale={[0.55, 0.55, 0.3]} />
              ))}
              <mesh material={cloth('#6e2522')} position={[0.085, 0.47, 0.162]} rotation={[0.08, 0, 0]}>
                <boxGeometry args={[0.07, 0.065, 0.01]} />
              </mesh>
            </group>
          )}
          {outfit === 'lodger' && !headOnly && (
            <group>
              {/* a vest yellowed with age: straps over bare shoulders, sweat and dirt stains, a frayed neckline */}
              {[-1, 1].map((sx) => (
                <mesh key={sx} material={cloth('#a69c84')} position={[sx * 0.12, 0.62, 0]} rotation={[0, 0, sx * 0.25]} scale={[0.6, 1, 1]}>
                  <torusGeometry args={[0.06, 0.02, 6, 16, Math.PI]} />
                </mesh>
              ))}
              <mesh material={cloth('#8e846e')} position={[0, 0.6, 0.03]} rotation={[0.3, 0, 0]} scale={[1, 0.5, 0.85]}>
                <torusGeometry args={[0.1, 0.014, 6, 24]} />
              </mesh>
            </group>
          )}
          {outfit === 'landlord' && !headOnly && (
            <group>
              {/* a cardigan: a v-neck over a pale shirt, buttons, two pockets */}
              {[0.44, 0.34, 0.24, 0.14].map((y) => (
                <mesh key={y} geometry={geo.button} material={vinyl('#3a2a1a', 0.4)} position={[0, y, 0.168]} scale={[0.6, 0.6, 0.35]} />
              ))}
              {[-1, 1].map((sx) => (
                <mesh key={sx} material={cloth('#5c4836')} position={[sx * 0.1, 0.16, 0.16]} rotation={[0.05, 0, 0]}>
                  <boxGeometry args={[0.08, 0.07, 0.01]} />
                </mesh>
              ))}
            </group>
          )}
          {outfit === 'jack' && !headOnly && (
            <group>
              {/* a corduroy collar, a zip, two chest pockets with flaps */}
              <mesh material={cloth('#6e4a2a')} position={[0, 0.6, 0.02]} rotation={[0.25, 0, 0]} scale={[1, 0.45, 0.85]}>
                <torusGeometry args={[0.11, 0.03, 8, 24]} />
              </mesh>
              <mesh material={cloth('#2a2c26')} position={[0, 0.36, 0.168]}>
                <boxGeometry args={[0.01, 0.42, 0.006]} />
              </mesh>
              {[-1, 1].map((sx) => (
                <mesh key={sx} material={cloth('#4a5632')} position={[sx * 0.085, 0.46, 0.16]} rotation={[0.08, 0, 0]}>
                  <boxGeometry args={[0.07, 0.05, 0.012]} />
                </mesh>
              ))}
            </group>
          )}
          {outfit === 'nightman' && !headOnly &&
            // old blood soaked into the uniform: dark stains down the chest and one sleeve
            [[0.02, 0.42, 0.155, 0.11, 0.14], [-0.07, 0.28, 0.16, 0.08, 0.1], [0.1, 0.2, 0.15, 0.06, 0.07], [0.05, 0.08, 0.14, 0.09, 0.05]].map(([x, y, z, sx, sy], i) => (
              <mesh key={`bl${i}`} geometry={geo.bow} material={vinyl('#2a0606', 0.5)} position={[x, y, z]} scale={[sx, sy, 0.012]} />
            ))}
          {outfit === 'drowned' && !headOnly && (
            <group>
              {/* the wet dress to the knee, and mud on it */}
              <mesh material={vinyl(o.body, 0.18)} position={[0, -0.09, 0]} castShadow={cast}>
                <cylinderGeometry args={[0.2, 0.27, 0.4, 32, 1, true]} />
              </mesh>
              {/* a band of mud soaked into the hem, mud streaked down her shins, filthy bare feet */}
              <mesh material={vinyl('#3e2e1e', 0.55)} position={[0, -0.255, 0]}>
                <cylinderGeometry args={[0.262, 0.272, 0.07, 32, 1, true]} />
              </mesh>
              {/* mud splashed up her shins: a dirty, uneven wash over the lower legs */}
              {[-1, 1].map((s) => (
                <mesh key={`ms${s}`} position={[s * 0.1, -0.47, 0]} material={mat('mud-wash', () => new THREE.MeshStandardMaterial({color: '#5a4430', roughness: 0.8, transparent: true, opacity: 0.55, depthWrite: false}))}>
                  <cylinderGeometry args={[0.079, 0.081, 0.16, 20, 1, true]} />
                </mesh>
              ))}
            </group>
          )}
          {HIKING[outfit] && !headOnly && (
            <group position={[0, 0.42, -0.2]}>
              <mesh material={cloth('#7a4a2a')} castShadow={cast} scale={[0.3, 0.42, 0.16]}>
                <boxGeometry args={[1, 1, 1]} />
              </mesh>
              <mesh material={cloth('#5e3820')} position={[0, 0.14, -0.06]} scale={[0.32, 0.12, 0.12]}>
                <boxGeometry args={[1, 1, 1]} />
              </mesh>
            </group>
          )}
          {/* head, on a neck that can bend sideways */}
          <group position={[0, 0.65, 0]} rotation={[0, 0, pose.neckRoll ?? 0]}>
          <group position={[0, 0.21, 0]} rotation={[pose.headPitch ?? 0, pose.headYaw ?? 0, pose.headRoll ?? 0]}>
            <mesh geometry={geo.head} material={outfit === 'double' || outfit === 'mimic' ? cloth(o.skin) : vinyl(o.skin, outfit === 'bellhop' ? 0.12 : outfit === 'bellboy' ? 0.7 : 0.38)} castShadow={cast} />
            {veil && (
              <group>
                {/* a sheer white veil drawn down over the face and hanging to the shoulders */}
                <mesh renderOrder={2} castShadow={cast}>
                  <sphereGeometry args={[0.232, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.62]} />
                  <meshStandardMaterial color="#eeebe2" roughness={0.9} transparent opacity={0.94} side={THREE.DoubleSide} depthWrite={false} />
                </mesh>
                <mesh position={[0, -0.2, 0]} renderOrder={2}>
                  <cylinderGeometry args={[0.215, 0.27, 0.3, 40, 1, true]} />
                  <meshStandardMaterial color="#eeebe2" roughness={0.9} transparent opacity={0.9} side={THREE.DoubleSide} depthWrite={false} />
                </mesh>
              </group>
            )}
            {(face === 'double' || face === 'doubleWide' || face === 'void' || face === 'voidGrin' || face === 'gape') &&
              [-1, 1].map((s) => (
                // pitch-black eyes: unlit, so no light ever reflects in them
                <mesh key={s} geometry={geo.eye} material={voidMat} position={[s * 0.0565, -0.004, 0.2043]} rotation={[0, s * 0.27, s * 0.12]} scale={outfit === 'mimic' ? [0.05, 0.066, 0.026] : [0.04, 0.05, 0.022]} />
              ))}
            <mesh geometry={geo.face} material={faceMat} />
            {outfit === 'bellboy' && (
              <group position={[0, 0.2, -0.01]} rotation={[-0.12, 0, 0.08]}>
                <mesh geometry={geo.hatTop} material={cloth('#7a1418')} castShadow={cast} />
                <mesh geometry={geo.hatBand} material={brassLit()} position={[0, -0.035, 0]} />
                {/* the chin strap */}
                <mesh material={vinyl('#111', 0.4)} position={[0, -0.2, 0.0]} rotation={[0.12, 0, -0.08]}>
                  <torusGeometry args={[0.205, 0.004, 6, 48, Math.PI]} />
                </mesh>
              </group>
            )}
            {outfit === 'nightclerk' && (
              <group>
                {[-1, 1].map((sx) => (
                  <mesh key={sx} material={vinyl('#3a3026', 0.3)} position={[sx * 0.056, 0.0, 0.2]} rotation={[0, sx * 0.27, 0]}>
                    <torusGeometry args={[0.038, 0.004, 8, 32]} />
                  </mesh>
                ))}
                <mesh material={vinyl('#3a3026', 0.3)} position={[0, 0.006, 0.212]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.003, 0.003, 0.036, 8]} />
                </mesh>
              </group>
            )}
            {outfit === 'bellhop' && (
              <group position={[0, 0.2, -0.01]} rotation={[-0.12, 0, 0.08]}>
                <mesh geometry={geo.hatTop} material={cloth('#5b1419')} castShadow={cast} />
                <mesh geometry={geo.hatBand} material={gold()} position={[0, -0.035, 0]} />
              </group>
            )}
            {HAIR[outfit] && (
              <mesh geometry={geo.capCrown} material={hairMat(outfit)} position={[0, 0.03, -0.035]} rotation={[GIRLY[outfit] ? -0.45 : -0.62, 0, 0]} scale={[1.03, 1.0, 1.05]} castShadow={cast} />
            )}
            {GIRLY[outfit] && !noLongHair && (
              <group>
                {/* long hair down the back, locks framing the face */}
                <mesh geometry={geo.hairBack} material={hairMat(outfit)} position={[0, -0.13, -0.07]} scale={[1.1, 1, 0.62]} castShadow={cast} />
                {[-1, 1].map((s) => (
                  <mesh key={s} geometry={geo.hairLock} material={hairMat(outfit)} position={[s * 0.182, -0.15, -0.005]} rotation={[0.08, 0, s * 0.1]} castShadow={cast} />
                ))}
                {/* a pink bow */}
                {!HIKING[outfit] && !NO_BOW[outfit] && <group position={[0.145, 0.185, 0.06]} rotation={[0.2, 0.5, -0.7]}>
                  {[-1, 1].map((s) => (
                    <mesh key={s} geometry={geo.bow} material={cloth('#ff8fb8')} position={[s * 0.034, 0, 0]} rotation={[0, 0, s * 0.35]} scale={[0.036, 0.026, 0.014]} />
                  ))}
                  <mesh geometry={geo.bow} material={cloth('#e0609a')} scale={[0.014, 0.014, 0.016]} />
                </group>}
              </group>
            )}
            {(outfit === 'clerk' || outfit === 'cop' || POLICE[outfit]) && (
              <group position={[0, POLICE[outfit] ? 0.04 : 0, POLICE[outfit] ? -0.015 : 0]}>
                <mesh geometry={geo.capCrown} material={cloth(outfit === 'clerk' ? '#14201b' : '#141a2a')} position={[0, 0, 0]} castShadow={cast} />
                <mesh geometry={geo.capBrim} material={cloth(outfit === 'clerk' ? '#0f1814' : '#0d1220')} position={[0, -0.02, 0.06]} scale={[1.05, 1, 1.55]} />
                {POLICE[outfit] && <mesh geometry={geo.button} material={gold()} position={[0, 0.17, 0.2]} scale={[1.3, 1.5, 0.6]} />}
              </group>
            )}
            {outfit === 'lodger' && (
              <group>
                {/* lank, greasy hair: thinning on top, hanging in strings past the jaw, never over the eyes */}
                <mesh geometry={geo.hairBack} material={hairMat(outfit)} position={[0, -0.06, -0.09]} scale={[1.02, 0.8, 0.55]} castShadow={cast} />
                {[[-0.19, -0.1, 0.0, 0.12], [0.19, -0.1, 0.0, -0.12], [-0.165, -0.14, 0.07, 0.2], [0.165, -0.14, 0.07, -0.2], [-0.12, -0.12, -0.11, 0.05], [0.12, -0.12, -0.11, -0.05]].map(([x, y, z, r], i) => (
                  <mesh key={i} geometry={geo.hairLock} material={hairMat(outfit)} position={[x, y, z]} rotation={[0.06, 0, r]} scale={[0.55, 1.05, 0.55]} castShadow={cast} />
                ))}
              </group>
            )}
            {outfit === 'landlord' && (
              <group>
                {[-1, 1].map((s) => (
                  <mesh key={s} material={vinyl('#1c1a18', 0.3)} position={[s * 0.056, 0.0, 0.2]} rotation={[0, s * 0.27, 0]}>
                    <torusGeometry args={[0.04, 0.005, 8, 32]} />
                  </mesh>
                ))}
                <mesh material={vinyl('#1c1a18', 0.3)} position={[0, 0.006, 0.212]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.003, 0.003, 0.036, 8]} />
                </mesh>
              </group>
            )}
            {(outfit === 'grandma' || outfit === 'grandmaGhost') && (
              <group>
                {/* a grey bun, and round glasses */}
                <mesh geometry={geo.bow} material={hairMat(outfit)} position={[0, 0.16, -0.12]} scale={[0.085, 0.075, 0.08]} castShadow={cast} />
                {[-1, 1].map((s) => (
                  <mesh key={s} material={gold()} position={[s * 0.056, 0.0, 0.2]} rotation={[0, s * 0.27, 0]}>
                    <torusGeometry args={[0.036, 0.0045, 8, 32]} />
                  </mesh>
                ))}
                <mesh material={gold()} position={[0, 0.006, 0.212]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.003, 0.003, 0.04, 8]} />
                </mesh>
              </group>
            )}
            {outfit === 'mike' && (
              <group position={[0, 0.045, -0.02]} rotation={[-0.3, 0, 0]}>
                <mesh geometry={geo.capCrown} material={cloth('#1c2230')} scale={[1.07, 1.06, 1.07]} castShadow={cast} />
                <mesh material={cloth('#151a24')} position={[0, 0.02, 0]} rotation={[0.3, 0, 0]}>
                  <torusGeometry args={[0.205, 0.022, 8, 40]} />
                </mesh>
              </group>
            )}
            {HIKING[outfit] && (
              <group position={[0, 0.045, -0.02]} rotation={[-0.3, 0, 0]}>
                <mesh geometry={geo.capCrown} material={cloth('#c4572b')} scale={[1.06, 1.08, 1.06]} castShadow={cast} />
                <mesh material={cloth('#c4572b')} position={[0, 0.25, 0]}>
                  <sphereGeometry args={[0.045, 16, 12]} />
                </mesh>
              </group>
            )}
          </group>
          </group>
        </group>
      </group>
    </group>
  );
};
