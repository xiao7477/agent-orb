import type { DetailMotion, ExpressionId, EyeMotion } from './character';

export const REACTION_DURATION = 3;
export const NEUTRAL_EYE: EyeMotion = { x: 0, y: 0, sx: 1, sy: 1, rotate: 0, blink: 1 };
export const NEUTRAL_DETAIL: DetailMotion = { mouthOpen: 1, mouthWidth: 1, mouthX: 0, mouthY: 0, mouthBend: 0, mouthReveal: 0, browLift: 0, browTilt: 0, browBias: 0 };
interface ReactionPose {
  x: number; y: number; yaw: number; pitch: number; roll: number; sx: number; sy: number;
  left: EyeMotion; right: EyeMotion; face: DetailMotion;
}
export interface Keyframe extends Partial<Omit<ReactionPose, 'left' | 'right' | 'face'>> {
  at: number; phase?: string; eyes?: Partial<EyeMotion>; left?: Partial<EyeMotion>; right?: Partial<EyeMotion>; face?: Partial<DetailMotion>;
}
interface Reaction { state: string; story: string; settled: string; frames: readonly Keyframe[] }
const neutral = (): ReactionPose => ({ x: 0, y: 0, yaw: 0, pitch: 0, roll: 0, sx: 1, sy: 1, left: { ...NEUTRAL_EYE }, right: { ...NEUTRAL_EYE }, face: { ...NEUTRAL_DETAIL } });
const end = (): Keyframe => ({ at: REACTION_DURATION, ...neutral(), phase: '回到稳态' });

/** Each clip has anticipation, a readable hold, a response and a recovery. */
export const REACTIONS: Record<ExpressionId, Reaction> = {
  calm: { state: '等待输入', story: '左右看看，轻眨眼，再安静等你。', settled: '安静等你', frames: [
    { at: 0, phase: '留意周围' },
    { at: 0.45, yaw: -0.16, eyes: { x: -1.1 } }, { at: 0.85 },
    { at: 1.4, yaw: 0.16, eyes: { x: 1.1 }, phase: '看另一边' }, { at: 1.8 },
    { at: 2.25, yaw: 0, eyes: { x: 0 }, phase: '收回视线' },
    { at: 2.4, eyes: { blink: 0.18 } }, { at: 2.62, eyes: { blink: 1 } }, end(),
  ] },
  curious: { state: '发现新内容', story: '先注意到，再歪头、抬眉，探近一点。', settled: '保持好奇', frames: [
    { at: 0, phase: '注意到了' },
    { at: 0.35, pitch: -0.1, eyes: { y: -0.6, sx: 1.12, sy: 1.12 }, face: { browLift: 1.6 } },
    { at: 0.9, yaw: -0.19, roll: -0.08, eyes: { x: -0.8 }, phase: '歪头观察' },
    { at: 1.45, yaw: 0.19, roll: 0.08, eyes: { x: 0.8 }, face: { browTilt: 0.1 } },
    { at: 1.85, yaw: 0, roll: -0.06, sx: 1.04, sy: 1.04, phase: '探近一点' }, { at: 2.25 },
    { at: 2.55, pitch: 0.1, sx: 1, sy: 1, phase: '记住了' }, end(),
  ] },
  focus: { state: '正在推理', story: '收紧目光，左右扫一遍，停住，再点头。', settled: '继续专注', frames: [
    { at: 0, phase: '集中注意' },
    { at: 0.4, pitch: 0.09, eyes: { sy: 0.8, y: 0.4 }, face: { browLift: -0.45, browTilt: 0.04 } },
    { at: 0.9, eyes: { x: -1.25 }, yaw: -0.06, phase: '梳理左侧' }, { at: 1.22 },
    { at: 1.7, eyes: { x: 1.25 }, yaw: 0.06, phase: '核对右侧' }, { at: 2.05 },
    { at: 2.3, eyes: { x: 0 }, yaw: 0, phase: '想清楚了' },
    { at: 2.55, pitch: 0.17, y: -0.035 }, { at: 2.78, pitch: -0.04, y: 0 }, end(),
  ] },
  spark: { state: '灵感出现', story: '先收一下，星号展开，抬头亮起，再收稳。', settled: '留住这个想法', frames: [
    { at: 0, phase: '念头冒出来' },
    { at: 0.28, sy: 0.92, sx: 1.05, y: -0.035, eyes: { sx: 0.82, sy: 0.82 }, face: { mouthOpen: 0.8 } },
    { at: 0.75, y: 0.17, sy: 1.07, sx: 0.97, pitch: -0.16, left: { sx: 1.26, sy: 1.26, rotate: -0.48 }, right: { sx: 1.26, sy: 1.26, rotate: 0.48 }, face: { mouthOpen: 1.5 }, phase: '星光展开' },
    { at: 1.25, y: 0.12, sy: 1, sx: 1, left: { rotate: 0.35 }, right: { rotate: -0.35 }, phase: '抓住灵感' },
    { at: 1.65, y: 0.08, eyes: { sx: 1.13, sy: 1.13 }, left: { rotate: -0.14 }, right: { rotate: 0.14 }, face: { mouthOpen: 1.2 } },
    { at: 2.15, y: 0, pitch: 0.04, eyes: { sx: 1, sy: 1, rotate: 0 }, face: { mouthOpen: 1 }, phase: '收回来' },
    { at: 2.55, pitch: 0.1 }, end(),
  ] },
  happy: { state: '任务完成', story: '蓄力，弹起来，轻落地，再开心地点头。', settled: '做好啦', frames: [
    { at: 0, phase: '准备庆祝' },
    { at: 0.3, sy: 0.88, sx: 1.08, y: -0.06, eyes: { sy: 0.78 } },
    { at: 0.78, y: 0.25, sy: 1.1, sx: 0.96, eyes: { sx: 1.12, sy: 1.08 }, left: { rotate: -0.1 }, right: { rotate: 0.1 }, phase: '完成了' },
    { at: 1.18, y: 0, sy: 0.93, sx: 1.05, phase: '轻轻落地' },
    { at: 1.6, y: 0.11, sx: 1, sy: 1.04, eyes: { sx: 1, sy: 0.9, rotate: 0 } },
    { at: 2.05, y: 0, sy: 1, phase: '向你确认' },
    { at: 2.4, pitch: 0.15 }, { at: 2.7, pitch: -0.04 }, end(),
  ] },
  busy: { state: '正在计算', story: '两眼轮流处理，快速核对，整理后回稳。', settled: '继续处理中', frames: [
    { at: 0, phase: '开始处理' },
    { at: 0.3, pitch: 0.06, left: { y: -0.8, rotate: -0.1 }, right: { y: 0.6, sx: 0.9 }, face: { mouthWidth: 0.75, mouthX: -0.5, browLift: -0.3 } },
    { at: 0.7, left: { y: 0.6, sx: 0.9, rotate: 0.1 }, right: { y: -0.8, sx: 1.05, rotate: -0.1 }, face: { mouthX: 0.5 }, phase: '交替计算' },
    { at: 1.1, left: { y: -0.8, sx: 1.05, rotate: -0.1 }, right: { y: 0.6, sx: 0.9, rotate: 0.1 }, face: { mouthX: -0.5 } },
    { at: 1.5, left: { y: 0.6, sx: 0.9, rotate: 0.1 }, right: { y: -0.8, sx: 1.05, rotate: -0.1 }, face: { mouthX: 0.5 }, phase: '核对结果' },
    { at: 1.95, eyes: { x: 0, y: 0, sx: 1, rotate: 0 }, face: { mouthWidth: 1, mouthX: 0, browLift: 0.65 }, phase: '整理一下' },
    { at: 2.35, pitch: 0.11 }, end(),
  ] },
  dizzy: { state: '遇到疑问', story: '视线左右游移，停一下，再慢慢站稳。', settled: '等你给个提示', frames: [
    { at: 0, phase: '有点没跟上' },
    { at: 0.5, roll: -0.1, yaw: -0.1, eyes: { x: -1.1, y: -0.3 }, left: { sx: 1.05, sy: 1.05 }, right: { sx: 0.96, sy: 0.96 }, face: { mouthX: -0.6, mouthBend: 0.4 } },
    { at: 1.05, roll: 0.1, yaw: 0.1, eyes: { x: 1.25, y: 0.25 }, left: { sx: 0.96, sy: 0.96 }, right: { sx: 1.05, sy: 1.05 }, face: { mouthX: 0.6, mouthBend: -0.4 }, phase: '再确认一遍' },
    { at: 1.65, roll: -0.06, yaw: -0.05, eyes: { x: -0.65, y: 0.4, sx: 1, sy: 1 }, face: { mouthX: -0.4, mouthBend: 0.25 } },
    { at: 2.2, roll: 0, yaw: 0, eyes: NEUTRAL_EYE, face: { mouthX: 0, mouthBend: 0 }, phase: '慢慢站稳' },
    { at: 2.65 }, end(),
  ] },
  relaxed: { state: '暂时休息', story: '吸一口气，缓慢闭眼，呼出来，再睁眼。', settled: '慢慢来就好', frames: [
    { at: 0, phase: '慢慢吸气' },
    { at: 0.65, sy: 1.04, y: 0.025, eyes: { sy: 0.95 }, face: { mouthOpen: 1.5, mouthWidth: 0.88 } },
    { at: 1.3, pitch: 0.06, eyes: { blink: 0.16 }, face: { mouthOpen: 1.65 }, phase: '闭眼放松' }, { at: 1.6 },
    { at: 2.15, y: -0.025, sy: 0.97, eyes: { blink: 0.5 }, face: { mouthOpen: 1.05, mouthWidth: 1.18, mouthY: 0.45 }, phase: '呼出来' },
    { at: 2.7, eyes: { blink: 1, sy: 1 }, sy: 1, y: 0, face: { mouthOpen: 1, mouthWidth: 1, mouthY: 0 }, phase: '重新睁眼' }, end(),
  ] },
  surprised: { state: '短暂发呆', story: '愣一下，轻眨眼，小点嘴冒出来，又悄悄消失。', settled: '呆呆看着你', frames: [
    { at: 0, phase: '愣了一下' }, { at: 0.6 },
    { at: 0.82, eyes: { blink: 0.12 }, phase: '轻眨一下' },
    { at: 1.02, eyes: { blink: 1 }, phase: '还没反应过来' },
    { at: 1.28, pitch: 0.035, face: { mouthReveal: 1, mouthY: 0.15 }, phase: '小点冒出来' }, { at: 1.72 },
    { at: 2.2, pitch: 0, face: { mouthReveal: 0, mouthY: 0 }, phase: '继续发呆' }, end(),
  ] },
  playful: { state: '有个小主意', story: '左右偷看，交替眨眼，藏不住一点得意。', settled: '你发现了吗', frames: [
    { at: 0, phase: '悄悄看一眼' },
    { at: 0.45, x: -0.09, yaw: -0.2, roll: -0.12, left: { blink: 0.3 }, right: { x: -0.5 }, face: { mouthX: -0.5, mouthBend: 0.6 } }, { at: 0.8 },
    { at: 1.25, x: 0.09, yaw: 0.2, roll: 0.12, left: { blink: 1, x: 0.5 }, right: { blink: 0.3, x: 0 }, face: { mouthX: 0.5, mouthBend: -0.4 }, phase: '换边偷看' }, { at: 1.6 },
    { at: 2, x: 0, yaw: 0, roll: -0.05, eyes: { blink: 1, x: 0 }, face: { mouthX: 0, mouthWidth: 1.15, mouthBend: 0.7 }, phase: '有点得意' },
    { at: 2.5, y: 0.06 }, end(),
  ] },
  wink: { state: '收到确认', story: '歪歪头，小嘴角跟着挑一下，再轻轻收回来。', settled: '收到啦', frames: [
    { at: 0, phase: '收到你的意思' },
    { at: 0.55, roll: -0.11, left: { sx: 1.18, sy: 1.18, rotate: 0.6 }, right: { sx: 0.84, blink: 0.16 }, face: { mouthWidth: 1.16, mouthOpen: 1.6, mouthX: 1.1, mouthY: -0.9, mouthBend: 0.15 }, phase: '小嘴角挑一下' },
    { at: 1.05, face: { mouthWidth: 1.1, mouthOpen: 1.45, mouthX: 0.9, mouthY: -0.6 }, phase: '给你个暗号' },
    { at: 1.6, roll: 0.04, left: { sx: 1, sy: 1, rotate: -0.15 }, right: { sx: 1, blink: 1 }, face: { mouthWidth: 0.98, mouthOpen: 0.95, mouthX: -0.25, mouthY: 0.15, mouthBend: 0 }, phase: '嘴角轻轻收回来' },
    { at: 1.9, roll: 0, pitch: 0.15, y: -0.035, face: NEUTRAL_DETAIL, phase: '点头确认' },
    { at: 2.35, pitch: -0.05, y: 0 }, end(),
  ] },
  odd: { state: '开个小玩笑', story: '两只眼睛错开一拍，探头，再轻轻收回来。', settled: '逗你一下', frames: [
    { at: 0, phase: '看着你' },
    { at: 0.45, yaw: -0.17, roll: -0.08, left: { rotate: -0.3 }, right: { y: -1 }, face: { mouthX: 0.6 }, phase: '歪一下头' },
    { at: 1.1, yaw: 0.17, roll: 0.08, left: { rotate: 0.3 }, right: { y: 0.7 }, face: { mouthBend: -0.7 } },
    { at: 1.7, y: 0.1, eyes: { y: 0 }, face: { mouthWidth: 1.12 }, phase: '逗你一下' },
    { at: 2.3, y: 0, roll: 0, yaw: 0 }, end(),
  ] },
  mismatch: { state: '换个节奏', story: '加号与乘号轮流转动，左右核对，再归位。', settled: '对上节奏了', frames: [
    { at: 0, phase: '开始对拍' },
    { at: 0.4, left: { rotate: 0.4, y: -0.8 }, right: { y: 0.5 }, face: { mouthX: -0.5 } },
    { at: 1, left: { rotate: 0, y: 0.5 }, right: { rotate: -0.4, y: -0.8 }, roll: 0.07, phase: '换另一边' },
    { at: 1.6, left: { rotate: -0.25, y: -0.5 }, right: { rotate: 0.25, y: 0.5 }, face: { mouthX: 0.5 } },
    { at: 2.25, pitch: 0.1, eyes: NEUTRAL_EYE, face: { mouthX: 0 }, phase: '对上了' }, end(),
  ] },
  glint: { state: '亮一下', story: '四角星轻轻放大，单眼回应，再收回星光。', settled: '给你个信号', frames: [
    { at: 0, phase: '发现一点光' },
    { at: 0.5, y: 0.08, roll: -0.07, left: { sx: 1.22, sy: 1.22, rotate: 0.2 }, right: { blink: 0.25 }, face: { mouthOpen: 1.25 } },
    { at: 1.2, left: { sx: 0.95, sy: 0.95, rotate: -0.15 }, right: { blink: 1 }, phase: '闪一下' },
    { at: 1.9, left: { sx: 1.1, sy: 1.1, rotate: 0.1 }, y: 0.03, face: { mouthOpen: 1 } }, end(),
  ] },
  starry: { state: '满眼期待', story: '双星展开，轻轻弹起，左右晃一晃。', settled: '眼里有星星', frames: [
    { at: 0, phase: '期待起来' },
    { at: 0.35, sy: 0.94, sx: 1.04, eyes: { sx: 0.88, sy: 0.88 } },
    { at: 0.85, y: 0.2, sy: 1.06, sx: 0.98, left: { rotate: -0.18, sx: 1.12, sy: 1.12 }, right: { rotate: 0.18, sx: 1.12, sy: 1.12 }, phase: '星星展开' },
    { at: 1.4, y: 0.04, roll: -0.08 },
    { at: 2, y: 0.07, roll: 0.08, eyes: { sx: 1, sy: 1, rotate: 0 }, phase: '轻轻摇一摇' }, end(),
  ] },
  terminal: { state: '准备执行', story: '光标回应，看向前方，再稳稳待命。', settled: '随时可以开始', frames: [
    { at: 0, phase: '等待指令' },
    { at: 0.4, right: { sx: 0.45 }, left: { x: 0.6 } },
    { at: 0.85, right: { sx: 1 }, yaw: 0.16, left: { x: 1.1 }, phase: '看向执行方向' },
    { at: 1.2, right: { sx: 0.45 } }, { at: 1.55, right: { sx: 1 }, phase: '已准备好' },
    { at: 2, yaw: 0, left: { x: 0 }, pitch: 0.08 }, { at: 2.5, pitch: 0 }, end(),
  ] },
  error: { state: '遇到错误', story: '愣一下，左右摇头，缓一缓，再等你处理。', settled: '等你帮忙看看', frames: [
    { at: 0, phase: '哪里不对了' },
    { at: 0.3, sy: 0.94, sx: 1.04, y: -0.035, eyes: { sx: 0.9, sy: 0.9 }, face: { mouthWidth: 0.65 } },
    { at: 0.65, yaw: -0.17, roll: -0.08, left: { rotate: -0.12 }, right: { rotate: 0.12 }, phase: '摇摇头' },
    { at: 1.05, yaw: 0.17, roll: 0.08, left: { rotate: 0.12 }, right: { rotate: -0.12 }, face: { mouthX: 0.5 } },
    { at: 1.45, yaw: -0.1, roll: -0.045, face: { mouthX: -0.4 } },
    { at: 1.85, yaw: 0.06, roll: 0.025, eyes: { sx: 1, sy: 1, rotate: 0 }, face: { mouthX: 0, mouthWidth: 1 }, phase: '缓一缓' },
    { at: 2.3, yaw: 0, roll: 0, pitch: 0.08, sy: 1, sx: 1, y: 0, phase: '等你处理' }, end(),
  ] },
  glasses: { state: '认真查看', story: '左右读一遍，交替挑眉，再点头、收平眉毛。', settled: '看明白了', frames: [
    { at: 0, phase: '准备仔细看看' },
    { at: 0.35, pitch: -0.09, eyes: { y: -0.7 }, face: { mouthWidth: 0.8, browLift: 0.4 } },
    { at: 0.8, yaw: -0.13, roll: -0.035, eyes: { x: -0.7, y: 0 }, face: { browBias: 2.6, browTilt: 0.045 }, phase: '左眉挑起来' }, { at: 1.1 },
    { at: 1.55, yaw: 0.13, roll: 0.035, eyes: { x: 0.7 }, face: { mouthX: 0.2, browBias: -2.6, browTilt: -0.045 }, phase: '换右眉回应' }, { at: 1.9 },
    { at: 2.2, yaw: 0, roll: 0, eyes: { x: 0 }, pitch: 0.13, face: { mouthWidth: 1.15, browBias: 0, browTilt: 0, browLift: 0.7 }, phase: '点头确认' },
    { at: 2.55, pitch: -0.04, face: { browLift: 0 }, phase: '眉毛收平' }, end(),
  ] },
  squint: { state: '有点无语', story: '停住，慢慢斜瞟一眼，抿一下嘴，再收回目光。', settled: '无语地看着你', frames: [
    { at: 0, phase: '先沉默一下' }, { at: 0.4 },
    { at: 0.85, yaw: 0.09, roll: 0.045, eyes: { x: 1, sy: 0.84 }, face: { mouthWidth: 0.85, mouthX: 0.3 }, phase: '斜瞟一眼' }, { at: 1.3 },
    { at: 1.8, pitch: 0.06, face: { mouthWidth: 0.7, mouthY: 0.35 }, phase: '不知道说什么' }, { at: 2.1 },
    { at: 2.55, yaw: 0, roll: 0, pitch: 0, eyes: { x: 0, sy: 1 }, face: { mouthWidth: 1, mouthX: 0, mouthY: 0 }, phase: '收回目光' }, end(),
  ] },
  dazed2: { state: '有点委屈', story: '吸一下气，低头轻颤，嘴抿起来，再慢慢缓下来。', settled: '委屈地看着你', frames: [
    { at: 0, phase: '忍一下' },
    { at: 0.4, sy: 1.035, y: 0.025, eyes: { sy: 1.08 }, face: { mouthWidth: 0.8, mouthOpen: 1.15 } },
    { at: 0.8, pitch: 0.14, roll: -0.035, x: -0.02, face: { mouthWidth: 0.72, mouthX: -0.2 }, phase: '忍不住了' },
    { at: 1.1, roll: 0.035, x: 0.02, face: { mouthX: 0.2 } },
    { at: 1.4, roll: -0.025, x: -0.015, eyes: { sy: 0.88 }, face: { mouthX: -0.15 }, phase: '轻轻抽泣' },
    { at: 1.7, roll: 0.025, x: 0.015, eyes: { sy: 1.04 }, face: { mouthX: 0.15 } },
    { at: 2.1, roll: 0, x: 0, sy: 0.99, y: -0.025, eyes: { sy: 1 }, face: { mouthX: 0, mouthWidth: 0.9, mouthOpen: 1 }, phase: '慢慢缓下来' },
    { at: 2.55, pitch: 0.035, sy: 1, y: 0, face: { mouthWidth: 1 } }, end(),
  ] },
};

const headFields = ['x', 'y', 'yaw', 'pitch', 'roll', 'sx', 'sy'] as const;
export function compilePoseTrack(frames: readonly Keyframe[]) {
  let pose = neutral(), phase = frames[0].phase ?? '';
  return frames.map(frame => {
    phase = frame.phase ?? phase;
    const head = Object.fromEntries(headFields.map(key => [key, frame[key] ?? pose[key]]));
    pose = { ...pose, ...head, left: { ...pose.left, ...frame.eyes, ...frame.left }, right: { ...pose.right, ...frame.eyes, ...frame.right }, face: { ...pose.face, ...frame.face } };
    return { at: frame.at, phase, pose };
  });
}
const tracks = Object.fromEntries(Object.entries(REACTIONS).map(([id, reaction]) => [id, compilePoseTrack(reaction.frames)])) as Record<ExpressionId, ReturnType<typeof compilePoseTrack>>;
function mix<T extends object>(a: T, b: T, t: number): T {
  return Object.fromEntries(Object.entries(a).map(([key, value]) => [key, Number(value) + (Number((b as Record<string, number>)[key]) - Number(value)) * t])) as T;
}
export function samplePoseTrack(frames: ReturnType<typeof compilePoseTrack>, elapsed: number) {
  let i = 0; while (i < frames.length - 2 && frames[i + 1].at <= elapsed) i++;
  const a = frames[i], b = frames[i + 1];
  const t = Math.max(0, Math.min(1, (elapsed - a.at) / (b.at - a.at))), eased = t * t * (3 - 2 * t);
  const head = Object.fromEntries(headFields.map(key => [key, a.pose[key] + (b.pose[key] - a.pose[key]) * eased]));
  return { phase: a.phase, pose: { ...a.pose, ...head, left: mix(a.pose.left, b.pose.left, eased), right: mix(a.pose.right, b.pose.right, eased), face: mix(a.pose.face, b.pose.face, eased) } };
}
export function sampleReaction(id: ExpressionId, elapsed: number) {
  const progress = Math.max(0, Math.min(1, elapsed / REACTION_DURATION));
  if (elapsed >= REACTION_DURATION) return { pose: neutral(), progress: 1, phase: REACTIONS[id].settled };
  return { ...samplePoseTrack(tracks[id], elapsed), progress };
}
