import * as THREE from 'three';

const SIZE = 256;
let sharedSoftTexture: THREE.DataTexture | undefined;
let users = 0;

/** Fixed studio light, stored once as a linear half-float sphere lookup. */
function createSoftTexture() {
  const pixels = new Uint16Array(SIZE * SIZE * 4);
  const key = new THREE.Vector3(-0.38, 0.6, 0.7).normalize();
  const fill = new THREE.Vector3(0.55, 0.05, 0.85).normalize();
  for (let row = 0; row < SIZE; row++) for (let col = 0; col < SIZE; col++) {
    const x = (col + 0.5) / SIZE * 2 - 1, y = (row + 0.5) / SIZE * 2 - 1;
    const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
    const diffuse = Math.max(0, x * key.x + y * key.y + z * key.z);
    const bounce = Math.max(0, x * fill.x + y * fill.y + z * fill.z);
    const broadHighlight = Math.exp(-((x + 0.3) ** 2 / 0.18 + (y - 0.45) ** 2 / 0.28)) * 0.035;
    const light = 0.54 + diffuse * 0.32 + bounce * 0.08 + (y + 1) * 0.035 + broadHighlight;
    const index = (row * SIZE + col) * 4;
    pixels[index] = THREE.DataUtils.toHalfFloat(light * 1.005);
    pixels[index + 1] = THREE.DataUtils.toHalfFloat(light * 0.99);
    pixels[index + 2] = THREE.DataUtils.toHalfFloat(light * 1.015);
    pixels[index + 3] = THREE.DataUtils.toHalfFloat(1);
  }
  const texture = new THREE.DataTexture(pixels, SIZE, SIZE, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.minFilter = THREE.LinearFilter; texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false; texture.needsUpdate = true;
  texture.name = 'Dobu_fixed_soft_studio_matcap';
  return texture;
}

/** Share the lookup across instances; release it after the last material dies. */
export function acquireSoftMatcap() {
  const texture = sharedSoftTexture ??= createSoftTexture();
  users++;
  let released = false;
  return { texture, release() {
    if (released) return;
    released = true;
    if (--users === 0) { texture.dispose(); sharedSoftTexture = undefined; }
  } };
}

/** A small baked contact shadow replaces the ordinary mode's shadow-map pass. */
export function createContactShadowTexture() {
  const size = 64, pixels = new Uint8Array(size * size * 4);
  for (let row = 0; row < size; row++) for (let col = 0; col < size; col++) {
    const x = (col + 0.5) / size * 2 - 1, y = (row + 0.5) / size * 2 - 1;
    const index = (row * size + col) * 4;
    pixels[index] = pixels[index + 1] = pixels[index + 2] = 255;
    pixels[index + 3] = Math.round(Math.max(0, Math.exp(-(x * x + y * y) * 5.5) - Math.exp(-5.5)) * 255);
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearFilter; texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false; texture.needsUpdate = true;
  texture.name = 'Dobu_fixed_soft_contact_shadow';
  return texture;
}


let sharedSiliconeTexture: THREE.DataTexture | undefined;
let sharedSiliconeGrain: THREE.DataTexture | undefined;
let siliconeUsers = 0;

/** Opaque rubber: broad diffuse studio lighting, without the glass inner glow. */
function createSiliconeTexture() {
  const pixels = new Uint16Array(SIZE * SIZE * 4);
  const key = new THREE.Vector3(-0.45, 0.65, 0.7).normalize();
  const fill = new THREE.Vector3(0.6, -0.25, 0.75).normalize();
  for (let row = 0; row < SIZE; row++) for (let col = 0; col < SIZE; col++) {
    const x = (col + 0.5) / SIZE * 2 - 1, y = (row + 0.5) / SIZE * 2 - 1;
    const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
    const diffuse = Math.max(0, x * key.x + y * key.y + z * key.z);
    const bounce = Math.max(0, x * fill.x + y * fill.y + z * fill.z);
    const light = 0.3 + diffuse * 0.6 + bounce * 0.11 + (y + 1) * 0.035;
    const index = (row * SIZE + col) * 4;
    pixels[index] = pixels[index + 1] = pixels[index + 2] = THREE.DataUtils.toHalfFloat(light);
    pixels[index + 3] = THREE.DataUtils.toHalfFloat(1);
  }
  const texture = new THREE.DataTexture(pixels, SIZE, SIZE, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false; texture.needsUpdate = true;
  texture.name = 'Dobu_fixed_silicone_studio_matcap';
  return texture;
}

/** Fine, tileable micro-grain; mipmaps filter it away at small on-screen sizes. */
function createSiliconeGrainTexture() {
  const size = 128, values = new Float32Array(size * size), pixels = new Uint8Array(size * size * 4);
  let seed = 73129;
  for (let i = 0; i < values.length; i++) { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; values[i] = seed / 0xffffffff; }
  const at = (x: number, y: number) => values[((y + size) % size) * size + (x + size) % size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const height = (at(x, y) * 4 + at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) / 8;
    const index = (y * size + x) * 4;
    pixels[index] = pixels[index + 1] = pixels[index + 2] = Math.round(128 + (height - 0.5) * 150);
    pixels[index + 3] = 255;
  }
  const texture = new THREE.DataTexture(pixels, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping; texture.repeat.set(6, 5);
  texture.minFilter = THREE.LinearMipmapLinearFilter; texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true; texture.needsUpdate = true;
  texture.name = 'Dobu_silicone_fine_matte_grain';
  return texture;
}

/** Keep the rubber lookup independent of glass, shared until its last user unmounts. */
export function acquireSiliconeMatcap() {
  const texture = sharedSiliconeTexture ??= createSiliconeTexture();
  const grain = sharedSiliconeGrain ??= createSiliconeGrainTexture();
  siliconeUsers++;
  let released = false;
  return { texture, grain, release() {
    if (released) return;
    released = true;
    if (--siliconeUsers === 0) { texture.dispose(); grain.dispose(); sharedSiliconeTexture = undefined; sharedSiliconeGrain = undefined; }
  } };
}
