import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Captions} from '../../components/Captions';
import {loadFonts} from '../../lib/fonts';
import {clamp, easeInOut, easeOut, hash, lerp} from '../../lib/timeline';
import {CameraRig} from '../../three/Common';
import {Post} from '../../three/Post';
import {Scene} from './Scene';
import {ShotId, cameraAt, cue, isPhone, isPortrait, shotAt, shotOf, timings} from './cues';

export const FPS = 60;
export const DURATION_FRAMES = Math.ceil(cue.end * FPS);

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = '"Segoe UI", Arial, sans-serif';
const NAME = 'Daniel Hart';
const line = (i: number) => timings.lines[i];

// ============================================================== the article page (screen coordinates, 1080 wide)
const PHOTO = {x: 40, y: 700, w: 1000, h: 750};
const PAGE_H = 2700;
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
  // never show past the top or bottom of the page
  const half = 960 / f.k;
  return {...f, cy: clamp(f.cy, half, Math.max(half, PAGE_H - half))};
};
/** Page point -> screen point under a focus. */
const toScreen = (f: Focus, x: number, y: number) => ({x: 540 + (x - f.cx) * f.k, y: 960 + (y - f.cy) * f.k});

const Mark: React.FC<{on: number; color?: string; children: React.ReactNode}> = ({on, color = 'rgba(255,214,64,0.75)', children}) => (
  <span style={{background: `linear-gradient(90deg, ${color} ${on * 100}%, transparent ${on * 100}%)`, borderRadius: 4, padding: '0 4px', margin: '0 -4px'}}>{children}</span>
);

const StatusBar: React.FC<{time: string; dark?: boolean}> = ({time, dark}) => (
  <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 70, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 54px', fontFamily: 'Inter', fontWeight: 700, fontSize: 30, color: dark ? '#111' : '#fff'}}>
    <span>{time}</span>
    <span style={{display: 'flex', gap: 12, alignItems: 'center'}}>
      <span style={{display: 'flex', gap: 4, alignItems: 'flex-end'}}>
        {[10, 15, 20, 25].map((h) => (
          <span key={h} style={{width: 6, height: h, background: dark ? '#111' : '#fff', borderRadius: 2}} />
        ))}
      </span>
      <span style={{width: 50, height: 24, border: `3px solid ${dark ? '#111' : '#fff'}`, borderRadius: 7, padding: 2, boxSizing: 'border-box'}}>
        <span style={{display: 'block', width: '38%', height: '100%', background: dark ? '#111' : '#fff', borderRadius: 3}} />
      </span>
    </span>
  </div>
);

/** The article. v1: his death, dated tomorrow. v2: updated, with the photograph taken from behind him. */
const Article: React.FC<{t: number; v: 1 | 2}> = ({t, v}) => {
  const markName = v === 1 ? easeOut(clamp((t - cue.name - 0.2) / 0.5)) : 1;
  const markFinal = v === 1 ? easeOut(clamp((t - line(16).start) / 0.6)) : 0;
  const markApt = v === 1 ? easeOut(clamp((t - shotOf('read').start - 0.6) / 0.6)) : 0;
  const p = (top: number, children: React.ReactNode, extra: React.CSSProperties = {}) => (
    <div style={{position: 'absolute', left: 50, right: 50, top, fontFamily: SERIF, fontSize: 38, lineHeight: '56px', color: '#1b1b1b', ...extra}}>{children}</div>
  );
  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: PAGE_H, background: '#f6f4ef'}}>
      <StatusBar time={v === 1 ? '2:47' : '2:51'} dark />
      {/* the app bar: menu, masthead, share */}
      <div style={{position: 'absolute', top: 70, left: 0, right: 0, height: 120, borderBottom: '2px solid #1b1b1b', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <div style={{position: 'absolute', left: 50, top: 42, display: 'flex', flexDirection: 'column', gap: 8}}>
          {[0, 1, 2].map((i) => (
            <span key={i} style={{width: 40, height: 4, background: '#1b1b1b', display: 'block'}} />
          ))}
        </div>
        <span style={{fontFamily: SERIF, fontWeight: 700, fontSize: 52, letterSpacing: 1, color: '#111'}}>The Metro Ledger</span>
        <span style={{position: 'absolute', right: 50, top: 36, width: 44, height: 44, borderRadius: 22, border: '3px solid #1b1b1b'}} />
      </div>
      {v === 1 ? (
        <div style={{position: 'absolute', top: 228, left: 50, fontFamily: 'Inter', fontWeight: 800, fontSize: 26, letterSpacing: 3, color: '#b3221a'}}>LOCAL NEWS</div>
      ) : (
        <div style={{position: 'absolute', top: 222, left: 50, fontFamily: 'Inter', fontWeight: 800, fontSize: 24, letterSpacing: 3, color: '#fff', background: '#c8241c', padding: '6px 14px', borderRadius: 6}}>UPDATED</div>
      )}
      <div style={{position: 'absolute', top: 280, left: 50, right: 50, fontFamily: SERIF, fontWeight: 700, fontSize: v === 1 ? 80 : 72, lineHeight: v === 1 ? '90px' : '82px', color: '#0e0e0e'}}>
        {v === 1 ? 'Local Man Found Dead in His Own Bedroom' : 'Body Identified After Neighbor Reports Screaming'}
      </div>
      <div style={{position: 'absolute', top: 580, left: 50, right: 50, fontFamily: SANS, fontSize: 28, lineHeight: '40px', color: '#555'}}>
        <div style={{fontWeight: 700, color: '#222'}}>By Staff Reporter</div>
        <div>{v === 1 ? 'Sunday, December 7, 2026 · 7:12 AM' : 'Updated Sunday, December 7, 2026 · 9:40 AM'}</div>
      </div>
      {/* the photo slot: the 3D canvas is laid over it */}
      <div style={{position: 'absolute', left: PHOTO.x, top: PHOTO.y, width: PHOTO.w, height: PHOTO.h, background: '#222'}} />
      <div style={{position: 'absolute', top: PHOTO.y + PHOTO.h + 16, left: 50, right: 50, fontFamily: SANS, fontStyle: 'italic', fontSize: 26, color: '#666'}}>
        {v === 1 ? `${NAME}, 27. Photo shared by family.` : 'This image was sent to our newsroom at 2:51 AM.'}
      </div>
      {v === 1 ? (
        <>
          {p(1550, <><b><Mark on={markName}>{NAME}</Mark></b>, 27, was found dead early Sunday morning in the bedroom of his fourth-floor apartment on Alder Street.</>)}
          {p(1790, <Mark on={markApt}>Neighbors described a small studio: a bed against the far wall, a kitchenette, a desk by the window.</Mark>)}
          {p(2030, 'He was wearing a grey hoodie and dark jeans.')}
          {p(2150, 'A glass of water stood on the nightstand beside his bed.')}
          {p(2330, 'The front door was locked from the inside, the chain still on.')}
          {p(2470, <b><Mark on={markFinal} color="rgba(220,40,30,0.32)">Police found no signs of forced entry.</Mark></b>)}
          <div style={{position: 'absolute', top: 2560, left: 50, width: 18, height: 18, background: '#1b1b1b'}} />
        </>
      ) : (
        <>
          {p(1550, <>Police have identified the man found in a fourth-floor apartment on Alder Street as <b>{NAME}</b>, 27.</>)}
          {p(1790, 'A neighbor called 911 shortly before 3 AM after hearing screaming through the wall.')}
          {p(1970, 'Officers found the door locked, the chain still on.')}
        </>
      )}
    </div>
  );
};

// ============================================================== screens
const LockScreen: React.FC<{t: number}> = ({t}) => {
  const inP = easeOut(clamp((t - cue.notif) / 0.45));
  const dated = easeOut(clamp((t - cue.dated + 0.15) / 0.5));
  return (
    <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 30%, #26324e 0%, #0d111c 60%, #05060a 100%)'}}>
      <StatusBar time="2:47" />
      <div style={{position: 'absolute', top: 190, width: '100%', textAlign: 'center', fontFamily: 'Inter', fontWeight: 700, fontSize: 36, color: 'rgba(255,255,255,0.85)'}}>
        <Mark on={dated} color="rgba(255,255,255,0.18)">Saturday, December 6</Mark>
      </div>
      <div style={{position: 'absolute', top: 230, width: '100%', textAlign: 'center', fontFamily: 'Inter', fontWeight: 800, fontSize: 230, color: 'rgba(255,255,255,0.92)', letterSpacing: -6}}>2:47</div>
      {/* the notification */}
      <div style={{position: 'absolute', left: 40, right: 40, top: 560, opacity: inP, transform: `translateY(${(1 - inP) * -60}px) scale(${0.96 + 0.04 * inP})`, background: 'rgba(235,238,245,0.9)', borderRadius: 40, padding: '30px 34px', boxSizing: 'border-box'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 18, fontFamily: SANS, fontSize: 28, color: '#555'}}>
          <span style={{width: 56, height: 56, borderRadius: 14, background: '#b3221a', color: '#fff', fontFamily: SERIF, fontWeight: 700, fontSize: 30, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>ML</span>
          <span style={{fontFamily: 'Inter', fontWeight: 700, letterSpacing: 1}}>METRO LEDGER</span>
          <span style={{marginLeft: 'auto'}}>now</span>
        </div>
        <div style={{marginTop: 20, fontFamily: SANS, fontWeight: 700, fontSize: 40, lineHeight: '52px', color: '#111'}}>{NAME}, 27, found dead in his apartment</div>
        <div style={{marginTop: 8, fontFamily: SANS, fontSize: 34, lineHeight: '46px', color: '#333'}}>The man was discovered early Sunday in the bedroom of his home on Alder Street...</div>
        <div style={{marginTop: 18, fontFamily: SANS, fontSize: 30, color: '#555'}}>
          Published <Mark on={dated} color="rgba(220,40,30,0.35)"><b style={{color: '#b3221a'}}>Sunday, December 7</b></Mark>
        </div>
      </div>
      <div style={{position: 'absolute', bottom: 46, left: '50%', marginLeft: -140, width: 280, height: 10, borderRadius: 5, background: 'rgba(255,255,255,0.8)'}} />
    </div>
  );
};

const CallScreen: React.FC<{t: number}> = ({t}) => {
  const connected = t >= cue.answer;
  const secs = Math.max(0, Math.floor(t - cue.answer));
  const talking = [22, 25].some((i) => t >= line(i).start && t < line(i).end);
  return (
    <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(#2b3a4e, #10151e 70%, #07090d)'}}>
      <StatusBar time="2:49" />
      <div style={{position: 'absolute', top: 230, width: '100%', textAlign: 'center'}}>
        <div style={{width: 220, height: 220, borderRadius: 110, margin: '0 auto', background: 'linear-gradient(#9aa6b6, #6a7686)', color: '#fff', fontFamily: 'Inter', fontWeight: 700, fontSize: 110, lineHeight: '220px'}}>J</div>
        <div style={{marginTop: 40, fontFamily: SANS, fontSize: 76, color: '#fff'}}>Josh</div>
        <div style={{marginTop: 10, fontFamily: SANS, fontSize: 36, color: 'rgba(255,255,255,0.65)'}}>{connected ? `00:${String(secs).padStart(2, '0')}` : 'calling mobile...'}</div>
      </div>
      {/* his voice on the line */}
      <div style={{position: 'absolute', top: 820, width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, height: 120}}>
        {Array.from({length: 23}, (_, i) => {
          const a = talking ? 0.2 + 0.8 * hash(i * 7.3 + Math.floor(t * 15) * 1.7) * Math.sin(((i + 1) / 24) * Math.PI) : 0.06;
          return <span key={i} style={{width: 12, height: 8 + a * 110, borderRadius: 6, background: 'rgba(255,255,255,0.75)'}} />;
        })}
      </div>
      <div style={{position: 'absolute', top: 1140, left: 110, right: 110, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', rowGap: 70, justifyItems: 'center'}}>
        {['mute', 'keypad', 'speaker', 'add call', 'video', 'contacts'].map((l) => (
          <div key={l} style={{textAlign: 'center', fontFamily: SANS, fontSize: 28, color: '#fff'}}>
            <div style={{width: 160, height: 160, borderRadius: 80, background: l === 'speaker' ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.16)', marginBottom: 14}} />
            {l}
          </div>
        ))}
      </div>
      <div style={{position: 'absolute', top: 1660, left: '50%', marginLeft: -85, width: 170, height: 170, borderRadius: 85, background: '#e8402f'}} />
    </div>
  );
};

/** The breaking-news notification dropping over the page. */
const Breaking: React.FC<{t: number}> = ({t}) => {
  const p = easeOut(clamp((t - cue.breaking) / 0.4));
  return (
    <div style={{position: 'absolute', left: 30, right: 30, top: 90, opacity: p, transform: `translateY(${(1 - p) * -260}px)`, background: 'rgba(28,28,30,0.96)', borderRadius: 40, padding: '30px 34px', boxSizing: 'border-box', boxShadow: '0 20px 60px rgba(0,0,0,0.45)'}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 18, fontFamily: SANS, fontSize: 28, color: '#aaa'}}>
        <span style={{width: 56, height: 56, borderRadius: 14, background: '#b3221a', color: '#fff', fontFamily: SERIF, fontWeight: 700, fontSize: 30, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>ML</span>
        <span style={{fontFamily: 'Inter', fontWeight: 700, letterSpacing: 1, color: '#ddd'}}>METRO LEDGER</span>
        <span style={{marginLeft: 'auto'}}>now</span>
      </div>
      <div style={{marginTop: 22, display: 'inline-block', fontFamily: 'Inter', fontWeight: 800, fontSize: 34, letterSpacing: 3, color: '#fff', background: '#d0241a', padding: '6px 14px', borderRadius: 6}}>BREAKING NEWS</div>
      <div style={{marginTop: 16, fontFamily: SANS, fontWeight: 700, fontSize: 50, lineHeight: '62px', color: '#fff'}}>Suspect still inside the apartment.</div>
      <div style={{marginTop: 8, fontFamily: SANS, fontSize: 32, color: '#bbb'}}>Residents of Alder Street are told to stay in their homes.</div>
    </div>
  );
};

/** Where the page is looked at, shot by shot. */
const pageFocus = (t: number, shot: ShotId): Focus => {
  const head: Focus = {cx: 540, cy: 420, k: 1.06};
  const photo: Focus = {cx: 540, cy: PHOTO.y + PHOTO.h / 2, k: 1.06};
  switch (shot) {
    case 'article':
      return focusFrom(t, [
        [0, TOP],
        [cue.name, {cx: 540, cy: 1600, k: 1.08}],
        [cue.photo, photo],
        [cue.headline, head],
        [line(9).start + 0.2, {...head, k: 1.09}],
      ]);
    case 'read':
      return focusFrom(t, [[0, {cx: 540, cy: 1600, k: 1.1}], [shotOf('read').start + 0.2, {cx: 540, cy: 1850, k: 1.12}]], 1.2);
    case 'final':
      return focusFrom(t, [[0, {cx: 540, cy: 2200, k: 1.08}], [line(16).start - 0.2, {cx: 540, cy: 2500, k: 1.1}]], 0.9);
    case 'updated':
      return focusFrom(t, [
        [0, TOP],
        [cue.headline2, head],
        [cue.photo2, photo],
        [cue.me, {...photo, k: 1.2}],
        [cue.behind, {cx: 540, cy: PHOTO.y + PHOTO.h / 2, k: 2.62}],
      ], 0.8);
    case 'breaking':
      return focusFrom(t, [[0, TOP], [line(36).start - 0.1, {cx: 540, cy: 300, k: 1.25}]], 0.8);
    default:
      return TOP;
  }
};

/** The subtle static over the opening (the owner's direction), changing every 2 frames, never every frame. */
const Static: React.FC<{frame: number; opacity: number}> = ({frame, opacity}) => {
  if (opacity <= 0) return null;
  const seed = Math.floor(frame / 2) % 97;
  return (
    <AbsoluteFill style={{opacity, mixBlendMode: 'screen', pointerEvents: 'none'}}>
      <svg width="1080" height="1920">
        <filter id={`st${seed}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={seed} />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="1080" height="1920" filter={`url(#st${seed})`} />
      </svg>
      {/* a thin rolling scan band */}
      <div style={{position: 'absolute', left: 0, right: 0, top: ((frame * 3) % 2200) - 140, height: 140, background: 'linear-gradient(transparent, rgba(255,255,255,0.08), transparent)'}} />
    </AbsoluteFill>
  );
};

export const NewsFilm: React.FC = () => {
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
  const withPhoto = ['article', 'read', 'final', 'updated', 'breaking'].includes(shot.id);
  const portrait = isPortrait(shot.id);

  // the phone, held: a slow push in the opening, a little hand sway always
  const sway = {x: Math.sin(t * 1.1) * 6 + Math.sin(t * 2.7) * 2, y: Math.sin(t * 0.9 + 1) * 5, r: Math.sin(t * 0.7) * 0.35};
  const slow = shot.id === 'lock' ? 0.78 + 0.05 * easeInOut(clamp((t - shot.start) / (shot.end - shot.start))) : 0.8;
  // smaller than the frame and raised, so the captions sit in the dark below it
  const phoneTf = phone ? `translate(${sway.x}px, ${sway.y - 150}px) rotate(${sway.r}deg) scale(${slow})` : 'none';
  // the page slides up when he opens the article; the updated page loads after a beat
  const f = pageFocus(t, shot.id);
  const slide = shot.id === 'article' ? 1 - easeOut(clamp((t - shot.start) / 0.4)) : 0;
  const loading = shot.id === 'updated' && t < shot.start + 0.55;
  const pageTf = `translate(${540 - f.cx * f.k}px, ${960 - f.cy * f.k + slide * 1920}px) scale(${f.k})`;
  // the 3D canvas: full frame, or inside the photo slot on the page
  let rect = {x: 0, y: 0, w: width, h: height};
  if (withPhoto && !loading) {
    const a = toScreen(f, PHOTO.x, PHOTO.y);
    rect = {x: a.x, y: a.y + slide * 1920, w: PHOTO.w * f.k, h: PHOTO.h * f.k};
  }
  const s = rect.w / width;
  const showCanvas = fontsReady && !black && (!phone || (withPhoto && !loading));

  const fade = easeInOut(clamp(t / 1.0));
  const close = ['ask', 'yes', 'whisper', 'frozen', 'glass'].includes(shot.id);
  const staticOp = 0.075 * (1 - clamp((t - 12.5) / 2.5));
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {phone && <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 50%, #0d1220 0%, #000 70%)'}} />}
      <AbsoluteFill style={{transform: phoneTf}}>
        {phone && <AbsoluteFill style={{borderRadius: 70, background: '#000', boxShadow: '0 0 0 14px #16171b, 0 0 0 16px #2a2b30, 0 0 160px rgba(120,150,220,0.25)'}} />}
        <AbsoluteFill style={{borderRadius: phone ? 70 : 0, overflow: 'hidden'}}>
          {fontsReady && phone && shot.id === 'lock' && <LockScreen t={t} />}
          {fontsReady && phone && ['article', 'read', 'final', 'updated', 'breaking'].includes(shot.id) && (
            <div style={{position: 'absolute', left: 0, top: 0, transform: pageTf, transformOrigin: '0 0'}}>
              <Article t={t} v={['updated', 'breaking'].includes(shot.id) ? 2 : 1} />
            </div>
          )}
          {fontsReady && phone && ['call', 'callq'].includes(shot.id) && <CallScreen t={t} />}
          {showCanvas && (
            <div style={{position: 'absolute', left: rect.x, top: rect.y, width: rect.w, height: rect.h, overflow: 'hidden'}}>
              <div style={{position: 'absolute', left: 0, top: -(height * s - rect.h) / 2, width, height, transform: `scale(${s})`, transformOrigin: '0 0'}}>
                <ThreeCanvas width={width} height={height} shadows dpr={1} gl={{antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'}} camera={{fov: 40, near: 0.02, far: 200}}>
                  <CameraRig cam={cam} />
                  <Scene t={t} shot={shot.id} />
                  <Post time={t} fade={phone ? 1 : fade} vignette={portrait ? 0.4 : withPhoto ? 0.9 : close ? 1.3 : 1.15} bloomStrength={portrait ? 0.15 : close ? 0.35 : 0.55} bloomRadius={0.6} bloomThreshold={0.9} exposure={portrait ? 1.1 : 1.5} tint={portrait ? [1, 1, 1] : [0.88, 0.96, 1.12]} tintAmount={portrait ? 0 : 0.35} />
                </ThreeCanvas>
              </div>
            </div>
          )}
          {fontsReady && loading && (
            <AbsoluteFill style={{background: '#f6f4ef'}}>
              <StatusBar time="2:51" dark />
              <div style={{position: 'absolute', top: 70, left: 0, height: 6, width: `${clamp((t - shot.start) / 0.5) * 100}%`, background: '#b3221a'}} />
              <div style={{position: 'absolute', top: 900, left: '50%', marginLeft: -40, width: 80, height: 80, borderRadius: 40, border: '8px solid #ddd', borderTopColor: '#b3221a', transform: `rotate(${t * 720}deg)`, boxSizing: 'border-box'}} />
            </AbsoluteFill>
          )}
          {fontsReady && shot.id === 'breaking' && <Breaking t={t} />}
        </AbsoluteFill>
      </AbsoluteFill>
      <Static frame={frame} opacity={staticOp} />
      {fontsReady && (
        <Captions
          words={timings.words}
          emphasis={['death', 'tomorrow', 'name', 'photograph', 'apartment', 'clothes', 'glass', 'forced', 'alone', 'breathing', 'nothing', 'updated', 'behind', 'supposed']}
          accent={['death', 'tomorrow', 'alone', 'breathing', 'nothing', 'behind', 'supposed']}
          accentColor="#e0302a"
          hidden={[9, 30, 36].map((i) => [line(i).start - 0.1, line(i).end + 0.3] as [number, number])}
          yAt={(tt) => (isPhone(shotAt(tt).id) ? 0.875 : 0.72)}
        />
      )}
      <Audio src={staticFile('news/soundtrack.wav')} />
    </AbsoluteFill>
  );
};
