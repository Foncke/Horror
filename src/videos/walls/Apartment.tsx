import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {Character} from '../../three/Character';
import {Box, Spot, glow, std, woodTrim} from '../../three/Common';
import {CRACK_AREA, FaceKind, boardsTexture, brickTexture, canTexture, canvasTexture, cityTexture, crackTexture, damaskTexture, heldPhotoTexture, paintingTexture, sleepPhotoTexture} from '../../three/textures';
import {clamp, easeInOut, hash, lerp} from '../../lib/timeline';
import {BED, ORIGIN, STRIKES, SetId, ShotId, blows, cue, isPhoto, shotStart, wallOpen} from './cues';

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
  edge: () => std('#a39a88', 1),
};

/** A plane of wallpaper on a wall (local +z faces into the room). */
const Paper: React.FC<{w: number; h: number; position: V3; rotationY?: number; origin?: [number, number]}> = ({w, h, position, rotationY = 0, origin}) => {
  const ou = origin?.[0];
  const ov = origin?.[1];
  const m = useMemo(() => {
    const tex = damaskTexture().clone();
    tex.needsUpdate = true;
    tex.repeat.set(w / 1.4, h / 1.9);
    // where the pattern starts, in wall coordinates, so the pieces of a broken wall line up
    if (ou !== undefined && ov !== undefined) tex.offset.set(ou / 1.4, ov / 1.9);
    return std('#ffffff', 0.92, 0, {map: tex});
  }, [w, h, ou, ov]);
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

/** A soft, ragged puff of plaster dust. */
const puffTex = () =>
  canvasTexture('walls-puff', 128, 128, (ctx, w, h) => {
    for (let i = 0; i < 7; i++) {
      const x = w / 2 + Math.cos(i * 2.4) * w * 0.12;
      const y = h / 2 + Math.sin(i * 2.4) * h * 0.12;
      const g = ctx.createRadialGradient(x, y, 0, x, y, w * 0.32);
      g.addColorStop(0, 'rgba(255,255,255,0.32)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  });

/** A soft white burst for a camera flash. */
const flashTex = () =>
  canvasTexture('walls-flash', 256, 256, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.08, 'rgba(255,252,240,0.95)');
    g.addColorStop(0.25, 'rgba(255,240,210,0.35)');
    g.addColorStop(1, 'rgba(255,230,190,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // a thin horizontal streak, as old lenses make
    const s = ctx.createLinearGradient(0, 0, w, 0);
    s.addColorStop(0, 'rgba(255,245,220,0)');
    s.addColorStop(0.5, 'rgba(255,245,220,0.5)');
    s.addColorStop(1, 'rgba(255,245,220,0)');
    ctx.fillStyle = s;
    ctx.fillRect(0, h / 2 - 2, w, 4);
  });

// ================================================================== bedroom + the room inside the wall
const W = 4.2; // x -2.1 .. 2.1
const D = 4.6; // z -2.3 .. 2.3
const H = 2.7;
const HOLE = {z0: -0.32, z1: 0.52, y0: 0.22, y1: 1.98};

/** Cracks over one rectangle of the left wall (u along the wall, y up), cut from the one big crack picture. */
const crackMats = new Map<string, THREE.Material>();
const crackMat = (stage: number, u0: number, u1: number, y0: number, y1: number) => {
  const key = `${stage}:${u0.toFixed(3)}:${u1.toFixed(3)}:${y0.toFixed(3)}:${y1.toFixed(3)}`;
  let m = crackMats.get(key);
  if (!m) {
    const A = CRACK_AREA;
    const tex = crackTexture(stage).clone();
    tex.needsUpdate = true;
    tex.repeat.set((u1 - u0) / (A.u1 - A.u0), (y1 - y0) / (A.y1 - A.y0));
    tex.offset.set((u0 - A.u0) / (A.u1 - A.u0), (y0 - A.y0) / (A.y1 - A.y0));
    m = new THREE.MeshStandardMaterial({map: tex, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1});
    crackMats.set(key, m);
  }
  return m;
};

/** One papered rectangle of the left wall (u along the wall = -z, facing +x), with its share of the cracks. */
const WallRect: React.FC<{u0: number; u1: number; y0: number; y1: number; crack: number}> = ({u0, u1, y0, y1, crack}) => {
  const x = -W / 2;
  const A = CRACK_AREA;
  const overlaps = crack > 0 && u1 > A.u0 && u0 < A.u1 && y1 > A.y0 && y0 < A.y1;
  return (
    <>
      <Paper w={u1 - u0} h={y1 - y0} position={[x, (y0 + y1) / 2, -(u0 + u1) / 2]} rotationY={Math.PI / 2} origin={[u0, y0]} />
      {overlaps && (
        <mesh position={[x + 0.002, (y0 + y1) / 2, -(u0 + u1) / 2]} rotation={[0, Math.PI / 2, 0]} material={crackMat(crack, u0, u1, y0, y1)}>
          <planeGeometry args={[u1 - u0, y1 - y0]} />
        </mesh>
      )}
    </>
  );
};

// the hole area is split into tiles of plaster that the blows knock out
const TILE_COLS = 4;
const TILE_ROWS = 8;
const tiles = Array.from({length: TILE_COLS * TILE_ROWS}, (_, i) => {
  const c = i % TILE_COLS;
  const r = Math.floor(i / TILE_COLS);
  const tw = (HOLE.z1 - HOLE.z0) / TILE_COLS;
  const th = (HOLE.y1 - HOLE.y0) / TILE_ROWS;
  const u0 = HOLE.z0 + c * tw;
  const y0 = HOLE.y0 + r * th;
  const uc = u0 + tw / 2;
  const yc = y0 + th / 2;
  // which blow knocks it out: the nearest to the impact go first
  const dn = Math.hypot((uc - CRACK_AREA.cu) / ((HOLE.z1 - HOLE.z0) / 2), (yc - CRACK_AREA.cy) / ((HOLE.y1 - HOLE.y0) / 2));
  const blow = dn < 0.34 ? 0 : dn < 0.78 ? 1 : 2;
  return {u0, u1: u0 + tw, y0, y1: y0 + th, uc, yc, tw, th, at: STRIKES[blow] + hash(i * 1.7) * 0.05};
});

/** Where a knocked-out piece of plaster is, `age` seconds after the blow (it falls, then lies on the floor). */
const chunkAt = (i: number, age: number, uc: number, yc: number) => {
  const r1 = hash(i * 3.1);
  const r2 = hash(i * 5.7);
  const r3 = hash(i * 7.3);
  const out = r1 < 0.3; // most fall into the cavity, some into the bedroom
  const vx = out ? 0.3 + r2 * 0.3 : -(0.12 + r2 * 0.22);
  const vy = out ? 0.3 + r3 * 0.4 : 0.05 + r3 * 0.2;
  const vz = (r3 - 0.5) * 0.5;
  const restY = 0.045;
  const land = (vy + Math.sqrt(vy * vy + 2 * 4.9 * (yc - restY))) / 9.8;
  const a = Math.min(age, land);
  const x = -W / 2 - 0.06 + vx * a;
  return {
    pos: [Math.max(-2.33, x), Math.max(restY, yc + vy * a - 4.9 * a * a), -(uc) + vz * a] as V3,
    rot: [(r2 - 0.5) * 9 * a + (age >= land ? 0 : 0), (r3 - 0.5) * 6 * a, (r1 - 0.5) * 8 * a] as V3,
    landed: age >= land,
    out,
  };
};

/** The ragged edge of the broken hole: plaster shards, broken lath, a few flaps of torn wallpaper. */
const RaggedEdge: React.FC = () => {
  const x = -W / 2;
  const plaster = useMemo(() => [std('#d9d2c4', 0.95), std('#cdc5b5', 1), std('#e2dccf', 0.9)], []);
  const lath = useMemo(() => std('#7a5e40', 0.95), []);
  const paperBack = useMemo(() => std('#cfc6b2', 0.95, 0, {side: THREE.DoubleSide}), []);
  const shards: {p: V3; s: V3; r: number}[] = [];
  const laths: {p: V3; l: number}[] = [];
  // left and right edges (u = z0 / z1), top and bottom (y = y1 / y0)
  for (let i = 0; i < 16; i++) {
    const y = lerp(HOLE.y0 + 0.04, HOLE.y1 - 0.04, (i + hash(i * 2.3) * 0.6) / 16);
    for (const side of [0, 1]) {
      const u = side === 0 ? HOLE.z0 : HOLE.z1;
      const into = (side === 0 ? 1 : -1) * (0.015 + hash(i * 4.1 + side) * 0.05);
      shards.push({p: [x - 0.05, y, -(u + into / 2)], s: [0.1 - hash(i + side) * 0.05, 0.05 + hash(i * 3 + side) * 0.08, Math.abs(into) + 0.03], r: (hash(i * 6 + side) - 0.5) * 1.2});
      if (i % 2 === 0) {
        const l = 0.03 + hash(i * 9.1 + side) * 0.11;
        laths.push({p: [x - 0.105, y + 0.02, -(u + (side === 0 ? 1 : -1) * l / 2)], l});
      }
    }
  }
  for (let i = 0; i < 7; i++) {
    const u = lerp(HOLE.z0 + 0.06, HOLE.z1 - 0.06, (i + 0.5) / 7);
    for (const side of [0, 1]) {
      const y = side === 0 ? HOLE.y0 : HOLE.y1;
      const into = (side === 0 ? 1 : -1) * (0.015 + hash(i * 5.3 + side * 7) * 0.05);
      shards.push({p: [x - 0.05, y + into / 2, -u], s: [0.1 - hash(i * 2 + side) * 0.05, Math.abs(into) + 0.03, 0.06 + hash(i * 8 + side) * 0.08], r: (hash(i * 4 + side) - 0.5) * 1.0});
    }
  }
  return (
    <group>
      {shards.map((sh, i) => (
        <mesh key={`sh${i}`} position={sh.p} rotation={[sh.r, 0, 0]} material={plaster[i % 3]} castShadow receiveShadow>
          <boxGeometry args={sh.s} />
        </mesh>
      ))}
      {laths.map((l, i) => (
        <Box key={`la${i}`} size={[0.012, 0.03, l.l]} position={l.p} rotation={[0, 0, (hash(i * 3.3) - 0.5) * 0.2]} material={lath} />
      ))}
      {/* torn wallpaper curling away from the edge */}
      {[[HOLE.z0, 1.55, 1], [HOLE.z1, 0.75, -1], [HOLE.z1, 1.7, -1], [HOLE.z0, 0.5, 1]].map(([u, y, d], i) => (
        <mesh key={`tp${i}`} position={[x + 0.03, y, -(u + d * 0.03)]} rotation={[0, Math.PI / 2 + d * 0.9, (hash(i) - 0.5) * 0.5]} material={paperBack}>
          <planeGeometry args={[0.07, 0.11]} />
        </mesh>
      ))}
    </group>
  );
};

/** The left wall (faces +x into the room). Whole until the first blow; then cracked, holed, and broken open. */
const LeftWall: React.FC<{t: number; photo: boolean; shot: ShotId}> = ({t, photo, shot}) => {
  const x = -W / 2;
  const n = photo ? 3 : blows(t);
  const open = photo || wallOpen(t);
  if (n === 0)
    return (
      <>
        <WallRect u0={-D / 2} u1={D / 2} y0={0} y1={H} crack={0} />
        <Trims len={D} h={H} position={[x, 0, 0]} rotationY={Math.PI / 2} />
      </>
    );
  // the wall round the hole, in four pieces
  const pieces: [number, number, number, number][] = [
    [-D / 2, HOLE.z0, 0, H],
    [HOLE.z1, D / 2, 0, H],
    [HOLE.z0, HOLE.z1, 0, HOLE.y0],
    [HOLE.z0, HOLE.z1, HOLE.y1, H],
  ];
  return (
    <>
      {pieces.map(([a, b, y0, y1], i) => (
        <WallRect key={i} u0={a} u1={b} y0={y0} y1={y1} crack={n} />
      ))}
      <Trims len={D / 2 + HOLE.z0} h={H} position={[x, 0, -(-D / 2 + HOLE.z0) / 2]} rotationY={Math.PI / 2} />
      <Trims len={D / 2 - HOLE.z1} h={H} position={[x, 0, -(HOLE.z1 + D / 2) / 2]} rotationY={Math.PI / 2} />
      {/* the plaster in the hole: whole tiles until their blow, then falling pieces, then rubble */}
      {tiles.map((tl, i) => {
        if (!photo && t < tl.at)
          return (
            <group key={i}>
              <WallRect u0={tl.u0} u1={tl.u1} y0={tl.y0} y1={tl.y1} crack={n} />
              <Box size={[0.11, tl.th, tl.tw]} position={[x - 0.062, tl.yc, -tl.uc]} material={mats.plaster()} cast={false} />
            </group>
          );
        if (photo) return null; // the photo is from long before the police: no fallen plaster
        const c = chunkAt(i, t - tl.at, tl.uc, tl.yc);
        // pieces that fall into the cavity drop out of sight behind the foot of the wall (none left on the mattress)
        if (!c.out && c.pos[1] < HOLE.y0 - 0.06) return null;
        // the big pieces on the floor are only in the breach itself; later shots look down past them through the hole
        if (c.landed && !['breach', 'room'].includes(shot)) return null;
        const sc = 0.55 + hash(i * 2.9) * 0.3;
        return (
          <group key={i} position={c.pos} rotation={c.rot} scale={[1, sc, sc]}>
            <Box size={[0.1, tl.th * 0.9, tl.tw * 0.9]} material={mats.plaster()} />
            <mesh position={[0.051, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={mats.wallpaper()}>
              <planeGeometry args={[tl.tw * 0.9, tl.th * 0.9]} />
            </mesh>
          </group>
        );
      })}
      {open && <RaggedEdge />}
      {/* the thickness of the broken wall round the hole */}
      {open && (
        <>
          {[-HOLE.z0 + 0.02, -HOLE.z1 - 0.02].map((z, i) => (
            <Box key={i} size={[0.12, HOLE.y1 - HOLE.y0, 0.04]} position={[x - 0.07, (HOLE.y0 + HOLE.y1) / 2, z]} material={mats.edge()} />
          ))}
          <Box size={[0.12, 0.04, HOLE.z1 - HOLE.z0 + 0.08]} position={[x - 0.07, HOLE.y1 + 0.02, -(HOLE.z0 + HOLE.z1) / 2]} material={mats.edge()} />
          <Box size={[0.12, 0.04, HOLE.z1 - HOLE.z0 + 0.08]} position={[x - 0.07, HOLE.y0 - 0.02, -(HOLE.z0 + HOLE.z1) / 2]} material={mats.edge()} />
        </>
      )}
      {/* plaster rubble and dust on the floor below the hole, more with each blow */}
      {Array.from({length: 18}, (_, i) =>
        i % 3 < n ? (
          <mesh key={`r${i}`} position={[x + 0.12 + hash(i * 1.3) * 0.45, 0.02, -lerp(HOLE.z0 - 0.15, HOLE.z1 + 0.15, hash(i * 2.9))]} rotation={[hash(i) * 3, hash(i * 4) * 3, hash(i * 6) * 3]} material={mats.plaster()}>
            <boxGeometry args={[0.04 + hash(i * 8) * 0.07, 0.025, 0.04 + hash(i * 9) * 0.06]} />
          </mesh>
        ) : null,
      )}
      <mesh position={[x + 0.4, 0.004, -(HOLE.z0 + HOLE.z1) / 2]} rotation={[-Math.PI / 2, 0, 0]} material={std('#d9d2c4', 1, 0, {transparent: true, opacity: 0.12 * n, depthWrite: false})}>
        <circleGeometry args={[0.55, 32]} />
      </mesh>
    </>
  );
};

/** Plaster dust bursting out at each blow, and small bits flying into the room. */
const BreachFx: React.FC<{t: number}> = ({t}) => {
  const dust = useMemo(() => Array.from({length: 42}, () => new THREE.SpriteMaterial({map: puffTex(), color: new THREE.Color('#6d675c'), transparent: true, depthWrite: false})), []);
  return (
    <group>
      {STRIKES.map((st, k) => {
        const age = t - st;
        if (age < 0 || age > 2.4) return null;
        const big = k === 2 ? 1.6 : 1;
        return (
          <group key={k}>
            {Array.from({length: 14}, (_, i) => {
              const a = age / 2.4;
              const ang = (hash(i * 3.7 + k) - 0.5) * 2.4;
              const dist = (0.15 + hash(i * 1.9 + k) * 0.55) * big * (1 - (1 - Math.min(1, age / 0.9)) ** 3);
              const r = (0.18 + hash(i * 5.1 + k) * 0.2 + age * 0.35) * big;
              const m = dust[k * 14 + i];
              m.opacity = 0.5 * (1 - a) ** 1.6;
              m.rotation = hash(i * 9.9 + k) * 6 + age * 0.3;
              return (
                <sprite key={i} position={[-W / 2 + 0.05 + Math.cos(ang) * dist * 0.8, CRACK_AREA.cy + Math.sin(ang) * dist * 0.6 - age * 0.25, -CRACK_AREA.cu + (hash(i * 7.7 + k) - 0.5) * 0.5 * big]} scale={[r, r, 1]} material={m} />
              );
            })}
            {Array.from({length: 10}, (_, i) => {
              const vx = 0.6 + hash(i * 2.2 + k * 9) * 1.2;
              const vy = 0.4 + hash(i * 3.3 + k * 9) * 1.4;
              const vz = (hash(i * 4.4 + k * 9) - 0.5) * 1.4;
              const y0 = CRACK_AREA.cy;
              const land = (vy + Math.sqrt(vy * vy + 2 * 4.9 * (y0 - 0.012))) / 9.8;
              const a = Math.min(age, land);
              const sz = 0.015 + hash(i * 6.6 + k) * 0.025;
              return (
                <mesh key={`b${i}`} position={[-W / 2 + 0.03 + vx * a, Math.max(0.012, y0 + vy * a - 4.9 * a * a), -CRACK_AREA.cu + vz * a]} rotation={[a * 14, a * 9, 0]} material={mats.plaster()}>
                  <boxGeometry args={[sz, sz * 0.7, sz]} />
                </mesh>
              );
            })}
          </group>
        );
      })}
    </group>
  );
};

/** The swing of the sledgehammer: shoulder pitch of both arms at time t (- raises forward/up). */
const swingPitch = (t: number) => {
  const REST = -1.15;
  const UP = -3.0;
  const HIT = -1.0;
  for (const st of STRIKES) {
    const p = t - st;
    if (p >= -0.42 && p < -0.1) return lerp(REST, UP, easeInOut((p + 0.42) / 0.32));
    if (p >= -0.1 && p < 0) return lerp(UP, HIT, ((p + 0.1) / 0.1) ** 2);
    if (p >= 0 && p < 0.23 && st !== STRIKES[2]) return lerp(HIT, REST, easeInOut(p / 0.23));
  }
  if (t >= STRIKES[2]) return lerp(HIT, -0.45, easeInOut(clamp((t - STRIKES[2] - 0.15) / 0.7)));
  return REST;
};

/** A sledgehammer gripped in both hands at the end of arms pitched by `b` (in the officer's own frame). */
const Sledge: React.FC<{b: number}> = ({b}) => {
  const L = 0.45; // arm reach once the arms are turned in to meet on the handle
  const hand: V3 = [0, 0.62 + 0.6 - L * Math.cos(b), -L * Math.sin(b)];
  const bh = b - 1.3; // the handle stands up from the fists
  const d: V3 = [0, -Math.cos(bh), -Math.sin(bh)];
  const at = (k: number): V3 => [hand[0] + d[0] * k, hand[1] + d[1] * k, hand[2] + d[2] * k];
  return (
    <group>
      <mesh position={at(0.25)} rotation={[bh, 0, 0]} material={std('#8a6a44', 0.7)} castShadow>
        <cylinderGeometry args={[0.017, 0.019, 0.7, 12]} />
      </mesh>
      <group position={at(0.6)} rotation={[bh, 0, 0]}>
        <Box size={[0.095, 0.095, 0.26]} material={std('#2b2c30', 0.35, 0.8)} />
        {[-1, 1].map((e) => (
          <Box key={e} size={[0.1, 0.1, 0.02]} position={[0, 0, e * 0.13]} material={std('#4a4b50', 0.3, 0.9)} cast={false} />
        ))}
      </group>
    </group>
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
              <meshStandardMaterial map={i === 9 ? heldPhotoTexture() : sleepPhotoTexture(p.v)} roughness={0.5} />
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
  const lightsUp = t >= shotStart('breach') && !photo; // the police have switched the ceiling light on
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
  const beams = ['room', 'mattress', 'silent', 'pickup', 'sir', 'another', 'date', 'eleven'].includes(shot) || (shot === 'breach' && t >= cue.breach + 0.25);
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
      {shot === 'breach' && <Spot position={[-0.9, 1.6, 0.9]} target={[-2.1, 1.25, -0.1]} angle={0.6} penumbra={1} intensity={2.2} color="#eef3ff" distance={5} decay={1.5} />}
      {/* her phone's glow when she calls */}
      {shot === 'police' && <pointLight position={[BED.her[0] - 0.35, 1.3, BED.her[2] - 0.2]} intensity={0.05} distance={0.7} decay={2} color="#cfe0ff" />}
      {/* the old photo's flash: hers, pointed at the hole */}
      {photo && <pointLight position={[-0.1, 1.6, -0.35]} intensity={0.7} distance={4} decay={1.6} color="#fff6e6" />}
      {photo && <Spot position={[-2.6, 1.4, -0.3]} target={[-0.45, 1.35, -0.3]} angle={0.3} penumbra={0.9} intensity={2.6} color="#fff3e0" distance={6} decay={1.4} />}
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
      <LeftWall t={t} photo={photo} shot={shot} />
      {['breach', 'room'].includes(shot) && <BreachFx t={t} />}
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
        <mesh position={[0, 0, 0.012]}>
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
        <group position={[-0.45, 0, -0.3]} rotation={[0, -Math.PI / 2 - 0.1, 0]}>
          <Character outfit="tenant" face="stare" faceHi armR={-2.12} armL={-2.12} armROut={-0.38} armLOut={-0.38} headRoll={0.08} breathe={0} />
          {/* an instant camera held to her eye: body, lens, viewfinder, and the flash firing */}
          <group position={[-0.02, 1.46, 0.4]}>
            <Box size={[0.17, 0.11, 0.08]} material={std('#2a2a2e', 0.45)} />
            <Box size={[0.17, 0.03, 0.082]} position={[0, -0.04, 0]} material={std('#b8b2a6', 0.5)} cast={false} />
            <mesh position={[-0.02, -0.005, 0.045]} rotation={[Math.PI / 2, 0, 0]} material={std('#18181b', 0.3, 0.4)}>
              <cylinderGeometry args={[0.035, 0.038, 0.03, 24]} />
            </mesh>
            <mesh position={[-0.02, -0.005, 0.061]} material={std('#050507', 0.1, 0.6)}>
              <circleGeometry args={[0.024, 24]} />
            </mesh>
            <mesh position={[0.055, 0.03, 0.041]} material={std('#f4f2ec', 0.2, 0.1)}>
              <planeGeometry args={[0.04, 0.022]} />
            </mesh>
          </group>
        </group>
      )}
      {/* the two officers */}
      {['breach', 'silent', 'sir', 'another', 'date'].includes(shot) && (
        <>
          {shot === 'breach' ? (
            <group position={[-1.19, 0, -CRACK_AREA.cu]} rotation={[0, -Math.PI / 2, 0]}>
              <Character outfit="officer" face="tired" faceHi armR={swingPitch(t)} armL={swingPitch(t)} armROut={-0.55} armLOut={-0.55} headPitch={0.08} breathe={t * 0.6} />
              <Sledge b={swingPitch(t)} />
            </group>
          ) : (
            <group position={['silent', 'another', 'date'].includes(shot) ? [-1.3, 0, -0.32] : BED.cop1} rotation={[0, shot === 'sir' ? Math.PI / 2 + 0.6 : -Math.PI / 2 + 0.15, 0]}>
              <Character outfit="officer" face={['silent', 'sir', 'another', 'date'].includes(shot) ? 'stare' : 'tired'} faceHi armR={shot === 'sir' ? -1.75 : -1.1} armL={-0.2} breathe={t * 0.6} />
              {/* the photo, held up to show her */}
              {shot === 'sir' && (
                <group position={[0.2, 1.36, 0.42]} rotation={[0.1, -0.15, 0]}>
                  <mesh>
                    <planeGeometry args={[0.15, 0.175]} />
                    <meshStandardMaterial map={heldPhotoTexture()} roughness={0.5} />
                  </mesh>
                </group>
              )}
            </group>
          )}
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
      <Character outfit="tenant" face="laugh" faceHi armR={-1.2} armL={-1.2} breathe={t} />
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
/** Glass of a lit window: warm room light, curtains drawn to the sides, a blind part way down. */
const litWindowTex = (v: number) =>
  canvasTexture(`walls-window-lit-${v}`, 128, 192, (ctx, w, h) => {
    const tv = v === 3;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, tv ? '#5d7dc4' : '#ffd9a0');
    g.addColorStop(1, tv ? '#24345e' : '#b9763c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // a ceiling lamp's hot spot
    const r = ctx.createRadialGradient(w * 0.5, h * 0.25, 2, w * 0.5, h * 0.25, w * 0.7);
    r.addColorStop(0, tv ? 'rgba(170,200,255,0.5)' : 'rgba(255,240,200,0.6)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = r;
    ctx.fillRect(0, 0, w, h);
    // curtains
    ctx.fillStyle = ['rgba(90,30,24,0.85)', 'rgba(40,52,40,0.8)', 'rgba(70,50,30,0.8)', 'rgba(10,14,30,0.8)', 'rgba(110,80,60,0.75)'][v % 5];
    const cw = w * (0.16 + (v % 3) * 0.05);
    ctx.fillRect(0, 0, cw, h);
    ctx.fillRect(w - cw, 0, cw, h);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(cw * (i / 4), 0, 2, h);
      ctx.fillRect(w - cw + cw * (i / 4), 0, 2, h);
    }
    // a roller blind part way down
    if (v % 2 === 0) {
      ctx.fillStyle = 'rgba(230,214,180,0.92)';
      ctx.fillRect(0, 0, w, h * (0.15 + (v % 4) * 0.08));
    }
    // a lamp, a shelf: shapes inside
    ctx.fillStyle = 'rgba(40,20,10,0.35)';
    ctx.fillRect(w * 0.55, h * 0.62, w * 0.3, h * 0.38);
  });

/** Glass of a dark window: a faint reflection of the sky. */
const darkWindowTex = () =>
  canvasTexture('walls-window-dark', 64, 96, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#1c2438');
    g.addColorStop(0.45, '#0a0d16');
    g.addColorStop(0.55, '#141a2a');
    g.addColorStop(1, '#06070b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

/** Her window: lamp light through a thin curtain, and her shadow on it. */
const herWindowTex = () =>
  canvasTexture('walls-window-hers', 128, 192, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#ffe2b0');
    g.addColorStop(1, '#d08a48');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // folds of the sheer curtain
    for (let x = 0; x < w; x += 9) {
      ctx.fillStyle = `rgba(150,90,40,${0.12 + 0.1 * Math.sin(x * 0.7)})`;
      ctx.fillRect(x, 0, 4, h);
    }
    // her silhouette, soft, standing by the bed
    ctx.filter = 'blur(3px)';
    ctx.fillStyle = 'rgba(40,22,14,0.75)';
    ctx.beginPath();
    ctx.arc(w * 0.42, h * 0.42, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(w * 0.42, h * 0.72, 22, 42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(w * 0.42 - 18, h * 0.42, 36, 40);
    ctx.filter = 'none';
  });

/** A sash window set into the brick: reveal, stone lintel with keystone, sill, frame and glazing bars. */
const SashWindow: React.FC<{position: V3; lit?: number; hers?: boolean; stone: THREE.Material; frame: THREE.Material}> = ({position, lit, hers, stone, frame}) => {
  const w = 0.95;
  const h = 1.45;
  const glass = hers ? herWindowTex() : lit !== undefined ? litWindowTex(lit) : darkWindowTex();
  const on = hers || lit !== undefined;
  return (
    <group position={position}>
      {/* the reveal: a dark recess the glass sits back in */}
      <Box size={[w + 0.08, h + 0.08, 0.02]} position={[0, 0, -0.11]} material={std('#0d0c0b', 1)} cast={false} />
      {[-1, 1].map((s) => (
        <Box key={s} size={[0.04, h + 0.08, 0.12]} position={[s * (w / 2 + 0.02), 0, -0.05]} material={std('#3a2a22', 0.95)} cast={false} />
      ))}
      <mesh position={[0, 0, -0.095]}>
        <planeGeometry args={[w, h]} />
        {on ? (
          <meshStandardMaterial map={glass} emissiveMap={glass} emissive={new THREE.Color('#ffffff')} emissiveIntensity={hers ? 1.25 : 0.7} roughness={0.3} />
        ) : (
          <meshStandardMaterial map={glass} roughness={0.08} metalness={0.5} />
        )}
      </mesh>
      {/* frame, meeting rail, glazing bars */}
      {[-1, 1].map((s) => (
        <Box key={`v${s}`} size={[0.05, h, 0.04]} position={[s * (w / 2 - 0.025), 0, -0.08]} material={frame} cast={false} />
      ))}
      {[-1, 1].map((s) => (
        <Box key={`h${s}`} size={[w, 0.05, 0.04]} position={[0, s * (h / 2 - 0.025), -0.08]} material={frame} cast={false} />
      ))}
      <Box size={[w, 0.06, 0.05]} position={[0, 0.02, -0.075]} material={frame} cast={false} />
      <Box size={[0.025, h, 0.03]} position={[0, 0, -0.085]} material={frame} cast={false} />
      {[-1, 1].map((s) => (
        <Box key={`m${s}`} size={[w, 0.022, 0.03]} position={[0, s * h * 0.26, -0.085]} material={frame} cast={false} />
      ))}
      {/* lintel with keystone, and the sill */}
      <Box size={[w + 0.3, 0.16, 0.08]} position={[0, h / 2 + 0.1, 0.03]} material={stone} />
      <Box size={[0.16, 0.22, 0.1]} position={[0, h / 2 + 0.12, 0.05]} material={stone} />
      <Box size={[w + 0.24, 0.07, 0.18]} position={[0, -h / 2 - 0.05, 0.06]} material={stone} />
    </group>
  );
};

/** An iron fire escape down one bay: a landing at each floor and a ladder of stairs between them. */
const FireEscape: React.FC<{x: number; floors: number; fh: number}> = ({x, floors, fh}) => {
  const iron = useMemo(() => std('#18191c', 0.5, 0.7), []);
  const out = 0.85;
  return (
    <group position={[x, 0, 0]}>
      {Array.from({length: floors - 1}, (_, k) => {
        const f = k + 1;
        const y = f * fh + 0.02;
        const dir = f % 2 ? 1 : -1;
        return (
          <group key={f}>
            {/* landing: a grille floor on brackets, with a railing */}
            <Box size={[2.1, 0.04, out]} position={[0, y, out / 2 + 0.02]} material={iron} />
            {Array.from({length: 11}, (_, i) => (
              <Box key={`g${i}`} size={[0.012, 0.045, out - 0.04]} position={[-1.0 + i * 0.2, y + 0.005, out / 2 + 0.02]} material={iron} cast={false} />
            ))}
            {[-1, 1].map((s) => (
              <mesh key={`br${s}`} position={[s * 0.95, y - 0.3, 0.32]} rotation={[0.75, 0, 0]} material={iron}>
                <boxGeometry args={[0.03, 0.03, 0.8]} />
              </mesh>
            ))}
            <Box size={[2.1, 0.03, 0.03]} position={[0, y + 0.95, out]} material={iron} />
            <Box size={[2.1, 0.02, 0.02]} position={[0, y + 0.5, out]} material={iron} cast={false} />
            {[-1, 1].map((s) => (
              <Box key={`sr${s}`} size={[0.03, 0.03, out]} position={[s * 1.04, y + 0.95, out / 2]} material={iron} />
            ))}
            {Array.from({length: 12}, (_, i) => (
              <Box key={`p${i}`} size={[0.015, 0.95, 0.015]} position={[-1.04 + i * 0.189, y + 0.475, out]} material={iron} cast={false} />
            ))}
            {/* stairs down to the landing below (the lowest one ends in a drop ladder) */}
            {f > 1 ? (
              <group position={[dir * 0.2, y - fh / 2, out * 0.55]} rotation={[0, 0, dir * Math.atan2(fh, 1.5)]}>
                <Box size={[Math.hypot(fh, 1.5), 0.05, 0.04]} position={[0, 0, -0.2]} material={iron} />
                <Box size={[Math.hypot(fh, 1.5), 0.05, 0.04]} position={[0, 0, 0.2]} material={iron} />
                {Array.from({length: 11}, (_, i) => (
                  <Box key={`st${i}`} size={[0.03, 0.02, 0.4]} position={[-Math.hypot(fh, 1.5) / 2 + 0.15 + i * 0.27, 0.02, 0]} rotation={[0, 0, -dir * Math.atan2(fh, 1.5)]} material={iron} cast={false} />
                ))}
              </group>
            ) : (
              <group position={[0.7, y - 1.1, out - 0.1]}>
                {[-0.18, 0.18].map((dx) => (
                  <Box key={dx} size={[0.025, 1.6, 0.025]} position={[dx, 0, 0]} material={iron} />
                ))}
                {Array.from({length: 6}, (_, i) => (
                  <Box key={i} size={[0.36, 0.02, 0.02]} position={[0, -0.7 + i * 0.28, 0]} material={iron} cast={false} />
                ))}
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
};

/** A plain neighbouring block, darker, a few lights on. */
const Neighbour: React.FC<{x: number; w: number; floors: number; z: number; seed: number; brick: THREE.Material}> = ({x, w, floors, z, seed, brick}) => {
  const fh = 2.8;
  const cols = Math.max(2, Math.floor(w / 1.9));
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, (floors * fh) / 2, -3]} material={brick}>
        <boxGeometry args={[w, floors * fh, 6]} />
      </mesh>
      <Box size={[w + 0.2, 0.35, 0.3]} position={[0, floors * fh + 0.1, 0.05]} material={std('#2a2826', 0.9)} />
      {Array.from({length: floors}, (_, f) =>
        Array.from({length: cols}, (_, c) => {
          const lit = hash(seed + f * 7 + c * 3) > 0.78;
          const wx = -w / 2 + (c + 0.5) * (w / cols);
          return (
            <mesh key={`${f}-${c}`} position={[wx, f * fh + 1.5, 0.01]}>
              <planeGeometry args={[0.85, 1.3]} />
              {lit ? <meshStandardMaterial map={litWindowTex((f + c + seed) % 5)} emissiveMap={litWindowTex((f + c + seed) % 5)} emissive={new THREE.Color('#ffffff')} emissiveIntensity={0.45} /> : <meshStandardMaterial map={darkWindowTex()} roughness={0.1} metalness={0.5} />}
            </mesh>
          );
        }),
      )}
    </group>
  );
};

const Exterior: React.FC = () => {
  const floors = 5;
  const fh = 2.8;
  const BW = 9; // building width
  const brick = useMemo(() => {
    const tex = brickTexture().clone();
    tex.needsUpdate = true;
    tex.repeat.set(5, 9);
    return std('#ffffff', 0.95, 0, {map: tex});
  }, []);
  const darkBrick = useMemo(() => {
    const tex = brickTexture().clone();
    tex.needsUpdate = true;
    tex.repeat.set(4, 7);
    return std('#6f6a66', 0.95, 0, {map: tex});
  }, []);
  const stone = useMemo(() => std('#8f877a', 0.85), []);
  const frame = useMemo(() => std('#d9d4c8', 0.5), []);
  const bays = [-3.2, -1.15, 1.4, 3.3];
  return (
    <group>
      <Sky color="#060812" fog="#0a0c16" density={0.012} />
      <hemisphereLight args={['#33405c', '#0b0a08', 0.5]} />
      <Spot position={[-6, 18, 14]} target={[1, 8, 0]} angle={0.5} penumbra={1} intensity={90} color="#8ea2d6" distance={40} decay={1.1} />
      <Spot position={[4.5, 4.5, 6.5]} target={[3.5, 0, 5]} angle={0.75} penumbra={0.9} intensity={22} color="#ffc27a" distance={10} decay={1.4} />
      <Spot position={[0, 2.6, 1.2]} target={[0, 0, 1.6]} angle={0.9} penumbra={1} intensity={5} color="#ffd9a0" distance={5} decay={1.6} />
      {/* sky: stars and a hazy moon */}
      {Array.from({length: 60}, (_, i) => (
        <mesh key={i} position={[-14 + hash(i) * 30, 15 + hash(i * 2.3) * 14, -12]} material={glow('#e8ecff', 1.2)}>
          <sphereGeometry args={[0.025 + hash(i * 5) * 0.035, 6, 4]} />
        </mesh>
      ))}
      <mesh position={[-5.5, 24, -14]} material={glow('#dfe6ff', 1.6)}>
        <circleGeometry args={[0.9, 32]} />
      </mesh>
      {/* the wet street, the curb, the sidewalk */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 10]} receiveShadow material={std('#141518', 0.28, 0.35)}>
        <planeGeometry args={[60, 16]} />
      </mesh>
      {Array.from({length: 6}, (_, i) => (
        <Box key={`ln${i}`} size={[1.6, 0.005, 0.12]} position={[-12 + i * 5, 0.003, 9.5]} material={std('#8a8678', 0.7)} cast={false} />
      ))}
      <Box size={[60, 0.15, 0.25]} position={[0, 0.075, 4.45]} material={std('#6a665f', 0.9)} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.15, 2.2]} receiveShadow material={std('#4c4944', 0.9)}>
        <planeGeometry args={[60, 4.5]} />
      </mesh>
      {Array.from({length: 24}, (_, i) => (
        <Box key={`sl${i}`} size={[0.02, 0.003, 4.4]} position={[-24 + i * 2, 0.152, 2.2]} material={std('#2e2c29', 1)} cast={false} />
      ))}
      {/* the neighbours either side */}
      <Neighbour x={-BW / 2 - 3.6} w={7} floors={4} z={-0.4} seed={3} brick={darkBrick} />
      <Neighbour x={BW / 2 + 4.2} w={8} floors={6} z={-0.8} seed={11} brick={darkBrick} />
      {/* the building: brick body, stone base storey, corner pilasters, string courses */}
      <mesh position={[0, (floors * fh) / 2, -3]} material={brick}>
        <boxGeometry args={[BW, floors * fh, 6]} />
      </mesh>
      <Box size={[BW + 0.1, fh - 0.1, 0.1]} position={[0, (fh - 0.1) / 2, 0.03]} material={std('#6c665d', 0.9)} />
      {Array.from({length: 6}, (_, i) => (
        <Box key={`rs${i}`} size={[BW + 0.12, 0.025, 0.11]} position={[0, 0.35 + i * 0.42, 0.04]} material={std('#3a3631', 1)} cast={false} />
      ))}
      {[-1, 1].map((s) => (
        <Box key={`pl${s}`} size={[0.45, floors * fh, 0.16]} position={[s * (BW / 2 - 0.2), (floors * fh) / 2, 0.06]} material={std('#7c7468', 0.85)} />
      ))}
      {Array.from({length: floors - 1}, (_, f) => (
        <Box key={`sc${f}`} size={[BW + 0.1, 0.16, 0.14]} position={[0, (f + 1) * fh + 0.02, 0.06]} material={stone} />
      ))}
      {/* the cornice: a projecting ledge on brackets, a frieze, the parapet */}
      <Box size={[BW + 0.5, 0.5, 0.2]} position={[0, floors * fh - 0.2, 0.08]} material={std('#6f685e', 0.85)} />
      {Array.from({length: 23}, (_, i) => (
        <Box key={`dt${i}`} size={[0.14, 0.2, 0.22]} position={[-BW / 2 + 0.2 + i * 0.39, floors * fh + 0.1, 0.18]} material={stone} />
      ))}
      <Box size={[BW + 0.8, 0.14, 0.5]} position={[0, floors * fh + 0.26, 0.22]} material={stone} />
      <Box size={[BW + 0.3, 0.75, 0.25]} position={[0, floors * fh + 0.7, 0.05]} material={brick} />
      <Box size={[BW + 0.4, 0.08, 0.32]} position={[0, floors * fh + 1.1, 0.05]} material={stone} />
      <Box size={[BW, 0.5, 6]} position={[0, floors * fh + 0.25, -3]} material={std('#3c3833', 0.9)} />
      {/* windows: four bays, the entrance in the middle of the ground floor */}
      {Array.from({length: floors}, (_, f) =>
        bays.map((x, i) => {
          if (f === 0 && Math.abs(x) < 1.6) return null;
          const top = f === floors - 1;
          const hers = top && i === 2;
          const lit = !hers && hash(f * 4 + i + 0.5) > 0.62 ? Math.floor(hash(f * 9 + i) * 5) : undefined;
          return <SashWindow key={`${f}-${i}`} position={[x, f * fh + 1.45, f === 0 ? 0.2 : 0.12]} lit={lit} hers={hers} stone={stone} frame={frame} />;
        }),
      )}
      {/* her window throws a little light on the sill and the brick round it */}
      <pointLight position={[1.4, (floors - 1) * fh + 1.4, 0.6]} intensity={1.6} distance={2.2} decay={1.8} color="#ffc98a" />
      <FireEscape x={3.3} floors={floors} fh={fh} />
      {/* on the roof: a water tower on legs, chimneys, an antenna (nothing and no one up there) */}
      <group position={[2.4, floors * fh + 0.5, -3.6]}>
        {[[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].map(([dx, dz], i) => (
          <Box key={i} size={[0.1, 1.6, 0.1]} position={[dx, 0.8, dz]} material={std('#2a2522', 0.8)} />
        ))}
        <mesh position={[0, 2.35, 0]} material={std('#4a3a2c', 0.9)}>
          <cylinderGeometry args={[0.95, 0.95, 1.5, 24]} />
        </mesh>
        {[1.9, 2.35, 2.8].map((y) => (
          <mesh key={y} position={[0, y, 0]} material={std('#1c1b1a', 0.5, 0.6)}>
            <torusGeometry args={[0.96, 0.025, 6, 32]} />
          </mesh>
        ))}
        <mesh position={[0, 3.4, 0]} material={std('#2a2522', 0.8)}>
          <coneGeometry args={[1.05, 0.6, 24]} />
        </mesh>
      </group>
      {[-3.4, -2.6, 0.2].map((x, i) => (
        <group key={i} position={[x, floors * fh + 0.5, -1.2 - i * 0.8]}>
          <Box size={[0.6, 1.0 + i * 0.2, 0.45]} position={[0, 0.5 + i * 0.1, 0]} material={brick} />
          <Box size={[0.7, 0.08, 0.55]} position={[0, 1.02 + i * 0.2, 0]} material={stone} />
        </group>
      ))}
      <mesh position={[-1.6, floors * fh + 1.9, -2.5]} material={std('#2a2a2e', 0.5, 0.6)}>
        <cylinderGeometry args={[0.025, 0.025, 2.8, 8]} />
      </mesh>
      {[0.9, 1.4, 1.9].map((y, i) => (
        <Box key={y} size={[0.9 - i * 0.2, 0.02, 0.02]} position={[-1.6, floors * fh + 0.5 + y, -2.5]} material={std('#2a2a2e', 0.5, 0.6)} />
      ))}
      {/* entrance: a lit glass double door in a dark frame, stone steps, a canopy, lamps, the street number */}
      <group position={[0, 0, 0.1]}>
      <Box size={[1.5, 2.3, 0.04]} position={[0, 1.15 + 0.3, 0.02]} material={glow('#e3c48e', 0.32)} />
      {[-0.77, 0.77].map((x) => <Box key={x} size={[0.08, 2.4, 0.1]} position={[x, 1.2 + 0.3, 0.05]} material={std('#1b1c1f', 0.4, 0.4)} />)}
      <Box size={[1.62, 0.08, 0.1]} position={[0, 2.42 + 0.3, 0.05]} material={std('#1b1c1f', 0.4, 0.4)} />
      <Box size={[0.04, 2.3, 0.06]} position={[0, 1.15 + 0.3, 0.06]} material={std('#1b1c1f', 0.4, 0.4)} />
      {[-0.1, 0.1].map((x) => <Box key={x} size={[0.02, 0.35, 0.03]} position={[x, 1.4, 0.1]} material={std('#b0a68e', 0.3, 0.8)} />)}
      <Box size={[2.2, 0.15, 0.5]} position={[0, 0.225, 0.3]} material={stone} />
      <Box size={[2.5, 0.15, 0.8]} position={[0, 0.075, 0.45]} material={stone} />
      <Box size={[2.2, 0.1, 0.9]} position={[0, 2.95, 0.47]} material={std('#2a2523', 0.8)} />
      {[-0.95, 0.95].map((x) => <mesh key={x} position={[x, 2.75, 0.2]} rotation={[-0.8, 0, 0]} material={std('#1b1c1f', 0.5, 0.5)}><boxGeometry args={[0.04, 0.04, 0.5]} /></mesh>)}
      {[-1.12, 1.12].map((x) => (
        <group key={x} position={[x, 2.0, 0.14]}>
          <Box size={[0.12, 0.2, 0.12]} material={std('#15161a', 0.5, 0.6)} />
          <mesh position={[0, -0.02, 0.0]} material={glow('#ffd9a0', 1.6)}><sphereGeometry args={[0.05, 12, 10]} /></mesh>
        </group>
      ))}
      <Box size={[0.42, 0.26, 0.03]} position={[0, 2.62 + 0.3 + 0.32, 0.1]} material={std('#1f2a3a', 0.5, 0.3)} />
      </group>
      {/* a street lamp with an arm, a bare tree, bins, a hydrant, a parked car */}
      <group position={[4.5, 0.15, 4.0]}>
        <mesh position={[0, 2.3, 0]} material={std('#1e1f22', 0.5, 0.6)}>
          <cylinderGeometry args={[0.06, 0.09, 4.6, 12]} />
        </mesh>
        <mesh position={[0, 0.15, 0]} material={std('#1e1f22', 0.5, 0.6)}>
          <cylinderGeometry args={[0.16, 0.18, 0.3, 12]} />
        </mesh>
        <Box size={[0.06, 0.06, 0.9]} position={[0, 4.55, 0.45]} material={std('#1e1f22', 0.5, 0.6)} />
        <mesh position={[0, 4.45, 0.9]} material={std('#1e1f22', 0.5, 0.6)}>
          <coneGeometry args={[0.28, 0.22, 16, 1, true]} />
        </mesh>
        <mesh position={[0, 4.36, 0.9]} rotation={[-Math.PI / 2, 0, 0]} material={glow('#ffd59a', 2.6)}>
          <circleGeometry args={[0.2, 20]} />
        </mesh>
      </group>
      <group position={[-2.4, 0.15, 3.6]}>
        <mesh position={[0, 1.6, 0]} material={std('#1a1410', 0.9)}>
          <cylinderGeometry args={[0.07, 0.12, 3.2, 8]} />
        </mesh>
        {Array.from({length: 7}, (_, i) => (
          <mesh key={i} position={[Math.cos(i * 2.1) * 0.35, 3.0 + hash(i) * 0.7, Math.sin(i * 2.1) * 0.35]} rotation={[Math.sin(i * 2.1) * 0.7, 0, -Math.cos(i * 2.1) * 0.7]} material={std('#1a1410', 0.9)}>
            <cylinderGeometry args={[0.015, 0.035, 1.1, 6]} />
          </mesh>
        ))}
        <Box size={[0.9, 0.02, 0.9]} position={[0, 0.01, 0]} material={std('#2a221a', 1)} />
      </group>
      {[[-3.6, 0.5], [-3.05, 0.55]].map(([x, z], i) => (
        <group key={i} position={[x, 0.15, z]}>
          <mesh position={[0, 0.45, 0]} material={std(i ? '#2c3a2c' : '#2a2c30', 0.6, 0.3)}>
            <cylinderGeometry args={[0.25, 0.22, 0.9, 16]} />
          </mesh>
          <mesh position={[0, 0.93, 0]} material={std('#1d1f22', 0.5, 0.3)}>
            <cylinderGeometry args={[0.27, 0.27, 0.06, 16]} />
          </mesh>
        </group>
      ))}
      <group position={[2.4, 0.15, 3.9]}>
        <mesh position={[0, 0.3, 0]} material={std('#7a1c18', 0.5, 0.3)}>
          <cylinderGeometry args={[0.1, 0.12, 0.6, 12]} />
        </mesh>
        <mesh position={[0, 0.62, 0]} material={std('#7a1c18', 0.5, 0.3)}>
          <sphereGeometry args={[0.11, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      </group>
      <group position={[-3.0, 0, 6.2]}>
        <Box size={[4.2, 0.6, 1.75]} position={[0, 0.6, 0]} material={std('#26303c', 0.3, 0.4)} />
        <Box size={[2.3, 0.5, 1.6]} position={[-0.2, 1.15, 0]} material={std('#0e1118', 0.12, 0.5)} />
        {[[-1.35, 0.88], [1.35, 0.88], [-1.35, -0.88], [1.35, -0.88]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.33, z]} rotation={[Math.PI / 2, 0, 0]} material={std('#0a0a0b', 0.8)}>
            <cylinderGeometry args={[0.33, 0.33, 0.22, 20]} />
          </mesh>
        ))}
        <mesh position={[2.11, 0.68, 0.6]} material={glow('#e9e2cc', 0.4)}><boxGeometry args={[0.02, 0.1, 0.25]} /></mesh>
        <mesh position={[2.11, 0.68, -0.6]} material={glow('#e9e2cc', 0.4)}><boxGeometry args={[0.02, 0.1, 0.25]} /></mesh>
        <mesh position={[-2.11, 0.7, 0.6]} material={glow('#8a1010', 0.6)}><boxGeometry args={[0.02, 0.1, 0.3]} /></mesh>
        <mesh position={[-2.11, 0.7, -0.6]} material={glow('#8a1010', 0.6)}><boxGeometry args={[0.02, 0.1, 0.3]} /></mesh>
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
