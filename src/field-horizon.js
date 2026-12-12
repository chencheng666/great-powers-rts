import * as THREE from 'three';
import { coastalField, landscapeDetail } from './terrain-materials.js';

// 外景沿用边界两侧已有的地貌与云图，不添加可探索区域，也不参与拾取和寻路。
export function fieldHorizon(world, map, track, skyTint) {
  const sea = !map.future && !!(map.water || map.islands || map.snowToSea);
  const geometry = track(new THREE.PlaneGeometry(world.width + 16000, world.height + 16000));
  geometry.rotateX(-Math.PI / 2);
  const material = track(new THREE.ShaderMaterial({
    uniforms: {
      size: {value:new THREE.Vector2(world.width,world.height)}, clock: {value:0},
      hazeFar: {value:3800}, haze: {value:new THREE.Color(map.future ? '#363843' : '#a2bdc6')},
      skyTint: skyTint || {value:new THREE.Color(0xffffff)},
      ...(!map.future && {grain: {value:landscapeDetail()}}),
      ...(sea && {coast: {value:coastalField({map,world}).texture}})
    },
    vertexShader:`varying vec2 ground;
      void main(){vec4 p=modelMatrix*vec4(position,1.);ground=p.xz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`uniform vec2 size;uniform float clock;uniform vec3 haze,skyTint;uniform float hazeFar;varying vec2 ground;
      ${map.future ? '' : 'uniform sampler2D grain;'}
      ${sea ? 'uniform sampler2D coast;' : ''}
      void main(){
        vec2 beyond=max(-ground,ground-size);
        float edge=max(beyond.x,beyond.y);
        if(edge<0.)discard;
        ${map.future ? 'vec3 nearColor=vec3(.021,.021,.039);' : `
          vec4 patchColor=texture2D(grain,ground/760.);
          float clouds=texture2D(grain,(ground-clock*vec2(4.6,1.7))/2800.).a;
          vec3 nearColor=mix(vec3(.052,.091,.058),vec3(.153,.167,.090),patchColor.a)*(.72+.5*patchColor.b);
          ${map.climate==='cold'||map.snowToSea ? `nearColor=mix(nearColor,vec3(.46,.56,.61),${map.snowToSea?'1.-smoothstep(.13,.26,ground.y/size.y)':'.65'});` : ''}
          ${sea ? `
            float depth=(.5-texture2D(coast,ground/size).r)*1024.;
            float ocean=smoothstep(-16.,22.,depth);
            float ripples=texture2D(grain,ground/vec2(142.,187.)+clock*vec2(.024,-.009)).b;
            vec3 water=mix(vec3(.045,.155,.137),vec3(.015,.062,.099),smoothstep(0.,270.,depth))*(.76+.45*ripples);
            nearColor=mix(nearColor,water,ocean);
          ` : ''}
          nearColor*=1.07-.30*clouds;`}
        float fade=smoothstep(530.,hazeFar,length(cameraPosition.xz-ground));
        vec3 farColor=nearColor*skyTint;
        gl_FragColor=vec4(farColor,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(vec4(haze,1.)).rgb,max(fade,smoothstep(80.,3800.,edge)));
      }`
  }));
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(world.width/2,-2,world.height/2);
  mesh.name='现场远景';
  return mesh;
}
