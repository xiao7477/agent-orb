import { facePose, animateFaceDetails, type FacePose } from '../engine/three/geometry';
import { EYE_CENTERS, STROKE_WIDTH, eyePoint, expressionById, type Point, type ExpressionId, type MotionPose, type EyeGlyphs } from '../engine/core/character';
import type { FaceStyleId } from './catalog';
import { sampleReaction } from '../engine/core/reactions';

const samples = (fn: (t: number) => Point) => Array.from({ length: 128 }, (_, i) => fn(i / 127));
const line = (a: Point, b: Point) => samples(t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
const curve = (a: Point, b: Point, c: Point) => samples(t => [(1-t)**2*a[0] + 2*t*(1-t)*b[0] + t*t*c[0], (1-t)**2*a[1] + 2*t*(1-t)*b[1] + t*t*c[1]]);
const smooth = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k*k*(3-2*k); };
const mix = (a: number, b: number, t: number) => a + (b-a)*t;
export function emptyFace(): FacePose {
  return Array.from({ length: 11 }, (_, i) => ({ points: samples(() => i < 8 ? EYE_CENTERS[Math.floor(i/4)] : [51,69]), weight: 0 }));
}
export interface CompiledFace { face: FacePose; pupils: FacePose; highlights: FacePose }
/** One palette serves both 3D and SVG character layers, including high-contrast monochrome bodies. */
export function characterColors(bodyColor: string) {
  const color = bodyColor.toLowerCase(), hex = color.replace('#','');
  const expanded = hex.length === 3 ? [...hex].map(n=>n+n).join('') : hex;
  const rgb = /^[0-9a-f]{6}$/.test(expanded) ? [0,2,4].map(i=>parseInt(expanded.slice(i,i+2),16)/255) : undefined;
  const white = color === 'white' || rgb?.every(n=>n>=0.95);
  const dark = color === 'black' || rgb && rgb[0]*0.2126+rgb[1]*0.7152+rgb[2]*0.0722<0.18;
  return { eye: white ? '#08090b' : '#ffffff', pupil: white ? '#ffffff' : '#08090b',
    detail: dark ? '#ffffff' : '#08090b', highlight: dark ? '#08090b' : '#ffffff' };
}

const BROW_EXPRESSIONS: readonly ExpressionId[] = ['curious','focus','busy','dizzy','error','squint','glasses','dazed2','relaxed'];
const characterHasBrows = (id: ExpressionId) => BROW_EXPRESSIONS.includes(id);

const CHARACTER_BROW_TRACKS: Partial<Record<ExpressionId, readonly (readonly [number,number,number,number])[]>> = {
  relaxed: [[0,0,0,0],[0.55,0.6,0.6,0.012],[1.15,1.25,-0.85,-0.02],[1.7,0.85,0.35,0.012],[2.15,0.35,-0.25,-0.008],[2.8,0,0,0],[3,0,0,0]],
};
function characterBrowAccent(id: ExpressionId, progress: number) {
  const track = CHARACTER_BROW_TRACKS[id];
  if (!track) return [0,0,0] as const;
  const time = Math.max(0,Math.min(1,progress))*3;
  for (let i=1;i<track.length;i++) if (time<=track[i][0]) {
    const a=track[i-1], b=track[i], t=smooth((time-a[0])/(b[0]-a[0]));
    return [mix(a[1],b[1],t),mix(a[2],b[2],t),mix(a[3],b[3],t)] as const;
  }
  return [0,0,0] as const;
}
// One coordinated beat controls the head and short mouth corner for the character style.
const CHARACTER_WRY_TRACK = [
  [0,0,0,0,0,1], [0.28,-0.035,-0.02,-0.035,0.3,1],
  [0.68,-0.13,-0.09,-0.085,1.35,1], [1.02,-0.12,-0.08,-0.075,1.15,1],
  [1.68,0.12,0.09,-0.06,-1.35,-1], [2.02,0.105,0.075,-0.045,-1.15,-1],
  [2.45,-0.035,-0.025,-0.015,0.4,0.35], [3,0,0,0,0,1],
] as const;
function characterWryAccent(progress:number) {
  const time=Math.max(0,Math.min(1,progress))*3;
  for(let i=1;i<CHARACTER_WRY_TRACK.length;i++) if(time<=CHARACTER_WRY_TRACK[i][0]) {
    const a=CHARACTER_WRY_TRACK[i-1],b=CHARACTER_WRY_TRACK[i],t=smooth((time-a[0])/(b[0]-a[0]));
    return {roll:mix(a[1],b[1],t),yaw:mix(a[2],b[2],t),pitch:mix(a[3],b[3],t),mouthX:mix(a[4],b[4],t),corner:mix(a[5],b[5],t)};
  }
  return {roll:0,yaw:0,pitch:0,mouthX:0,corner:1};
}
type EyeBeat = readonly [seconds:number,lift:number,height:number];
const CHARACTER_EYE_TRACKS = {
  peek: [[0,0,0],[0.28,-0.16,-0.12],[0.68,1,0.9],[1.02,0.9,0.55],[1.48,0.45,-0.3],[1.82,0.7,0.35],[2.4,0.15,-0.08],[3,0,0]],
  bounce: [[0,0,0],[0.25,-0.35,-0.35],[0.55,0.85,1],[0.85,0.25,-0.4],[1.25,0.65,0.65],[1.62,-0.1,-0.3],[2.02,0.3,0.3],[2.5,0.07,-0.1],[3,0,0]],
  drift: [[0,0,0],[0.65,0.5,0.5],[1.2,1,0.8],[1.9,0.25,-0.3],[2.4,0.25,0.15],[3,0,0]],
  steady: [[0,0,0],[0.5,0.7,0.4],[0.95,1,0.65],[1.65,0.95,0.6],[2.25,0.35,-0.15],[3,0,0]],
} as const satisfies Record<string,readonly EyeBeat[]>;
interface CharacterEyeProfile { track:keyof typeof CHARACTER_EYE_TRACKS; lift:number; height:number; stagger:number }
const CHARACTER_EYE_PROFILES: Record<ExpressionId,CharacterEyeProfile> = {
  calm: {track:'drift',lift:0.45,height:0.03,stagger:0.03},
  curious: {track:'peek',lift:1.35,height:0.085,stagger:0.08},
  focus: {track:'steady',lift:0.3,height:-0.025,stagger:0.015},
  spark: {track:'bounce',lift:1.75,height:0.1,stagger:0.04},
  happy: {track:'bounce',lift:1.45,height:0.075,stagger:0.03},
  busy: {track:'bounce',lift:0.85,height:0.06,stagger:0.09},
  dizzy: {track:'drift',lift:0.8,height:0.055,stagger:0.18},
  relaxed: {track:'drift',lift:0.55,height:0.035,stagger:0.025},
  surprised: {track:'steady',lift:0.5,height:0.025,stagger:0},
  playful: {track:'peek',lift:1.1,height:0.07,stagger:0.13},
  wink: {track:'peek',lift:1.35,height:0.06,stagger:0.1},
  terminal: {track:'steady',lift:0.35,height:0.025,stagger:0.04},
  error: {track:'bounce',lift:0.55,height:0.04,stagger:0.06},
  glasses: {track:'steady',lift:0.55,height:0.035,stagger:0.1},
  squint: {track:'steady',lift:0.25,height:-0.02,stagger:0.02},
  dazed2: {track:'drift',lift:0.45,height:0.035,stagger:0.075},
  odd: {track:'peek',lift:1,height:0.06,stagger:0.16},
  mismatch: {track:'bounce',lift:0.8,height:0.055,stagger:0.14},
  glint: {track:'peek',lift:1.15,height:0.075,stagger:0.1},
  starry: {track:'bounce',lift:1.55,height:0.085,stagger:0.03},
};
function characterEyeBeat(profile: CharacterEyeProfile, progress:number, eye:number) {
  const p=Math.max(0,Math.min(1,progress));
  // Stagger only inside the response; both eyes arrive at the same neutral endpoint.
  const time=p*3-(eye?profile.stagger:0)*Math.sin(Math.PI*p);
  const track=CHARACTER_EYE_TRACKS[profile.track];
  for(let i=1;i<track.length;i++) if(time<=track[i][0]) {
    const a=track[i-1],b=track[i],t=smooth((time-a[0])/(b[0]-a[0]));
    return {lift:mix(a[1],b[1],t)*profile.lift,height:1+mix(a[2],b[2],t)*profile.height};
  }
  return {lift:0,height:1};
}
/** Open capsules can glance upward and spring vertically without a closed-eye morph. */
function characterEyePulse(id: ExpressionId, motion: MotionPose, eye: number) {
  const p = Math.max(0,Math.min(1,motion.reaction.progress));
  const envelope = p===1 ? 0 : Math.sin(Math.PI*p)**2;
  const amplitude = id==='relaxed' ? 0.016 : id==='focus' ? 0.014 : 0.023;
  const wave = Math.sin(3*Math.PI*p-eye*0.12);
  const size = 1+envelope*amplitude*(0.45+0.65*wave)+(1-eyeClosure(motion,eye))*0.006;
  return { size,...characterEyeBeat(CHARACTER_EYE_PROFILES[id],p,eye) };
}
function pulseCharacterEye(stroke: FacePose[number], motion: MotionPose, id: ExpressionId, eye: number) {
  const {size,lift,height} = characterEyePulse(id,motion,eye);
  const x=(Math.min(...stroke.points.map(p=>p[0]))+Math.max(...stroke.points.map(p=>p[0])))/2;
  const minY=Math.min(...stroke.points.map(p=>p[1])),maxY=Math.max(...stroke.points.map(p=>p[1]));
  const y=(minY+maxY)/2,length=maxY-minY,diameter=STROKE_WIDTH*stroke.weight;
  // Include the round ends when calculating height. Scaling only the short centerline
  // makes vertical motion imperceptible; scaling both layers' total height keeps pupils fitted.
  const nextLength=Math.max(length*0.15,(diameter+length)*height-diameter);
  const stretch=length>1e-8?nextLength/length:1;
  return { weight:stroke.weight*size, points:stroke.points.map(([px,py]):Point=>[x+(px-x)*size,y-lift+(py-y)*size*stretch]) };
}

/** Brows or mouth do the acting while the open eyes gently rebound. */
function characterDetails(id: ExpressionId, motion: MotionPose) {
  const face = { ...motion.face }, p = Math.max(0,Math.min(1,motion.reaction.progress));
  const pulse = Math.sin(Math.PI*p)**2, sway = Math.sin(2*Math.PI*p)*pulse;
  if (id === 'curious') { face.browBias += sway*1.6; face.browLift += pulse*0.9; }
  if (id === 'focus') { face.browLift -= pulse*0.65; face.browTilt += pulse*0.035; }
  if (id === 'busy') face.browBias += Math.sin(6*Math.PI*p)*pulse*1.7;
  if (id === 'dizzy') { face.browBias += sway*2.2; face.browTilt += sway*0.08; face.browLift += pulse*0.4; }
  if (id === 'error') { face.browLift -= pulse*1.2; face.browTilt += Math.sin(4*Math.PI*p)*pulse*0.03; }
  if (id === 'squint') { face.browLift -= pulse*0.5; face.browBias += pulse*1.25; }
  if (id === 'dazed2') { face.browLift += pulse*0.8; face.browBias += Math.sin(6*Math.PI*p)*pulse*0.35; }
  const [lift,bias,tilt] = characterBrowAccent(id,p);
  face.browLift += lift; face.browBias += bias; face.browTilt += tilt;
  if (id === 'happy' || id === 'starry') { face.mouthOpen += pulse*0.25; face.mouthWidth += pulse*0.12; face.mouthY -= pulse*0.55; }
  return face;
}

/** All styles share surface strokes. Shape and material remain independent. */
export function compileFace(style: FaceStyleId, id: ExpressionId, spacing = 1, eyeGlyphs?: EyeGlyphs): CompiledFace {
  const face = style === 'symbols' ? facePose(id, eyeGlyphs) : emptyFace();
  const pupils = emptyFace(), highlights = emptyFace();
  if (style === 'bars') {
    for (let eye = 0; eye < 2; eye++) {
      const [x,y] = EYE_CENTERS[eye], k = eye*4;
      let height = 12, weight = 3;
      if (id === 'focus' || id === 'busy') height = 7;
      if (id === 'relaxed' || id === 'squint') height = 8;
      if (id === 'curious') height = eye ? 14 : 0;
      if (id === 'surprised' || id === 'dizzy') { height = 0; weight = 3.4; }
      if (id === 'error' || id === 'dazed2') height = eye ? 2 : 0;
      face[k] = { points: line([x,y-height/2], [x,y+height/2]), weight };
      if (['happy','playful','starry'].includes(id)) face[k] = { points: curve([x-5.5,y+1],[x,y-5],[x+5.5,y+1]), weight: 1.65 };
      if (id === 'wink' && eye === 1) face[k] = { points: line([x,y-1],[x,y+1]), weight: 2.5 };
      face[k].weight *= 1.25;
    }
    if (id === 'wink') face[8] = { points: curve([52,69],[54.5,70],[57,67.8]), weight: 0.9 };
  }
  if (style === 'character') {
    for (let eye = 0; eye < 2; eye++) {
      const [anchor,y] = EYE_CENTERS[eye], x = 51+(anchor-51)*0.853333, k = eye*4;
      // Round stroke caps form two semicircles joined by a very short straight middle.
      // Every expression uses the same open white and pupil; their pulse stays subtle.
      face[k] = { points: line([x,y-1],[x,y+1]), weight: 9.7 };
      pupils[k] = { points: line([x,y-0.6],[x,y+0.6]), weight: 6 };
      let leftY = 37.2, rightY = 37.2, brow = 0;
      if (characterHasBrows(id)) brow = 1.55;
      if (id === 'focus' || id === 'busy' || id === 'error') { leftY = eye ? 38.5 : 36; rightY = eye ? 36 : 38.5; brow = 1.8; }
      if (id === 'curious') leftY = rightY = eye ? 33.7 : 37.2;
      if (id === 'dizzy') { leftY = eye ? 38 : 34; rightY = eye ? 34 : 38; brow = 1.6; }
      if (id === 'dazed2') { leftY = eye ? 35 : 39; rightY = eye ? 39 : 35; }
      if (id === 'squint') leftY = rightY = 37.8;
      if (id === 'relaxed') leftY = rightY = 38;
      const arch = id==='relaxed' ? 1.2 : 0.15;
      face[9+eye] = { points: curve([x-7.2,leftY],[x,(leftY+rightY)/2-arch],[x+7.2,rightY]), weight: brow };
    }
    const bean = curve([45.8,68.5],[51,70.15],[56.2,67.25]);
    face[8] = { points: bean, weight: 2.5 };
    if (['happy','playful','starry'].includes(id)) face[8].weight = 2.6;
    if (id === 'wink') face[8] = { points: curve([48.3,69.756],[51,70.5],[53.7,68.244]), weight: 1.45 };
    if (id === 'starry') highlights[8] = { points: line([50,68.2],[51.5,68.2]), weight: 0.72 };
    if (id === 'spark' || id === 'surprised') face[8] = { points: line([51,69],[51,69.1]), weight: 1.8 };
    if (characterHasBrows(id)) { face[8].weight = 0; highlights[8].weight = 0; }
  }
  let spacingShift=15*(spacing-1);
  if(style==='character') {
    const width=(k:number)=>Math.max(...face[k].points.map(p=>p[0]))-Math.min(...face[k].points.map(p=>p[0]))+STROKE_WIDTH*face[k].weight;
    // Keep a small gap even at the tightest spacing, so the two whites never merge.
    spacingShift=Math.max(8*(spacing-1),(Math.max(width(0),width(4))*1.04+0.65-25.6)/2);
  }
  for (const layer of [face,pupils,highlights]) for (let k = 0; k < 11; k++) {
    if (k === 8) continue;
    const eye = k < 8 ? Math.floor(k/4) : k-9;
    const offset = (eye ? 1 : -1)*spacingShift;
    layer[k].points = layer[k].points.map(([x,y]) => [x+offset,y]);
  }
  return { face,pupils,highlights };
}

/* Long eyes stay upright; character eyes keep their own fixed proportions. */
export function styledMotion(style: FaceStyleId, pose: MotionPose, id:ExpressionId='calm'): MotionPose {
  if (style === 'symbols') return pose;
  if (style === 'character' && id === 'wink') {
    const old=sampleReaction(id,pose.reaction.progress*3).pose,wry=characterWryAccent(pose.reaction.progress);
    // Replace only the inherited wink response; keep scene and pointer motion intact.
    pose={...pose,roll:pose.roll-old.roll+wry.roll,yaw:pose.yaw-old.yaw+wry.yaw,pitch:pose.pitch-old.pitch+wry.pitch,y:pose.y-old.y};
  }
  return { ...pose, sx:style==='character'?Math.max(0.985,Math.min(1.015,1+(pose.sx-1)*0.25)):pose.sx, sy:style==='character'?Math.max(0.985,Math.min(1.015,1+(pose.sy-1)*0.25)):pose.sy, symbolTransitions: undefined, eyeGlyphs: ['capsule','capsule'], blink: style === 'character' ? 1 : pose.blink,
    eyes: pose.eyes.map(e => style === 'character' ? { x:0,y:0,sx:1,sy:1,rotate:0,blink:1 } : { ...e,rotate:0 }) as unknown as MotionPose['eyes'] };
}
export const eyeClosure = (pose: MotionPose, eye: number) => Math.max(0, Math.min(1, pose.blink*pose.eyes[eye].blink));
const inspiration = [[0,1],[0.38,0],[0.82,1.2],[1.18,1],[1.55,0.08],[1.95,0.75],[2.55,1],[3,1]] as const;
function sparkLength(seconds: number): number {
  for (let i=1;i<inspiration.length;i++) if (seconds <= inspiration[i][0]) {
    const a = inspiration[i-1], b = inspiration[i];
    return mix(a[1], b[1], smooth((seconds-a[0])/(b[0]-a[0])));
  }
  return 1;
}
export function animateStyledFace(base: FacePose, style: FaceStyleId, id: ExpressionId, motion: MotionPose, detail: 'full'|'eyes'): FacePose {
  if (style === 'symbols') return animateFaceDetails(base,id,motion,detail);
  const facial = style === 'character' ? characterDetails(id,motion) : motion.face;
  const brows = style === 'character' && characterHasBrows(id);
  return base.map((s,i) => {
    if (i < 8) {
      if (s.weight === 0) return s;
      const eye = Math.floor(i/4), [,y] = EYE_CENTERS[eye];
      if (style === 'bars' && id === 'spark') {
        // A staged 3-second round → long → round → long response, with a slight stagger.
        const seconds = motion.reaction.progress*3, factor = sparkLength(Math.max(0, seconds-(eye ? 0.08*Math.sin(Math.PI*seconds/3) : 0)));
        return { ...s, points: s.points.map(([x,py]) => [x,y+(py-y)*factor]) };
      }
      if (style === 'character' && i%4 === 0) return pulseCharacterEye(s,motion,id,eye);
      return s;
    }
    // Enforce the acting channel again after interpolation, including interrupted switches.
    if (detail === 'eyes' || (style === 'character' && (i === 8 ? brows : !brows))) return { ...s, weight: 0 };
    if (i === 8) {
      if (style === 'character' && id === 'wink') {
        const wry=characterWryAccent(motion.reaction.progress),lift=characterEyeBeat(CHARACTER_EYE_PROFILES.wink,motion.reaction.progress,0).lift;
        // Vary the slope rather than reflecting x through zero, so the short arc never collapses.
        return {...s,points:s.points.map(([x,y]):Point=>[x+wry.mouthX,y+(1-wry.corner)*0.28*(x-51)-lift*0.22])};
      }
      let weight = s.weight;
      if (style === 'character' && id === 'surprised') weight *= Math.max(0,Math.min(1,facial.mouthReveal));
      if (style === 'character' && id === 'spark') weight *= Math.max(0.8,Math.min(1.3,Math.sqrt(facial.mouthOpen)));
      return { weight, points: s.points.map(([x,y]) => [51+(x-51)*facial.mouthWidth+facial.mouthX,69+(y-69)*facial.mouthOpen+facial.mouthY+facial.mouthBend*0.25*(1-((x-51)/4)**2)]) };
    }
    const eye = i-9, center = (s.points[0][0]+s.points[127][0])/2;
    const lift = facial.browLift-(eye ? -1 : 1)*facial.browBias;
    return { ...s, points: s.points.map(([x,y]) => [x,y-lift+(eye ? -1 : 1)*facial.browTilt*(x-center)-Math.max(0,lift)*0.22*Math.max(0,1-((x-center)/7.2)**2)]) };
  });
}
export function animatePupils(base: FacePose, motion: MotionPose, id: ExpressionId='calm'): FacePose {
  return base.map((s,k) => k<8&&s.weight>0 ? pulseCharacterEye(s,motion,id,Math.floor(k/4)) : s);
}
export function transformedStrokes(pose: FacePose, motion: MotionPose, style: FaceStyleId='bars', id: ExpressionId='calm'): FacePose {
  const adapted = styledMotion(style,motion,id);
  return pose.map((s,k) => ({ ...s,points: k < 8 ? s.points.map(p => eyePoint(p,Math.floor(k/4),adapted,style === 'symbols' ? (motion.eyeGlyphs??expressionById(id).eyes)[Math.floor(k/4)] : 'capsule')) : s.points }));
}
export const faceStrokeWidth = (weight: number) => STROKE_WIDTH*weight;
