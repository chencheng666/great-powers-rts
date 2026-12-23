import { prone } from './infantry-reaction.js';
import { peeking, underFire } from './trench-combat.js';
import { inCrater, sheltered } from './trenches.js';
import { inCover } from './tactical-rules.js';
import { turnToward } from './projectile-flight.js';

export function unitAnimation(entry, unit, dt, time, trench=false) {
  entry.animation ??= { x: unit.x, y: unit.y, heading: unit.angle, turnTravel: 0, aimPitch: 0, travel: 0, phase: 0, turret: unit.turretAngle, shot: unit.lastFireAt ?? -100, recoilAge: 10, speed: 0 };
  const a = entry.animation;
  if (dt <= 0) return a;
  const dx = unit.x - a.x, dy = unit.y - a.y, distance = Math.hypot(dx, dy);
  // 读档、重连或重新出现的位置跳变不转换成狂奔步态。
  const moving = distance > .001 && distance < 150;
  const signed = moving ? dx * Math.cos(unit.angle) + dy * Math.sin(unit.angle) : 0;
  a.travel += signed / entry.scale;
  const turn = Math.atan2(Math.sin(unit.angle - a.heading), Math.cos(unit.angle - a.heading));
  if (distance < 150 && Math.abs(turn) < 1) a.turnTravel += turn * 1.48;
  a.heading = unit.angle;
  a.phase += moving ? distance / (prone(unit,time)?1.8:trench ? 3.55 : 4.8) : 0;
  a.speed += ((moving ? Math.min(1, distance / Math.max(dt * 65, .001)) : 0) - a.speed) * (1 - Math.exp(-dt * 14));
  // 低姿行军时沿壕看路，举枪时快速转向真实目标，开火帧与弹道一致。
  const raised=trench && peeking(unit,time);
  const facing=(trench||prone(unit,time)) && !raised && moving ? unit.angle : unit.turretAngle;
  a.turret = raised && time-unit.lastFireAt<.12 ? facing :
    turnToward(a.turret, facing, dt * (raised ? 21 : trench ? 10 : 5));
  a.recoilAge += dt;
  if (Number.isFinite(unit.lastFireAt) && unit.lastFireAt > a.shot) {
    if (time - unit.lastFireAt < .5) a.recoilAge = 0;
    a.shot = unit.lastFireAt;
  }
  a.recoil = a.recoilAge < .06 ? Math.sin(a.recoilAge / .06 * Math.PI / 2) : Math.exp(-(a.recoilAge - .06) * 16);
  a.x = unit.x; a.y = unit.y;
  return a;
}

// 低姿由真实的掩体范围触发。抬枪只响应已看见的目标、警戒、护卫或实际开火。
function easePose(value, goal, dt, rate=10) {
  if (value === undefined) return goal;
  if (dt <= 0) return value;
  if (Math.abs(goal - value) < .001) return goal;
  return goal + (value - goal) * Math.exp(-dt * rate);
}

export function updatePersonnelPosture(entry, motion, unit, game, dt, aiming, trench=sheltered(game,unit)) {
  const guard = unit.combatStance === 'guard', held = unit.combatStance === 'ceasefire';
  const cover = !unit.embarkedIn && !(unit.deliveryUntil > game.time) && inCover(game.map, unit);
  const speed = Math.max(0, Math.min(1, motion.speed));
  const working = !unit.reaction && ['dig','repairTrench'].includes(unit.order?.type) && unit.order.progress>0;
  const down=prone(unit,game.time);
  motion.prone=easePose(motion.prone,down?1:0,dt,down?14:10);
  const duck = underFire(unit,game.time);
  const pit=trench && inCrater(game,unit);
  const raised = trench && peeking(unit,game.time);
  const fired = game.time - (unit.lastFireAt ?? -10) < .16;
  const rate = duck ? 24 : raised ? 21 : 12;
  const baseline = cover ? .265 * (1 - speed * .78) : guard ? .09 * (1 - speed) : 0;
  // 远景会放大步兵，随放大比例多屈膝，避免低姿时头盔露出土堤。
  const lower = duck ? .515+.32*Math.max(0,(entry.groundFactor||1)-1.7) : working ? .29+.13*Math.sin(game.time*8) :
    raised ? .012 : pit ? .41-.08*speed : trench ? .245+.045*speed : baseline;
  const bend = duck ? .88 : working ? .34 : raised ? .075 : pit ? .48 : .19+.29*speed;
  motion.trench=easePose(motion.trench,trench||duck?1:0,dt,16);
  motion.fold=easePose(motion.fold,trench||duck?bend:0,dt,rate);
  motion.brace=easePose(motion.brace,duck?1:0,dt,rate);
  motion.crouch=easePose(motion.crouch,lower,dt,trench?rate:10);
  if(raised&&fired&&dt>0){
    motion.crouch=lower;
    motion.fold=bend;
  }
  if (!entry.weaponPose || unit.type !== 'rifle') return;
  const shouldered = !held && (guard || aiming || cover || unit.escort?.leaderId != null);
  const pitch = duck ? -.56 : working ? -.76 : held ? -.54 :
    raised ? 0 : trench ? -.24-.11*speed : shouldered ? 0 : -.24;
  motion.carry = easePose(motion.carry, pitch, dt,rate);
  // 快速从行军切入射击时，开火帧的枪口也要对准目标。
  if (fired && !held && !duck && !working && dt > 0) motion.carry = 0;
  const sway = Math.sin(motion.phase * 2) * speed * .04;
  const breath = Math.sin(game.time * 2.2 + unit.id) * .008 * (1 - speed);
  entry.weaponPose.position.y=.425;
  entry.weaponPose.position.x = -.028 * (motion.recoil || 0);
  entry.weaponPose.rotation.z = motion.carry + (motion.fold||0) +
    (1-motion.trench)*(.48*motion.crouch+.085*speed) + (raised?0:sway) + breath;
}

// 近景从地形采样局部切平面，静止时复用。桥沿等高度突变不反推到膝关节。
export function sampleFooting(entry, ground, near) {
  if (!near) { entry.footing = null; return; }
  const { x, y } = entry.entity;
  const floor = entry.footing ??= {};
  if (floor.x === x && floor.y === y && floor.heading === entry.heading) return;
  const dx = Math.cos(entry.heading) * 2, dy = Math.sin(entry.heading) * 2;
  const slope = (a, b) => Math.abs(a - b) > 1.6 ? 0 : (a - b) / 4;
  floor.forward = slope(ground(x + dx, y + dy), ground(x - dx, y - dy));
  floor.side = slope(ground(x - dy, y + dx), ground(x + dy, y - dx));
  floor.x = x; floor.y = y; floor.heading = entry.heading;
}

// 行进时由位移决定步频。支撑脚以地面为基准沿身体后移，摆动脚跨过另一条腿。
// 角度均为局部关节角，现场和俯视共用同一组动作，不写入对局数据。
const turn = Math.PI * 2;
const thigh = .43, calf = .375, sole = .0805;
const clampCos = n => Math.min(1, Math.max(-1, n));
export function animateStride(entry, motion, id, time) {
  const { legs, upperBody } = entry;
  if (!upperBody) {
    // 月表机器人使用单节腿，保留机械摆动。
    for (let i = 0; i < legs.length; i++)
      legs[i].rotation.z = Math.sin(motion.phase + i * Math.PI) * .47 * motion.speed;
    return;
  }
  entry.strideJoints ??= legs.map((leg, i) => {
    const side = i ? 'right' : 'left';
    return { leg, knee: leg.getObjectByName('knee_' + side), ankle: leg.getObjectByName('ankle_' + side) };
  });
  const speed = motion.speed < .002 ? 0 : Math.min(1, motion.speed);
  const breath = Math.sin(time * 2.4 + id) * (1 - speed);
  const crouch = motion.crouch || 0;
  const grade = entry.footing?.forward || 0, sideGrade = entry.footing?.side || 0;
  const drop = .107 * Math.abs(sideGrade) + (.043 + speed * .22) * Math.abs(grade);
  const trench=motion.trench||0, brace=motion.brace||0;
  const bend=(1-trench)*(.145*speed+.48*crouch)+(motion.fold||0);
  upperBody.rotation.z = motion.aimPitch*(1-brace) - .018*(motion.recoil||0) - bend - (motion.lean||0) + .009*breath;
  // 髋部稍向后坐，收紧躯干，避免前倾时重心越过前脚。
  upperBody.position.x=-.18*(motion.fold||0);
  if(motion.prone||entry.wasProne){
    entry.neck??=upperBody.getObjectByName('neck')||null;
    if(entry.neck)entry.neck.rotation.z=(motion.prone||0)*1.13;
    entry.wasProne=!!motion.prone;
    entry.strideResting=false;
    for(const {leg,knee} of entry.strideJoints){
      leg.rotation.y=0;leg.position.x=-.01;
      if(knee)knee.rotation.y=0;
    }
  }
  if (speed === 0 && entry.strideResting && entry.lastCrouch === crouch && entry.lastGrade === grade && entry.lastSide === sideGrade) {
    // 只有坡度与姿态都未变时，才沿用原先的腿部解。
    upperBody.position.y = .971 - crouch - drop + .004 * breath;
    return;
  }
  entry.strideResting = speed === 0;
  entry.lastCrouch = crouch; entry.lastGrade = grade; entry.lastSide = sideGrade;
  // 让不同人物错开落脚和呼吸，暂停或复用镜头时不依赖渲染帧计数。
  const cycle = (motion.phase / turn + (id % 97) * .381966) % 1;
  const contact = .4 - .23 * speed;
  const stride = Math.min(.305-.095*trench, turn * (4.8-1.25*trench) * contact / (2 * entry.scale * (entry.groundFactor || 1)));
  const beat = (cycle - contact * .5) * turn;
  const hip = .881 - crouch - drop - (.062 + .035 * Math.cos(beat * 2)) * speed;
  for (let i = 0; i < entry.strideJoints.length; i++) {
    const { leg, knee, ankle } = entry.strideJoints[i];
    if (!knee) continue;
    const phase = (cycle + .5 * i) % 1;
    const flight = Math.max(0, (phase - contact) / (1 - contact));
    const lift = Math.sin(flight * Math.PI);
    const step = flight ? -1 + 2 * flight * flight * (3 - 2 * flight) : 1 - 2 * phase / contact;
    // 警戒时前后错步，屈膝卸力。脚掌相对地面法线旋转，脚踝沿法线抬高鞋底厚度。
    const forward = step * stride * speed + (i ? -1 : 1) * (.032 + crouch * .6) * (1 - speed);
    const floorY = grade * (forward - .01) + sideGrade * leg.position.z;
    // 后腿深屈时踮起脚跟。把鞋底前缘投影回坡面，脚尖仍是实际支点。
    const toe = i * Math.min(.88,crouch * 2.5) * (1 - speed);
    const pitch = Math.atan(grade) - toe, sin = Math.sin(pitch), cos = Math.cos(pitch);
    const normalY = cos + grade * sin;
    const support = sole * Math.hypot(normalY, sideGrade) + .1445 * (grade * cos - sin);
    const down = hip - support - (.225 - .125*trench + (motion.stepLift || 0)) * lift * lift * speed - floorY;
    const reach = Math.hypot(forward, down);
    const bend = Math.acos(clampCos((reach * reach - thigh * thigh - calf * calf) / (2 * thigh * calf)));
    leg.position.y = hip;
    leg.rotation.z = Math.atan2(forward, down) + Math.acos(clampCos((thigh * thigh + reach * reach - calf * calf) / (2 * thigh * reach)));
    knee.rotation.z = -bend;
    // 抬脚时脚尖自然下垂，接地时鞋底归平。远景鞋与小腿已合并。
    if (ankle) {
      const roll = -Math.atan2(sideGrade, normalY);
      ankle.rotation.set(roll, 0, bend - leg.rotation.z + pitch - .36 * lift * lift * speed, 'ZXY');
    }
  }
  upperBody.position.y = 1 + hip - .91 + .004 * breath;
  upperBody.position.z = .023 * Math.cos(beat) * speed;
  upperBody.rotation.x = -.035 * Math.cos(beat) * speed;
  if(motion.prone)bellyCrawl(entry,motion,beat,grade,breath);
}

// 匍匐沿前进方向伸肘，屈膝向外侧收腿，另一条腿蹬地。起卧之间在同一套骨架上过渡。
function bellyCrawl(entry,motion,beat,grade,breath){
  const {upperBody,weaponPose,strideJoints}=entry;
  const t=motion.prone,slope=Math.atan(grade),pace=Math.min(1,motion.speed*2.7);
  const mix=(a,b)=>a+(b-a)*t;
  const swing=Math.sin(beat)*pace;
  const tilt=-1.39+slope+.028*Math.cos(beat*2)*pace;
  upperBody.rotation.z=mix(upperBody.rotation.z,tilt);
  upperBody.rotation.x=mix(upperBody.rotation.x,.105*swing);
  upperBody.rotation.y*=1-t;
  upperBody.position.set(mix(upperBody.position.x,-.096+.037*swing),
    mix(upperBody.position.y,.243+.007*breath+.022*pace),mix(upperBody.position.z,.045*swing));
  if(weaponPose&&entry.model?.name==='rifle'){
    weaponPose.rotation.z=mix(weaponPose.rotation.z,-tilt+motion.aimPitch+.025*pace);
    weaponPose.position.x=mix(weaponPose.position.x,-.052-.018*(motion.recoil||0));
    weaponPose.position.y=mix(.425,.425+.067*swing);
  }
  for(const [i,{leg,knee,ankle}] of strideJoints.entries()){
    if(!knee)continue;
    const side=i?1:-1,pull=(.5+side*.5*Math.sin(beat))*pace;
    leg.position.x=mix(-.01,-.17);
    leg.position.y=mix(leg.position.y,.213-.16*grade+.035*pull);
    leg.rotation.y=side*(.15+.86*pull)*t;
    leg.rotation.z=mix(leg.rotation.z,-1.455+slope+.085*pull);
    knee.rotation.y=-side*1.42*pull*t;
    knee.rotation.z=mix(knee.rotation.z,-.19-.25*pull);
    if(ankle)ankle.rotation.z=mix(ankle.rotation.z,.39-.32*pull);
  }
}

// 仅改变画面的俯仰角，不参与战斗结算。
export function weaponElevation(distance, heightDelta, limit = .65) {
  return Math.max(-.18, Math.min(limit, Math.atan2(heightDelta, Math.max(1, distance))));
}

export function snapshotMotion(previous, next, seconds = .1) {
  const distance = Math.hypot(next.x - previous.x, next.y - previous.y);
  if (distance > 350 || next.embarkedIn || previous.embarkedIn || seconds > .5) return null;
  return { x: previous.x, y: previous.y, angle: previous.angle, turret: previous.turretAngle, toX: next.x, toY: next.y, toAngle: next.angle, toTurret: next.turretAngle, age: 0, duration: Math.max(.06, Math.min(.25, seconds || .1)) };
}

export function interpolateMotion(unit, dt) {
  const m = unit._motion; if (!m) return;
  m.age += Math.max(0, dt); const t = Math.min(1, m.age / m.duration);
  unit.x = m.x + (m.toX - m.x) * t; unit.y = m.y + (m.toY - m.y) * t;
  const angle = (from, to) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * t;
  unit.angle = angle(m.angle, m.toAngle); unit.turretAngle = angle(m.turret, m.toTurret);
  if (t === 1) delete unit._motion;
}
