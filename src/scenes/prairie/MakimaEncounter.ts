import {
  CanvasTexture,
  DynamicDrawUsage,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
} from 'three';
import type { PlayerControl } from '../../core/Input';
import type { ChurchAnchor } from './ChurchAnchor';

const MAKIMA_HEIGHT = 2.3;
const PULL_DURATION = 1;
const CONTROL_LOCK_DURATION = 2;
const TEXT_DURATION = 4;
const MIN_DISTANCE = 2;
const MAX_DISTANCE = 5;

export class MakimaEncounter {
  private readonly group = new Group();
  private readonly makima: Sprite;
  private readonly makimaMaterial: SpriteMaterial;
  private readonly caption: Sprite;
  private readonly captionMaterial: SpriteMaterial;
  private readonly stars: InstancedMesh;
  private readonly starPositions: Vector3[] = [];
  private readonly starScales: Vector3[] = [];
  private readonly starTransform = new Matrix4();
  private readonly lookMatrix = new Matrix4();
  private readonly startQuaternion = new Quaternion();
  private readonly targetQuaternion = new Quaternion();
  private readonly delta = new Vector3();
  private readonly desired = new Vector3();
  private readonly right = new Vector3();
  private readonly up = new Vector3();
  private readonly sample = new Vector3();
  private readonly projected = new Vector3();
  private triggered = false;
  private following = false;
  private ready = false;
  private elapsed = 0;

  constructor(
    parent: Group,
    private readonly church: ChurchAnchor,
    private readonly playerControl: PlayerControl,
    private readonly groundHeight: (x: number, z: number) => number,
  ) {
    const texture = new TextureLoader().load(
      new URL('./assets/makima.png', import.meta.url).href,
      () => { this.ready = true; },
    );
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    this.makimaMaterial = new SpriteMaterial({
      map: texture,
      transparent: true,
      alphaTest: 0.025,
      depthWrite: true,
      toneMapped: false,
    });
    this.makima = new Sprite(this.makimaMaterial);
    this.makima.scale.set(MAKIMA_HEIGHT * 499 / 942, MAKIMA_HEIGHT, 1);
    this.makima.position.set(0, church.floorHeight + MAKIMA_HEIGHT / 2, -30);

    this.captionMaterial = new SpriteMaterial({
      map: this.createCaptionTexture(),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    this.caption = new Sprite(this.captionMaterial);
    this.caption.scale.set(3.84, 0.6, 1);
    this.caption.visible = false;

    this.stars = this.createStars();
    this.stars.visible = false;
    this.group.add(this.makima, this.caption, this.stars);
    parent.add(this.group);
  }

  update(dt: number, camera: PerspectiveCamera): void {
    this.updateStars(camera);
    if (!this.triggered) {
      if (
        this.ready
        && this.playerControl.enabled
        && document.pointerLockElement
        && this.church.isDoorOpen
        && this.isVisible(camera)
      ) {
        this.trigger(camera);
      }
      return;
    }

    this.elapsed += dt;
    if (this.elapsed <= PULL_DURATION) {
      const progress = Math.min(1, this.elapsed / PULL_DURATION);
      const eased = progress * progress * (3 - 2 * progress);
      this.updateTargetQuaternion(camera);
      camera.quaternion.slerpQuaternions(this.startQuaternion, this.targetQuaternion, eased);
    }

    this.caption.visible = this.elapsed >= PULL_DURATION
      && this.elapsed <= PULL_DURATION + TEXT_DURATION;
    if (this.elapsed >= CONTROL_LOCK_DURATION && !this.following) {
      this.playerControl.enabled = true;
      this.following = true;
    }
    if (this.following) this.follow(dt, camera);
    this.updateCaptionPosition();
  }

  private trigger(camera: PerspectiveCamera): void {
    this.triggered = true;
    this.elapsed = 0;
    this.playerControl.enabled = false;
    this.startQuaternion.copy(camera.quaternion);
    this.updateTargetQuaternion(camera);
    this.stars.visible = true;
    this.updateCaptionPosition();
  }

  private isVisible(camera: PerspectiveCamera): boolean {
    camera.updateMatrixWorld();
    this.makima.updateMatrixWorld();
    this.right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    this.up.set(0, 1, 0).applyQuaternion(camera.quaternion);

    for (const x of [-0.32, 0, 0.32]) {
      for (const y of [-0.42, 0, 0.42]) {
        this.sample.copy(this.makima.position)
          .addScaledVector(this.right, this.makima.scale.x * x)
          .addScaledVector(this.up, this.makima.scale.y * y);
        this.projected.copy(this.sample).project(camera);
        if (
          Math.abs(this.projected.x) <= 1
          && Math.abs(this.projected.y) <= 1
          && this.projected.z >= -1
          && this.projected.z <= 1
          && this.church.hasLineOfSight(camera.position, this.sample)
        ) {
          return true;
        }
      }
    }
    return false;
  }

  private updateTargetQuaternion(camera: PerspectiveCamera): void {
    this.desired.copy(this.makima.position);
    this.desired.y += 0.25;
    this.lookMatrix.lookAt(camera.position, this.desired, camera.up);
    this.targetQuaternion.setFromRotationMatrix(this.lookMatrix);
  }

  private follow(dt: number, camera: PerspectiveCamera): void {
    this.delta.copy(this.makima.position).sub(camera.position);
    this.delta.y = 0;
    const distance = this.delta.length();
    if (distance >= MIN_DISTANCE && distance <= MAX_DISTANCE) return;
    if (distance < 0.001) this.delta.set(0, 0, 1);
    else this.delta.divideScalar(distance);

    const speed = distance > MAX_DISTANCE ? 11 : 8.5;
    const targetDistance = distance > MAX_DISTANCE ? 4.65 : 2.25;
    this.desired.copy(camera.position).addScaledVector(this.delta, targetDistance);
    this.desired.y = this.makima.position.y;
    const remaining = this.makima.position.distanceTo(this.desired);
    if (remaining > 0.001) {
      this.makima.position.lerp(this.desired, Math.min(1, speed * dt / remaining));
    }

    this.delta.copy(this.makima.position).sub(camera.position);
    this.delta.y = 0;
    const correctedDistance = this.delta.length();
    if (correctedDistance < MIN_DISTANCE) {
      if (correctedDistance < 0.001) this.delta.set(0, 0, 1);
      this.makima.position.copy(camera.position)
        .addScaledVector(this.delta.normalize(), MIN_DISTANCE);
    } else if (correctedDistance > MAX_DISTANCE) {
      this.makima.position.copy(camera.position)
        .addScaledVector(this.delta.normalize(), MAX_DISTANCE);
    }
    this.makima.position.y = this.groundHeight(this.makima.position.x, this.makima.position.z)
      + MAKIMA_HEIGHT / 2;
  }

  private updateCaptionPosition(): void {
    this.caption.position.copy(this.makima.position);
    this.caption.position.y += MAKIMA_HEIGHT / 2 + 0.18;
  }

  private createCaptionTexture(): CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 160;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Unable to create Makima caption.');
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = '700 64px Georgia, serif';
    context.shadowColor = '#000000';
    context.shadowBlur = 16;
    context.lineWidth = 6;
    context.strokeStyle = '#160000';
    context.strokeText('Ты пришёл. Хорошо.', 512, 80);
    context.fillStyle = '#c1121f';
    context.fillText('Ты пришёл. Хорошо.', 512, 80);
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    return texture;
  }

  private createStars(): InstancedMesh {
    const count = 450;
    let seed = 0x6d2b79f5;
    const random = () => {
      seed += 0x6d2b79f5;
      let value = seed;
      value = Math.imul(value ^ value >>> 15, value | 1);
      value ^= value + Math.imul(value ^ value >>> 7, value | 61);
      return ((value ^ value >>> 14) >>> 0) / 4294967296;
    };

    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const y = 0.06 + 0.92 * Math.pow(random(), 0.7);
      const radiusXZ = Math.sqrt(1 - y * y);
      this.starPositions.push(new Vector3(
        Math.cos(angle) * radiusXZ * 95,
        y * 95,
        Math.sin(angle) * radiusXZ * 95,
      ));

      const sizeSample = random();
      const detailSample = random();
      let size = 0.5 + detailSample * detailSample * 1.55;
      if (sizeSample > 0.985) size = 3.5 + detailSample * 2.5;
      else if (sizeSample > 0.88) size = 2.2 + detailSample * 4.2;
      this.starScales.push(new Vector3(size, size, size));
    }

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Unable to create red stars.');
    context.translate(128, 128);
    context.globalCompositeOperation = 'source-over';

    const halo = context.createRadialGradient(0, 0, 0, 0, 0, 48);
    halo.addColorStop(0, 'rgba(110, 0, 10, 1)');
    halo.addColorStop(0.08, 'rgba(150, 0, 16, 1)');
    halo.addColorStop(0.24, 'rgba(130, 0, 14, 0.72)');
    halo.addColorStop(0.58, 'rgba(90, 0, 12, 0.16)');
    halo.addColorStop(1, 'rgba(30, 0, 5, 0)');
    context.fillStyle = halo;
    context.fillRect(-48, -48, 96, 96);

    const drawRay = (angle: number, length: number, width: number, opacity: number) => {
      context.save();
      context.rotate(angle);
      context.globalAlpha = opacity;
      const gradient = context.createRadialGradient(0, 0, 0, 0, 0, length);
      gradient.addColorStop(0, '#f00018');
      gradient.addColorStop(0.12, '#d00014');
      gradient.addColorStop(0.55, 'rgba(180, 0, 18, 0.65)');
      gradient.addColorStop(1, 'rgba(30, 0, 5, 0)');
      context.fillStyle = gradient;
      context.shadowColor = '#c00018';
      context.shadowBlur = 5;
      context.beginPath();
      context.moveTo(0, -length);
      context.lineTo(-width, 0);
      context.lineTo(0, length);
      context.lineTo(width, 0);
      context.closePath();
      context.fill();
      context.restore();
    };

    for (let i = 0; i < 4; i += 1) {
      drawRay(i * Math.PI / 2, i % 2 === 0 ? 124 : 108, 4.2, 1);
    }
    for (let i = 0; i < 4; i += 1) {
      drawRay(Math.PI / 4 + i * Math.PI / 2, 26, 1.4, 0.8);
    }
    for (let i = 0; i < 8; i += 1) {
      drawRay(Math.PI / 8 + i * Math.PI / 4, i % 2 === 0 ? 22 : 15, 0.65, 0.55);
    }

    context.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const radius = i % 2 === 0 ? 38 : 4.5;
      const angle = -Math.PI / 2 + i * Math.PI / 4;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (i === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }
    context.closePath();
    context.fillStyle = '#70000c';
    context.shadowColor = '#a00014';
    context.shadowBlur = 10;
    context.fill();

    context.beginPath();
    context.arc(0, 0, 4.2, 0, Math.PI * 2);
    context.fillStyle = '#480006';
    context.shadowBlur = 9;
    context.fill();

    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    const material = new MeshBasicMaterial({
      color: 0xffffff,
      map,
      transparent: true,
      alphaTest: 0.01,
      depthWrite: false,
      toneMapped: false,
      fog: false,
    });
    const stars = new InstancedMesh(new PlaneGeometry(1, 1), material, count);
    stars.instanceMatrix.setUsage(DynamicDrawUsage);
    stars.frustumCulled = false;
    return stars;
  }

  private updateStars(camera: PerspectiveCamera): void {
    this.stars.position.set(camera.position.x, 0, camera.position.z);
    if (!this.stars.visible) return;
    for (let i = 0; i < this.starPositions.length; i += 1) {
      this.starTransform.compose(this.starPositions[i], camera.quaternion, this.starScales[i]);
      this.stars.setMatrixAt(i, this.starTransform);
    }
    this.stars.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.playerControl.enabled = true;
    this.makimaMaterial.map?.dispose();
    this.makimaMaterial.dispose();
    this.captionMaterial.map?.dispose();
    this.captionMaterial.dispose();
    this.stars.geometry.dispose();
    const starMaterial = this.stars.material as MeshBasicMaterial;
    starMaterial.map?.dispose();
    starMaterial.dispose();
    this.stars.dispose();
    this.group.removeFromParent();
  }
}
