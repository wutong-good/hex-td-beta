// 抖音小游戏 (tt) 与 Web 浏览器双环境无缝适配层
const isTT = typeof window !== 'undefined' && typeof window.tt !== 'undefined';

export const ttAdapter = {
  isDouyin: isTT,

  getStorage(key, fallback = null) {
    try {
      const raw = isTT ? window.tt.getStorageSync(key) : localStorage.getItem(key);
      if (!raw) return fallback;
      return typeof raw === 'string' ? JSON.parse(raw) : raw;
    } catch {
      return fallback;
    }
  },

  setStorage(key, value) {
    try {
      const str = JSON.stringify(value);
      if (isTT) window.tt.setStorageSync(key, str);
      else localStorage.setItem(key, str);
    } catch { /* ignore */ }
  },

  vibrate(type = 'light') {
    if (isTT && window.tt.vibrateShort) {
      window.tt.vibrateShort({ type });
    }
  },

  // 激励视频接口：真机调用 tt.createRewardedVideoAd，浏览器试玩直接发放奖励方便测试
  showRewardedAd(onReward, onCancel) {
    if (isTT && window.tt.createRewardedVideoAd) {
      try {
        const ad = window.tt.createRewardedVideoAd({ adUnitId: 'YOUR_DOUYIN_AD_UNIT_ID' });
        ad.onClose((res) => {
          if (res && res.isEnded) onReward?.();
          else onCancel?.();
        });
        ad.show().catch(() => ad.load().then(() => ad.show()).catch(() => onReward?.()));
        return;
      } catch { /* fallback */ }
    }
    // 浏览器试玩模式：模拟观看成功
    onReward?.();
  },

  shareResult(title) {
    if (isTT && window.tt.shareAppMessage) {
      window.tt.shareAppMessage({ title });
      return true;
    }
    return false;
  },
};
