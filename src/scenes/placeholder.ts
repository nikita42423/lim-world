import { Color, PerspectiveCamera, Scene as ThreeScene } from 'three';
import type { QualityPreset } from '../core/Quality';
import type { Scene, WorldState } from './Scene';

class PlaceholderScene implements Scene {
  constructor(readonly name: string) {}

  init(scene: ThreeScene, camera: PerspectiveCamera): void {
    scene.background = new Color(0x000000);
    scene.fog = null;
    camera.position.set(0, 1.7, 0);
  }

  update(_dt: number, _state: WorldState): void {}
  setQuality(_quality: QualityPreset): void {}
  setRain(_enabled: boolean): void {}
  setWind(_enabled: boolean): void {}
  dispose(): void {}
}

export class WoodsScene extends PlaceholderScene {
  constructor() { super('woods'); }
}

export class HeadlandScene extends PlaceholderScene {
  constructor() { super('headland'); }
}

export class NightDriveScene extends PlaceholderScene {
  constructor() { super('nightDrive'); }
}

export class CanyonScene extends PlaceholderScene {
  constructor() { super('canyon'); }
}

export class PassScene extends PlaceholderScene {
  constructor() { super('pass'); }
}
