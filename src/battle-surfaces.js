import * as THREE from 'three';
import { formaGeometry } from './forma-world.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 世界坐标的低频斑块与细节分开采样；不改变战场高度、寻路和碰撞。
const noiseGLSL=`
float battleHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float battleNoise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
 return mix(mix(battleHash(i),battleHash(i+vec2(1,0)),f.x),mix(battleHash(i+vec2(0,1)),battleHash(i+vec2(1,1)),f.x),f.y);
}
`;

export function finishBattleTerrain(material,{cold=false,future=false}={}) {
  if(future)return material;
  material.onBeforeCompile=shader=>{
    shader.vertexShader=`varying vec3 vBattleGround;varying vec3 vBattleSlope;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvBattleGround=(modelMatrix*vec4(position,1.0)).xyz;vBattleSlope=normalize(mat3(modelMatrix)*normal);');
    shader.fragmentShader=`varying vec3 vBattleGround;varying vec3 vBattleSlope;\n${noiseGLSL}${shader.fragmentShader}`
      .replace('#include <map_fragment>',`#include <map_fragment>
float macro=battleNoise(vBattleGround.xz*.004);
float micro=battleNoise(vBattleGround.xz*.055);
float slope=1.0-clamp(vBattleSlope.y,0.0,1.0);
float rockMix=smoothstep(.025,.26,slope)*smoothstep(18.0,80.0,vBattleGround.y);
float rockGrain=(battleNoise(vBattleGround.xy*.18)+battleNoise(vBattleGround.zy*.18))*.5;
float strata=.93+.07*sin(vBattleGround.y*.14+macro*8.0+rockGrain*1.6);
vec3 rockTone=vec3(${cold?'.43,.47,.49':'.33,.32,.29'})*strata*(.76+.32*rockGrain);
diffuseColor.rgb*=mix(vec3(.86,.92,.78),vec3(1.07,1.03,.94),macro)*(.94+.1*micro);
diffuseColor.rgb=mix(diffuseColor.rgb,rockTone,rockMix*.9);
`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
float damp=smoothstep(.64,.86,battleNoise(vBattleGround.xz*.008))*clamp(vBattleSlope.y,0.0,1.0);
roughnessFactor=clamp(roughnessFactor-damp*.16,.7,1.0);`);
  };
  material.customProgramCacheKey=()=>`程序山地分层:3:${cold}`;
  material.userData.proceduralSurface='分层山岩、植被色斑与局部潮湿';return material;
}

export function createBattleWaterMaterial(normal) {
  const time={value:0};
  const material=new THREE.MeshStandardMaterial({name:'程序海面',vertexColors:true,metalness:.2,roughness:.42,normalMap:normal,normalScale:new THREE.Vector2(.075,.075),transparent:true,opacity:.97,depthWrite:false,envMapIntensity:.3});
  material.onBeforeCompile=shader=>{
    shader.uniforms.battleWaterTime=time;
    shader.vertexShader=`uniform float battleWaterTime;varying vec3 vBattleSea;\n${shader.vertexShader}`
      .replace('#include <begin_vertex>',`#include <begin_vertex>
vec3 waveWorld=(modelMatrix*vec4(position,1.0)).xyz;
transformed.z+=sin(waveWorld.x*.019+waveWorld.z*.011+battleWaterTime*.8)*.42+sin(waveWorld.x*.034-waveWorld.z*.025-battleWaterTime*.63)*.22;
vBattleSea=(modelMatrix*vec4(transformed,1.0)).xyz;`);
    shader.fragmentShader=`uniform float battleWaterTime;varying vec3 vBattleSea;\n${noiseGLSL}${shader.fragmentShader}`
      .replace('#include <map_fragment>',`#include <map_fragment>
float winds=battleNoise(vBattleSea.xz*.012+vec2(battleWaterTime*.025,0.0));
diffuseColor.rgb*=.83+.24*winds;
float waveCrest=pow(max(0.0,sin(vBattleSea.x*.245+vBattleSea.z*.134+battleWaterTime*1.1)),18.0);
diffuseColor.rgb+=vec3(.008,.016,.018)*waveCrest*winds;`)
      .replace('#include <opaque_fragment>',`vec3 seaView=normalize(cameraPosition-vBattleSea);
vec3 waterNormal=normalize(vec3(-cos(vBattleSea.x*.019+vBattleSea.z*.011+battleWaterTime*.8)*.008,1.0,-cos(vBattleSea.x*.034-vBattleSea.z*.025-battleWaterTime*.63)*.006));
float fresnel=pow(1.0-clamp(dot(seaView,waterNormal),0.0,1.0),4.0);
vec3 reflected=reflect(-seaView,waterNormal);
float glitter=pow(max(0.0,dot(reflected,normalize(vec3(-.65,.69,-.39)))),300.0);
outgoingLight=mix(outgoingLight,vec3(.22,.35,.46),fresnel*.46)+vec3(1.1,.92,.65)*glitter*.025;
#include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=> '程序海面双向波纹与天空反射:3';
  material.userData.waterTime=time;material.userData.proceduralSurface='双向波浪、风斑、天空近似反射与太阳碎光';
  return material;
}

let leafTexture;
function leafClusterTexture() {
  if(leafTexture)return leafTexture;
  const size=96,pixels=new Uint8Array(size*size*4);let seed=813;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/4294967296;};
  for(let leaf=0;leaf<115;leaf++){
    const angle=random()*Math.PI*2,radius=Math.sqrt(random())*.39,cx=.5+Math.cos(angle)*radius,cy=.5+Math.sin(angle)*radius;
    const rx=.025+random()*.045,ry=.018+random()*.03,tone=190+random()*65;
    for(let y=Math.max(0,Math.floor((cy-ry)*size));y<Math.min(size,(cy+ry)*size);y++)for(let x=Math.max(0,Math.floor((cx-rx)*size));x<Math.min(size,(cx+rx)*size);x++){
      const d=((x/size-cx)/rx)**2+((y/size-cy)/ry)**2;if(d>1)continue;const i=(y*size+x)*4;
      pixels[i]=tone;pixels[i+1]=tone;pixels[i+2]=tone*.9;pixels[i+3]=Math.min(255,(1-d)*1200);
    }
  }
  leafTexture=new THREE.DataTexture(pixels,size,size);leafTexture.colorSpace=THREE.SRGBColorSpace;leafTexture.magFilter=THREE.LinearFilter;leafTexture.minFilter=THREE.LinearMipmapLinearFilter;leafTexture.generateMipmaps=true;leafTexture.needsUpdate=true;
  return leafTexture;
}

let twigTexture;
function needleTexture() {
  if (twigTexture) return twigTexture;
  const size = 128, pixels = new Uint8ClampedArray(size * size * 4);
  let seed = 1212;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  // 从主枝向斜上方长出针叶，顶部细、下部舒展；生成后在所有针叶树间共享。
  function spray(x, y, dx, dy, halfWidth, tone) {
    const l2 = dx * dx + dy * dy;
    for (let row = Math.max(0, Math.floor(y - halfWidth)); row < Math.min(size, y + dy + halfWidth); row++) {
      for (let col = Math.max(0, Math.floor(x + Math.min(dx,0) - halfWidth)); col < Math.min(size, x + Math.max(dx,0) + halfWidth); col++) {
        const t = ((col-x) * dx + (row-y) * dy) / l2;
        if (t < 0 || t > 1) continue;
        const edge = Math.abs((col-x) * dy - (row-y) * dx) / Math.sqrt(l2);
        const width = halfWidth * (1 - t * .72);
        if (edge > width) continue;
        const i = (row * size + col) * 4, lum = tone * (.85 + .15 * t);
        pixels[i] = lum; pixels[i+1] = lum; pixels[i+2] = lum * .87;
        pixels[i+3] = Math.max(pixels[i+3], (width-edge) * 330);
      }
    }
  }
  spray(64, 2, 0, 124, 4, 170);
  for (let n = 0; n < 40; n++) {
    const y = 5 + 2.83 * n, width = (1.0 - y/126) ** .6;
    for (const side of [-1,1]) {
      const dx = side * (37 + 20*random()) * width, dy = (15 + 24*random()) * width;
      spray(64, y, dx, dy, 3.3, 198 + 46*random());
      for (let needle=1;needle<=5;needle++) {
        const t = needle / 6;
        spray(64+t*dx, y+t*dy, side*(3+random()*6), (12+random()*10)*width, 2.4, 204 + 51*random());
      }
    }
  }
  twigTexture = new THREE.DataTexture(new Uint8Array(pixels.buffer),size,size);
  twigTexture.colorSpace = THREE.SRGBColorSpace;
  twigTexture.magFilter = THREE.LinearFilter;
  twigTexture.minFilter = THREE.LinearMipmapLinearFilter;
  twigTexture.generateMipmaps = true;
  twigTexture.needsUpdate = true;
  return twigTexture;
}

export function foliageMaterial(texture, { color = '#ffffff', alphaTest = .18, vertexColors = false, snowy = false, clock } = {}) {
  // 透光补偿始终受叶片纹理约束。积雪落在树冠上缘和外侧，不覆盖树干与透明孔洞。
  const material = new THREE.MeshStandardMaterial({ map: texture, color, roughness: .93, metalness: 0,
    emissive: color, emissiveMap: texture, emissiveIntensity: .49,
    alphaTest, side: THREE.DoubleSide, vertexColors });
  material.onBeforeCompile = shader => {
    if (clock && vertexColors) {
      shader.uniforms.leafTime = clock;
      shader.vertexShader = 'uniform float leafTime;\n'+ shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        #ifdef USE_INSTANCING
          float gust=dot(instanceMatrix[3].xz,vec2(.016,.012))+leafTime*1.35;
          float flex=smoothstep(.27,1.39,position.y);
          transformed.xz+=vec2(.010,.004)*flex*(sin(gust)+.31*sin(gust*2.43+position.z*8.));
        #endif`);
    }
    if (snowy) {
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        #ifdef USE_MAP
          float frost=${vertexColors
            ? 'smoothstep(.20,.91,vMapUv.y*.53+sampledDiffuseColor.g*.37+(vColor.g-.73)*.76)'
            : 'smoothstep(.035,.26,sampledDiffuseColor.g)*smoothstep(.06,.42,vMapUv.y)'};
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.64,.78,.86),frost*.89);
          totalEmissiveRadiance+=vec3(.046,.065,.079)*frost;
        #endif`);
    }
  };
  material.customProgramCacheKey = () => `林木:5:${snowy}:${vertexColors}:${!!clock}`;
  return material;
}

export function proceduralTreeGeometry(variant, snowy = false, clock) {
  const group = new THREE.Group();
  const needle = variant === 0 || variant === 2;
  const palette = ['#567f5e','#78964c','#648945','#557348'];
  const canopyMaterial = foliageMaterial(needle ? needleTexture() : leafClusterTexture(), {
    color: palette[variant] || palette[0], vertexColors:true, alphaTest:needle ? .32 : .42, snowy, clock
  });
  canopyMaterial.name = '程序树冠';
  const stem = formaGeometry('tree-stem');
  const trunkMaterial = new THREE.MeshStandardMaterial({name:'树皮',color:'#795b41',roughness:1,vertexColors:true});
  const p = stem.attributes.position, bark = [];
  for(let i=0; i<p.count; i++) {
    const grain=.72+.22*Math.sin(p.getX(i)*71+p.getZ(i)*58);
    const tone=grain*(.75+.25*Math.min(1,p.getY(i)*7));
    bark.push(tone,tone*.95,tone*.89);
  }
  stem.setAttribute('color', new THREE.Float32BufferAttribute(bark,3));
  if (variant===3) stem.scale(.63,1,.63);
  group.add(new THREE.Mesh(stem,trunkMaterial));
  const parts = [];
  const cluster = (x,y,z,width,height,yaw,tilt) => {
    const g = new THREE.PlaneGeometry(width,height);
    g.rotateX(tilt);g.rotateY(yaw);g.translate(x,y,z);parts.push(g);
  };
  if (needle) {
    // 两种针叶树的枝层分别向下和向外舒展，尖顶用交叉的新梢收住轮廓。
    const basal = variant===0 ? .41 : .33;
    for(let tier=0;tier<7;tier++) {
      const n = 8 - Math.floor(tier/2);
      for(let branch=0;branch<n;branch++) {
        const a=branch*2*Math.PI/n+tier*2.4;
        const length=basal*(1-tier*.122)*(1+.095*Math.sin(a*6.3));
        const tilt=(variant===0 ? -1.94 : -1.37)+tier*.082+.14*Math.sin(a*5.);
        const radius=length*.42;
        cluster(Math.cos(a)*radius,.38+tier*.147+.04*Math.sin(a*3.2),Math.sin(a)*radius,
          .145+length*.44,length*1.28,-Math.PI/2-a,tilt);
      }
    }
    for (let j=0;j<3;j++) cluster(0,1.258,0,.143,.268,j*Math.PI/3,-.14);
  } else {
    // 疏枝松和窄冠柏分别匹配对应远景贴片的枝下净高与冠幅。
    const slender=variant===3;
    for(let i=0;i<22;i++) {
      const t=i/21, a=i*2.39996;
      const y=slender ? .37+.86*t : .53+.67*t;
      const radius=(slender ? .134 : .265)*Math.sqrt(1-t);
      const width=(slender ? .288 : .405)*(1-.48*t);
      const height=(slender ? .44 : .34)*(1-.21*t);
      for(const cross of [0,Math.PI/2])cluster(Math.cos(a)*radius,y,Math.sin(a)*radius,width,height,a+cross,-.31+Math.sin(i*2.5)*.46);
    }
  }
  for(const geometry of parts) {
    const positions=geometry.attributes.position,colors=[];
    for(let i=0;i<positions.count;i++) {
      const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
      const tone=.66+y*.29+Math.sin(x*19+z*17)*.075;
      colors.push(tone,tone,Math.min(1,tone*.94));
    }
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  }
  group.add(new THREE.Mesh(mergeGeometries(parts,false),canopyMaterial));
  parts.forEach(g=>g.dispose());
  return group;
}
