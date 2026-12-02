import {
  AmbientLight,
  Color,
  DirectionalLight,
  FogExp2,
  Group,
  HemisphereLight,
  PerspectiveCamera,
  Scene as ThreeScene,
  Vector3,
} from 'three';
import type { PlayerControl } from '../../core/Input';
import { QUALITY_PRESETS, type QualityPreset } from '../../core/Quality';
import type { Scene, WorldState } from '../Scene';
import { ChurchAnchor } from './ChurchAnchor';
import { GrassField } from './GrassField';
import { MakimaEncounter } from './MakimaEncounter';
import { PrairieGround, terrainHeight } from './Terrain';

export class PrairieScene implements Scene {
  readonly name = 'prairie';
  private readonly root = new Group();
  private grass?: GrassField;
  private church?: ChurchAnchor;
  private makima?: MakimaEncounter;
  private ground?: PrairieGround;
  private fog?: FogExp2;
  private camera?: PerspectiveCamera;

  constructor(private readonly playerControl: PlayerControl) {}

  init(scene: ThreeScene, camera: PerspectiveCamera): void {
    this.playerControl.enabled = true;
    const grass = new GrassField(this.root);
    const ground = new PrairieGround(this.root);
    this.grass = grass;
    this.church = new ChurchAnchor(this.root);
    this.makima = new MakimaEncounter(
      this.root,
      this.church,
      this.playerControl,
      (x, z) => this.getGroundHeight(x, z),
    );
    this.ground = ground;

    scene.background = new Color(0x000000);
    this.fog = new FogExp2(0x8b733c, QUALITY_PRESETS.HIGH.fogDensity);
    scene.fog = this.fog;
    this.camera = camera;
    camera.fov = 62;
    camera.near = 0.08;
    camera.far = 180;
    camera.updateProjectionMatrix();
    camera.position.set(0, terrainHeight(0, 7) + 1.7, 7);
    camera.lookAt(0, terrainHeight(0, -12) + 1.25, -12);

    const ambient = new AmbientLight(0xffedc2, 0.58);
    const hemisphere = new HemisphereLight(0xffefc7, 0x725124, 1.25);
    const sun = new DirectionalLight(0xffe6b4, 2.4);
    sun.position.set(-12, 6, 5);
    this.root.add(ambient, hemisphere, sun, sun.target);

    scene.add(this.root);
    grass.setQuality(QUALITY_PRESETS.HIGH);
    ground.update(camera);
  }

  update(dt: number, _state: WorldState): void {
    if (!this.camera) return;
    this.grass?.update(dt, this.camera);
    this.ground?.update(this.camera);
    this.church?.update(dt, this.camera.position);
    this.makima?.update(dt, this.camera);
  }

  getGroundHeight(x: number, z: number): number {
    return this.church?.getGroundHeight(x, z) ?? terrainHeight(x, z);
  }

  resolveMovement(previous: Vector3, next: Vector3): void {
    this.church?.resolveMovement(previous, next);
  }

  setQuality(quality: QualityPreset): void {
    if (this.fog) this.fog.density = quality.fogDensity;
    this.grass?.setQuality(quality);
  }

  setRain(_enabled: boolean): void {}

  setWind(_enabled: boolean): void {
    this.grass?.setWind(true);
  }

  dispose(): void {
    this.playerControl.enabled = true;
    this.grass?.dispose();
    this.church?.dispose();
    this.makima?.dispose();
    this.ground?.dispose();
    this.root.clear();
    this.root.removeFromParent();
    this.grass = undefined;
    this.church = undefined;
    this.makima = undefined;
    this.ground = undefined;
    this.camera = undefined;
    this.fog = undefined;
  }
}
