import React from 'react';
import {Composition} from 'remotion';
import {DURATION_FRAMES, FPS, Room414} from './videos/room414/Room414';
import {DURATION_FRAMES as KRASUE_FRAMES, FPS as KRASUE_FPS, KrasueFilm} from './videos/krasue/KrasueFilm';
import {DURATION_FRAMES as PHI_POP_FRAMES, FPS as PHI_POP_FPS, PhiPop} from './videos/phipop/PhiPop';
import {DURATION_FRAMES as FOUND_YOU_FRAMES, FPS as FOUND_YOU_FPS, FoundYou} from './videos/foundyou/FoundYou';
import {DURATION_FRAMES as SEVENTEEN_FRAMES, FPS as SEVENTEEN_FPS, Seventeen} from './videos/seventeen/Seventeen';
import {DURATION_FRAMES as UMB_FRAMES, FPS as UMB_FPS, UnderMyBed} from './videos/sister/UnderMyBed';
import {DURATION_FRAMES as SU_FRAMES, FPS as SU_FPS, StillUpstairs} from './videos/grandma/StillUpstairs';
import {DURATION_FRAMES as IMW_FRAMES, FPS as IMW_FPS, InsideMyWalls} from './videos/walls/InsideMyWalls';
import {DURATION_FRAMES as NS_FRAMES, FPS as NS_FPS, NightShift} from './videos/gasstation/NightShift';
import {DURATION_FRAMES as NCA_FRAMES, FPS as NCA_FPS, NeverCampAlone} from './videos/tent/NeverCampAlone';
import {DURATION_FRAMES as MIR_FRAMES, FPS as MIR_FPS, MirrorFilm} from './videos/mirror/Mirror';
import {DURATION_FRAMES as NEWS_FRAMES, FPS as NEWS_FPS, NewsFilm} from './videos/news/News';
import {DURATION_FRAMES as PRET_FRAMES, FPS as PRET_FPS, PretFilm} from './videos/pret/PretFilm';
import {DURATION_FRAMES as PHOTO_FRAMES, FPS as PHOTO_FPS, PhotoFilm} from './videos/photo/PhotoFilm';
import {DURATION_FRAMES as SPK_FRAMES, FPS as SPK_FPS, SpeakerFilm} from './videos/speaker/SpeakerFilm';
import {DURATION_FRAMES as HK_FRAMES, FPS as HK_FPS, HuaKhatFilm} from './videos/huakhat/HuaKhatFilm';
import {DURATION_FRAMES as LH_FRAMES, FPS as LH_FPS, LastHouseFilm} from './videos/lasthouse/LastHouseFilm';
import {DURATION_FRAMES as UP_FRAMES, FPS as UP_FPS, UpstairsFilm} from './videos/upstairs/UpstairsFilm';
import {DURATION_FRAMES as NL_FRAMES, FPS as NL_FPS, NeverLeftFilm} from './videos/neverleft/NeverLeftFilm';
import {DURATION_FRAMES as NT_FRAMES, FPS as NT_FPS, NangTani} from './videos/nangtani/NangTani';
import {DURATION_FRAMES as THREE_AM_FRAMES, FPS as THREE_AM_FPS, ThreeAM} from './videos/3am/ThreeAM';

export const Root: React.FC = () => (
  <>
    <Composition id="Room414" component={Room414} durationInFrames={DURATION_FRAMES} fps={FPS} width={1080} height={1920} />
    <Composition id="ThreeAM" component={ThreeAM} durationInFrames={THREE_AM_FRAMES} fps={THREE_AM_FPS} width={1080} height={1920} />
    <Composition id="FoundYou" component={FoundYou} durationInFrames={FOUND_YOU_FRAMES} fps={FOUND_YOU_FPS} width={1080} height={1920} />
    <Composition id="PhiPop" component={PhiPop} durationInFrames={PHI_POP_FRAMES} fps={PHI_POP_FPS} width={1080} height={1920} />
    <Composition id="Krasue" component={KrasueFilm} durationInFrames={KRASUE_FRAMES} fps={KRASUE_FPS} width={1080} height={1920} />
    <Composition id="Seventeen" component={Seventeen} durationInFrames={SEVENTEEN_FRAMES} fps={SEVENTEEN_FPS} width={1080} height={1920} />
    <Composition id="UnderMyBed" component={UnderMyBed} durationInFrames={UMB_FRAMES} fps={UMB_FPS} width={1080} height={1920} />
    <Composition id="StillUpstairs" component={StillUpstairs} durationInFrames={SU_FRAMES} fps={SU_FPS} width={1080} height={1920} />
    <Composition id="NightShift" component={NightShift} durationInFrames={NS_FRAMES} fps={NS_FPS} width={1080} height={1920} />
    <Composition id="NangTani" component={NangTani} durationInFrames={NT_FRAMES} fps={NT_FPS} width={1080} height={1920} />
    <Composition id="InsideMyWalls" component={InsideMyWalls} durationInFrames={IMW_FRAMES} fps={IMW_FPS} width={1080} height={1920} />
    <Composition id="NeverCampAlone" component={NeverCampAlone} durationInFrames={NCA_FRAMES} fps={NCA_FPS} width={1080} height={1920} />
    <Composition id="Mirror" component={MirrorFilm} durationInFrames={MIR_FRAMES} fps={MIR_FPS} width={1080} height={1920} />
    <Composition id="NewsTomorrow" component={NewsFilm} durationInFrames={NEWS_FRAMES} fps={NEWS_FPS} width={1080} height={1920} />
    <Composition id="Pret" component={PretFilm} durationInFrames={PRET_FRAMES} fps={PRET_FPS} width={1080} height={1920} />
    <Composition id="FifthPerson" component={PhotoFilm} durationInFrames={PHOTO_FRAMES} fps={PHOTO_FPS} width={1080} height={1920} />
    <Composition id="SmartSpeaker" component={SpeakerFilm} durationInFrames={SPK_FRAMES} fps={SPK_FPS} width={1080} height={1920} />
    <Composition id="NeverLeft" component={NeverLeftFilm} durationInFrames={NL_FRAMES} fps={NL_FPS} width={1080} height={1920} />
    <Composition id="LastHouse" component={LastHouseFilm} durationInFrames={LH_FRAMES} fps={LH_FPS} width={1080} height={1920} />
    <Composition id="NoUpstairs" component={UpstairsFilm} durationInFrames={UP_FRAMES} fps={UP_FPS} width={1080} height={1920} />
    <Composition id="HuaKhat" component={HuaKhatFilm} durationInFrames={HK_FRAMES} fps={HK_FPS} width={1080} height={1920} />
  </>
);
