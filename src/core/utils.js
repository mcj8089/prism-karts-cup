/* 通用数学 / 绘图小工具（所有顶层标识以 PK 开头，便于单文件打包） */
export function PKrand(a, b) { return a + Math.random() * (b - a); }
export function PKrandInt(a, b) { return Math.floor(PKrand(a, b + 1)); }
export function PKclamp(v, a, b) { return v < a ? a : v > b ? b : v; }
export function PKlerp(a, b, t) { return a + (b - a) * t; }
export function PKwrap(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; }
export function PKangleDiff(a, b) { return PKwrap(a - b); }
export function PKeaseOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
export function PKeaseOutBack(t) { const c = 2.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
export function PKfmtTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}
/** 确定性随机数发生器 */
export function PKmulberry32(seed) {
  let s = seed >>> 0;
  return function () {
    s |= 0; s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** 生成柔和径向渐变纹理（阴影 / 光晕），返回 canvas */
export function PKradialCanvas(size, inner, outer) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner); g.addColorStop(1, outer);
  x.fillStyle = g; x.fillRect(0, 0, size, size);
  return c;
}
/** 圆角矩形路径（不调用 beginPath，允许作为 even-odd 第二子路径追加） */
export function PKroundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y); ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr); ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr); ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}
