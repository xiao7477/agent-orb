import { forwardRef,useEffect,useImperativeHandle,useRef,useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createBodyGeometry,SurfaceFace,blendFace,FUR_CHARACTER_EYE_LAYERS,type FacePose } from '../engine/three/geometry';
import { createBodyMaterial,createMatcapBodyMaterial,createSiliconeBodyMaterial,updateBodyMaterial,updateBodyGeometryColor } from '../engine/three/material';
import { createContactShadowTexture } from '../engine/three/matcap';
import { FurSurface } from '../engine/three/fur';
import { furFaceColor } from '../engine/core/fur';
import { EyeCutoutMask } from '../engine/three/eyeMask';
import { eyeColor,type MotionPose,type ExpressionId } from '../engine/core/character';
import { compileFace,animateStyledFace,animatePupils,styledMotion,characterColors } from '../core/face';
import { fitFace } from '../core/layout';
import { createAccessories } from '../engine/three/accessories';
import { accessorySceneScale } from '../core/accessories';
import { hasBeret,hasRoundGlasses,hasBowTie,hasPipe,hasHeadphones } from '../core/catalog';
import type { OrbConfig } from '../core/catalog';
import { OrbSvg } from './OrbSvg';
export interface RendererHandle { canvas:()=>HTMLCanvasElement|null }
export interface RendererProps { config:OrbConfig;pose:MotionPose;expression:ExpressionId;gaze:readonly [number,number];playing:boolean;reduced:boolean;detail:'full'|'eyes';size:number;view:readonly [number,number] }
const OrbRenderer=forwardRef<RendererHandle,RendererProps>((props,ref)=>{
  const host=useRef<HTMLSpanElement>(null),live=useRef(props),canvas=useRef<HTMLCanvasElement|null>(null),dirty=useRef(true);
  const [supported,setSupported]=useState(true);
  useEffect(()=>{live.current=props;dirty.current=true;},[props]);
  useImperativeHandle(ref,()=>({canvas:()=>canvas.current}),[]);
  useEffect(()=>{
    const element=host.current;if(!element)return;
    let renderer:THREE.WebGLRenderer;
    try{renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});}catch{setSupported(false);return;}
    canvas.current=renderer.domElement;renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
    element.appendChild(renderer.domElement);
    const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(34,1,0.1,30);camera.position.set(0,0.05,5.55);
    const root=new THREE.Group();scene.add(root);
    let c=live.current.config,shape=c.shape.id,depth=c.shape.depth,bodyColor=c.material.color;
    const soft=createMatcapBodyMaterial(c.material.color),flat=createBodyMaterial(c.material.color,'flat'),undercoat=createBodyMaterial(c.material.color,'fur');
    let rubber:THREE.MeshMatcapMaterial|undefined,mask:EyeCutoutMask|undefined,fur:FurSurface|undefined;
    const silicone=()=>{if(!rubber){rubber=createSiliconeBodyMaterial(live.current.config.material.color);mask=new EyeCutoutMask(live.current.size<64?128:512);rubber.userData.eyeMask.value=mask.texture;}return rubber;};
    const body=new THREE.Mesh(createBodyGeometry(depth,shape),flat);root.add(body);updateBodyGeometryColor(body.geometry,c.material.color);
    const face=new SurfaceFace(eyeColor(c.material.color),shape),pupils=new SurfaceFace('#08090b',shape),highlights=new SurfaceFace('#ffffff',shape);root.add(face.group,pupils.group,highlights.group);
    let adornments=createAccessories(c),adornmentKey=JSON.stringify([hasBeret(c),hasRoundGlasses(c),shape,depth,c.face.style,c.face.spacing,c.material.id,c.material.color,c.accessories]);root.add(adornments.group);
    const key=new THREE.DirectionalLight(0xfff5ff,1.1);key.position.set(-3,5,5);scene.add(key);
    const fill=new THREE.DirectionalLight(0xe7d5ff,0.35);fill.position.set(4,1,2);scene.add(fill);scene.add(new THREE.HemisphereLight(0xffffff,0x5a486b,0.75));
    let environment:THREE.WebGLRenderTarget|undefined;
    const env=()=>{if(!environment){const p=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment();environment=p.fromScene(room,0.04);room.dispose();p.dispose();}return environment.texture;};
    const shadowTexture=createContactShadowTexture(),shadowGeometry=new THREE.PlaneGeometry(3.9,2.4),shadowMaterial=new THREE.MeshBasicMaterial({color:0x34234d,map:shadowTexture,transparent:true,opacity:0.12,depthWrite:false,toneMapped:false});
    const shadow=new THREE.Mesh(shadowGeometry,shadowMaterial);shadow.rotation.x=-Math.PI/2;shadow.position.set(0.18,-1.53,0);scene.add(shadow);
    const resize=()=>{const b=element.getBoundingClientRect();if(!b.width||!b.height)return;renderer.setSize(b.width,b.height);camera.aspect=b.width/b.height;camera.updateProjectionMatrix();dirty.current=true;};
    const observer=new ResizeObserver(resize);observer.observe(element);resize();
    let visible=true;const intersection=new IntersectionObserver(e=>{visible=e[0].isIntersecting;if(visible)dirty.current=true;});intersection.observe(element);
    let last=performance.now(),raf=0,time=0,transition=1,faceKey='',from:FacePose|undefined,to:FacePose|undefined,sampled:FacePose|undefined,pupilPose:FacePose|undefined,pupilFrom:FacePose|undefined,pupilTo:FacePose|undefined,highlightPose:FacePose|undefined,highlightFrom:FacePose|undefined,highlightTo:FacePose|undefined,yaw=live.current.view[0],pitch=live.current.view[1],viewYaw=yaw,viewPitch=pitch;
    const frame=(now:number)=>{
      raf=requestAnimationFrame(frame);if(!visible||document.hidden){last=now;return;}
      const p=live.current,dt=Math.min((now-last)/1000,0.05);last=now;c=p.config;
      if(!dirty.current&&(!p.playing||p.reduced))return;
      if(p.playing&&!p.reduced)time+=dt;
      camera.position.z=5.55/accessorySceneScale(c);
      const rebuilt=shape!==c.shape.id||depth!==c.shape.depth;
      if(rebuilt){shape=c.shape.id;depth=c.shape.depth;body.geometry.dispose();body.geometry=createBodyGeometry(depth,shape);face.setShape(shape);pupils.setShape(shape);highlights.setShape(shape);updateBodyGeometryColor(body.geometry,c.material.color);}
      const nextKey=JSON.stringify([c.face.style,p.expression,c.face.spacing,c.face.style==='symbols'?p.pose.eyeGlyphs:undefined]);
      if(nextKey!==faceKey){faceKey=nextKey;const compiled=compileFace(c.face.style,p.expression,c.face.spacing,p.pose.eyeGlyphs);
        from=sampled??compiled.face;to=compiled.face;pupilFrom=pupilPose??compiled.pupils;pupilTo=compiled.pupils;highlightFrom=highlightPose??compiled.highlights;highlightTo=compiled.highlights;transition=p.playing&&!p.reduced?0:1;}
      transition=Math.min(1,transition+dt/0.32);sampled=transition===1?to!:blendFace(from!,to!,1-(1-transition)**4);
      pupilPose=transition===1?pupilTo!:blendFace(pupilFrom!,pupilTo!,1-(1-transition)**4);highlightPose=transition===1?highlightTo!:blendFace(highlightFrom!,highlightTo!,1-(1-transition)**4);
      const furry=c.material.id==='fur',carved=c.material.id==='silicone'&&c.face.style!=='character',actor=c.face.style==='character';
      body.material=furry?undercoat:c.material.id==='silicone'?silicone():c.material.id==='soft'?soft:flat;
      updateBodyMaterial(body.material,c.material.color);if(bodyColor!==c.material.color||rebuilt){bodyColor=c.material.color;updateBodyGeometryColor(body.geometry,c.material.color);}
      renderer.toneMapping=c.material.id==='flat'?THREE.NoToneMapping:THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
      const palette=characterColors(c.material.color),ink=actor?palette.detail:furry?furFaceColor(c.material.color):eyeColor(c.material.color);
      face.material.color.set(ink);face.setEyeColor(actor?palette.eye:ink);face.setRaised(furry);face.setRecessed(carved);
      face.setThinEyes(furry&&actor?FUR_CHARACTER_EYE_LAYERS.white:undefined);
      face.setSmoothEyes(furry&&c.face.style==='bars');
      face.group.position.z=furry&&!actor&&c.face.style!=='bars'?0.078:0;
      if(carved)face.setRecessField(mask!.field,mask!.resolution);
      const styled=fitFace(animateStyledFace(sampled!,c.face.style,p.expression,p.pose,p.detail),shape);
      const motion=styledMotion(c.face.style,p.pose,p.expression);
      face.update(styled,depth,motion.blink,motion,p.expression);
      if(mask&&rubber){mask.update(styled,motion.blink,motion,p.expression);rubber.userData.eyeCutout.value=carved?1:0;}
      pupils.group.visible=actor;pupils.group.position.z=furry?0:0.018;highlights.group.visible=actor;highlights.group.position.z=furry?0.2:0.04;
      if(actor&&pupilPose){pupils.material.color.set(palette.pupil);pupils.setEyeColor(palette.pupil);highlights.material.color.set(palette.highlight);highlights.setEyeColor(palette.highlight);pupils.setRaised(furry);pupils.setThinEyes(furry?FUR_CHARACTER_EYE_LAYERS.pupil:undefined);pupils.update(fitFace(animatePupils(pupilPose,p.pose,p.expression),shape),depth,motion.blink,motion,p.expression);highlights.setRaised(furry);highlights.update(fitFace(animateStyledFace(highlightPose!,c.face.style,p.expression,p.pose,p.detail),shape),depth,motion.blink,motion,p.expression);}
      if(furry&&!fur){fur=new FurSurface(body.geometry,c.material.color,{density:0.72},p.size);root.add(fur.mesh);}
      if(fur){fur.mesh.visible=furry;if(furry){fur.setEyeGroom(actor?styled:undefined,motion,p.expression);fur.update(body.geometry,c.material.color,{density:0.72},time,rebuilt);}}
      scene.environment=furry?env():null;
      const nextAdornments=JSON.stringify([hasBeret(c),hasRoundGlasses(c),shape,depth,c.face.style,c.face.spacing,c.material.id,c.material.color,c.accessories]);
      if(nextAdornments!==adornmentKey){root.remove(adornments.group);adornments.dispose();adornments=createAccessories(c);root.add(adornments.group);adornmentKey=nextAdornments;}
      if(p.reduced||(!p.playing&&(viewYaw!==p.view[0]||viewPitch!==p.view[1]))){yaw=p.view[0];pitch=p.view[1];}else if(p.playing){const s=1-Math.exp(-dt*9);yaw+=(p.view[0]+p.gaze[0]*0.6-yaw)*s;pitch+=(p.view[1]+p.gaze[1]*0.3-pitch)*s;}
      viewYaw=p.view[0];viewPitch=p.view[1];
      root.rotation.set(pitch+motion.pitch,yaw+motion.yaw+motion.spin,motion.roll);root.position.set(motion.x,motion.y+0.07,0);root.scale.set(motion.sx,motion.sy,1);
      shadow.visible=p.size>=160;shadow.position.x=0.18+p.pose.x;
      const ds=renderer.domElement.dataset;ds.shape=shape;ds.material=c.material.id;ds.faceStyle=c.face.style;ds.expression=p.expression;ds.yaw=root.rotation.y.toFixed(4);ds.pitch=root.rotation.x.toFixed(4);ds.roll=root.rotation.z.toFixed(4);ds.materialCharacter=c.material.character;ds.hat=hasBeret(c)?'beret':'none';ds.glasses=hasRoundGlasses(c)?'round':'none';ds.bowTie=hasBowTie(c)?'classic':'none';ds.pipe=hasPipe(c)?'classic':'none';ds.headphones=hasHeadphones(c)?'over-ear':'none';ds.hands=c.accessories?.hands??'none';ds.faceRelief=carved?'carved':furry?(actor?'thin-eyes':'raised'):'flat';
      renderer.render(scene,camera);dirty.current=transition<1;
    };
    raf=requestAnimationFrame(frame);
    return()=>{cancelAnimationFrame(raf);observer.disconnect();intersection.disconnect();root.remove(adornments.group);adornments.dispose();body.geometry.dispose();soft.dispose();flat.dispose();undercoat.dispose();rubber?.dispose();mask?.dispose();face.dispose();pupils.dispose();highlights.dispose();fur?.dispose();shadowTexture.dispose();shadowGeometry.dispose();shadowMaterial.dispose();environment?.dispose();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();canvas.current=null;};
  },[]);
  return <span ref={host} className="orb-renderer" style={{position:"absolute",inset:0,width:"100%",height:"100%"}} data-supported={supported}>{!supported&&<OrbSvg config={props.config} size={props.size} pose={props.pose} expression={props.expression} detail={props.detail}/>}</span>;
});
export default OrbRenderer;
