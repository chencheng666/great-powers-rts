import { turnToward } from './projectile-flight.js';

export function unitAnimation(entry, unit, dt, time) {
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
  a.phase += moving ? distance / 4.8 : 0;
  a.speed += ((moving ? Math.min(1, distance / Math.max(dt * 65, .001)) : 0) - a.speed) * (1 - Math.exp(-dt * 14));
  a.turret = turnToward(a.turret, unit.turretAngle, dt * 5);
  a.recoilAge += dt;
  if (Number.isFinite(unit.lastFireAt) && unit.lastFireAt > a.shot) {
    if (time - unit.lastFireAt < .5) a.recoilAge = 0;
    a.shot = unit.lastFireAt;
  }
  a.recoil = a.recoilAge < .06 ? Math.sin(a.recoilAge / .06 * Math.PI / 2) : Math.exp(-(a.recoilAge - .06) * 16);
  a.x = unit.x; a.y = unit.y;
  return a;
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
  upperBody.rotation.z = motion.aimPitch - .018 * (motion.recoil || 0) - .145 * speed + .009 * breath;
  if (speed === 0 && entry.strideResting) {
    // 静止时仅保留呼吸，支撑腿、膝、踝的解持续有效。
    upperBody.position.y = .971 + .004 * breath;
    return;
  }
  entry.strideResting = speed === 0;
  // 让不同人物错开落脚和呼吸，暂停或复用镜头时不依赖渲染帧计数。
  const cycle = (motion.phase / turn + (id % 97) * .381966) % 1;
  const contact = .4 - .23 * speed;
  const stride = Math.min(.305, turn * 4.8 * contact / (2 * entry.scale * (entry.groundFactor || 1)));
  const beat = (cycle - contact * .5) * turn;
  const hip = .881 - (.062 + .035 * Math.cos(beat * 2)) * speed;
  for (let i = 0; i < entry.strideJoints.length; i++) {
    const { leg, knee, ankle } = entry.strideJoints[i];
    if (!knee) continue;
    const phase = (cycle + .5 * i) % 1;
    const flight = Math.max(0, (phase - contact) / (1 - contact));
    const lift = Math.sin(flight * Math.PI);
    const step = flight ? -1 + 2 * flight * flight * (3 - 2 * flight) : 1 - 2 * phase / contact;
    const forward = step * stride * speed + (i ? .032 : -.032) * (1 - speed);
    const down = hip - sole - .225 * lift * lift * speed;
    const reach = Math.hypot(forward, down);
    const bend = Math.acos(clampCos((reach * reach - thigh * thigh - calf * calf) / (2 * thigh * calf)));
    leg.position.y = hip;
    leg.rotation.z = Math.atan2(forward, down) + Math.acos(clampCos((thigh * thigh + reach * reach - calf * calf) / (2 * thigh * reach)));
    knee.rotation.z = -bend;
    // 抬脚时脚尖自然下垂，接地时鞋底归平。远景鞋与小腿已合并。
    if (ankle) ankle.rotation.z = bend - leg.rotation.z - .36 * lift * lift * speed;
  }
  upperBody.position.y = 1 + hip - .91 + .004 * breath;
  upperBody.position.z = .023 * Math.cos(beat) * speed;
  upperBody.rotation.x = -.035 * Math.cos(beat) * speed;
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
