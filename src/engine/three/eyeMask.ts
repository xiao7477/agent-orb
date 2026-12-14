import * as THREE from 'three';
import { STROKE_WIDTH, type ExpressionId, type MotionPose } from '../core/character';
import { strokeCoordinates, type FacePose } from './geometry';

/** Animated front-only openings for eyes, mouth and brows. Their carved walls live in SurfaceFace. */
export class EyeCutoutMask {
  readonly texture: THREE.CanvasTexture;
  readonly field: THREE.CanvasTexture;
  private fieldCanvas: HTMLCanvasElement;
  private fieldContext: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;
  private context: CanvasRenderingContext2D;
  private previous?: Float32Array;
  constructor(readonly resolution: number) {
    this.canvas = document.createElement('canvas'); this.canvas.width = this.canvas.height = resolution;
    this.context = this.canvas.getContext('2d')!;
    this.fieldCanvas = document.createElement('canvas'); this.fieldCanvas.width = this.fieldCanvas.height = resolution;
    this.fieldContext = this.fieldCanvas.getContext('2d')!;
    this.field = new THREE.CanvasTexture(this.fieldCanvas);
    this.field.flipY = false; this.field.generateMipmaps = false; this.field.minFilter = this.field.magFilter = THREE.LinearFilter; this.field.colorSpace = THREE.NoColorSpace;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.flipY = false; this.texture.generateMipmaps = false;
    this.texture.minFilter = this.texture.magFilter = THREE.LinearFilter;
    this.texture.colorSpace = THREE.NoColorSpace;
  }
  update(pose: FacePose, blink: number, motion?: MotionPose, expression?: ExpressionId) {
    const elements = pose.map((stroke, k) => ({ points: strokeCoordinates(stroke, k, blink, motion, expression), weight: stroke.weight }));
    const data = Float32Array.from(elements.flatMap(eye => [eye.weight, ...eye.points.flat()]));
    if (this.previous && data.every((value, i) => Math.abs(value - this.previous![i]) < 0.00005)) return;
    this.previous = data;
    const context = this.context, scale = this.resolution / 3.5;
    context.fillStyle = '#000000'; context.fillRect(0, 0, this.resolution, this.resolution);
    context.strokeStyle = context.fillStyle = '#ffffff'; context.lineCap = context.lineJoin = 'round';
    for (const eye of elements) {
      if (eye.weight <= 0.005) continue;
      // A tiny colored lip covers the boundary of the white concave infill.
      const radius = STROKE_WIDTH * 0.035 * 0.5 * eye.weight * 0.975;
      const points = eye.points.map(([x, y]) => [(x + 1.75) * scale, (1.75 - y) * scale]);
      const dot = eye.points.every(([x, y]) => Math.hypot(x - eye.points[0][0], y - eye.points[0][1]) < 1e-6);
      context.beginPath();
      if (dot) { context.arc(points[0][0], points[0][1], radius * scale, 0, Math.PI * 2); context.fill(); }
      else { context.lineWidth = radius * 2 * scale; context.moveTo(...points[0] as [number, number]); for (const point of points.slice(1)) context.lineTo(...point as [number, number]); context.stroke(); }
    }
    // A max-composited depth field unifies intersecting strokes and endcaps.
    // Reuse paths across layers; no pixel readback or per-frame Boolean mesh work.
    const field = this.fieldContext;
    field.globalCompositeOperation = 'source-over'; field.fillStyle = '#000'; field.fillRect(0, 0, this.resolution, this.resolution);
    field.globalCompositeOperation = 'lighten'; field.lineCap = field.lineJoin = 'round';
    const paths = elements.filter(eye => eye.weight > 0.005).map(eye => {
      const path = new Path2D(), points = eye.points.map(([x, y]) => [(x + 1.75) * scale, (1.75 - y) * scale]);
      path.moveTo(...points[0] as [number, number]); for (const point of points.slice(1)) path.lineTo(...point as [number, number]);
      const dot = eye.points.every(([x, y]) => Math.hypot(x - eye.points[0][0], y - eye.points[0][1]) < 1e-6);
      return { path, weight: eye.weight, dot, point: points[0] };
    });
    for (let layer = 1; layer <= 32; layer++) {
      const height = layer / 33;
      for (const eye of paths) {
        const value = Math.round(height * eye.weight * 255), radius = STROKE_WIDTH * 0.035 * 0.5 * eye.weight * Math.sqrt(1 - height * height) * scale;
        field.strokeStyle = field.fillStyle = `rgb(${value},${value},${value})`;
        if (eye.dot) { field.beginPath(); field.arc(eye.point[0], eye.point[1], radius, 0, Math.PI * 2); field.fill(); }
        else { field.lineWidth = radius * 2; field.stroke(eye.path); }
      }
    }
    this.texture.needsUpdate = this.field.needsUpdate = true;
  }
  dispose() { this.texture.dispose(); this.field.dispose(); this.canvas.width = this.canvas.height = this.fieldCanvas.width = this.fieldCanvas.height = 0; this.previous = undefined; }
}
