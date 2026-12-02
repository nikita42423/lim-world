import {
  Mesh,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Vector2,
} from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import {
  normalize,
  positionLocal,
  sin,
  transformNormalToView,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';

export function terrainHeight(x: number, z: number): number {
  return Math.sin(x * 0.055 + z * 0.021) * 0.22
    + Math.sin(z * 0.083 - x * 0.017) * 0.12
    + Math.sin((x + z) * 0.19) * 0.035;
}

// TSL's concrete vector node types vary between operations; both inputs and outputs are vec2/float nodes.
export function terrainHeightNode(p: any): any {
  const broad = sin(p.x.mul(0.055).add(p.y.mul(0.021))).mul(0.22);
  const medium = sin(p.y.mul(0.083).sub(p.x.mul(0.017))).mul(0.12);
  const fine = sin(p.x.add(p.y).mul(0.19)).mul(0.035);
  return broad.add(medium).add(fine);
}

export class PrairieGround {
  private readonly mesh: Mesh<PlaneGeometry, MeshStandardNodeMaterial>;
  private readonly offset = uniform(new Vector2());

  constructor(parent: Object3D) {
    const geometry = new PlaneGeometry(180, 180, 128, 128);
    geometry.rotateX(-Math.PI / 2);

    const material = new MeshStandardNodeMaterial({
      color: 0xa9863d,
      roughness: 1,
      metalness: 0,
    });
    const worldXZ = positionLocal.xz.add(this.offset);
    material.positionNode = vec3(
      positionLocal.x,
      terrainHeightNode(worldXZ).sub(0.015),
      positionLocal.z,
    );

    const epsilon = 0.35;
    const dx = terrainHeightNode(worldXZ.add(vec2(epsilon, 0)))
      .sub(terrainHeightNode(worldXZ.sub(vec2(epsilon, 0))));
    const dz = terrainHeightNode(worldXZ.add(vec2(0, epsilon)))
      .sub(terrainHeightNode(worldXZ.sub(vec2(0, epsilon))));
    material.normalNode = transformNormalToView(normalize(vec3(dx.negate(), epsilon * 2, dz.negate())));

    this.mesh = new Mesh(geometry, material);
    this.mesh.frustumCulled = false;
    parent.add(this.mesh);
  }

  update(camera: PerspectiveCamera): void {
    this.offset.value.set(camera.position.x, camera.position.z);
    this.mesh.position.set(camera.position.x, 0, camera.position.z);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.mesh.removeFromParent();
  }
}
