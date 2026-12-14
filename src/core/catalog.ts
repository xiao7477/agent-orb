import { SHAPES, type ShapeId } from '../engine/core/shapes';
import type { ExpressionId } from '../engine/core/character';
import type { ActivityId } from '../engine/core/activities';
import type { DobuBadge } from '../engine/core/badges';
export type { ShapeId, ExpressionId, ActivityId };
export const SHAPE_OPTIONS = [
  { id: 'O', label: '圆球', note: '最纯粹的起点' }, { id: 'pillow', label: '软方', note: '圆润的几何感' },
  { id: 'pebble', label: '鹅卵石', note: '一点不对称' }, { id: 'cloud', label: '小云朵', note: '柔软的五瓣轮廓' },
  { id: 'triangle', label: '圆角三角', note: '稳定又可爱' }, { id: 'heart', label: '爱心', note: '一点温柔' },
  { id: 'flower', label: '四瓣花', note: '蓬松的小花朵' }, { id: 'star', label: '软星星', note: '圆润的五角星' },
  { id: 'drop', label: '水滴', note: '轻轻向上生长' }, { id: 'u', label: '双耳', note: '圆圆的小耳朵' },
  { id: 'ghost', label: '幽灵', note: '流动曲线与圆软裙摆' },
  { id: 'hexagon', label: '六边菱形', note: '直边与柔和圆角' },
  { id: 'D', label: 'Dobu D', note: '来自 Dobu 的经典' }, { id: 'b', label: '小芽', note: '多一点个性' },
] as const;
export type MaterialId = 'flat' | 'soft' | 'silicone' | 'fur' | 'solid' | 'outline';
export const MATERIALS = [
  { id: 'silicone', label: '磨砂软胶', note: '细密颗粒 · 雕刻表情', swatch: 'rubber' },
  { id: 'soft', label: '柔光玻璃', note: '色彩扩散 · 内部柔光', swatch: 'glow' },
  { id: 'fur', label: '短毛绒', note: '纤维毛发 · 立体表情', swatch: 'fuzzy' },
  { id: 'flat', label: '立体色块', note: '纯色 · 保留真实透视', swatch: 'flat' },
  { id: 'solid', label: '纯色色块', note: '轻量 SVG · 小图标优先', swatch: 'flat' },
  { id: 'outline', label: '简约线条', note: '轻量 SVG · 随文字出现', swatch: 'wire' },
] as const;
export type FaceStyleId = 'symbols' | 'bars' | 'character';
export const FACE_STYLES = [
  { id: 'symbols', label: '符号派', note: '用符号表达情绪', sample: '+ +' },
  { id: 'bars', label: '长条眼', note: '简洁、灵动的目光', sample: '▮ ▮' },
  { id: 'character', label: '大眼瞳', note: '圆眼白、大眼瞳与浓眉', sample: '◉ ◉' },
] as const;
export const EMOTIONS = [
  { id: 'calm', label: '平静', symbol: '− −' }, { id: 'curious', label: '好奇', symbol: '+ +' },
  { id: 'focus', label: '专注', symbol: '= =' }, { id: 'happy', label: '开心', symbol: '^ ^' },
  { id: 'spark', label: '灵感', symbol: '* *' }, { id: 'dizzy', label: '迷糊', symbol: '⦵ ⦵' },
  { id: 'relaxed', label: '放松', symbol: '▮ ▮' }, { id: 'wink', label: '歪嘴', symbol: '* −' },
  { id: 'error', label: '出错', symbol: '× ×' }, { id: 'surprised', label: '呆滞', symbol: '○ ○' },
] as const;
/** Legacy material character IDs are retained for importing older saved designs. */
export type MaterialCharacterId = 'plain' | 'fur-adventurer';
export const MATERIAL_CHARACTERS = [
  { id: 'plain', label: '基础毛绒', note: '保留干净的轮廓' },
  { id: 'fur-adventurer', label: '毛绒冒险家', note: '自带贝雷帽的毛绒角色' },
] as const;
export const isFurAdventurer = (material: OrbConfig['material']) => material.id === 'fur' && material.character === 'fur-adventurer';
export type HatId = 'none' | 'beret';
export const HATS = [{id:'none',label:'不戴帽子',note:'干净的轮廓'},{id:'beret',label:'贝雷帽',note:'给伙伴一点冒险气质'}] as const;
export const hasBeret = (config: Pick<OrbConfig,'material'|'accessories'>) => config.accessories ? config.accessories.hat === 'beret' : isFurAdventurer(config.material);
export type GlassesId = 'none' | 'round';
export const GLASSES = [{id:'none',label:'不戴眼镜',note:'露出完整表情'},{id:'round',label:'小圆框眼镜',note:'轻轻挂在眼睛下方'}] as const;
export const hasRoundGlasses = (config: Pick<OrbConfig,'accessories'>) => config.accessories?.glasses === 'round';
export type BowTieId = 'none' | 'classic';
export const BOW_TIES = [{id:'none',label:'不戴领结',note:'保留干净的表情'},{id:'classic',label:'小领结',note:'圆润的小蝴蝶结'}] as const;
export const hasBowTie = (config: Pick<OrbConfig,'accessories'>) => config.accessories?.bowTie === 'classic';
export type PipeId = 'none' | 'classic';
export const PIPES = [{id:'none',label:'不带烟斗',note:'保留干净的表情'},{id:'classic',label:'小烟斗',note:'弯弯的细管与圆润的小斗口'}] as const;
export const hasPipe = (config: Pick<OrbConfig,'accessories'>) => config.accessories?.pipe === 'classic';
export type HeadphonesId = 'none' | 'over-ear';
export const HEADPHONES = [{id:'none',label:'不戴耳机',note:'保留原来的轮廓'},{id:'over-ear',label:'头戴耳机',note:'圆弧头梁与两侧软耳罩'}] as const;
export const hasHeadphones = (config: Pick<OrbConfig,'accessories'>) => config.accessories?.headphones === 'over-ear';
export type HandsId = 'none' | 'left' | 'right' | 'both';
export const HANDS = [{id:'none',label:'不带小手'},{id:'left',label:'左手'},{id:'right',label:'右手'},{id:'both',label:'双手'}] as const;
export const hasHands = (config: Pick<OrbConfig,'accessories'>) => ['left','right','both'].includes(config.accessories?.hands??'none');
export type PointerId = 'none' | 'teaching';
export const hasTeachingPointer = (config: Pick<OrbConfig,'accessories'>) => config.accessories?.pointer === 'teaching' && hasHands(config);
export type BookId = 'none' | 'classic';
export type BookHandId = 'left' | 'right';
export const BOOKS = [{id:'none',label:'不带书本',note:'保留干净身形'},{id:'classic',label:'魔法书',note:'翻开的精装书本，带纸张层叠与书签带'}] as const;
export const BOOK_HANDS = [{id:'left',label:'左手持书'},{id:'right',label:'右手持书'}] as const;
export const hasBook = (config: Pick<OrbConfig,'accessories'>) => config.accessories?.book === 'classic';
export const ACCESSORY_POSITION_LIMIT = 30;
export const accessorySettings = (config: Pick<OrbConfig,'accessories'>) => ({hatColor:config.accessories?.hatColor??'#17191e',hatSize:config.accessories?.hatSize??1,glassesColor:config.accessories?.glassesColor??'auto',glassesSize:config.accessories?.glassesSize??1,hatX:config.accessories?.hatX??0,hatY:config.accessories?.hatY??0,glassesX:config.accessories?.glassesX??0,glassesY:config.accessories?.glassesY??0,bowColor:config.accessories?.bowColor??'#ff4d57',bowSize:config.accessories?.bowSize??1,bowX:config.accessories?.bowX??0,bowY:config.accessories?.bowY??0,pipeColor:config.accessories?.pipeColor??'#a86a43',pipeStemColor:config.accessories?.pipeStemColor??'#242328',pipeSize:config.accessories?.pipeSize??1,pipeX:config.accessories?.pipeX??0,pipeY:config.accessories?.pipeY??0,headphonesColor:config.accessories?.headphonesColor??'#17191e',headphonesSize:config.accessories?.headphonesSize??1,headphonesX:config.accessories?.headphonesX??0,headphonesY:config.accessories?.headphonesY??0,headphonesZ:config.accessories?.headphonesZ??0,handsColor:config.accessories?.handsColor??'auto',handsSize:config.accessories?.handsSize??1,handsX:config.accessories?.handsX??0,handsY:config.accessories?.handsY??0,handsZ:config.accessories?.handsZ??0,pointerColor:config.accessories?.pointerColor??'#9b6335',pointerSize:config.accessories?.pointerSize??1,pointerAngle:config.accessories?.pointerAngle??0,bookHand:(config.accessories?.bookHand??(config.accessories?.hands==='right'?'right':'left')) as BookHandId,bookColor:config.accessories?.bookColor??'#8b263e',bookPagesColor:config.accessories?.bookPagesColor??'#f6f1e3',bookSize:config.accessories?.bookSize??1,bookX:config.accessories?.bookX??0,bookY:config.accessories?.bookY??0,bookZ:config.accessories?.bookZ??0});
export type SceneId = 'avatar' | 'inline' | 'hero' | 'launcher';
export const SCENES = [{ id: 'avatar', label: 'Agent 头像', note: '聊天里的小伙伴' }, { id: 'inline', label: '行内状态', note: '跟着一行文字出现' }, { id: 'hero', label: '首页互动', note: '更大的舞台' }, { id: 'launcher', label: '悬浮助手', note: '随时可以唤起' }] as const;
export const STATES = [{ id: 'idle', label: '待机' }, { id: 'thinking', label: '思考中' }, { id: 'working', label: '执行中' }, { id: 'listening', label: '正在听' }, { id: 'success', label: '完成' }, { id: 'error', label: '出错' }, {id:'loading',label:'加载中'}, {id:'work',label:'工作巡游'}] as const;
export const COLORS = [{ color: '#8b3dff', label: '电光紫' }, { color: '#315cff', label: '宝石蓝' }, { color: '#00b5ff', label: '晴空蓝' }, { color: '#00b5a6', label: '湖水青' }, { color: '#00d46a', label: '跃动绿' }, { color: '#ff7700', label: '活力橙' }, { color: '#f03aa6', label: '玫瑰粉' }, { color: '#ff4d57', label: '珊瑚红' }, { color: '#d7a000', label: '金黄' }, { color: '#a86a43', label: '焦糖棕' }, { color: '#17191e', label: '炭黑' }, { color: '#ffffff', label: '纯白' }];
export interface OrbConfig {
  version: 3; name: string;
  shape: { id: ShapeId; depth: number };
  material: { id: MaterialId; color: string; character: MaterialCharacterId };
  accessories: { hands?: HandsId; handsColor?: string; handsSize?: number; handsX?: number; handsY?: number; handsZ?: number; pointer?: PointerId; pointerColor?: string; pointerSize?: number; pointerAngle?: number; book?: BookId; bookHand?: BookHandId; bookColor?: string; bookPagesColor?: string; bookSize?: number; bookX?: number; bookY?: number; bookZ?: number; hat: HatId; glasses?: GlassesId; bowTie?: BowTieId; pipe?: PipeId; headphones?: HeadphonesId; headphonesColor?: string; headphonesSize?: number; headphonesX?: number; headphonesY?: number; headphonesZ?: number; pipeColor?: string; pipeStemColor?: string; pipeSize?: number; pipeX?: number; pipeY?: number; bowColor?: string; bowSize?: number; bowX?: number; bowY?: number; hatColor?: string; hatSize?: number; glassesColor?: string; glassesSize?: number; hatX?: number; hatY?: number; glassesX?: number; glassesY?: number };
  face: { style: FaceStyleId; expression: ExpressionId; spacing: number };
  scene: { id: SceneId; state: ActivityId; autoExpressions: boolean; followPointer: boolean; badge: DobuBadge | 'none' };
}
export const DEFAULT_CONFIG: OrbConfig = {
  version: 3, name: '我的小伙伴', shape: { id: 'pillow', depth: 1.02 }, material: { id: 'silicone', color: '#8b3dff', character: 'plain' },
  accessories: { hands:'none',handsColor:'auto',handsSize:1,handsX:0,handsY:0,handsZ:0,pointer:'none',pointerColor:'#9b6335',pointerSize:1,pointerAngle:0,book:'none',bookHand:'left',bookColor:'#8b263e',bookPagesColor:'#f6f1e3',bookSize:1,bookX:0,bookY:0,bookZ:0,hat: 'none', glasses: 'none', bowTie:'none',pipe:'none',headphones:'none',headphonesColor:'#17191e',headphonesSize:1,headphonesX:0,headphonesY:0,headphonesZ:0,pipeColor:'#a86a43',pipeStemColor:'#242328',pipeSize:1,pipeX:0,pipeY:0,bowColor:'#ff4d57',bowSize:1,bowX:0,bowY:0, hatColor:'#17191e',hatSize:1,glassesColor:'auto',glassesSize:1,hatX:0,hatY:0,glassesX:0,glassesY:0 },
  face: { style: 'bars', expression: 'curious', spacing: 1 },
  scene: { id: 'avatar', state: 'idle', autoExpressions: false, followPointer: true, badge: 'none' },
};
export const shapePath = (id: ShapeId) => SHAPES[id].path;
const has = (items: readonly { id: string }[], value: unknown) => items.some(item => item.id === value);
const finite = (n: unknown, min: number, max: number) => typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max;
/** Imports are data only. Reject unsupported versions/IDs and rebuild a clean object. */
export function parseConfig(value: unknown): OrbConfig {
  if (!value || typeof value !== 'object') throw new Error('这不是有效的 Orb 方案');
  const c = value as Omit<OrbConfig, 'version'> & { version: number; face: OrbConfig['face'] & { accessories?: unknown } };
  if (c.version !== 1 && c.version !== 2 && c.version !== 3) throw new Error('暂不支持这个方案版本');
  if (!c.shape || !has(SHAPE_OPTIONS,c.shape.id) || !finite(c.shape.depth,0.6,1.4)) throw new Error('形状配置不完整');
  if (!c.material || !has(MATERIALS,c.material.id) || !/^#[0-9a-f]{6}$/i.test(c.material.color)) throw new Error('材质或颜色配置不正确');
  if (!c.face || !has(FACE_STYLES,c.face.style) || !has(EMOTIONS,c.face.expression) || !finite(c.face.spacing,0.75,1.2)) throw new Error('表情配置不正确');
  if (!c.scene || !has(SCENES,c.scene.id) || !has(STATES,c.scene.state) || typeof c.scene.autoExpressions !== 'boolean' || typeof c.scene.followPointer !== 'boolean' || !['none','message','complete','approval'].includes(c.scene.badge)) throw new Error('应用场景配置不正确');
  const legacy = c.version === 1;
  if (legacy && (!Array.isArray(c.face.accessories) || c.face.accessories.some(a => !['glasses','bow','cap','headphones'].includes(a)))) throw new Error('旧版表情配置不正确');
  const character: MaterialCharacterId = legacy ? (c.material.id === 'fur' && (c.face.accessories as string[]).includes('cap') ? 'fur-adventurer' : 'plain') : c.material.character;
  if (!has(MATERIAL_CHARACTERS, character) || (character !== 'plain' && c.material.id !== 'fur')) throw new Error('这个角色款式只适用于毛绒材质');
  if (c.version === 3 && (!c.accessories || !has(HATS,c.accessories.hat))) throw new Error('帽子配置不正确');
  if (c.version === 3 && c.accessories.glasses !== undefined && !has(GLASSES,c.accessories.glasses)) throw new Error('眼镜配置不正确');
  if (c.version === 3 && c.accessories.bowTie !== undefined && !has(BOW_TIES,c.accessories.bowTie)) throw new Error('领结配置不正确');
  if (c.version === 3 && c.accessories.pipe !== undefined && !has(PIPES,c.accessories.pipe)) throw new Error('烟斗配置不正确');
  if (c.version === 3 && c.accessories.headphones !== undefined && !has(HEADPHONES,c.accessories.headphones)) throw new Error('耳机配置不正确');
  if (c.version === 3 && c.accessories.hands !== undefined && !has(HANDS,c.accessories.hands)) throw new Error('小手配置不正确');
  if (c.version === 3 && c.accessories.pointer !== undefined && !['none','teaching'].includes(c.accessories.pointer)) throw new Error('教棍配置不正确');
  if (c.version === 3 && c.accessories.book !== undefined && !has(BOOKS,c.accessories.book)) throw new Error('书本配置不正确');
  if (c.version === 3 && c.accessories.bookHand !== undefined && !['left','right'].includes(c.accessories.bookHand)) throw new Error('书本手部配置不正确');
  if (c.version === 3) {
    for (const key of ['hatColor','glassesColor','bowColor','pipeColor','pipeStemColor','headphonesColor','handsColor','pointerColor','bookColor','bookPagesColor'] as const) {const color=c.accessories[key];if(color!==undefined&&color!=='auto'&&!/^#[0-9a-f]{6}$/i.test(color))throw new Error('配件颜色不正确');}
    for (const key of ['hatSize','glassesSize','bowSize','pipeSize','headphonesSize','handsSize','pointerSize','bookSize'] as const) {const size=c.accessories[key];if(size!==undefined&&!finite(size,0.65,1.3))throw new Error('配件大小不正确');}
    if(c.accessories.pointerAngle!==undefined&&!finite(c.accessories.pointerAngle,-60,60))throw new Error('教棍角度不正确');
    for (const key of ['hatX','hatY','glassesX','glassesY','bowX','bowY','pipeX','pipeY','headphonesX','headphonesY','headphonesZ','handsX','handsY','handsZ','bookX','bookY','bookZ'] as const) {const offset=c.accessories[key];if(offset!==undefined&&!finite(offset,-ACCESSORY_POSITION_LIMIT,ACCESSORY_POSITION_LIMIT))throw new Error('配件位置不正确');}
  }
  const settings=accessorySettings(c.version===3?c:DEFAULT_CONFIG);
  const hands: HandsId = c.version === 3 ? c.accessories.hands ?? 'none' : 'none';
  const pointer: PointerId = c.version === 3 ? c.accessories.pointer ?? 'none' : 'none';
  const book: BookId = c.version === 3 ? c.accessories.book ?? 'none' : 'none';
  const headphones: HeadphonesId = c.version === 3 ? c.accessories.headphones ?? 'none' : 'none';
  const pipe: PipeId = c.version === 3 ? c.accessories.pipe ?? 'none' : 'none';
  const bowTie: BowTieId = c.version === 3 ? c.accessories.bowTie ?? 'none' : 'none';
  const glasses: GlassesId = c.version === 3 ? c.accessories.glasses ?? 'none' : 'none';
  const hat: HatId = c.version === 3 ? c.accessories.hat : legacy ? ((c.face.accessories as string[]).includes('cap') ? 'beret' : 'none') : character === 'fur-adventurer' ? 'beret' : 'none';
  return { version:3, name: typeof c.name === 'string' ? c.name.slice(0,40) : '新伙伴', shape:{id:c.shape.id,depth:c.shape.depth}, material:{id:c.material.id,color:c.material.color.toLowerCase(),character:'plain'}, accessories:{hat,glasses,bowTie,pipe,headphones,hands,pointer,book,...settings,handsColor:settings.handsColor.toLowerCase(),headphonesColor:settings.headphonesColor.toLowerCase(),pipeColor:settings.pipeColor.toLowerCase(),pipeStemColor:settings.pipeStemColor.toLowerCase(),pointerColor:settings.pointerColor.toLowerCase(),bookColor:settings.bookColor.toLowerCase(),bookPagesColor:settings.bookPagesColor.toLowerCase(),bowColor:settings.bowColor.toLowerCase(),hatColor:settings.hatColor.toLowerCase(),glassesColor:settings.glassesColor.toLowerCase()}, face:{style:c.face.style,expression:c.face.expression,spacing:c.face.spacing}, scene:{id:c.scene.id,state:c.scene.state,autoExpressions:c.scene.autoExpressions,followPointer:c.scene.followPointer,badge:c.scene.badge} };
}
export const PRESETS: { name: string; description: string; config: OrbConfig }[] = [
  { name:'蓝色大眼瞳', description:'圆角三角 × 色块 × 豆子笑嘴', config: { ...DEFAULT_CONFIG,name:'蓝色大眼瞳',shape:{id:'triangle',depth:0.72},material:{id:'flat',color:'#3297f6',character:'plain'},face:{...DEFAULT_CONFIG.face,style:'character',expression:'happy'},scene:{...DEFAULT_CONFIG.scene,followPointer:false} } },
  { name:'毛绒冒险家', description:'云朵 × 毛绒 × 长条眼', config:{...DEFAULT_CONFIG,name:'毛绒冒险家',shape:{id:'cloud',depth:1.05},material:{id:'fur',color:'#315cff',character:'plain'},accessories:{...DEFAULT_CONFIG.accessories,hat:'beret'},face:{...DEFAULT_CONFIG.face,style:'bars'}} },
  { name:'灵感光球', description:'圆球 × 柔光 × 符号表情', config:{...DEFAULT_CONFIG,name:'灵感光球',shape:{id:'O',depth:1.1},material:{id:'soft',color:'#ff7700',character:'plain'},face:{...DEFAULT_CONFIG.face,style:'symbols',expression:'spark'}} },
  { name:'小小观察员', description:'双耳 × 色块 × 长条眼', config:{...DEFAULT_CONFIG,name:'小小观察员',shape:{id:'u',depth:0.95},material:{id:'flat',color:'#00b5a6',character:'plain'},face:{...DEFAULT_CONFIG.face,style:'bars'}} },
];
