import type { PerspectiveCamera, Scene as ThreeScene, Vector3 } from 'three';
import type { WebGPURenderer } from 'three/webgpu';
import type { QualityPreset } from '../core/Quality';

export interface WorldState {
  elapsed: number;
  rain: boolean;
  wind: boolean;
  isWebGPU: boolean;
}

export interface Scene {
  readonly name: string;
  init(scene: ThreeScene, camera: PerspectiveCamera, renderer: WebGPURenderer): void | Promise<void>;
  update(dt: number, state: WorldState): void;
  render?(): void;
  getInteractionElement?(): HTMLElement;
  getGroundHeight?(x: number, z: number): number;
  resolveMovement?(previous: Vector3, next: Vector3): void;
  setQuality(quality: QualityPreset): void;
  setRain(enabled: boolean): void;
  setWind(enabled: boolean): void;
  dispose(): void;
}
