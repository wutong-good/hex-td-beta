// 多平台统一适配层：支持 CrazyGames / GameDistribution / itch.io / 抖音小游戏 tt / Web 浏览器
const isTT = typeof window !== 'undefined' && typeof window.tt !== 'undefined';
const isCrazy = typeof window !== 'undefined' && window.CrazyGames && window.CrazyGames.SDK;
const isGD = typeof window !== 'undefined' && typeof window.gdsdk !== 'undefined';

export const ttAdapter = {
  isDouyin: isTT,

  getStorage(key, fallback = null) {
    try {
      const raw = isTT ? window.tt.getStorageSync(key) : localStorage.getItem(key);
      if (!raw) return fallback;
      return typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch { return fallback; }
  },

  setStorage(key, value) {
    try {
      const str = JSON.stringify(value);
      if (isTT) window.tt.setStorageSync(key, str);
      else localStorage.setItem(key, str);
    } catch { /* ignore */ }
  },

  vibrate(type = 'light') {
    if (isTT && window.tt.vibrateShort) window.tt.vibrateShort({ type });
  },

  // 自动对接海外 CrazyGames / GameDistribution 或抖音激励视频广告
  showRewardedAd(onReward, onCancel) {
    if (isCrazy && window.CrazyGames.SDK.ad) {
      try {
        window.CrazyGames.SDK.ad.requestAd('rewarded', {
          adFinished: () => onReward?.(),
          adError: () => onReward?.(),
        });
        return;
      } catch { /* fallback */ }
    }
    if (isGD && window.gdsdk.showAd) {
      try {
        window.gdsdk.showAd('rewarded').then(() => onReward?.()).catch(() => onReward?.());
        return;
      } catch { /* fallback */ }
    }
    if (isTT && window.tt.createRewardedVideoAd) {
      try {
        const ad = window.tt.createRewardedVideoAd({ adUnitId: 'YOUR_DOUYIN_AD_UNIT_ID' });
        ad.onClose((res) => { if (res && res.isEnded) onReward?.(); else onCancel?.(); });
        ad.show().catch(() => ad.load().then(() => ad.show()).catch(() => onReward?.()));
        return;
      } catch { /* fallback */ }
    }
    // 浏览器 / itch.io 免费试玩模式直接发放奖励
    onReward?.();
  },

  shareResult(title) {
    if (isTT && window.tt.shareAppMessage) {
      window.tt.shareAppMessage({ title });
      return true;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(title).catch(() => {});
    }
    return false;
  },
};
