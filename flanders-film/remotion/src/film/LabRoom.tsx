import * as THREE from 'three';
import {Stage} from '../engine/Stage';
import {defaultGrade} from '../engine/post';
import {Room} from '../world/room';
import {LO_W, LO_H} from '../engine/post';

export type LabProps = {pos: number[]; look: number[]; fov: number; puppet?: number; strings?: number};
export const LabRoom: React.FC<LabProps> = ({pos, look, fov, puppet = 0, strings = 0}) => (
  <Stage
    setup={() => {
      const room = new Room();
      const cam = new THREE.PerspectiveCamera(fov, LO_W / LO_H, 0.05, 80);
      return ({t, post, frame}) => {
        room.update(t, {smile: Math.min(1, t / 1.5), typing: 1, puppet, strings, screenMode: 'smile', flicker: 1, redBoost: 0});
        cam.position.set(pos[0], pos[1], pos[2]);
        cam.lookAt(look[0], look[1], look[2]);
        post.render(room.scene, cam, defaultGrade, frame);
      };
    }}
  />
);
