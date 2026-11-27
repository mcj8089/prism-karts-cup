/* 埋点：统一包装 pipysdk，独立模块便于替换 */
export const PKAnalytics = {
  get enabled() { const c = window.PK_ADS || {}; return !!(c.analytics && c.analytics.enabled); },
  event(name, params) {
    if (!this.enabled) return;
    const sdk = window.PipyGames || window.PipySDK;
    try {
      if (sdk && sdk.track) sdk.track(name, params || {});
      else if (sdk && sdk.analytics && sdk.analytics.event) sdk.analytics.event(name, params || {});
    } catch (e) { /* 埋点失败不影响游戏 */ }
    if (window.PK_ADS && window.PK_ADS.analytics && window.PK_ADS.analytics.debug) console.log('[track]', name, params || '');
  },
  pageView(page) { this.event('page_view', { page }); },
  gameStart(stage) { this.event('game_start', { stage }); },
  roundEnd(round, kills, rank) { this.event('round_end', { round, kills, rank }); },
  gameEnd(win, kills) { this.event('game_end', { win, kills }); },
  kill(weapon) { this.event('kill', { weapon }); },
  death(weapon) { this.event('death', { weapon }); },
  weaponPickup(type) { this.event('weapon_pickup', { type }); },
  share(channel) { this.event('share', { channel }); },
  adShown(slot) { this.event('ad_shown', { slot }); },
  tutorial(step) { this.event('tutorial', { step }); },
};
