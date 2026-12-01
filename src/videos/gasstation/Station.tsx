import {useThree} from '@react-three/fiber';
import React, {useLayoutEffect, useMemo} from 'react';
import * as THREE from 'three';
import {Character} from '../../three/Character';
import {Box, Spot, glow, std} from '../../three/Common';
import {FaceKind, canvasTexture} from '../../three/textures';
import {clamp, easeInOut, hash, lerp} from '../../lib/timeline';
import {AT_PUMP, BEHIND, CCTV, MONITOR, NARR, OLD, OUTSIDE_DOOR, PUMP6, STORAGE, ShotId, WOMAN, cue, doorsOpen, shotStart, walkIn} from './cues';

type V3 = [number, number, number];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Background and fog on the scene itself. */
const Sky: React.FC<{color: string; density: number}> = ({color, density}) => {
  const scene = useThree((st) => st.scene);
  useLayoutEffect(() => {
    scene.background = new THREE.Color(color);
    scene.fog = new THREE.FogExp2(color, density);
  }, [scene, color, density]);
  return null;
};

// ============================================================== textures
const tilesTex = () =>
  canvasTexture(
    'gs-tiles',
    512,
    512,
    (ctx, w, h) => {
      const r = rng(4);
      for (let y = 0; y < 4; y++)
        for (let x = 0; x < 4; x++) {
          const v = 200 + Math.floor(r() * 18);
          ctx.fillStyle = (x + y) % 2 ? `rgb(${v},${v - 4},${v - 12})` : `rgb(${v - 70},${v - 74},${v - 80})`;
          ctx.fillRect(x * 128, y * 128, 128, 128);
        }
      ctx.strokeStyle = 'rgba(60,56,50,0.6)';
      ctx.lineWidth = 3;
      for (let i = 0; i <= 4; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 128, 0);
        ctx.lineTo(i * 128, h);
        ctx.moveTo(0, i * 128);
        ctx.lineTo(w, i * 128);
        ctx.stroke();
      }
      // scuffs
      for (let i = 0; i < 120; i++) {
        ctx.fillStyle = `rgba(40,36,30,${0.04 + r() * 0.08})`;
        ctx.beginPath();
        ctx.ellipse(r() * w, r() * h, 4 + r() * 30, 2 + r() * 6, r() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    {repeat: [6, 4]},
  );

const PRODUCT_COLORS = ['#c8322a', '#2a5ab8', '#e8b030', '#2f8a4a', '#f2f0ea', '#8a3a9a', '#e86a20', '#1a1a1e', '#3ab0c8', '#d84a7a'];
const productTex = (k: number) =>
  canvasTexture(`gs-product-${k}`, 128, 128, (ctx, w, h) => {
    const r = rng(7 + k * 13);
    ctx.fillStyle = PRODUCT_COLORS[k % PRODUCT_COLORS.length];
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = PRODUCT_COLORS[(k + 3) % PRODUCT_COLORS.length];
    ctx.fillRect(0, h * (0.3 + r() * 0.2), w, h * 0.22);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '800 30px Inter';
    ctx.textAlign = 'center';
    ctx.fillText(['CHIPS', 'COLA', 'CANDY', 'MINT', 'OIL', 'JERKY', 'NUTS', 'GUM', 'SODA', 'POPS'][k % 10], w / 2, h * 0.5);
  });

const coolerTex = () =>
  canvasTexture('gs-cooler', 256, 512, (ctx, w, h) => {
    const r = rng(9);
    ctx.fillStyle = '#e8f0f4';
    ctx.fillRect(0, 0, w, h);
    for (let row = 0; row < 5; row++) {
      ctx.fillStyle = '#9aa4aa';
      ctx.fillRect(0, row * 100 + 92, w, 6);
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = PRODUCT_COLORS[Math.floor(r() * PRODUCT_COLORS.length)];
        ctx.fillRect(8 + i * 27, row * 100 + 22, 20, 70);
        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.fillRect(10 + i * 27, row * 100 + 26, 4, 60);
      }
    }
  });

const cigTex = () =>
  canvasTexture('gs-cigs', 512, 256, (ctx, w, h) => {
    const r = rng(21);
    ctx.fillStyle = '#2a2a2e';
    ctx.fillRect(0, 0, w, h);
    for (let row = 0; row < 6; row++)
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = ['#e8e4dc', '#c8322a', '#2a4a8a', '#d8b030', '#1a1a1a', '#3a7a4a'][Math.floor(r() * 6)];
        ctx.fillRect(6 + i * 31.5, 6 + row * 41.5, 27, 36);
        ctx.fillStyle = 'rgba(0,0,0,0.25)';
        ctx.fillRect(6 + i * 31.5, 30 + row * 41.5, 27, 12);
      }
  });

const signTex = (text: string, bg: string, fg: string, w = 512, h = 128, size = 64) =>
  canvasTexture(`gs-sign-${text}-${bg}`, w, h, (ctx) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = fg;
    ctx.font = `800 ${size}px Inter`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 2);
  });

/** The sign she holds against the glass: marker on torn cardboard. */
const cardTex = () =>
  canvasTexture('gs-card', 512, 384, (ctx, w, h) => {
    const r = rng(33);
    ctx.fillStyle = '#b99a6a';
    ctx.beginPath();
    ctx.moveTo(0, 8);
    for (let x = 0; x <= w; x += 16) ctx.lineTo(x, 4 + r() * 12);
    for (let y = 0; y <= h; y += 16) ctx.lineTo(w - r() * 10, y);
    for (let x = w; x >= 0; x -= 16) ctx.lineTo(x, h - r() * 12);
    ctx.closePath();
    ctx.fill();
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(90,60,30,${0.1 + r() * 0.2})`;
      ctx.beginPath();
      ctx.ellipse(r() * w, r() * h, 8 + r() * 40, 4 + r() * 18, r() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#111';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 58px "Permanent Marker", "Special Elite", Inter';
    ["HE'S NOT", 'THE ONE YOU', 'SHOULD BE', 'AFRAID OF'].forEach((l, i) => ctx.fillText(l, w / 2 + (r() - 0.5) * 10, 70 + i * 82, w - 40));
  });

/** The security monitor on the counter: four grey feeds and their labels. */
const monitorTex = () =>
  canvasTexture('gs-monitor2', 640, 480, (ctx, w, h) => {
    const r = rng(55);
    ctx.fillStyle = '#050605';
    ctx.fillRect(0, 0, w, h);
    const feeds = ['01 ENTRANCE', '02 REGISTER', '03 AISLES', '04 PUMP 6'];
    feeds.forEach((label, i) => {
      const x = (i % 2) * (w / 2) + 4;
      const y = Math.floor(i / 2) * (h / 2) + 4;
      const fw = w / 2 - 8;
      const fh = h / 2 - 8;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, fw, fh);
      ctx.clip();
      const g = ctx.createLinearGradient(x, y, x, y + fh);
      g.addColorStop(0, '#6a706a');
      g.addColorStop(1, '#262a26');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, fw, fh);
      // a checker floor in perspective
      ctx.fillStyle = 'rgba(20,22,20,0.35)';
      for (let k = 0; k < 8; k++) ctx.fillRect(x + k * fw / 8, y + fh * 0.72, fw / 16, fh * 0.28);
      if (i === 0) {
        // the glass doors and the dark outside
        ctx.fillStyle = '#121412';
        ctx.fillRect(x + fw * 0.3, y + fh * 0.18, fw * 0.4, fh * 0.55);
        ctx.strokeStyle = '#9aa09a';
        ctx.lineWidth = 3;
        ctx.strokeRect(x + fw * 0.3, y + fh * 0.18, fw * 0.4, fh * 0.55);
        ctx.beginPath();
        ctx.moveTo(x + fw * 0.5, y + fh * 0.18);
        ctx.lineTo(x + fw * 0.5, y + fh * 0.73);
        ctx.stroke();
      } else if (i === 1) {
        // the counter, him, and the pale figure right behind him
        ctx.fillStyle = '#aab0aa';
        ctx.fillRect(x, y + fh * 0.58, fw, fh * 0.08);
        ctx.fillStyle = '#c8ccc6';
        ctx.beginPath();
        ctx.arc(x + fw * 0.58, y + fh * 0.34, fh * 0.09, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#1a1c1a';
        ctx.beginPath();
        ctx.arc(x + fw * 0.45, y + fh * 0.4, fh * 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x + fw * 0.37, y + fh * 0.45, fw * 0.16, fh * 0.14);
      } else if (i === 2) {
        ctx.fillStyle = '#8a908a';
        for (let k = 0; k < 2; k++) {
          ctx.beginPath();
          ctx.moveTo(x + fw * (0.2 + k * 0.4), y + fh * 0.25);
          ctx.lineTo(x + fw * (0.3 + k * 0.4), y + fh * 0.25);
          ctx.lineTo(x + fw * (0.4 + k * 0.5), y + fh);
          ctx.lineTo(x + fw * (0.1 + k * 0.4), y + fh);
          ctx.fill();
        }
      } else {
        // the pump island in the rain, a small figure beside it
        ctx.fillStyle = '#b8bcb6';
        ctx.fillRect(x + fw * 0.55, y + fh * 0.3, fw * 0.14, fh * 0.42);
        ctx.fillStyle = '#d8dcd6';
        ctx.fillRect(x, y + fh * 0.05, fw, fh * 0.07);
        ctx.fillStyle = '#c8ccc6';
        ctx.beginPath();
        ctx.arc(x + fw * 0.42, y + fh * 0.42, fh * 0.045, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(x + fw * 0.4, y + fh * 0.46, fw * 0.04, fh * 0.2);
        ctx.strokeStyle = 'rgba(220,225,220,0.25)';
        for (let k = 0; k < 40; k++) {
          const rx = x + r() * fw;
          const ry = y + r() * fh;
          ctx.beginPath();
          ctx.moveTo(rx, ry);
          ctx.lineTo(rx - 2, ry + 12);
          ctx.stroke();
        }
      }
      for (let k = 0; k < 900; k++) {
        ctx.fillStyle = `rgba(255,255,255,${r() * 0.08})`;
        ctx.fillRect(x + r() * fw, y + r() * fh, 2, 2);
      }
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.font = '700 18px monospace';
      ctx.fillText('CAM ' + label, x + 8, y + 22);
    });
  });

const phoneTex = (state: 'call' | 'oncall') =>
  canvasTexture(`gs-phone-${state}`, 240, 480, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#20304a');
    g.addColorStop(1, '#0a0e18');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = '600 22px Inter';
    ctx.fillText(state === 'call' ? 'incoming call' : '04:12', w / 2, 70);
    ctx.font = '800 36px Inter';
    ctx.fillText('MANAGER', w / 2, 118);
    ctx.fillStyle = '#5a6a8a';
    ctx.beginPath();
    ctx.arc(w / 2, 210, 52, 0, Math.PI * 2);
    ctx.fill();
    if (state === 'call') {
      ctx.fillStyle = '#e0352b';
      ctx.beginPath();
      ctx.arc(60, 410, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2fbf4a';
      ctx.beginPath();
      ctx.arc(w - 60, 410, 30, 0, Math.PI * 2);
      ctx.fill();
    }
  });

/** The light that spills out under the storage room door, fading across the floor. */
const spillTex = () =>
  canvasTexture('gs-spill', 256, 128, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,215,150,0.55)');
    g.addColorStop(1, 'rgba(255,215,150,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(w * 0.04, 0);
    ctx.lineTo(w * 0.96, 0);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();
  });

const pumpTex = (n: number) =>
  canvasTexture(`gs-pump-${n}`, 256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#d8d6d0';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b0201a';
    ctx.fillRect(0, 0, w, 90);
    ctx.fillStyle = '#fff';
    ctx.font = '800 64px Inter';
    ctx.textAlign = 'center';
    ctx.fillText(String(n), w / 2, 70);
    ctx.fillStyle = '#101418';
    ctx.fillRect(30, 120, w - 60, 110);
    ctx.fillStyle = '#6aff8a';
    ctx.font = '700 40px monospace';
    ctx.fillText('0.00', w / 2, 190);
    ctx.fillStyle = '#2a2a2e';
    for (let i = 0; i < 3; i++) ctx.fillRect(40 + i * 64, 270, 48, 60);
    ctx.fillStyle = '#e8b030';
    ctx.fillRect(40, 270, 48, 14);
    ctx.fillStyle = '#2a8a3a';
    ctx.fillRect(104, 270, 48, 14);
    ctx.fillStyle = '#1a1a1a';
    ctx.fillRect(168, 270, 48, 14);
  });

const priceTex = () =>
  canvasTexture('gs-price', 256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#16181c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b0201a';
    ctx.fillRect(0, 0, w, 110);
    ctx.fillStyle = '#fff';
    ctx.font = '800 54px Inter';
    ctx.textAlign = 'center';
    ctx.fillText('FUEL', w / 2, 76);
    ['REG  3.49', 'PLUS 3.79', 'PREM 4.09', 'DSL  3.99'].forEach((l, i) => {
      ctx.fillStyle = '#ff4a2a';
      ctx.font = '700 42px monospace';
      ctx.fillText(l, w / 2, 180 + i * 88);
    });
  });

const posterTex = (k: number) =>
  canvasTexture(`gs-poster-${k}`, 256, 384, (ctx, w, h) => {
    const bgs = ['#e8b030', '#c8322a', '#2a5ab8'];
    ctx.fillStyle = bgs[k % 3];
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.font = '800 50px Inter';
    ctx.fillText(['2 FOR', 'ICE', 'LOTTO'][k % 3], w / 2, 110);
    ctx.font = '800 80px Inter';
    ctx.fillText(['$3', 'COLD', 'WIN'][k % 3], w / 2, 220);
    ctx.font = '600 26px Inter';
    ctx.fillText(['ENERGY DRINKS', 'BAGS INSIDE', 'TICKETS HERE'][k % 3], w / 2, 300);
  });

const asphaltTex = () =>
  canvasTexture(
    'gs-asphalt',
    512,
    512,
    (ctx, w, h) => {
      const r = rng(71);
      ctx.fillStyle = '#26272a';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 5000; i++) {
        const v = 20 + Math.floor(r() * 40);
        ctx.fillStyle = `rgb(${v},${v},${v + 3})`;
        ctx.fillRect(r() * w, r() * h, 2, 2);
      }
      for (let i = 0; i < 18; i++) {
        ctx.fillStyle = 'rgba(10,10,12,0.5)';
        ctx.beginPath();
        ctx.ellipse(r() * w, r() * h, 20 + r() * 60, 8 + r() * 26, r() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    {repeat: [10, 10]},
  );

// ============================================================== rain
const streakGeo = new THREE.BoxGeometry(0.006, 0.32, 0.006);
const rainMat = new THREE.MeshBasicMaterial({color: '#aab8c8', transparent: true, opacity: 0.35, depthWrite: false});
/** Falling rain in a box (outside only); deterministic in t. */
const Rain: React.FC<{t: number; box: [number, number, number, number, number, number]; count?: number}> = ({t, box, count = 1400}) => {
  const mesh = useMemo(() => new THREE.InstancedMesh(streakGeo, rainMat, count), [count]);
  const m4 = useMemo(() => new THREE.Matrix4(), []);
  const [x0, x1, y0, y1, z0, z1] = box;
  for (let i = 0; i < count; i++) {
    const fall = (hash(i * 1.37) * (y1 - y0) - t * 9) % (y1 - y0);
    const y = y1 - ((fall + (y1 - y0)) % (y1 - y0));
    m4.makeTranslation(x0 + hash(i * 2.11) * (x1 - x0), y0 + (y - y0), z0 + hash(i * 3.97) * (z1 - z0));
    mesh.setMatrixAt(i, m4);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return <primitive object={mesh} />;
};

// ============================================================== the store
const W = 5.5;
const BACK = -3.0;
const FRONT = 4.0;
const CEIL = 3.0;

const Shelves: React.FC<{x: number}> = ({x}) => {
  const items = useMemo(() => {
    const out: {p: V3; s: V3; k: number}[] = [];
    const r = rng(Math.floor(x * 100) + 500);
    for (let side = -1; side <= 1; side += 2)
      for (let lvl = 0; lvl < 4; lvl++)
        for (let z = -2.3; z < 1.4; z += 0.16 + r() * 0.06) {
          const hgt = 0.14 + r() * 0.14;
          out.push({p: [x + side * 0.22, 0.28 + lvl * 0.4 + hgt / 2, z], s: [0.12 + r() * 0.06, hgt, 0.1 + r() * 0.04], k: Math.floor(r() * 10)});
        }
    return out;
  }, [x]);
  return (
    <group>
      <Box size={[0.12, 1.75, 3.9]} position={[x, 0.875, -0.45]} material={std('#d6d4ce', 0.5)} />
      {[0, 1, 2, 3].map((lvl) => (
        <Box key={lvl} size={[0.62, 0.025, 3.9]} position={[x, 0.27 + lvl * 0.4, -0.45]} material={std('#c8c6c0', 0.4, 0.4)} cast={false} />
      ))}
      {[0, 1, 2, 3].flatMap((lvl) => [-1, 1].map((sd) => (
        <Box key={`ps${lvl}${sd}`} size={[0.01, 0.04, 3.9]} position={[x + sd * 0.315, 0.25 + lvl * 0.4, -0.45]} material={std('#f2d84a', 0.5)} cast={false} />
      )))}
      <Box size={[0.66, 0.12, 3.94]} position={[x, 0.06, -0.45]} material={std('#3a3c40', 0.6)} />
      {items.map((it, i) => (
        <mesh key={i} position={it.p} castShadow>
          <boxGeometry args={it.s} />
          <meshStandardMaterial map={productTex(it.k)} roughness={0.55} />
        </mesh>
      ))}
      {/* end cap sign */}
      <mesh position={[x, 1.95, 1.52]}>
        <planeGeometry args={[0.6, 0.2]} />
        <meshStandardMaterial map={signTex(x > 2 ? 'SNACKS' : 'GROCERY', '#b0201a', '#ffffff')} emissiveMap={signTex(x > 2 ? 'SNACKS' : 'GROCERY', '#b0201a', '#ffffff')} emissive={new THREE.Color('#ffffff')} emissiveIntensity={0.3} />
      </mesh>
    </group>
  );
};

const Store: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const tiles = useMemo(() => std('#ffffff', 0.32, 0.05, {map: tilesTex()}), []);
  const wall = std('#d9d4c6', 0.85);
  const open = doorsOpen(t, shot);
  const knock = cue.knocks.reduce((a, kt) => a + (t >= kt && t < kt + 0.16 ? 1 - (t - kt) / 0.16 : 0), 0);
  // one ceiling panel flickers: smoothly, never single frames
  const flick = 0.75 + 0.25 * Math.sin(t * 7.3) * Math.sin(t * 2.1 + 1);
  return (
    <group>
      {/* floor, ceiling, walls */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, (FRONT + BACK) / 2]} material={tiles} receiveShadow>
        <planeGeometry args={[W * 2, FRONT - BACK]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, CEIL, (FRONT + BACK) / 2]} material={std('#e4e2dc', 0.9)}>
        <planeGeometry args={[W * 2, FRONT - BACK]} />
      </mesh>
      <mesh position={[0, CEIL / 2, BACK]} material={wall} receiveShadow>
        <planeGeometry args={[W * 2, CEIL]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * W, CEIL / 2, (FRONT + BACK) / 2]} rotation={[0, -s * Math.PI / 2, 0]} material={wall} receiveShadow>
          <planeGeometry args={[FRONT - BACK, CEIL]} />
        </mesh>
      ))}
      <Box size={[W * 2, 0.12, 0.03]} position={[0, 0.06, BACK + 0.015]} material={std('#3a3c40', 0.6)} cast={false} />
      {/* ceiling light panels */}
      {[[-3.2, -1.2], [0, -1.2], [3.2, -1.2], [-3.2, 1.8], [0, 1.8], [3.2, 1.8]].map(([x, z], i) => (
        <mesh key={i} position={[x, CEIL - 0.01, z]} rotation={[Math.PI / 2, 0, 0]} material={glow('#f4f8f0', i === 4 ? 1.1 * flick : 1.1)}>
          <planeGeometry args={[1.2, 0.5]} />
        </mesh>
      ))}
      <pointLight position={[-3.2, 2.7, -0.8]} intensity={3.2} distance={8} decay={1.4} color="#eef4ea" castShadow shadow-mapSize-width={1024} shadow-mapSize-height={1024} />
      <pointLight position={[0.5, 2.7, 0]} intensity={2.6 * flick} distance={8} decay={1.4} color="#eef4ea" />
      <pointLight position={[3.4, 2.7, 0]} intensity={2.4} distance={8} decay={1.4} color="#eef4ea" />
      <hemisphereLight args={['#dfe6e0', '#5a5650', 0.6]} />

      {/* the front: glass panes in black frames, the sliding doors, posters, a mat */}
      {[-4.6, -2.8, 2.8, 4.6].map((x) => (
        <mesh key={x} position={[x, 1.3, FRONT]} material={std('#203040', 0.05, 0.6, {transparent: true, opacity: 0.18})}>
          <planeGeometry args={[1.8, 2.6]} />
        </mesh>
      ))}
      {[-W + 0.05, -3.7, -1.9, -0.95, 0.95, 1.9, 3.7, W - 0.05].map((x) => (
        <Box key={x} size={[0.08, 2.6, 0.1]} position={[x, 1.3, FRONT]} material={std('#18191c', 0.4, 0.5)} />
      ))}
      <Box size={[W * 2, 0.1, 0.12]} position={[0, 2.62, FRONT]} material={std('#18191c', 0.4, 0.5)} />
      <Box size={[W * 2, 0.38, 0.12]} position={[0, 2.85, FRONT]} material={wall} />
      {[-1, 1].map((s) => (
        <group key={s} position={[s * (0.47 + open * 0.9), 1.25, FRONT - 0.02]}>
          <mesh material={std('#203040', 0.05, 0.6, {transparent: true, opacity: 0.2})}>
            <planeGeometry args={[0.92, 2.45]} />
          </mesh>
          {[-0.45, 0.45].map((dx) => (
            <Box key={dx} size={[0.04, 2.45, 0.05]} position={[dx, 0, 0]} material={std('#2a2c30', 0.4, 0.6)} cast={false} />
          ))}
          <Box size={[0.92, 0.04, 0.05]} position={[0, -1.2, 0]} material={std('#2a2c30', 0.4, 0.6)} cast={false} />
          <Box size={[0.92, 0.04, 0.05]} position={[0, 1.2, 0]} material={std('#2a2c30', 0.4, 0.6)} cast={false} />
        </group>
      ))}
      {[[-4.6, 0], [-2.8, 1], [2.8, 2], [4.6, 0]].map(([x, k], i) => (
        <mesh key={i} position={[x - 0.45, 1.05, FRONT - 0.03]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[0.55, 0.82]} />
          <meshStandardMaterial map={posterTex(k)} roughness={0.6} side={THREE.DoubleSide} />
        </mesh>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, FRONT - 0.7]} material={std('#2a2c30', 0.9)}>
        <planeGeometry args={[2.0, 1.2]} />
      </mesh>

      {/* the counter: base, top, register, lottery case, candy rack, coffee machine */}
      <Box size={[2.9, 1.0, 0.7]} position={[-3.65, 0.5, -0.95]} material={std('#6a3a2a', 0.6)} />
      <Box size={[3.0, 0.05, 0.8]} position={[-3.65, 1.02, -0.95]} material={std('#a8a296', 0.65)} />
      <Box size={[0.42, 0.18, 0.34]} position={[-3.2, 1.13, -1.0]} material={std('#2a2c30', 0.4, 0.3)} />
      <mesh position={[-3.2, 1.3, -1.12]} rotation={[-0.3, 0, 0]} material={glow('#28466a', 0.35)}>
        <planeGeometry args={[0.3, 0.18]} />
      </mesh>
      <Box size={[0.9, 0.9, 0.3]} position={[-3.0, 0.45, -0.45]} material={std('#c8c6c0', 0.5, 0.4)} />
      {Array.from({length: 18}, (_, i) => (
        <mesh key={i} position={[-3.38 + (i % 6) * 0.15, 0.25 + Math.floor(i / 6) * 0.28, -0.3]}>
          <boxGeometry args={[0.12, 0.2, 0.04]} />
          <meshStandardMaterial map={productTex((i * 7) % 10)} roughness={0.5} />
        </mesh>
      ))}
      <Box size={[0.4, 0.55, 0.4]} position={[-4.75, 1.32, -1.15]} material={std('#1a1a1c', 0.3, 0.6)} />
      {/* the security monitor, angled to him */}
      <group position={MONITOR} rotation={[0, 0.95, 0]}>
        <Box size={[0.5, 0.36, 0.06]} position={[0, 0.06, 0]} material={std('#121214', 0.4, 0.3)} />
        <mesh position={[0, 0.06, 0.031]}>
          <planeGeometry args={[0.46, 0.32]} />
          <meshStandardMaterial map={monitorTex()} emissiveMap={monitorTex()} emissive={new THREE.Color('#ffffff')} emissiveIntensity={0.9} />
        </mesh>
        <Box size={[0.06, 0.12, 0.06]} position={[0, -0.16, -0.02]} material={std('#121214', 0.4, 0.3)} />
      </group>
      {/* his phone on the counter (until he answers) */}
      {['enter', 'wet', 'whisper', 'only', 'other', 'points', 'please', 'gone', 'pump', 'raise', 'eyes', 'ring'].includes(shot) && (
        <group position={[-3.85, 1.05, -0.95]} rotation={[-Math.PI / 2, 0, 0.4 + (shot === 'ring' && t > cue.rang - 0.4 ? Math.sin(t * 60) * 0.02 : 0)]}>
          <Box size={[0.075, 0.155, 0.009]} material={std('#0c0c0e', 0.35, 0.3)} />
          <mesh position={[0, 0, 0.0048]}>
            <planeGeometry args={[0.068, 0.145]} />
            <meshStandardMaterial map={phoneTex('call')} emissiveMap={phoneTex('call')} emissive={new THREE.Color('#ffffff')} emissiveIntensity={shot === 'ring' && t > cue.rang - 0.4 ? 0.1 : 0} color={shot === 'ring' && t > cue.rang - 0.4 ? '#ffffff' : '#050505'} />
          </mesh>
        </group>
      )}
      {shot === 'ring' && t > cue.rang - 0.4 && <pointLight position={[-3.85, 1.5, -0.85]} intensity={0.25} distance={1.2} decay={2} color="#8aa8ff" />}

      {/* behind the counter: the cigarette rack over a cabinet, a clock */}
      <Box size={[3.0, 0.9, 0.5]} position={[-3.65, 0.45, BACK + 0.25]} material={std('#5a3424', 0.6)} />
      <mesh position={[-3.65, 1.75, BACK + 0.04]}>
        <planeGeometry args={[2.8, 1.2]} />
        <meshStandardMaterial map={cigTex()} roughness={0.5} />
      </mesh>
      <mesh position={[-3.65, 2.55, BACK + 0.02]}>
        <planeGeometry args={[1.4, 0.3]} />
        <meshStandardMaterial map={signTex('TOBACCO  21+', '#1a1a1c', '#e8b030')} emissiveMap={signTex('TOBACCO  21+', '#1a1a1c', '#e8b030')} emissive={new THREE.Color('#ffffff')} emissiveIntensity={0.4} />
      </mesh>

      {/* the storage room door: metal, a sign, a strip of light underneath; it jolts with each knock */}
      <group position={STORAGE}>
        <Box size={[1.05, 2.15, 0.06]} position={[0, 1.075, 0.02]} material={std('#2a2c30', 0.5, 0.4)} cast={false} />
        <group position={[0, 1.04, 0.06 + knock * 0.012]}>
          <Box size={[0.92, 2.05, 0.05]} material={std('#7a7e84', 0.45, 0.6)} />
          <mesh position={[0, 0.55, 0.027]}>
            <planeGeometry args={[0.62, 0.18]} />
            <meshStandardMaterial map={signTex('EMPLOYEES ONLY', '#b0201a', '#ffffff', 512, 128, 56)} roughness={0.5} />
          </mesh>
          <mesh position={[0.36, -0.05, 0.05]} rotation={[Math.PI / 2, 0, 0]} material={std('#c8c8c4', 0.25, 0.9)}>
            <cylinderGeometry args={[0.018, 0.018, 0.1, 12]} />
          </mesh>
          <Box size={[0.14, 0.02, 0.03]} position={[0.31, -0.05, 0.08]} material={std('#c8c8c4', 0.25, 0.9)} />
        </group>
        <mesh position={[0, 0.012, 0.09]} rotation={[-Math.PI / 2, 0, 0]} material={glow('#ffdc9a', 0.45)}>
          <planeGeometry args={[0.92, 0.05]} />
        </mesh>
        <mesh position={[0, 0.006, 0.3]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[1.0, 0.42]} />
          <meshBasicMaterial map={spillTex()} transparent depthWrite={false} toneMapped={false} />
        </mesh>
        {/* two feet on the other side, blocking the light: their shadows reach out under the door, shifting */}
        {(shot === 'voice' || shot === 'knocks') &&
          [-1, 1].map((s) => (
            <group key={s}>
              <mesh position={[s * 0.13 + Math.sin(t * 1.1) * 0.03, 0.013, 0.09]} rotation={[-Math.PI / 2, 0, 0]} material={std('#000000', 1)}>
                <planeGeometry args={[0.13, 0.055]} />
              </mesh>
              <mesh position={[s * 0.16 + Math.sin(t * 1.1) * 0.035, 0.008, 0.3]} rotation={[-Math.PI / 2, 0, s * 0.08]} material={std('#000000', 1, 0, {transparent: true, opacity: 0.75, depthWrite: false})}>
                <planeGeometry args={[0.14, 0.4]} />
              </mesh>
            </group>
          ))}
        <pointLight position={[0, 0.12, 0.35]} intensity={0.22} distance={1.2} decay={2} color="#ffd890" />
      </group>

      {/* aisles and the coolers along the right wall */}
      <Shelves x={0.9} />
      <Shelves x={2.75} />
      {[-2.2, -1.2, -0.2, 0.8, 1.8].map((z) => (
        <group key={z} position={[W - 0.3, 1.1, z]} rotation={[0, -Math.PI / 2, 0]}>
          <Box size={[0.98, 2.2, 0.5]} position={[0, 0, -0.2]} material={std('#2a2c30', 0.4, 0.6)} />
          <mesh position={[0, 0.02, 0.06]}>
            <planeGeometry args={[0.86, 1.95]} />
            <meshStandardMaterial map={coolerTex()} emissiveMap={coolerTex()} emissive={new THREE.Color('#ffffff')} emissiveIntensity={0.45} />
          </mesh>
          <Box size={[0.03, 0.4, 0.04]} position={[0.38, 0, 0.1]} material={std('#c8c8c4', 0.25, 0.9)} />
        </group>
      ))}
    </group>
  );
};

// ============================================================== the forecourt
const Pump: React.FC<{p: V3; n: [number, number]}> = ({p, n}) => (
  <group position={p}>
    <Box size={[0.9, 0.2, 2.6]} position={[0, 0.1, 0]} material={std('#c8c4b8', 0.8)} />
    {[-0.55, 0.55].map((dz, i) => (
      <group key={dz} position={[0, 0.2, dz]}>
        <Box size={[0.5, 1.6, 0.42]} position={[0, 0.8, 0]} material={std('#d8d6d0', 0.4, 0.2)} />
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[sx * 0.252, 0.95, 0]} rotation={[0, sx * Math.PI / 2, 0]}>
            <planeGeometry args={[0.42, 1.2]} />
            <meshStandardMaterial map={pumpTex(n[i])} emissiveMap={pumpTex(n[i])} emissive={new THREE.Color('#ffffff')} emissiveIntensity={0.25} />
          </mesh>
        ))}
        <mesh position={[0.3, 0.9, 0.1]} rotation={[0, 0, 0.3]} material={std('#1a1a1c', 0.5)}>
          <torusGeometry args={[0.18, 0.012, 6, 16, Math.PI]} />
        </mesh>
      </group>
    ))}
    {[-1.15, 1.15].map((dz) => (
      <mesh key={dz} position={[0, 0.5, dz]} material={std('#e8b030', 0.5)}>
        <cylinderGeometry args={[0.07, 0.07, 1.0, 12]} />
      </mesh>
    ))}
  </group>
);

const Forecourt: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const asphalt = useMemo(() => std('#ffffff', 0.18, 0.35, {map: asphaltTex()}), []);
  const carIn = shot === 'signclose' ? easeInOut(clamp((t - shotStart('signclose') - 0.2) / 2.2)) : -1;
  return (
    <group>
      <Sky color="#05070b" density={0.028} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.005, 14]} material={asphalt} receiveShadow>
        <planeGeometry args={[60, 24]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.006, 31]} material={std('#121315', 0.3, 0.3)}>
        <planeGeometry args={[80, 10]} />
      </mesh>
      {Array.from({length: 10}, (_, i) => (
        <Box key={i} size={[1.8, 0.005, 0.14]} position={[-18 + i * 4, 0.002, 31]} material={std('#c8b860', 0.6)} cast={false} />
      ))}
      {/* the outside of the store: the wall above the glass, the roof edge, the lit sign */}
      <Box size={[W * 2 + 0.4, 0.6, 0.3]} position={[0, 3.3, FRONT + 0.15]} material={std('#e8e4dc', 0.7)} />
      <mesh position={[0, 3.3, FRONT + 0.31]}>
        <planeGeometry args={[4, 0.5]} />
        <meshStandardMaterial map={signTex('24/7  FOOD MART', '#b0201a', '#ffffff', 1024, 128, 80)} emissiveMap={signTex('24/7  FOOD MART', '#b0201a', '#ffffff', 1024, 128, 80)} emissive={new THREE.Color('#ffffff')} emissiveIntensity={0.9} />
      </mesh>
      <Box size={[W * 2, 0.4, 0.3]} position={[0, 0.2, FRONT + 0.15]} material={std('#8a8680', 0.8)} />
      {/* the canopy: a deck on columns with light panels beneath */}
      <Box size={[13, 0.5, 9]} position={[0, 4.6, 11]} material={std('#e8e6e0', 0.6)} />
      <Box size={[13.05, 0.24, 9.05]} position={[0, 4.88, 11]} material={std('#b0201a', 0.6)} />
      {[[-4.5, 8], [4.5, 8], [-4.5, 14], [4.5, 14]].map(([x, z], i) => (
        <Box key={i} size={[0.35, 4.4, 0.35]} position={[x, 2.2, z]} material={std('#d8d6d0', 0.6)} />
      ))}
      {[[-3.6, 9.2], [0, 9.2], [3.6, 9.2], [-3.6, 12.6], [0, 12.6], [3.6, 12.6]].map(([x, z], i) => (
        <mesh key={i} position={[x, 4.34, z]} rotation={[Math.PI / 2, 0, 0]} material={glow('#f2f6ee', 0.85)}>
          <planeGeometry args={[1.2, 0.8]} />
        </mesh>
      ))}
      <Spot position={[0, 4.3, 11]} target={[0, 0, 11]} angle={1.0} penumbra={0.7} intensity={18} color="#eef2ea" distance={14} decay={1.3} shadow />
      <Spot position={[3.6, 4.3, 10.0]} target={[2.6, 0, 9.3]} angle={0.7} penumbra={0.8} intensity={9} color="#eef2ea" distance={10} decay={1.3} />
      <Pump p={[-3.6, 0, 10.9]} n={[1, 2]} />
      <Pump p={[0, 0, 10.9]} n={[3, 4]} />
      <Pump p={PUMP6} n={[5, 6]} />
      {/* the price sign on its pole, a dark treeline, an ice chest by the door */}
      <group position={[8.5, 0, 17]}>
        <Box size={[0.3, 5, 0.3]} position={[0, 2.5, 0]} material={std('#2a2c30', 0.5)} />
        <mesh position={[0, 5.2, 0]}>
          <boxGeometry args={[1.5, 3, 0.3]} />
          <meshStandardMaterial attach="material-4" map={priceTex()} emissiveMap={priceTex()} emissive={new THREE.Color('#ffffff')} emissiveIntensity={0.9} />
        </mesh>
      </group>
      {Array.from({length: 26}, (_, i) => (
        <mesh key={i} position={[-30 + i * 2.4 + hash(i) * 1.2, 3 + hash(i * 3) * 2, 40 + hash(i * 5) * 4]} material={std('#040506', 1)} scale={[2 + hash(i * 7) * 1.5, 4 + hash(i * 9) * 2, 2]}>
          <sphereGeometry args={[1, 12, 8]} />
        </mesh>
      ))}
      <Box size={[1.4, 1.0, 0.7]} position={[3.6, 0.5, FRONT + 0.6]} material={std('#e8eef4', 0.4)} />
      <mesh position={[3.6, 0.55, FRONT + 0.96]}>
        <planeGeometry args={[1.2, 0.4]} />
        <meshStandardMaterial map={signTex('ICE', '#2a5ab8', '#ffffff', 256, 96, 70)} roughness={0.5} />
      </mesh>
      <Rain t={t} box={[-8, 9, 0, 6, FRONT + 0.6, 24]} />
      {/* a car: its headlights coming in off the road at the end */}
      {carIn >= 0 && (
        <group position={[lerp(-12, 0.6, carIn), 0, lerp(28, 15.5, carIn)]} rotation={[0, lerp(Math.PI / 2, Math.PI, carIn), 0]}>
          <Box size={[1.8, 0.65, 4.2]} position={[0, 0.6, 0]} material={std('#16181c', 0.25, 0.4)} />
          <Box size={[1.6, 0.5, 2.2]} position={[0, 1.15, -0.2]} material={std('#0a0b0e', 0.15, 0.5)} />
          {[-0.6, 0.6].map((x) => (
            <mesh key={x} position={[x, 0.65, 2.11]} material={glow('#fff6dc', 6)}>
              <circleGeometry args={[0.13, 16]} />
            </mesh>
          ))}
          <spotLight position={[0, 0.7, 2.2]} target-position={[0, 0, 12]} angle={0.5} penumbra={0.6} intensity={30} distance={30} decay={1.2} color="#fff2d8" />
          {/* its headlights flood the forecourt and catch her from behind */}
          <pointLight position={[0, 1.0, 2.6]} intensity={9 * carIn} distance={14} decay={1.1} color="#fff0d0" />
        </group>
      )}
    </group>
  );
};


// ============================================================== the details of the store and the forecourt
const clockTex = () =>
  canvasTexture('gs-clock', 256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f2efe6';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1a1a1c';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.lineWidth = 6;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.sin(a) * 96, h / 2 - Math.cos(a) * 96);
      ctx.lineTo(w / 2 + Math.sin(a) * 110, h / 2 - Math.cos(a) * 110);
      ctx.stroke();
    }
    // 3:14 (stopped)
    const hand = (a: number, len: number, lw: number) => {
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(w / 2, h / 2);
      ctx.lineTo(w / 2 + Math.sin(a) * len, h / 2 - Math.cos(a) * len);
      ctx.stroke();
    };
    hand(((3 + 14 / 60) / 12) * Math.PI * 2, 60, 12);
    hand((14 / 60) * Math.PI * 2, 92, 7);
  });

const cautionTex = () =>
  canvasTexture('gs-caution', 256, 384, (ctx, w, h) => {
    ctx.fillStyle = '#f2c81a';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#111';
    ctx.textAlign = 'center';
    ctx.font = '800 44px Inter';
    ctx.fillText('CAUTION', w / 2, 70);
    ctx.font = '800 38px Inter';
    ctx.fillText('WET', w / 2, 290);
    ctx.fillText('FLOOR', w / 2, 336);
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(w / 2, 110);
    ctx.lineTo(w / 2 + 80, 250);
    ctx.lineTo(w / 2 - 80, 250);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(w / 2 - 10, 160, 12, 0, Math.PI * 2);
    ctx.fill();
  });

const freezerTex = () =>
  canvasTexture('gs-freezer', 256, 128, (ctx, w, h) => {
    const r = rng(91);
    ctx.fillStyle = '#d8e8f0';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = PRODUCT_COLORS[Math.floor(r() * PRODUCT_COLORS.length)];
      ctx.fillRect(r() * w, r() * h, 18 + r() * 14, 10 + r() * 8);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(0, 0, w, h);
  });

const atmTex = () =>
  canvasTexture('gs-atm', 256, 384, (ctx, w, h) => {
    ctx.fillStyle = '#2a2c30';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1a5aa8';
    ctx.fillRect(0, 0, w, 60);
    ctx.fillStyle = '#fff';
    ctx.font = '800 40px Inter';
    ctx.textAlign = 'center';
    ctx.fillText('ATM', w / 2, 44);
    ctx.fillStyle = '#3a7ac8';
    ctx.fillRect(40, 90, w - 80, 110);
    ctx.fillStyle = '#d8dce0';
    for (let i = 0; i < 12; i++) ctx.fillRect(70 + (i % 3) * 42, 230 + Math.floor(i / 3) * 34, 32, 24);
    ctx.fillStyle = '#111';
    ctx.fillRect(70, 370 - 20, 116, 8);
  });

const Dome: React.FC<{p: V3}> = ({p}) => (
  <group position={p}>
    <Box size={[0.05, 0.1, 0.05]} position={[0, 0.05, 0]} material={std('#d8d6d0', 0.5)} cast={false} />
    <mesh position={[0, -0.01, 0]} material={std('#0c0c0e', 0.08, 0.5)}>
      <sphereGeometry args={[0.09, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
    </mesh>
    <mesh position={[0.03, -0.05, 0.04]} material={glow('#ff2020', 2)}>
      <sphereGeometry args={[0.008, 8, 6]} />
    </mesh>
  </group>
);

/** Everything that makes the store feel used: cameras, an exit sign, a stopped clock, coffee, hot dogs, an ATM… */
const StoreDetail: React.FC<{t: number; cctv: boolean}> = ({t, cctv}) => (
  <group>
    {/* the security cameras on the ceiling (hidden while we see through one) */}
    {!cctv && [[3.6, 2.95, 3.7], [-5.2, 2.95, 1.9], [2.6, 2.95, 0.6]].map((p, i) => <Dome key={i} p={p as V3} />)}
    {/* EXIT over the doors, the stopped clock over the storage room */}
    <group position={[0, 2.78, FRONT - 0.1]} rotation={[0, Math.PI, 0]}>
      <Box size={[0.5, 0.2, 0.06]} material={std('#e8e4dc', 0.5)} cast={false} />
      <mesh position={[0, 0, 0.031]}>
        <planeGeometry args={[0.44, 0.15]} />
        <meshStandardMaterial map={signTex('EXIT', '#1a0606', '#ff3a2a', 256, 96, 70)} emissiveMap={signTex('EXIT', '#1a0606', '#ff3a2a', 256, 96, 70)} emissive={new THREE.Color('#ffffff')} emissiveIntensity={1.2} />
      </mesh>
    </group>
    <group position={[STORAGE[0], 2.55, BACK + 0.03]}>
      <mesh material={std('#1a1a1c', 0.4)}>
        <cylinderGeometry args={[0.2, 0.2, 0.04, 32]} />
      </mesh>
      <mesh position={[0, 0, 0.021]} rotation={[0, 0, 0]}>
        <circleGeometry args={[0.18, 32]} />
        <meshStandardMaterial map={clockTex()} roughness={0.4} />
      </mesh>
    </group>
    {/* ceiling vents */}
    {[[-1.5, 0.3], [1.8, -1.6], [1.8, 2.5]].map(([x, z], i) => (
      <group key={i} position={[x, CEIL - 0.005, z]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh material={std('#b8b6b0', 0.5, 0.3)}>
          <planeGeometry args={[0.6, 0.6]} />
        </mesh>
        {Array.from({length: 6}, (_, k) => (
          <Box key={k} size={[0.54, 0.02, 0.012]} position={[0, -0.25 + k * 0.1, -0.006]} material={std('#6a6864', 0.6)} cast={false} />
        ))}
      </group>
    ))}
    {/* the coffee station along the left wall */}
    <group position={[-W + 0.35, 0, 2.3]}>
      <Box size={[0.65, 0.9, 1.6]} position={[0, 0.45, 0]} material={std('#5a3424', 0.6)} />
      <Box size={[0.7, 0.04, 1.65]} position={[0, 0.92, 0]} material={std('#2a2a2c', 0.3)} />
      {[-0.45, 0.05].map((z) => (
        <group key={z} position={[-0.08, 0.94, z]}>
          <Box size={[0.4, 0.55, 0.4]} position={[0, 0.28, 0]} material={std('#18181a', 0.35, 0.6)} />
          {[-0.09, 0.09].map((dz) => (
            <group key={dz} position={[0.17, 0.1, dz]}>
              <mesh material={std('#c8dce8', 0.05, 0, {transparent: true, opacity: 0.45})}>
                <cylinderGeometry args={[0.055, 0.065, 0.16, 16]} />
              </mesh>
              <mesh position={[0, -0.03, 0]} material={std('#2a160c', 0.2)}>
                <cylinderGeometry args={[0.052, 0.062, 0.08, 16]} />
              </mesh>
              <mesh position={[0, -0.085, 0]} material={glow('#ff3a1a', 0.8)}>
                <cylinderGeometry args={[0.06, 0.06, 0.01, 16]} />
              </mesh>
            </group>
          ))}
        </group>
      ))}
      {Array.from({length: 3}, (_, k) => (
        <mesh key={k} position={[0.05, 1.05, 0.45 + k * 0.1]} material={std('#efe9dc', 0.6)}>
          <cylinderGeometry args={[0.04, 0.03, 0.22, 16]} />
        </mesh>
      ))}
      <mesh position={[-0.33, 1.6, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[1.2, 0.3]} />
        <meshStandardMaterial map={signTex('FRESH COFFEE', '#3a1e10', '#f2c81a', 512, 128, 60)} roughness={0.6} />
      </mesh>
    </group>
    {/* a hot dog roller at the end of the counter */}
    <group position={[-2.5, 1.045, -1.0]}>
      <Box size={[0.5, 0.06, 0.34]} position={[0, 0.03, 0]} material={std('#8a8c90', 0.3, 0.8)} />
      {Array.from({length: 6}, (_, k) => (
        <group key={k} position={[0, 0.09, -0.13 + k * 0.052]}>
          <mesh rotation={[0, 0, Math.PI / 2]} material={std('#b8babe', 0.25, 0.9)}>
            <cylinderGeometry args={[0.012, 0.012, 0.44, 10]} />
          </mesh>
          {k % 2 === 0 && (
            <mesh position={[0.05 * (k - 2), 0.02, 0]} rotation={[t * 0.5 + k, 0, Math.PI / 2]} material={std('#a4482a', 0.4)}>
              <capsuleGeometry args={[0.016, 0.13, 6, 10]} />
            </mesh>
          )}
        </group>
      ))}
      <mesh position={[0, 0.17, 0]} rotation={[0, 0, 0]} material={std('#c8ccd0', 0.05, 0, {transparent: true, opacity: 0.1})}>
        <boxGeometry args={[0.5, 0.18, 0.34]} />
      </mesh>
      <pointLight position={[0, 0.25, 0]} intensity={0.3} distance={0.7} decay={2} color="#ffb070" />
    </group>
    {/* a chest freezer of ice cream by the window */}
    <group position={[2.2, 0, 2.95]}>
      <Box size={[1.2, 0.82, 0.7]} position={[0, 0.41, 0]} material={std('#eef0f0', 0.35)} />
      <mesh position={[0, 0.83, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.1, 0.6]} />
        <meshStandardMaterial map={freezerTex()} emissiveMap={freezerTex()} emissive={new THREE.Color('#ffffff')} emissiveIntensity={0.25} roughness={0.1} />
      </mesh>
      <mesh position={[0, 0.5, 0.352]}>
        <planeGeometry args={[0.8, 0.2]} />
        <meshStandardMaterial map={signTex('ICE CREAM', '#2a5ab8', '#ffffff', 512, 128, 64)} roughness={0.5} />
      </mesh>
    </group>
    {/* an ATM on the right wall by the front */}
    <group position={[W - 0.3, 0, 3.2]} rotation={[0, -Math.PI / 2, 0]}>
      <Box size={[0.62, 1.5, 0.5]} position={[0, 0.75, 0]} material={std('#3a3c40', 0.4, 0.4)} />
      <mesh position={[0, 0.95, 0.252]}>
        <planeGeometry args={[0.56, 0.84]} />
        <meshStandardMaterial map={atmTex()} emissiveMap={atmTex()} emissive={new THREE.Color('#ffffff')} emissiveIntensity={0.35} />
      </mesh>
    </group>
    {/* a wet-floor sign by the door; a bin; a mop and bucket by the storage room */}
    <group position={[0.9, 0, 2.4]} rotation={[0, 0.5, 0]}>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, 0.33, s * 0.1]} rotation={[s * 0.3, s > 0 ? 0 : Math.PI, 0]}>
          <planeGeometry args={[0.32, 0.66]} />
          <meshStandardMaterial map={cautionTex()} roughness={0.5} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
    <group position={[-1.45, 0, 3.55]}>
      <mesh position={[0, 0.38, 0]} material={std('#2a4a3a', 0.5, 0.3)}>
        <cylinderGeometry args={[0.2, 0.17, 0.76, 20]} />
      </mesh>
      <mesh position={[0, 0.77, 0]} material={std('#1a2a22', 0.5, 0.3)}>
        <cylinderGeometry args={[0.21, 0.21, 0.04, 20]} />
      </mesh>
    </group>
    <group position={[-0.35, 0, -2.6]}>
      <mesh position={[0, 0.17, 0]} material={std('#e8b81a', 0.5)}>
        <cylinderGeometry args={[0.2, 0.17, 0.34, 20]} />
      </mesh>
      <mesh position={[0, 0.3, 0]} material={std('#5a6a6a', 0.1, 0.3, {transparent: true, opacity: 0.7})}>
        <cylinderGeometry args={[0.18, 0.18, 0.01, 20]} />
      </mesh>
      <mesh position={[0.05, 0.85, -0.05]} rotation={[0.12, 0, -0.1]} material={std('#8a6a44', 0.6)}>
        <cylinderGeometry args={[0.015, 0.015, 1.4, 8]} />
      </mesh>
    </group>
  </group>
);

/** Puddles, an air pump, a pay phone, bins at the pumps, street lamps. */
const ForecourtDetail: React.FC = () => (
  <group>
    {[[1.6, 8.2, 1.4, 0.6], [-2.2, 12.6, 1.1, 0.5], [4.8, 12.2, 0.9, 0.4], [0.4, 5.6, 1.6, 0.5], [-5.2, 7.4, 1.0, 0.4], [6.2, 6.8, 0.8, 0.3]].map(([x, z, a, b], i) => (
      <mesh key={i} position={[x, 0.002, z]} rotation={[-Math.PI / 2, 0, i]} scale={[a, b, 1]} material={std('#0a0b0d', 0.02, 0.8)}>
        <circleGeometry args={[1, 32]} />
      </mesh>
    ))}
    <group position={[-7.2, 0, 6.2]} rotation={[0, 0.6, 0]}>
      <Box size={[0.6, 1.4, 0.45]} position={[0, 0.7, 0]} material={std('#b0201a', 0.45, 0.2)} />
      <mesh position={[0, 1.0, 0.228]}>
        <planeGeometry args={[0.5, 0.3]} />
        <meshStandardMaterial map={signTex('AIR', '#ffffff', '#b0201a', 256, 128, 80)} roughness={0.5} />
      </mesh>
      <mesh position={[0.32, 0.6, 0.1]} rotation={[0, 0, 0.4]} material={std('#111', 0.5)}>
        <torusGeometry args={[0.25, 0.015, 6, 20, Math.PI * 1.4]} />
      </mesh>
    </group>
    <group position={[4.9, 0, 4.5]}>
      <Box size={[0.08, 1.0, 0.08]} position={[0, 0.5, 0]} material={std('#2a2c30', 0.4, 0.6)} />
      <Box size={[0.45, 0.6, 0.3]} position={[0, 1.3, 0]} material={std('#a8aab0', 0.35, 0.7)} />
      <Box size={[0.08, 0.22, 0.07]} position={[-0.12, 1.32, 0.17]} material={std('#111', 0.4)} />
      <mesh position={[0.08, 1.3, 0.152]}>
        <planeGeometry args={[0.18, 0.28]} />
        <meshStandardMaterial map={signTex('PHONE', '#1a3a7a', '#ffffff', 256, 96, 60)} roughness={0.5} />
      </mesh>
    </group>
    {[-3.6, 0, 3.6].map((x) => (
      <group key={x} position={[x, 0.2, 12.5]}>
        <mesh position={[0.2, 0.4, 0]} material={std('#3a3c40', 0.5, 0.3)}>
          <cylinderGeometry args={[0.18, 0.16, 0.8, 16]} />
        </mesh>
        <mesh position={[-0.2, 0.3, 0]} material={std('#2a5ab8', 0.5)}>
          <cylinderGeometry args={[0.12, 0.1, 0.4, 14]} />
        </mesh>
      </group>
    ))}
    {[-10, 10].map((x) => (
      <group key={x} position={[x, 0, 26]}>
        <mesh position={[0, 3.5, 0]} material={std('#2a2c30', 0.5, 0.5)}>
          <cylinderGeometry args={[0.07, 0.1, 7, 10]} />
        </mesh>
        <Box size={[1.2, 0.08, 0.1]} position={[x > 0 ? -0.6 : 0.6, 7, 0]} material={std('#2a2c30', 0.5, 0.5)} />
        <mesh position={[x > 0 ? -1.1 : 1.1, 6.92, 0]} material={glow('#ffd59a', 1.1)}>
          <boxGeometry args={[0.4, 0.06, 0.2]} />
        </mesh>
        <spotLight position={[x > 0 ? -1.1 : 1.1, 6.85, 0]} target-position={[x > 0 ? -2 : 2, 0, 2]} angle={0.7} penumbra={0.8} intensity={14} distance={16} decay={1.3} color="#ffcc88" />
      </group>
    ))}
  </group>
);

// ============================================================== the people
/** Water: a puddle under her, drips falling from her hair and dress, wet footprints from the door. */
const Wet: React.FC<{p: V3; t: number; prints: boolean}> = ({p, t, prints}) => (
  <group>
    <mesh position={[p[0], 0.006, p[2]]} rotation={[-Math.PI / 2, 0, 0]} material={std('#1a2024', 0.02, 0.6, {transparent: true, opacity: 0.55})}>
      <circleGeometry args={[0.42, 32]} />
    </mesh>
    {Array.from({length: 8}, (_, i) => {
      const ph = ((t * 1.3 + hash(i * 3.1)) % 1 + 1) % 1;
      return (
        <mesh key={i} position={[p[0] + (hash(i) - 0.5) * 0.4, 1.0 - ph * 0.98, p[2] + (hash(i * 7) - 0.5) * 0.25]} material={std('#c8d8e0', 0.05, 0.2, {transparent: true, opacity: 0.6})}>
          <sphereGeometry args={[0.008, 6, 4]} />
        </mesh>
      );
    })}
    {prints &&
      Array.from({length: 9}, (_, i) => {
        const u = i / 8;
        const x = lerp(0.15, p[0] + 0.15, u) + (i % 2 ? 0.1 : -0.1);
        const z = lerp(3.7, p[2] + 0.5, u);
        return (
          <mesh key={`fp${i}`} position={[x, 0.005, z]} rotation={[-Math.PI / 2, 0, Math.atan2(p[0] - 0.15, p[2] - 3.7) + Math.PI]} material={std('#2a2420', 0.05, 0.4, {transparent: true, opacity: 0.5})} scale={[0.05, 0.12, 1]}>
            <circleGeometry args={[1, 16]} />
          </mesh>
        );
      })}
  </group>
);

const People: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => {
  const k = t - shotStart(shot);
  // --- him
  let narrYaw = 0;
  if (shot === 'behind') narrYaw = easeInOut(clamp((t - cue.turned + 0.1) / 0.8)) * Math.PI;
  if (['mouth', 'getout'].includes(shot)) narrYaw = Math.PI;
  if (shot === 'monitor' || shot === 'notwoman' || shot === 'old') narrYaw = -0.96;
  if (shot === 'reveal') narrYaw = lerp(-0.96, Math.PI, easeInOut(clamp(k / 0.9)));
  if (['pointmon', 'grab', 'save'].includes(shot)) narrYaw = Math.PI;
  if (['sign', 'signclose'].includes(shot)) narrYaw = -0.96;
  const onPhone = ['call', 'died', 'knocks', 'voice'].includes(shot);
  const phoneDown = ['behind', 'mouth', 'getout', 'monitor', 'notwoman', 'old'].includes(shot);
  let narrFace: FaceKind = 'stare';
  if (['only'].includes(shot)) narrFace = 'tired';
  if (['died', 'knocks', 'voice', 'getout', 'monitor', 'reveal', 'grab', 'save', 'behind'].includes(shot)) narrFace = 'fear';
  // --- her
  const showWoman = ['enter', 'wet', 'whisper', 'only', 'other', 'points', 'please'].includes(shot) || (shot === 'gone' && t < cue.gone);
  const w = shot === 'enter' ? walkIn(t) : {pos: WOMAN, yaw: Math.PI, walk: 0};
  const shakeHead = shot === 'other' ? Math.sin(k * 7) * 0.32 * clamp(k / 0.3) * (1 - clamp((k - 2.0) / 0.4)) : 0;
  const pointU = shot === 'points' ? easeInOut(clamp((k - 0.25) / 0.8)) : 0;
  // the old man stands right behind him from the CCTV shot on
  const oldOn = ['notwoman', 'old', 'reveal', 'pointmon', 'grab', 'save'].includes(shot);
  const grabU = shot === 'grab' ? easeInOut(clamp((t - cue.grabbed) / 0.5)) : shot === 'save' ? 1 : 0;
  return (
    <group>
      {/* him, behind the counter */}
      <group position={NARR} rotation={[0, narrYaw, 0]}>
        <Character outfit="attendant" face={narrFace} faceHi armR={onPhone ? -2.6 : -0.25} armROut={onPhone ? 0.25 : 0} armL={-0.25} headPitch={shot === 'ring' ? 0.4 : 0} breathe={t * (['getout', 'reveal', 'save'].includes(shot) ? 2.2 : 1)} />
        {onPhone && (
          <group position={[0.25, 1.52, 0.1]} rotation={[0.1, Math.PI / 2 - 0.35, 0.2]}>
            <Box size={[0.1, 0.2, 0.014]} material={std('#0c0c0e', 0.35, 0.3)} />
            <mesh position={[0, 0, -0.008]} rotation={[0, Math.PI, 0]}>
              <planeGeometry args={[0.09, 0.19]} />
              <meshStandardMaterial map={phoneTex('oncall')} emissiveMap={phoneTex('oncall')} emissive={new THREE.Color('#ffffff')} emissiveIntensity={0.25} />
            </mesh>
          </group>
        )}
        {phoneDown && (
          <group position={[0.29, 0.72, 0.16]} rotation={[-0.3, 0, 0.1]}>
            <Box size={[0.1, 0.2, 0.014]} material={std('#0c0c0e', 0.35, 0.3)} />
            <mesh position={[0, 0, 0.008]}>
              <planeGeometry args={[0.09, 0.19]} />
              <meshStandardMaterial map={phoneTex('oncall')} emissiveMap={phoneTex('oncall')} emissive={new THREE.Color('#ffffff')} emissiveIntensity={0.25} />
            </mesh>
          </group>
        )}
      </group>

      {Math.abs(narrYaw) > 2 && <pointLight position={[NARR[0] + 0.2, 1.75, NARR[2] - 1.0]} intensity={1.1} distance={2.4} decay={1.6} color="#e8eef0" />}
      {/* her: dripping, barefoot, muddy */}
      {showWoman && (
        <group>
          <Character
            outfit="drowned"
            face={shot === 'other' || shot === 'please' ? 'scared' : 'worried'}
            faceHi
            position={w.pos}
            rotationY={w.yaw}
            walk={w.walk}
            stride={w.walk ? 0.3 : 0}
            headYaw={shakeHead}
            headPitch={shot === 'wet' ? 0.25 : 0.05}
            armL={shot === 'points' ? lerp(-0.1, -1.5, pointU) : -0.1}
            armLOut={shot === 'points' ? lerp(0, 0.45, pointU) : 0}
            armR={-0.1}
            breathe={t * 1.4}
          />
          {shot !== 'enter' && <Wet p={WOMAN} t={t} prints />}
        </group>
      )}
      {/* after she vanished: only the puddle and her footprints are left */}
      {shot === 'gone' && t >= cue.gone && <Wet p={WOMAN} t={-10} prints />}
      {/* right behind him, then the mouth */}
      {(shot === 'behind' || shot === 'mouth') && (
        <group>
          <Character outfit="drowned" face={shot === 'mouth' && t > cue.stretched ? 'gape' : 'void'} faceHi position={BEHIND} rotationY={0} armL={-0.1} armR={-0.1} headRoll={shot === 'mouth' ? 0.12 * easeInOut(clamp((t - cue.stretched) / 1.2)) : 0} headPitch={-0.05} breathe={t} />
          <Wet p={BEHIND} t={t} prints={false} />
        </group>
      )}
      {/* outside: at pump 6, in the rain */}
      {['pump', 'raise', 'eyes'].includes(shot) && (
        <Character outfit="drowned" face="void" faceHi position={AT_PUMP} rotationY={0.9} headPitch={shot === 'pump' ? 0.55 : shot === 'raise' ? lerp(0.55, -0.3, easeInOut(clamp((t - cue.raised) / 1.6))) : -0.3} armL={-0.05} armR={-0.05} />
      )}
      {/* outside the glass with the sign */}
      {(shot === 'sign' || shot === 'signclose') && (
        <group position={OUTSIDE_DOOR} rotation={[0, Math.PI, 0]}>
          <Character outfit="drowned" face="worried" faceHi armL={-1.35} armR={-1.35} armLOut={-0.35} armROut={-0.35} headPitch={0.05} />
          <mesh position={[0, 1.08, 0.6]} rotation={[0, 0, 0.03]}>
            <planeGeometry args={[0.62, 0.46]} />
            <meshStandardMaterial map={cardTex()} roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
          <pointLight position={[0, 1.6, -0.6]} intensity={1.2} distance={2.5} decay={1.6} color="#dfe8e4" />
        </group>
      )}
      {/* the old night-shift man: grey, eyeless, his uniform soaked in old blood */}
      {oldOn && <pointLight position={add(OLD, [0.5, 1.9, 0.9])} intensity={1.1} distance={2.6} decay={1.6} color="#c8d4dc" />}
      {oldOn && (
        <Character
          outfit="nightman"
          face="void"
          faceHi
          position={shot === 'save' ? [-3.15, 0, -2.22] : OLD}
          rotationY={-0.52}
          armR={shot === 'pointmon' ? lerp(-0.1, -1.45, easeInOut(clamp((t - cue.pointed) / 0.7))) : grabU > 0 ? lerp(-0.1, -1.65, grabU) : -0.1}
          armROut={shot === 'pointmon' ? lerp(0, -0.55, easeInOut(clamp((t - cue.pointed) / 0.7))) : grabU > 0 ? -0.35 * grabU : 0}
          armL={-0.1}
          headPitch={0.08}
          headRoll={shot === 'save' ? 0.1 : 0}
          breathe={0}
        />
      )}
    </group>
  );
};

export const Station: React.FC<{t: number; shot: ShotId}> = ({t, shot}) => (
  <group>
    <Store t={t} shot={shot} />
    <StoreDetail t={t} cctv={!!CCTV[shot]} />
    <Forecourt t={t} shot={shot} />
    <ForecourtDetail />
    <People t={t} shot={shot} />
  </group>
);

export const _keep = {MONITOR, add};
