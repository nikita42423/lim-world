import {
  ACESFilmicToneMapping,
  BufferGeometry,
  Color,
  DataTexture,
  DirectionalLight,
  FloatType,
  HalfFloatType,
  HemisphereLight,
  Mesh,
  NearestFilter,
  PerspectiveCamera,
  RGBAFormat,
  Raycaster,
  Scene as ThreeScene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { QUALITY_PRESETS, type QualityPreset } from '../../core/Quality';
import type { Scene, WorldState } from '../Scene';
import { GlassFloor } from './GlassFloor';
import {
  buildDomeGeometry,
  createMedusaMaterials,
  Medusa,
  MedusaShadows,
  SeaParticles,
  VerletSystem,
  WaterVolume,
  type MedusaMaterials,
} from './medusaEngine.js';

const POSITION_TEXTURE_SIZE = 512;
const DEFAULT_VISIBILITY = 40;
const VISIBILITY_OPTIONS = [10, 20, 30, 40] as const;
const VERTICAL_FADE_DISTANCE = 4;
const CENTER_SCREEN = new Vector2(0, 0);

function smoothstep(start: number, end: number, value: number): number {
  const t = Math.min(Math.max((value - start) / (end - start), 0), 1);
  return t * t * (3 - 2 * t);
}

function wrapOffset(offset: number, halfSize: number): number {
  const size = halfSize * 2;
  return ((offset + halfSize) % size + size) % size - halfSize;
}

function distributionRandom(index: number, visibility: number, channel: number): number {
  const value = Math.sin((index + 1) * 12.9898 + visibility * 78.233 + channel * 37.719) * 43758.5453;
  return value - Math.floor(value);
}

export class DeepSeaScene implements Scene {
  readonly name = 'deepSea';
  private readonly world = new ThreeScene();
  private readonly floor = new GlassFloor();
  private readonly water = new WaterVolume();
  private readonly particles = new SeaParticles(1000);
  private readonly raycaster = new Raycaster();
  private readonly canvas = document.createElement('canvas');
  private renderer?: WebGLRenderer;
  private composer?: EffectComposer;
  private bloomPass?: UnrealBloomPass;
  private outputPass?: OutputPass;
  private camera?: PerspectiveCamera;
  private physics?: VerletSystem;
  private materials?: MedusaMaterials;
  private positionTexture?: DataTexture;
  private positionData?: Float32Array;
  private shadows?: MedusaShadows;
  private medusae: Medusa[] = [];
  private topBoundaries: number[] = [];
  private readonly distributions = new Map<number, Vector2[]>();
  private quality: QualityPreset = QUALITY_PRESETS.HIGH;
  private medusaCount = 0;
  private visibility = DEFAULT_VISIBILITY;
  private randomState = 0x5ea12345;

  init(_scene: ThreeScene, camera: PerspectiveCamera): void {
    this.camera = camera;
    camera.fov = 65;
    camera.near = 0.08;
    camera.far = 500;
    camera.updateProjectionMatrix();
    camera.position.set(0, 1.7, 10);
    camera.lookAt(0, 1.7, -18);

    this.canvas.id = 'deep-sea-world';
    this.canvas.setAttribute('aria-label', 'Interactive deep sea with glowing jellyfish');
    document.body.appendChild(this.canvas);

    this.renderer = new WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.info.autoReset = false;

    this.world.background = new Color(0x01070b);
    const directional = new DirectionalLight(0xd9ffe8, 2);
    directional.position.set(100, 300, 0);
    this.world.add(
      directional,
      new HemisphereLight(0xc8f8e0, new Color(0.015, 0.12, 0.13), 1),
      this.water.object,
      this.particles.object,
      this.floor.object,
    );

    const target = new WebGLRenderTarget(window.innerWidth, window.innerHeight, {
      type: HalfFloatType,
      samples: 4,
    });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.world, camera));
    this.bloomPass = new UnrealBloomPass(
      new Vector2(window.innerWidth, window.innerHeight),
      0.45,
      0.75,
      0.001,
    );
    this.composer.addPass(this.bloomPass);
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    this.buildMedusae(this.quality.jellyfishCount);
    this.applyRendererQuality();
    window.addEventListener('resize', this.handleResize);
  }

  update(dt: number, _state: WorldState): void {
    if (!this.camera || !this.physics || !this.positionTexture || !this.positionData) return;

    this.raycaster.setFromCamera(CENTER_SCREEN, this.camera);
    this.physics.setMouseRay(this.raycaster.ray.origin, this.raycaster.ray.direction);
    this.physics.update(dt);

    const fadeStart = this.visibility / 2;
    for (let i = 0; i < this.medusae.length; i++) {
      const medusa = this.medusae[i];
      this.wrapMedusaHorizontally(medusa);
      medusa.updatePointerInteraction(this.raycaster.ray);

      const position = medusa.transformationObject.position;
      const distance = Math.hypot(
        position.x - this.camera.position.x,
        position.z - this.camera.position.z,
      );
      const distanceOpacity = 1 - smoothstep(fadeStart, this.visibility, distance);
      const topBoundary = this.topBoundaries[i];
      const bottomBoundary = -topBoundary;
      const bottomOpacity = smoothstep(
        bottomBoundary,
        bottomBoundary + VERTICAL_FADE_DISTANCE,
        position.y,
      );
      const topOpacity = 1 - smoothstep(
        topBoundary - VERTICAL_FADE_DISTANCE,
        topBoundary,
        position.y,
      );

      if (position.y >= topBoundary && topOpacity === 0) {
        this.recycleMedusaVertically(medusa, i);
      } else {
        medusa.opacity = distanceOpacity * bottomOpacity * topOpacity;
      }
    }

    this.physics.writeTextureData(this.positionData);
    this.positionTexture.needsUpdate = true;
    this.sortTransparentMeshes();

    this.water.object.position.copy(this.camera.position);
    this.water.update(this.physics.time);
    this.particles.update(this.physics.time, this.camera);
    this.shadows?.update(this.physics.time);
    this.floor.update(this.camera, this.physics.time);
  }

  render(): void {
    if (!this.renderer || !this.composer) return;
    this.renderer.info.reset();
    this.composer.render();
  }

  getInteractionElement(): HTMLElement {
    return this.canvas;
  }

  getGroundHeight(): number {
    return 0;
  }

  setVisibility(meters: number): void {
    const visibility = VISIBILITY_OPTIONS.reduce((closest, option) =>
      Math.abs(option - meters) < Math.abs(closest - meters) ? option : closest,
    );
    if (visibility === this.visibility) return;
    this.visibility = visibility;
    this.restoreDistribution();
    this.applyVisibility();
  }

  setGlassReflection(enabled: boolean): void {
    this.floor.setGlassReflection(enabled);
  }

  setQuality(quality: QualityPreset): void {
    const countChanged = this.medusaCount !== quality.jellyfishCount;
    this.quality = quality;
    if (!this.renderer) return;
    this.applyRendererQuality();
    if (countChanged) this.buildMedusae(quality.jellyfishCount);
  }

  setRain(_enabled: boolean): void {}

  setWind(_enabled: boolean): void {}

  dispose(): void {
    window.removeEventListener('resize', this.handleResize);
    this.clearMedusae();
    this.floor.dispose();
    this.disposeObject(this.water.object);
    this.disposeObject(this.particles.object);
    this.bloomPass?.dispose();
    this.outputPass?.dispose();
    this.composer?.dispose();
    this.renderer?.dispose();
    this.canvas.remove();
    this.world.clear();
    this.camera = undefined;
    this.renderer = undefined;
    this.composer = undefined;
  }

  private buildMedusae(count: number): void {
    if (!this.camera) return;
    this.clearMedusae();
    this.randomState = 0x5ea12345;
    this.medusaCount = count;
    this.buildDistributions(count);

    const physics = new VerletSystem();
    physics.stepsPerSecond = 240;
    const dome = buildDomeGeometry(40);
    const positionTexture = new DataTexture(
      new Float32Array(4),
      1,
      1,
      RGBAFormat,
      FloatType,
    );
    positionTexture.minFilter = NearestFilter;
    positionTexture.magFilter = NearestFilter;
    positionTexture.generateMipmaps = false;
    const materials = createMedusaMaterials(positionTexture, 1);

    for (let i = 0; i < count; i++) {
      const medusa = new Medusa(physics, dome, materials, i, count, 40);
      this.placeInitially(medusa, i);
      this.medusae.push(medusa);
      this.world.add(medusa.object);
      physics.addObject(medusa);
    }

    physics.bake();
    for (const medusa of this.medusae) medusa.initPositions();
    physics.computeRestLengths();

    this.positionData = new Float32Array(POSITION_TEXTURE_SIZE * POSITION_TEXTURE_SIZE * 4);
    if (physics.count > POSITION_TEXTURE_SIZE * POSITION_TEXTURE_SIZE) {
      throw new Error('Deep sea position texture is too small.');
    }
    physics.writeTextureData(this.positionData);
    positionTexture.image = {
      data: this.positionData,
      width: POSITION_TEXTURE_SIZE,
      height: POSITION_TEXTURE_SIZE,
    };
    positionTexture.needsUpdate = true;
    for (const material of Object.values(materials)) {
      material.uniforms.uPosTexSize.value = POSITION_TEXTURE_SIZE;
    }

    const lightDirection = new Vector3(0, 300, 0).multiplyScalar(-1).normalize();
    this.shadows = new MedusaShadows(this.medusae, lightDirection);
    this.world.add(this.shadows.object);
    this.physics = physics;
    this.materials = materials;
    this.positionTexture = positionTexture;
    this.applyVisibility();
  }

  private buildDistributions(count: number): void {
    for (const visibility of VISIBILITY_OPTIONS) {
      const sequenceOffset = visibility * 0.013;
      const points = Array.from({ length: count }, (_, index) => new Vector2(
        (index * 0.7548776662466927 + sequenceOffset
          + distributionRandom(index, visibility, 0) * 0.2) % 1,
        (index * 0.5698402909980532 + sequenceOffset * 1.37
          + distributionRandom(index, visibility, 1) * 0.2) % 1,
      ));
      this.distributions.set(visibility, points);
    }
  }

  private placeInitially(medusa: Medusa, index: number): void {
    if (!this.camera) return;
    this.topBoundaries[index] = 12 + this.random() * 6;
    const point = this.distributions.get(this.visibility)![index];
    const heightSample = (index * 0.8191725133961645 + this.random() * 0.2) % 1;
    const verticalLimit = this.topBoundaries[index];
    medusa.transformationObject.position.set(
      this.camera.position.x + (point.x - 0.5) * this.visibility * 2,
      -verticalLimit + 1 + heightSample * (verticalLimit * 2 - 2),
      this.camera.position.z + (point.y - 0.5) * this.visibility * 2,
    );
    medusa.transformationObject.scale.setScalar(0.85 + this.random() * 0.7);
    medusa.opacity = 1;
  }

  private wrapMedusaHorizontally(medusa: Medusa): void {
    if (!this.camera) return;
    const position = medusa.transformationObject.position;
    const offsetX = position.x - this.camera.position.x;
    const offsetZ = position.z - this.camera.position.z;
    this.translateMedusa(
      medusa,
      wrapOffset(offsetX, this.visibility) - offsetX,
      wrapOffset(offsetZ, this.visibility) - offsetZ,
    );
  }

  private restoreDistribution(): void {
    if (!this.camera) return;
    const distribution = this.distributions.get(this.visibility);
    if (!distribution) return;
    for (let i = 0; i < this.medusae.length; i++) {
      const medusa = this.medusae[i];
      const point = distribution[i];
      const position = medusa.transformationObject.position;
      const targetX = this.camera.position.x + (point.x - 0.5) * this.visibility * 2;
      const targetZ = this.camera.position.z + (point.y - 0.5) * this.visibility * 2;
      this.translateMedusa(medusa, targetX - position.x, targetZ - position.z);
    }
  }

  private translateMedusa(medusa: Medusa, shiftX: number, shiftZ: number): void {
    if (!this.physics || (shiftX === 0 && shiftZ === 0)) return;
    const position = medusa.transformationObject.position;
    position.x += shiftX;
    position.z += shiftZ;
    medusa.transformationObject.updateMatrix();
    for (const vertexId of medusa.anchorIds) {
      const offset = vertexId * 4;
      this.physics.positions[offset] += shiftX;
      this.physics.positions[offset + 2] += shiftZ;
    }
  }

  private recycleMedusaVertically(medusa: Medusa, index: number): void {
    medusa.transformationObject.position.y = -this.topBoundaries[index];
    medusa.transformationObject.updateMatrix();
    medusa.charge = 0;
    medusa.opacity = 0;
    medusa.respawnCount++;
    medusa.needsPositionUpdate = true;
    medusa.initPositions();
  }

  private sortTransparentMeshes(): void {
    if (!this.camera) return;
    const sorted = [...this.medusae].sort((a, b) => {
      const distanceA = this.camera!.position.distanceTo(a.transformationObject.position);
      const distanceB = this.camera!.position.distanceTo(b.transformationObject.position);
      return distanceA - distanceB;
    });
    let order = 10;
    for (const medusa of sorted) {
      for (const mesh of medusa.insideMeshes) mesh.renderOrder = order++;
      medusa.armsMesh.renderOrder = order++;
      medusa.tentaclesMesh.renderOrder = order++;
      for (const mesh of medusa.outsideMeshes) mesh.renderOrder = order++;
    }
  }

  private applyVisibility(): void {
    const materials = this.materials ? Object.values(this.materials) : [];
    materials.push(this.particles.object.material);
    if (this.shadows) materials.push(this.shadows.object.material);
    for (const material of materials) {
      material.uniforms.uFadeStart.value = this.visibility / 2;
      material.uniforms.uFadeEnd.value = this.visibility;
    }
  }

  private applyRendererQuality(): void {
    if (!this.renderer || !this.composer) return;
    const pixelRatio = Math.min(window.devicePixelRatio, this.quality.maxPixelRatio);
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(window.innerWidth, window.innerHeight);
  }

  private clearMedusae(): void {
    const geometries = new Set<BufferGeometry>();
    const materials = new Set<ShaderMaterial>();
    for (const medusa of this.medusae) {
      medusa.object.traverse((object) => {
        if (object instanceof Mesh) {
          geometries.add(object.geometry);
          const meshMaterials = Array.isArray(object.material) ? object.material : [object.material];
          for (const material of meshMaterials) {
            if (material instanceof ShaderMaterial) materials.add(material);
          }
        }
      });
      medusa.object.removeFromParent();
    }
    if (this.shadows) {
      geometries.add(this.shadows.object.geometry);
      materials.add(this.shadows.object.material);
      this.shadows.object.removeFromParent();
    }
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    this.positionTexture?.dispose();
    this.medusae = [];
    this.topBoundaries = [];
    this.distributions.clear();
    this.physics = undefined;
    this.materials = undefined;
    this.positionTexture = undefined;
    this.positionData = undefined;
    this.shadows = undefined;
  }

  private disposeObject(object: Mesh<BufferGeometry, ShaderMaterial>): void {
    object.geometry.dispose();
    object.material.dispose();
    object.removeFromParent();
  }

  private random(): number {
    let value = this.randomState | 0;
    value ^= value << 13;
    value ^= value >>> 17;
    value ^= value << 5;
    this.randomState = value | 0;
    return (value >>> 0) / 4294967296;
  }

  private readonly handleResize = (): void => {
    if (!this.renderer || !this.composer) return;
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.composer.setSize(window.innerWidth, window.innerHeight);
  };
}
