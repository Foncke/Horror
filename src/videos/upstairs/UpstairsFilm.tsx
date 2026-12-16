import {Audio} from '@remotion/media';
import {ThreeCanvas} from '@remotion/three';
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Captions} from '../../components/Captions';
import {loadFonts} from '../../lib/fonts';
import {clamp, easeInOut, easeOut, hash} from '../../lib/timeline';
import {CameraRig} from '../../three/Common';
import {Post} from '../../three/Post';
import {UpstairsScene, mumPhotoURL} from './Scene';
import {L, LE, cameraAt, cue, shotAt, timings} from './cues';

export const FPS = 60;
export const DURATION_FRAMES = Math.ceil(cue.end * FPS);
const SANS = '"Segoe UI", Arial, sans-serif';

// ============================================================== the phone
const StatusBar: React.FC<{time: string}> = ({time}) => (
  <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 70, display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 54px', fontFamily: 'Inter', fontWeight: 700, fontSize: 30, color: '#fff', zIndex: 5}}>
    <span>{time}</span>
    <span style={{display: 'flex', gap: 12, alignItems: 'center'}}>
      <span style={{display: 'flex', gap: 4, alignItems: 'flex-end'}}>
        {[10, 15, 20, 25].map((h, i) => (
          <span key={h} style={{width: 6, height: h, background: '#fff', borderRadius: 2, opacity: i < 1 ? 1 : 0.3}} />
        ))}
      </span>
      <span style={{width: 50, height: 24, border: '3px solid #fff', borderRadius: 7, padding: 2, boxSizing: 'border-box'}}>
        <span style={{display: 'block', width: '30%', height: '100%', background: '#fff', borderRadius: 3}} />
      </span>
    </span>
  </div>
);

/** MUM calling, then the call: a timer that keeps running and her voice as a waveform when she speaks. */
const CallScreen: React.FC<{t: number; incoming?: boolean; talking: number}> = ({t, incoming, talking}) => {
  const secs = Math.max(0, Math.floor(t - cue.answer));
  return (
    <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(#2e3440, #11141a 70%, #07080a)'}}>
      <StatusBar time="3:07" />
      <div style={{position: 'absolute', top: 230, width: '100%', textAlign: 'center'}}>
        <div style={{width: 220, height: 220, borderRadius: 110, margin: '0 auto', backgroundImage: `url(${mumPhotoURL()})`, backgroundSize: '190%', backgroundPosition: '50% 40%', boxShadow: '0 0 0 4px rgba(255,255,255,0.12)'}} />
        <div style={{marginTop: 40, fontFamily: SANS, fontSize: 84, color: '#fff', letterSpacing: 2}}>MUM</div>
        <div style={{marginTop: 10, fontFamily: SANS, fontSize: 36, color: 'rgba(255,255,255,0.65)'}}>{incoming ? 'mobile · calling…' : `00:${String(secs).padStart(2, '0')}`}</div>
      </div>
      {!incoming && (
        <div style={{position: 'absolute', top: 820, width: '100%', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, height: 140}}>
          {Array.from({length: 23}, (_, i) => {
            const a = 0.06 + talking * 0.9 * hash(i * 7.3 + Math.floor(t * 15) * 1.7) * Math.sin(((i + 1) / 24) * Math.PI);
            return <span key={i} style={{width: 12, height: 8 + a * 120, borderRadius: 6, background: 'rgba(255,255,255,0.75)'}} />;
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

// ============================================================== the film
export const UpstairsFilm: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const t = frame / fps;
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    loadFonts().then(() => setFontsReady(true));
  }, []);
  const shot = shotAt(t);
  const cam = cameraAt(t);
  const phone = shot.set === 'phone';
  const black = shot.set === 'black';
  const fade = easeInOut(clamp(t / 1.0));
  const titleA = easeOut(clamp((t - 0.5) / 0.9)) * (1 - easeInOut(clamp((t - 4.6) / 0.8)));
  const talking = t > L(26) && t < LE(26) ? 1 : 0;
  const sway = {x: Math.sin(t * 1.1) * 6 + Math.sin(t * 2.7) * 2, y: Math.sin(t * 0.9 + 1) * 5, r: Math.sin(t * 0.7) * 0.35};
  const outside = shot.id === 'house' || shot.id === 'outside' || shot.id === 'roof' || shot.id === 'lawn';
  return (
    <AbsoluteFill style={{backgroundColor: '#000'}}>
      {fontsReady && !phone && !black && (
        <ThreeCanvas width={width} height={height} shadows dpr={1} gl={{antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance'}} camera={{fov: 40, near: 0.02, far: 160}}>
          <CameraRig cam={cam} />
          <UpstairsScene t={t} shot={shot.id} />
          <Post time={t} fade={fade} vignette={1.2} bloomStrength={0.55} bloomRadius={0.6} bloomThreshold={0.85} exposure={outside ? 1.6 : 1.55} tint={outside ? [0.85, 0.93, 1.15] : [1.04, 0.98, 0.92]} tintAmount={0.25} />
        </ThreeCanvas>
      )}
      {fontsReady && phone && (
        <>
          <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 45%, #10141c 0%, #000 70%)'}} />
          <AbsoluteFill style={{transform: `translate(${sway.x}px, ${sway.y - 150}px) rotate(${sway.r}deg) scale(0.8)`}}>
            <AbsoluteFill style={{borderRadius: 70, background: '#000', boxShadow: '0 0 0 14px #16171b, 0 0 0 16px #2a2b30, 0 0 160px rgba(120,150,220,0.2)'}} />
            <AbsoluteFill style={{borderRadius: 70, overflow: 'hidden'}}>
              <CallScreen t={t} incoming={shot.id === 'ring'} talking={talking} />
            </AbsoluteFill>
          </AbsoluteFill>
        </>
      )}
      {fontsReady && titleA > 0 && (
        <AbsoluteFill style={{alignItems: 'center', paddingTop: 300, opacity: titleA}}>
          <div style={{fontFamily: 'Oswald', fontWeight: 700, fontSize: 104, lineHeight: 1.08, color: '#ece6da', textAlign: 'center', letterSpacing: '0.05em', textShadow: '0 0 40px rgba(0,0,0,0.9)'}}>
            THERE IS NO
            <br />
            <span style={{color: '#d0241a'}}>UPSTAIRS</span>
          </div>
        </AbsoluteFill>
      )}
      {fontsReady && (
        <Captions
          words={timings.words}
          emphasis={['upstairs', 'name', 'his', 'dead', 'mum', 'door', 'outside', 'behind', 'alone', 'answered']}
          accent={['upstairs', 'dead', 'mum?', 'door.', 'outside', 'behind']}
          accentColor="#e0302a"
          y={0.72}
          yAt={(tt) => (shotAt(tt).set === 'phone' ? 0.875 : 0.72)}
          hidden={[[cue.black, cue.end + 1]]}
        />
      )}
      <Audio src={staticFile('upstairs/soundtrack.wav')} />
    </AbsoluteFill>
  );
};
