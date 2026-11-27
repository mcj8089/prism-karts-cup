/* 卡丁车造型：完全重构的「棱晶悬浮卡丁车」
 * 车身是沿 Z 轴放样的有机曲面（非方块/圆柱拼接），配 AI 绘制的涂装、
 * 原创车手立绘、宝石车头、金边轮胎、尾翼与程序化阴影 */
import * as THREE from 'three';
import { PKArt } from './assets.js';
import { PKradialCanvas, PKclamp, PKlerp } from '../core/utils.js';

let PK_shadowTex = null;
function PKshadowTexture() {
  if (PK_shadowTex) return PK_shadowTex;
  PK_shadowTex = PKArt.canvasTexture(PKradialCanvas(128, 'rgba(10,6,26,0.55)', 'rgba(10,6,26,0)'));
  return PK_shadowTex;
}

/** 沿 Z 轴放样出一条平滑的「梭形」车身，UV 沿周长与长度展开 */
function PKhullGeometry() {
  const SEG = 13, RING = 20;
  const zs = [], ws = [], hs = [], ys = [];
  for (let i = 0; i < SEG; i++) {
    const t = i / (SEG - 1);              // 0 = 车尾, 1 = 车头
    const z = -2.35 + t * 4.7;
    // 中段饱满、车头收窄、尾部略收，形成有机梭形
    const w = 0.42 + 1.16 * Math.pow(Math.sin(Math.PI * (0.12 + t * 0.82)), 0.72);
    const h = 0.30 + 0.28 * Math.sin(Math.PI * t) + 0.06 * (1 - t);
    const y = 0.62 + 0.05 * Math.sin(Math.PI * t * 1.4) - 0.06 * t;
    zs.push(z); ws.push(w); hs.push(h); ys.push(y);
  }
  const pos = [], uv = [], idx = [];
  for (let i = 0; i < SEG; i++) {
    for (let j = 0; j <= RING; j++) {
      const a = (j / RING) * Math.PI * 2;
      // 下半部压扁、上半部微拱，侧面有轻微腰线
      const cx = Math.cos(a), sy = Math.sin(a);
      const x = ws[i] * cx * (1 + 0.06 * sy) + 0.10 * Math.sin(zs[i] * 0.7);
      const yy = ys[i] + hs[i] * sy * (sy > 0 ? 1 : 0.62);
      pos.push(x, yy, zs[i]);
      uv.push(j / RING, i / (SEG - 1));
    }
  }
  for (let i = 0; i < SEG - 1; i++) for (let j = 0; j < RING; j++) {
    const a = i * (RING + 1) + j, b = a + RING + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function PKkartSprite(texName, w, h, opts) {
  const t = PKArt.tex(texName);
  const m = new THREE.SpriteMaterial({
    map: t, transparent: true, depthWrite: false,
    opacity: (opts && opts.opacity) !== undefined ? opts.opacity : 1,
    color: (opts && opts.color) || 0xffffff,
  });
  const s = new THREE.Sprite(m);
  s.scale.set(w, h, 1);
  return s;
}

/** 创建一台卡丁车；返回可挂载到场景的 group 与逐帧更新方法 */
export function PKbuildKart(opt) {
  const o = opt || {};
  const livery = 'livery_' + ((o.livery === undefined ? 0 : o.livery) % 4);
  const pilot = 'pilot_' + String((o.pilot === undefined ? 0 : o.pilot) % 6).padStart(2, '0');
  const tint = o.tint || 0xffffff;
  const group = new THREE.Group();

  // ---- 车身：放样曲面 + AI 涂装 ----
  const hullMat = new THREE.MeshPhongMaterial({
    map: PKArt.tex(livery), color: tint, shininess: 105,
    specular: 0x9a9a9a, side: THREE.DoubleSide,
  });
  const hull = new THREE.Mesh(PKhullGeometry(), hullMat);
  hull.castShadow = false;
  group.add(hull);

  // 座舱金边
  const cockpit = new THREE.Mesh(
    new THREE.TorusGeometry(0.78, 0.10, 8, 22),
    new THREE.MeshPhongMaterial({ color: 0xf1c65a, shininess: 130, specular: 0xffeeaa })
  );
  cockpit.rotation.x = -Math.PI / 2;
  cockpit.position.set(0, 1.00, -0.35);
  cockpit.scale.set(1.22, 0.82, 1);
  group.add(cockpit);

  // 车头棱晶宝石
  const gem = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.58, 0),
    new THREE.MeshPhongMaterial({ color: o.gemColor || 0x66e6ff, emissive: o.gemColor || 0x1b7890, shininess: 160, flatShading: true })
  );
  gem.position.set(0, 0.70, 2.32);
  gem.scale.set(0.85, 0.72, 1.25);
  group.add(gem);

  // 尾翼：弯曲薄片（非矩形盒）
  const wingGeo = new THREE.PlaneGeometry(2.9, 0.72, 10, 2);
  const wp = wingGeo.attributes.position;
  for (let i = 0; i < wp.count; i++) {
    const x = wp.getX(i);
    wp.setZ(i, -0.22 * Math.pow(x / 1.45, 2));
    wp.setY(i, wp.getY(i) + 0.10 * Math.abs(x / 1.45));
  }
  wingGeo.computeVertexNormals();
  const wing = new THREE.Mesh(wingGeo, new THREE.MeshPhongMaterial({
    map: PKArt.tex(livery), color: tint, side: THREE.DoubleSide, shininess: 80,
  }));
  wing.rotation.x = -0.34;
  wing.position.set(0, 1.30, -2.02);
  group.add(wing);

  // 轮胎：环形胎 + 金属轮辋 + 宝石轮毂立绘
  const tireMat = new THREE.MeshPhongMaterial({ color: 0x201a2c, shininess: 22 });
  const rimMat = new THREE.MeshPhongMaterial({ color: 0xe9bb5c, shininess: 130, specular: 0xfff1c0 });
  const wheels = [];
  for (const [wx, wz] of [[-1.44, 1.35], [1.44, 1.35], [-1.44, -1.42], [1.44, -1.42]]) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, 0.56, wz);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.25, 10, 20), tireMat);
    tire.rotation.y = Math.PI / 2;
    pivot.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 18), rimMat);
    rim.rotation.z = Math.PI / 2;
    pivot.add(rim);
    const hub = PKkartSprite('part_01', 0.82, 0.82);
    hub.position.set(wx > 0 ? 0.16 : -0.16, 0, 0);
    pivot.add(hub);
    group.add(pivot);
    wheels.push({ pivot, tire, rim });
  }

  // 车尾引擎格栅
  const grille = PKkartSprite('part_00', 1.9, 1.2);
  grille.position.set(0, 0.78, -2.42);
  group.add(grille);

  // 车手立绘（AI 原创角色）
  const driver = PKkartSprite(pilot, 1.75, 1.75);
  driver.position.set(0, 1.62, -0.38);
  group.add(driver);

  // 加速尾焰
  const flame = PKkartSprite('part_05', 2.0, 2.0);
  flame.position.set(0, 0.68, -2.95);
  flame.visible = false;
  group.add(flame);

  // 护盾泡
  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(2.45, 18, 12),
    new THREE.MeshBasicMaterial({ color: 0x63e9ff, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
  );
  shield.position.y = 0.9;
  shield.visible = false;
  group.add(shield);

  // 地面柔和阴影（程序化径向渐变，不使用几何色块）
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(5.0, 6.2),
    new THREE.MeshBasicMaterial({ map: PKshadowTexture(), transparent: true, depthWrite: false, opacity: 0.85 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.035;
  group.add(shadow);

  const api = {
    group, hull, gem, driver, flame, shield, wheels,
    _t: Math.random() * 10,
    setVisible(v) { group.visible = v; },
    update(dt, st) {
      this._t += dt;
      const s = st || {};
      group.position.set(s.x || 0, 0, s.z || 0);
      group.rotation.y = s.a || 0;
      // 转向侧倾 + 悬挂轻晃
      const tilt = PKclamp((s.steer || 0) * 0.075 + (s.drift ? (s.steer || 0) * 0.09 : 0), -0.18, 0.18);
      group.rotation.z = PKlerp(group.rotation.z, -tilt, Math.min(1, dt * 9));
      group.rotation.x = Math.sin(this._t * 9) * 0.012 * Math.min(1, Math.abs(s.speed || 0) / 10);
      for (const w of wheels) { w.tire.rotation.x += (s.speed || 0) * dt * 1.6; w.rim.rotation.x += (s.speed || 0) * dt * 1.6; }
      driver.position.x = Math.sin(this._t * 3.2) * 0.045 - tilt * 0.8;
      driver.position.y = 1.62 + Math.sin(this._t * 7) * 0.025;
      const boosting = !!(s.boosting || s.boostTime > 0);
      flame.visible = boosting && !s.dead;
      if (flame.visible) {
        const k = 1 + Math.sin(this._t * 30) * 0.18;
        flame.scale.set(2.0 * k, 2.0 * k, 1);
      }
      shield.visible = !!s.shield && !s.dead;
      if (shield.visible) {
        shield.material.opacity = 0.20 + Math.sin(this._t * 6) * 0.07;
        shield.rotation.y += dt * 1.4;
      }
      shadow.material.opacity = s.dead ? 0.28 : 0.85;
      hull.material.emissive && hull.material.emissive.setHex(boosting ? 0x241a05 : 0x000000);
    },
    dispose() {
      group.traverse((n) => {
        if (n.geometry) n.geometry.dispose();
        if (n.material) { if (Array.isArray(n.material)) n.material.forEach((m) => m.dispose()); else n.material.dispose(); }
      });
    },
  };
  return api;
}
