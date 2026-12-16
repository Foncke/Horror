import React, {useMemo} from 'react';
import * as THREE from 'three';
import {clamp, easeInOut, easeOut, hash, lerp} from '../../lib/timeline';
import {Character} from '../../three/Character';
import {Box, Spot, glow, std} from '../../three/Common';
import {canvasTexture, clockTexture} from '../../three/textures';
import {Atmos, DoorLeaf, HandPhone, Mug, Painting, Plant, WallX, WallZ, noisy, paperTex, rugTex} from '../neverleft/Scene';
import {
  BATH_DOOR, COUCH, D_HALL, D_MOUTH, DANIEL_SIT, H, HALL, LIV, MUM_OUT, PHOTO, ShotId, THING, TV, V3, cue, shotOf, stepAt,
} from './cues';

// ============================================================== textures
const woodFloor = () =>
  canvasTexture(
    'up-floor',
    512,
    512,
    (ctx, w, h) => {
      for (let i = 0; i < 8; i++) {
        const v = 70 + hash(i * 3.1) * 22;
        ctx.fillStyle = `rgb(${v + 30},${v + 12},${v - 10})`;
        ctx.fillRect(0, i * 64, w, 64);
        ctx.fillStyle = 'rgba(20,10,4,0.55)';
        ctx.fillRect(0, i * 64, w, 2);
        const o = hash(i * 7.7) * w;
        ctx.fillRect(o, i * 64, 2, 64);
      }
      noisy(ctx, w, h, 5000, 0.07, 9);
    },
    {repeat: [3, 3]},
  );
const grassTex = () =>
  canvasTexture(
    'up-grass',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#26321e';
      ctx.fillRect(0, 0, w, h);
      noisy(ctx, w, h, 9000, 0.25, 4);
    },
    {repeat: [10, 10]},
  );
const sidingTex = () =>
  canvasTexture(
    'up-siding',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#b9b6ac';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 16) {
        ctx.fillStyle = 'rgba(40,40,40,0.35)';
        ctx.fillRect(0, y, w, 2);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(0, y + 2, w, 2);
      }
      noisy(ctx, w, h, 2000, 0.05, 2);
    },
    {repeat: [4, 3]},
  );
const shinglesTex = () =>
  canvasTexture(
    'up-shingles',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#2c2a2a';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 20)
        for (let x = (y / 20) % 2 ? 0 : 16; x < w; x += 32) {
          ctx.fillStyle = `rgba(${50 + hash(x + y) * 20},${48 + hash(x * y) * 18},${48},0.9)`;
          ctx.fillRect(x, y, 30, 18);
        }
    },
    {repeat: [6, 4]},
  );
/** Her photo as an image for the phone's caller picture. */
export const mumPhotoURL = () => (mumPortrait().image as HTMLCanvasElement).toDataURL('image/jpeg', 0.85);
/** Her photo: a woman in her fifties, long brown hair with a little grey, a dusty-rose blouse, smiling. A black ribbon
 * across the corner. Drawn like the figures (round face), but with shading, hair strands and a print's sheen. */
const mumPortrait = () =>
  canvasTexture('up-mum2', 768, 960, (ctx, w, h) => {
    ctx.fillStyle = '#2a1c13';
    ctx.fillRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h * 0.4, 40, w / 2, h * 0.5, h * 0.7);
    g.addColorStop(0, '#b9c3b2');
    g.addColorStop(1, '#5e6a5a');
    ctx.fillStyle = g;
    ctx.fillRect(44, 44, w - 88, h - 88);
    const cx = w / 2;
    // hair behind, falling past the shoulders
    ctx.fillStyle = '#3e2c22';
    ctx.beginPath();
    ctx.ellipse(cx, 520, 230, 330, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(160,140,120,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 70; i++) {
      const x = cx - 220 + hash(i) * 440;
      ctx.beginPath();
      ctx.moveTo(x, 250 + hash(i + 3) * 60);
      ctx.quadraticCurveTo(x + (hash(i + 5) - 0.5) * 40, 520, x + (hash(i + 7) - 0.5) * 30, 820);
      ctx.stroke();
    }
    // blouse with a collar
    ctx.fillStyle = '#b07a86';
    ctx.beginPath();
    ctx.ellipse(cx, h - 44, 300, 220, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#9a6874';
    ctx.beginPath();
    ctx.moveTo(cx - 70, h - 260);
    ctx.lineTo(cx, h - 180);
    ctx.lineTo(cx + 70, h - 260);
    ctx.lineTo(cx + 40, h - 270);
    ctx.lineTo(cx, h - 215);
    ctx.lineTo(cx - 40, h - 270);
    ctx.fill();
    // face: soft shading
    const f = ctx.createRadialGradient(cx - 40, 420, 30, cx, 460, 200);
    f.addColorStop(0, '#f1e6d8');
    f.addColorStop(1, '#d8c4b0');
    ctx.fillStyle = f;
    ctx.beginPath();
    ctx.arc(cx, 460, 180, 0, Math.PI * 2);
    ctx.fill();
    // fringe swept to one side, a few grey strands
    ctx.fillStyle = '#3e2c22';
    ctx.beginPath();
    ctx.moveTo(cx - 190, 430);
    ctx.quadraticCurveTo(cx - 170, 250, cx + 20, 270);
    ctx.quadraticCurveTo(cx + 190, 280, cx + 190, 430);
    ctx.quadraticCurveTo(cx + 120, 330, cx - 40, 340);
    ctx.quadraticCurveTo(cx - 140, 350, cx - 190, 430);
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,196,190,0.5)';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(cx - 120 + i * 40, 290);
      ctx.quadraticCurveTo(cx - 100 + i * 45, 330, cx - 140 + i * 50, 380);
      ctx.stroke();
    }
    // eyes with a highlight, brows, lashes, laugh lines
    for (const s of [-1, 1]) {
      const ex = cx + s * 64;
      ctx.fillStyle = '#1a1412';
      ctx.beginPath();
      ctx.ellipse(ex, 455, 15, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(ex + 5, 448, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3a2a20';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(ex - 30, 410 + (s < 0 ? 2 : 0));
      ctx.quadraticCurveTo(ex, 396, ex + 30, 408);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(120,80,60,0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ex + s * 26, 470, 14, s < 0 ? 0.6 * Math.PI : -0.4 * Math.PI, s < 0 ? 1.2 * Math.PI : 0.2 * Math.PI);
      ctx.stroke();
      ctx.fillStyle = 'rgba(214,120,120,0.3)';
      ctx.beginPath();
      ctx.arc(cx + s * 100, 505, 34, 0, Math.PI * 2);
      ctx.fill();
      // pearl earrings
      ctx.fillStyle = '#f4f0e8';
      ctx.beginPath();
      ctx.arc(cx + s * 176, 520, 9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(120,80,60,0.6)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - 4, 470);
    ctx.quadraticCurveTo(cx - 12, 505, cx + 4, 510);
    ctx.stroke();
    // a warm, closed smile
    ctx.fillStyle = '#a45a5e';
    ctx.beginPath();
    ctx.moveTo(cx - 46, 545);
    ctx.quadraticCurveTo(cx, 590, cx + 46, 545);
    ctx.quadraticCurveTo(cx, 562, cx - 46, 545);
    ctx.fill();
    // a print's sheen and the black ribbon over the corner
    const sh = ctx.createLinearGradient(0, 0, w, h);
    sh.addColorStop(0, 'rgba(255,255,255,0.12)');
    sh.addColorStop(0.4, 'rgba(255,255,255,0)');
    ctx.fillStyle = sh;
    ctx.fillRect(44, 44, w - 88, h - 88);
    ctx.fillStyle = '#0b0b0c';
    ctx.beginPath();
    ctx.moveTo(w - 220, 0);
    ctx.lineTo(w - 150, 0);
    ctx.lineTo(w, 150);
    ctx.lineTo(w, 220);
    ctx.closePath();
    ctx.fill();
  });
const memorialTex = () =>
  canvasTexture('up-memorial', 384, 256, (ctx, w, h) => {
    ctx.fillStyle = '#efe9dc';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#2a2420';
    ctx.lineWidth = 3;
    ctx.strokeRect(12, 12, w - 24, h - 24);
    ctx.fillStyle = '#2a2420';
    ctx.textAlign = 'center';
    ctx.font = 'italic 400 26px Georgia';
    ctx.fillText('In loving memory of', w / 2, 70);
    ctx.font = '700 40px Georgia';
    ctx.fillText('Margaret Hale', w / 2, 125);
    ctx.font = '400 30px Georgia';
    ctx.fillText('1962 – 2020', w / 2, 175);
    ctx.font = 'italic 400 20px Georgia';
    ctx.fillText('"Always come home."', w / 2, 218);
  });
const tvTex = (k: number) =>
  canvasTexture(`up-tv-${k}`, 256, 160, (ctx, w, h) => {
    // a late-night film: a dark room, a figure in a doorway, the light moving
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#22324a');
    g.addColorStop(1, '#0a0e16');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = `rgba(200,210,230,${0.18 + 0.1 * Math.sin(k)})`;
    ctx.fillRect(150 + (k % 3) * 6, 30, 46, 110);
    ctx.fillStyle = '#05070a';
    ctx.fillRect(162 + (k % 3) * 6, 70, 20, 70);
    ctx.beginPath();
    ctx.arc(172 + (k % 3) * 6, 60, 10, 0, Math.PI * 2);
    ctx.fill();
    for (let y = 0; y < h; y += 3) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.fillRect(0, y, w, 1);
    }
  });
const plasterTex = () =>
  canvasTexture(
    'up-plaster',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      noisy(ctx, w, h, 9000, 0.05, 13);
      ctx.strokeStyle = 'rgba(120,110,100,0.06)';
      for (let i = 0; i < 30; i++) {
        ctx.beginPath();
        ctx.arc(hash(i) * w, hash(i + 5) * h, 10 + hash(i + 9) * 40, 0, Math.PI * 2);
        ctx.stroke();
      }
    },
    {repeat: [4, 8]},
  );
/** A hairline crack in the ceiling: each footstep adds a segment (n = steps so far), with a few branches. */
const crackTex = (n: number) =>
  canvasTexture(`up-crack-${Math.min(n, 16)}`, 256, 736, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const pts: [number, number][] = [[w * 0.18, h * 0.08]];
    for (let k = 1; k <= 16; k++) pts.push([w * (0.18 + (k / 16) * 0.5) + (hash(k * 3.1) - 0.5) * 40, h * (0.08 + (k / 16) * 0.84) + (hash(k * 1.7) - 0.5) * 20]);
    ctx.strokeStyle = 'rgba(40,34,28,0.55)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let k = 1; k <= Math.min(n, 16); k++) {
      const [x0, y0] = pts[k - 1];
      const [x1, y1] = pts[k];
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo((x0 + x1) / 2 + (hash(k * 9) - 0.5) * 6, (y0 + y1) / 2);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      if (hash(k * 4.4) > 0.55) {
        ctx.lineWidth = 0.6;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x1 + (hash(k * 2.2) - 0.5) * 24, y1 + 6 + hash(k * 6.6) * 12);
        ctx.stroke();
      }
    }
  });
/** The cold light under the bedroom door; a shadow crosses it at `u` (0..1 across the door, <0 = none). */
const gapTex = (u: number) =>
  canvasTexture(`up-gap-${Math.round(u * 40)}`, 256, 8, (ctx, w, h) => {
    ctx.fillStyle = '#b8c8e0';
    ctx.fillRect(0, 0, w, h);
    if (u >= 0) {
      const g = ctx.createLinearGradient(w * (u - 0.2), 0, w * (u + 0.2), 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.3, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    }
  });

// ============================================================== props
const Lever: React.FC<{turn: number}> = ({turn}) => (
  <group rotation={[0, 0, turn]}>
    <mesh material={std('#c8c2b4', 0.28, 0.45)} rotation={[Math.PI / 2, 0, 0]}>
      <cylinderGeometry args={[0.03, 0.03, 0.012, 24]} />
    </mesh>
    <Box size={[0.13, 0.022, 0.02]} position={[0.065, 0, 0.03]} material={std('#c8c2b4', 0.25, 0.45)} />
  </group>
);
const Couch: React.FC = () => {
  const fab = std('#5a4a42', 0.95);
  return (
    <group position={COUCH} rotation={[0, -Math.PI / 2, 0]}>
      {/* faces -x (the TV): built facing +z, turned */}
      <Box size={[2.1, 0.42, 0.9]} position={[0, 0.21, 0]} material={fab} />
      <Box size={[2.1, 0.5, 0.22]} position={[0, 0.65, -0.36]} material={fab} />
      {[-1, 1].map((s) => (
        <Box key={s} size={[0.2, 0.6, 0.9]} position={[s * 1.05, 0.3, 0]} material={fab} />
      ))}
      {[-0.5, 0.5].map((x) => (
        <Box key={x} size={[0.95, 0.12, 0.68]} position={[x, 0.47, 0.08]} material={std('#64544a', 0.95)} />
      ))}
      <Box size={[0.4, 0.34, 0.12]} position={[-0.75, 0.68, -0.22]} material={std('#7a5a3a', 0.9)} />
      <Box size={[0.9, 0.06, 0.6]} position={[0.55, 0.55, 0.0]} material={std('#3a4a5a', 0.95)} />
    </group>
  );
};
const FloorLamp: React.FC<{position: V3; on: number}> = ({position, on}) => (
  <group position={position}>
    <mesh material={std('#1c1c1e', 0.4)} position={[0, 0.02, 0]}>
      <cylinderGeometry args={[0.16, 0.18, 0.04, 20]} />
    </mesh>
    <mesh material={std('#1c1c1e', 0.4)} position={[0, 0.8, 0]}>
      <cylinderGeometry args={[0.015, 0.015, 1.6, 8]} />
    </mesh>
    <mesh material={glow('#f2d4a0', 0.5 * on)} position={[0, 1.62, 0]}>
      <cylinderGeometry args={[0.15, 0.22, 0.3, 24, 1, true]} />
    </mesh>
  </group>
);
/** Dust shaken out of the ceiling by each step: small flakes that fall and fade. */
const Dust: React.FC<{t: number}> = ({t}) => {
  const flakes = useMemo(() => Array.from({length: 26}, (_, i) => ({dx: (hash(i) - 0.5) * 0.35, dz: (hash(i + 0.3) - 0.5) * 0.35, v: 0.5 + hash(i + 0.6) * 0.5, s: 0.003 + hash(i + 0.9) * 0.004})), []);
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
  const out: React.ReactNode[] = [];
  cue.steps.forEach((s, k) => {
    const age = t - s;
    if (age < 0 || age > 1.6) return;
    // the steps cross the ceiling from over the couch towards the hallway
    const along = k / Math.max(1, cue.steps.length - 1);
    const x = lerp(-0.6, 0.0, along);
    const z = lerp(3.0, -1.0, along);
    flakes.forEach((f, i) => {
      const y = H - 0.02 - age * f.v * (0.6 + age * 0.4);
      if (y < 0.2) return;
      out.push(
        <mesh key={`${k}-${i}`} geometry={geo} position={[x + f.dx + Math.sin(age * 3 + i) * 0.03, y, z + f.dz]} scale={f.s} rotation={[0, i, age * 4]}>
          <meshBasicMaterial color="#9a907e" transparent opacity={0.7 * (1 - age / 1.6)} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>,
      );
    });
  });
  return <group>{out}</group>;
};

// ============================================================== the house
const House: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const paper = std('#ffffff', 0.9, 0, {map: paperTex('up-liv', '#8a8676', '#827d6d')});
  const hallPaper = std('#ffffff', 0.9, 0, {map: paperTex('up-hall', '#7c7466', '#746c5e')});
  const floor = std('#ffffff', 0.6, 0, {map: woodFloor()});
  const trim = std('#e8e2d4', 0.6);
  const siding = std('#ffffff', 0.85, 0, {map: sidingTex()});
  const tvOn = t < cue.tvOff ? 1 : 0;
  const sway = stepAt(t);
  const lever = shot === 'handle' || shot === 'last' || shot === 'ifout' || shot === 'behind' ? -0.7 * easeInOut(clamp((t - cue.handle) / 2.2)) + (t > cue.handle + 2.2 ? Math.sin((t - cue.handle) * 5) * 0.04 : 0) : 0;
  const shake = [...cue.knocks, ...cue.knocks2].reduce((a, k) => {
    const d = t - k;
    return d >= 0 && d < 0.3 ? a + 0.007 * Math.exp(-d * 16) * Math.cos(d * 70) : a;
  }, 0);
  const shadowU = shot === 'who' ? clamp((t - cue.shadow) / 1.6) * 1.4 - 0.2 : -1;
  // the footprint: living room + hallway + the closed rooms around the hallway + the bedroom behind its door
  const fx0 = -3.6;
  const fx1 = 3.1;
  const fz0 = -9.2;
  const fz1 = 5.1;
  const holeWin = {a: -2.3, b: -0.9, y0: 0.9, y1: 2.05};
  const holeFront = {a: 1.1, b: 2.0, y0: 0, y1: 2.1};
  return (
    <group>
      {/* floors and the ceiling */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[(LIV.x0 + LIV.x1) / 2, 0.003, (LIV.z0 + LIV.z1) / 2]} material={floor} receiveShadow>
        <planeGeometry args={[LIV.x1 - LIV.x0, LIV.z1 - LIV.z0]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, (HALL.z0 + HALL.z1) / 2]} material={floor} receiveShadow>
        <planeGeometry args={[HALL.x1 - HALL.x0, HALL.z1 - HALL.z0]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[(fx0 + fx1) / 2, H, (fz0 + fz1) / 2]}>
        <planeGeometry args={[fx1 - fx0, fz1 - fz0]} />
        <meshStandardMaterial color="#d6d0c4" roughness={0.95} map={plasterTex()} />
      </mesh>
      {/* the outer walls (siding outside, paper inside): front with the window and the front door, back, sides */}
      <WallZ z={LIV.z1 + 0.05} x0={fx0} x1={fx1} holes={[holeWin, holeFront]} mat={paper} h={H} />
      <group>
        {[[fx0, holeWin.a], [holeWin.b, holeFront.a], [holeFront.b, fx1]].map(([a, b], i) => (
          <mesh key={i} position={[(a + b) / 2, H / 2 + 0.05, LIV.z1 + 0.105]} material={siding}>
            <planeGeometry args={[b - a, H + 0.1]} />
          </mesh>
        ))}
        <mesh position={[(holeWin.a + holeWin.b) / 2, holeWin.y0 / 2, LIV.z1 + 0.105]} material={siding}>
          <planeGeometry args={[holeWin.b - holeWin.a, holeWin.y0]} />
        </mesh>
        <mesh position={[(holeWin.a + holeWin.b) / 2, (holeWin.y1 + H + 0.1) / 2, LIV.z1 + 0.105]} material={siding}>
          <planeGeometry args={[holeWin.b - holeWin.a, H + 0.1 - holeWin.y1]} />
        </mesh>
        <mesh position={[(holeFront.a + holeFront.b) / 2, (holeFront.y1 + H + 0.1) / 2, LIV.z1 + 0.105]} material={siding}>
          <planeGeometry args={[holeFront.b - holeFront.a, H + 0.1 - holeFront.y1]} />
        </mesh>
      </group>
      <WallZ z={fz0} x0={fx0} x1={fx1} mat={siding} h={H} />
      <WallX x={fx0} z0={fz0} z1={fz1} mat={siding} h={H} />
      <WallX x={fx1} z0={fz0} z1={fz1} mat={siding} h={H} />
      {/* inside: the living room's north wall with the hallway opening; the hallway walls; the bedroom wall */}
      <WallZ z={LIV.z0 - 0.05} x0={fx0} x1={fx1} holes={[{a: HALL.x0, b: HALL.x1, y0: 0, y1: 2.2}]} mat={paper} h={H} />
      <WallX x={HALL.x0 - 0.05} z0={HALL.z0} z1={LIV.z0} mat={hallPaper} h={H} />
      <WallX x={HALL.x1 + 0.05} z0={HALL.z0} z1={LIV.z0} holes={[{a: BATH_DOOR.z - 0.4, b: BATH_DOOR.z + 0.4, y0: 0, y1: 2.12}]} mat={hallPaper} h={H} />
      <WallZ z={HALL.z0 - 0.05} x0={fx0} x1={fx1} holes={[{a: -0.42, b: 0.42, y0: 0, y1: 2.12}]} mat={hallPaper} h={H} />
      {/* the hole over the hallway mouth: a header and casing */}
      <Box size={[1.3, 0.08, 0.14]} position={[0, 2.24, LIV.z0 - 0.05]} material={trim} />
      {[-1, 1].map((s) => (
        <Box key={s} size={[0.07, 2.24, 0.14]} position={[s * 0.635, 1.12, LIV.z0 - 0.05]} material={trim} />
      ))}
      {/* skirting boards */}
      <Box size={[LIV.x1 - LIV.x0, 0.1, 0.02]} position={[(LIV.x0 + LIV.x1) / 2, 0.05, LIV.z1 - 0.01]} material={trim} cast={false} />
      {[-1, 1].map((s) => (
        <Box key={s} size={[0.02, 0.1, HALL.z1 - HALL.z0]} position={[s * 0.59, 0.05, (HALL.z0 + HALL.z1) / 2]} material={trim} cast={false} />
      ))}

      {/* ---- the living room */}
      <Couch />
      <group position={[0.2, 0, 2.6]}>
        <Box size={[0.9, 0.06, 0.55]} position={[0, 0.4, 0]} material={std('#3a2a1e', 0.5)} />
        {[[-0.4, -0.22], [0.4, -0.22], [-0.4, 0.22], [0.4, 0.22]].map(([x, z], i) => (
          <Box key={i} size={[0.04, 0.4, 0.04]} position={[x, 0.2, z]} material={std('#3a2a1e', 0.5)} />
        ))}
        <group position={[0.2, 0.48, 0.05]}>
          <Mug />
        </group>
        <Box size={[0.05, 0.018, 0.16]} position={[-0.15, 0.44, 0.0]} material={std('#111', 0.4)} />
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0.2, 0.006, 2.6]}>
        <planeGeometry args={[2.6, 1.8]} />
        <meshStandardMaterial map={rugTex()} roughness={1} />
      </mesh>
      {/* the TV on its stand against the west wall */}
      <group position={[LIV.x0 + 0.3, 0, TV[2]]}>
        <Box size={[0.45, 0.5, 1.5]} position={[0, 0.25, 0]} material={std('#2a1e16', 0.5)} />
        <Box size={[0.06, 0.62, 1.1]} position={[-0.05, 0.86, 0]} material={std('#0c0c0e', 0.3)} />
        <mesh position={[-0.017, 0.86, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[1.04, 0.56]} />
          {tvOn ? <meshBasicMaterial map={tvTex(Math.floor(t * 6) % 12)} toneMapped={false} color={new THREE.Color(1.6, 1.6, 1.6)} /> : <meshStandardMaterial color="#050506" roughness={0.12} />}
        </mesh>
        <mesh position={[-0.017, 0.585, 0.48]}>
          <sphereGeometry args={[0.006, 8, 6]} />
          <meshBasicMaterial color={tvOn ? '#1a5a1a' : '#c01010'} toneMapped={false} />
        </mesh>
      </group>
      {tvOn > 0 && <pointLight position={[LIV.x0 + 0.6, 0.9, TV[2]]} intensity={1.6 + 0.5 * Math.sin(t * 7) * Math.sin(t * 2.3)} distance={6} decay={1.6} color="#8fa8d8" />}
      {/* the sideboard with her photo, the memorial card, dried flowers and a candle */}
      <group position={[PHOTO[0], 0, LIV.z0 + 0.25]}>
        <Box size={[1.4, 0.8, 0.42]} position={[0, 0.4, 0]} material={std('#3a2a1e', 0.55)} />
        {[-0.35, 0.35].map((x) => (
          <Box key={x} size={[0.66, 0.6, 0.01]} position={[x, 0.42, 0.212]} material={std('#2e2016', 0.6)} cast={false} />
        ))}
        <group position={[0, 1.05, -0.05]} rotation={[-0.08, 0, 0]}>
          <Box size={[0.3, 0.37, 0.025]} material={std('#2a1a10', 0.5)} />
          <mesh position={[0, 0, 0.014]}>
            <planeGeometry args={[0.26, 0.33]} />
            <meshStandardMaterial map={mumPortrait()} roughness={0.6} />
          </mesh>
        </group>
        <group position={[0.3, 0.83, 0.05]} rotation={[-0.45, -0.25, 0]}>
          <mesh>
            <planeGeometry args={[0.15, 0.1]} />
            <meshStandardMaterial map={memorialTex()} roughness={0.8} side={THREE.DoubleSide} />
          </mesh>
        </group>
        <group position={[-0.42, 0.8, 0.0]}>
          <mesh material={std('#4a3a5a', 0.3)} position={[0, 0.1, 0]}>
            <cylinderGeometry args={[0.05, 0.04, 0.2, 16]} />
          </mesh>
          {Array.from({length: 7}, (_, i) => (
            <mesh key={i} material={std(i % 2 ? '#7a5a4a' : '#8a6a3a', 0.9)} position={[Math.cos(i) * 0.04, 0.3 + hash(i) * 0.06, Math.sin(i) * 0.04]}>
              <sphereGeometry args={[0.025, 8, 6]} />
            </mesh>
          ))}
        </group>
        <mesh material={std('#efe8d8', 0.7)} position={[-0.15, 0.87, 0.08]}>
          <cylinderGeometry args={[0.03, 0.03, 0.14, 16]} />
        </mesh>
      </group>
      <Painting position={[-1.2, 1.7, LIV.z0 + 0.02]} rotationY={0} v={3} size={[0.5, 0.4]} />
      <Plant position={[LIV.x0 + 0.45, 0, LIV.z1 - 0.5]} />
      {/* the front window: glass, curtains half drawn, the street lamp outside */}
      <group position={[(holeWin.a + holeWin.b) / 2, 0, LIV.z1 + 0.05]}>
        <mesh position={[0, (holeWin.y0 + holeWin.y1) / 2, 0]}>
          <planeGeometry args={[holeWin.b - holeWin.a, holeWin.y1 - holeWin.y0]} />
          <meshStandardMaterial color="#0a0e16" roughness={0.05} metalness={0.3} transparent opacity={0.55} />
        </mesh>
        <Box size={[holeWin.b - holeWin.a + 0.1, 0.06, 0.16]} position={[0, holeWin.y0 - 0.03, -0.05]} material={trim} />
        <Box size={[0.04, holeWin.y1 - holeWin.y0, 0.05]} position={[0, (holeWin.y0 + holeWin.y1) / 2, 0]} material={trim} />
        {[-1, 1].map((s) => (
          <mesh key={s} material={std('#6a5a4a', 0.95)} position={[s * 0.62, 1.45, -0.12]} scale={[0.25, 1.05, 0.05]}>
            <cylinderGeometry args={[1, 1, 2, 20]} />
          </mesh>
        ))}
      </group>
      {/* the front door */}
      <group position={[(holeFront.a + holeFront.b) / 2, 0, LIV.z1 + 0.05]} rotation={[0, Math.PI, 0]}>
        <DoorLeaf w={0.86} hinge={1} open={0} color="#3a2a22" />
      </group>
      {/* the light shade over the living room: it sways when the steps come */}
      <group position={[-0.7, H, 2.7]} rotation={[sway * 0.08 * Math.sin(t * 9), 0, sway * 0.1 * Math.cos(t * 7)]}>
        <mesh material={std('#222', 0.5)} position={[0, -0.25, 0]}>
          <cylinderGeometry args={[0.004, 0.004, 0.5, 6]} />
        </mesh>
        <mesh material={std('#d8cfbc', 0.9)} position={[0, -0.6, 0]}>
          <cylinderGeometry args={[0.22, 0.26, 0.24, 28, 1, true]} />
        </mesh>
      </group>
      <FloorLamp position={[2.75, 0, 4.4]} on={1} />
      {/* the side table at the end of the couch: the alarm clock (3:07), a coaster, his keys */}
      <group position={[COUCH[0], 0, COUCH[2] - 1.35]}>
        <Box size={[0.5, 0.04, 0.42]} position={[0, 0.56, 0]} material={std('#3a2a1e', 0.5)} />
        {[[-0.21, -0.17], [0.21, -0.17], [-0.21, 0.17], [0.21, 0.17]].map(([x, z], i) => (
          <Box key={i} size={[0.035, 0.56, 0.035]} position={[x, 0.28, z]} material={std('#3a2a1e', 0.5)} />
        ))}
        <Box size={[0.44, 0.02, 0.36]} position={[0, 0.2, 0]} material={std('#3a2a1e', 0.5)} />
        <group position={[-0.05, 0.58, 0.02]} rotation={[0, -Math.PI / 2 + 0.35, 0]}>
          <Box size={[0.2, 0.09, 0.08]} position={[0, 0.045, 0]} material={std('#18181a', 0.35)} />
          <mesh position={[0, 0.047, 0.0405]}>
            <planeGeometry args={[0.17, 0.065]} />
            <meshBasicMaterial map={clockTexture('3:07')} toneMapped={false} />
          </mesh>
          <Box size={[0.03, 0.012, 0.03]} position={[0.06, 0.096, 0]} material={std('#2a2a2c', 0.4)} />
        </group>
        <mesh material={std('#c8c2b4', 0.3, 0.4)} position={[0.13, 0.585, -0.1]} rotation={[0, 0.6, 0]}>
          <torusGeometry args={[0.025, 0.004, 8, 20]} />
        </mesh>
        <Box size={[0.012, 0.004, 0.05]} position={[0.16, 0.584, -0.07]} rotation={[0, 0.4, 0]} material={std('#b8a878', 0.3, 0.4)} />
      </group>
      {/* a bookshelf on the north wall, framed photos, a coat rack by the front door, light switches */}
      <group position={[1.85, 0, LIV.z0 + 0.18]}>
        <Box size={[1.1, 1.9, 0.3]} position={[0, 0.95, 0]} material={std('#2e2016', 0.55)} />
        {[0.35, 0.8, 1.25, 1.7].map((y, r) => (
          <group key={y}>
            <Box size={[1.02, 0.03, 0.27]} position={[0, y, 0.02]} material={std('#3a2a1e', 0.5)} />
            {Array.from({length: 9}, (_, k) => k).filter((k) => hash(k + r * 11) > 0.18).map((k) => (
              <Box key={k} size={[0.05 + hash(k * 3 + r) * 0.03, 0.2 + hash(k + r * 7) * 0.12, 0.2]} position={[-0.42 + k * 0.1, y + 0.13 + hash(k + r * 7) * 0.06, 0.03]} rotation={[0, 0, hash(k * 5 + r) > 0.85 ? 0.2 : 0]} material={std(['#6a2a22', '#2a3a5a', '#3a4a2a', '#8a7a5a', '#4a2a3a'][(k + r) % 5], 0.8)} cast={false} />
            ))}
          </group>
        ))}
      </group>
      {[[-2.9, 1.6, 0.5, 0.4], [-0.95, 1.45, 0.28, 0.36]].map(([x, y, w, h], i) => (
        <Painting key={i} position={[x, y, LIV.z0 + 0.02]} rotationY={0} v={i + 7} size={[w, h]} />
      ))}
      <group position={[2.55, 0, LIV.z1 - 0.25]}>
        <mesh material={std('#2a1e16', 0.5)} position={[0, 0.9, 0]}>
          <cylinderGeometry args={[0.02, 0.03, 1.8, 10]} />
        </mesh>
        <mesh material={std('#3a3e46', 0.9)} position={[0.08, 1.3, 0.05]} scale={[0.16, 0.45, 0.1]}>
          <sphereGeometry args={[1, 14, 10]} />
        </mesh>
      </group>
      {[[0.75, 1.2, LIV.z0 + 0.003, 0], [HALL.x0 + 0.003, 1.2, -0.3, Math.PI / 2]].map(([x, y, z, r], i) => (
        <group key={i} position={[x, y, z]} rotation={[0, r, 0]}>
          <Box size={[0.08, 0.12, 0.01]} material={std('#efe9dc', 0.5)} cast={false} />
          <Box size={[0.02, 0.04, 0.012]} position={[0, 0, 0.006]} material={std('#dcd6c8', 0.5)} cast={false} />
        </group>
      ))}

      {/* ---- the hallway: a runner, photos, the bathroom door, the bedroom door at the end */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, -2.8]}>
        <planeGeometry args={[0.75, 4.6]} />
        <meshStandardMaterial map={rugTex()} roughness={1} />
      </mesh>
      {[-1.2, -3.6].map((z, i) => (
        <Painting key={z} position={[HALL.x0 + 0.02, 1.55, z]} rotationY={Math.PI / 2} v={i + 5} size={[0.32, 0.4]} />
      ))}
      <group position={[BATH_DOOR.x, 0, BATH_DOOR.z]} rotation={[0, -Math.PI / 2, 0]}>
        <DoorLeaf w={0.76} hinge={-1} open={0} color="#d8d2c4" />
      </group>
      <group position={[0, 0, HALL.z0]}>
        <DoorLeaf w={0.84} hinge={1} open={0} color="#d0c8b8" shake={shake} knobs={false}>
          <group position={[-(0.42 - 0.08), 0.98, 0.03]}>
            <Lever turn={lever} />
          </group>
          <group position={[-(0.42 - 0.08), 0.98, -0.03]} rotation={[0, Math.PI, 0]}>
            <Lever turn={-lever} />
          </group>
        </DoorLeaf>
        {/* the cold light from the bedroom window, under the door; a shadow crosses it */}
        <mesh position={[0, 0.008, 0.026]}>
          <planeGeometry args={[0.8, 0.014]} />
          <meshBasicMaterial map={gapTex(shadowU)} color={new THREE.Color(0.38, 0.42, 0.5)} toneMapped={false} />
        </mesh>
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0.18]}>
          <planeGeometry args={[0.8, 0.34]} />
          <meshBasicMaterial map={gapTex(shadowU)} color="#6a7a98" transparent opacity={0.16} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>
      <Dust t={t} />
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[-0.3, H - 0.004, 1.0]}>
        <planeGeometry args={[1.6, 4.6]} />
        <meshBasicMaterial map={crackTex(cue.steps.filter((s) => s <= t).length)} transparent depthWrite={false} color="#000" />
      </mesh>
      <group position={[0.9, H, 1.1]}>
        <mesh material={std('#efece4', 0.6)} position={[0, -0.02, 0]}>
          <cylinderGeometry args={[0.07, 0.075, 0.035, 24]} />
        </mesh>
        <mesh position={[0.03, -0.04, 0]}>
          <sphereGeometry args={[0.005, 8, 6]} />
          <meshBasicMaterial color={Math.floor(t / 2) % 3 === 0 ? '#ff3020' : '#401010'} toneMapped={false} />
        </mesh>
      </group>
      {/* the hallway's light fittings (off) */}
      {[-1.3, -3.9].map((z) => (
        <mesh key={z} material={std('#e8e4dc', 0.4)} position={[0, H - 0.04, z]} scale={[1, 0.45, 1]}>
          <sphereGeometry args={[0.13, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        </mesh>
      ))}
    </group>
  );
};

// ============================================================== outside
const Outside: React.FC<{t: number}> = ({t}) => {
  const fz1 = 5.1;
  return (
    <group>
      {/* the roof: a gable over the length of the house, the end facing the street */}
      <Roof />
      <mesh material={std('#5a3a2c', 0.9)} position={[1.8, 4.2, -2.0]}>
        <boxGeometry args={[0.6, 1.6, 0.6]} />
      </mesh>
      {/* porch: a step, the light by the door (off), the path, the lawn, the street and its lamp */}
      <Box size={[1.4, 0.15, 0.7]} position={[1.55, 0.075, fz1 + 0.4]} material={std('#6a6660', 0.9)} />
      <mesh material={std('#2a2a24', 0.6)} position={[2.2, 1.9, fz1 + 0.17]}>
        <boxGeometry args={[0.14, 0.24, 0.1]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 12]}>
        <planeGeometry args={[60, 16]} />
        <meshStandardMaterial map={grassTex()} roughness={1} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.55, 0.004, 10.5]}>
        <planeGeometry args={[1.0, 10]} />
        <meshStandardMaterial color="#5e5a54" roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.003, 17.4]}>
        <planeGeometry args={[60, 2.2]} />
        <meshStandardMaterial color="#5c5a56" roughness={0.9} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.01, 23]}>
        <planeGeometry args={[60, 9]} />
        <meshStandardMaterial color="#1c1c1e" roughness={0.7} />
      </mesh>
      {/* a low picket fence along the front with a gap for the path */}
      {Array.from({length: 40}, (_, i) => -9.5 + i * 0.5).filter((x) => Math.abs(x - 1.55) > 0.6).map((x) => (
        <Box key={x} size={[0.08, 0.8, 0.04]} position={[x, 0.4, 16.2]} material={std('#c8c4b8', 0.8)} />
      ))}
      <Box size={[19.5, 0.06, 0.04]} position={[0, 0.6, 16.18]} material={std('#c8c4b8', 0.8)} />
      <group position={[3.0, 0, 16.6]}>
        <Box size={[0.06, 1.1, 0.06]} position={[0, 0.55, 0]} material={std('#2a2a2a', 0.6)} />
        <Box size={[0.22, 0.22, 0.45]} position={[0, 1.2, 0]} material={std('#2a3a5a', 0.5)} />
      </group>
      <group position={[-4.5, 0, 18.6]}>
        <mesh material={std('#1a1c1e', 0.5)} position={[0, 2.6, 0]}>
          <cylinderGeometry args={[0.07, 0.09, 5.2, 12]} />
        </mesh>
        <mesh material={glow('#ffb860', 3)} position={[0.5, 5.1, 0]}>
          <sphereGeometry args={[0.16, 16, 12]} />
        </mesh>
      </group>
      <Spot position={[-4.0, 5.1, 18.6]} target={[-2.5, 0, 13]} color="#ffb060" intensity={26} angle={0.75} penumbra={0.8} distance={20} decay={1.3} shadow />
      {/* trees and the dark houses next door */}
      {[[-7.5, 2], [6.2, -1], [-6.8, 10.5], [7.0, 11.5]].map(([x, z], i) => (
        <group key={i} position={[x, 0, z]}>
          <mesh material={std('#2a2018', 0.9)} position={[0, 1.2, 0]}>
            <cylinderGeometry args={[0.15, 0.2, 2.4, 10]} />
          </mesh>
          <mesh material={std('#18221a', 0.95)} position={[0, 3.2, 0]} scale={[1, 1.2, 1]}>
            <sphereGeometry args={[1.5, 16, 12]} />
          </mesh>
        </group>
      ))}
      {[-14, 14].map((x) => (
        <group key={x} position={[x, 0, 0]}>
          <Box size={[7, 2.6, 9]} position={[0, 1.3, 0]} material={std('#3a3a40', 0.9)} />
          <mesh material={std('#1a1a1c', 0.9)} position={[0, 3.3, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1, 0.4, 1]}>
            <coneGeometry args={[5.8, 3.4, 4]} />
          </mesh>
        </group>
      ))}
      <hemisphereLight args={['#2a3450', '#080808', 0.55]} />
      <mesh position={[-14, 22, -30]}>
        <sphereGeometry args={[1.1, 32, 20]} />
        <meshBasicMaterial color={new THREE.Color(0.95, 0.95, 0.9)} toneMapped={false} fog={false} />
      </mesh>
      {/* the porch light, on */}
      <mesh position={[2.2, 1.9, fz1 + 0.23]}>
        <sphereGeometry args={[0.05, 12, 10]} />
        <meshBasicMaterial color={new THREE.Color(2.4, 1.9, 1.2)} toneMapped={false} />
      </mesh>
      <pointLight position={[2.2, 1.9, fz1 + 0.5]} intensity={1.4} distance={4} decay={1.8} color="#ffc890" />
      {/* bushes under the window */}
      {[-2.6, -1.9, -1.2, -0.5].map((x, i) => (
        <mesh key={x} material={std('#3a5a34', 0.95)} position={[x, 0.26, fz1 + 0.42]} scale={[0.36, 0.3 + hash(i) * 0.1, 0.3]}>
          <sphereGeometry args={[1, 14, 10]} />
        </mesh>
      ))}
      {/* the driveway and his car */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[4.9, 0.005, 10.5]}>
        <planeGeometry args={[2.8, 13]} />
        <meshStandardMaterial color="#3a3a3a" roughness={0.85} />
      </mesh>
      <group position={[4.9, 0, 7.6]}>
        <Box size={[1.75, 0.62, 4.2]} position={[0, 0.52, 0]} material={std('#3a4a5e', 0.35, 0.3)} />
        <Box size={[1.55, 0.5, 2.1]} position={[0, 1.05, -0.2]} material={std('#2a3646', 0.35, 0.3)} />
        <Box size={[1.5, 0.42, 2.0]} position={[0, 1.06, -0.2]} material={std('#0c1016', 0.08, 0.3)} />
        {[[-0.8, 1.3], [0.8, 1.3], [-0.8, -1.35], [0.8, -1.35]].map(([x, z], i) => (
          <mesh key={i} material={std('#111', 0.7)} position={[x, 0.32, z]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.32, 0.32, 0.22, 20]} />
          </mesh>
        ))}
      </group>
      <directionalLight position={[-8, 14, 10]} intensity={0.45} color="#8090b8" />
      {/* the living-room lamp glows through the curtains */}
      <pointLight position={[-1.6, 1.4, 5.6]} intensity={0.7} distance={3} decay={2} color="#ffc890" />
      <mesh position={[-1.6, 1.47, 5.07]}>
        <planeGeometry args={[1.3, 1.05]} />
        <meshBasicMaterial color="#ffb870" transparent opacity={0.22 + 0.02 * Math.sin(t)} toneMapped={false} depthWrite={false} />
      </mesh>
    </group>
  );
};
const Roof: React.FC = () => {
  const m = std('#ffffff', 0.9, 0, {map: shinglesTex()});
  const fx0 = -3.9;
  const fx1 = 3.4;
  const ridgeX = (fx0 + fx1) / 2;
  const eave = 2.6;
  const ridge = 4.2;
  const z0 = -9.5;
  const z1 = 5.45;
  const half = (fx1 - fx0) / 2;
  const slope = Math.hypot(half, ridge - eave);
  const ang = Math.atan2(ridge - eave, half);
  const gable = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-half + 0.3, 0);
    s.lineTo(half - 0.3, 0);
    s.lineTo(0, ridge - eave - 0.05);
    s.closePath();
    return new THREE.ShapeGeometry(s);
  }, [half, ridge, eave]);
  return (
    <group>
      {[-1, 1].map((sd) => (
        <mesh key={sd} material={m} position={[ridgeX + sd * half / 2, (eave + ridge) / 2, (z0 + z1) / 2]} rotation={[0, 0, -sd * ang]} castShadow>
          <boxGeometry args={[slope + 0.1, 0.08, z1 - z0]} />
        </mesh>
      ))}
      {/* the gable ends, sided */}
      {[5.12, -9.22].map((z, i) => (
        <mesh key={z} geometry={gable} position={[ridgeX, eave - 0.05, z]} rotation={[0, i ? Math.PI : 0, 0]}>
          <meshStandardMaterial map={sidingTex()} roughness={0.85} side={THREE.DoubleSide} />
        </mesh>
      ))}
      {/* fascia boards and a gutter along the eaves */}
      {[-1, 1].map((sd) => (
        <Box key={sd} size={[0.1, 0.12, z1 - z0]} position={[ridgeX + sd * (half + 0.02), eave - 0.03, (z0 + z1) / 2]} material={std('#d8d4ca', 0.6)} />
      ))}
    </group>
  );
};

// ============================================================== people
const PHONE_HOLD = {armR: -1.15, armROut: -0.35, inHandR: <HandPhone />};
const People: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const out: React.ReactNode[] = [];
  const sitting = ['ceiling', 'look', 'couch', 'tv', 'steps', 'slow', 'heavy', 'track', 'off', 'silence'].includes(shot);
  if (sitting) {
    const up = shot === 'look' ? easeOut(clamp((t - shotOf('look').start - 0.3) / 0.8)) : shot === 'heavy' || shot === 'slow' || shot === 'track' ? 1 : shot === 'steps' ? easeOut(clamp((t - cue.steps[0]) / 0.6)) : 0;
    out.push(<Character key="d" outfit="daniel" face={sitting && up > 0.5 ? 'fear' : 'stare'} faceHi sit position={DANIEL_SIT} rotationY={-Math.PI / 2} headPitch={-0.8 * up} headYaw={shot === 'track' ? -0.9 * easeInOut(clamp((t - shotOf('track').start - 0.3) / 2.2)) : 0} armL={-0.45} armR={shot === 'off' ? -1.0 : -0.45} breathe={t} />);
  }
  if (['frozen', 'whisper', 'mum'].includes(shot)) {
    out.push(<Character key="d" outfit="daniel" face="fear" faceHi position={D_MOUTH} rotationY={Math.PI} breathe={t * 1.5} />);
    out.push(<pointLight key="df" position={[0.45, 1.75, -0.6]} intensity={0.75} distance={2.6} decay={1.8} color="#e8d8c4" />);
  }
  if (['answered', 'terrified', 'face', 'last', 'ifout', 'behind'].includes(shot)) {
    const lift = shot === 'answered' ? easeInOut(clamp((t - cue.answer) / 0.6)) : 1;
    out.push(<Character key="d" outfit="daniel" face="fear" faceHi position={D_HALL} rotationY={Math.PI} breathe={t * 1.6} armR={lerp(-0.1, PHONE_HOLD.armR, lift)} armROut={PHONE_HOLD.armROut * lift} inHandR={<HandPhone glow={1} />} />);
    out.push(<pointLight key="pl" position={[D_HALL[0] + 0.15, 1.2, D_HALL[2] - 0.6]} intensity={0.18 * lift} distance={1.6} decay={2} color="#9ab0e0" />);
  }
  if (shot === 'lawn') {
    out.push(<Character key="m" outfit="mom" face="fear" faceHi position={MUM_OUT} rotationY={Math.PI} armR={-2.3} armROut={0.0} inHandR={<HandPhone glow={1.3} />} breathe={t} />);
    out.push(<pointLight key="ml" position={[MUM_OUT[0], 1.45, MUM_OUT[2] - 0.42]} intensity={0.8} distance={1.0} decay={2} color="#8fb0f0" />);
  }
  // for rewatches: in 'silence', a pale shape already stands in the hallway mouth; at the end it steps into the light
  if (shot === 'silence' || shot === 'behind') {
    const k = shot === 'behind' ? easeOut(clamp((t - cue.reveal) / 0.9)) : 0;
    out.push(
      <group key="thing" position={[shot === 'silence' ? -0.1 : -0.3, 0, shot === 'silence' ? -0.9 : THING[2] - 0.9 * k]} rotation={[0, 0, 0]} scale={1.18}>
        <Character outfit="pale" face="voidGrin" position={[0, 0, 0]} rotationY={Math.PI} neckRoll={0.28} headPitch={-0.08} breathe={0} armLength={1.25} />
      </group>,
    );
    // the light it steps into: the living room's lamp, spilling into the mouth of the hallway
    if (shot === 'behind') out.push(<pointLight key="tl" position={[0.1, 1.9, THING[2] - 0.5]} intensity={0.9 * k} distance={2.6} decay={1.7} color="#ffd0a8" />);
  }
  return <group>{out}</group>;
};

// ============================================================== lights
const Lights: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const tvOn = t < cue.tvOff;
  return (
    <group>
      <hemisphereLight args={['#4a4a58', '#14100c', tvOn ? 0.35 : 0.3]} />
      {shot === 'off' && <pointLight position={[-1.4, 2.0, 3.8]} intensity={0.55} distance={4} decay={1.6} color="#ffc890" />}
      {/* the floor lamp by the couch */}
      <pointLight position={[2.75, 1.6, 4.4]} intensity={1.6} distance={7} decay={1.6} color="#ffc488" castShadow />
      {/* the street lamp through the window */}
      <Spot position={[-1.6, 2.4, 7.5]} target={[-1.0, 0.0, 1.5]} color="#ffb070" intensity={3.5} angle={0.5} penumbra={0.9} distance={10} decay={1.4} />
      {/* the hallway is lit only by what spills in; the bedroom's cold light under the door */}
      <pointLight position={[0.0, 2.3, 1.9]} intensity={0.3} distance={4.5} decay={1.6} color="#ffc8a0" />
      {['knocks', 'voice', 'answer', 'stopped', 'behindDoor', 'handle', 'ifout', 'behind', 'face', 'last', 'answered', 'terrified'].includes(shot) && (
        <pointLight position={[0.2, 2.3, -3.8]} intensity={0.85} distance={4.0} decay={1.6} color="#c8c0b0" />
      )}
      {['knocks', 'voice', 'answer', 'stopped', 'behindDoor', 'handle'].includes(shot) && (
        <pointLight position={[0.3, 1.75, -4.75]} intensity={0.5} distance={1.6} decay={1.8} color="#d8c8b0" />
      )}
    </group>
  );
};

export const UpstairsScene: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const outside = shot === 'house' || shot === 'outside' || shot === 'roof' || shot === 'lawn';
  return (
    <group>
      <Atmos color={outside ? '#06080e' : '#050403'} density={outside ? 0.03 : 0.0} />
      <House t={t} shot={shot} />
      <Outside t={t} />
      {!outside && <Lights t={t} shot={shot} />}
      <People t={t} shot={shot} />
    </group>
  );
};

void D_MOUTH;
