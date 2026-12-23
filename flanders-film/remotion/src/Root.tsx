import {Composition} from 'remotion';
import {LabRoom} from './film/LabRoom';
import {LabChar} from './film/LabChar';
import {LabCity} from './film/LabCity';
import {LabFont} from './film/LabFont';
import {Film, FPS, DURATION} from './film/Film';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Film" component={Film} durationInFrames={DURATION} fps={FPS} width={1920} height={1080} defaultProps={{audio: true}} />
    <Composition id="FilmSilent" component={Film} durationInFrames={DURATION} fps={FPS} width={1920} height={1080} defaultProps={{audio: false}} />
    <Composition id="LabRoom" component={LabRoom} durationInFrames={90} fps={30} width={1920} height={1080} defaultProps={{pos: [0, 1.9, 1.5], look: [0, 0.9, -2], fov: 45}} />
    <Composition id="LabChar" component={LabChar} durationInFrames={60} fps={30} width={1920} height={1080} defaultProps={{yaw: 0.5}} />
    <Composition id="LabCity" component={LabCity} durationInFrames={90} fps={30} width={1920} height={1080} defaultProps={{pos: [0, 30, 10], look: [0, 60, -175], fov: 45}} />
    <Composition id="LabFont" component={LabFont} durationInFrames={1} fps={30} width={1920} height={1080} />
  </>
);
