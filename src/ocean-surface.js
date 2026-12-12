import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { coastalField, landscapeWeather, landscapeWeatherGLSL } from './terrain-materials.js';
import { oceanWaveGLSL, OCEAN_LEVEL } from './ocean-motion.js';

export function createOceanSurface(game){
  const coast=coastalField(game),time={value:0},strength={value:0},matrix={value:new THREE.Matrix4()},reflection={value:null};
  const size=new THREE.Vector2(game.world.width,game.world.height);
  const material=new THREE.MeshPhysicalMaterial({name:'海岸深度与波浪海面',color:0xffffff,roughness:.26,metalness:0,clearcoat:.35,clearcoatRoughness:.2,envMapIntensity:.55});
  const weather = { ...landscapeWeather(game), oceanCoast: {value: coast.texture} };
  material.userData.landscapeUniforms=weather;
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,weather,{oceanTime:time,oceanSize:{value:size},oceanReflection:reflection,oceanReflectMatrix:matrix,oceanReflectStrength:strength});
    const common=`uniform float oceanTime;uniform sampler2D oceanCoast;uniform vec2 oceanSize;\n${oceanWaveGLSL}`;
    shader.vertexShader=`${common}\nuniform mat4 oceanReflectMatrix;varying vec3 vOceanWorld;varying vec4 vOceanReflect;\n${shader.vertexShader}`.replace('#include <begin_vertex>',`#include <begin_vertex>
vec3 seaWorld=(modelMatrix*vec4(position,1.0)).xyz;
float seaDistance=max(0.0,(.5-texture2D(oceanCoast,seaWorld.xz/oceanSize).r)*1024.0);
transformed.z+=oceanWave(seaWorld.xz,oceanTime,seaDistance).x;
vOceanWorld=(modelMatrix*vec4(transformed,1.0)).xyz;vOceanReflect=oceanReflectMatrix*vec4(vOceanWorld,1.0);`);
    shader.fragmentShader=`${common}\n${landscapeWeatherGLSL}\nuniform sampler2D oceanReflection;uniform float oceanReflectStrength;varying vec3 vOceanWorld;varying vec4 vOceanReflect;\n${shader.fragmentShader}`
    .replace('#include <map_fragment>',`#include <map_fragment>
vec3 coastalSample=texture2D(oceanCoast,vOceanWorld.xz/oceanSize).rgb;
float oceanDistance=(.5-coastalSample.r)*1024.0;
float shoreDistance=max(0.0,oceanDistance);
float waterline=max(0.0,oceanDistance+${game.map.islands?'14.0':'0.0'});
float river=${game.map.snowToSea?'1.0-smoothstep(.67,.84,vOceanWorld.z/oceanSize.y)':'0.0'};
vec2 stream=vOceanWorld.xz-vec2(1.2,5.8)*oceanTime*river;
vec4 fineWater=texture2D(geoDetailMap,stream/vec2(103.,156.)+oceanTime*vec2(.024,-.009));
vec4 broadWater=texture2D(geoDetailMap,mat2(.8,-.6,.6,.8)*stream/vec2(272.,355.)-oceanTime*vec2(.019,.006));
float oceanNoise=.42*fineWater.b+.58*broadWater.b;
float seaDepth=smoothstep(5.0,320.0,shoreDistance+32.0*(broadWater.a-.5));
float barPhase=shoreDistance*.068+coastalSample.g*12.0+coastalSample.b*4.0+broadWater.a*5.0;
float shoal=(.5+.5*cos(barPhase))*(1.0-smoothstep(.8,3.14,fwidth(barPhase)));
shoal*=smoothstep(12.0,38.0,shoreDistance)*(1.0-smoothstep(85.0,230.0,shoreDistance));
vec3 shallow=mix(vec3(.035,.256,.245),vec3(.185,.322,.235),shoal*.79);
vec3 deep=mix(vec3(.009,.049,.099),vec3(.015,.087,.124),coastalSample.b);
vec3 seaColor=mix(shallow,deep,seaDepth);
vec3 currentColor=mix(vec3(.107,.279,.246),vec3(.018,.094,.129),smoothstep(0.,225.,waterline));
seaColor=mix(seaColor,currentColor,river);
${game.map.climate==='cold'?'seaColor*=vec3(.89,.93,1.10);':''}
seaColor*=.80+oceanNoise*.31+.12*broadWater.a;
float caustic=1.0-smoothstep(.0,.065,abs(broadWater.b-fineWater.b));
seaColor+=vec3(.025,.051,.046)*caustic*(1.0-seaDepth)*(.35+.65*shoal);
// 距离沿离岸方向增大，正相位推进的波峰向岸边移动。
float tide=sin(geoTime*1.24+coastalSample.g*6.0);
float crest=waterline*.138+geoTime*1.24+coastalSample.g*6.0+3.6*(broadWater.b-.5);
float foamBand=smoothstep(.76,.99,sin(crest))*(1.0-smoothstep(.75,3.14,fwidth(crest)));
float edgeFoam=1.0-smoothstep(2.,12.,waterline+tide*3.+12.*(oceanNoise-.5));
float foam=max(edgeFoam,foamBand*(1.0-smoothstep(8.,74.,waterline)));
foam*=smoothstep(.25,.60,oceanNoise)*mix(.84,.35,river);
float cloud=cloudShade(vOceanWorld.xz);
diffuseColor.rgb=mix(seaColor,vec3(.67,.80,.80),foam)*mix(vec3(1.07),vec3(.76,.84,.91),cloud);`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
vec3 seaWave=oceanWave(vOceanWorld.xz,oceanTime,shoreDistance);
vec2 ripple=(fineWater.rg-.5)*.134+mat2(.8,.6,-.6,.8)*(broadWater.rg-.5)*.155;
ripple*=mix(1.,.69,river)*mix(.72,1.20,coastalSample.b);
vec3 oceanNormal=normalize(vec3(-seaWave.y+ripple.x,1.0,-seaWave.z+ripple.y));
normal=normalize(mat3(viewMatrix)*oceanNormal);`)
    .replace('#include <clearcoat_normal_fragment_begin>','#include <clearcoat_normal_fragment_begin>\n#ifdef USE_CLEARCOAT\n clearcoatNormal=normal;\n#endif')
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.19+.08*broadWater.a,.65,foam);')
    .replace('#include <opaque_fragment>',`vec3 oceanView=isOrthographic?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):normalize(cameraPosition-vOceanWorld);
float oceanFresnel=.025+.975*pow(1.0-clamp(dot(oceanView,oceanNormal),0.0,1.0),5.0);
vec2 reflectUV=vOceanReflect.xy/max(.0001,vOceanReflect.w)+oceanNormal.xz*.048;
float border=min(min(reflectUV.x,1.-reflectUV.x),min(reflectUV.y,1.-reflectUV.y));
vec3 sky=mix(vec3(.42,.56,.63),vec3(.12,.25,.40),clamp(oceanView.y,0.0,1.0))*geoSkyTint;
vec3 mirror=texture2D(oceanReflection,clamp(reflectUV,vec2(.002),vec2(.998))).rgb;
vec3 reflectedSky=mix(sky,mirror,oceanReflectStrength*smoothstep(0.,.04,border));
outgoingLight=mix(outgoingLight,reflectedSky,oceanFresnel*.76*(1.0-foam));
#include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=> `海岸深度与多尺度海浪:5:${!!game.map.islands}:${!!game.map.snowToSea}:${game.map.climate==='cold'}`;
  // 备用采样纹理保证流畅档也有完整的有效uniform，不依赖首次反射成功。
  const fallback=new THREE.DataTexture(new Uint8Array([63,91,112,255]),1,1);fallback.needsUpdate=true;reflection.value=fallback;
  return{material,time,strength,matrix,reflection,fallback};
}

export function prepareOceanReflection(renderer){
  const plane=new Reflector(new THREE.PlaneGeometry(1,1),{textureWidth:512,textureHeight:512,multisample:0,clipBias:.002});
  plane.rotation.x=-Math.PI/2;plane.position.set(renderer.world.width/2,OCEAN_LEVEL,renderer.world.height/2);plane.visible=false;plane.updateMatrixWorld(true);
  renderer.scene.add(plane);renderer.oceanMirror=plane;
  renderer.track(plane.geometry);renderer.track({dispose:()=>plane.dispose()});
}
export function updateOceanReflection(renderer,now,count){
  const ocean=renderer.ocean;if(!ocean)return;
  const enabled=renderer.quality==='high'&&!renderer.mobileBudget&&renderer.adaptiveRender.scale>.8&&count<120&&!renderer.oceanReflectionFailed;
  ocean.strength.value=enabled?.85:0;
  if(!enabled||now-(renderer.lastOceanReflection??-1000)<120)return;
  const hidden=[];const water=renderer.waterMesh;
  try{
    if(!renderer.oceanMirror)prepareOceanReflection(renderer);
    renderer.scene.updateMatrixWorld(true);
    for(const entry of renderer.entities.values())for(const object of [entry.identity,entry.ring,entry.airShadow])if(object?.visible){hidden.push(object);object.visible=false;}
    for(const batch of renderer.identityBatches?.batches.values()||[])if(batch.mesh.visible){hidden.push(batch.mesh);batch.mesh.visible=false;}
    // 水面自身的泡沫不能再烘进镜面反射。
    for(const layer of [renderer.wakes?.foam, renderer.wakes?.spray])if(layer?.visible){hidden.push(layer);layer.visible=false;}
    water.visible=false;const oldAuto=renderer.webgl.shadowMap.autoUpdate;renderer.webgl.shadowMap.autoUpdate=false;
    try{renderer.oceanMirror.onBeforeRender(renderer.webgl,renderer.scene,renderer.viewCamera);}finally{renderer.webgl.shadowMap.autoUpdate=oldAuto;}
    ocean.reflection.value=renderer.oceanMirror.getRenderTarget().texture;
    // Reflector 输出的矩阵接受镜面局部坐标，海面着色器用世界坐标，故去掉镜面自身的变换。
    ocean.matrix.value.copy(renderer.oceanMirror.matrixWorld).invert()
      .premultiply(renderer.oceanMirror.material.uniforms.textureMatrix.value);
    renderer.lastOceanReflection=now;
  }catch(error){renderer.oceanReflectionFailed=true;ocean.strength.value=0;console.warn('海面反射暂不可用，继续使用波浪与天空反射。',error);}
  finally{if(renderer.oceanMirror)renderer.oceanMirror.visible=false;water.visible=true;hidden.forEach(object=>{object.visible=true;});renderer.webgl.setRenderTarget(null);}
}
