import * as THREE from 'three';
import { acquireSoftMatcap, acquireSiliconeMatcap } from './matcap';
import { STROKE_WIDTH } from '../core/character';

export const RECESS_DEPTH_RATIO = 2.2;

export type BodyAppearance = 'lit' | 'silicone' | 'flat' | 'fur';
type BodyMaterial = THREE.MeshPhysicalMaterial | THREE.MeshBasicMaterial | THREE.MeshMatcapMaterial;

/** Diffuse a same-hue tonal gradient across the body; the white glow is added separately. */
export function updateBodyGeometryColor(geometry: THREE.BufferGeometry, color: string) {
  const positions = geometry.getAttribute('position'), normals = geometry.getAttribute('normal');
  let colors = geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
  if (!colors) { colors = new THREE.BufferAttribute(new Float32Array(positions.count * 3), 3); geometry.setAttribute('color', colors); }
  const black = color.toLowerCase() === '#000000';
  const white = color.toLowerCase() === '#ffffff';
  const tint = new THREE.Color(black ? '#101010' : white ? '#c5c5c5' : color), pearl = new THREE.Color('#ffffff'), sample = new THREE.Color();
  const hsl = tint.getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
  const lightTint = new THREE.Color().setHSL(hsl.h, hsl.s, Math.min(1, hsl.l + (black ? 0.055 : 0.09)), THREE.SRGBColorSpace);
  const deepTint = new THREE.Color().setHSL(hsl.h, hsl.s, Math.max(0, hsl.l - (black ? 0.035 : 0.11)), THREE.SRGBColorSpace);
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i);
    const lower = 1 - THREE.MathUtils.smoothstep(y, -0.9, 0);
    const spreadX = THREE.MathUtils.lerp(0.98, 1.65, lower) * 2, spreadY = THREE.MathUtils.lerp(0.8, 1.75, lower) * 2;
    const core = Math.exp(-(((x - 0.04) / spreadX) ** 2) - ((y + 0.4) / spreadY) ** 2);
    const surface = 0.72 + Math.abs(normals.getZ(i)) * 0.28;
    const diffusePigment = 0.5 + (1 - Math.exp(-core * surface * 3.6)) * 0.46;
    // Keep the middle vivid by smoothly reducing its milky white dilution.
    const center = Math.exp(-(((x - 0.04) / 0.95) ** 2) - ((y + 0.15) / 1.05) ** 2);
    const pigment = THREE.MathUtils.lerp(diffusePigment, 1, center * 0.85);
    // A broad diagonal transition follows the body when it turns.
    const tone = THREE.MathUtils.smoothstep(y * 0.62 - x * 0.32, -1, 1);
    sample.copy(deepTint).lerp(tint, Math.min(tone * 2, 1));
    if (tone > 0.5) sample.lerp(lightTint, (tone - 0.5) * 2);
    sample.lerp(pearl, (1 - pigment) * (black ? 0.04 : white ? 0.3 : 1));
    colors.setXYZ(i, sample.r, sample.g, sample.b);
  }
  colors.needsUpdate = true;
}

/** Shared by the live preview and exported model. */
export function updateBodyMaterial(material: BodyMaterial, color: string) {
  if (material.userData.silicone) {
    // Slightly lifted black pigment keeps matte rubber readable without a white rim.
    material.color.set(color.toLowerCase() === '#000000' ? '#111216' : color);
    return;
  }
  if (material instanceof THREE.MeshBasicMaterial) { material.color.set(color); return; }
  if (material instanceof THREE.MeshMatcapMaterial) {
    material.color.set('#ffffff');
    material.userData.softRim.value = 1;
    return;
  }
  if (material.userData.furBase) { material.color.set(color).multiplyScalar(0.52); return; }
  const black = color.toLowerCase() === '#000000';
  const coated = material.clearcoat > 0;
  material.color.set('#ffffff');
  material.roughness = black ? 0.7 : 0.48;
  material.clearcoat = black ? 0 : 0.2;
  if (coated !== (material.clearcoat > 0)) material.needsUpdate = true;
  material.envMapIntensity = black ? 0.08 : 0.18;
  material.specularIntensity = black ? 0.1 : 0.28;
  material.emissive.set('#ffffff');
  material.emissiveIntensity = black ? 0 : 0.24;
  material.userData.softRim.value = 1;
}

function addSoftRim(material: THREE.MeshPhysicalMaterial | THREE.MeshMatcapMaterial) {
  const softRim = { value: 1 };
  material.userData.softRim = softRim;
  material.onBeforeCompile = shader => {
    shader.uniforms.dobuSoftRim = softRim;
    const lightVaryings = '\nvarying vec3 vDobuLightPosition;\nvarying vec3 vDobuLightNormal;';
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>' + lightVaryings)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vDobuLightPosition = position;
        vDobuLightNormal = normal;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float dobuSoftRim;' + lightVaryings)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        #ifdef USE_COLOR
          totalEmissiveRadiance *= vColor.rgb;
        #endif`)
      .replace('#include <opaque_fragment>', `
        #ifdef USE_COLOR
          outgoingLight = mix(outgoingLight, vColor.rgb * 0.85, dobuSoftRim * 0.5);
        #endif
        float dobuFacing = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        vec3 dobuLocalNormal = normalize(vDobuLightNormal);
        float dobuLower = 1.0 - smoothstep(-0.9, 0.0, vDobuLightPosition.y);
        // White light peaks just inside the contour, then diffuses inward.
        float dobuFeather = 0.25 + dobuLower * 0.05 + abs(dobuLocalNormal.x) * 0.025;
        float dobuBandDistance = (dobuFacing - (0.18 + dobuLower * 0.03)) / dobuFeather;
        float dobuShapeLight = 0.85 + abs(dobuLocalNormal.y) * 0.1 - dobuLocalNormal.x * 0.07;
        float dobuRim = exp(-dobuBandDistance * dobuBandDistance) * dobuShapeLight * dobuSoftRim;
        outgoingLight += vec3(1.1, 1.08, 1.12) * dobuRim;
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => `dobu-diffuse-inner-glow-${material.type}-v1`;
  return material;
}

/** Live fixed-light rendering. The shared lookup needs no network or DOM canvas. */
export function createMatcapBodyMaterial(color: string) {
  const lookup = acquireSoftMatcap();
  const material = addSoftRim(new THREE.MeshMatcapMaterial({ matcap: lookup.texture, vertexColors: true })) as THREE.MeshMatcapMaterial;
  material.addEventListener('dispose', lookup.release);
  updateBodyMaterial(material, color);
  return material;
}

/** Saturated opaque silicone with a broad, subdued off-centre highlight. */
export function createSiliconeBodyMaterial(color: string) {
  const lookup = acquireSiliconeMatcap();
  const material = new THREE.MeshMatcapMaterial({ matcap: lookup.texture, bumpMap: lookup.grain, bumpScale: 0.016 });
  material.userData.silicone = true;
  material.alphaToCoverage = true;
  const eyeMask = { value: null as THREE.Texture | null }, eyeCutout = { value: 0 };
  material.userData.eyeMask = eyeMask; material.userData.eyeCutout = eyeCutout;
  material.onBeforeCompile = shader => {
    shader.uniforms.dobuEyeMask = eyeMask; shader.uniforms.dobuEyeCutout = eyeCutout;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDobuCarvePosition;\nvarying vec3 vDobuGrainNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvDobuCarvePosition = position;\nvDobuGrainNormal = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D dobuEyeMask;
        uniform float dobuEyeCutout;
        varying vec3 vDobuCarvePosition;
        varying vec3 vDobuGrainNormal;`)
      .replace('#include <bumpmap_pars_fragment>', `#include <bumpmap_pars_fragment>
        // Blend three object-space projections to keep grains even at UV poles.
        float dobuFrostedGrain() {
          vec3 weights = pow(abs(normalize(vDobuGrainNormal)), vec3(4.0));
          weights /= max(dot(weights, vec3(1.0)), 0.0001);
          vec3 p = vDobuCarvePosition * 0.95;
          return texture2D(bumpMap, p.yz).r * weights.x
            + texture2D(bumpMap, p.xz).r * weights.y
            + texture2D(bumpMap, p.xy).r * weights.z;
        }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float dobuCarve = 0.0;
        if (dobuEyeCutout > 0.5 && vDobuCarvePosition.z > 0.0) {
          vec2 carveUv = vec2(vDobuCarvePosition.x / 3.5 + 0.5, 0.5 - vDobuCarvePosition.y / 3.5);
          dobuCarve = texture2D(dobuEyeMask, carveUv).r;
          if (dobuCarve > 0.995) discard;
        }`)
      .replace('#include <opaque_fragment>', `
      vec2 dobuRubberNormal = uv * 2.0 - 1.0;
      vec2 dobuRubberOffset = dobuRubberNormal - vec2(-0.3, 0.48);
      float dobuRubberSheen = exp(-dot(dobuRubberOffset * dobuRubberOffset, vec2(3.4, 4.2)));
      // Subtle surface grain also scatters the baked diffuse light.
      float dobuGrain = dobuFrostedGrain() - 0.5;
      outgoingLight *= 1.0 + dobuGrain * 0.42;
      // Add a restrained white sheen independently of pigment, including black.
      outgoingLight += vec3(1.0, 0.99, 0.97) * dobuRubberSheen * 0.028 * (1.0 + dobuGrain * 0.3);
      #include <opaque_fragment>
      gl_FragColor.a *= 1.0 - smoothstep(0.25, 0.8, dobuCarve);`);
  };
  material.customProgramCacheKey = () => 'dobu-matte-silicone-carved-v4';
  material.addEventListener('dispose', lookup.release);
  updateBodyMaterial(material, color);
  return material;
}

/** Concave facial infill uses the same fixed light as the silicone body. */
export function createRecessedFaceMaterial() {
  const lookup = acquireSiliconeMatcap();
  const material = new THREE.MeshMatcapMaterial({ matcap: lookup.texture });
  const field = { value: null as THREE.Texture | null }, step = { value: 1 / 512 }, enabled = { value: 0 }, dark = { value: 0 };
  material.userData.carveField = field; material.userData.carveStep = step; material.userData.carveEnabled = enabled; material.userData.darkCarve = dark;
  material.onBeforeCompile = shader => {
    shader.uniforms.dobuCarveField = field; shader.uniforms.dobuCarveStep = step; shader.uniforms.dobuCarveEnabled = enabled; shader.uniforms.dobuDarkCarve = dark;
    const declarations = '\nuniform sampler2D dobuCarveField;\nuniform float dobuCarveEnabled;\nvarying vec2 vDobuCarveUv;\nvarying vec2 vDobuCarveSlope;';
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>' + declarations + '\nattribute vec3 carveData;\nattribute vec2 carveSlope;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vDobuCarveUv = vec2(carveData.x / 3.5 + 0.5, 0.5 - carveData.y / 3.5);
        vDobuCarveSlope = carveSlope;
        if (dobuCarveEnabled > 0.5) transformed.z = carveData.z - texture2D(dobuCarveField, vDobuCarveUv).r * ${(STROKE_WIDTH * 0.035 * 0.5 * RECESS_DEPTH_RATIO).toFixed(8)};`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>' + declarations + '\nuniform float dobuCarveStep;\nuniform float dobuDarkCarve;\nuniform mat3 normalMatrix;')
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        if (dobuCarveEnabled > 0.5) {
          vec2 dx = vec2(dobuCarveStep, 0.0), dy = vec2(0.0, dobuCarveStep);
          float gradX = texture2D(dobuCarveField, vDobuCarveUv + dx).r - texture2D(dobuCarveField, vDobuCarveUv - dx).r;
          float gradY = texture2D(dobuCarveField, vDobuCarveUv - dy).r - texture2D(dobuCarveField, vDobuCarveUv + dy).r;
          vec2 slope = vec2(gradX, gradY) * (${(STROKE_WIDTH * 0.035 * 0.5 * RECESS_DEPTH_RATIO).toFixed(8)} / (7.0 * dobuCarveStep));
          normal = normalize(normalMatrix * vec3(slope - vDobuCarveSlope, 1.0));
        }`)
      .replace('#include <opaque_fragment>', `
        // Near-black infill still catches a restrained matte inner-wall light.
        outgoingLight += vec3(0.007) * (0.35 + 0.65 * max(0.0, dot(normal, normalize(vec3(-0.4, 0.7, 1.0))))) * dobuDarkCarve;
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () => 'dobu-silicone-unified-carve-v1';
  material.addEventListener('dispose', lookup.release);
  return material;
}

/** Standard physical approximation for GLB, or the real fur undercoat. */
export function createBodyMaterial(color: string, appearance: BodyAppearance = 'lit'): BodyMaterial {
  if (appearance === 'flat') return new THREE.MeshBasicMaterial({ color, toneMapped: false });
  if (appearance === 'silicone') {
    const material = new THREE.MeshPhysicalMaterial({ roughness: 0.9, metalness: 0, clearcoat: 0, specularIntensity: 0.22, envMapIntensity: 0.2 });
    material.userData.silicone = true;
    updateBodyMaterial(material, color);
    return material;
  }
  if (appearance === 'fur') {
    const material = new THREE.MeshPhysicalMaterial({ color, roughness: 1, metalness: 0, envMapIntensity: 0.15, specularIntensity: 0.1 });
    material.userData.furBase = true; updateBodyMaterial(material, color); return material;
  }
  const material = addSoftRim(new THREE.MeshPhysicalMaterial({ metalness: 0, vertexColors: true, clearcoatRoughness: 0.55 }));
  updateBodyMaterial(material, color);
  return material;
}
