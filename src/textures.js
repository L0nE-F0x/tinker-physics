import * as THREE from 'three';

/**
 * Procedural canvas textures — no image files, generated once and cached.
 * Gives the pieces real surface character (wood grain, stone speckle, metal
 * brushing) instead of flat colours.
 */
const cache = {};

function canvas(size = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}
function finalize(c, { srgb = true, repeat = 1 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}

/** Warm wood with flowing grain. `dark` gives the darker hardwood look. */
export function woodTexture(dark = false) {
  const key = dark ? 'woodDark' : 'wood';
  if (cache[key]) return cache[key];
  const c = canvas(256);
  const x = c.getContext('2d');
  const base = dark ? '#6e4426' : '#b07a44';
  x.fillStyle = base;
  x.fillRect(0, 0, 256, 256);
  // long grain streaks
  for (let i = 0; i < 90; i++) {
    const y = Math.random() * 256;
    const dr = dark ? 35 : 55;
    x.strokeStyle = `rgba(${50 + Math.random() * dr | 0},${28 + Math.random() * 25 | 0},12,${0.05 + Math.random() * 0.14})`;
    x.lineWidth = 0.6 + Math.random() * 2.2;
    x.beginPath();
    const y2 = y + (Math.random() * 10 - 5);
    x.moveTo(0, y);
    x.bezierCurveTo(85, y + (Math.random() * 10 - 5), 170, y2, 256, y2 + (Math.random() * 6 - 3));
    x.stroke();
  }
  // a couple of knots
  for (let i = 0; i < 3; i++) {
    const kx = Math.random() * 256;
    const ky = Math.random() * 256;
    const r = 4 + Math.random() * 7;
    const g = x.createRadialGradient(kx, ky, 1, kx, ky, r);
    g.addColorStop(0, 'rgba(40,22,8,0.6)');
    g.addColorStop(1, 'rgba(40,22,8,0)');
    x.fillStyle = g;
    x.beginPath();
    x.arc(kx, ky, r, 0, Math.PI * 2);
    x.fill();
  }
  return (cache[key] = finalize(c));
}

/** Speckled stone / concrete. */
export function stoneTexture() {
  if (cache.stone) return cache.stone;
  const c = canvas(256);
  const x = c.getContext('2d');
  x.fillStyle = '#8a8f9c';
  x.fillRect(0, 0, 256, 256);
  const img = x.getImageData(0, 0, 256, 256);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 46;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  x.putImageData(img, 0, 0);
  // a few darker pits
  for (let i = 0; i < 40; i++) {
    x.fillStyle = `rgba(40,42,50,${0.05 + Math.random() * 0.12})`;
    x.beginPath();
    x.arc(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 4, 0, Math.PI * 2);
    x.fill();
  }
  return (cache.stone = finalize(c));
}

/** Greyscale noise — handy as a roughness map for lively, non-uniform surfaces. */
export function noiseTexture() {
  if (cache.noise) return cache.noise;
  const c = canvas(128);
  const x = c.getContext('2d');
  const img = x.createImageData(128, 128);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 150 + Math.random() * 105;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return (cache.noise = finalize(c, { srgb: false, repeat: 3 }));
}

/** Wood-plank floor with seams. */
export function floorTexture(repeat = 8) {
  if (cache.floor) return cache.floor;
  const c = canvas(512);
  const x = c.getContext('2d');
  x.fillStyle = '#5b4630';
  x.fillRect(0, 0, 512, 512);
  const planks = 6;
  const ph = 512 / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * ph;
    const shade = 38 + Math.random() * 26;
    x.fillStyle = `rgb(${shade + 50},${shade + 24},${shade})`;
    x.fillRect(0, y0 + 1, 512, ph - 2);
    // grain
    for (let i = 0; i < 30; i++) {
      const gy = y0 + 3 + Math.random() * (ph - 6);
      x.strokeStyle = `rgba(30,18,8,${0.05 + Math.random() * 0.12})`;
      x.lineWidth = 0.5 + Math.random() * 1.5;
      x.beginPath();
      x.moveTo(0, gy);
      x.lineTo(512, gy + (Math.random() * 4 - 2));
      x.stroke();
    }
    // seam shadow
    x.fillStyle = 'rgba(0,0,0,0.35)';
    x.fillRect(0, y0, 512, 2);
  }
  return (cache.floor = finalize(c, { repeat }));
}
