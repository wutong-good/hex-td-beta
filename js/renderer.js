// 《海克斯防线》高颜值矢量美术渲染器：立体战场 + 8种定制炮台 + 7类特性怪物外貌 + 8种专属武器特效
import { COLS, ROWS, SYNERGIES, getTowerDef } from './data.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function renderArena(ctx, g) {
  ctx.save();
  // 深空渐变背景
  const bg = ctx.createLinearGradient(0, 0, 0, g.h);
  bg.addColorStop(0, '#070d1c');
  bg.addColorStop(1, '#040710');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, g.w, g.h);

  if (g.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * g.shake * 2, (Math.random() - 0.5) * g.shake * 2);
  }

  // 1. 立体遗迹石板高台与深沟路径
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = g.ox + c * g.cell;
      const y = g.oy + r * g.cell;
      const isPath = g.pathSet.has(`${c},${r}`);
      if (isPath) {
        ctx.fillStyle = '#0c1324';
        ctx.fillRect(x, y, g.cell, g.cell);
        ctx.strokeStyle = 'rgba(76, 216, 255, 0.06)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 1, y + 1, g.cell - 2, g.cell - 2);
      } else {
        const occupied = g.towers.some(t => t.col === c && t.row === r);
        const highlight = g.selectedShopIdx !== null && !occupied;
        const pad = 2.5;
        const w = g.cell - pad * 2;
        const h = g.cell - pad * 2;

        // 立体投影与高台顶面
        ctx.fillStyle = '#040812';
        ctx.fillRect(x + pad, y + pad + 3, w, h);

        const tileGrad = ctx.createLinearGradient(x, y, x, y + h);
        if (highlight) {
          tileGrad.addColorStop(0, 'rgba(75, 232, 149, 0.32)');
          tileGrad.addColorStop(1, 'rgba(26, 92, 68, 0.36)');
        } else {
          tileGrad.addColorStop(0, '#1a2845');
          tileGrad.addColorStop(1, '#101a30');
        }
        ctx.fillStyle = tileGrad;
        ctx.fillRect(x + pad, y + pad, w, h);

        // 顶边微高光
        ctx.strokeStyle = highlight ? 'rgba(75, 232, 149, 0.9)' : 'rgba(130, 185, 255, 0.22)';
        ctx.lineWidth = highlight ? 1.8 : 1;
        ctx.strokeRect(x + pad, y + pad, w, h);

        if (!occupied) {
          // 中心十字铆钉纹理
          ctx.fillStyle = highlight ? 'rgba(75,232,149,0.55)' : 'rgba(130,185,255,0.12)';
          ctx.beginPath();
          ctx.arc(x + g.cell / 2, y + g.cell / 2, highlight ? 3 : 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  // 2. 路径能量流动导向线 + 起点旋转传送门 + 终点水晶核心
  drawPathDecor(ctx, g);

  // 3. 地面持续特效（毒雾池 / 焦灼环 / 暴风雪旋涡）
  for (const z of g.groundZones) {
    const a = clamp(z.life / z.maxLife, 0, 1);
    ctx.save();
    ctx.translate(z.x, z.y);
    if (z.kind === 'blizzard') {
      ctx.rotate(g.time * 2.5);
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, z.r);
      grad.addColorStop(0, `rgba(120, 230, 255, ${0.28 * a})`);
      grad.addColorStop(1, `rgba(76, 216, 255, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, z.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(170, 240, 255, ${0.6 * a})`;
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(ang) * z.r * 0.85, Math.sin(ang) * z.r * 0.85);
        ctx.stroke();
      }
    } else if (z.kind === 'poison') {
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, z.r);
      grad.addColorStop(0, `rgba(75, 232, 149, ${0.38 * a})`);
      grad.addColorStop(1, `rgba(30, 160, 90, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, z.r, 0, Math.PI * 2); ctx.fill();
      // 冒泡毒泡
      ctx.strokeStyle = `rgba(160, 255, 190, ${0.7 * a})`;
      ctx.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        const bx = Math.sin(g.time * 4 + i * 2.1 + z.seed) * z.r * 0.45;
        const by = Math.cos(g.time * 3.2 + i * 1.7 + z.seed) * z.r * 0.45;
        ctx.beginPath(); ctx.arc(bx, by, 2.5 + Math.sin(g.time * 7 + i) * 1.2, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (z.kind === 'lava') {
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, z.r);
      grad.addColorStop(0, `rgba(255, 110, 50, ${0.42 * a})`);
      grad.addColorStop(1, `rgba(255, 60, 20, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(0, 0, z.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // 4. 选中塔射程圈
  const selTw = g.towers.find(t => t.uid === g.selectedTowerUid);
  if (selTw) {
    const p = g.cellCenter(selTw.col, selTw.row);
    const st = g.getTowerStats(selTw);
    ctx.fillStyle = 'rgba(76, 216, 255, 0.08)';
    ctx.strokeStyle = 'rgba(76, 216, 255, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.arc(p.x, p.y, st.rangePx, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.setLineDash([]);
  }

  // 5. 定制矢量防御塔（底座 + 旋转炮管 + 星级光环）
  for (const tw of g.towers) {
    drawTower(ctx, g, tw);
  }

  // 6. 7 类特性矢量怪物 + 3 大机制 Boss
  for (const e of g.enemies) {
    drawMonster(ctx, g, e);
  }

  // 7. 专属武器光束（锯齿闪电链 / 升温双层激光 / 轨道磁环贯穿光束）
  for (const b of g.beams) {
    drawBeam(ctx, b);
  }

  // 8. 专属武器弹道（抛物线火球 / 棱形冰箭 / 酸液毒球 / 自爆三角无人机）
  for (const pr of g.projectiles) {
    drawProjectile(ctx, g, pr);
  }

  // 9. 冲击波、粒子与飘字
  for (const w of g.wavesFx) {
    const a = Math.max(0, 1 - w.r / w.maxR);
    ctx.strokeStyle = w.color;
    ctx.lineWidth = w.width || 2.2;
    ctx.globalAlpha = a;
    ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  for (const p of g.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.font = 'bold 11px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  for (const f of g.floaters) {
    ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
    ctx.fillStyle = 'rgba(4,8,16,0.75)';
    ctx.fillText(f.text, f.x + 1, f.y + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawPathDecor(ctx, g) {
  const path = g.map.path;
  ctx.save();
  ctx.strokeStyle = 'rgba(76, 216, 255, 0.18)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  path.forEach(([c, r], idx) => {
    const p = g.cellCenter(c, r);
    if (idx === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();

  // 流动能量虚线
  ctx.strokeStyle = 'rgba(76, 216, 255, 0.5)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([6, 14]);
  ctx.lineDashOffset = -g.time * 28;
  ctx.stroke();
  ctx.setLineDash([]);

  // 起点紫色虚空裂隙门
  const sp = g.cellCenter(path[0][0], path[0][1]);
  ctx.save();
  ctx.translate(sp.x, sp.y);
  ctx.rotate(g.time * 2.2);
  ctx.strokeStyle = '#d280ff';
  ctx.shadowColor = '#d280ff'; ctx.shadowBlur = 12;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, g.cell * 0.34, 0, Math.PI * 1.45); ctx.stroke();
  ctx.fillStyle = 'rgba(180, 90, 255, 0.35)';
  ctx.beginPath(); ctx.arc(0, 0, g.cell * 0.22, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // 终点蔚蓝能源基地核心
  const ep = g.cellCenter(path[path.length - 1][0], path[path.length - 1][1]);
  ctx.save();
  ctx.translate(ep.x, ep.y);
  const pulse = 1 + 0.08 * Math.sin(g.time * 4);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#1b4f8a';
  ctx.strokeStyle = '#4cd8ff';
  ctx.shadowColor = '#4cd8ff'; ctx.shadowBlur = 14;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 6;
    const rx = Math.cos(a) * g.cell * 0.35, ry = Math.sin(a) * g.cell * 0.35;
    if (i === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#bdf2ff';
  ctx.beginPath(); ctx.arc(0, 0, g.cell * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawTower(ctx, g, tw) {
  const p = g.cellCenter(tw.col, tw.row);
  const def = getTowerDef(tw.defId);
  const synCol = SYNERGIES[def.synergy].color;
  const r = g.cell * 0.38;
  const recoil = tw.recoil || 0;

  ctx.save();
  ctx.translate(p.x, p.y);

  // 星级流光外环
  if (tw.star >= 2) {
    ctx.strokeStyle = tw.star === 3 ? '#ffca4b' : '#d280ff';
    ctx.shadowColor = ctx.strokeStyle;
    ctx.shadowBlur = tw.star === 3 ? 16 : 9;
    ctx.lineWidth = tw.star === 3 ? 2.6 : 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, r + 3.5, g.time * 1.8, g.time * 1.8 + Math.PI * (tw.star === 3 ? 1.85 : 1.2));
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // 八边形金属炮台底座
  ctx.fillStyle = '#0e182e';
  ctx.strokeStyle = synCol;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const vx = Math.cos(a) * r, vy = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();

  // 旋转炮塔部件（按武器类型定制外貌！）
  ctx.save();
  ctx.rotate(tw.angle || 0);
  ctx.translate(-recoil * 4, 0);

  if (def.kind === 'mortar') {
    // 熔岩迫击炮：粗短红热炮口 + 熔岩芯
    ctx.fillStyle = '#5a231c'; ctx.strokeStyle = '#ff6b4a'; ctx.lineWidth = 1.5;
    ctx.fillRect(-4, -6.5, 16, 13); ctx.strokeRect(-4, -6.5, 16, 13);
    ctx.fillStyle = '#ffaa44';
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  } else if (def.kind === 'laser') {
    // 炎阳激光塔：双聚焦导轨 + 灼热太阳核
    ctx.strokeStyle = '#ff984a'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(14, -3); ctx.moveTo(0, 5); ctx.lineTo(14, 3); ctx.stroke();
    ctx.fillStyle = '#fff0b3'; ctx.shadowColor = '#ff5a2a'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
  } else if (def.kind === 'icicle') {
    // 极寒冰棱塔：三叉冰晶尖矛
    ctx.fillStyle = '#7ee8ff'; ctx.strokeStyle = '#e0fbff'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(-4, -7); ctx.lineTo(-1, 0); ctx.lineTo(-4, 7); ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else if (def.kind === 'blizzard') {
    // 暴风雪核心：自旋六角寒霜水晶
    ctx.rotate(g.time * 2.4);
    ctx.strokeStyle = '#9cf0ff'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * -10, Math.sin(a) * -10); ctx.lineTo(Math.cos(a) * 10, Math.sin(a) * 10); ctx.stroke();
    }
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
  } else if (def.kind === 'tesla') {
    // 特斯拉电弧：铜色线圈 + 高压放电球
    ctx.strokeStyle = '#ffd84d'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff5aa'; ctx.shadowColor = '#ffd84d'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(0, 0, 4.8, 0, Math.PI * 2); ctx.fill();
  } else if (def.kind === 'railgun') {
    // 磁暴轨道炮：超长双平行电磁导轨
    ctx.fillStyle = '#203a68'; ctx.strokeStyle = '#72d8ff'; ctx.lineWidth = 1.4;
    ctx.fillRect(-5, -5.5, 22, 3.5); ctx.strokeRect(-5, -5.5, 22, 3.5);
    ctx.fillRect(-5, 2, 22, 3.5); ctx.strokeRect(-5, 2, 22, 3.5);
    ctx.fillStyle = '#ffd84d'; ctx.fillRect(-2, -1.5, 16, 3);
  } else if (def.kind === 'venom') {
    // 蚀骨毒液塔：双联绿液罐 + 喷嘴
    ctx.fillStyle = '#184a32'; ctx.strokeStyle = '#4be895'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(-2, -5, 4.5, 0, Math.PI * 2); ctx.arc(-2, 5, 4.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#9dffb8'; ctx.fillRect(2, -2.5, 11, 5);
  } else if (def.kind === 'hive') {
    // 剧毒蜂巢厂：三联无人机发射舱
    ctx.fillStyle = '#271e46'; ctx.strokeStyle = '#4be895'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#a8ff70';
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + g.time;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 5, Math.sin(a) * 5, 2.2, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();

  // 被 Boss 冰封的透明冰块笼
  if (tw.frozen > 0) {
    ctx.fillStyle = 'rgba(110, 225, 255, 0.42)';
    ctx.strokeStyle = '#d4f7ff';
    ctx.lineWidth = 1.8;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.strokeRect(-r, -r, r * 2, r * 2);
  }

  // 星级标识
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = tw.star === 3 ? '#ffca4b' : '#ffe28a';
  ctx.fillText('★'.repeat(tw.star), 0, r + 9);
  ctx.restore();
}

function drawMonster(ctx, g, e) {
  const wobble = Math.sin(g.time * (e.speed * 7) + (e.seed || 0));
  ctx.save();
  ctx.translate(e.x, e.y);

  // 虚空隐刃潜行半透明态
  if (e.stealthed && e.revealedTimer <= 0) {
    ctx.globalAlpha = 0.34;
  }

  const col = e.hitFlash > 0 ? '#ffffff' : (e.freezeTimer > 0 ? '#8aefff' : e.color);
  ctx.shadowColor = col;
  ctx.shadowBlur = e.isBoss ? 16 : 6;

  // 按怪物类型画真实怪物外貌！
  if (e.kind === 'sprinter') {
    // 疾风掠影虫：双振翅 + 尖锐流线虫体
    ctx.save();
    ctx.rotate(e.dirAngle || 0);
    const wing = 4 + Math.abs(wobble) * 5;
    ctx.fillStyle = 'rgba(140, 240, 255, 0.55)';
    ctx.beginPath();
    ctx.ellipse(-2, -wing, 7, 3, -0.4, 0, Math.PI * 2);
    ctx.ellipse(-2, wing, 7, 3, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(e.r * 1.35, 0); ctx.lineTo(-e.r, -e.r * 0.65); ctx.lineTo(-e.r * 0.5, 0); ctx.lineTo(-e.r, e.r * 0.65);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (e.kind === 'shielder') {
    // 重装盾卫：厚重机甲躯干 + 前方醒目蓝金能量盾牌！
    ctx.fillStyle = '#243b66'; ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-e.r * 0.85, -e.r * 0.85, e.r * 1.7, e.r * 1.7, 4); ctx.fill(); ctx.stroke();
    // 红眼
    ctx.fillStyle = '#ff4c6a';
    ctx.fillRect(-4, -3, 3, 3); ctx.fillRect(2, -3, 3, 3);
    if (e.shield > 0) {
      ctx.save();
      ctx.rotate(e.dirAngle || 0);
      ctx.strokeStyle = '#62d4ff'; ctx.fillStyle = 'rgba(98, 212, 255, 0.25)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(3, 0, e.r + 3.5, -1.05, 1.05); ctx.stroke();
      ctx.restore();
    }
  } else if (e.kind === 'golem') {
    // 黑曜石巨像：粗糙多边形重岩块 + 熔岩裂缝 + 双肩甲
    ctx.fillStyle = '#3b2d2b'; ctx.strokeStyle = '#d49a80'; ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + 0.2;
      const rr = e.r * (i % 2 === 0 ? 1.08 : 0.9);
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // 裂纹发光眼
    ctx.fillStyle = '#ff9944';
    ctx.beginPath(); ctx.arc(-4, -2, 2.2, 0, Math.PI * 2); ctx.arc(4, -2, 2.2, 0, Math.PI * 2); ctx.fill();
  } else if (e.kind === 'splitter' || e.kind === 'mini_slime') {
    // 裂变史莱姆母体：果冻呼吸脉动 + 内部多个深色细胞核！
    const sx = 1 + wobble * 0.1;
    const sy = 1 - wobble * 0.1;
    ctx.scale(sx, sy);
    ctx.fillStyle = e.kind === 'splitter' ? 'rgba(168, 255, 77, 0.78)' : 'rgba(196, 255, 112, 0.85)';
    ctx.strokeStyle = '#eaffc2'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#255c18';
    if (e.kind === 'splitter') {
      ctx.beginPath();
      ctx.arc(-4.5, -2, 3.2, 0, Math.PI * 2);
      ctx.arc(4.5, -2, 3.2, 0, Math.PI * 2);
      ctx.arc(0, 4.5, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  } else if (e.kind === 'stealth') {
    // 虚空隐刃：锯齿暗影幽灵 + 紫光双眼
    ctx.fillStyle = '#2b164a'; ctx.strokeStyle = '#d280ff'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -e.r); ctx.lineTo(e.r, 0); ctx.lineTo(e.r * 0.5, e.r); ctx.lineTo(0, e.r * 0.5); ctx.lineTo(-e.r * 0.5, e.r); ctx.lineTo(-e.r, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff6bff';
    ctx.fillRect(-4, -3, 2.5, 2.5); ctx.fillRect(2, -3, 2.5, 2.5);
  } else if (e.kind === 'healer') {
    // 再生魔偶：绿色治疗十字水晶核
    ctx.fillStyle = '#123d2d'; ctx.strokeStyle = '#39e892'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8effc8';
    ctx.fillRect(-2, -6, 4, 12); ctx.fillRect(-6, -2, 12, 4);
  } else if (e.isBoss) {
    // 三大机制 Boss 专属霸气造型
    ctx.fillStyle = e.kind === 'boss_frost' ? '#133554' : (e.kind === 'boss_void' ? '#25103d' : '#4a1714');
    ctx.strokeStyle = col; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + g.time * 0.6;
      const rr = e.r * (i % 2 === 0 ? 1.18 : 0.88);
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Boss 威压核心眼
    ctx.fillStyle = '#ffca4b';
    ctx.beginPath(); ctx.arc(-6, -3, 3.2, 0, Math.PI * 2); ctx.arc(6, -3, 3.2, 0, Math.PI * 2); ctx.fill();
    if (e.shield > 0) {
      ctx.strokeStyle = '#ffca4b'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(0, 0, e.r + 6, 0, Math.PI * 2); ctx.stroke();
    }
  } else {
    // 虚空爬虫：带触角 + 双眼
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-4, -e.r); ctx.lineTo(-8, -e.r - 5); ctx.moveTo(4, -e.r); ctx.lineTo(8, -e.r - 5); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(-3.5, -2, 2, 0, Math.PI * 2); ctx.arc(3.5, -2, 2, 0, Math.PI * 2); ctx.fill();
  }

  ctx.shadowBlur = 0;

  // 状态叠加视觉（冻结冰块 / 灼烧火星 / 毒液泡）
  if (e.freezeTimer > 0) {
    ctx.fillStyle = 'rgba(130, 235, 255, 0.35)';
    ctx.strokeStyle = '#d4faff'; ctx.lineWidth = 1.4;
    ctx.fillRect(-e.r, -e.r, e.r * 2, e.r * 2); ctx.strokeRect(-e.r, -e.r, e.r * 2, e.r * 2);
  }
  if (e.poisonStacks > 0) {
    ctx.fillStyle = '#4be895';
    ctx.beginPath(); ctx.arc(e.r * 0.7, -e.r * 0.7, 3, 0, Math.PI * 2); ctx.fill();
  }
  if (e.burnTimer > 0) {
    ctx.fillStyle = '#ff6b4a';
    ctx.beginPath(); ctx.arc(-e.r * 0.7, -e.r * 0.7, 3, 0, Math.PI * 2); ctx.fill();
  }

  // 非 Boss 血条与护盾条
  if (!e.isBoss) {
    const bw = Math.max(22, e.r * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(-bw / 2, -e.r - 9, bw, 4);
    ctx.fillStyle = e.burnTimer > 0 ? '#ff7c4d' : '#4be895';
    ctx.fillRect(-bw / 2, -e.r - 9, bw * clamp(e.hp / e.maxHp, 0, 1), 4);
    if (e.shield > 0) {
      ctx.fillStyle = '#62d4ff';
      ctx.fillRect(-bw / 2, -e.r - 12, bw * clamp(e.shield / (e.maxShield || e.shield), 0, 1), 2.5);
    }
  }
  ctx.restore();
}

function drawBeam(ctx, b) {
  const a = clamp(b.life / b.maxLife, 0, 1);
  ctx.save();
  ctx.globalAlpha = a;

  if (b.kind === 'tesla') {
    // 真实高压锯齿闪电折线！
    const segs = 6;
    ctx.strokeStyle = '#ffd84d'; ctx.shadowColor = '#ffd84d'; ctx.shadowBlur = 10;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(b.x1, b.y1);
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      const mx = b.x1 + (b.x2 - b.x1) * t + (Math.random() - 0.5) * 14;
      const my = b.y1 + (b.y2 - b.y1) * t + (Math.random() - 0.5) * 14;
      ctx.lineTo(mx, my);
    }
    ctx.lineTo(b.x2, b.y2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1; ctx.stroke();
  } else if (b.kind === 'laser') {
    // 炎阳升温双层激光（随层数变粗！）
    const w = 2.5 + (b.stacks || 0) * 0.45;
    ctx.strokeStyle = '#ff5722'; ctx.shadowColor = '#ff6b4a'; ctx.shadowBlur = 14;
    ctx.lineWidth = w + 3;
    ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
    ctx.strokeStyle = '#fff5cc'; ctx.lineWidth = w * 0.6;
    ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
  } else if (b.kind === 'railgun') {
    // 磁暴轨道炮贯穿光束 + 沿线能量磁环
    ctx.strokeStyle = '#4cd8ff'; ctx.shadowColor = '#4cd8ff'; ctx.shadowBlur = 16;
    ctx.lineWidth = 5 * a;
    ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2 * a;
    ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
    // 沿线磁环
    for (let t = 0.25; t <= 0.75; t += 0.25) {
      const rx = b.x1 + (b.x2 - b.x1) * t;
      const ry = b.y1 + (b.y2 - b.y1) * t;
      ctx.strokeStyle = '#ffd84d'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(rx, ry, 7 * (1.2 - a * 0.5), 0, Math.PI * 2); ctx.stroke();
    }
  } else {
    // 4雷霆天雷劈击
    ctx.strokeStyle = b.color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
  }
  ctx.restore();
}

function drawProjectile(ctx, g, pr) {
  ctx.save();
  const ang = Math.atan2(pr.ty - pr.y, pr.tx - pr.x);

  if (pr.def.kind === 'mortar') {
    // 抛物线熔岩火球（带高度弧线缩放！）
    const arcY = -Math.sin(pr.prog * Math.PI) * 34;
    ctx.translate(pr.x, pr.y + arcY);
    const scale = 1 + Math.sin(pr.prog * Math.PI) * 0.45;
    ctx.scale(scale, scale);
    ctx.fillStyle = '#ff6b4a'; ctx.shadowColor = '#ff6b4a'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff0a8';
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
  } else if (pr.def.kind === 'icicle') {
    // 尖锐棱形冰晶箭矢
    ctx.translate(pr.x, pr.y); ctx.rotate(ang);
    ctx.fillStyle = '#7beeff'; ctx.shadowColor = '#4cd8ff'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-5, -3.5); ctx.lineTo(-2, 0); ctx.lineTo(-5, 3.5); ctx.closePath();
    ctx.fill();
  } else if (pr.def.kind === 'blizzard') {
    // 冰晶旋转核弹
    ctx.translate(pr.x, pr.y); ctx.rotate(g.time * 10);
    ctx.strokeStyle = '#baf4ff'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * -6, Math.sin(a) * -6); ctx.lineTo(Math.cos(a) * 6, Math.sin(a) * 6); ctx.stroke();
    }
  } else if (pr.def.kind === 'venom') {
    // 冒泡酸绿毒液弹
    ctx.translate(pr.x, pr.y);
    ctx.fillStyle = '#4be895'; ctx.shadowColor = '#4be895'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(0, 0, 5.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d4ffe6';
    ctx.beginPath(); ctx.arc(-1.5, -1.5, 1.8, 0, Math.PI * 2); ctx.fill();
  } else if (pr.def.kind === 'hive') {
    // 追踪三角自爆无人机（带尾翼发光！）
    ctx.translate(pr.x, pr.y); ctx.rotate(ang);
    ctx.fillStyle = '#a8ff70'; ctx.strokeStyle = '#1f5e2c'; ctx.lineWidth = 1.2;
    ctx.shadowColor = '#4be895'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-6, -5); ctx.lineTo(-3, 0); ctx.lineTo(-6, 5); ctx.closePath();
    ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
