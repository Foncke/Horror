import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Captions} from '../../components/Captions';
import {loadFonts} from '../../lib/fonts';
import {clamp, easeInOut, easeOut, hash} from '../../lib/timeline';
import {CameraRig} from '../../three/Common';
import {Post} from '../../three/Post';
import {SpeakerScene} from './Scene';
import {ShotId, cameraAt, cue, isCctv, isPhone, shotAt, shotOf, timings} from './cues';

export const FPS = 60;
export const DURATION_FRAMES = Math.ceil(cue.end * FPS);

const SANS = '"Segoe UI", Arial, sans-serif';
const line = (i: number) => timings.lines[i];

// ============================================================== the security-camera look
const CctvOverlay: React.FC<{t: number; frame: number; shot: ShotId}> = ({t, frame, shot}) => {
  const seed = Math.floor(frame / 2); // the grain changes every 2 frames (never a single-frame flash)
  const live = shot === 'live';
  // the footage: Nov 30, 23:42 when he comes home; 23:47 when it comes in; the live feed: tonight
  let secs: number;
  if (live) secs = 3 * 3600 + 21 * 60 + Math.floor(t - shotOf('live').start);
  else if (shot === 'cctv1') secs = 23 * 3600 + 42 * 60 + 6 + Math.floor(t - shotOf('cctv1').start);
  else secs = 23 * 3600 + 47 * 60 + 2 + Math.floor(t - shotOf('cctv2').start);
  const hh = String(Math.floor(secs / 3600)).padStart(2, '0');
  const mm = String(Math.floor((secs % 3600) / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  const stamp = `${live ? '12-08-2026' : '11-30-2026'}  ${hh}:${mm}:${ss}`;
  const jump = shot === 'cctv2' ? clamp(1 - (t - shotOf('cctv2').start) / 1.2) : 0;
  const zoom = shot === 'cctvzoom' ? easeInOut(clamp(((t - shotOf('cctvzoom').start) / (shotOf('cctvzoom').end - shotOf('cctvzoom').start)) * 1.4)) : 0;
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <AbsoluteFill style={{background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.22) 0px, rgba(0,0,0,0.22) 2px, rgba(0,0,0,0) 2px, rgba(0,0,0,0) 5px)'}} />
      <svg width="100%" height="100%" style={{position: 'absolute', opacity: 0.18 + zoom * 0.12}}>
        <filter id={`n${seed}`}>
          <feTurbulence type="fractalNoise" baseFrequency={0.9} numOctaves={2} seed={seed % 97} />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#n${seed})`} />
      </svg>
      <AbsoluteFill style={{boxShadow: 'inset 0 0 220px rgba(0,0,0,0.85)'}} />
      <div style={{position: 'absolute', left: 60, top: 70, fontFamily: 'monospace', fontWeight: 700, fontSize: 40, color: 'rgba(240,240,232,0.92)', textShadow: '0 0 6px rgba(0,0,0,0.9)'}}>
        LIVING ROOM · CAM 1{live ? '' : '  ▶ PLAYBACK'}
      </div>
      <div style={{position: 'absolute', right: 64, top: 70, fontFamily: 'monospace', fontWeight: 700, fontSize: 40, color: 'rgba(240,240,232,0.92)', display: 'flex', alignItems: 'center', gap: 14}}>
        <div style={{width: 26, height: 26, borderRadius: 13, background: '#e02020', opacity: Math.floor(t * 1.2) % 2 ? 1 : 0.25}} />
        {live ? 'LIVE' : 'REC'}
      </div>
      <div style={{position: 'absolute', left: 60, bottom: 90, fontFamily: 'monospace', fontWeight: 700, fontSize: 38, color: 'rgba(240,240,232,0.92)', textShadow: '0 0 6px rgba(0,0,0,0.9)'}}>{stamp}</div>
      {zoom > 0.05 && <div style={{position: 'absolute', right: 64, bottom: 90, fontFamily: 'monospace', fontWeight: 700, fontSize: 38, color: 'rgba(240,240,232,0.92)'}}>ZOOM {(1 + zoom * 3).toFixed(1)}x</div>}
      {/* the jump in the footage: "+5:00" */}
      {jump > 0 && (
        <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', opacity: jump}}>
          <div style={{fontFamily: 'monospace', fontWeight: 700, fontSize: 64, color: '#f0f0e8', background: 'rgba(0,0,0,0.55)', padding: '10px 28px'}}>▶▶ +5:00</div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

// ============================================================== phone screens
const StatusBar: React.FC<{time: string; dark?: boolean}> = ({time, dark}) => (
  <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 70, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 54px', fontFamily: 'Inter', fontWeight: 700, fontSize: 30, color: dark ? '#111' : '#fff', zIndex: 5}}>
    <span>{time}</span>
    <span style={{display: 'flex', gap: 12, alignItems: 'center'}}>
      <span style={{display: 'flex', gap: 4, alignItems: 'flex-end'}}>
        {[10, 15, 20, 25].map((h) => (
          <span key={h} style={{width: 6, height: h, background: dark ? '#111' : '#fff', borderRadius: 2}} />
        ))}
      </span>
      <span style={{width: 50, height: 24, border: `3px solid ${dark ? '#111' : '#fff'}`, borderRadius: 7, padding: 2, boxSizing: 'border-box'}}>
        <span style={{display: 'block', width: '46%', height: '100%', background: dark ? '#111' : '#fff', borderRadius: 3}} />
      </span>
    </span>
  </div>
);

const Mark: React.FC<{on: number; children: React.ReactNode}> = ({on, children}) => (
  <span style={{background: `linear-gradient(90deg, rgba(224,48,42,0.35) ${on * 100}%, transparent ${on * 100}%)`, borderRadius: 6, padding: '0 6px', margin: '0 -6px'}}>{children}</span>
);

/** The voice assistant's activity history, the morning after: everything is there except 3 AM. */
const History: React.FC<{t: number}> = ({t}) => {
  const m1 = easeOut(clamp((t - line(8).start) / 0.5));
  const m2 = easeOut(clamp((t - line(9).start) / 0.4));
  const m3 = easeOut(clamp((t - line(10).start) / 0.4));
  const row = (time: string, text: string, i: number) => (
    <div key={i} style={{display: 'flex', alignItems: 'center', gap: 26, padding: '26px 0', borderBottom: '2px solid #ececf0'}}>
      <span style={{width: 64, height: 64, borderRadius: 32, background: '#e6eefc', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <span style={{width: 0, height: 0, borderLeft: '18px solid #2a7af0', borderTop: '11px solid transparent', borderBottom: '11px solid transparent', marginLeft: 6}} />
      </span>
      <span style={{flex: 1}}>
        <div style={{fontSize: 36, color: '#111'}}>{text}</div>
        <div style={{fontSize: 28, color: '#8a8a90', marginTop: 4}}>{time} · Bedroom Speaker</div>
      </span>
    </div>
  );
  return (
    <div style={{position: 'absolute', inset: 0, background: '#ffffff', fontFamily: SANS}}>
      <StatusBar time="7:48" dark />
      <div style={{position: 'absolute', top: 110, left: 50, right: 50}}>
        <div style={{fontFamily: 'Inter', fontWeight: 800, fontSize: 64, color: '#111'}}>Activity</div>
        <div style={{display: 'flex', gap: 16, marginTop: 26}}>
          <span style={{fontSize: 30, padding: '10px 24px', borderRadius: 30, background: '#111', color: '#fff'}}>All</span>
          <span style={{fontSize: 30, padding: '10px 24px', borderRadius: 30, background: '#f0f0f4', color: '#333'}}>
            <Mark on={m1}>Recordings: 0</Mark>
          </span>
          <span style={{fontSize: 30, padding: '10px 24px', borderRadius: 30, background: '#f0f0f4', color: '#333'}}>
            <Mark on={m2}>Commands: 0</Mark>
          </span>
        </div>
        <div style={{marginTop: 50, fontSize: 32, fontWeight: 700, color: '#555'}}>TODAY</div>
        <div style={{marginTop: 18, padding: '36px 30px', borderRadius: 24, background: '#f6f6f8', fontSize: 36, color: '#777', textAlign: 'center'}}>
          <Mark on={m3}>No activity</Mark>
        </div>
        <div style={{marginTop: 50, fontSize: 32, fontWeight: 700, color: '#555'}}>YESTERDAY</div>
        {row('11:52 PM', '"Set an alarm for 7 AM"', 0)}
        {row('10:14 PM', '"Play rain sounds"', 1)}
        {row('7:40 PM', '"What\'s the weather tomorrow?"', 2)}
        {row('6:02 PM', '"Add milk to my list"', 3)}
      </div>
    </div>
  );
};

const CallScreen: React.FC<{t: number}> = ({t}) => {
  const secs = Math.max(0, Math.floor(t - shotOf('call').start + 24));
  return (
    <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(#2b3a4e, #10151e 70%, #07090d)'}}>
      <StatusBar time="3:19" />
      <div style={{position: 'absolute', top: 230, width: '100%', textAlign: 'center'}}>
        <div style={{width: 220, height: 220, borderRadius: 110, margin: '0 auto', background: 'linear-gradient(#9aa6b6, #6a7686)', color: '#fff', fontFamily: 'Inter', fontWeight: 700, fontSize: 110, lineHeight: '220px'}}>D</div>
        <div style={{marginTop: 40, fontFamily: SANS, fontSize: 76, color: '#fff'}}>Dan</div>
        <div style={{marginTop: 10, fontFamily: SANS, fontSize: 36, color: 'rgba(255,255,255,0.65)'}}>00:{String(secs).padStart(2, '0')}</div>
      </div>
      <div style={{position: 'absolute', top: 820, width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, height: 120}}>
        {Array.from({length: 23}, (_, i) => {
          const a = 0.2 + 0.8 * hash(i * 7.3 + Math.floor(t * 15) * 1.7) * Math.sin(((i + 1) / 24) * Math.PI);
          return <span key={i} style={{width: 12, height: 8 + a * 110, borderRadius: 6, background: 'rgba(255,255,255,0.75)'}} />;
        })}
      </div>
      <div style={{position: 'absolute', top: 1140, left: 110, right: 110, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', rowGap: 70, justifyItems: 'center'}}>
        {['mute', 'keypad', 'speaker', 'add call', 'video', 'contacts'].map((l) => (
          <div key={l} style={{textAlign: 'center', fontFamily: SANS, fontSize: 28, color: '#fff'}}>
            <div style={{width: 160, height: 160, borderRadius: 80, background: 'rgba(255,255,255,0.16)', marginBottom: 14}} />
            {l}
          </div>
        ))}
      </div>
      <div style={{position: 'absolute', top: 1660, left: '50%', marginLeft: -85, width: 170, height: 170, borderRadius: 85, background: '#e8402f'}} />
    </div>
  );
};

/** The home-camera app: the live tile and the motion clips -- two, five minutes apart, the night it started. */
const CamApp: React.FC<{t: number}> = ({t}) => {
  const tap = clamp((t - shotOf('app').start - 0.9) / 0.25);
  const clip = (time: string, i: number, hot: boolean) => (
    <div key={i} style={{display: 'flex', alignItems: 'center', gap: 26, padding: '22px 0', borderBottom: '2px solid #1c1c1e'}}>
      <span style={{width: 210, height: 130, borderRadius: 16, background: 'linear-gradient(#3a3a3e, #1a1a1c)', position: 'relative', overflow: 'hidden', outline: hot && tap > 0 ? `4px solid rgba(61,139,255,${tap})` : 'none'}}>
        <span style={{position: 'absolute', left: 80, top: 40, width: 50, height: 70, borderRadius: '24px 24px 4px 4px', background: '#6a6a70'}} />
      </span>
      <span style={{flex: 1}}>
        <div style={{fontSize: 36, color: '#fff'}}>Motion · Living Room</div>
        <div style={{fontSize: 30, color: '#8e8e93', marginTop: 6}}>Nov 30 · {time}</div>
      </span>
    </div>
  );
  return (
    <div style={{position: 'absolute', inset: 0, background: '#000', fontFamily: SANS}}>
      <StatusBar time="3:20" />
      <div style={{position: 'absolute', top: 110, left: 50, right: 50}}>
        <div style={{fontFamily: 'Inter', fontWeight: 800, fontSize: 64, color: '#fff'}}>HomeCam</div>
        <div style={{marginTop: 30, height: 420, borderRadius: 26, background: 'linear-gradient(#2a2c30, #121214)', position: 'relative'}}>
          <span style={{position: 'absolute', left: 24, top: 22, fontFamily: 'Inter', fontWeight: 800, fontSize: 28, color: '#fff', background: '#e02020', padding: '4px 14px', borderRadius: 8}}>LIVE</span>
          <span style={{position: 'absolute', left: 24, bottom: 22, fontSize: 32, color: '#ddd'}}>Living Room</span>
        </div>
        <div style={{marginTop: 46, fontSize: 32, fontWeight: 700, color: '#8e8e93'}}>RECORDINGS</div>
        {clip('11:47 PM', 0, false)}
        {clip('11:42 PM', 1, true)}
        {clip('8:15 AM', 2, false)}
      </div>
    </div>
  );
};

/** The lock screen at night: connected to the speaker; then the new voice profile. */
const LockNotes: React.FC<{t: number; stage: 'connect' | 'notif'}> = ({t, stage}) => {
  const a = easeOut(clamp((t - shotOf('connect').start - 0.25) / 0.4));
  const b = stage === 'notif' ? easeOut(clamp((t - cue.notif) / 0.4)) : 0;
  const card = (title: string, body: string, color: string, k: number, top: number) => (
    <div style={{position: 'absolute', left: 40, right: 40, top, opacity: k, transform: `translateY(${(1 - k) * -60}px)`, background: 'rgba(40,40,44,0.92)', borderRadius: 40, padding: '28px 32px', boxSizing: 'border-box'}}>
      <div style={{display: 'flex', alignItems: 'center', gap: 18, fontFamily: SANS, fontSize: 28, color: '#aaa'}}>
        <span style={{width: 56, height: 56, borderRadius: 14, background: color}} />
        <span style={{fontFamily: 'Inter', fontWeight: 700, color: '#ddd'}}>{title}</span>
        <span style={{marginLeft: 'auto'}}>now</span>
      </div>
      <div style={{marginTop: 16, fontFamily: SANS, fontWeight: 700, fontSize: 40, color: '#fff'}}>{body}</div>
    </div>
  );
  return (
    <div style={{position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 50% 30%, #26324e 0%, #0d111c 60%, #05060a 100%)'}}>
      <StatusBar time="3:21" />
      <div style={{position: 'absolute', top: 190, width: '100%', textAlign: 'center', fontFamily: 'Inter', fontWeight: 700, fontSize: 36, color: 'rgba(255,255,255,0.85)'}}>Monday, December 8</div>
      <div style={{position: 'absolute', top: 230, width: '100%', textAlign: 'center', fontFamily: 'Inter', fontWeight: 800, fontSize: 230, color: 'rgba(255,255,255,0.92)', letterSpacing: -6}}>3:21</div>
      {card('BLUETOOTH', 'Connected to "Bedroom Speaker"', '#3d8bff', a, 560)}
      {stage === 'notif' && (
        <div style={{position: 'absolute', left: 40, right: 40, top: 800, opacity: b, transform: `translateY(${(1 - b) * -60}px)`, background: 'rgba(40,40,44,0.92)', borderRadius: 40, padding: '28px 32px', boxSizing: 'border-box'}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 18, fontFamily: SANS, fontSize: 28, color: '#aaa'}}>
            <span style={{width: 56, height: 56, borderRadius: 14, background: '#2a7af0'}} />
            <span style={{fontFamily: 'Inter', fontWeight: 700, color: '#ddd'}}>HEARTH</span>
            <span style={{marginLeft: 'auto'}}>now</span>
          </div>
          <div style={{marginTop: 16, fontFamily: SANS, fontWeight: 700, fontSize: 44, color: '#fff'}}>New voice profile detected</div>
          <div style={{marginTop: 10, fontFamily: SANS, fontSize: 34, color: '#ccc'}}>Voice profiles on this home:</div>
          <div style={{marginTop: 14, display: 'flex', gap: 16}}>
            {['Ryan', 'Ryan'].map((n, i) => (
              <span key={i} style={{fontFamily: SANS, fontSize: 36, color: '#fff', background: i ? 'rgba(224,48,42,0.45)' : 'rgba(255,255,255,0.14)', padding: '10px 24px', borderRadius: 30}}>
                {n}
                {i ? ' (new)' : ''}
              </span>
            ))}
          </div>
        </div>
      )}
      <div style={{position: 'absolute', bottom: 46, left: '50%', marginLeft: -140, width: 280, height: 10, borderRadius: 5, background: 'rgba(255,255,255,0.8)'}} />
    </div>
  );
};

// ============================================================== the film
export const SpeakerFilm: React.FC = () => {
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
  const phone = isPhone(shot.id);
  const cctv = isCctv(shot.id);
  const sway = {x: Math.sin(t * 1.1) * 6 + Math.sin(t * 2.7) * 2, y: Math.sin(t * 0.9 + 1) * 5, r: Math.sin(t * 0.7) * 0.35};
  // a slow push in on the long activity screen
  const pushIn = shot.id === 'history' ? 0.06 * easeInOut(clamp((t - shot.start) / (shot.end - shot.start))) : 0;
  const phoneTf = `translate(${sway.x}px, ${sway.y - 150}px) rotate(${sway.r}deg) scale(${0.8 + pushIn})`;
  const fade = easeInOut(clamp(t / 1.0));
  const close = ['speaker', 'push', 'said', 'pretend', 'grab', 'off'].includes(shot.id);
  const endA = easeOut(clamp((t - cue.cut - 0.5) / 0.6));
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {fontsReady && !black && !phone && (
        <AbsoluteFill style={{filter: cctv ? 'grayscale(1) contrast(1.18) brightness(1.05) blur(0.5px)' : undefined}}>
          <ThreeCanvas width={width} height={height} shadows dpr={1} gl={{antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'}} camera={{fov: 40, near: 0.02, far: 200}}>
            <CameraRig cam={cam} />
            <SpeakerScene t={t} shot={shot.id} set={shot.set} />
            <Post time={t} fade={fade} vignette={close ? 1.25 : 1.12} bloomStrength={close ? 0.7 : 0.55} bloomRadius={0.6} bloomThreshold={0.86} exposure={shot.id === 'tired' ? 1.15 : cctv ? 1.25 : 1.5} tint={[0.88, 0.95, 1.12]} tintAmount={cctv || shot.id === 'tired' ? 0 : 0.35} />
          </ThreeCanvas>
          {cctv && <CctvOverlay t={t} frame={frame} shot={shot.id} />}
        </AbsoluteFill>
      )}
      {fontsReady && phone && (
        <>
          <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, #121624 0%, #000 70%)'}} />
          <AbsoluteFill style={{transform: phoneTf}}>
            <AbsoluteFill style={{borderRadius: 70, background: '#000', boxShadow: '0 0 0 14px #16171b, 0 0 0 16px #2a2b30, 0 0 160px rgba(120,150,220,0.22)'}} />
            <AbsoluteFill style={{borderRadius: 70, overflow: 'hidden'}}>
              {shot.id === 'history' && <History t={t} />}
              {shot.id === 'call' && <CallScreen t={t} />}
              {shot.id === 'app' && <CamApp t={t} />}
              {shot.id === 'connect' && <LockNotes t={t} stage="connect" />}
              {shot.id === 'notif' && <LockNotes t={t} stage="notif" />}
            </AbsoluteFill>
          </AbsoluteFill>
        </>
      )}
      {fontsReady && black && (
        <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', padding: '0 90px', opacity: endA}}>
          <div style={{fontFamily: 'Oswald', fontWeight: 700, fontSize: 96, lineHeight: 1.18, color: '#efe9de', textAlign: 'center', letterSpacing: '0.04em'}}>
            YOU ARE <span style={{color: '#d0241a'}}>NOT THE ONLY ONE</span> LIVING THERE.
          </div>
        </AbsoluteFill>
      )}
      {fontsReady && !black && (
        <Captions
          words={timings.words}
          emphasis={['sleeping', 'alone', 'nobody', 'nothing', 'pretending', "can't", 'unplugged', 'continued', 'off?', 'second', 'here', 'exactly', 'never', 'profile', 'pretend']}
          accent={['sleeping', 'pretending', "can't", 'continued', 'second', 'here', 'exactly', 'never', 'profile', 'anymore']}
          accentColor="#e0302a"
          y={0.72}
          yAt={(tt) => (isPhone(shotAt(tt).id) ? 0.875 : isCctv(shotAt(tt).id) ? 0.74 : 0.72)}
        />
      )}
      <Audio src={staticFile('speaker/soundtrack.wav')} />
    </AbsoluteFill>
  );
};
