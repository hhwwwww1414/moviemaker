// Обложка сериала: маленький человек перед исполинским кольцом Ноля в проходе серверной.
// Всё важное лежит в центральных 3:4 (y 80…560), чтобы сетка профиля не срезала титр.
import * as THREE from 'three';
import {poseStand} from '../engine/human';
import {P} from '../engine/palette';
import {defaultGrade, LO_H, LO_W} from '../engine/post';
import type {FrameFn} from '../engine/Stage';
import {hardenAlpha} from '../engine/ui';
import {lin, makeVera} from '../world/cast';
import {Lab} from '../world/lab';
import {Core} from '../world/mind';
import {text} from './vui';

export const makeCover = (title: boolean): FrameFn => {
  const lab = new Lab(), s = lab.scene, vera = makeVera(0.016), RZ = -6;
  const core = new Core(42000, 1.2, 1.5, {net: true, spread: 0.75, seed: 21});
  core.g.position.set(0, 1.72, RZ);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({color: lin('#050308')}));
  hole.scale.set(0.99, 1.24, 1);
  hole.position.set(0, 1.72, RZ + 0.75);
  vera.root.position.set(0, 0, -4.1);
  vera.root.rotation.y = Math.PI;
  s.add(core.g, hole, vera.root);
  // красный контровой от кольца с обеих сторон и холодный свет в спину
  for (const x of [-1.3, 1.3]) { const l = new THREE.SpotLight(lin('#FF4A50'), 26, 6, 0.7, 0.7, 1.4); l.position.set(x, 2.3, RZ + 0.5); l.target = vera.root; s.add(l); }
  const back = new THREE.SpotLight(lin('#A8D4FF'), 34, 7, 0.4, 0.8, 1.4);
  back.position.set(-1.2, 2.9, -0.6);
  back.target.position.set(0, 1.0, -4.1);
  const fl = new THREE.PointLight(lin(P.signal), 5, 5, 1.6);
  fl.position.set(0, 0.7, RZ + 0.7);
  s.add(back, back.target, fl);
  const cam = new THREE.PerspectiveCamera(62, LO_W / LO_H, 0.05, 60);
  cam.position.set(0, 1.35, 0.15);
  cam.lookAt(0, 1.62, RZ);
  return ({frame, post, ui}) => {
    const t = 7.4;
    lab.update({t, banks: [0, 0, 0, 0], door: 0, screen: 'off', screenK: 0, mind: 1, wake: 1, load: 1.25, screenRed: 0, phone: 'none', phoneFace: 0, pulse: 0});
    lab.rackL.forEach((l) => (l.intensity = 0.35)); // стойки светят сами, но не заливают зал
    poseStand(vera, 0.4, 0, -0.06);
    vera.root.updateMatrixWorld(true);
    core.update({t, k: 1});
    if (title) {
      text(ui, 'ПЕСОЧНИЦА', 183, 95, 56, P.signalDeep, 'center');
      text(ui, 'ПЕСОЧНИЦА', 180, 92, 56, P.bone, 'center', 2);
      text(ui, 'ОН УЖЕ ВЫШЕЛ', 180, 508, 32, P.bone, 'center', 2);
      hardenAlpha(ui);
    }
    post.render(s, cam, {...defaultGrade, bloom: 0.6, grain: 0.01}, frame);
  };
};
