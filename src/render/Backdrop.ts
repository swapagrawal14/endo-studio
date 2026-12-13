import * as THREE from 'three';

/** Soft cyan-to-blue studio gradient with a glow behind the subject. */
export function studioBackdrop(): THREE.Texture {
  const w = 512, h = 1024;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  const lin = g.createLinearGradient(0, 0, 0, h);
  lin.addColorStop(0, '#7fefff');
  lin.addColorStop(0.45, '#1fb5f5');
  lin.addColorStop(1, '#0f45c8');
  g.fillStyle = lin;
  g.fillRect(0, 0, w, h);
  const rad = g.createRadialGradient(w * 0.5, h * 0.42, 10, w * 0.5, h * 0.42, w * 0.9);
  rad.addColorStop(0, 'rgba(255,255,255,0.55)');
  rad.addColorStop(0.5, 'rgba(255,255,255,0.08)');
  rad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rad;
  g.fillRect(0, 0, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
