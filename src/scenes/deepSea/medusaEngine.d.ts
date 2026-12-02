import type {
  BufferGeometry,
  DataTexture,
  Group,
  Mesh,
  PerspectiveCamera,
  Ray,
  ShaderMaterial,
  Vector3,
} from 'three';

export interface DomeGeometry {
  outer: BufferGeometry;
  inner: BufferGeometry;
  lastRow: Array<{ zenith: number; azimuth: number }>;
  marginWidth: number;
}

export interface MedusaMaterials {
  bellOuter: ShaderMaterial;
  bellInner: ShaderMaterial;
  tentacles: ShaderMaterial;
  arms: ShaderMaterial;
}

export class VerletSystem {
  objects: Medusa[];
  count: number;
  springCount: number;
  time: number;
  stepsPerSecond: number;
  positions: Float64Array;
  hasMouse: boolean;
  addObject(object: Medusa): void;
  bake(): void;
  computeRestLengths(): void;
  writeTextureData(target: Float32Array): void;
  setMouseRay(origin: Vector3, direction: Vector3): void;
  update(dt: number): void;
}

export class Medusa {
  constructor(
    physics: VerletSystem,
    dome: DomeGeometry,
    materials: MedusaMaterials,
    id: number,
    count: number,
    subdivisions: number,
  );
  readonly object: Group;
  readonly transformationObject: Group;
  readonly insideMeshes: Mesh[];
  readonly outsideMeshes: Mesh[];
  readonly tentaclesMesh: Mesh;
  readonly armsMesh: Mesh;
  readonly medusaId: number;
  readonly anchorIds: Uint32Array;
  phase: number;
  charge: number;
  opacity: number;
  respawnCount: number;
  needsPositionUpdate: boolean;
  initPositions(): void;
  updatePointerInteraction(ray: Ray): void;
}

export class WaterVolume {
  readonly object: Mesh<BufferGeometry, ShaderMaterial>;
  update(time: number): void;
}

export class SeaParticles {
  constructor(count?: number);
  readonly object: Mesh<BufferGeometry, ShaderMaterial>;
  update(time: number, camera: PerspectiveCamera): void;
}

export class MedusaShadows {
  constructor(medusae: Medusa[], lightDirection: Vector3);
  readonly object: Mesh<BufferGeometry, ShaderMaterial>;
  update(time: number): void;
}

export function buildDomeGeometry(subdivisions: number): DomeGeometry;
export function createMedusaMaterials(positionTexture: DataTexture, size: number): MedusaMaterials;
