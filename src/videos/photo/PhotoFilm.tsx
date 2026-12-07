import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Captions} from '../../components/Captions';
import {loadFonts} from '../../lib/fonts';
import {clamp, easeInOut, easeOut, lerp} from '../../lib/timeline';
import {CameraRig, project} from '../../three/Common';
import {Post} from '../../three/Post';
import {PhotoScene} from './Scene';
import {FRIENDS, PHOTO_CAM, Photo, ShotId, WOMAN_P1, WOMAN_P2, WOMAN_P5, WOMAN_SCALE, cameraAt, clockAt, cue, isPhone, shotAt, shotOf, timings} from './cues';

export const FPS = 60;
export const DURATION_FRAMES = Math.ceil(cue.end * FPS);

const SANS = '"Segoe UI", Arial, sans-serif';
const NUMBER = '+1 (555) 013-7744';
const line = (i: number) => timings.lines[i];

// ============================================================== the photo on the screen (screen coordinates, 1080 x 1920)
type Rect = {x: number; y: number; w: number; h: number};
const VIEW: Rect = {x: 0, y: 300, w: 1080, h: 1440}; // the photo viewer: a 3:4 photo, full width
type Focus = {cx: number; cy: number; k: number};
const TOP: Focus = {cx: 540, cy: 960, k: 1};

/** Ease between focus keys: [time, focus]; each move takes `dur` seconds from its key. */
const focusFrom = (t: number, keys: [number, Focus][], dur = 0.7): Focus => {
  let f = keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [at, to] = keys[i];
    if (t < at) break;
    const u = easeInOut(clamp((t - at) / dur));
    f = {cx: lerp(f.cx, to.cx, u), cy: lerp(f.cy, to.cy, u), k: lerp(f.k, to.k, u)};
  }
  return f;
};
const toScreen = (f: Focus, x: number, y: number) => ({x: 540 + (x - f.cx) * f.k, y: 960 + (y - f.cy) * f.k});

/** A world point seen by the photo's camera, as a point on the photo rect (screen coordinates, before zoom). */
const onPhoto = (p: [number, number, number], rect: Rect) => {
  const q = project(PHOTO_CAM, p, 1080, 1920);
  const s = rect.w / 1080;
  const top = rect.y - (1920 * s - rect.h) / 2;
  return {x: rect.x + q.x * s, y: top + q.y * s};
};
const HEAD_Y = 1.5;
const headOn = (x: number, z: number) => onPhoto([x, HEAD_Y, z], VIEW);
const womanHead = (photo: Photo) => {
  const w = photo === 'P2' ? WOMAN_P2 : photo === 'P5' ? WOMAN_P5 : WOMAN_P1;
  return onPhoto([w[0] - (photo === 'P2' ? 0.08 : 0), 1.48 * WOMAN_SCALE - (photo === 'P2' ? 0.12 : 0), w[2]], VIEW);
};

/** Where the viewer looks, shot by shot (the zooms into the photograph). */
const viewFocus = (t: number, shot: ShotId): Focus => {
  const w1 = womanHead('P1');
  const w2 = womanHead('P2');
  const w5 = womanHead('P5');
  const sarahShoulder = onPhoto([-0.45, 1.25, -0.05], VIEW);
  switch (shot) {
    case 'p1':
      return focusFrom(t, [[0, TOP], [line(2).start + 0.1, {cx: w1.x, cy: w1.y + 120, k: 1.6}]], 1.2);
    case 'zoom':
      return focusFrom(t, [
        [0, TOP],
        [cue.zoomed + 0.1, {cx: 540, cy: 1000, k: 1.35}],
        [cue.dress, {cx: w1.x, cy: w1.y + 330, k: 2.0}],
        [cue.hidden, {cx: w1.x, cy: w1.y, k: 3.4}],
        [cue.shoulder - 0.3, {cx: sarahShoulder.x - 20, cy: sarahShoulder.y - 30, k: 3.0}],
      ], 0.9);
    case 'p2':
      // closer... her face... a slow zoom into it while she smiles (the owner's direction)
      return focusFrom(t, [
        [0, TOP],
        [cue.closer - 0.2, {cx: w2.x, cy: w2.y + 160, k: 1.7}],
        [cue.visible - 0.2, {cx: w2.x, cy: w2.y, k: 3.0}],
        [cue.smiling - 0.3, {cx: w2.x, cy: w2.y + 8, k: 4.6}],
      ], 1.6);
    case 'p3': {
      const s = shotOf('p3');
      return focusFrom(t, [[0, TOP], [s.start + 0.6, {cx: 760, cy: 900, k: 1.9}]], 2.4);
    }
    case 'final':
      return focusFrom(t, [[0, TOP], [cue.gone + 0.1, {cx: w5.x, cy: w5.y + 260, k: 1.5}], [cue.woman - 0.1, {cx: w5.x, cy: w5.y, k: 3.2}]], 2.0);
    default:
      return TOP;
  }
};

// ============================================================== phone UI pieces
const StatusBar: React.FC<{time: string; dark?: boolean}> = ({time, dark}) => (
  <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 70, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 54px', fontFamily: 'Inter', fontWeight: 700, fontSize: 30, color: dark ? '#111' : '#fff', zIndex: 5}}>
    <span>{time}</span>
    <span style={{display: 'flex', gap: 12, alignItems: 'center'}}>
      <span style={{display: 'flex', gap: 4, alignItems: 'flex-end'}}>
        {[10, 15, 20, 25].map((h) => (
          <span key={h} style={{width: 6, height: h, background: dark ? '#111' : '#fff', borderRadius: 2}} />
        ))}
      </span>
      <span style={{width: 50, height: 24, border: `3px solid ${dark ? '#111' : '#fff'}`, borderRadius: 7, padding: 2, boxSizing: 'border-box'}}>
        <span style={{display: 'block', width: '34%', height: '100%', background: dark ? '#111' : '#fff', borderRadius: 3}} />
      </span>
    </span>
  </div>
);

/** The photo viewer's frame (top and bottom bars), drawn round the photo rect. */
const ViewerChrome: React.FC<{time: string; label: string; trash?: number}> = ({time, label, trash = 0}) => (
  <>
    <div style={{position: 'absolute', left: 0, top: 0, right: 0, height: VIEW.y, background: '#000'}}>
      <StatusBar time={time} />
      <div style={{position: 'absolute', top: 120, left: 40, right: 40, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontFamily: SANS, fontSize: 38, color: '#3d8bff'}}>
        <span>‹ Recents</span>
        <span style={{textAlign: 'center', color: '#fff', fontSize: 30, lineHeight: '38px'}}>{label}</span>
        <span>Edit</span>
      </div>
    </div>
    <div style={{position: 'absolute', left: 0, top: VIEW.y + VIEW.h, right: 0, bottom: 0, background: '#000', display: 'flex', justifyContent: 'space-around', alignItems: 'center', fontFamily: SANS, fontSize: 30, color: '#3d8bff'}}>
      {['share', 'heart', 'info', 'trash'].map((k) => (
        <span key={k} style={{width: 64, height: 64, borderRadius: 14, border: `4px solid ${k === 'trash' && trash > 0 ? '#ff453a' : '#3d8bff'}`, background: k === 'trash' && trash > 0 ? `rgba(255,69,58,${0.35 * trash})` : 'transparent', boxSizing: 'border-box'}} />
      ))}
    </div>
  </>
);

/** Numbered rings popping up over each head: counting the people in the photograph. */
const Count: React.FC<{t: number; from: number; until: number; heads: {x: number; y: number; odd?: boolean}[]; f: Focus}> = ({t, from, until, heads, f}) => (
  <>
    {heads.map((h, i) => {
      const a = easeOut(clamp((t - from - i * 0.22) / 0.2)) * (1 - clamp((t - until) / 0.4));
      if (a <= 0) return null;
      const p = toScreen(f, h.x, h.y - 150);
      return (
        <div key={i} style={{position: 'absolute', left: p.x - 42, top: p.y - 42, width: 84, height: 84, borderRadius: 42, border: `6px solid ${h.odd ? '#e0302a' : '#ffffff'}`, background: h.odd ? 'rgba(224,48,42,0.35)' : 'rgba(0,0,0,0.35)', color: '#fff', fontFamily: 'Inter', fontWeight: 800, fontSize: 44, lineHeight: '72px', textAlign: 'center', transform: `scale(${0.6 + 0.4 * a})`, opacity: a, boxSizing: 'border-box'}}>
          {i + 1}
        </div>
      );
    })}
  </>
);

const Messages: React.FC<{t: number; time: string; bubbles: {at: number; photo?: Rect; text?: string; stamp: string}[]; banner?: {at: number; text: string}}> = ({t, time, bubbles, banner}) => {
  const b = banner ? easeOut(clamp((t - banner.at) / 0.35)) : 0;
  return (
    <div style={{position: 'absolute', inset: 0, background: '#000'}}>
      <StatusBar time={time} />
      <div style={{position: 'absolute', top: 80, left: 0, right: 0, height: 200, borderBottom: '2px solid #1c1c1e', textAlign: 'center', fontFamily: SANS}}>
        <div style={{position: 'absolute', left: 40, top: 40, fontSize: 40, color: '#3d8bff'}}>‹</div>
        <div style={{width: 96, height: 96, borderRadius: 48, background: '#5a5e68', margin: '10px auto 0', color: '#fff', fontFamily: 'Inter', fontWeight: 700, fontSize: 46, lineHeight: '96px'}}>?</div>
        <div style={{color: '#fff', fontSize: 30, marginTop: 12}}>{NUMBER}</div>
      </div>
      {bubbles.map((m, i) => {
        const a = easeOut(clamp((t - m.at) / 0.3));
        if (a <= 0) return null;
        return (
          <div key={i} style={{opacity: a, transform: `translateY(${(1 - a) * 40}px)`}}>
            <div style={{position: 'absolute', top: 330 + i * 0, left: 0, right: 0, textAlign: 'center', fontFamily: SANS, fontSize: 24, color: '#8e8e93'}}>{m.stamp}</div>
            {m.photo && <div style={{position: 'absolute', left: m.photo.x - 6, top: m.photo.y - 6, width: m.photo.w + 12, height: m.photo.h + 12, borderRadius: 36, background: '#26262a'}} />}
          </div>
        );
      })}
      {banner && b > 0 && (
        <div style={{position: 'absolute', left: 30, right: 30, top: 90, opacity: b, transform: `translateY(${(1 - b) * -220}px)`, background: 'rgba(40,40,44,0.97)', borderRadius: 40, padding: '28px 32px', boxSizing: 'border-box', boxShadow: '0 20px 60px rgba(0,0,0,0.6)', zIndex: 6}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 18, fontFamily: SANS, fontSize: 28, color: '#aaa'}}>
            <span style={{width: 56, height: 56, borderRadius: 14, background: '#30d158'}} />
            <span style={{fontFamily: 'Inter', fontWeight: 700, color: '#ddd'}}>MESSAGES</span>
            <span style={{marginLeft: 'auto'}}>now</span>
          </div>
          <div style={{marginTop: 16, fontFamily: SANS, fontWeight: 700, fontSize: 40, color: '#fff'}}>{NUMBER}</div>
          <div style={{marginTop: 6, fontFamily: SANS, fontSize: 36, color: '#ccc'}}>{banner.text}</div>
        </div>
      )}
    </div>
  );
};

const CallScreen: React.FC<{t: number}> = ({t}) => {
  const s = shotOf('call');
  const names = ['Mia', 'Jake', 'Leo'];
  const k = Math.min(2, Math.floor(((t - s.start) / (s.end - s.start)) * 3));
  const local = ((t - s.start) / (s.end - s.start)) * 3 - k;
  const failed = local > 0.62;
  return (
    <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(#2b3a4e, #10151e 70%, #07090d)'}}>
      <StatusBar time={clockAt(t)} />
      <div style={{position: 'absolute', top: 260, width: '100%', textAlign: 'center'}}>
        <div style={{width: 220, height: 220, borderRadius: 110, margin: '0 auto', background: 'linear-gradient(#9aa6b6, #6a7686)', color: '#fff', fontFamily: 'Inter', fontWeight: 700, fontSize: 110, lineHeight: '220px'}}>{names[k][0]}</div>
        <div style={{marginTop: 40, fontFamily: SANS, fontSize: 76, color: '#fff'}}>{names[k]}</div>
        <div style={{marginTop: 14, fontFamily: SANS, fontSize: 38, color: failed ? '#ff453a' : 'rgba(255,255,255,0.65)'}}>{failed ? 'No answer' : 'calling mobile...'}</div>
      </div>
      <div style={{position: 'absolute', top: 1140, left: 110, right: 110, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', rowGap: 70, justifyItems: 'center'}}>
        {['mute', 'keypad', 'speaker', 'add call', 'video', 'contacts'].map((l) => (
          <div key={l} style={{textAlign: 'center', fontFamily: SANS, fontSize: 28, color: '#fff'}}>
            <div style={{width: 160, height: 160, borderRadius: 80, background: 'rgba(255,255,255,0.16)', marginBottom: 14}} />
            {l}
          </div>
        ))}
      </div>
      <div style={{position: 'absolute', top: 1660, left: '50%', marginLeft: -85, width: 170, height: 170, borderRadius: 85, background: '#e8402f'}} />
    </div>
  );
};

/** The photo's details panel: when it was taken. */
const InfoPanel: React.FC<{t: number}> = ({t}) => {
  const s = shotOf('info');
  const up = easeOut(clamp((t - s.start - 0.3) / 0.5));
  const mark = easeOut(clamp((t - cue.t316 + 0.1) / 0.5));
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: 1920 - 760 * up, height: 760, background: '#1c1c1e', borderRadius: '44px 44px 0 0', padding: '50px 56px', boxSizing: 'border-box', fontFamily: SANS, color: '#fff'}}>
      <div style={{width: 90, height: 10, borderRadius: 5, background: '#48484a', margin: '-26px auto 34px'}} />
      <div style={{fontSize: 34, color: '#8e8e93'}}>Tuesday · December 8, 2026</div>
      <div style={{fontSize: 112, fontWeight: 700, marginTop: 6, display: 'inline-block', padding: '0 14px', margin: '6px -14px 0', borderRadius: 16, background: `rgba(224,48,42,${0.4 * mark})`}}>3:16 AM</div>
      <div style={{fontSize: 34, color: '#c7c7cc', marginTop: 26}}>Received from {NUMBER}</div>
      <div style={{fontSize: 34, color: '#c7c7cc', marginTop: 14}}>Main camera · f/1.8 · Flash fired</div>
      <div style={{fontSize: 34, color: '#c7c7cc', marginTop: 14}}>Location: Home</div>
    </div>
  );
};

const LockScreen: React.FC<{t: number}> = ({t}) => {
  const s = shotOf('morning');
  const a = easeOut(clamp((t - s.start - 0.5) / 0.45));
  return (
    <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(#e8c9a0, #b98a72 45%, #6a5a6e)'}}>
      <StatusBar time="7:42" />
      <div style={{position: 'absolute', top: 190, width: '100%', textAlign: 'center', fontFamily: 'Inter', fontWeight: 700, fontSize: 36, color: 'rgba(255,255,255,0.9)'}}>Tuesday, December 8</div>
      <div style={{position: 'absolute', top: 230, width: '100%', textAlign: 'center', fontFamily: 'Inter', fontWeight: 800, fontSize: 230, color: 'rgba(255,255,255,0.95)', letterSpacing: -6}}>7:42</div>
      <div style={{position: 'absolute', left: 40, right: 40, top: 560, opacity: a, transform: `translateY(${(1 - a) * -60}px)`, background: 'rgba(250,246,240,0.9)', borderRadius: 40, padding: '30px 34px', boxSizing: 'border-box'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 18, fontFamily: SANS, fontSize: 28, color: '#555'}}>
          <span style={{width: 56, height: 56, borderRadius: 14, background: '#30d158'}} />
          <span style={{fontFamily: 'Inter', fontWeight: 700, letterSpacing: 1}}>MESSAGES</span>
          <span style={{marginLeft: 'auto'}}>now</span>
        </div>
        <div style={{marginTop: 18, fontFamily: SANS, fontWeight: 700, fontSize: 40, color: '#111'}}>{NUMBER}</div>
        <div style={{marginTop: 6, fontFamily: SANS, fontSize: 36, color: '#333'}}>Photo</div>
      </div>
      <div style={{position: 'absolute', bottom: 46, left: '50%', marginLeft: -140, width: 280, height: 10, borderRadius: 5, background: 'rgba(255,255,255,0.85)'}} />
    </div>
  );
};

/** The delete sheet: "Delete Photo", tapped. */
const DeleteSheet: React.FC<{t: number}> = ({t}) => {
  const a = easeOut(clamp((t - cue.deleted + 0.35) / 0.3));
  const tap = t >= cue.deleted + 0.25 && t < cue.deleted + 0.45;
  const out = clamp((t - cue.deleted - 0.45) / 0.25);
  if (a <= 0) return null;
  return (
    <>
      <div style={{position: 'absolute', inset: 0, background: `rgba(0,0,0,${0.45 * a * (1 - out)})`}} />
      <div style={{position: 'absolute', left: 30, right: 30, bottom: 60, transform: `translateY(${(1 - a + out) * 600}px)`, fontFamily: SANS, textAlign: 'center'}}>
        <div style={{background: 'rgba(44,44,46,0.98)', borderRadius: 34, overflow: 'hidden'}}>
          <div style={{padding: '30px 40px', fontSize: 28, color: '#8e8e93'}}>This photo will be deleted from all your devices.</div>
          <div style={{borderTop: '2px solid #3a3a3c', padding: '34px 0', fontSize: 40, color: '#ff453a', background: tap ? 'rgba(255,255,255,0.12)' : 'transparent'}}>Delete Photo</div>
        </div>
        <div style={{marginTop: 18, background: 'rgba(44,44,46,0.98)', borderRadius: 34, padding: '34px 0', fontSize: 40, fontWeight: 600, color: '#3d8bff'}}>Cancel</div>
      </div>
    </>
  );
};

/** The flash of the phone's camera on the timer: white, held a moment, then gone (never a single frame). */
const Flash: React.FC<{t: number}> = ({t}) => {
  const k = t - cue.flash;
  if (k < 0 || k > 0.3) return null;
  const o = k < 0.12 ? 0.55 : 0.55 * (1 - (k - 0.12) / 0.18);
  return <AbsoluteFill style={{background: '#f6f8ff', opacity: o}} />;
};

// ============================================================== the film
export const PhotoFilm: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const t = frame / fps;
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    loadFonts().then(() => setFontsReady(true));
  }, []);
  const shot = shotAt(t);
  const cam = cameraAt(t);
  const black = shot.id === 'black';
  const phone = isPhone(shot.id);

  // the phone, held: a little hand sway; drawn at 0.8 and raised so the captions sit in the black below it
  const sway = {x: Math.sin(t * 1.1) * 6 + Math.sin(t * 2.7) * 2, y: Math.sin(t * 0.9 + 1) * 5, r: Math.sin(t * 0.7) * 0.35};
  const phoneTf = phone ? `translate(${sway.x}px, ${sway.y - 150}px) rotate(${sway.r}deg) scale(0.8)` : 'none';

  // where the photograph sits on the screen, and how far it is zoomed
  const viewer = ['p1', 'zoom', 'delete', 'p2', 'p3', 'p4', 'info', 'final'].includes(shot.id);
  const f = viewer ? viewFocus(t, shot.id) : TOP;
  let rect: Rect = {x: 0, y: 0, w: width, h: height};
  if (viewer) {
    let base = VIEW;
    if (shot.id === 'info') base = {x: 0, y: 160, w: 1080, h: 1440};
    if (shot.id === 'delete') {
      // the photo shrinks away into the bin once deleted
      const gone = easeInOut(clamp((t - cue.deleted - 0.45) / 0.45));
      base = {x: VIEW.x + (900 - VIEW.x) * gone, y: VIEW.y + (1780 - VIEW.y) * gone, w: VIEW.w * (1 - gone * 0.95), h: VIEW.h * (1 - gone * 0.95)};
    }
    const a = toScreen(f, base.x, base.y);
    rect = {x: a.x, y: a.y, w: base.w * f.k, h: base.h * f.k};
  }
  // a photograph in a message bubble
  const BUBBLE: Rect = {x: 60, y: 400, w: 600, h: 800};
  const msgPhoto = shot.id === 'msg1' || shot.id === 'msg2';
  if (msgPhoto) rect = BUBBLE;
  const bubbleAt = shot.id === 'msg1' ? shotOf('msg1').start + 0.25 : shotOf('msg2').start + 0.7;
  const showPhoto = !msgPhoto || t >= bubbleAt;
  const deletedAll = shot.id === 'delete' && t > cue.deleted + 0.9;
  const showCanvas = fontsReady && !black && !['call', 'morning'].includes(shot.id) && showPhoto && !deletedAll;
  const s = rect.w / width;

  const fade = easeInOut(clamp(t / 0.8));
  const close = ['sarah', 'look', 'clock', 'floorphone'].includes(shot.id);
  const nightTime = clockAt(t);
  const label = shot.photo === 'P4' ? 'Today\n3:16 AM' : shot.photo === 'P3' ? `Today\n${nightTime} AM` : shot.photo === 'P2' ? 'Today\n3:04 AM' : shot.photo === 'P5' ? 'Today\n7:42 AM' : 'Today\n7:51 PM';
  const viewerTime = shot.photo === 'P1' ? '7:52' : shot.photo === 'P5' ? '7:42' : nightTime;
  const endA = easeOut(clamp((t - cue.cut - 0.5) / 0.6));

  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {phone && <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, #121624 0%, #000 70%)'}} />}
      <AbsoluteFill style={{transform: phoneTf}}>
        {phone && <AbsoluteFill style={{borderRadius: 70, background: '#000', boxShadow: '0 0 0 14px #16171b, 0 0 0 16px #2a2b30, 0 0 160px rgba(120,150,220,0.22)'}} />}
        <AbsoluteFill style={{borderRadius: phone ? 70 : 0, overflow: 'hidden'}}>
          {fontsReady && shot.id === 'msg1' && <Messages t={t} time="3:04" bubbles={[{at: shotOf('msg1').start + 0.15, photo: BUBBLE, stamp: 'Today 3:04 AM'}]} />}
          {fontsReady && shot.id === 'msg2' && <Messages t={t} time={nightTime} bubbles={[{at: shotOf('msg2').start + 0.6, photo: BUBBLE, stamp: `Today ${nightTime} AM`}]} banner={{at: shotOf('msg2').start + 0.1, text: 'Photo'}} />}
          {fontsReady && shot.id === 'call' && <CallScreen t={t} />}
          {fontsReady && shot.id === 'morning' && <LockScreen t={t} />}
          {fontsReady && deletedAll && (
            <AbsoluteFill style={{background: '#000', alignItems: 'center', justifyContent: 'center', fontFamily: SANS, color: '#8e8e93', fontSize: 40}}>
              <StatusBar time="7:53" />
              No Photos
            </AbsoluteFill>
          )}
          {showCanvas && (
            <div style={{position: 'absolute', left: rect.x, top: rect.y, width: rect.w, height: rect.h, overflow: 'hidden', borderRadius: msgPhoto ? 30 : 0}}>
              <div style={{position: 'absolute', left: 0, top: -(height * s - rect.h) / 2, width, height, transform: `scale(${s})`, transformOrigin: '0 0'}}>
                <ThreeCanvas width={width} height={height} shadows dpr={1} gl={{antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'}} camera={{fov: 40, near: 0.03, far: 120}}>
                  <CameraRig cam={cam} />
                  <PhotoScene t={t} shot={shot.id} set={shot.set} photo={shot.photo} />
                  <Post time={t} fade={phone ? 1 : fade} vignette={shot.photo ? 0.75 : close ? 1.25 : 1.12} bloomStrength={shot.id === 'floorphone' ? 0.2 : 0.5} bloomRadius={0.6} bloomThreshold={0.88} exposure={shot.photo ? 1.3 : shot.id === 'floorphone' ? 0.95 : shot.set === 'house' ? 1.35 : 1.5} tint={shot.set === 'house' && !shot.photo ? [0.96, 0.94, 1.06] : [0.9, 0.96, 1.12]} tintAmount={shot.photo ? 0.12 : 0.3} />
                </ThreeCanvas>
              </div>
            </div>
          )}
          {fontsReady && viewer && !deletedAll && <ViewerChrome time={viewerTime} label={label} trash={shot.id === 'delete' ? easeOut(clamp((t - cue.deleted + 0.6) / 0.2)) : 0} />}
          {fontsReady && shot.id === 'p1' && (
            <Count t={t} from={cue.five - 0.55} until={timings.lines[2].start + 0.6} f={f} heads={[...FRIENDS.map((fr) => headOn(fr.x, 0)), {...womanHead('P1'), odd: true}].sort((a, b) => a.x - b.x)} />
          )}
          {fontsReady && shot.id === 'final' && <Count t={t} from={cue.four - 0.4} until={cue.woman - 0.3} f={f} heads={[...FRIENDS.filter((fr) => fr.name !== 'Sarah').map((fr) => headOn(fr.x, 0)), {...womanHead('P5'), odd: true}].sort((a, b) => a.x - b.x)} />}
          {fontsReady && shot.id === 'delete' && <DeleteSheet t={t} />}
          {fontsReady && shot.id === 'info' && <InfoPanel t={t} />}
        </AbsoluteFill>
      </AbsoluteFill>
      {!black && shot.id === 'house' && <Flash t={t} />}
      {fontsReady && black && (
        <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', padding: '0 90px', opacity: endA}}>
          <div style={{fontFamily: 'Oswald', fontWeight: 700, fontSize: 96, lineHeight: 1.18, color: '#efe9de', textAlign: 'center', letterSpacing: '0.04em'}}>
            ALWAYS COUNT THE <span style={{color: '#d0241a'}}>PEOPLE</span> IN YOUR PHOTOS.
          </div>
        </AbsoluteFill>
      )}
      {fontsReady && !black && (
        <Captions
          words={timings.words}
          emphasis={['five', 'behind', 'nobody', 'wrong', 'hidden', 'sarah', 'deleted', 'unknown', 'closer', 'smiling', 'bedroom', 'empty', 'above', 'screaming', 'time', '3:16', '3:12', 'gone', 'white', 'place']}
          accent={['five', 'behind', 'hidden', 'closer', 'smiling', 'empty', 'above', '3:16', '3:12', 'gone', 'place']}
          accentColor="#e0302a"
          y={0.72}
          yAt={(tt) => (isPhone(shotAt(tt).id) ? 0.875 : 0.72)}
        />
      )}
      <Audio src={staticFile('photo/soundtrack.wav')} />
    </AbsoluteFill>
  );
};
