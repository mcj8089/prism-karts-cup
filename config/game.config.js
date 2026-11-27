/* ============================================================
 * PRISM KARTS: KNOCKOUT CUP — 全局配置
 * 所有可调数值集中在此；游戏逻辑只读配置，不写死参数
 * ============================================================ */
window.PK_CONFIG = {
  /* 基础信息 */
  gameId: 'prism-karts-cup',
  gameName: 'Prism Karts: Knockout Cup',
  language: 'en',                 // 'en' | 'zh'；游戏内不提供切换按钮
  shareUrl: 'https://pipygames.com/game/prism-karts-cup',
  version: '1.0.0',

  /* 画布：固定横屏 16:9，禁止 9:16 竖屏 */
  designWidth: 1280,
  designHeight: 720,
  minAspect: 1.30,                // 低于该比例显示「请横屏」提示
  pixelRatioCap: 1.75,

  /* 存档 */
  save: { key: 'pk_cup_save_v1' },

  /* 赛场（世界单位） */
  arena: {
    half: 62,                     // 半边长
    wallBounce: 0.62,
    groundRepeat: 9,
    skyRadius: 420,
    fogNear: 90,
    fogFar: 330,
  },

  /* 卡丁车驾驶手感 —— 对齐原作：加速/转向/漂移蓄力/小喷 */
  kart: {
    accel: 26,                    // 油门加速度 单位/s²
    reverseAccel: 15,
    brake: 34,
    maxSpeed: 30,
    maxReverse: 11,
    drag: 0.85,                   // 速度阻尼系数
    offThrottleDrag: 2.4,
    turnRate: 2.25,               // rad/s（满速）
    turnLowSpeedFactor: 0.34,
    driftTurnBoost: 1.48,
    driftLatSlip: 11.5,           // 漂移侧向速度
    driftChargeRate: 1.0,
    driftChargeTiers: [0.55, 1.25, 2.15],
    miniTurboTime: [0.55, 0.95, 1.45],
    boostMultiplier: 1.52,
    megaBoostTime: 2.3,
    padBoostTime: 1.15,
    bodyRadius: 1.85,
    kartBounce: 0.55,
    respawnTime: 2.4,
    invulnTime: 1.6,
    maxHealth: 100,
  },

  /* 武器与道具 */
  weapons: {
    boxRespawn: 7.5,              // 武器箱重生秒数
    boxCount: 12,
    pickupRadius: 2.6,
    rocket: { speed: 44, life: 3.4, damage: 52, turn: 2.6, radius: 2.0, cooldown: 0.75 },
    bomb:   { speed: 17, life: 6.5, damage: 68, radius: 6.4, armTime: 0.55, bounce: 0.72 },
    shield: { time: 8.0, damage: 0 },
    turbo:  { time: 2.3 },
    blastKnockback: 15,
    weights: { rocket: 42, bomb: 26, shield: 18, turbo: 14 },
  },

  /* 三轮淘汰赛制：16 → 8 → 4 → 冠军（按击杀数） */
  cup: {
    roundSeconds: 120,
    rounds: [
      { entrants: 16, advance: 8, label: 'ROUND_1' },
      { entrants: 8,  advance: 4, label: 'SEMI_FINAL' },
      { entrants: 4,  advance: 1, label: 'FINAL' },
    ],
    lowTimeWarnAt: 10,
    countdownSeconds: 3,
  },

  /* AI 难度 */
  botSkill: {
    easy:   { speed: 0.82, aim: 0.48, reaction: 0.55, fire: 0.35, drift: 0.25 },
    normal: { speed: 0.93, aim: 0.68, reaction: 0.38, fire: 0.58, drift: 0.48 },
    hard:   { speed: 1.00, aim: 0.84, reaction: 0.24, fire: 0.78, drift: 0.72 },
    insane: { speed: 1.08, aim: 0.95, reaction: 0.14, fire: 0.94, drift: 0.88 },
  },

  /* 经济与解锁 */
  economy: {
    startCoins: 100,
    xpPerKill: 12,
    xpPerRound: 40,
    xpChampion: 250,
    coinsPerKill: 4,
    coinsChampion: 120,
    xpPerLevel: 100,
    stageUnlockEvery: 220,        // 每累计多少 XP 解锁 1 关（另由 progress 控制）
  },

  /* 镜头 */
  camera: {
    distance: 11.5,
    height: 5.4,
    lookAhead: 7.0,
    fov: 62,
    smooth: 6.2,
    fovBoost: 70,
  },

  /* 开屏 */
  splash: { minSeconds: 2.6 },

  /* 引导 */
  tutorial: { enabled: true, autoShowOnFirstRound: true },

  /* 分享 */
  share: { platforms: ['facebook', 'twitter', 'reddit', 'discord', 'whatsapp', 'telegram', 'linkedin', 'youtube', 'tiktok', 'instagram'] },
};
