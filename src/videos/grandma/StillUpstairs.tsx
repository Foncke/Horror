import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Captions} from '../../components/Captions';
import {loadFonts} from '../../lib/fonts';
import {clamp, easeInOut, easeOut} from '../../lib/timeline';
import {CameraRig} from '../../three/Common';
import {Post} from '../../three/Post';
import {Scenes} from './Scenes';
import {ShotId, cameraAt, cue, isPhoto, shotAt, shots, timings} from './cues';

export const FPS = 60;
export const DURATION_FRAMES = Math.ceil(cue.end * FPS);

type Rect = {x: number; y: number; w: number; h: number};
const FULL: Rect = {x: 0, y: 0, w: 1080, h: 1920};
const BIG: Rect = {x: 110, y: 330, w: 860, h: 1146};
const SMALL: Rect = {x: 270, y: 300, w: 540, h: 720};

/** Where the 3D picture sits on screen: full frame, or inside a photo bubble of the message app. */
const rectFor = (id: ShotId): Rect => (id === 'photo1' || id === 'photo2' ? BIG : id === 'msg2' || id === 'final' ? SMALL : FULL);

const Bubble: React.FC<{text: string; p: number; loud?: boolean}> = ({text, p, loud}) =>
  p <= 0 ? null : (
    <div
      style={{
        alignSelf: 'flex-start',
        maxWidth: 760,
        padding: '26px 34px',
        borderRadius: 40,
        borderBottomLeftRadius: 12,
        background: loud ? '#2b1416' : '#2a2c33',
        fontFamily: 'Inter',
        fontWeight: 700,
        fontSize: 50,
        lineHeight: 1.18,
        color: 'white',
        opacity: p,
        transform: `translateY(${(1 - p) * 30}px) scale(${0.94 + 0.06 * p})`,
        transformOrigin: 'left bottom',
      }}
    >
      {text}
    </div>
  );

/** The message app around the photo (its window is cut out of the dark UI). */
const MessageApp: React.FC<{t: number; id: ShotId; rect: Rect}> = ({t, id, rect}) => {
  const pop = (at: number) => easeOut(clamp((t - at) / 0.25));
  const bubbles: [string, number][] =
    id === 'msg2' ? [['You should check the closet.', cue.closetMsg]] : id === 'final' ? [["I'm sorry, sweetheart.", cue.bubble1], ["You shouldn't have left me alone in the house.", cue.bubble2]] : [];
  // the first photo was taken last night while he slept; the second one just now, outside the house
  const stamp = id === 'photo1' || id === 'msg2' ? 'Photo · taken last night, 2:14 AM' : 'Photo · taken 11:48 PM';
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {/* everything outside the photo is the dark app */}
      <div style={{position: 'absolute', left: rect.x, top: rect.y, width: rect.w, height: rect.h, borderRadius: 34, boxShadow: '0 0 0 2400px #0b0c10'}} />
      <div style={{position: 'absolute', left: rect.x, top: rect.y, width: rect.w, height: rect.h, borderRadius: 34, border: '2px solid rgba(255,255,255,0.08)'}} />
      {/* header */}
      <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 230, background: '#15171d', borderBottom: '1px solid #262933', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 26}}>
        <div style={{width: 92, height: 92, borderRadius: 46, background: '#4b5060', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Inter', fontWeight: 800, fontSize: 46, color: 'white'}}>?</div>
        <div style={{fontFamily: 'Inter', fontWeight: 700, fontSize: 34, color: 'white', marginTop: 10}}>Unknown Number</div>
      </div>
      <div style={{position: 'absolute', left: rect.x + 8, top: rect.y + rect.h + 16, fontFamily: 'Inter', fontWeight: 700, fontSize: 28, color: 'rgba(255,255,255,0.45)'}}>{stamp}</div>
      <div style={{position: 'absolute', left: 70, right: 70, top: rect.y + rect.h + 80, display: 'flex', flexDirection: 'column', gap: 24}}>
        {bubbles.map(([text, at], i) => (
          <Bubble key={i} text={text} p={pop(at)} />
        ))}
      </div>
    </AbsoluteFill>
  );
};

/** Her number calling. */
const IncomingCall: React.FC<{t: number; start: number}> = ({t, start}) => {
  const p = easeOut(clamp((t - start) / 0.3));
  const pulse = 1 + 0.06 * Math.sin((t - start) * 6);
  return (
    <AbsoluteFill style={{background: 'linear-gradient(#1b2030, #07080c)', opacity: p, alignItems: 'center'}}>
      <div style={{marginTop: 300, fontFamily: 'Inter', fontWeight: 700, fontSize: 36, color: 'rgba(255,255,255,0.55)'}}>incoming call</div>
      <div style={{marginTop: 18, fontFamily: 'Inter', fontWeight: 800, fontSize: 96, color: 'white'}}>Grandma ❤</div>
      <div style={{marginTop: 14, fontFamily: 'Inter', fontWeight: 700, fontSize: 34, color: 'rgba(255,255,255,0.45)'}}>mobile</div>
      <div style={{marginTop: 110, width: 280, height: 280, borderRadius: 140, background: '#cfcac2', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${pulse})`, boxShadow: '0 0 80px rgba(200,210,255,0.18)'}}>
        <div style={{fontFamily: 'Inter', fontWeight: 800, fontSize: 130, color: '#5b4a5e'}}>G</div>
      </div>
      <div style={{position: 'absolute', bottom: 260, left: 0, right: 0, display: 'flex', justifyContent: 'space-around', padding: '0 170px'}}>
        {['#ff3b30', '#34c759'].map((c) => (
          <div key={c} style={{width: 170, height: 170, borderRadius: 85, background: c}} />
        ))}
      </div>
    </AbsoluteFill>
  );
};

export const StillUpstairs: React.FC = () => {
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
  const photo = isPhoto(shot.id);
  const rect = rectFor(shot.id);
  const s = rect.w / width;
  const inner = {left: 0, top: -(height * s - rect.h) / 2};

  let fade = easeInOut(clamp(t / 0.8));
  if (black) fade = 0;
  const close = ['face', 'locked', 'answer', 'breath'].includes(shot.id);
  const titleP = shot.id === 'funeral' ? easeOut(clamp((t - 0.3) / 0.7)) * (1 - easeInOut(clamp((t - (shot.end - 0.45)) / 0.4))) : 0;
  const callShot = shots.find((x) => x.id === 'ring')!;

  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {fontsReady && !black && (
        <div style={{position: 'absolute', left: rect.x, top: rect.y, width: rect.w, height: rect.h, overflow: 'hidden', borderRadius: rect === FULL ? 0 : 34}}>
          <div style={{position: 'absolute', left: inner.left, top: inner.top, width, height, transform: `scale(${s})`, transformOrigin: '0 0'}}>
            <ThreeCanvas width={width} height={height} shadows dpr={1} gl={{antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'}} camera={{fov: 40, near: 0.02, far: 120}}>
              <CameraRig cam={cam} />
              <Scenes t={t} shot={shot.id} set={shot.set} />
              <Post
                time={t}
                fade={fade}
                vignette={photo ? 0.55 : close ? 1.15 : 1.05}
                bloomStrength={0.5}
                bloomRadius={0.6}
                bloomThreshold={0.9}
                exposure={photo ? 1.25 : shot.set === 'funeral' ? 1.0 : 1.15}
                tint={shot.set === 'funeral' ? [0.96, 0.98, 1.04] : [0.9, 0.97, 1.12]}
                tintAmount={0.35}
              />
            </ThreeCanvas>
          </div>
        </div>
      )}

      {rect !== FULL && <MessageApp t={t} id={shot.id} rect={rect} />}
      {shot.id === 'ring' && <IncomingCall t={t} start={callShot.start} />}

      {titleP > 0 && (
        <AbsoluteFill style={{alignItems: 'center', top: 250}}>
          <div style={{opacity: titleP, transform: `translateY(${(1 - titleP) * 20}px)`, textAlign: 'center'}}>
            <div style={{fontFamily: 'Inter', fontWeight: 800, fontSize: 118, color: '#fff', letterSpacing: '-0.01em', textShadow: '0 6px 40px rgba(0,0,0,0.85)'}}>STILL UPSTAIRS</div>
            <div style={{width: 300 * titleP, height: 6, background: '#e5322b', margin: '14px auto 0', borderRadius: 3}} />
          </div>
        </AbsoluteFill>
      )}

      <Captions
        words={timings.words}
        emphasis={['photo', 'asleep', 'closet', 'breathing', 'alone', 'watching', 'dead', 'house', 'upstairs']}
        accent={['funeral', 'asleep', 'five', 'closet', 'locked', 'key', 'open', 'breathing', 'alone', 'grandmother', 'watching', 'dead', 'sweetheart', 'house', 'bury', 'upstairs']}
        accentColor="#ff3b30"
        y={0.7}
        hidden={[[cue.final + 0.05, cue.end + 1]]}
        yAt={(x) => (rectFor(shotAt(x).id) !== FULL || shotAt(x).id === 'ring' ? 0.86 : 0.7)}
      />

      <Audio src={staticFile('grandma/soundtrack.wav')} />
    </AbsoluteFill>
  );
};
