/* 本地存档：等级/经验/金币/解锁赛场/车手涂装/难度/音效/引导状态
 * localStorage 为主，SDK 云存档为兜底 */
export const PKStorage = {
  data: null,
  defaults() {
    return {
      xp: 0,
      coins: window.PK_CONFIG.economy.startCoins,
      cupsWon: 0,
      pilot: 0,
      paint: 0,
      botSkill: 'easy',
      selectedStage: 0,          // 0 = 随机
      settings: { sound: true },
      tutorialSeen: false,
      guideSkipped: false,
      bestKills: 0,
    };
  },
  load() {
    let raw = null;
    try { raw = localStorage.getItem(window.PK_CONFIG.save.key); } catch (e) { /* 隐私模式 */ }
    if (!raw && window.PipySDK && window.PipySDK.data && window.PipySDK.data.get) {
      try { raw = window.PipySDK.data.get(window.PK_CONFIG.save.key); } catch (e) { /* ignore */ }
    }
    let parsed = {};
    try { parsed = typeof raw === 'string' ? JSON.parse(raw) : (raw || {}); } catch (e) { parsed = {}; }
    this.data = Object.assign(this.defaults(), parsed);
    this.data.settings = Object.assign({ sound: true }, this.data.settings || {});
    return this.data;
  },
  save() {
    const raw = JSON.stringify(this.data);
    try { localStorage.setItem(window.PK_CONFIG.save.key, raw); } catch (e) { /* ignore */ }
    const sdk = window.PipyGames || window.PipySDK;
    if (sdk && sdk.data && sdk.data.set) { try { sdk.data.set(window.PK_CONFIG.save.key, raw); } catch (e) { /* ignore */ } }
  },
  get level() { return 1 + Math.floor(this.data.xp / window.PK_CONFIG.economy.xpPerLevel); },
  unlockedStages() {
    // 至少解锁 6 关，之后按 XP 线性解锁
    const n = 6 + Math.floor(this.data.xp / window.PK_CONFIG.economy.stageUnlockEvery) * 3;
    return Math.min(window.PK_LEVELS.TOTAL, Math.max(6, n));
  },
  addReward(xp, coins) {
    const before = this.level;
    this.data.xp += xp;
    this.data.coins += coins;
    this.save();
    return { levelUp: this.level > before, level: this.level };
  },
  reset() { this.data = this.defaults(); this.save(); },
};
