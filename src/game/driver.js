/* ============================================================
 * 车手实体：驾驶物理（加速 / 转向 / 漂移蓄力 / 小喷 / 碰撞反弹）
 * 与 AI 决策。玩家和电脑共用同一套手感参数，保证判定规则一致。
 * ============================================================ */
import { PKbuildKart } from '../art/kart.js';
import { PKclamp, PKwrap, PKangleDiff, PKrand, PKrandInt } from '../core/utils.js';

const PK_GEMS = [0x66e6ff, 0xff8ad4, 0xffca5c, 0xa98bff, 0x7bff9d, 0xff9a55, 0x8ad4ff, 0xff6b6b,
  0xb8ff6b, 0xffd46b, 0x6bd8ff, 0xd58bff, 0x6bffd8, 0xffab6b, 0x9d8bff, 0xffef8a];

export class PKDriver {
  constructor(opt) {
    const o = opt || {};
    this.id = o.id || 0;
    this.isPlayer = !!o.isPlayer;
    this.name = o.name || 'RACER';
    this.pilot = o.pilot === undefined ? this.id % 6 : o.pilot;
    this.paint = o.paint === undefined ? this.id % 4 : o.paint;
    this.skill = o.skill || window.PK_CONFIG.botSkill.normal;
    this.visual = PKbuildKart({
      pilot: this.pilot, livery: this.paint,
      gemColor: PK_GEMS[this.id % PK_GEMS.length],
      tint: o.tint || 0xffffff,
    });
    this.group = this.visual.group;
    this.reset(o.x || 0, o.z || 0, o.a || 0);
    this.think = PKrand(0, 0.4);
    this.aiTarget = null;
    this.hazardCd = 0;
  }

  reset(x, z, a) {
    const K = window.PK_CONFIG.kart;
    this.x = x; this.z = z; this.a = a;
    this.speed = 0; this.latVel = 0; this.steer = 0;
    this.drifting = false; this.driftCharge = 0; this.lastDriftHeld = false;
    this.boostTime = 0; this.shieldTime = 0;
    this.weapon = null; this.fireCd = 0;
    this.health = K.maxHealth;
    this.kills = 0; this.deaths = 0;
    this.alive = true; this.respawn = 0; this.invuln = 0; this.hitFlash = 0;
    this.padCd = 0;
    this.group.visible = true;
    // 倒计时期间物理未推进，也要把车摆到起跑位（否则全部堆在原点）
    this.visual.update(0, { x: this.x, z: this.z, a: this.a, speed: 0 });
  }

  get forwardX() { return Math.sin(this.a); }
  get forwardZ() { return Math.cos(this.a); }
  get speedRatio() { return Math.abs(this.speed) / window.PK_CONFIG.kart.maxSpeed; }

  /** 键盘 / 触控 / AI 统一输入：{throttle,brake,left,right,drift,fire} */
  step(dt, input, w) {
    const C = window.PK_CONFIG, K = C.kart;
    const inp = input || {};
    if (!this.alive) {
      this.respawn -= dt;
      this.group.visible = false;
      if (this.respawn <= 0) this.revive(w);
      return;
    }
    this.group.visible = true;
    this.invuln = Math.max(0, this.invuln - dt);
    this.fireCd = Math.max(0, this.fireCd - dt);
    this.shieldTime = Math.max(0, this.shieldTime - dt);
    this.boostTime = Math.max(0, this.boostTime - dt);
    this.padCd = Math.max(0, this.padCd - dt);
    this.hazardCd = Math.max(0, this.hazardCd - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt * 3);

    const pw = w.power || {};
    const spdMul = pw.speedMul || 1;
    const dragMul = pw.dragMul === undefined ? 1 : pw.dragMul;

    /* ---------- 纵向动力 ---------- */
    if (inp.throttle) this.speed += K.accel * spdMul * dt;
    else if (inp.brake) this.speed -= (this.speed > 0 ? K.brake : K.reverseAccel) * dt;
    else {
      const d = K.offThrottleDrag * dragMul * dt;
      this.speed -= Math.sign(this.speed) * Math.min(Math.abs(this.speed), d);
    }
    this.speed -= this.speed * K.drag * dt;
    const maxF = K.maxSpeed * spdMul * (this.boostTime > 0 ? K.boostMultiplier : 1);
    this.speed = PKclamp(this.speed, -K.maxReverse, maxF);

    /* ---------- 转向与漂移蓄力 ---------- */
    const rawSteer = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    this.steer = PKclamp(rawSteer, -1, 1);
    const sr = Math.min(1, Math.abs(this.speed) / K.maxSpeed);
    const tf = K.turnLowSpeedFactor + (1 - K.turnLowSpeedFactor) * sr;
    const turn = K.turnRate * tf * (this.drifting ? K.driftTurnBoost : 1) * (this.speed < -0.2 ? -1 : 1);
    // a 增大 → 车头转向世界 +X（屏幕左）；因此右键对应 -a
    this.a -= this.steer * turn * dt;

    const driftHeld = !!inp.drift && Math.abs(this.steer) > 0.15 && this.speed > 7;
    if (driftHeld) {
      if (!this.drifting) { this.drifting = true; this.driftCharge = 0; w.onDrift && w.onDrift(this); }
      this.driftCharge += dt * K.driftChargeRate;
      this.latVel += -this.steer * K.driftLatSlip * (pw.driftSlipMul || 1) * dt;
      this.latVel = PKclamp(this.latVel, -K.driftLatSlip, K.driftLatSlip);
      if (Math.random() < dt * 12) w.effects && w.effects.spawn('spark', this.x - this.forwardX * 2, this.z - this.forwardZ * 2, { size: 3.0, y: 0.4 });
    } else {
      if (this.drifting) this.releaseDrift(w);
      this.drifting = false;
      this.latVel -= this.latVel * Math.min(1, dt * 6);
    }

    /* ---------- 位移 ---------- */
    const vx = Math.sin(this.a) * this.speed + Math.cos(this.a) * this.latVel;
    const vz = Math.cos(this.a) * this.speed - Math.sin(this.a) * this.latVel;
    this.x += vx * dt;
    this.z += vz * dt;

    /* ---------- 边界反弹 ---------- */
    const lim = C.arena.half - K.bodyRadius;
    const bounce = K.wallBounce * (pw.wallBounceMul || 1);
    if (Math.abs(this.x) > lim) {
      const s = Math.sign(this.x);
      this.x = s * lim - s * 0.25;
      this.a = PKwrap(-this.a);
      this.speed *= bounce; this.latVel *= -0.35;
      w.onWall && w.onWall(this);
    }
    if (Math.abs(this.z) > lim) {
      const s = Math.sign(this.z);
      this.z = s * lim - s * 0.25;
      this.a = PKwrap(Math.PI - this.a);
      this.speed *= bounce; this.latVel *= -0.35;
      w.onWall && w.onWall(this);
    }

    /* ---------- 障碍物 ---------- */
    for (const ob of w.arena.obstacles) {
      const dx = this.x - ob.x, dz = this.z - ob.z;
      const rr = ob.r + K.bodyRadius;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr) {
        const d = Math.sqrt(d2) || 0.001;
        this.x = ob.x + dx / d * rr;
        this.z = ob.z + dz / d * rr;
        this.speed *= K.kartBounce;
        this.latVel *= -0.4;
        this.a = PKwrap(this.a + (Math.random() - 0.5) * 0.45);
        w.onWall && w.onWall(this, true);
        break;
      }
    }

    /* ---------- 车辆互撞 ---------- */
    for (const d of w.drivers) {
      if (d === this || !d.alive) continue;
      const dx = d.x - this.x, dz = d.z - this.z;
      const rr = K.bodyRadius * 2;
      const d2 = dx * dx + dz * dz;
      if (d2 < rr * rr && d2 > 0.0001) {
        const dd = Math.sqrt(d2);
        const push = (rr - dd) * 0.5;
        this.x -= dx / dd * push; this.z -= dz / dd * push;
        d.x += dx / dd * push; d.z += dz / dd * push;
        const rel = Math.abs(this.speed - d.speed);
        if (rel > 4) { this.speed *= 0.88; d.speed *= 0.96; w.onBump && w.onBump(this, d); }
      }
    }

    /* ---------- 加速带 ---------- */
    if (this.padCd <= 0) {
      for (const p of w.arena.pads) {
        const dx = this.x - p.x, dz = this.z - p.z;
        if (dx * dx + dz * dz < p.r * p.r) {
          this.boostTime = Math.max(this.boostTime, K.padBoostTime);
          this.padCd = 1.0;
          w.onPad && w.onPad(this);
          break;
        }
      }
    }

    /* ---------- 武器宝箱 ---------- */
    if (!this.weapon) {
      for (const b of w.arena.boxes) {
        if (!b.active) continue;
        const dx = this.x - b.x, dz = this.z - b.z;
        if (dx * dx + dz * dz < C.weapons.pickupRadius * C.weapons.pickupRadius * 2.6) {
          w.arena.takeBox(b);
          this.weapon = w.rollWeapon(pw);
          w.onPickup && w.onPickup(this, this.weapon);
          break;
        }
      }
    }

    /* ---------- 主题机关 ---------- */
    for (const h of w.arena.hazards) {
      if (!h.active || this.hazardCd > 0) continue;
      const dx = this.x - h.x, dz = this.z - h.z;
      if (dx * dx + dz * dz < h.r * h.r) {
        this.hazardCd = 1.1;
        this.damage(h.damage, null, 'hazard', w);
      }
    }

    /* ---------- 开火 / 使用道具 ---------- */
    if (inp.fire && this.weapon && this.fireCd <= 0) {
      const wp = this.weapon;
      this.fireCd = C.weapons.rocket.cooldown;
      if (wp === 'shield') {
        this.shieldTime = C.weapons.shield.time;
        w.effects.spawn('shield', this.x, this.z, { size: 8, y: 1.2 });
        w.onUse && w.onUse(this, 'shield');
      } else if (wp === 'turbo') {
        this.boostTime = Math.max(this.boostTime, C.weapons.turbo.time);
        w.effects.spawn('boost', this.x - this.forwardX * 2.6, this.z - this.forwardZ * 2.6, { size: 7 });
        w.onUse && w.onUse(this, 'turbo');
      } else {
        w.onFire && w.onFire(this, wp);
        w.onUse && w.onUse(this, wp);
      }
      this.weapon = null;
    }

    /* ---------- 视觉同步 ---------- */
    this.visual.update(dt, {
      x: this.x, z: this.z, a: this.a, steer: this.steer, drift: this.drifting,
      speed: this.speed, boosting: this.boostTime > 0, boostTime: this.boostTime,
      shield: this.shieldTime > 0, dead: !this.alive,
    });
    if (this.hitFlash > 0) this.visual.hull.material.emissive.setHex(0x8a1010);
  }

  releaseDrift(w) {
    const K = window.PK_CONFIG.kart;
    const tiers = K.driftChargeTiers;
    let tier = -1;
    for (let i = 0; i < tiers.length; i++) if (this.driftCharge >= tiers[i]) tier = i;
    this.driftCharge = 0;
    if (tier >= 0) {
      this.boostTime = Math.max(this.boostTime, K.miniTurboTime[tier]);
      w.effects && w.effects.spawn('boost', this.x - this.forwardX * 2.4, this.z - this.forwardZ * 2.4, { size: 5 + tier * 1.6 });
      w.onTurbo && w.onTurbo(this, tier);
    }
  }

  damage(amount, attacker, weapon, w) {
    if (!this.alive || this.invuln > 0) return false;
    if (this.shieldTime > 0) {
      this.shieldTime = 0;
      w.effects.spawn('shield', this.x, this.z, { size: 9 });
      w.onBlocked && w.onBlocked(this);
      return false;
    }
    this.health -= amount;
    this.hitFlash = 1;
    w.effects.spawn('blast', this.x, this.z, { size: 5.2, y: 1.4 });
    w.onHit && w.onHit(this, weapon);
    if (this.health <= 0) {
      this.alive = false;
      this.deaths++;
      this.respawn = window.PK_CONFIG.kart.respawnTime;
      this.speed = 0; this.latVel = 0; this.drifting = false;
      this.group.visible = false;
      w.effects.spawn('blast', this.x, this.z, { size: 13, y: 1.8 });
      w.effects.spawn('spark', this.x, this.z, { size: 8, y: 1.2 });
      if (attacker && attacker !== this && attacker.alive !== undefined) attacker.kills++;
      w.onKill && w.onKill(this, attacker, weapon);
      return true;
    }
    return false;
  }

  revive(w) {
    const a = PKrand(0, Math.PI * 2), r = PKrand(8, 26);
    this.x = Math.cos(a) * r; this.z = Math.sin(a) * r;
    this.a = a + Math.PI / 2;
    this.speed = 0; this.latVel = 0;
    this.health = window.PK_CONFIG.kart.maxHealth;
    this.alive = true;
    this.invuln = window.PK_CONFIG.kart.invulnTime;
    this.shieldTime = 0; this.weapon = null;
    this.group.visible = true;
    w.effects && w.effects.spawn('shield', this.x, this.z, { size: 8 });
  }

  /** AI 决策：无武器找宝箱，有武器追最近对手，转角大时漂移，进入射界开火 */
  botInput(dt, w) {
    const inp = { throttle: true, brake: false, left: false, right: false, drift: false, fire: false };
    this.think -= dt;
    if (this.think <= 0) {
      this.think = this.skill.reaction + PKrand(0, 0.12);
      const drivers = w.drivers;
      let tx = 0, tz = 0, found = false, best = 1e9;
      if (!this.weapon) {
        for (const b of w.arena.boxes) {
          if (!b.active) continue;
          const d = (b.x - this.x) ** 2 + (b.z - this.z) ** 2;
          if (d < best) { best = d; tx = b.x; tz = b.z; found = true; }
        }
      }
      if (this.weapon) {
        for (const d of drivers) {
          if (d === this || !d.alive) continue;
          let dd = (d.x - this.x) ** 2 + (d.z - this.z) ** 2;
          if (d.isPlayer) dd *= 0.72;   // 略微偏好攻击玩家，提升对抗感
          if (dd < best) { best = dd; tx = d.x; tz = d.z; found = true; }
        }
      }
      if (!found) { tx = 0; tz = 0; }
      const aimNoise = (1 - this.skill.aim) * 9;
      tx += PKrand(-aimNoise, aimNoise);
      tz += PKrand(-aimNoise, aimNoise);
      this.aiTarget = { x: tx, z: tz, dist: Math.sqrt(best), hasWeapon: !!this.weapon };
    }
    const t = this.aiTarget;
    if (t) {
      const desired = Math.atan2(t.x - this.x, t.z - this.z);
      const diff = PKangleDiff(desired, this.a);
      if (diff > 0.09) inp.left = true;
      else if (diff < -0.09) inp.right = true;
      inp.drift = Math.abs(diff) > 0.62 && this.speed > 11 && Math.random() < this.skill.drift;
      if (t.hasWeapon && t.dist < 46 && Math.abs(diff) < 0.32 && Math.random() < this.skill.fire) inp.fire = true;
      // 靠近边界时向场地中心回打
      const half = window.PK_CONFIG.arena.half;
      if (Math.abs(this.x) > half - 12 || Math.abs(this.z) > half - 12) {
        const cd = Math.atan2(-this.x, -this.z);
        const cdiff = PKangleDiff(cd, this.a);
        inp.left = cdiff > 0.06; inp.right = cdiff < -0.06; inp.drift = false;
      }
    }
    inp.throttle = this.speed < window.PK_CONFIG.kart.maxSpeed * this.skill.speed;
    return inp;
  }

  dispose() { this.visual.dispose(); }
}
