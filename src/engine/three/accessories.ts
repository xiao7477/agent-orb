import * as THREE from 'three';
import { hasBeret,accessorySettings,type OrbConfig } from '../../core/catalog';
import { hatTop } from '../../core/layout';
import { roundGlasses,bowTie,accessoryColors } from '../../core/accessories';
import { surfaceZ } from './geometry';
import { createBowCloth } from './bowCloth';
import { createBowGlass } from './bowGlass';
import { createSmallPipe } from './pipe';
import { createHeadphones } from './headphones';
import { createBallHands } from './hands';
import { createBook } from './book';

/** Global accessories share the body's transform and remain independent of its material. */
export function createAccessories(config: OrbConfig) {
  const group = new THREE.Group(); group.name = 'Agent_global_accessories';
  const geometries: THREE.BufferGeometry[] = [], materials: THREE.Material[] = [],textures:THREE.Texture[]=[];
  const settings=accessorySettings(config),colors=accessoryColors(config);
  if (hasBeret(config)) {
    const mount=new THREE.Group();mount.name='beret_mount';
    const material = new THREE.MeshStandardMaterial({color:colors.hat,roughness:0.9,metalness:0});materials.push(material);
    const top = (50-hatTop(config.shape.id))*0.035;
    const hat = new THREE.Mesh(new THREE.SphereGeometry(0.86,40,20),material);
    hat.name = 'beret_body'; hat.position.set(-0.06,-0.12,0.12); hat.scale.set(1,0.22,0.72); hat.rotation.z = 0.19;
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.075,16,12),material);
    tip.name = 'beret_tip'; tip.position.set(-0.14,0.12,0.12);mount.add(hat,tip);mount.position.set(settings.hatX*0.035,top-settings.hatY*0.035,0);mount.scale.setScalar(settings.hatSize);group.add(mount);geometries.push(hat.geometry,tip.geometry);
  }
  const glasses=roundGlasses(config);
  if(glasses) {
    const frames=new THREE.Group();frames.name='round_glasses';
    const material=new THREE.MeshStandardMaterial({color:glasses.color,roughness:0.48,metalness:0.08});materials.push(material);
    const clearance=config.material.id==='fur'?0.16:0.085;
    glasses.strokes.forEach((stroke,i)=>{
      const points=stroke.points.map(([px,py])=>{
        const x=(px-50)*0.035,y=(50-py)*0.035;
        return new THREE.Vector3(x,y,0);
      });
      const ring=i<2;
      if(ring)points.pop();
      const curve=new THREE.CatmullRomCurve3(points,ring);
      const geometry=new THREE.TubeGeometry(curve,ring?64:32,stroke.weight*0.035/2,8,ring);
      const mesh=new THREE.Mesh(geometry,material);mesh.name=ring?`glasses_ring_${i}`:'glasses_bridge';frames.add(mesh);geometries.push(geometry);
    });
    // Keep both rings and the bridge in one forward-facing plane, just clear of the face.
    const frameMeshes=frames.children as THREE.Mesh[];
    let mountDepth=0;
    for(const mesh of frameMeshes){
      const p=mesh.geometry.getAttribute('position');
      for(let i=0;i<p.count;i++)mountDepth=Math.max(mountDepth,surfaceZ(p.getX(i),p.getY(i),config.shape.depth,config.shape.id)+clearance-p.getZ(i));
    }
    for(const mesh of frameMeshes)mesh.geometry.translate(0,0,mountDepth);
    group.add(frames);
  }
  const bow=bowTie(config);
  if(bow) {
    const mount=new THREE.Group();mount.name='bow_tie';
    const cloth=config.material.id==='fur'?createBowCloth(bow.color):undefined;
    const glass=config.material.id==='soft';
    const material=cloth?.material??(glass?createBowGlass(bow.color):new THREE.MeshStandardMaterial({color:bow.color,roughness:0.86,metalness:0}));materials.push(material);if(cloth)textures.push(...cloth.textures);
    const center=bow.pieces[2].center;
    const clearance=config.material.id==='fur'?0.14:0.04;
    const base=surfaceZ((center[0]-50)*0.035,(50-center[1])*0.035,config.shape.depth,config.shape.id)+clearance;
    for(const piece of bow.pieces){
      const points: number[]=[],indices: number[]=[],uvs:number[]=[],edges:number[]=[];
      const knot=piece.name==='knot',segments=knot?piece.points.length:64,rings=knot?32:64,relief=(knot?0.0225:0.065)*bow.scale;
      const add=(px:number,py:number,height:number,edge=0)=>{
        const x=(px-50)*0.035,y=(50-py)*0.035;
        // Mount the whole tie on a shared forward-facing plane.
        points.push(x,y,base+height);
        uvs.push((px-center[0])/bow.scale/5,(center[1]-py)/bow.scale/5);edges.push(edge);
      };
      if(!knot){
        // Loft rounded cross-sections along the wing, avoiding a triangular radial ridge.
        const xs=piece.points.map(p=>p[0]),ys=piece.points.map(p=>p[1]);
        const left=Math.min(...xs),right=Math.max(...xs),mid=(left+right)/2,half=(right-left)/2;
        const maxHeight=(Math.max(...ys)-Math.min(...ys))/2;
        add(left,piece.center[1],0,1);
        for(let ring=1;ring<rings;ring++){
          const px=mid-half*Math.cos(ring/rings*Math.PI),crossings:number[]=[];
          for(let i=0;i<piece.points.length;i++){
            const a=piece.points[i],b=piece.points[(i+1)%piece.points.length];
            if((a[0]>px)===(b[0]>px))continue;
            crossings.push(a[1]+(px-a[0])/(b[0]-a[0])*(b[1]-a[1]));
          }
          const low=Math.min(...crossings),high=Math.max(...crossings),cy=(low+high)/2,h=(high-low)/2;
          const dome=Math.sqrt(Math.max(0,1-((px-mid)/half)**2));
          const radius=relief*Math.pow(h/maxHeight,0.3)*dome;
          for(let j=0;j<segments;j++){
            const angle=j/segments*Math.PI*2;
            add(px,cy+h*Math.sin(angle),radius*(1+Math.cos(angle)),Math.max(Math.abs(Math.sin(angle)),((px-mid)/half)**2));
          }
        }
        const end=points.length/3;add(right,piece.center[1],0,1);
        for(let j=0;j<segments;j++){
          const next=(j+1)%segments;indices.push(0,1+next,1+j);
          for(let ring=0;ring<rings-2;ring++){
            const a=1+ring*segments+j,b=1+ring*segments+next,c=a+segments,d=b+segments;
            indices.push(a,b,c,b,d,c);
          }
          const last=1+(rings-2)*segments;indices.push(end,last+j,last+next);
        }
      }else{
        add(piece.center[0],piece.center[1],relief*2);
        for(let ring=1;ring<rings;ring++){
          const angle=ring/rings*Math.PI,r=Math.sin(angle);
          for(const [px,py] of piece.points)add(piece.center[0]+(px-piece.center[0])*r,piece.center[1]+(py-piece.center[1])*r,relief*(1+Math.cos(angle)),r);
        }
        const back=points.length/3;add(piece.center[0],piece.center[1],0);
        for(let j=0;j<segments;j++){
          const next=(j+1)%segments;indices.push(0,1+j,1+next);
          for(let ring=0;ring<rings-2;ring++){const a=1+ring*segments+j,b=1+ring*segments+next,c=a+segments,d=b+segments;indices.push(a,c,b,b,c,d);}
          const last=1+(rings-2)*segments;indices.push(last+j,back,last+next);
        }
      }
      const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3));if(cloth)geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));if(glass)geometry.setAttribute('bowEdge',new THREE.Float32BufferAttribute(edges,1));geometry.setIndex(indices);geometry.computeVertexNormals();
      const mesh=new THREE.Mesh(geometry,material);mesh.name=`bow_${piece.name}`;if(glass)mesh.renderOrder=piece.name==='knot'?2:1;mount.add(mesh);geometries.push(geometry);
    }
    // Shift all three parts together just enough to clear the body.
    let standOff=0;
    const bowMeshes=mount.children as THREE.Mesh[];
    for(const mesh of bowMeshes){
      const p=mesh.geometry.getAttribute('position');
      for(let i=0;i<p.count;i++)standOff=Math.max(standOff,surfaceZ(p.getX(i),p.getY(i),config.shape.depth,config.shape.id)+clearance-p.getZ(i));
    }
    if(standOff>0)for(const mesh of bowMeshes)mesh.geometry.translate(0,0,standOff+0.0001);
    group.add(mount);
  }
  const pipe=createSmallPipe(config);if(pipe){group.add(pipe.group);geometries.push(...pipe.geometries);materials.push(...pipe.materials);}
  const headset=createHeadphones(config);if(headset){group.add(headset.group);geometries.push(...headset.geometries);materials.push(...headset.materials);}
  const hands=createBallHands(config);if(hands){group.add(hands.group);geometries.push(...hands.geometries);materials.push(...hands.materials);}
  const book=createBook(config);if(book){group.add(book.group);geometries.push(...book.geometries);materials.push(...book.materials);}
  return {group,dispose:()=>{geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());}};
}
