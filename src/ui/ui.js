/* ============================================================
 * UI 层：开屏 / 主菜单 / HUD / 面板 / 新手引导 / 社媒分享卡片
 * 所有文案只渲染单一语言；面板与按钮统一使用原创材质贴图
 * ============================================================ */
import { PKArt } from '../art/assets.js';
import { PKi18n } from '../core/i18n.js';
import { PKStorage } from '../core/storage.js';
import { PKAnalytics } from '../core/analytics.js';
import { PKAudio } from '../core/audio.js';
import { PKAds } from '../core/ads.js';
import { PKfmtTime, PKclamp } from '../core/utils.js';

const PK_SHARE_PLATFORMS = [
  { id: 'facebook', name: 'Facebook', badge: 'f', c1: '#3b8cff', c2: '#12449e', url: (t, u) => 'https://www.facebook.com/sharer/sharer.php?u=' + u + '&quote=' + t },
  { id: 'twitter', name: 'X / Twitter', badge: '𝕏', c1: '#4b5563', c2: '#111827', url: (t, u) => 'https://twitter.com/intent/tweet?text=' + t + '&url=' + u },
  { id: 'reddit', name: 'Reddit', badge: 'R', c1: '#ff8a3d', c2: '#b83b12', url: (t, u) => 'https://www.reddit.com/submit?url=' + u + '&title=' + t },
  { id: 'discord', name: 'Discord', badge: 'D', c1: '#8b8bff', c2: '#4040b8', url: () => 'https://discord.com/app' },
  { id: 'whatsapp', name: 'WhatsApp', badge: 'W', c1: '#4bd47f', c2: '#128c4b', url: (t, u) => 'https://api.whatsapp.com/send?text=' + t + '%20' + u },
  { id: 'telegram', name: 'Telegram', badge: 'T', c1: '#4cc3f0', c2: '#1176a8', url: (t, u) => 'https://t.me/share/url?url=' + u + '&text=' + t },
  { id: 'linkedin', name: 'LinkedIn', badge: 'in', c1: '#4aa8e8', c2: '#0b4f86', url: (t, u) => 'https://www.linkedin.com/sharing/share-offsite/?url=' + u + '&summary=' + t },
  { id: 'youtube', name: 'YouTube', badge: '▶', c1: '#ff6b6b', c2: '#a41616', card: true },
  { id: 'tiktok', name: 'TikTok', badge: '♪', c1: '#55e0d8', c2: '#161823', card: true },
  { id: 'instagram', name: 'Instagram', badge: '◎', c1: '#e879b9', c2: '#8a2f7c', card: true },
];

const PK_WEAPON_ICON = { rocket: 'icon_00', bomb: 'icon_01', shield: 'icon_02', turbo: 'icon_03' };

function $(id) { return document.getElementById(id); }
function PKon(id, ev, fn) { const n = $(id); if (n) n.addEventListener(ev, fn); }

export const PKUI = {
  app: null,
  lastHud: null,
  tutorial: { active: false, step: 0, hold: 0, fired: false },

  init(app) {
    this.app = app;
    PKi18n.apply(document);
    document.title = window.PK_CONFIG.gameName + ' | pipygames.com';
    this.buildStages();
    this.buildPilots();
    this.buildPaints();
    this.buildShare();
    this.bind();
    // 中文版连游戏标题一起本地化，避免同一页面出现中英文混排
    const t = document.querySelector('.menu-title');
    if (t) t.innerHTML = PKi18n.lang === 'zh'
      ? '<em>' + PKi18n.t('gameTitle') + '</em>'
      : 'PRISM <em>KARTS</em>';
    const st = document.querySelector('.splash-title'), ss = document.querySelector('.splash-sub');
    if (st) st.textContent = PKi18n.t('gameTitle');
    if (ss) ss.textContent = PKi18n.t('gameSub');
    this.updateMenu();
    PKArt.loadRaw('root:post.jpg', 'post.jpg');
    PKArt.loadName('menu_bg', 'jpg');
  },

  /* ---------------- 事件绑定 ---------------- */
  bind() {
    const A = this.app;
    PKon('btn-play', 'click', () => { this.click(); A.startCup(); });
    PKon('btn-stages', 'click', () => { this.click(); this.showPanel('panel-stages'); });
    PKon('btn-characters', 'click', () => { this.click(); this.showPanel('panel-characters'); });
    PKon('btn-garage', 'click', () => { this.click(); this.showPanel('panel-garage'); });
    PKon('btn-howto', 'click', () => { this.click(); this.showPanel('panel-howto'); });
    PKon('btn-share', 'click', () => { this.click(); this.openShare(); });
    PKon('btn-reset', 'click', () => {
      if (window.confirm(PKi18n.t('resetSave') + '?')) { PKStorage.reset(); this.updateMenu(); this.buildStages(); }
    });
    PKon('opt-stage', 'click', () => { this.click(); A.cycleStage(); this.updateMenu(); });
    PKon('opt-skill', 'click', () => { this.click(); A.cycleSkill(); this.updateMenu(); });
    PKon('opt-sound', 'click', () => { this.click(); A.toggleSound(); this.updateMenu(); });
    PKon('stage-random', 'click', () => { this.click(); PKStorage.data.selectedStage = 0; PKStorage.save(); this.buildStages(); this.updateMenu(); });

    document.querySelectorAll('[data-close]').forEach((n) => n.addEventListener('click', () => { this.click(); this.hidePanels(); }));
    document.querySelector('.modal-dimmer').addEventListener('click', () => { this.hidePanels(); });

    PKon('btn-pause', 'click', () => { this.click(); A.togglePause(); });
    PKon('btn-horn', 'click', () => { this.click(); PKAudio.play('horn'); });
    PKon('pause-resume', 'click', () => { this.click(); A.togglePause(); });
    PKon('pause-restart', 'click', () => { this.click(); this.hidePanels(); A.restartRound(); });
    PKon('pause-quit', 'click', () => { this.click(); this.hidePanels(); A.toMenu(); });
    PKon('result-main', 'click', () => { this.click(); this.hidePanels(); A.toMenu(); });
    PKon('result-next', 'click', () => {
      this.click(); this.hidePanels();
      if (A.lastResult && A.lastResult.continueCup) A.cup.nextRound();
      else A.startCup();
    });
    PKon('btn-fire', 'click', () => { this.click(); A.pulseFire(); });
    PKon('guide-btn', 'click', () => { this.click(); this.tutorialStart(true); });
    PKon('tut-skip', 'click', () => { this.click(); this.tutorialSkip(); });

    PKon('share-make', 'click', () => { this.click(); this.makeCard(true); });
    PKon('share-more', 'click', () => {
      this.click();
      const g = $('share-grid'); g.classList.toggle('open');
      $('share-more').textContent = g.classList.contains('open') ? PKi18n.t('shareCollapse') : PKi18n.t('shareExpand');
    });
    PKon('share-nick', 'input', () => this.updateSplitText());

    /* 触控按钮：按住持续生效 */
    document.querySelectorAll('.tbtn').forEach((b) => {
      const k = b.getAttribute('data-k');
      const set = (v) => (e) => {
        e.preventDefault(); e.stopPropagation();
        if (A.cup && A.cup.match) A.cup.match.touchInput[k] = v;
        b.classList.toggle('on', v);
        if (v) this.tutorialTouch(k);
      };
      b.addEventListener('pointerdown', set(true));
      b.addEventListener('pointerup', set(false));
      b.addEventListener('pointercancel', set(false));
      b.addEventListener('pointerleave', set(false));
    });

    /* 面板内按钮 hover 音效 */
    document.querySelectorAll('.btn').forEach((b) => b.addEventListener('pointerenter', () => PKAudio.play('ui_hover', { vol: 0.4 })));
  },
  click() { PKAudio.unlock(); PKAudio.play('ui_click'); },

  /* ---------------- 开屏 ---------------- */
  async splash() {
    const C = window.PK_CONFIG;
    const t0 = performance.now();
    const done = () => {
      const left = Math.max(0, C.splash.minSeconds * 1000 - (performance.now() - t0));
      setTimeout(() => {
        $('splash').classList.remove('active');
        $('menu').classList.add('active');
        PKAudio.bgm('bgm_menu');
        PKAnalytics.pageView('menu');
      }, left);
    };
    // 资源加载与最短展示时长并行
    Promise.all([this.app.loadAssets()]).then(done, done);
  },

  /* ---------------- 屏幕 / 面板切换 ---------------- */
  showMenu() { $('menu').classList.add('active'); $('hud').classList.add('hidden'); $('touch').classList.add('hidden'); $('guide-btn').classList.add('hidden'); this.hidePanels(); },
  showGame() {
    $('menu').classList.remove('active');
    $('hud').classList.remove('hidden');
    if (this.app.isTouch) $('touch').classList.remove('hidden');
  },
  showPanel(id) {
    $('modal-layer').classList.remove('hidden');
    document.querySelectorAll('.panel').forEach((p) => p.classList.add('hidden'));
    $(id).classList.remove('hidden');
  },
  hidePanels() { $('modal-layer').classList.add('hidden'); document.querySelectorAll('.panel').forEach((p) => p.classList.add('hidden')); },
  toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this._toastT);
    this._toastT = setTimeout(() => t.classList.remove('show'), 2200);
  },
  eventToast(msg) {
    const t = $('event-toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(this._evtT);
    this._evtT = setTimeout(() => t.classList.remove('show'), 1300);
  },

  /* ---------------- 主菜单数据 ---------------- */
  updateMenu() {
    const d = PKStorage.data, C = window.PK_CONFIG, L = window.PK_LEVELS;
    $('menu-level').textContent = PKStorage.level;
    $('menu-coins').textContent = d.coins;
    $('menu-xp-fill').style.width = ((d.xp % C.economy.xpPerLevel) / C.economy.xpPerLevel * 100) + '%';
    $('menu-cups').textContent = d.cupsWon + ' × ' + PKi18n.t('champion');
    const si = d.selectedStage;
    const st = L.byId(si || 1);
    const themeIdx = L.THEMES.findIndex((t) => t.id === st.theme);
    $('opt-stage').textContent = si === 0 ? PKi18n.t('random') : (si + ' · ' + PKi18n.themeName(themeIdx));
    $('opt-skill').textContent = PKi18n.t('skills') && (window.PK_LOCALES[PKi18n.lang].skills[d.botSkill] || d.botSkill.toUpperCase());
    $('opt-sound').textContent = d.settings.sound ? PKi18n.t('soundOn') : PKi18n.t('soundOff');
  },

  buildStages() {
    const L = window.PK_LEVELS;
    const unlocked = PKStorage.unlockedStages();
    const grid = $('stage-grid');
    grid.innerHTML = '';
    for (let i = 0; i < L.TOTAL; i++) {
      const st = L.byId(i + 1);
      const tIdx = L.THEMES.findIndex((t) => t.id === st.theme);
      const card = document.createElement('div');
      const locked = i >= unlocked;
      card.className = 'stage-card' + (locked ? ' locked' : '') + (PKStorage.data.selectedStage === i ? ' selected' : '');
      const thumb = PKArt.src('ground_' + L.THEMES[tIdx].ground);
      card.innerHTML =
        '<div class="sc-thumb" style="background-image:url(' + thumb + ')"></div>' +
        '<div class="sc-inner"><div class="sc-num">' + String(i + 1).padStart(2, '0') + '</div>' +
        '<div class="sc-name">' + PKi18n.themeName(tIdx) + ' ' + st.variant + '</div>' +
        '<div class="sc-power">' + (locked ? PKi18n.t('unlockAt', { n: st.xpToUnlock }) : PKi18n.powerName(tIdx)) + '</div></div>';
      if (!locked) {
        card.addEventListener('click', () => {
          this.click();
          PKStorage.data.selectedStage = i;
          PKStorage.save();
          this.buildStages(); this.updateMenu();
        });
      }
      grid.appendChild(card);
    }
  },

  buildPilots() {
    const grid = $('pilot-grid');
    grid.innerHTML = '';
    for (let i = 0; i < 6; i++) {
      const c = document.createElement('div');
      c.className = 'pilot-card' + (PKStorage.data.pilot === i ? ' selected' : '');
      c.innerHTML = '<img src="' + PKArt.src('pilot_' + String(i).padStart(2, '0')) + '" alt="">' +
        '<span class="pc-name">' + PKi18n.driverName(i) + '</span>' +
        (PKStorage.data.pilot === i ? '<span class="pc-tag">' + PKi18n.t('selected') + '</span>' : '');
      c.addEventListener('click', () => {
        this.click(); PKStorage.data.pilot = i; PKStorage.save(); this.buildPilots();
      });
      grid.appendChild(c);
    }
  },
  buildPaints() {
    const grid = $('paint-grid');
    grid.innerHTML = '';
    for (let i = 0; i < 4; i++) {
      const c = document.createElement('div');
      c.className = 'paint-card' + (PKStorage.data.paint === i ? ' selected' : '');
      c.innerHTML = '<img src="' + PKArt.src('livery_' + i) + '" alt="">' +
        '<span class="pc-name">' + PKi18n.t('paint') + ' ' + (i + 1) + '</span>' +
        (PKStorage.data.paint === i ? '<span class="pc-tag">' + PKi18n.t('selected') + '</span>' : '');
      c.addEventListener('click', () => {
        this.click(); PKStorage.data.paint = i; PKStorage.save(); this.buildPaints();
      });
      grid.appendChild(c);
    }
  },

  /* ---------------- HUD ---------------- */
  onHud(h) {
    this.lastHud = h;
    const C = window.PK_CONFIG;
    $('hud-time').textContent = PKfmtTime(h.timeLeft);
    $('hud-time').classList.toggle('warn', h.timeLeft <= C.cup.lowTimeWarnAt);
    $('hud-round-short').textContent = PKi18n.arr('roundShort')[h.roundIndex];
    $('hud-round-label').textContent = h.roundLabel;
    $('hud-stage').textContent = h.stageName + ' · ' + h.powerName;
    $('hud-kills').textContent = h.kills;
    $('hud-rank').innerHTML = h.rank + '<span>/' + h.entrants + '</span>';
    $('hud-hp-text').textContent = Math.max(0, Math.round(h.health));
    $('hud-hp-fill').style.width = PKclamp(h.health / C.kart.maxHealth * 100, 0, 100) + '%';
    $('hud-shield-fill').style.width = PKclamp(h.shield / C.weapons.shield.time * 100, 0, 100) + '%';
    $('hud-speed').textContent = h.speed;
    $('hud-cut').textContent = '— ' + PKi18n.t('cut') + ' · ' + h.cut + ' —';

    const wl = $('hud-board-list');
    wl.innerHTML = h.standings.map((s, i) =>
      '<div class="lb-row' + (s.isPlayer ? ' me' : '') + '"><span class="lb-i">' + (i + 1) + '</span>' +
      '<span class="lb-n">' + s.name + '</span><span class="lb-k">' + s.kills + '</span></div>').join('');

    const frame = $('hud-weapon-slot').querySelector('.weapon-frame');
    if (h.weapon && PK_WEAPON_ICON[h.weapon]) {
      frame.classList.remove('empty');
      $('hud-weapon-img').src = PKArt.src(PK_WEAPON_ICON[h.weapon]);
      $('hud-weapon-img').style.display = '';
      $('hud-weapon-name').textContent = window.PK_LOCALES[PKi18n.lang].weapons[h.weapon];
    } else {
      frame.classList.add('empty');
      $('hud-weapon-img').style.display = 'none';
      $('hud-weapon-name').textContent = PKi18n.t('weaponNone');
    }

    // 倒计时 / GO
    const cd = $('countdown');
    if (h.state === 'countdown') {
      cd.classList.remove('hidden');
      cd.textContent = h.countdown > 0 ? h.countdown : 'GO!';
      cd.style.animation = 'none'; void cd.offsetWidth; cd.style.animation = '';
    } else cd.classList.add('hidden');

    this.drawRadar();
  },

  drawRadar() {
    const m = this.app.cup && this.app.cup.match;
    if (!m) return;
    const cv = $('hud-radar');
    const x = cv.getContext('2d');
    const W = cv.width, H = cv.height, half = window.PK_CONFIG.arena.half;
    x.clearRect(0, 0, W, H);
    const g = x.createRadialGradient(W / 2, H / 2, 4, W / 2, H / 2, W / 2);
    g.addColorStop(0, 'rgba(96,72,190,.55)'); g.addColorStop(1, 'rgba(12,5,32,.9)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(255,220,140,.22)'; x.lineWidth = 1;
    for (let i = 1; i <= 3; i++) { x.beginPath(); x.arc(W / 2, H / 2, i * W / 8, 0, Math.PI * 2); x.stroke(); }
    const px = (wx) => W / 2 + wx / half * (W / 2 - 8);
    const pz = (wz) => H / 2 + wz / half * (H / 2 - 8);
    for (const b of m.arena.boxes) {
      if (!b.active) continue;
      x.fillStyle = 'rgba(255,214,90,.75)';
      x.fillRect(px(b.x) - 1.5, pz(b.z) - 1.5, 3, 3);
    }
    for (const o of m.arena.obstacles) {
      x.fillStyle = 'rgba(160,120,220,.35)';
      x.beginPath(); x.arc(px(o.x), pz(o.z), 2.2, 0, Math.PI * 2); x.fill();
    }
    for (const d of m.drivers) {
      if (!d.alive) continue;
      x.beginPath();
      x.fillStyle = d.isPlayer ? '#ffe06a' : 'rgba(120,225,255,.85)';
      x.shadowColor = d.isPlayer ? '#ffb02e' : '#63e9ff'; x.shadowBlur = d.isPlayer ? 10 : 4;
      x.arc(px(d.x), pz(d.z), d.isPlayer ? 4.4 : 2.8, 0, Math.PI * 2); x.fill();
      x.shadowBlur = 0;
    }
    // 玩家朝向指针
    const p = m.player;
    x.save(); x.translate(px(p.x), pz(p.z)); x.rotate(-p.a);
    x.fillStyle = '#fff3cd'; x.beginPath(); x.moveTo(0, -9); x.lineTo(4, 2); x.lineTo(0, 0); x.lineTo(-4, 2); x.closePath(); x.fill();
    x.restore();
  },

  /* ---------------- 结算 ---------------- */
  showResult(res) {
    $('result-title').textContent = res.champion ? PKi18n.t('cupWon')
      : (res.isFinal ? PKi18n.t('cupLost')
        : (res.advanced ? PKi18n.t('advanced') : PKi18n.t('eliminated')));
    $('result-sub').textContent = PKi18n.t('roundComplete') + ' · ' + PKi18n.t('rank') + ' ' + res.playerRank + '/' + res.entrants;
    $('result-kills').innerHTML = PKi18n.t('yourKills', { n: '<b style="color:#ffe08a;font-size:20px">' + res.playerKills + '</b>' });
    $('result-board').innerHTML = res.standings.map((s) =>
      '<div class="rb-row' + (s.isPlayer ? ' me' : '') + '"><span class="rb-rank">' + s.rank + '</span>' +
      '<span class="rb-name">' + s.name + '</span><span class="rb-kills">' + s.kills + ' ' + PKi18n.t('kills') + '</span></div>').join('');
    $('result-xp').textContent = PKi18n.t('xpGained', { n: res.xp });
    $('result-coins').textContent = PKi18n.t('coinsGained', { n: res.coins });
    const badges = [];
    if (res.levelUp) badges.push(PKi18n.t('newLevel') + ' ' + res.level);
    if (res.newStage) badges.push(PKi18n.t('newStage'));
    if (res.champion) badges.push(PKi18n.t('champion'));
    $('result-badges').innerHTML = badges.map((b) => '<span class="badge">' + b + '</span>').join('');
    $('result-next').querySelector('span').textContent = res.continueCup ? PKi18n.t('nextRound') : PKi18n.t('playAgain');
    this.buildStages(); this.updateMenu();
    this.showPanel('panel-result');
  },

  /* ---------------- 新手引导 ---------------- */
  tutorialStart(force) {
    const C = window.PK_CONFIG;
    if (!force && (!C.tutorial.enabled || PKStorage.data.tutorialSeen)) return;
    this.tutorial = { active: true, step: 0, hold: 0, fired: false };
    $('tutorial').classList.remove('hidden');
    $('guide-btn').classList.add('hidden');
    this.tutorialRender();
    PKAnalytics.tutorial('start');
  },
  tutorialRender() {
    const s = this.tutorial.step;
    const keys = [
      ['W', 'A', 'D'], ['SHIFT', 'A / D'], ['SPACE'],
    ][s] || [];
    $('tut-progress').textContent = (s + 1) + '/3';
    $('tut-text').textContent = [PKi18n.t('tutStepDrive'), PKi18n.t('tutStepDrift'), PKi18n.t('tutStepFire')][s] || PKi18n.t('tutDone');
    $('tut-keys').innerHTML = keys.map((k) => '<span class="keycap">' + k + '</span>').join('');
  },
  tutorialDetect(input, dt) {
    const t = this.tutorial;
    if (!t.active) return;
    const s = t.step;
    const ok = s === 0 ? !!input.throttle
      : s === 1 ? (!!input.drift && (input.left || input.right))
        : !!input.fire;
    t.hold = ok ? t.hold + dt : Math.max(0, t.hold - dt * 1.5);
    const need = s === 0 ? 0.45 : s === 1 ? 0.6 : 0.02;
    if (t.hold >= need) {
      t.hold = 0; t.fired = false; t.step++;
      PKAnalytics.tutorial('step_' + t.step);
      if (t.step >= 3) {
        $('tut-text').textContent = PKi18n.t('tutDone');
        $('tut-keys').innerHTML = '';
        t.active = false;
        PKStorage.data.tutorialSeen = true; PKStorage.save();
        PKAudio.play('levelup');
        setTimeout(() => {
          $('tutorial').classList.add('hidden');
          $('guide-btn').classList.remove('hidden');
        }, 1250);
      } else this.tutorialRender();
    }
  },
  tutorialTouch(k) { this.tutorialDetect({ [k]: true }, 0.12); },
  tutorialSkip() {
    this.tutorial.active = false;
    PKStorage.data.tutorialSeen = true;
    PKStorage.data.guideSkipped = true;
    PKStorage.save();
    $('tutorial').classList.add('hidden');
    $('guide-btn').classList.remove('hidden');   // 跳过后引导入口固定到右上角
    PKAnalytics.tutorial('skip');
  },

  /* ---------------- 社媒分享 ---------------- */
  buildShare() {
    const grid = $('share-grid');
    grid.innerHTML = '';
    PK_SHARE_PLATFORMS.forEach((p) => {
      const b = document.createElement('div');
      b.className = 'share-tile';
      b.innerHTML = '<span class="st-badge" style="background:linear-gradient(160deg,' + p.c1 + ',' + p.c2 + ')">' + p.badge + '</span><span class="st-name">' + p.name + '</span>';
      b.addEventListener('click', () => this.shareTo(p));
      grid.appendChild(b);
    });
    this.updateSplitText();
    this.makeCard(false);
  },
  openShare() {
    this.updateSplitText();
    this.makeCard(false);
    this.showPanel('panel-share');
    $('share-grid').classList.add('open');
    $('share-more').textContent = PKi18n.t('shareCollapse');
    PKAnalytics.pageView('share');
  },
  nick() {
    const v = ($('share-nick').value || '').trim().replace(/[^\w\u4e00-\u9fa5\-_.]/g, '');
    return v || 'racer';
  },
  splitText() { return '@' + this.nick() + ' ' + PKi18n.t('shareText'); },
  updateSplitText() { $('share-split').textContent = this.splitText(); },

  /** 生成 1200×630 分享卡片：游戏画面 + 昵称 + logo + 网址 */
  makeCard(download) {
    const cv = $('share-canvas'), x = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    x.clearRect(0, 0, W, H);
    // 使用无文字原画作底图，避免与卡片标题叠字
    const poster = PKArt.get('menu_bg') || PKArt.get('root:post.jpg');
    if (poster) {
      const sc = Math.max(W / poster.width, H / poster.height);
      const w = poster.width * sc, h = poster.height * sc;
      x.drawImage(poster, (W - w) / 2, (H - h) / 2, w, h);
    } else {
      const g = x.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#3b1c78'); g.addColorStop(.5, '#8d2f8e'); g.addColorStop(1, '#e08a3c');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
    }
    // 实时游戏画面（有内容时叠一层，形成「我的战绩」感）
    const rc = this.app.renderer && this.app.renderer.domElement;
    if (rc && rc.width > 2) {
      try {
        x.save(); x.globalAlpha = 0.42;
        const sc = Math.max(W / rc.width, H / rc.height);
        x.drawImage(rc, (W - rc.width * sc) / 2, (H - rc.height * sc) / 2, rc.width * sc, rc.height * sc);
        x.restore();
      } catch (e) { /* 画布被占用时忽略 */ }
    }
    const shade = x.createLinearGradient(0, 0, 0, H);
    shade.addColorStop(0, 'rgba(14,5,34,.42)'); shade.addColorStop(.52, 'rgba(14,5,34,.12)'); shade.addColorStop(1, 'rgba(10,3,26,.94)');
    x.fillStyle = shade; x.fillRect(0, 0, W, H);
    // 金色边框
    x.strokeStyle = 'rgba(255,222,140,.85)'; x.lineWidth = 6; x.strokeRect(18, 18, W - 36, H - 36);
    x.strokeStyle = 'rgba(255,255,255,.25)'; x.lineWidth = 2; x.strokeRect(30, 30, W - 60, H - 60);
    // logo 宝石
    const gem = PKArt.get('icon_11');
    if (gem) { x.drawImage(gem, 66, 56, 92, 92); }
    x.textBaseline = 'middle';
    x.font = '900 62px Trebuchet MS, Arial';
    x.fillStyle = '#fff4d2';
    x.shadowColor = 'rgba(0,0,0,.75)'; x.shadowBlur = 18; x.shadowOffsetY = 6;
    x.fillText('PRISM KARTS', 176, 100);
    x.font = '800 26px Trebuchet MS, Arial'; x.fillStyle = '#9fe9ff';
    x.fillText('KNOCKOUT CUP', 180, 146);
    x.shadowBlur = 0; x.shadowOffsetY = 0;
    // 分裂文案
    const txt = this.splitText();
    x.font = '800 38px Trebuchet MS, Arial';
    x.fillStyle = '#ffe9a8';
    const maxW = W - 150;
    let line = '', lines = [];
    for (const ch of txt) {
      if (x.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; } else line += ch;
    }
    if (line) lines.push(line);
    lines.slice(0, 2).forEach((l, i) => x.fillText(l, 72, H - 148 + i * 48));
    // 网址
    x.font = '900 30px Trebuchet MS, Arial'; x.fillStyle = '#ffffff';
    x.fillText('pipygames.com', 72, H - 56);
    x.font = '700 20px Trebuchet MS, Arial'; x.fillStyle = 'rgba(255,240,205,.75)';
    x.textAlign = 'right'; x.fillText('PLAY FREE · 54 ARENAS · 16 DRIVERS', W - 72, H - 56);
    x.textAlign = 'left';
    if (download) {
      try {
        cv.toBlob((blob) => {
          if (!blob) return;
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'prism-karts-share-card.png';
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 3000);
          this.toast(PKi18n.t('shareCardTip'));
        }, 'image/png');
      } catch (e) { this.toast(PKi18n.t('shareCardTip')); }
    }
    return cv.toDataURL('image/png');
  },

  copyLink() {
    const url = window.PK_CONFIG.shareUrl;
    const done = () => this.toast(PKi18n.t('shareCopied'));
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(this.splitText() + ' ' + url).then(done, () => this.fallbackCopy(url, done));
    } else this.fallbackCopy(url, done);
  },
  fallbackCopy(text, done) {
    const t = document.createElement('textarea');
    t.value = text; t.style.position = 'fixed'; t.style.opacity = '0';
    document.body.appendChild(t); t.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(t); done();
  },

  async shareTo(p) {
    const C = window.PK_CONFIG;
    const text = this.splitText();
    const url = C.shareUrl;
    const enc = encodeURIComponent(text), uenc = encodeURIComponent(url);
    PKAnalytics.share(p.id);
    const plat = window.PKPlatform;
    if (plat && plat.share && plat.share.open) plat.share.open({ channel: p.id, text, url });

    // 卡片类平台 / Discord：生成卡片（点击时下载）+ 复制链接
    if (p.card || p.id === 'discord') {
      this.makeCard(true);
      this.copyLink();
      if (p.id === 'discord') window.open('https://discord.com/app', '_blank', 'noopener');
      return;
    }
    // 移动端优先系统原生分享面板
    if (navigator.share && this.app.isTouch) {
      try {
        await navigator.share({ title: C.gameName, text: text, url: url });
        this.toast(PKi18n.t('shareNativeTip'));
        return;
      } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    // 桌面端打开官方分享 URL
    const link = p.url(enc, uenc);
    window.open(link, '_blank', 'noopener,noreferrer');
    this.copyLink();
  },
};
