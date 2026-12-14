import * as THREE from 'three';

/** Small, repeatable over-under weave. Mipmaps keep the threads quiet in small avatars. */
export function createBowCloth(color:string) {
  const size=128,cells=8;
  const heights=new Float32Array(size*size),pigment=new Uint8Array(size*size*4),normals=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=x/size*cells,v=y/size*cells,fx=u-Math.floor(u),fy=v-Math.floor(v);
    const warp=(Math.floor(u)+Math.floor(v))%2===0;
    const cross=Math.pow(Math.sin(Math.PI*(warp?fx:fy)),0.65);
    const along=0.78+0.22*Math.sin(Math.PI*(warp?fy:fx));
    const fiber=Math.sin((warp?fx:fy)*Math.PI*10)*0.035;
    const grain=((Math.imul(x+17,374761393)^Math.imul(y+31,668265263))>>>0)/4294967295;
    const h=cross*along+fiber+grain*0.025,index=y*size+x;
    heights[index]=h;
    const value=Math.round(255*(0.87+cross*0.09+grain*0.035));
    pigment.set([value,value,value,255],index*4);
  }
  const at=(x:number,y:number)=>heights[((y+size)%size)*size+(x+size)%size];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const dx=(at(x+1,y)-at(x-1,y))*1.4,dy=(at(x,y+1)-at(x,y-1))*1.4,length=Math.hypot(dx,dy,1);
    normals.set([Math.round(255*(0.5-dx/length*0.5)),Math.round(255*(0.5-dy/length*0.5)),Math.round(255*(0.5+0.5/length)),255],(y*size+x)*4);
  }
  const weave=new THREE.DataTexture(pigment,size,size,THREE.RGBAFormat),normal=new THREE.DataTexture(normals,size,size,THREE.RGBAFormat);
  weave.colorSpace=THREE.SRGBColorSpace;
  for(const texture of [weave,normal]){texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.anisotropy=4;texture.needsUpdate=true;}
  const material=new THREE.MeshPhysicalMaterial({color,map:weave,normalMap:normal,normalScale:new THREE.Vector2(0.8,0.8),roughness:0.96,metalness:0,sheen:0.4,sheenColor:new THREE.Color(color),sheenRoughness:0.9});
  material.name='bow_woven_cloth';
  return {material,textures:[weave,normal]};
}
