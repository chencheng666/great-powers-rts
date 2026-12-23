import { frontShader } from './weather-front.js';
import stoneHeight from './forma-stone-height.json' with {type:'json'};
import { snowSurface, snowColor } from './snow-to-sea.js';
import * as THREE from 'three';
import { islandDistance } from './island-map.js';

const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const hash=(x,y)=>{let h=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263))>>>0;h=Math.imul(h^(h>>>13),1274126177)>>>0;return((h^(h>>>16))>>>0)/4294967295;};
export function landscapeNoise(x,y,period=0){
  const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy,u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);
  const h=(a,b)=>hash(period?((a%period)+period)%period:a,period?((b%period)+period)%period:b);
  return (h(ix,iy)*(1-u)+h(ix+1,iy)*u)*(1-v)+(h(ix,iy+1)*(1-u)+h(ix+1,iy+1)*u)*v;
}
export const geologicalNoiseGLSL=`
float geoHash(vec2 p){uint h=uint(int(p.x))*374761393u+uint(int(p.y))*668265263u;h=(h^(h>>13u))*1274126177u;return float(h^(h>>16u))/4294967295.0;}
float geoNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(geoHash(i),geoHash(i+vec2(1,0)),f.x),mix(geoHash(i+vec2(0,1)),geoHash(i+vec2(1,1)),f.x),f.y);}
float geoFbm(vec2 p){return geoNoise(p)*.57+geoNoise(p*2.03+7.1)*.28+geoNoise(p*4.07+19.3)*.15;}
`;

// 风纹斜率、细碎纹理和大尺度云团共用一张 64 KiB 贴图。
// 斜率在周期边界两侧取样，缩远后 mipmap 自动消除水面和沙地的闪烁。
let detail;
export function landscapeDetail() {
  if (detail) return detail;
  const size = 128, pixels = new Uint8ClampedArray(size * size * 4);
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    const large = landscapeNoise(x / 32 + 5, y / 32 + 13, 4);
    const medium = landscapeNoise(x / 8 + 17, y / 8 + 31, 16);
    const fine = landscapeNoise(x / 2, y / 2, 64);
    const curl = landscapeNoise(x / 4 - medium, y / 4 + large, 32);
    heights[i] = medium * .44 + curl * .35 + fine * .21;
    pixels[4 * i + 2] = 255 * (.39 * medium + .31 * curl + .30 * fine);
    pixels[4 * i + 3] = 255 * (.62 * large + .27 * medium + .11 * curl);
  }
  const sample = (x, y) => heights[((y + size) % size) * size + (x + size) % size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4;
    pixels[i] = 127.5 + 380 * (sample(x - 1, y) - sample(x + 1, y));
    pixels[i + 1] = 127.5 + 380 * (sample(x, y - 1) - sample(x, y + 1));
  }
  detail = new THREE.DataTexture(new Uint8Array(pixels.buffer), size, size);
  detail.name = '风纹、冲刷与云团';
  detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
  detail.magFilter = THREE.LinearFilter;
  detail.minFilter = THREE.LinearMipmapLinearFilter;
  detail.generateMipmaps = true;
  detail.needsUpdate = true;
  return detail;
}

const weatherByGame = new WeakMap();
export function landscapeWeather(game) {
  if (!weatherByGame.has(game)) weatherByGame.set(game, {
    geoDetailMap: { value: landscapeDetail() },
    geoTime: { value: 0 },
    geoSkyTint: { value: new THREE.Color(0xffffff) }
  });
  return weatherByGame.get(game);
}

export const landscapeWeatherGLSL = `
uniform sampler2D geoDetailMap;
uniform float geoTime;
uniform vec3 geoSkyTint;
float cloudShade(vec2 point){
  vec2 uv=(point-geoTime*vec2(4.6,1.7))/2800.0;
  return smoothstep(.36,.71,texture2D(geoDetailMap,uv).a);
}`;

let cached;
// 两张四层纹理数组共用：颜色和法线/粗糙度/遮蔽。周期噪声使每层独立重复，不在图集边缘串色。
export function landscapeMaterials(){
  if(cached)return cached;
  const size=256,layers=4,count=size*size*layers*4,albedo=new Uint8Array(count),surface=new Uint8Array(count);
  const bases=[[105,112,78],[137,120,95],[115,117,105],[191,177,142]];
  // 分格随机放置 Forma 岩片。空格和边缘留白让高度纹理可以平铺。
  const stones=new Float32Array(size*size);
  for(let row=0;row<8;row++) for(let col=0;col<8;col++){
    const span=6+Math.floor(hash(col,row)*16), dx=Math.floor(hash(col+7,row)*(32-span)), dy=Math.floor(hash(col,row+11)*(32-span));
    for(let y=0;y<span;y++) for(let x=0;x<span;x++){
      const u=Math.floor((x+.5)*32/span), v=Math.floor((y+.5)*32/span);
      const sample=(row+col)%2 ? stoneHeight[u*32+31-v] : stoneHeight[v*32+u];
      stones[(row*32+dy+y)*size+col*32+dx+x]=sample/255;
    }
  }
  const exposure=[.08,.16,.30,.045];
  for(let layer=0;layer<layers;layer++){
    const heights=new Float32Array(size*size);
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const a=landscapeNoise(x/32,y/32,8),b=landscapeNoise(x/8+layer*5,y/8,32),c=landscapeNoise(x/2,y/2,128);
      const ridge=1-Math.abs(b*2-1);
      const h=layer===2?a*.45+ridge*.35+c*.2:layer===3?a*.14+b*.12+Math.sin(x*.36+a*4)*.06+c*.12:a*.4+b*.3+c*.3;
      const chip=stones[y*size+x]*exposure[layer];
      heights[y*size+x]=h+chip;
      const grain=hash(x+layer*1000,y),mottle=.75+a*.3+b*.13,vein=layer===2?Math.pow(clamp((b-.62)*5),2)*.25:0;
      const i=((layer*size+y)*size+x)*4,base=bases[layer];
      for(let k=0;k<3;k++)albedo[i+k]=clamp(Math.round(base[k]*(mottle-vein+chip*.38)+(grain-.5)*(layer===3?9:22)),0,255);
      albedo[i+3]=255;surface[i+2]=layer===3?207+grain*25:layer===2?196+b*48:224+grain*25;surface[i+3]=clamp(210+h*45-chip*18,0,255);
    }
    const height=(x,y)=>heights[((y+size)%size)*size+(x+size)%size];
    for(let y=0;y<size;y++)for(let x=0;x<size;x++){
      const i=((layer*size+y)*size+x)*4,strength=layer===2?4.5:layer===3?2:3;
      const nx=(height(x-1,y)-height(x+1,y))*strength,ny=(height(x,y-1)-height(x,y+1))*strength,len=Math.sqrt(nx*nx+ny*ny+1);
      surface[i]=Math.round((nx/len*.5+.5)*255);surface[i+1]=Math.round((ny/len*.5+.5)*255);
    }
  }
  const texture=(data,color)=>{const t=new THREE.DataArrayTexture(data,size,size,layers);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;t.needsUpdate=true;return t;};
  cached={albedo:texture(albedo,true),surface:texture(surface,false),bytes:albedo.byteLength+surface.byteLength};return cached;
}

const coasts=new WeakMap();
export function coastDistance(map,x,z){
  if(map.islands)return islandDistance(map,x,z);
  if(!map.water)return 512;
  const w=map.water;
  return x>=w.x1&&x<=w.x2&&z>=w.y1&&z<=w.y2?-Math.min(x-w.x1,w.x2-x,z-w.y1,w.y2-z):Math.hypot(Math.max(w.x1-x,0,x-w.x2),Math.max(w.y1-z,0,z-w.y2));
}
function fieldTexture(data, width, height) {
  const texture = new THREE.DataTexture(data, width, height);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function coastalField({ map, world }) {
  const cached = coasts.get(map);
  if (cached?.width === world.width && cached.height === world.height) return cached;
  const width = 384, height = Math.max(64, Math.round(width * world.height / world.width));
  const pixels = new Uint8Array(width * height * 4);
  const biomes = map.snowToSea ? new Uint8Array(pixels.length) : null;
  const baseColors = biomes && new Uint8ClampedArray(pixels.length);

  // 一次采样同时供海面、地表和雷达底图使用。宏观材质变化烘焙到现有距离场的空余通道。
  for (let row = 0; row < height; row++) {
    const z = (row + .5) * world.height / height;
    for (let col = 0; col < width; col++) {
      const x = (col + .5) * world.width / width, i = (row * width + col) * 4;
      const surface = biomes && snowSurface(map, x, z);
      const distance = surface ? surface.distance : coastDistance(map, x, z);
      const region = landscapeNoise(x / 490, z / 490);
      const soil = landscapeNoise(x / 160 + region * 1.4, z / 160 - region);
      pixels[i] = Math.round(clamp(.5 + distance / 1024) * 255);
      pixels[i + 1] = Math.round(soil * 255);
      pixels[i + 2] = Math.round(region * 255);
      pixels[i + 3] = 255;
      if (surface) {
        biomes[i] = Math.round(surface.snow * 255);
        biomes[i + 1] = Math.round(surface.desert * 255);
        biomes[i + 2] = Math.round(surface.wetland * 255);
        biomes[i + 3] = Math.round(surface.forest * 255);
        baseColors.set(snowColor(surface), i);
        baseColors[i + 3] = 255;
      }
    }
  }
  const field = { texture: fieldTexture(pixels, width, height), width: world.width, height: world.height,
    bytes: pixels.byteLength, biome: biomes && fieldTexture(biomes, width, height), baseColors };
  coasts.set(map, field);
  return field;
}
// 雷达沿用真实地面的道路与山脊，只在建图时补海深和坡向明暗；雾与单位仍在上层独立绘制。
export function shadeMinimapTerrain(image, geometry, coast) {
  const { width, height, data } = image;
  const { widthSegments, heightSegments } = geometry.parameters;
  const position = geometry.attributes.position, normal = geometry.attributes.normal;
  for (let row = 0; row < height; row++) {
    const z = (row + .5) / height;
    const gridRow = Math.round(z * heightSegments) * (widthSegments + 1);
    for (let col = 0; col < width; col++) {
      const x = (col + .5) / width, i = (row * width + col) * 4;
      const vertex = gridRow + Math.round(x * widthSegments);
      if (coast) {
        const offset = (Math.floor(z * coast.height) * coast.width + Math.floor(x * coast.width)) * 4;
        const distance = (coast.data[offset] / 255 - .5) * 1024;
        if (distance < 0) {
          const shallow = clamp(1 + distance / 280);
          data[i] = 35 + shallow * 34;
          data[i + 1] = 63 + shallow * 52;
          data[i + 2] = 78 + shallow * 40;
          continue;
        }
      }
      const slope = normal.getX(vertex) * -.48 + normal.getZ(vertex) * -.32;
      const highland = clamp((position.getY(vertex) - 20) / 220);
      const shade = 1 + highland * clamp(slope + .06, -.36, .38);
      data[i] *= shade; data[i + 1] *= shade; data[i + 2] *= shade;
    }
  }
}

export function finishLandscape(material,{game,roadMask}){
  const textures=landscapeMaterials(),coast=coastalField(game),cold=game.map.climate==='cold';
  const uniforms={geoAlbedo:{value:textures.albedo},geoSurface:{value:textures.surface},geoCoast:{value:coast.texture},geoRoad:{value:roadMask},geoSize:{value:new THREE.Vector2(game.world.width,game.world.height)}};
  Object.assign(uniforms,landscapeWeather(game));
  uniforms.geoFrontMode={value:game.map.weatherMode==='clear'?-1:game.map.weatherMode==='rain'?1:0};
  if(game.map.snowToSea)uniforms.geoBiome={value:coast.biome};
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='attribute vec2 soilCut;varying vec2 vSoilCut;varying vec3 vGeoWorld;varying vec3 vGeoNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSoilCut=soilCut;vGeoWorld=(modelMatrix*vec4(position,1.0)).xyz;vGeoNormal=normalize(mat3(modelMatrix)*normal);');
    shader.fragmentShader=`varying vec2 vSoilCut;varying vec3 vGeoWorld;varying vec3 vGeoNormal;
uniform highp sampler2DArray geoAlbedo;uniform highp sampler2DArray geoSurface;uniform sampler2D geoCoast;uniform sampler2D geoRoad;uniform vec2 geoSize;
${game.map.snowToSea?'uniform sampler2D geoBiome;':''}
${landscapeWeatherGLSL}
uniform float geoFrontMode;
${frontShader}
vec4 geoSample(highp sampler2DArray tex,vec2 p,float layer){return texture(tex,vec3(p,layer));}
vec4 geoCliff(highp sampler2DArray tex,vec2 p,vec2 dx,vec2 dy){return textureGrad(tex,vec3(p,2.0),dx,dy);}
${shader.fragmentShader}`
    .replace('#include <map_fragment>',`#include <map_fragment>
vec3 geoWeights=pow(abs(normalize(vGeoNormal)),vec3(4.0));geoWeights/=max(.001,dot(geoWeights,vec3(1.0)));
float geoSlope=1.0-clamp(vGeoNormal.y,0.0,1.0),geoHeight=vGeoWorld.y;
vec3 geoField=texture2D(geoCoast,vGeoWorld.xz/geoSize).rgb;
vec4 geoGrain=texture2D(geoDetailMap,vGeoWorld.xz/286.0+geoField.gb*.26);
float geoRelief=geoGrain.b-.5;
float geoRock=smoothstep(.035,.28,geoSlope*(1.0+geoRelief))*smoothstep(20.0,85.0,geoHeight);
float geoDirt=smoothstep(.31,.78,geoField.g+.52*geoRelief+.23*(geoGrain.a-.5));
float geoDistance=(geoField.r-.5)*1024.0;
float geoStrandDistance=geoDistance+geoRelief*22.0+geoField.g*9.0;
float geoSand=1.0-smoothstep(18.0,85.0,geoStrandDistance);
${game.map.snowToSea?'vec4 geoBiomeValue=texture2D(geoBiome,vGeoWorld.xz/geoSize);geoSand=max(geoSand,geoBiomeValue.g);':''}
vec3 geoRoute=texture2D(geoRoad,vec2(vGeoWorld.x/geoSize.x,1.0-vGeoWorld.z/geoSize.y)).rgb;
float geoKeep=geoRoute.r;
vec4 geoGrass=geoSample(geoAlbedo,vGeoWorld.xz/64.0,0.0),geoEarth=geoSample(geoAlbedo,vGeoWorld.xz/71.0,1.0);
vec4 geoBeach=geoSample(geoAlbedo,vGeoWorld.xz/48.0,3.0);
vec3 geoCliffPos=vGeoWorld/103.0+vec3(geoGrain.a,geoField.g,geoGrain.b)*.09;
vec3 geoDX=dFdx(geoCliffPos),geoDY=dFdy(geoCliffPos);
vec4 geoStone=vec4(0.0),geoRockX=vec4(.5),geoRockY=vec4(.5),geoRockZ=vec4(.5);
// 在分支外求导，平地省去三轴岩层的六次纹理采样。
if(geoRock>0.0){
  geoStone=geoCliff(geoAlbedo,geoCliffPos.zy,geoDX.zy,geoDY.zy)*geoWeights.x+
           geoCliff(geoAlbedo,geoCliffPos.xz,geoDX.xz,geoDY.xz)*geoWeights.y+
           geoCliff(geoAlbedo,geoCliffPos.xy,geoDX.xy,geoDY.xy)*geoWeights.z;
  geoRockX=geoCliff(geoSurface,geoCliffPos.zy,geoDX.zy,geoDY.zy);
  geoRockY=geoCliff(geoSurface,geoCliffPos.xz,geoDX.xz,geoDY.xz);
  geoRockZ=geoCliff(geoSurface,geoCliffPos.xy,geoDX.xy,geoDY.xy);
}
geoStone.rgb=mix(geoStone.rgb,vec3(dot(geoStone.rgb,vec3(.2126,.7152,.0722))),.45);
geoStone.rgb=mix(vec3(.18,.20,.21),geoStone.rgb,.65)*1.2;
float geoBedPhase=dot(vGeoWorld,vec3(.031,.087,-.024))+geoField.g*11.0+geoGrain.a*8.7+geoRelief*2.9;
float geoFissure=smoothstep(.64,.99,sin(geoBedPhase))*(1.0-smoothstep(.6,3.14,fwidth(geoBedPhase)));
geoStone.rgb*=mix(vec3(.77,.88,.99),vec3(1.25,1.15,1.07),geoGrain.a);
geoStone.rgb*=1.0-geoFissure*.23*geoGrain.a+.39*geoRelief;
geoGrass.rgb*=mix(vec3(.65,.90,.82),vec3(1.21,1.07,.76),smoothstep(.25,.76,geoField.g+geoRelief*.78));
geoGrass.rgb*=.88+.28*geoGrain.a;
float geoStrand=(1.0-smoothstep(14.0,82.0,abs(geoDistance-26.0)))*(1.0-geoRock);
float geoRipplePhase=geoDistance*.20+geoField.g*9.0+geoRelief*2.5;
float geoRipple=sin(geoRipplePhase)*(1.0-smoothstep(.8,3.14,fwidth(geoRipplePhase)));
geoBeach.rgb=mix(geoBeach.rgb,geoBeach.rgb*vec3(.68,.77,.79),geoStrand*(.55+geoField.b*.4));
geoBeach.rgb*=1.0+geoRipple*.11*geoStrand;
vec3 geoColor=mix(mix(mix(geoGrass.rgb,geoEarth.rgb,geoDirt*.55),geoStone.rgb,geoRock),geoBeach.rgb,geoSand*(1.0-geoRock));
${cold?`float geoFrost=smoothstep(.12,.68,geoGrain.a*.5+geoField.g*.32+geoGrain.b*.36);
geoColor=mix(geoColor,mix(vec3(.37,.43,.49),vec3(.85,.89,.93),geoFrost),.86-.56*geoRock);
geoColor*=.89+.21*geoGrain.b+.23*(geoField.b-.48);`:game.map.climate==='dry'?`
geoColor=mix(geoColor*vec3(1.36,.92,.68),mix(vec3(.21,.123,.067),vec3(.58,.391,.184),geoGrain.a),.58*(1.-geoRock));`:''}
${game.map.snowToSea?`geoColor=mix(geoColor,geoColor*vec3(.72,.91,.72),geoBiomeValue.a*.65);
geoColor=mix(geoColor,mix(vec3(.10,.18,.12),geoEarth.rgb, .45),geoBiomeValue.b*.65);
float geoLeeward=dot(vGeoNormal.xz,vec2(-.85,.48));
float geoSnowCover=smoothstep(.04,.94,geoBiomeValue.r+.5*geoRelief)*smoothstep(.38,.87,vGeoNormal.y+geoLeeward*.18+(geoField.g-.5)*.14+geoRelief*.47+.18*(geoGrain.a-.5));
float geoDriftPhase=dot(vGeoWorld.xz,vec2(.089,.035))+geoField.g*15.0+geoGrain.a*4.5;
float geoDrift=sin(geoDriftPhase)*(1.0-smoothstep(.8,3.14,fwidth(geoDriftPhase)));
vec3 geoSnow=mix(vec3(.43,.59,.72),vec3(.87,.91,.95),clamp(.52+.23*geoDrift+.24*geoLeeward+.37*geoRelief,0.0,1.0));
geoColor*=mix(vec3(1.0),vec3(1.12,.96,.73)*(1.0+.12*geoDrift+.13*geoRelief),geoBiomeValue.g);
geoColor=mix(geoColor,geoSnow,geoSnowCover);`:''}
// 道路和田界共用一次采样，按坡度、海拔、距岸距离让田垄退到平地。
vec2 geoPlot=max(geoRoute.gb-geoKeep,vec2(0.));
float geoCrop=max(geoPlot.x,geoPlot.y);
float geoFarm=smoothstep(.12,.39,geoCrop*(1.+1.21*geoRelief))*(1.-smoothstep(.013,.107,geoSlope))
             *smoothstep(56.,152.,geoDistance)*(1.-smoothstep(58.,114.,geoHeight))*(1.-geoKeep);
${game.map.snowToSea?'geoFarm*=1.-smoothstep(.12,.52,max(geoBiomeValue.g,geoBiomeValue.b));':''}
vec2 geoPhase=vec2(dot(vGeoWorld.xz,vec2(.645,-.112)),dot(vGeoWorld.xz,vec2(.096,.58)))+geoRelief*1.65;
vec2 geoRows=sin(geoPhase)*(1.-smoothstep(vec2(.64),vec2(3.13),fwidth(geoPhase)));
float geoRow=geoPlot.x>geoPlot.y?geoRows.x:geoRows.y;
float geoRidge=smoothstep(.33,.91,geoRow+geoRelief*.83);
float geoWinter=${cold?'1.':game.map.snowToSea?'geoSnowCover':'0.'};
vec3 geoStubble=mix(vec3(.112,.132,.054),vec3(.385,.253,.103),smoothstep(.35,.94,geoCrop));
geoStubble*=.65+.61*geoGrain.a+.42*geoRelief;
geoColor=mix(geoColor,geoStubble,geoFarm*(1.-geoWinter)*.43);
geoColor*=1.+geoFarm*(.066*geoRow-geoRidge*(.13+.10*geoWinter)+.22*(geoCrop-.67));
float geoMacro=.85+geoField.b*.28;
float geoWash=sin(geoTime*1.24+geoField.g*6.0);
float geoWet=geoSand*(1.0-smoothstep(6.0,41.0,geoStrandDistance-geoWash*4.0));
float geoPuddle=0.0;
float frontWet=rainFront(vGeoWorld.xz,geoTime,geoFrontMode);
${game.map.snowToSea?`float geoRain=(1.0-geoBiomeValue.r)*(1.0-geoBiomeValue.g)*frontWet;
frontWet=geoRain;
geoWet=max(geoWet,geoBiomeValue.b*(.35+.35*geoGrain.a)*(.65+geoRain));
geoPuddle=geoBiomeValue.b*(1.0-geoBiomeValue.r)*smoothstep(.955,.995,vGeoNormal.y)*smoothstep(.53,.72,geoGrain.b)*(.3+.7*geoRain/.72);
geoWet=max(geoWet,geoPuddle);`:cold?'frontWet=0.0;':''}
float geoRunoff=smoothstep(.87,.997,vGeoNormal.y)*smoothstep(.11,.78,frontWet)*(1.0-geoRock);
geoWet=max(geoWet,geoRunoff*.62);
geoPuddle=clamp(max(geoPuddle,geoRunoff*smoothstep(.64,.91,geoGrain.b)*.57),0.,1.);
geoColor*=geoMacro*(1.0-geoWet*.29);
geoColor=mix(geoColor,vec3(.105,.189,.168),geoPuddle*.72);
vec3 geoPaving=diffuseColor.rgb*(1.+.64*geoRelief+.43*(geoGrain.a-.5)+.36*(geoEarth.g-.2));
diffuseColor.rgb=mix(geoColor,geoPaving,geoKeep)*mix(vec3(1.035,1.03,1.015),vec3(.80,.85,.94),cloudShade(vGeoWorld.xz));
// 新翻出的土层显露暗色底土与颗粒，保留天气、法线和动态光照。
vec3 freshSoil=vec3(.21,.122,.065)*vSoilCut.y*(.62+.58*geoGrain.a+.31*geoEarth.g);
diffuseColor.rgb=mix(diffuseColor.rgb,freshSoil*(1.-frontWet*.25),clamp(vSoilCut.x,0.,1.));
diffuseColor.rgb*=mix(vec3(1.0),geoSkyTint,.16)*(1.-geoKeep*frontWet*.18);
`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
vec4 geoGroundDetail=mix(geoSample(geoSurface,vGeoWorld.xz/64.0,0.0),geoSample(geoSurface,vGeoWorld.xz/71.0,1.0),geoDirt*.55);
vec4 geoSandDetail=geoSample(geoSurface,vGeoWorld.xz/48.0,3.0);
vec4 geoRockDetail=geoRockX*geoWeights.x+geoRockY*geoWeights.y+geoRockZ*geoWeights.z;
vec4 geoDetail=mix(mix(geoGroundDetail,geoRockDetail,geoRock),geoSandDetail,geoSand*(1.0-geoRock));
float geoRoughness=clamp(geoDetail.b-geoWet*.32+.035*geoStrand*geoRipple,.39,1.0);
${game.map.snowToSea?'geoRoughness=mix(geoRoughness,.88+.055*geoDrift,geoSnowCover);':''}
roughnessFactor=mix(mix(geoRoughness,.19,geoPuddle),max(.34,roughnessFactor-.39*frontWet),geoKeep);`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
vec2 nx=geoRockX.rg*2.0-1.0,ny=geoRockY.rg*2.0-1.0,nz=geoRockZ.rg*2.0-1.0;
vec3 rockBump=vec3(ny.x*geoWeights.y+nz.x*geoWeights.z,nx.y*geoWeights.x+nz.y*geoWeights.z,nx.x*geoWeights.x+ny.y*geoWeights.y);
vec2 floorBump=mix(geoGroundDetail.rg,geoSandDetail.rg,geoSand)*2.0-1.0;
${game.map.snowToSea?'floorBump=mix(floorBump,(geoGrain.rg-.5)*.45+vec2(.07,.03)*geoDrift,geoSnowCover);':''}
vec2 ringCoord=vGeoWorld.xz*.12;
float ringDetail=1.0-smoothstep(.08,.35,length(fwidth(ringCoord)));
if(geoPuddle*ringDetail>.02){
  vec2 cell=floor(ringCoord),p=fract(ringCoord)-.5;
  float age=fract(geoTime*1.55+fract(dot(cell,vec2(.7123,.1387))));
  float r=length(p)-age*.44;
  floorBump+=p*geoPuddle*ringDetail*frontWet*(1.0-age)*sin(98.0*r)*exp(-45.0*abs(r))*5.;
}
vec3 geoBump=mix(vec3(floorBump.x,0.0,floorBump.y),rockBump,geoRock)*(.3+geoRock*.3);
normal=normalize(mix(normal,normalize(mat3(viewMatrix)*normalize(vGeoNormal+geoBump*(1.0-geoPuddle*.8))),1.0-geoKeep));`)
    .replace('#include <aomap_fragment>','#include <aomap_fragment>\nreflectedLight.indirectDiffuse*=mix(1.0,geoDetail.a,.5*(1.0-geoKeep));');
  };
  material.customProgramCacheKey=()=>`世界地表材质数组:7:${game.map.climate}:${!!game.map.snowToSea}`;
  material.userData.landscapeUniforms=uniforms;return material;
}

let photoPending;
const photoLayers=[
  {layer:0,color:new URL('../assets/third-party/polyhaven-terrain-20261111/leafy_grass-color.webp',import.meta.url).href,surface:new URL('../assets/third-party/polyhaven-terrain-20261111/leafy_grass-surface.webp',import.meta.url).href},
  {layer:2,color:new URL('../assets/third-party/polyhaven-terrain-20261111/rock_face-color.webp',import.meta.url).href,surface:new URL('../assets/third-party/polyhaven-terrain-20261111/rock_face-surface.webp',import.meta.url).href},
];
export function prepareLandscapePhotoLayers(){
  if(typeof document==='undefined')return Promise.resolve(false);
  photoPending ||= Promise.all(photoLayers.flatMap(p=>['color','surface'].map(role=>new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve({layer:p.layer,role,image});image.onerror=()=>reject(new Error('地表贴图未能载入'));image.src=p[role];}))))
    .then(images=>{
      const textures=landscapeMaterials(),canvas=document.createElement('canvas');canvas.width=canvas.height=256;const ctx=canvas.getContext('2d',{willReadFrequently:true});
      for(const{layer,role,image}of images){ctx.clearRect(0,0,256,256);ctx.drawImage(image,0,0,256,256);const data=ctx.getImageData(0,0,256,256).data;
        if(role==='color'&&layer===0)for(let i=0;i<data.length;i+=4){data[i]*=.68;data[i+1]*=.86;data[i+2]*=.65;}
        const target=textures[role==='color'?'albedo':'surface'].image.data;
        for(let y=0;y<256;y++)target.set(data.subarray(y*1024,(y+1)*1024),layer*256*256*4+(255-y)*1024);
      }
      textures.albedo.needsUpdate=textures.surface.needsUpdate=true;textures.photosReady=true;return true;
    }).catch(error=>{photoPending=null;console.warn('摄影地表暂未载入，本局继续使用程序材质。',error);return false;});
  return photoPending;
}
