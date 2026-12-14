import { hasRoundGlasses,hasBowTie,hasPipe,hasHeadphones,hasHands,hasTeachingPointer,hasBook,accessorySettings,type OrbConfig } from './catalog';
import { compileFace } from './face';
import { fitFace,faceFit } from './layout';
import { fitHeadband } from './headband';
import { DEFAULT_FUR } from '../engine/core/fur';
import { SHAPES,type ShapeId } from '../engine/core/shapes';
import { eyeColor,type Point } from '../engine/core/character';

/** Resolve saved auto choices once for controls, SVG and the 3D accessory materials. */
export function accessoryColors(config: OrbConfig) {
  const settings=accessorySettings(config);
  const automatic=config.material.id==='outline'?config.material.color:eyeColor(config.material.color);
  const resolve=(color:string)=>color==='auto'?automatic:color;
  return {hands:settings.handsColor==='auto'?config.material.color:settings.handsColor,headphones:resolve(settings.headphonesColor),hat:resolve(settings.hatColor),glasses:resolve(settings.glassesColor),bow:resolve(settings.bowColor),pipe:resolve(settings.pipeColor),pipeStem:resolve(settings.pipeStemColor),pointer:resolve(settings.pointerColor),book:resolve(settings.bookColor),bookPages:resolve(settings.bookPagesColor)};
}

/** Small open frames sit low on the nose; fixed mounts leave the eyes free to act. */
export function roundGlasses(config: OrbConfig) {
  if (!hasRoundGlasses(config)) return undefined;
  const settings=accessorySettings(config);
  const anchors = compileFace(config.face.style,'calm',config.face.spacing).face;
  const radius = 6, y = config.face.style === 'character' ? 65.5 : 63.5;
  // A symbol may start at its left edge. Use each eye's midpoint, never its first vertex.
  const x = [0,4].map(k => {
    const positions=anchors[k].points.map(point=>point[0]);
    return (Math.min(...positions)+Math.max(...positions))/2;
  });
  const rings = x.map(cx => ({weight:1.8,points:Array.from({length:65},(_,i):Point => {
    const angle=i/64*Math.PI*2;return [cx+radius*Math.cos(angle),y+radius*Math.sin(angle)];
  })}));
  const left=x[0]+radius,right=x[1]-radius;
  const bridge={weight:1.8,points:Array.from({length:33},(_,i):Point => {
    const t=i/32;return [left+(right-left)*t,y-14*t*(1-t)];
  })};
  const scaled=[...rings,bridge].map(s=>({weight:s.weight*settings.glassesSize,points:s.points.map(([px,py]):Point=>[51+(px-51)*settings.glassesSize,y+(py-y)*settings.glassesSize])}));
  const strokes=fitFace(scaled,config.shape.id).map(s=>({...s,points:s.points.map(([px,py]):Point=>[px+settings.glassesX,py+settings.glassesY])}));
  return {strokes,color:accessoryColors(config).glasses};
}

const bowMounts=new Map<ShapeId,number>();
/** Reserve enough room for the largest bow above the lower silhouette. */
function bowMountY(shape:ShapeId,fit:number,contours:Point[][]) {
  const cached=bowMounts.get(shape);if(cached!==undefined)return cached;
  let y=54+(78-54)*fit;
  const outline=SHAPES[shape].points,scale=fit*1.3;
  for(const points of contours)for(const [px,py] of points){
    const x=51+px*scale;let bottom=Infinity;
    for(let i=0;i<outline.length;i++){
      const a=outline[i],b=outline[(i+1)%outline.length];
      if((a[0]>x)===(b[0]>x))continue;
      const crossing=a[1]+(x-a[0])/(b[0]-a[0])*(b[1]-a[1]);
      if(crossing>54)bottom=Math.min(bottom,crossing);
    }
    y=Math.min(y,bottom-py*scale-(shape==='drop'?0.4:1));
  }
  bowMounts.set(shape,y);return y;
}

/** Two softly rounded triangles meet at a tiny connector, shared by SVG and 3D. */
export function bowTie(config: OrbConfig) {
  if (!hasBowTie(config)) return undefined;
  const settings=accessorySettings(config),fit=faceFit(config.shape.id);
  const scale=fit*settings.bowSize;
  const wing:Point[]=[];
  const curves:Point[][]=[
    [[-0.6,-0.42],[-1.9,-0.8],[-4.5,-3.5],[-6.35,-4.1]],
    [[-6.35,-4.1],[-7.55,-4.489],[-8.35,-3.6],[-8.6,-2.3]],
    [[-8.6,-2.3],[-8.9,-0.74],[-8.9,0.74],[-8.6,2.3]],
    [[-8.6,2.3],[-8.35,3.6],[-7.55,4.489],[-6.35,4.1]],
    [[-6.35,4.1],[-4.5,3.5],[-1.9,0.8],[-0.6,0.42]],
    [[-0.6,0.42],[-0.16,0.29],[-0.16,-0.29],[-0.6,-0.42]],
  ];
  for(const [a,b,c,d] of curves)for(let i=0;i<24;i++){
    const t=i/24,u=1-t;
    wing.push([u*u*u*a[0]+3*u*u*t*b[0]+3*u*t*t*c[0]+t*t*t*d[0],u*u*u*a[1]+3*u*u*t*b[1]+3*u*t*t*c[1]+t*t*t*d[1]]);
  }
  const knot=Array.from({length:64},(_,i):Point=>{const a=-i/64*Math.PI*2;return [0.65*Math.cos(a),0.72*Math.sin(a)];});
  const local=[wing,wing.map(([x,y]):Point=>[-x,y]).reverse(),knot].map(points=>config.shape.id==='drop'?points.map(([x,y]):Point=>[x,y*0.6]):points);
  const cx=51+settings.bowX,cy=bowMountY(config.shape.id,fit,local)+settings.bowY;
  const pieces=local.map((points,i)=>({name:i===2?'knot':i===0?'left':'right',points:points.map(([x,y]):Point=>[cx+x*scale,cy+y*scale]),center:[cx+(i===2?0:i===0?-5.1:5.1)*scale,cy] as Point}));
  return {pieces,color:accessoryColors(config).bow,scale};
}

/** A mouth-side mount shared by the lightweight drawing and the solid pipe model. */
export function smallPipe(config: OrbConfig) {
  if (!hasPipe(config)) return undefined;
  const settings=accessorySettings(config),fit=faceFit(config.shape.id),scale=fit*settings.pipeSize;
  const anchor:Point=[51+(55-51)*fit+settings.pipeX,54+(69.2-54)*fit+settings.pipeY];
  const map=([x,y]:Point):Point=>[anchor[0]+(x-55)*scale,anchor[1]+(y-69.2)*scale];
  const stem=Array.from({length:49},(_,i):Point=>{
    const t=i/48,u=1-t;
    return map([u*u*u*55+3*u*u*t*62+3*u*t*t*65+t*t*t*73.6,u*u*u*69.2+3*u*u*t*68.2+3*u*t*t*78.3+t*t*t*76.4]);
  });
  return {anchor,stem,bowl:map([77,75]),scale,color:accessoryColors(config).pipe,stemColor:accessoryColors(config).pipeStem};
}


const headphoneFits=new Map<string,{band:Point[];cups:Point[];width:number;height:number;weight:number;compact:boolean;frameScale:number}>();
/** Oval earcups sit beside the eyes, with a rounded headband over the main head. */
export function headphones(config: OrbConfig) {
  if (!hasHeadphones(config)) return undefined;
  const settings=accessorySettings(config),size=settings.headphonesSize;
  const fur=config.material.id==='fur',key=`${config.shape.id}:${fur}`;
  let fit=headphoneFits.get(key);
  if(!fit){
    const outline=SHAPES[config.shape.id].points,top=Math.min(...outline.map(p=>p[1]));
    const y=52,width=4.7,height=10.4,weight=2.1;
    const sides=outline.filter(p=>Math.abs(p[1]-y)<=10.4*1.3);
    const left=Math.min(...sides.map(p=>p[0])),right=Math.max(...sides.map(p=>p[0]));
    const center=(left+right)/2,half=(right-left)/2+width*0.45+(fur?1:0.4);
    // Initial crown for the legacy round and broad-shoulder profiles.
    const crown=top+(config.shape.id==='u'?3:0)-3.2;
    const end=y-height*0.55,crownRise=end-crown,shoulders=config.shape.id==='heart'||config.shape.id==='b',contour=['triangle','pillow','u','D','star'].includes(config.shape.id),compact=shoulders||contour;
    let power=2,rise=crownRise;
    if(shoulders){
      const padding=Math.SQRT2*weight/2+(fur?0.05:0.01)/0.035;
      const requiredRise=(exponent:number)=>{
        let fitted=crownRise;
        for(const [x,py] of outline)if(py<end){
          const ratio=Math.abs((x-center)/half);if(ratio>=1)continue;
          const arc=Math.pow(Math.max(1e-6,1-Math.pow(ratio,exponent)),1/exponent);
          fitted=Math.max(fitted,(end-py+padding)/arc);
        }
        return fitted;
      };
      // Widen the upper shoulders without lifting the entire crown away from the head.
      power=2.2;while(power<8&&requiredRise(power)>crownRise+1.3)power+=0.2;
      rise=requiredRise(power);
    }
    const band=contour?fitHeadband(outline,[center-half,end],[center+half,end],fur?4.8:3.2):Array.from({length:97},(_,i):Point=>{
      const angle=Math.PI-i/96*Math.PI,c=Math.cos(angle);
      return [center+half*Math.sign(c)*Math.pow(Math.abs(c),2/power),end-rise*Math.pow(Math.sin(angle),2/power)];
    });
    const cups:Point[]=[[center-half,y],[center+half,y]];
    const reach=Math.max(...band.flatMap(([x,py])=>[Math.abs(center+(x-center)*1.3-50)+weight*1.3/2,Math.abs(y+(py-y)*1.3-50)+weight*1.3/2]),...cups.map(([x])=>Math.abs(center+(x-center)*1.3-50)+width*1.3));
    fit={band,cups,width,height,weight,compact,frameScale:compact?Math.min(1,43/reach):1};
    if(headphoneFits.size>=256)headphoneFits.clear();
    headphoneFits.set(key,fit);
  }
  const center=(fit.cups[0][0]+fit.cups[1][0])/2;
  const move=([x,y]:Point):Point=>[center+(x-center)*size,52+(y-52)*size+settings.headphonesY];
  return {...fit,band:fit.band.map(move),cups:fit.cups.map(move),width:fit.width*size,height:fit.height*size,weight:fit.weight*size,size,color:accessoryColors(config).headphones};
}

const handMounts=new Map<string,{left:Point;right:Point;frameScale:number}>();
/** Detached round hands sit outside the lower contour, with room for the largest size. */
export function ballHands(config:OrbConfig) {
  if(!hasHands(config))return undefined;
  const settings=accessorySettings(config),shape=config.shape.id,fur=config.material.id==='fur',key=`${shape}:${fur}`;
  let fit=handMounts.get(key);
  if(!fit){
    const outline=SHAPES[shape].points,xs=outline.map(p=>p[0]),left=Math.min(...xs),right=Math.max(...xs),center=(left+right)/2;
    const y=Math.max(...outline.map(p=>p[1]))-3;
    const furPadding=fur?DEFAULT_FUR.length/0.035:0,clearance=5.6*1.3+3+furPadding*2;
    const distance=(x:number)=>{
      let nearest=Infinity,inside=false;
      for(let i=0;i<outline.length;i++){
        const a=outline[i],b=outline[(i+1)%outline.length],dx=b[0]-a[0],dy=b[1]-a[1];
        const t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));
        nearest=Math.min(nearest,Math.hypot(x-a[0]-dx*t,y-a[1]-dy*t));
        if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
      }
      return inside?-nearest:nearest;
    };
    const mount=(side:number):Point=>{let x=center+side*(right-left)*0.36;while(distance(x)<clearance)x+=side*0.25;return [x,y];};
    const mounts={left:mount(-1),right:mount(1)};
    const reach=Math.max(...Object.values(mounts).flatMap(point=>point.map(v=>Math.abs(v-50)+5.6*1.3+2+furPadding*1.3)));
    fit={...mounts,frameScale:Math.min(0.9,48/reach)};handMounts.set(key,fit);
  }
  const mode=config.accessories.hands??'both',sides=mode==='both'?['left','right'] as const:[mode==='left'?'left':'right'] as const;
  return {pieces:sides.map(side=>({side,center:[fit![side][0]+settings.handsX,fit![side][1]+settings.handsY] as Point})),radius:5.6*settings.handsSize,color:accessoryColors(config).hands,frameScale:fit.frameScale};
}

export function wandRadius2D(t:number, scale:number):number {
  let r:number;
  if(t<0.05){
    const u=t/0.05;
    r=1.05+0.2*Math.sin(u*Math.PI);
  } else if(t<0.24){
    const u=(t-0.05)/0.19;
    r=1.28-0.12*Math.sin(u*Math.PI)+0.05*Math.sin(u*Math.PI*4);
  } else if(t<0.28){
    const u=(t-0.24)/0.04;
    r=1.20+0.15*Math.sin(u*Math.PI);
  } else if(t<0.45){
    const u=(t-0.28)/0.17;
    const s=u*u*(3-2*u);
    r=1.25*(1-s)+0.76*s;
  } else if(t<0.88){
    const u=(t-0.45)/0.43;
    const s=u*u*(3-2*u);
    r=0.76*(1-s)+0.48*s;
  } else {
    const u=(t-0.88)/0.12;
    const s=Math.sqrt(u);
    r=0.48*(1-s)+0.28*s;
  }
  return r*scale;
}

export function wandCenterline(base:Point, tip:Point, direction:number, scale:number, samples=32):Point[] {
  const dx=tip[0]-base[0], dy=tip[1]-base[1];
  const len=Math.hypot(dx,dy)||1;
  const nx=-dy/len, ny=dx/len;
  const bendAmp=1.9*scale*(direction===-1?1:-1);
  return Array.from({length:samples+1},(_,i)=>{
    const t=i/samples;
    const bend=Math.sin(Math.PI*Math.pow(t,0.92))*(1.0-0.22*Math.cos(Math.PI*t));
    const offset=bendAmp*bend;
    return [base[0]+t*dx+offset*nx, base[1]+t*dy+offset*ny] as Point;
  });
}

function generateWandSvgPath(curvePoints:Point[], scale:number) {
  const n=curvePoints.length;
  const leftPts:Point[]=[];
  const rightPts:Point[]=[];
  for(let i=0;i<n;i++){
    const t=i/(n-1);
    const r=wandRadius2D(t,scale);
    const pPrev=curvePoints[Math.max(0,i-1)];
    const pNext=curvePoints[Math.min(n-1,i+1)];
    const dx=pNext[0]-pPrev[0], dy=pNext[1]-pPrev[1];
    const len=Math.hypot(dx,dy)||1;
    const nx=-dy/len, ny=dx/len;
    const curr=curvePoints[i];
    leftPts.push([Number((curr[0]-nx*r).toFixed(2)), Number((curr[1]-ny*r).toFixed(2))]);
    rightPts.push([Number((curr[0]+nx*r).toFixed(2)), Number((curr[1]+ny*r).toFixed(2))]);
  }
  let d=`M${leftPts[0][0]} ${leftPts[0][1]} `;
  const rBase=wandRadius2D(0,scale).toFixed(2);
  d+=`A ${rBase} ${rBase} 0 0 0 ${rightPts[0][0]} ${rightPts[0][1]} `;
  for(let i=1;i<n;i++) d+=`L${rightPts[i][0]} ${rightPts[i][1]} `;
  const rTip=wandRadius2D(1,scale).toFixed(2);
  d+=`A ${rTip} ${rTip} 0 0 0 ${leftPts[n-1][0]} ${leftPts[n-1][1]} `;
  for(let i=n-2;i>=0;i--) d+=`L${leftPts[i][0]} ${leftPts[i][1]} `;
  d+='Z';
  const collarIdx=Math.round(n*0.26);
  const collarPath=`M${leftPts[collarIdx][0]} ${leftPts[collarIdx][1]} L${rightPts[collarIdx][0]} ${rightPts[collarIdx][1]}`;
  return {d,collarPath};
}

/** A slim wooden wand is inserted directly into the hand, held by the selected single hand or right hand. */
export function teachingPointer(config:OrbConfig) {
  if(!hasTeachingPointer(config))return undefined;
  const hands=ballHands(config)!,settings=accessorySettings(config),side=hands.pieces.find(piece=>piece.side==='right')?.side??hands.pieces[0].side;
  const hand=hands.pieces.find(piece=>piece.side===side)!;
  const direction=side==='right'?-1:1,base:Point=[hand.center[0],hand.center[1]];
  const length=36*settings.pointerSize,angle=settings.pointerAngle*Math.PI/180,dx=direction*length*0.5,dy=-length*Math.sqrt(3)/2;
  const tip:Point=[base[0]+dx*Math.cos(angle)-dy*Math.sin(angle),base[1]+dx*Math.sin(angle)+dy*Math.cos(angle)];
  const maxLength=36*1.3;
  const extremes=Array.from({length:25},(_,i)=>(-60+i*5)*Math.PI/180).flatMap(a=>{
    const x=direction*maxLength*0.5,y=-maxLength*Math.sqrt(3)/2;
    const tipX=base[0]+x*Math.cos(a)-y*Math.sin(a), tipY=base[1]+x*Math.sin(a)+y*Math.cos(a);
    const edx=tipX-base[0], edy=tipY-base[1];
    const elen=Math.hypot(edx,edy)||1;
    const enx=-edy/elen, eny=edx/elen;
    const midX=base[0]+0.55*edx+1.9*1.3*(direction===-1?1:-1)*enx;
    const midY=base[1]+0.55*edy+1.9*1.3*(direction===-1?1:-1)*eny;
    return [[tipX,tipY],[midX,midY]] as Point[];
  });
  const reach=Math.max(Math.abs(base[0]-50)+2,Math.abs(base[1]-50)+2,...extremes.flatMap(([x,y])=>[Math.abs(x-50)+2,Math.abs(y-50)+2]));
  const curvePoints=wandCenterline(base,tip,direction,settings.pointerSize);
  const {d:outlinePath,collarPath}=generateWandSvgPath(curvePoints,settings.pointerSize);
  return {base,tip,side,direction,curvePoints,outlinePath,collarPath,handCenter:base,handRadius:hands.radius,color:accessoryColors(config).pointer,scale:settings.pointerSize,frameScale:Math.min(hands.frameScale,Math.min(1,46/reach))};
}

function generateBook2D(anchor:Point, scale:number, side:'left'|'right'='left') {
  const [cx,cy]=anchor;
  // Tilt toward the character's eye line (center [50, 46])
  const angle = side === 'left' ? 0.24 : -0.24;
  const cosA = Math.cos(angle), sinA = Math.sin(angle);
  const dir = side === 'right' ? -1 : 1;

  const p = (lx: number, ly: number) => {
    const mx = lx * dir;
    const rx = mx * cosA - ly * sinA;
    const ry = mx * sinA + ly * cosA;
    return `${(cx + rx * scale).toFixed(2)} ${(cy + ry * scale).toFixed(2)}`;
  };
  
  // 1. Pages block facing upward/inward (tilted up toward the character's gaze)
  const pagesPath=[
    // Left open page interior (faces upward toward character)
    `M ${p(-0.4,-4.2)}`,
    `Q ${p(-6.8,-7.8)} ${p(-14.2,-10.5)}`,
    `L ${p(-14.6,-5.5)}`,
    `Q ${p(-7.2,-3.2)} ${p(-0.4,-1.8)}`,
    'Z',
    // Right open page interior (faces upward toward character)
    `M ${p(0.4,-4.2)}`,
    `Q ${p(6.8,-7.8)} ${p(14.2,-10.5)}`,
    `L ${p(14.6,-5.5)}`,
    `Q ${p(7.2,-3.2)} ${p(0.4,-1.8)}`,
    'Z'
  ].join(' ');

  // 2. Cover facing outward/downward (casing and spine underneath wrapping the opened book)
  const coverPath=[
    // Top boundary of outward cover wings
    `M ${p(0,-2.5)}`,
    `Q ${p(-7.4,-5.2)} ${p(-15.2,-7.5)}`,
    // Left outer edge
    `L ${p(-15.8,-6.5)}`,
    `L ${p(-15.8,7.8)}`,
    `Q ${p(-15.8,9.0)} ${p(-14.8,9.4)}`,
    // Bottom edge returning to central spine
    `Q ${p(-7.6,11.5)} ${p(-1.2,12.8)}`,
    `L ${p(0,13.2)}`,
    `L ${p(1.2,12.8)}`,
    `Q ${p(7.6,11.5)} ${p(14.8,9.4)}`,
    // Right outer edge
    `Q ${p(15.8,9.0)} ${p(15.8,7.8)}`,
    `L ${p(15.8,-6.5)}`,
    `L ${p(15.2,-7.5)}`,
    `Q ${p(7.4,-5.2)} ${p(0,-2.5)}`,
    'Z'
  ].join(' ');

  // 3. Central spine ridge and gold filigree borders on the exterior wings
  const creasePath=[
    // Central outward spine ridge
    `M ${p(0,-2.8)} L ${p(0,13.5)}`,
    // Spine lateral lines
    `M ${p(-1.2,-2.2)} L ${p(-1.2,13.0)}`,
    `M ${p(1.2,-2.2)} L ${p(1.2,13.0)}`,
    // Gold borders on left cover wing
    `M ${p(-3.2,-1.5)} L ${p(-13.8,-4.5)} L ${p(-13.8,7.2)} L ${p(-3.2,9.8)} Z`,
    // Gold borders on right cover wing
    `M ${p(3.2,-1.5)} L ${p(13.8,-4.5)} L ${p(13.8,7.2)} L ${p(3.2,9.8)} Z`
  ].join(' ');

  // 4. Silk ribbon bookmark draped over the outward spine down
  const ribbonPath=[
    `M ${p(-0.9,-2.4)}`,
    `L ${p(0.9,-2.4)}`,
    `L ${p(0.8,14.6)}`,
    `Q ${p(1.6,17.4)} ${p(3.2,19.2)}`,
    `L ${p(4.4,18.0)}`,
    `L ${p(5.2,20.5)}`,
    `Q ${p(2.4,18.2)} ${p(0.8,15.2)}`,
    `L ${p(-0.8,14.6)}`,
    'Z'
  ].join(' ');

  return {coverPath,pagesPath,creasePath,ribbonPath};
}

/** A charming magic book accessory resting in front of the body in an open reading posture, tracked to hands. */
export function bookAccessory(config: OrbConfig) {
  if (!hasBook(config)) return undefined;
  const settings=accessorySettings(config),fit=faceFit(config.shape.id),scale=fit*settings.bookSize;
  const hands=ballHands(config);
  
  let side: 'left' | 'right' = settings.bookHand;
  let anchor: Point;
  let handCenter: Point | undefined;
  
  if (hands && hands.pieces.length > 0) {
    const preferred = hands.pieces.find(p => p.side === settings.bookHand) ?? hands.pieces[0];
    side = preferred.side;
    handCenter = [preferred.center[0], preferred.center[1]];
    anchor = [handCenter[0] + settings.bookX, handCenter[1] - 4 * scale + settings.bookY];
  } else {
    const baseX = side === 'right' ? 62 : 38;
    anchor = [baseX + settings.bookX, 70 + settings.bookY];
  }

  const colors=accessoryColors(config);
  const paths=generateBook2D(anchor, scale, side);
  const reach=Math.max(
    Math.abs(anchor[0]-18*scale-50)+2,
    Math.abs(anchor[0]+18*scale-50)+2,
    Math.abs(anchor[1]-14*scale-50)+2,
    Math.abs(anchor[1]+18*scale-50)+2
  );
  return {
    anchor,
    scale,
    side,
    handCenter,
    color: colors.book,
    pagesColor: colors.bookPages,
    ...paths,
    frameScale: Math.min(hands?.frameScale ?? 1, 46/reach)
  };
}

/** Reserve the same frame for left, right and both hands at every size. */
export const handSceneScale=(config:OrbConfig)=>ballHands(config)?.frameScale??1;

/** Keep the compact headset's largest size inside both 3D and SVG previews. */
export const accessorySceneScale=(config:OrbConfig)=>Math.min(handSceneScale(config),headphones(config)?.frameScale??1,teachingPointer(config)?.frameScale??1,bookAccessory(config)?.frameScale??1);
