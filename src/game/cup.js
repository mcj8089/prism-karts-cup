/* ============================================================
 * 淘汰杯赛流程：16 → 8 → 4 → 冠军
 * 每轮按「击爆数」排名，前 N 名晋级；决赛击爆最多者捧杯。
 * ============================================================ */
import { PKMatch } from './match.js';
import { PKStorage } from '../core/storage.js';
import { PKAnalytics } from '../core/analytics.js';
import { PKAudio } from '../core/audio.js';
import { PKAds } from '../core/ads.js';

export class PKCup {
  constructor(app) {
    this.app = app;
    this.match = null;
    this.active = false;
  }

  start(opt) {
    const o = opt || {};
    const C = window.PK_CONFIG, L = window.PK_LEVELS;
    const startIndex = o.stageIndex || 0;
    this.stages = L.pickCupStages(startIndex, !!o.randomMode);
    this.botSkill = o.botSkill || PKStorage.data.botSkill || 'easy';
    this.roundIndex = 0;
    this.totalKills = 0;
    this.active = true;
    this.lastResult = null;
    PKAnalytics.gameStart(L.byId(startIndex + 1).id);
    const plat = window.PKPlatform;
    if (plat && plat.newRun) plat.newRun();
    PKAudio.bgm('bgm_game');
    PKAudio.engineOn();
    this.startRound();
  }

  startRound() {
    const C = window.PK_CONFIG;
    if (this.match) { this.match.dispose(); this.match = null; }
    const round = C.cup.rounds[this.roundIndex];
    const stage = this.stages[this.roundIndex];
    this.match = new PKMatch({
      scene: this.app.scene,
      camera: this.app.camera,
      stage,
      roundIndex: this.roundIndex,
      entrants: round.entrants,
      botSkill: this.botSkill,
      onHud: (h) => this.app.onHud(h),
      onEvent: (e, p) => this.app.onMatchEvent(e, p),
      onEnd: (r) => this.onRoundEnd(r),
    });
    this.app.onMatchStart(this.match, this.roundIndex, stage);
  }

  onRoundEnd(res) {
    const C = window.PK_CONFIG;
    this.totalKills += res.playerKills;
    const isFinal = this.roundIndex >= C.cup.rounds.length - 1;
    const champion = isFinal && res.playerRank === 1;
    const continueCup = !isFinal && res.advanced;
    const over = isFinal || !res.advanced;

    let xp = res.playerKills * C.economy.xpPerKill + C.economy.xpPerRound;
    let coins = res.playerKills * C.economy.coinsPerKill;
    if (champion) {
      xp += C.economy.xpChampion;
      coins += C.economy.coinsChampion;
      PKStorage.data.cupsWon++;
    }
    const beforeUnlocked = PKStorage.unlockedStages();
    const reward = PKStorage.addReward(xp, coins);
    const afterUnlocked = PKStorage.unlockedStages();
    if (res.playerKills > PKStorage.data.bestKills) { PKStorage.data.bestKills = res.playerKills; PKStorage.save(); }

    const plat = window.PKPlatform;
    if (champion && plat && plat.levelCleared) plat.levelCleared({ round: 3, kills: this.totalKills });
    if (over && !champion && plat && plat.gameOver) plat.gameOver({ round: this.roundIndex + 1, kills: this.totalKills });
    PKAnalytics.gameEnd(champion, this.totalKills);

    const payload = Object.assign({}, res, {
      isFinal, champion, continueCup, over,
      xp, coins, levelUp: reward.levelUp, level: reward.level,
      newStage: afterUnlocked > beforeUnlocked,
      totalKills: this.totalKills,
      roundIndex: this.roundIndex,
    });
    this.lastResult = payload;
    PKAds.maybeInterstitial(() => this.app.onRoundResult(payload));
  }

  nextRound() {
    if (!this.active || !this.lastResult || !this.lastResult.continueCup) return;
    this.roundIndex++;
    this.startRound();
  }

  restart() {
    if (!this.active) return;
    const C = window.PK_CONFIG;
    this.roundIndex = 0;
    this.totalKills = 0;
    PKAudio.engineOff();
    PKAudio.engineOn();
    this.startRound();
  }

  quit() {
    this.active = false;
    if (this.match) { this.match.dispose(); this.match = null; }
    PKAudio.engineOff();
    PKAudio.stopBgm();
  }

  update(dt) { if (this.active && this.match) this.match.update(dt); }
  forceEnd() { if (this.match && !this.match.ended) this.match.finish(); }
}
