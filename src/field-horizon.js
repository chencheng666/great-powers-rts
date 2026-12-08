import * as THREE from 'three';

// 边界外只绘制远景，不参与拾取、行走、视野或经济模拟。
export function fieldHorizon(world, map, track) {
  const sea = !!(map.water || map.islands || map.snowToSea);
  const geometry = track(new THREE.PlaneGeometry(world.width+16000,world.height+16000));
  geometry.rotateX(-Math.PI/2);
  const material = track(new THREE.ShaderMaterial({
    uniforms:{size:{value:new THREE.Vector2(world.width,world.height)},clock:{value:0},
      base:{value:new THREE.Color(map.future?'#272737':sea?'#23404b':'#40493d')},
      haze:{value:new THREE.Color(map.future?'#363843':'#a2bdc6')},water:{value:sea?1:0}},
    vertexShader:`varying vec2 ground;
      void main(){vec4 p=modelMatrix*vec4(position,1.);ground=p.xz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`uniform vec2 size;uniform float water,clock;uniform vec3 base,haze;varying vec2 ground;
      void main(){
        vec2 beyond=max(-ground,ground-size);
        float edge=max(beyond.x,beyond.y);
        if(edge<0.)discard;
        float wave=sin(ground.y*.12+sin(ground.x*.015+clock*.3)*1.8+clock)*.5+.5;
        vec3 nearColor=base*(.88+.12*wave*water);
        vec3 farColor=mix(nearColor,haze,smoothstep(80.,3800.,edge));
        gl_FragColor=vec4(farColor,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  const mesh = new THREE.Mesh(geometry,material);
  mesh.position.set(world.width/2,-2,world.height/2);mesh.name='现场远景';return mesh;
}
