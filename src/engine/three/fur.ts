import * as THREE from 'three';
import { resolveFur, type FurOptions } from '../core/fur';
import { STROKE_WIDTH, type MotionPose, type ExpressionId } from '../core/character';
import { strokeCoordinates, type FacePose } from './geometry';

/** Area-weighted, seeded roots on the approved closed D surface. */
export function createFurGeometry(body: THREE.BufferGeometry, count: number) {
  const geometry = new THREE.InstancedBufferGeometry();
  const vertices: number[] = [], indices: number[] = [];
  const segments = 5;
  for (let i = 0; i <= segments; i++) vertices.push(-1, i / segments, 0, 1, i / segments, 0);
  for (let i = 0; i < segments; i++) { const a = i * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  const positions = body.getAttribute('position'), normals = body.getAttribute('normal'), index = body.index!;
  const areas = new Float64Array(index.count / 3);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3(), root = new THREE.Vector3(), normal = new THREE.Vector3();
  let total = 0;
  for (let i = 0; i < areas.length; i++) {
    a.fromBufferAttribute(positions, index.getX(i * 3)); b.fromBufferAttribute(positions, index.getX(i * 3 + 1)); c.fromBufferAttribute(positions, index.getX(i * 3 + 2));
    total += ab.subVectors(b, a).cross(ac.subVectors(c, a)).length() * 0.5; areas[i] = total;
  }
  const roots = new Float32Array(count * 3), directions = new Float32Array(count * 3), seeds = new Float32Array(count * 3);
  let state = 0x44d0b0;
  const random = () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
  for (let i = 0; i < count; i++) {
    const target = random() * total;
    let lo = 0, hi = areas.length - 1;
    while (lo < hi) { const mid = (lo + hi) >>> 1; if (areas[mid] < target) lo = mid + 1; else hi = mid; }
    const ids = [index.getX(lo * 3), index.getX(lo * 3 + 1), index.getX(lo * 3 + 2)];
    const u = Math.sqrt(random()), v = random(), weights = [1 - u, u * (1 - v), u * v];
    root.set(0, 0, 0); normal.set(0, 0, 0);
    for (let k = 0; k < 3; k++) {
      root.addScaledVector(a.fromBufferAttribute(positions, ids[k]), weights[k]);
      normal.addScaledVector(a.fromBufferAttribute(normals, ids[k]), weights[k]);
    }
    normal.normalize(); root.toArray(roots, i * 3); normal.toArray(directions, i * 3);
    seeds.set([random(), random(), random()], i * 3);
  }
  geometry.setAttribute('furRoot', new THREE.InstancedBufferAttribute(roots, 3));
  geometry.setAttribute('furNormal', new THREE.InstancedBufferAttribute(directions, 3));
  geometry.setAttribute('furSeed', new THREE.InstancedBufferAttribute(seeds, 3));
  geometry.instanceCount = count;
  geometry.boundingSphere = body.boundingSphere?.clone() ?? new THREE.Sphere(new THREE.Vector3(), 2);
  geometry.boundingSphere.radius += 0.3;
  return geometry;
}

const vertexShader = `
attribute vec3 furRoot;
attribute vec3 furNormal;
attribute vec3 furSeed;
uniform float furLength;
uniform float furCurl;
uniform float furTime;
uniform float furFaceTrim;
uniform vec4 furEyeSegments[2];
uniform vec2 furEyeRadii;
uniform float furEyeGroom;
varying vec3 vFurNormal;
varying vec3 vFurTangent;
varying vec3 vFurView;
varying vec3 vFurWorldNormal;
varying vec3 vFurSeed;
varying vec2 vFurUV;
void main() {
  float t = position.y;
  vec3 n = normalize(furNormal);
  vec3 axis = abs(n.y) > 0.96 ? vec3(1., 0., 0.) : vec3(0., 1., 0.);
  vec3 tangent = normalize(cross(n, axis));
  vec3 bitangent = normalize(cross(n, tangent));
  float phase = furSeed.x * 6.283185;
  vec3 wander = tangent * cos(phase) + bitangent * sin(phase);
  vec3 groom = vec3(0.18, -0.55, 0.08);
  groom -= n * dot(n, groom);
  // Keep the face densely fuzzy but short enough to leave symbols readable.
  float faceZone = length((furRoot.xy - vec2(0., -0.16)) / vec2(0.96, 0.76));
  float faceTrim = mix(1., mix(0.45, 1., smoothstep(0.65, 1.15, faceZone)), furFaceTrim * smoothstep(0.2, 0.6, n.z));
  float eyeCoverage = 0.;
  if (furEyeGroom > 0.5) for (int eye = 0; eye < 2; eye++) {
    vec2 a = furEyeSegments[eye].xy, b = furEyeSegments[eye].zw, segment = b - a;
    float along = clamp(dot(furRoot.xy - a, segment) / max(dot(segment, segment), 0.000001), 0., 1.);
    float distanceToEye = length(furRoot.xy - a - segment * along);
    float radius = furEyeRadii[eye];
    eyeCoverage = max(eyeCoverage, 1. - smoothstep(radius - 0.01, radius + 0.005, distanceToEye));
  }
  // Shorten strands only beneath the animated eye footprint; density remains intact at its edge.
  float eyeTrim = mix(1., 0.08, eyeCoverage * furEyeGroom * step(0., furRoot.z) * smoothstep(0.05, 0.4, n.z));
  float len = furLength * (0.6 + furSeed.y * 0.7) * faceTrim * eyeTrim;
  vec3 direction = normalize(n * 0.55 + groom * 1.05 + wander * 0.32);
  vec3 curl = wander * sin(t * 3.6 + phase) * len * furCurl * t * t * 0.45;
  vec3 sway = tangent * sin(furTime * 1.8 + phase) * len * 0.035 * t * t;
  vec3 point = furRoot + n * 0.001 + direction * len * t + curl + sway;
  vec3 viewDirection = normalize(normalMatrix * direction);
  vec3 pointView = (modelViewMatrix * vec4(point, 1.)).xyz;
  vec3 side = cross(viewDirection, normalize(-pointView));
  if (length(side) < 0.02) side = vec3(1., 0., 0.);
  side = normalize(side);
  float width = (0.0032 + furSeed.z * 0.003) * (1. - t * 0.94);
  pointView += side * position.x * width;
  vFurUV = vec2(position.x, t);
  vFurNormal = normalize(normalMatrix * n);
  vFurWorldNormal = normalize(mat3(modelMatrix) * n);
  vFurTangent = viewDirection;
  vFurView = normalize(-pointView);
  vFurSeed = furSeed;
  gl_Position = projectionMatrix * vec4(pointView, 1.);
}`;

const fragmentShader = `
uniform vec3 furColor;
varying vec3 vFurNormal;
varying vec3 vFurTangent;
varying vec3 vFurView;
varying vec3 vFurWorldNormal;
varying vec3 vFurSeed;
varying vec2 vFurUV;
void main() {
  float edge = 1. - abs(vFurUV.x);
  float coverage = smoothstep(0., clamp(fwidth(vFurUV.x), 0.06, 0.65), edge);
  if (coverage < 0.035) discard;
  vec3 n = normalize(vFurWorldNormal);
  float diffuse = max(dot(n, normalize(vec3(-0.5, 0.8, 1.0))), 0.);
  float hemi = n.y * 0.5 + 0.5;
  float rootShade = mix(0.56, 1., smoothstep(0., 0.85, vFurUV.y));
  float fiber = 0.76 + vFurSeed.z * 0.34;
  float illumination = (0.44 + diffuse * 0.62 + hemi * 0.12) * rootShade * fiber;
  float rim = pow(1. - abs(dot(normalize(vFurNormal), normalize(vFurView))), 3.);
  vec3 h = normalize(normalize(vFurView) + vec3(-0.35, 0.65, 0.8));
  float th = dot(normalize(vFurTangent), h);
  float sheen = pow(sqrt(max(0., 1. - th * th)), 24.) * 0.018 * vFurUV.y;
  vec3 outgoing = furColor * illumination + (furColor * 0.27 + vec3(0.012)) * rim + vec3(sheen);
  gl_FragColor = vec4(outgoing, coverage);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class FurSurface {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private count: number;
  constructor(private body: THREE.BufferGeometry, color: string, options?: Partial<FurOptions>, private size = 310, faceTrim = true) {
    const settings = resolveFur(options);
    this.count = this.hairCount(settings.density);
    const material = new THREE.ShaderMaterial({
      uniforms: { furColor: { value: new THREE.Color(color) }, furLength: { value: settings.length }, furCurl: { value: settings.curl }, furTime: { value: 0 }, furFaceTrim: { value: faceTrim ? 1 : 0 }, furEyeSegments: { value: [new THREE.Vector4(), new THREE.Vector4()] }, furEyeRadii: { value: new THREE.Vector2() }, furEyeGroom: { value: 0 } },
      vertexShader, fragmentShader, side: THREE.DoubleSide, alphaToCoverage: true,
    });
    this.mesh = new THREE.Mesh(createFurGeometry(body, this.count), material);
    this.mesh.name = 'Dobu_short_fur'; this.mesh.frustumCulled = false;
  }
  setEyeGroom(pose?: FacePose, motion?: MotionPose, expression?: ExpressionId) {
    const uniforms = this.mesh.material.uniforms;
    uniforms.furEyeGroom.value = pose ? 1 : 0;
    if (!pose) return;
    for (let eye = 0; eye < 2; eye++) {
      const stroke = pose[eye * 4], points = strokeCoordinates(stroke, eye * 4, motion?.blink ?? 1, motion, expression);
      const a = points[0], b = points.at(-1)!;
      uniforms.furEyeSegments.value[eye].set(a[0], a[1], b[0], b[1]);
      uniforms.furEyeRadii.value.setComponent(eye, stroke.weight > 0.005 ? STROKE_WIDTH * 0.035 * 0.5 * stroke.weight : 0);
    }
  }
  private hairCount(density: number) { return Math.round((this.size < 64 ? 7000 : this.size < 160 ? 35000 : 85000) * density); }
  update(body: THREE.BufferGeometry, color: string, options: Partial<FurOptions> | undefined, time: number, rebuild = false) {
    const settings = resolveFur(options), count = this.hairCount(settings.density);
    if (count !== this.count || body !== this.body || rebuild) { this.mesh.geometry.dispose(); this.mesh.geometry = createFurGeometry(body, count); this.count = count; this.body = body; }
    const uniforms = this.mesh.material.uniforms;
    uniforms.furColor.value.set(color); uniforms.furLength.value = settings.length;
    uniforms.furCurl.value = settings.curl; uniforms.furTime.value = time;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
