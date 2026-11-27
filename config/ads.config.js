/* ============================================================
 * 广告 / 埋点 / 存档 / 分享 的平台 SDK 配置
 * 线上 SDK 优先，加载失败自动回落本地 lib/pipysdk.min.js
 * 无广告账号时 enabled:false → 界面不出现任何广告入口，流程自动降级
 * ============================================================ */
window.PK_ADS = {
  enabled: false,                 // 预留广告位；未接账号时保持 false
  sdk: {
    src: 'https://pipygames.com/sdk/pipysdk.min.js',
    localSrc: 'lib/pipysdk.min.js',
    gameId: 'prism-karts-cup',
  },
  analytics: { enabled: true, debug: false },
  save: { cloud: true },
  share: { track: true },
  slots: {
    /* 每轮结算前插屏（每 2 轮一次，不打断节奏） */
    interstitialOnRoundEnd: { enabled: true, everyNRounds: 2 },
    /* 淘汰后复活 —— 激励视频预留位，当前不启用 */
    rewardedRespawn: { enabled: false },
  },
};
