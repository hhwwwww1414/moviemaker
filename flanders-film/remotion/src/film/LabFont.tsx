import * as THREE from 'three';
import {Stage} from '../engine/Stage';
import {defaultGrade, LO_W, LO_H} from '../engine/post';
import {hardenAlpha} from '../engine/ui';

export const LabFont: React.FC = () => (
  <Stage setup={() => {
    const s = new THREE.Scene(); s.background = new THREE.Color('#100818');
    const cam = new THREE.PerspectiveCamera(40, LO_W / LO_H, 0.1, 10);
    return ({post, ui, frame}) => {
      let y = 4;
      for (const f of ['Pixelify', 'Tiny5']) for (const sz of [8, 10, 12, 16, 24]) {
        ui.font = `${sz}px ${f}`; ui.fillStyle = '#F4EAD2'; ui.textBaseline = 'top';
        ui.fillText(`${f} ${sz}: ШАГ 01 ПРОТОКОЛ ЧИТАЕТЕ ЁЖ 5%`, 6, y); y += sz + 4;
      }
      for (const spec of ['400 16px Tiny5', '16px Tiny5', '400 16px "Tiny5"', `16px ${'Pixelify'}`]) {
        ui.font = spec; ui.fillStyle = '#FF1F45'; ui.fillText(spec + ' ШАГ 02 КРЕДИТ', 6, y); y += 20;
      }
      hardenAlpha(ui);
      post.render(s, cam, {...defaultGrade, letterbox: 0, grain: 0}, frame);
    };
  }} />
);
