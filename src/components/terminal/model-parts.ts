import {
  Box3,
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type XYZ = [x: number, y: number, z: number];

const up = new Vector3(0, 1, 0);

export function metal(color: number, metalness: number, roughness: number) {
  return new MeshStandardMaterial({ color, metalness, roughness });
}

// Build each object in local space and batch by surface. A keycap, screw
// or pin can have its own transform without costing an extra draw call.
export class Parts {
  dark = metal(0x191c22, 0.62, 0.39);
  graphite = metal(0x343740, 0.78, 0.3);
  inset = metal(0x060911, 0.42, 0.5);
  steel = metal(0x9299a0, 0.83, 0.33);
  copper = metal(0xe47b45, 0.89, 0.25);
  gold = metal(0xffb177, 0.83, 0.24);
  light = new MeshStandardMaterial({
    color: 0xff9464,
    emissive: 0xff4c08,
    emissiveIntensity: 2.9,
  });
  readonly root = new Group();
  add(
    geometry: BufferGeometry,
    surface: Material,
    at: XYZ = [0, 0, 0],
    rotation: XYZ = [0, 0, 0],
  ) {
    const mesh = new Mesh(geometry, surface);
    mesh.position.set(...at);
    mesh.rotation.set(...rotation);
    this.root.add(mesh);
    return mesh;
  }
  box(size: XYZ, at: XYZ, mat: Material, r = 0, rotation?: XYZ) {
    const geo = r
      ? new RoundedBoxGeometry(...size, r < 0.04 ? 1 : 3, r)
      : new BoxGeometry(...size);
    return this.add(geo, mat, at, rotation);
  }
  ring(radius: number, wire: number, at: XYZ, mat: Material, rotation?: XYZ) {
    return this.add(new TorusGeometry(radius, wire, 10, 72), mat, at, rotation);
  }
  pin(at: XYZ, radius: number, mat: Material) {
    this.add(new SphereGeometry(radius, 16, 12), mat, at);
  }
  rod(a: XYZ, b: XYZ, radius: number, mat: Material) {
    const start = new Vector3(...a),
      end = new Vector3(...b);
    const length = end.distanceTo(start);
    const mesh = this.add(
      new CylinderGeometry(radius, radius, length, 10),
      mat,
    );
    mesh.position.lerpVectors(start, end, 0.5);
    mesh.quaternion.setFromUnitVectors(up, end.sub(start).normalize());
  }
  private readonly moving = new Group();
  mount(part: Parts, at: XYZ = [0, 0, 0]) {
    const group = part.batch(false);
    group.position.set(...at);
    this.moving.add(group);
    return group;
  }
  batch(centered = true) {
    const group = new Group();
    const surfaces = new Map<Material, BufferGeometry[]>();
    this.root.traverse((object) => {
      if (!(object instanceof Mesh)) return;
      object.updateMatrix();
      const geometry = object.geometry.index
        ? object.geometry.toNonIndexed()
        : object.geometry;
      geometry.applyMatrix4(object.matrix);
      const surface = object.material as Material;
      const parts = surfaces.get(surface) ?? [];
      parts.push(geometry);
      surfaces.set(surface, parts);
    });
    for (const [surface, parts] of surfaces) {
      group.add(new Mesh(mergeGeometries(parts), surface));
      for (const part of parts) part.dispose();
    }
    if (this.moving.children.length) group.add(this.moving);
    if (!centered) return group;
    group.position
      .copy(new Box3().setFromObject(group).getCenter(new Vector3()))
      .negate();
    return new Group().add(group);
  }
}
