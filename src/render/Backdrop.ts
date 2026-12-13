import * as THREE from 'three';

/*
 * Soft cyan-to-blue studio gradient with a glow behind the subject.
 * The scene is ACES tone-mapped, which would push cyan towards green, so each pixel is
 * pre-distorted through a numerical inverse of the ACES fit: what you see on screen is the
 * intended gradient.
 */

const srgbToLin = (c: number) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const linToSrgb = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);

function rrt(v: number) {
  const a = v * (v + 0.0245786) - 0.000090537;
  const b = v * (0.983729 * v + 0.432951) + 0.238081;
  return a / b;
}
/** three.js ACESFilmicToneMapping (Stephen Hill fit), exposure 1 */
export function aces(rgb: [number, number, number]): [number, number, number] {
  const k = 1 / 0.6;
  const [r, g, b] = [rgb[0] * k, rgb[1] * k, rgb[2] * k];
  // ACESInputMat (column-major in GLSL: rows here are the transposed columns)
  const i0 = 0.59719 * r + 0.35458 * g + 0.04823 * b;
  const i1 = 0.076 * r + 0.90834 * g + 0.01566 * b;
  const i2 = 0.0284 * r + 0.13383 * g + 0.83777 * b;
  const o0 = rrt(i0), o1 = rrt(i1), o2 = rrt(i2);
  const clamp = (x: number) => Math.max(0, Math.min(1, x));
  return [
    clamp(1.60475 * o0 - 0.53108 * o1 - 0.07367 * o2),
    clamp(-0.10208 * o0 + 1.10813 * o1 - 0.00605 * o2),
    clamp(-0.00327 * o0 - 0.07276 * o1 + 1.07602 * o2),
  ];
}

function invertAces(target: [number, number, number]): [number, number, number] {
  let x: [number, number, number] = [...target];
  for (let it = 0; it < 40; it++) {
    const y = aces(x);
    x = [0, 1, 2].map((k) => Math.max(0, x[k] + (target[k] - y[k]) * 1.4)) as [number, number, number];
  }
  return x;
}

function mix(a: number[], b: number[], t: number) {
  return a.map((v, i) => v + (b[i] - v) * t);
}

export function studioBackdrop(): THREE.Texture {
  const w = 96, h = 192;
  const stops: [number, number[]][] = [[0, [0x8f, 0xf1, 0xff]], [0.46, [0x2f, 0xbd, 0xf6]], [1, [0x12, 0x50, 0xd0]]];
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const t = y / (h - 1);
    let c = stops[0][1];
    for (let i = 1; i < stops.length; i++) if (t <= stops[i][0]) { c = mix(stops[i - 1][1], stops[i][1], (t - stops[i - 1][0]) / (stops[i][0] - stops[i - 1][0])); break; }
    for (let x = 0; x < w; x++) {
      const dx = (x / (w - 1) - 0.5) * 1.6, dy = t - 0.42;
      const glow = Math.max(0, 1 - Math.hypot(dx, dy) / 0.75);
      const col = mix(c, [255, 255, 255], glow * glow * 0.5);
      const lin = invertAces([srgbToLin(col[0] / 255), srgbToLin(col[1] / 255), srgbToLin(col[2] / 255)]);
      const q = ((h - 1 - y) * w + x) * 4; // DataTexture rows run bottom-up
      // store linear values encoded as sRGB so the texture's colour space decode recovers them
      data[q] = Math.round(Math.min(1, linToSrgb(lin[0])) * 255);
      data[q + 1] = Math.round(Math.min(1, linToSrgb(lin[1])) * 255);
      data[q + 2] = Math.round(Math.min(1, linToSrgb(lin[2])) * 255);
      data[q + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
