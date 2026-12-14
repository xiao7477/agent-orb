import type { Point } from '../engine/core/character';

/** A smooth upper envelope follows the head without dipping into ears or star notches. */
export function fitHeadband(outline:ReadonlyArray<readonly [number,number]>,left:Point,right:Point,gap:number):Point[] {
  const cross=(a:Point,b:Point,c:Point)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const points:Point[]=[left,...outline.filter(([x,y])=>x>left[0]&&x<right[0]&&y<left[1]).map(([x,y]):Point=>[x,y]),right];
  points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const hull:Point[]=[];
  for(const point of points){
    while(hull.length>1&&cross(hull[hull.length-2],hull[hull.length-1],point)<=1e-8)hull.pop();
    hull.push(point);
  }
  const normal=(a:Point,b:Point):Point=>{const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);return [dy/length,-dx/length];};
  const offset=hull.map((point,i):Point=>{
    if(i===0)return left;if(i===hull.length-1)return right;
    const a=normal(hull[i-1],point),b=normal(point,hull[i+1]),length=Math.hypot(a[0]+b[0],a[1]+b[1]);
    const nx=(a[0]+b[0])/length,ny=(a[1]+b[1])/length,distance=gap/Math.max(0.25,nx*a[0]+ny*a[1]);
    return [point[0]+nx*distance,point[1]+ny*distance];
  });
  const dense:Point[]=[left];
  const add=(point:Point)=>{if(Math.hypot(point[0]-dense[dense.length-1][0],point[1]-dense[dense.length-1][1])>1e-6)dense.push(point);};
  const line=(to:Point)=>{
    const from=dense[dense.length-1],steps=Math.max(1,Math.ceil(Math.hypot(to[0]-from[0],to[1]-from[1])/0.6));
    for(let i=1;i<=steps;i++)add([from[0]+(to[0]-from[0])*i/steps,from[1]+(to[1]-from[1])*i/steps]);
  };
  // Round the envelope's shoulders; keep the endpoints attached to the earcups.
  for(let i=1;i<offset.length-1;i++){
    const a=offset[i-1],b=offset[i],c=offset[i+1],ab=Math.hypot(a[0]-b[0],a[1]-b[1]),bc=Math.hypot(c[0]-b[0],c[1]-b[1]);
    const cut=Math.min(3.8,ab*0.45,bc*0.45);
    const from:Point=[b[0]+(a[0]-b[0])*cut/ab,b[1]+(a[1]-b[1])*cut/ab],to:Point=[b[0]+(c[0]-b[0])*cut/bc,b[1]+(c[1]-b[1])*cut/bc];
    line(from);
    const steps=Math.max(3,Math.ceil(cut*2/0.6));
    for(let j=1;j<=steps;j++){const t=j/steps,u=1-t;add([u*u*from[0]+2*u*t*b[0]+t*t*to[0],u*u*from[1]+2*u*t*b[1]+t*t*to[1]]);}
  }
  line(right);
  const lengths=[0];for(let i=1;i<dense.length;i++)lengths.push(lengths[i-1]+Math.hypot(dense[i][0]-dense[i-1][0],dense[i][1]-dense[i-1][1]));
  let segment=1;
  return Array.from({length:97},(_,i):Point=>{
    const distance=lengths[lengths.length-1]*i/96;
    while(segment<lengths.length-1&&lengths[segment]<distance)segment++;
    const t=(distance-lengths[segment-1])/(lengths[segment]-lengths[segment-1]),a=dense[segment-1],b=dense[segment];
    return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  });
}
