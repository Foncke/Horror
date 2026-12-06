import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Captions} from '../../components/Captions';
import {loadFonts} from '../../lib/fonts';
import {clamp, easeInOut, easeOut, hash} from '../../lib/timeline';
import {CameraRig} from '../../three/Common';
import {Post} from '../../three/Post';
import {NewHair} from '../phipop/Human';
import {PretScene} from './Scene';
import {cameraAt, cue, glitchAt, shotAt, shotOf, timings} from './cues';

export const FPS = 60;
export const DURATION_FRAMES = Math.ceil(cue.end * FPS);

/** The title over the wide shot: the Thai name, PRET, and what it is. */
const Title: React.FC<{t: number}> = ({t}) => {
  const s = shotOf('title');
  const a = easeOut(clamp((t - cue.pret1 + 0.25) / 0.6));
  const out = 1 - easeInOut(clamp((t - (s.end - 0.45)) / 0.35));
  const sub = easeOut(clamp((t - cue.pret1 - 0.4) / 0.5));
  if (t < s.start || t > s.end) return null;
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'flex-start', paddingTop: 300, opacity: a * out}}>
      <div style={{fontFamily: 'Noto Sans Thai', fontWeight: 800, fontSize: 210, color: '#e8ded0', lineHeight: 1.1, textShadow: '0 8px 40px rgba(0,0,0,0.95)', transform: `scale(${0.92 + 0.08 * a})`}}>{'เปรต'}</div>
      <div style={{fontFamily: 'Oswald', fontWeight: 700, fontSize: 104, color: '#a8141a', letterSpacing: '0.24em', marginTop: 4, textShadow: '0 6px 30px rgba(0,0,0,0.95)'}}>PRET</div>
      <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 36, color: 'rgba(232,222,208,0.85)', marginTop: 18, letterSpacing: '0.1em', opacity: sub, textShadow: '0 4px 20px rgba(0,0,0,0.95)'}}>THE HUNGRY GHOST OF THAILAND</div>
    </AbsoluteFill>
  );
};

/** A glitch: torn horizontal bands, red and grey, shifting every 2 frames. */
const Glitch: React.FC<{frame: number; k: number}> = ({frame, k}) => {
  if (k <= 0) return null;
  const seed = Math.floor(frame / 2);
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {Array.from({length: 9}, (_, i) => {
        const y = hash(seed * 7.1 + i * 3.3) * 1920;
        const h = 6 + hash(seed * 2.7 + i) * 70;
        const x = (hash(seed * 5.3 + i * 1.7) - 0.5) * 160 * k;
        const c = i % 3 === 0 ? 'rgba(200,20,24,0.55)' : i % 3 === 1 ? 'rgba(220,220,220,0.18)' : 'rgba(0,0,0,0.7)';
        return <div key={i} style={{position: 'absolute', left: x, top: y, width: 1080, height: h, background: c, mixBlendMode: i % 3 === 1 ? 'screen' : 'normal'}} />;
      })}
    </AbsoluteFill>
  );
};

export const PretFilm: React.FC = () => {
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
  const g = glitchAt(t);
  const fade = easeInOut(clamp(t / 1.4));
  const close = ['tinymouth', 'face', 'needle', 'torment', 'futile', 'lunge'].includes(shot.id);
  const sins = shot.set === 'sins';
  const hell = shot.set === 'hell';
  const jitter = g > 0 ? (hash(Math.floor(frame / 2) * 3.7) - 0.5) * 40 * g : 0;
  const endA = easeOut(clamp((t - cue.cut - 0.5) / 0.7));
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {fontsReady && !black && (
        <AbsoluteFill style={{transform: `translateX(${jitter}px)`}}>
          <ThreeCanvas width={width} height={height} shadows dpr={1} gl={{antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'}} camera={{fov: 45, near: 0.05, far: 260}}>
            <CameraRig cam={cam} />
            <NewHair.Provider value={true}>
              <PretScene t={t} shot={shot.id} set={shot.set} />
            </NewHair.Provider>
            <Post
              time={t}
              fade={fade}
              paint={0.85}
              grade={0.55}
              vignette={close ? 1.3 : 1.18}
              bloomStrength={hell ? 0.9 : 0.55}
              bloomRadius={0.6}
              bloomThreshold={0.8}
              exposure={sins ? 1.25 : hell ? 1.2 : 1.45}
              tint={sins ? [1.25, 0.82, 0.74] : [1.08, 0.93, 0.92]}
              tintAmount={sins ? 0.5 : 0.3}
              aberration={0.0015 + g * 0.012}
            />
          </ThreeCanvas>
        </AbsoluteFill>
      )}
      {!black && <Glitch frame={frame} k={g} />}
      {fontsReady && !black && <Title t={t} />}
      {fontsReady && black && (
        <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', padding: '0 90px', opacity: endA}}>
          <div style={{fontFamily: 'Oswald', fontWeight: 700, fontSize: 92, lineHeight: 1.18, color: '#e8ded0', textAlign: 'center', letterSpacing: '0.04em'}}>
            WOULD YOU SURVIVE AN ENCOUNTER WITH A <span style={{color: '#b3141a'}}>PRET</span>?
          </div>
        </AbsoluteFill>
      )}
      {fontsReady && !black && (
        <Captions
          words={timings.words}
          emphasis={['tall', 'tiny', 'pret', 'hungry', 'greedy', 'cruel', 'parents', 'thin', 'neck', 'needle', 'thirsty', 'torment', 'hell', 'merit', 'scream', 'hungriest', 'rest']}
          accent={['pret', 'greedy', 'cruel', 'parents', 'needle', 'hell', 'scream', 'hungriest', 'rest']}
          accentColor="#c4161e"
          y={0.72}
          hidden={[[shotOf('title').start, shotOf('title').end]]}
        />
      )}
      <Audio src={staticFile('pret/soundtrack.wav')} />
    </AbsoluteFill>
  );
};
