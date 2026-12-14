import * as THREE from 'three';

/** A colored core with a lightly translucent edge, without a refraction render pass. */
export function createBowGlass(color:string) {
  const material=new THREE.MeshPhysicalMaterial({color,roughness:0.4,metalness:0,clearcoat:0.25,clearcoatRoughness:0.45,ior:1.35,transparent:true,depthWrite:false});
  material.name='bow_soft_glass';
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>','#include <common>\nattribute float bowEdge;\nvarying float vBowEdge;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvBowEdge = bowEdge;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>','#include <common>\nvarying float vBowEdge;')
      .replace('#include <opaque_fragment>',`
        float bowRim = smoothstep(0.72, 0.99, vBowEdge);
        float bowFacing = abs(dot(normal, normalize(vViewPosition)));
        float bowGrazing = 1.0 - smoothstep(0.12, 0.55, bowFacing);
        diffuseColor.a *= 1.0 - bowRim * mix(0.32, 0.46, bowGrazing);
        outgoingLight = mix(outgoingLight, vec3(1.0), bowRim * 0.08);
        #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=> 'agent-bow-glass-rim-v1';
  return material;
}
