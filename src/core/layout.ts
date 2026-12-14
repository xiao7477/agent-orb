import { SHAPES } from '../engine/core/shapes';
import type { ShapeId } from './catalog';
import type { FacePose } from '../engine/three/geometry';
/** Narrow silhouettes reserve a smaller safe face area; style definitions stay shape-independent. */
export const faceFit = (shape:ShapeId) => ({star:0.8,triangle:0.82,flower:0.88,heart:0.9,drop:0.9,ghost:0.94,hexagon:0.9} as Partial<Record<ShapeId,number>>)[shape] ?? 1;
export function fitFace(pose:FacePose,shape:ShapeId):FacePose {
  const scale=faceFit(shape);if(scale===1)return pose;
  return pose.map(s=>({weight:s.weight*scale,points:s.points.map(([x,y])=>[51+(x-51)*scale,54+(y-54)*scale])}));
}

/** Both renderers attach the hat to the highest point, including split ears and lobes. */
const hatTops = new Map<ShapeId,number>();
export function hatTop(shape:ShapeId) {
  if (!hatTops.has(shape)) hatTops.set(shape,Math.min(...SHAPES[shape].points.map(point=>point[1])));
  return hatTops.get(shape)!;
}
