import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

// Only objects on this layer bloom (the bell, portals, flames, bumpers…).
export const BLOOM_LAYER = 1;
const bloomLayer = new THREE.Layers();
bloomLayer.set(BLOOM_LAYER);

/** Tag a mesh/group so it (and its children) glow via selective bloom. */
export function enableBloom(obj3d) {
  obj3d.traverse((o) => o.layers.enable(BLOOM_LAYER));
}

/**
 * Three.js renderer + scene + camera + lighting with SELECTIVE bloom: a flat
 * z = 0 build plane viewed head-on for a 2.5D diorama with real depth.
 */
export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    stencil: false
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.background = makeSkyTexture();
  scene.fog = new THREE.Fog(0x0a0e1a, 30, 60);

  // Soft image-based lighting from a generated room — gives believable
  // reflections on metal/plastic without shipping an HDRI.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.85;

  const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 300);
  camera.position.set(0, 1.0, 22);
  camera.lookAt(0, 0, 0);

  // The palette panel covers the left ~240px; pan the camera so the stage is
  // centred in the *free* area to its right (no dead space on the right edge).
  const PALETTE_PX = 240;

  // ---- Lights -------------------------------------------------------------
  const hemi = new THREE.HemisphereLight(0xbcd0ff, 0x20222e, 0.7);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d8, 2.8);
  sun.position.set(-9, 15, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 70;
  sun.shadow.camera.left = -18;
  sun.shadow.camera.right = 18;
  sun.shadow.camera.top = 13;
  sun.shadow.camera.bottom = -13;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 5;
  scene.add(sun);
  scene.add(sun.target);

  // cool rim/back light for separation
  const rim = new THREE.DirectionalLight(0x6f93ff, 0.55);
  rim.position.set(11, 3, -9);
  scene.add(rim);

  // warm fill from the lower-front so undersides aren't muddy
  const fill = new THREE.DirectionalLight(0xffd9a8, 0.25);
  fill.position.set(4, -6, 12);
  scene.add(fill);

  // ---- Selective bloom (two composers + a combine pass) -------------------
  const renderScene = new RenderPass(scene, camera);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.6, // strength
    0.5, // radius
    0.0 // threshold (selection is by layer, not brightness)
  );
  const bloomComposer = new EffectComposer(renderer);
  bloomComposer.renderToScreen = false;
  bloomComposer.addPass(renderScene);
  bloomComposer.addPass(bloomPass);

  const mixPass = new ShaderPass(
    new THREE.ShaderMaterial({
      uniforms: {
        baseTexture: { value: null },
        bloomTexture: { value: bloomComposer.renderTarget2.texture }
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
      fragmentShader: `uniform sampler2D baseTexture; uniform sampler2D bloomTexture; varying vec2 vUv;
        void main(){ gl_FragColor = texture2D( baseTexture, vUv ) + vec4(1.0) * texture2D( bloomTexture, vUv ); }`
    }),
    'baseTexture'
  );
  mixPass.needsSwap = true;

  const finalComposer = new EffectComposer(renderer);
  finalComposer.addPass(renderScene);
  finalComposer.addPass(mixPass);
  finalComposer.addPass(new VignettePass());
  finalComposer.addPass(new OutputPass());

  const darkMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const stash = new Map();
  const darken = (obj) => {
    if (obj.isMesh && !bloomLayer.test(obj.layers)) {
      stash.set(obj, obj.material);
      obj.material = darkMat;
    }
  };
  const restore = (obj) => {
    if (stash.has(obj)) {
      obj.material = stash.get(obj);
      stash.delete(obj);
    }
  };

  function render() {
    // pass 1: render only bloom-layer objects bright, everything else black
    const bg = scene.background;
    const fog = scene.fog;
    scene.background = null;
    scene.fog = null;
    scene.traverse(darken);
    bloomComposer.render();
    scene.traverse(restore);
    scene.background = bg;
    scene.fog = fog;
    // pass 2: full scene + add the bloom texture
    finalComposer.render();
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h);
    bloomComposer.setSize(w, h);
    finalComposer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // Pan so world-x 0 lands at the centre of the area right of the palette.
    const visH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * Math.abs(camera.position.z);
    const visW = visH * camera.aspect;
    const panX = w > 720 ? (PALETTE_PX * 0.5) * (visW / w) : 0; // skip on small screens
    camera.position.x = -panX;
    camera.lookAt(-panX, 0, 0);
  }
  window.addEventListener('resize', resize);
  resize();

  return { renderer, scene, camera, render, sun };
}

/** Soft vignette to focus attention on the centre of the stage. */
function VignettePass() {
  return new ShaderPass({
    uniforms: { tDiffuse: { value: null }, strength: { value: 1.0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float strength; varying vec2 vUv;
      void main(){
        vec4 c = texture2D( tDiffuse, vUv );
        vec2 d = vUv - 0.5;
        float v = smoothstep( 0.9, 0.3, dot(d, d) * 2.0 );
        c.rgb *= mix( 1.0, v, 0.34 * strength );
        gl_FragColor = c;
      }`
  });
}

/** Vertical gradient sky baked into a canvas texture. */
function makeSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, '#243352');
  g.addColorStop(0.5, '#141b30');
  g.addColorStop(1.0, '#080b14');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
