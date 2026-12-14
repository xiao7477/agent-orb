import { sampleMotion, type ActionId, type ExpressionId, type EyeMotion, type EyeGlyphs, type Glyph, type MotionPose } from './character';
import { compilePoseTrack, NEUTRAL_DETAIL, NEUTRAL_EYE, REACTION_DURATION, samplePoseTrack, type Keyframe } from './reactions';

export type ActivityId = 'idle' | 'listening' | 'thinking' | 'working' | 'success' | 'error' | 'loading' | 'work';
interface ActivityClip { id: string; label: string; duration: number; frames: readonly Keyframe[] }
export interface ActivityStatus { id: ActivityId; clip: string; label: string; index: number; cycle: number; duration: number; progress: number; elapsed: number; phase: string }
export interface MotionFrame extends MotionPose { expression: ExpressionId; activity?: ActivityStatus }
export interface ActivityOptions { activity?: ActivityId | false; cycleExpressions?: boolean; size?: number; randomSeed?: number }
const finish = (at: number): Keyframe => ({ at, x: 0, y: 0, yaw: 0, pitch: 0, roll: 0, sx: 1, sy: 1, eyes: NEUTRAL_EYE, face: NEUTRAL_DETAIL, phase: '回到稳态' });

/** Pools describe facial expressions, independently of the semantic task label. */
export const ACTIVITY_EXPRESSIONS: Record<ActivityId, readonly ExpressionId[]> = {
  working: ['curious', 'focus', 'busy', 'wink', 'playful'],
  thinking: ['spark', 'dizzy', 'curious', 'surprised', 'happy'],
  idle: ['calm', 'surprised', 'squint'],
  error: ['error', 'glasses', 'dazed2'],
  success: ['relaxed', 'playful'],
  listening: ['focus', 'curious'],
  loading: ['calm'],
  work: ['relaxed'],
};
const faceIntervals: Record<ActivityId, number> = { working: 1.6, thinking: 2.2, idle: 4, error: 1.5, success: 3, listening: 3.2, loading: 0.7, work: 4 };
const activitySalt = (id: ActivityId) => Object.keys(ACTIVITY_EXPRESSIONS).indexOf(id) + 1;
const smooth = (value: number) => { const k = Math.max(0, Math.min(1, value)); return k * k * (3 - 2 * k); };

/** Seeded shuffle bags visit every allowed face; bag boundaries avoid repeats. */
function shuffledBag(activity: ActivityId, bag: number, seed: number): ExpressionId[] {
  const pool = [...ACTIVITY_EXPRESSIONS[activity]];
  let random = (Math.imul(bag + 1, 0x9e3779b1) ^ Math.imul(activitySalt(activity), 0x85ebca6b) ^ seed) >>> 0;
  for (let i = pool.length - 1; i > 0; i--) {
    random ^= random << 13; random ^= random >>> 17; random ^= random << 5;
    const other = (random >>> 0) % (i + 1);
    [pool[i], pool[other]] = [pool[other], pool[i]];
  }
  return pool;
}
export function activityExpressionAt(activity: ActivityId, slot: number, seed = 0): ExpressionId {
  const pool = ACTIVITY_EXPRESSIONS[activity], position = Math.max(0, Math.floor(slot));
  if (pool.length === 1) return pool[0];
  // With two choices, a randomly selected starting face then alternation is the
  // only sequence that can avoid consecutive duplicates.
  if (pool.length === 2) return pool[(position + (shuffledBag(activity, 0, seed)[0] === pool[0] ? 0 : 1)) % 2];
  const bag = Math.floor(position / pool.length), order = shuffledBag(activity, bag, seed);
  if (bag > 0 && order[0] === shuffledBag(activity, bag - 1, seed).at(-1)) [order[0], order[1]] = [order[1], order[0]];
  return order[position % pool.length];
}

const orbit = (id: string, label: string): ActivityClip => ({ id, label, duration: 4, frames: [
  { at: 0, phase: '开始环绕' },
  { at: 1, face: { browLift: 0.9, mouthWidth: 0.9 }, phase: '环绕看向上方' },
  { at: 2, face: { browBias: -1.1, mouthWidth: 1.1 }, phase: '环绕看向右侧' },
  { at: 3, face: { browBias: 1.1, mouthWidth: 0.9 }, phase: '环绕看向下方' },
  finish(4),
] });
/** Neutral endpoints and eased holds make every take join without a head jump. */
export const ACTIVITY_CLIPS: Record<ActivityId, readonly ActivityClip[]> = {
  work: [{ id: 'square', label: '方形巡游', duration: 4, frames: [{ at: 0, phase: '沿方形移动' }, finish(4)] }],
  loading: [orbit('symbols', '符号交替')],
  working: [orbit('orbit', '顺向环绕'), orbit('reverse', '反向环绕'), orbit('around', '连续环绕')],
  thinking: [
    { id: 'sort', label: '左右梳理', duration: 6, frames: [
      { at: 0, phase: '梳理线索' },
      { at: 0.65, yaw: -0.62, roll: -0.11, x: -0.06, eyes: { x: -1.2 }, face: { browLift: 1.1, browBias: 1.4 }, phase: '看看左边' }, { at: 1.25 },
      { at: 2.1, yaw: 0.62, roll: 0.11, x: 0.06, eyes: { x: 1.2 }, face: { browBias: -1.4 }, phase: '核对右边' }, { at: 2.8 },
      { at: 3.55, yaw: -0.38, roll: -0.065, x: -0.035, eyes: { x: -0.7 }, face: { browBias: 0.8 }, phase: '回想一下' },
      { at: 4.4, yaw: 0.38, roll: 0.065, x: 0.035, eyes: { x: 0.7 }, face: { browBias: -0.8 }, phase: '换个角度' }, finish(6),
    ] },
    { id: 'ponder', label: '换边思索', duration: 6, frames: [
      { at: 0, phase: '换个思路' },
      { at: 0.9, yaw: 0.58, roll: 0.09, x: 0.05, eyes: { x: 1.1, sx: 1.06, sy: 1.06 }, face: { browLift: 1.4, mouthOpen: 1.15 }, phase: '想想右边' }, { at: 1.6 },
      { at: 2.6, yaw: -0.58, roll: -0.09, x: -0.05, eyes: { x: -1.1 }, face: { browBias: 1.2 }, phase: '再看左边' }, { at: 3.35 },
      { at: 4.2, yaw: 0.3, roll: 0.05, x: 0.025, eyes: { x: 0.5, sx: 1, sy: 1 }, face: { browBias: -0.7 }, phase: '有个小念头' }, finish(6),
    ] },
    { id: 'reconsider', label: '来回推敲', duration: 6, frames: [
      { at: 0, phase: '再推一遍' },
      { at: 0.75, yaw: -0.55, roll: -0.08, eyes: { x: -1 }, face: { browBias: 1.6 }, phase: '左边对一遍' },
      { at: 1.8, yaw: 0.55, roll: 0.08, eyes: { x: 1 }, face: { browBias: -1.6 }, phase: '右边对一遍' },
      { at: 2.85, yaw: -0.5, roll: -0.075, eyes: { x: -0.9 }, face: { browBias: 1.3 }, phase: '回头想想' },
      { at: 3.9, yaw: 0.5, roll: 0.075, eyes: { x: 0.9 }, face: { browBias: -1.3 }, phase: '再换一边' }, finish(6),
    ] },
  ],
  idle: [
    { id: 'float', label: '安静浮动', duration: 12, frames: [
      { at: 0, phase: '安静等你' }, { at: 3, y: 0.035, sy: 1.012, face: { browLift: 0.35 }, phase: '轻轻浮起来' },
      { at: 6, y: -0.03, sy: 0.99, face: { browLift: 0, mouthOpen: 0.95 }, phase: '慢慢落下来' },
      { at: 9, y: 0.025, sy: 1.008, face: { mouthOpen: 1.05 }, phase: '留意一下' }, finish(12),
    ] },
    { id: 'breathe', label: '轻轻呼吸', duration: 12, frames: [
      { at: 0, phase: '放松等候' }, { at: 3, y: 0.045, sy: 1.018, sx: 0.995, face: { browLift: 0.5 }, phase: '轻轻吸气' },
      { at: 6, y: -0.025, sy: 0.985, sx: 1.005, face: { browLift: 0 }, phase: '慢慢呼气' },
      { at: 9, y: 0.035, sy: 1.012, sx: 0.995, phase: '继续等你' }, finish(12),
    ] },
    { id: 'hover', label: '悠悠等候', duration: 12, frames: [
      { at: 0, phase: '留意周围' }, { at: 2.8, y: 0.03, face: { browLift: 0.6 }, phase: '轻轻浮动' },
      { at: 5.6, y: -0.035, face: { browLift: 0.2 }, phase: '慢慢下落' },
      { at: 8.4, y: 0.025, face: { browLift: 0.4 }, phase: '等你叫我' }, finish(12),
    ] },
  ],
  error: [
    { id: 'bounce', label: '出错弹动', duration: 4.5, frames: [
      { at: 0, phase: '发现问题' }, { at: 0.35, y: -0.06, sy: 0.94, sx: 1.03, face: { browLift: 0.4 }, phase: '轻轻蓄力' },
      { at: 0.8, y: 0.16, sy: 1.065, sx: 0.97, face: { browLift: 1.5, mouthOpen: 1.15 }, phase: '弹起来提醒' },
      { at: 1.35, y: -0.055, sy: 0.955, sx: 1.025, face: { browLift: 0.5 }, phase: '落下缓冲' },
      { at: 1.9, y: 0.13, sy: 1.045, sx: 0.98, face: { browBias: 1.2 }, phase: '再提醒一下' },
      { at: 2.55, y: -0.04, sy: 0.975, sx: 1.015, face: { browBias: -1.2 } },
      { at: 3.2, y: 0.09, sy: 1.025, sx: 0.99, face: { browBias: 0.5 } }, finish(4.5),
    ] },
    { id: 'retry', label: '弹动求助', duration: 4.5, frames: [
      { at: 0, phase: '等你处理' }, { at: 0.6, y: 0.14, sy: 1.045, face: { browLift: 1.2, browBias: 1.5 }, phase: '提醒一下' },
      { at: 1.15, y: -0.055, sy: 0.96, face: { browBias: -1.5 }, phase: '落下缓冲' },
      { at: 1.8, y: 0.16, sy: 1.06, face: { mouthWidth: 0.8, browLift: 1.5 }, phase: '需要帮忙' },
      { at: 2.45, y: -0.045, sy: 0.97, face: { browBias: 1.2 } },
      { at: 3.1, y: 0.1, sy: 1.035, face: { mouthWidth: 1, browBias: 0 } }, finish(4.5),
    ] },
    { id: 'alert', label: '连续提醒', duration: 4.5, frames: [
      { at: 0, phase: '问题还在' }, { at: 0.55, y: 0.13, sy: 1.045, sx: 0.98, face: { browLift: 1.1 }, phase: '轻弹一下' },
      { at: 1.1, y: -0.04, sy: 0.975, sx: 1.015 },
      { at: 1.65, y: 0.13, sy: 1.045, sx: 0.98, face: { browBias: 1.3 }, phase: '再弹一下' },
      { at: 2.2, y: -0.04, sy: 0.975, sx: 1.015, face: { browBias: -1.3 } },
      { at: 2.75, y: 0.11, sy: 1.035, sx: 0.985, face: { browBias: 0, mouthOpen: 1.15 }, phase: '等你解决' }, finish(4.5),
    ] },
  ],
  success: [
    { id: 'relief', label: '完成放松', duration: 6, frames: [
      { at: 0, phase: '做好啦' }, { at: 1.5, y: 0.07, sy: 1.025, face: { mouthOpen: 1.2, browLift: 0.5 }, phase: '松一口气' },
      { at: 3, y: -0.02, sy: 0.985, face: { mouthOpen: 0.95, browLift: 0 }, phase: '放松下来' },
      { at: 4.3, roll: 0.05, y: 0.04, face: { mouthWidth: 1.1 }, phase: '给你个回应' }, finish(6),
    ] },
    { id: 'playful', label: '完成俏皮', duration: 6, frames: [
      { at: 0, phase: '完成啦' }, { at: 1.4, roll: -0.075, y: 0.055, eyes: { rotate: -0.1 }, face: { mouthOpen: 1.1 }, phase: '歪头回应' },
      { at: 2.8, roll: 0.075, y: 0.08, eyes: { rotate: 0.1 }, phase: '俏皮一下' },
      { at: 4.2, roll: 0, y: 0.025, eyes: { rotate: 0 }, face: { mouthOpen: 1 }, phase: '等你继续' }, finish(6),
    ] },
    { id: 'settle', label: '舒展回稳', duration: 6, frames: [
      { at: 0, phase: '收好结果' }, { at: 1.5, y: 0.065, sy: 1.03, face: { mouthOpen: 1.15 }, phase: '轻轻舒展' },
      { at: 3, y: -0.02, sy: 0.99, face: { mouthOpen: 1 }, phase: '慢慢落下' },
      { at: 4.5, y: 0.035, sy: 1.01, phase: '准备好啦' }, finish(6),
    ] },
  ],
  listening: [
    { id: 'listen', label: '专心听你', duration: 8, frames: [
      { at: 0, phase: '正在听你' }, { at: 2, pitch: 0.07, y: 0.025, face: { browLift: 0.8 }, phase: '注意听' },
      { at: 4, pitch: -0.045, y: 0.045, face: { browLift: 1.2 }, phase: '好奇看看' },
      { at: 6, pitch: 0.06, y: 0.02, face: { browLift: 0.5 }, phase: '继续听你' }, finish(8),
    ] },
    { id: 'attend', label: '留意你的话', duration: 8, frames: [
      { at: 0, phase: '集中注意' }, { at: 2, roll: -0.025, y: 0.03, face: { browLift: 1 }, phase: '留意一下' },
      { at: 4, roll: 0.025, y: 0.015, face: { browLift: 0.6 }, phase: '听清楚了' },
      { at: 6, roll: 0, y: 0.035, face: { browLift: 0.9 }, phase: '等你说完' }, finish(8),
    ] },
    { id: 'nod', label: '轻轻回应', duration: 8, frames: [
      { at: 0, phase: '跟上你的话' }, { at: 2, pitch: 0.09, y: -0.015, face: { browLift: 0.4 }, phase: '轻轻点头' },
      { at: 4, pitch: -0.04, y: 0.035, face: { browLift: 1 }, phase: '抬眼听你' },
      { at: 6, pitch: 0.05, y: 0.01, face: { browLift: 0.5 }, phase: '继续听' }, finish(8),
    ] },
  ],
};
const tracks = Object.fromEntries(Object.entries(ACTIVITY_CLIPS).map(([id, clips]) => [id, clips.map(clip => compilePoseTrack(clip.frames))])) as Record<ActivityId, ReturnType<typeof compilePoseTrack>[]>;
export function inferActivity(action: ActionId, expression: ExpressionId): ActivityId | false {
  if (action === 'spin') return false;
  if (action === 'think') return 'thinking';
  return expression === 'calm' ? 'idle' : expression === 'focus' ? 'thinking' : expression === 'busy' ? 'working' : false;
}

const loadingGlyphs: readonly Glyph[] = ['smallDot', 'plus', 'cross', 'dash'];
/** Independent shuffle bags give each eye all four symbols without repeats. */
export function loadingGlyphAt(eye: number, slot: number, seed: number): Glyph {
  const bag = Math.floor(Math.max(0, slot) / 4), offset = Math.max(0, slot) % 4;
  const orderAt = (index: number) => {
    const order = [...loadingGlyphs];
    let random = (Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(eye + 1, 0x85ebca6b) ^ seed) >>> 0;
    for (let i = 3; i > 0; i--) {
      random ^= random << 13; random ^= random >>> 17; random ^= random << 5;
      const j = (random >>> 0) % (i + 1); [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  };
  const order = orderAt(bag);
  if (bag && order[0] === orderAt(bag - 1)[3]) [order[0], order[1]] = [order[1], order[0]];
  return order[offset];
}
function sampleLoading(time: number, elapsed: number, expression: ExpressionId, reduced: boolean, cycling: boolean, seed: number): MotionFrame {
  const pose = sampleMotion(time, 'idle', 0, true, expression);
  if (cycling) {
    const initial: EyeGlyphs = ['smallDot', 'plus'];
    const transitionFor = (eye: 0 | 1) => {
      const interval = eye ? 0.79 : 0.66, delay = eye ? 0.23 : 0;
      const local = Math.max(0, elapsed - delay), slot = Math.floor(local / interval);
      const at = (position: number) => position < 0 ? initial[eye] : loadingGlyphAt(eye, position, seed);
      return { from: at(slot - 2), to: at(slot - 1), progress: smooth((local - slot * interval) / 0.22) };
    };
    pose.symbolTransitions = [transitionFor(0), transitionFor(1)];
    pose.eyeGlyphs = reduced ? initial : [pose.symbolTransitions[0].to, pose.symbolTransitions[1].to];
    if (reduced) delete pose.symbolTransitions;
  }
  if (!reduced) {
    const angle = elapsed * Math.PI * 2 / 3.4, ease = smooth(elapsed / 0.45);
    pose.yaw = Math.sin(angle) * 0.38 * ease;
    pose.pitch = Math.sin(angle + 0.7) * 0.16 * ease;
    pose.roll = Math.sin(angle) * 0.07 * ease;
    pose.y = Math.sin(elapsed * Math.PI * 2 / 1.1) * 0.055 * ease;
    pose.sy = 1 + Math.sin(elapsed * Math.PI * 2 / 1.1) * 0.015 * ease;
    pose.eyes = pose.eyes.map((eye, i) => ({ ...eye, y: Math.sin(elapsed * 4.3 + i * 1.2) * 0.5 * ease })) as [EyeMotion, EyeMotion];
  }
  return { ...pose, expression, activity: { id: 'loading', clip: 'symbols', label: '符号交替', index: 0, cycle: Math.floor(elapsed / 3.4), duration: 3.4, progress: elapsed % 3.4 / 3.4, elapsed, phase: reduced ? '静态呈现' : '圆、加、乘、减交替' } };
}

// Each edge has a separate travel and hold. A small compression peaks exactly
// on arrival, then settles in place while the eyes hold the square corner.
const workCorners = [[-7, -7], [7, -7], [7, 7], [-7, 7]] as const;
function sampleWork(time: number, elapsed: number, expression: ExpressionId, reduced: boolean): MotionFrame {
  const pose = sampleMotion(time, 'idle', 0, true, expression);
  if (expression === 'relaxed') pose.eyeGlyphs = ['capsule', 'capsule'];
  const intro = 0.35, local = Math.max(0, elapsed - intro), edge = Math.floor(local % 4), along = local % 1;
  let phase = '静态呈现';
  if (!reduced) {
    const from = workCorners[edge], to = workCorners[(edge + 1) % 4];
    const travel = smooth(along / 0.6), entering = smooth(elapsed / intro);
    const x = (from[0] + (to[0] - from[0]) * travel) * entering;
    const y = (from[1] + (to[1] - from[1]) * travel) * entering;
    pose.eyes = pose.eyes.map((eye, index) => {
      // One blink per lap, during the second corner hold. Capsule centerlines
      // shorten and reopen; their round tips and stroke widths stay unchanged.
      const blinkProgress = Math.max(0, Math.min(1, (along - 0.62 - index * 0.025) / 0.24));
      const blink = edge === 1 ? 1 - 0.9 * Math.sin(blinkProgress * Math.PI) ** 2 : 1;
      return { ...eye, x, y, blink };
    }) as [EyeMotion, EyeMotion];
    if (elapsed >= intro) {
      const tap = smooth((along - 0.54) / 0.06) * (1 - smooth((along - 0.6) / 0.18));
      pose.y = -0.009 * tap; pose.sx = 1 + 0.007 * tap; pose.sy = 1 - 0.014 * tap;
    }
    phase = elapsed < intro ? '准备出发' : along >= 0.6 ? '到角轻顿一下' : ['向右移动', '向下移动', '向左移动', '向上移动'][edge];
  }
  return { ...pose, expression, activity: { id: 'work', clip: 'square', label: '方形巡游', index: 0, cycle: Math.floor(local / 4), duration: 4, progress: local % 4 / 4, elapsed, phase } };
}

/** The playing clock and an instance seed select faces. Pause freezes both. */
export function sampleActivityMotion(time: number, action: ActionId, actionElapsed: number, expression: ExpressionId, responseElapsed: number, reduced: boolean, { activity = inferActivity(action, expression), cycleExpressions = true, size = 96, randomSeed = 0 }: ActivityOptions = {}): MotionFrame {
  if (activity === 'work' && action !== 'spin') return sampleWork(time, Math.max(0, responseElapsed), expression, reduced);
  if (activity === 'loading' && action !== 'spin') return sampleLoading(time, Math.max(0, responseElapsed), expression, reduced, cycleExpressions, randomSeed);
  if (!activity || reduced || action === 'spin') return { ...sampleMotion(time, action, actionElapsed, reduced, expression, responseElapsed), expression };
  const compact = size < 64, compactWorking = compact && activity === 'working';
  const intro = compactWorking ? 0.9 : REACTION_DURATION, tempo = compactWorking ? 4 / 3 : 1;
  if (responseElapsed < intro) return { ...sampleMotion(time, action === 'think' ? 'idle' : action, actionElapsed, false, expression, responseElapsed * REACTION_DURATION / intro), expression };
  const clips = ACTIVITY_CLIPS[activity], total = clips.reduce((sum, clip) => sum + clip.duration, 0);
  const elapsed = Math.max(0, responseElapsed - intro), trackElapsed = elapsed * tempo, cycle = Math.floor(trackElapsed / total);
  let local = trackElapsed % total, index = 0;
  while (index < clips.length - 1 && local >= clips[index].duration) { local -= clips[index].duration; index++; }
  const clip = clips[index], sample = samplePoseTrack(tracks[activity][index], local);
  const slot = Math.floor(trackElapsed / faceIntervals[activity]);
  const to = cycleExpressions ? activityExpressionAt(activity, slot, randomSeed) : expression;
  const from = cycleExpressions && slot > 0 ? activityExpressionAt(activity, slot - 1, randomSeed) : expression;
  const blend = smooth((trackElapsed - slot * faceIntervals[activity]) / 0.38);
  const greeting = action === 'hello' && actionElapsed < 1.4;
  const pose = sampleMotion(time, greeting ? 'hello' : 'idle', actionElapsed, false, to);
  const strength = (compact ? compactWorking ? 0.85 : 0.7 : 1) * (greeting ? 1 - 0.75 * Math.sin(actionElapsed / 1.4 * Math.PI) : 1);
  const motion = sample.pose;
  for (const field of ['x', 'y', 'yaw', 'pitch', 'roll'] as const) pose[field] += motion[field] * strength;
  pose.sx *= 1 + (motion.sx - 1) * strength; pose.sy *= 1 + (motion.sy - 1) * strength;
  const eyes = [motion.left, motion.right].map(eye => ({ ...eye, x: eye.x * strength, y: eye.y * strength })) as [EyeMotion, EyeMotion];
  if (activity === 'working') {
    // An orbital head turn, rather than a full body flip, keeps the face readable.
    const envelope = smooth(local / 0.4) * smooth((clip.duration - local) / 0.4) * strength;
    const direction = index === 1 ? -1 : 1, angle = local / clip.duration * Math.PI * 2 * direction;
    const horizontal = -Math.cos(angle) * envelope, vertical = Math.sin(angle) * envelope;
    pose.yaw += horizontal * 0.76; pose.pitch -= vertical * 0.44;
    pose.roll += horizontal * 0.12; pose.x += horizontal * 0.085; pose.y += vertical * 0.075;
    if (compactWorking) pose.roll += vertical * 0.12;
    for (const eye of eyes) { eye.x += horizontal; eye.y -= vertical * 0.9; }
  }
  if (activity === 'working') {
    const beat = Math.sin(local * Math.PI * 2) * Math.sin(local / clip.duration * Math.PI) ** 2 * strength;
    pose.y += beat * (compactWorking ? 0.09 : 0.065);
    pose.sy *= 1 + beat * (compactWorking ? 0.028 : 0.022); pose.sx *= 1 - beat * (compactWorking ? 0.016 : 0.012);
  }
  pose.eyes = eyes;
  pose.face.mouthOpen *= motion.face.mouthOpen; pose.face.mouthWidth *= motion.face.mouthWidth;
  for (const field of ['mouthX', 'mouthY', 'mouthBend', 'browLift', 'browTilt', 'browBias'] as const) pose.face[field] += motion.face[field];
  pose.face.mouthReveal = motion.face.mouthReveal;
  if (from !== to && blend < 1) pose.faceTransition = { from, to, progress: blend };
  return { ...pose, expression: to, activity: { id: activity, clip: clip.id, label: clip.label, index, cycle, duration: clip.duration / tempo, progress: local / clip.duration, elapsed, phase: sample.phase } };
}
