import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Callout} from '../../components/Callout';
import {Captions} from '../../components/Captions';
import {loadFonts} from '../../lib/fonts';
import {clamp, easeInOut, easeOut} from '../../lib/timeline';
import {CameraRig, project} from '../../three/Common';
import {Post} from '../../three/Post';
import {Room414Scene} from './Scene';
import {BATH_DOOR, CX, PEEP, ROOM, cameraAt, cue, shotAt, shotOf, timings} from './cues';

export const FPS = 60;
export const DURATION_FRAMES = Math.ceil(cue.end * FPS);

const DOOR_POINT: [number, number, number] = [CX + 0.02, 1.05, 0];
const BATH_POINT: [number, number, number] = [BATH_DOOR.x + 0.34, 1.15, ROOM.bathZ];

export const Room414: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const t = frame / fps;
  // fonts must be ready before the 3D textures (door numbers, the card, the fob) are painted
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    loadFonts().then(() => setFontsReady(true));
  }, []);

  const shot = shotAt(t);
  const cam = cameraAt(t);
  const peep = PEEP.includes(shot.id);
  const black = shot.set === 'black';
  const fade = easeInOut(clamp(t / 0.6));
  const titleA = easeOut(clamp((t - 0.4) / 0.8)) * (1 - easeInOut(clamp((t - 2.0) / 0.6)));
  const choices = ['choice', 'choiceA', 'choiceB', 'final'].includes(shot.id);
  const wide = shot.id === 'choice' || shot.id === 'final';
  const corridor = ['hall', 'doors', 'hallKnock', 'opens', 'nextOnes', 'procession', 'follows', 'empty'].includes(shot.id);
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {fontsReady && !black && (
        <ThreeCanvas width={width} height={height} shadows dpr={1} gl={{antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'}} camera={{fov: 40, near: 0.02, far: 120}}>
          <CameraRig cam={cam} />
          <Room414Scene t={t} shot={shot.id} set={shot.set} />
          <Post
            time={t}
            fade={fade}
            peephole={peep}
            vignette={peep ? 0.45 : 1.15}
            bloomStrength={corridor ? 0.9 : peep ? 0.5 : shot.id === 'service' || shot.id === 'under' ? 0.25 : 0.65}
            bloomRadius={0.6}
            bloomThreshold={peep ? 0.85 : 0.8}
            exposure={shot.set === 'street' ? 1.5 : shot.set === 'lobby' ? 1.0 : peep ? 1.15 : 1.3}
            tint={peep ? [0.85, 0.95, 1.15] : [1.06, 0.98, 0.9]}
            tintAmount={peep ? 0.55 : 0.25}
          />
        </ThreeCanvas>
      )}

      {fontsReady && titleA > 0 && (
        <AbsoluteFill style={{alignItems: 'center', paddingTop: 300, opacity: titleA}}>
          <div style={{fontFamily: 'Oswald', fontWeight: 700, fontSize: 150, lineHeight: 1, color: '#ece6da', letterSpacing: '0.06em', textShadow: '0 0 40px rgba(0,0,0,0.9)'}}>
            ROOM <span style={{color: '#d0241a'}}>414</span>
          </div>
        </AbsoluteFill>
      )}

      {fontsReady && choices && (
        <>
          {(wide || shot.id === 'choiceA') && (
            <Callout letter="A" text="OPEN THE DOOR" color="#f5c542" at={cue.choiceA} anchor={project(cam, DOOR_POINT, width, height)} label={{x: 770, y: 470}} />
          )}
          {(wide || shot.id === 'choiceB') && (
            <Callout letter="B" text="STAY INSIDE" color="#4f8cff" at={cue.choiceB} anchor={project(cam, BATH_POINT, width, height)} label={{x: 300, y: 560}} />
          )}
        </>
      )}

      {fontsReady && (
        <Captions
          words={timings.words}
          emphasis={['knock', 'wide', 'opens', 'alone', 'back', 'empty', 'awake', 'rule', 'bathroom']}
          accent={['414', 'wide', 'alone', 'back', 'awake', 'bathroom']}
          accentColor="#e0302a"
          y={0.7}
          yAt={(s) => (PEEP.includes(shotAt(s).id) ? 0.84 : 0.7)}
          hidden={[[shotOf('rule').start, shotOf('rule').end]]}
        />
      )}

      {black && (
        <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', opacity: easeOut(clamp((t - cue.black - 0.15) / 0.5))}}>
          <div style={{fontFamily: 'Oswald', fontWeight: 700, fontSize: 150, color: '#ece6da', letterSpacing: '0.04em'}}>
            <span style={{color: '#f5c542'}}>A</span> or <span style={{color: '#4f8cff'}}>B</span>?
          </div>
          <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 40, color: 'rgba(255,255,255,0.6)', marginTop: 24, letterSpacing: '0.14em'}}>TELL ME IN THE COMMENTS</div>
        </AbsoluteFill>
      )}

      <Audio src={staticFile('room414/soundtrack.wav')} />
    </AbsoluteFill>
  );
};
