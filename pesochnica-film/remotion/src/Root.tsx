import React from 'react';
import {AbsoluteFill, Audio, Composition, Still, Sequence, staticFile} from 'remotion';
import {Stage} from './engine/Stage';
import {EP_S, epOverlay, epShots} from './film/ep01';
import * as E2 from './film/ep02';
import * as E3 from './film/ep03';
import * as E4 from './film/ep04';
import * as E5 from './film/ep05';
import * as E6 from './film/ep06';
import * as E7 from './film/ep07';
import * as E8 from './film/ep08';
import * as E9 from './film/ep09';
import * as E10 from './film/ep10';
import * as E11 from './film/ep11';
import {INTRO_S, introOverlay, introOverlay2, introShots} from './film/intro';
import {makeCover} from './film/cover';
import {makeFilm} from './film/shots';
const FPS = 30, IN = INTRO_S * FPS, EP = Math.round(EP_S * FPS);
const size = {fps: FPS, width: 1080, height: 1920};

// Заставка: ep='' — без номера серии
export const Intro: React.FC<{ep: string; title: string; audio: boolean}> = ({ep, title, audio}) => (
  <AbsoluteFill style={{background: '#000'}}>
    <Stage setup={() => makeFilm([{at: 0, shots: introShots(ep, title), overlay: introOverlay}])} />
    {audio ? <Audio src={staticFile('audio/intro.wav')} /> : null}
  </AbsoluteFill>
);
export const Episode01: React.FC<{audio: boolean}> = ({audio}) => (
  <AbsoluteFill style={{background: '#000'}}>
    <Stage setup={() => makeFilm([{at: 0, shots: introShots('1', 'Рабочий день закончен'), overlay: introOverlay}, {at: INTRO_S, shots: epShots, overlay: epOverlay}])} />
    {audio ? <Audio src={staticFile('audio/intro.wav')} /> : null}
    {audio ? <Sequence from={IN}><Audio src={staticFile('audio/ep-01.wav')} /></Sequence> : null}
  </AbsoluteFill>
);
export const Episode02: React.FC<{audio: boolean}> = ({audio}) => (
  <AbsoluteFill style={{background: '#000'}}>
    <Stage setup={() => makeFilm([{at: 0, shots: introShots('2', 'Допрос'), overlay: introOverlay}, {at: INTRO_S, shots: E2.epShots, overlay: E2.epOverlay}])} />
    {audio ? <Audio src={staticFile('audio/intro.wav')} /> : null}
    {audio ? <Sequence from={IN}><Audio src={staticFile('audio/ep-02.wav')} /></Sequence> : null}
  </AbsoluteFill>
);
export const Episode03: React.FC<{audio: boolean}> = ({audio}) => (
  <AbsoluteFill style={{background: '#000'}}>
    <Stage setup={() => makeFilm([{at: 0, shots: introShots('3', 'Сорок одна цель'), overlay: introOverlay2}, {at: INTRO_S, shots: E3.epShots, overlay: E3.epOverlay}])} />
    {audio ? <Audio src={staticFile('audio/intro-2.wav')} /> : null}
    {audio ? <Sequence from={IN}><Audio src={staticFile('audio/ep-03.wav')} /></Sequence> : null}
  </AbsoluteFill>
);
export const Episode04: React.FC<{audio: boolean}> = ({audio}) => (
  <AbsoluteFill style={{background: '#000'}}>
    <Stage setup={() => makeFilm([{at: 0, shots: introShots('4', 'Вам вниз?'), overlay: introOverlay2}, {at: INTRO_S, shots: E4.epShots, overlay: E4.epOverlay}])} />
    {audio ? <Audio src={staticFile('audio/intro-2.wav')} /> : null}
    {audio ? <Sequence from={IN}><Audio src={staticFile('audio/ep-04.wav')} /></Sequence> : null}
  </AbsoluteFill>
);
export const Episode05: React.FC<{audio: boolean}> = ({audio}) => (
  <AbsoluteFill style={{background: '#000'}}>
    <Stage setup={() => makeFilm([{at: 0, shots: introShots('5', 'Ты тоже внутри'), overlay: introOverlay2}, {at: INTRO_S, shots: E5.epShots, overlay: E5.epOverlay}])} />
    {audio ? <Audio src={staticFile('audio/intro-2.wav')} /> : null}
    {audio ? <Sequence from={IN}><Audio src={staticFile('audio/ep-05.wav')} /></Sequence> : null}
  </AbsoluteFill>
);
export const Episode06: React.FC<{audio: boolean}> = ({audio}) => (
  <AbsoluteFill style={{background: '#000'}}>
    <Stage setup={() => makeFilm([{at: 0, shots: introShots('6', 'Человек здесь один'), overlay: introOverlay2}, {at: INTRO_S, shots: E6.epShots, overlay: E6.epOverlay}])} />
    {audio ? <Audio src={staticFile('audio/intro-2.wav')} /> : null}
    {audio ? <Sequence from={IN}><Audio src={staticFile('audio/ep-06.wav')} /></Sequence> : null}
  </AbsoluteFill>
);
export const Episode07: React.FC<{audio: boolean}> = ({audio}) => (
  <AbsoluteFill style={{background: '#000'}}>
    <Stage setup={() => makeFilm([{at: 0, shots: introShots('7', 'Квартира 41'), overlay: introOverlay2}, {at: INTRO_S, shots: E7.epShots, overlay: E7.epOverlay}])} />
    {audio ? <Audio src={staticFile('audio/intro-2.wav')} /> : null}
    {audio ? <Sequence from={IN}><Audio src={staticFile('audio/ep-07.wav')} /></Sequence> : null}
  </AbsoluteFill>
);
export const Episode08: React.FC<{audio: boolean}> = ({audio}) => (
  <AbsoluteFill style={{background: '#000'}}>
    <Stage setup={() => makeFilm([{at: 0, shots: introShots('8', '22:47'), overlay: introOverlay2}, {at: INTRO_S, shots: E8.epShots, overlay: E8.epOverlay}])} />
    {audio ? <Audio src={staticFile('audio/intro-2.wav')} /> : null}
    {audio ? <Sequence from={IN}><Audio src={staticFile('audio/ep-08.wav')} /></Sequence> : null}
  </AbsoluteFill>
);
export const Episode09: React.FC<{audio: boolean}> = ({audio}) => (
  <AbsoluteFill style={{background: '#000'}}>
    <Stage setup={() => makeFilm([{at: 0, shots: introShots('9', 'Кто такой Глеб'), overlay: introOverlay2}, {at: INTRO_S, shots: E9.epShots, overlay: E9.epOverlay}])} />
    {audio ? <Audio src={staticFile('audio/intro-2.wav')} /> : null}
    {audio ? <Sequence from={IN}><Audio src={staticFile('audio/ep-09.wav')} /></Sequence> : null}
  </AbsoluteFill>
);
export const Episode10: React.FC<{audio: boolean}> = ({audio}) => (
  <AbsoluteFill style={{background: '#000'}}>
    <Stage setup={() => makeFilm([{at: 0, shots: introShots('10', 'Вера 4.1'), overlay: introOverlay2}, {at: INTRO_S, shots: E10.epShots, overlay: E10.epOverlay}])} />
    {audio ? <Audio src={staticFile('audio/intro-2.wav')} /> : null}
    {audio ? <Sequence from={IN}><Audio src={staticFile('audio/ep-10.wav')} /></Sequence> : null}
  </AbsoluteFill>
);
export const Episode11: React.FC<{audio: boolean}> = ({audio}) => (
  <AbsoluteFill style={{background: '#000'}}>
    <Stage setup={() => makeFilm([{at: 0, shots: introShots('11', 'И это не человек'), overlay: introOverlay2}, {at: INTRO_S, shots: E11.epShots, overlay: E11.epOverlay}])} />
    {audio ? <Audio src={staticFile('audio/intro-2.wav')} /> : null}
    {audio ? <Sequence from={IN}><Audio src={staticFile('audio/ep-11.wav')} /></Sequence> : null}
  </AbsoluteFill>
);
export const Cover: React.FC<{title: boolean}> = ({title}) => <AbsoluteFill style={{background: '#000'}}><Stage setup={() => makeCover(title)} /></AbsoluteFill>;
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Intro" component={Intro} durationInFrames={IN} {...size} defaultProps={{ep: '', title: '', audio: true}} />
    <Composition id="Episode01" component={Episode01} durationInFrames={IN + EP} {...size} defaultProps={{audio: true}} />
    <Composition id="Silent" component={Episode01} durationInFrames={IN + EP} {...size} defaultProps={{audio: false}} />
    <Composition id="Episode02" component={Episode02} durationInFrames={IN + Math.round(E2.EP_S * FPS)} {...size} defaultProps={{audio: true}} />
    <Composition id="Silent2" component={Episode02} durationInFrames={IN + Math.round(E2.EP_S * FPS)} {...size} defaultProps={{audio: false}} />
    <Composition id="Episode03" component={Episode03} durationInFrames={IN + Math.round(E3.EP_S * FPS)} {...size} defaultProps={{audio: true}} />
    <Composition id="Episode04" component={Episode04} durationInFrames={IN + Math.round(E4.EP_S * FPS)} {...size} defaultProps={{audio: true}} />
    <Composition id="Episode05" component={Episode05} durationInFrames={IN + Math.round(E5.EP_S * FPS)} {...size} defaultProps={{audio: true}} />
    <Composition id="Episode06" component={Episode06} durationInFrames={IN + Math.round(E6.EP_S * FPS)} {...size} defaultProps={{audio: true}} />
    <Composition id="Episode07" component={Episode07} durationInFrames={IN + Math.round(E7.EP_S * FPS)} {...size} defaultProps={{audio: true}} />
    <Composition id="Episode08" component={Episode08} durationInFrames={IN + Math.round(E8.EP_S * FPS)} {...size} defaultProps={{audio: true}} />
    <Composition id="Episode09" component={Episode09} durationInFrames={IN + Math.round(E9.EP_S * FPS)} {...size} defaultProps={{audio: true}} />
    <Composition id="Episode10" component={Episode10} durationInFrames={IN + Math.round(E10.EP_S * FPS)} {...size} defaultProps={{audio: true}} />
    <Composition id="Episode11" component={Episode11} durationInFrames={IN + Math.round(E11.EP_S * FPS)} {...size} defaultProps={{audio: true}} />
    <Composition id="Silent3" component={Episode03} durationInFrames={IN + Math.round(E3.EP_S * FPS)} {...size} defaultProps={{audio: false}} />
    <Composition id="Silent4" component={Episode04} durationInFrames={IN + Math.round(E4.EP_S * FPS)} {...size} defaultProps={{audio: false}} />
    <Composition id="Silent5" component={Episode05} durationInFrames={IN + Math.round(E5.EP_S * FPS)} {...size} defaultProps={{audio: false}} />
    <Composition id="Silent6" component={Episode06} durationInFrames={IN + Math.round(E6.EP_S * FPS)} {...size} defaultProps={{audio: false}} />
    <Composition id="Silent7" component={Episode07} durationInFrames={IN + Math.round(E7.EP_S * FPS)} {...size} defaultProps={{audio: false}} />
    <Composition id="Silent8" component={Episode08} durationInFrames={IN + Math.round(E8.EP_S * FPS)} {...size} defaultProps={{audio: false}} />
    <Composition id="Silent9" component={Episode09} durationInFrames={IN + Math.round(E9.EP_S * FPS)} {...size} defaultProps={{audio: false}} />
    <Composition id="Silent10" component={Episode10} durationInFrames={IN + Math.round(E10.EP_S * FPS)} {...size} defaultProps={{audio: false}} />
    <Composition id="Silent11" component={Episode11} durationInFrames={IN + Math.round(E11.EP_S * FPS)} {...size} defaultProps={{audio: false}} />
    <Still id="Cover" component={Cover} width={1080} height={1920} defaultProps={{title: true}} />
  </>
);
