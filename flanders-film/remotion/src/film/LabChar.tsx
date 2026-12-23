import * as THREE from 'three';
import {Stage} from '../engine/Stage';
import {defaultGrade, LO_W, LO_H} from '../engine/post';
import {makeHuman, poseSitType, poseStand, poseWalk} from '../engine/human';
import {P} from '../engine/palette';

export const LabChar: React.FC<{yaw?: number}> = ({yaw = 0.5}) => (
  <Stage
    setup={() => {
      const s = new THREE.Scene();
      s.background = new THREE.Color('#1a1820');
      const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshStandardMaterial({color: '#3a3640'}));
      floor.rotation.x = -Math.PI / 2;
      floor.receiveShadow = true;
      s.add(floor);
      s.add(new THREE.HemisphereLight('#8090ff', '#402020', 1.2));
      const key = new THREE.DirectionalLight('#ffe0c0', 3);
      key.position.set(3, 5, 4);
      key.castShadow = true;
      s.add(key);
      const hs = [
        makeHuman({seed: 1, hood: true, coat: '#2A2433', stripes: '#B9B2C4'}),
        makeHuman({seed: 2, visor: P.signal, coat: P.cloth3, scarf: '#7A1A2A', longCoat: true}),
        makeHuman({seed: 3, coat: P.cloth4, backpack: '#3A3020', hairStyle: 'cap'}),
        makeHuman({seed: 4, hood: true, faceless: true, eyesGlow: P.cyan, coat: '#101014'}),
        makeHuman({seed: 5, hood: true, coat: '#2A2433', vs: 0.02}),
      ];
      hs.forEach((h, i) => {
        h.root.position.set((i - 2) * 1.0, 0, 0);
        h.root.rotation.y = yaw;
        s.add(h.root);
      });
      const cam = new THREE.PerspectiveCamera(35, LO_W / LO_H, 0.1, 100);
      cam.position.set(0, 1.4, 6.5);
      cam.lookAt(0, 0.9, 0);
      return ({t, post, frame}) => {
        poseStand(hs[0], t);
        poseWalk(hs[1], t * 7);
        poseWalk(hs[2], t * 7 + 1.5);
        poseStand(hs[3], t, 0.2);
        poseSitType(hs[4], t, 1);
        post.render(s, cam, {...defaultGrade, letterbox: 0}, frame);
      };
    }}
  />
);
