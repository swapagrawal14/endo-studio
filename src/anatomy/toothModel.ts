/**
 * Procedural tooth built from the anatomy data: outer surface, enamel, pulp chamber and canals,
 * all as signed-distance fields in the tooth-local frame (mm).
 */
import type { CanalSpec, CanalVariant, RootSpec, ToothSpec, V3 } from '../core/types';
import { getTooth, getVariant, rootsFor } from '../data/teeth';
import { Tube, clamp, lerp, sdEllipsoid, smax, smin, smoothstep } from './sdf';

export interface CanalModel {
  spec: CanalSpec;
  tube: Tube;
  /** cusp tip / incisal reference point used for length measurement */
  ref: V3;
  /** straight distance reference → orifice */
  refToOrifice: number;
  /** reference → canal terminus (foramen) along the file path */
  canalLen: number;
  /** reference → radiographic (anatomic) apex */
  apexLen: number;
  /** anatomic apex of the root this canal exits */
  apex: V3;
}

export interface ToothModel {
  spec: ToothSpec;
  variant: CanalVariant;
  roots: RootSpec[];
  canals: CanalModel[];
  rootTubes: Tube[];
  bounds: { min: V3; max: V3 };
  outer(x: number, y: number, z: number): number;
  pulp(x: number, y: number, z: number): number;
  chamber(x: number, y: number, z: number): number;
  solid(x: number, y: number, z: number): number;
  enamelThickness(z: number): number;
  occlusalHeight(x: number, y: number): number;
  /** length along a canal from its reference point to arc parameter t */
  lengthAt(c: CanalModel, t: number): number;
  /** arc parameter t for a given length from the reference point */
  tAtLength(c: CanalModel, len: number): number;
}

const cache = new Map<string, ToothModel>();

export function getToothModel(fdi: number, variantId?: string): ToothModel {
  const key = `${fdi}:${variantId ?? ''}`;
  let m = cache.get(key);
  if (!m) {
    m = buildToothModel(getTooth(fdi), getVariant(fdi, variantId), rootsFor(fdi, variantId));
    cache.set(key, m);
  }
  return m;
}

function rootTube(r: RootSpec): Tube {
  const top: V3 = [r.start[0] * 0.7, r.start[1] * 0.7, Math.min(0.6, r.start[2] + 4)];
  const pts: V3[] = [top, r.start];
  const cv = r.curve ?? [0, 0];
  const N = 9;
  for (let i = 1; i <= N; i++) {
    const u = i / N;
    const b = Math.pow(u, 2.4);
    pts.push([
      r.start[0] + (r.apex[0] - r.start[0]) * u + cv[0] * b,
      r.start[1] + (r.apex[1] - r.start[1]) * u + cv[1] * b,
      r.start[2] + (r.apex[2] - r.start[2]) * u,
    ]);
  }
  return new Tube(pts, 1, 0.3, [r.halfWidth[0], r.halfWidth[1]], 1.9);
}

export function buildToothModel(spec: ToothSpec, variant: CanalVariant, roots: RootSpec[]): ToothModel {
  const c = spec.crown.v;
  const L = c.length;
  const anterior = spec.isAnterior;
  const isCanine = spec.cls === 'canine';
  const isMolar = spec.cls.endsWith('Molar');
  const expo = isMolar ? 2.9 : anterior ? 2.0 : 2.3;
  const rootTubes = roots.map(rootTube);
  const trunk = spec.trunk?.v ?? 0;

  /* ---------------- crown profile ---------------- */
  const prof = (z: number) => {
    const t = clamp(z / L, 0, 1);
    if (!anterior) {
      const a = lerp(c.mdCervix / 2, c.mdCrown / 2, smoothstep(0, 0.55, t)) * (1 - 0.07 * smoothstep(0.62, 1, t));
      const b = lerp(c.blCervix / 2, c.blCrown / 2, smoothstep(0, 0.32, t)) * (1 - 0.16 * smoothstep(0.35, 1, t));
      const cy = spec.arch === 'mandibular' && isMolar ? -0.35 * smoothstep(0.2, 1, t) : 0; // lingual crown tilt
      return { a, b, cy };
    }
    const a = isCanine
      ? lerp(c.mdCervix / 2, c.mdCrown / 2, smoothstep(0, 0.6, t))
      : lerp(c.mdCervix / 2, c.mdCrown / 2, smoothstep(0, 0.78, t));
    const bMax = c.blCrown / 2;
    const tip = isCanine ? 1.25 : 0.55;
    const b = t < 0.28 ? lerp(c.blCervix / 2, bMax, smoothstep(0, 0.28, t)) : lerp(bMax, tip, smoothstep(0.28, 1, t));
    const cy = (bMax - b) * 0.62; // labial face stays full, the lingual surface retreats
    return { a, b, cy };
  };
  const top = prof(L * 0.95);

  const cusps = spec.cusps;
  const occlusalHeight = (x: number, y: number): number => {
    if (anterior) {
      const ax = Math.abs(x) / Math.max(0.5, top.a);
      if (isCanine) {
        const cx = x - 0.25; // mesial cusp ridge a little shorter
        return L - 2.4 * Math.pow(Math.abs(cx) / Math.max(0.5, top.a), 1.15) - 0.15 * Math.max(0, -y);
      }
      return L - 0.9 * Math.pow(ax, 5) - (x < 0 ? 0.7 * Math.pow(ax, 2.2) : 0);
    }
    let h = -1e9;
    for (const cu of cusps) {
      const dx = x - cu.at[0], dy = y - cu.at[1];
      const dome = cu.at[2] - (dx * dx + dy * dy) / (2 * cu.r) * 0.9;
      h = h === -1e9 ? dome : smax(h, dome, 0.9);
    }
    // marginal ridges: the mesial and distal edges stand higher than the central fossa
    const ex = Math.abs(x) / Math.max(1, top.a);
    const ridge = L - 1.7 - 2.6 * (1 - Math.min(1, ex * ex * ex));
    return smax(h, ridge, 0.8);
  };

  const crown = (x: number, y: number, z: number): number => {
    const zz = Math.max(z, 0);
    const { a, b, cy } = prof(zz);
    const nx = Math.abs(x) / a, ny = Math.abs(y - cy) / b;
    const n = Math.pow(Math.pow(nx, expo) + Math.pow(ny, expo), 1 / expo);
    let side = (n - 1) * Math.min(a, b) * 0.92;
    if (anterior && !isCanine) {
      // lingual fossa with marginal ridges and cingulum left standing
      const f = sdEllipsoid(x, y, z, [0, -(prof(L * 0.55).b) + prof(L * 0.55).cy - 0.75, L * 0.6], [a * 0.62, 1.15, L * 0.27]);
      side = smax(side, -f, 0.5);
    }
    const capTop = (z - occlusalHeight(x, y)) * 0.72;
    const capBot = -z - (trunk > 0 ? 0.5 : 1.2);
    return smax(smax(side, capTop, 0.45), capBot, 0.3);
  };

  const trunkFn = (x: number, y: number, z: number): number => {
    if (trunk <= 0) return 10;
    const t = clamp(-z / (trunk + 0.5), 0, 1);
    const a = (c.mdCervix / 2) * lerp(1, 0.82, t);
    const b = (c.blCervix / 2) * lerp(1, 0.86, t);
    const nx = Math.abs(x) / a, ny = Math.abs(y) / b;
    const n = Math.pow(Math.pow(nx, 2.6) + Math.pow(ny, 2.6), 1 / 2.6);
    const side = (n - 1) * Math.min(a, b) * 0.9;
    return smax(smax(side, z - 0.5, 0.3), -z - trunk - 0.3, 1.2);
  };

  const outer = (x: number, y: number, z: number): number => {
    let d = smin(crown(x, y, z), trunkFn(x, y, z), 0.8);
    for (const rt of rootTubes) d = smin(d, rt.dist(x, y, z), trunk > 0 ? 0.9 : 1.4);
    return d;
  };

  /* ---------------- pulp ---------------- */
  const ch = spec.chamber.v;
  const chamber = (x: number, y: number, z: number): number => {
    if (anterior) {
      const t = clamp((z - ch.floorZ) / (ch.roofZ - ch.floorZ), 0, 1);
      const a = lerp(0.55, ch.halfMD, Math.pow(t, 1.8));
      const b = lerp(0.6, ch.halfBL, Math.pow(t, 0.9));
      const cyc = prof(Math.max(0, z)).cy * 0.6 + (prof(Math.max(0, z)).b - prof(0).b) * 0;
      const n = Math.hypot(x / a, (y - cyc) / b);
      let d = (n - 1) * Math.min(a, b);
      d = smax(d, z - ch.roofZ, 0.6);
      d = smax(d, ch.floorZ - 0.5 - z, 0.2);
      if (!isCanine) {
        // mesial and distal pulp horns
        for (const s of [-1, 1]) d = smin(d, sdEllipsoid(x, y, z, [s * ch.halfMD * 0.75, cyc, ch.roofZ - 0.3], [0.45, 0.5, 0.9]), 0.4);
      }
      return d;
    }
    const zc = (ch.floorZ + ch.roofZ) / 2;
    const hz = (ch.roofZ - ch.floorZ) / 2;
    const t = clamp((z - ch.floorZ) / (ch.roofZ - ch.floorZ), 0, 1);
    const a = ch.halfMD * lerp(0.86, 1, t), b = ch.halfBL * lerp(0.86, 1, t);
    const n = Math.pow(Math.pow(Math.abs(x) / a, 2.6) + Math.pow(Math.abs(y) / b, 2.6), 1 / 2.6);
    let d = (n - 1) * Math.min(a, b);
    // floor is slightly raised in the centre (orifices sit at the floor-wall junction)
    const floor = ch.floorZ + 0.35 * (1 - Math.min(1, n * n));
    d = smax(d, Math.abs(z - zc) - hz, 0.5);
    d = smax(d, floor - z, 0.3);
    const hs = spec.primary?.hornScale ?? 1;
    for (const cu of cusps) {
      d = smin(d, sdEllipsoid(x, y, z, [cu.at[0] * 0.62, cu.at[1] * 0.62, ch.roofZ + 0.35 * hs], [0.55 * hs, 0.55 * hs, 1.0 * hs]), 0.5);
    }
    return d;
  };

  const canals: CanalModel[] = variant.canals.map((cs) => {
    const tube = new Tube(cs.path, cs.rOrifice, cs.rApex, [1, 1], 1);
    let ref: V3;
    if (anterior) {
      ref = [0, prof(L).cy, occlusalHeight(0, 0)];
    } else {
      let best = cusps[0], bd = Infinity;
      for (const cu of cusps) {
        const d = Math.hypot(cu.at[0] - cs.orifice[0], cu.at[1] - cs.orifice[1]);
        if (d < bd) { bd = d; best = cu; }
      }
      ref = [best.at[0], best.at[1], occlusalHeight(best.at[0], best.at[1])];
    }
    const o = cs.path[0];
    const refToOrifice = Math.hypot(ref[0] - o[0], ref[1] - o[1], ref[2] - o[2]);
    const canalLen = refToOrifice + tube.len;
    const r = roots.find((rr) => rr.id === cs.rootId) ?? roots[0];
    const term = cs.path[cs.path.length - 1];
    const apex: V3 = [term[0], term[1], r.apex[2]];
    const apexLen = canalLen + Math.abs(term[2] - r.apex[2]);
    return { spec: cs, tube, ref, refToOrifice, canalLen, apexLen, apex };
  });

  const pulp = (x: number, y: number, z: number): number => {
    let d = chamber(x, y, z);
    for (const cm of canals) d = smin(d, cm.tube.dist(x, y, z), 0.35);
    return d;
  };

  const solid = (x: number, y: number, z: number): number => {
    const o = outer(x, y, z);
    if (o > 1.5) return o;
    return smax(o, -pulp(x, y, z), 0.15);
  };

  const enamelThickness = (z: number): number => {
    if (z <= 0) return 0;
    const t = z / L;
    const es = spec.primary?.enamelScale;
    if (es) return es * (lerp(0.15, 1.1, smoothstep(0, 0.3, t)) + 1.1 * smoothstep(0.55, 1, t));
    if (anterior) return lerp(0.15, 0.75, smoothstep(0, 0.3, t)) + 0.35 * smoothstep(0.6, 1, t);
    return lerp(0.15, 1.1, smoothstep(0, 0.3, t)) + 1.1 * smoothstep(0.55, 1, t);
  };

  let maxRoot = 0, minY = -c.blCrown / 2, maxY = c.blCrown / 2;
  for (const r of roots) {
    maxRoot = Math.max(maxRoot, -r.apex[2]);
    minY = Math.min(minY, r.apex[1] - r.halfWidth[1]);
    maxY = Math.max(maxY, r.apex[1] + r.halfWidth[1]);
  }
  const mx = c.mdCrown / 2 + 1.2;
  const bounds = { min: [-mx, minY - 1.2, -maxRoot - 1.2] as V3, max: [mx, maxY + 1.2, L + 1.0] as V3 };

  const lengthAt = (cm: CanalModel, t: number) => cm.refToOrifice + clamp(t, 0, 1) * cm.tube.len;
  const tAtLength = (cm: CanalModel, len: number) => clamp((len - cm.refToOrifice) / cm.tube.len, 0, 1);

  return { spec, variant, roots, canals, rootTubes, bounds, outer, pulp, chamber, solid, enamelThickness, occlusalHeight, lengthAt, tAtLength };
}
