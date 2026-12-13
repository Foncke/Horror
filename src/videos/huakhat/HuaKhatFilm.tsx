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
import {HuaKhatScene} from './Scene';
import {L, PHOTO_CAM, cameraAt, cue, shotAt, shotOf, shots, timings} from './cues';

export const FPS = 60;
export const DURATION_FRAMES = Math.ceil(cue.end * FPS);
const SANS = '"Segoe UI", Arial, sans-serif';

/** The Thai flag, drawn (Windows has no flag emoji). */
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

const Title: React.FC<{t: number}> = ({t}) => {
  const end = shotOf('man').start + 0.9;
  const a = easeOut(clamp((t - 0.4) / 0.7)) * (1 - easeInOut(clamp((t - (end - 0.5)) / 0.45)));
  if (a <= 0) return null;
  return (
    <AbsoluteFill style={{alignItems: 'center', paddingTop: 250, opacity: a}}>
      <div style={{fontFamily: 'Oswald', fontWeight: 700, fontSize: 92, lineHeight: 1.05, color: '#f2ead6', textAlign: 'center', letterSpacing: '0.06em', textShadow: '0 8px 40px rgba(0,0,0,0.95)', transform: `translateY(${(1 - a) * 16}px)`}}>
        THE HEADLESS GHOST
        <br />
        <span style={{display: 'inline-flex', alignItems: 'center', gap: 22}}>
          OF THAILAND <ThaiFlag w={88} />
        </span>
      </div>
    </AbsoluteFill>
  );
};

const Name: React.FC<{t: number}> = ({t}) => {
  const s = shotOf('name');
  const a = easeOut(clamp((t - s.start - 0.1) / 0.5)) * (1 - easeInOut(clamp((t - (s.end - 0.35)) / 0.3)));
  if (t < s.start || t > s.end || a <= 0) return null;
  return (
    <AbsoluteFill style={{alignItems: 'center', paddingTop: 300, opacity: a}}>
      <div style={{fontFamily: 'Noto Sans Thai', fontWeight: 800, fontSize: 170, color: '#e8e2d6', lineHeight: 1.1, textShadow: '0 8px 40px rgba(0,0,0,0.9)', transform: `scale(${0.94 + 0.06 * a})`}}>{'ผีหัวขาด'}</div>
      <div style={{fontFamily: 'Oswald', fontWeight: 700, fontSize: 80, color: '#c83a2e', letterSpacing: '0.18em', marginTop: 4, textShadow: '0 6px 30px rgba(0,0,0,0.9)'}}>PHI HUA KHAT</div>
    </AbsoluteFill>
  );
};

// ============================================================== phone screens
const StatusBar: React.FC<{time: string}> = ({time}) => (
  <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 70, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 54px', fontFamily: 'Inter', fontWeight: 700, fontSize: 30, color: '#fff', zIndex: 5}}>
    <span>{time}</span>
    <span>▮▮▯ 23%</span>
  </div>
);

const Avatar: React.FC<{text: string; bg: string; size?: number}> = ({text, bg, size = 220}) => (
  <div style={{width: size, height: size, borderRadius: size / 2, margin: '0 auto', background: bg, color: '#fff', fontFamily: 'Noto Sans Thai', fontWeight: 800, fontSize: size * 0.42, lineHeight: `${size}px`, textAlign: 'center'}}>{text}</div>
);

const CallScreen: React.FC<{t: number; incoming: boolean}> = ({t, incoming}) => {
  const st = shotOf('call').start;
  const secs = Math.max(0, Math.floor(t - st));
  return (
    <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(#3a2e3e, #15101a 70%, #07050a)'}}>
      <StatusBar time="1:12" />
      <div style={{position: 'absolute', top: 230, width: '100%', textAlign: 'center'}}>
        <Avatar text="แม่" bg="linear-gradient(#b48aa8, #7a5a78)" />
        <div style={{marginTop: 40, fontFamily: 'Noto Sans Thai', fontWeight: 800, fontSize: 76, color: '#fff'}}>แม่ (Mom)</div>
        <div style={{marginTop: 10, fontFamily: SANS, fontSize: 36, color: 'rgba(255,255,255,0.65)'}}>{incoming ? 'incoming call…' : `00:${String(secs).padStart(2, '0')}`}</div>
      </div>
      {!incoming && (
        <div style={{position: 'absolute', top: 820, width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, height: 140}}>
          {Array.from({length: 23}, (_, i) => {
            const speaking = t > L(34) - 0.05 && t < L(35) - 0.6;
            const a = (speaking ? 0.35 : 0.08) + (speaking ? 0.55 : 0.1) * hash(i * 7.3 + Math.floor(t * 15) * 1.7) * Math.sin(((i + 1) / 24) * Math.PI);
            return <span key={i} style={{width: 12, height: 8 + a * 110, borderRadius: 6, background: 'rgba(255,255,255,0.7)'}} />;
          })}
        </div>
      )}
      {incoming ? (
        <div style={{position: 'absolute', top: 1580, left: 130, right: 130, display: 'flex', justifyContent: 'space-between'}}>
          <div style={{width: 170, height: 170, borderRadius: 85, background: '#e8402f'}} />
          <div style={{width: 170, height: 170, borderRadius: 85, background: '#34c759', transform: `scale(${1 + 0.06 * Math.sin(t * 10)})`}} />
        </div>
      ) : (
        <div style={{position: 'absolute', top: 1660, left: '50%', marginLeft: -85, width: 170, height: 170, borderRadius: 85, background: '#e8402f'}} />
      )}
    </div>
  );
};

/** The message thread from the unknown number: one photo arrives. */
const PHOTO_BUBBLE = {x: 40, y: 330, w: 600, h: 800};
const Thread: React.FC<{t: number}> = ({t}) => {
  const a = easeOut(clamp((t - cue.msg) / 0.3));
  return (
    <div style={{position: 'absolute', inset: 0, background: '#000', fontFamily: SANS}}>
      <StatusBar time="1:14" />
      <div style={{position: 'absolute', top: 80, left: 0, right: 0, height: 210, borderBottom: '2px solid #1c1c1e', textAlign: 'center'}}>
        <Avatar text="?" bg="#3a3a40" size={110} />
        <div style={{marginTop: 12, fontSize: 32, color: '#fff'}}>+66 9█ ███ ████</div>
        <div style={{fontSize: 26, color: '#8e8e93'}}>Unknown number</div>
      </div>
      <div style={{position: 'absolute', left: PHOTO_BUBBLE.x, top: PHOTO_BUBBLE.y, width: PHOTO_BUBBLE.w, height: PHOTO_BUBBLE.h, borderRadius: 34, background: '#16161a', opacity: a, transform: `translateY(${(1 - a) * 30}px)`}} />
      {a > 0.9 && <div style={{position: 'absolute', left: PHOTO_BUBBLE.x + 6, top: PHOTO_BUBBLE.y + PHOTO_BUBBLE.h + 10, fontSize: 24, color: '#8e8e93'}}>1:14 AM</div>}
    </div>
  );
};

// ============================================================== the film
export const HuaKhatFilm: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const t = frame / fps;
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    loadFonts().then(() => setFontsReady(true));
  }, []);
  const shot = shotAt(t);
  const phone = shot.set === 'phone';
  const black = shot.set === 'black';
  const inPhone = shot.id === 'message' || shot.id === 'photo';
  const cam = inPhone ? (shot.id === 'photo' ? cameraAt(t) : PHOTO_CAM) : cameraAt(t);
  const fade = easeInOut(clamp(t / 1.0));
  const close = ['holding', 'head', 'staring', 'soaked', 'died', 'lookup', 'lookback', 'froze', 'knocks', 'seep'].includes(shot.id);
  // the flash of the headlight on it (the reveal), and the bass hit on the last word
  const flash = shot.id === 'flash' || shot.id === 'realize' ? clamp(1 - Math.abs(t - cue.flash - 0.06) / 0.18) : 0;
  const sway = {x: Math.sin(t * 1.1) * 6 + Math.sin(t * 2.7) * 2, y: Math.sin(t * 0.9 + 1) * 5, r: Math.sin(t * 0.7) * 0.35};
  const rect = shot.id === 'message' ? PHOTO_BUBBLE : {x: 0, y: 0, w: width, h: height};
  const s = rect.w / width;
  const msgA = shot.id === 'message' ? easeOut(clamp((t - cue.msg) / 0.3)) : 1;
  // the photograph is shown slowly: it fades up from black over the first moment
  const photoA = shot.id === 'photo' ? easeOut(clamp((t - shotOf('photo').start) / 1.4)) : 1;
  const sceneT = inPhone ? L(43) : t;
  const sceneShot = inPhone ? 'photo' : shot.id;
  const sceneSet = inPhone ? 'house' : shot.set;
  const canvas = (
    <ThreeCanvas width={width} height={height} shadows dpr={1} gl={{antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'}} camera={{fov: 40, near: 0.03, far: 200}}>
      <CameraRig cam={cam} />
      <NewHair.Provider value={true}>
        <HuaKhatScene t={sceneT} shot={sceneShot} set={sceneSet} />
      </NewHair.Provider>
      <Post time={t} fade={phone ? 1 : fade} paint={0.9} grade={1} vignette={close ? 1.3 : 1.15} bloomStrength={0.6} bloomRadius={0.55} bloomThreshold={0.82} exposure={(sceneSet === 'house' ? 1.35 : 1.5) * (1 + flash * 0.8)} />
    </ThreeCanvas>
  );
  const nameShot = shots.find((x) => x.id === 'name')!;
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {fontsReady && !phone && !black && <AbsoluteFill>{canvas}</AbsoluteFill>}
      {fontsReady && phone && (
        <>
          <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, #14101a 0%, #000 70%)'}} />
          <AbsoluteFill style={{transform: `translate(${sway.x}px, ${sway.y - 150}px) rotate(${sway.r}deg) scale(0.8)`}}>
            <AbsoluteFill style={{borderRadius: 70, background: '#000', boxShadow: '0 0 0 14px #16171b, 0 0 0 16px #2a2b30, 0 0 160px rgba(150,120,170,0.18)'}} />
            <AbsoluteFill style={{borderRadius: 70, overflow: 'hidden'}}>
              {shot.id === 'ring' && <CallScreen t={t} incoming />}
              {shot.id === 'call' && <CallScreen t={t} incoming={false} />}
              {shot.id === 'message' && <Thread t={t} />}
              {inPhone && (shot.id === 'photo' || t > cue.msg) && (
                <div style={{position: 'absolute', left: rect.x, top: rect.y, width: rect.w, height: rect.h, overflow: 'hidden', borderRadius: shot.id === 'message' ? 34 : 0, opacity: msgA * photoA}}>
                  <div style={{position: 'absolute', left: 0, top: -(height * s - rect.h) / 2, width, height, transform: `scale(${s})`, transformOrigin: '0 0'}}>{canvas}</div>
                </div>
              )}
              {shot.id === 'photo' && (
                <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 200, background: 'linear-gradient(rgba(0,0,0,0.7), rgba(0,0,0,0))', fontFamily: SANS, color: '#fff', textAlign: 'center', paddingTop: 100, fontSize: 32, opacity: photoA}}>
                  Today 1:14 AM
                </div>
              )}
            </AbsoluteFill>
          </AbsoluteFill>
        </>
      )}
      {fontsReady && !black && (
        <>
          <Title t={t} />
          <Name t={t} />
        </>
      )}
      {fontsReady && (
        <Captions
          words={timings.words}
          emphasis={['head', 'holding', 'died', 'soaked', 'staring', 'nothing', 'closer', 'gone', 'bedroom', 'province', 'knocks', 'new', 'inside', 'behind', "niran's"]}
          accent={['head', 'holding', 'died', 'staring', 'gone', 'province', 'new', 'behind', "niran's"]}
          accentColor="#d42a2a"
          y={0.72}
          hidden={[[nameShot.start, nameShot.end - 0.02], [cue.cut, cue.end + 1]]}
          yAt={(tt) => (shotAt(tt).set === 'phone' ? 0.875 : 0.72)}
        />
      )}
      <Audio src={staticFile('huakhat/soundtrack.wav')} />
    </AbsoluteFill>
  );
};
