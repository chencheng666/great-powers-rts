// 职责配色不替代敌我队色；近景与远景共用，避免切换细节后变成同一套人。
export const PERSONNEL_STYLES = Object.freeze({
  rifle: { color: '#c7d8a1', fabric: '#99a478', material: '作战服', gear: '#7f835f' },
  engineer: { color: '#f1c66b', fabric: '#385a75', material: '工程作业服', gear: '#d8a33b' },
  scout: { color: '#a8c7eb', fabric: '#394c69', material: '侦察外套', gear: '#70849a' },
  evacuee: { color: '#eee0bd', fabric: '#d6a56c', material: '撤离人员外套', gear: '#b59d62' },
});

// 只在焦点血条的数字左侧留位，避免群选时另外铺一层头顶标签。
export function personnelIconWidth(type, numeric, future) {
  return numeric && !future && Object.hasOwn(PERSONNEL_STYLES, type) ? 14 : 0;
}

export function drawPersonnelIcon(ctx, x, y, type) {
  const style = PERSONNEL_STYLES[type];
  if (!style) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.beginPath();
  if (type === 'rifle') {
    for (const dy of [-1, 3]) {
      ctx.moveTo(-4, dy); ctx.lineTo(0, dy - 2.5); ctx.lineTo(4, dy);
    }
  } else if (type === 'engineer') {
    ctx.moveTo(-4, 4); ctx.lineTo(.2, -.2);
    ctx.arc(2, -2, 2.5, 0, Math.PI * 1.5);
    ctx.lineTo(1.5, -2.2); ctx.lineTo(4.5, -2);
  } else if (type === 'scout') {
    for (const side of [-1, 1]) {
      ctx.moveTo(side * 2.8 + 2, 1.4); ctx.arc(side * 2.8, 1.4, 2, 0, 2 * Math.PI);
      ctx.moveTo(side * 4.5, .4); ctx.lineTo(side * 3, -3); ctx.lineTo(side, -3);
    }
    ctx.moveTo(-1, -.5); ctx.lineTo(1, -.5);
  } else {
    ctx.moveTo(-4, 0); ctx.lineTo(4, 0); ctx.moveTo(0, -4); ctx.lineTo(0, 4);
  }
  ctx.lineWidth = 3.5; ctx.strokeStyle = '#0b1218'; ctx.stroke();
  ctx.lineWidth = 1.5; ctx.strokeStyle = style.color; ctx.stroke();
  ctx.restore();
}
