/* 音频管理器：assets/audio 下的原创/授权素材 + WebAudio 程序化引擎声
 * single.html 打包模式从 window.PK_AUDIO_DATA 读取内嵌 base64 */
import { PKrand } from './utils.js';

const PK_AUDIO_MANIFEST = {
  ui_click:  { vol: 0.55, pool: 3 },
  ui_hover:  { vol: 0.30, pool: 2 },
  pickup:    { vol: 0.85, pool: 3 },
  coin:      { vol: 0.75, pool: 2 },
  shield:    { vol: 0.75, pool: 2 },
  shoot:     { vol: 0.72, pool: 3 },
  explode:   { vol: 0.90, pool: 3 },
  hit:       { vol: 0.80, pool: 3 },
  bounce:    { vol: 0.55, pool: 2 },
  boost:     { vol: 0.80, pool: 3 },
  drift:     { vol: 0.42, pool: 2 },
  countdown: { vol: 0.75, pool: 1 },
  crash:     { vol: 0.55, pool: 2 },
  horn:      { vol: 0.60, pool: 1 },
  win:       { vol: 0.95, pool: 1 },
  lose:      { vol: 0.85, pool: 1 },
  levelup:   { vol: 0.90, pool: 1 },
  bgm_menu:  { vol: 0.42, pool: 1 },
  bgm_game:  { vol: 0.38, pool: 1 },
};

export const PKAudio = {
  ctx: null,
  buffers: new Map(),
  enabled: true,
  bgmName: null,
  bgmSrc: null,
  bgmGain: null,
  engine: null,

  async init() {
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); }
    catch (e) { return; }
    await Promise.allSettled(Object.keys(PK_AUDIO_MANIFEST).map((n) => this.load(n)));
  },
  async load(name) {
    try {
      const embedded = window.PK_AUDIO_DATA && window.PK_AUDIO_DATA[name];
      let buf;
      if (embedded) {
        // single.html 打包模式：直接解码 base64，避免 file:// 下 fetch data: 的兼容问题
        const b64 = embedded.indexOf(',') >= 0 ? embedded.slice(embedded.indexOf(',') + 1) : embedded;
        const bin = atob(b64);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        buf = arr.buffer;
      } else {
        const url = new URL('assets/audio/' + name + '.wav', document.baseURI).href;
        const res = await fetch(url);
        if (!res.ok) return;
        buf = await res.arrayBuffer();
      }
      this.buffers.set(name, await this.ctx.decodeAudioData(buf));
    } catch (e) { /* 缺文件静默跳过 */ }
  },
  unlock() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
  play(name, opt) {
    if (!this.ctx || !this.enabled) return;
    const buf = this.buffers.get(name);
    if (!buf) return;
    const m = PK_AUDIO_MANIFEST[name] || { vol: 0.7 };
    const o = opt || {};
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = (o.rate || 1) * PKrand(0.96, 1.05);
    const g = this.ctx.createGain();
    g.gain.value = m.vol * (o.vol === undefined ? 1 : o.vol) * PKrand(0.92, 1.0);
    src.connect(g); g.connect(this.ctx.destination);
    src.start();
  },
  bgm(name) {
    if (!this.ctx || this.bgmName === name) return;
    this.stopBgm();
    this.bgmName = name;
    const buf = this.buffers.get(name);
    if (!buf || !this.enabled) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    const g = this.ctx.createGain();
    g.gain.value = 0;
    g.gain.linearRampToValueAtTime((PK_AUDIO_MANIFEST[name] || { vol: 0.4 }).vol, this.ctx.currentTime + 1.0);
    src.connect(g); g.connect(this.ctx.destination); src.start();
    this.bgmSrc = src; this.bgmGain = g;
  },
  stopBgm() {
    this.bgmName = null;
    if (this.bgmSrc) {
      try {
        this.bgmGain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.3);
        const s = this.bgmSrc;
        setTimeout(() => { try { s.stop(); } catch (e) {} }, 400);
      } catch (e) {}
    }
    this.bgmSrc = null;
  },
  /** 引擎声：锯齿波 + 低通，频率随速度变化 */
  engineOn() {
    if (!this.ctx || this.engine) return;
    const o = this.ctx.createOscillator(), o2 = this.ctx.createOscillator();
    const f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    o.type = 'sawtooth'; o2.type = 'square';
    o.frequency.value = 70; o2.frequency.value = 35;
    f.type = 'lowpass'; f.frequency.value = 420;
    g.gain.value = 0;
    o.connect(f); o2.connect(f); f.connect(g); g.connect(this.ctx.destination);
    o.start(); o2.start();
    this.engine = { o, o2, f, g };
  },
  engineSpeed(ratio, boosting) {
    if (!this.engine || !this.ctx) return;
    const e = this.engine, t = this.ctx.currentTime;
    e.o.frequency.setTargetAtTime(62 + ratio * 125 + (boosting ? 45 : 0), t, 0.08);
    e.o2.frequency.setTargetAtTime(31 + ratio * 62, t, 0.08);
    e.f.frequency.setTargetAtTime(320 + ratio * 900, t, 0.1);
    e.g.gain.setTargetAtTime(this.enabled ? 0.035 + ratio * 0.055 : 0, t, 0.12);
  },
  engineOff() {
    if (!this.engine) return;
    const e = this.engine;
    try { e.g.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.2); e.o.stop(this.ctx.currentTime + 0.25); e.o2.stop(this.ctx.currentTime + 0.25); } catch (err) {}
    this.engine = null;
  },
  setSound(on) {
    this.enabled = on;
    if (!on) { this.stopBgm(); this.engineOff(); }
  },
};
