import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { formaGeometry } from './forma-world.js';
import { landscapeMaterials } from './terrain-materials.js';

export function createRockLandform(variant=0, climate='temperate'){
  const name = climate==='lunar' ? 'stone-basalt' : variant ? 'stone-spur' : climate==='cold' ? 'stone-snow' : 'stone-shelf';
  const core = formaGeometry(name);
  if (climate === 'lunar') { core.computeBoundingBox(); return core; }
  // 两片碎石共用主岩体的纹理、实例和可见性。小片只向基底外延伸，保持原有接地高度。
  const parts = [core];
  for (let i = 0; i < 2; i++) {
    const chip = new THREE.IcosahedronGeometry(1);
    chip.setIndex(Array.from({length:chip.attributes.position.count},(_,n)=>n));
    chip.scale(.24-i*.09,.135-i*.06,.19-i*.045).rotateY(.36+i);
    chip.computeBoundingBox();
    const angle = (variant ? -.6 : .57) + i*.71;
    chip.translate(Math.cos(angle)*.70,-chip.boundingBox.min.y,Math.sin(angle)*.70);
    parts.push(chip);
  }
  const geometry = mergeGeometries(parts, false);
  geometry.userData.forma = name;
  parts.forEach(part => part.dispose());
  geometry.computeBoundingBox();
  return geometry;
}
export function createRockMaterial(cold=false){
  const textures=landscapeMaterials();
  const material=new THREE.MeshStandardMaterial({name:'风化岩体',color:0xffffff,roughness:.91,metalness:0});
  material.onBeforeCompile=shader=>{
    shader.uniforms.rockColor={value:textures.albedo};shader.uniforms.rockSurface={value:textures.surface};
    shader.vertexShader='varying vec3 vRockLocal;varying vec3 vRockNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRockLocal=position;vRockNormal=normal;');
    shader.fragmentShader=`varying vec3 vRockLocal;varying vec3 vRockNormal;uniform highp sampler2DArray rockColor;uniform highp sampler2DArray rockSurface;
vec4 rockSample(highp sampler2DArray tex,vec3 p,vec3 w){return texture(tex,vec3(p.zy,2.0))*w.x+texture(tex,vec3(p.xz,2.0))*w.y+texture(tex,vec3(p.xy,2.0))*w.z;}
${shader.fragmentShader}`.replace('#include <map_fragment>',`#include <map_fragment>
vec3 rockWeight=pow(abs(normalize(vRockNormal)),vec3(4.0));rockWeight/=dot(rockWeight,vec3(1.0));
vec4 rockTex=rockSample(rockColor,vRockLocal*.76,rockWeight);
rockTex.rgb=mix(rockTex.rgb,vec3(dot(rockTex.rgb,vec3(.2126,.7152,.0722))),.45);
rockTex.rgb=mix(vec3(.18,.20,.21),rockTex.rgb,.65)*1.2;
float upRock=normalize(vRockNormal).y;
float cap=smoothstep(.3,.84,upRock)*smoothstep(.11,.58,vRockLocal.y+.21*rockTex.g);
float moss=smoothstep(.22,.76,upRock)*(1.-smoothstep(.08,.53,vRockLocal.y))*.45;
rockTex.rgb*=mix(.59,1.12,smoothstep(.0,.38,vRockLocal.y));
rockTex.rgb=mix(rockTex.rgb,${cold?'vec3(.62,.75,.83),cap*.86':'vec3(.087,.153,.045),moss'});
diffuseColor.rgb=rockTex.rgb*${cold?'vec3(.93,1.0,1.04)':'vec3(.9,.94,.92)'};`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>\nvec4 rockDetail=rockSample(rockSurface,vRockLocal*.76,rockWeight);roughnessFactor=clamp(rockDetail.b-.16*(1.-smoothstep(.0,.25,vRockLocal.y)),.5,1.0);`)
    .replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=mix(1.0,rockDetail.a,.5);');
  };
  material.customProgramCacheKey=()=>`三平面风化岩体:2:${cold}`;return material;
}
