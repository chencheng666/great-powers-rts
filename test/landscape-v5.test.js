import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { landscapeDetail, finishLandscape, landscapeWeather } from '../src/terrain-materials.js';
import { createOceanSurface, updateOceanReflection } from '../src/ocean-surface.js';
import { outdoorPanorama } from '../src/battle-lighting.js';
import { fieldHorizon } from '../src/field-horizon.js';
import { proceduralTreeGeometry } from '../src/battle-surfaces.js';
import { createRockLandform } from '../src/rock-landforms.js';
import { releaseBattleResources } from '../src/battle-resource-release.js';

const world = {width:1200,height:800};
const map = {water:{x1:320,x2:980,y1:0,y2:800},world};
const game = {map,world};

test('风纹斜率双向均衡，纹理只缓存一张，地表与水面共享时钟但不跨局串色', () => {
  const detail = landscapeDetail();
  assert.equal(detail.image.data.byteLength, 65536);
  assert.equal(detail.generateMipmaps, true);
  assert.equal(detail.wrapS, THREE.RepeatWrapping);
  assert.equal(detail.wrapT, THREE.RepeatWrapping);
  for (let i=0;i<4;i++) {
    const plane=detail.image.data.filter((_,j)=>j%4===i);
    assert.ok(new Set(plane).size>150);
    if (i<2) assert.ok(Math.abs(plane.reduce((a,b)=>a+b,0)/plane.length-127.5)<.1);
  }
  const ground=finishLandscape(new THREE.MeshStandardMaterial(),{game,roadMask:new THREE.Texture()});
  const ocean=createOceanSurface(game);
  const a=ground.userData.landscapeUniforms, b=ocean.material.userData.landscapeUniforms;
  const c=landscapeWeather({map,world});
  assert.equal(a.geoDetailMap.value,detail);
  assert.equal(a.geoTime,b.geoTime);
  assert.equal(a.geoDetailMap,b.geoDetailMap);
  assert.equal(a.geoSkyTint,b.geoSkyTint);
  a.geoTime.value=49;
  a.geoSkyTint.value.set('#f0e0d4');
  assert.equal(c.geoTime.value,0);
  assert.equal(c.geoSkyTint.value.getHex(),0xffffff);
  const scene=new THREE.Scene();
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(),ground),new THREE.Mesh(new THREE.PlaneGeometry(),ocean.material));
  const horizon=fieldHorizon(world,map,x=>x,a.geoSkyTint);
  assert.equal(horizon.material.uniforms.skyTint,a.geoSkyTint);
  scene.add(horizon);
  let released=0;
  const count=()=>released++;
  detail.addEventListener('dispose',count);
  releaseBattleResources(scene);
  detail.removeEventListener('dispose',count);
  assert.equal(released,1);
  ocean.fallback.dispose();
});

test('天空环境图采样方向与经纬坐标一致，冷地有雪光，月面远景不绑定风纹与海岸', () => {
  const sky=outdoorPanorama(),cold=outdoorPanorama({cold:true}),moon=outdoorPanorama({future:true});
  const blue=(tex,up)=>THREE.DataUtils.fromHalfFloat(tex.image.data[(up?tex.image.height-1:0)*tex.image.width*4+2]);
  assert.ok(blue(sky,true)>blue(sky,false)*2);
  assert.ok(blue(cold,false)>blue(sky,false));
  assert.ok(blue(moon,true)<.01);
  const mesh=fieldHorizon(world,{future:true},x=>x);
  assert.equal(mesh.material.uniforms.grain,undefined);
  assert.equal(mesh.material.uniforms.coast,undefined);
  mesh.material.dispose(); mesh.geometry.dispose();
  [sky,cold,moon].forEach(tex=>tex.dispose());
});

test('镜面投影只变换一次世界坐标，低画质与高负载不触发镜面重绘', () => {
  const ocean=createOceanSurface(game);
  const worldToUV=new THREE.Matrix4().makeScale(.35,.23,.41);
  const mirrorWorld=new THREE.Matrix4().makeRotationX(-Math.PI/2).setPosition(600,.8,400);
  const textureMatrix=worldToUV.clone().multiply(mirrorWorld);
  let draws=0;
  const view={
    ocean, quality:'standard', mobileBudget:false, adaptiveRender:{scale:1},
    scene:new THREE.Scene(),entities:new Map(),waterMesh:{visible:true},
    webgl:{shadowMap:{autoUpdate:true},setRenderTarget(){}},
    oceanMirror:{matrixWorld:mirrorWorld,material:{uniforms:{textureMatrix:{value:textureMatrix}}},
      onBeforeRender(){draws++;},getRenderTarget:()=>({texture:ocean.fallback})}
  };
  updateOceanReflection(view,100,2);
  view.quality='high';
  updateOceanReflection(view,200,120);
  assert.equal(draws,0);
  updateOceanReflection(view,300,4);
  updateOceanReflection(view,350,4);
  assert.equal(draws,1);
  assert.ok(ocean.matrix.value.elements.every((v,i)=>Math.abs(worldToUV.elements[i]-v)<1e-8));
  assert.equal(view.webgl.shadowMap.autoUpdate,true);
  assert.equal(view.waterMesh.visible,true);
  ocean.fallback.dispose();ocean.material.dispose();
});

test('树形各有独立轮廓和受风树冠，针叶保留孔隙，风化碎岩合用单一接地网格', () => {
  const widths=new Set(),clock={value:1};
  for (let variant=0;variant<4;variant++) {
    const tree=proceduralTreeGeometry(variant,true,clock);
    const box=new THREE.Box3().setFromObject(tree);
    widths.add((box.max.x-box.min.x).toFixed(2));
    const crown=tree.children[1];
    const shader={uniforms:{},vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader};
    crown.material.onBeforeCompile(shader);
    assert.equal(shader.uniforms.leafTime,clock);
    assert.ok(crown.geometry.index.count/3<=100);
    const alpha=crown.material.map.image.data.filter((_,j)=>j%4===3);
    const coverage=alpha.filter(v=>v>255*crown.material.alphaTest).length/alpha.length;
    assert.ok(coverage>.2&&coverage<.8);
    tree.children.forEach(m=>{m.geometry.dispose();m.material.dispose();});
  }
  assert.equal(widths.size,4);
  for(const climate of ['temperate','cold','lunar']){
    const stone=createRockLandform(0,climate);
    assert.equal(stone.boundingBox.min.y,0);
    assert.ok(stone.index.count/3<=200);
    assert.ok(stone.attributes.position.count===stone.attributes.normal.count);
    assert.equal(stone.groups.length,0);
    stone.dispose();
  }
});
