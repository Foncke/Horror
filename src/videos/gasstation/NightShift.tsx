import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Captions} from '../../components/Captions';
import {loadFonts} from '../../lib/fonts';
import {clamp, easeInOut, easeOut, hash} from '../../lib/timeline';
import {CameraRig} from '../../three/Common';
import {Post} from '../../three/Post';
import {Station} from './Station';
import {CCTV, cameraAt, cue, shotAt, staticAt, timings} from './cues';

export const FPS = 60;
export const DURATION_FRAMES = Math.ceil(cue.end * FPS);

/** The security-camera look laid over a CCTV shot: scanlines, noise, the camera's label, REC and a timestamp. */
const CctvOverlay: React.FC<{t: number; frame: number; label: string; burst: number}> = ({t, frame, label, burst}) => {
  const seed = Math.floor(frame / 2); // the grain changes every 2 frames (never a single-frame flash)
  const secs = 14 * 60 + 22 + Math.floor(t);
  const stamp = `12-01-2026  03:${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill style={{background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0px, rgba(0,0,0,0.22) 2px, rgba(0,0,0,0) 2px, rgba(0,0,0,0) 5px)'}} />
      <svg width="100%" height="100%" style={{position: 'absolute', opacity: 0.16 + burst * 0.84}}>
        <filter id={`n${seed}`}>
          <feTurbulence type="fractalNoise" baseFrequency={burst > 0 ? 0.55 : 0.9} numOctaves={2} seed={seed} />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#n${seed})`} />
      </svg>
      {burst > 0 && (
        // rolling bands of static
        <AbsoluteFill style={{background: `repeating-linear-gradient(0deg, rgba(255,255,255,0.25) 0px, rgba(0,0,0,0.5) ${6 + (seed % 5) * 4}px, rgba(255,255,255,0.1) ${14 + (seed % 3) * 6}px)`, transform: `translateY(${(hash(seed) - 0.5) * 120}px)`, opacity: burst}} />
      )}
      <AbsoluteFill style={{boxShadow: 'inset 0 0 220px rgba(0,0,0,0.85)'}} />
      <div style={{position: 'absolute', left: 60, top: 70, fontFamily: 'monospace', fontWeight: 700, fontSize: 40, color: 'rgba(240,240,232,0.92)', textShadow: '0 0 6px rgba(0,0,0,0.9)'}}>{label}</div>
      <div style={{position: 'absolute', right: 64, top: 70, fontFamily: 'monospace', fontWeight: 700, fontSize: 40, color: 'rgba(240,240,232,0.92)', display: 'flex', alignItems: 'center', gap: 14}}>
        <div style={{width: 26, height: 26, borderRadius: 13, background: '#e02020', opacity: Math.floor(t * 1.2) % 2 ? 1 : 0.25}} />
        REC
      </div>
      <div style={{position: 'absolute', left: 60, bottom: 90, fontFamily: 'monospace', fontWeight: 700, fontSize: 38, color: 'rgba(240,240,232,0.92)', textShadow: '0 0 6px rgba(0,0,0,0.9)'}}>{stamp}</div>
    </AbsoluteFill>
  );
};

export const NightShift: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const t = frame / fps;
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    loadFonts().then(() => setFontsReady(true));
  }, []);
  const shot = shotAt(t);
  const cam = cameraAt(t);
  const black = t >= cue.cut;
  const cctv = CCTV[shot.id];
  const burst = shot.id === 'gone' ? staticAt(t) : 0;
  const close = ['whisper', 'please', 'other', 'mouth', 'call', 'died', 'getout', 'reveal', 'save'].includes(shot.id);
  const q = easeOut(clamp((t - cue.question) / 0.7));
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {fontsReady && !black && (
        <AbsoluteFill style={{filter: cctv ? 'grayscale(1) contrast(1.2) brightness(1.0) blur(0.6px)' : undefined}}>
          <ThreeCanvas width={width} height={height} shadows dpr={1} gl={{antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'}} camera={{fov: 40, near: 0.02, far: 150}}>
            <CameraRig cam={cam} />
            <Station t={t} shot={shot.id} />
            <Post time={t} fade={easeInOut(clamp(t / 0.5))} vignette={close ? 1.2 : 1.08} bloomStrength={0.55} bloomRadius={0.6} bloomThreshold={0.88} exposure={1.05} tint={[0.94, 1.0, 1.06]} tintAmount={0.3} />
          </ThreeCanvas>
          {cctv && <CctvOverlay t={t} frame={frame} label={cctv.label} burst={burst} />}
        </AbsoluteFill>
      )}
      {!black && (
        <Captions
          words={timings.words}
          emphasis={['barefoot', 'other', 'gone', 'black', 'died', 'disappears', 'knocks', 'behind', 'wide', 'old', 'afraid', 'save']}
          accent={['3', 'barefoot', 'gone', 'never', 'black', 'died', 'disappears', 'knocks', 'out', 'behind', 'wide', 'old', 'blood', 'afraid', 'save']}
          accentColor="#e0302a"
          y={0.7}
          yAt={(s) => (CCTV[shotAt(s).id] ? 0.76 : 0.7)}
        />
      )}
      {black && q > 0 && (
        <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', opacity: q}}>
          <div style={{fontFamily: 'Inter', fontWeight: 800, fontSize: 84, lineHeight: 1.12, color: '#f2f0ea', textAlign: 'center', padding: '0 90px', transform: `translateY(${(1 - q) * 14}px)`}}>
            Would you survive
            <br />
            this <span style={{color: '#e0302a'}}>night shift?</span>
          </div>
        </AbsoluteFill>
      )}
      <Audio src={staticFile('gasstation/soundtrack.wav')} />
    </AbsoluteFill>
  );
};
