import { useMemo } from 'react';
import * as THREE from 'three';
import { useApp } from '../core/store';
import { getSession } from '../anatomy/session';
import { materials } from './materials';

/** Rubber dam sheet with the tooth punched through (tooth-local; sheet in the xy plane). */
export function DamSheet({ z = 0.9 }: { z?: number }) {
  const fdi = useApp((s) => s.proc.case.fdi);
  const variantId = useApp((s) => s.proc.case.variantId);
  const { model } = getSession(fdi, variantId);
  const c = model.spec.crown.v;
  const geo = useMemo(() => {
    const S = 24;
    const shape = new THREE.Shape();
    shape.moveTo(-S, -S); shape.lineTo(S, -S); shape.lineTo(S, S); shape.lineTo(-S, S); shape.lineTo(-S, -S);
    const hole = new THREE.Path();
    const a = c.mdCervix / 2 + 0.15, b = c.blCervix / 2 + 0.15;
    for (let i = 0; i <= 48; i++) {
      const t = (i / 48) * Math.PI * 2;
      const x = a * Math.cos(t), y = b * Math.sin(t);
      i ? hole.lineTo(x, y) : hole.moveTo(x, y);
    }
    shape.holes.push(hole);
    const g = new THREE.ShapeGeometry(shape, 48);
    // drape: the sheet curls up around the neck (inverted edge) and sags away from it
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      const r = Math.hypot(x / a, y / b);
      const lift = 0.9 * Math.exp(-(r - 1) * 3.2);
      const sag = -0.012 * (x * x + y * y) * 0.12 + 0.25 * Math.sin(x * 0.35) * Math.cos(y * 0.3);
      p.setZ(i, lift + sag);
    }
    g.computeVertexNormals();
    return g;
  }, [c.mdCervix, c.blCervix]);
  const M = materials();
  return <mesh geometry={geo} material={M.dam} position={[0, 0, z]} raycast={() => {}} />;
}
