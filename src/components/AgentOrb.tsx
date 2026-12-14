import { forwardRef,lazy,Suspense,useImperativeHandle,useRef,useState,type CSSProperties } from 'react';
import { useMotion,useReducedMotion } from '../hooks/useMotion';
import { STATES,hasBeret,hasRoundGlasses,hasBowTie,hasPipe,hasHeadphones,type OrbConfig } from '../core/catalog';
import { OrbSvg } from './OrbSvg';
import type { RendererHandle } from './OrbRenderer';
import { download } from '../core/download';
import { serializeBadge,DOBU_BADGES } from '../engine/core/badges';
const Renderer=lazy(()=>import('./OrbRenderer'));
export interface AgentOrbProps{config:OrbConfig;size?:number;playing?:boolean;detail?:'full'|'eyes'|'auto';renderMode?:'auto'|'svg';view?:{yaw:number;pitch:number};className?:string;style?:CSSProperties}
export interface AgentOrbHandle{exportPng:()=>Promise<void>;exportSvg:()=>Promise<void>;replay:()=>void}
export const AgentOrb=forwardRef<AgentOrbHandle,AgentOrbProps>(({config:c,size=120,playing=true,detail='auto',renderMode='auto',view={yaw:5,pitch:-3},className='',style},ref)=>{
  const reduced=useReducedMotion(),[gaze,setGaze]=useState<readonly [number,number]>([0,0]),[replay,setReplay]=useState(0),render=useRef<RendererHandle>(null);
  const pose=useMotion(playing,'idle',0,reduced,c.face.expression,`${c.face.style}:${replay}`,undefined,{activity:c.scene.state,cycleExpressions:c.scene.autoExpressions,size});
  const expression=c.scene.autoExpressions?pose.expression:c.face.expression,full=detail==='full'||detail==='auto'&&size>=64;
  const svgProps={config:c,size,pose:{...pose,yaw:pose.yaw+gaze[0]*0.6,pitch:pose.pitch+gaze[1]*0.3},expression,detail:full?'full' as const:'eyes' as const};
  const svgMode=renderMode==='svg'||c.material.id==='outline'||c.material.id==='solid';
  const svgText=async()=>{const {renderToStaticMarkup}=await import('react-dom/server');const text=renderToStaticMarkup(<OrbSvg {...svgProps}/>);return text.replace('</svg>',serializeBadge(c.scene.badge==='none'?undefined:c.scene.badge,size)+'</svg>');};
  useImperativeHandle(ref,()=>({replay:()=>setReplay(v=>v+1),exportSvg:async()=>download(new Blob([await svgText()],{type:'image/svg+xml'}),'agent-orb.svg'),async exportPng(){
    const target=document.createElement('canvas');target.width=target.height=Math.max(512,size*2);const ctx=target.getContext('2d')!;
    const image=async(text:string)=>{const url=URL.createObjectURL(new Blob([text],{type:'image/svg+xml'}));try{const img=new Image();img.src=url;await img.decode();ctx.drawImage(img,0,0,target.width,target.height);}finally{URL.revokeObjectURL(url);}};
    const source=render.current?.canvas();
    if(!svgMode&&source)ctx.drawImage(source,0,0,target.width,target.height);else await image(await svgText());
    if(!svgMode&&source&&c.scene.badge!=='none')await image(`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 100 100">${serializeBadge(c.scene.badge,size)}</svg>`);
    const blob=await new Promise<Blob|null>(resolve=>target.toBlob(resolve,'image/png'));if(!blob)throw new Error('图片导出失败');download(blob,'agent-orb.png');
  }}));
  return <span className={`agent-orb ${className}`} data-shape={c.shape.id} data-material={c.material.id} data-style={c.face.style} data-hat={hasBeret(c)?'beret':'none'} data-glasses={hasRoundGlasses(c)?'round':'none'} data-bow-tie={hasBowTie(c)?'classic':'none'} data-pipe={hasPipe(c)?'classic':'none'} data-headphones={hasHeadphones(c)?'over-ear':'none'} data-hands={c.accessories?.hands??'none'} data-state={c.scene.state} data-expression={expression} data-playing={playing} role="img" aria-label={`${c.name}，${STATES.find(s=>s.id===c.scene.state)?.label??c.scene.state}${c.scene.badge!=='none'?'，'+DOBU_BADGES[c.scene.badge].label:''}`} style={{display:"inline-flex",position:"relative",flexShrink:0,alignItems:"center",justifyContent:"center",verticalAlign:"middle",lineHeight:0,width:size,height:size,...style}}
    onPointerMove={e=>{if(!playing||reduced||!c.scene.followPointer)return;const b=e.currentTarget.getBoundingClientRect();setGaze([(e.clientX-b.left)/b.width*2-1,(e.clientY-b.top)/b.height*2-1]);}}
    onPointerLeave={()=>{if(playing)setGaze([0,0]);}}>
    {svgMode?<OrbSvg {...svgProps}/>:<Suspense fallback={<OrbSvg {...svgProps}/>}><Renderer ref={render} config={c} size={size} pose={pose} expression={expression} gaze={gaze} playing={playing} reduced={reduced} detail={full?'full':'eyes'} view={[view.yaw*Math.PI/180,view.pitch*Math.PI/180]}/></Suspense>}
    {c.scene.badge!=='none'&&<svg className="orb-badge" style={{position:"absolute",inset:0,width:"100%",height:"100%",pointerEvents:"none"}} viewBox="0 0 100 100" aria-hidden="true" dangerouslySetInnerHTML={{__html:serializeBadge(c.scene.badge,size)}}/>}
  </span>;
});
