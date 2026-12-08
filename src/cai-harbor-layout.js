// 港机两条轨道之间的中心线。港机模型按建筑宽 7.2 个模型单位换算。
export const CAI_QUAY_DEPTH = 10 * 92 / 7.2;
export const CAI_ACCESS_ACROSS = -206;

export function caiBerthLayout(harbor) {
  const count = harbor.berthCount;
  return Array.from({length:count}, (_,slot) => {
    const row = slot-(count-1)/2;
    const across = row*175+Math.sign(row||1)*75;
    return {slot,across,pierAcross:across+65};
  });
}

export function harborPoint(home, angle, depth, across) {
  return {x:home.x+Math.cos(angle)*depth-Math.sin(angle)*across,
    y:home.y+Math.sin(angle)*depth+Math.cos(angle)*across};
}

export function caiQuayEnds(harbor) {
  const slots=caiBerthLayout(harbor);
  return [slots[0].pierAcross-20,slots.at(-1).pierAcross+20];
}

export function harborXY(harbor,depth,across) {
  const p=harborPoint(harbor,harbor.angle,depth,across);
  return [p.x,p.y];
}

export function caiReclaimedCoast(harbor) {
  const [lo,hi]=caiQuayEnds(harbor), edge=CAI_QUAY_DEPTH+12;
  return [[edge-18,lo-30],[edge,lo],[edge,hi],[edge-18,hi+30]].map(([d,a])=>harborXY(harbor,d,a));
}
