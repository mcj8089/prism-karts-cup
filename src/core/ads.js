/* 广告 SDK：线上 pipysdk 优先，失败回落本地源码；无账号时整体静默降级 */
import { PKAnalytics } from './analytics.js';

function PKloadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.onload = resolve; s.onerror = reject;
    document.head.appendChild(s);
  });
}
function PKsdkApi() { return window.PipyGames || window.PipySDK || null; }

export const PKAds = {
  ready: false,
  roundCount: 0,
  get enabled() { return !!(window.PK_ADS && window.PK_ADS.enabled); },

  async init() {
    if (!this.enabled) return;
    const s = window.PK_ADS.sdk || {};
    try { await PKloadScript(s.src || 'https://pipygames.com/sdk/pipysdk.min.js'); }
    catch (e) { try { if (s.localSrc) await PKloadScript(s.localSrc); } catch (e2) { /* ignore */ } }
    const sdk = PKsdkApi();
    if (!sdk) return;
    try {
      if (sdk.ready) await Promise.resolve(typeof sdk.ready === 'function' ? sdk.ready() : sdk.ready);
      if (sdk.init) sdk.init({ gameId: s.gameId || window.PK_CONFIG.gameId });
      this.ready = true;
    } catch (e) { /* SDK 内部错误不阻塞游戏 */ }
  },

  /** 每 N 轮结算插屏；无论 SDK 是否可用都保证回调触发 */
  maybeInterstitial(cb) {
    const slot = ((window.PK_ADS || {}).slots || {}).interstitialOnRoundEnd;
    if (!this.enabled || !slot || !slot.enabled) { cb && cb(); return; }
    this.roundCount++;
    if (this.roundCount % (slot.everyNRounds || 2) !== 0) { cb && cb(); return; }
    PKAnalytics.adShown('interstitial');
    let done = false;
    const fire = () => { if (!done) { done = true; cb && cb(); } };
    const t = setTimeout(fire, 25000);
    try {
      const sdk = PKsdkApi();
      if (!sdk || !sdk.showInterstitial) { clearTimeout(t); fire(); return; }
      const r = sdk.showInterstitial({ onFinished: () => { clearTimeout(t); fire(); }, onClose: () => { clearTimeout(t); fire(); }, onError: () => { clearTimeout(t); fire(); } });
      if (r && r.then) r.then(() => { clearTimeout(t); fire(); }, () => { clearTimeout(t); fire(); });
    } catch (e) { clearTimeout(t); fire(); }
  },
};
