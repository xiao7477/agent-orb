import * as THREE from 'three';
import { createRecessedFaceMaterial, RECESS_DEPTH_RATIO } from './material';
import { O_SPHERE, type ShapeId } from '../core/shapes';
import { GLYPHS, EYE_CENTERS, FACE_SCALE, STROKE_WIDTH, DETAIL_CENTERS, DETAIL_SLOTS, detailPoint, detailWidthScale, eyePoint, expressionById, faceDetails, glyphWeight, radiusAt, type ExpressionId, type EyeGlyphs, type MotionPose, type Point, type Stroke } from '../core/character';

// One radial table serves the body and the face. Surface lookups are O(1).
const RADIAL_SEGMENTS = 192;
const radiusTables = new Map<ShapeId, number[]>();
function radiiFor(shape: ShapeId) {
  let radii = radiusTables.get(shape);
  if (!radii) { radii = Array.from({ length: RADIAL_SEGMENTS }, (_, i) => radiusAt(i / RADIAL_SEGMENTS * Math.PI * 2, shape)); radiusTables.set(shape, radii); }
  return radii;
}
// Concave letter features fade into a smooth core, rather than forming ridges
// from the outline all the way to the front/back poles. The same ring profile
// is used by the body and the face's surface lookup.
const PROFILE_RINGS = 32;
const softProfiles = new Map<ShapeId, number[][]>();
function softProfile(shape: ShapeId) {
  let profile = softProfiles.get(shape);
  if (profile) return profile;
  const outline = radiiFor(shape), core = Math.min(...outline);
  profile = Array.from({ length: PROFILE_RINGS + 1 }, (_, j) => {
    const s = Math.sin(j / PROFILE_RINGS * Math.PI / 2);
    // Preserve the approved and new master contours exactly. Inside, blur the shoulder
    // progressively and blend into a round core instead of extruding its crease.
    if (['D','ghost','hexagon'].includes(shape) && j === PROFILE_RINGS) return [...outline];
    const sigma = (shape === 'D' ? 0.35 * (1 - s * s) + 0.06 * (1 - s) : 0.025 + 0.42 * (1 - s * s)) * RADIAL_SEGMENTS / (Math.PI * 2);
    const reach = Math.ceil(sigma * 3);
    const weights = Array.from({ length: reach * 2 + 1 }, (_, k) => Math.exp(-0.5 * ((k - reach) / sigma) ** 2));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    return outline.map((_, i) => {
      const rounded = weights.reduce((sum, weight, k) => sum + outline[(i + k - reach + RADIAL_SEGMENTS) % RADIAL_SEGMENTS] * weight, 0) / total;
      return s * (core + (rounded - core) * s ** 3);
    });
  });
  softProfiles.set(shape, profile);
  return profile;
}
function profileRadius(ring: number[], angle: number) {
  const f = ((angle / (Math.PI * 2) % 1 + 1) % 1) * RADIAL_SEGMENTS;
  const i = Math.floor(f), t = f - i;
  return ring[i] * (1 - t) + ring[(i + 1) % RADIAL_SEGMENTS] * t;
}
export function surfaceZ(x: number, y: number, depth: number, shape: ShapeId = 'D') {
  if (shape === 'O') return Math.sqrt(Math.max(0, O_SPHERE.radius ** 2 - x * x - (y - O_SPHERE.centerY) ** 2));
  const distance = Math.hypot(x, y), angle = Math.atan2(y, x);
  const profile = softProfile(shape);
  if (distance >= profileRadius(profile[PROFILE_RINGS], angle)) return 0;
  let low = 0, high = PROFILE_RINGS;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (profileRadius(profile[mid], angle) < distance) low = mid; else high = mid;
  }
  const a = profileRadius(profile[low], angle), b = profileRadius(profile[high], angle);
  const t = (distance - a) / Math.max(1e-8, b - a);
  return depth * Math.cos((low + t) / PROFILE_RINGS * Math.PI / 2);
}

// Evaluate the body slope once per ring, rather than rebuilding normals from
// all triangles every animation frame. Raised symbols follow that same surface.
function surfaceSlope(x: number, y: number, depth: number, shape: ShapeId): Point {
  const step = 0.002;
  return [(surfaceZ(x + step, y, depth, shape) - surfaceZ(x - step, y, depth, shape)) / (2 * step),
    (surfaceZ(x, y + step, depth, shape) - surfaceZ(x, y - step, depth, shape)) / (2 * step)];
}
function setUnitNormal(attribute: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, index: number, x: number, y: number, z: number) {
  const length = Math.max(1e-8, Math.hypot(x, y, z));
  attribute.setXYZ(index, x / length, y / length, z / length);
}

/** Closed inflated character, with an identical silhouette to the master SVG. */
export function createBodyGeometry(depth: number, shape: ShapeId = 'D') {
  if (shape === 'O') {
    const sphere = new THREE.SphereGeometry(O_SPHERE.radius, 96, 64);
    sphere.translate(0, O_SPHERE.centerY, 0);
    sphere.name = 'Dobu_O_sphere'; sphere.userData.shape = shape;
    return sphere;
  }
  const profile = softProfile(shape);
  const positions: number[] = [], uv: number[] = [], indices: number[] = [];
  const latitude = 64, longitude = RADIAL_SEGMENTS;
  for (let j = 0; j <= latitude; j++) {
    const theta = j / latitude * Math.PI;
    for (let i = 0; i <= longitude; i++) {
      const phi = i / longitude * Math.PI * 2;
      const r = profile[Math.min(j, latitude - j)][i % longitude];
      positions.push(r * Math.cos(phi), r * Math.sin(phi), depth * Math.cos(theta));
      uv.push(i / longitude, j / latitude);
    }
  }
  for (let j = 0; j < latitude; j++) for (let i = 0; i < longitude; i++) {
    const a = j * (longitude + 1) + i, b = a + longitude + 1;
    if (j !== 0) indices.push(a, b, a + 1);
    if (j !== latitude - 1) indices.push(b, b + 1, a + 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  // Join the duplicated longitude seam, and use exact normals at the poles.
  const normals = geometry.getAttribute('normal');
  for (let j = 0; j <= latitude; j++) {
    const first = j * (longitude + 1), last = first + longitude;
    const normal = new THREE.Vector3().fromBufferAttribute(normals, first).add(new THREE.Vector3().fromBufferAttribute(normals, last)).normalize();
    normals.setXYZ(first, normal.x, normal.y, normal.z); normals.setXYZ(last, normal.x, normal.y, normal.z);
    if (j === 0 || j === latitude) for (let i = 0; i <= longitude; i++) normals.setXYZ(first + i, 0, 0, j === 0 ? 1 : -1);
  }
  geometry.computeBoundingSphere(); geometry.name = `Dobu_${shape}_inflated_master`;
  geometry.userData.shape = shape;
  return geometry;
}

const SAMPLES = 128, SIDES = 12, MAX_STROKES = 4, EYE_STROKES = MAX_STROKES * 2;
interface EyeStroke { points: Point[]; weight: number }
export type FacePose = EyeStroke[];
function resample(stroke: Stroke): Point[] {
  const distances = [0];
  for (let i = 1; i < stroke.length; i++) distances.push(distances[i - 1] + Math.hypot(stroke[i][0] - stroke[i - 1][0], stroke[i][1] - stroke[i - 1][1]));
  const total = distances[distances.length - 1];
  // Preserve the exact vertices of polygonal symbols before filling each edge.
  // Uniform arc-length sampling alone can skip a tip and cut the corner short.
  if (stroke.length > 2 && stroke.length <= 16 && total > 1e-8) {
    const segments = distances.slice(1).map((distance, i) => distance - distances[i]);
    const counts = segments.map(length => Math.max(1, Math.floor(length / total * (SAMPLES - 1))));
    while (counts.reduce((sum, count) => sum + count, 0) < SAMPLES - 1) {
      const deficits = segments.map((length, i) => length / counts[i]);
      counts[deficits.indexOf(Math.max(...deficits))]++;
    }
    while (counts.reduce((sum, count) => sum + count, 0) > SAMPLES - 1) {
      const excess = counts.map((count, i) => count > 1 ? count / Math.max(segments[i], 1e-8) : -1);
      counts[excess.indexOf(Math.max(...excess))]--;
    }
    return [stroke[0], ...counts.flatMap((count, i) => Array.from({ length: count }, (_, j): Point => {
      const t = (j + 1) / count;
      return [stroke[i][0] * (1 - t) + stroke[i + 1][0] * t, stroke[i][1] * (1 - t) + stroke[i + 1][1] * t];
    }))];
  }
  return Array.from({ length: SAMPLES }, (_, i) => {
    const distance = i / (SAMPLES - 1) * total;
    let j = 1; while (j < distances.length - 1 && distances[j] < distance) j++;
    const t = (distance - distances[j - 1]) / Math.max(1e-8, distances[j] - distances[j - 1]);
    return [stroke[j - 1][0] * (1 - t) + stroke[j][0] * t, stroke[j - 1][1] * (1 - t) + stroke[j][1] * t];
  });
}
export function facePose(id: ExpressionId, eyeGlyphs?: EyeGlyphs): FacePose {
  const eyes = (eyeGlyphs ?? expressionById(id).eyes).flatMap((glyph, eye) => Array.from({ length: MAX_STROKES }, (_, i) => ({
    points: GLYPHS[glyph][i] ? resample(GLYPHS[glyph][i].map(([x, y]): Point => [EYE_CENTERS[eye][0] + x * FACE_SCALE, EYE_CENTERS[eye][1] + y * FACE_SCALE])) : Array.from({ length: SAMPLES }, (): Point => EYE_CENTERS[eye]),
    weight: GLYPHS[glyph][i] ? glyphWeight(glyph, i, id) * FACE_SCALE : 0,
  })));
  const details = faceDetails(id, true);
  return [...eyes, ...DETAIL_SLOTS.map((slot, i) => {
    const part = details.find(detail => detail.slot === slot);
    return { points: part ? resample(part.points) : Array.from({ length: SAMPLES }, (): Point => DETAIL_CENTERS[i]), weight: part && !part.transient ? part.width / STROKE_WIDTH : 0 };
  })];
}
export function blendFace(from: FacePose, to: FacePose, t: number): FacePose {
  return from.map((stroke, i) => ({ weight: stroke.weight * (1 - t) + to[i].weight * t, points: stroke.points.map((p, j): Point => [p[0] * (1 - t) + to[i].points[j][0] * t, p[1] * (1 - t) + to[i].points[j][1] * t]) }));
}
export function animateFaceDetails(pose: FacePose, id: ExpressionId, motion: MotionPose, detail: 'full' | 'eyes' = 'full'): FacePose {
  const details = faceDetails(id, true);
  return pose.map((stroke, i) => {
    if (i < EYE_STROKES) return stroke;
    if (detail === 'eyes') return { ...stroke, weight: 0 };
    const slot = DETAIL_SLOTS[i - EYE_STROKES], part = details.find(detail => detail.slot === slot);
    const weight = part?.transient ? part.width / STROKE_WIDTH : stroke.weight;
    const points = part?.transient ? resample(part.points) : stroke.points;
    return { weight: weight * detailWidthScale(slot, id, motion), points: points.map(point => detailPoint(point, slot, id, motion)) };
  });
}

/** Local XY coordinates shared by the carved mesh and its animated body opening. */
export function strokeCoordinates(stroke: EyeStroke, k: number, blink: number, motion?: MotionPose, expression?: ExpressionId): Point[] {
  const eyeIndex = Math.floor(k / MAX_STROKES);
  const glyphs = motion?.eyeGlyphs ?? (expression ? expressionById(expression).eyes : undefined);
  return stroke.points.map(point => {
    const [x, y] = k < EYE_STROKES && motion ? eyePoint(point, eyeIndex, motion, glyphs?.[eyeIndex]) : point;
    return [(x - 50) * 0.035, (50 - (k < EYE_STROKES && !motion ? EYE_CENTERS[0][1] + (y - EYE_CENTERS[0][1]) * blink : y)) * 0.035] as Point;
  });
}

/** Thin character eyes follow the body as one continuous capsule, without tube/endcap seams. */
export const FUR_CHARACTER_EYE_LAYERS = { white: 0.046, pupil: 0.06, relief: 0.004 } as const;
const EYE_PATCH_RINGS = 10, EYE_PATCH_ARC = 32, EYE_PATCH_EDGE = (EYE_PATCH_ARC + 1) * 2;
function createEyePatch() {
  const geometry = new THREE.BufferGeometry(), count = 1 + EYE_PATCH_RINGS * EYE_PATCH_EDGE;
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const indices: number[] = [];
  for (let i = 0; i < EYE_PATCH_EDGE; i++) indices.push(0, 1 + i, 1 + (i + 1) % EYE_PATCH_EDGE);
  for (let ring = 1; ring < EYE_PATCH_RINGS; ring++) for (let i = 0; i < EYE_PATCH_EDGE; i++) {
    const a = 1 + (ring - 1) * EYE_PATCH_EDGE + i, c = 1 + (ring - 1) * EYE_PATCH_EDGE + (i + 1) % EYE_PATCH_EDGE;
    const b = a + EYE_PATCH_EDGE, d = c + EYE_PATCH_EDGE;
    indices.push(a, b, c, b, d, c);
  }
  geometry.setIndex(indices);
  return geometry;
}
function updateEyePatch(geometry: THREE.BufferGeometry, coordinates: Point[], radius: number, offset: number, depth: number, shape: ShapeId) {
  const start = coordinates[0], end = coordinates.at(-1)!, dx = end[0] - start[0], dy = end[1] - start[1];
  const length = Math.hypot(dx, dy), tx = length > 1e-8 ? dx / length : 0, ty = length > 1e-8 ? dy / length : 1;
  const cx = (start[0] + end[0]) / 2, cy = (start[1] + end[1]) / 2;
  const positions = geometry.getAttribute('position');
  positions.setXYZ(0, cx, cy, surfaceZ(cx, cy, depth, shape) + offset + FUR_CHARACTER_EYE_LAYERS.relief);
  for (let ring = 1; ring <= EYE_PATCH_RINGS; ring++) {
    const t = ring / EYE_PATCH_RINGS, relief = FUR_CHARACTER_EYE_LAYERS.relief * (1 - t * t) ** 2;
    for (let i = 0; i < EYE_PATCH_EDGE; i++) {
      const top = i <= EYE_PATCH_ARC, angle = (top ? i : i - EYE_PATCH_ARC - 1) / EYE_PATCH_ARC * Math.PI + (top ? 0 : Math.PI);
      const across = Math.cos(angle) * radius * t, along = (Math.sin(angle) * radius + (top ? 1 : -1) * length / 2) * t;
      const x = cx + ty * across + tx * along, y = cy - tx * across + ty * along;
      positions.setXYZ(1 + (ring - 1) * EYE_PATCH_EDGE + i, x, y, surfaceZ(x, y, depth, shape) + offset + relief);
    }
  }
  positions.needsUpdate = true; geometry.computeVertexNormals(); geometry.boundingSphere = null;
}

// A single sweep joins the cylinder and hemispheres with shared rings and normals.
// This also handles the round-eye and curved-eye poses without overlapping endcaps.
const ROUND_EYE_SAMPLES = 32, ROUND_EYE_CAP_RINGS = 12, ROUND_EYE_SIDES = 32;
const ROUND_EYE_RINGS = ROUND_EYE_SAMPLES + ROUND_EYE_CAP_RINGS * 2;
const ROUND_EYE_SURFACE_OFFSET = 0.052, ROUND_EYE_MAX_RELIEF = 0.06;
function createRoundEye() {
  const geometry = new THREE.BufferGeometry(), count = ROUND_EYE_RINGS * ROUND_EYE_SIDES;
  for (const name of ['position','normal']) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const indices: number[] = [];
  for (let ring = 0; ring < ROUND_EYE_RINGS - 1; ring++) for (let side = 0; side < ROUND_EYE_SIDES; side++) {
    const a = ring * ROUND_EYE_SIDES + side, b = ring * ROUND_EYE_SIDES + (side + 1) % ROUND_EYE_SIDES;
    indices.push(a, b, a + ROUND_EYE_SIDES, b, b + ROUND_EYE_SIDES, a + ROUND_EYE_SIDES);
  }
  geometry.setIndex(indices); return geometry;
}
function updateRoundEye(geometry: THREE.BufferGeometry, coordinates: Point[], radius: number, relief: number, depth: number, shape: ShapeId) {
  const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal');
  const pointAt = (t: number): Point => {
    const f = Math.max(0,Math.min(1,t)) * (coordinates.length - 1), i = Math.floor(f), a = coordinates[i], b = coordinates[Math.min(i+1,coordinates.length-1)];
    return [a[0]+(b[0]-a[0])*(f-i),a[1]+(b[1]-a[1])*(f-i)];
  };
  for (let ring = 0; ring < ROUND_EYE_RINGS; ring++) {
    const head = ring < ROUND_EYE_CAP_RINGS, tail = ring >= ROUND_EYE_CAP_RINGS + ROUND_EYE_SAMPLES;
    const t = head ? 0 : tail ? 1 : (ring-ROUND_EYE_CAP_RINGS)/(ROUND_EYE_SAMPLES-1);
    const cap = head ? (ring/ROUND_EYE_CAP_RINGS-1)*Math.PI/2 : tail ? (ring-ROUND_EYE_CAP_RINGS-ROUND_EYE_SAMPLES+1)/ROUND_EYE_CAP_RINGS*Math.PI/2 : 0;
    const p = pointAt(t), a = pointAt(t-1/(coordinates.length-1)), b = pointAt(t+1/(coordinates.length-1));
    const length = Math.hypot(b[0]-a[0],b[1]-a[1]), tx = length>1e-8 ? (b[0]-a[0])/length : 0, ty = length>1e-8 ? (b[1]-a[1])/length : -1;
    const nx = -ty, ny = tx, across = Math.cos(cap), along = Math.sin(cap);
    const cx = p[0]+tx*radius*along, cy = p[1]+ty*radius*along, slope = surfaceSlope(cx,cy,depth,shape);
    for (let side = 0; side < ROUND_EYE_SIDES; side++) {
      const angle = side/ROUND_EYE_SIDES*Math.PI*2, cos = Math.cos(angle), sin = Math.sin(angle), i = ring*ROUND_EYE_SIDES+side;
      const x = cx+nx*radius*across*cos, y = cy+ny*radius*across*cos, nz = sin*across/Math.max(1e-8,relief);
      position.setXYZ(i,x,y,surfaceZ(x,y,depth,shape)+ROUND_EYE_SURFACE_OFFSET+relief*across*sin);
      setUnitNormal(normal,i,(nx*across*cos+tx*along)/radius-nz*slope[0],(ny*across*cos+ty*along)/radius-nz*slope[1],nz);
    }
  }
  position.needsUpdate = true; normal.needsUpdate = true; geometry.boundingSphere = null;
}

export class SurfaceFace {
  readonly group = new THREE.Group();
  private tubes: THREE.Mesh[] = [];
  private caps: THREE.Mesh[][] = [];
  private capGeometry = new THREE.SphereGeometry(1, 32, 16);
  private eyeMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });
  private raisedMaterial = new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0, envMapIntensity: 0.35 });
  private raisedEyeMaterial = this.raisedMaterial.clone();
  private recessedMaterial?: THREE.MeshMatcapMaterial;
  private recessedDetailMaterial?: THREE.MeshMatcapMaterial;
  private thinEyeOffset?: number;
  private thinEyeMeshes: THREE.Mesh[] = [];
  private smoothEyes = false;
  private smoothEyeMeshes: THREE.Mesh[] = [];
  private raised = false;
  private recessed = false;
  private eyeOverride?: string;
  private capIndices: number[];
  private insetCapIndices: number[];
  private topologyKeys: string[] = [];
  readonly material: THREE.MeshBasicMaterial;
  constructor(color: string, private shape: ShapeId = 'D') {
    this.material = new THREE.MeshBasicMaterial({ color, toneMapped: false });
    this.group.name = 'Dobu_face_on_surface';
    this.capIndices = Array.from(this.capGeometry.index!.array);
    this.insetCapIndices = [];
    const unit = this.capGeometry.getAttribute('position');
    for (let i = 0; i < this.capIndices.length; i += 3) {
      const triangle = this.capIndices.slice(i, i + 3);
      if (triangle.every(index => unit.getZ(index) >= -1e-7)) {
        this.insetCapIndices.push(...triangle);
      }
    }
    for (let k = 0; k < EYE_STROKES + DETAIL_SLOTS.length; k++) {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SAMPLES * SIDES * 3), 3).setUsage(THREE.DynamicDrawUsage));
      const mesh = new THREE.Mesh(geometry, this.material); mesh.frustumCulled = false; mesh.name = k < EYE_STROKES ? `eye_stroke_${k}` : DETAIL_SLOTS[k - EYE_STROKES];
      this.tubes.push(mesh); this.group.add(mesh);
      const caps = [new THREE.Mesh(this.capGeometry.clone(), this.material), new THREE.Mesh(this.capGeometry.clone(), this.material)];
      caps.forEach((cap, i) => { cap.name = `${mesh.name}_cap_${i}`; cap.frustumCulled = false; (cap.geometry.getAttribute('position') as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage); (cap.geometry.getAttribute('normal') as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage); });
      this.caps.push(caps); caps.forEach(cap => this.group.add(cap));
      this.setTopology(k, 0, false);
    }
  }
  setShape(shape: ShapeId) { this.shape = shape; }
  /** Only the large-pupil fur style uses thin patches; other fur expressions stay raised. */
  setThinEyes(offset?: number) {
    this.thinEyeOffset = offset;
    if (offset !== undefined && !this.thinEyeMeshes.length) for (let eye = 0; eye < 2; eye++) {
      const patch = new THREE.Mesh(createEyePatch(), this.material);
      patch.name = `thin_eye_${eye}`; patch.frustumCulled = false;
      this.thinEyeMeshes.push(patch); this.group.add(patch);
    }
    this.thinEyeMeshes.forEach(mesh => { mesh.visible = false; }); this.applyMaterials();
  }
  /** Long-bar fur eyes use one continuous rounded surface instead of three intersecting parts. */
  setSmoothEyes(enabled: boolean) {
    if (enabled === this.smoothEyes) return;
    this.smoothEyes = enabled;
    if (enabled && !this.smoothEyeMeshes.length) for (let eye = 0; eye < 2; eye++) {
      const mesh = new THREE.Mesh(createRoundEye(),this.material);
      mesh.name = `smooth_eye_${eye}`; mesh.frustumCulled = false;
      this.smoothEyeMeshes.push(mesh); this.group.add(mesh);
    }
    this.smoothEyeMeshes.forEach(mesh => { mesh.visible = false; }); this.applyMaterials();
  }
  setEyeColor(color?: string) {
    if (color !== undefined) this.eyeMaterial.color.set(color);
    this.eyeOverride = color; this.applyMaterials();
  }
  /** Fur raises every facial element; silicone carves every facial element inward. */
  setRaised(raised: boolean) {
    if (raised === this.raised) return;
    this.raised = raised; this.syncNormals(); this.applyMaterials();
  }
  setRecessed(recessed: boolean) {
    if (recessed === this.recessed) return;
    this.recessed = recessed;
    if (recessed) { this.recessedMaterial ??= createRecessedFaceMaterial(); this.recessedDetailMaterial ??= createRecessedFaceMaterial(); }
    for (let k = 0; k < this.tubes.length; k++) {
      this.topologyKeys[k] = '';
      for (const cap of this.caps[k]) { cap.geometry.setIndex(recessed ? this.insetCapIndices : this.capIndices); }
    }
    this.syncNormals(); this.applyMaterials();
  }
  setRecessField(texture: THREE.Texture, resolution: number) {
    for (const material of [this.recessedMaterial, this.recessedDetailMaterial]) if (material) {
      material.userData.carveField.value = texture;
      material.userData.carveStep.value = 1 / resolution;
      material.userData.carveEnabled.value = 1;
    }
  }
  private syncNormals() {
    for (let k = 0; k < this.tubes.length; k++) {
      const geometry = this.tubes[k].geometry, lit = this.raised || this.recessed;
      if (lit && !geometry.getAttribute('normal')) geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(geometry.getAttribute('position').count * 3), 3).setUsage(THREE.DynamicDrawUsage));
      else if (!lit && geometry.getAttribute('normal')) { geometry.dispose(); geometry.deleteAttribute('normal'); }
      if (this.recessed) for (const part of [this.tubes[k], ...this.caps[k]]) {
        const count = part.geometry.getAttribute('position').count;
        if (!part.geometry.getAttribute('carveData')) {
          part.geometry.setAttribute('carveData', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
          part.geometry.setAttribute('carveSlope', new THREE.BufferAttribute(new Float32Array(count * 2), 2).setUsage(THREE.DynamicDrawUsage));
        }
      }
      else for (const part of [this.tubes[k], ...this.caps[k]]) {
        if (part.geometry.getAttribute('carveData')) { part.geometry.dispose(); part.geometry.deleteAttribute('carveData'); part.geometry.deleteAttribute('carveSlope'); }
      }
      if (!lit) for (const cap of this.caps[k]) (cap.geometry.getAttribute('normal') as THREE.BufferAttribute).copy(this.capGeometry.getAttribute('normal') as THREE.BufferAttribute);
    }
  }
  private applyMaterials() {
    this.raisedMaterial.color.copy(this.material.color); this.raisedEyeMaterial.color.copy(this.eyeMaterial.color);
    for (const [material, color] of [[this.recessedMaterial, this.eyeOverride === undefined ? this.material.color : this.eyeMaterial.color], [this.recessedDetailMaterial, this.material.color]] as const) if (material) {
      material.color.copy(color);
      material.userData.darkCarve.value = color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722 < 0.02 ? 1 : 0;
    }
    for (const mesh of [...this.thinEyeMeshes,...this.smoothEyeMeshes]) mesh.material = this.raised ? (this.eyeOverride !== undefined ? this.raisedEyeMaterial : this.raisedMaterial) : (this.eyeOverride !== undefined ? this.eyeMaterial : this.material);
    for (let k = 0; k < this.tubes.length; k++) {
      const override = k < EYE_STROKES && this.eyeOverride !== undefined;
      const material = this.recessed ? (k < EYE_STROKES ? this.recessedMaterial! : this.recessedDetailMaterial!) : this.raised ? (override ? this.raisedEyeMaterial : this.raisedMaterial) : (override ? this.eyeMaterial : this.material);
      for (const mesh of [this.tubes[k], ...this.caps[k]]) mesh.material = material;
    }
  }
  private setTopology(k: number, joins: number, inset: boolean) {
    const geometry = this.tubes[k].geometry, unit = this.capGeometry.getAttribute('position');
    const baseVertices = SAMPLES * SIDES;
    const capacity = Math.max(joins, Math.round((geometry.getAttribute('position').count - baseVertices) / unit.count));
    const key = `${inset}:${capacity}`;
    const baseIndices = (SAMPLES - 1) * (inset ? SIDES / 2 : SIDES) * 6;
    const capIndices = inset ? this.insetCapIndices : this.capIndices;
    if (this.topologyKeys[k] !== key) {
      const indices: number[] = [];
      for (let i = 0; i < SAMPLES - 1; i++) for (let j = 0; j < (inset ? SIDES / 2 : SIDES); j++) {
        const a = i * SIDES + j, b = i * SIDES + (j + 1) % SIDES;
        indices.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
      }
      for (let joint = 0; joint < capacity; joint++) for (const index of capIndices) indices.push(baseVertices + joint * unit.count + index);
      geometry.dispose();
      if (geometry.getAttribute('position').count < baseVertices + capacity * unit.count) {
        geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array((baseVertices + capacity * unit.count) * 3), 3).setUsage(THREE.DynamicDrawUsage));
        if (geometry.getAttribute('normal')) geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((baseVertices + capacity * unit.count) * 3), 3).setUsage(THREE.DynamicDrawUsage));
        if (inset) { geometry.setAttribute('carveData', new THREE.BufferAttribute(new Float32Array((baseVertices + capacity * unit.count) * 3), 3).setUsage(THREE.DynamicDrawUsage)); geometry.setAttribute('carveSlope', new THREE.BufferAttribute(new Float32Array((baseVertices + capacity * unit.count) * 2), 2).setUsage(THREE.DynamicDrawUsage)); }
      }
      geometry.setIndex(indices); this.topologyKeys[k] = key;
    }
    geometry.setDrawRange(0, baseIndices + joins * capIndices.length);
  }
  update(pose: FacePose, depth: number, blink: number, motion?: MotionPose, expression?: ExpressionId) {
    pose.forEach((stroke, k) => {
      const mesh = this.tubes[k], inset = this.recessed, lit = this.raised || inset;
      const radius = STROKE_WIDTH * 0.035 * 0.5 * stroke.weight;
      const relief = inset ? radius * RECESS_DEPTH_RATIO : this.raised ? radius * 0.85 : Math.min(0.014, radius * 0.3);
      // Keep the raised mouth/brows placement when low-profile eye groups sit at z=0.
      const offset = inset ? -0.002 : this.raised && (this.thinEyeOffset !== undefined || this.smoothEyes) && k >= EYE_STROKES ? 0.099 : 0.021, direction = inset ? -1 : 1;
      if (this.thinEyeOffset !== undefined && k < EYE_STROKES) {
        mesh.visible = false; this.caps[k].forEach(cap => { cap.visible = false; });
        if (k % MAX_STROKES === 0) {
          const patch = this.thinEyeMeshes[k / MAX_STROKES]; patch.visible = stroke.weight > 0.005;
          if (patch.visible) updateEyePatch(patch.geometry, strokeCoordinates(stroke, k, blink, motion, expression), radius, this.thinEyeOffset, depth, this.shape);
        }
        return;
      }
      if (this.smoothEyes && k < EYE_STROKES) {
        mesh.visible = false; this.caps[k].forEach(cap => { cap.visible = false; });
        if (k % MAX_STROKES === 0) {
          const eye = this.smoothEyeMeshes[k / MAX_STROKES]; eye.visible = stroke.weight > 0.005;
          if (eye.visible) updateRoundEye(eye.geometry,strokeCoordinates(stroke,k,blink,motion,expression),radius,Math.min(ROUND_EYE_MAX_RELIEF,radius*0.5),depth,this.shape);
        }
        return;
      }
      const visible = stroke.weight > 0.005;
      const dot = stroke.points.every(point => Math.hypot(point[0] - stroke.points[0][0], point[1] - stroke.points[0][1]) < 1e-6);
      mesh.visible = visible && !dot;
      const closed = !dot && Math.hypot(stroke.points[0][0] - stroke.points.at(-1)![0], stroke.points[0][1] - stroke.points.at(-1)![1]) < 1e-5;
      this.caps[k].forEach((cap, i) => { cap.visible = visible && (!dot || i === 0) && !(inset && closed); });
      if (!visible) return;
      const coordinates = strokeCoordinates(stroke, k, blink, motion, expression);
      const joins: number[] = [];
      for (let i = closed ? 0 : 1; i < SAMPLES - 1; i++) {
        const p = coordinates[i], a = coordinates[i === 0 ? SAMPLES - 2 : i - 1], b = coordinates[i + 1];
        const ax = p[0] - a[0], ay = p[1] - a[1], bx = b[0] - p[0], by = b[1] - p[1];
        const lengths = Math.hypot(ax, ay) * Math.hypot(bx, by);
        if (lengths > 1e-12 && (ax * bx + ay * by) / lengths < 0.98) joins.push(i);
      }
      this.setTopology(k, joins.length, inset);
      const unit = this.capGeometry.getAttribute('position'), baseVertices = SAMPLES * SIDES;
      const attribute = mesh.geometry.getAttribute('position'), normals = mesh.geometry.getAttribute('normal'), carveData = mesh.geometry.getAttribute('carveData'), carveSlope = mesh.geometry.getAttribute('carveSlope');
      joins.forEach((sample, joint) => {
        const [cx, cy] = coordinates[sample], slope = lit ? surfaceSlope(cx, cy, depth, this.shape) : [0, 0];
        for (let j = 0; j < unit.count; j++) {
          const x = cx + unit.getX(j) * radius, y = cy + unit.getY(j) * radius, uz = inset ? Math.max(0, unit.getZ(j)) : unit.getZ(j);
          const index = baseVertices + joint * unit.count + j;
          const base = surfaceZ(x, y, depth, this.shape) + offset;
          attribute.setXYZ(index, x, y, base + direction * uz * relief);
          if (inset) { carveData.setXYZ(index, x, y, base); carveSlope.setXY(index, slope[0], slope[1]); }
          if (lit) { const nz = uz / relief; setUnitNormal(normals, index, direction * unit.getX(j) / radius - nz * slope[0], direction * unit.getY(j) / radius - nz * slope[1], nz); }
        }
      });
      for (let i = 0; i < SAMPLES; i++) {
        const p = coordinates[i], prev = coordinates[closed && i === 0 ? SAMPLES - 2 : Math.max(0, i - 1)], next = coordinates[closed && i === SAMPLES - 1 ? 1 : Math.min(SAMPLES - 1, i + 1)];
        const dx = next[0] - prev[0], dy = next[1] - prev[1], length = Math.max(1e-8, Math.hypot(dx, dy));
        const normalX = -dy / length * radius, normalY = dx / length * radius;
        const slope = lit ? surfaceSlope(p[0], p[1], depth, this.shape) : [0, 0];
        for (let j = 0; j < SIDES; j++) {
          const theta = j / SIDES * Math.PI * 2, cosine = Math.cos(theta), sine = inset ? Math.max(0, Math.sin(theta)) : Math.sin(theta);
          const x = p[0] + cosine * normalX, y = p[1] + cosine * normalY;
          const base = surfaceZ(x, y, depth, this.shape) + offset;
          attribute.setXYZ(i * SIDES + j, x, y, base + direction * sine * relief);
          if (inset) { carveData.setXYZ(i * SIDES + j, x, y, base); carveSlope.setXY(i * SIDES + j, slope[0], slope[1]); }
          if (lit) { const nz = sine / relief; setUnitNormal(normals, i * SIDES + j, direction * cosine * normalX / (radius * radius) - nz * slope[0], direction * cosine * normalY / (radius * radius) - nz * slope[1], nz); }
        }
      }
      attribute.needsUpdate = true; mesh.geometry.boundingSphere = null;
      if (lit) normals.needsUpdate = true;
      if (inset) { carveData.needsUpdate = true; carveSlope.needsUpdate = true; }
      [0, SAMPLES - 1].forEach((i, capIndex) => {
        const [x, y] = coordinates[i], cap = this.caps[k][capIndex], z = surfaceZ(x, y, depth, this.shape) + offset;
        cap.position.set(x, y, z);
        const vertices = cap.geometry.getAttribute('position'), capNormals = cap.geometry.getAttribute('normal'), capData = cap.geometry.getAttribute('carveData'), capSlope = cap.geometry.getAttribute('carveSlope');
        const slope = lit ? surfaceSlope(x, y, depth, this.shape) : [0, 0];
        for (let j = 0; j < unit.count; j++) {
          const ux = unit.getX(j);
          const uy = unit.getY(j);
          const dx = ux * radius, dy = uy * radius, uz = inset ? Math.max(0, unit.getZ(j)) : unit.getZ(j);
          const base = surfaceZ(x + dx, y + dy, depth, this.shape) + offset - z;
          vertices.setXYZ(j, dx, dy, base + direction * uz * relief);
          if (inset) { capData.setXYZ(j, x + dx, y + dy, base); capSlope.setXY(j, slope[0], slope[1]); }
          if (lit) { const nz = uz / relief; setUnitNormal(capNormals, j, direction * ux / radius - nz * slope[0], direction * uy / radius - nz * slope[1], nz); }
        }
        vertices.needsUpdate = true; if (lit) capNormals.needsUpdate = true;
        if (inset) { capData.needsUpdate = true; capSlope.needsUpdate = true; } cap.geometry.boundingSphere = null;
      });
    });
  }
  dispose() { this.smoothEyeMeshes.forEach(mesh => mesh.geometry.dispose()); this.thinEyeMeshes.forEach(mesh => mesh.geometry.dispose()); this.tubes.forEach(mesh => mesh.geometry.dispose()); this.caps.flat().forEach(cap => cap.geometry.dispose()); this.capGeometry.dispose(); this.material.dispose(); this.eyeMaterial.dispose(); this.raisedMaterial.dispose(); this.raisedEyeMaterial.dispose(); this.recessedMaterial?.dispose(); this.recessedDetailMaterial?.dispose(); }
}
