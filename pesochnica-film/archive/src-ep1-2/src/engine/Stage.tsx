// Хост WebGL внутри Remotion: один рендерер на вкладку, кадр рисуется синхронно
// в useLayoutEffect, Remotion ждёт его через delayRender.
import React, {useLayoutEffect, useRef, useState} from 'react';
import {continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import * as THREE from 'three';
import {LO_H, LO_W, OUT_H, OUT_W, Post} from './post';
import {FONT} from './tex';

export type FrameFn = (ctx: {frame: number; t: number; fps: number; renderer: THREE.WebGLRenderer; post: Post; ui: CanvasRenderingContext2D}) => void;

let fontPromise: Promise<void> | null = null;
const loadFonts = () => {
  if (!fontPromise) {
    const faces = [
      new FontFace('Pixelify', `url(${staticFile('fonts/PixelifySans-cyr.woff2')})`, {unicodeRange: 'U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116', weight: '400 700'}),
      new FontFace('Pixelify', `url(${staticFile('fonts/PixelifySans-lat.woff2')})`, {weight: '400 700'}),
      new FontFace('Tiny5', `url(${staticFile('fonts/Tiny5-cyr.woff2')})`, {unicodeRange: 'U+0301, U+0400-045F, U+0490-0491, U+04B0-04B1, U+2116'}),
      new FontFace('Tiny5', `url(${staticFile('fonts/Tiny5-lat.woff2')})`),
    ];
    fontPromise = Promise.all(faces.map((f) => f.load().then((ff) => document.fonts.add(ff)))).then(() => undefined);
  }
  return fontPromise;
};

type Engine = {renderer: THREE.WebGLRenderer; post: Post; ui: CanvasRenderingContext2D};

export const Stage: React.FC<{setup: () => FrameFn}> = ({setup}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Engine | null>(null);
  const fn = useRef<FrameFn | null>(null);
  const [ready, setReady] = useState(false);
  const [boot] = useState(() => delayRender('boot webgl'));

  useLayoutEffect(() => {
    let cancelled = false;
    loadFonts().then(() => {
      if (cancelled) return;
      const renderer = new THREE.WebGLRenderer({canvas: canvasRef.current!, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
      renderer.setPixelRatio(1);
      renderer.setSize(OUT_W, OUT_H, false);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.toneMapping = THREE.NoToneMapping;
      renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
      const uiCanvas = document.createElement('canvas');
      uiCanvas.width = LO_W;
      uiCanvas.height = LO_H;
      const ui = uiCanvas.getContext('2d')!;
      ui.imageSmoothingEnabled = false;
      const post = new Post(renderer, uiCanvas);
      engine.current = {renderer, post, ui};
      fn.current = setup();
      setReady(true);
      continueRender(boot);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useLayoutEffect(() => {
    if (!ready || !engine.current || !fn.current) return;
    const h = delayRender(`frame ${frame}`);
    const {renderer, post, ui} = engine.current;
    ui.clearRect(0, 0, LO_W, LO_H);
    fn.current({frame, t: frame / fps, fps, renderer, post, ui});
    renderer.getContext().finish();
    continueRender(h);
  }, [frame, ready, fps]);

  return <canvas ref={canvasRef} width={OUT_W} height={OUT_H} style={{width: '100%', height: '100%', imageRendering: 'pixelated', background: '#000'}} />;
};
