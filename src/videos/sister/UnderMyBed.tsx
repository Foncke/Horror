import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Captions} from '../../components/Captions';
import {loadFonts} from '../../lib/fonts';
import {clamp, easeInOut, easeOut} from '../../lib/timeline';
import {CameraRig} from '../../three/Common';
import {Post} from '../../three/Post';
import {House} from './House';
import {cameraAt, cue, shotAt, shots, timings} from './cues';

export const FPS = 60;
export const DURATION_FRAMES = Math.ceil(cue.end * FPS);

/** Mom's messages, popping in as they are read out. */
const Messages: React.FC<{t: number}> = ({t}) => {
  const bubbles: [string, number, boolean][] = [
    ["I'm outside. Don't open the door.", cue.bubble1 - 0.1, false],
    ['And whatever you do...', cue.bubble2 - 0.05, false],
    ["DON'T LET YOUR BROTHER OUT OF HIS ROOM.", cue.bubble3 - 0.05, true],
  ];
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.55)'}}>
      <div style={{width: 820, height: 1480, borderRadius: 90, background: '#0b0c10', border: '6px solid #24262d', boxShadow: '0 30px 120px rgba(0,0,0,0.9)', overflow: 'hidden', position: 'relative'}}>
        <div style={{height: 230, background: '#15171d', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 26, borderBottom: '1px solid #262933'}}>
          <div style={{width: 96, height: 96, borderRadius: 48, background: '#6b7280', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Inter', fontWeight: 800, fontSize: 44, color: 'white'}}>M</div>
          <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 36, color: 'white', marginTop: 12}}>Mom</div>
        </div>
        <div style={{padding: '50px 44px', display: 'flex', flexDirection: 'column', gap: 26}}>
          <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 26, color: 'rgba(255,255,255,0.4)', textAlign: 'center', marginBottom: 10}}>Today 3:24 AM</div>
          {bubbles.map(([text, at, loud], i) => {
            const p = easeOut(clamp((t - at) / 0.25));
            if (p <= 0) return null;
            return (
              <div
                key={i}
                style={{
                  alignSelf: 'flex-start',
                  maxWidth: 640,
                  padding: '26px 34px',
                  borderRadius: 40,
                  borderBottomLeftRadius: 12,
                  background: loud ? '#3a0f12' : '#2a2c33',
                  border: loud ? '2px solid #ff3b30' : 'none',
                  fontFamily: 'Inter',
                  fontWeight: loud ? 800 : 700,
                  fontSize: loud ? 52 : 48,
                  lineHeight: 1.18,
                  color: loud ? '#ff4a3d' : 'white',
                  opacity: p,
                  transform: `translateY(${(1 - p) * 30}px) scale(${0.94 + 0.06 * p})`,
                  transformOrigin: 'left bottom',
                }}
              >
                {text}
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const UnderMyBed: React.FC = () => {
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

  // fade in from black at the very start; hard cut to complete black after the last line
  let fade = easeInOut(clamp(t / 0.8));
  if (black) fade = 0;
  const close = ['smile', 'shouldnt', 'me', 'scream', 'crying', 'mom', 'whisper', 'sounded'].includes(shot.id);

  const titleP = shot.id === 'clock' ? easeOut(clamp((t - 0.4) / 0.7)) * (1 - easeInOut(clamp((t - (shot.end - 0.5)) / 0.4))) : 0;

  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {fontsReady && !black && (
        <ThreeCanvas width={width} height={height} shadows dpr={1} gl={{antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'}} camera={{fov: 40, near: 0.02, far: 60}}>
          <CameraRig cam={cam} />
          <House t={t} shot={shot.id} set={shot.set} />
          <Post
            time={t}
            fade={fade}
            vignette={close ? 1.15 : 1.05}
            bloomStrength={0.5}
            bloomRadius={0.6}
            bloomThreshold={0.9}
            exposure={shot.set === 'liv' && t > cue.lightsOn ? 1.0 : 1.15}
            tint={shot.set === 'liv' && t > cue.lightsOn ? [1.03, 0.99, 0.94] : [0.9, 0.97, 1.12]}
            tintAmount={0.35}
          />
        </ThreeCanvas>
      )}

      {shot.id === 'message' && <Messages t={t} />}

      {titleP > 0 && (
        <AbsoluteFill style={{alignItems: 'center', top: 250}}>
          <div style={{opacity: titleP, transform: `translateY(${(1 - titleP) * 20}px)`, textAlign: 'center'}}>
            <div style={{fontFamily: 'Inter', fontWeight: 800, fontSize: 124, color: '#fff', letterSpacing: '-0.01em', textShadow: '0 6px 40px rgba(0,0,0,0.95)'}}>UNDER MY BED</div>
            <div style={{width: 300 * titleP, height: 6, background: '#e5322b', margin: '14px auto 0', borderRadius: 3}} />
          </div>
        </AbsoluteFill>
      )}

      <Captions
        words={timings.words}
        emphasis={['breathing', 'nothing', 'froze', 'smiling', 'out', 'screamed', 'me', 'child', 'room']}
        accent={['317', 'bed', 'breathing', 'cold', 'darkness', 'whisper', 'smiling', 'here', 'out', 'room', 'mom', 'stairs', 'me', 'brother', 'only', 'child', 'who']}
        accentColor="#ff3b30"
        y={0.7}
        hidden={[[shots.find((s) => s.id === 'message')!.start, shots.find((s) => s.id === 'message')!.end], [cue.final + 0.06, cue.end + 1]]}
        yAt={(s) => (['clock'].includes(shotAt(s).id) ? 0.72 : 0.7)}
      />

      <Audio src={staticFile('sister/soundtrack.wav')} />
    </AbsoluteFill>
  );
};
