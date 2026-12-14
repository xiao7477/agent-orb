import { serializeBadge, DOBU_BADGES, type DobuBadge } from './badges';
import { SHAPES, type ShapeId } from './shapes';
import { NEUTRAL_DETAIL, NEUTRAL_EYE, REACTION_DURATION, sampleReaction } from './reactions';
/** Shared, font-independent geometry. SVG units: 100 × 100. */
export type Point = readonly [number, number];
export type Stroke = readonly Point[];
export type Glyph = 'dash' | 'plus' | 'equal' | 'star' | 'caret' | 'hash' | 'at' | 'wave' | 'circle' | 'bullseye' | 'circledBar' | 'capsule' | 'smallCapsule' | 'right' | 'left' | 'cross' | 'circledCross' | 'closedUnion' | 'product' | 'dot' | 'smallDot' | 'heavyCross' | 'diamondStar' | 'fiveStar';
export type ExpressionId = 'calm' | 'curious' | 'focus' | 'spark' | 'happy' | 'busy' | 'dizzy' | 'relaxed' | 'surprised' | 'playful' | 'wink' | 'terminal' | 'error' | 'glasses' | 'squint' | 'dazed2' | 'odd' | 'mismatch' | 'glint' | 'starry';
export type ActionId = 'idle' | 'think' | 'hello' | 'spin';
export type RenderMode = 'three' | 'silicone' | 'flat3d' | 'fur' | 'solid' | 'outline';
export const BODY_PATH = SHAPES.D.path;
export const BODY_COLOR = '#00b5ff';
export const INK = '#000000';
export const FACE_SCALE = 1.5;
export const EYE_CENTERS: readonly Point[] = [[36, 53.75], [66, 53.75]];
// Eye strokes are 20% lighter at every size; mouth / brow widths stay independent.
export const STROKE_WIDTH = 2.32;
export const COMPACT_STROKE_WIDTH = 3.12;
export const DETAIL_MIN_SIZE = 64;
export type FaceDetailMode = 'auto' | 'eyes' | 'full';
export const showFaceDetails = (size: number, mode: FaceDetailMode = 'auto') => mode === 'full' || (mode === 'auto' && size >= DETAIL_MIN_SIZE);

const arc = (radius: number, start = 0, end = Math.PI * 2, n = 32): Point[] =>
  Array.from({ length: n + 1 }, (_, i) => [Math.cos(start + (end - start) * i / n) * radius, Math.sin(start + (end - start) * i / n) * radius]);
/** Smooth @ spiral, densely sampled from curves for SVG and surface geometry. */
function atStroke(): Point[] {
  const points: Point[] = [[2.6, 0.5]];
  const curve = (b: Point, c: Point, d: Point) => {
    const a = points[points.length - 1];
    for (let i = 1; i <= 48; i++) {
      const t = i / 48, u = 1 - t;
      points.push([u ** 3 * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t ** 3 * d[0], u ** 3 * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t ** 3 * d[1]]);
    }
  };
  curve([2.6, -1.1], [1.6, -2.5], [-0.1, -2.5]);
  curve([-1.8, -2.5], [-2.9, -1.2], [-2.9, 0.5]);
  curve([-2.9, 2.4], [-1.8, 3.2], [-0.4, 3.2]);
  curve([1.3, 3.2], [2.5, 1.8], [2.6, 0.5]);
  curve([2.4, 3.8], [4.3, 3.8], [4.3, 1.1]);
  curve([4.3, -3.2], [3.3, -5.6], [-0.2, -5.6]);
  curve([-3.4, -5.6], [-5.5, -3.2], [-5.5, 0]);
  curve([-5.5, 3.8], [-3.1, 6], [0.2, 6]);
  curve([2.2, 6], [3.6, 5.4], [4.4, 4.5]);
  return points;
}
const at = atStroke();
// The nested loops need a lighter stroke to retain their internal gaps.
export const glyphWeight = (glyph: Glyph, stroke = 0, expression?: ExpressionId) => {
  const base = glyph === 'heavyCross' ? 1.25 : glyph === 'smallDot' ? 1.85 : glyph === 'dot' ? 3.4 : glyph === 'diamondStar' || glyph === 'fiveStar' ? 0.8 : glyph === 'circledBar' ? 0.9 : glyph === 'bullseye' ? (stroke === 1 ? 1.8 : 0.72) : glyph === 'smallCapsule' ? 1.2 : glyph === 'capsule' ? 2.15 : glyph === 'at' ? 0.65 : glyph.startsWith('circled') ? 0.72 : 1;
  const heavier = expression === 'calm' || expression === 'curious' || expression === 'error' || expression === 'dizzy';
  return base * (heavier ? 1.25 : 1);
};
const eyeRing = arc(5, 0, Math.PI * 2, 128);
const pointedStar = (tips: number, inner: number): Point[] => Array.from({ length: tips * 2 + 1 }, (_, i) => {
  const angle = -Math.PI / 2 + i * Math.PI / tips, radius = i % 2 ? inner : 5.3;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius];
});
// Inset the X, including its round caps, so it stays separate from the rim.
const ringDiagonal = 2;
export const GLYPHS: Record<Glyph, readonly Stroke[]> = {
  dash: [Array.from({ length: 49 }, (_, i): Point => [-5.1 + i / 48 * 10.2, 0])],
  plus: [[[-5.1, 0], [5.1, 0]], [[0, -5.1], [0, 5.1]]],
  equal: [[[-5.1, -2.7], [5.1, -2.7]], [[-5.1, 2.7], [5.1, 2.7]]],
  star: [[[-5.1, 0], [5.1, 0]], [[-2.6, -4.5], [2.6, 4.5]], [[2.6, -4.5], [-2.6, 4.5]]],
  caret: [[[-5.1, 3.4], [0, -3.9], [5.1, 3.4]]],
  hash: [[[-2.6, -5.8], [-3.6, 5.8]], [[3.6, -5.8], [2.6, 5.8]], [[-5.8, -2.3], [5.8, -2.3]], [[-5.8, 2.3], [5.8, 2.3]]],
  at: [at],
  wave: [Array.from({ length: 49 }, (_, i): Point => [-5.5 + i / 48 * 11, Math.sin(i / 48 * Math.PI * 2) * -2.4])],
  circle: [arc(5)],
  dot: [[[0, 0], [0, 0]]],
  smallDot: [[[0, 0], [0, 0]]],
  diamondStar: [pointedStar(4, 1.65)],
  fiveStar: [pointedStar(5, 2.5)],
  bullseye: [eyeRing, [[0, 0], [0, 0]]],
  circledBar: [eyeRing, [[-5.65, 0], [5.65, 0]]],
  // Upright rounded capsules; head motion supplies the perspective.
  capsule: [Array.from({ length: 49 }, (_, i): Point => [0, -2.7 + i / 48 * 5.4])],
  smallCapsule: [Array.from({ length: 49 }, (_, i): Point => [0, -1.7 + i / 48 * 3.4])],
  right: [[[-3.7, -4.7], [3.7, 0], [-3.7, 4.7]]],
  left: [[[3.7, -4.7], [-3.7, 0], [3.7, 4.7]]],
  cross: [[[-3.8, -3.8], [3.8, 3.8]], [[-3.8, 3.8], [3.8, -3.8]]],
  heavyCross: [[[-3.8, -3.8], [3.8, 3.8]], [[-3.8, 3.8], [3.8, -3.8]]],
  circledCross: [eyeRing, [[-ringDiagonal, -ringDiagonal], [ringDiagonal, ringDiagonal]], [[-ringDiagonal, ringDiagonal], [ringDiagonal, -ringDiagonal]]],
  closedUnion: [[[-5.7, -2.5], [5.7, -2.5]], Array.from({ length: 65 }, (_, i): Point => {
    const angle = Math.PI - i / 64 * Math.PI;
    return [Math.cos(angle) * 4.6, -2.5 + Math.sin(angle) * 6];
  })],
  product: [[[-5.2, -4.4], [5.2, -4.4]], [[-3.6, -4.4], [-3.6, 5.2]], [[3.6, -4.4], [3.6, 5.2]]],
};

export interface Expression { id: ExpressionId; label: string; symbol: string; eyes: readonly [Glyph, Glyph]; small: boolean }
export const EXPRESSIONS: readonly Expression[] = [
  { id: 'calm', label: '平静', symbol: '− −', eyes: ['dash', 'dash'], small: true },
  { id: 'curious', label: '好奇', symbol: '+ +', eyes: ['plus', 'plus'], small: true },
  { id: 'focus', label: '专注', symbol: '= =', eyes: ['equal', 'equal'], small: true },
  { id: 'spark', label: '灵感', symbol: '∗ ∗', eyes: ['star', 'star'], small: true },
  { id: 'happy', label: '开心', symbol: '^ ^', eyes: ['caret', 'caret'], small: true },
  { id: 'busy', label: '忙碌', symbol: '# #', eyes: ['hash', 'hash'], small: false },
  { id: 'dizzy', label: '迷糊', symbol: '⦵ ⦵', eyes: ['circledBar', 'circledBar'], small: true },
  { id: 'relaxed', label: '放松', symbol: '❚ ❚', eyes: ['capsule', 'capsule'], small: true },
  { id: 'surprised', label: '呆滞', symbol: 'o o', eyes: ['circle', 'circle'], small: true },
  { id: 'playful', label: '俏皮', symbol: '> <', eyes: ['right', 'left'], small: true },
  { id: 'wink', label: '歪嘴', symbol: '∗ −', eyes: ['star', 'dash'], small: true },
  { id: 'odd', label: '调皮', symbol: '🞬 ●', eyes: ['heavyCross', 'dot'], small: true },
  { id: 'mismatch', label: '错拍', symbol: '🞥 🞫', eyes: ['plus', 'cross'], small: true },
  { id: 'glint', label: '闪光', symbol: '🟆 −', eyes: ['diamondStar', 'dash'], small: true },
  { id: 'starry', label: '星星眼', symbol: '⭐︎ ⭐︎', eyes: ['fiveStar', 'fiveStar'], small: true },
  { id: 'terminal', label: '待命', symbol: '> −', eyes: ['right', 'dash'], small: true },
  { id: 'error', label: '出错', symbol: '× ×', eyes: ['cross', 'cross'], small: true },
  { id: 'glasses', label: '戴眼镜', symbol: '⊗ ⊗', eyes: ['circledCross', 'circledCross'], small: true },
  { id: 'squint', label: '无语', symbol: '⩌_⩌', eyes: ['closedUnion', 'closedUnion'], small: true },
  { id: 'dazed2', label: '哭', symbol: '∏^∏', eyes: ['product', 'product'], small: true },
];
export const expressionById = (id: ExpressionId): Expression => EXPRESSIONS.find(e => e.id === id) ?? EXPRESSIONS[0];
export const strokePath = (stroke: Stroke) => stroke.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(3)} ${y.toFixed(3)}`).join('');
export const PALETTE = [
  { color: BODY_COLOR, label: '晴空蓝' }, { color: '#8b3dff', label: '电光紫' },
  { color: '#ff7700', label: '活力橙' }, { color: '#00d46a', label: '跃动绿' },
  { color: '#315cff', label: '宝石蓝' }, { color: '#00b5a6', label: '湖水青' },
  { color: '#d7a000', label: '金黄' }, { color: '#ff4d57', label: '珊瑚红' },
  { color: '#f03aa6', label: '玫瑰粉' }, { color: '#a875ff', label: '薰衣草紫' },
  { color: '#a86a43', label: '焦糖棕' },
  { color: '#000000', label: '纯黑' },
];
const LEGACY_COLORS: Record<string, string> = { '#54c3ee': BODY_COLOR, '#a5a0f4': '#8b3dff', '#f4b775': '#ff7700', '#80c7a6': '#00d46a', '#303c48': '#000000' };
export const migrateColor = (color: string): string => LEGACY_COLORS[color] ?? color;
export const eyeColor = (color: string) => ['#ffffff', '#fff', 'white'].includes(color.toLowerCase()) ? INK : '#ffffff';
export const smallExpression = (id: ExpressionId, size: number) => size < 24 && !expressionById(id).small ? 'focus' : id;

export type DetailSlot = 'mouth' | 'brow-left' | 'brow-right';
export interface FaceDetail { slot: DetailSlot; points: Stroke; width: number; kind?: 'dot'; transient?: boolean }
export const DETAIL_SLOTS: readonly DetailSlot[] = ['mouth', 'brow-left', 'brow-right'];
export const DETAIL_CENTERS: readonly Point[] = [[51, 69], [36, 38], [66, 38]];
const quadratic = (a: Point, b: Point, c: Point): Stroke => Array.from({ length: 49 }, (_, i): Point => {
  const t = i / 48, u = 1 - t;
  return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]];
});
const mouth = (points: Stroke): FaceDetail => ({ slot: 'mouth', points, width: 2.2 });
const brow = (slot: 'brow-left' | 'brow-right', points: Stroke): FaceDetail => ({ slot, points, width: 1.9 });
export const FACE_DETAILS: Record<ExpressionId, readonly FaceDetail[]> = {
  calm: [],
  curious: [brow('brow-right', quadratic([60, 37], [66, 34], [72, 37]))],
  focus: [brow('brow-left', [[30, 39], [40, 41]]), brow('brow-right', [[62, 41], [72, 39]])],
  spark: [{ ...mouth([[51, 69], [51, 69]]), width: 3.6, kind: 'dot' }],
  happy: [],
  busy: [mouth([[48, 69], [54, 69]]), brow('brow-left', [[30, 39], [40, 42]]), brow('brow-right', [[62, 42], [72, 39]])],
  dizzy: [mouth([[48, 69], [54, 69]])],
  relaxed: [],
  surprised: [{ ...mouth([[51, 69], [51, 69]]), width: 2.6, kind: 'dot', transient: true }],
  playful: [mouth(quadratic([46, 68], [52, 73], [58, 66]))],
  wink: [mouth(quadratic([51, 70], [55, 70.5], [57, 67.5]))],
  odd: [mouth(quadratic([48, 69], [53, 71], [57, 67]))],
  mismatch: [mouth([[48, 69], [54, 69]])],
  glint: [{ ...mouth([[51, 69], [51, 69]]), width: 2.8, kind: 'dot' }],
  starry: [],
  terminal: [],
  error: [mouth([[48, 69], [54, 69]])],
  glasses: [mouth([[48, 69], [54, 69]]), brow('brow-left', quadratic([30.5, 40], [36, 40], [41.5, 40])), brow('brow-right', quadratic([60.5, 40], [66, 40], [71.5, 40]))],
  squint: [mouth([[47.5, 69], [54.5, 69]])],
  dazed2: [mouth([[47.8, 70.5], [51, 67.3], [54.2, 70.5]])],
};
// Transient details are authored once, but omitted from the neutral face / exports.
export const faceDetails = (id: ExpressionId, includeTransient = false) => includeTransient ? FACE_DETAILS[id] : FACE_DETAILS[id].filter(part => !part.transient);

/** Apply the same local facial motion in SVG and on the real 3D surface. */
export function detailPoint(point: Point, slot: DetailSlot, id: ExpressionId, pose?: MotionPose): Point {
  if (!pose) return point;
  const motion = pose.face;
  if (slot === 'mouth') {
    const strength = id === 'relaxed' ? 0.6 : id === 'dizzy' ? 0.75 : id === 'surprised' ? 1.2 : 1;
    const openness = (motion.mouthOpen - 1) * strength;
    const x = point[0] - 51;
    const bend = id === 'spark' || id === 'dizzy' ? 0 : motion.mouthBend * (1 - Math.min(1, (x / 7) ** 2));
    return [51 + x * (1 + openness * 0.28) * motion.mouthWidth + motion.mouthX, 69 + (point[1] - 69) * (1 + openness) + motion.mouthY * strength + bend];
  }
  const left = slot === 'brow-left', center = DETAIL_CENTERS[left ? 1 : 2];
  const strength = id === 'focus' ? 0.7 : id === 'surprised' ? 1.2 : 1;
  const tilt = motion.browTilt * strength * (left ? -1 : 1), c = Math.cos(tilt), s = Math.sin(tilt);
  const x = point[0] - center[0];
  const lift = motion.browLift * strength + (motion.browBias ?? 0) * (left ? 1 : -1);
  // A lifted glasses brow gently arches; smooth onset keeps resting brows flat.
  const raised = Math.max(0, lift - 0.35);
  const bend = id === 'glasses' ? 1.5 * raised ** 2 / (raised ** 2 + 1.6) : 0;
  const y = point[1] - center[1] - bend * Math.max(0, 1 - (x / 5.5) ** 2);
  return [center[0] + x * c - y * s, center[1] + x * s + y * c - lift];
}
export const detailWidthScale = (slot: DetailSlot, id: ExpressionId, pose?: MotionPose) => {
  if (slot === 'mouth' && id === 'surprised') return Math.min(1, Math.max(0, pose?.face.mouthReveal ?? 0));
  return pose && slot === 'mouth' && id === 'spark' ? 1 + (pose.face.mouthOpen - 1) * 0.7 : 1;
};
export const posedDetail = (part: FaceDetail, id: ExpressionId, pose?: MotionPose): FaceDetail => ({
  ...part, points: part.points.map(point => detailPoint(point, part.slot, id, pose)), width: part.width * detailWidthScale(part.slot, id, pose),
});

/** Sample the exact SVG contour; no second silhouette is authored for 3D. */
export function bodyContour(shape: ShapeId = 'D'): Point[] {
  return SHAPES[shape].points.map(([x, y]) => [(x - 50) * 0.035, (50 - y) * 0.035]);
}
const contours = new Map<ShapeId, Point[]>();
export function radiusAt(angle: number, shape: ShapeId = 'D'): number {
  let contour = contours.get(shape);
  if (!contour) { contour = bodyContour(shape); contours.set(shape, contour); }
  const dx = Math.cos(angle), dy = Math.sin(angle);
  let radius = Infinity;
  for (let i = 0; i < contour.length; i++) {
    const a = contour[i], b = contour[(i + 1) % contour.length];
    const ex = b[0] - a[0], ey = b[1] - a[1], determinant = dx * ey - dy * ex;
    if (Math.abs(determinant) < 1e-8) continue;
    const distance = (a[0] * ey - a[1] * ex) / determinant;
    const t = (a[0] * dy - a[1] * dx) / determinant;
    if (distance > 0 && t >= 0 && t <= 1) radius = Math.min(radius, distance);
  }
  return Number.isFinite(radius) ? radius : 1.4;
}
export function frontZ(x: number, y: number, depth: number, shape: ShapeId = 'D'): number {
  const ratio = Math.hypot(x, y) / radiusAt(Math.atan2(y, x), shape);
  return depth * Math.sqrt(Math.max(0, 1 - ratio * ratio));
}

export interface EyeMotion { x: number; y: number; sx: number; sy: number; rotate: number; blink: number }
export interface DetailMotion { mouthOpen: number; mouthWidth: number; mouthX: number; mouthY: number; mouthBend: number; mouthReveal: number; browLift: number; browTilt: number; browBias: number }
export type EyeGlyphs = readonly [Glyph, Glyph];
export interface SymbolEyeTransition { from: Glyph; to: Glyph; progress: number }
export interface MotionPose { eyeGlyphs?: EyeGlyphs; symbolTransitions?: readonly [SymbolEyeTransition, SymbolEyeTransition]; x: number; y: number; yaw: number; pitch: number; roll: number; sx: number; sy: number; spin: number; blink: number; eyes: readonly [EyeMotion, EyeMotion]; face: DetailMotion; reaction: { progress: number; phase: string }; faceTransition?: { from: ExpressionId; to: ExpressionId; progress: number } }
export function eyePoint(point: Point, index: number, pose: MotionPose, glyph?: Glyph): Point {
  const eye = pose.eyes[index], center = EYE_CENTERS[index];
  // Glasses keep their rigid rim and inset X while the head and gaze move.
  const blink = glyph === 'circledCross' || glyph === 'heavyCross' || glyph === 'diamondStar' || glyph === 'fiveStar' ? 1 : Math.min(1, Math.max(0, eye.blink * pose.blink));
  const rawX = point[0] - center[0], rawY = point[1] - center[1];
  let x = rawX * eye.sx, y = rawY * eye.sy * blink;
  // Capsules only shorten vertically; their stroke width and round ends stay fixed.
  // Close the centerline into a soft lid, without flattening its round stroke.
  if (glyph === 'dash' || glyph === 'wave') {
    const closing = 1 - blink, blend = closing * closing * (3 - 2 * closing);
    const t = Math.min(1, Math.max(-1, rawX / (FACE_SCALE * (glyph === 'dash' ? 5.1 : 5.5))));
    const lidY = FACE_SCALE * (0.25 + 1.35 * (1 - t * t));
    x *= 1 - 0.06 * blend;
    y = rawY * eye.sy * (1 - blend) + lidY * blend;
  }
  const c = Math.cos(eye.rotate), s = Math.sin(eye.rotate);
  return [center[0] + eye.x + x * c - y * s, center[1] + eye.y + x * s + y * c];
}
export function posedEyeStroke(glyph: Glyph, stroke: Stroke, index: number, pose?: MotionPose): Stroke {
  return stroke.map(([x, y]): Point => {
    const point: Point = [EYE_CENTERS[index][0] + x * FACE_SCALE, EYE_CENTERS[index][1] + y * FACE_SCALE];
    return pose ? eyePoint(point, index, pose, glyph) : point;
  });
}
const easeOut = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 4;
/** All time-based motion uses this clock-free sampler (seconds). */
export function sampleMotion(time: number, action: ActionId, elapsed: number, reduced = false, expression: ExpressionId = 'calm', responseElapsed = REACTION_DURATION): MotionPose {
  const response = sampleReaction(expression, reduced ? REACTION_DURATION : responseElapsed);
  const pose: MotionPose = { x: 0, y: 0, yaw: 0, pitch: 0, roll: 0, sx: 1, sy: 1, spin: 0, blink: 1, eyes: [{ ...NEUTRAL_EYE }, { ...NEUTRAL_EYE }], face: { ...NEUTRAL_DETAIL }, reaction: { progress: response.progress, phase: response.phase } };
  if (reduced) return pose;
  pose.sy = 1 + Math.sin(time * 1.55) * 0.006;
  const blinkPhase = (time + 0.8) % 4.7;
  if (responseElapsed >= REACTION_DURATION && blinkPhase < 0.18) pose.blink = 1 - 0.9 * Math.sin(blinkPhase / 0.18 * Math.PI);
  pose.face.mouthOpen += Math.sin(time * 2.1) * 0.045 - (1 - pose.blink) * 0.08;
  pose.face.mouthY = Math.sin(time * 1.55) * 0.2;
  pose.face.browLift = Math.sin(time * 1.8) * 0.3 + (1 - pose.blink) * 0.65;
  pose.face.browTilt = expression === 'glasses' ? 0 : Math.sin(time * 1.9) * 0.025;
  if (action === 'think') {
    const thought = Math.sin(time * 2.4);
    pose.roll = thought * 0.075; pose.y = thought * 0.025;
    pose.face.mouthOpen += thought * 0.14; pose.face.mouthY += thought * 0.3;
    pose.face.browLift += 0.45 + thought * 0.65; pose.face.browTilt += thought * 0.065;
    if (expression === 'glasses') pose.face.browBias = thought * 2.1;
  }
  if (action === 'hello' && elapsed < 1.4) {
    const k = Math.sin(Math.min(1, elapsed / 1.4) * Math.PI);
    pose.roll = Math.sin(elapsed * 12) * 0.17 * k;
    pose.sy += Math.sin(elapsed * 9) * 0.055 * k; pose.sx = 2 - pose.sy;
    pose.y = Math.sin(elapsed / 1.4 * Math.PI) * 0.12;
    pose.face.mouthOpen += Math.sin(elapsed * 13) * 0.25 * k;
    pose.face.mouthY -= 0.35 * k;
    pose.face.browLift += (1.2 + Math.sin(elapsed * 12) * 0.35) * k;
    pose.face.browTilt += Math.sin(elapsed * 12) * 0.045 * k;
    if (expression === 'glasses') pose.face.browBias = Math.sin(elapsed * 7) * 2 * k;
  }
  if (action === 'spin') {
    const accent = Math.sin(Math.min(1, elapsed / 1.8) * Math.PI);
    pose.spin = Math.PI * 2 * easeOut(elapsed / 1.8);
    pose.face.mouthOpen += accent * 0.14; pose.face.browLift += accent * 0.8;
    if (expression === 'glasses') pose.face.browBias = Math.sin(elapsed * 4.5) * 1.8 * accent;
  }
  const clip = response.pose;
  pose.x += clip.x; pose.y += clip.y; pose.roll += clip.roll; pose.yaw += clip.yaw; pose.pitch += clip.pitch;
  pose.sx *= clip.sx; pose.sy *= clip.sy; pose.eyes = [clip.left, clip.right];
  pose.face.mouthOpen *= clip.face.mouthOpen; pose.face.mouthWidth *= clip.face.mouthWidth;
  pose.face.mouthX += clip.face.mouthX; pose.face.mouthY += clip.face.mouthY; pose.face.mouthBend += clip.face.mouthBend;
  pose.face.mouthReveal = clip.face.mouthReveal;
  pose.face.browLift += clip.face.browLift; pose.face.browTilt += clip.face.browTilt;
  pose.face.browBias = (pose.face.browBias ?? 0) + (clip.face.browBias ?? 0);
  return pose;
}

export function serializeSvg(id: ExpressionId, color: string, outline = false, size = 512, detail: FaceDetailMode = 'auto', eyeColorOverride?: string, shape: ShapeId = 'D', badge?: DobuBadge): string {
  const resolvedId = smallExpression(id, size), expression = expressionById(resolvedId), ink = outline ? color : eyeColor(color);
  const width = size < 24 ? COMPACT_STROKE_WIDTH : STROKE_WIDTH;
  const eyes = expression.eyes.map((glyph, index) => `<g transform="translate(${EYE_CENTERS[index].join(' ')}) scale(${FACE_SCALE})" stroke-width="${width * glyphWeight(glyph, 0, resolvedId)}">${GLYPHS[glyph].map((stroke, j) => `<path d="${strokePath(stroke)}"${j > 0 ? ` stroke-width="${width * glyphWeight(glyph, j, resolvedId)}"` : ''}/>`).join('')}</g>`).join('');
  const details = showFaceDetails(size, detail) ? faceDetails(resolvedId).map(part => part.kind === 'dot'
    ? `<circle data-part="${part.slot}" cx="${part.points[0][0]}" cy="${part.points[0][1]}" r="${part.width / 2}" fill="${ink}" stroke="none"/>`
    : `<path data-part="${part.slot}" d="${strokePath(part.points)}" stroke-width="${part.width}"/>`).join('') : '';
  const eyeInk = eyeColorOverride ?? ink;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="Dobu ${shape} ${expression.label}${badge ? `，${DOBU_BADGES[badge].label}` : ''}" data-shape="${shape}" data-eye-color="${eyeInk}"><path d="${SHAPES[shape].path}" fill="${outline ? 'none' : color}"${outline ? ` stroke="${color}" stroke-width="${size < 24 ? 4.5 : 3}"` : ''}/><g fill="none" stroke="${ink}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"><g stroke="${eyeInk}">${eyes}</g>${details}</g>${serializeBadge(badge, size)}</svg>`;
}
