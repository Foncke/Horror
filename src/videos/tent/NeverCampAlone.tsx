import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Captions} from '../../components/Captions';
import {loadFonts} from '../../lib/fonts';
import {clamp, easeInOut, easeOut} from '../../lib/timeline';
import {CameraRig} from '../../three/Common';
import {Post} from '../../three/Post';
import {Camp} from './Camp';
import {PHONE_REC, cameraAt, cue, moodOf, shotAt, timings} from './cues';

export const FPS = 60;
export const DURATION_FRAMES = Math.ceil(cue.end * FPS);

/** Jack's phone camera: a thin frame, REC with a running timer, battery, a focus box. */
const RecOverlay: React.FC<{t: number}> = ({t}) => {
  const secs = Math.max(0, Math.floor(t - cue.rec));
  const stamp = `00:00:${String(secs).padStart(2, '0')}`;
  const corner = (s: React.CSSProperties) => <div style={{position: 'absolute', width: 70, height: 70, borderColor: 'rgba(255,255,255,0.8)', borderStyle: 'solid', borderWidth: 0, ...s}} />;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill style={{boxShadow: 'inset 0 0 160px rgba(0,0,0,0.45)'}} />
      {corner({left: 60, top: 160, borderLeftWidth: 5, borderTopWidth: 5})}
      {corner({right: 60, top: 160, borderRightWidth: 5, borderTopWidth: 5})}
      {corner({left: 60, bottom: 160, borderLeftWidth: 5, borderBottomWidth: 5})}
      {corner({right: 60, bottom: 160, borderRightWidth: 5, borderBottomWidth: 5})}
      <div style={{position: 'absolute', left: 0, right: 0, top: 90, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 16, fontFamily: 'Inter', fontWeight: 700, fontSize: 44, color: '#fff', textShadow: '0 0 8px rgba(0,0,0,0.9)'}}>
        <div style={{width: 24, height: 24, borderRadius: 12, background: '#e02020', opacity: 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(t * Math.PI * 1.6))}} />
        {stamp}
      </div>
      <div style={{position: 'absolute', right: 90, top: 98, width: 60, height: 28, border: '3px solid rgba(255,255,255,0.85)', borderRadius: 5}}>
        <div style={{position: 'absolute', left: 3, top: 3, bottom: 3, width: 12, background: '#e02020', borderRadius: 2}} />
      </div>
      <div style={{position: 'absolute', left: 90, top: 100, fontFamily: 'Inter', fontWeight: 700, fontSize: 30, color: 'rgba(255,255,255,0.85)'}}>NIGHT</div>
    </AbsoluteFill>
  );
};

/** A small card ("3:00 AM", "THE NEXT MORNING") that fades in, holds, and fades out. */
const Card: React.FC<{t: number; at: number; hold: number; children: React.ReactNode}> = ({t, at, hold, children}) => {
  const a = t - at;
  if (a < 0 || a > hold + 0.6) return null;
  const o = easeOut(clamp(a / 0.5)) * (1 - easeInOut(clamp((a - hold) / 0.6)));
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'flex-start', paddingTop: 300, opacity: o}}>
      <div style={{fontFamily: 'Inter', fontWeight: 800, fontSize: 74, letterSpacing: 6, color: '#f2f0ea', textShadow: '0 0 22px rgba(0,0,0,0.95)', transform: `translateY(${(1 - o) * 10}px)`}}>{children}</div>
    </AbsoluteFill>
  );
};

export const NeverCampAlone: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const t = frame / fps;
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    loadFonts().then(() => setFontsReady(true));
  }, []);
  const shot = shotAt(t);
  const mood = moodOf(shot.id);
  const cam = cameraAt(t);
  const dark = shot.id === 'dark' || t >= cue.cut;
  const rec = !!PHONE_REC[shot.id];
  const close = !['woods', 'setup', 'watch', 'night', 'letme', 'morning'].includes(shot.id);
  const q = easeOut(clamp((t - cue.text) / 0.8));
  // fade in from black at the start, and back up out of the black at the morning
  const fade = Math.min(easeInOut(clamp(t / 0.8)), shot.id === 'morning' ? easeInOut(clamp((t - cue.morning) / 0.9)) : 1);
  // inside the tent at night: bright enough to read on a phone, still dark
  const exposure = mood === 'dusk' ? 1.05 : mood === 'morning' ? 1.0 : ['night', 'letme'].includes(shot.id) ? 1.45 : 1.75;
  const tint: [number, number, number] = mood === 'dusk' ? [1.06, 0.98, 0.9] : mood === 'morning' ? [0.94, 0.99, 1.04] : [0.86, 0.96, 1.12];
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {fontsReady && !dark && (
        <AbsoluteFill style={{filter: rec ? 'brightness(1.3) contrast(1.04) saturate(0.85)' : undefined}}>
          <ThreeCanvas width={width} height={height} shadows dpr={1} gl={{antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'}} camera={{fov: 40, near: 0.02, far: 160}}>
            <CameraRig cam={cam} />
            <Camp t={t} shot={shot.id} mood={mood} />
            <Post time={t} fade={fade} vignette={close ? 1.22 : 1.1} bloomStrength={0.5} bloomRadius={0.6} bloomThreshold={0.85} exposure={exposure} tint={tint} tintAmount={0.35} />
          </ThreeCanvas>
          {rec && <RecOverlay t={t} />}
        </AbsoluteFill>
      )}
      {!dark && (
        <>
          <Card t={t} at={cue.night + 0.3} hold={2.2}>
            3:00 AM
          </Card>
          <Card t={t} at={cue.morning + 0.2} hold={2.4}>
            THE NEXT MORNING
          </Card>
        </>
      )}
      {t < cue.cut && (
        <Captions
          words={timings.words}
          emphasis={['outside', 'knocks', 'awake', 'name', 'smiling', 'black', 'supposed', 'phone', 'screaming', 'something', 'two']}
          accent={['outside', "don't", 'only', 'knocks', 'awake', 'name', 'grabbed', 'black', 'supposed', 'screaming', 'something', 'two']}
          accentColor="#e0302a"
          y={0.7}
        />
      )}
      {t >= cue.cut && q > 0 && (
        <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', opacity: q}}>
          <div style={{fontFamily: 'Inter', fontWeight: 800, fontSize: 96, lineHeight: 1.1, letterSpacing: 4, color: '#f2f0ea', textAlign: 'center', transform: `translateY(${(1 - q) * 14}px)`}}>
            NEVER CAMP
            <br />
            <span style={{color: '#e0302a'}}>ALONE.</span>
          </div>
        </AbsoluteFill>
      )}
      <Audio src={staticFile('tent/soundtrack.wav')} />
    </AbsoluteFill>
  );
};
