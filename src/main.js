/* ============================================================
 * PRISM KARTS: KNOCKOUT CUP — 应用入口
 * 启动顺序：域名锁 → 平台SDK → 多语言/存档/音频 → 美术资源 → 开屏 → 主循环
 * ============================================================ */
import * as THREE from 'three';
import { PKArt } from './art/assets.js';
import { PKi18n } from './core/i18n.js';
import { PKStorage } from './core/storage.js';
import { PKAudio } from './core/audio.js';
import { PKAds } from './core/ads.js';
import { PKAnalytics } from './core/analytics.js';
import { PKinitDomainGuard } from './core/domain-guard.js';
import { PKPlatform } from './sdk/bridge.js';
import { PKCup } from './game/cup.js';
import { PKUI } from './ui/ui.js';
import { PKclamp } from './core/utils.js';

function PKassetList() {
  const out = [];
  const add = (prefix, count, pad) => {
    for (let i = 0; i < count; i++) out.push(prefix + (pad ? String(i).padStart(pad, '0') : i));
  };
  add('pilot_', 6, 2);
  add('prop_', 8, 2);
  add('part_', 6, 2);
  add('icon_', 12, 2);
  add('livery_', 4, 0);
  add('ground_', 4, 0);
  add('sky_', 4, 0);
  add('fx_blast_', 5, 0);
  add('fx_boost_', 8, 0);
  add('fx_shield_', 6, 0);
  out.push('favicon');
  return out;
}

const PK_KEYMAP = {
  KeyW: 'throttle', ArrowUp: 'throttle',
  KeyS: 'brake', ArrowDown: 'brake',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'drift', ShiftRight: 'drift',
  Space: 'fire', KeyE: 'fire',
};

class PKApp {
  constructor() {
    const C = window.PK_CONFIG;
    // URL 参数覆盖配置（语言由配置控制，游戏内无切换按钮）
    const q = new URLSearchParams(location.search);
    if (q.get('lang') === 'zh' || q.get('lang') === 'en') C.language = q.get('lang');
    if (q.get('t')) C.cup.roundSeconds = PKclamp(parseInt(q.get('t'), 10) || 120, 5, 600); // 仅用于自动化验收

    this.canvas = document.getElementById('game-canvas');
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas, antialias: true, alpha: false,
      preserveDrawingBuffer: true,       // 分享卡片需要截取实时画面
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x0b0618, 1);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, C.pixelRatioCap));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(C.camera.fov, 16 / 9, 0.1, 1200);
    this.camera.position.set(0, 12, -26);
    this.camera.lookAt(0, 1.4, 0);
    this.cup = new PKCup(this);
    this.keys = {};
    this.paused = false;
    this.inCup = false;
    this.isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;
    this.lastResult = null;
    this.lastTime = performance.now();
    this.firePulse = 0;
    this.resize();
  }

  async boot() {
    PKi18n.init();
    PKStorage.load();
    PKAudio.enabled = PKStorage.data.settings.sound !== false;
    PKUI.init(this);
    PKinitDomainGuard();          // 非法域名显示提示并在 3 秒后跳转
    PKPlatform.init();            // 线上 SDK（本地回落），不阻塞启动
    PKAds.init();                 // enabled:false 时静默降级
    PKAudio.init();
    PKUI.updateMenu();
    this.bindKeys();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
    PKUI.splash();                // 并行加载资源，最短展示 2.6s 动画
    this.loop();
  }

  async loadAssets() { await PKArt.init(PKassetList()); }

  /* ---------------- 输入 ---------------- */
  bindKeys() {
    const prevent = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
    window.addEventListener('keydown', (e) => {
      if (prevent.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      const k = PK_KEYMAP[e.code];
      if (k) this.keys[k] = true;
      if (e.code === 'Escape') this.togglePause();
      if (e.code === 'KeyH') PKAudio.play('horn');
      if (e.code === 'KeyP') this.togglePause();
    });
    window.addEventListener('keyup', (e) => {
      const k = PK_KEYMAP[e.code];
      if (k) this.keys[k] = false;
    });
    window.addEventListener('blur', () => { this.keys = {}; });
  }

  pulseFire() {
    if (!this.cup.match) return;
    this.firePulse = 0.18;
  }

  playerInput() {
    const k = this.keys;
    return {
      throttle: !!k.throttle, brake: !!k.brake,
      left: !!k.left, right: !!k.right, drift: !!k.drift,
      fire: !!k.fire || this.firePulse > 0,
    };
  }

  /* ---------------- 屏幕适配 ---------------- */
  resize() {
    const C = window.PK_CONFIG;
    const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const portrait = w / h < C.minAspect;
    document.getElementById('rotate').classList.toggle('hidden', !portrait);
  }

  /* ---------------- 主循环 ---------------- */
  loop() {
    requestAnimationFrame(() => this.loop());
    const now = performance.now();
    let dt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    dt = Math.min(dt, 0.05);
    this.firePulse = Math.max(0, this.firePulse - dt);

    if (this.inCup && this.cup.active && !this.paused && this.cup.match) {
      const inp = this.playerInput();
      this.cup.match.input = inp;
      this.cup.update(dt);
      PKUI.tutorialDetect(Object.assign({}, inp, this.cup.match.touchInput), dt);
    } else if (this.cup.match) {
      // 暂停 / 结算：保持画面，冻结物理
      this.cup.match.updateCamera(0.016);
    }
    this.renderer.render(this.scene, this.camera);
  }

  /* ---------------- 杯赛流程 ---------------- */
  startCup() {
    PKUI.hidePanels();
    PKUI.showGame();
    PKAudio.unlock();
    this.inCup = true;
    this.paused = false;
    this.lastResult = null;
    this.cup.start({
      stageIndex: PKStorage.data.selectedStage || 0,
      randomMode: (PKStorage.data.selectedStage || 0) === 0,
      botSkill: PKStorage.data.botSkill || 'easy',
    });
  }
  onMatchStart(match, roundIndex, stage) {
    this.paused = false;
    PKUI.hidePanels();
    PKUI.showGame();
    PKAnalytics.pageView('round_' + (roundIndex + 1));
    if (roundIndex === 0) PKUI.tutorialStart(false);
    else { document.getElementById('tutorial').classList.add('hidden'); document.getElementById('guide-btn').classList.remove('hidden'); }
  }
  onHud(h) { PKUI.onHud(h); }
  onMatchEvent(e, p) {
    if (e === 'go') PKUI.eventToast(PKi18n.t('go'));
    else if (e === 'kill') PKUI.eventToast(PKi18n.t('blast'));
    else if (e === 'pickup') PKUI.eventToast('+ ' + window.PK_LOCALES[PKi18n.lang].weapons[p.weapon]);
  }
  onRoundResult(res) {
    this.lastResult = res;
    PKAudio.engineOff();
    PKUI.showResult(res);
  }
  togglePause() {
    if (!this.inCup || !this.cup.active) return;
    const m = this.cup.match;
    if (!this.paused && (!m || m.state === 'over')) return;
    this.paused = !this.paused;
    if (this.paused) { PKAudio.engineOff(); PKUI.showPanel('panel-pause'); }
    else { PKAudio.engineOn(); PKUI.hidePanels(); }
  }
  restartRound() {
    if (!this.cup.active) return;
    this.paused = false;
    this.cup.restart();
    PKAudio.engineOn();
  }
  toMenu() {
    this.cup.quit();
    this.inCup = false;
    this.paused = false;
    PKUI.tutorial.active = false;
    document.getElementById('tutorial').classList.add('hidden');
    document.getElementById('guide-btn').classList.add('hidden');
    PKUI.showMenu();
    PKUI.updateMenu();
    PKUI.buildStages();
    PKAudio.bgm('bgm_menu');
    PKAnalytics.pageView('menu');
  }

  /* ---------------- 菜单选项 ---------------- */
  cycleStage() {
    const L = window.PK_LEVELS;
    const unlocked = PKStorage.unlockedStages();
    let i = PKStorage.data.selectedStage || 0;
    i = (i + 1) % (unlocked + 1);
    PKStorage.data.selectedStage = i;
    PKStorage.save();
    PKUI.buildStages();
  }
  cycleSkill() {
    const order = ['easy', 'normal', 'hard', 'insane'];
    const cur = order.indexOf(PKStorage.data.botSkill);
    PKStorage.data.botSkill = order[(cur + 1) % order.length];
    PKStorage.save();
  }
  toggleSound() {
    PKStorage.data.settings.sound = !PKStorage.data.settings.sound;
    PKStorage.save();
    PKAudio.setSound(PKStorage.data.settings.sound);
    if (PKStorage.data.settings.sound) {
      PKAudio.unlock();
      PKAudio.bgm(this.inCup ? 'bgm_game' : 'bgm_menu');
      if (this.inCup) PKAudio.engineOn();
    }
  }
}

/* ---------------- 启动 ---------------- */
const app = new PKApp();
window.PKApp = app;
window.PKUI = PKUI;          // 供自动化验收调用（不影响正常游玩）
// 自动化验收钩子（不影响正常游玩）
window.__PK = {
  app,
  get match() { return app.cup.match; },
  get hud() { return PKUI.lastHud; },
  get state() { return { inCup: app.inCup, paused: app.paused, round: app.cup.roundIndex, matchState: app.cup.match && app.cup.match.state, sdk: PKPlatform.source, lang: PKi18n.lang, assets: PKArt.images.size }; },
  startCup: () => app.startCup(),
  endRound: () => app.cup.forceEnd(),
  skipCountdown: () => { if (app.cup.match) app.cup.match.countdown = 0.001; },
  setTime: (t) => { if (app.cup.match) app.cup.match.timeLeft = t; },
  killPlayer: () => { const m = app.cup.match; if (m) m.player.damage(999, null, 'debug', m.world); },
  giveWeapon: (w) => { const m = app.cup.match; if (m) m.player.weapon = w; },
};
app.boot();
