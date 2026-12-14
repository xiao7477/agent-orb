import * as THREE from 'three';
import { ballHands,teachingPointer } from '../../core/accessories';
import { accessorySettings,type OrbConfig } from '../../core/catalog';
import { createBodyMaterial,createMatcapBodyMaterial,createSiliconeBodyMaterial,updateBodyGeometryColor } from './material';
import { FurSurface } from './fur';
import { surfaceZ } from './geometry';

function wandRadius3D(t:number, scale:number):number {
  let r:number;
  if(t<0.05){
    const u=t/0.05;
    r=0.027+0.005*Math.sin(u*Math.PI);
  } else if(t<0.24){
    const u=(t-0.05)/0.19;
    r=0.032-0.003*Math.sin(u*Math.PI)+0.0014*Math.sin(u*Math.PI*4);
  } else if(t<0.28){
    const u=(t-0.24)/0.04;
    r=0.030+0.0038*Math.sin(u*Math.PI);
  } else if(t<0.45){
    const u=(t-0.28)/0.17;
    const s=u*u*(3-2*u);
    r=0.031*(1-s)+0.019*s;
  } else if(t<0.88){
    const u=(t-0.45)/0.43;
    const s=u*u*(3-2*u);
    r=0.019*(1-s)+0.012*s;
  } else {
    const u=(t-0.88)/0.12;
    const s=Math.sqrt(u);
    r=0.012*(1-s)+0.0075*s;
  }
  return r*scale;
}

export function createWandGeometry(curve3D:THREE.CatmullRomCurve3, scale:number, radialSegments=16, tubularSegments=64):THREE.BufferGeometry {
  const points:number[]=[];
  const uvs:number[]=[];
  const indices:number[]=[];
  const tangents:THREE.Vector3[]=[];
  const normals:THREE.Vector3[]=[];
  const binormals:THREE.Vector3[]=[];

  for(let i=0;i<=tubularSegments;i++){
    const t=i/tubularSegments;
    const tangent=curve3D.getTangentAt(t).normalize();
    tangents.push(tangent);
    if(i===0){
      const up=Math.abs(tangent.z)<0.9?new THREE.Vector3(0,0,1):new THREE.Vector3(0,1,0);
      const normal=new THREE.Vector3().crossVectors(tangent,up).normalize();
      const binormal=new THREE.Vector3().crossVectors(tangent,normal).normalize();
      normals.push(normal);
      binormals.push(binormal);
    } else {
      const prevT=tangents[i-1], prevN=normals[i-1], prevB=binormals[i-1];
      const c=prevT.dot(tangent);
      if(c>=0.999999){
        normals.push(prevN.clone());
        binormals.push(prevB.clone());
      } else {
        const axis=new THREE.Vector3().crossVectors(prevT,tangent).normalize();
        const angle=Math.acos(Math.max(-1,Math.min(1,c)));
        const q=new THREE.Quaternion().setFromAxisAngle(axis,angle);
        normals.push(prevN.clone().applyQuaternion(q).normalize());
        binormals.push(prevB.clone().applyQuaternion(q).normalize());
      }
    }
  }

  for(let i=0;i<=tubularSegments;i++){
    const t=i/tubularSegments;
    const center=curve3D.getPointAt(t);
    const radius=wandRadius3D(t,scale);
    const normal=normals[i];
    const binormal=binormals[i];
    for(let j=0;j<=radialSegments;j++){
      const theta=(j/radialSegments)*Math.PI*2;
      const cos=Math.cos(theta), sin=Math.sin(theta);
      points.push(center.x+radius*(cos*normal.x+sin*binormal.x), center.y+radius*(cos*normal.y+sin*binormal.y), center.z+radius*(cos*normal.z+sin*binormal.z));
      uvs.push(j/radialSegments, t);
    }
  }

  for(let i=0;i<tubularSegments;i++){
    for(let j=0;j<radialSegments;j++){
      const a=i*(radialSegments+1)+j, b=(i+1)*(radialSegments+1)+j, c=(i+1)*(radialSegments+1)+(j+1), d=i*(radialSegments+1)+(j+1);
      indices.push(a,b,d);
      indices.push(b,c,d);
    }
  }

  // Rounded base cap at t=0
  const bottomCenter=curve3D.getPointAt(0).clone().sub(tangents[0].clone().multiplyScalar(wandRadius3D(0,scale)*0.4));
  const bottomCenterIndex=points.length/3;
  points.push(bottomCenter.x, bottomCenter.y, bottomCenter.z);
  uvs.push(0.5, 0);
  for(let j=0;j<radialSegments;j++){
    indices.push(bottomCenterIndex, j+1, j);
  }

  // Rounded tip cap at t=1
  const topCenter=curve3D.getPointAt(1).clone().add(tangents[tubularSegments].clone().multiplyScalar(wandRadius3D(1,scale)*0.5));
  const topCenterIndex=points.length/3;
  points.push(topCenter.x, topCenter.y, topCenter.z);
  uvs.push(0.5, 1);
  const topRingStart=tubularSegments*(radialSegments+1);
  for(let j=0;j<radialSegments;j++){
    indices.push(topCenterIndex, topRingStart+j, topRingStart+j+1);
  }

  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Small detached spheres use the character's surface, with independent color and size. */
export function createBallHands(config:OrbConfig) {
  const hands=ballHands(config);if(!hands)return undefined;
  const group=new THREE.Group();group.name='ball_hands';
  const depth=0.14+accessorySettings(config).handsZ*0.035;
  // Bake the ball radius so fur and glass keep the body's material-space scale.
  const geometry=new THREE.SphereGeometry(hands.radius*0.035,40,28),fur=config.material.id==='fur';
  const material=config.material.id==='soft'?createMatcapBodyMaterial(hands.color):config.material.id==='silicone'?createSiliconeBodyMaterial(hands.color):createBodyMaterial(hands.color,fur?'fur':'flat');
  updateBodyGeometryColor(geometry,hands.color);
  const geometries:THREE.BufferGeometry[]=[geometry],materials:THREE.Material[]=[material];
  for(const piece of hands.pieces){
    const mount=new THREE.Group();mount.name=`hand_mount_${piece.side}`;
    mount.position.set((piece.center[0]-50)*0.035,(50-piece.center[1])*0.035,depth);
    const hand=new THREE.Mesh(geometry,material);hand.name=`hand_${piece.side}`;mount.add(hand);
    if(fur){const coat=new FurSurface(geometry,hands.color,{density:0.6},48,false);coat.mesh.name=`hand_fur_${piece.side}`;mount.add(coat.mesh);geometries.push(coat.mesh.geometry);materials.push(coat.mesh.material);}
    group.add(mount);
  }
  const pointer=teachingPointer(config);
  if(pointer){
    const stick=new THREE.Group();stick.name='teaching_pointer';
    const rHand=hands.radius*0.035;
    const hx=(pointer.handCenter[0]-50)*0.035;
    const hy=(50-pointer.handCenter[1])*0.035;
    const hz=depth;
    const path=pointer.curvePoints.map(([x,y],i)=>{
      const t=i/(pointer.curvePoints.length-1);
      const px=(x-50)*0.035, py=(50-y)*0.035;
      const dist=Math.hypot(px-hx, py-hy);
      const u=Math.min(1, Math.max(0, dist/(rHand*1.35)));
      const s=u*u*(3-2*u);
      const zInside=hz-rHand*0.15;
      const bodyFront=surfaceZ(px,py,config.shape.depth,config.shape.id)+0.028;
      const zOutside=Math.max(hz+rHand*1.08, bodyFront)+Math.sin(Math.PI*t)*0.014*pointer.scale;
      const pz=(1-s)*zInside+s*zOutside;
      return new THREE.Vector3(px,py,pz);
    });
    const curve=new THREE.CatmullRomCurve3(path);
    const wood=new THREE.MeshStandardMaterial({color:pointer.color,roughness:0.52,metalness:0.03});
    const wandGeom=createWandGeometry(curve,pointer.scale,16,64);
    const wand=new THREE.Mesh(wandGeom,wood);wand.name='pointer_shaft';
    stick.add(wand);geometries.push(wandGeom);
    materials.push(wood);group.add(stick);
  }
  return {group,geometries,materials};
}
