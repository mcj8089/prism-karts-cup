/* ============================================================
 * 单轮比赛：16 名车手同场竞技，武器箱 / 火箭 / 弹跳炸弹 / 护盾 / 超级加速
 * 倒计时 → 限时击爆 → 按击爆数排名。三轮淘汰赛制由 cup.js 串联。
 * ============================================================ */
import * as THREE from 'three';
import { PKcreateArena } from './arena.js';
import { PKcreateEffects } from './effects.js';
import { PKDriver } from './driver.js';
import { PKArt } from '../art/assets.js';
import { PKi18n } from '../core/i18n.js';
import { PKAudio } from '../core/audio.js';
import { PKAnalytics } from '../core/analytics.js';
import { PKStorage } from '../core/storage.js';
import { PKclamp, PKlerp, PKangleDiff, PKrand, PKrandInt, PKwrap } from '../core/utils.js';

function PKprojSprite(name, size) {
  const m = new THREE.SpriteMaterial({ map: PKArt.tex(name), transparent: true, depthWrite: false });
  const s = new THREE.Sprite(m);
  s.scale.set(size, size, 1);
  return s;
}

export class PKMatch {
  constructor(opt) {
    const o = opt || {};
    const C = window.PK_CONFIG;
    this.scene = o.scene;
    this.camera = o.camera;
    this.stage = o.stage;
    this.roundIndex = o.roundIndex || 0;
    this.entrants = o.entrants || 16;
    this.botSkill = o.botSkill || 'normal';
    this.onEnd = o.onEnd || function () {};
    this.onHud = o.onHud || function () {};
    this.onEvent = o.onEvent || function () {};

    this.arena = PKcreateArena(this.scene, this.stage);
    this.effects = PKcreateEffects(this.scene);
    this.power = Object.assign({}, this.arena.power);
    this.drivers = [];
    this.projectiles = [];
    this.state = 'countdown';
    this.countdown = C.cup.countdownSeconds;
    this.timeLeft = C.cup.roundSeconds;
    this.elapsed = 0;
    this.cameraInit = false;
    this.ended = false;
    this.input = { throttle: false, brake: false, left: false, right: false, drift: false, fire: false };
    this.touchInput = { throttle: false, brake: false, left: false, right: false, drift: false, fire: false };

    const theme = window.PK_LEVELS.theme(this.stage.theme);
    const bias = (this.stage.botBias || 0) + (this.roundIndex || 0);
    const skillKeys = ['easy', 'normal', 'hard', 'insane'];
    const baseSkill = skillKeys.indexOf(this.botSkill);
    const idx = PKclamp(baseSkill + (bias >= 2 ? 1 : 0), 0, 3);
    const skill = C.botSkill[skillKeys[idx]];

    const N = this.entrants;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const r = 30 + (i % 2) * 9;
      const d = new PKDriver({
        id: i, isPlayer: i === 0,
        name: PKi18n.driverName(i),
        pilot: i === 0 ? PKStorage.data.pilot : (i % 6),
        paint: i === 0 ? PKStorage.data.paint : (i % 4),
        skill, x: Math.cos(a) * r, z: Math.sin(a) * r,
        a: Math.atan2(-Math.cos(a), -Math.sin(a)),
        tint: theme.tint,
      });
      this.scene.add(d.group);
      this.drivers.push(d);
    }
    this.player = this.drivers[0];

    this.world = {
      arena: this.arena,
      drivers: this.drivers,
      power: this.power,
      effects: this.effects,
      rollWeapon: (pw) => this.rollWeapon(pw),
      onFire: (d, wp) => this.fire(d, wp),
      onPickup: (d, wp) => this.onPickup(d, wp),
      onUse: (d, wp) => this.onUse(d, wp),
      onKill: (victim, killer, wp) => this.onKill(victim, killer, wp),
      onHit: (victim, wp) => { PKAudio.play('hit'); },
      onBlocked: () => { PKAudio.play('shield'); },
      onTurbo: () => { PKAudio.play('boost', { vol: 0.65 }); },
      onDrift: () => { PKAudio.play('drift', { vol: 0.35 }); },
      onPad: (d) => { PKAudio.play('boost', { vol: 0.6 }); this.effects.spawn('boost', d.x, d.z, { size: 6 }); },
      onWall: (d, soft) => { if (!soft && d.isPlayer) { PKAudio.play('bounce', { vol: 0.35 }); this.effects.spawn('spark', d.x, d.z, { size: 3.5 }); } },
      onBump: (a, b) => { if (a.isPlayer || b.isPlayer) PKAudio.play('crash', { vol: 0.28 }); },
    };
  }

  rollWeapon(pw) {
    const W = window.PK_CONFIG.weapons.weights;
    const bonus = pw.bombWeightBonus || 0;
    const table = [['rocket', W.rocket], ['bomb', W.bomb + bonus], ['shield', W.shield], ['turbo', W.turbo]];
    let total = 0; for (const t of table) total += t[1];
    let r = Math.random() * total;
    for (const t of table) { r -= t[1]; if (r <= 0) return t[0]; }
    return 'rocket';
  }

  onPickup(d, wp) {
    PKAudio.play('pickup');
    PKAnalytics.weaponPickup(wp);
    this.effects.spawn('shield', d.x, d.z, { size: 5, y: 1.6 });
    if (d.isPlayer) this.onEvent('pickup', { weapon: wp });
  }
  onUse(d, wp) {
    if (wp === 'rocket' || wp === 'bomb') PKAudio.play('shoot');
    else if (wp === 'shield') PKAudio.play('shield');
    else PKAudio.play('boost');
    if (d.isPlayer) this.onEvent('use', { weapon: wp });
  }
  onKill(victim, killer, wp) {
    PKAudio.play('explode');
    PKAnalytics.kill(wp);
    if (victim.isPlayer) { PKAnalytics.death(wp); PKAudio.play('crash'); }
    if (killer && killer.isPlayer) {
      PKStorage.data.coins += window.PK_CONFIG.economy.coinsPerKill;
      PKStorage.save();
      this.onEvent('kill', { victim: victim.name, weapon: wp });
    }
  }
  onPickupEffect(x, z) { this.effects.spawn('spark', x, z, { size: 4 }); }

  /** 发射投射物：火箭追踪最近目标；炸弹沿直线弹跳 */
  fire(d, wp) {
    const C = window.PK_CONFIG, W = C.weapons;
    const px = d.x + Math.sin(d.a) * 3.0, pz = d.z + Math.cos(d.a) * 3.0;
    const isRocket = wp === 'rocket';
    const s = PKprojSprite(isRocket ? 'icon_00' : 'icon_01', isRocket ? 3.0 : 3.4);
    s.position.set(px, 1.1, pz);
    this.scene.add(s);
    const glowMat = new THREE.SpriteMaterial({ map: PKArt.tex('fx_boost_2'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.7 });
    const glow = new THREE.Sprite(glowMat);
    glow.scale.set(1.6, 1.6, 1);   // 相对父 Sprite 缩放，实际约 5 世界单位
    s.add(glow);
    const p = {
      kind: wp, owner: d, sprite: s, glow, x: px, z: pz, a: d.a,
      speed: isRocket ? W.rocket.speed : W.bomb.speed,
      life: isRocket ? W.rocket.life : W.bomb.life,
      arm: isRocket ? 0 : W.bomb.armTime,
      target: null, trail: 0,
    };
    if (isRocket) {
      let best = 1e9;
      for (const t of this.drivers) {
        if (t === d || !t.alive) continue;
        const dd = (t.x - px) ** 2 + (t.z - pz) ** 2;
        const ang = Math.abs(PKangleDiff(Math.atan2(t.x - px, t.z - pz), d.a));
        if (ang < 1.15 && dd < best) { best = dd; p.target = t; }
      }
      if (!p.target) {
        for (const t of this.drivers) {
          if (t === d || !t.alive) continue;
          const dd = (t.x - px) ** 2 + (t.z - pz) ** 2;
          if (dd < best) { best = dd; p.target = t; }
        }
      }
    }
    this.projectiles.push(p);
  }

  explode(p, hitX, hitZ) {
    const C = window.PK_CONFIG, W = C.weapons;
    const isRocket = p.kind === 'rocket';
    const radius = isRocket ? W.rocket.radius * 1.8 : W.bomb.radius;
    const dmg = isRocket ? W.rocket.damage : W.bomb.damage;
    this.effects.spawn('blast', hitX, hitZ, { size: radius * 2.4, y: 1.4 });
    this.effects.spawn('spark', hitX, hitZ, { size: radius * 1.5, y: 1.0 });
    PKAudio.play('explode', { vol: 0.75 });
    for (const d of this.drivers) {
      if (!d.alive) continue;
      const dx = d.x - hitX, dz = d.z - hitZ;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < radius + C.kart.bodyRadius) {
        const fall = isRocket ? 1 : PKclamp(1 - dist / (radius + C.kart.bodyRadius), 0.35, 1);
        const kb = W.blastKnockback * fall;
        d.speed *= 0.55;
        d.x += (dx / (dist || 1)) * kb * 0.12;
        d.z += (dz / (dist || 1)) * kb * 0.12;
        d.damage(Math.round(dmg * fall), p.owner, p.kind, this.world);
      }
    }
    this.removeProjectile(p);
  }

  removeProjectile(p) {
    this.scene.remove(p.sprite);
    p.sprite.material.dispose();
    if (p.glow) p.glow.material.dispose();
    const i = this.projectiles.indexOf(p);
    if (i >= 0) this.projectiles.splice(i, 1);
  }

  updateProjectiles(dt) {
    const C = window.PK_CONFIG, W = C.weapons;
    for (const p of this.projectiles.slice()) {
      p.life -= dt;
      p.arm -= dt;
      if (p.kind === 'rocket' && p.target && p.target.alive) {
        const desired = Math.atan2(p.target.x - p.x, p.target.z - p.z);
        const diff = PKangleDiff(desired, p.a);
        const turnMul = this.power.rocketTurnMul || 1;
        p.a += PKclamp(diff, -W.rocket.turn * turnMul * dt, W.rocket.turn * turnMul * dt);
      }
      p.x += Math.sin(p.a) * p.speed * dt;
      p.z += Math.cos(p.a) * p.speed * dt;
      p.sprite.position.set(p.x, 1.1 + Math.sin(this.elapsed * 12) * 0.12, p.z);
      p.sprite.material.rotation += dt * (p.kind === 'rocket' ? 3 : 7);
      p.trail -= dt;
      if (p.trail <= 0) {
        p.trail = 0.055;
        this.effects.spawn('spark', p.x, p.z, { size: p.kind === 'rocket' ? 2.6 : 2.0, y: 1.0 });
      }
      const lim = C.arena.half - 1;
      if (Math.abs(p.x) > lim || Math.abs(p.z) > lim) {
        if (p.kind === 'bomb') {
          if (Math.abs(p.x) > lim) { p.x = Math.sign(p.x) * lim; p.a = PKwrap(-p.a); }
          if (Math.abs(p.z) > lim) { p.z = Math.sign(p.z) * lim; p.a = PKwrap(Math.PI - p.a); }
          p.speed *= W.bomb.bounce;
          PKAudio.play('bounce', { vol: 0.25 });
        } else { this.explode(p, p.x, p.z); continue; }
      }
      // 命中车手
      let hit = false;
      for (const d of this.drivers) {
        if (!d.alive) continue;
        if (d === p.owner && p.arm > 0) continue;
        const dx = d.x - p.x, dz = d.z - p.z;
        const rr = C.kart.bodyRadius + (p.kind === 'rocket' ? W.rocket.radius * 0.5 : 1.6);
        if (dx * dx + dz * dz < rr * rr) { this.explode(p, p.x, p.z); hit = true; break; }
      }
      if (hit) continue;
      if (p.life <= 0) {
        if (p.kind === 'bomb') this.explode(p, p.x, p.z);
        else { this.effects.spawn('blast', p.x, p.z, { size: 6 }); this.removeProjectile(p); }
      }
    }
  }

  /** 相机：车后跟随，加速时轻微拉远并抬 FOV */
  updateCamera(dt, immediate) {
    const C = window.PK_CONFIG.camera;
    const p = this.player;
    const fx = Math.sin(p.a), fz = Math.cos(p.a);
    const boosting = p.boostTime > 0;
    const dist = C.distance + (boosting ? 1.5 : 0);
    const tx = p.x - fx * dist, tz = p.z - fz * dist;
    const ty = C.height + (boosting ? 0.4 : 0);
    const target = this.camera.userData.pkTarget;
    if (!target) this.camera.userData.pkTarget = new THREE.Vector3(tx, ty, tz);
    const cur = this.camera.userData.pkTarget;
    const k = immediate ? 1 : Math.min(1, dt * C.smooth);
    cur.x = PKlerp(cur.x, tx, k); cur.y = PKlerp(cur.y, ty, k); cur.z = PKlerp(cur.z, tz, k);
    this.camera.position.copy(cur);
    const look = this.camera.userData.pkLook;
    if (!look) this.camera.userData.pkLook = new THREE.Vector3(p.x, 1.4, p.z);
    const lk = this.camera.userData.pkLook;
    lk.x = PKlerp(lk.x, p.x + fx * C.lookAhead, k);
    lk.y = PKlerp(lk.y, 1.5, k);
    lk.z = PKlerp(lk.z, p.z + fz * C.lookAhead, k);
    this.camera.lookAt(lk);
    const fov = boosting ? C.fovBoost : C.fov;
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov = PKlerp(this.camera.fov, fov, Math.min(1, dt * 3));
      this.camera.updateProjectionMatrix();
    }
  }

  standings() {
    return this.drivers.slice().sort((a, b) => (b.kills - a.kills) || (a.deaths - b.deaths) || (a.id - b.id));
  }

  getHud() {
    const C = window.PK_CONFIG;
    const st = this.standings();
    const rank = st.indexOf(this.player) + 1;
    return {
      state: this.state,
      countdown: Math.ceil(this.countdown),
      timeLeft: this.timeLeft,
      roundIndex: this.roundIndex,
      roundLabel: [PKi18n.t('round1'), PKi18n.t('semi'), PKi18n.t('final')][this.roundIndex],
      kills: this.player.kills,
      rank,
      cut: C.cup.rounds[this.roundIndex].advance,
      entrants: this.entrants,
      health: this.player.health,
      weapon: this.player.weapon,
      shield: this.player.shieldTime,
      boost: this.player.boostTime,
      speed: Math.max(0, Math.round(Math.abs(this.player.speed) * 7.2)),
      alive: this.player.alive,
      respawn: this.player.respawn,
      standings: st.slice(0, 8).map((d) => ({ name: d.name, kills: d.kills, isPlayer: d.isPlayer, dead: !d.alive })),
      stageName: PKi18n.themeName(window.PK_LEVELS.LIST.indexOf(this.stage) >= 0 ? window.PK_LEVELS.THEMES.findIndex((t) => t.id === this.stage.theme) : 0),
      powerName: PKi18n.powerName(window.PK_LEVELS.THEMES.findIndex((t) => t.id === this.stage.theme)),
    };
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.elapsed += dt;
    this.arena.update(dt);
    this.effects.update(dt);

    if (this.state === 'countdown') {
      const before = Math.ceil(this.countdown);
      this.countdown -= dt;
      if (Math.ceil(this.countdown) !== before && this.countdown > 0) PKAudio.play('countdown');
      if (this.countdown <= 0) {
        this.state = 'running';
        PKAudio.play('levelup');
        this.onEvent('go');
      }
    } else if (this.state === 'running') {
      this.timeLeft -= dt;
      for (const d of this.drivers) {
        const inp = d.isPlayer
          ? {
            throttle: this.input.throttle || this.touchInput.throttle,
            brake: this.input.brake || this.touchInput.brake,
            left: this.input.left || this.touchInput.left,
            right: this.input.right || this.touchInput.right,
            drift: this.input.drift || this.touchInput.drift,
            fire: this.input.fire || this.touchInput.fire,
          }
          : d.botInput(dt, this.world);
        d.step(dt, inp, this.world);
      }
      this.updateProjectiles(dt);
      PKAudio.engineSpeed(this.player.speedRatio, this.player.boostTime > 0);
      if (this.timeLeft <= 0) this.finish();
    }
    this.updateCamera(dt);
    this.onHud(this.getHud());
  }

  finish() {
    if (this.ended) return;
    this.ended = true;
    this.state = 'over';
    const C = window.PK_CONFIG;
    const st = this.standings();
    const rank = st.indexOf(this.player) + 1;
    const advance = C.cup.rounds[this.roundIndex].advance;
    const advanced = rank <= advance;
    PKAnalytics.roundEnd(this.roundIndex + 1, this.player.kills, rank);
    PKAudio.play(advanced ? 'win' : 'lose');
    PKAudio.engineOff();
    this.onEnd({
      standings: st.slice(0, 10).map((d, i) => ({ rank: i + 1, name: d.name, kills: d.kills, isPlayer: d.isPlayer })),
      playerRank: rank, playerKills: this.player.kills,
      advance, advanced, roundIndex: this.roundIndex,
      entrants: this.entrants,
    });
  }

  dispose() {
    for (const p of this.projectiles.slice()) this.removeProjectile(p);
    for (const d of this.drivers) { this.scene.remove(d.group); d.dispose(); }
    this.effects.dispose();
    this.arena.dispose();
  }
}
