import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { bodyLoft, craftedMaterial, mergeParts, roundedPart } from './model-craft.js';
import { formaGeometry } from './forma-world.js';
import { PERSONNEL_STYLES } from './personnel-identity.js';

const compact = mergeParts;

// 同一关节上的配件用顶点色保留原色，给独立抬头的颈关节留出绘制预算。
function tintedBatch(parent,base,exclude=[]){
  const meshes=parent.children.filter(m=>m.isMesh&&!exclude.includes(m.material.name));
  if(meshes.length<2)return;
  const material=meshes.find(m=>m.material.name===base)?.material.clone();
  if(!material)return;
  material.vertexColors=true;material.color.set(0xffffff);
  const pieces=meshes.map(m=>{
    const g=m.geometry;
    const colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3)m.material.color.toArray(colors,i);
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    m.removeFromParent();return g;
  });
  const batch=new THREE.Mesh(mergeGeometries(pieces),material);
  batch.castShadow=batch.receiveShadow=true;parent.add(batch);
  for(const g of pieces)g.dispose();
}

// 镜片沿脸颊向两侧弯折，鼻梁处向上收口。镜框比镜片略宽并退后一层。
function goggleSurface(segments, frame) {
  const positions = [], uv = [], indices = [];
  const arc = frame ? 1.53 : 1.43;
  const depth = frame ? .141 : .146;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, angle = (2 * t - 1) * arc;
    const nose = Math.max(0, 1 - Math.abs(angle) / .42);
    const bottom = 1.725 + .018 * nose + .012 * Math.abs(Math.sin(angle));
    const x = .012 + depth * Math.cos(angle);
    const z = (frame ? .122 : .125) * Math.sin(angle);
    positions.push(x, bottom - (frame ? .005 : 0), z, x, 1.778 + (frame ? .004 : 0), z);
    uv.push(t, 0, t, 1);
    if (i) { const n = 2*i; indices.push(n-2,n-1,n,n,n-1,n+1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setIndex(indices); g.computeVertexNormals(); return g;
}

export function createPersonnel(type, { distant = false } = {}) {
  const root = new THREE.Group(); root.name = type;
  const group = new THREE.Group(); group.name = 'upper_body'; root.add(group);
  const weaponPose = new THREE.Group(); weaponPose.name = 'weapon_pose'; group.add(weaponPose);
  const spy = type === 'scout', engineer = type === 'engineer' || type === 'evacuee';
  const style = PERSONNEL_STYLES[type] || PERSONNEL_STYLES.rifle;
  const fabric = craftedMaterial(style.material, style.fabric, spy || engineer ? 'fabric' : 'uniform', .95, 0);
  const dark = craftedMaterial('皮革与橡胶', '#252b2d', 'rubber', .87, 0);
  const armor = craftedMaterial('携行具', style.gear, type === 'rifle' ? 'uniform' : 'fabric', .9, 0);
  const steel = craftedMaterial('武器金属', '#677176', 'coating', .5, .65);
  const skin = type === 'rifle' ? null : new THREE.MeshStandardMaterial({ name: '皮肤', color: '#bb937c', roughness: .85 });
  const shirt = craftedMaterial('衬衣与工程护具', engineer ? style.gear : '#dce5ed', 'fabric', .92, 0);
  const team = new THREE.MeshStandardMaterial({ name: '阵营标识', color: '#64d8e4', emissive: '#64d8e4', emissiveIntensity: .12, roughness: .7 });
  const mesh = (parent, geometry, material, position, rotation) => {
    const m = new THREE.Mesh(geometry, material); m.position.set(...position); if (rotation) m.rotation.set(...rotation); parent.add(m); return m;
  };
  const box = (parent, mat, pos, size, rotation) => mesh(parent, distant || Math.min(...size) < .025 ? new THREE.BoxGeometry(...size) : roundedPart(size, .02), mat, pos, rotation);
  const sphere = (parent, mat, pos, radius, scale = [1, 1, 1]) => { const m = mesh(parent, new THREE.SphereGeometry(radius, distant ? 6 : 12, distant ? 4 : 8), mat, pos); m.scale.set(...scale); return m; };
  const limb = (parent, mat, from, to, radius) => {
    const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), length = a.distanceTo(b);
    // 耳麦线、挂带和通信天线端点埋在连接件中，无须为每个线段绘制两个半球。
    const geometry = distant ? new THREE.CylinderGeometry(radius,radius,length,4)
      : radius <= .015 ? new THREE.CylinderGeometry(radius,radius,length,6,1,true)
      : new THREE.CapsuleGeometry(radius,Math.max(.01,length-radius*2),3,10);
    const m = mesh(parent, geometry, mat, a.clone().add(b).multiplyScalar(.5).toArray());
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize()); return m;
  };
  // 肩、肘、袖口的截面各不相同，弯臂时袖口贴住手腕，避免圆柱关节断开。
  const sleeve = (parent, from, to, forearm) => {
    if (distant) return limb(parent, fabric, from, to, forearm ? .068 : .084);
    const start = new THREE.Vector3(...from), dir = new THREE.Vector3(...to).sub(start);
    const profile = forearm
      ? [[-.04,.053],[.12,.062],[.27,.057],[.33,.067],[.41,.059],[.74,.049],[.82,.055],[.87,.039],[.99,.037]]
      : [[-.025,.071],[.18,.076],[.52,.066],[.65,.073],[.71,.066],[.89,.068],[1.04,.053]];
    const length = dir.length();
    const shape = bodyLoft(profile.map(([t, r]) => [t * length, r * 1.22, r * 1.15]), 10);
    const part = mesh(parent, shape, fabric, from);
    part.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0), dir.normalize());
    if (forearm) {
      sphere(parent, fabric, from, .074);
      // 袖口压在手套之上，屈肘时保持腕部闭合。
      const cuff = mesh(parent, new THREE.CylinderGeometry(.051,.061,.038,8), dark, start.addScaledVector(dir, length * .89).toArray());
      cuff.quaternion.copy(part.quaternion);
    }
  };
  const torso = distant
    ? [[.88,.12,.16],[1.03,.145,.18],[1.35,.15,.22],[1.45,.12,.235],[1.51,.075,.13]]
    : [[.88,.12,.16],[.98,.133,.173],[1.015,.152,.186],[1.05,.146,.18],[1.1,.143,.176],
      [1.16,.14,.182],[1.30,.154,.214],[1.385,.148,.224],[1.435,.129,.235],[1.488,.097,.189],[1.515,.08,.115]];
  mesh(group, bodyLoft(torso, distant ? 8 : 20).scale(1.11,1,1.09), fabric, [0,0,0]);
  sphere(group, fabric, [-.015,.925,0], .15, [1,.92,1.35]);
  box(group, dark, [0,.94,0], [.307,.066,.394]);
  box(group, spy || engineer ? steel : dark, [.161,.94,0], [.03,.035,.045]);
  // 面罩、双镜、头盔和耳机共享头部位移，俯身时仍压住衣领。
  const head = new THREE.Group();
  head.position.set(.041, -.067, 0);
  group.add(head);
  mesh(group, bodyLoft(distant ? [[1.406,.145,.236],[1.57,.108,.117]] : [[1.39,.163,.218],[1.471,.158,.253],[1.504,.142,.208],
    [1.54,.125,.148],[1.567,.119,.127],[1.572,.081,.094]],distant ? 7 : 14), fabric,[0,0,0]);
  if (type === 'rifle') {
    const cloth = craftedMaterial('深灰布面罩', '#485454', 'fabric', .98, 0);
    const lens = new THREE.MeshStandardMaterial({name:'烟黑护目镜',color:'#222c30',roughness:.18,metalness:.27});
    // 从衣领一直收进头盔内沿，替换被遮住的脸，转头或换远景时都不会露出原五官。
    const profile = [
      [1.49,.080,.101],[1.58,.076,.084],[1.635,.087,.093,.013],
      [1.685,.110,.104,.020],[1.72,.122,.109,.013],
      [1.757,.105,.111,.013],[1.81,.097,.104]
    ];
    const silhouette = distant ? [profile[0], profile[2], profile[4], profile[6]] : profile;
    mesh(head, bodyLoft(silhouette, distant ? 6 : 18), cloth, [0,0,0]);
    mesh(head,bodyLoft([[1.745,.113,.115,.010],[1.770,.113,.115,.010]],distant ? 8 : 16),dark,[0,0,0]);
    mesh(head,goggleSurface(distant ? 6 : 16,true),dark,[0,0,0]);
    mesh(head,goggleSurface(distant ? 6 : 16,false),lens,[0,0,0]);
    // 头盔上的备用镜高于眼前镜片，使用同一镜片材质合批。
    const helmetLens = goggleSurface(distant ? 6 : 16, false);
    helmetLens.translate(0, -1.75, 0).scale(.95, .90, 1.09);
    mesh(head, helmetLens, lens, [0, 1.847, 0]);
    mesh(head, bodyLoft([[1.831,.133,.146],[1.852,.132,.144]], distant ? 8 : 16), dark, [0,0,0]);
    if (!distant) {
      // 颈部压褶与包边共用同一块面料，面罩始终收进衣领。
      mesh(head, bodyLoft([[1.485,.101,.119],[1.516,.112,.125],[1.53,.094,.114],[1.549,.109,.121],[1.57,.093,.102],[1.593,.09,.096]],16), cloth,[0,0,0]);
      for (const side of [-1,1]) {
        limb(head, dark, [.139,1.719,side*.037], [.086,1.656,side*.079], .003);
        limb(head, dark, [.086,1.656,side*.079], [.037,1.643,side*.094], .003);
      }
      const mount = [.004, 1.744, .141];
      const bend = [.088, 1.69, .144];
      const tip = [.135, 1.677, .068];
      sphere(head, dark, mount, .032, [.74, 1.16, .64]);
      limb(head, dark, mount, bend, .007);
      limb(head, dark, bend, tip, .007);
      sphere(head, dark, tip, .024, [.78, .83, 1.28]);
    }
  } else {
    mesh(head, bodyLoft([[1.475,.075,.081],[1.555,.066,.069],[1.638,.066,.068,.014]], distant ? 7 : 14),skin,[0,0,0]);
    if (!distant) mesh(head, bodyLoft([[1.48,.099,.134],[1.522,.093,.116],[1.544,.084,.088],[1.545,.06,.063]],14),fabric,[0,0,0]);
    if (distant) sphere(head, skin, [.015,1.745,0], .126, [.86,1.11,.85]);
    else {
      mesh(head, bodyLoft([[1.61,.044,.045,.044],[1.628,.064,.061,.045],[1.656,.081,.078,.033],
        [1.71,.105,.094,.015],[1.741,.114,.103,.012],[1.761,.108,.103,.01],
        [1.783,.112,.101,.009],[1.816,.104,.091],[1.865,.069,.068],[1.88,.025,.024]],18), skin,[0,0,0]);
      sphere(head, skin, [.124,1.726,0], .022, [.95,1.14,.65]);
      box(head, dark,[.116,1.678,0],[.005,.003,.043]);
    }
    for (const side of [-1,1]) {
      sphere(head, skin, [.003,1.725,side*.11], .026, [.65,1,.55]);
      if (!spy) {
        sphere(head, dark, [.109,1.753,side*.043], .012, [.35,.6,1]);
        box(head, dark, [.111,1.767,side*.044], [.012,.007,.034], [side*.1,side*.34,0]);
      }
    }
  }
  for (const side of [-1,1]) {
    const leg = new THREE.Group(); leg.name = side < 0 ? 'leg_left' : 'leg_right'; leg.position.set(-.01,.91,side*.112); root.add(leg);
    const upper = distant ? [[-.44,.068,.075],[-.24,.086,.086],[0,.09,.085]] :
      [[-.44,.067,.075],[-.36,.079,.08],[-.32,.073,.078],[-.29,.088,.085],[-.25,.085,.086],[-.10,.099,.09],[0,.09,.085]];
    mesh(leg, bodyLoft(upper, distant ? 7 : 14).scale(1.24,1,1.2), fabric, [0,0,0]);
    const knee = new THREE.Group(); knee.name = side < 0 ? 'knee_left' : 'knee_right'; knee.position.y = -.43; leg.add(knee);
    const lower = distant ? [[-.36,.052,.055],[-.15,.073,.069],[.035,.065,.075]] :
      [[-.371,.049,.055],[-.30,.061,.064],[-.264,.053,.056],[-.24,.067,.066],[-.22,.061,.066],[-.14,.077,.069,-.008],[-.07,.071,.07],[.035,.065,.075]];
    mesh(knee, bodyLoft(lower, distant ? 7 : 14).scale(1.21,1,1.17), fabric, [0,0,0]);
    if (distant) box(knee, dark, [.026,-.376,0], [.18,.117,.134]);
    else {
      sphere(knee, fabric, [0,0,0], .082, [1,1,1.06]);
      const ankle = new THREE.Group(); ankle.name = side < 0 ? 'ankle_left' : 'ankle_right';
      ankle.position.y = -.375; knee.add(ankle);
      mesh(ankle, bodyLoft([[-.064,.111,.064,.039],[-.025,.11,.065,.038],[.002,.097,.064,.03],
        [.038,.068,.064,.003],[.082,.07,.073],[.09,.073,.075],[.094,.052,.052]],12), dark,[0,0,0]);
      box(ankle, dark, [.039,-.062,0], [.224,.023,.132]);
      for (const x of [-.056,-.021,.027,.055,.083,.112,.136]) box(ankle, dark,[x,-.075,0],[.017,.011,.127]);
    }
    if (!spy) {
      const pad = type === 'rifle' ? fabric : armor;
      sphere(knee, pad, [.074,.0,0], .083, [.5,1.18,.95]);
      box(leg, fabric, [-.01,-.16,side*.099], [.125,.16,.042]);
      if (!distant) {
        box(knee, pad, [.102,-.045,0], [.009,.015,.10]);
        box(leg, fabric, [-.01,-.11,side*.122], [.118,.029,.012]);
      }
    }
  }
  // 步枪手的前臂与手腕围绕枪托、握把和护木布置，避免武器悬空。
  for (const side of [-1,1]) {
    const arm = spy || engineer ? group : weaponPose;
    const shoulder = [-.005,1.425,side*.242];
    const elbow = spy || engineer ? (side < 0 ? [.036,1.176,-.299] : [-.025,1.19,.307]) : side < 0 ? [.235,1.219,-.189] : [-.028,1.18,.286];
    const hand = spy || engineer ? (side < 0 ? [.238,1.074,-.205] : [.043,.964,.289]) :
      side < 0 ? [.427,1.408,.071] : [.192,1.396,.129];
    sphere(arm, fabric, shoulder, .098, [1,1,.94]);
    sleeve(arm, shoulder, elbow, false); sleeve(arm, elbow, hand, true);
    sphere(arm, spy ? skin : dark, hand, .062, [1,.96,.94]);
    if (!spy) {
      box(group, team, [.012,1.399,side*.329], [.075,.097,.009]);
      box(group, armor, [-.002,1.32,side*.321], [.083,.112,.029]);
    }
  }
  if (spy) {
    box(group, shirt, [.135,1.35,0], [.025,.25,.12]); box(group, dark, [.154,1.34,0], [.015,.23,.023]);
    for (const side of [-1,1]) box(group, fabric, [.133,1.40,side*.079], [.035,.18,.075], [side*.22,0,0]);
    const hair = mesh(head, new THREE.SphereGeometry(.13,distant ? 6 : 20,distant ? 4 : 12,0,Math.PI*2,0,Math.PI*.48), dark, [.003,1.76,0]); hair.scale.set(.86,1.09,.89);
    for (const side of [-1,1]) box(head, dark, [.12,1.764,side*.049], [.022,.041,.061]);
    box(head, steel, [.13,1.766,0], [.015,.007,.039]);
    box(group, dark, [.04,.76,.28], [.11,.29,.33]); box(group, steel, [.10,.79,.28], [.01,.022,.028]);
    for (const z of [.15,.41]) box(group, steel, [.04,.765,z], [.112,.27,.008]);
    limb(group, dark, [.035,.91,.225], [.035,.96,.225], .012); limb(group, dark, [.035,.91,.335], [.035,.96,.335], .012);
    limb(group, dark, [.035,.96,.225], [.035,.96,.335], .012);
    // 深蓝外套、眼镜与手提箱形成独立轮廓；浅色肩部识别块在俯视镜头也可见。
    box(group, armor, [-.02,1.49,0], [.16,.046,.435]);
    // 外套下摆逐渐放宽，角色转身时仍能凭侧面轮廓认出侦察员。
    const hem = distant ? [[.77,.144,.198],[1.12,.137,.18]] : [[.77,.144,.198],[.82,.151,.20],[1.02,.132,.17],[1.12,.137,.18]];
    mesh(group,bodyLoft(hem,distant?6:14),fabric,[-.014,0,0]);
  } else {
    const helmetGeometry = distant ? new THREE.SphereGeometry(1,6,4,0,Math.PI*2,0,Math.PI*.59) : formaGeometry('field-helmet');
    const helmet = mesh(head,helmetGeometry,engineer ? shirt : armor,[0,1.79,0]);
    helmet.scale.set(.14,.115,.143);
    const rim = mesh(head, new THREE.TorusGeometry(engineer ? .156 : .137,engineer ? .017 : .009,distant ? 3 : 6,distant ? 8 : 28), engineer ? shirt : dark, [0,1.783,0], [Math.PI/2,0,0]); rim.scale.y=1.02;
    // 顶视镜头能看到的识别带与肩章共用材质，合批后不增加人物绘制批次。
    box(head, team, [-.01,1.903,0], [.13,.012,.045]);
    for (const side of [-1,1]) {
      limb(head, dark, [-.015,1.77,side*.115], [.08,1.64,side*.048], .007);
      box(group, armor, [.105,1.31,side*.135], [.05,.37,.055], [0,side*.1,0]);
      limb(group, armor, [-.16,1.43,side*.14], [.15,1.34,side*.14], .015);
      if (!distant) {
        box(head, dark, [.0,1.82,side*.137], [.13,.035,.012]);
        box(head, armor, [-.03,1.727,side*.13], [.055,.075,.025]);
        limb(head, dark, [-.03,1.706,side*.14], [.10,1.69,side*.075], .006);
        for (const y of [1.15,1.22,1.29]) box(group, dark, [-.294,y,side*.073], [.006,.008,.062]);
      }
    }
    if (!distant) box(head, dark, [.135,1.845,0], [.025,.045,.041]);
    box(group, armor, [.147,1.255,0], [.07,.34,.29]); box(group, armor, [-.17,1.255,0], [.065,.32,.27]);
    for (const z of [-.095,0,.095]) {
      box(group, fabric, [.205,1.17,z], [.065,.115,.085]); box(group, dark, [.24,1.22,z], [.008,.025,.074]);
    }
    for (const y of [1.27,1.30,1.33]) box(group, dark, [.188,y,0], [.01,.008,.25]);
    box(group, fabric, [-.235,1.25,0], [.105,.35,.25]);
    box(group, dark, [-.29,1.36,0], [.012,.02,.23]); box(group, dark, [-.28,1.12,0], [.012,.023,.21]);
    box(group, dark, [-.20,1.42,.14], [.09,.12,.065]); limb(group, dark, [-.2,1.48,.14], [-.23,1.68,.14], .006);
    if (engineer) {
      // 蓝灰工装配赭黄安全帽和宽背心，工具箱保留原有手部位置。
      box(group, shirt, [.19,1.34,0], [.045,.24,.29]);
      box(group, shirt, [-.29,1.34,0], [.025,.23,.26]);
      box(head, shirt, [0,1.895,0], [.23,.024,.10]);
      box(group, shirt, [.045,.76,.28], [.13,.27,.30]);
      // 肩部反光条随上身一起运动，远景和近景使用同一组位置。
      for(const side of [-1,1]) {
        box(group,team,[.19,1.37,side*.092],[.055,.028,.062]);
        box(group,shirt,[-.03,1.484,side*.182],[.18,.031,.065]);
      }
      box(group, dark, [.045,.947,.28], [.044,.038,.162]);
      for (const z of [.204,.356]) box(group, dark, [.045,.919,z], [.043,.086,.023]);
      if (!distant) {
        box(group, dark, [.046,.79,.28], [.139,.027,.307]);
        for (const z of [-.086,.086]) box(group, steel, [.216,1.316,z], [.011,.025,.07]);
        for (const side of [-1,1]) box(group, shirt, [.024,1.344,.338 * side], [.105,.037,.01]);
      }
      for (const z of [.18,.38]) box(group, steel, [.115,.76,z], [.012,.23,.018]);
      box(group, steel, [.045,.79,.435], [.055,.03,.008]);
    } else {
      // 肩窝、瞄具与枪口共用一条轴线。手掌贴合前护木和后握把。
      box(weaponPose, dark, [.301,1.448,.102], [.265,.064,.055]);
      box(weaponPose, dark, [.112,1.436,.102], [.155,.085,.058], [0,0,.12]);
      box(weaponPose, dark, [.192,1.390,.102], [.043,.104,.054], [0,0,-.21]);
      box(weaponPose, dark, [.279,1.352,.102], [.068,.157,.048], [0,0,.19]);
      box(weaponPose, steel, [.456,1.445,.102], [.176,.048,.05]);
      limb(weaponPose, steel, [.54,1.448,.102], [.733,1.448,.102], .014);
      limb(weaponPose, dark, [.719,1.448,.102], [.77,1.448,.102], .021);
      box(weaponPose, dark, [.295,1.506,.102], [.069,.059,.056]);
      if (!distant) {
        for (let x=.37; x<.54; x+=.021) {
          box(weaponPose, dark, [x,1.48,.102], [.008,.019,.063]);
          box(weaponPose, dark, [x,1.447,.128], [.009,.018,.004]);
        }
        // 环形目镜、准星、背带和握枪手指不额外占用材质。
        mesh(weaponPose, new THREE.TorusGeometry(.026,.006,4,10), steel, [.331,1.509,.102], [0,Math.PI/2,0]);
        box(weaponPose, steel, [.336,1.509,.102], [.004,.033,.031]);
        box(weaponPose, dark, [.54,1.477,.102], [.014,.056,.018]);
        limb(weaponPose, dark, [.061,1.396,.14], [.23,1.23,.174], .006);
        limb(weaponPose, dark, [.23,1.23,.174], [.5,1.421,.145], .006);
        for (const dx of [-.022,0,.022]) box(weaponPose, dark, [.428 + dx,1.43,.079], [.016,.059,.05], [0,0,.12]);
        // 背包上压卷布、扣带和肩带调节扣，顶视与背视都能看到。
        limb(group, armor, [-.23,1.448,-.148], [-.23,1.448,.148], .053);
        for (const side of [-1,1]) {
          const z = side * .089;
          mesh(group, new THREE.TorusGeometry(.054,.007,4,10), dark, [-.23,1.448,z], [0,0,0]);
          box(group, dark, [-.295,1.231,z], [.014,.284,.018]);
          box(group, armor, [-.301,1.303,z], [.014,.038,.031]);
          box(group, dark, [.13,1.388,side*.143], [.014,.033,.051]);
          box(group, armor, [-.157,1.122,side*.161], [.109,.135,.078]);
          box(group, dark, [-.15,1.15,side*.203], [.085,.018,.008]);
        }
      }
    }
  }
  // 近景绕衣领转动头盔，远景仍与躯干合批。
  if(distant){
    for (const part of [...head.children]) {
      part.position.add(head.position);
      group.add(part);
    }
    head.removeFromParent();
  }else{
    head.name='neck';head.position.y+=1.56;
    for(const part of head.children)part.position.y-=1.56;
  }
  root.userData.detailVersion = 5;
  root.userData.personnelRole = type;
  if(distant){
    const removed=[];
    root.traverse(m=>{if(!m.isMesh||m.material===team)return;m.geometry.computeBoundingBox();const size=m.geometry.boundingBox.getSize(new THREE.Vector3());if(Math.max(size.x,size.y,size.z)<.095||Math.min(size.x,size.y,size.z)<.013)removed.push(m);});
    for(const m of removed){m.removeFromParent();m.geometry.dispose();}
  }
  compact(root);
  if(!distant){
    tintedBatch(head,type==='rifle'?'深灰布面罩':'皮肤',['烟黑护目镜','阵营标识']);
    if(type==='rifle')tintedBatch(weaponPose,'皮革与橡胶',[fabric.name]);
  }
  if (type === 'rifle') {
    // 围绕肩关节转动，枪口作为渲染锚点，近远景共用实际姿态。
    weaponPose.position.y = 1.425;
    for (const part of weaponPose.children) part.position.y -= weaponPose.position.y;
    if (!distant) {
      const muzzle = new THREE.Object3D(); muzzle.name = 'open_asset_muzzle';
      muzzle.position.set(.77, 1.448 - weaponPose.position.y, .102); weaponPose.add(muzzle);
    }
  }
  group.position.y = 1;
  for (const child of group.children) child.position.y -= 1;
  return root;
}

export function createResourceModel(type) {
  const model=new THREE.Group();model.name=`resource_${type}`;
  const materials={steel:new THREE.MeshStandardMaterial({color:'#64747b',roughness:.6,metalness:.6}),dark:new THREE.MeshStandardMaterial({color:'#27373b',roughness:.8}),wood:new THREE.MeshStandardMaterial({color:'#94865d',roughness:.95}),panel:new THREE.MeshStandardMaterial({color:'#376c87',roughness:.35,metalness:.5}),team:new THREE.MeshStandardMaterial({color:'#dabf78',emissive:'#dabf78',emissiveIntensity:.16})};materials.team.name='阵营标识';
  let cases;
  const box=(mat,x,y,z,w,h,d)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),materials[mat]);m.position.set(x,y,z);model.add(m);return m;};
  if (type === 'cache') {
    // 周转箱架在木托盘上，叉车孔、底梁和木条共用同一批次。
    for (const x of [-1.9,0,1.9]) box('wood',x,.072,0,.25,.144,3.6);
    for (let i=0;i<9;i++) box('wood',0,.17,(i-4)*.42,4.36,.06,.366);
  } else {
    box('dark',0,.1,0,6,.2,5);
    for (const side of [-1,1]) {
      box('steel',side*2.88,.21,0,.08,.04,4.8);
      for (let i=0;i<5;i++) box('team',side*2.54,.21,-1.85+i*.925,.36,.025,.16).rotation.y=.65;
    }
  }
  if (type==='depot') {
    // 主仓、卷帘门与通风机组；太阳能板的分格跟随面板角度。
    box('steel',-.8,1.18,0,3.8,1.96,3.6);
    box('dark',1.12,1,0,.12,1.65,1.52);
    for (let i=0;i<8;i++) box('steel',1.185,.3+i*.198,0,.04,.16,1.44);
    for (let i=0;i<11;i++) box('dark',-.8,2.167,-1.7+i*.34,3.81,.034,.045);
    for (const side of [-1,1]) {
      box('team',-.8,1.72,side*1.812,3.64,.14,.04);
      for (let i=0;i<5;i++) box('dark',i*.9-2.6,1.18,side*1.83,.095,1.98,.09);
      box('team',1.2,1.8,side*1.6,.15,.35,.15);
    }
    box('steel',-.86,2.25,-.65,1.02,.22,.65);
    for (let i=0;i<6;i++) box('dark',-1.22+i*.14,2.368,-.65,.056,.023,.53);
    box('steel',2,1,1.25,.75,1.6,1.2);
    box('dark',2,2.5,-1.4,.12,5,.12);
    box('dark',1.64,1.51,-.5,.13,2.62,.13);
    box('panel',1.65,2.9,-.5,1.8,.09,2.4).rotation.z=.18;
    for (let i=0;i<5;i++) box('steel',1.64,2.951,-1.69+i*.595,1.8,.027,.032).rotation.z=.18;
    for (let i=-2;i<=2;i++) box('steel',1.64+i*.441,2.951+i*.0803,-.5,.033,.027,2.4).rotation.z=.18;
  } else if (type==='cache') {
    const caseMaterial=new THREE.MeshStandardMaterial({name:'周转箱与锁扣',vertexColors:true,roughness:.8});
    const parts=[];
    for(const [x,y,z,yaw] of [[-1,.2,-.8,0],[1,.2,.5,.13],[-1,1.09,-.8,-.06]]){
      parts.push(formaGeometry('field-case').scale(.016,.016,.017).rotateY(yaw).translate(x,y,z));
      box('team',x+.45,y+.91,z,.30,.028,.26);
    }
    cases=new THREE.Mesh(mergeGeometries(parts),caseMaterial);
    cases.castShadow=cases.receiveShadow=true;parts.forEach(g=>g.dispose());
  }else{
    for (let i=0;i<5;i++) {
      const x=i%3*1.7-1.7,z=Math.floor(i/3)*2-1;
      box('steel',x,.5,z,1.4,.6,1.5);
      box('dark',x,.88,z,.9,.16,1);
      for (const side of [-1,1]) box('dark',x+side*.52,.52,z,.08,.62,1.53);
      for (let j=0;j<4;j++) box('steel',x,.974,z-.3+j*.2,.73,.04,.064);
    }
    box('team',0,1.1,-1,.7,.04,.8);box('steel',-2.6,.8,0,.16,1.6,.16);box('team',-2.6,1.6,0,.8,.30,.08);
  }
  compact(model);
  if(cases) model.add(cases);
  return model;
}
