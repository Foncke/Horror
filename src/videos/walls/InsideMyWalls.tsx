import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Captions} from '../../components/Captions';
import {loadFonts} from '../../lib/fonts';
import {clamp, easeInOut, easeOut} from '../../lib/timeline';
import {CameraRig} from '../../three/Common';
import {Post} from '../../three/Post';
import {Apartment} from './Apartment';
import {cameraAt, cue, isPhoto, shotAt, shots, timings} from './cues';

export const FPS = 60;
export const DURATION_FRAMES = Math.ceil(cue.end * FPS);

type Rect = {x: number; y: number; w: number; h: number};
const FULL: Rect = {x: 0, y: 0, w: 1080, h: 1920};
/** The picture area of the old instant photo, held up in the flashlight. */
const PHOTO_RECT: Rect = {x: 190, y: 470, w: 700, h: 700};

/** The white instant-photo frame around the picture (drawn around the cut-out the 3D shows through). */
const Polaroid: React.FC<{t: number; start: number}> = ({t, start}) => {
  const p = easeOut(clamp((t - start) / 0.35));
  const r = PHOTO_RECT;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {/* darkness all round, a flashlight pool on the photo */}
      <div style={{position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, boxShadow: '0 0 0 2600px #050506'}} />
      <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 44%, rgba(255,248,230,0.10) 0, rgba(0,0,0,0) 46%)'}} />
      {/* the white border: wide at the bottom */}
      {[
        {left: r.x - 44, top: r.y - 44, width: r.w + 88, height: 44},
        {left: r.x - 44, top: r.y + r.h, width: r.w + 88, height: 190},
        {left: r.x - 44, top: r.y, width: 44, height: r.h},
        {left: r.x + r.w, top: r.y, width: 44, height: r.h},
      ].map((s, i) => (
        <div key={i} style={{position: 'absolute', ...s, background: '#e9e3d4', opacity: p}} />
      ))}
      <div style={{position: 'absolute', left: r.x - 44, top: r.y - 44, width: r.w + 88, height: r.h + 278, boxShadow: '0 30px 90px rgba(0,0,0,0.85), inset 0 0 40px rgba(120,100,60,0.25)', opacity: p}} />
      {/* age: yellowing and a crease over the picture */}
      <div style={{position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, background: 'linear-gradient(135deg, rgba(255,220,140,0.10), rgba(90,60,20,0.18))', mixBlendMode: 'multiply'}} />
      <div style={{position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, background: 'rgba(52,44,30,0.22)', mixBlendMode: 'screen'}} />
      <div style={{position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, boxShadow: 'inset 0 0 70px 10px rgba(18,10,2,0.75), inset 0 0 8px 2px rgba(30,20,8,0.8)'}} />
      {Array.from({length: 26}, (_, i) => {
        const h = (k: number) => (Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1;
        const a = Math.abs(h(1));
        const b = Math.abs(h(2));
        const c = Math.abs(h(3));
        return i < 20 ? (
          <div key={i} style={{position: 'absolute', left: r.x + a * r.w, top: r.y + b * r.h, width: 2 + c * 3, height: 2 + c * 3, borderRadius: '50%', background: i % 3 ? 'rgba(255,250,235,0.35)' : 'rgba(10,6,2,0.45)'}} />
        ) : (
          <div key={i} style={{position: 'absolute', left: r.x + a * r.w * 0.8, top: r.y + b * r.h, width: 40 + c * 90, height: 1, background: 'rgba(255,250,235,0.18)', transform: `rotate(${(a - 0.5) * 70}deg)`}} />
        );
      })}
      {/* fingers holding it */}
      <div style={{position: 'absolute', left: r.x + r.w - 30, top: r.y + r.h + 60, width: 96, height: 210, borderRadius: '48px 48px 30px 30px', background: 'linear-gradient(90deg, #b99c84, #d6bfa8 45%, #a98c74)', transform: 'rotate(-28deg)', transformOrigin: '50% 100%', boxShadow: '0 12px 30px rgba(0,0,0,0.6), inset -10px -6px 20px rgba(0,0,0,0.3)', opacity: p}}>
        <div style={{position: 'absolute', left: 18, top: 12, width: 60, height: 70, borderRadius: '30px 30px 14px 14px', background: 'linear-gradient(180deg, #ecd9cb, #d8bfae)', boxShadow: 'inset 0 -4px 6px rgba(120,80,60,0.35)'}} />
      </div>
    </AbsoluteFill>
  );
};

/** The back of the photo: the date, in pen. */
const PhotoBack: React.FC<{t: number; start: number}> = ({t, start}) => {
  const flip = easeInOut(clamp((t - start) / 0.5));
  const angle = 180 - flip * 180; // front (180) -> back (0)
  const showBack = angle < 90;
  const r = PHOTO_RECT;
  return (
    <AbsoluteFill style={{background: '#050506', alignItems: 'center', justifyContent: 'center', perspective: 1800}}>
      <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 46%, rgba(255,248,230,0.13) 0, rgba(0,0,0,0) 48%)'}} />
      <div
        style={{
          width: r.w + 88,
          height: r.h + 278,
          background: showBack ? '#e3dccb' : '#e9e3d4',
          transform: `rotateY(${showBack ? angle : angle - 180}deg)`,
          boxShadow: '0 30px 90px rgba(0,0,0,0.85), inset 0 0 60px rgba(110,90,50,0.35)',
          position: 'relative',
          marginTop: -90,
        }}
      >
        {!showBack && <div style={{position: 'absolute', left: 44, top: 44, width: r.w, height: r.h, background: 'linear-gradient(160deg, #2b2620, #0d0c0a)'}} />}
        {showBack && (
          <>
            <div style={{position: 'absolute', left: 90, top: 260, fontFamily: '"Playfair Display"', fontStyle: 'italic', fontSize: 92, color: '#20232e', transform: 'rotate(-6deg)', opacity: easeOut(clamp((t - start - 0.45) / 0.3))}}>
              Oct 14, 2015
            </div>
            <div style={{position: 'absolute', left: 120, top: 420, fontFamily: '"Playfair Display"', fontStyle: 'italic', fontSize: 58, color: '#20232e', transform: 'rotate(-4deg)', opacity: easeOut(clamp((t - start - 0.9) / 0.3))}}>
              her room
            </div>
            <div style={{position: 'absolute', left: 0, right: 0, bottom: 70, textAlign: 'center', fontFamily: 'Inter', fontWeight: 700, fontSize: 22, letterSpacing: '0.3em', color: 'rgba(40,36,30,0.35)'}}>
              INSTANT FILM
            </div>
          </>
        )}
      </div>
    </AbsoluteFill>
  );
};

export const InsideMyWalls: React.FC = () => {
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
  const rect = photo ? PHOTO_RECT : FULL;
  const s = rect.w / width;
  const inner = {left: 0, top: -(height * s - rect.h) / 2};
  const day = shot.set === 'living';

  let fade = easeInOut(clamp(t / 0.6));
  if (black) fade = 0;
  const close = ['hook', 'whisper', 'never', 'police', 'something'].includes(shot.id);
  const titleP = shot.id === 'hook' ? easeOut(clamp((t - 0.25) / 0.6)) * (1 - easeInOut(clamp((t - (shot.end - 0.45)) / 0.4))) : 0;
  const photoShot = shots.find((x) => x.id === 'photo')!;
  const dateShot = shots.find((x) => x.id === 'date')!;

  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {fontsReady && !black && shot.id !== 'date' && (
        <div style={{position: 'absolute', left: rect.x, top: rect.y, width: rect.w, height: rect.h, overflow: 'hidden', filter: photo ? 'blur(1.1px) contrast(0.92) saturate(0.82)' : undefined}}>
          <div style={{position: 'absolute', left: inner.left, top: inner.top, width, height, transform: `scale(${s})`, transformOrigin: '0 0'}}>
            <ThreeCanvas width={width} height={height} shadows dpr={1} gl={{antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'}} camera={{fov: 40, near: 0.02, far: 120}}>
              <CameraRig cam={cam} />
              <Apartment t={t} shot={shot.id} set={shot.set} />
              <Post
                time={t}
                fade={fade}
                vignette={photo ? 1.3 : close ? 1.15 : 1.05}
                bloomStrength={0.5}
                bloomRadius={0.6}
                bloomThreshold={0.9}
                exposure={photo ? 0.95 : day ? 1.0 : 1.15}
                tint={photo ? [1.12, 0.98, 0.78] : day ? [1.04, 1.0, 0.95] : [0.9, 0.97, 1.12]}
                tintAmount={photo ? 0.55 : 0.35}
              />
            </ThreeCanvas>
          </div>
        </div>
      )}

      {photo && <Polaroid t={t} start={photoShot.start} />}
      {shot.id === 'date' && <PhotoBack t={t} start={dateShot.start} />}

      {titleP > 0 && (
        <AbsoluteFill style={{alignItems: 'center', top: 250}}>
          <div style={{opacity: titleP, transform: `translateY(${(1 - titleP) * 20}px)`, textAlign: 'center'}}>
            <div style={{fontFamily: 'Inter', fontWeight: 800, fontSize: 112, color: '#fff', letterSpacing: '-0.01em', textShadow: '0 6px 40px rgba(0,0,0,0.9)'}}>INSIDE MY WALLS</div>
            <div style={{width: 320 * titleP, height: 6, background: '#e5322b', margin: '14px auto 0', borderRadius: 3}} />
          </div>
        </AbsoluteFill>
      )}

      <Captions
        words={timings.words}
        emphasis={['walls', 'alone', 'knocked', 'mattress', 'silent', 'impossible', 'eleven', 'welcome']}
        accent={['crazy', 'walls', 'footsteps', 'whispering', 'alone', 'three', 'knocked', 'hidden', 'sleeping', 'mattress', 'silent', 'impossible', 'eleven', 'home']}
        accentColor="#ff3b30"
        y={0.7}
        hidden={[[cue.cut, timings.lines[24].start - 0.08]]}
        yAt={(x) => (isPhoto(shotAt(x).id) || shotAt(x).id === 'date' ? 0.86 : 0.7)}
      />

      <Audio src={staticFile('walls/soundtrack.wav')} />
    </AbsoluteFill>
  );
};
