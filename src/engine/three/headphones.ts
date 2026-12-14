import * as THREE from 'three';
import { headphones } from '../../core/accessories';
import { accessorySettings,type OrbConfig } from '../../core/catalog';
import { SHAPES } from '../core/shapes';

/** A centered headset with a direct depth offset and uniform assembly scaling. */
export function createHeadphones(config: OrbConfig) {
  const settings=accessorySettings(config);
  const layout=headphones({...config,accessories:{...config.accessories,headphonesSize:1,headphonesY:0}});if(!layout)return undefined;
  const group=new THREE.Group();group.name='headphones';
  const geometries:THREE.BufferGeometry[]=[],materials:THREE.Material[]=[];
  const shell=new THREE.MeshPhysicalMaterial({color:layout.color,roughness:0.57,metalness:0,specularIntensity:0.4});
  const cushion=new THREE.MeshStandardMaterial({color:layout.color,roughness:0.94,metalness:0});
  materials.push(shell,cushion);
  const unit=0.035,center=(layout.cups[0][0]+layout.cups[1][0])/2,cy=52;
  const oval=(rx:number,ry:number,rz:number)=>{
    const geometry=new THREE.SphereGeometry(1,48,32);
    geometry.scale(rx*unit,ry*unit,rz*unit);geometries.push(geometry);return geometry;
  };
  layout.cups.forEach(([x,y],i)=>{
    const side=i===0?'left':'right',inward=i===0?1:-1;
    const pad=new THREE.Mesh(oval(layout.width*0.35,layout.height*0.84,2.9),cushion);
    pad.name=`headphones_cushion_${side}`;pad.position.set((x-center+inward*layout.width*0.73)*unit,(cy-y)*unit,-0.025);
    const cup=new THREE.Mesh(oval(layout.width,layout.height,3.8),shell);
    cup.name=`headphones_cup_${side}`;cup.position.set((x-center)*unit,(cy-y)*unit,0);group.add(pad,cup);
  });
  const radius=layout.weight*unit/2,half=(layout.cups[1][0]-layout.cups[0][0])/2,end=layout.band[0][1];
  let rise=end-Math.min(...layout.band.map(p=>p[1]));
  // A smooth crown clears the head's middle plane, independently of the front face.
  const exponent=config.shape.id==='pillow'||config.shape.id==='u'?2.6:2.2;
  const padding=(Math.SQRT2*radius+(config.material.id==='fur'?0.05:0.01))/unit;
  if(!layout.compact){
    for(const [x,y] of SHAPES[config.shape.id].points)if(y<end){
      const ratio=Math.abs((x-center)/half);if(ratio>=1)continue;
      const arc=Math.pow(Math.max(1e-6,1-Math.pow(ratio,exponent)),1/exponent);
      rise=Math.max(rise,(end-y+padding)/arc);
    }
  }
  const points=layout.compact?layout.band.map(([x,y])=>new THREE.Vector3((x-center)*unit,(cy-y)*unit,0)):Array.from({length:97},(_,i)=>{
    const angle=Math.PI-i/96*Math.PI,c=Math.cos(angle);
    return new THREE.Vector3(half*Math.sign(c)*Math.pow(Math.abs(c),2/exponent)*unit,(cy-end+rise*Math.pow(Math.sin(angle),2/exponent))*unit,0);
  });
  const curve=new THREE.CatmullRomCurve3(points);
  const bandGeometry=new THREE.TubeGeometry(curve,160,radius,16,false);
  const band=new THREE.Mesh(bandGeometry,shell);band.name='headphones_band';group.add(band);geometries.push(bandGeometry);
  // Keep depth under the user's control; let the body naturally occlude rear or small headsets.
  group.position.set((center-50)*unit,(50-cy-settings.headphonesY)*unit,0.04+settings.headphonesZ*unit);
  group.scale.setScalar(settings.headphonesSize);
  return {group,geometries,materials};
}
