import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {Character} from '../../three/Character';
import {Box, Spot, std} from '../../three/Common';
import {boardsTexture, canvasTexture, cityTexture, paintingTexture} from '../../three/textures';
import {clamp, easeInOut, easeOut, hash, lerp} from '../../lib/timeline';
import {
  BATHDOOR, BEDDOOR, DEADBOLT, FRONT, H, L, LE, MIRROR, MOTEL, Mood, OFFICE, PHONE_CAM, SHOES, SetName, ShotId, V3, add, bedOpen, cue,
  frontOpen, lodgerAt, shotOf,
} from './cues';

const mats = new Map<string, THREE.Material>();
const m = (key: string, make: () => THREE.Material) => {
  if (!mats.has(key)) mats.set(key, make());
  return mats.get(key)!;
};
const basic = (key: string, color: string, extra: THREE.MeshBasicMaterialParameters = {}) => m(`b-${key}`, () => new THREE.MeshBasicMaterial({color, toneMapped: false, ...extra}));

/** The scene's background and fog (a <color attach> inside a group does nothing). */
export const Atmos: React.FC<{color: string; density: number}> = ({color, density}) => {
  const {scene} = useThree();
  useLayoutEffect(() => {
    scene.background = new THREE.Color(color);
    scene.fog = density > 0 ? new THREE.FogExp2(color, density) : null;
  }, [scene, color, density]);
  return null;
};

// ============================================================== textures
export const noisy = (ctx: CanvasRenderingContext2D, w: number, h: number, n: number, a: number, seed = 1) => {
  for (let i = 0; i < n; i++) {
    const v = Math.floor(hash(i * 3.1 + seed) * 60);
    ctx.fillStyle = `rgba(${v},${v},${v},${a * hash(i * 1.3 + seed)})`;
    ctx.fillRect(hash(i * 1.7 + seed) * w, hash(i * 2.3 + seed) * h, 2 + hash(i + seed) * 3, 2 + hash(i + 1 + seed) * 3);
  }
};
/** Old wallpaper: a faint stripe, a little grime. */
export const paperTex = (key: string, base: string, stripe: string) =>
  canvasTexture(
    `nl-paper-${key}`,
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = stripe;
      for (let x = 0; x < w; x += 32) ctx.fillRect(x, 0, 10, h);
      ctx.fillStyle = 'rgba(0,0,0,0.05)';
      for (let x = 0; x < w; x += 32) ctx.fillRect(x + 14, 0, 2, h);
      noisy(ctx, w, h, 1800, 0.07);
    },
    {repeat: [6, 2]},
  );
const tileTex = () =>
  canvasTexture(
    'nl-tile',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#8d9290';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          const v = 222 + Math.floor(hash(x * 7 + y * 13) * 14);
          ctx.fillStyle = `rgb(${v},${v + 2},${v})`;
          ctx.fillRect(x * 32 + 1.5, y * 32 + 1.5, 29, 29);
        }
      noisy(ctx, w, h, 600, 0.06);
    },
    {repeat: [4, 2]},
  );
const floorTileTex = () =>
  canvasTexture(
    'nl-floortile',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#4a4a48';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 4; x++) {
          ctx.fillStyle = (x + y) % 2 ? '#d8d6d0' : '#2a2b2e';
          ctx.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
        }
      noisy(ctx, w, h, 900, 0.08);
    },
    {repeat: [4, 4]},
  );
export const rugTex = () =>
  canvasTexture('nl-rug', 256, 384, (ctx, w, h) => {
    ctx.fillStyle = '#5a3a32';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#c2a477';
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.strokeStyle = '#2a1e1c';
    ctx.lineWidth = 4;
    ctx.strokeRect(30, 30, w - 60, h - 60);
    for (let i = 0; i < 9; i++) {
      ctx.save();
      ctx.translate(w / 2, 60 + i * 33);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = i % 2 ? '#8a5a3a' : '#3a4a5a';
      ctx.fillRect(-12, -12, 24, 24);
      ctx.restore();
    }
    noisy(ctx, w, h, 3000, 0.12);
  });
export const bookTex = () =>
  canvasTexture('nl-books', 512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#1a1614';
    ctx.fillRect(0, 0, w, h);
    let x = 2;
    let i = 0;
    while (x < w - 4) {
      const bw = 10 + Math.floor(hash(i * 5.1) * 18);
      const bh = 80 + Math.floor(hash(i * 2.7) * 46);
      const cols = ['#6a2a24', '#2a3a5a', '#3a4a2a', '#8a7a5a', '#4a2a3a', '#c4b89a', '#2a2a2a', '#5a4a3a'];
      ctx.fillStyle = cols[Math.floor(hash(i * 9.3) * cols.length)];
      ctx.fillRect(x, h - bh, bw, bh);
      ctx.fillStyle = 'rgba(255,240,200,0.35)';
      ctx.fillRect(x + 2, h - bh + 10, bw - 4, 2);
      ctx.fillRect(x + 2, h - 18, bw - 4, 2);
      x += bw + 1;
      i++;
    }
  });
/** The motel's bedspread: a busy, faded pattern. */
const spreadTex = () =>
  canvasTexture(
    'nl-spread',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#5a2e3a';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          ctx.fillStyle = (x + y) % 2 ? '#7a5a3a' : '#2e4a4a';
          ctx.beginPath();
          ctx.ellipse(x * 32 + 16, y * 32 + 16, 11, 7, (x * y) % 3, 0, Math.PI * 2);
          ctx.fill();
        }
      noisy(ctx, w, h, 2200, 0.1);
    },
    {repeat: [2, 2]},
  );
/** The landlord's key board: rows of hooks, keys and paper tags with unit numbers. */
const keyboardTex = () =>
  canvasTexture('nl-keys', 768, 512, (ctx, w, h) => {
    ctx.fillStyle = '#5a3e28';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#3a2818';
    ctx.lineWidth = 16;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    for (let i = 0; i < 1500; i++) {
      ctx.fillStyle = `rgba(30,18,8,${hash(i) * 0.15})`;
      ctx.fillRect(hash(i * 1.3) * w, hash(i * 2.1) * h, 30, 2);
    }
    const floors = ['1', '2', '3', '4', '5'];
    floors.forEach((f, r) => {
      ['A', 'B', 'C', 'D', 'E', 'F'].forEach((u, k) => {
        const x = 70 + k * 118;
        const y = 60 + r * 90;
        ctx.fillStyle = '#c8c0a8';
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fill();
        // 4B has no key on its hook
        if (!(f === '4' && u === 'B')) {
          ctx.fillStyle = '#b8a060';
          ctx.fillRect(x - 4, y + 6, 8, 34);
          ctx.beginPath();
          ctx.arc(x, y + 12, 10, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#efe8d6';
          ctx.save();
          ctx.translate(x + 16, y + 26);
          ctx.rotate(0.2);
          ctx.fillRect(0, 0, 44, 26);
          ctx.fillStyle = '#222';
          ctx.font = '700 18px monospace';
          ctx.fillText(`${f}${u}`, 6, 19);
          ctx.restore();
        }
      });
    });
  });
/** The old tenant's record card (typed), a photo clipped to it. MOVED OUT is blank. */
const cardTex = () =>
  canvasTexture('nl-card', 900, 560, (ctx, w, h) => {
    ctx.fillStyle = '#e6dcc0';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(160,60,60,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 96);
    ctx.lineTo(w, 96);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(90,120,170,0.4)';
    ctx.lineWidth = 2;
    for (let y = 150; y < h; y += 52) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    noisy(ctx, w, h, 2500, 0.08);
    ctx.fillStyle = '#1c1a18';
    ctx.font = '400 44px "Special Elite"';
    ctx.fillText('TENANT RECORD', 40, 72);
    ctx.font = '400 34px "Special Elite"';
    const rows = ['UNIT:  4B', 'NAME:  R. HOLLIS', 'MOVED IN:  03/14/2011', 'MOVED OUT:', 'NOTES: door chained from', 'inside. Tenant not found.'];
    rows.forEach((r, i) => ctx.fillText(r, 40, 140 + i * 52));
    // the blank, circled in red pen
    ctx.strokeStyle = 'rgba(170,30,30,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(330, 290, 90, 28, -0.05, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = '400 44px "Special Elite"';
    ctx.fillStyle = 'rgba(170,30,30,0.85)';
    ctx.fillText('?', 318, 305);
    // the photo, a paper clip over it
    ctx.save();
    ctx.translate(640, 150);
    ctx.rotate(0.05);
    ctx.fillStyle = '#f4f0e6';
    ctx.fillRect(0, 0, 210, 260);
    const g = ctx.createLinearGradient(0, 0, 0, 230);
    g.addColorStop(0, '#8a8478');
    g.addColorStop(1, '#4a463e');
    ctx.fillStyle = g;
    ctx.fillRect(12, 12, 186, 210);
    ctx.fillStyle = '#d4d0c4';
    ctx.beginPath();
    ctx.arc(105, 110, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1714';
    ctx.beginPath();
    ctx.arc(105, 92, 60, Math.PI * 1.05, Math.PI * 1.95);
    ctx.fill();
    ctx.fillRect(48, 84, 10, 70);
    ctx.fillRect(152, 84, 10, 70);
    ctx.fillStyle = '#111';
    ctx.beginPath();
    ctx.arc(84, 114, 6, 0, Math.PI * 2);
    ctx.arc(126, 114, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(92, 140, 26, 4);
    ctx.fillStyle = '#6a6458';
    ctx.fillRect(40, 168, 130, 54);
    ctx.restore();
    ctx.strokeStyle = '#9a9a9e';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(700, 130);
    ctx.lineTo(700, 200);
    ctx.arc(712, 200, 12, Math.PI, 0, true);
    ctx.lineTo(724, 140);
    ctx.stroke();
  });
/** The old phone's screen: the selfie camera's view of the dark room, REC. */
const viewfinderTex = (sec: number) =>
  canvasTexture(`nl-vf-${sec}`, 256, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#1e2226');
    g.addColorStop(1, '#0c0e10');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(120,130,140,0.25)';
    ctx.fillRect(40, 170, 70, 180);
    ctx.fillRect(150, 230, 90, 40);
    ctx.fillStyle = '#e02a20';
    ctx.beginPath();
    ctx.arc(64, 44, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = '700 26px monospace';
    ctx.fillText(`00:00:${String(sec).padStart(2, '0')}`, 84, 54);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(w / 2, h - 60, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#e02a20';
    ctx.fillRect(w / 2 - 12, h - 72, 24, 24);
  });
/** Soap on the mirror: block letters dragged by a finger, streaky, uneven. */
const soapText = (ctx: CanvasRenderingContext2D, rows: string[], top: number, size: number, seed: number, slant: number, shaky: number) => {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  rows.forEach((r, i) => {
    const y = top + i * size * 1.08;
    ctx.save();
    ctx.translate(512, y);
    ctx.rotate(slant * (i % 2 ? -1 : 1));
    ctx.font = `400 ${size}px Anton`;
    // a few passes, each a little off, so the strokes look smeared rather than printed
    for (let k = 0; k < 7; k++) {
      ctx.fillStyle = `rgba(226,222,212,${0.07 + hash(seed + k) * 0.05})`;
      ctx.fillText(r, (hash(seed + k * 3.1) - 0.5) * shaky, (hash(seed + k * 5.7) - 0.5) * shaky);
    }
    ctx.restore();
  });
  // smears and drag marks
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 260; i++) {
    ctx.fillStyle = `rgba(0,0,0,${0.15 + hash(i * 1.9 + seed) * 0.35})`;
    ctx.fillRect(hash(i * 2.3 + seed) * 1024, hash(i * 3.7 + seed) * 1152, 3 + hash(i) * 30, 1 + hash(i + 2) * 3);
  }
  ctx.globalCompositeOperation = 'source-over';
};
const msgTex = (which: 1 | 2) =>
  canvasTexture(`nl-msg${which}`, 1024, 1152, (ctx) => {
    ctx.clearRect(0, 0, 1024, 1152);
    if (which === 1) soapText(ctx, ['I KNOW', 'YOU CAN', 'SEE ME'], 250, 150, 3, 0.03, 8);
    else {
      soapText(ctx, ['YOU WERE', 'SUPPOSED', 'TO LEAVE.'], 140, 118, 7, 0.025, 7);
      // underneath: bigger, harder, the letters dragging down
      soapText(ctx, ['I NEVER', 'DID.'], 700, 175, 11, 0.07, 16);
      ctx.fillStyle = 'rgba(226,222,212,0.12)';
      for (let i = 0; i < 9; i++) {
        const x = 300 + hash(i * 4.1) * 440;
        ctx.fillRect(x, 900 + hash(i) * 30, 4, 30 + hash(i * 2.2) * 90);
      }
    }
  });
/** Light spilling on the floor from under a door: bright at the gap, fading out. */
const spillTex = () =>
  canvasTexture('nl-spill', 256, 128, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,214,160,0.9)');
    g.addColorStop(1, 'rgba(255,214,160,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const s = ctx.createLinearGradient(0, 0, w, 0);
    s.addColorStop(0, 'rgba(0,0,0,1)');
    s.addColorStop(0.08, 'rgba(0,0,0,0)');
    s.addColorStop(0.92, 'rgba(0,0,0,0)');
    s.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = s;
    ctx.fillRect(0, 0, w, h);
  });
export const softShadowTex = () =>
  canvasTexture('nl-softshadow', 128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,0.95)');
    g.addColorStop(0.6, 'rgba(0,0,0,0.6)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });

// ============================================================== walls with holes
type Hole = {a: number; b: number; y0: number; y1: number};
/** A wall along z at x (from z0 to z1), thickness 0.1, with rectangular holes. */
export const WallX: React.FC<{x: number; z0: number; z1: number; holes?: Hole[]; mat: THREE.Material; h?: number}> = ({x, z0, z1, holes = [], mat, h = H}) => {
  const pieces: [number, number, number, number][] = []; // z0, z1, y0, y1
  let cur = z0;
  for (const o of [...holes].sort((p, q) => p.a - q.a)) {
    if (o.a > cur) pieces.push([cur, o.a, 0, h]);
    if (o.y0 > 0) pieces.push([o.a, o.b, 0, o.y0]);
    if (o.y1 < h) pieces.push([o.a, o.b, o.y1, h]);
    cur = o.b;
  }
  if (cur < z1) pieces.push([cur, z1, 0, h]);
  return (
    <group>
      {pieces.map(([a, b, y0, y1], i) => (
        <Box key={i} size={[0.1, y1 - y0, b - a]} position={[x, (y0 + y1) / 2, (a + b) / 2]} material={mat} />
      ))}
    </group>
  );
};
export const WallZ: React.FC<{z: number; x0: number; x1: number; holes?: Hole[]; mat: THREE.Material; h?: number}> = ({z, x0, x1, holes = [], mat, h = H}) => {
  const pieces: [number, number, number, number][] = [];
  let cur = x0;
  for (const o of [...holes].sort((p, q) => p.a - q.a)) {
    if (o.a > cur) pieces.push([cur, o.a, 0, h]);
    if (o.y0 > 0) pieces.push([o.a, o.b, 0, o.y0]);
    if (o.y1 < h) pieces.push([o.a, o.b, o.y1, h]);
    cur = o.b;
  }
  if (cur < x1) pieces.push([cur, x1, 0, h]);
  return (
    <group>
      {pieces.map(([a, b, y0, y1], i) => (
        <Box key={i} size={[b - a, y1 - y0, 0.1]} position={[(a + b) / 2, (y0 + y1) / 2, z]} material={mat} />
      ))}
    </group>
  );
};

// ============================================================== doors
/** A painted interior door in its own frame: the wall at local z = 0, the viewer's room towards +z.
 *  Hinged at local x = hinge * w/2; open (radians) swings it away from the viewer (into -z). */
export const DoorLeaf: React.FC<{w: number; hinge: 1 | -1; open: number; color: string; shake?: number; children?: React.ReactNode; knobs?: boolean}> = ({w, hinge, open, color, shake = 0, children, knobs = true}) => {
  const paint = std(color, 0.55);
  const panel = std(color, 0.7);
  const hx = (hinge * w) / 2;
  const free = -hinge;
  return (
    <group>
      {/* casing on both faces */}
      {[0.06, -0.06].map((z) => (
        <group key={z}>
          <Box size={[0.08, 2.14, 0.03]} position={[-w / 2 - 0.04, 1.07, z]} material={paint} />
          <Box size={[0.08, 2.14, 0.03]} position={[w / 2 + 0.04, 1.07, z]} material={paint} />
          <Box size={[w + 0.16, 0.08, 0.03]} position={[0, 2.14, z]} material={paint} />
        </group>
      ))}
      {/* jambs lining the hole */}
      <Box size={[0.02, 2.1, 0.1]} position={[-w / 2 - 0.01, 1.05, 0]} material={paint} />
      <Box size={[0.02, 2.1, 0.1]} position={[w / 2 + 0.01, 1.05, 0]} material={paint} />
      <Box size={[w + 0.04, 0.02, 0.1]} position={[0, 2.11, 0]} material={paint} />
      <group position={[hx, 0, shake]} rotation={[0, hinge * open, 0]}>
        <group position={[-hx, 0, 0]}>
          <Box size={[w, 2.085, 0.04]} position={[0, 1.0565, 0]} material={paint} />
          {[0.025, -0.025].map((z) =>
            [
              [0.62, 1.58, 0.36],
              [0.62, 0.58, 0.62],
            ].map(([sx, y, sy], i) => <Box key={`${z}${i}`} size={[w * sx, sy, 0.008]} position={[0, y, z]} material={panel} cast={false} />),
          )}
          {knobs &&
            [0.045, -0.045].map((z) => (
              <group key={z} position={[free * (w / 2 - 0.07), 0.98, z]}>
                <mesh material={std('#b8b2a4', 0.3, 0.45)} rotation={[Math.PI / 2, 0, 0]}>
                  <cylinderGeometry args={[0.028, 0.028, 0.012, 24]} />
                </mesh>
                <mesh material={std('#c8c2b4', 0.25, 0.45)} position={[0, 0, z > 0 ? 0.03 : -0.03]} castShadow>
                  <sphereGeometry args={[0.03, 20, 14]} />
                </mesh>
              </group>
            ))}
          {children}
        </group>
      </group>
    </group>
  );
};

/** The deadbolt's thumbturn: horizontal = locked, vertical = unlocked. */
const Thumbturn: React.FC<{angle: number; dust?: number}> = ({angle, dust = 0}) => (
  <group>
    <mesh material={std('#a8884a', 0.35, 0.45)} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.006]} castShadow>
      <cylinderGeometry args={[0.034, 0.034, 0.012, 32]} />
    </mesh>
    <group rotation={[0, 0, angle]} position={[0, 0, 0.018]}>
      <Box size={[0.056, 0.014, 0.016]} position={[0, 0, 0]} material={std('#c0a058', 0.3, 0.45)} />
      <mesh material={std('#a8884a', 0.35, 0.45)} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.006]}>
        <cylinderGeometry args={[0.012, 0.014, 0.01, 16]} />
      </mesh>
    </group>
    {dust > 0 && (
      // grey fingerprint powder brushed over it: nothing shows
      <mesh position={[0, 0, 0.026]}>
        <circleGeometry args={[0.05, 28]} />
        <meshStandardMaterial color="#6a6a6a" transparent opacity={0.45 * dust} roughness={1} depthWrite={false} />
      </mesh>
    )}
  </group>
);

/** The chain lock: links from the frame to the slide on the door, or hanging loose from the frame. */
const Chain: React.FC<{on: boolean; swing: number}> = ({on, swing}) => {
  const link = useMemo(() => new THREE.TorusGeometry(0.009, 0.0025, 6, 12), []);
  const steel = std('#b0b0b4', 0.3, 0.5);
  const n = 9;
  const anchor: V3 = [0.53, 1.45, 0.06];
  const end: V3 = [0.36, 1.45, 0.07];
  const pts: V3[] = [];
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    if (on) pts.push([lerp(anchor[0], end[0], u), anchor[1] - Math.sin(u * Math.PI) * 0.018, lerp(anchor[2], end[2], u)]);
    else pts.push([anchor[0] + Math.sin(swing) * u * 0.02, anchor[1] - u * 0.17, anchor[2] + 0.004]);
  }
  return (
    <group>
      <Box size={[0.03, 0.05, 0.012]} position={[anchor[0], anchor[1], 0.052]} material={steel} />
      {pts.map((p, i) => (
        <mesh key={i} geometry={link} material={steel} position={p} rotation={on ? [i % 2 ? Math.PI / 2 : 0, 0, 0] : [0, i % 2 ? Math.PI / 2 : 0, Math.PI / 2]} />
      ))}
      <mesh material={steel} position={pts[n]}>
        <sphereGeometry args={[0.008, 10, 8]} />
      </mesh>
    </group>
  );
};

/** The front door from the inside (wall at local z = 0, the flat towards +z): deadbolt, chain, knob, peephole. */
const FrontDoor: React.FC<{open: number; turn: number; chainOn: boolean; t: number; dust?: number}> = ({open, turn, chainOn, t, dust = 0}) => {
  const w = FRONT.w;
  const paint = std('#4e5c66', 0.5);
  const local: V3 = [DEADBOLT[2] - FRONT.z, DEADBOLT[1], 0.035]; // the deadbolt in the leaf's frame
  return (
    <group>
      {[0.06, -0.06].map((z) => (
        <group key={z}>
          <Box size={[0.09, 2.18, 0.03]} position={[-w / 2 - 0.045, 1.09, z]} material={std('#d8d4ca', 0.6)} />
          <Box size={[0.09, 2.18, 0.03]} position={[w / 2 + 0.045, 1.09, z]} material={std('#d8d4ca', 0.6)} />
          <Box size={[w + 0.18, 0.09, 0.03]} position={[0, 2.16, z]} material={std('#d8d4ca', 0.6)} />
        </group>
      ))}
      <Box size={[0.02, 2.12, 0.1]} position={[-w / 2 - 0.01, 1.06, 0]} material={std('#d8d4ca', 0.6)} />
      <Box size={[0.02, 2.12, 0.1]} position={[w / 2 + 0.01, 1.06, 0]} material={std('#d8d4ca', 0.6)} />
      {/* the strike plate on the frame (no marks) */}
      <Box size={[0.006, 0.09, 0.03]} position={[w / 2 + 0.001, DEADBOLT[1], 0.0]} material={std('#c0a058', 0.3, 0.45)} cast={false} />
      <Box size={[0.006, 0.09, 0.03]} position={[w / 2 + 0.001, 0.98, 0.0]} material={std('#c0a058', 0.3, 0.45)} cast={false} />
      {!open && <Chain on={chainOn} swing={Math.sin(t * 1.3) * 0.3} />}
      <group position={[-w / 2, 0, 0]} rotation={[0, -open, 0]}>
        <group position={[w / 2, 0, 0]}>
          <Box size={[w, 2.105, 0.05]} position={[0, 1.0625, 0]} material={paint} />
          {[0.028, -0.028].map((z) =>
            [
              [0.3, 1.55, 0.7],
              [0.3, 0.55, 0.7],
            ].map(([x, y, sy], i) =>
              [-1, 1].map((sx) => <Box key={`${z}${i}${sx}`} size={[0.3, sy, 0.008]} position={[sx * 0.2 * (x / 0.3), y, z]} material={std('#36424a', 0.6)} cast={false} />),
            ),
          )}
          {/* kick plate, peephole */}
          <Box size={[w - 0.1, 0.22, 0.006]} position={[0, 0.14, 0.03]} material={std('#9a9a96', 0.35, 0.8)} cast={false} />
          <mesh material={std('#c0a058', 0.3, 0.45)} rotation={[Math.PI / 2, 0, 0]} position={[0, 1.52, 0.03]}>
            <cylinderGeometry args={[0.014, 0.014, 0.012, 20]} />
          </mesh>
          {/* the knob (lock side) */}
          <group position={[local[0], 0.98, 0.03]}>
            <mesh material={std('#a8884a', 0.35, 0.45)} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.03, 0.03, 0.012, 24]} />
            </mesh>
            <mesh material={std('#c0a058', 0.3, 0.45)} position={[0, 0, 0.034]} castShadow>
              <sphereGeometry args={[0.033, 20, 14]} />
            </mesh>
          </group>
          <group position={local}>
            <Thumbturn angle={turn} dust={dust} />
          </group>
          {/* the chain's slide on the door */}
          <Box size={[0.11, 0.022, 0.012]} position={[0.36, 1.45, 0.031]} material={std('#b0b0b4', 0.3, 0.5)} cast={false} />
        </group>
      </group>
    </group>
  );
};

// ============================================================== hands
/** A forearm and hand reaching in: from `elbow` to `hand`. Grey and long-fingered for him; toy hands otherwise. */
export const Reach: React.FC<{elbow: V3; hand: V3; sleeve: THREE.Material; skin: THREE.Material; fingers?: boolean; roll?: number; children?: React.ReactNode}> = ({elbow, hand, sleeve, skin, fingers, roll = 0, children}) => {
  const dir = new THREE.Vector3(hand[0] - elbow[0], hand[1] - elbow[1], hand[2] - elbow[2]);
  const len = dir.length();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  const e = new THREE.Euler().setFromQuaternion(q);
  return (
    <group position={elbow} rotation={e}>
      <group rotation={[0, roll, 0]}>
        <mesh material={sleeve} position={[0, len / 2, 0]} castShadow>
          <capsuleGeometry args={[fingers ? 0.042 : 0.058, Math.max(0.01, len - 0.1), 8, 16]} />
        </mesh>
        <mesh material={skin} position={[0, len, 0]} scale={fingers ? [0.8, 1.1, 0.55] : [1, 1, 1]} castShadow>
          <sphereGeometry args={[fingers ? 0.05 : 0.068, 24, 16]} />
        </mesh>
        {fingers &&
          [-0.03, -0.01, 0.01, 0.03].map((x, i) => (
            <group key={i} position={[x, len + 0.04, 0.01]} rotation={[0.5 + i * 0.05, 0, x * 2]}>
              <mesh material={skin} position={[0, 0.05, 0]} castShadow>
                <capsuleGeometry args={[0.009, 0.08 - Math.abs(x) * 0.6, 6, 10]} />
              </mesh>
              <mesh material={std('#3a3226', 0.6)} position={[0, 0.098 - Math.abs(x) * 0.3, 0.006]}>
                <sphereGeometry args={[0.007, 8, 6]} />
              </mesh>
            </group>
          ))}
        {children}
      </group>
    </group>
  );
};

// ============================================================== props
export const Mug: React.FC<{color?: string}> = ({color = '#e8e2d6'}) => (
  <group>
    <mesh material={std(color, 0.35)} castShadow>
      <cylinderGeometry args={[0.04, 0.036, 0.1, 24]} />
    </mesh>
    <mesh material={std('#2a1a10', 0.2)} position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <circleGeometry args={[0.036, 20]} />
    </mesh>
    <mesh material={std(color, 0.35)} position={[0.045, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
      <torusGeometry args={[0.025, 0.007, 8, 16]} />
    </mesh>
  </group>
);
/** A phone in the hand (the hand's frame: +y up the arm): screen facing the holder. */
export const HandPhone: React.FC<{glow?: number}> = ({glow = 1}) => (
  <group position={[0, -0.47, 0.05]}>
    <Box size={[0.075, 0.009, 0.155]} material={std('#111114', 0.3)} />
    <mesh position={[0, 0.0052, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[0.069, 0.146]} />
      <meshBasicMaterial color={new THREE.Color('#7a94c0').multiplyScalar(glow)} toneMapped={false} />
    </mesh>
  </group>
);
const Torch: React.FC = () => (
  <group position={[0, -0.56, 0.06]} rotation={[-1.4, 0, 0]}>
    <mesh material={std('#1a1a1c', 0.4, 0.5)}>
      <cylinderGeometry args={[0.018, 0.022, 0.2, 16]} />
    </mesh>
    <mesh position={[0, -0.105, 0]} rotation={[Math.PI / 2, 0, 0]}>
      <circleGeometry args={[0.02, 16]} />
      <meshBasicMaterial color={new THREE.Color(3, 3, 2.8)} toneMapped={false} />
    </mesh>
  </group>
);
export const Painting: React.FC<{position: V3; rotationY: number; v: number; size: [number, number]}> = ({position, rotationY, v, size}) => (
  <group position={position} rotation={[0, rotationY, 0]}>
    <Box size={[size[0] + 0.08, size[1] + 0.08, 0.03]} material={std('#2a1e16', 0.5)} cast={false} />
    <mesh position={[0, 0, 0.017]}>
      <planeGeometry args={size} />
      <meshStandardMaterial map={paintingTexture(v)} roughness={0.7} />
    </mesh>
  </group>
);
export const Plant: React.FC<{position: V3}> = ({position}) => (
  <group position={position}>
    <mesh material={std('#8a4a2e', 0.8)} position={[0, 0.14, 0]} castShadow>
      <cylinderGeometry args={[0.13, 0.1, 0.28, 20]} />
    </mesh>
    {Array.from({length: 9}, (_, i) => (
      <mesh key={i} material={std('#2e4a2a', 0.8)} position={[Math.cos(i * 2.4) * 0.08, 0.5 + hash(i) * 0.2, Math.sin(i * 2.4) * 0.08]} rotation={[Math.cos(i * 2.4) * 0.6, 0, Math.sin(i * 2.4) * 0.6]} scale={[0.06, 0.22, 0.02]} castShadow>
        <sphereGeometry args={[1, 10, 8]} />
      </mesh>
    ))}
  </group>
);
const Shoe: React.FC<{position: V3; yaw: number; side: 1 | -1}> = ({position, yaw, side}) => (
  <group position={position} rotation={[0, yaw, 0]}>
    {/* the rubber sole, rounded at toe and heel */}
    <mesh material={std('#e4e0d6', 0.7)} position={[0, 0.014, 0]} scale={[0.048, 0.014, 0.135]} castShadow>
      <sphereGeometry args={[1, 24, 10]} />
    </mesh>
    <mesh material={std('#e4e0d6', 0.7)} position={[0, 0.012, 0]} castShadow>
      <boxGeometry args={[0.094, 0.022, 0.2]} />
    </mesh>
    {/* the upper: dark canvas, higher at the heel */}
    <mesh material={std('#2a2c34', 0.85)} position={[0, 0.042, 0.015]} scale={[0.044, 0.032, 0.115]} castShadow>
      <sphereGeometry args={[1, 24, 14]} />
    </mesh>
    <mesh material={std('#2a2c34', 0.85)} position={[0, 0.06, -0.07]} scale={[0.043, 0.045, 0.055]} castShadow>
      <sphereGeometry args={[1, 20, 14]} />
    </mesh>
    {/* the opening */}
    <mesh material={std('#101014', 0.9)} position={[0, 0.1, -0.06]} rotation={[-Math.PI / 2 + 0.15, 0, 0]} scale={[0.032, 0.045, 1]}>
      <circleGeometry args={[1, 20]} />
    </mesh>
    {/* the toe cap and laces */}
    <mesh material={std('#d8d4ca', 0.7)} position={[0, 0.03, 0.105]} scale={[0.04, 0.022, 0.035]}>
      <sphereGeometry args={[1, 16, 10]} />
    </mesh>
    {[0.0, 0.025, 0.05].map((z) => (
      <Box key={z} size={[0.05, 0.005, 0.007]} position={[side * 0.002, 0.072 - z * 0.25, z - 0.01]} rotation={[0.35, 0, 0]} material={std('#e8e4dc', 0.7)} cast={false} />
    ))}
  </group>
);

// ============================================================== the bathroom mirror (a real reflection)
const BathMirror: React.FC<{msg: 0 | 1 | 2}> = ({msg}) => {
  const text = useRef<THREE.Mesh>(null);
  const mirror = useMemo(() => {
    const r = new Reflector(new THREE.PlaneGeometry(MIRROR.w, MIRROR.h), {textureWidth: 1400, textureHeight: 1570, color: new THREE.Color('#8a8c90'), clipBias: 0.002, multisample: 4});
    // the writing is on the glass, so the reflection must not see it
    const before = r.onBeforeRender;
    r.onBeforeRender = function (...args: Parameters<typeof before>) {
      const tm = text.current;
      const was = tm ? tm.visible : false;
      if (tm) tm.visible = false;
      before.apply(this, args);
      if (tm) tm.visible = was;
    };
    return r;
  }, []);
  return (
    <group>
      <primitive object={mirror} position={[MIRROR.x, MIRROR.y, MIRROR.z]} />
      {/* the frame */}
      <Box size={[MIRROR.w + 0.06, 0.03, 0.03]} position={[MIRROR.x, MIRROR.y + MIRROR.h / 2 + 0.015, MIRROR.z]} material={std('#c8c8c6', 0.3, 0.8)} />
      <Box size={[MIRROR.w + 0.06, 0.03, 0.03]} position={[MIRROR.x, MIRROR.y - MIRROR.h / 2 - 0.015, MIRROR.z]} material={std('#c8c8c6', 0.3, 0.8)} />
      <Box size={[0.03, MIRROR.h, 0.03]} position={[MIRROR.x - MIRROR.w / 2 - 0.015, MIRROR.y, MIRROR.z]} material={std('#c8c8c6', 0.3, 0.8)} />
      <Box size={[0.03, MIRROR.h, 0.03]} position={[MIRROR.x + MIRROR.w / 2 + 0.015, MIRROR.y, MIRROR.z]} material={std('#c8c8c6', 0.3, 0.8)} />
      <mesh ref={text} position={[MIRROR.x, MIRROR.y, MIRROR.z + 0.002]} visible={msg > 0}>
        <planeGeometry args={[MIRROR.w, MIRROR.h]} />
        <meshStandardMaterial map={msgTex(msg === 2 ? 2 : 1)} transparent roughness={0.9} depthWrite={false} />
      </mesh>
    </group>
  );
};

// ============================================================== the apartment
const Apartment: React.FC<{t: number; shot: ShotId; mood: Mood}> = ({t, shot, mood}) => {
  const living = m('nl-living', () => new THREE.MeshStandardMaterial({map: paperTex('living', '#a4a69a', 'rgba(120,124,110,0.35)'), roughness: 0.95}));
  const bedwall = m('nl-bedwall', () => new THREE.MeshStandardMaterial({map: paperTex('bed', '#7c8690', 'rgba(90,100,112,0.35)'), roughness: 0.95}));
  const bathwall = m('nl-bathwall', () => new THREE.MeshStandardMaterial({map: tileTex(), roughness: 0.35}));
  const floor = m('nl-floor', () => new THREE.MeshStandardMaterial({map: boardsTexture(), roughness: 0.75, color: '#9a8270'}));
  const bathfloor = m('nl-bathfloor', () => new THREE.MeshStandardMaterial({map: floorTileTex(), roughness: 0.4}));
  const ceiling = std('#c8c6c0', 0.95);
  const trim = std('#e4e0d6', 0.6);

  // --- lock states
  const turnLocked = Math.PI / 2 * 0; // horizontal
  let turn = Math.PI / 2; // unlocked (vertical)
  let chainOn = false;
  if (shot === 'door' || shot === 'lock') {
    const k = easeInOut(clamp((t - (cue.lockClick - 0.4)) / 0.4));
    turn = lerp(Math.PI / 2, turnLocked, k);
    chainOn = shot === 'door' ? false : false;
  }
  if (shot === 'inside') turn = lerp(turnLocked, Math.PI / 2, easeInOut(clamp((t - (cue.insideClick - 0.45)) / 0.45)));
  if (['footage', 'bedroomdoor', 'knock'].includes(shot)) {
    turn = turnLocked;
    chainOn = true;
  }
  const open = frontOpen(t, shot);
  const bOpen = bedOpen(t, shot);
  const bathOpen = shot === 'light' ? 0.42 : shot === 'footage' ? 0.55 : 1.3;
  const dust = shot === 'prints' ? clamp((t - shotOf('prints').start) / 0.8) : 0;

  // the knocks: the bedroom door jumps in its frame on each one
  const shake = cue.knocks.reduce((a, k) => {
    const d = t - k;
    return d >= 0 && d < 0.25 ? a - 0.0035 * Math.exp(-d * 18) * Math.cos(d * 70) : a;
  }, 0);
  const bedLight = ['bedroomdoor', 'knock'].includes(shot);
  const feet = shot === 'knock' ? easeOut(clamp((t - L(43) + 0.2) / 0.8)) : 0;
  const shoesToDoor = shot === 'shoes' || shot === 'wall';
  const msg = ['msg1', 'bathroom'].includes(shot) ? 1 : ['msg2', 'under', 'never', 'doorway', 'light'].includes(shot) ? 2 : 0;
  const mirrorOn = ['bathroom', 'msg1', 'noone', 'doorway', 'msg2', 'under', 'never'].includes(shot);
  const vfSec = shot === 'shelf' ? Math.min(59, Math.floor(t - shotOf('shelf').start) + 1) : 0;

  return (
    <group>
      {/* ---------------------------------------------------------- floors and ceilings */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2.5, 0, 2.25]} material={floor} receiveShadow>
        <planeGeometry args={[5, 4.5]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1.8, 0, 1.2]} material={floor} receiveShadow>
        <planeGeometry args={[3.6, 3.6]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[2.8, 0.001, -1.1]} material={bathfloor} receiveShadow>
        <planeGeometry args={[2, 2.2]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[2.5, H, 2.25]} material={ceiling}>
        <planeGeometry args={[5, 4.5]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[-1.8, H, 1.2]} material={ceiling}>
        <planeGeometry args={[3.6, 3.6]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[2.8, H, -1.1]} material={std('#e8e8e4', 0.6)}>
        <planeGeometry args={[2, 2.2]} />
      </mesh>
      {/* the kitchen nook's floor and ceiling (x 3.8..5, z -0.0) -- part of the living room */}

      {/* ---------------------------------------------------------- living room walls */}
      <WallX x={-0.05} z0={-0.6} z1={4.55} mat={living} holes={[{a: BEDDOOR.z - BEDDOOR.w / 2, b: BEDDOOR.z + BEDDOOR.w / 2, y0: 0, y1: 2.1}]} />
      <WallX x={5.05} z0={-0.05} z1={4.55} mat={living} holes={[{a: FRONT.z - FRONT.w / 2, b: FRONT.z + FRONT.w / 2, y0: 0, y1: 2.12}]} />
      <WallZ z={-0.05} x0={-0.05} x1={5.1} mat={living} holes={[{a: BATHDOOR.x - BATHDOOR.w / 2, b: BATHDOOR.x + BATHDOOR.w / 2, y0: 0, y1: 2.1}]} />
      <WallZ z={4.55} x0={-0.1} x1={5.1} mat={living} holes={[{a: 1.4, b: 3.2, y0: 0.95, y1: 2.2}]} />
      {/* baseboards and a picture rail */}
      {[
        [[2.5, 0.05, 0.01], [5, 0.1, 0.02]],
        [[2.5, 0.05, 4.49], [5, 0.1, 0.02]],
      ].map(([p, s], i) => (
        <Box key={i} size={s as V3} position={p as V3} material={trim} cast={false} />
      ))}
      <Box size={[0.02, 0.1, 4.5]} position={[0.01, 0.05, 2.25]} material={trim} cast={false} />
      <Box size={[0.02, 0.1, 4.5]} position={[4.99, 0.05, 2.25]} material={trim} cast={false} />
      {/* the window: curtains, blinds half down, the street at night (or a grey day) behind */}
      <mesh position={[2.3, 1.6, 7.5]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[9, 5]} />
        <meshBasicMaterial map={cityTexture()} color={mood === 'morning' ? '#b8bcc4' : mood === 'evening' ? '#c89a78' : '#56607a'} toneMapped={false} />
      </mesh>
      <Box size={[1.9, 0.06, 0.16]} position={[2.3, 0.93, 4.46]} material={trim} />
      {Array.from({length: 12}, (_, k) => (
        <mesh key={k} position={[2.3, 2.15 - k * 0.05, 4.47]} rotation={[0.5, 0, 0]} material={std('#e0dcd2', 0.6)} castShadow>
          <boxGeometry args={[1.78, 0.004, 0.045]} />
        </mesh>
      ))}
      {[1.2, 3.4].map((x, i) => (
        <mesh key={x} position={[x, 1.48, 4.4]} material={std('#6a3a34', 0.95)} castShadow>
          <boxGeometry args={[0.42, 2.0, 0.06]} />
        </mesh>
      ))}
      <mesh position={[2.3, 2.44, 4.4]} rotation={[0, 0, Math.PI / 2]} material={std('#2a2a2a', 0.4, 0.6)}>
        <cylinderGeometry args={[0.012, 0.012, 2.8, 8]} />
      </mesh>

      {/* ---------------------------------------------------------- the front door, a hallway behind it */}
      <group position={[FRONT.x, 0, FRONT.z]} rotation={[0, -Math.PI / 2, 0]}>
        <FrontDoor open={open} turn={turn} chainOn={chainOn} t={t} dust={dust} />
      </group>
      {open > 0.01 && (
        <group>
          <mesh position={[5.95, 0, 3.4]} rotation={[-Math.PI / 2, 0, 0]} material={std('#4a3e36', 0.8)}>
            <planeGeometry args={[1.8, 6]} />
          </mesh>
          <Box size={[0.1, H, 6]} position={[6.9, H / 2, 3.4]} material={std('#b4a690', 0.9)} />
          <mesh position={[5.95, H, 3.4]} rotation={[Math.PI / 2, 0, 0]} material={std('#c8c0b0', 0.9)}>
            <planeGeometry args={[1.8, 6]} />
          </mesh>
          <mesh position={[6.84, 1.95, 3.4]} material={basic('sconce', '#ffe0b0')}>
            <sphereGeometry args={[0.07, 14, 10]} />
          </mesh>
          <pointLight position={[6.4, 2.0, 3.4]} intensity={mood === 'police' ? 0.8 : 2.4} distance={6} decay={1.5} color="#ffcf98" />
          <Box size={[0.05, 2.05, 0.9]} position={[6.85, 1.02, 4.6]} material={std('#5a4232', 0.6)} />
        </group>
      )}
      {/* the light switch, coat hooks with his jacket, an umbrella */}
      <Box size={[0.012, 0.12, 0.08]} position={[4.995, 1.2, 2.72]} material={trim} cast={false} />
      <Box size={[0.03, 0.06, 0.5]} position={[4.985, 1.72, 4.15]} material={std('#3a2a1e', 0.5)} />
      <group position={[4.9, 1.3, 4.05]}>
        <mesh material={std('#2a3040', 0.9)} scale={[0.45, 1, 1]} castShadow>
          <capsuleGeometry args={[0.15, 0.55, 8, 16]} />
        </mesh>
        <mesh material={std('#2a3040', 0.9)} position={[0, 0.38, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 0.45, 1]}>
          <capsuleGeometry args={[0.06, 0.22, 6, 12]} />
        </mesh>
        <Box size={[0.02, 0.5, 0.012]} position={[-0.07, -0.05, 0]} material={std('#1a1e28', 0.9)} cast={false} />
      </group>
      <mesh position={[4.85, 0.45, 4.42]} rotation={[0.1, 0, -0.08]} material={std('#1a1a1c', 0.6)} castShadow>
        <cylinderGeometry args={[0.03, 0.015, 0.9, 10]} />
      </mesh>
      {/* the doormat and his shoes: toes to the wall... or to the door */}
      <mesh position={[4.32, 0.006, 3.98]} rotation={[-Math.PI / 2, 0, 0]} material={std('#3a3028', 1)} receiveShadow>
        <planeGeometry args={[0.7, 0.5]} />
      </mesh>
      {shoesToDoor ? (
        <>
          <Shoe position={[SHOES[0] - 0.06, 0.006, SHOES[2] - 0.02]} yaw={Math.atan2(FRONT.x - SHOES[0], FRONT.z - SHOES[2])} side={-1} />
          <Shoe position={[SHOES[0] + 0.08, 0.006, SHOES[2] + 0.1]} yaw={Math.atan2(FRONT.x - SHOES[0] - 0.14, FRONT.z - SHOES[2] - 0.12)} side={1} />
        </>
      ) : (
        <>
          <Shoe position={[SHOES[0] - 0.07, 0.006, SHOES[2]]} yaw={0} side={-1} />
          <Shoe position={[SHOES[0] + 0.07, 0.006, SHOES[2]]} yaw={0} side={1} />
        </>
      )}

      {/* ---------------------------------------------------------- the bookshelf by the door, the old phone */}
      <group position={[4.79, 0, 1.5]}>
        {[-0.5, 0.5].map((z) => (
          <Box key={z} size={[0.32, 1.9, 0.03]} position={[0, 0.95, z]} material={std('#4a3426', 0.6)} />
        ))}
        <Box size={[0.02, 1.9, 1.0]} position={[0.15, 0.95, 0]} material={std('#3e2c20', 0.7)} />
        {[0.02, 0.42, 0.82, 1.2, 1.58, 1.9].map((y) => (
          <Box key={y} size={[0.32, 0.025, 1.0]} position={[0, y, 0]} material={std('#4a3426', 0.6)} />
        ))}
        {[0.42, 0.82, 1.58].map((y, i) => (
          <mesh key={y} position={[0.02, y + 0.0125 + 0.11, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[0.94, 0.22]} />
            <meshStandardMaterial map={bookTex()} roughness={0.8} color={i === 1 ? '#d8d0c8' : '#ffffff'} />
          </mesh>
        ))}
        {/* the phone's shelf: a row of books behind, a small plant, a photo frame */}
        <mesh position={[0.06, 1.2125 + 0.11, 0.25]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[0.42, 0.22]} />
          <meshStandardMaterial map={bookTex()} roughness={0.8} />
        </mesh>
        <Box size={[0.02, 0.14, 0.11]} position={[0.0, 1.29, -0.32]} material={std('#2a2420', 0.4)} />
      </group>
      {(['shelf', 'footage', 'police', 'search', 'evidence', 'prints'] as ShotId[]).includes(shot) && (
        // the old phone, propped against the books, the screen (and the selfie camera) to the room
        <group position={[PHONE_CAM[0] + 0.02, 1.2125, PHONE_CAM[2]]} rotation={[0, -Math.PI / 2, 0]}>
          <group rotation={[-0.12, 0, 0]}>
            <Box size={[0.075, 0.155, 0.01]} position={[0, 0.0775, 0]} material={std('#1a1a1e', 0.3)} />
            <mesh position={[0, 0.0775, 0.0055]}>
              <planeGeometry args={[0.068, 0.144]} />
              <meshBasicMaterial map={viewfinderTex(vfSec)} toneMapped={false} color={shot === 'shelf' ? '#ffffff' : '#2a2a2a'} />
            </mesh>
            <mesh position={[0, 0.145, 0.0056]}>
              <circleGeometry args={[0.0035, 12]} />
              <meshBasicMaterial color="#000" />
            </mesh>
          </group>
        </group>
      )}

      {/* ---------------------------------------------------------- the living room: couch, table, TV, lamp, rug */}
      <group position={[2.0, 0, 4.02]}>
        <Box size={[2.0, 0.42, 0.8]} position={[0, 0.21, 0]} material={std('#4a5058', 0.95)} />
        <Box size={[2.0, 0.5, 0.2]} position={[0, 0.65, 0.32]} material={std('#454b53', 0.95)} />
        {[-1, 1].map((s) => (
          <Box key={s} size={[0.18, 0.62, 0.8]} position={[s * 0.92, 0.31, 0]} material={std('#454b53', 0.95)} />
        ))}
        {[-0.42, 0.42].map((x) => (
          <mesh key={x} position={[x, 0.47, -0.06]} scale={[0.4, 0.07, 0.32]} material={std('#50565e', 0.95)} castShadow receiveShadow>
            <sphereGeometry args={[1, 20, 12]} />
          </mesh>
        ))}
        <mesh position={[-0.7, 0.62, 0.15]} rotation={[0.3, 0.3, 0.2]} scale={[0.17, 0.17, 0.06]} material={std('#8a6a4a', 0.95)} castShadow>
          <sphereGeometry args={[1, 14, 10]} />
        </mesh>
        <mesh position={[0.6, 0.5, 0.0]} rotation={[0, 0.2, 0]} scale={[0.4, 0.04, 0.3]} material={std('#7a7466', 0.95)}>
          <boxGeometry args={[1, 1, 1]} />
        </mesh>
      </group>
      <mesh position={[2.0, 0.005, 3.05]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} receiveShadow>
        <planeGeometry args={[1.5, 2.2]} />
        <meshStandardMaterial map={rugTex()} roughness={1} />
      </mesh>
      <group position={[2.0, 0, 3.1]}>
        <Box size={[1.0, 0.04, 0.5]} position={[0, 0.41, 0]} material={std('#3a2a1e', 0.45)} />
        {[[-0.46, -0.21], [0.46, -0.21], [-0.46, 0.21], [0.46, 0.21]].map(([x, z]) => (
          <Box key={`${x}${z}`} size={[0.04, 0.39, 0.04]} position={[x, 0.195, z]} material={std('#3a2a1e', 0.45)} />
        ))}
        <group position={[0.25, 0.48, 0.05]}>
          <Mug color="#c84a3a" />
        </group>
        <Box size={[0.2, 0.012, 0.28]} position={[-0.2, 0.437, 0]} rotation={[0, 0.3, 0]} material={std('#c8c0a8', 0.8)} />
        <Box size={[0.05, 0.02, 0.16]} position={[0.05, 0.44, -0.12]} rotation={[0, -0.5, 0]} material={std('#1a1a1c', 0.4)} />
      </group>
      <group position={[0.9, 0, 0.28]}>
        <Box size={[1.2, 0.45, 0.4]} position={[0, 0.225, 0]} material={std('#2a2420', 0.5)} />
        <Box size={[1.0, 0.58, 0.04]} position={[0, 0.78, 0.02]} material={std('#0c0c0e', 0.2)} />
        <Box size={[0.2, 0.03, 0.14]} position={[0, 0.465, 0]} material={std('#0c0c0e', 0.3)} />
      </group>
      <Plant position={[0.3, 0, 4.15]} />
      <group position={[0.3, 0, 2.55]}>
        <mesh material={std('#c8b89a', 0.9)} position={[0, 1.62, 0]}>
          <cylinderGeometry args={[0.12, 0.18, 0.24, 20, 1, true]} />
        </mesh>
        <mesh material={std('#1a1a1c', 0.4, 0.6)} position={[0, 0.8, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 1.6, 8]} />
        </mesh>
      </group>
      <Painting position={[0.02, 1.55, 3.4]} rotationY={Math.PI / 2} v={2} size={[0.6, 0.45]} />
      <Painting position={[0.9, 1.65, 0.02]} rotationY={0} v={4} size={[0.7, 0.5]} />
      <Painting position={[3.25, 1.6, 0.02]} rotationY={0} v={1} size={[0.35, 0.45]} />
      {/* the ceiling light (off unless the mood turns it on) */}
      <mesh position={[2.5, H - 0.05, 2.2]} material={std('#e8e4dc', 0.4)} visible={shot !== 'wall'}>
        <sphereGeometry args={[0.18, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
      </mesh>

      {/* ---------------------------------------------------------- the kitchen corner: counter, sink, kettle, fridge */}
      <group>
        <Box size={[0.7, 0.88, 0.6]} position={[4.05, 0.44, 0.3]} material={std('#e2ddd2', 0.6)} />
        <Box size={[0.74, 0.04, 0.64]} position={[4.05, 0.9, 0.32]} material={std('#3a3a3c', 0.35)} />
        <Box size={[0.7, 0.6, 0.34]} position={[4.05, 1.75, 0.17]} material={std('#e2ddd2', 0.6)} />
        <Box size={[0.6, 0.85, 0.65]} position={[4.7, 0.95, 0.33]} material={std('#d8d8d4', 0.35, 0.2)} />
        <Box size={[0.6, 1.0, 0.65]} position={[4.7, 0.5, 0.33]} material={std('#d0d0cc', 0.35, 0.2)} />
        <Box size={[0.02, 0.4, 0.03]} position={[4.45, 1.2, 0.67]} material={std('#9a9a9c', 0.3, 0.8)} />
        <group position={[3.85, 0.92, 0.3]}>
          <mesh material={std('#c8c8cc', 0.25, 0.9)} position={[0, 0.09, 0]} castShadow>
            <cylinderGeometry args={[0.07, 0.085, 0.18, 24]} />
          </mesh>
          <mesh material={std('#1a1a1c', 0.4)} position={[0.08, 0.1, 0]} rotation={[0, 0, 0.4]}>
            <torusGeometry args={[0.05, 0.01, 8, 16, Math.PI]} />
          </mesh>
        </group>
        <group position={[4.28, 0.97, 0.45]}>
          <Mug />
        </group>
      </group>

      {/* ---------------------------------------------------------- the bedroom */}
      <WallX x={-3.65} z0={-0.65} z1={3.05} mat={bedwall} />
      <WallZ z={-0.65} x0={-3.7} x1={0} mat={bedwall} />
      <WallZ z={3.05} x0={-3.7} x1={0} mat={bedwall} holes={[{a: -2.6, b: -1.3, y0: 1.0, y1: 2.15}]} />
      <mesh position={[-1.95, 1.55, 5.5]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[5, 3.5]} />
        <meshBasicMaterial map={cityTexture()} color={mood === 'morning' ? '#a8acb4' : '#3a4256'} toneMapped={false} />
      </mesh>
      {Array.from({length: 15}, (_, k) => (
        <mesh key={k} position={[-1.95, 2.1 - k * 0.075, 3.0]} rotation={[0.55, 0, 0]} material={std('#d8d4ca', 0.6)} castShadow>
          <boxGeometry args={[1.28, 0.004, 0.05]} />
        </mesh>
      ))}
      <group position={[-2.6, 0, 1.15]}>
        <Box size={[2.0, 0.3, 1.45]} position={[0, 0.15, 0]} material={std('#2e2620', 0.6)} />
        <Box size={[1.94, 0.2, 1.4]} position={[0, 0.4, 0]} material={std('#dcd8ce', 0.9)} />
        <Box size={[0.08, 1.05, 1.5]} position={[-1.02, 0.6, 0]} material={std('#2e2620', 0.6)} />
        <mesh position={[0.3, 0.55, 0]} scale={[0.72, 0.09, 0.74]} material={std('#2e3a4e', 0.95)} castShadow receiveShadow>
          <sphereGeometry args={[1, 28, 16]} />
        </mesh>
        <Box size={[1.4, 0.08, 1.48]} position={[0.3, 0.53, 0]} material={std('#2e3a4e', 0.95)} />
        {[-0.35, 0.35].map((z) => (
          <mesh key={z} position={[-0.75, 0.58, z]} rotation={[0, 0, 0.2]} scale={[0.15, 0.08, 0.3]} material={std('#e6e2da', 0.9)} castShadow>
            <sphereGeometry args={[1, 20, 12]} />
          </mesh>
        ))}
      </group>
      {/* the nightstand and its lamp (on in the last scene: the light under the door) */}
      <group position={[-3.35, 0, 0.12]}>
        <Box size={[0.4, 0.5, 0.36]} position={[0, 0.25, 0]} material={std('#2e2620', 0.6)} />
        <mesh material={std('#c8b89a', 0.6)} position={[0, 0.62, 0]}>
          <cylinderGeometry args={[0.04, 0.06, 0.22, 16]} />
        </mesh>
        <mesh material={bedLight ? basic('lampshade', '#ffd9a0') : std('#e8dcc4', 0.9)} position={[0, 0.82, 0]}>
          <cylinderGeometry args={[0.09, 0.14, 0.18, 24, 1, true]} />
        </mesh>
      </group>
      {/* the closet: a hollow cupboard against the north wall, two doors (open for the police) */}
      <group position={[-1.6, 0, -0.33]}>
        <Box size={[1.44, 2.14, 0.03]} position={[0, 1.07, -0.27]} material={std('#2a2420', 0.9)} />
        {[-1, 1].map((s2) => (
          <Box key={s2} size={[0.03, 2.14, 0.56]} position={[s2 * 0.71, 1.07, 0]} material={std('#d8d2c6', 0.6)} />
        ))}
        <Box size={[1.44, 0.03, 0.56]} position={[0, 2.13, 0]} material={std('#d8d2c6', 0.6)} />
        <Box size={[1.4, 0.03, 0.54]} position={[0, 0.015, 0]} material={std('#2a2420', 0.9)} />
        {[-1, 1].map((sd) => {
          const ang = ['search', 'nothing'].includes(shot) ? 1.35 : 0;
          return (
            <group key={sd} position={[sd * 0.69, 0, 0.29]} rotation={[0, sd * ang, 0]}>
              <Box size={[0.68, 2.08, 0.03]} position={[-sd * 0.34, 1.06, 0]} material={std('#d8d2c6', 0.6)} />
              <mesh material={std('#b8b2a4', 0.3, 0.45)} position={[-sd * 0.62, 1.0, 0.03]}>
                <sphereGeometry args={[0.022, 12, 8]} />
              </mesh>
            </group>
          );
        })}
        <mesh material={std('#8a8a8c', 0.3, 0.8)} position={[0, 1.85, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.012, 0.012, 1.38, 8]} />
        </mesh>
        {[-0.5, -0.3, -0.05, 0.2, 0.45].map((x, i) => (
          <group key={x} position={[x, 1.85, 0]}>
            <mesh material={std('#6a6a6c', 0.4, 0.6)} position={[0, -0.07, 0]}>
              <torusGeometry args={[0.15, 0.005, 6, 16, Math.PI]} />
            </mesh>
            {i % 2 === 0 && (
              <mesh material={std(['#3a4a5a', '#6a3030', '#4a4a44'][i / 2], 0.9)} position={[0, -0.42, 0]} scale={[0.04, 0.36, 0.2]} castShadow>
                <sphereGeometry args={[1, 14, 10]} />
              </mesh>
            )}
          </group>
        ))}
        <Box size={[0.4, 0.25, 0.35]} position={[0.35, 0.14, 0]} material={std('#6a5440', 0.8)} />
      </group>
      <group position={[-0.65, 0, 2.75]}>
        <Box size={[1.0, 0.85, 0.45]} position={[0, 0.425, 0]} material={std('#3a2e24', 0.6)} />
        {[0.2, 0.45, 0.7].map((y) => (
          <Box key={y} size={[0.9, 0.012, 0.01]} position={[0, y, -0.228]} material={std('#221a14', 0.5)} cast={false} />
        ))}
      </group>
      <mesh position={[-1.8, 0.005, 1.2]} rotation={[-Math.PI / 2, 0, 0]} material={std('#4a4440', 1)} receiveShadow>
        <planeGeometry args={[1.6, 2.2]} />
      </mesh>

      {/* ---------------------------------------------------------- the bedroom door */}
      <group position={[BEDDOOR.x, 0, BEDDOOR.z]} rotation={[0, Math.PI / 2, 0]}>
        <DoorLeaf w={BEDDOOR.w} hinge={1} open={bOpen} color="#e2ddd2" shake={shake} />
        {bedLight && (
          <group>
            {/* the lamp-light under the door, and the shadow of two feet standing in it */}
            <mesh position={[0, 0.0055, 0.0]} material={basic('gap', '#ffd8a0')}>
              <boxGeometry args={[BEDDOOR.w - 0.02, 0.009, 0.02]} />
            </mesh>
            <mesh position={[0, 0.003, 0.16]} rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[BEDDOOR.w + 0.1, 0.3]} />
              <meshBasicMaterial map={spillTex()} transparent depthWrite={false} toneMapped={false} opacity={0.8} />
            </mesh>
            {feet > 0 &&
              [-0.13, 0.11].map((x) => (
                <group key={x} position={[x + (1 - feet) * 0.25, 0, 0]}>
                  <mesh position={[0, 0.0056, 0.0]} renderOrder={3}>
                    <boxGeometry args={[0.1, 0.011, 0.024]} />
                    <meshBasicMaterial color="#000" transparent opacity={0.92 * feet} toneMapped={false} />
                  </mesh>
                  <mesh position={[0, 0.0045, 0.22]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
                    <planeGeometry args={[0.12, 0.45]} />
                    <meshBasicMaterial map={softShadowTex()} transparent depthWrite={false} opacity={0.95 * feet} toneMapped={false} />
                  </mesh>
                </group>
              ))}
          </group>
        )}
      </group>

      {/* ---------------------------------------------------------- the bathroom */}
      <WallX x={1.75} z0={-2.25} z1={0} mat={bathwall} />
      <WallX x={3.85} z0={-2.25} z1={0} mat={bathwall} />
      <WallZ z={-2.25} x0={1.7} x1={3.9} mat={bathwall} />
      <group position={[BATHDOOR.x, 0, BATHDOOR.z]}>
        <DoorLeaf w={BATHDOOR.w} hinge={-1} open={bathOpen} color="#e8e4da" />
      </group>
      {/* the tub along the west wall, a shower curtain half drawn */}
      <group position={[2.17, 0, -1.45]}>
        <Box size={[0.72, 0.55, 1.5]} position={[0, 0.275, 0]} material={std('#eeeeea', 0.25)} />
        <Box size={[0.58, 0.05, 1.36]} position={[0, 0.53, 0]} material={std('#c8ccd0', 0.2)} cast={false} />
        <mesh material={std('#c8c8cc', 0.25, 0.9)} position={[0.38, 2.0, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.01, 0.01, 1.5, 8]} />
        </mesh>
        <mesh position={[0.37, 1.3, -0.25]} material={m('nl-curtain', () => new THREE.MeshStandardMaterial({color: '#cfd6d4', roughness: 0.7, transparent: true, opacity: 0.85, side: THREE.DoubleSide}))}>
          <boxGeometry args={[0.01, 1.4, 1.0]} />
        </mesh>
      </group>
      {/* the vanity and sink under the mirror, a light bar over it */}
      <group position={[MIRROR.x, 0, -1.95]}>
        <Box size={[0.75, 0.8, 0.46]} position={[0, 0.4, 0]} material={std('#3a3e44', 0.5)} />
        <Box size={[0.8, 0.04, 0.5]} position={[0, 0.82, 0]} material={std('#e8e6e0', 0.25)} />
        <mesh material={std('#f2f2ee', 0.2)} position={[0, 0.8, 0.02]}>
          <cylinderGeometry args={[0.17, 0.13, 0.08, 28]} />
        </mesh>
        <mesh material={std('#c8c8cc', 0.2, 0.95)} position={[0, 0.92, -0.17]} rotation={[0.9, 0, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.16, 10]} />
        </mesh>
        <group position={[-0.28, 0.86, -0.12]}>
          <mesh material={std('#e8d8c0', 0.3)}>
            <cylinderGeometry args={[0.03, 0.03, 0.08, 12]} />
          </mesh>
        </group>
        <Box size={[0.07, 0.025, 0.04]} position={[0.26, 0.855, -0.1]} material={std('#f0ece0', 0.5)} />
      </group>
      <Box size={[0.7, 0.06, 0.07]} position={[MIRROR.x, MIRROR.y + MIRROR.h / 2 + 0.1, -2.17]} material={std('#8a8a88', 0.6)} />
      <mesh position={[MIRROR.x, MIRROR.y + MIRROR.h / 2 + 0.1, -2.13]} material={basic(mood === 'police' || mood === 'footage' || mood === 'night' ? 'lightbar-off' : 'lightbar', mood === 'police' || mood === 'footage' || mood === 'night' ? '#2a2a2a' : '#6a665e')}>
        <boxGeometry args={[0.64, 0.035, 0.01]} />
      </mesh>
      {mirrorOn && <BathMirror msg={msg as 0 | 1 | 2} />}
      {!mirrorOn && (
        <mesh position={[MIRROR.x, MIRROR.y, MIRROR.z]} material={std('#4a4c50', 0.08, 0.9)}>
          <planeGeometry args={[MIRROR.w, MIRROR.h]} />
        </mesh>
      )}
      {/* toilet, towel rail */}
      <group position={[3.5, 0, -0.75]}>
        <Box size={[0.2, 0.42, 0.42]} position={[0.2, 0.6, 0]} material={std('#f0f0ec', 0.25)} />
        <mesh material={std('#f0f0ec', 0.25)} position={[-0.05, 0.22, 0]} scale={[1.2, 1, 0.9]}>
          <cylinderGeometry args={[0.18, 0.14, 0.44, 24]} />
        </mesh>
        <mesh material={std('#f0f0ec', 0.25)} position={[-0.05, 0.45, 0]} scale={[1.25, 1, 0.95]}>
          <cylinderGeometry args={[0.19, 0.19, 0.03, 24]} />
        </mesh>
      </group>
      <mesh position={[3.82, 1.2, -1.5]} material={std('#c8c8cc', 0.25, 0.9)} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.012, 0.012, 0.6, 8]} />
      </mesh>
      <Box size={[0.04, 0.6, 0.5]} position={[3.79, 0.95, -1.5]} material={std('#6a7a8a', 0.95)} />
    </group>
  );
};

// ============================================================== the landlord's office
const Office: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const wall = std('#6e6656', 0.95);
  const leaf = std('#4a3424', 0.5);
  const speaking = (shot === 'landlord1' && t > L(14) - 0.1 && t < LE(14)) || (shot === 'landlord2' && t > L(17) - 0.1 && t < LE(19));
  return (
    <group position={OFFICE}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={std('#3a2e26', 0.8)} receiveShadow>
        <planeGeometry args={[6, 6]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 2.6, 0]} material={std('#b8b2a4', 0.95)}>
        <planeGeometry args={[6, 6]} />
      </mesh>
      <Box size={[6, 2.6, 0.1]} position={[0, 1.3, -1.55]} material={wall} />
      <Box size={[0.1, 2.6, 6]} position={[-2.0, 1.3, 0]} material={wall} />
      <Box size={[0.1, 2.6, 6]} position={[2.0, 1.3, 0]} material={wall} />
      <Box size={[6, 2.6, 0.1]} position={[0, 1.3, 2.6]} material={wall} />
      {/* the key board behind him: 4B's hook is empty */}
      <group position={[-0.05, 1.55, -1.49]}>
        <Box size={[1.36, 0.92, 0.03]} position={[0, 0, 0]} material={std('#3a2818', 0.6)} />
        <mesh position={[0, 0, 0.017]}>
          <planeGeometry args={[1.3, 0.86]} />
          <meshStandardMaterial map={keyboardTex()} roughness={0.8} />
        </mesh>
      </group>
      {/* the window with blinds, grey morning behind */}
      <group position={[-1.35, 1.5, -1.49]}>
        <mesh position={[0, 0, -0.02]}>
          <planeGeometry args={[0.8, 1.1]} />
          <meshBasicMaterial color="#9aa2ac" toneMapped={false} />
        </mesh>
        {Array.from({length: 16}, (_, k) => (
          <mesh key={k} position={[0, 0.52 - k * 0.068, 0.01]} rotation={[0.5, 0, 0]} material={std('#d8d2c4', 0.6)}>
            <boxGeometry args={[0.82, 0.004, 0.05]} />
          </mesh>
        ))}
      </group>
      {/* filing cabinets, a calendar */}
      <group position={[1.35, 0, -1.2]}>
        <Box size={[0.5, 1.35, 0.6]} position={[0, 0.675, 0]} material={std('#6a6e66', 0.45, 0.4)} />
        {[0.3, 0.65, 1.0].map((y) => (
          <Box key={y} size={[0.18, 0.025, 0.02]} position={[0, y + 0.12, 0.31]} material={std('#b8b8b4', 0.3, 0.8)} cast={false} />
        ))}
        <Box size={[0.35, 0.12, 0.25]} position={[0.02, 1.41, 0]} material={std('#e4dcc8', 0.9)} />
      </group>
      <Box size={[0.3, 0.4, 0.01]} position={[0.95, 1.7, -1.495]} material={std('#e8e4da', 0.9)} cast={false} />
      {/* the desk */}
      <group position={[0, 0, -0.2]}>
        <Box size={[1.5, 0.05, 0.75]} position={[0, 0.74, 0]} material={leaf} />
        {[-0.7, 0.7].map((x) => (
          <Box key={x} size={[0.06, 0.72, 0.7]} position={[x, 0.36, 0]} material={leaf} />
        ))}
        <Box size={[1.36, 0.5, 0.03]} position={[0, 0.45, 0.33]} material={leaf} />
        {/* the desk phone on speaker (its red light on while he talks) */}
        <group position={[0.42, 0.765, 0.05]} rotation={[0, -0.3, 0]}>
          <Box size={[0.22, 0.06, 0.2]} position={[0, 0.03, 0]} material={std('#1c1c1e', 0.4)} />
          <mesh material={std('#1c1c1e', 0.4)} position={[-0.04, 0.075, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 1]}>
            <capsuleGeometry args={[0.025, 0.16, 6, 12]} />
          </mesh>
          {Array.from({length: 12}, (_, k) => (
            <Box key={k} size={[0.022, 0.006, 0.018]} position={[0.05 + (k % 3) * 0.03, 0.062, -0.05 + Math.floor(k / 3) * 0.028]} material={std('#3a3a3c', 0.5)} cast={false} />
          ))}
          <mesh position={[0.08, 0.063, 0.075]}>
            <sphereGeometry args={[0.006, 10, 8]} />
            <meshBasicMaterial color={speaking ? new THREE.Color(3, 0.3, 0.2) : '#3a0a08'} toneMapped={false} />
          </mesh>
        </group>
        {/* the banker's lamp */}
        <group position={[-0.5, 0.765, -0.18]} visible={shot !== 'file'}>
          <mesh material={std('#c0a058', 0.3, 0.45)} position={[0, 0.02, 0]}>
            <cylinderGeometry args={[0.08, 0.09, 0.04, 20]} />
          </mesh>
          <mesh material={std('#c0a058', 0.3, 0.45)} position={[0, 0.17, 0]}>
            <cylinderGeometry args={[0.01, 0.01, 0.3, 8]} />
          </mesh>
          <mesh material={std('#1e5a3a', 0.2)} position={[0, 0.33, 0.05]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 1]}>
            <cylinderGeometry args={[0.07, 0.07, 0.3, 24, 1, false, 0, Math.PI]} />
          </mesh>
          <mesh position={[0, 0.29, 0.05]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[0.28, 0.12]} />
            <meshBasicMaterial color="#fff0c8" toneMapped={false} />
          </mesh>
        </group>
        <pointLight position={[-0.5, 1.005, -0.06]} intensity={shot === 'file' ? 0.25 : 0.7} distance={2.6} decay={1.6} color="#ffd9a0" castShadow />
        {/* papers, a ledger, the old tenant card, a mug, a ring of keys */}
        <Box size={[0.32, 0.01, 0.42]} position={[0.05, 0.77, 0.08]} rotation={[0, 0.1, 0]} material={std('#e8e2d2', 0.9)} cast={false} />
        <Box size={[0.3, 0.035, 0.22]} position={[-0.05, 0.783, -0.22]} rotation={[0, -0.15, 0]} material={std('#4a1e1a', 0.7)} />
        <mesh position={[-0.28, 0.7665, -0.02]} rotation={[-Math.PI / 2, 0, 0.12]}>
          <planeGeometry args={[0.24, 0.15]} />
          <meshStandardMaterial map={cardTex()} roughness={0.85} />
        </mesh>
        <group position={[0.62, 0.815, -0.2]}>
          <Mug color="#e8e2d6" />
        </group>
        <mesh material={std('#c0a058', 0.3, 0.45)} position={[0.2, 0.772, 0.25]} rotation={[-Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.03, 0.004, 6, 20]} />
        </mesh>
      </group>
      {/* his chair */}
      <group position={[0, 0, -0.82]}>
        <Box size={[0.55, 0.08, 0.5]} position={[0, 0.46, 0]} material={std('#2a1e16', 0.6)} />
        <Box size={[0.55, 0.7, 0.07]} position={[0, 0.85, -0.24]} material={std('#2a1e16', 0.6)} />
        <mesh material={std('#1a1a1a', 0.4, 0.6)} position={[0, 0.22, 0]}>
          <cylinderGeometry args={[0.03, 0.03, 0.44, 8]} />
        </mesh>
      </group>
      {shot !== 'file' && <Character outfit="landlord" face={shot === 'office' ? 'oldman' : 'oldmanGrave'} faceHi={shot !== 'office'} position={[0, 0.0, -0.74]} sit armL={-0.95} armR={-0.95} headPitch={shot === 'office' ? 0.28 : 0.08} breathe={t} hunch={0.12} />}
      <ambientLight intensity={0.12} color="#c8c0b0" />
      <Spot position={[-1.35, 2.0, -1.2]} target={[0.2, 0.8, 0.2]} color="#c8d0dc" intensity={6} angle={0.9} penumbra={1} distance={7} shadow />
    </group>
  );
};

// ============================================================== the motel room
const Motel: React.FC<{t: number}> = ({t}) => {
  const paper = m('nl-motelpaper', () => new THREE.MeshStandardMaterial({map: paperTex('motel', '#6a5a46', 'rgba(110,88,60,0.45)'), roughness: 0.95}));
  const neon = 0.75 + 0.25 * Math.sin(t * 1.7);
  return (
    <group position={MOTEL}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={std('#3a3430', 1)} receiveShadow>
        <planeGeometry args={[6, 6]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 2.5, 0]} material={std('#9a9488', 0.95)}>
        <planeGeometry args={[6, 6]} />
      </mesh>
      <Box size={[6, 2.5, 0.1]} position={[0, 1.25, -1.6]} material={paper} />
      <Box size={[0.1, 2.5, 6]} position={[-1.9, 1.25, 0]} material={paper} />
      <Box size={[0.1, 2.5, 6]} position={[1.9, 1.25, 0]} material={paper} />
      <Box size={[6, 2.5, 0.1]} position={[0, 1.25, 3.2]} material={paper} />
      {/* the bed: headboard, the patterned spread, pillows */}
      <group position={[0, 0, -0.55]}>
        <Box size={[1.5, 0.32, 2.0]} position={[0, 0.16, 0]} material={std('#2a221c', 0.6)} />
        <Box size={[1.5, 0.16, 2.0]} position={[0, 0.4, 0]} material={m('nl-spreadmat', () => new THREE.MeshStandardMaterial({map: spreadTex(), roughness: 0.95}))} />
        <Box size={[1.6, 0.9, 0.07]} position={[0, 0.75, -1.02]} material={std('#3a2a1e', 0.5)} />
        {[-0.38, 0.38].map((x) => (
          <mesh key={x} position={[x, 0.53, -0.75]} scale={[0.3, 0.08, 0.17]} material={std('#e0dcd0', 0.9)} castShadow>
            <sphereGeometry args={[1, 18, 12]} />
          </mesh>
        ))}
      </group>
      {/* a nightstand lamp (off), a framed print, the AC unit under the curtained window */}
      <group position={[-1.1, 0, -1.25]}>
        <Box size={[0.42, 0.55, 0.4]} position={[0, 0.275, 0]} material={std('#2a221c', 0.6)} />
        <mesh material={std('#c8b89a', 0.8)} position={[0, 0.78, 0]}>
          <cylinderGeometry args={[0.1, 0.15, 0.22, 20, 1, true]} />
        </mesh>
      </group>
      <Painting position={[0, 1.7, -1.54]} rotationY={0} v={3} size={[0.7, 0.45]} />
      <group position={[1.84, 0, 0.6]}>
        <mesh position={[-0.02, 1.4, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[1.3, 1.6]} />
          <meshBasicMaterial color={new THREE.Color(0.9 * neon, 0.18 * neon, 0.28 * neon)} toneMapped={false} />
        </mesh>
        {[-0.35, 0.35].map((z) => (
          <mesh key={z} position={[-0.06, 1.35, z]} material={std('#3a1e22', 0.95)}>
            <boxGeometry args={[0.04, 1.9, 0.62]} />
          </mesh>
        ))}
        <Box size={[0.3, 0.5, 0.9]} position={[-0.15, 0.25, 0]} material={std('#c8c4b8', 0.6)} />
      </group>
      {/* him, on the edge of the bed, the phone's light on his face */}
      <Character outfit="renter" face="fear" faceHi position={[0, 0.02, 0.38]} sit armR={-1.15} armROut={-0.32} armL={-0.25} headPitch={0.3} breathe={t} hunch={0.18} inHandR={<HandPhone />} />
      <pointLight position={[0.02, 1.05, 0.75]} intensity={0.35} distance={1.2} decay={1.6} color="#a8c4f0" />
      <Spot position={[1.75, 1.6, 0.6]} target={[-0.5, 0.8, 0.2]} color="#ff3050" intensity={3.2 * neon} angle={0.9} penumbra={1} distance={5} />
      <Spot position={[1.75, 2.1, 1.1]} target={[-0.6, 0.4, 1.4]} color="#3a58ff" intensity={1.2} angle={0.7} penumbra={1} distance={5} />
      <ambientLight intensity={0.05} color="#8a8aa8" />
    </group>
  );
};

// ============================================================== the people in the flat, per shot
const People: React.FC<{t: number; shot: ShotId; mood: Mood}> = ({t, shot}) => {
  const st = shotOf(shot);
  const u = clamp((t - st.start) / (st.end - st.start));
  const me = (pos: V3, yaw: number, extra: Partial<React.ComponentProps<typeof Character>> = {}) => (
    <Character outfit="renter" face="stare" faceHi position={pos} rotationY={yaw} breathe={t} {...extra} />
  );
  const officer = (pos: V3, yaw: number, o: 'officer' | 'officer2', extra: Partial<React.ComponentProps<typeof Character>> = {}) => (
    <Character outfit={o} face="calm" position={pos} rotationY={yaw} breathe={t + 1} {...extra} />
  );
  switch (shot) {
    case 'morning':
      return me([4.25, 0, 3.3], Math.PI / 2, {headPitch: 0.05, face: 'stare'});
    case 'alone':
      return (
        <group>
          {me([3.12, 0, 2.5], 2.75, {face: 'tired', armR: -1.3, armROut: -0.25, inHandR: <group position={[0, -0.58, 0.05]}><Mug /></group>})}
          {/* in the gap of the bedroom door: half a grey face, watching */}
          <Character outfit="lodger" face="lodger" faceHi position={[-0.3, 0, 1.24]} rotationY={1.1} headYaw={0.1} />
          <Spot position={[1.3, 1.9, 2.3]} target={[-0.18, 1.5, 1.28]} color="#c8d0dc" intensity={3} angle={0.05} penumbra={1} distance={3} />
        </group>
      );
    case 'check':
      return me([4.5, 0, 3.28], Math.PI / 2, {hunch: 0.32, headPitch: 0.3, armR: -0.8, armL: -0.3});
    case 'wall':
      return me([3.55, 0, 3.65], 0.94, {face: 'fear', headPitch: 0.42});
    case 'bathroom': {
      const k = easeOut(clamp(u * 1.25));
      const p: V3 = [lerp(2.3, 2.45, k), 0, lerp(1.1, -0.15, k)];
      return me(p, Math.PI - 0.15 * k, {walk: k < 1 ? t * 6.4 : 0, stride: 0.35, face: k > 0.8 ? 'fear' : 'stare', headYaw: -0.5 * easeInOut(clamp((u - 0.55) / 0.3))});
    }
    case 'msg1':
      return me([2.85, 0, -1.2], Math.PI, {face: 'fear'});
    case 'silence':
      return me([2.0, 0.02, 3.98], Math.PI, {sit: true, armR: -1.05, armROut: -0.3, headPitch: 0.35, inHandR: <HandPhone />});
    case 'saidno':
      return me([2.0, 0.02, 3.98], Math.PI, {sit: true, face: 'fear', armR: -1.05, armROut: -0.3, headPitch: 0.12, inHandR: <HandPhone />});
    case 'over':
      return me([2.0, 0.02, 3.98], Math.PI, {sit: true, face: 'tired', headPitch: -0.12});
    case 'leave': {
      const k = clamp((t - st.start - 0.9) / 2.4);
      const p: V3 = [lerp(4.05, 5.9, k), 0, lerp(3.32, 3.4, k)];
      return (
        <group>
          {me(p, Math.PI / 2, {walk: k > 0 && k < 1 ? t * 6.4 : 0, stride: 0.35, face: 'tired'})}
          {/* a bag over his shoulder */}
          <mesh position={[p[0] - 0.02, 0.95, p[2] - 0.3]} rotation={[0, 0, Math.PI / 2]} material={std('#2e3a2a', 0.9)} castShadow>
            <capsuleGeometry args={[0.13, 0.32, 8, 16]} />
          </mesh>
        </group>
      );
    }
    case 'shelf': {
      // his hand leaves the phone on the shelf
      const k = easeInOut(clamp((t - st.start - 0.6) / 0.9));
      const hand: V3 = [lerp(4.6, 4.15, k), lerp(1.29, 1.18, k), lerp(1.62, 1.85, k)];
      return <Reach elbow={add(hand, [-0.38, -0.1, 0.2])} hand={hand} sleeve={std('#7a2a26', 0.95)} skin={std('#ebe1d4', 0.4)} />;
    }
    case 'inside': {
      // the grey hand, reaching in from the dark, turns the bolt
      const reach = easeOut(clamp((t - st.start) / 0.5));
      const back = easeInOut(clamp((t - cue.insideClick - 0.35) / 0.6));
      const hand: V3 = add(DEADBOLT, [lerp(-0.22, -0.055, reach) - back * 0.2, lerp(-0.12, -0.05, reach) - back * 0.06, lerp(0.22, 0.05, reach) + back * 0.2]);
      const twist = easeInOut(clamp((t - (cue.insideClick - 0.45)) / 0.45));
      return <Reach elbow={add(hand, [-0.3, -0.22, 0.3])} hand={hand} sleeve={std('#b4b3ab', 0.6)} skin={std('#a9a8a0', 0.6)} fingers roll={twist * 1.2} />;
    }
    case 'lock': {
      const reach = easeOut(clamp((t - st.start) / 0.5));
      const back = easeInOut(clamp((t - cue.lockClick - 0.3) / 0.5));
      const hand: V3 = add(DEADBOLT, [lerp(-0.22, -0.06, reach) - back * 0.2, -0.015 - back * 0.05, lerp(0.22, 0.05, reach) + back * 0.18]);
      return <Reach elbow={add(hand, [-0.32, -0.2, 0.3])} hand={hand} sleeve={std('#7a2a26', 0.95)} skin={std('#ebe1d4', 0.4)} />;
    }
    case 'prints': {
      // a gloved hand brushing powder over the bolt in small circles
      const a = t * 9;
      const hand: V3 = add(DEADBOLT, [-0.16 + Math.cos(a) * 0.01, -0.1 + Math.sin(a) * 0.01, 0.12]);
      return (
        <Reach elbow={add(hand, [-0.3, -0.22, 0.3])} hand={hand} sleeve={std('#18233b', 0.9)} skin={std('#141416', 0.5)}>
          <group position={[0, 0.07, 0]} rotation={[0.9, 0, 0.5]}>
            <mesh material={std('#2a1e16', 0.5)} position={[0, 0.06, 0]}>
              <cylinderGeometry args={[0.006, 0.006, 0.12, 8]} />
            </mesh>
            <mesh material={std('#4a4a4a', 1)} position={[0, 0.14, 0]}>
              <sphereGeometry args={[0.025, 12, 8]} />
            </mesh>
          </group>
        </Reach>
      );
    }
    case 'police': {
      const k = easeInOut(clamp((t - st.start - 0.1) / 1.3));
      return (
        <group>
          {officer([lerp(5.7, 4.15, k), 0, 3.25], -Math.PI / 2, 'officer', {walk: k < 1 ? t * 6 : 0, stride: 0.3, armR: -1.2, inHandR: <Torch />})}
          {officer([lerp(6.3, 4.75, k), 0, 3.55], -Math.PI / 2 - 0.3, 'officer2', {walk: k < 1 ? t * 6 + 1 : 0, stride: 0.3, armR: -1.2, inHandR: <Torch />})}
          {me([1.7, 0, 2.6], Math.PI / 2, {face: 'fear', headPitch: 0.05})}
        </group>
      );
    }
    case 'search':
      return officer([-1.3, 0, 2.3], -Math.PI / 2 - 0.45, 'officer', {armR: -1.25, headPitch: 0.25, inHandR: <Torch />});
    case 'evidence':
      return (
        <group>
          {officer([3.85, 0, 1.15], Math.atan2(2.9 - 3.85, 1.9 - 1.15), 'officer', {armR: -0.15})}
          {officer([4.3, 0, 2.5], Math.atan2(2.9 - 4.3, 1.9 - 2.5), 'officer2', {headPitch: 0.35, armR: -0.9, armL: -0.9})}
          {me([2.9, 0, 1.9], Math.atan2(3.85 - 2.9, 1.15 - 1.9), {face: 'tired'})}
        </group>
      );
    case 'home': {
      const k = clamp((t - st.start - 0.5) / 1.7);
      const p: V3 = [lerp(5.8, 4.6, k), 0, lerp(3.4, 3.3, k)];
      return me(p, -Math.PI / 2, {walk: k > 0 && k < 1 ? t * 6.4 : 0, stride: 0.33, face: 'tired'});
    }
    case 'doorway':
      return me([2.32, 0, 0.32], Math.PI, {face: 'fear'});
    case 'msg2':
    case 'under':
    case 'never':
      return me([2.88, 0, -1.25], Math.PI, {face: 'fear', headPitch: shot === 'under' || shot === 'never' ? 0.12 : 0});
    case 'bedroomdoor':
      return me([1.55, 0, 0.8], -Math.PI / 2 - 0.2, {face: 'fear'});
    case 'footage': {
      const s = lodgerAt(t);
      if (t < cue.out - 0.2) return null;
      return (
        <Character
          outfit="lodger"
          face={t > cue.arrive ? 'lodgerWhisper' : 'lodger'}
          faceHi
          position={s.pos}
          rotationY={s.yaw}
          walk={s.walk}
          stride={0.32}
          headYaw={s.headYaw}
          headPitch={-0.04 + s.lean * 0.12}
          hunch={0.1 + s.lean * 0.06}
          breathe={t}
        />
      );
    }
    default:
      return null;
  }
};

// ============================================================== light per mood
const FlatLights: React.FC<{t: number; shot: ShotId; mood: Mood}> = ({t, shot, mood}) => {
  const bathLit = ['bathroom', 'msg1', 'doorway', 'msg2', 'under', 'never', 'light'].includes(shot);
  return (
    <group>
      {mood === 'night' && (
        <>
          <ambientLight intensity={0.05} color="#8a9ac8" />
          {/* the street lamp through the blinds */}
          <Spot position={[2.3, 3.2, 7.2]} target={[2.6, 0.4, 2.2]} color="#a8b8e0" intensity={14} angle={0.5} penumbra={0.9} distance={14} shadow />
          {/* a cool fill on the door for the hook */}
          <Spot position={[2.6, 2.4, 2.6]} target={[5, 1.1, 3.4]} color="#9aaad8" intensity={6} angle={0.45} penumbra={1} distance={6} />
          <Spot position={[4.3, 1.9, 2.9]} target={DEADBOLT} color="#b8c4ec" intensity={2.5} angle={0.35} penumbra={1} distance={3} />
          <pointLight position={[3.8, 1.4, 3.0]} intensity={0.5} distance={3.5} decay={1.6} color="#b8c4e8" />
          {shot === 'neverfound' && <Spot position={[2.4, 2.3, 2.6]} target={[0, 1.1, 1.0]} color="#8a9ad0" intensity={5} angle={0.4} penumbra={1} distance={6} />}
          {shot === 'shelf' && <pointLight position={[4.4, 1.5, 1.55]} intensity={0.5} distance={1.6} decay={1.6} color="#c8d4f0" />}
        </>
      )}
      {mood === 'morning' && (
        <>
          <hemisphereLight args={['#d8dce4', '#5a5048', 0.9]} />
          <Spot position={[2.3, 3.0, 7.5]} target={[2.4, 0.2, 1.5]} color="#e8ecf4" intensity={22} angle={0.55} penumbra={1} distance={16} shadow />
          <pointLight position={[3.5, 2.2, 1.8]} intensity={0.9} distance={6} decay={1.4} color="#e8e4dc" />
          <pointLight position={[4.0, 1.9, 3.1]} intensity={2.0} distance={3} decay={1.5} color="#e8e4dc" />
          <pointLight position={[-1.9, 2.1, 1.6]} intensity={0.5} distance={5} decay={1.4} color="#c8d0e0" />
        </>
      )}
      {mood === 'evening' && (
        <>
          <hemisphereLight args={['#c8a888', '#2a201c', shot === 'bedroomdoor' || shot === 'knock' ? 0.12 : 0.4]} />
          {shot === 'light' && <pointLight position={[2.5, 1.9, -0.5]} intensity={2.2} distance={3.5} decay={1.6} color="#fff4e0" />}
          {shot === 'home' && <pointLight position={[4.2, 2.0, 3.0]} intensity={0.6} distance={4} decay={1.6} color="#ffcf98" />}
          <Spot position={[1.0, 1.9, 7.5]} target={[3.2, 0.6, 1.0]} color="#ff9a5a" intensity={shot === 'bedroomdoor' || shot === 'knock' ? 6 : 14} angle={0.45} penumbra={1} distance={16} shadow />
                    {(shot === 'bedroomdoor' || shot === 'knock') && <Spot position={[3.6, 2.3, 1.2]} target={[0, 1.4, 1.0]} color="#8a7a6a" intensity={1.4} angle={0.85} penumbra={1} distance={7} />}
        </>
      )}
      {mood === 'police' && (
        <>
          <ambientLight intensity={0.1} color="#8a9ac8" />
          <pointLight position={[2.5, 2.2, 2.4]} intensity={0.45} distance={6} decay={1.4} color="#9aa8d8" />
          <pointLight position={[-1.6, 2.1, 1.2]} intensity={0.4} distance={4} decay={1.4} color="#9aa8d8" />
          {/* red and blue through the window: they swell and fade smoothly, never hard toggles */}
          <Spot position={[1.6, 2.6, 7.2]} target={[2.0, 0.8, 1.5]} color="#ff2020" intensity={12 * (0.5 + 0.5 * Math.sin(t * 5.2))} angle={0.6} penumbra={1} distance={14} />
          <Spot position={[3.0, 2.6, 7.2]} target={[3.0, 0.8, 1.5]} color="#2a50ff" intensity={12 * (0.5 - 0.5 * Math.sin(t * 5.2))} angle={0.6} penumbra={1} distance={14} />
          <Spot position={[-1.9, 2.4, 6.0]} target={[-1.9, 0.6, 0.6]} color="#ff2020" intensity={5 * (0.5 + 0.5 * Math.sin(t * 5.2 + 1))} angle={0.6} penumbra={1} distance={10} />
          <Spot position={[-1.5, 2.4, 6.0]} target={[-1.5, 0.6, 0.6]} color="#2a50ff" intensity={5 * (0.5 - 0.5 * Math.sin(t * 5.2 + 1))} angle={0.6} penumbra={1} distance={10} />
          {/* their torches */}
          {shot === 'police' && (
            <>
              <Spot position={[lerp(5.6, 4.0, easeInOut(clamp((t - shotOf('police').start - 0.1) / 1.3))), 1.25, 3.2]} target={[1.6, 0.6, 2.4]} color="#f0f0ff" intensity={24} angle={0.22} penumbra={0.6} distance={10} shadow />
            </>
          )}
          {shot === 'search' && <pointLight position={[-2.4, 0.6, 0.9]} intensity={0.5} distance={2.5} decay={1.6} color="#e8ecff" />}
          {shot === 'nothing' && <pointLight position={[-1.6, 1.2, -0.3]} intensity={0.6} distance={2} decay={1.6} color="#e8ecff" />}
          {shot === 'search' && <Spot position={[-1.6, 1.3, 2.1]} target={[-2.6, 0.25, 0.9 + Math.sin(t * 1.2) * 0.3]} color="#f0f0ff" intensity={24} angle={0.22} penumbra={0.6} distance={8} shadow />}
          {shot === 'nothing' && <Spot position={[-1.4, 1.45, 1.3]} target={[-1.6 + Math.sin(t * 1.4) * 0.3, 1.2, -0.75]} color="#f0f0ff" intensity={24} angle={0.25} penumbra={0.6} distance={8} shadow />}
          {shot === 'prints' && <Spot position={[4.4, 1.6, 3.0]} target={DEADBOLT} color="#f0f0ff" intensity={5} angle={0.3} penumbra={0.8} distance={4} />}
          {shot === 'evidence' && <pointLight position={[3.6, 1.2, 1.7]} intensity={0.5} distance={4} decay={1.6} color="#c8d0f0" />}
          {shot === 'noone' && <Spot position={[2.3, 1.5, 0.6]} target={[2.4 + Math.sin(t * 1.3) * 0.5, 0.6, -2.0]} color="#f0f0ff" intensity={24} angle={0.25} penumbra={0.6} distance={8} shadow />}
        </>
      )}
      {mood === 'footage' && (
        <>
          <ambientLight intensity={0.12} color="#c8d0e0" />
          <Spot position={[2.3, 3.2, 7.2]} target={[1.5, 0.4, 1.8]} color="#a8b8e0" intensity={14} angle={0.55} penumbra={0.9} distance={14} shadow />
          {/* the phone's night mode: whatever comes close to it gets bright */}
          <pointLight position={[PHONE_CAM[0] - 0.1, PHONE_CAM[1] + 0.6, PHONE_CAM[2] + 0.3]} intensity={0.7} distance={3.6} decay={1.6} color="#e8f0ff" />
        </>
      )}
      {bathLit && (
        <>
          <pointLight position={[MIRROR.x - 0.4, 2.2, -0.6]} intensity={0.9} distance={4} decay={1.5} color="#fff0dc" castShadow />
          <pointLight position={[MIRROR.x, MIRROR.y + 0.6, -1.9]} intensity={0.2} distance={2.2} decay={1.6} color="#fff6e8" />
        </>
      )}
    </group>
  );
};

export const NeverLeftScene: React.FC<{t: number; shot: ShotId; set: SetName; mood: Mood}> = ({t, shot, set, mood}) => {
  if (set === 'office') {
    return (
      <>
        <Atmos color="#0a0908" density={0} />
        <Office t={t} shot={shot} />
      </>
    );
  }
  if (set === 'motel') {
    return (
      <>
        <Atmos color="#060506" density={0} />
        <Motel t={t} />
      </>
    );
  }
  return (
    <>
      <Atmos color="#030406" density={0} />
      <Apartment t={t} shot={shot} mood={mood} />
      <People t={t} shot={shot} mood={mood} />
      <FlatLights t={t} shot={shot} mood={mood} />
    </>
  );
};
