/**
 * Generates favicon / PWA icons / OG social image from inline SVG.
 * Run with:  npm run assets
 */
import { Resvg } from '@resvg/resvg-js';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');
mkdirSync(pub, { recursive: true });

// ---------------------------------------------------------------------------
// Square app icon — a little contraption: ball about to roll down a ramp into
// a row of dominoes. `maskable` insets the motif into the safe zone.
// ---------------------------------------------------------------------------
function iconSvg({ maskable = false } = {}) {
  const motif = `
    <rect x="60" y="368" width="392" height="24" rx="10" fill="#3b2c1c"/>
    <path d="M92 380 L300 380 L92 236 Z" fill="url(#ramp)"/>
    <path d="M92 380 L300 380 L92 236 Z" fill="none" stroke="#ffb27a" stroke-width="5" opacity="0.5"/>
    <rect x="324" y="300" width="22" height="80" rx="5" fill="#eef2ff"/>
    <rect x="356" y="300" width="22" height="80" rx="5" fill="#dfe6f7"/>
    <rect x="388" y="300" width="22" height="80" rx="5" fill="#c7d2ec"/>
    <circle cx="150" cy="206" r="54" fill="url(#ball)"/>
    <circle cx="132" cy="188" r="16" fill="#ffffff" opacity="0.55"/>`;
  const g = maskable ? `<g transform="translate(76.8,76.8) scale(0.7)">${motif}</g>` : motif;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1">
        <stop offset="0" stop-color="#28406e"/><stop offset="1" stop-color="#0a0e1c"/>
      </linearGradient>
      <radialGradient id="ball" cx="0.38" cy="0.32" r="0.75">
        <stop offset="0" stop-color="#b6f0ff"/><stop offset="1" stop-color="#27a6e0"/>
      </radialGradient>
      <linearGradient id="ramp" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ff9248"/><stop offset="1" stop-color="#df521c"/>
      </linearGradient>
    </defs>
    <rect width="512" height="512" rx="116" fill="url(#bg)"/>
    ${g}
  </svg>`;
}

// ---------------------------------------------------------------------------
// 1200x630 Open Graph / social banner.
// ---------------------------------------------------------------------------
function ogSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="0.6" y2="1">
        <stop offset="0" stop-color="#1b2a4d"/><stop offset="1" stop-color="#080b16"/>
      </linearGradient>
      <radialGradient id="glow" cx="0.78" cy="0.42" r="0.5">
        <stop offset="0" stop-color="#2a4a7a" stop-opacity="0.55"/>
        <stop offset="1" stop-color="#2a4a7a" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="ball" cx="0.38" cy="0.32" r="0.75">
        <stop offset="0" stop-color="#b6f0ff"/><stop offset="1" stop-color="#27a6e0"/>
      </radialGradient>
      <linearGradient id="ramp" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ff9248"/><stop offset="1" stop-color="#df521c"/>
      </linearGradient>
      <radialGradient id="bell" cx="0.4" cy="0.3" r="0.8">
        <stop offset="0" stop-color="#ffe79a"/><stop offset="1" stop-color="#e0a01f"/>
      </radialGradient>
    </defs>
    <rect width="1200" height="630" fill="url(#bg)"/>
    <rect width="1200" height="630" fill="url(#glow)"/>

    <!-- text block -->
    <g font-family="Segoe UI, Arial, Helvetica, sans-serif">
      <rect x="80" y="118" width="190" height="40" rx="20" fill="#5ad1ff" opacity="0.16"/>
      <text x="100" y="145" font-size="20" font-weight="700" fill="#7fe0ff" letter-spacing="2">PLAY FREE · BROWSER</text>
      <text x="78" y="300" font-size="148" font-weight="800" fill="#ffffff">Tinker</text>
      <text x="84" y="362" font-size="40" font-weight="600" fill="#cdd9f5">Build wild physics contraptions.</text>
      <text x="84" y="412" font-size="26" fill="#8fa1c8">A drag-and-drop Rube-Goldberg sandbox with real physics.</text>
      <text x="84" y="470" font-size="26" fill="#8fa1c8">54 pieces · 10 puzzles · fire · gears · sound</text>
    </g>

    <!-- diorama -->
    <g transform="translate(150,40)">
      <rect x="600" y="470" width="470" height="26" rx="10" fill="#3b2c1c"/>
      <path d="M650 482 L880 482 L650 320 Z" fill="url(#ramp)"/>
      <circle cx="712" cy="288" r="60" fill="url(#ball)"/>
      <circle cx="690" cy="266" r="18" fill="#ffffff" opacity="0.5"/>
      <rect x="905" y="392" width="24" height="90" rx="6" fill="#eef2ff"/>
      <rect x="940" y="392" width="24" height="90" rx="6" fill="#dfe6f7"/>
      <rect x="975" y="392" width="24" height="90" rx="6" fill="#c7d2ec"/>
      <g transform="translate(1015,300)">
        <circle r="46" fill="#2a2f3a"/>
        ${gearTeeth()}
        <circle r="16" fill="#c9d2dc"/>
      </g>
      <g transform="translate(1018,180)">
        <path d="M-34 30 A34 34 0 0 1 34 30 Z" fill="url(#bell)"/>
        <rect x="-40" y="28" width="80" height="10" rx="5" fill="#e0a01f"/>
        <circle cx="0" cy="44" r="7" fill="#e0a01f"/>
      </g>
    </g>
  </svg>`;
}

function gearTeeth() {
  let t = '';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = Math.cos(a) * 46;
    const y = Math.sin(a) * 46;
    t += `<rect x="${(x - 9).toFixed(1)}" y="${(y - 9).toFixed(1)}" width="18" height="18" rx="3" fill="#2a2f3a" transform="rotate(${((a * 180) / Math.PI).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})"/>`;
  }
  return t;
}

function png(svg, width) {
  return new Resvg(svg, { fitTo: { mode: 'width', value: width }, font: { loadSystemFonts: true } })
    .render()
    .asPng();
}

const icon = iconSvg();
const maskable = iconSvg({ maskable: true });

writeFileSync(join(pub, 'favicon.svg'), icon);
writeFileSync(join(pub, 'favicon-48.png'), png(icon, 48));
writeFileSync(join(pub, 'apple-touch-icon.png'), png(icon, 180));
writeFileSync(join(pub, 'pwa-192.png'), png(icon, 192));
writeFileSync(join(pub, 'pwa-512.png'), png(icon, 512));
writeFileSync(join(pub, 'pwa-maskable-512.png'), png(maskable, 512));
writeFileSync(join(pub, 'og-image.png'), png(ogSvg(), 1200));

console.log('✓ assets written to public/');
