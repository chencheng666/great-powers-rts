import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { onMapRoad, onPavement } from './map-scenery.js';

const span = 28;

// 四角各两段沙袋，保留中间的通行口。地形只读，避开悬崖、建筑、水面和道路。
export function coverPlacements(game, elevation, props = [], routes = []) {
  const { map } = game, points = [];
  if (map.future || !map.cover?.length) return points;
  const occupied = [...game.buildings, ...game.beacons, ...game.oil, ...(game.resourceSites || [])];
  for (const { x1, x2, y1, y2 } of map.cover) {
    if (Math.min(x2 - x1, y2 - y1) < 92) continue;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const cornerX = (sx > 0 ? x1 : x2) + sx * 6;
      const cornerZ = (sz > 0 ? y1 : y2) + sz * 6;
      for (const alongX of [true, false]) {
        const x = cornerX + (alongX ? sx * 14 : 0), z = cornerZ + (alongX ? 0 : sz * 17);
        if (onPavement(routes,x,z,16) || onMapRoad(map, x, z, 15) || game.isGroundBlocked(x, z, 15)) continue;
        if (occupied.some(p => Math.hypot(p.x - x, p.y - z) < (p.size || 45) * .72 + 16)) continue;
        if (props.some(p => Math.hypot(p.x - x, p.z - z) < p.width * .58 + 16)) continue;
        const edge = span / 2, dx = alongX ? edge : 0, dz = alongX ? 0 : edge;
        const low = elevation(x - dx,z - dz), high = elevation(x + dx,z + dz), h = elevation(x,z);
        if (Math.min(low, high, h) < 0 || Math.abs(low - high) > 7 || Math.abs(h - (low + high) / 2) > .8) continue;
        points.push({
          name: 'sandbags', x, z, angle: alongX ? 0 : -Math.PI / 2, pitch: Math.atan2(high - low, span),
          scale: span, width: span, heightOffset: h - .72
        });
      }
    }
  }
  return points;
}

// 圆截面向两端压扁，错缝挤压成砂袋。整张图共用一次实例绘制。
export function sandbagGeometry() {
  const pieces = [];
  const colors = ['#615f4c', '#76725a', '#79785a', '#706e5c'].map(v => new THREE.Color(v));
  const taper = (x,k) => Math.sign(x) * Math.abs(x) ** k;
  for (let level = 0; level < 3; level++) {
    const count = 5 - level;
    for (let i = 0; i < count; i++) {
      const g = new THREE.SphereGeometry(1, 8, 6);
      const { position } = g.attributes;
      const tint = colors[(i * 3 + level) % colors.length], rgb = [];
      const seed = level * 4 + i * 7;
      for (let v = 0; v < position.count; v++) {
        const a = position.getY(v), b = position.getX(v), c = position.getZ(v);
        const fold = Math.cos(seed + 5 * a + 6 * c);
        const x = 3.14 * taper(a, .69);
        const y = -1.27 * taper(b,.72) * (1 - .21 * Math.abs(a)) + fold * .09 + a * a * .12;
        const z = (2.41 - level * .095) * taper(c,.49) * (1 - .12 * Math.abs(a)) + .13 * fold;
        position.setXYZ(v,x,y,z);
        const shade = (.91 + y * .17 + fold * .069) * (1 - .39 * Math.abs(a) ** 5);
        rgb.push(tint.r * shade, tint.g * shade, tint.b * shade);
      }
      g.computeVertexNormals();
      g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3));
      g.rotateY(.13 * Math.cos(seed)).rotateZ(.074 * Math.sin(seed))
        .translate((i - (count - 1) * .5) * 5.42, .96 + level * 1.83, .22 * Math.sin(seed))
        .scale(1 / span, 1 / span, 1 / span);
      pieces.push(g);
    }
  }
  const geometry = mergeGeometries(pieces);
  for (const g of pieces) g.dispose();
  return geometry;
}

// 缝线沿布面两侧延伸，交织纤维和褶皱在缩小时通过 mipmap 自动淡出。
export function sandbagMaterial() {
  const size = 128, pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const corner = Math.min(y, size - y);
    const seam = Math.abs((x % 64) - 32 - Math.sin(y * .12) * .48);
    const crease = Math.cos(x * .59 + Math.sin(y * .17)) * Math.max(0, 1 - corner / 39);
    const grain = Math.sin(x * 78.71 + y * 36.91) * 43758.5453;
    const fiber = ((x + y * 3) % 4 < 2 ? 8 : -12) + 33 * (grain - Math.floor(grain));
    const shade = seam < 1.1 ? (y % 6 < 3 ? 240 : 108) : 191 + fiber + crease * 31;
    const i = 4 * (y * size + x);
    pixels[i] = pixels[i+1] = pixels[i+2] = shade;
    pixels[i+3] = 255;
  }
  const map = new THREE.DataTexture(pixels, size, size);
  map.colorSpace = THREE.SRGBColorSpace;
  map.generateMipmaps = true; map.minFilter = THREE.LinearMipmapLinearFilter; map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({
    name: '野战掩体织物', map, bumpMap:map, bumpScale:.18, roughness:.99, vertexColors:true
  });
}

export { trenchLines } from './trench-layout.js';

export function paintTrenches(ctx, mask, lines, snow) {
  for (const paint of [ctx,mask]) {
    paint.save();
    paint.lineJoin = paint.lineCap = 'round';
    paint.beginPath();
    for (const line of lines) line.forEach(([x,y],i)=>i ? paint.lineTo(x,y) : paint.moveTo(x,y));
    const stroke = (width,color) => { paint.lineWidth=width; paint.strokeStyle=color; paint.stroke(); };
    if (paint === mask) {
      stroke(47,'#333'); stroke(33,'#777'); stroke(24,'#fff');
    } else {
      stroke(40,snow ? '#847b695e' : '#49351d8f');
      stroke(30,snow ? '#978f81b8' : '#795d40bc');
      stroke(23,snow ? '#988e78' : '#816545');
      stroke(19,'#554636');
      stroke(13,'#29251e');
      paint.lineCap='butt'; paint.setLineDash([2.5,1.6]);
      stroke(7,'#73604b');
    }
    paint.restore();
  }
  // 散土铺在两侧，木板和土垒由独立的实例投影。
  ctx.save();
  for (const line of lines) for (let i=1; i<line.length; i++) {
    const [x,z]=line[i-1], dx=line[i][0]-x, dz=line[i][1]-z;
    const length=Math.hypot(dx,dz);
    ctx.save(); ctx.translate(x,z); ctx.rotate(Math.atan2(dz,dx));
    ctx.globalCompositeOperation = 'multiply';
    for (let j=0; j<length*1.8; j++) {
      const v=Math.sin((x+j)*34+z*12)*9741.7, t=v-Math.floor(v);
      ctx.fillStyle=['#493527a3','#82684c9c','#bca688ac','#4a3d32a4'][j%4];
      ctx.fillRect(j/1.8,(j%2 ? 1 : -1)*(9+t*13),1+t*2.5,1.8);
    }
    ctx.restore();
  }
  ctx.restore();
}

export function trenchPlacements(lines, ground) {
  const points = [];
  for (const line of lines) for (let i=1;i<line.length;i++) {
    const [x,z]=line[i-1], [u,v]=line[i];
    const run=Math.hypot(u-x,v-z), rise=ground(u,v)-ground(x,z);
    if (run<6 || Math.abs(rise)>run*.32) continue;
    const cx=(x+u)/2, cz=(z+v)/2;
    points.push({name:'trench',x:cx,z:cz,angle:Math.atan2(z-v,u-x),pitch:Math.atan2(rise,run),
      heightOffset:ground(cx,cz)-.45,scale:Math.hypot(run,rise),verticalScale:14,depthScale:14,width:22});
  }
  return points;
}

// 两侧木桩压住护壁，外侧覆土。归一化到一段的长度，全图只增加一个实例批次。
// 护壁只承担木结构。壕底和土堤由地形网格本身形成，塌方后露出折断的木料。
export function trenchGeometry(snow, broken=false, side=0) {
  const parts=[];
  function part(geo,x,y,z,color,roll=0,yaw=0){
    geo.rotateZ(roll).rotateY(yaw).translate(x,y,z).scale(1/14,1/14,1/14);
    if(!geo.index)geo.setIndex(Array.from({length:geo.attributes.position.count},(_,i)=>i));
    const colors=[],tint=new THREE.Color(color);
    for(let i=0;i<geo.attributes.position.count;i++){
      const shade=.86+geo.attributes.position.getY(i)*.64;
      colors.push(tint.r*shade,tint.g*shade,tint.b*shade);
    }
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    parts.push(geo);
  }
  if(broken){
    for(const s of [-1,1]){
      part(new THREE.BoxGeometry(9,1.1,1.35),s*1.8,1.8,s*2.9,'#67442e',s*.27,s*.65);
      part(new THREE.BoxGeometry(5.6,1.5,.85),-s*3,1.4,s*5.4,'#917050',-s*.49,.4);
      for(const x of [-4,1,5])part(new THREE.DodecahedronGeometry(1.4+.35*Math.cos(x*s),0),x,1.15,s*(1.8+Math.cos(x)*2),snow?'#746253':'#805539',x,s);
    }
  }else for(const s of side?[side]:[-1,1]){
    for(let j=0;j<4;j++)part(new THREE.BoxGeometry(13.94,1.76,.6),0,-5.4+j*1.84,s*5.95,j===3?'#9b7952':j%2?'#76553b':'#866044');
    for(const x of [-4.9,3.9])part(new THREE.BoxGeometry(1.03,8.45,1.05),x,-2.18,s*5.23,'#5b402e');
    part(new THREE.BoxGeometry(13.9,.56,1.42),0,1.42,s*6.19,'#ab885f');
  }
  const result=mergeGeometries(parts);
  parts.forEach(p=>p.dispose());
  return result;
}
