import {
  Color,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Object3D,
  PerspectiveCamera,
  PlaneGeometry,
  Vector2,
  Vector4,
} from 'three';
import { MeshStandardNodeMaterial } from 'three/webgpu';
import {
  attribute,
  cos,
  cross,
  float,
  int,
  Loop,
  max,
  mix,
  mod,
  mx_fractal_noise_float,
  mx_noise_float,
  normalize,
  sin,
  smoothstep,
  transformNormalToView,
  uniform,
  uniformArray,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import type { QualityPreset } from '../../core/Quality';
import { terrainHeightNode } from './Terrain';

const FIELD_SIZE = 72;
const HALF_FIELD = FIELD_SIZE / 2;
const TRAIL_POINTS = 40;
const TRAIL_LIFETIME = 18;

export class GrassField {
  private mesh?: InstancedMesh;
  private readonly time = uniform(0);
  private readonly wind = uniform(1);
  private readonly cameraXZ = uniform(new Vector2());
  private readonly trailPoints = Array.from(
    { length: TRAIL_POINTS },
    () => new Vector4(0, 0, -TRAIL_LIFETIME, 0),
  );
  private lastTrailPoint?: Vector2;
  private trailCursor = 0;
  private windTarget = 1;
  private count = 0;

  constructor(private readonly parent: Object3D) {}

  setQuality(quality: QualityPreset): void {
    if (this.count === quality.grassCount) return;
    this.destroyMesh();
    this.build(quality.grassCount);
  }

  setWind(enabled: boolean): void {
    this.windTarget = enabled ? 1 : 0;
  }

  update(dt: number, camera: PerspectiveCamera): void {
    this.time.value += dt;
    this.wind.value += (this.windTarget - this.wind.value) * Math.min(1, dt * 3.5);
    this.cameraXZ.value.set(camera.position.x, camera.position.z);

    const moved = this.lastTrailPoint
      ? this.lastTrailPoint.distanceToSquared(new Vector2(camera.position.x, camera.position.z)) > 0.075
      : true;
    if (moved) {
      this.trailPoints[this.trailCursor].set(camera.position.x, camera.position.z, this.time.value, 1);
      this.trailCursor = (this.trailCursor + 1) % TRAIL_POINTS;
      this.lastTrailPoint = new Vector2(camera.position.x, camera.position.z);
    }
  }

  private build(count: number): void {
    this.count = count;
    const geometry = new PlaneGeometry(1, 1, 1, 5);
    geometry.translate(0, 0.5, 0);

    const phases = new Float32Array(count);
    const offsets = new Float32Array(count * 3);
    const shapes = new Float32Array(count * 3);
    const material = new MeshStandardNodeMaterial({
      color: 0xffffff,
      roughness: 0.84,
      metalness: 0,
      side: DoubleSide,
    });

    const phase = attribute('aPhase', 'float');
    const offset = attribute('aOffset', 'vec3');
    const shape = attribute('aShape', 'vec3');
    const wrappedX = mod(offset.x.sub(this.cameraXZ.x).add(HALF_FIELD), FIELD_SIZE)
      .sub(HALF_FIELD)
      .add(this.cameraXZ.x);
    const wrappedZ = mod(offset.z.sub(this.cameraXZ.y).add(HALF_FIELD), FIELD_SIZE)
      .sub(HALF_FIELD)
      .add(this.cameraXZ.y);
    const wrappedXZ = vec2(wrappedX, wrappedZ);

    const drift = vec2(this.time.mul(-1.9), this.time.mul(-1.15));
    const gustNoise = mx_fractal_noise_float(
      vec3(wrappedXZ.add(drift).mul(0.017), this.time.mul(0.06)),
      3,
      2,
      0.5,
    );
    const swirlNoise = mx_noise_float(vec3(wrappedXZ.add(drift).mul(0.06), this.time.mul(0.35)));
    const windAngle = swirlNoise.mul(0.55).add(gustNoise.mul(0.3)).add(0.62);
    const windStrength = gustNoise.mul(0.5).add(0.5).mul(swirlNoise.mul(0.28).add(0.82));
    const windDirection = vec2(cos(windAngle), sin(windAngle));
    const ownDirection = vec2(cos(phase), sin(phase));

    const trail = uniformArray(this.trailPoints);
    const trample = float(0).toVar();
    const trampleDirection = vec2(0).toVar();
    Loop(TRAIL_POINTS, ({ i }) => {
      const point = trail.element(int(i));
      const delta = vec2(wrappedX.sub(point.x), wrappedZ.sub(point.y));
      const distance = delta.length();
      const life = this.time.sub(point.z).div(TRAIL_LIFETIME).oneMinus().clamp(0, 1).mul(point.w);
      const influence = smoothstep(0.06, 0.5, distance).oneMinus().mul(life);
      trample.assign(max(trample, influence));
      trampleDirection.addAssign(delta.div(distance.max(0.001)).mul(influence));
    });

    const windInfluence = windStrength.mul(0.8).mul(this.wind).clamp(0, 0.9);
    const facing = normalize(
      mix(ownDirection, windDirection, windInfluence)
        .add(trampleDirection.mul(0.85))
        .add(vec2(0.0001)),
    );
    const flutter = sin(this.time.mul(2.8).add(phase.mul(9)).add(wrappedX.mul(0.55))).mul(0.1);
    const sway = windStrength.mul(0.55).add(flutter).mul(this.wind).mul(0.85);
    const tilt = sway.add(trample.mul(0.72)).add(0.14).clamp(0.04, 1.48);
    const churchDistance = max(
      wrappedX.abs().sub(4.3),
      wrappedZ.add(28.4).abs().sub(4.9),
    );
    const churchClearing = smoothstep(0, 0.85, churchDistance);
    const height = shape.x.mul(trample.mul(0.08).oneMinus()).mul(churchClearing);

    const t = uv().y;
    const side = uv().x.sub(0.5);
    const theta = tilt.mul(t);
    const curvature = height.div(tilt.max(0.001));
    const up = sin(theta).mul(curvature);
    const out = cos(theta).oneMinus().mul(curvature);
    const rootY = terrainHeightNode(wrappedXZ);
    const across = vec3(facing.y.negate(), 0, facing.x);
    const taper = t.pow(2.4).mul(0.94).oneMinus().mul(0.94).add(0.06);

    material.positionNode = vec3(
      wrappedX.add(facing.x.mul(out)),
      rootY.add(up),
      wrappedZ.add(facing.y.mul(out)),
    ).add(across.mul(side.mul(shape.y.mul(taper))));

    const tangent = vec3(facing.x.mul(sin(theta)), cos(theta), facing.y.mul(sin(theta)));
    const faceNormal = normalize(cross(across, tangent));
    const roundedNormal = normalize(mix(faceNormal, across, side.mul(1.15)));
    material.normalNode = transformNormalToView(roundedNormal);

    const mesh = new InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    const identity = new Matrix4();
    const color = new Color();
    const lowColor = new Color(0xc8a24a);
    const highColor = new Color(0xd8b25e);
    const gridSize = Math.ceil(Math.sqrt(count));
    const cellSize = FIELD_SIZE / gridSize;

    for (let i = 0; i < count; i += 1) {
      const cellX = i % gridSize;
      const cellZ = Math.floor(i / gridSize);
      const x = -HALF_FIELD + (cellX + Math.random()) * cellSize;
      const z = -HALF_FIELD + (cellZ + Math.random()) * cellSize;

      mesh.setMatrixAt(i, identity);
      color.copy(lowColor).lerp(highColor, Math.random());
      color.offsetHSL((Math.random() - 0.5) * 0.025, 0, (Math.random() - 0.5) * 0.055);
      mesh.setColorAt(i, color);

      phases[i] = Math.random() * Math.PI * 2;
      offsets[i * 3] = x;
      offsets[i * 3 + 1] = 0;
      offsets[i * 3 + 2] = z;
      shapes[i * 3] = 0.6 + Math.random() * 0.4;
      shapes[i * 3 + 1] = 0.026 + Math.random() * 0.016;
      shapes[i * 3 + 2] = 0;
    }

    geometry.setAttribute('aPhase', new InstancedBufferAttribute(phases, 1));
    geometry.setAttribute('aOffset', new InstancedBufferAttribute(offsets, 3));
    geometry.setAttribute('aShape', new InstancedBufferAttribute(shapes, 3));
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

    this.mesh = mesh;
    this.parent.add(mesh);
  }

  private destroyMesh(): void {
    if (!this.mesh) return;
    this.parent.remove(this.mesh);
    this.mesh.geometry.dispose();
    const material = this.mesh.material as MeshStandardNodeMaterial;
    material.dispose();
    this.mesh.dispose();
    this.mesh = undefined;
  }

  dispose(): void {
    this.destroyMesh();
    this.count = 0;
  }
}
