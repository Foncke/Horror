import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {Character} from '../../three/Character';
import {Box, glow, std} from '../../three/Common';
import {FaceKind, boardsTexture, canvasTexture, cityTexture, paintingTexture} from '../../three/textures';
import {clamp, easeInOut, hash, lerp} from '../../lib/timeline';
import {Layer1} from '../seventeen/Leaner';
import {
  DOOR, GLASS, GLASS_Z, HALL, MOM_IN_FROM, MOM_IN_TO, MOM_STAND, MOM_TO_SON, ROOM, SON_TO_MOM, SECOND, SON_BED, SON_BED_YAW, SON_STAND, ShotId, TOWER, WOMAN_FAR,
  WOMAN_NEAR, add, cue, isHall, isMirror, isTower, momInAt, secondNight, turnAt,
} from './cues';

type V3 = [number, number, number];
const {W, D, H} = ROOM;
const mats = new Map<string, THREE.Material>();
const m = (key: string, make: () => THREE.Material) => {
  if (!mats.has(key)) mats.set(key, make());
  return mats.get(key)!;
};
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// ============================================================== textures
/** Dark wallpaper: a faded vertical stripe with a small motif. */
const wallTex = () =>
  canvasTexture(
    'mi-wall',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#4a4e5a';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 32) {
        ctx.fillStyle = 'rgba(255,255,255,0.035)';
        ctx.fillRect(x, 0, 14, h);
      }
      ctx.fillStyle = 'rgba(0,0,0,0.08)';
      for (let y = 16; y < h; y += 32)
        for (let x = 7; x < w; x += 32) {
          ctx.beginPath();
          ctx.arc(x, y, 3, 0, Math.PI * 2);
          ctx.fill();
        }
    },
    {repeat: [6, 3]},
  );

/** The digital alarm clock's face: red segments. */
const clockTex = (text: string) =>
  canvasTexture(`mi-clock-${text}`, 256, 112, (ctx, w, h) => {
    ctx.fillStyle = '#060404';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ff2a1a';
    ctx.shadowColor = '#ff2a1a';
    ctx.shadowBlur = 14;
    ctx.font = '700 84px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 4);
    ctx.font = '700 16px monospace';
    ctx.shadowBlur = 0;
    ctx.fillText('AM', w - 26, 24);
  });

/** The photo he took: the window, black glass and city lights, and no one in it. */
const photoTex = () =>
  canvasTexture('mi-photo', 240, 480, (ctx, w, h) => {
    ctx.fillStyle = '#05060a';
    ctx.fillRect(0, 0, w, h);
    // the picture
    const px = 10;
    const py = 70;
    const pw = w - 20;
    const ph = 300;
    const g = ctx.createLinearGradient(0, py, 0, py + ph);
    g.addColorStop(0, '#0c1224');
    g.addColorStop(1, '#2a2440');
    ctx.fillStyle = '#20232c';
    ctx.fillRect(px, py, pw, ph);
    ctx.fillStyle = g;
    ctx.fillRect(px + 28, py + 40, pw - 56, ph - 90);
    const r = rng(5);
    for (let i = 0; i < 70; i++) {
      ctx.fillStyle = r() > 0.4 ? 'rgba(255,214,140,0.85)' : 'rgba(170,200,255,0.7)';
      ctx.fillRect(px + 30 + r() * (pw - 60), py + 120 + r() * (ph - 175), 2, 2);
    }
    ctx.strokeStyle = '#3a3e48';
    ctx.lineWidth = 5;
    ctx.strokeRect(px + 28, py + 40, pw - 56, ph - 90);
    ctx.beginPath();
    ctx.moveTo(w / 2, py + 40);
    ctx.lineTo(w / 2, py + ph - 50);
    ctx.stroke();
    // the photos app around it
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.font = '600 16px Inter';
    ctx.fillText('‹  Today 3:00 AM', 12, 34);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    for (let i = 0; i < 5; i++) ctx.fillRect(14 + i * 44, h - 70, 38, 38);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(14, h - 70, 38, 38);
  });

/** Windows of the towers across the city: a grid, a few lit. */
const towerWinTex = (seed: number) =>
  canvasTexture(
    `mi-towerwin-${seed}`,
    256,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#14161c';
      ctx.fillRect(0, 0, w, h);
      const r = rng(seed);
      for (let y = 6; y < h; y += 16)
        for (let x = 6; x < w; x += 16) {
          const lit = r();
          ctx.fillStyle = lit > 0.86 ? (r() > 0.5 ? '#f5c98a' : '#cfe0ff') : lit > 0.8 ? '#6a5a44' : '#0a0b0f';
          ctx.fillRect(x, y, 9, 10);
        }
    },
    {repeat: [1, 1]},
  );

/** Condensation on the glass, and the letters written in it (redrawn as the writing goes on). */
const FOG = {canvas: null as HTMLCanvasElement | null, tex: null as THREE.CanvasTexture | null, key: ''};
type Stroke = [number, number][];
/** "LET ME IN" as finger strokes in a 0..1 box (y down), in writing order. */
const LETTERS: Stroke[] = (() => {
  const out: Stroke[] = [];
  const at = (x0: number, y0: number, sx: number, sy: number, strokes: Stroke[]) => strokes.forEach((s) => out.push(s.map(([x, y]) => [x0 + x * sx, y0 + y * sy])));
  const sx = 0.075;
  const sy = 0.105;
  const gap = 0.035;
  // three short rows, centred on the pane (a little wobble, as a finger writes)
  const row = (y: number, x0: number) => (i: number) => x0 + i * (sx + gap);
  const r1 = row(0.25, 0.5 - (3 * sx + 2 * gap) / 2);
  at(r1(0), 0.25, sx, sy, [[[0, 0], [0.02, 1], [0.85, 0.97]]]); // L
  at(r1(1), 0.25, sx, sy, [[[0.85, 0.02], [0, 0], [0.03, 1], [0.88, 0.98]], [[0.02, 0.5], [0.65, 0.52]]]); // E
  at(r1(2), 0.25, sx, sy, [[[0, 0.02], [1, 0]], [[0.5, 0.01], [0.48, 1]]]); // T
  const r2 = row(0.41, 0.5 - (2 * sx + gap) / 2);
  at(r2(0), 0.41, sx, sy, [[[0, 1], [0.03, 0], [0.5, 0.62], [0.97, 0], [1, 1]]]); // M
  at(r2(1), 0.41, sx, sy, [[[0.85, 0.02], [0, 0], [0.03, 1], [0.88, 0.98]], [[0.02, 0.5], [0.65, 0.52]]]); // E
  const r3 = row(0.57, 0.5 - (sx * 0.45 + gap + sx) / 2);
  at(r3(0) - 0.02, 0.57, sx, sy, [[[0.4, 0], [0.42, 1]]]); // I
  at(r3(0) + sx * 0.45 + gap - 0.02, 0.57, sx, sy, [[[0, 1], [0.02, 0], [0.98, 1], [1, 0]]]); // N
  return out;
})();
const strokeLen = (s: Stroke) => s.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - s[i][0], p[1] - s[i][1]), 0);
const TOTAL = LETTERS.reduce((a, s) => a + strokeLen(s), 0);

const fogTexture = (fog: number, write: number) => {
  const key = `${Math.round(fog * 60)}-${Math.round(write * 120)}`;
  if (!FOG.canvas) {
    FOG.canvas = document.createElement('canvas');
    FOG.canvas.width = 512;
    FOG.canvas.height = 512;
    FOG.tex = new THREE.CanvasTexture(FOG.canvas);
    FOG.tex.colorSpace = THREE.SRGBColorSpace;
  }
  if (FOG.key !== key) {
    FOG.key = key;
    const ctx = FOG.canvas.getContext('2d')!;
    const w = 512;
    const h = 512;
    ctx.clearRect(0, 0, w, h);
    // the mist: thicker low on the pane, uneven, with a soft edge that spreads with `fog`
    const r = rng(77);
    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 260; i++) {
      const x = r() * w;
      const y = h * (0.15 + r() * 0.85);
      const rad = 30 + r() * 70;
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      const a = 0.05 * fog * (0.55 + 0.45 * (y / h));
      g.addColorStop(0, `rgba(190,200,212,${a})`);
      g.addColorStop(1, 'rgba(190,200,212,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // the letters: wiped clear through the mist, with a brighter rim and a drip or two
    let left = write * TOTAL;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const drips: [number, number][] = [];
    for (const s of LETTERS) {
      if (left <= 0) break;
      const pts: [number, number][] = [s[0]];
      for (let i = 1; i < s.length && left > 0; i++) {
        const [x0, y0] = s[i - 1];
        const [x1, y1] = s[i];
        const l = Math.hypot(x1 - x0, y1 - y0);
        const u = Math.min(1, left / l);
        pts.push([x0 + (x1 - x0) * u, y0 + (y1 - y0) * u]);
        left -= l;
      }
      const path = () => {
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * w, y * h) : ctx.moveTo(x * w, y * h)));
      };
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth = 13;
      path();
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = 'rgba(225,232,240,0.22)';
      ctx.lineWidth = 2.5;
      path();
      ctx.stroke();
      drips.push(pts[pts.length - 1]);
    }
    // drips run down from where the strokes ended, slowly
    ctx.globalCompositeOperation = 'destination-out';
    drips.forEach(([x, y], i) => {
      if (i % 2) return;
      const len = 0.02 + 0.06 * hash(i * 3.1) * clamp(write * 1.2);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x * w, y * h);
      ctx.lineTo(x * w + 1, (y + len) * h);
      ctx.stroke();
    });
    ctx.globalCompositeOperation = 'source-over';
    FOG.tex!.needsUpdate = true;
  }
  return FOG.tex!;
};

// ============================================================== the sky and the city 14 floors up
const Night: React.FC = () => {
  const scene = useThree((s) => s.scene);
  useLayoutEffect(() => {
    scene.background = new THREE.Color('#0a0e1a');
    scene.fog = new THREE.FogExp2('#0c1120', 0.006);
  }, [scene]);
  return null;
};

const NEAR_TOWERS: {p: V3; s: V3; seed: number}[] = (() => {
  const r = rng(11);
  const out: {p: V3; s: V3; seed: number}[] = [];
  for (let i = 0; i < 26; i++) {
    const x = (r() - 0.5) * 140;
    const z = -30 - r() * 110;
    const h = 30 + r() * 80;
    out.push({p: [x, -42 + h / 2, z], s: [10 + r() * 14, h, 10 + r() * 14], seed: i + 3});
  }
  return out;
})();

/** Everything outside: towers with lit windows, the far city, the street far below with its lamps. */
const City: React.FC = () => {
  const far = useMemo(() => {
    const t = cityTexture().clone();
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.set(4, 1);
    t.needsUpdate = true;
    return t;
  }, []);
  return (
    <group>
      {/* the far city, a ring of skyline round the horizon */}
      <mesh position={[0, -10, -220]}>
        <planeGeometry args={[700, 120]} />
        <meshBasicMaterial map={far} fog={false} />
      </mesh>
      {/* a deep blue night sky with a faint orange city haze at the bottom */}
      <mesh position={[0, 60, -260]}>
        <planeGeometry args={[900, 260]} />
        <meshBasicMaterial fog={false} color="#0b1022" />
      </mesh>
      <mesh position={[0, 6, -230]}>
        <planeGeometry args={[900, 40]} />
        <meshBasicMaterial fog={false} color="#3a2a3a" transparent opacity={0.55} />
      </mesh>
      {NEAR_TOWERS.map((b, i) => (
        <mesh key={i} position={b.p}>
          <boxGeometry args={b.s} />
          <meshStandardMaterial color="#1a1c22" map={towerWinTex(b.seed)} emissiveMap={towerWinTex(b.seed)} emissive="#ffffff" emissiveIntensity={0.9} roughness={0.9} />
        </mesh>
      ))}
      {/* a red aircraft light on the tallest roofs, blinking softly */}
      {NEAR_TOWERS.filter((b) => b.s[1] > 85).map((b, i) => (
        <mesh key={i} position={[b.p[0], b.p[1] + b.s[1] / 2 + 0.6, b.p[2]]} material={glow('#ff3030', 2.0)}>
          <sphereGeometry args={[0.5, 10, 8]} />
        </mesh>
      ))}
      {/* the street, 42 m down: the road, lamps, a few car lights */}
      <mesh position={[0, -42, -40]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[300, 300]} />
        <meshStandardMaterial color="#0c0d10" roughness={1} />
      </mesh>
      <mesh position={[0, -41.98, -18]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[200, 12]} />
        <meshStandardMaterial color="#17181c" roughness={0.9} />
      </mesh>
      {Array.from({length: 24}, (_, i) => (
        <group key={i} position={[-90 + i * 8, -42, i % 2 ? -12.5 : -23.5]}>
          <mesh position={[0, 3.5, 0]} material={glow('#ffbf6a', 3)}>
            <sphereGeometry args={[0.35, 10, 8]} />
          </mesh>
          <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[3.5, 20]} />
            <meshBasicMaterial color="#5a4022" transparent opacity={0.45} />
          </mesh>
        </group>
      ))}
      {[[-30, -16, '#ffeecc'], [12, -20, '#ff3a2a'], [40, -15, '#ffeecc']].map(([x, z, col], i) => (
        <mesh key={i} position={[x as number, -41.6, z as number]} material={glow(col as string, 3)}>
          <boxGeometry args={[1.2, 0.3, 0.4]} />
        </mesh>
      ))}
      {/* the outside wall of his building, round the window: concrete, a ledge under each floor */}
      <group position={[0, 0, -D / 2 - 0.15]}>
        {[
          [-8.5 - GLASS.w / 4, 0, 15 - GLASS.w / 2, 90, -20],
          [8.5 + GLASS.w / 4, 0, 15 - GLASS.w / 2, 90, -20],
          [0, 0, GLASS.w, 0.75 + 44.25, 0.75 - (0.75 + 44.25) / 2],
          [0, 0, GLASS.w, 20, GLASS.y + GLASS.h / 2 + 10],
        ].map(([x, , w, h, y], i) => (
          <mesh key={i} position={[x, y, -0.06]}>
            <boxGeometry args={[w, h, 0.1]} />
            <meshStandardMaterial color="#2c2e33" roughness={0.95} />
          </mesh>
        ))}
        {Array.from({length: 16}, (_, k) => (
          <Box key={k} size={[30, 0.18, 0.35]} position={[0, 0.6 - k * 3, 0.1]} material={std('#3a3c42', 0.9)} cast={false} />
        ))}
      </group>
    </group>
  );
};

// ============================================================== the bedroom
/** The glass: a window, the woman behind it, the mist, the letters -- until it is shown to be a mirror. */
const Glass: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const mirrorNow = isMirror(shot);
  const reflector = useMemo(() => {
    const r = new Reflector(new THREE.PlaneGeometry(GLASS.w, GLASS.h), {textureWidth: 1440, textureHeight: 1440, color: new THREE.Color('#7a7c82'), clipBias: 0.002, multisample: 4});
    const get = r.getReflectionCamera;
    // the reflection also sees layer 1: the other one
    (r as unknown as {getReflectionCamera: (c: THREE.Camera) => THREE.Camera}).getReflectionCamera = (camera: THREE.Camera) => {
      const c = get.call(r, camera);
      c.layers.enable(0);
      c.layers.enable(1);
      return c;
    };
    return r;
  }, []);
  const fog = secondNight(t) ? clamp((t - cue.fog) / 2.2) : 0;
  const write = secondNight(t) ? clamp((t - cue.write) / (cue.written - cue.write)) : 0;
  const fogTex = fog > 0 ? fogTexture(fog, write) : null;
  const frame = std('#d8d4cc', 0.92);
  return (
    <group>
      {/* the frame, sill and latch: it looks like any window */}
      <group position={[GLASS.x, GLASS.y, GLASS_Z]}>
        <Box size={[GLASS.w + 0.16, 0.08, 0.12]} position={[0, GLASS.h / 2 + 0.04, 0.02]} material={frame} />
        <Box size={[GLASS.w + 0.16, 0.08, 0.12]} position={[0, -GLASS.h / 2 - 0.04, 0.02]} material={frame} />
        <Box size={[0.08, GLASS.h + 0.16, 0.12]} position={[-GLASS.w / 2 - 0.04, 0, 0.02]} material={frame} />
        <Box size={[0.08, GLASS.h + 0.16, 0.12]} position={[GLASS.w / 2 + 0.04, 0, 0.02]} material={frame} />
        <Box size={[GLASS.w + 0.36, 0.05, 0.24]} position={[0, -GLASS.h / 2 - 0.1, 0.1]} material={std('#e2ded6', 0.5)} />
        <Box size={[0.03, 0.09, 0.03]} position={[GLASS.w / 2 - 0.06, 0, 0.075]} material={std('#9a9890', 0.5, 0.6)} />
        {/* a plant and a candle on the sill */}
        <group position={[-0.62, -GLASS.h / 2 - 0.075, 0.12]}>
          <mesh position={[0, 0.07, 0]} material={std('#a0583a', 0.8)}>
            <cylinderGeometry args={[0.06, 0.045, 0.13, 14]} />
          </mesh>
          {[0, 1, 2, 3, 4].map((k) => (
            <mesh key={k} position={[Math.sin(k * 1.3) * 0.03, 0.2, Math.cos(k * 1.3) * 0.03]} rotation={[Math.cos(k * 1.3) * 0.4, 0, -Math.sin(k * 1.3) * 0.4]} material={std('#2e4a2a', 0.8)}>
              <coneGeometry args={[0.025, 0.2, 6]} />
            </mesh>
          ))}
        </group>
      </group>
      {mirrorNow ? (
        <primitive object={reflector} position={[GLASS.x, GLASS.y, GLASS_Z + 0.004]} />
      ) : (
        <group position={[GLASS.x, GLASS.y, GLASS_Z]}>
          {/* the pane: faint, cold, a little reflection of the room */}
          <mesh>
            <planeGeometry args={[GLASS.w, GLASS.h]} />
            <meshStandardMaterial color="#8fa4c0" transparent opacity={0.07} roughness={0.45} metalness={0.15} depthWrite={false} />
          </mesh>
          {fogTex && (
            <mesh position={[0, 0, 0.003]}>
              <planeGeometry args={[GLASS.w, GLASS.h]} />
              <meshBasicMaterial map={fogTex} transparent depthWrite={false} color="#9aa6b4" />
            </mesh>
          )}
        </group>
      )}
    </group>
  );
};

/** The north wall with the opening for the glass. */
const NorthWall: React.FC<{mat: THREE.Material}> = ({mat}) => {
  const z = -D / 2;
  const sideW = (W - GLASS.w) / 2;
  return (
    <group>
      <Box size={[sideW, H, 0.12]} position={[-W / 2 + sideW / 2, H / 2, z - 0.06]} material={mat} />
      <Box size={[sideW, H, 0.12]} position={[W / 2 - sideW / 2, H / 2, z - 0.06]} material={mat} />
      <Box size={[GLASS.w, 0.75, 0.12]} position={[0, 0.375, z - 0.06]} material={mat} />
      <Box size={[GLASS.w, H - 0.75 - GLASS.h, 0.12]} position={[0, 0.75 + GLASS.h + (H - 0.75 - GLASS.h) / 2, z - 0.06]} material={mat} />
    </group>
  );
};

const Bedroom: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const wall = m('mi-wallmat', () => new THREE.MeshStandardMaterial({map: wallTex(), roughness: 0.95}));
  const floor = m('mi-floor', () => new THREE.MeshStandardMaterial({map: boardsTexture(), roughness: 0.8, color: '#9a8470'}));
  const doorOpen = t >= cue.ran - 0.3 && !isMirror(shot) ? 1.25 : 0;
  const clockText = t < cue.clock ? (t < 25 ? '3:00' : '2:59') : '3:00';
  return (
    <group>
      {/* floor, ceiling, walls */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={floor} receiveShadow>
        <planeGeometry args={[W, D]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, H, 0]} material={std('#2a2c33', 0.95)}>
        <planeGeometry args={[W, D]} />
      </mesh>
      <NorthWall mat={wall} />
      <Box size={[W, H, 0.12]} position={[0, H / 2, D / 2 + 0.06]} material={wall} />
      <Box size={[0.12, H, D]} position={[W / 2 + 0.06, H / 2, 0]} material={wall} />
      {/* west wall with the door to the hallway */}
      <Box size={[0.12, H, D / 2 + DOOR[2] - 0.5]} position={[-W / 2 - 0.06, H / 2, -D / 2 + (D / 2 + DOOR[2] - 0.5) / 2]} material={wall} />
      <Box size={[0.12, H, D / 2 - DOOR[2] - 0.5]} position={[-W / 2 - 0.06, H / 2, D / 2 - (D / 2 - DOOR[2] - 0.5) / 2]} material={wall} />
      <Box size={[0.12, H - 2.1, 1.0]} position={[-W / 2 - 0.06, 2.1 + (H - 2.1) / 2, DOOR[2]]} material={wall} />
      <group position={[-W / 2 + 0.02, 0, DOOR[2] - 0.47]} rotation={[0, -doorOpen, 0]}>
        <Box size={[0.04, 2.08, 0.94]} position={[0, 1.04, 0.47]} material={std('#e4e0d8', 0.6)} />
        <mesh position={[0.04, 1.0, 0.85]} material={std('#b8b4aa', 0.3, 0.8)}>
          <sphereGeometry args={[0.03, 12, 8]} />
        </mesh>
      </group>
      {/* skirting */}
      <Box size={[W, 0.08, 0.02]} position={[0, 0.04, D / 2 - 0.01]} material={std('#d8d4cc', 0.6)} cast={false} />
      <Box size={[0.02, 0.08, D]} position={[W / 2 - 0.01, 0.04, 0]} material={std('#d8d4cc', 0.6)} cast={false} />
      {/* the bed against the east wall, headboard at the south: a dark duvet, two pillows */}
      <group position={[1.25, 0, 0.9]}>
        <Box size={[1.05, 0.34, 2.1]} position={[0, 0.17, 0]} material={std('#3a2c22', 0.7)} />
        <Box size={[1.0, 0.2, 2.02]} position={[0, 0.44, 0]} material={std('#d8d4cc', 0.9)} />
        <Box size={[1.1, 0.9, 0.08]} position={[0, 0.65, 1.07]} material={std('#3a2c22', 0.7)} />
        <mesh position={[0, 0.58, -0.32]} scale={[0.56, 0.08, 0.72]} material={std('#2f3a52', 0.95)} castShadow receiveShadow>
          <sphereGeometry args={[1, 24, 14]} />
        </mesh>
        <Box size={[1.08, 0.12, 1.3]} position={[0, 0.55, -0.35]} material={std('#2f3a52', 0.95)} />
        <mesh position={[-0.24, 0.6, 0.86]} scale={[0.22, 0.07, 0.13]} material={std('#e8e4dc', 0.9)}>
          <sphereGeometry args={[1, 18, 10]} />
        </mesh>
        <mesh position={[0.24, 0.6, 0.88]} scale={[0.22, 0.07, 0.13]} material={std('#e8e4dc', 0.9)}>
          <sphereGeometry args={[1, 18, 10]} />
        </mesh>
      </group>
      {/* the nightstand by the bed's head: the alarm clock (red 3:00), a glass of water, a charging cable */}
      <group position={[0.42, 0, 1.98]}>
        <Box size={[0.42, 0.5, 0.38]} position={[0, 0.25, 0]} material={std('#3a2c22', 0.7)} />
        <Box size={[0.2, 0.09, 0.07]} position={[0, 0.555, -0.02]} rotation={[0, 0.35, 0]} material={std('#0c0c0e', 0.4)} />
        <mesh position={[Math.sin(0.35) * -0.036, 0.555, -0.02 - Math.cos(0.35) * 0.036]} rotation={[0, 0.35 + Math.PI, 0]}>
          <planeGeometry args={[0.18, 0.075]} />
          <meshBasicMaterial map={clockTex(clockText)} toneMapped={false} />
        </mesh>
        <pointLight position={[-0.05, 0.6, -0.18]} intensity={0.08} distance={1.2} decay={2} color="#ff3a20" />
        <mesh position={[0.12, 0.56, 0.08]} material={std('#a8c0d0', 0.05, 0, {transparent: true, opacity: 0.35})}>
          <cylinderGeometry args={[0.03, 0.028, 0.11, 14]} />
        </mesh>
      </group>
      {/* desk with a closed laptop and a chair (a hoodie over the back), shelves, a rug, framed prints */}
      <group position={[-1.45, 0, -0.6]}>
        <Box size={[0.6, 0.04, 1.2]} position={[0, 0.74, 0]} material={std('#6a5a48', 0.6)} />
        {[[-0.26, -0.56], [-0.26, 0.56], [0.26, -0.56], [0.26, 0.56]].map(([x, z], i) => (
          <Box key={i} size={[0.04, 0.72, 0.04]} position={[x, 0.36, z]} material={std('#2a2c30', 0.5, 0.5)} />
        ))}
        <Box size={[0.24, 0.02, 0.34]} position={[0.02, 0.77, 0.1]} rotation={[0, 0.2, 0]} material={std('#8a8e96', 0.35, 0.7)} />
        <mesh position={[0, 0.84, -0.4]} material={std('#2a2c30', 0.5, 0.4)}>
          <cylinderGeometry args={[0.015, 0.06, 0.18, 12]} />
        </mesh>
        <group position={[0.55, 0, 0.1]} rotation={[0, -1.4, 0]}>
          <Box size={[0.44, 0.05, 0.44]} position={[0, 0.46, 0]} material={std('#2a2c30', 0.6)} />
          <Box size={[0.44, 0.5, 0.05]} position={[0, 0.75, -0.2]} material={std('#2a2c30', 0.6)} />
          <Box size={[0.46, 0.3, 0.08]} position={[0, 0.88, -0.22]} material={std('#6a2a2a', 0.95)} />
        </group>
      </group>
      <group position={[-1.88, 0, 0.35]}>
        <Box size={[0.3, 1.8, 0.8]} position={[0, 0.9, 0]} material={std('#3a2c22', 0.7)} />
        {[0.45, 0.9, 1.35].map((y) =>
          Array.from({length: 7}, (_, k) => (
            <Box key={`${y}-${k}`} size={[0.2, 0.22 + hash(k + y) * 0.06, 0.05]} position={[0.02, y + 0.13, -0.32 + k * 0.1]} material={std(['#7a2a2a', '#2a4a6a', '#5a5a3a', '#e8e0d0', '#3a3a4a'][(k + Math.round(y * 3)) % 5], 0.8)} />
          )),
        )}
      </group>
      <mesh position={[0.2, 0.006, 0.4]} rotation={[-Math.PI / 2, 0, 0]} material={std('#3a2a3a', 0.95)} receiveShadow>
        <planeGeometry args={[2.0, 1.4]} />
      </mesh>
      {[[1.94, 1.55, 0.2, 1], [1.94, 1.6, -0.7, 2]].map(([x, y, z, v], i) => (
        <group key={i} position={[x, y, z]} rotation={[0, -Math.PI / 2, 0]}>
          <Box size={[0.46, 0.58, 0.03]} material={std('#1a1a1c', 0.6)} />
          <mesh position={[0, 0, 0.017]}>
            <planeGeometry args={[0.4, 0.52]} />
            <meshStandardMaterial map={paintingTexture(v)} roughness={0.7} />
          </mesh>
        </group>
      ))}
      <Glass t={t} shot={shot} />
    </group>
  );
};

// ============================================================== people
const People: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const mirror = isMirror(shot);
  const night2 = secondNight(t);
  // her, outside the glass (never in the mirror shots, never on the phone's photo)
  const woman = !mirror && !['hallway', 'tower', 'told', 'pale', 'momline', 'react', 'doorway', 'clock'].includes(shot) && !(shot === 'letmein' && t > cue.written + 0.4);
  const herPos = night2 && t >= cue.closer ? WOMAN_NEAR : WOMAN_FAR;
  const herFace: FaceKind = t >= cue.mouth && night2 ? 'gape' : 'stare';
  const herFade = shot === 'letmein' ? 1 - clamp((t - cue.written) / 0.4) : 1;

  // him
  let sonFace: FaceKind = 'tired';
  if (['stillthere', 'again', 'closer', 'mouth', 'hear', 'fog', 'letmein'].includes(shot)) sonFace = 'fear';
  if (['raise', 'checkphone', 'clock'].includes(shot)) sonFace = 'stare';
  if (['told', 'pale', 'momline', 'react', 'turn', 'beside', 'reflection', 'smile'].includes(shot)) sonFace = 'fear';
  const inBed = !['told', 'pale', 'momline', 'react', 'turn', 'beside', 'reflection', 'smile', 'hallway', 'doorway'].includes(shot);
  const raising = shot === 'raise';
  const checking = false;
  // standing: by the bed telling her, then in front of the mirror, turning round to face it
  const standYaw = shot === 'turn' ? lerp(SON_TO_MOM, Math.PI, turnAt(t)) : ['beside', 'reflection', 'smile'].includes(shot) ? Math.PI : shot === 'told' ? Math.PI - 0.2 : SON_TO_MOM;

  // her (his mother)
  const momIn = momInAt(t);
  const momPos: V3 = shot === 'doorway' ? [lerp(MOM_IN_FROM[0], MOM_IN_TO[0], momIn), 0, lerp(MOM_IN_FROM[2], MOM_IN_TO[2], momIn)] : mirror ? MOM_STAND : MOM_IN_TO;
  const momYaw = shot === 'doorway' ? Math.atan2(MOM_IN_TO[0] - MOM_IN_FROM[0], MOM_IN_TO[2] - MOM_IN_FROM[2]) : shot === 'turn' ? lerp(MOM_TO_SON, -Math.PI, turnAt(t - 0.5)) : mirror ? -Math.PI : shot === 'told' ? -Math.PI + 0.25 : MOM_TO_SON;
  let momFace: FaceKind = 'worried';
  if (shot === 'pale' && t >= cue.pale) momFace = 'scared';
  if (['momline', 'react', 'turn', 'beside', 'reflection', 'smile'].includes(shot)) momFace = 'scared';
  const momWalk = shot === 'doorway' && momIn < 0.98 ? t * 11 : 0;
  const pale = shot === 'pale' ? clamp((t - cue.pale) / 1.2) : ['momline', 'react'].includes(shot) ? 1 : 0;

  return (
    <group>
      {woman && (
        <group>
          <Character outfit="pale" face={herFace} faceHi position={herPos} rotationY={0} armR={0.02} armL={0.02} breathe={0} faceOpacity={herFade} faceGlow={0.35} />
          {shot === 'down' && <pointLight position={add(herPos, [0.4, 2.6, 0.2])} intensity={5} distance={4} decay={1.5} color="#9ab0d8" />}
          {/* cold moonlight on her from above */}
          <spotLight position={add(herPos, [0.4, 3.2, 1.6])} target-position={add(herPos, [0, 1.3, 0])} angle={0.45} penumbra={0.8} intensity={22 * herFade} distance={7} decay={1.4} color="#b8c8e8" />
        </group>
      )}
      {inBed && !['hallway', 'tower'].includes(shot) && (
        <group position={SON_BED} rotation={[0, SON_BED_YAW, 0]}>
          <Character outfit="sleeper" face={sonFace} faceHi sit armR={raising ? -1.35 : checking ? -0.95 : -0.15} armROut={raising ? -0.25 : checking ? -0.35 : 0} armL={checking ? -0.9 : -0.1} armLOut={checking ? -0.3 : 0} headPitch={checking ? 0.45 : 0} breathe={t} />
          {(raising || checking) && (
            // his phone: held up at the glass (camera app), then low in both hands (the photo)
            <group position={raising ? [-0.22, 1.47, 0.55] : [-0.08, 1.0, 0.42]} rotation={raising ? [0.05, Math.PI - 0.5, 0] : [-1.05, Math.PI, 0]}>
              <Box size={[0.085, 0.17, 0.012]} material={std('#2a2c34', 0.35, 0.5)} />
              {/* the camera lens and flash on the back */}
              <mesh position={[0.024, 0.06, -0.007]} rotation={[Math.PI / 2, 0, 0]} material={std('#050506', 0.2, 0.6)}>
                <cylinderGeometry args={[0.009, 0.009, 0.004, 16]} />
              </mesh>
              <mesh position={[0.024, 0.035, -0.007]} material={shot === 'raise' && t >= cue.shutter && t < cue.shutter + 0.12 ? glow('#ffffff', 6) : std('#d8d0b0', 0.3)}>
                <boxGeometry args={[0.008, 0.008, 0.002]} />
              </mesh>
              <mesh position={[0, 0, 0.0056]}>
                <planeGeometry args={[0.072, 0.15]} />
                <meshBasicMaterial map={photoTex()} toneMapped={false} color={raising ? '#555566' : '#ffffff'} />
              </mesh>
              {shot === 'raise' && t >= cue.shutter && t < cue.shutter + 0.12 && <pointLight position={[0, 0, -0.1]} intensity={3} distance={4} color="#ffffff" />}
            </group>
          )}
        </group>
      )}
      {['told', 'pale', 'momline', 'react'].includes(shot) && (
        <Character outfit="sleeper" face={sonFace} faceHi position={SON_STAND} rotationY={standYaw} armR={shot === 'told' ? -1.4 : -0.15} armROut={shot === 'told' ? 0.35 : 0} breathe={t} />
      )}
      {['turn', 'beside', 'reflection', 'smile'].includes(shot) && <Character outfit="sleeper" face={sonFace} faceHi position={SON_STAND} rotationY={standYaw} armR={-0.08} armL={-0.08} breathe={t} />}
      {/* his mother */}
      {['doorway', 'told', 'pale', 'momline', 'react', 'turn', 'beside', 'reflection', 'smile'].includes(shot) && (
        <Character outfit="mom" face={momFace} faceHi position={momPos} rotationY={momYaw} walk={momWalk} stride={momWalk ? 0.4 : 0} armR={-0.12} armL={pale > 0.5 ? -0.75 : -0.12} armLOut={pale > 0.5 ? -0.45 : 0} breathe={t + 2} faceGlow={-0.25 * pale} />
      )}
      {/* the other one: only in the reflection (layer 1), standing behind them, smiling */}
      {mirror && (
        <Layer1>
          <Character outfit="mom" face={t >= cue.smile ? 'grin' : 'calm'} faceHi position={SECOND} rotationY={Math.PI + 0.25} armR={0.02} armL={0.02} headRoll={0.1} breathe={0} />
        </Layer1>
      )}
    </group>
  );
};

// ============================================================== the hallway and the tower
const Hallway: React.FC<{t: number}> = ({t}) => (
  <group position={HALL}>
    <mesh rotation={[-Math.PI / 2, 0, 0]} material={m('mi-floor', () => new THREE.MeshStandardMaterial({map: boardsTexture(), roughness: 0.8, color: '#9a8470'}))} receiveShadow>
      <planeGeometry args={[1.6, 8]} />
    </mesh>
    <mesh position={[0, 0.008, 0]} rotation={[-Math.PI / 2, 0, 0]} material={std('#5a2a2a', 0.95)}>
      <planeGeometry args={[0.8, 7]} />
    </mesh>
    {[-0.8, 0.8].map((x) => (
      <Box key={x} size={[0.1, ROOM.H, 8]} position={[x + Math.sign(x) * 0.05, ROOM.H / 2, 0]} material={m('mi-wallmat', () => new THREE.MeshStandardMaterial({map: wallTex(), roughness: 0.95}))} />
    ))}
    <Box size={[1.6, 0.1, 8]} position={[0, ROOM.H + 0.05, 0]} material={std('#2a2c33', 0.9)} />
    <Box size={[1.6, ROOM.H, 0.1]} position={[0, ROOM.H / 2, -4]} material={std('#4a4e5a', 0.9)} />
    {/* her door at the end of the hall, shut; light under it */}
    <Box size={[0.9, 2.08, 0.05]} position={[0, 1.04, -3.94]} material={std('#e4e0d8', 0.6)} />
    <mesh position={[0.3, 1.0, -3.9]} material={std('#b8b4aa', 0.3, 0.8)}>
      <sphereGeometry args={[0.03, 12, 8]} />
    </mesh>
    <Box size={[0.85, 0.015, 0.02]} position={[0, 0.008, -3.9]} material={glow('#ffd9a0', 1.5)} cast={false} />
    {/* framed family photos along the wall */}
    {[-2.4, -1.2, 0.2].map((z, i) => (
      <group key={z} position={[-0.79, 1.55, z]} rotation={[0, Math.PI / 2, 0]}>
        <Box size={[0.34, 0.42, 0.02]} material={std('#2a2420', 0.6)} />
        <mesh position={[0, 0, 0.012]}>
          <planeGeometry args={[0.28, 0.36]} />
          <meshStandardMaterial map={paintingTexture(i)} roughness={0.7} />
        </mesh>
      </group>
    ))}
    {/* the hall light on: a ceiling lamp */}
    <mesh position={[0, ROOM.H - 0.06, -1.5]} material={glow('#fff0d0', 2)}>
      <sphereGeometry args={[0.12, 16, 10]} />
    </mesh>
    <pointLight position={[0, ROOM.H - 0.3, -1.5]} intensity={2.4} distance={7} decay={1.6} color="#ffe2b8" />
    <pointLight position={[0.2, ROOM.H - 0.3, 1.8]} intensity={1.8} distance={6} decay={1.6} color="#ffe2b8" />
    {/* him, at her door, banging on it */}
    <Character outfit="sleeper" face="fear" faceHi position={[0.1, 0, -3.2]} rotationY={Math.PI} armR={-1.5 + Math.abs(Math.sin(t * 7)) * 0.35} armL={-0.2} breathe={t} />
  </group>
);

const Tower: React.FC = () => {
  const win = useMemo(() => {
    const t = towerWinTex(99).clone();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 2.2);
    t.needsUpdate = true;
    return t;
  }, []);
  return (
    <group position={TOWER}>
      {/* his building: concrete, 18 floors; on the 14th, one window with a faint cold light */}
      <mesh position={[0, 27, 0]}>
        <boxGeometry args={[16, 54, 14]} />
        <meshStandardMaterial color="#202228" map={win} emissiveMap={win} emissive="#ffffff" emissiveIntensity={0.55} roughness={0.9} />
      </mesh>
      {Array.from({length: 18}, (_, k) => (
        <Box key={k} size={[16.4, 0.25, 14.4]} position={[0, 3 * k + 0.1, 0]} material={std('#2c2e34', 0.9)} cast={false} />
      ))}
      <Box size={[2.2, 1.9, 0.1]} position={[0, 41.6, 7.06]} material={glow('#7a9ac8', 0.6)} cast={false} />
      <mesh position={[0, 0.02, 10]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[120, 40]} />
        <meshStandardMaterial color="#0e0f12" roughness={1} />
      </mesh>
      {Array.from({length: 8}, (_, i) => (
        <group key={i} position={[-28 + i * 8, 0, 16]}>
          <Box size={[0.12, 4, 0.12]} position={[0, 2, 0]} material={std('#2a2c30', 0.5, 0.6)} />
          <mesh position={[0, 4.05, 0]} material={glow('#ffbf6a', 3)}>
            <sphereGeometry args={[0.25, 10, 8]} />
          </mesh>
          <pointLight position={[0, 3.8, 0]} intensity={4} distance={12} decay={1.6} color="#ffb060" />
        </group>
      ))}
      <pointLight position={[0, 41.5, 12]} intensity={3} distance={20} decay={1.5} color="#8aa0c8" />
    </group>
  );
};

// ============================================================== lights
const Lights: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const hallOpen = t >= cue.ran - 0.3 && !isMirror(shot);
  const mirror = isMirror(shot);
  return (
    <>
      <hemisphereLight args={['#3a4870', '#14141c', 1.7]} />
      {/* the city glow coming in through the glass (in the mirror shots, a soft cold light from the same side) */}
      <spotLight position={[0.6, 4.2, -7.5]} target-position={[0.8, 0.5, 1.4]} angle={0.5} penumbra={0.9} intensity={mirror ? 40 : 60} distance={16} decay={1.2} color="#8aa6d8" castShadow={!mirror} shadow-mapSize-width={1024} shadow-mapSize-height={1024} />
      <pointLight position={[0.4, 1.9, -1.8]} intensity={mirror ? 1.1 : 0.8} distance={5} decay={1.4} color="#7088b8" />
      {/* the hallway light through the open door */}
      {hallOpen && <pointLight position={[-2.5, 1.9, 1.3]} intensity={1.9} distance={7} decay={1.5} color="#ffd8a8" />}
      {mirror && <pointLight position={[-1.0, 1.9, 0.9]} intensity={0.9} distance={4} decay={1.6} color="#ffd8a8" />}
    </>
  );
};

export const Scene: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => (
  <group>
    <Night />
    {isTower(shot) ? (
      <>
        <City />
        <Tower />
        <hemisphereLight args={['#2a3550', '#0a0a10', 0.4]} />
      </>
    ) : isHall(shot) ? (
      <>
        <Hallway t={t} />
        <hemisphereLight args={['#2a3550', '#0a0a10', 0.3]} />
      </>
    ) : (
      <>
        <City />
        <Bedroom t={t} shot={shot} />
        <People t={t} shot={shot} />
        <Lights t={t} shot={shot} />
      </>
    )}
  </group>
);

export const _unused = {easeInOut, add};
