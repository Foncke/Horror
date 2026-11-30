import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Captions} from '../../components/Captions';
import {loadFonts} from '../../lib/fonts';
import {clamp, easeInOut, easeOut} from '../../lib/timeline';
import {CameraRig} from '../../three/Common';
import {Post} from '../../three/Post';
import {NewHair} from '../phipop/Human';
import {NangTaniScene} from './Scene';
import {cameraAt, cue, moodOf, shotAt, shots, timings} from './cues';

export const FPS = 60;
export const DURATION_FRAMES = Math.ceil(cue.end * FPS);

/** The Thai flag, drawn (Windows has no flag emoji): red, white, a double-width blue band, white, red. */
const ThaiFlag: React.FC<{w: number}> = ({w}) => {
  const h = (w * 2) / 3;
  const band = h / 6;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{borderRadius: 4, boxShadow: '0 6px 24px rgba(0,0,0,0.7)'}}>
      <rect x={0} y={0} width={w} height={band} fill="#a51931" />
      <rect x={0} y={band} width={w} height={band} fill="#f4f5f8" />
      <rect x={0} y={band * 2} width={w} height={band * 2} fill="#2d2a4a" />
      <rect x={0} y={band * 4} width={w} height={band} fill="#f4f5f8" />
      <rect x={0} y={band * 5} width={w} height={band} fill="#a51931" />
    </svg>
  );
};

/** Opening title over the grove. */
const Title: React.FC<{t: number}> = ({t}) => {
  const end = shots.find((s) => s.id === 'shrine')!.start;
  const a = easeOut(clamp((t - 0.35) / 0.7)) * (1 - easeInOut(clamp((t - (end - 0.5)) / 0.45)));
  if (a <= 0) return null;
  return (
    <AbsoluteFill style={{alignItems: 'center', paddingTop: 250, opacity: a}}>
      <div style={{fontFamily: 'Oswald', fontWeight: 700, fontSize: 96, lineHeight: 1.05, color: '#f2ead6', textAlign: 'center', letterSpacing: '0.06em', textShadow: '0 8px 40px rgba(0,0,0,0.95)', transform: `translateY(${(1 - a) * 16}px)`}}>
        THE BANANA GHOST
        <br />
        <span style={{display: 'inline-flex', alignItems: 'center', gap: 22}}>
          OF THAILAND <ThaiFlag w={92} />
        </span>
      </div>
    </AbsoluteFill>
  );
};

/** Her name in Thai and English. */
const Name: React.FC<{t: number}> = ({t}) => {
  const s = shots.find((x) => x.id === 'name')!;
  const a = easeOut(clamp((t - s.start - 0.1) / 0.5)) * (1 - easeInOut(clamp((t - (s.end - 0.35)) / 0.3)));
  if (t < s.start || t > s.end || a <= 0) return null;
  return (
    <AbsoluteFill style={{alignItems: 'center', paddingTop: 300, opacity: a}}>
      <div style={{fontFamily: 'Noto Sans Thai', fontWeight: 800, fontSize: 170, color: '#e8f0d8', lineHeight: 1.1, textShadow: '0 8px 40px rgba(0,0,0,0.9)', transform: `scale(${0.94 + 0.06 * a})`}}>{'นางตานี'}</div>
      <div style={{fontFamily: 'Oswald', fontWeight: 700, fontSize: 84, color: '#6fbf7f', letterSpacing: '0.2em', marginTop: 4, textShadow: '0 6px 30px rgba(0,0,0,0.9)'}}>NANG TANI</div>
    </AbsoluteFill>
  );
};

export const NangTani: React.FC = () => {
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
  const black = t >= cue.cut;
  const fade = easeInOut(clamp(t / 0.8));
  const close = ['smile', 'silent', 'name', 'strange', 'remember', 'terrified', 'sawher', 'cry', 'why', 'nod', 'leaves', 'ohno', 'warning'].includes(shot.id);
  const memory = shot.id === 'warning';

  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {fontsReady && !black && (
        <AbsoluteFill style={{filter: memory ? 'sepia(0.45) saturate(0.8) contrast(0.95)' : undefined}}>
          <ThreeCanvas width={width} height={height} shadows dpr={1} gl={{antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'}} camera={{fov: 40, near: 0.03, far: 200}}>
            <CameraRig cam={cam} />
            <NewHair.Provider value={true}>
              <NangTaniScene t={t} shot={shot.id} set={shot.set} mood={mood} />
            </NewHair.Provider>
            <Post time={t} fade={fade} paint={0.9} grade={mood === 'day' ? 0.4 : 1} vignette={close ? 1.25 : 1.1} bloomStrength={0.6} bloomRadius={0.55} bloomThreshold={0.82} exposure={mood === 'day' ? 1.0 : mood === 'dusk' ? 1.2 : 1.45} />
          </ThreeCanvas>
          {memory && <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, rgba(0,0,0,0) 40%, rgba(20,10,4,0.7) 100%)'}} />}
        </AbsoluteFill>
      )}

      {!black && (
        <>
          <Title t={t} />
          <Name t={t} />
        </>
      )}
      <Captions
        words={timings.words}
        emphasis={['beautiful', 'never', 'night', 'feet', 'ground', 'never', 'ran', 'terrified', 'behind', 'nobody', 'anymore', 'look']}
        accent={['ghost', 'never', 'green', 'strange', 'feet', 'ground', 'never', 'behind', 'nobody', 'anymore', 'look', 'up']}
        accentColor="#d42a2a"
        y={0.7}
        yAt={(s) => (['smile', 'silent', 'name', 'strange', 'remember', 'terrified', 'sawher', 'cry', 'why', 'nod', 'leaves', 'ohno', 'warning'].includes(shotAt(s).id) ? 0.84 : 0.7)}
        hidden={[[shots.find((s) => s.id === 'name')!.start, shots.find((s) => s.id === 'name')!.end - 0.02], [cue.cut, cue.whisper - 0.05]]}
      />

      <Audio src={staticFile('nangtani/soundtrack.wav')} />
    </AbsoluteFill>
  );
};
