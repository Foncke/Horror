import * as THREE from 'three';
import {hash} from '../lib/timeline';

const cache = new Map<string, THREE.CanvasTexture>();

export const canvasTexture = (key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, opts: {repeat?: [number, number]; srgb?: boolean} = {}) => {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  if (opts.srgb !== false) tex.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) {
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(...opts.repeat);
  }
  cache.set(key, tex);
  return tex;
};

export type FaceKind = 'calm' | 'worried' | 'scared' | 'scaredDown' | 'laugh' | 'sleepwalk' | 'grin' | 'blank' | 'double' | 'doubleWide' | 'void' | 'voidGrin'
  // 17 Seconds: the narrator and the thing behind him
  | 'stare' | 'tired' | 'smirk' | 'fear' | 'leaner' | 'leanerTeeth'
  // Under My Bed: the little sister
  | 'sisScared' | 'sisWhisper' | 'sisCry' | 'sisScream' | 'sisSmile'
  // Still Upstairs: the grandmother
  | 'grannySmile' | 'grannyDead'
  // the gas station: her mouth stretching open, far too wide
  | 'gape'
  // The Person Who Never Left: the man who never left (sunken eyes, pinprick pupils) and the landlord
  | 'lodger' | 'lodgerWhisper' | 'oldman' | 'oldmanGrave'
  // The Last House on the Street: his reflection's eyes sliding to the door
  | 'stareSide1' | 'stareSide2' | 'stareSide3'
  // Room 414 (remake): the bellhop's smile, far too wide; the guests asleep on their feet
  | 'bellhopGrin' | 'sleepwalker';

/**
 * Face painted on the front of a sphere head. The texture covers a patch of
 * the sphere (see Character), so x runs left->right across the face and y top->bottom.
 */
const drawFace = (kind: FaceKind, ctx: CanvasRenderingContext2D, w: number, h: number) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    const eyeY = h * 0.5;
    const ink = '#111114';
    const eye = (x: number, rx: number, ry: number) => {
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(x, eyeY, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
    };
    ctx.lineCap = 'round';
    if (kind === 'grin') {
      // glowing eyes and an impossibly wide grin full of teeth
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx - 120, eyeY - 10, 30, 40, -0.2, 0, Math.PI * 2);
      ctx.ellipse(cx + 120, eyeY - 10, 30, 40, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - 300, eyeY + 40);
      ctx.quadraticCurveTo(cx, eyeY + 330, cx + 300, eyeY + 40);
      ctx.quadraticCurveTo(cx, eyeY + 190, cx - 300, eyeY + 40);
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = '#1a1a1a';
      ctx.lineWidth = 7;
      for (let i = -9; i <= 9; i++) {
        const x = cx + i * 30;
        ctx.beginPath();
        ctx.moveTo(x, eyeY);
        ctx.lineTo(x + i * 1.5, eyeY + 330);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - 300, eyeY + 40);
      ctx.quadraticCurveTo(cx, eyeY + 262, cx + 300, eyeY + 40);
      ctx.stroke();
      ctx.restore();
      return;
    }
    if (kind === 'blank') return;
    if (kind === 'void' || kind === 'voidGrin' || kind === 'gape') {
      // sunken grey sockets around the black eyes, and black streaks running down the cheeks
      for (const s of [-1, 1]) {
        const ex = cx + s * 108;
        const g = ctx.createRadialGradient(ex, eyeY, 30, ex, eyeY, 105);
        g.addColorStop(0, 'rgba(20,22,26,0.75)');
        g.addColorStop(1, 'rgba(20,22,26,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(ex, eyeY, 105, 120, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#050505';
        for (const [dx, len, wid] of [[-14, 150, 13], [10, 205, 9], [26, 115, 7]]) {
          const x = ex + s * dx;
          ctx.beginPath();
          ctx.moveTo(x - wid / 2, eyeY + 30);
          ctx.quadraticCurveTo(x - wid * 0.4, eyeY + 30 + len * 0.6, x - wid * 0.25, eyeY + 30 + len);
          ctx.arc(x, eyeY + 30 + len, wid * 0.5, Math.PI, 0, true);
          ctx.quadraticCurveTo(x + wid * 0.4, eyeY + 30 + len * 0.6, x + wid / 2, eyeY + 30);
          ctx.fill();
        }
      }
    }
    if (kind === 'gape') {
      // her jaw dropping open, far too long: a black hole of a mouth with a raw edge
      ctx.fillStyle = '#4a1414';
      ctx.beginPath();
      ctx.ellipse(cx, eyeY + 215, 66, 150, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#030202';
      ctx.beginPath();
      ctx.ellipse(cx, eyeY + 220, 56, 138, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (kind === 'void') {
      // the mimic's blank stare: black eyes (meshes), a flat line of a mouth
      ctx.strokeStyle = ink;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(cx - 34, eyeY + 120);
      ctx.lineTo(cx + 34, eyeY + 120);
      ctx.stroke();
      return;
    }
    if (kind === 'voidGrin') kind = 'doubleWide';
    if (kind === 'double' || kind === 'doubleWide') {
      // your face, but the eyes are solid pitch black and the smile goes too far
      ctx.fillStyle = '#000000';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(cx + s * 108, eyeY - 4, 40, 50, s * 0.12, 0, Math.PI * 2);
        ctx.fill();
      }
      const half = kind === 'doubleWide' ? 330 : 150;
      const lift = kind === 'doubleWide' ? 95 : 30;
      const sag = kind === 'doubleWide' ? 175 : 70;
      const y0 = eyeY + 110;
      if (kind === 'doubleWide') {
        // a thin dark crescent of mouth with faint teeth
        ctx.beginPath();
        ctx.moveTo(cx - half, y0 - lift);
        ctx.quadraticCurveTo(cx, y0 + sag + 40, cx + half, y0 - lift);
        ctx.quadraticCurveTo(cx, y0 + sag - 25, cx - half, y0 - lift);
        ctx.fillStyle = '#0b0606';
        ctx.fill();
        ctx.save();
        ctx.clip();
        ctx.strokeStyle = 'rgba(225,220,205,0.55)';
        ctx.lineWidth = 5;
        for (let i = -11; i <= 11; i++) {
          ctx.beginPath();
          ctx.moveTo(cx + i * 26, y0 - 120);
          ctx.lineTo(cx + i * 27, y0 + sag + 60);
          ctx.stroke();
        }
        ctx.restore();
      } else {
        ctx.strokeStyle = ink;
        ctx.lineWidth = 11;
        ctx.beginPath();
        ctx.moveTo(cx - half, y0 - lift);
        ctx.quadraticCurveTo(cx, y0 + sag, cx + half, y0 - lift);
        ctx.stroke();
      }
      return;
    }
    ctx.strokeStyle = ink;
    ctx.lineWidth = 12;
    if (kind === 'sleepwalk') {
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(cx + s * 105, eyeY - 6, 30, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(cx - 34, eyeY + 120);
      ctx.lineTo(cx + 34, eyeY + 120);
      ctx.stroke();
      return;
    }
    const isScared = kind === 'scared' || kind === 'scaredDown';
    const r = isScared ? 30 : 20;
    const down = kind === 'scaredDown' ? 16 : 0;
    eye(cx - 105, r * 0.8, r);
    eye(cx + 105, r * 0.8, r);
    if (isScared) {
      ctx.fillStyle = '#ffffff';
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(cx + s * 105 + 7, eyeY - 10 + down * 1.6, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.beginPath();
    if (kind === 'calm') {
      ctx.moveTo(cx - 40, eyeY + 118);
      ctx.lineTo(cx + 40, eyeY + 118);
    } else if (kind === 'laugh') {
      ctx.arc(cx, eyeY + 92, 52, 0.15 * Math.PI, 0.85 * Math.PI);
    } else if (kind === 'worried') {
      ctx.moveTo(cx - 44, eyeY + 128);
      ctx.bezierCurveTo(cx - 20, eyeY + 108, cx + 20, eyeY + 140, cx + 44, eyeY + 120);
    } else {
      ctx.ellipse(cx, eyeY + 124, 16, 22, 0, 0, Math.PI * 2);
    }
    ctx.stroke();
    if (kind === 'worried' || isScared) {
      // brows lifted at the inner ends: fear and worry, not anger
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + s * 62, eyeY - (isScared ? 92 : 76));
        ctx.lineTo(cx + s * 140, eyeY - (isScared ? 68 : 64));
        ctx.stroke();
      }
    }
};

/** Eyelashes and rosy cheeks, drawn over a face (used for the girl in 3 A.M. and her double). */
const drawGirly = (kind: FaceKind, ctx: CanvasRenderingContext2D, w: number, h: number) => {
  const cx = w / 2;
  const eyeY = h * 0.5;
  const isDouble = kind === 'double' || kind === 'doubleWide' || kind === 'void' || kind === 'voidGrin' || kind === 'gape';
  if (!isDouble && kind !== 'grin' && kind !== 'blank') {
    for (const s of [-1, 1]) {
      const g = ctx.createRadialGradient(cx + s * 165, eyeY + 78, 4, cx + s * 165, eyeY + 78, 58);
      g.addColorStop(0, 'rgba(255,105,140,0.55)');
      g.addColorStop(1, 'rgba(255,105,140,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx + s * 165, eyeY + 78, 62, 40, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const open = ['calm', 'worried', 'scared', 'scaredDown', 'laugh', 'double', 'doubleWide', 'void', 'voidGrin'].includes(kind);
  ctx.strokeStyle = '#111114';
  ctx.lineCap = 'round';
  ctx.lineWidth = 8;
  for (const s of [-1, 1]) {
    if (open) {
      const ex = cx + s * (isDouble ? 108 : 105);
      const ey = isDouble ? eyeY - 4 : eyeY;
      const ry = isDouble ? 50 : kind === 'scared' || kind === 'scaredDown' ? 30 : 20;
      const rx = isDouble ? 40 : ry * 0.8;
      for (let k = 0; k < 3; k++) {
        const a = -Math.PI / 2 + s * (0.45 + k * 0.38);
        const x0 = ex + rx * Math.cos(a);
        const y0 = ey + ry * Math.sin(a);
        const len = 26 - k * 3;
        const b = a + s * 0.35;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 + Math.cos(b) * len, y0 + Math.sin(b) * len);
        ctx.stroke();
      }
    } else if (kind === 'sleepwalk') {
      // closed eyes: lashes hang from the lid
      for (let k = 0; k < 3; k++) {
        const a = Math.PI * (0.3 + k * 0.2);
        const x0 = cx + s * 105 + 30 * Math.cos(a);
        const y0 = eyeY - 6 + 30 * Math.sin(a);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 + Math.cos(a) * 16, y0 + Math.sin(a) * 16);
        ctx.stroke();
      }
    }
  }
};

export const faceTexture = (kind: FaceKind, girly = false) =>
  canvasTexture(`face-${kind}${girly ? '-girly' : ''}`, 1024, 512, (ctx, w, h) => {
    drawFace(kind, ctx, w, h);
    if (girly) drawGirly(kind, ctx, w, h);
  });

const NEW_FACES: FaceKind[] = ['stare', 'tired', 'smirk', 'fear', 'leaner', 'leanerTeeth', 'sisScared', 'sisWhisper', 'sisCry', 'sisScream', 'sisSmile', 'grannySmile', 'grannyDead', 'lodger', 'lodgerWhisper', 'oldman', 'oldmanGrave', 'stareSide1', 'stareSide2', 'stareSide3', 'bellhopGrin', 'sleepwalker'];
/** Still Upstairs: the grandmother's faces. Glasses are separate meshes (Character, outfit 'grandma'). */
const drawGranny = (kind: FaceKind, ctx: CanvasRenderingContext2D, w: number, h: number) => {
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2;
  const eyeY = h * 0.5;
  const ink = '#1a1514';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const dead = kind === 'grannyDead';
  // soft wrinkles: forehead and smile lines
  ctx.strokeStyle = dead ? 'rgba(60,50,55,0.35)' : 'rgba(120,85,70,0.35)';
  ctx.lineWidth = 5;
  for (const y of [eyeY - 120, eyeY - 100]) {
    ctx.beginPath();
    ctx.moveTo(cx - 70, y);
    ctx.quadraticCurveTo(cx, y - 8, cx + 70, y);
    ctx.stroke();
  }
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * 70, eyeY + 70);
    ctx.quadraticCurveTo(cx + s * 92, eyeY + 120, cx + s * 74, eyeY + 160);
    ctx.stroke();
  }
  if (!dead) {
    for (const s of [-1, 1]) {
      const g = ctx.createRadialGradient(cx + s * 160, eyeY + 70, 4, cx + s * 160, eyeY + 70, 56);
      g.addColorStop(0, 'rgba(240,120,120,0.35)');
      g.addColorStop(1, 'rgba(240,120,120,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx + s * 160, eyeY + 70, 60, 38, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const s of [-1, 1]) {
    const ex = cx + s * 105;
    if (dead) {
      // grey sunken sockets, milky eyes with a pinprick pupil
      const g = ctx.createRadialGradient(ex, eyeY, 20, ex, eyeY, 80);
      g.addColorStop(0, 'rgba(40,34,40,0.75)');
      g.addColorStop(1, 'rgba(40,34,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 82, 76, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e9e6dc';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 30, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0a0808';
      ctx.beginPath();
      ctx.arc(ex + s * -3, eyeY + 2, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 30, 24, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // closed, smiling eyes
      ctx.strokeStyle = ink;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(ex, eyeY + 10, 26, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
    }
  }
  // brows: thin and grey
  ctx.strokeStyle = 'rgba(110,105,100,0.9)';
  ctx.lineWidth = 8;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * 66, eyeY - 66);
    ctx.lineTo(cx + s * 138, eyeY - (dead ? 60 : 72));
    ctx.stroke();
  }
  // mouth
  ctx.strokeStyle = dead ? '#2a1214' : ink;
  ctx.lineWidth = dead ? 7 : 9;
  ctx.beginPath();
  if (dead) {
    // a thin smile that goes a little too far
    ctx.moveTo(cx - 120, eyeY + 108);
    ctx.quadraticCurveTo(cx, eyeY + 170, cx + 120, eyeY + 108);
  } else {
    ctx.moveTo(cx - 48, eyeY + 118);
    ctx.quadraticCurveTo(cx, eyeY + 150, cx + 48, eyeY + 118);
  }
  ctx.stroke();
};

/** The framed photo of the grandmother on an easel at the funeral. */
export const portraitTexture = () =>
  canvasTexture('granny-portrait2', 1024, 1280, (ctx) => {
    ctx.scale(2, 2);
    const w = 512;
    const h = 640;
    ctx.fillStyle = '#2a1c13';
    ctx.fillRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#9fa9b3');
    g.addColorStop(1, '#5d6670');
    ctx.fillStyle = g;
    ctx.fillRect(34, 34, w - 68, h - 68);
    const cx = w / 2;
    // shoulders in a lilac cardigan
    ctx.fillStyle = '#6b5a72';
    ctx.beginPath();
    ctx.ellipse(cx, h - 34, 190, 150, 0, Math.PI, 0);
    ctx.fill();
    // grey hair and bun
    ctx.fillStyle = '#cfcac2';
    ctx.beginPath();
    ctx.arc(cx, 150, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, 285, 132, Math.PI, 0);
    ctx.fill();
    // face
    ctx.fillStyle = '#ece4d8';
    ctx.beginPath();
    ctx.arc(cx, 300, 122, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cfcac2';
    ctx.beginPath();
    ctx.ellipse(cx, 212, 118, 46, 0, Math.PI, 0);
    ctx.fill();
    // glasses, smiling eyes, smile, cheeks
    ctx.strokeStyle = '#3a2c22';
    ctx.lineWidth = 6;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(cx + s * 46, 300, 30, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx + s * 46, 306, 13, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
      const c = ctx.createRadialGradient(cx + s * 72, 346, 2, cx + s * 72, 346, 26);
      c.addColorStop(0, 'rgba(240,120,120,0.45)');
      c.addColorStop(1, 'rgba(240,120,120,0)');
      ctx.fillStyle = c;
      ctx.fillRect(cx + s * 72 - 30, 316, 60, 60);
    }
    ctx.beginPath();
    ctx.moveTo(cx - 16, 300);
    ctx.lineTo(cx + 16, 300);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 30, 360);
    ctx.quadraticCurveTo(cx, 382, cx + 30, 360);
    ctx.stroke();
    // a black mourning ribbon across the corner
    ctx.fillStyle = '#050505';
    ctx.beginPath();
    ctx.moveTo(w - 150, 0);
    ctx.lineTo(w - 90, 0);
    ctx.lineTo(w, 90);
    ctx.lineTo(w, 150);
    ctx.closePath();
    ctx.fill();
  });

/** Under My Bed: the little sister's faces (lashes and blush drawn in; the smiling one has neither). */
const drawSis = (kind: FaceKind, ctx: CanvasRenderingContext2D, w: number, h: number) => {
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2;
  const eyeY = h * 0.5;
  const ink = '#111114';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const smile = kind === 'sisSmile';
  // cheeks
  if (!smile) {
    for (const s of [-1, 1]) {
      const g = ctx.createRadialGradient(cx + s * 165, eyeY + 78, 4, cx + s * 165, eyeY + 78, 58);
      g.addColorStop(0, 'rgba(255,105,140,0.5)');
      g.addColorStop(1, 'rgba(255,105,140,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx + s * 165, eyeY + 78, 62, 40, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // eyes
  const rx = smile ? 24 : 27;
  const ry = smile ? 26 : 33;
  for (const s of [-1, 1]) {
    const ex = cx + s * 105;
    ctx.fillStyle = ink;
    ctx.beginPath();
    if (kind === 'sisCry') {
      // squeezed shut: two arcs
      ctx.strokeStyle = ink;
      ctx.lineWidth = 10;
      ctx.arc(ex, eyeY + 4, 26, 1.15 * Math.PI, 1.85 * Math.PI);
      ctx.stroke();
    } else {
      ctx.ellipse(ex, eyeY, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      if (!smile) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + 8, eyeY - 11, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    // lashes
    if (kind !== 'sisCry') {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 7;
      for (let k = 0; k < 3; k++) {
        const a = -Math.PI / 2 + s * (0.45 + k * 0.38);
        const x0 = ex + rx * Math.cos(a);
        const y0 = eyeY + ry * Math.sin(a);
        const b = a + s * 0.35;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 + Math.cos(b) * (22 - k * 3), y0 + Math.sin(b) * (22 - k * 3));
        ctx.stroke();
      }
    }
  }
  // tears
  if (kind === 'sisCry' || kind === 'sisScream') {
    ctx.fillStyle = 'rgba(150,200,255,0.85)';
    for (const s of [-1, 1]) {
      const x = cx + s * 112;
      ctx.beginPath();
      ctx.moveTo(x - 7, eyeY + 32);
      ctx.quadraticCurveTo(x - 9, eyeY + 120, x - 4, eyeY + 170);
      ctx.arc(x, eyeY + 170, 7, Math.PI, 0, true);
      ctx.quadraticCurveTo(x + 9, eyeY + 120, x + 7, eyeY + 32);
      ctx.fill();
    }
  }
  // brows
  ctx.strokeStyle = ink;
  ctx.lineWidth = 9;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    if (smile) {
      // flat, low brows: no fear at all
      ctx.moveTo(cx + s * 64, eyeY - 58);
      ctx.lineTo(cx + s * 140, eyeY - 66);
    } else {
      ctx.moveTo(cx + s * 62, eyeY - 92);
      ctx.lineTo(cx + s * 140, eyeY - 70);
    }
    ctx.stroke();
  }
  // mouth
  if (smile) {
    // a smile that is far too wide, thin and dark, with small even teeth
    const half = 250;
    const y0 = eyeY + 70;
    const u = (x: number) => 1 - ((x - cx) / half) ** 2;
    const top = (x: number) => y0 + u(x) * 70;
    const bot = (x: number) => y0 + u(x) * 122;
    ctx.beginPath();
    for (let x = cx - half; x <= cx + half; x += 6) ctx.lineTo(x, top(x));
    for (let x = cx + half; x >= cx - half; x -= 6) ctx.lineTo(x, bot(x));
    ctx.closePath();
    ctx.fillStyle = '#1a0808';
    ctx.fill();
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#ece6d6';
    for (let i = 0; i < 26; i++) {
      const x = cx - half + ((i + 0.5) / 26) * half * 2;
      ctx.fillRect(x - 7, top(x) - 4, 13, 20);
    }
    ctx.restore();
    return;
  }
  ctx.beginPath();
  if (kind === 'sisScream') {
    ctx.fillStyle = '#2a0c10';
    ctx.ellipse(cx, eyeY + 140, 46, 62, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  ctx.lineWidth = 10;
  if (kind === 'sisCry') {
    ctx.moveTo(cx - 44, eyeY + 140);
    ctx.quadraticCurveTo(cx, eyeY + 104, cx + 44, eyeY + 140);
  } else if (kind === 'sisWhisper') {
    ctx.ellipse(cx, eyeY + 126, 14, 16, 0, 0, Math.PI * 2);
  } else {
    ctx.ellipse(cx, eyeY + 128, 16, 22, 0, 0, Math.PI * 2);
  }
  ctx.stroke();
};

/** Under My Bed phone screens: an incoming call, the flashlight, a message from Mom, or 'off'. */
export const phoneScreenUB = (mode: string) =>
  canvasTexture(`phoneub-${mode}`, 360, 760, (ctx, w, h) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    if (mode === 'off') return;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (mode === 'call') {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#2a3346');
      g.addColorStop(1, '#0d1018');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = '700 26px Inter';
      ctx.fillText('incoming call', w / 2, 120);
      ctx.fillStyle = '#fff';
      ctx.font = '800 50px Inter';
      ctx.fillText('Little Sis', w / 2, 175);
      ctx.fillStyle = '#e9c46a';
      ctx.beginPath();
      ctx.arc(w / 2, 320, 70, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4b2e1d';
      ctx.font = '800 64px Inter';
      ctx.fillText('S', w / 2, 324);
      for (const [x, c] of [[w / 2 - 90, '#ff3b30'], [w / 2 + 90, '#34c759']] as [number, string][]) {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.arc(x, h - 130, 44, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }
    if (mode === 'flash') {
      ctx.fillStyle = '#111';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 60, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    if (mode === 'mom') {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#1b2233');
      g.addColorStop(1, '#090b12');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#fff';
      ctx.font = '800 96px Inter';
      ctx.fillText('3:24', w / 2, 150);
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      const x = 24;
      const y = 300;
      ctx.beginPath();
      ctx.roundRect(x, y, w - 48, 120, 22);
      ctx.fill();
      ctx.textAlign = 'left';
      ctx.fillStyle = '#111';
      ctx.font = '800 28px Inter';
      ctx.fillText('Mom', x + 24, y + 38);
      ctx.fillStyle = '#333';
      ctx.font = '700 24px Inter';
      ctx.fillText("I'm outside. Don't open...", x + 24, y + 82);
    }
  });


/** Room 414: the bellhop (eyes that never blink, a smile stretched nearly ear to ear, two rows of teeth) and the guests
 * walking in their sleep (eyes shut, mouths slack). Same 1024x512 layout as drawFace. */
const drawRoom414 = (kind: FaceKind, ctx: CanvasRenderingContext2D, w: number, h: number) => {
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2;
  const eyeY = h * 0.5;
  const ink = '#151214';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (kind === 'sleepwalker') {
    for (const s of [-1, 1]) {
      const ex = cx + s * 108;
      const g = ctx.createRadialGradient(ex, eyeY + 4, 10, ex, eyeY + 4, 80);
      g.addColorStop(0, 'rgba(90,70,80,0.35)');
      g.addColorStop(1, 'rgba(90,70,80,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + 4, 80, 64, 0, 0, Math.PI * 2);
      ctx.fill();
      // shut lids with lashes, a little puffy underneath
      ctx.strokeStyle = ink;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(ex - 34, eyeY);
      ctx.quadraticCurveTo(ex, eyeY + 16, ex + 34, eyeY);
      ctx.stroke();
      ctx.lineWidth = 3;
      for (const k of [-2, -1, 0, 1, 2]) {
        ctx.beginPath();
        ctx.moveTo(ex + k * 12, eyeY + 9 - Math.abs(k) * 2);
        ctx.lineTo(ex + k * 13, eyeY + 18 - Math.abs(k) * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(80,60,60,0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(ex - 26, eyeY + 30);
      ctx.quadraticCurveTo(ex, eyeY + 40, ex + 26, eyeY + 30);
      ctx.stroke();
      ctx.strokeStyle = ink;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(cx + s * 60, eyeY - 54);
      ctx.quadraticCurveTo(cx + s * 108, eyeY - 62, cx + s * 150, eyeY - 52);
      ctx.stroke();
    }
    // the mouth hangs a little open
    ctx.fillStyle = '#2a1012';
    ctx.beginPath();
    ctx.ellipse(cx, eyeY + 140, 22, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(120,60,60,0.7)';
    ctx.lineWidth = 4;
    ctx.stroke();
    return;
  }
  // the bellhop
  for (const s of [-1, 1]) {
    const ex = cx + s * 106;
    // cheeks pushed up hard under the eyes by the smile
    const c = ctx.createRadialGradient(cx + s * 150, eyeY + 70, 10, cx + s * 150, eyeY + 70, 90);
    c.addColorStop(0, 'rgba(200,120,120,0.35)');
    c.addColorStop(1, 'rgba(200,120,120,0)');
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.ellipse(cx + s * 150, eyeY + 70, 90, 70, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,50,50,0.5)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(ex - 36, eyeY + 40);
    ctx.quadraticCurveTo(ex, eyeY + 52, ex + 36, eyeY + 40);
    ctx.stroke();
    // wide open, never blinking: white all round a small iris, a pinprick of light
    ctx.fillStyle = '#f1ede4';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY - 2, 42, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,60,60,0.45)';
    ctx.lineWidth = 2;
    for (const k of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(ex + k * 40, eyeY - 2);
      ctx.quadraticCurveTo(ex + k * 26, eyeY + k * 6, ex + k * 15, eyeY);
      ctx.stroke();
    }
    ctx.fillStyle = '#2a1e18';
    ctx.beginPath();
    ctx.arc(ex, eyeY - 2, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#050404';
    ctx.beginPath();
    ctx.arc(ex, eyeY - 2, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(ex + 5, eyeY - 7, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(ex, eyeY - 2, 43, 37, 0, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();
    // thin brows arched high, as if surprised to see you
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(ex - 46, eyeY - 66);
    ctx.quadraticCurveTo(ex, eyeY - 100, ex + 46, eyeY - 68);
    ctx.stroke();
  }
  // the smile: a crescent from far out on one cheek to the other, lips stretched thin, two rows of teeth
  const L = 236;
  const top = (x: number) => eyeY + 46 + 46 * (1 - (x / L) ** 2) - 22 * (Math.abs(x) / L) ** 4;
  const bot = (x: number) => eyeY + 52 + 86 * (1 - (x / L) ** 2) - 26 * (Math.abs(x) / L) ** 4;
  const path = () => {
    ctx.beginPath();
    for (let x = -L; x <= L; x += 4) ctx.lineTo(cx + x, top(x));
    for (let x = L; x >= -L; x -= 4) ctx.lineTo(cx + x, bot(x));
    ctx.closePath();
  };
  path();
  ctx.fillStyle = '#1a0607';
  ctx.fill();
  ctx.save();
  path();
  ctx.clip();
  // gums and teeth
  ctx.fillStyle = '#9a4a4e';
  for (const [f, sgn] of [[top, 1], [bot, -1]] as [(x: number) => number, number][]) {
    ctx.beginPath();
    for (let x = -L; x <= L; x += 4) ctx.lineTo(cx + x, f(x));
    for (let x = L; x >= -L; x -= 4) ctx.lineTo(cx + x, f(x) + sgn * 12);
    ctx.fill();
  }
  for (let k = -11; k <= 11; k++) {
    const x = k * 20;
    const tw = 17 - Math.abs(k) * 0.4;
    ctx.fillStyle = Math.abs(k) > 8 ? '#cfc7b2' : '#ebe5d4';
    ctx.fillRect(cx + x - tw / 2, top(x) + 6, tw, 30 - Math.abs(k) * 0.9);
    ctx.fillRect(cx + x - tw / 2 + 10, bot(x + 10) - 34 + Math.abs(k) * 0.9, tw, 28 - Math.abs(k) * 0.9);
  }
  ctx.restore();
  ctx.strokeStyle = '#7a3438';
  ctx.lineWidth = 6;
  path();
  ctx.stroke();
  // the corners dig into the cheeks
  for (const s of [-1, 1]) {
    ctx.strokeStyle = 'rgba(60,30,30,0.65)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx + s * (L - 4), top(L - 4) + 2);
    ctx.quadraticCurveTo(cx + s * (L + 20), eyeY + 40, cx + s * (L + 8), eyeY + 10);
    ctx.stroke();
  }
};

/** The Person Who Never Left: the man in the apartment, and the landlord. Same 1024x512 layout as drawFace. */
const drawNeverLeft = (kind: FaceKind, ctx: CanvasRenderingContext2D, w: number, h: number) => {
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2;
  const eyeY = h * 0.5;
  const ink = '#111114';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (kind === 'lodger' || kind === 'lodgerWhisper') {
    // grey, gaunt: deep bruised sockets, small wet eyes with pinprick pupils that never blink, hollow cheeks,
    // cracked thin lips; whispering, the mouth hangs a little open on darkness
    for (const s of [-1, 1]) {
      const ex = cx + s * 108;
      const g = ctx.createRadialGradient(ex, eyeY - 4, 20, ex, eyeY - 4, 110);
      g.addColorStop(0, 'rgba(30,26,30,0.9)');
      g.addColorStop(0.5, 'rgba(52,44,50,0.55)');
      g.addColorStop(1, 'rgba(60,52,58,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY - 4, 112, 104, 0, 0, Math.PI * 2);
      ctx.fill();
      // the eye: small, wet, bloodshot, the lid sagging over the top of it; a pinprick pupil staring straight out
      ctx.fillStyle = '#d2ccbc';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + 4, 32, 21, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(150,40,40,0.55)';
      ctx.lineWidth = 2;
      for (const k of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(ex + k * 30, eyeY + 4);
        ctx.quadraticCurveTo(ex + k * 18, eyeY + k * 6, ex + k * 10, eyeY + 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#3a3630';
      ctx.beginPath();
      ctx.arc(ex, eyeY + 6, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#050404';
      ctx.beginPath();
      ctx.arc(ex, eyeY + 6, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.arc(ex + 5, eyeY + 1, 2.5, 0, Math.PI * 2);
      ctx.fill();
      // the heavy upper lid cuts across the top of the eye
      ctx.fillStyle = '#5a5450';
      ctx.beginPath();
      ctx.moveTo(ex - 38, eyeY - 6);
      ctx.quadraticCurveTo(ex, eyeY - 30, ex + 38, eyeY - 6);
      ctx.quadraticCurveTo(ex, eyeY - 2, ex - 38, eyeY - 6);
      ctx.fill();
      ctx.strokeStyle = '#1a1614';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(ex - 36, eyeY - 4);
      ctx.quadraticCurveTo(ex, eyeY - 1, ex + 36, eyeY - 4);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(60,40,40,0.6)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + 4, 33, 22, 0, 0.1 * Math.PI, 0.9 * Math.PI);
      ctx.stroke();
      // hollow cheeks
      const c = ctx.createRadialGradient(cx + s * 132, eyeY + 120, 10, cx + s * 132, eyeY + 120, 90);
      c.addColorStop(0, 'rgba(60,56,58,0.45)');
      c.addColorStop(1, 'rgba(60,56,58,0)');
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.ellipse(cx + s * 132, eyeY + 120, 70, 100, 0, 0, Math.PI * 2);
      ctx.fill();
      // heavy, flat brows
      ctx.strokeStyle = '#1a1614';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(cx + s * 56, eyeY - 44);
      ctx.lineTo(cx + s * 150, eyeY - 66);
      ctx.stroke();
    }
    // the lips: cracked, grey-mauve; whispering, a thin dark slit hangs open
    if (kind === 'lodgerWhisper') {
      ctx.fillStyle = '#120606';
      ctx.beginPath();
      ctx.moveTo(cx - 50, eyeY + 142);
      ctx.quadraticCurveTo(cx, eyeY + 128, cx + 50, eyeY + 142);
      ctx.quadraticCurveTo(cx, eyeY + 158, cx - 50, eyeY + 142);
      ctx.fill();
      ctx.strokeStyle = '#5e4a4e';
      ctx.lineWidth = 6;
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#5e4a4e';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(cx - 46, eyeY + 140);
      ctx.quadraticCurveTo(cx, eyeY + 134, cx + 46, eyeY + 141);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(40,20,22,0.7)';
      ctx.lineWidth = 3;
      for (const x of [-22, 4, 26]) {
        ctx.beginPath();
        ctx.moveTo(cx + x, eyeY + 132);
        ctx.lineTo(cx + x + 3, eyeY + 146);
        ctx.stroke();
      }
    }
    // stubble and grime along the jaw
    for (let i = 0; i < 900; i++) {
      const a = (i / 900) * Math.PI;
      const r = 150 + hash(i * 3.3) * 70;
      ctx.fillStyle = `rgba(40,36,34,${0.12 + hash(i * 1.9) * 0.2})`;
      ctx.fillRect(cx + Math.cos(a) * r * 1.3, eyeY + 70 + Math.sin(a) * r * 0.55, 3, 3);
    }
    return;
  }
  // the landlord: an old man -- small eyes behind glasses (meshes), crow's feet, a grey moustache
  const grave = kind === 'oldmanGrave';
  for (const s of [-1, 1]) {
    const ex = cx + s * 112;
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(ex, eyeY + 2, 17, grave ? 15 : 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + 6, eyeY - 6, 4, 0, Math.PI * 2);
    ctx.fill();
    // heavy lids
    ctx.strokeStyle = 'rgba(90,64,54,0.8)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(ex - 30, eyeY - 18);
    ctx.quadraticCurveTo(ex, eyeY - 30, ex + 30, eyeY - 16);
    ctx.stroke();
    // crow's feet and bags
    ctx.strokeStyle = 'rgba(120,90,78,0.55)';
    ctx.lineWidth = 4;
    for (const k of [-1, 0, 1]) {
      ctx.beginPath();
      ctx.moveTo(ex + s * 44, eyeY + k * 12);
      ctx.lineTo(ex + s * 70, eyeY + k * 22);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(ex - 26, eyeY + 34);
    ctx.quadraticCurveTo(ex, eyeY + 46, ex + 26, eyeY + 34);
    ctx.stroke();
    // bushy grey brows, drawn together when grave
    ctx.strokeStyle = '#9a958d';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(cx + s * (grave ? 48 : 62), eyeY - (grave ? 58 : 70));
    ctx.lineTo(cx + s * 150, eyeY - (grave ? 70 : 74));
    ctx.stroke();
  }
  // forehead lines
  ctx.strokeStyle = 'rgba(120,90,78,0.45)';
  ctx.lineWidth = 4;
  for (const y of [-120, -100]) {
    ctx.beginPath();
    ctx.moveTo(cx - 90, eyeY + y);
    ctx.quadraticCurveTo(cx, eyeY + y - 8, cx + 90, eyeY + y);
    ctx.stroke();
  }
  // the moustache, and a thin mouth under it
  ctx.fillStyle = '#b4afa6';
  ctx.beginPath();
  ctx.moveTo(cx - 80, eyeY + 120);
  ctx.quadraticCurveTo(cx - 40, eyeY + 82, cx, eyeY + 96);
  ctx.quadraticCurveTo(cx + 40, eyeY + 82, cx + 80, eyeY + 120);
  ctx.quadraticCurveTo(cx, eyeY + 108, cx - 80, eyeY + 120);
  ctx.fill();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(cx - 34, eyeY + 134);
  ctx.quadraticCurveTo(cx, grave ? eyeY + 128 : eyeY + 138, cx + 34, eyeY + 134);
  ctx.stroke();
};

/** 17 Seconds faces, drawn in the same 1024x512 layout as drawFace. */
const drawFace17 = (kind: FaceKind, ctx: CanvasRenderingContext2D, w: number, h: number) => {
  if (kind.startsWith('sis')) return drawSis(kind, ctx, w, h);
  if (kind.startsWith('granny')) return drawGranny(kind, ctx, w, h);
  if (kind.startsWith('lodger') || kind.startsWith('oldman')) return drawNeverLeft(kind, ctx, w, h);
  if (kind === 'bellhopGrin' || kind === 'sleepwalker') return drawRoom414(kind, ctx, w, h);
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2;
  const eyeY = h * 0.5;
  const ink = '#111114';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (kind === 'leaner' || kind === 'leanerTeeth') {
    // sunken grey sockets round pitch-black eyes (the eyes are meshes), and a grin that runs nearly ear to ear
    for (const s of [-1, 1]) {
      const g = ctx.createRadialGradient(cx + s * 112, eyeY - 6, 30, cx + s * 112, eyeY - 6, 120);
      g.addColorStop(0, 'rgba(22,20,24,0.92)');
      g.addColorStop(0.55, 'rgba(40,36,40,0.55)');
      g.addColorStop(1, 'rgba(40,38,40,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx + s * 112, eyeY - 6, 120, 128, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const wide = kind === 'leanerTeeth';
    const half = wide ? 360 : 235;
    const y0 = eyeY + 22;
    const u = (x: number) => 1 - ((x - cx) / half) ** 2;
    // open grin: dark gums, two crowded rows of thin, uneven teeth
    const top = (x: number) => y0 + (wide ? 0 : 70) + u(x) * (wide ? 95 : 40);
    const bot = (x: number) => y0 + (wide ? 0 : 70) + u(x) * (wide ? 215 : 92);
    ctx.beginPath();
    for (let x = cx - half; x <= cx + half; x += 8) ctx.lineTo(x, top(x));
    for (let x = cx + half; x >= cx - half; x -= 8) ctx.lineTo(x, bot(x));
    ctx.closePath();
    ctx.fillStyle = '#1a0507';
    ctx.fill();
    ctx.save();
    ctx.clip();
    let seed = 11;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const row of [0, 1]) {
      const n = wide ? 44 : 30;
      for (let i = 0; i < n; i++) {
        const x = cx - half + ((i + 0.5) / n) * half * 2 + (r() - 0.5) * 4;
        const wTooth = 15 + r() * 5;
        const len = ((row === 0 ? 40 : 34) + r() * 20) * (wide ? 1 : 0.62);
        const yEdge = row === 0 ? top(x) - 6 : bot(x) + 6;
        const dir = row === 0 ? 1 : -1;
        const shade = 214 - r() * 34;
        ctx.fillStyle = `rgb(${shade + 10},${shade},${shade - 22})`;
        ctx.beginPath();
        ctx.moveTo(x - wTooth / 2, yEdge);
        ctx.lineTo(x + wTooth / 2, yEdge);
        ctx.lineTo(x + (r() - 0.5) * 4, yEdge + dir * len);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
    ctx.strokeStyle = '#140708';
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let x = cx - half; x <= cx + half; x += 8) ctx.lineTo(x, top(x));
    for (let x = cx + half; x >= cx - half; x -= 8) ctx.lineTo(x, bot(x));
    ctx.closePath();
    ctx.stroke();
    return;
  }
  // the narrator: toy face with tired shadows under the eyes (the reflection's eyes slide sideways: stareSide1..3)
  const side = kind === 'stareSide1' ? 1 : kind === 'stareSide2' ? 2 : kind === 'stareSide3' ? 3 : 0;
  if (side) kind = 'stare';
  const look = -[0, 44, 84, 118][side];
  const big = kind === 'stare' || kind === 'fear';
  const rx = big ? 30 : 22;
  const ry = big ? 36 : 25;
  for (const s of [-1, 1]) {
    const ex = cx + s * 105 + look;
    const g = ctx.createRadialGradient(ex - look, eyeY + 48, 4, ex - look, eyeY + 48, 62);
    g.addColorStop(0, 'rgba(120,95,110,0.33)');
    g.addColorStop(1, 'rgba(120,95,110,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(ex - look, eyeY + 48, 64, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ink;
    ctx.beginPath();
    if (kind === 'tired') {
      // heavy lids: the top of the eye cut flat
      ctx.ellipse(ex, eyeY + 2, rx, ry, 0, 0.05 * Math.PI, 0.95 * Math.PI);
      ctx.closePath();
    } else ctx.ellipse(ex, eyeY, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    // a catchlight, so the eyes stay alive
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex + 9, kind === 'tired' ? eyeY + 10 : eyeY - 12, big ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    if (kind === 'tired') {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(ex - rx - 6, eyeY + 1);
      ctx.lineTo(ex + rx + 6, eyeY + 1);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = ink;
  ctx.lineWidth = 11;
  ctx.beginPath();
  if (kind === 'smirk') {
    ctx.moveTo(cx - 42, eyeY + 122);
    ctx.quadraticCurveTo(cx + 6, eyeY + 138, cx + 46, eyeY + 108);
  } else if (kind === 'fear') {
    ctx.ellipse(cx, eyeY + 126, 18, 26, 0, 0, Math.PI * 2);
  } else if (kind === 'tired') {
    ctx.moveTo(cx - 36, eyeY + 124);
    ctx.quadraticCurveTo(cx, eyeY + 116, cx + 36, eyeY + 126);
  } else {
    ctx.moveTo(cx - 30, eyeY + 122);
    ctx.lineTo(cx + 30, eyeY + 122);
  }
  ctx.stroke();
  // brows
  ctx.lineWidth = 10;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    if (kind === 'fear') {
      ctx.moveTo(cx + s * 62, eyeY - 96);
      ctx.lineTo(cx + s * 142, eyeY - 72);
    } else if (kind === 'smirk') {
      ctx.moveTo(cx + s * 66, eyeY - (s < 0 ? 66 : 80));
      ctx.lineTo(cx + s * 142, eyeY - (s < 0 ? 70 : 82));
    } else if (kind === 'tired') {
      ctx.moveTo(cx + s * 64, eyeY - 58);
      ctx.lineTo(cx + s * 142, eyeY - 60);
    } else {
      ctx.moveTo(cx + s * 62, eyeY - 82);
      ctx.lineTo(cx + s * 142, eyeY - 76);
    }
    ctx.stroke();
  }
};

/** A face at twice the resolution, for extreme close-ups. The new 17 Seconds faces are drawn here too. */
export const faceTextureHi = (kind: FaceKind, girly = false) =>
  canvasTexture(`facehi-${kind}${girly ? '-girly' : ''}`, 2048, 1024, (ctx) => {
    ctx.scale(2, 2);
    if (NEW_FACES.includes(kind)) drawFace17(kind, ctx, 1024, 512);
    else {
      drawFace(kind, ctx, 1024, 512);
      if (girly) drawGirly(kind, ctx, 1024, 512);
    }
  });

/** The note: plain printer paper, block capitals, no handwriting. */
export const noteTexture = () =>
  canvasTexture('note17', 1024, 1360, (ctx, w, h) => {
    ctx.fillStyle = '#ece9e1';
    ctx.fillRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, h * 0.75);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(60,50,40,0.18)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // the creases of a sheet folded in three
    for (const y of [h / 3, (2 * h) / 3]) {
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      ctx.fillRect(0, y, w, 3);
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(0, y + 3, w, 2);
    }
    ctx.fillStyle = '#16151a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '400 80px "Special Elite"';
    const lines = ['WHATEVER IS', 'STANDING', 'BEHIND YOUR', 'REFLECTION', 'ONLY MOVES', 'WHILE THE', 'LIGHTS ARE', 'OFF.'];
    lines.forEach((l, i) => ctx.fillText(l, w / 2, 250 + i * 122));
  });

/** Phone screen: a countdown ("00:17.00"), 'off', or 'live' (the camera badge over a dim view). */
export const phoneTexture = (text: string) =>
  canvasTexture(`phone17-${text}`, 360, 760, (ctx, w, h) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    if (text === 'off') return;
    if (text === 'live') {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#24302f');
      g.addColorStop(1, '#0b1213');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // a dim figure: the back of a head and shoulders
      ctx.fillStyle = 'rgba(10,14,14,0.9)';
      ctx.beginPath();
      ctx.ellipse(w / 2, h * 0.6, 88, 96, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(w / 2, h * 0.98, 190, 150, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff2a2a';
      ctx.beginPath();
      ctx.arc(42, 56, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '800 36px Inter';
      ctx.textBaseline = 'middle';
      ctx.fillText('LIVE', 64, 57);
      return;
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 40px Inter';
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillText('Timer', w / 2, 140);
    ctx.strokeStyle = 'rgba(255,159,10,0.25)';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2 - 20, 150, 0, Math.PI * 2);
    ctx.stroke();
    const left = Number(text.slice(3)) / 17;
    ctx.strokeStyle = '#ff9f0a';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2 - 20, 150, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * left);
    ctx.stroke();
    ctx.font = '800 70px Inter';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, w / 2, h / 2 - 20);
    ctx.fillStyle = '#ff453a';
    ctx.beginPath();
    ctx.arc(w / 2, h - 130, 44, 0, Math.PI * 2);
    ctx.fill();
  });


export const carpetTexture = () =>
  canvasTexture(
    'carpet',
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#3b1518';
      ctx.fillRect(0, 0, w, h);
      // subtle fibre noise
      const img = ctx.getImageData(0, 0, w, h);
      let seed = 414;
      for (let i = 0; i < img.data.length; i += 4) {
        seed = (seed * 16807) % 2147483647;
        const n = (seed / 2147483647 - 0.5) * 22;
        img.data[i] += n;
        img.data[i + 1] += n * 0.6;
        img.data[i + 2] += n * 0.6;
      }
      ctx.putImageData(img, 0, 0);
      ctx.strokeStyle = 'rgba(196,140,70,0.55)';
      ctx.lineWidth = 6;
      const s = w / 2;
      for (let y = 0; y < 2; y++)
        for (let x = 0; x < 2; x++) {
          const ox = x * s + s / 2;
          const oy = y * s + s / 2;
          ctx.beginPath();
          ctx.moveTo(ox, oy - s * 0.42);
          ctx.lineTo(ox + s * 0.3, oy);
          ctx.lineTo(ox, oy + s * 0.42);
          ctx.lineTo(ox - s * 0.3, oy);
          ctx.closePath();
          ctx.stroke();
          ctx.fillStyle = 'rgba(90,40,30,0.8)';
          ctx.beginPath();
          ctx.arc(ox, oy, s * 0.08, 0, Math.PI * 2);
          ctx.fill();
        }
    },
    {repeat: [2, 12]},
  );

export const wallpaperTexture = () =>
  canvasTexture(
    'wallpaper',
    256,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#b5a88f';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 32) {
        ctx.fillStyle = x % 64 === 0 ? 'rgba(255,240,210,0.06)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(x, 0, 16, h);
      }
    },
    {repeat: [8, 1]},
  );

export const plateTexture = (text: string) =>
  canvasTexture(`plate-${text}`, 256, 128, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#c9a45c');
    g.addColorStop(0.5, '#f2d79a');
    g.addColorStop(1, '#9c7633');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2a1d0c';
    ctx.font = '700 76px Oswald';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2, h / 2 + 4);
  });

/** Red digital bedside-clock face. */
export const clockTexture = (text: string) =>
  canvasTexture(`clock-${text}`, 512, 224, (ctx, w, h) => {
    ctx.fillStyle = '#070303';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 170px Oswald';
    ctx.fillStyle = 'rgba(255,40,30,0.08)';
    ctx.fillText('8:88', w / 2, h / 2 + 8); // unlit segments
    ctx.fillStyle = '#ff2a1c';
    ctx.fillText(text, w / 2, h / 2 + 8);
  });

/** The rule card. `chars` controls the typewriter reveal of the rule text. */
export const drawCard = (ctx: CanvasRenderingContext2D, w: number, h: number, chars: number) => {
  ctx.fillStyle = '#efe6d2';
  ctx.fillRect(0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  let seed = 7;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const n = ((seed / 2147483647) - 0.5) * 14;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  ctx.putImageData(img, 0, 0);
  ctx.strokeStyle = '#6b1e1e';
  ctx.lineWidth = 6;
  ctx.strokeRect(36, 36, w - 72, h - 72);
  ctx.fillStyle = '#6b1e1e';
  ctx.textAlign = 'center';
  ctx.font = '400 56px "Special Elite"';
  ctx.fillText('ONE RULE', w / 2, 150);
  ctx.fillRect(w / 2 - 120, 180, 240, 4);
  const rule = 'If someone knocks after midnight, do not answer. We do not have night staff.';
  const shown = rule.slice(0, Math.max(0, Math.floor(chars)));
  ctx.fillStyle = '#1c1714';
  ctx.font = '400 50px "Special Elite"';
  ctx.textAlign = 'left';
  const words = shown.split(' ');
  let line = '';
  let y = 290;
  const x0 = 90;
  const maxW = w - 180;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW) {
      ctx.fillText(line, x0, y);
      line = word;
      y += 74;
    } else line = test;
  }
  ctx.fillText(line, x0, y);
  if (chars < rule.length && Math.floor(chars * 2) % 2 === 0) {
    ctx.fillRect(x0 + ctx.measureText(line).width + 6, y - 40, 26, 48);
  }
};

// ------------------------------------------------------------------ Inside My Walls
const seeded = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

/** Faded damask-like wallpaper: soft vertical stripes with a small repeating motif. */
export const damaskTexture = () =>
  canvasTexture(
    'walls-damask',
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#7d8478';
      ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 64) {
        ctx.fillStyle = 'rgba(40,46,38,0.18)';
        ctx.fillRect(x, 0, 6, h);
        ctx.fillStyle = 'rgba(255,250,230,0.06)';
        ctx.fillRect(x + 30, 0, 3, h);
      }
      ctx.fillStyle = 'rgba(48,54,44,0.22)';
      for (let y = 32; y < h; y += 128) {
        for (let x = 32; x < w; x += 64) {
          const yy = y + ((x / 64) % 2) * 64;
          ctx.beginPath();
          ctx.ellipse(x, yy, 9, 15, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.ellipse(x - 12, yy + 10, 5, 8, -0.6, 0, Math.PI * 2);
          ctx.ellipse(x + 12, yy + 10, 5, 8, 0.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // age: a few faint water stains
      const r = seeded(5);
      for (let i = 0; i < 6; i++) {
        const g = ctx.createRadialGradient(r() * w, r() * h, 4, r() * w, r() * h, 60 + r() * 60);
        g.addColorStop(0, 'rgba(70,60,30,0.10)');
        g.addColorStop(1, 'rgba(70,60,30,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
    },
    {repeat: [3, 1.4]},
  );

/** Wooden floor boards. */
export const boardsTexture = () =>
  canvasTexture(
    'walls-boards',
    512,
    512,
    (ctx, w, h) => {
      const r = seeded(9);
      const bh = 64;
      for (let y = 0; y < h; y += bh) {
        let x = -r() * 200;
        while (x < w) {
          const len = 180 + r() * 220;
          const l = 38 + r() * 14;
          ctx.fillStyle = `hsl(25, 35%, ${l}%)`;
          ctx.fillRect(x, y, len, bh);
          ctx.strokeStyle = 'rgba(30,18,10,0.15)';
          for (let k = 0; k < 6; k++) {
            ctx.beginPath();
            const yy = y + 6 + r() * (bh - 12);
            ctx.moveTo(x, yy);
            ctx.bezierCurveTo(x + len * 0.3, yy + (r() - 0.5) * 8, x + len * 0.7, yy + (r() - 0.5) * 8, x + len, yy);
            ctx.stroke();
          }
          ctx.fillStyle = 'rgba(20,12,6,0.55)';
          ctx.fillRect(x, y, 2, bh);
          x += len;
        }
        ctx.fillStyle = 'rgba(20,12,6,0.6)';
        ctx.fillRect(0, y, w, 2);
      }
    },
    {repeat: [3, 3]},
  );

/** Old red brick for the outside of the building. */
export const brickTexture = () =>
  canvasTexture(
    'walls-brick',
    512,
    512,
    (ctx, w, h) => {
      ctx.fillStyle = '#4a4440';
      ctx.fillRect(0, 0, w, h);
      const r = seeded(3);
      const bw = 64;
      const bh = 26;
      for (let row = 0; row * bh < h; row++) {
        const off = row % 2 ? bw / 2 : 0;
        for (let x = -off; x < w; x += bw) {
          const l = 22 + r() * 12;
          ctx.fillStyle = `hsl(${8 + r() * 10}, 38%, ${l}%)`;
          ctx.fillRect(x + 2, row * bh + 2, bw - 4, bh - 4);
        }
      }
    },
    {repeat: [6, 10]},
  );

/** A distant night city for the bedroom window: dark towers with a few lit windows. */
export const cityTexture = () =>
  canvasTexture('walls-city', 512, 512, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0b1020');
    g.addColorStop(1, '#2a2440');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const r = seeded(21);
    let x = 0;
    while (x < w) {
      const bw = 40 + r() * 70;
      const top = h * (0.35 + r() * 0.4);
      ctx.fillStyle = '#07080d';
      ctx.fillRect(x, top, bw, h - top);
      for (let yy = top + 8; yy < h - 6; yy += 14) {
        for (let xx = x + 6; xx < x + bw - 6; xx += 12) {
          if (r() > 0.82) {
            ctx.fillStyle = r() > 0.5 ? 'rgba(255,205,140,0.9)' : 'rgba(190,210,255,0.7)';
            ctx.fillRect(xx, yy, 5, 7);
          }
        }
      }
      x += bw + 4;
    }
  });

/** A photo pinned up in the hidden room: her asleep, taken with a flash in the dark. */
export const sleepPhotoTexture = (variant: number) =>
  canvasTexture(`walls-sleep-${variant}`, 256, 300, (ctx, w, h) => {
    const r = seeded(31 + variant * 7);
    ctx.fillStyle = '#efeadf';
    ctx.fillRect(0, 0, w, h);
    const pw = w - 24;
    const ph = pw;
    ctx.save();
    ctx.translate(12, 12);
    ctx.fillStyle = '#0d0e12';
    ctx.fillRect(0, 0, pw, ph);
    // flash falloff
    const g = ctx.createRadialGradient(pw * 0.5, ph * 0.55, 10, pw * 0.5, ph * 0.55, pw * 0.75);
    g.addColorStop(0, 'rgba(200,205,220,0.55)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, pw, ph);
    // pillow, her head and hair, the duvet
    const tilt = (r() - 0.5) * 0.5;
    ctx.translate(pw / 2, ph / 2);
    ctx.rotate(tilt);
    ctx.fillStyle = '#d9d6cf';
    ctx.beginPath();
    ctx.ellipse(0, -30, 80, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a2518';
    ctx.beginPath();
    ctx.ellipse(0, -28, 46, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e9e3d8';
    ctx.beginPath();
    ctx.arc(0, -18, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#222';
    ctx.lineWidth = 3;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(s * 11, -18, 6, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
    ctx.fillStyle = '#4b5a72';
    ctx.fillRect(-100, 10, 200, 120);
    ctx.restore();
    // a scrawled number in the margin
    ctx.fillStyle = 'rgba(40,30,30,0.8)';
    ctx.font = '400 26px "Special Elite"';
    ctx.fillText(`#${12 + variant * 17}`, 16, h - 16);
  });

/** Label for the empty food cans. */
export const canTexture = (variant: number) =>
  canvasTexture(`walls-can-${variant}`, 256, 128, (ctx, w, h) => {
    const cols = ['#a8322a', '#3f6b3a', '#c49a2c', '#2d4f86'];
    ctx.fillStyle = cols[variant % cols.length];
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(0, h * 0.35, w, h * 0.3);
    ctx.fillStyle = '#222';
    ctx.font = '800 34px Inter';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(['BEANS', 'SOUP', 'CORN', 'PEAS'][variant % 4], w / 2, h / 2);
  });

/** Small paintings for the picture frames: 0 landscape, 1 portrait, 2 seascape, 3 flowers. */
export const paintingTexture = (variant: number) =>
  canvasTexture(`walls-painting-${variant}`, 256, 320, (ctx, w, h) => {
    const r = seeded(51 + variant * 13);
    if (variant === 1) {
      ctx.fillStyle = '#3d3a33';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#2a2018';
      ctx.beginPath();
      ctx.ellipse(w / 2, h * 0.95, w * 0.42, h * 0.32, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#d8c3a8';
      ctx.beginPath();
      ctx.ellipse(w / 2, h * 0.42, 58, 72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4a3122';
      ctx.beginPath();
      ctx.ellipse(w / 2, h * 0.32, 66, 52, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#222';
      ctx.fillRect(w / 2 - 28, h * 0.42, 12, 6);
      ctx.fillRect(w / 2 + 16, h * 0.42, 12, 6);
      return;
    }
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.6);
    sky.addColorStop(0, variant === 2 ? '#7d93a8' : '#9aa8b0');
    sky.addColorStop(1, variant === 2 ? '#c9b998' : '#d9cfb4');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    if (variant === 3) {
      ctx.fillStyle = '#4a4036';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 14; i++) {
        ctx.fillStyle = ['#a8323a', '#d9b44a', '#e6e0d0', '#8a3a6a'][i % 4];
        ctx.beginPath();
        ctx.arc(60 + r() * 140, 60 + r() * 150, 14 + r() * 14, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#6b5a48';
      ctx.fillRect(80, 220, 96, 80);
      return;
    }
    if (variant === 2) {
      ctx.fillStyle = '#3d5a6e';
      ctx.fillRect(0, h * 0.55, w, h * 0.45);
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      for (let i = 0; i < 9; i++) {
        ctx.beginPath();
        const y = h * 0.6 + i * 14;
        ctx.moveTo(0, y);
        ctx.quadraticCurveTo(w / 2, y + (r() - 0.5) * 10, w, y);
        ctx.stroke();
      }
      ctx.fillStyle = '#e6dcc6';
      ctx.beginPath();
      ctx.moveTo(150, h * 0.55);
      ctx.lineTo(170, h * 0.32);
      ctx.lineTo(190, h * 0.55);
      ctx.fill();
      return;
    }
    // landscape: hills, a path, trees
    ctx.fillStyle = '#5d6b48';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.55);
    ctx.quadraticCurveTo(w * 0.4, h * 0.42, w, h * 0.58);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();
    ctx.fillStyle = '#46553a';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.7);
    ctx.quadraticCurveTo(w * 0.6, h * 0.6, w, h * 0.75);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();
    ctx.fillStyle = '#b8a77e';
    ctx.beginPath();
    ctx.moveTo(w * 0.45, h);
    ctx.quadraticCurveTo(w * 0.55, h * 0.75, w * 0.62, h * 0.62);
    ctx.lineTo(w * 0.66, h * 0.62);
    ctx.quadraticCurveTo(w * 0.62, h * 0.8, w * 0.6, h);
    ctx.fill();
    for (let i = 0; i < 5; i++) {
      const x = 30 + r() * 200;
      const y = h * (0.5 + r() * 0.15);
      ctx.fillStyle = '#2f3b28';
      ctx.beginPath();
      ctx.ellipse(x, y, 14, 26, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  });

/**
 * Cracks in plaster round a sledgehammer impact, in three cumulative stages (1 = first blow, 3 = broken through).
 * The canvas covers CRACK_AREA (wall-local u along the wall, y up); transparent everywhere but the cracks.
 */
export const CRACK_AREA = {u0: -1.1, u1: 1.3, y0: 0.0, y1: 2.6, cu: 0.1, cy: 1.28};
export const crackTexture = (stage: number) =>
  canvasTexture(`walls-crack-${stage}`, 960, 1040, (ctx, w, h) => {
    const A = CRACK_AREA;
    const px = (u: number) => ((u - A.u0) / (A.u1 - A.u0)) * w;
    const py = (y: number) => (1 - (y - A.y0) / (A.y1 - A.y0)) * h;
    const ppm = w / (A.u1 - A.u0); // pixels per metre
    ctx.clearRect(0, 0, w, h);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // a crack: a jagged walk outward that forks; drawn dark with a pale lip on one side
    const crack = (r: () => number, x: number, y: number, ang: number, len: number, width: number, depth: number) => {
      const pts: [number, number][] = [[x, y]];
      let a = ang;
      let d = 0;
      while (d < len) {
        const step = (0.02 + r() * 0.035) * ppm;
        a += (r() - 0.5) * 0.9;
        a = ang + Math.max(-0.6, Math.min(0.6, a - ang));
        x += Math.cos(a) * step;
        y += Math.sin(a) * step;
        d += step / ppm;
        pts.push([x, y]);
        if (depth > 0 && r() < 0.08) crack(r, x, y, a + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.6), (len - d) * (0.35 + r() * 0.3), width * 0.6, depth - 1);
      }
      for (const [col, off, lw] of [['rgba(255,250,238,0.55)', 1.5, 1.0], ['rgba(22,17,12,0.92)', 0, 1.0]] as [string, number, number][]) {
        ctx.strokeStyle = col;
        for (let i = 1; i < pts.length; i++) {
          ctx.lineWidth = Math.max(0.8, width * (1 - i / pts.length) * lw);
          ctx.beginPath();
          ctx.moveTo(pts[i - 1][0] + off, pts[i - 1][1] + off);
          ctx.lineTo(pts[i][0] + off, pts[i][1] + off);
          ctx.stroke();
        }
      }
    };
    const cx = px(A.cu);
    const cy = py(A.cy);
    const lens = [0.38, 0.75, 1.15];
    for (let s = 0; s < stage; s++) {
      const r = seeded(77 + s * 13);
      const n = [9, 8, 10][s];
      for (let i = 0; i < n; i++) {
        const ang = (i / n) * Math.PI * 2 + r() * 0.5 + s * 0.3;
        const start = s === 0 ? 0.02 : lens[s - 1] * (0.4 + r() * 0.4);
        crack(r, cx + Math.cos(ang) * start * ppm, cy + Math.sin(ang) * start * ppm * 1.3, ang, lens[s] * (0.6 + r() * 0.5) - start * 0.5, 4.5 - s, 2);
      }
      // a crushed dent at the blow: grey dust and powdered plaster
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, (0.12 + s * 0.08) * ppm);
      g.addColorStop(0, 'rgba(70,62,52,0.55)');
      g.addColorStop(0.5, 'rgba(225,218,204,0.35)');
      g.addColorStop(1, 'rgba(225,218,204,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, (0.12 + s * 0.08) * ppm, 0, Math.PI * 2);
      ctx.fill();
    }
  });

/** The instant photo the officer finds: her in her bedroom, camera up, flash firing, seen past the edge of the hole. */
export const heldPhotoTexture = () =>
  canvasTexture('walls-held-photo', 256, 300, (ctx, w, h) => {
    const r = seeded(4242);
    ctx.fillStyle = '#ece6d8';
    ctx.fillRect(0, 0, w, h);
    const pw = w - 24;
    const ph = pw;
    ctx.save();
    ctx.translate(12, 12);
    ctx.beginPath();
    ctx.rect(0, 0, pw, ph);
    ctx.clip();
    // the dim bedroom
    ctx.fillStyle = '#17140f';
    ctx.fillRect(0, 0, pw, ph);
    ctx.fillStyle = '#211c15';
    ctx.fillRect(0, ph * 0.72, pw, ph * 0.28);
    // the window with the city, top right
    ctx.fillStyle = '#121a2c';
    ctx.fillRect(pw * 0.62, ph * 0.12, pw * 0.3, ph * 0.38);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = r() > 0.5 ? 'rgba(255,214,140,0.85)' : 'rgba(200,214,255,0.6)';
      ctx.fillRect(pw * 0.63 + r() * pw * 0.28, ph * 0.28 + r() * ph * 0.2, 1.6, 1.6);
    }
    ctx.strokeStyle = '#4a4236';
    ctx.lineWidth = 3;
    ctx.strokeRect(pw * 0.62, ph * 0.12, pw * 0.3, ph * 0.38);
    // the bed, bottom left
    ctx.fillStyle = '#2c3550';
    ctx.fillRect(-4, ph * 0.7, pw * 0.4, ph * 0.12);
    // her: grey top, brown hair, the camera at her eye
    const x = pw * 0.5;
    const y = ph * 0.44;
    ctx.fillStyle = '#8d8a84';
    ctx.beginPath();
    ctx.ellipse(x, y + 72, 36, 58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8d8a84';
    ctx.lineWidth = 15;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + s * 30, y + 38);
      ctx.lineTo(x + s * 14, y + 8);
      ctx.stroke();
    }
    ctx.fillStyle = '#4a2f1f';
    ctx.beginPath();
    ctx.ellipse(x, y - 6, 36, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 36, y - 6, 72, 50);
    ctx.fillStyle = '#d9cbb6';
    ctx.beginPath();
    ctx.arc(x, y + 2, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d1d20';
    ctx.fillRect(x - 22, y - 6, 44, 26);
    ctx.fillStyle = '#060607';
    ctx.beginPath();
    ctx.arc(x - 2, y + 7, 9, 0, Math.PI * 2);
    ctx.fill();
    // the flash, blown out
    const g = ctx.createRadialGradient(x + 12, y - 1, 0, x + 12, y - 1, 70);
    g.addColorStop(0, 'rgba(255,255,250,1)');
    g.addColorStop(0.12, 'rgba(255,250,230,0.9)');
    g.addColorStop(0.4, 'rgba(255,230,180,0.25)');
    g.addColorStop(1, 'rgba(255,230,180,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, pw, ph);
    // the ragged edge of the hole, dark, down the left side
    ctx.fillStyle = '#060504';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let yy = 0; yy <= ph; yy += 8) ctx.lineTo(pw * 0.16 + (r() - 0.5) * 18, yy);
    ctx.lineTo(0, ph);
    ctx.fill();
    // age: faded, warm
    ctx.fillStyle = 'rgba(120,90,40,0.16)';
    ctx.fillRect(0, 0, pw, ph);
    const v = ctx.createRadialGradient(pw / 2, ph / 2, pw * 0.3, pw / 2, ph / 2, pw * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(10,6,2,0.55)');
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, pw, ph);
    ctx.restore();
  });
