// 程序材质只在首次使用时烘焙。颜色、粗糙度和法线共用同一组表面特征。
const clamp = n => Math.min(1, Math.max(0, n));
const byte = n => Math.min(255, Math.max(0, n));
function noise(x, y) {
  let h = Math.imul(x, 0x7feb352d) ^ Math.imul(y, 0x846ca68b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// 低频底色跨贴图边界连续。高低两层斑驳采用不同网格尺寸。
function patina(x, y, width, height, cell) {
  const tx = (x % cell) / cell, ty = (y % cell) / cell;
  const a = Math.floor(x / cell), b = Math.floor(y / cell);
  const c = (a + 1) % (width / cell), d = (b + 1) % (height / cell);
  return (noise(a,b) * (1 - tx) + noise(c,b) * tx) * (1 - ty) +
    (noise(a,d) * (1 - tx) + noise(c,d) * tx) * ty;
}

// 两端落地点较深，朝跑道中部逐渐淡出。双轮间距、滑行距离及偏移由序号生成。
function rubberMarks(width, height) {
  const marks = new Float32Array(width * height);
  for (let i = 0; i < 44; i++) {
    const start = 24 + Math.floor(noise(i,11) * 100);
    const length = Math.floor(18 + noise(i,23) * 160);
    const offset = (noise(i,43) - .5) * 10;
    const halfWidth = 4 + 9 * noise(i,31);
    for (let t = 0; t < length; t++) {
      const x = i % 2 ? start + t : width - 1 - start - t;
      const strength = (1 - t / length) * clamp(t / 5) * (.1 + .32 * noise(i,19));
      const center = height * .5 + offset + (noise(i,71) - .5) * t * .034;
      for (let side = -1; side <= 1; side += 2) {
        const y = center + side * halfWidth;
        const at = Math.floor(y) * width + x;
        marks[at] += strength * (1 - y % 1);
        marks[at + width] += strength * (y % 1);
      }
    }
  }
  return marks;
}

const dimensions = {
  aircraft: [256,256], armor: [256,256], armorCamo: [256,256],
  marineHull: [512,128], runway: [512,64],
};

export function bakeFinish(kind) {
  const [width, height] = dimensions[kind] ?? [128,128];
  const pixels = width * height, color = new Uint8Array(pixels * 4);
  const rough = new Uint8Array(color.length), normal = new Uint8Array(color.length);
  const relief = new Float32Array(pixels);
  const marks = kind === 'runway' ? rubberMarks(width, height) : null;
  const hull = kind === 'marineHull', fabric = kind === 'uniform' || kind === 'fabric';
  const armor = kind === 'armor' || kind === 'armorCamo';
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const pixel = y * width + x, i = pixel * 4;
    const grain = noise(x + 239,y + 541);
    const mottling = patina(x,y,width,height,32) * .68 + patina(x,y,width,height,8) * .32;
    let tone = 239 + grain * 10 + mottling * 5, r = 1, g = 1, b = 1;
    let bump = grain * 7, matte = 175 + mottling * 18 + grain * 20;
    if (fabric) {
      // 斜纹经纬、细小起绒和折光。布料本色仍取各角色原有的材质色。
      const thread = (x + y * 2) % 8 < 4, tuft = grain > .95;
      tone = 229 + mottling * 11 + grain * 7 + (thread ? 6 : 0);
      bump = (thread ? 19 : 3) + (tuft ? 9 : 0) + grain * 6;
      matte = 220 + (thread ? 14 : 0) + 16 * grain;
      if (kind === 'uniform') {
        const pattern = mottling + (noise(x >> 2, y >> 2) - .5) * .19;
        if (pattern < .34) { r=.48; g=.55; b=.45; }
        else if (pattern < .52) { r=.7; g=.77; b=.63; }
        else if (pattern < .62) { r=.92; g=.89; b=.71; }
        else { r=.87; g=.93; b=.81; }
      }
    } else if (kind === 'rubber') {
      const pore = grain < .07;
      tone = 232 + mottling * 14 + grain * 8 - (pore ? 11 : 0);
      bump = grain * 10 - (pore ? 22 : 0);
      matte = 221 + 21 * grain + 12 * mottling;
    } else if (kind === 'aircraft') {
      // 横向错缝、长短交替的面板，局部圆角检修盖和沿接缝分布的细小铆点。
      const row = y >> 6, py = y % 64, span = row % 2 ? 128 : 64;
      const px = (x + 23 * row) % span;
      const seam = px === 0 || py === 0, edge = px === 1 || py === 1;
      const rivet = ((px === 4 || px === span - 4) && py % 12 < 2) ||
        ((py === 4 || py === 59) && px % 12 < 2);
      const hatchX = Math.max(0, Math.abs(px - 39) - 10);
      const hatchY = Math.max(0, Math.abs(py - 27) - 6);
      const corner = hatchX * hatchX + hatchY * hatchY;
      const hatch = span === 128 && corner >= 12 && corner <= 21;
      const wash = (py < 7 ? 1 - py / 7 : 0) * mottling;
      const panel = noise(Math.floor((x + 23 * row) / span) % (width / span),row);
      tone = 224 + grain * 8 + panel * 14 + mottling * 7 - wash * 24 -
        (seam || hatch ? 66 : rivet ? 37 : edge ? -7 : 0);
      bump = (seam || hatch ? -35 : rivet ? 20 : 0) + grain * 6;
      matte = 153 + panel * 45 + grain * 14 + (seam || hatch ? 34 : rivet ? -36 : 0);
      b = .99 + .016 * panel;
    } else if (armor) {
      const scuff = y % 16 === 1 && mottling > .63 && grain > .32;
      const chip = grain > .935 && mottling < .32;
      const dust = clamp((mottling - .41) * 2.4);
      tone = 221 + grain * 17 + mottling * 11 + (chip ? 21 : scuff ? 7 : 0);
      matte = chip ? 94 : scuff ? 135 : 174 + grain * 32 + dust * 44;
      bump = (grain - .5) * 15 - (scuff ? 14 : chip ? 29 : 0);
      if (kind === 'armorCamo') {
        const pattern = patina(x,y,width,height,64) * .65 + mottling * .35 + (noise(x >> 3,y >> 3) - .5) * .09;
        if (pattern < .34) { r=.44; g=.51; b=.4; }
        else if (pattern < .58) { r=.67; g=.73; b=.55; }
        else { r=.87; g=.89; b=.69; }
      }
      g *= 1 - .042 * dust;
      b *= 1 - .13 * dust;
    } else if (hull) {
      // 船壳横向按船长展开，竖向自下向上。潮线轻微起伏，褐色水痕自板缝往下变浅。
      const h = y / (height - 1), dry = clamp((h - .29 - .025 * mottling) * 19);
      const plate = (x + (y >> 5) * 19) % 64, row = y % 32;
      const seam = plate === 0 || row === 0;
      const drip = clamp(1 - Math.abs(plate - 3) / 4) * row / 32 * (.25 + mottling);
      const salt = clamp(1 - Math.abs(h - .395 - .028 * mottling) * 14) * (.25 + grain);
      tone = 147 + 78 * dry + grain * 9 + mottling * 14 - (seam ? 16 : 0) - drip * 20 + salt * 21;
      g = 1 - .095 * drip + .02 * (1 - dry);
      b = 1 - .188 * drip + .05 * (1 - dry);
      bump = grain * 6 - (seam ? 24 : 0) + salt * 7;
      matte = 137 + dry * 73 + grain * 14 - drip * 23 + salt * 20;
    } else if (kind === 'deck') {
      const seam = x % 64 === 0 || y % 64 === 0;
      const rib = (x + y) % 16 < 2 || (x - y + width) % 16 < 2;
      const wear = clamp((mottling - .42) * 3);
      tone = 223 + grain * 14 + wear * 12 - (seam ? 34 : rib ? 17 : 0);
      bump = (rib ? 23 : 0) - (seam ? 21 : 0) + grain * 9;
      matte = 229 + grain * 20 - wear * 42 - (rib ? 25 : 0);
    } else if (kind === 'runway') {
      const rubber = clamp(marks[pixel]);
      const strip = y % 16 === 0 ? 14 : 0;
      tone = 208 + grain * 26 + mottling * 19 - rubber * 103 - strip;
      bump = grain * 19 - strip;
      matte = 226 + grain * 22 - rubber * 65;
    } else if (kind === 'concrete') {
      const seam = x % 32 === 0 || y % 32 === 0;
      const slab = noise(x >> 5,y >> 5), pore = grain < .036;
      tone = 204 + slab * 21 + grain * 14 + mottling * 16 - (seam ? 43 : pore ? 28 : 0);
      bump = grain * 9 - (seam ? 35 : pore ? 15 : 0);
      matte = 216 + grain * 27 + mottling * 11 - (seam ? 23 : 0);
      b = .965 + slab * .035;
    } else if (kind === 'cladding') {
      const rib = x % 16, edge = rib <= 2, shadow = rib === 3 || rib === 15;
      const pin = rib === 1 && y % 64 === 9;
      const streak = edge ? clamp((y % 64 - 3) / 6) * mottling : 0;
      tone = 226 + grain * 9 + mottling * 9 + (edge ? 10 : shadow ? -36 : 0) - streak * 19;
      bump = grain * 4 + (pin ? 65 : edge ? 45 : 0);
      matte = 188 + grain * 16 + mottling * 23 - (edge ? 30 : 0);
    } else {
      const scratch = y % 8 === 0 && mottling < .32 && grain > .25;
      if (scratch) { tone -= 16; bump -= 19; matte -= 31; }
    }
    color[i] = byte(tone * r); color[i+1] = byte(tone * g); color[i+2] = byte(tone * b);
    rough[i] = rough[i+1] = rough[i+2] = byte(matte);
    relief[pixel] = bump;
    color[i+3] = rough[i+3] = normal[i+3] = 255;
  }
  // 直接用高度差计算切线空间法线，纹理首尾也能取到相邻像素。
  for (let y = 0; y < height; y++) {
    const above = (hull ? Math.max(0,y-1) : (y + height - 1) % height) * width;
    const below = (hull ? Math.min(height-1,y+1) : (y + 1) % height) * width;
    for (let x = 0; x < width; x++) {
      const p = y * width + x, i = p * 4;
      const dx = relief[x ? p-1 : p+width-1] - relief[x === width-1 ? p-width+1 : p+1];
      const dy = relief[above+x] - relief[below+x];
      const strength = 127 / Math.sqrt(dx * dx + dy * dy + 95 * 95);
      normal[i] = Math.round(128 + dx * strength);
      normal[i+1] = Math.round(128 + dy * strength);
      normal[i+2] = Math.round(128 + 95 * strength);
    }
  }
  return { width, height, color, normal, rough };
}
