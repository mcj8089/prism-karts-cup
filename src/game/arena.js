/* ============================================================
 * 赛场构建：地面 / 天空穹幕 / 光雾 / 边界能量环 / 立体装饰 / 障碍 /
 * 武器宝箱 / 加速带 / 主题机关。所有位图均为 AI 原创或本地授权素材。
 * ============================================================ */
import * as THREE from 'three';
import { PKArt } from '../art/assets.js';
import { PKclamp, PKrand, PKrandInt, PKradialCanvas } from '../core/utils.js';

/* ------- 程序化贴图（光晕、能量墙、加速带、赛场徽记） ------- */
let PK_glowTex = null, PK_wallTex = null, PK_padTex = null, PK_emblemTex = null;

function PKglowTexture() {
  if (PK_glowTex) return PK_glowTex;
  PK_glowTex = PKArt.canvasTexture(PKradialCanvas(128, 'rgba(255,246,196,0.95)', 'rgba(255,170,60,0)'));
  return PK_glowTex;
}
function PKwallTexture() {
  if (PK_wallTex) return PK_wallTex;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 128, 0, 0);
  g.addColorStop(0, 'rgba(120,235,255,0.62)');
  g.addColorStop(0.35, 'rgba(150,120,255,0.22)');
  g.addColorStop(1, 'rgba(150,120,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 14; i++) {
    x.fillStyle = 'rgba(255,255,255,' + (0.05 + (i % 3) * 0.03) + ')';
    x.fillRect(i * 19 + 3, 0, 2, 128);
  }
  PK_wallTex = PKArt.canvasTexture(c);
  PK_wallTex.wrapS = THREE.RepeatWrapping;
  PK_wallTex.repeat.set(8, 1);
  return PK_wallTex;
}
function PKpadTexture() {
  if (PK_padTex) return PK_padTex;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 256, 0, 0);
  g.addColorStop(0, 'rgba(255,214,90,0.05)');
  g.addColorStop(0.55, 'rgba(255,196,60,0.55)');
  g.addColorStop(1, 'rgba(255,246,190,0.95)');
  x.fillStyle = g; x.fillRect(18, 12, 220, 232);
  x.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < 3; k++) {
    const y = 55 + k * 68;
    x.beginPath(); x.moveTo(128, y); x.lineTo(36, y + 62); x.lineTo(78, y + 62);
    x.lineTo(78, y + 74); x.lineTo(178, y + 74); x.lineTo(178, y + 62);
    x.lineTo(220, y + 62); x.closePath(); x.fill();
  }
  x.globalCompositeOperation = 'source-over';
  PK_padTex = PKArt.canvasTexture(c);
  return PK_padTex;
}
function PKemblemTexture() {
  if (PK_emblemTex) return PK_emblemTex;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(256, 256, 30, 256, 256, 250);
  g.addColorStop(0, 'rgba(180,245,255,0.30)');
  g.addColorStop(0.55, 'rgba(120,170,255,0.12)');
  g.addColorStop(1, 'rgba(120,170,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 512, 512);
  x.lineWidth = 8; x.strokeStyle = 'rgba(255,232,160,0.36)';
  x.beginPath(); x.arc(256, 256, 178, 0, Math.PI * 2); x.stroke();
  x.lineWidth = 3; x.strokeStyle = 'rgba(170,240,255,0.34)';
  x.beginPath(); x.arc(256, 256, 138, 0, Math.PI * 2); x.stroke();
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    x.save(); x.translate(256, 256); x.rotate(a);
    x.fillStyle = 'rgba(255,238,180,0.30)';
    x.beginPath(); x.moveTo(0, -150); x.lineTo(11, -196); x.lineTo(0, -228); x.lineTo(-11, -196); x.closePath(); x.fill();
    x.restore();
  }
  PK_emblemTex = PKArt.canvasTexture(c);
  return PK_emblemTex;
}

function PKarenaSprite(name, w, h, opts) {
  const t = PKArt.tex(name);
  const m = new THREE.SpriteMaterial({
    map: t, transparent: true, depthWrite: false,
    opacity: (opts && opts.opacity) !== undefined ? opts.opacity : 1,
    color: (opts && opts.color) || 0xffffff,
  });
  const s = new THREE.Sprite(m);
  s.scale.set(w, h, 1);
  return s;
}

/** 构建一轮比赛使用的完整赛场 */
export function PKcreateArena(scene, stage) {
  const C = window.PK_CONFIG;
  const L = window.PK_LEVELS;
  const theme = L.theme(stage.theme);
  const power = L.POWERS[theme.power] || {};
  const half = C.arena.half;
  const rnd = L.rand(stage.seed);
  const root = new THREE.Group();
  scene.add(root);

  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };

  /* ---------- 光与雾 ---------- */
  scene.fog = new THREE.Fog(theme.fog, C.arena.fogNear, C.arena.fogFar);
  scene.background = new THREE.Color(theme.fog);
  const hemi = new THREE.HemisphereLight(0xffffff, theme.fog, 1.35);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0cf, 1.25);
  sun.position.set(42, 88, 26);
  scene.add(sun);
  const rim = new THREE.DirectionalLight(parseInt(theme.accent.slice(1), 16), 0.65);
  rim.position.set(-50, 34, -40);
  scene.add(rim);

  /* ---------- 天空穹幕：全景位图环绕 ---------- */
  const skyTex = PKArt.tex('sky_' + theme.sky);
  if (skyTex) {
    const st = skyTex.clone(); st.needsUpdate = true;
    st.wrapS = THREE.RepeatWrapping; st.repeat.set(3, 1);
    disposables.push(st);
    const sky = new THREE.Mesh(
      track(new THREE.CylinderGeometry(C.arena.skyRadius, C.arena.skyRadius, 210, 48, 1, true)),
      track(new THREE.MeshBasicMaterial({ map: st, side: THREE.BackSide, color: theme.skyTint, fog: false, depthWrite: false }))
    );
    sky.position.y = 62;
    root.add(sky);
  }
  // 天顶柔光罩，避免出现纯色顶棚
  const dome = new THREE.Mesh(
    track(new THREE.SphereGeometry(C.arena.skyRadius * 0.98, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.42)),
    track(new THREE.MeshBasicMaterial({ color: theme.skyTint, transparent: true, opacity: 0.16, side: THREE.BackSide, depthWrite: false, fog: false }))
  );
  dome.position.y = 58;
  root.add(dome);

  /* ---------- 地面 ---------- */
  const gTex = PKArt.tex('ground_' + theme.ground, { repeat: [C.arena.groundRepeat, C.arena.groundRepeat] });
  const ground = new THREE.Mesh(
    track(new THREE.PlaneGeometry(half * 2 + 24, half * 2 + 24)),
    track(new THREE.MeshPhongMaterial({ map: gTex, color: theme.tint, shininess: 12, specular: 0x222222 }))
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  root.add(ground);

  // 中央棱晶徽记
  const emblem = new THREE.Mesh(
    track(new THREE.PlaneGeometry(34, 34)),
    track(new THREE.MeshBasicMaterial({ map: PKemblemTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))
  );
  emblem.rotation.x = -Math.PI / 2;
  emblem.position.y = 0.02;
  root.add(emblem);

  /* ---------- 边界：能量幕墙 + 立柱 ---------- */
  const wall = new THREE.Mesh(
    track(new THREE.CylinderGeometry(half + 1.6, half + 1.6, 11, 64, 1, true)),
    track(new THREE.MeshBasicMaterial({ map: PKwallTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.8 }))
  );
  wall.position.y = 5.5;
  root.add(wall);

  const ring = new THREE.Mesh(
    track(new THREE.TorusGeometry(half + 1.6, 0.42, 8, 96)),
    track(new THREE.MeshPhongMaterial({ color: 0xffe6a0, emissive: 0x6b4a12, shininess: 140 }))
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.45;
  root.add(ring);

  const props = [];
  const themeProps = theme.props.length ? theme.props : [0, 2, 4, 5];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    // 立柱放得更远、更矮，避免在近处形成一条突兀的深色竖线
    const rr = half + 11 + (i % 3) * 2.6;
    const name = 'prop_' + String(themeProps[i % themeProps.length]).padStart(2, '0');
    const sz = 6.2 + (i % 4) * 1.0;
    const s = PKarenaSprite(name, sz, sz, { opacity: 0.94 });
    s.position.set(Math.cos(a) * rr, 3.1 + (i % 4) * 0.45, Math.sin(a) * rr);
    root.add(s);
    props.push(s);
  }

  /* ---------- 障碍（带碰撞半径，不出现在出生点附近） ---------- */
  const obstacles = [];
  // 16 个起跑点（与 match.js 的出生环一致），障碍必须避开，否则开局会被巨大贴脸道具挡住镜头
  const spawns = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, r = 30 + (i % 2) * 9;
    spawns.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const obsCount = (stage.obstacles || 10) + (power.extraObstacles || 0);
  for (let i = 0; i < obsCount; i++) {
    let x = 0, z = 0;
    for (let tryN = 0; tryN < 12; tryN++) {
      const a = rnd() * Math.PI * 2;
      const rr = 16 + rnd() * (half - 26);
      const cx = Math.cos(a) * rr, cz = Math.sin(a) * rr;
      const safe = spawns.every((s) => (s[0] - cx) ** 2 + (s[1] - cz) ** 2 > 12 * 12);
      x = cx; z = cz;
      if (safe) break;
    }
    const idx = themeProps[i % themeProps.length];
    const name = 'prop_' + String(idx).padStart(2, '0');
    const h = 6 + rnd() * 3;
    const s = PKarenaSprite(name, h, h);
    s.position.set(x, h * 0.44, z);
    root.add(s);
    // 地面柔光采用水平面，避免大尺寸公告板精灵竖在车前形成蓝色条纹
    const glow = new THREE.Mesh(
      track(new THREE.PlaneGeometry(h * 0.85, h * 0.85)),
      track(new THREE.MeshBasicMaterial({ map: PKglowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.34 }))
    );
    glow.rotation.x = -Math.PI / 2;
    glow.position.set(x, 0.05, z);
    root.add(glow);
    obstacles.push({ x, z, r: 2.1 + h * 0.09, sprite: s });
  }

  /* ---------- 武器宝箱 ---------- */
  const boxes = [];
  const boxCount = (stage.boxes || 12) + (power.extraBoxes || 0);
  for (let i = 0; i < boxCount; i++) {
    const a = (i / boxCount) * Math.PI * 2 + rnd() * 0.35;
    const rr = 12 + rnd() * (half - 22);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    const g = new THREE.Group();
    g.position.set(x, 2.0, z);
    const crate = PKarenaSprite('icon_04', 3.6, 3.6);
    g.add(crate);
    const halo = PKarenaSprite('fx_boost_3', 5.2, 5.2, { opacity: 0.55 });
    halo.position.z = -0.1;
    g.add(halo);
    const beam = new THREE.Mesh(
      track(new THREE.PlaneGeometry(2.4, 4.0)),
      track(new THREE.MeshBasicMaterial({ map: PKglowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.4 }))
    );
    beam.position.y = -1.6;
    g.add(beam);
    root.add(g);
    boxes.push({ x, z, y: 2.0, active: true, respawn: 0, group: g, crate, halo, phase: rnd() * 6.28 });
  }

  /* ---------- 加速带 ---------- */
  const pads = [];
  const padCount = (stage.pads || 5) + (power.extraBoostPads || 0);
  for (let i = 0; i < padCount; i++) {
    const a = (i / padCount) * Math.PI * 2 + 0.42;
    const rr = 22 + rnd() * (half - 34);
    const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    const m = new THREE.Mesh(
      track(new THREE.PlaneGeometry(6.4, 8.4)),
      track(new THREE.MeshBasicMaterial({ map: PKpadTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 }))
    );
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = -a;
    m.position.set(x, 0.06, z);
    root.add(m);
    pads.push({ x, z, r: 3.6, mesh: m, phase: rnd() * 6.28 });
  }

  /* ---------- 主题机关：岩浆喷涌 ---------- */
  const hazards = [];
  if (power.hazards) {
    for (let i = 0; i < power.hazards; i++) {
      const a = rnd() * Math.PI * 2, rr = 18 + rnd() * 28;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      const s = PKarenaSprite('fx_blast_2', 7, 7, { opacity: 0.7 });
      s.position.set(x, 2.8, z);
      root.add(s);
      hazards.push({ x, z, r: 3.4, sprite: s, timer: rnd() * 3, active: false, damage: power.hazardDamage || 12 });
    }
  }

  /* ---------- 悬浮光尘（增强画面层次） ---------- */
  const motes = [];
  for (let i = 0; i < 26; i++) {
    const s = PKarenaSprite(i % 2 ? 'icon_07' : 'fx_shield_0', 1.1 + rnd() * 1.2, 1.1 + rnd() * 1.2, { opacity: 0.4 });
    s.position.set((rnd() - 0.5) * half * 1.8, 3 + rnd() * 14, (rnd() - 0.5) * half * 1.8);
    root.add(s);
    motes.push({ s, base: s.position.y, phase: rnd() * 6.28, spd: 0.5 + rnd() });
  }

  let time = 0;
  const api = {
    root, boxes, pads, obstacles, hazards, theme, power,
    update(dt) {
      time += dt;
      emblem.rotation.z += dt * 0.055;
      emblem.material.opacity = 0.72 + Math.sin(time * 1.4) * 0.12;
      wall.material.opacity = 0.66 + Math.sin(time * 2.1) * 0.13;
      for (const b of boxes) {
        if (!b.active) {
          b.respawn -= dt;
          b.group.visible = false;
          if (b.respawn <= 0) { b.active = true; b.group.visible = true; }
          continue;
        }
        b.group.visible = true;
        b.group.rotation.y += dt * 1.5;
        b.group.position.y = b.y + Math.sin(time * 2.6 + b.phase) * 0.38;
        b.halo.material.opacity = 0.42 + Math.sin(time * 4 + b.phase) * 0.18;
      }
      for (const p of pads) p.mesh.material.opacity = 0.72 + Math.sin(time * 5 + p.phase) * 0.24;
      for (const m of motes) {
        m.s.position.y = m.base + Math.sin(time * m.spd + m.phase) * 1.7;
        m.s.material.rotation += dt * 0.4;
      }
      for (const h of hazards) {
        h.timer -= dt;
        if (h.timer <= 0) { h.active = !h.active; h.timer = h.active ? 1.25 : (window.PK_LEVELS.POWERS.geyser.hazardInterval || 3.2); }
        h.sprite.visible = h.active;
        if (h.active) {
          const k = 1 + Math.sin(time * 14) * 0.18;
          h.sprite.scale.set(7 * k, 7 * k, 1);
          h.sprite.material.opacity = 0.55 + Math.sin(time * 9) * 0.25;
        }
      }
      props.forEach((p, i) => { p.material.rotation = Math.sin(time * 0.5 + i) * 0.03; });
    },
    takeBox(b) {
      b.active = false;
      b.respawn = window.PK_CONFIG.weapons.boxRespawn;
      b.group.visible = false;
    },
    dispose() {
      scene.remove(root);
      scene.remove(hemi); scene.remove(sun); scene.remove(rim);
      disposables.forEach((o) => { if (o && o.dispose) o.dispose(); });
      root.traverse((n) => {
        if (n.material) { if (Array.isArray(n.material)) n.material.forEach((m) => m.dispose()); else n.material.dispose(); }
      });
    },
  };
  return api;
}
