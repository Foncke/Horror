import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Captions} from '../../components/Captions';
import {loadFonts} from '../../lib/fonts';
import {clamp, easeInOut, easeOut, hash} from '../../lib/timeline';
import {CameraRig} from '../../three/Common';
import {Post} from '../../three/Post';
import {LastHouseScene} from './Scene';
import {CANVAS_IN_PHONE, L, LE, PHONE_LINES, ShotId, cameraAt, cue, shotAt, shotOf, timings} from './cues';

export const FPS = 60;
export const DURATION_FRAMES = Math.ceil(cue.end * FPS);
const SANS = '"Segoe UI", Arial, sans-serif';

// ============================================================== phone screens
const StatusBar: React.FC<{time: string; dark?: boolean}> = ({time, dark}) => (
  <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 70, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 54px', fontFamily: 'Inter', fontWeight: 700, fontSize: 30, color: dark ? '#111' : '#fff', zIndex: 5}}>
    <span>{time}</span>
    <span style={{display: 'flex', gap: 12, alignItems: 'center'}}>
      <span style={{display: 'flex', gap: 4, alignItems: 'flex-end'}}>
        {[10, 15, 20, 25].map((h, i) => (
          <span key={h} style={{width: 6, height: h, background: dark ? '#111' : '#fff', borderRadius: 2, opacity: i < 2 ? 1 : 0.35}} />
        ))}
      </span>
      <span style={{width: 50, height: 24, border: `3px solid ${dark ? '#111' : '#fff'}`, borderRadius: 7, padding: 2, boxSizing: 'border-box'}}>
        <span style={{display: 'block', width: '22%', height: '100%', background: '#e04030', borderRadius: 3}} />
      </span>
    </span>
  </div>
);

/** A message thread: a header (who), then bubbles that arrive at their times. */
const Thread: React.FC<{t: number; who: string; sub: string; time: string; bubbles: {at: number; text?: string; photo?: boolean; mine?: boolean}[]; tint?: string; typing?: [number, number]}> = ({t, who, sub, time, bubbles, tint = '#2a2a2e', typing}) => (
  <div style={{position: 'absolute', inset: 0, background: '#000', fontFamily: SANS}}>
    <StatusBar time={time} />
    <div style={{position: 'absolute', top: 80, left: 0, right: 0, height: 200, borderBottom: '2px solid #1c1c1e', textAlign: 'center'}}>
      <div style={{width: 110, height: 110, borderRadius: 55, margin: '0 auto', background: tint, color: '#fff', fontFamily: 'Inter', fontWeight: 700, fontSize: 52, lineHeight: '110px'}}>{who === 'Unknown' ? '?' : who[0]}</div>
      <div style={{marginTop: 14, fontSize: 34, color: '#fff'}}>{who}</div>
      <div style={{fontSize: 26, color: '#8e8e93'}}>{sub}</div>
    </div>
    <div style={{position: 'absolute', top: 320, left: 40, right: 40, display: 'flex', flexDirection: 'column', gap: 22}}>
      {bubbles.map((b, i) => {
        const a = easeOut(clamp((t - b.at) / 0.25));
        if (a <= 0) return null;
        return (
          <div key={i} style={{alignSelf: b.mine ? 'flex-end' : 'flex-start', opacity: a, transform: `translateY(${(1 - a) * 30}px) scale(${0.9 + 0.1 * a})`, transformOrigin: b.mine ? 'right bottom' : 'left bottom'}}>
            {b.photo ? (
              <div style={{width: 560, height: 746, borderRadius: 34, background: '#111'}} />
            ) : (
              <div style={{maxWidth: 760, padding: '26px 34px', borderRadius: 44, background: b.mine ? '#2f7bf6' : '#26262a', color: '#fff', fontSize: 46, lineHeight: 1.25}}>{b.text}</div>
            )}
            {b.mine && <div style={{textAlign: 'right', fontSize: 24, color: '#8e8e93', marginTop: 8}}>Delivered</div>}
          </div>
        );
      })}
      {typing && t > typing[0] && t < typing[1] && (
        <div style={{alignSelf: 'flex-start', padding: '28px 34px', borderRadius: 44, background: '#26262a', display: 'flex', gap: 12}}>
          {[0, 1, 2].map((k) => (
            <span key={k} style={{width: 18, height: 18, borderRadius: 9, background: '#8e8e93', opacity: 0.4 + 0.6 * Math.max(0, Math.sin(t * 7 - k * 0.9))}} />
          ))}
        </div>
      )}
    </div>
  </div>
);
/** Where the photo bubble sits in the 'sent' thread (screen px inside the phone). */
const BUBBLE = {x: 1080 - 40 - 560, y: 320, w: 560, h: 746};

const CallScreen: React.FC<{t: number; who: string; state: string; start: number; hot?: boolean; incoming?: boolean}> = ({t, who, state, start, hot, incoming}) => {
  const secs = Math.max(0, Math.floor(t - start));
  return (
    <div style={{position: 'absolute', inset: 0, background: hot ? 'linear-gradient(#4a1414, #160606 70%, #050101)' : 'linear-gradient(#2e3440, #11141a 70%, #07080a)'}}>
      <StatusBar time="3:41" />
      <div style={{position: 'absolute', top: 230, width: '100%', textAlign: 'center'}}>
        <div style={{width: 220, height: 220, borderRadius: 110, margin: '0 auto', background: 'linear-gradient(#7a8a6a, #4a5a3a)', color: '#fff', fontFamily: 'Inter', fontWeight: 700, fontSize: 110, lineHeight: '220px'}}>{who[0]}</div>
        <div style={{marginTop: 40, fontFamily: SANS, fontSize: 76, color: '#fff'}}>{who}</div>
        <div style={{marginTop: 10, fontFamily: SANS, fontSize: 36, color: hot ? '#ff8a7a' : 'rgba(255,255,255,0.65)'}}>{state || `00:${String(secs).padStart(2, '0')}`}</div>
      </div>
      {!incoming && (
        <div style={{position: 'absolute', top: 820, width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, height: 140}}>
          {Array.from({length: 23}, (_, i) => {
            const a = (hot ? 0.6 : 0.15) + (hot ? 0.4 : 0.5) * hash(i * 7.3 + Math.floor(t * 15) * 1.7) * Math.sin(((i + 1) / 24) * Math.PI);
            return <span key={i} style={{width: 12, height: 8 + a * 120, borderRadius: 6, background: hot ? '#ff5040' : 'rgba(255,255,255,0.7)'}} />;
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

const Ended: React.FC = () => (
  <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(#2e3440, #11141a 70%, #07080a)'}}>
    <StatusBar time="3:42" />
    <div style={{position: 'absolute', top: 230, width: '100%', textAlign: 'center'}}>
      <div style={{width: 220, height: 220, borderRadius: 110, margin: '0 auto', background: 'linear-gradient(#7a8a6a, #4a5a3a)', color: '#fff', fontFamily: 'Inter', fontWeight: 700, fontSize: 110, lineHeight: '220px', opacity: 0.6}}>M</div>
      <div style={{marginTop: 40, fontFamily: SANS, fontSize: 76, color: '#fff', opacity: 0.7}}>Mark</div>
      <div style={{marginTop: 10, fontFamily: SANS, fontSize: 40, color: '#ff453a'}}>Call Ended</div>
    </div>
  </div>
);

/** The front camera: the viewfinder chrome over the live view; a white flash when he takes it. */
const CameraChrome: React.FC<{t: number}> = ({t}) => {
  const flash = clamp(1 - Math.abs(t - cue.snap - 0.04) / 0.1);
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 220, background: 'rgba(0,0,0,0.75)'}} />
      <div style={{position: 'absolute', bottom: 0, left: 0, right: 0, height: 380, background: 'rgba(0,0,0,0.75)'}} />
      <div style={{position: 'absolute', top: 150, width: '100%', textAlign: 'center', fontFamily: SANS, fontSize: 30, color: '#ffd60a', letterSpacing: 2}}>NIGHT 3s</div>
      <div style={{position: 'absolute', bottom: 290, width: '100%', display: 'flex', justifyContent: 'center', gap: 50, fontFamily: SANS, fontSize: 30, color: '#fff'}}>
        <span style={{opacity: 0.6}}>VIDEO</span>
        <span style={{color: '#ffd60a'}}>PHOTO</span>
        <span style={{opacity: 0.6}}>PORTRAIT</span>
      </div>
      <div style={{position: 'absolute', bottom: 90, left: '50%', marginLeft: -80, width: 160, height: 160, borderRadius: 80, border: '8px solid #fff', boxSizing: 'border-box'}}>
        <div style={{position: 'absolute', inset: 10, borderRadius: 70, background: '#fff', transform: `scale(${1 - 0.12 * flash})`}} />
      </div>
      <AbsoluteFill style={{background: '#fff', opacity: flash * 0.9}} />
    </AbsoluteFill>
  );
};

// ============================================================== the film
export const LastHouseFilm: React.FC = () => {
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
  const inPhone = CANVAS_IN_PHONE.includes(shot.id);
  // the photo and the photo in the thread are the moment he took it (the flash)
  const st = shot.id === 'photo' || shot.id === 'sent' ? cue.snap + 0.04 : t;
  const cam = cameraAt(t);
  const fade = easeInOut(clamp(t / 1.2));
  const close = ['myself', 'face', 'expression', 'reflection', 'notme', 'shout', 'dont', 'haircut'].includes(shot.id);
  const shake = shot.id === 'scream' ? 1 : 0;
  const sway = {x: Math.sin(t * 1.1) * 6 + Math.sin(t * 2.7) * 2 + shake * (hash(Math.floor(t * 30)) - 0.5) * 18, y: Math.sin(t * 0.9 + 1) * 5 + shake * (hash(Math.floor(t * 30) + 7) - 0.5) * 18, r: Math.sin(t * 0.7) * 0.35};
  const titleA = easeOut(clamp((t - 0.6) / 0.9)) * (1 - easeInOut(clamp((t - 5.2) / 0.8)));
  // the canvas inside the phone: the whole screen (the camera, the photo) or the photo bubble in the thread
  const rect = shot.id === 'sent' ? BUBBLE : {x: 0, y: 0, w: width, h: height};
  const s = rect.w / width;
  const canvas = (
    <ThreeCanvas width={width} height={height} shadows dpr={1} gl={{antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'}} camera={{fov: 40, near: 0.02, far: 160}}>
      <CameraRig cam={cam} />
      <LastHouseScene t={st} shot={shot.id} />
      <Post time={t} fade={phone ? 1 : fade} vignette={close ? 1.3 : 1.15} bloomStrength={0.5} bloomRadius={0.6} bloomThreshold={0.86} exposure={inPhone ? 1.6 : 1.7} tint={[0.86, 0.94, 1.14]} tintAmount={0.3} />
    </ThreeCanvas>
  );
  const sentAt = shotOf('sent').start + 0.2;
  const hidden: [number, number][] = [...PHONE_LINES.map((i) => [L(i) - 0.1, LE(i) + 0.35] as [number, number])];
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {fontsReady && !phone && !black && <AbsoluteFill>{canvas}</AbsoluteFill>}
      {fontsReady && phone && (
        <>
          <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, #10141c 0%, #000 70%)'}} />
          <AbsoluteFill style={{transform: `translate(${sway.x}px, ${sway.y - 150}px) rotate(${sway.r}deg) scale(0.8)`}}>
            <AbsoluteFill style={{borderRadius: 70, background: '#000', boxShadow: '0 0 0 14px #16171b, 0 0 0 16px #2a2b30, 0 0 160px rgba(120,150,220,0.2)'}} />
            <AbsoluteFill style={{borderRadius: 70, overflow: 'hidden'}}>
              {shot.id === 'message' && <Thread t={t} who="Unknown" sub="+1 (555) 013-3333" time="3:34" bubbles={[{at: cue.text1, text: 'Why won’t you let me in?'}]} tint="#3a3a40" />}
              {shot.id === 'call' && <CallScreen t={t} who="Mark" state="calling…" start={0} />}
              {shot.id === 'sent' && <Thread t={t} who="Mark" sub="Brother" time="3:40" bubbles={[{at: sentAt, photo: true, mine: true}]} tint="#4a5a3a" />}
              {shot.id === 'callback' && <CallScreen t={t} who="Mark" state="incoming call…" start={0} incoming />}
              {shot.id === 'scream' && <CallScreen t={t} who="Mark" state="" start={shotOf('callback').start - 2} hot />}
              {shot.id === 'ended' && <Ended />}
              {shot.id === 'final' && <Thread t={t} who="My Number" sub="+1 (555) 014-7781 · this phone" time="3:42" bubbles={[{at: cue.text2, text: 'Thank you for letting me wear your face.'}]} tint="#5a2a2a" typing={[L(42) - 0.1, cue.text2]} />}
              {inPhone && (shot.id !== 'sent' || t > sentAt) && (
                <div style={{position: 'absolute', left: rect.x, top: rect.y, width: rect.w, height: rect.h, overflow: 'hidden', borderRadius: shot.id === 'sent' ? 34 : 0, opacity: shot.id === 'sent' ? easeOut(clamp((t - sentAt) / 0.25)) : 1}}>
                  <div style={{position: 'absolute', left: 0, top: -(height * s - rect.h) / 2, width, height, transform: `scale(${s})`, transformOrigin: '0 0'}}>{canvas}</div>
                </div>
              )}
              {shot.id === 'selfie' && <CameraChrome t={t} />}
              {shot.id === 'photo' && (
                <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 200, background: 'linear-gradient(rgba(0,0,0,0.7), rgba(0,0,0,0))', fontFamily: SANS, color: '#fff', textAlign: 'center', paddingTop: 100, fontSize: 32}}>
                  Today 3:40 AM
                </div>
              )}
            </AbsoluteFill>
          </AbsoluteFill>
        </>
      )}
      {fontsReady && titleA > 0 && (
        <AbsoluteFill style={{alignItems: 'center', paddingTop: 300, opacity: titleA}}>
          <div style={{fontFamily: 'Oswald', fontWeight: 700, fontSize: 86, lineHeight: 1.12, color: '#ece6da', textAlign: 'center', letterSpacing: '0.05em', textShadow: '0 0 40px rgba(0,0,0,0.9)'}}>
            THE LAST HOUSE
            <br />
            ON THE <span style={{color: '#d0241a'}}>STREET</span>
          </div>
        </AbsoluteFill>
      )}
      {fontsReady && (
        <Captions
          words={timings.words}
          emphasis={['myself', 'alone', 'face', 'turn', 'behind', 'nobody', "wasn't", 'door', 'out', 'yours', 'leave']}
          accent={['myself', 'alone', 'behind', "wasn't", 'leave']}
          accentColor="#e0302a"
          y={0.72}
          hidden={hidden}
          yAt={(tt) => (shotAt(tt).set === 'phone' ? 0.875 : shotAt(tt).set === 'black' ? 0.5 : 0.72)}
        />
      )}
      <Audio src={staticFile('lasthouse/soundtrack.wav')} />
    </AbsoluteFill>
  );
};
export type {ShotId};
