# 《海克斯防线》抖音小游戏上线指南

## 1. 已就绪的抖音适配能力（`js/tt-adapter.js`）
- **竖屏 9:16 全屏自适应**：支持刘海屏与手机单手操作（`game.json` 已设为 `portrait`）。
- **双环境存档**：真机自动走 `tt.getStorageSync / tt.setStorageSync`，浏览器走 `localStorage`。
- **触感震动**：建塔、升星、基地受击自动调用 `tt.vibrateShort`。
- **激励视频变现点（已埋好 2 个高转化点位）**：
  1. 海克斯三选一界面：`🎬 激励视频：全刷 3 张海克斯`。
  2. 防线失守结算界面：`🎬 激励复活 (+10血清屏)`。
- **抖音战绩分享**：通关弹窗内置 `tt.shareAppMessage`。

## 2. 上线前 3 步替换
1. 打开 `project.config.json`，把 `YOUR_DOUYIN_APPID` 换成你的抖音开放平台小游戏 AppID。
2. 打开 `js/tt-adapter.js`，把 `YOUR_DOUYIN_AD_UNIT_ID` 换成你在巨量引擎/抖音小游戏后台创建的激励视频广告位 ID。
3. 若打包为原生 Canvas 入口（抖音小游戏原生 Runtime 无 DOM），可使用 **Cocos / Laya / 小游戏 WebView 壳或 `weapp-adapter` + Canvas UI 渲染** 封装后提交抖音开发者工具审核。当前版本为标准 H5/Web 竖屏工程，可直接在浏览器、抖音 H5 挂载或混合容器中运行试玩。
