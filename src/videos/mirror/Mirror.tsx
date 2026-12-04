import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Captions} from '../../components/Captions';
import {loadFonts} from '../../lib/fonts';
import {clamp, easeInOut} from '../../lib/timeline';
import {CameraRig} from '../../three/Common';
import {Post} from '../../three/Post';
import {Scene} from './Room';
import {cameraAt, cue, isMirror, shotAt, timings} from './cues';

export const FPS = 60;
export const DURATION_FRAMES = Math.ceil(cue.end * FPS);

/** The camera flash when he takes the picture: white, held 6 frames, then gone. */
const Flash: React.FC<{t: number}> = ({t}) => {
  const k = t - cue.shutter;
  if (k < 0 || k > 0.25) return null;
  const o = k < 0.1 ? 0.85 : 0.85 * (1 - (k - 0.1) / 0.15);
  return <AbsoluteFill style={{background: '#f4f6ff', opacity: o}} />;
};

/** His phone held up close: the photo he just took. The window is empty. */
const PhonePhoto: React.FC<{t: number; start: number}> = ({t, start}) => {
  const k = easeInOut(clamp((t - start) / 0.5));
  const lights = Array.from({length: 46}, (_, i) => [((i * 53) % 97) / 97, ((i * 37) % 89) / 89, i % 3]);
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', transform: `translateY(${(1 - k) * 60 - 250}px) scale(${0.84 + 0.04 * k})`, opacity: k}}>
      <div style={{width: 600, height: 1220, borderRadius: 70, background: '#0b0b0d', boxShadow: '0 0 0 10px #1c1c20, 0 30px 120px rgba(0,0,0,0.9)', padding: 26, boxSizing: 'border-box', position: 'relative'}}>
        <div style={{position: 'absolute', inset: 26, borderRadius: 48, overflow: 'hidden', background: '#050507'}}>
          <div style={{position: 'absolute', top: 40, left: 36, right: 36, fontFamily: 'Inter', fontWeight: 600, fontSize: 30, color: 'rgba(255,255,255,0.9)', display: 'flex', justifyContent: 'space-between'}}>
            <span>‹ Photos</span>
            <span style={{opacity: 0.7}}>Today 3:00 AM</span>
          </div>
          {/* the photo: the window, black glass, city lights, no one */}
          <div style={{position: 'absolute', top: 150, left: 0, right: 0, height: 760, background: '#16181e'}}>
            <div style={{position: 'absolute', left: 70, right: 70, top: 90, bottom: 120, border: '14px solid #3b3e46', background: 'linear-gradient(#0c1224, #2a2440)', overflow: 'hidden'}}>
              {lights.map(([x, y, c], i) => (
                <div key={i} style={{position: 'absolute', left: `${x * 100}%`, top: `${30 + y * 66}%`, width: 5, height: 7, background: c === 0 ? '#f5c98a' : c === 1 ? '#cfe0ff' : '#e8b070', opacity: 0.85}} />
              ))}
            </div>
            <div style={{position: 'absolute', left: 50, right: 50, bottom: 92, height: 18, background: '#4a4c52'}} />
          </div>
          <div style={{position: 'absolute', bottom: 60, left: 36, right: 36, display: 'flex', gap: 14}}>
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} style={{width: 88, height: 88, borderRadius: 10, background: i === 0 ? '#20232c' : 'rgba(255,255,255,0.12)', border: i === 0 ? '3px solid #fff' : undefined}} />
            ))}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const MirrorFilm: React.FC = () => {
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
  const close = !['tower', 'glass', 'twoshot', 'again', 'stillthere', 'hallway', 'doorway', 'told', 'reflection'].includes(shot.id);
  const fade = easeInOut(clamp(t / 1.2));
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {fontsReady && !black && (
        <AbsoluteFill>
          <ThreeCanvas width={width} height={height} shadows dpr={1} gl={{antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'}} camera={{fov: 40, near: 0.02, far: 400}}>
            <CameraRig cam={cam} />
            <Scene t={t} shot={shot.id} />
            <Post time={t} fade={fade} vignette={close ? 1.25 : 1.12} bloomStrength={close ? 0.35 : 0.6} bloomRadius={0.6} bloomThreshold={0.9} exposure={isMirror(shot.id) ? 1.5 : 1.45} tint={[0.88, 0.96, 1.12]} tintAmount={0.35} />
          </ThreeCanvas>
          <Flash t={t} />
        </AbsoluteFill>
      )}
      {fontsReady && shot.id === 'checkphone' && (
        <AbsoluteFill>
          <AbsoluteFill style={{background: 'rgba(0,0,0,0.55)'}} />
          <PhonePhoto t={t} start={shot.start} />
        </AbsoluteFill>
      )}
      {fontsReady && (
        <Captions
          words={timings.words}
          emphasis={['3:00', '14th', 'never', 'empty', 'closer', 'opened', 'pale', 'mirror', 'two', 'smiling', 'which']}
          accent={['3:00', '14th', 'empty', 'closer', 'pale', 'mirror', 'two', 'smiling', 'which']}
          accentColor="#e0302a"
          y={0.72}
        />
      )}
      <Audio src={staticFile('mirror/soundtrack.wav')} />
    </AbsoluteFill>
  );
};
