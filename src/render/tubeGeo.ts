import * as THREE from 'three';
import type { Tube } from '../anatomy/sdf';

/** Tube geometry that follows a Tube centreline with a radius function of the arc parameter. */
export function tubeGeometry(tube: Tube, radius: (t: number) => number, t0 = 0, t1 = 1, seg = 72, radial = 14): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  let prevN = new THREE.Vector3(1, 0, 0);
  const rows = seg + 1;
  for (let i = 0; i < rows; i++) {
    const t = t0 + ((t1 - t0) * i) / seg;
    const { p, tan } = tube.at(t);
    const T = new THREE.Vector3(...tan);
    // parallel-transport a normal along the curve
    let N = prevN.clone().sub(T.clone().multiplyScalar(prevN.dot(T)));
    if (N.lengthSq() < 1e-6) N = new THREE.Vector3(0, 1, 0).cross(T);
    N.normalize();
    prevN = N;
    const B = new THREE.Vector3().crossVectors(T, N).normalize();
    const r = Math.max(0.02, radius(t));
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const n = N.clone().multiplyScalar(Math.cos(a)).add(B.clone().multiplyScalar(Math.sin(a)));
      pos.push(p[0] + n.x * r, p[1] + n.y * r, p[2] + n.z * r);
      nor.push(n.x, n.y, n.z);
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  // round caps
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}
