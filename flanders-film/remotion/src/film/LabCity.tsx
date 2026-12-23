import * as THREE from 'three';
import {Stage} from '../engine/Stage';
import {defaultGrade, LO_W, LO_H} from '../engine/post';
import {City, CityState} from '../world/city';

export type LabCityProps = {pos: number[]; look: number[]; fov: number; st?: Partial<CityState>};
export const LabCity: React.FC<LabCityProps> = ({pos, look, fov, st = {}}) => (
  <Stage
    setup={() => {
      const city = new City();
      const cam = new THREE.PerspectiveCamera(fov, LO_W / LO_H, 0.1, 900);
      return ({t, post, frame}) => {
        city.update({t, eyeOpen: 1, eyeGlow: 1, crowd: true, visorText: 1, queue: true, scanX: 0, scanOn: 1, holo: 1, searchlights: 1, beam: 1, ...st});
        cam.position.set(pos[0], pos[1], pos[2]);
        cam.lookAt(look[0], look[1], look[2]);
        post.render(city.scene, cam, defaultGrade, frame);
      };
    }}
  />
);
