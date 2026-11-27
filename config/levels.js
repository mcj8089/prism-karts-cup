/* ============================================================
 * 赛场主题 + 54 个关卡配置（9 主题 × 6 变体）
 * 关卡只改变「场景布置 / 特殊规则 / 对手强度」，核心玩法三轮淘汰赛制不变
 * ============================================================ */
(function () {
  const PK_THEMES = [
    { id: 'meadow',  en: 'Verdant Vale',   zh: '翡翠谷',   ground: 0, sky: 0, tint: 0xffffff, skyTint: 0xffffff, fog: 0x9dd6a0, accent: '#8ee06a', power: 'gust',    powerEn: 'Tailwind',      powerZh: '顺风加速', props: [0, 2, 4, 5], propsZh: '' },
    { id: 'pirate',  en: 'Tidewreck Cove', zh: '沉船湾',   ground: 2, sky: 2, tint: 0xffe4c4, skyTint: 0xffe0cf, fog: 0xe0a77a, accent: '#ffc46b', power: 'bombs',   powerEn: 'Powder Kegs',   powerZh: '火药桶',   props: [3, 5, 6, 7] },
    { id: 'magma',   en: 'Emberforge',     zh: '熔火熔炉', ground: 1, sky: 1, tint: 0xffd8bf, skyTint: 0xffcfa8, fog: 0xb5502a, accent: '#ff8a3d', power: 'geyser',  powerEn: 'Lava Geysers',  powerZh: '岩浆喷涌', props: [1, 2, 7, 5] },
    { id: 'candy',   en: 'Sugarspire',     zh: '糖霜尖塔', ground: 0, sky: 0, tint: 0xffb6dd, skyTint: 0xffc8e8, fog: 0xf7a8d0, accent: '#ff7ec8', power: 'sugar',   powerEn: 'Sugar Rush',    powerZh: '甜蜜冲刺', props: [2, 4, 0, 5] },
    { id: 'neon',    en: 'Neon Circuit',   zh: '霓虹回路', ground: 3, sky: 3, tint: 0xb9d4ff, skyTint: 0xbfa8ff, fog: 0x3a2a6e, accent: '#63e9ff', power: 'magnet',  powerEn: 'Homing Grid',   powerZh: '追踪磁场', props: [2, 5, 7, 1] },
    { id: 'frost',   en: 'Glacier Crown',  zh: '冰冠峰',   ground: 2, sky: 3, tint: 0xbfe8ff, skyTint: 0xc9e6ff, fog: 0x9ec9e8, accent: '#9be8ff', power: 'slick',   powerEn: 'Ice Slick',     powerZh: '湿滑冰面', props: [2, 7, 5, 1] },
    { id: 'jungle',  en: 'Jade Ruins',     zh: '翡翠遗迹', ground: 0, sky: 0, tint: 0x9fd98a, skyTint: 0xcfe8b0, fog: 0x5e8f5a, accent: '#b6e86a', power: 'vines',   powerEn: 'Vine Snare',    powerZh: '藤蔓陷阱', props: [0, 5, 7, 2] },
    { id: 'sky',     en: 'Cloudhaven',     zh: '云上港',   ground: 3, sky: 3, tint: 0xffe9c4, skyTint: 0xfff0d4, fog: 0xc9b8e8, accent: '#ffe08a', power: 'lowgrav', powerEn: 'Sky Draft',     powerZh: '浮空气流', props: [4, 2, 5, 0] },
    { id: 'lunar',   en: 'Moonstation',    zh: '月面站',   ground: 1, sky: 3, tint: 0xb9c4e0, skyTint: 0xa9b6dd, fog: 0x39456e, accent: '#b9c8ff', power: 'bounce',  powerEn: 'Moon Bounce',   powerZh: '月面弹跳', props: [2, 7, 1, 5] },
  ];

  // 主题对应的特殊规则数值（集中配置，改这里即可调手感）
  const PK_POWERS = {
    gust:    { extraBoostPads: 3, speedMul: 1.03 },
    bombs:   { bombWeightBonus: 16, extraBoxes: 2 },
    geyser:  { hazards: 4, hazardDamage: 12, hazardInterval: 3.2 },
    sugar:   { speedMul: 1.10, extraBoostPads: 2 },
    magnet:  { rocketTurnMul: 1.45 },
    slick:   { dragMul: 0.55, driftSlipMul: 1.4 },
    vines:   { extraObstacles: 5 },
    lowgrav: { speedMul: 1.12, kartBounceMul: 1.35 },
    bounce:  { wallBounceMul: 1.35, extraObstacles: 2 },
  };

  // 确定性伪随机，保证同一关卡每次布置一致
  function PK_seedRand(seed) {
    let s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  const PK_LIST = [];
  for (let t = 0; t < PK_THEMES.length; t++) {
    for (let v = 0; v < 6; v++) {
      const id = t * 6 + v + 1;
      const r = PK_seedRand(id * 7919 + 13);
      PK_LIST.push({
        id,
        theme: PK_THEMES[t].id,
        themeIndex: t,
        variant: v + 1,
        seed: id * 7919 + 13,
        obstacles: 9 + Math.floor(r() * 7),
        boxes: 10 + Math.floor(r() * 5),
        pads: 4 + Math.floor(r() * 3),
        props: 14 + Math.floor(r() * 8),
        botBias: Math.min(3, Math.floor(id / 18)),   // 越靠后对手越强
        xpToUnlock: (id - 1) * 45,
        timeLimit: 120,
      });
    }
  }

  window.PK_LEVELS = {
    TOTAL: PK_LIST.length,          // 54 关
    LIST: PK_LIST,
    THEMES: PK_THEMES,
    POWERS: PK_POWERS,
    rand: PK_seedRand,
    theme(id) { return PK_THEMES.find((x) => x.id === id) || PK_THEMES[0]; },
    byId(id) { return PK_LIST[Math.max(0, Math.min(PK_LIST.length - 1, id - 1))]; },

    /** 取出一轮杯赛使用的 3 个赛场（每轮一个，主题不重复） */
    pickCupStages(startIndex, randomMode) {
      const out = [];
      for (let i = 0; i < 3; i++) {
        let idx;
        if (randomMode) idx = Math.floor(Math.random() * PK_LIST.length);
        else idx = (startIndex + i * 7 + 3) % PK_LIST.length;
        let st = PK_LIST[idx];
        // 避免三轮同主题
        let guard = 0;
        while (out.some((o) => o.theme === st.theme) && guard++ < 20) {
          idx = (idx + 5) % PK_LIST.length; st = PK_LIST[idx];
        }
        out.push(st);
      }
      return out;
    },
  };
})();
