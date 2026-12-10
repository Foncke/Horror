import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Captions} from '../../components/Captions';
import {loadFonts} from '../../lib/fonts';
import {clamp, easeInOut, easeOut, hash} from '../../lib/timeline';
import {CameraRig} from '../../three/Common';
import {Post} from '../../three/Post';
import {NeverLeftScene} from './Scene';
import {L, LE, MIRROR_LINES, Mood, ShotId, cameraAt, cue, shotAt, shotOf, timings} from './cues';

export const FPS = 60;
export const DURATION_FRAMES = Math.ceil(cue.end * FPS);

const SANS = '"Segoe UI", Arial, sans-serif';

/** Short tears in the footage (start s, frames): 3-6 frames each, never a single-frame blip. */
const GLITCHES: [number, number][] = [
  [cue.doorOpen + 1.1, 4],
  [cue.look + 0.9, 3],
  [cue.approach + 1.0, 4],
  [cue.approach + 2.0, 3],
  [cue.freeze, 6],
  [L(28) + 0.15, 4],
  [L(28) + 1.2, 5],
  [LE(28) + 0.1, 4],
];
const glitchAt = (frame: number) => GLITCHES.find(([s, n]) => frame >= Math.round(s * FPS) && frame < Math.round(s * FPS) + n);

// ============================================================== the old phone's recording (night mode)
const FootageOverlay: React.FC<{t: number; frame: number; frozen: boolean; g: boolean}> = ({t, frame, frozen, g}) => {
  const seed = Math.floor(frame / 2);
  const tt = frozen ? cue.freeze : t;
  const secs = 2 * 3600 + 17 * 60 + 2 + Math.floor(tt - shotOf('footage').start);
  const hh = String(Math.floor(secs / 3600)).padStart(2, '0');
  const mm = String(Math.floor((secs % 3600) / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  const ui: React.CSSProperties = {position: 'absolute', fontFamily: 'monospace', fontWeight: 700, fontSize: 40, color: 'rgba(236,244,236,0.92)', textShadow: '0 0 8px rgba(0,0,0,0.9)'};
  const corner = (s: React.CSSProperties) => <div style={{position: 'absolute', width: 70, height: 70, borderColor: 'rgba(236,244,236,0.75)', borderStyle: 'solid', borderWidth: 0, ...s}} />;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill style={{background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.2) 0px, rgba(0,0,0,0.2) 2px, rgba(0,0,0,0) 2px, rgba(0,0,0,0) 5px)'}} />
      <svg width="100%" height="100%" style={{position: 'absolute', opacity: frozen ? 0.2 : 0.26}}>
        <filter id={`fn${frozen ? 0 : seed}`}>
          <feTurbulence type="fractalNoise" baseFrequency={0.85} numOctaves={2} seed={frozen ? 7 : seed % 97} />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#fn${frozen ? 0 : seed})`} />
      </svg>
      <AbsoluteFill style={{boxShadow: 'inset 0 0 260px rgba(0,0,0,0.9)'}} />
      {corner({left: 50, top: 150, borderLeftWidth: 5, borderTopWidth: 5})}
      {corner({right: 50, top: 150, borderRightWidth: 5, borderTopWidth: 5})}
      {corner({left: 50, bottom: 150, borderLeftWidth: 5, borderBottomWidth: 5})}
      {corner({right: 50, bottom: 150, borderRightWidth: 5, borderBottomWidth: 5})}
      <div style={{...ui, left: 64, top: 70, display: 'flex', alignItems: 'center', gap: 16}}>
        <div style={{width: 28, height: 28, borderRadius: 14, background: '#e02020', opacity: frozen ? 1 : Math.floor(t * 1.2) % 2 ? 1 : 0.3}} />
        REC {hh}:{mm}:{ss} AM
      </div>
      <div style={{...ui, right: 64, top: 70, display: 'flex', alignItems: 'center', gap: 12}}>
        12%
        <span style={{width: 56, height: 26, border: '4px solid rgba(236,244,236,0.92)', borderRadius: 6, padding: 3, boxSizing: 'border-box'}}>
          <span style={{display: 'block', width: '14%', height: '100%', background: '#e04030'}} />
        </span>
      </div>
      <div style={{...ui, left: 64, bottom: 72, fontSize: 34}}>NIGHT MODE</div>
      <div style={{...ui, right: 64, bottom: 72, fontSize: 34}}>1.0×</div>
      {g && (
        // a tear: bands of the picture slip sideways, a bright and a black bar
        <AbsoluteFill>
          {Array.from({length: 5}, (_, i) => {
            const y = hash(seed * 3.1 + i) * 1800;
            const hgt = 12 + hash(seed * 1.7 + i) * 70;
            return <div key={i} style={{position: 'absolute', left: 0, right: 0, top: y, height: hgt, background: i % 2 ? 'rgba(220,255,220,0.32)' : 'rgba(0,0,0,0.7)', transform: `translateX(${(hash(seed + i * 9) - 0.5) * 120}px)`}} />;
          })}
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

// ============================================================== the phone: calling the landlord
const CallScreen: React.FC<{t: number}> = ({t}) => {
  const st = shotOf('callscreen');
  const connected = t > st.start + 1.1;
  const secs = Math.max(0, Math.floor(t - st.start - 1.1));
  return (
    <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(#3a3a40, #141418 70%, #08080a)'}}>
      <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 70, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 54px', fontFamily: 'Inter', fontWeight: 700, fontSize: 30, color: '#fff'}}>
        <span>7:52</span>
        <span>▮▮▮ 61%</span>
      </div>
      <div style={{position: 'absolute', top: 230, width: '100%', textAlign: 'center'}}>
        <div style={{width: 220, height: 220, borderRadius: 110, margin: '0 auto', background: 'linear-gradient(#a6a094, #6e685c)', color: '#fff', fontFamily: 'Inter', fontWeight: 700, fontSize: 110, lineHeight: '220px'}}>L</div>
        <div style={{marginTop: 40, fontFamily: SANS, fontSize: 76, color: '#fff'}}>Landlord</div>
        <div style={{marginTop: 10, fontFamily: SANS, fontSize: 36, color: 'rgba(255,255,255,0.65)'}}>{connected ? `00:${String(secs).padStart(2, '0')}` : 'calling…'}</div>
      </div>
      <div style={{position: 'absolute', top: 1140, left: 110, right: 110, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', rowGap: 70, justifyItems: 'center'}}>
        {['mute', 'keypad', 'speaker', 'add call', 'video', 'contacts'].map((l) => (
          <div key={l} style={{textAlign: 'center', fontFamily: SANS, fontSize: 28, color: '#fff'}}>
            <div style={{width: 160, height: 160, borderRadius: 80, background: l === 'speaker' && connected ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.16)', marginBottom: 14}} />
            {l}
          </div>
        ))}
      </div>
      <div style={{position: 'absolute', top: 1660, left: '50%', marginLeft: -85, width: 170, height: 170, borderRadius: 85, background: '#e8402f'}} />
    </div>
  );
};

const EXPOSURE: Record<Mood, number> = {night: 1.75, morning: 1.3, police: 1.8, evening: 1.45, footage: 2.4, none: 1.45};

// ============================================================== the film
export const NeverLeftFilm: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const t = frame / fps;
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    loadFonts().then(() => setFontsReady(true));
  }, []);
  const shot = shotAt(t);
  const footage = shot.id === 'footage';
  const frozen = footage && t >= cue.freeze;
  // the picture freezes on his face; the voice goes on
  const st = frozen ? cue.freeze : t;
  const cam = cameraAt(st);
  const phone = shot.id === 'callscreen';
  const black = shot.id === 'black';
  const g = footage && !!glitchAt(frame);
  const close = ['lock', 'unlocked', 'inside', 'intact', 'msg1', 'msg2', 'under', 'never', 'landlord1', 'landlord2', 'knock'].includes(shot.id);
  const fade = easeInOut(clamp(t / 1.0));
  const warm: [number, number, number] = [1.12, 0.98, 0.84];
  const cool: [number, number, number] = [0.88, 0.95, 1.12];
  const tint = shot.mood === 'evening' || shot.set === 'office' ? warm : cool;
  const tintAmount = shot.mood === 'footage' ? 0 : shot.mood === 'morning' ? 0.18 : 0.3;
  const exposure = shot.set === 'office' ? 1.3 : shot.set === 'motel' ? 1.6 : shot.id === 'neverfound' ? 1.4 : shot.id === 'unlocked' || shot.id === 'intact' ? 1.7 : EXPOSURE[shot.mood];
  const sway = {x: Math.sin(t * 1.1) * 6 + Math.sin(t * 2.7) * 2, y: Math.sin(t * 0.9 + 1) * 5, r: Math.sin(t * 0.7) * 0.35};
  const titleA = easeOut(clamp((t - 0.35) / 0.8)) * (1 - easeInOut(clamp((t - 4.0) / 0.8)));
  const jitter = g ? (hash(Math.floor(frame / 2) * 5.3) - 0.5) * 40 : 0;
  // the freeze itself: a slow digital creep in on his face
  const creep = frozen ? 1 + 0.08 * easeInOut(clamp((t - cue.freeze) / 4)) : 1;
  const hidden: [number, number][] = MIRROR_LINES.map((i) => [timings.lines[i].start - 0.1, timings.lines[i + 1].start - 0.08]);
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {fontsReady && !phone && !black && (
        <AbsoluteFill
          style={{
            filter: footage ? `grayscale(1) sepia(0.4) hue-rotate(58deg) saturate(1.5) contrast(${g ? 1.6 : 1.3}) brightness(${g ? 1.35 : 1.12}) blur(0.45px)` : undefined,
            transform: footage ? `translateX(${jitter}px) scale(${creep})` : undefined,
          }}
        >
          <ThreeCanvas width={width} height={height} shadows dpr={1} gl={{antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'}} camera={{fov: 40, near: 0.02, far: 120}}>
            <CameraRig cam={cam} />
            <NeverLeftScene t={st} shot={shot.id} set={shot.set} mood={shot.mood} />
            <Post time={t} fade={fade} vignette={close ? 1.3 : 1.15} bloomStrength={['msg1', 'msg2', 'under', 'never', 'doorway'].includes(shot.id) ? 0.3 : close ? 0.6 : 0.5} bloomRadius={0.6} bloomThreshold={0.85} exposure={exposure} tint={tint} tintAmount={tintAmount} />
          </ThreeCanvas>
        </AbsoluteFill>
      )}
      {fontsReady && footage && <FootageOverlay t={t} frame={frame} frozen={frozen} g={g} />}
      {fontsReady && phone && (
        <>
          <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, #14161c 0%, #000 70%)'}} />
          <AbsoluteFill style={{transform: `translate(${sway.x}px, ${sway.y - 150}px) rotate(${sway.r}deg) scale(0.8)`}}>
            <AbsoluteFill style={{borderRadius: 70, background: '#000', boxShadow: '0 0 0 14px #16171b, 0 0 0 16px #2a2b30, 0 0 160px rgba(150,150,170,0.2)'}} />
            <AbsoluteFill style={{borderRadius: 70, overflow: 'hidden'}}>
              <CallScreen t={t} />
            </AbsoluteFill>
          </AbsoluteFill>
        </>
      )}
      {fontsReady && titleA > 0 && (
        <AbsoluteFill style={{alignItems: 'center', paddingTop: 300, opacity: titleA}}>
          <div style={{fontFamily: 'Oswald', fontWeight: 700, fontSize: 92, lineHeight: 1.12, color: '#ece6da', textAlign: 'center', letterSpacing: '0.05em', textShadow: '0 0 40px rgba(0,0,0,0.9)'}}>
            THE PERSON
            <br />
            WHO <span style={{color: '#d0241a'}}>NEVER LEFT</span>
          </div>
        </AbsoluteFill>
      )}
      {fontsReady && !black && (
        <Captions
          words={timings.words}
          emphasis={['inside', 'alone', 'broken', 'door', 'wall', 'silent', 'never', 'found', 'recording', 'opened', 'man', 'camera', 'house', 'nothing', 'over', 'knocked']}
          accent={['inside', 'alone', 'never', 'house', 'nothing', 'knocked']}
          accentColor="#e0302a"
          y={0.72}
          hidden={hidden}
          yAt={(tt) => (shotAt(tt).id === 'callscreen' ? 0.875 : shotAt(tt).id === 'footage' ? 0.7 : 0.72)}
        />
      )}
      <Audio src={staticFile('neverleft/soundtrack.wav')} />
    </AbsoluteFill>
  );
};

export type {ShotId};
