import * as THREE from 'three';
import { smallPipe } from '../../core/accessories';
import type { OrbConfig } from '../../core/catalog';
import { surfaceZ } from './geometry';

/** Rounded hollow bowl and a single curved stem, with no external assets. */
export function createSmallPipe(config:OrbConfig) {
  const pipe=smallPipe(config);if(!pipe)return undefined;
  const group=new THREE.Group();group.name='small_pipe';
  const geometries:THREE.BufferGeometry[]=[],materials:THREE.Material[]=[];
  const unit=0.035*pipe.scale,clearance=config.material.id==='fur'?0.16:0.075;
  const [bx,by]=pipe.bowl,x=(bx-50)*0.035,y=(50-by)*0.035;
  // Keep the cup in front of the body, including its back wall, rather than burying it.
  const behind=Math.max(...[-4,0,4].flatMap(dx=>[-5,0,5].map(dy=>surfaceZ(x+dx*unit,y+dy*unit,config.shape.depth,config.shape.id))));
  const z=behind+clearance+4*unit;
  const stemPoints=pipe.stem.map(([px,py],i)=>{
    const sx=(px-50)*0.035,sy=(50-py)*0.035,t=i/(pipe.stem.length-1);
    const front=surfaceZ(sx,sy,config.shape.depth,config.shape.id)+clearance;
    return new THREE.Vector3(sx,sy,Math.max(front,THREE.MathUtils.lerp(front,z,t*t)));
  });
  const stemMaterial=new THREE.MeshStandardMaterial({color:pipe.stemColor,roughness:0.62,metalness:0});
  const bowlMaterial=new THREE.MeshStandardMaterial({color:pipe.color,roughness:0.74,metalness:0,vertexColors:true});
  const rimMaterial=new THREE.MeshStandardMaterial({color:pipe.color,roughness:0.65,metalness:0});
  const insideMaterial=new THREE.MeshStandardMaterial({color:'#30251f',roughness:1,metalness:0,side:THREE.DoubleSide});
  materials.push(stemMaterial,bowlMaterial,rimMaterial,insideMaterial);
  const stemGeometry=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stemPoints),64,0.85*unit,12,false);
  const stem=new THREE.Mesh(stemGeometry,stemMaterial);stem.name='pipe_stem';group.add(stem);geometries.push(stemGeometry);
  const tipGeometry=new THREE.SphereGeometry(0.85*unit,16,12);
  const tip=new THREE.Mesh(tipGeometry,stemMaterial);tip.name='pipe_mouthpiece';tip.position.copy(stemPoints[0]);tip.scale.x=1.2;group.add(tip);geometries.push(tipGeometry);
  const cup=new THREE.Group();cup.name='pipe_cup';cup.position.set(x,y,z);cup.rotation.x=0.16;
  // The profile runs from the rounded underside, over the lip, down the inside wall.
  const profile=new THREE.CatmullRomCurve3([[0,-5],[0.8,-4.8],[2.5,-4],[3.65,-2.4],[3.9,1],[4,4.4],[3.85,4.9],[3.55,5.1],[3.3,4.9],[3.1,4.5],[3.05,2],[2.5,-1],[1.5,-2.5],[0,-2.8]].map(([r,h])=>new THREE.Vector3(r,h,0)));
  const bowlGeometry=new THREE.LatheGeometry(profile.getPoints(80).map(p=>new THREE.Vector2(Math.max(0,p.x)*unit,p.y*unit)),64);
  const p=bowlGeometry.getAttribute('position'),n=bowlGeometry.getAttribute('normal'),colors:number[]=[];
  for(let i=0;i<p.count;i++){
    const inward=p.getX(i)*n.getX(i)+p.getZ(i)*n.getZ(i)<-0.05*unit;
    const shade=inward?0.36:1;colors.push(shade,shade,shade);
  }
  bowlGeometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const bowl=new THREE.Mesh(bowlGeometry,bowlMaterial);bowl.name='pipe_bowl';cup.add(bowl);geometries.push(bowlGeometry);
  const rimGeometry=new THREE.TorusGeometry(3.53*unit,0.35*unit,12,64);
  const rim=new THREE.Mesh(rimGeometry,rimMaterial);rim.name='pipe_rim';rim.rotation.x=Math.PI/2;rim.position.y=4.86*unit;cup.add(rim);geometries.push(rimGeometry);
  const cavityGeometry=new THREE.CircleGeometry(2.35*unit,48);
  const cavity=new THREE.Mesh(cavityGeometry,insideMaterial);cavity.name='pipe_cavity';cavity.rotation.x=-Math.PI/2;cavity.position.y=-1.7*unit;cup.add(cavity);geometries.push(cavityGeometry);
  group.add(cup);
  // Turn the bowl slightly toward the viewer while keeping the bite point fixed.
  const pivot=stemPoints[0],outwardAngle=-8*Math.PI/180;
  const turn=new THREE.Matrix4().makeTranslation(pivot.x,pivot.y,pivot.z)
    .multiply(new THREE.Matrix4().makeRotationY(outwardAngle))
    .multiply(new THREE.Matrix4().makeTranslation(-pivot.x,-pivot.y,-pivot.z));
  group.applyMatrix4(turn);
  // Only move forward when the rotated surface would meet the face at an edge position.
  group.updateMatrixWorld(true);
  const vertex=new THREE.Vector3(),minimumGap=config.material.id==='fur'?0.06:0.005;
  let forwardOffset=0;
  group.traverse(object=>{
    if(!(object instanceof THREE.Mesh))return;
    const positions=object.geometry.getAttribute('position');
    for(let i=0;i<positions.count;i++){
      vertex.fromBufferAttribute(positions,i).applyMatrix4(object.matrixWorld);
      forwardOffset=Math.max(forwardOffset,surfaceZ(vertex.x,vertex.y,config.shape.depth,config.shape.id)+minimumGap-vertex.z);
    }
  });
  group.position.z+=forwardOffset;
  return {group,geometries,materials};
}
