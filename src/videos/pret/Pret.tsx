import React, {useMemo} from 'react';
import * as THREE from 'three';
import {canvasTexture} from '../../three/textures';
import {hash, lerp} from '../../lib/timeline';

/**
 * The Pret: a hungry ghost about 14 m tall. Skin and bone: legs like poles with knotted knees, a sunken belly under a
 * cage of ribs, arms that hang past its knees ending in huge bony hands, a neck far too long that bends forward, and a
 * small skull-like head with sunken eyes (a red pin of light deep in each) and a mouth no bigger than a needle's eye.
 * Units are metres; the feet stand at the group origin, facing +z.
 */
type V3 = [number, number, number];

const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Ash-grey skin, mottled with dark red-brown, cracked and veined. */
const skinTex = () =>
  canvasTexture(
    'pret-skin',
    1024,
    1024,
    (ctx, w, h) => {
      ctx.fillStyle = '#6f6862';
      ctx.fillRect(0, 0, w, h);
      const r = rng(7);
      for (let i = 0; i < 2600; i++) {
        const x = r() * w;
        const y = r() * h;
        const s = 4 + r() * 40;
        const c = ['rgba(60,38,34,0.05)', 'rgba(120,112,104,0.05)', 'rgba(40,30,30,0.06)', 'rgba(110,60,52,0.05)'][i % 4];
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.ellipse(x, y, s, s * (0.4 + r() * 0.8), r() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      // veins and cracks
      for (let i = 0; i < 160; i++) {
        let x = r() * w;
        let y = r() * h;
        ctx.strokeStyle = i % 3 ? 'rgba(48,26,28,0.35)' : 'rgba(25,18,18,0.45)';
        ctx.lineWidth = 0.6 + r() * 1.6;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let k = 0; k < 10; k++) {
          x += (r() - 0.5) * 40;
          y += (r() - 0.3) * 40;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    },
    {repeat: [3, 3]},
  );

/** Bump-like roughness: fine wrinkles across the skin (used as a bump map). */
const wrinkleTex = () =>
  canvasTexture(
    'pret-wrinkle',
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      const r = rng(11);
      for (let i = 0; i < 900; i++) {
        const y = r() * h;
        const x = r() * w;
        ctx.strokeStyle = r() > 0.5 ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.25)';
        ctx.lineWidth = 1 + r() * 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + 20 + r() * 30, y + (r() - 0.5) * 10, x + 40 + r() * 50, y + (r() - 0.5) * 8);
        ctx.stroke();
      }
    },
    {repeat: [4, 4], srgb: false},
  );

const mats = new Map<string, THREE.Material>();
const m = (key: string, make: () => THREE.Material) => {
  if (!mats.has(key)) mats.set(key, make());
  return mats.get(key)!;
};
const skin = () => m('pret-skinmat', () => new THREE.MeshStandardMaterial({map: skinTex(), bumpMap: wrinkleTex(), bumpScale: 0.6, roughness: 0.82, color: '#b6aea6'}));
const bone = () => m('pret-bonemat', () => new THREE.MeshStandardMaterial({map: skinTex(), bumpMap: wrinkleTex(), bumpScale: 0.4, roughness: 0.7, color: '#cfc6bb'}));
const dark = () => m('pret-dark', () => new THREE.MeshStandardMaterial({color: '#140c0b', roughness: 1}));
const nail = () => m('pret-nail', () => new THREE.MeshStandardMaterial({color: '#2a1f18', roughness: 0.45}));
const hairMat = () => m('pret-hair', () => new THREE.MeshStandardMaterial({color: '#151110', roughness: 0.95}));
const lipMat = () => m('pret-lip', () => new THREE.MeshStandardMaterial({map: skinTex(), color: '#7a5650', roughness: 0.6}));
const eyeGlow = (k: number) => m(`pret-eye-${k.toFixed(2)}`, () => new THREE.MeshBasicMaterial({color: new THREE.Color().setRGB(2.4 * k, 0.25 * k, 0.12 * k), toneMapped: false}));
const wet = () => m('pret-wet', () => new THREE.MeshStandardMaterial({color: '#2a1414', roughness: 0.2}));

const capsule = new THREE.CapsuleGeometry(1, 1, 8, 20);
const ball = new THREE.SphereGeometry(1, 32, 24);
const ballLo = new THREE.SphereGeometry(1, 16, 12);

/** A limb segment from a to b with radii r0 -> r1 (a tapered capsule-ish: cylinder plus ball ends). */
const Seg: React.FC<{a: V3; b: V3; r0: number; r1?: number; mat?: THREE.Material}> = ({a, b, r0, r1 = r0, mat}) => {
  const {pos, quat, len} = useMemo(() => {
    const va = new THREE.Vector3(...a);
    const vb = new THREE.Vector3(...b);
    const d = vb.clone().sub(va);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    return {pos: va.clone().add(vb).multiplyScalar(0.5), quat: q, len: d.length()};
  }, [a[0], a[1], a[2], b[0], b[1], b[2]]); // eslint-disable-line react-hooks/exhaustive-deps
  const mt = mat ?? skin();
  return (
    <group position={pos} quaternion={quat}>
      <mesh material={mt} castShadow receiveShadow>
        <cylinderGeometry args={[r1, r0, len, 18, 6]} />
      </mesh>
      <mesh geometry={ball} material={mt} position={[0, len / 2, 0]} scale={r1} castShadow />
      <mesh geometry={ball} material={mt} position={[0, -len / 2, 0]} scale={r0} castShadow />
    </group>
  );
};

/** Rotate v about the x axis (pitch), then y (yaw). */
const rot = (v: V3, pitch: number, yaw = 0, roll = 0): V3 => {
  let [x, y, z] = v;
  // roll about z
  [x, y] = [x * Math.cos(roll) - y * Math.sin(roll), x * Math.sin(roll) + y * Math.cos(roll)];
  // pitch about x
  [y, z] = [y * Math.cos(pitch) - z * Math.sin(pitch), y * Math.sin(pitch) + z * Math.cos(pitch)];
  // yaw about y
  [x, z] = [x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw)];
  return [x, y, z];
};
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scl = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];


// ============================================================== sculpted surfaces
const smooth = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const gauss = (x: number, y: number, z: number, c: V3, r: number) => {
  const dx = x - c[0];
  const dy = y - c[1];
  const dz = z - c[2];
  return Math.exp(-(dx * dx + dy * dy + dz * dz) / (r * r));
};
const nrm = (v: V3): V3 => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** The head's shape, scaled from a unit sphere (face towards +z). */
export const HEAD_SCALE: V3 = [0.26, 0.42, 0.29];
const EYE_L = nrm([-0.36, 0.13, 0.9]);
const EYE_R = nrm([0.36, 0.13, 0.9]);
const MOUTH = nrm([0, -0.56, 0.83]);
/** Where a point on the unit sphere ends up (in head space), and how deep it is pushed in (for shading). */
const headShape = (x: number, y: number, z: number) => {
  const front = smooth(0.1, 0.7, z);
  let d = 0;
  // the eye sockets: deep pits under a heavy brow
  d -= 0.2 * gauss(x, y, z, EYE_L, 0.27) + 0.2 * gauss(x, y, z, EYE_R, 0.27);
  d += 0.075 * Math.exp(-(((y - 0.36) / 0.09) ** 2)) * front * (1 - smooth(0.55, 0.8, Math.abs(x)));
  // cheekbones jutting, the cheeks fallen in beneath them, hollow temples
  for (const s of [-1, 1]) {
    d += 0.07 * gauss(x, y, z, nrm([s * 0.62, -0.12, 0.72]), 0.17);
    d -= 0.13 * gauss(x, y, z, nrm([s * 0.46, -0.42, 0.74]), 0.22);
    d -= 0.08 * gauss(x, y, z, nrm([s * 0.88, 0.2, 0.36]), 0.24);
    // nostrils: two small slits
    d -= 0.05 * gauss(x, y, z, nrm([s * 0.055, -0.27, 0.96]), 0.045);
  }
  // what is left of the nose: a thin ridge of cartilage
  d += 0.1 * Math.exp(-((x / 0.08) ** 2) - (((y + 0.1) / 0.17) ** 2)) * front;
  // the mouth: a puckered knot of skin round a pin-sized hole, wrinkles radiating from it
  const m = gauss(x, y, z, MOUTH, 0.15);
  d += 0.065 * m;
  d -= 0.06 * gauss(x, y, z, MOUTH, 0.028);
  const ang = Math.atan2(y - MOUTH[1], x - MOUTH[0]);
  const ring = gauss(x, y, z, MOUTH, 0.2) * (1 - gauss(x, y, z, MOUTH, 0.06));
  d += 0.014 * Math.sin(ang * 14) * ring;
  // chin, a long narrow jaw
  d += 0.05 * gauss(x, y, z, nrm([0, -0.88, 0.48]), 0.18);
  // skin creased all over: forehead lines, crow's feet
  d += 0.0025 * Math.sin(y * 46 + Math.sin(x * 9) * 2) * front * smooth(0.45, 0.6, y);
  d += 0.0015 * Math.sin(x * 60 + y * 20);
  const k = 1 + d;
  let px = x * k;
  const py = y * k;
  const pz = z * k;
  px *= 1 - 0.22 * smooth(-0.1, -0.8, y); // narrower towards the jaw
  return {p: [px * HEAD_SCALE[0], py * HEAD_SCALE[1], pz * HEAD_SCALE[2]] as V3, d};
};
let headGeo: THREE.BufferGeometry | null = null;
const getHeadGeo = () => {
  if (headGeo) return headGeo;
  const g = new THREE.SphereGeometry(1, 180, 140);
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const v = nrm([pos.getX(i), pos.getY(i), pos.getZ(i)]);
    const {p, d} = headShape(v[0], v[1], v[2]);
    pos.setXYZ(i, p[0], p[1], p[2]);
    // shade the pits darker, a raw red round the eyes and mouth
    const dark = Math.min(0.85, Math.max(0, -d * 4.2));
    const red = 0.35 * (gauss(v[0], v[1], v[2], EYE_L, 0.36) + gauss(v[0], v[1], v[2], EYE_R, 0.36) + gauss(v[0], v[1], v[2], MOUTH, 0.18));
    col[i * 3] = (1 - dark) * (1 + red * 0.25);
    col[i * 3 + 1] = (1 - dark) * (1 - red * 0.35);
    col[i * 3 + 2] = (1 - dark) * (1 - red * 0.4);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  headGeo = g;
  return g;
};
/** A point on the sculpted head (head space), from a unit-sphere direction, pushed in by `inset`. */
const onHead = (v: V3, inset = 0): V3 => {
  const {p} = headShape(...nrm(v));
  return [p[0] * (1 - inset), p[1] * (1 - inset), p[2] * (1 - inset)];
};

/** The torso: pelvis to shoulders (y 0..3.05), a rib cage standing out over a belly sunk to the spine. Front is +z. */
const PROFILE: [number, number][] = [[0, 0.3], [0.25, 0.27], [0.6, 0.165], [1.0, 0.18], [1.3, 0.3], [1.7, 0.35], [2.1, 0.37], [2.5, 0.35], [2.8, 0.3], [3.05, 0.17]];
const radiusAt = (y: number) => {
  for (let i = 1; i < PROFILE.length; i++) {
    const [y1, r1] = PROFILE[i];
    const [y0, r0] = PROFILE[i - 1];
    if (y <= y1) {
      const u = (y - y0) / (y1 - y0);
      return r0 + (r1 - r0) * (u * u * (3 - 2 * u));
    }
  }
  return PROFILE[PROFILE.length - 1][1];
};
let torsoGeo: THREE.BufferGeometry | null = null;
const getTorsoGeo = () => {
  if (torsoGeo) return torsoGeo;
  const rows = 160;
  const cols = 120;
  const pos: number[] = [];
  const col: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let r = 0; r <= rows; r++) {
    const y = (r / rows) * 3.05;
    const R = radiusAt(y);
    for (let c = 0; c <= cols; c++) {
      const th = (c / cols) * Math.PI * 2;
      const fr = Math.cos(th); // 1 at the front
      const front = Math.max(0, fr);
      const side = Math.abs(Math.sin(th));
      let d = 0;
      // ribs: ridges sloping down towards the front, grooves between them
      const ribMask = smooth(1.12, 1.35, y) * (1 - smooth(2.55, 2.8, y)) * smooth(-0.35, 0.1, fr + 0.2) * (1 - Math.exp(-((Math.sin(th) / 0.07) ** 2)) * front);
      const ph = (y + 0.16 * front - 0.05) / 0.185;
      const rib = Math.pow(0.5 + 0.5 * Math.cos(ph * Math.PI * 2), 5);
      d += ribMask * (0.05 * rib - 0.026);
      // the bottom edge of the cage, flaring out over the sunken belly
      d += 0.025 * Math.exp(-(((y - 1.22 - 0.1 * (1 - front)) / 0.06) ** 2)) * smooth(-0.2, 0.6, fr);
      // the belly sucked in to the spine
      d -= 0.05 * front * front * Math.exp(-(((y - 0.8) / 0.32) ** 2));
      // sternum ridge, collarbone band
      d += 0.018 * Math.exp(-((Math.sin(th) / 0.06) ** 2)) * front * smooth(1.4, 1.7, y) * (1 - smooth(2.7, 2.9, y));
      d += 0.03 * Math.exp(-(((y - 2.85) / 0.06) ** 2)) * front * (0.4 + 0.6 * side);
      // the spine: a groove of knuckled bone down the back
      const back = Math.max(0, -fr);
      d -= 0.02 * Math.exp(-((Math.sin(th) / 0.12) ** 2)) * back;
      d += 0.022 * Math.exp(-((Math.sin(th) / 0.05) ** 2)) * back * Math.pow(0.5 + 0.5 * Math.cos((y / 0.21) * Math.PI * 2), 3);
      // shoulder blades
      for (const s of [-1, 1]) d += 0.035 * Math.exp(-(((Math.sin(th) - s * 0.55) / 0.2) ** 2) - (((y - 2.4) / 0.3) ** 2)) * back;
      const rr = R + d;
      pos.push(Math.sin(th) * rr, y, Math.cos(th) * rr * 0.7);
      const dark = Math.min(0.75, Math.max(0, -d * 16 + (d > 0.02 ? -0.1 : 0)));
      col.push(1 - dark, 1 - dark * 1.05, 1 - dark * 1.05);
      uv.push(c / cols * 2, y / 3.05 * 3);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = r * (cols + 1) + c;
      const b = a + cols + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  torsoGeo = g;
  return g;
};
const sculptSkin = () => m('pret-sculpt', () => new THREE.MeshStandardMaterial({map: skinTex(), bumpMap: wrinkleTex(), bumpScale: 0.25, roughness: 0.72, color: '#c8c0b8', vertexColors: true}));

/** A huge bony hand: a narrow palm and four long jointed fingers plus a thumb, black-nailed. curl 0..1. */
const Hand: React.FC<{curl: number; spread?: number; t: number; side: 1 | -1}> = ({curl, spread = 1, t, side}) => {
  const fingers = [-0.135, -0.045, 0.045, 0.135];
  return (
    <group>
      {/* palm: flat, the tendons standing out */}
      <mesh geometry={ball} material={skin()} scale={[0.2, 0.34, 0.07]} position={[0, -0.3, 0]} castShadow />
      {fingers.map((x, i) => {
        const len = [0.42, 0.5, 0.48, 0.38][i];
        const c = curl * (0.9 + 0.15 * Math.sin(t * 0.7 + i)) + 0.08 * Math.sin(t * 1.3 + i * 1.7);
        const a0: V3 = [x * 1.1, -0.6, 0];
        const dir = (k: number) => rot([x * 0.25 * spread, -1, 0], -c * (0.55 + k * 0.25));
        const p1 = add(a0, scl(dir(0), len));
        const p2 = add(p1, scl(dir(1), len * 0.8));
        const p3 = add(p2, scl(dir(2), len * 0.6));
        return (
          <group key={i}>
            <Seg a={[x * 0.9, -0.42, 0]} b={a0} r0={0.035} r1={0.04} />
            <Seg a={a0} b={p1} r0={0.04} r1={0.032} />
            <mesh geometry={ballLo} material={bone()} scale={0.046} position={a0} />
            <mesh geometry={ballLo} material={bone()} scale={0.04} position={p1} />
            <Seg a={p1} b={p2} r0={0.032} r1={0.026} />
            <mesh geometry={ballLo} material={bone()} scale={0.032} position={p2} />
            <Seg a={p2} b={p3} r0={0.026} r1={0.012} />
            {/* the long black nail */}
            <Seg a={p3} b={add(p3, scl(dir(2.6), 0.16))} r0={0.018} r1={0.004} mat={nail()} />
          </group>
        );
      })}
      {/* thumb */}
      <Seg a={[side * 0.17, -0.25, 0.04]} b={[side * 0.3, -0.48, 0.12 + curl * 0.08]} r0={0.045} r1={0.035} />
      <Seg a={[side * 0.3, -0.48, 0.12 + curl * 0.08]} b={[side * 0.32, -0.7, 0.2 + curl * 0.12]} r0={0.035} r1={0.015} />
    </group>
  );
};

/** Its face, on the front of a small elongated skull (+z forward). Size about 0.9 m tall. */
const Head: React.FC<{t: number; eyes: number; strain: number}> = ({t, eyes, strain}) => {
  const pupil = 0.024 + 0.004 * Math.sin(t * 2.1);
  return (
    <group>
      <mesh geometry={getHeadGeo()} material={sculptSkin()} castShadow receiveShadow />
      {[EYE_L, EYE_R].map((e, i) => (
        <group key={i}>
          {/* deep in each socket: a wet dark eye, a pin of red light */}
          <mesh geometry={ballLo} material={wet()} scale={[0.034, 0.03, 0.02]} position={onHead(e, 0.16)} />
          <mesh geometry={ballLo} material={eyeGlow(eyes)} scale={pupil} position={onHead(e, 0.11)} />
          <pointLight position={onHead(e, 0.02)} intensity={0.25 * eyes} distance={0.4} decay={2} color="#ff2a12" />
        </group>
      ))}
      {/* the hole of the mouth, a pinprick, straining */}
      <mesh geometry={ballLo} material={dark()} scale={0.005 + 0.002 * strain} position={onHead(MOUTH, -0.02)} />
      {/* thin shrivelled ears, tendons down the jaw */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh geometry={ball} material={skin()} scale={[0.018, 0.1, 0.055]} position={[s * 0.245, -0.03, -0.02]} rotation={[0.2, s * 0.3, 0]} />
          <Seg a={onHead([s * 0.55, -0.35, 0.7], -0.01)} b={onHead([s * 0.25, -0.85, 0.45], -0.01)} r0={0.012} r1={0.008} />
        </group>
      ))}
      {/* lank strands of hair from the crown */}
      {Array.from({length: 18}, (_, k) => {
        const a = Math.PI * 0.45 + (k / 17) * Math.PI * 1.1; // sides and back only, never over the face
        const root: V3 = [Math.sin(a) * 0.24, 0.36 - Math.abs(Math.cos(a)) * 0.06, Math.cos(a) * 0.26 - 0.08];
        const sway = Math.sin(t * 0.8 + k) * 0.06;
        const len = 0.9 + hash(k * 3.1) * 1.2;
        const pts = Array.from({length: 6}, (_, i) => {
          const u = i / 5;
          return new THREE.Vector3(root[0] * (1 + u * 0.5) + sway * u * u, root[1] - len * u, root[2] * (1 + 0.3 * u) - 0.05 * u + sway * u * 0.5);
        });
        return (
          <mesh key={k} material={hairMat()} castShadow>
            <tubeGeometry args={[new THREE.CatmullRomCurve3(pts), 12, 0.005 + hash(k) * 0.004, 5, false]} />
          </mesh>
        );
      })}
    </group>
  );
};

export type PretPose = {
  walk?: number; // walk phase (radians); 0 standing
  stride?: number;
  hunch?: number; // torso pitch forward
  neckBend?: number; // how far the long neck bends forward (0 straight up)
  headPitch?: number; // + looks down
  headYaw?: number;
  armL?: number; // shoulder pitch: - raises forward
  armR?: number;
  elbowL?: number; // - bends forward/up
  elbowR?: number;
  outL?: number;
  outR?: number;
  curl?: number;
  kneel?: number; // 0 standing, 1 crouched low on its haunches
  eyes?: number; // eye glow 0..1
  strain?: number; // the tiny mouth straining open
  t: number;
};

export const LEG = 6.0;
export const TORSO = 3.0;
export const NECK = 3.6;

/** Where its head is (world, before group transform), for cameras: depends on the pose. */
export const headLocal = (p: PretPose): V3 => {
  const kneel = p.kneel ?? 0;
  const hip = LEG * (1 - 0.55 * kneel);
  const hunch = (p.hunch ?? 0.22) + kneel * 0.3;
  const chest = add([0, hip, 0], rot([0, TORSO, 0], hunch));
  const bend = p.neckBend ?? 0.55;
  const neckEnd = add(chest, rot([0, NECK, 0], hunch + bend));
  return add(neckEnd, rot([0, 0.45, 0.1], p.headPitch ?? 0.3));
};

export const Pret: React.FC<{position?: V3; rotationY?: number; scale?: number; pose: PretPose; silhouette?: boolean}> = ({position = [0, 0, 0], rotationY = 0, scale = 1, pose}) => {
  const t = pose.t;
  const walk = pose.walk ?? 0;
  const stride = pose.stride ?? 0.32;
  const kneel = pose.kneel ?? 0;
  const hip = LEG * (1 - 0.55 * kneel) + (walk ? Math.abs(Math.sin(walk)) * 0.12 - 0.08 : 0);
  const hunch = (pose.hunch ?? 0.22) + kneel * 0.3;
  const breathe = Math.sin(t * 0.9) * 0.02;

  // legs: thigh then shin, a knotted knee between
  const legs = [-1, 1].map((s) => {
    const ph = walk ? Math.sin(walk + (s > 0 ? 0 : Math.PI)) : 0;
    const thighA = -ph * stride - kneel * 1.6;
    const kneeB = (walk ? Math.max(0, Math.cos(walk + (s > 0 ? 0 : Math.PI))) * 0.55 : 0) + kneel * 2.6;
    const top: V3 = [s * 0.26, hip, 0];
    const knee = add(top, rot([0, -LEG / 2, 0], thighA));
    const foot = add(knee, rot([0, -LEG / 2, 0], thighA + kneeB));
    return {s, top, knee, foot, toeYaw: s * 0.15};
  });

  const chestBase: V3 = [0, hip, 0];
  const chest = add(chestBase, rot([0, TORSO, 0], hunch));
  const shoulderY = rot([0, TORSO - 0.25, 0], hunch);
  const bend = pose.neckBend ?? 0.55;
  const neckMid = add(chest, rot([0, NECK * 0.5, 0], hunch + bend * 0.45));
  const neckEnd = add(chest, rot([0, NECK, 0], hunch + bend));
  const sway = Math.sin(t * 0.6) * 0.05;

  const arms = [-1, 1].map((s) => {
    const a = (s < 0 ? pose.armL : pose.armR) ?? 0.08;
    const e = (s < 0 ? pose.elbowL : pose.elbowR) ?? -0.1;
    const out = (s < 0 ? pose.outL : pose.outR) ?? 0.1;
    const swing = walk ? Math.sin(walk + (s > 0 ? Math.PI : 0)) * 0.18 : 0;
    const sh = add(chestBase, add(shoulderY, [s * 0.6, 0, 0]));
    const elbow = add(sh, rot([0, -2.8, 0], a + swing + hunch * 0.3, 0, s * out));
    const wrist = add(elbow, rot([0, -2.6, 0], a + swing + e + hunch * 0.3, 0, s * out * 0.6));
    return {s, sh, elbow, wrist, pitch: a + swing + e + hunch * 0.3, roll: s * out * 0.6};
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      {/* legs */}
      {legs.map(({s, top, knee, foot, toeYaw}) => (
        <group key={s}>
          <Seg a={top} b={knee} r0={0.2} r1={0.13} />
          <mesh geometry={ball} material={bone()} scale={[0.21, 0.24, 0.21]} position={knee} castShadow />
          <Seg a={knee} b={foot} r0={0.12} r1={0.08} />
          {/* the shin bone ridge */}
          <Seg a={add(knee, [0, -0.3, 0.12])} b={add(foot, [0, 0.4, 0.08])} r0={0.05} r1={0.04} mat={bone()} />
          {/* foot: long and bony, toes splayed */}
          <group position={foot} rotation={[0, toeYaw, 0]}>
            <mesh geometry={ball} material={bone()} scale={[0.14, 0.14, 0.16]} position={[0, 0.05, -0.06]} castShadow />
            <mesh geometry={ball} material={skin()} scale={[0.16, 0.07, 0.42]} position={[0, -0.02, 0.28]} castShadow receiveShadow />
            {[-0.1, -0.035, 0.035, 0.1].map((x, k) => (
              <Seg key={k} a={[x, -0.03, 0.6]} b={[x * 1.3, -0.07, 0.86 - Math.abs(x)]} r0={0.03} r1={0.02} />
            ))}
          </group>
        </group>
      ))}
      {/* pelvis: the hip bones sticking out */}
      <mesh geometry={ball} material={skin()} scale={[0.36, 0.3, 0.22]} position={[0, hip + 0.1, 0]} castShadow />
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={ball} material={bone()} scale={[0.12, 0.08, 0.1]} position={[s * 0.32, hip + 0.3, 0.1]} rotation={[0, 0, s * 0.5]} />
      ))}
      {/* torso: sculpted -- ribs standing out, the belly sunk to the spine */}
      <group position={chestBase} rotation={[hunch, 0, 0]}>
        <mesh geometry={getTorsoGeo()} material={sculptSkin()} scale={[1 + breathe, 1, 1 + breathe * 1.5]} castShadow receiveShadow />
        {/* collarbones and shoulder knobs */}
        {[-1, 1].map((s) => (
          <group key={s}>
            <Seg a={[s * 0.04, 2.86, 0.2]} b={[s * 0.56, 2.8, 0.02]} r0={0.04} r1={0.04} mat={bone()} />
            <mesh geometry={ball} material={bone()} scale={[0.15, 0.14, 0.15]} position={[s * 0.6, TORSO - 0.22, 0]} castShadow />
            <Seg a={[s * 0.3, 2.95, 0]} b={[s * 0.58, 2.8, 0]} r0={0.09} r1={0.12} />
          </group>
        ))}
      </group>
      {/* arms: long and thin, elbows like knots, the hands huge */}
      {arms.map(({s, sh, elbow, wrist, pitch, roll}) => (
        <group key={s}>
          <Seg a={sh} b={elbow} r0={0.12} r1={0.085} />
          <mesh geometry={ball} material={bone()} scale={0.12} position={elbow} castShadow />
          <Seg a={elbow} b={wrist} r0={0.08} r1={0.055} />
          <group position={wrist} rotation={[pitch, 0, roll]} scale={1.45}>
            <Hand curl={pose.curl ?? 0.35} t={t} side={s as 1 | -1} />
          </group>
        </group>
      ))}
      {/* the neck: impossibly long and thin, the windpipe and tendons standing out, ridged with vertebrae */}
      <Seg a={chest} b={neckMid} r0={0.16} r1={0.12} />
      <Seg a={neckMid} b={neckEnd} r0={0.12} r1={0.1} />
      {Array.from({length: 14}, (_, k) => {
        const u = k / 13;
        const p = u < 0.5 ? add(chest, scl(add(neckMid, scl(chest, -1)), u * 2)) : add(neckMid, scl(add(neckEnd, scl(neckMid, -1)), (u - 0.5) * 2));
        const back = rot([0, 0, -0.11 + u * 0.02], hunch + bend * u);
        return <mesh key={k} geometry={ballLo} material={bone()} scale={[0.065, 0.055, 0.06]} position={add(p, back)} />;
      })}
      {[-1, 1].map((s) => (
        <Seg key={s} a={add(chest, [s * 0.12, -0.1, 0.12])} b={add(neckMid, [s * 0.05, 0, 0.12])} r0={0.04} r1={0.03} />
      ))}
      {/* the head */}
      <group position={neckEnd} rotation={[(pose.headPitch ?? 0.3) + sway * 0.4, (pose.headYaw ?? 0) + sway, sway * 0.5]}>
        <group position={[0, 0.45, 0.1]} scale={1.5}>
          <Head t={t} eyes={pose.eyes ?? 0.8} strain={pose.strain ?? 0} />
        </group>
      </group>
    </group>
  );
};

export const _keep = {lerp, capsule};
