/**
 * Intraoral periapical (IOPA) radiograph, computed by projecting the voxel tooth and a modelled
 * alveolar bone along the buccolingual axis, then drawing radiopaque instruments and filling.
 * Film: size 2 (31 x 41 mm). Mounted labially: the patient's right is on the viewer's left.
 */
import type { V3 } from '../core/types';
import type { Session } from '../anatomy/session';
import type { CanalModel } from '../anatomy/toothModel';
import { canalRadius } from '../anatomy/canalShape';
import type { CanalProgress } from '../core/types';
import { smoothstep } from '../anatomy/sdf';

export interface XrayOverlay {
  files?: { canalId: string; lengthMm: number; size: number }[];
  cones?: { canalId: string; lengthMm: number; size: number; taper: number; buckleMm?: number }[];
  /** `fromMm`: coronal end of the fill (mm from the reference point); omitted = drawn from the reference point */
  fills?: { canalId: string; lengthMm: number; voids: number; overfillMm: number; density?: number; puffMm?: number; fromMm?: number }[];
  /** intra-orifice barriers, drawn inside the canal between two lengths from the reference point */
  barriers?: { canalId: string; fromMm: number; toMm: number; material: 'gic' | 'rmgic' | 'flowable' | 'mta' }[];
  restoration?: 'composite' | 'amalgam' | 'temporary' | 'crown' | null;
  /** a definitive core: the access restoration fills the pulp chamber down to its floor */
  coreToFloor?: boolean;
  progress?: Record<string, CanalProgress>;
  /** extra radiopaque/radiolucent drawing (successor bud, MTA, pastes); P maps tooth-local mm to canvas px */
  draw?: (g: CanvasRenderingContext2D, P: (p: V3) => [number, number], ppm: number, up: number) => void;
}

export interface XrayCase {
  lesionMm: number;
  deepCaries: boolean;
  restoration: 'none' | 'amalgam' | 'composite';
  pdlWidening: boolean;
}

const PPM = 10; // output pixels per mm
const LOW = 5; // density buffer pixels per mm

// deterministic hash noise for bone trabeculae and film grain
function hash(x: number, y: number) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function trabecular(x: number, y: number) {
  return 0.55 * vnoise(x * 1.6, y * 1.6) + 0.3 * vnoise(x * 3.7, y * 3.7) + 0.15 * vnoise(x * 8, y * 8);
}

export function filmSize(s: Session) {
  return s.model.spec.isAnterior ? { w: 31, h: 41 } : { w: 41, h: 31 };
}

/** Points (tooth-local) along an instrument inserted to `len` mm from the reference point. */
export function instrumentPath(s: Session, c: CanalModel, len: number, above = 6): V3[] {
  const pts: V3[] = [];
  const o = c.spec.path[0];
  const dir = [c.ref[0] - o[0], c.ref[1] - o[1], c.ref[2] - o[2]];
  const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1;
  pts.push([c.ref[0] + (dir[0] / dl) * above, c.ref[1] + (dir[1] / dl) * above, c.ref[2] + (dir[2] / dl) * above]);
  pts.push(c.ref);
  const tEnd = (len - c.refToOrifice) / c.tube.len;
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const t = (tEnd * i) / n;
    if (t > 1) {
      // past the terminus: continue straight along the last tangent
      const { p, tan } = c.tube.at(1);
      const ex = (t - 1) * c.tube.len;
      pts.push([p[0] + tan[0] * ex, p[1] + tan[1] * ex, p[2] + tan[2] * ex]);
    } else pts.push(c.tube.at(Math.max(0, t)).p);
  }
  return pts;
}

export function renderRadiograph(canvas: HTMLCanvasElement, s: Session, cs: XrayCase, ov: XrayOverlay = {}) {
  const { model, grid } = s;
  const spec = model.spec;
  const { w: FW, h: FH } = filmSize(s);
  const m = spec.side === 'right' ? 1 : -1;
  const up = spec.arch === 'mandibular' ? 1 : -1;
  let maxRoot = 0;
  for (const r of model.roots) maxRoot = Math.max(maxRoot, -r.apex[2]);
  const L = spec.crown.v.length;
  const zMid = (L - maxRoot) / 2 - 1.5 * up * 0; // centre the tooth on the film
  // film coords (u right, v up, mm) -> tooth-local x,z
  const toLocal = (u: number, v: number): [number, number] => [u * m, zMid + v * up];
  const toFilm = (x: number, z: number): [number, number] => [x * m, (z - zMid) * up];

  const lw = Math.round(FW * LOW), lh = Math.round(FH * LOW);
  const D = new Float32Array(lw * lh);
  const { nx, ny, h, origin } = grid;
  const c = spec.crown.v;
  const a0 = c.mdCrown / 2 + 2.6;
  const b0 = c.blCervix / 2 + 2.0;
  const crest = -1.8;
  const gridY = (ny - 1) * h;
  const ch = spec.chamber.v;
  const apices = model.canals.map((cm) => cm.apex);
  const neighbourGap = c.mdCrown + 0.25;

  const sampleColumn = (x: number, z: number) => {
    // returns [toothDensity, softTissue, boneInGrid, boneFraction]
    const fx = (x - origin[0]) / h, fz = (z - origin[2]) / h;
    if (fx < 0 || fz < 0 || fx >= nx - 1 || fz >= grid.nz - 1) return [0, 0, 0, 0];
    const i = Math.floor(fx), k = Math.floor(fz), tx = fx - i, tz = fz - k;
    let tooth = 0, soft = 0, bone = 0, lamina = 0;
    for (let j = 0; j < ny; j++) {
      const y = origin[1] + j * h;
      const q = grid.idx(i, j, k);
      const sx = 1, sz = nx * ny;
      const bil = (f: Float32Array) => (f[q] * (1 - tx) + f[q + sx] * tx) * (1 - tz) + (f[q + sz] * (1 - tx) + f[q + sz + sx] * tx) * tz;
      const sol = bil(grid.solid);
      const out = bil(grid.outer0);
      const occ = smoothstep(0.12, -0.12, sol);
      if (occ > 0) {
        const depth = -out;
        const et = model.enamelThickness(z);
        const enamel = z > 0 && depth < et ? 1 : 0;
        tooth += occ * (enamel ? 2.3 : 1.3) * h;
      }
      if (out < 0 && sol > 0) {
        const pu = bil(grid.pulp0);
        if (pu < 0) soft += 0.25 * h; // pulp tissue (or removed dentin: air)
      }
      if (out > 0 && z < crest && Math.abs(x) < a0 && Math.abs(y) < b0) {
        const pdl = cs.pdlWidening && z < -maxRoot * 0.55 ? 0.45 : 0.22;
        if (out > pdl) {
          bone += h;
          if (out < pdl + 0.35) lamina += h;
        }
      }
    }
    return [tooth, soft, bone + lamina * 1.3, 0];
  };

  for (let py = 0; py < lh; py++) {
    const v = FH / 2 - (py + 0.5) / LOW;
    for (let px = 0; px < lw; px++) {
      const u = -FW / 2 + (px + 0.5) / LOW;
      const [x, z] = toLocal(u, v);
      let [tooth, soft, bone] = sampleColumn(x, z);
      // neighbouring teeth (same form, for context) at the film edges
      for (const sgn of [-1, 1]) {
        const [nt] = sampleColumn(x - sgn * neighbourGap, z);
        tooth += nt * 0.95;
      }
      // bone outside the grid's buccolingual span
      if (z < crest - 0.2 * Math.abs(x) && Math.abs(x) < a0 + 6) {
        const extra = Math.max(0, 2 * b0 - gridY) * smoothstep(crest, crest - 1.2, z);
        bone += extra;
      }
      // periapical lesion: radiolucency around the apex
      if (cs.lesionMm > 0) {
        for (const ap of apices) {
          const du = x - ap[0], dz = z - (ap[2] - cs.lesionMm * 0.25);
          const r = cs.lesionMm / 2;
          const k = smoothstep(r, r * 0.55, Math.hypot(du * 1.1, dz));
          bone *= 1 - 0.8 * k;
        }
      }
      // deep caries: a radiolucent bite out of the crown towards a pulp horn
      if (cs.deepCaries && !spec.isAnterior) {
        const k = smoothstep(1.6, 0.6, Math.hypot((x - c.mdCrown * 0.3) * 0.8, z - (L - 1.6) + (z < L - 2 ? (L - 2 - z) * 0.4 : 0)));
        tooth *= 1 - 0.7 * k;
      }
      const tb = 0.65 + 0.7 * trabecular(u * 1.3, v * 1.3);
      D[py * lw + px] = tooth + soft * 0.4 + bone * 0.34 * tb;
    }
  }

  /* ---------------- compose ---------------- */
  const W = Math.round(FW * PPM), H = Math.round(FH * PPM);
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d')!;
  const low = document.createElement('canvas');
  low.width = lw; low.height = lh;
  const lg = low.getContext('2d')!;
  const img = lg.createImageData(lw, lh);
  for (let i = 0; i < D.length; i++) {
    const b = 1 - Math.exp(-0.42 * D[i]);
    const val = Math.min(1, 0.07 + 0.96 * Math.pow(b, 0.95));
    img.data[i * 4] = val * 236; img.data[i * 4 + 1] = val * 242; img.data[i * 4 + 2] = val * 246; img.data[i * 4 + 3] = 255;
  }
  lg.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.filter = 'blur(0.6px)';
  g.drawImage(low, 0, 0, W, H);
  g.filter = 'none';

  const P = (p: V3): [number, number] => {
    const [u, v] = toFilm(p[0], p[2]);
    return [(u + FW / 2) * PPM, (FH / 2 - v) * PPM];
  };
  const stroke = (pts: V3[], widthMm: (i: number) => number, color: string, alpha = 1) => {
    g.save();
    g.globalAlpha = alpha;
    g.strokeStyle = color;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = P(pts[i - 1]), [x1, y1] = P(pts[i]);
      g.lineWidth = Math.max(1, widthMm(i) * PPM);
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    }
    g.restore();
  };
  const canal = (id: string) => model.canals.find((cm) => cm.spec.id === id);

  // existing restoration / access restoration in the crown
  const crownBlock = (kind: string) => {
    const col = kind === 'amalgam' || kind === 'crown' ? 'rgba(255,255,255,0.97)' : kind === 'composite' ? 'rgba(235,240,245,0.55)' : 'rgba(225,232,238,0.7)';
    const top = spec.isAnterior ? L * 0.7 : L - 0.6;
    let bot = spec.isAnterior ? L * 0.35 : kind === 'crown' ? 0.4 : ch.roofZ + (kind === 'amalgam' && !ov.restoration ? 1.6 : 0.2);
    if (ov.coreToFloor && ov.restoration === kind && kind !== 'temporary' && kind !== 'crown') bot = spec.isAnterior ? Math.min(bot, 0) : ch.floorZ;
    const half = kind === 'crown' ? c.mdCrown / 2 + 0.3 : spec.isAnterior ? 1.0 : Math.min(ch.halfMD + 0.4, c.mdCrown * 0.32);
    const [x0, y0] = P([-half, 0, top]);
    const [x1, y1] = P([half, 0, bot]);
    g.save();
    g.fillStyle = col;
    g.filter = 'blur(1px)';
    const rx = Math.min(x0, x1), ry = Math.min(y0, y1);
    g.beginPath();
    g.roundRect(rx, ry, Math.abs(x1 - x0), Math.abs(y1 - y0), 6);
    g.fill();
    g.restore();
  };
  if (cs.restoration !== 'none' && !ov.restoration) crownBlock(cs.restoration);
  if (ov.restoration) crownBlock(ov.restoration);

  for (const f of ov.fills ?? []) {
    const cm = canal(f.canalId); if (!cm) continue;
    const pr = ov.progress?.[f.canalId];
    const all = instrumentPath(s, cm, f.lengthMm, 0).slice(1);
    // optional coronal end of the fill: drop points shallower than fromMm (ref -> orifice is straight)
    let skip = 0;
    if (f.fromMm !== undefined) {
      let d = 0;
      while (skip < all.length - 2) {
        const a = all[skip], b = all[skip + 1];
        const step = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
        if (d + step > f.fromMm) break;
        d += step; skip++;
      }
    }
    const pts = all.slice(skip);
    // gutta-percha + sealer: dense radiopacity with the shaped canal's width
    stroke(pts, (i) => {
      const t = Math.max(0, Math.min(1, ((i + skip) / all.length)));
      return 2 * canalRadius(cm, t, pr) * 1.05;
    }, `rgba(255,255,255,${(0.55 + 0.38 * (f.density ?? 1)).toFixed(3)})`);
    // voids: dark gaps along the fill
    for (let v = 0; v < f.voids; v++) {
      const at = pts[Math.floor(pts.length * (0.25 + 0.5 * hash(v, f.lengthMm)))];
      const [vx, vy] = P(at);
      g.fillStyle = 'rgba(40,45,50,0.75)';
      g.beginPath(); g.ellipse(vx, vy, 1.6, 3.2, 0.3, 0, Math.PI * 2); g.fill();
    }
    if ((f.puffMm ?? 0) > 0) {
      // sealer puff: a small, less radiopaque haze just past the end of the filling
      const end = pts[pts.length - 1];
      const [ex, ey] = P(end);
      const r = (f.puffMm ?? 0) * PPM;
      g.save();
      g.filter = 'blur(1.5px)';
      g.fillStyle = 'rgba(235,240,245,0.55)';
      g.beginPath(); g.ellipse(ex, ey + (up > 0 ? 1 : -1) * r * 0.5, r * 0.9, r * 0.6, 0, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    if (f.overfillMm > 0.2) {
      const end = pts[pts.length - 1];
      const [ex, ey] = P(end);
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.beginPath(); g.ellipse(ex, ey + (up > 0 ? 1 : -1) * f.overfillMm * PPM * 0.4, f.overfillMm * PPM * 0.6, f.overfillMm * PPM * 0.45, 0, 0, Math.PI * 2); g.fill();
    }
  }
  for (const b of ov.barriers ?? []) {
    const cm = canal(b.canalId); if (!cm) continue;
    const pr = ov.progress?.[b.canalId];
    const all = instrumentPath(s, cm, b.toMm, 0).slice(1);
    let skip = 0, d = 0;
    while (skip < all.length - 2) {
      const a = all[skip], q = all[skip + 1];
      const st = Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]);
      if (d + st > b.fromMm) break;
      d += st; skip++;
    }
    // glass ionomers and MTA are radiopaque but less so than gutta-percha; flowable composite varies
    const alpha = b.material === 'mta' ? 0.8 : b.material === 'flowable' ? 0.5 : 0.62;
    stroke(all.slice(skip), (i) => 2 * canalRadius(cm, Math.max(0, Math.min(1, (i + skip) / all.length)), pr) * 1.15, `rgba(236,241,246,${alpha})`);
  }
  for (const cn of ov.cones ?? []) {
    const cm = canal(cn.canalId); if (!cm) continue;
    let pts = instrumentPath(s, cm, cn.lengthMm, 3);
    const n = pts.length;
    if (cn.buckleMm) {
      // a buckled cone kinks sideways a few mm coronal to where it caught
      let d = 0;
      const out: V3[] = [pts[n - 1]];
      for (let i = n - 2; i >= 0; i--) {
        const a = pts[i], b = pts[i + 1];
        d += Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
        const k = d > 0.8 && d < 4.5 ? Math.sin(Math.PI * (d - 0.8) / 3.7) : 0;
        out.unshift([a[0] + cn.buckleMm * k, a[1], a[2]]);
      }
      pts = out;
    }
    stroke(pts, (i) => cn.size / 100 + cn.taper * (cn.lengthMm * (1 - i / n)) * 0.9, 'rgba(255,255,255,0.9)');
  }
  for (const f of ov.files ?? []) {
    const cm = canal(f.canalId); if (!cm) continue;
    const pts = instrumentPath(s, cm, f.lengthMm, 7);
    const n = pts.length;
    stroke(pts, (i) => f.size / 100 + 0.02 * Math.min(16, f.lengthMm * (1 - i / n)) + 0.05, '#ffffff');
    // handle and stop: a bright blob outside the tooth
    const [hx, hy] = P(pts[0]);
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.beginPath(); g.ellipse(hx, hy, 6, 9, 0, 0, Math.PI * 2); g.fill();
  }

  if (ov.draw) { g.save(); ov.draw(g, P, PPM, up); g.restore(); }

  // film grain, exposure falloff, embossed dot, rounded corners
  const im = g.getImageData(0, 0, W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    const n = (hash(x * 0.71, y * 1.13) - 0.5) * 18;
    const dx = (x / W - 0.5), dy = (y / H - 0.5);
    const vig = 1 - 0.28 * (dx * dx + dy * dy) * 2;
    for (let k = 0; k < 3; k++) im.data[i + k] = Math.max(0, Math.min(255, im.data[i + k] * vig + n));
  }
  g.putImageData(im, 0, 0);
  g.save();
  g.globalCompositeOperation = 'destination-in';
  g.beginPath(); g.roundRect(0, 0, W, H, 22); g.fill();
  g.restore();
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.beginPath(); g.arc(W - 18, 18, 5, 0, Math.PI * 2); g.fill();
  return { width: W, height: H, film: `${FW} × ${FH} mm` };
}
