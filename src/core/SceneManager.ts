import { Color, Scene as ThreeScene, type PerspectiveCamera, type Vector3 } from 'three';
import type { Renderer } from './Renderer';
import { QUALITY_PRESETS, type QualityPreset } from './Quality';
import type { Scene, WorldState } from '../scenes/Scene';

export class SceneManager {
  readonly scene = new ThreeScene();
  private readonly worlds = new Map<string, Scene>();
  private active?: Scene;
  private quality: QualityPreset = QUALITY_PRESETS.HIGH;
  private rain = false;
  private wind = true;

  constructor(private readonly camera: PerspectiveCamera, private readonly renderer: Renderer) {
    this.scene.background = new Color(0x000000);
  }

  register(world: Scene): void {
    this.worlds.set(world.name, world);
  }

  names(): string[] {
    return [...this.worlds.keys()];
  }

  async activate(name: string): Promise<void> {
    if (this.active?.name === name) return;

    const next = this.worlds.get(name);
    if (!next) throw new Error(`Unknown world: ${name}`);

    this.active?.dispose();
    this.scene.clear();
    this.scene.background = new Color(0x000000);
    this.scene.fog = null;

    this.active = next;
    await next.init(this.scene, this.camera, this.renderer.three);
    next.setQuality(this.quality);
    next.setRain(this.rain);
    next.setWind(this.wind);
  }

  update(dt: number, state: WorldState): void {
    this.active?.update(dt, state);
  }

  render(): boolean {
    if (!this.active?.render) return false;
    this.active.render();
    return true;
  }

  getInteractionElement(fallback: HTMLElement): HTMLElement {
    return this.active?.getInteractionElement?.() ?? fallback;
  }

  getGroundHeight(x: number, z: number): number {
    return this.active?.getGroundHeight?.(x, z) ?? 0;
  }

  resolveMovement(previous: Vector3, next: Vector3): void {
    this.active?.resolveMovement?.(previous, next);
  }

  setQuality(quality: QualityPreset): void {
    this.quality = quality;
    this.active?.setQuality(quality);
  }

  setRain(enabled: boolean): void {
    this.rain = enabled;
    this.active?.setRain(enabled);
  }

  setWind(enabled: boolean): void {
    this.wind = enabled;
    this.active?.setWind(enabled);
  }

  dispose(): void {
    this.active?.dispose();
    this.scene.clear();
    this.active = undefined;
  }
}
