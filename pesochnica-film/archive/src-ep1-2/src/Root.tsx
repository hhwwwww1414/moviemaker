import React from 'react';
import {AbsoluteFill, Audio, Composition, Still, Sequence, staticFile} from 'remotion';
import {Stage} from './engine/Stage';
import {EP_S, epOverlay, epShots} from './film/ep01';
import * as E2 from './film/ep02';
import {INTRO_S, introOverlay, introShots} from './film/intro';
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
export const Cover: React.FC<{title: boolean}> = ({title}) => <AbsoluteFill style={{background: '#000'}}><Stage setup={() => makeCover(title)} /></AbsoluteFill>;
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Intro" component={Intro} durationInFrames={IN} {...size} defaultProps={{ep: '', title: '', audio: true}} />
    <Composition id="Episode01" component={Episode01} durationInFrames={IN + EP} {...size} defaultProps={{audio: true}} />
    <Composition id="Silent" component={Episode01} durationInFrames={IN + EP} {...size} defaultProps={{audio: false}} />
    <Composition id="Episode02" component={Episode02} durationInFrames={IN + Math.round(E2.EP_S * FPS)} {...size} defaultProps={{audio: true}} />
    <Composition id="Silent2" component={Episode02} durationInFrames={IN + Math.round(E2.EP_S * FPS)} {...size} defaultProps={{audio: false}} />
    <Still id="Cover" component={Cover} width={1080} height={1920} defaultProps={{title: true}} />
  </>
);
