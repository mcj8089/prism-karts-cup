/* ============================================================
 * 序列帧特效池：本地授权的 Q 版技能特效 + AI 原创素材
 * blast（爆炸/击爆）· boost（加速尾焰）· shield（护盾破碎）
 * ============================================================ */
import * as THREE from 'three';
import { PKArt } from '../art/assets.js';
import { PKrand } from '../core/utils.js';

const PK_FX_SETS = {
  blast: { prefix: 'fx_blast_', count: 5, fps: 22, size: 9 },
  boost: { prefix: 'fx_boost_', count: 8, fps: 18, size: 6 },
  shield: { prefix: 'fx_shield_', count: 6, fps: 20, size: 8 },
  spark: { prefix: 'fx_blast_', count: 5, fps: 26, size: 4.5 },
};

export function PKcreateEffects(scene) {
  const pool = [];
  const live = [];
  const sets = {};
  for (const k in PK_FX_SETS) sets[k] = PKArt.frames(PK_FX_SETS[k].prefix);

  function acquire() {
    let e = pool.pop();
    if (!e) {
      const m = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const s = new THREE.Sprite(m);
      s.visible = false;
      scene.add(s);
      e = { s, m, t: 0, dur: 0, kind: 'blast', frames: null, size: 8, spin: 0 };
    }
    return e;
  }

  return {
    spawn(kind, x, z, opt) {
      const cfg = PK_FX_SETS[kind] || PK_FX_SETS.blast;
      const fr = sets[kind] || sets.blast;
      if (!fr || !fr.length) return;
      const e = acquire();
      const o = opt || {};
      e.kind = kind;
      e.frames = fr;
      e.t = 0;
      e.dur = fr.length / cfg.fps;
      e.size = (o.size || cfg.size) * PKrand(0.88, 1.15);
      e.spin = o.spin === undefined ? PKrand(-1.2, 1.2) : o.spin;
      e.s.visible = true;
      e.s.position.set(x, (o.y === undefined ? 1.8 : o.y), z);
      e.s.scale.set(e.size, e.size, 1);
      e.m.map = fr[0];
      e.m.opacity = 1;
      e.m.rotation = PKrand(0, Math.PI * 2);
      e.m.needsUpdate = true;
      live.push(e);
    },
    update(dt) {
      for (let i = live.length - 1; i >= 0; i--) {
        const e = live[i];
        e.t += dt;
        const cfg = PK_FX_SETS[e.kind];
        const p = Math.min(0.999, e.t / e.dur);
        const idx = Math.min(e.frames.length - 1, Math.floor(p * e.frames.length));
        if (e.m.map !== e.frames[idx]) { e.m.map = e.frames[idx]; e.m.needsUpdate = true; }
        e.m.opacity = 1 - p * p;
        e.m.rotation += dt * e.spin;
        const k = 0.85 + p * 0.55;
        e.s.scale.set(e.size * k, e.size * k, 1);
        if (e.t >= e.dur) {
          e.s.visible = false;
          live.splice(i, 1);
          pool.push(e);
        }
      }
    },
    clear() {
      while (live.length) { const e = live.pop(); e.s.visible = false; pool.push(e); }
    },
    dispose() {
      this.clear();
      [...pool, ...live].forEach((e) => { scene.remove(e.s); e.m.dispose(); });
      pool.length = 0;
    },
  };
}
