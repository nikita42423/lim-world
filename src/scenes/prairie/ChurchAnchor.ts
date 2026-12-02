import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Path,
  Raycaster,
  RepeatWrapping,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { terrainHeight } from './Terrain';

interface WallCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const PLAYER_RADIUS = 0.26;
const CHURCH_X = 0;
const CHURCH_Z = -25;

export class ChurchAnchor {
  private readonly group = new Group();
  private readonly colliders: WallCollider[] = [];
  private readonly wallMeshes: Mesh[] = [];
  private readonly raycaster = new Raycaster();
  private readonly doorHinges: Array<{ group: Group; side: number }> = [];
  private doorOpenAmount = 0;
  private doorOpening = false;
  private readonly trim = new MeshStandardMaterial({ color: 0xe4e0d2, roughness: 0.9 });
  private readonly door = new MeshStandardMaterial({ color: 0xd8d5c8, roughness: 0.86 });
  private readonly inset = new MeshStandardMaterial({ color: 0xbcbcaf, roughness: 0.94 });
  private readonly glass = new MeshStandardMaterial({
    color: 0x242b29,
    roughness: 0.48,
    metalness: 0.12,
    side: DoubleSide,
  });
  private readonly recess = new MeshBasicMaterial({ color: 0x171b19, side: DoubleSide });
  private readonly roof = new MeshStandardMaterial({ color: 0x504e48, roughness: 0.98, side: DoubleSide });
  private readonly roofLine = new MeshStandardMaterial({ color: 0x666159, roughness: 1 });
  private readonly foundation = new MeshStandardMaterial({ color: 0xaaa696, roughness: 1 });

  constructor(parent: Object3D) {
    this.group.position.set(CHURCH_X, terrainHeight(CHURCH_X, CHURCH_Z), CHURCH_Z);

    const bodySiding = this.makeSidingMaterial(1.45);
    const towerSiding = this.makeSidingMaterial(3.6);

    this.addBox(this.group, 7.6, 0.34, 7.2, 0, 0.02, -3.6, this.foundation);
    this.addShell(bodySiding, towerSiding);

    this.addMainRoof();
    this.addSpire();
    this.addTowerTrim();
    this.addFrontWindows();
    this.addSideWindows();
    this.addDoor();
    this.addSteps();

    parent.add(this.group);
  }

  get isDoorOpen(): boolean {
    return this.doorOpenAmount >= 0.82;
  }

  get floorHeight(): number {
    return this.group.position.y + 0.19;
  }

  update(dt: number, playerPosition: Vector3): void {
    const distance = Math.hypot(
      playerPosition.x - CHURCH_X,
      playerPosition.z - (CHURCH_Z + 0.63),
    );
    if (distance <= 1) this.doorOpening = true;
    if (!this.doorOpening || this.doorOpenAmount >= 1) return;

    this.doorOpenAmount = Math.min(1, this.doorOpenAmount + dt * 3.2);
    const eased = this.doorOpenAmount * this.doorOpenAmount * (3 - 2 * this.doorOpenAmount);
    for (const hinge of this.doorHinges) {
      hinge.group.rotation.y = -hinge.side * Math.PI / 2 * eased;
    }
  }

  getGroundHeight(x: number, z: number): number | undefined {
    const localX = x - CHURCH_X;
    const localZ = z - CHURCH_Z;
    const insideNave = Math.abs(localX) <= 3.64 && localZ >= -7.04 && localZ <= 0;
    const insideTower = Math.abs(localX) <= 1.4 && localZ > 0 && localZ <= 0.29;
    if (insideNave || insideTower) return this.floorHeight;

    const steps = [
      { width: 2.16, minZ: 0.25, maxZ: 0.73, height: 0.36 },
      { width: 2.4, minZ: 0.29, maxZ: 1.15, height: 0.26 },
      { width: 2.65, minZ: 0.335, maxZ: 1.585, height: 0.14 },
    ];
    for (const step of steps) {
      if (Math.abs(localX) <= step.width / 2 && localZ >= step.minZ && localZ <= step.maxZ) {
        return this.group.position.y + step.height;
      }
    }
    return undefined;
  }

  resolveMovement(previous: Vector3, next: Vector3): void {
    const fromX = previous.x - CHURCH_X;
    const fromZ = previous.z - CHURCH_Z;
    const targetX = next.x - CHURCH_X;
    const targetZ = next.z - CHURCH_Z;

    let resolvedX = this.collides(targetX, fromZ) ? fromX : targetX;
    let resolvedZ = this.collides(resolvedX, targetZ) ? fromZ : targetZ;
    if (this.collides(resolvedX, resolvedZ)) {
      resolvedX = fromX;
      resolvedZ = fromZ;
    }

    next.x = resolvedX + CHURCH_X;
    next.z = resolvedZ + CHURCH_Z;
  }

  hasLineOfSight(from: Vector3, to: Vector3): boolean {
    this.group.updateMatrixWorld(true);
    const direction = to.clone().sub(from);
    const distance = direction.length();
    if (distance === 0) return true;
    this.raycaster.set(from, direction.normalize());
    this.raycaster.near = 0;
    this.raycaster.far = Math.max(0, distance - 0.35);
    return this.raycaster.intersectObjects(this.wallMeshes, false).length === 0;
  }

  private collides(x: number, z: number): boolean {
    const blockedByDoor = this.doorOpenAmount < 0.82
      && x > -0.89 - PLAYER_RADIUS && x < 0.89 + PLAYER_RADIUS
      && z > 0.56 - PLAYER_RADIUS && z < 0.7 + PLAYER_RADIUS;
    if (blockedByDoor) return true;
    return this.colliders.some((wall) => (
      x > wall.minX - PLAYER_RADIUS && x < wall.maxX + PLAYER_RADIUS
      && z > wall.minZ - PLAYER_RADIUS && z < wall.maxZ + PLAYER_RADIUS
    ));
  }

  private addShell(bodySiding: MeshStandardMaterial, towerSiding: MeshStandardMaterial): void {
    this.addBox(this.group, 3.12, 0.34, 0.6, 0, 0.02, 0.15, this.foundation);
    this.addWall(0.16, 3.5, 7.2, -3.72, 1.79, -3.6, bodySiding);
    this.addWall(0.16, 3.5, 7.2, 3.72, 1.79, -3.6, bodySiding);
    this.addWall(7.6, 3.5, 0.16, 0, 1.79, -7.12, bodySiding);
    this.addWall(2.24, 3.5, 0.16, -2.68, 1.79, -0.08, bodySiding);
    this.addWall(2.24, 3.5, 0.16, 2.68, 1.79, -0.08, bodySiding);

    this.addWall(0.16, 8.2, 3, -1.48, 4.12, -1.05, towerSiding);
    this.addWall(0.16, 8.2, 3, 1.48, 4.12, -1.05, towerSiding);
    this.addWall(0.61, 8.2, 0.16, -1.255, 4.12, 0.37, towerSiding);
    this.addWall(0.61, 8.2, 0.16, 1.255, 4.12, 0.37, towerSiding);
    this.addBox(this.group, 1.9, 5.28, 0.16, 0, 5.56, 0.37, towerSiding);
    this.addBox(this.group, 3.12, 4.7, 0.16, 0, 5.85, -2.47, towerSiding);
    const ceiling = this.addBox(this.group, 7.28, 0.12, 6.96, 0, 3.43, -3.56, this.recess);
    this.wallMeshes.push(ceiling);
  }

  private makeSidingMaterial(repeatY: number): MeshStandardMaterial {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 512;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Unable to create church siding texture.');

    context.fillStyle = '#d5d2c4';
    context.fillRect(0, 0, canvas.width, canvas.height);
    for (let row = 0; row < 16; row += 1) {
      const y = row * 32;
      const shade = 199 + (row % 4) * 3;
      context.fillStyle = `rgb(${shade + 8}, ${shade + 7}, ${shade})`;
      context.fillRect(0, y + 2, 256, 29);
      context.fillStyle = '#aaa89b';
      context.fillRect(0, y, 256, 2);
      context.fillStyle = '#e5e1d4';
      context.fillRect(0, y + 2, 256, 1);
      for (let grain = 0; grain < 9; grain += 1) {
        const gx = (grain * 71 + row * 43) % 256;
        const length = 12 + ((grain * 19 + row * 7) % 44);
        context.fillStyle = 'rgba(91, 86, 73, 0.09)';
        context.fillRect(gx, y + 8 + (grain % 3) * 5, length, 1);
      }
    }

    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.repeat.set(2, repeatY);
    texture.anisotropy = 4;

    return new MeshStandardMaterial({ color: 0xf0ede2, map: texture, roughness: 0.96 });
  }

  private addMainRoof(): void {
    const leftFront = [-4.08, 3.58, 0.2];
    const rightFront = [4.08, 3.58, 0.2];
    const leftBack = [-4.08, 3.58, -7.4];
    const rightBack = [4.08, 3.58, -7.4];
    const ridgeFront = [0, 5.72, -1.05];
    const ridgeBack = [0, 5.72, -6.35];
    const positions = [
      ...leftFront, ...rightFront, ...ridgeFront,
      ...leftFront, ...ridgeFront, ...ridgeBack,
      ...leftFront, ...ridgeBack, ...leftBack,
      ...rightFront, ...ridgeBack, ...ridgeFront,
      ...rightFront, ...rightBack, ...ridgeBack,
      ...leftBack, ...ridgeBack, ...rightBack,
    ];
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    this.group.add(new Mesh(geometry, this.roof));

    this.addBox(this.group, 8.3, 0.16, 0.16, 0, 3.54, 0.22, this.trim);
    this.addBox(this.group, 0.16, 0.16, 7.7, -4.08, 3.54, -3.6, this.trim);
    this.addBox(this.group, 0.16, 0.16, 7.7, 4.08, 3.54, -3.6, this.trim);
    this.addBeam(this.group, new Vector3(-4.08, 3.58, 0.2), new Vector3(0, 5.72, -1.05), 0.1, this.trim);
    this.addBeam(this.group, new Vector3(4.08, 3.58, 0.2), new Vector3(0, 5.72, -1.05), 0.1, this.trim);
  }

  private addSpire(): void {
    const baseY = 8.24;
    const height = 4.85;
    const halfWidth = 1.78;
    const spire = new Mesh(new ConeGeometry(halfWidth * Math.SQRT2, height, 4), this.roof);
    spire.position.set(0, baseY + height / 2, -1.05);
    spire.rotation.y = Math.PI / 4;
    this.group.add(spire);

    this.addBox(this.group, 3.68, 0.16, 3.68, 0, baseY, -1.05, this.trim);
    for (let row = 1; row < 24; row += 1) {
      const t = row / 25;
      const width = halfWidth * 2 * (1 - t);
      const y = baseY + height * t;
      this.addBox(this.group, width, 0.024, 0.026, 0, y, -1.05 + width / 2, this.roofLine);
      this.addBox(this.group, width, 0.024, 0.026, 0, y, -1.05 - width / 2, this.roofLine);
      this.addBox(this.group, 0.026, 0.024, width, width / 2, y, -1.05, this.roofLine);
      this.addBox(this.group, 0.026, 0.024, width, -width / 2, y, -1.05, this.roofLine);
    }

    for (const x of [-halfWidth, halfWidth]) {
      for (const z of [-1.05 - halfWidth, -1.05 + halfWidth]) {
        this.addBeam(this.group, new Vector3(x, baseY, z), new Vector3(0, baseY + height, -1.05), 0.035, this.roofLine);
      }
    }
  }

  private addTowerTrim(): void {
    for (const x of [-1.53, 1.53]) {
      this.addBox(this.group, 0.13, 8.18, 0.12, x, 4.13, 0.48, this.trim);
    }
    for (const y of [0.2, 3.02, 5.42, 8.12]) {
      this.addBox(this.group, 3.24, 0.14, 0.14, 0, y, 0.5, this.trim);
    }
    this.addBox(this.group, 3.28, 0.2, 3.14, 0, 5.43, -1.05, this.trim);

    this.addArchWindow(this.group, 0, 3.28, 0.51, 0.96, 1.94, true);
    this.addArchWindow(this.group, -0.57, 5.79, 0.51, 0.88, 1.85, false, true);
    this.addArchWindow(this.group, 0.57, 5.79, 0.51, 0.88, 1.85, false, true);
    this.addBox(this.group, 0.12, 2.05, 0.15, 0, 6.67, 0.54, this.trim);
  }

  private addFrontWindows(): void {
    this.addArchWindow(this.group, -2.68, 0.84, 0.025, 1.04, 2.12, true);
    this.addArchWindow(this.group, 2.68, 0.84, 0.025, 1.04, 2.12, true);
    for (const x of [-3.73, 3.73]) {
      this.addBox(this.group, 0.13, 3.5, 0.12, x, 1.79, 0.04, this.trim);
    }
  }

  private addSideWindows(): void {
    for (const side of [-1, 1]) {
      const naveSide = new Group();
      naveSide.position.set(side * 3.81, 0, -3.65);
      naveSide.rotation.y = side * Math.PI / 2;
      this.group.add(naveSide);
      this.addArchWindow(naveSide, -1.85, 0.88, 0.02, 1, 2.04, true);
      this.addArchWindow(naveSide, 0, 0.88, 0.02, 1, 2.04, true);
      this.addArchWindow(naveSide, 1.85, 0.88, 0.02, 1, 2.04, true);

      const towerSide = new Group();
      towerSide.position.set(side * 1.57, 0, -1.05);
      towerSide.rotation.y = side * Math.PI / 2;
      this.group.add(towerSide);
      this.addArchWindow(towerSide, 0, 5.79, 0.015, 1.02, 1.85, false, true);
    }
  }

  private addDoor(): void {
    const bottom = 0.19;
    const height = 2.16;
    const frameZ = 0.56;

    this.addBox(this.group, 0.1, 2.62, 0.16, -0.96, 1.5, frameZ, this.trim);
    this.addBox(this.group, 0.1, 2.62, 0.16, 0.96, 1.5, frameZ, this.trim);
    this.addBox(this.group, 2.02, 0.1, 0.16, 0, 2.79, frameZ, this.trim);
    this.addBox(this.group, 1.84, 0.1, 0.16, 0, 2.4, frameZ, this.trim);
    this.addBox(this.group, 1.76, 0.27, 0.04, 0, 2.59, frameZ + 0.015, this.glass);
    this.addBox(this.group, 0.04, 0.27, 0.055, 0, 2.59, frameZ + 0.045, this.trim);
    this.addBox(this.group, 1.94, 0.08, 0.22, 0, bottom - 0.025, frameZ, this.trim);

    for (const side of [-1, 1]) {
      const hinge = new Group();
      hinge.position.set(side * 0.9, 0, 0.63);
      this.doorHinges.push({ group: hinge, side });
      this.group.add(hinge);

      const x = -side * 0.45;
      this.addBox(hinge, 0.9, height, 0.07, x, bottom + height / 2, 0, this.door);
      this.addBox(hinge, 0.59, 0.73, 0.025, x, 1.73, 0.047, this.inset);
      this.addBox(hinge, 0.52, 0.66, 0.028, x, 1.73, 0.065, this.glass);
      this.addBox(hinge, 0.032, 0.66, 0.04, x, 1.73, 0.085, this.trim);
      this.addBox(hinge, 0.52, 0.035, 0.04, x, 1.73, 0.085, this.trim);

      this.addBox(hinge, 0.59, 0.73, 0.025, x, 0.74, 0.047, this.inset);
      this.addBox(hinge, 0.51, 0.63, 0.03, x, 0.74, 0.066, this.door);
      this.addBox(hinge, 0.035, 0.22, 0.055, -side * 0.75, 1.18, 0.09, this.inset);
    }
  }

  private addSteps(): void {
    this.addBox(this.group, 2.65, 0.14, 1.25, 0, 0.07, 0.96, this.foundation);
    this.addBox(this.group, 2.4, 0.14, 0.86, 0, 0.19, 0.72, this.trim);
    this.addBox(this.group, 2.16, 0.12, 0.48, 0, 0.3, 0.49, this.trim);

    for (const x of [-1.3, 1.3]) {
      for (const z of [0.48, 1.48]) {
        this.addBox(this.group, 0.11, 0.83, 0.11, x, 0.5, z, this.trim);
        this.addBox(this.group, 0.16, 0.08, 0.16, x, 0.94, z, this.trim);
      }
      this.addBox(this.group, 0.11, 0.1, 1.12, x, 0.86, 0.98, this.trim);
      this.addBox(this.group, 0.07, 0.38, 0.07, x, 0.58, 0.98, this.trim);
    }
  }

  private addArchWindow(
    parent: Group,
    x: number,
    bottom: number,
    z: number,
    width: number,
    height: number,
    mullions: boolean,
    louvers = false,
  ): void {
    const panel = new Mesh(new ShapeGeometry(this.archShape(width - 0.18, height - 0.1)), this.recess);
    panel.position.set(x, bottom + 0.04, z + 0.085);
    parent.add(panel);

    const border = 0.085;
    const frameShape = this.archShape(width, height);
    frameShape.holes.push(this.archPath(width - border * 2, height - border, -0.025));
    const frame = new Mesh(new ExtrudeGeometry(frameShape, {
      depth: 0.065,
      bevelEnabled: false,
      curveSegments: 24,
    }), this.trim);
    frame.position.set(x, bottom, z + 0.012);
    parent.add(frame);
    this.addBox(parent, width + 0.16, 0.1, 0.18, x, bottom - 0.015, z + 0.025, this.trim);

    const radius = (width - border * 2) / 2;
    const archSpring = bottom + height - width / 2;
    if (mullions) {
      this.addBox(parent, 0.045, height - 0.15, 0.055, x, bottom + (height - 0.15) / 2, z + 0.09, this.trim);
      this.addBox(parent, width - 0.14, 0.05, 0.055, x, archSpring - 0.12, z + 0.09, this.trim);
      for (const side of [-1, 1]) {
        const mx = side * radius * 0.52;
        const top = archSpring + Math.sqrt(radius * radius - mx * mx);
        this.addBox(parent, 0.035, top - bottom - 0.12, 0.05, x + mx, (top + bottom + 0.12) / 2, z + 0.088, this.trim);
      }
    }

    if (louvers) {
      for (let y = bottom + 0.18; y < archSpring + radius * 0.65; y += 0.14) {
        const relativeY = y - archSpring;
        const availableWidth = relativeY > 0
          ? Math.sqrt(Math.max(0, radius * radius - relativeY * relativeY)) * 2
          : radius * 2;
        this.addBox(parent, availableWidth, 0.035, 0.05, x, y, z + 0.088, this.inset);
      }
    }
  }

  private archShape(width: number, height: number): Shape {
    const shape = new Shape();
    this.defineArch(shape, width, height, 0);
    return shape;
  }

  private archPath(width: number, height: number, bottom: number): Path {
    const path = new Path();
    this.defineArch(path, width, height, bottom, true);
    return path;
  }

  private defineArch(path: Path, width: number, height: number, bottom: number, reverse = false): void {
    const radius = width / 2;
    const spring = bottom + height - radius;
    if (reverse) {
      path.moveTo(-radius, bottom);
      path.lineTo(radius, bottom);
      path.lineTo(radius, spring);
      path.absarc(0, spring, radius, 0, Math.PI, false);
      path.lineTo(-radius, bottom);
    } else {
      path.moveTo(-radius, bottom);
      path.lineTo(-radius, spring);
      path.absarc(0, spring, radius, Math.PI, 0, true);
      path.lineTo(radius, bottom);
    }
    path.closePath();
  }

  private addWall(
    width: number,
    height: number,
    depth: number,
    x: number,
    y: number,
    z: number,
    material: Material,
  ): void {
    const wall = this.addBox(this.group, width, height, depth, x, y, z, material);
    this.wallMeshes.push(wall);
    this.colliders.push({
      minX: x - width / 2,
      maxX: x + width / 2,
      minZ: z - depth / 2,
      maxZ: z + depth / 2,
    });
  }

  private addBox(
    parent: Group,
    width: number,
    height: number,
    depth: number,
    x: number,
    y: number,
    z: number,
    material: Material,
  ): Mesh {
    const mesh = new Mesh(new BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }

  private addBeam(parent: Group, start: Vector3, end: Vector3, thickness: number, material: Material): void {
    const direction = end.clone().sub(start);
    const mesh = new Mesh(new CylinderGeometry(thickness / 2, thickness / 2, direction.length(), 6), material);
    mesh.position.copy(start).add(end).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), direction.normalize());
    parent.add(mesh);
  }

  dispose(): void {
    const geometries = new Set<BufferGeometry>();
    const materials = new Set<Material>();
    const textures = new Set<CanvasTexture>();
    this.group.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      geometries.add(object.geometry);
      const meshMaterials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of meshMaterials) {
        materials.add(material);
        if (material instanceof MeshStandardMaterial && material.map instanceof CanvasTexture) {
          textures.add(material.map);
        }
      }
    });
    for (const geometry of geometries) geometry.dispose();
    for (const material of materials) material.dispose();
    for (const texture of textures) texture.dispose();
    this.group.removeFromParent();
  }
}
