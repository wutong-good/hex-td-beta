// 《元素海克斯防线 v1.0》魔导奥术画风渲染器：浮雕石台 + 10座个性炮台(含SSR) + 精致怪物模型 + 头顶元素附着 + 10种武器特效
import { COLS, ROWS, SYNERGIES, getTowerDef } from './data.js';

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function renderArena(ctx, g) {
  ctx.save();
  // 魔导奥术星空渐变底色
  const bg = ctx.createLinearGradient(0, 0, 0, g.h);
  bg.addColorStop(0, '#1a1538');
  bg.addColorStop(0.55, '#13102b');
  bg.addColorStop(1, '#0d0b1f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, g.w, g.h);

  if (g.shake > 0.2) {
    ctx.translate((Math.random() - 0.5) * g.shake * 2, (Math.random() - 0.5) * g.shake * 2);
  }

  // 1. 魔导浮雕石板高台 & 金砂路径
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const x = g.ox + c * g.cell;
      const y = g.oy + r * g.cell;
      const isPath = g.pathSet.has(`${c},${r}`);
      if (isPath) {
        ctx.fillStyle = '#1f1a3e';
        ctx.fillRect(x, y, g.cell, g.cell);
        ctx.strokeStyle = 'rgba(255, 212, 102, 0.08)';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + 1, y + 1, g.cell - 2, g.cell - 2);
      } else {
        const occupied = g.towers.some(t => t.col === c && t.row === r);
        const highlight = g.selectedShopIdx !== null && !occupied;
        const pad = 2.5, w = g.cell - pad * 2, h = g.cell - pad * 2;

        // 立体底座阴影
        ctx.fillStyle = '#090717';
        ctx.beginPath(); ctx.roundRect(x + pad, y + pad + 3, w, h, 6); ctx.fill();

        const tileGrad = ctx.createLinearGradient(x, y, x, y + h);
        if (highlight) {
          tileGrad.addColorStop(0, 'rgba(255, 212, 102, 0.36)');
          tileGrad.addColorStop(1, 'rgba(196, 132, 42, 0.26)');
        } else {
          tileGrad.addColorStop(0, '#2e2759');
          tileGrad.addColorStop(1, '#1e193d');
        }
        ctx.fillStyle = tileGrad;
        ctx.beginPath(); ctx.roundRect(x + pad, y + pad, w, h, 6); ctx.fill();

        ctx.strokeStyle = highlight ? '#ffd466' : 'rgba(235, 198, 122, 0.28)';
        ctx.lineWidth = highlight ? 1.8 : 1;
        ctx.stroke();

        if (!occupied) {
          // 奥术符文小菱形
          ctx.fillStyle = highlight ? 'rgba(255,212,102,0.75)' : 'rgba(235,198,122,0.16)';
          const cx = x + g.cell / 2, cy = y + g.cell / 2, d = highlight ? 4 : 2.5;
          ctx.beginPath(); ctx.moveTo(cx, cy - d); ctx.lineTo(cx + d, cy); ctx.lineTo(cx, cy + d); ctx.lineTo(cx - d, cy); ctx.closePath(); ctx.fill();
        }
      }
    }
  }

  // 2. 金砂能量路径 + 魔法传送阵 + 圣殿水晶
  drawPathDecor(ctx, g);

  // 3. 地面持续特效（毒沼 / 焦灼火海 / 暴雪360°光环）
  for (const z of g.groundZones) {
    const a = clamp(z.life / z.maxLife, 0, 1);
    ctx.save();
    ctx.translate(z.x, z.y);
    if (z.kind === 'blizzard') {
      ctx.rotate(g.time * 2.8);
      const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, z.r);
      grad.addColorStop(0, `rgba(140, 240, 255, ${0.32 * a})`);
      grad.addColorStop(1, `rgba(92, 230, 255, 0)`);
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, 0, z.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(190, 248, 255, ${0.7 * a})`; ctx.lineWidth = 1.6;
      for (let i = 0; i < 6; i++) {
        const ang = (i * Math.PI) / 3;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(ang) * z.r * 0.9, Math.sin(ang) * z.r * 0.9); ctx.stroke();
      }
    } else if (z.kind === 'poison') {
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, z.r);
      grad.addColorStop(0, `rgba(82, 240, 154, ${0.42 * a})`);
      grad.addColorStop(1, `rgba(30, 160, 90, 0)`);
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, 0, z.r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(180, 255, 210, ${0.75 * a})`; ctx.lineWidth = 1.1;
      for (let i = 0; i < 4; i++) {
        const bx = Math.sin(g.time * 3.8 + i * 1.9 + z.seed) * z.r * 0.5;
        const by = Math.cos(g.time * 3.1 + i * 1.5 + z.seed) * z.r * 0.5;
        ctx.beginPath(); ctx.arc(bx, by, 2.2 + Math.sin(g.time * 7 + i) * 1.1, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (z.kind === 'lava') {
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, z.r);
      grad.addColorStop(0, `rgba(255, 120, 45, ${0.48 * a})`);
      grad.addColorStop(0.7, `rgba(255, 70, 30, ${0.25 * a})`);
      grad.addColorStop(1, `rgba(255, 50, 20, 0)`);
      ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(0, 0, z.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // 4. 选中塔射程圈
  const selTw = g.towers.find(t => t.uid === g.selectedTowerUid);
  if (selTw) {
    const p = g.cellCenter(selTw.col, selTw.row);
    const st = g.getTowerStats(selTw);
    ctx.fillStyle = 'rgba(255, 212, 102, 0.09)';
    ctx.strokeStyle = 'rgba(255, 212, 102, 0.8)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.arc(p.x, p.y, st.rangePx, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.setLineDash([]);
  }

  // 5. 10 座超高个性魔导炮台
  for (const tw of g.towers) drawTower(ctx, g, tw);

  // 6. 精致矢量怪物模型 + 头顶元素附着徽章
  for (const e of g.enemies) drawMonster(ctx, g, e);

  // 7. 专属光束（锯齿电弧 / 双层激光 / 磁暴轨炮 / 雷神五雷矩阵）
  for (const b of g.beams) drawBeam(ctx, b);

  // 8. 专属弹道（高抛火球 / 扇形冰棱 / 毒沼弹 / 双无人机 / SSR巨型陨石 / 激化毒电弹）
  for (const pr of g.projectiles) drawProjectile(ctx, g, pr);

  // 9. 冲击波、粒子与飘字
  for (const w of g.wavesFx) {
    ctx.strokeStyle = w.color; ctx.lineWidth = w.width || 2.4;
    ctx.globalAlpha = Math.max(0, 1 - w.r / w.maxR);
    ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;

  for (const p of g.particles) {
    ctx.fillStyle = p.color; ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.font = 'bold 11.5px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  for (const f of g.floaters) {
    ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
    ctx.fillStyle = 'rgba(10, 6, 22, 0.85)';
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
  ctx.strokeStyle = 'rgba(255, 212, 102, 0.16)';
  ctx.lineWidth = 4.5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath();
  path.forEach(([c, r], idx) => {
    const p = g.cellCenter(c, r);
    if (idx === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
  });
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 212, 102, 0.52)';
  ctx.lineWidth = 1.6; ctx.setLineDash([5, 14]); ctx.lineDashOffset = -g.time * 28;
  ctx.stroke(); ctx.setLineDash([]);

  // 起点深渊魔法传送门
  const sp = g.cellCenter(path[0][0], path[0][1]);
  ctx.save();
  ctx.translate(sp.x, sp.y); ctx.rotate(g.time * 2.2);
  ctx.strokeStyle = '#e08aff'; ctx.shadowColor = '#e08aff'; ctx.shadowBlur = 14; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(0, 0, g.cell * 0.35, 0, Math.PI * 1.5); ctx.stroke();
  ctx.fillStyle = 'rgba(200, 90, 255, 0.35)'; ctx.beginPath(); ctx.arc(0, 0, g.cell * 0.22, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // 终点鎏金圣殿水晶核心
  const ep = g.cellCenter(path[path.length - 1][0], path[path.length - 1][1]);
  ctx.save();
  ctx.translate(ep.x, ep.y);
  const pulse = 1 + 0.08 * Math.sin(g.time * 4);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#3b2e70'; ctx.strokeStyle = '#ffd466'; ctx.shadowColor = '#ffd466'; ctx.shadowBlur = 14; ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 6;
    const rx = Math.cos(a) * g.cell * 0.36, ry = Math.sin(a) * g.cell * 0.36;
    if (i === 0) ctx.moveTo(rx, ry); else ctx.lineTo(rx, ry);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff2b8'; ctx.beginPath(); ctx.arc(0, 0, g.cell * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawTower(ctx, g, tw) {
  const p = g.cellCenter(tw.col, tw.row);
  const def = getTowerDef(tw.defId);
  const synCol = SYNERGIES[def.synergy].color;
  const r = g.cell * 0.39;
  const recoil = tw.recoil || 0;

  ctx.save();
  ctx.translate(p.x, p.y);

  // SSR / 高星流光法阵底座
  if (def.rarity === 'SSR' || tw.star >= 2) {
    ctx.strokeStyle = (def.rarity === 'SSR' || tw.star === 3) ? '#ffd466' : '#e08aff';
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 14; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, r + 3.5, g.time * 1.8, g.time * 1.8 + Math.PI * 1.65); ctx.stroke();
    ctx.shadowBlur = 0;
  }

  // 鎏金八边形法阵底座
  ctx.fillStyle = def.rarity === 'SSR' ? '#361f4d' : '#1a1638';
  ctx.strokeStyle = def.rarity === 'SSR' ? '#ffd466' : synCol;
  ctx.lineWidth = def.rarity === 'SSR' ? 2.2 : 1.6;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + Math.PI / 8;
    const vx = Math.cos(a) * r, vy = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
  }
  ctx.closePath(); ctx.fill(); ctx.stroke();

  // 10 种截然不同的魔导炮台外貌
  ctx.save();
  ctx.rotate(tw.angle || 0);
  ctx.translate(-recoil * 4, 0);

  if (def.kind === 'mortar') {
    ctx.fillStyle = '#6e281d'; ctx.strokeStyle = '#ff6b42'; ctx.lineWidth = 1.6;
    ctx.fillRect(-5, -7, 17, 14); ctx.strokeRect(-5, -7, 17, 14);
    ctx.fillStyle = '#ffd466'; ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  } else if (def.kind === 'laser') {
    ctx.strokeStyle = '#ff9642'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(-2, -5.5); ctx.lineTo(15, -2.5); ctx.moveTo(-2, 5.5); ctx.lineTo(15, 2.5); ctx.stroke();
    ctx.fillStyle = '#fff3b8'; ctx.shadowColor = '#ff6b42'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
  } else if (def.kind === 'icicle') {
    // 三叉冰棱发射架
    ctx.fillStyle = '#7ef0ff'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.1;
    for (const dy of [-5, 0, 5]) {
      ctx.beginPath(); ctx.moveTo(14, dy * 0.7); ctx.lineTo(-3, dy - 2.5); ctx.lineTo(-3, dy + 2.5); ctx.closePath(); ctx.fill();
    }
  } else if (def.kind === 'blizzard') {
    ctx.rotate(g.time * 2.6);
    ctx.strokeStyle = '#9cf4ff'; ctx.lineWidth = 2.2;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * -11, Math.sin(a) * -11); ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11); ctx.stroke();
    }
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
  } else if (def.kind === 'tesla') {
    ctx.strokeStyle = '#ffe055'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff9c4'; ctx.shadowColor = '#ffe055'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  } else if (def.kind === 'railgun') {
    ctx.fillStyle = '#243c72'; ctx.strokeStyle = '#7ce8ff'; ctx.lineWidth = 1.4;
    ctx.fillRect(-6, -6, 23, 3.8); ctx.strokeRect(-6, -6, 23, 3.8);
    ctx.fillRect(-6, 2.2, 23, 3.8); ctx.strokeRect(-6, 2.2, 23, 3.8);
    ctx.fillStyle = '#ffe055'; ctx.fillRect(-2, -1.6, 17, 3.2);
  } else if (def.kind === 'venom') {
    ctx.fillStyle = '#194f35'; ctx.strokeStyle = '#52f09a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(-2, -5.5, 4.8, 0, Math.PI * 2); ctx.arc(-2, 5.5, 4.8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#a8ffd0'; ctx.fillRect(2, -2.5, 11, 5);
  } else if (def.kind === 'hive') {
    ctx.fillStyle = '#2b1e4d'; ctx.strokeStyle = '#52f09a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(0, 0, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b4ff75';
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + g.time * 1.8;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 5.2, Math.sin(a) * 5.2, 2.4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (def.kind === 'meteor') {
    // SSR 终焉星陨炮：悬浮旋转星环 + 烈焰黑洞核
    ctx.rotate(g.time * 2);
    ctx.strokeStyle = '#ffd466'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, 13, 6, 0.5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ff5722'; ctx.shadowColor = '#ffd466'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, Math.PI * 2); ctx.fill();
  } else if (def.kind === 'raiden') {
    ctx.rotate(-g.time * 2.2);
    ctx.strokeStyle = '#e08aff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffe055'; ctx.shadowColor = '#e08aff'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.moveTo(2, -8); ctx.lineTo(-4, 1); ctx.lineTo(1, 1); ctx.lineTo(-2, 8); ctx.lineTo(5, -1); ctx.lineTo(0, -1); ctx.closePath(); ctx.fill();
  } else if (def.kind === 'zero') {
    // SSR 绝对零度核：双层反向旋转冰棱星
    ctx.rotate(g.time * 2.5);
    ctx.strokeStyle = '#8ef5ff'; ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 12, Math.sin(a) * 12); ctx.stroke();
    }
    ctx.fillStyle = '#e6fdff'; ctx.shadowColor = '#5ce6ff'; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
  } else if (def.kind === 'dragon') {
    // SSR 灭世毒龙巢：龙首双角 + 翠绿毒炎核
    ctx.fillStyle = '#154d2e'; ctx.strokeStyle = '#52f09a'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-4, -9); ctx.lineTo(-8, -4); ctx.lineTo(-8, 4); ctx.lineTo(-4, 9); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#b4ff75'; ctx.shadowColor = '#52f09a'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(3, 0, 4, 0, Math.PI * 2); ctx.fill();
  } else if (def.kind === 'solaris') {
    // SSR 烈日裁决塔：炽金太阳光轮
    ctx.rotate(g.time * 1.5);
    ctx.fillStyle = '#ffd466'; ctx.shadowColor = '#ff8b42'; ctx.shadowBlur = 16;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6); ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 13); ctx.strokeStyle = '#ffd466'; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(0, 0, 6.5, 0, Math.PI * 2); ctx.fill();
  } else if (def.kind === 'chrono') {
    // SSR 量子时空炮：时空旋涡双椭圆环
    ctx.rotate(-g.time * 2.8);
    ctx.strokeStyle = '#5ce6ff'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.ellipse(0, 0, 12, 5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = '#e08aff';
    ctx.beginPath(); ctx.ellipse(0, 0, 12, 5, Math.PI / 2, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  if (tw.frozen > 0) {
    ctx.fillStyle = 'rgba(130, 235, 255, 0.45)'; ctx.strokeStyle = '#e6fbff'; ctx.lineWidth = 1.8;
    ctx.fillRect(-r, -r, r * 2, r * 2); ctx.strokeRect(-r, -r, r * 2, r * 2);
  }

  ctx.font = 'bold 9px monospace'; ctx.textAlign = 'center';
  ctx.fillStyle = tw.star === 3 ? '#ffd466' : '#ffe9a6';
  ctx.fillText('★'.repeat(tw.star), 0, r + 9);
  ctx.restore();
}

function drawMonster(ctx, g, e) {
  const wobble = Math.sin(g.time * (e.speed * 7.5) + (e.seed || 0));
  ctx.save();
  ctx.translate(e.x, e.y);

  // 地面软阴影（立刻提升立体感！）
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath(); ctx.ellipse(0, e.r * 0.72, e.r * 0.9, e.r * 0.4, 0, 0, Math.PI * 2); ctx.fill();

  if (e.stealthed && e.revealedTimer <= 0) ctx.globalAlpha = 0.36;

  const col = e.hitFlash > 0 ? '#ffffff' : (e.freezeTimer > 0 ? '#8aefff' : e.color);
  ctx.shadowColor = col; ctx.shadowBlur = e.isBoss ? 18 : 6;

  if (e.kind === 'sprinter') {
    ctx.save(); ctx.rotate(e.dirAngle || 0);
    const wing = 5 + Math.abs(wobble) * 5;
    ctx.fillStyle = 'rgba(150, 245, 255, 0.65)';
    ctx.beginPath(); ctx.ellipse(-2, -wing, 8, 3.2, -0.4, 0, Math.PI * 2); ctx.ellipse(-2, wing, 8, 3.2, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(e.r * 1.4, 0); ctx.lineTo(-e.r, -e.r * 0.7); ctx.lineTo(-e.r * 0.4, 0); ctx.lineTo(-e.r, e.r * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  } else if (e.kind === 'shielder') {
    ctx.fillStyle = '#243a68'; ctx.strokeStyle = '#8cc2ff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(-e.r * 0.85, -e.r * 0.85, e.r * 1.7, e.r * 1.7, 5); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff526f'; ctx.fillRect(-4.5, -3, 3.2, 3.2); ctx.fillRect(1.5, -3, 3.2, 3.2);
    if (e.shield > 0) {
      ctx.save(); ctx.rotate(e.dirAngle || 0);
      ctx.strokeStyle = '#62e0ff'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.arc(3, 0, e.r + 4, -1.1, 1.1); ctx.stroke();
      ctx.restore();
    }
  } else if (e.kind === 'golem') {
    ctx.fillStyle = '#47322c'; ctx.strokeStyle = '#e5a988'; ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + 0.2;
      const rr = e.r * (i % 2 === 0 ? 1.1 : 0.9);
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffae42'; ctx.beginPath(); ctx.arc(-4.5, -2, 2.4, 0, Math.PI * 2); ctx.arc(4.5, -2, 2.4, 0, Math.PI * 2); ctx.fill();
  } else if (e.kind === 'splitter' || e.kind === 'mini_slime') {
    ctx.save(); ctx.scale(1 + wobble * 0.11, 1 - wobble * 0.11);
    ctx.fillStyle = e.kind === 'splitter' ? 'rgba(168, 255, 77, 0.84)' : 'rgba(196, 255, 112, 0.9)';
    ctx.strokeStyle = '#f2ffd9'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1f5414';
    if (e.kind === 'splitter') {
      ctx.beginPath(); ctx.arc(-4.5, -2, 3.2, 0, Math.PI * 2); ctx.arc(4.5, -2, 3.2, 0, Math.PI * 2); ctx.arc(0, 4.5, 3.2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  } else if (e.kind === 'stealth') {
    ctx.fillStyle = '#2d164f'; ctx.strokeStyle = '#e08aff'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -e.r); ctx.lineTo(e.r, 0); ctx.lineTo(e.r * 0.55, e.r); ctx.lineTo(0, e.r * 0.5); ctx.lineTo(-e.r * 0.55, e.r); ctx.lineTo(-e.r, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff77ff'; ctx.fillRect(-4, -3, 2.8, 2.8); ctx.fillRect(1.5, -3, 2.8, 2.8);
  } else if (e.kind === 'healer') {
    ctx.fillStyle = '#144432'; ctx.strokeStyle = '#48f29e'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#a4ffd0'; ctx.fillRect(-2.2, -6.5, 4.4, 13); ctx.fillRect(-6.5, -2.2, 13, 4.4);
  } else if (e.kind === 'arcane_orb') {
    // 奥术魔免灵：悬浮旋转法环水晶球
    ctx.strokeStyle = '#c9a6ff'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(0, 0, e.r + 3, e.r * 0.5, g.time * 2, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#5e35b1'; ctx.beginPath(); ctx.arc(0, 0, e.r * 0.85, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-3, -3, 2.5, 0, Math.PI * 2); ctx.fill();
  } else if (e.kind === 'bomber') {
    // 自爆炎魔：闪烁红色引信爆弹怪
    const blink = Math.sin(g.time * 16) > 0;
    ctx.fillStyle = blink ? '#ff3b30' : '#7a1612'; ctx.strokeStyle = '#ffd466'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd466'; ctx.beginPath(); ctx.arc(0, -e.r - 2, 3, 0, Math.PI * 2); ctx.fill();
  } else if (e.kind === 'drummer') {
    // 战鼓督军：外围橙金加速战鼓光环
    ctx.strokeStyle = 'rgba(255, 174, 66, 0.45)'; ctx.lineWidth = 1.5; ctx.setLineDash([4, 4]);
    ctx.beginPath(); ctx.arc(0, 0, g.cell * 1.6, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#703c12'; ctx.strokeStyle = '#ffae42'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd466'; ctx.fillRect(-5, -4, 10, 8);
  } else if (e.kind === 'frost_beast') {
    // 冰霜抗性兽：冰蓝尖角巨兽
    ctx.fillStyle = '#1b4f72'; ctx.strokeStyle = '#8ef5ff'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.roundRect(-e.r, -e.r * 0.85, e.r * 2, e.r * 1.7, 6); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#d6fcff'; ctx.beginPath(); ctx.moveTo(-7, -e.r); ctx.lineTo(-11, -e.r - 6); ctx.lineTo(-3, -e.r); ctx.moveTo(7, -e.r); ctx.lineTo(11, -e.r - 6); ctx.lineTo(3, -e.r); ctx.fill();
  } else if (e.kind === 'rod_beetle') {
    // 避雷针甲虫：铜金硬壳 + 背部避雷针尖刺
    ctx.fillStyle = '#4f3e14'; ctx.strokeStyle = '#ffe055'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, e.r * 1.05, e.r * 0.85, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#fff5aa'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -e.r - 7); ctx.stroke();
  } else if (e.kind === 'blink_bat') {
    // 深渊闪烁蝠：锯齿蝠翼
    const f = Math.abs(wobble) * 7;
    ctx.fillStyle = '#7b1fa2'; ctx.strokeStyle = '#f08cff'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(-e.r - 4, -6 + f); ctx.lineTo(-5, 6); ctx.lineTo(0, 3); ctx.lineTo(5, 6); ctx.lineTo(e.r + 4, -6 + f); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (e.kind === 'goblin') {
    // 黄金宝藏哥布林：耀眼金袋 + 皇冠闪光！
    ctx.fillStyle = '#ffd466'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#7a4500'; ctx.font = 'bold 11px monospace'; ctx.textAlign = 'center'; ctx.fillText('$', 0, 4);
  } else if (e.kind === 'twin_titan') {
    // 双生泰坦：巨型双核心重甲
    ctx.fillStyle = '#5c1836'; ctx.strokeStyle = '#ff85b3'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.roundRect(-e.r, -e.r * 0.85, e.r * 2, e.r * 1.7, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#54a0ff'; ctx.beginPath(); ctx.arc(-6, -2, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e5a988'; ctx.beginPath(); ctx.arc(6, -2, 4, 0, Math.PI * 2); ctx.fill();
  } else if (e.isBoss) {
    ctx.fillStyle = e.kind === 'boss_frost' ? '#163c5e' : (e.kind === 'boss_void' ? '#2c1247' : '#571915');
    ctx.strokeStyle = '#ffd466'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + g.time * 0.6;
      const rr = e.r * (i % 2 === 0 ? 1.2 : 0.88);
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd466'; ctx.beginPath(); ctx.arc(-6, -3, 3.4, 0, Math.PI * 2); ctx.arc(6, -3, 3.4, 0, Math.PI * 2); ctx.fill();
    if (e.shield > 0) {
      ctx.strokeStyle = '#5ce6ff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, e.r + 6, 0, Math.PI * 2); ctx.stroke();
    }
  } else {
    ctx.fillStyle = col; ctx.strokeStyle = '#ffd6e2'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, e.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(-4, -e.r); ctx.lineTo(-8, -e.r - 5); ctx.moveTo(4, -e.r); ctx.lineTo(8, -e.r - 5); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-3.5, -2, 2.2, 0, Math.PI * 2); ctx.arc(3.5, -2, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.shadowBlur = 0;

  if (e.freezeTimer > 0) {
    ctx.fillStyle = 'rgba(140, 240, 255, 0.38)'; ctx.strokeStyle = '#e6fcff'; ctx.lineWidth = 1.5;
    ctx.fillRect(-e.r, -e.r, e.r * 2, e.r * 2); ctx.strokeRect(-e.r, -e.r, e.r * 2, e.r * 2);
  }

  // 原神式：头顶清晰显示当前附着的元素印记！
  if (e.aura && e.auraTimer > 0) {
    const auraIcon = { fire: '🔥', ice: '❄️', bolt: '⚡', poison: '☠️' }[e.aura];
    if (auraIcon) {
      ctx.font = '10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(auraIcon, 0, -e.r - 13);
    }
  }

  if (!e.isBoss) {
    const bw = Math.max(22, e.r * 2);
    ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(-bw / 2, -e.r - 9, bw, 4);
    ctx.fillStyle = e.burnTimer > 0 ? '#ff7c4d' : '#52f09a';
    ctx.fillRect(-bw / 2, -e.r - 9, bw * clamp(e.hp / e.maxHp, 0, 1), 4);
    if (e.shield > 0) {
      ctx.fillStyle = '#5ce6ff';
      ctx.fillRect(-bw / 2, -e.r - 12, bw * clamp(e.shield / (e.maxShield || e.shield), 0, 1), 2.5);
    }
  }
  ctx.restore();
}

function drawBeam(ctx, b) {
  const a = clamp(b.life / b.maxLife, 0, 1);
  ctx.save(); ctx.globalAlpha = a;
  if (b.kind === 'tesla' || b.kind === 'raiden') {
    const segs = 6;
    ctx.strokeStyle = b.kind === 'raiden' ? '#e08aff' : '#ffe055';
    ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 14;
    ctx.lineWidth = b.kind === 'raiden' ? 4 : 2.6;
    ctx.beginPath(); ctx.moveTo(b.x1, b.y1);
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      ctx.lineTo(b.x1 + (b.x2 - b.x1) * t + (Math.random() - 0.5) * 16, b.y1 + (b.y2 - b.y1) * t + (Math.random() - 0.5) * 16);
    }
    ctx.lineTo(b.x2, b.y2); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.2; ctx.stroke();
  } else if (b.kind === 'laser') {
    const w = 2.6 + (b.stacks || 0) * 0.45;
    ctx.strokeStyle = '#ff5722'; ctx.shadowColor = '#ff6b42'; ctx.shadowBlur = 14; ctx.lineWidth = w + 3;
    ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
    ctx.strokeStyle = '#fff5cc'; ctx.lineWidth = w * 0.6;
    ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
  } else if (b.kind === 'railgun') {
    ctx.strokeStyle = '#5ce6ff'; ctx.shadowColor = '#5ce6ff'; ctx.shadowBlur = 16; ctx.lineWidth = 5 * a;
    ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2 * a;
    ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
    for (let t = 0.25; t <= 0.75; t += 0.25) {
      ctx.strokeStyle = '#ffd466'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(b.x1 + (b.x2 - b.x1) * t, b.y1 + (b.y2 - b.y1) * t, 7 * (1.2 - a * 0.5), 0, Math.PI * 2); ctx.stroke();
    }
  } else if (b.kind === 'solaris') {
    // SSR 烈日裁决塔：炽金太阳光矛
    ctx.strokeStyle = '#ff8b42'; ctx.shadowColor = '#ffd466'; ctx.shadowBlur = 16; ctx.lineWidth = 5 * a;
    ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
    ctx.strokeStyle = '#fff9d6'; ctx.lineWidth = 2.2 * a;
    ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
  } else if (b.kind === 'dragon') {
    // SSR 灭世毒龙吐息波
    ctx.strokeStyle = '#52f09a'; ctx.shadowColor = '#52f09a'; ctx.shadowBlur = 16; ctx.lineWidth = 9 * a;
    ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
    ctx.strokeStyle = '#d4ffe6'; ctx.lineWidth = 3 * a;
    ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
  } else {
    ctx.strokeStyle = b.color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
  }
  ctx.restore();
}

function drawProjectile(ctx, g, pr) {
  ctx.save();
  const ang = Math.atan2(pr.ty - pr.y, pr.tx - pr.x);

  if (pr.def.kind === 'meteor') {
    // SSR 终焉星陨：巨型燃烧陨石从高空坠落！
    const fallY = -(1 - pr.prog) * 140;
    ctx.translate(pr.tx, pr.ty + fallY);
    ctx.fillStyle = '#ff5722'; ctx.shadowColor = '#ffd466'; ctx.shadowBlur = 22;
    ctx.beginPath(); ctx.arc(0, 0, 14, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3b8'; ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
  } else if (pr.def.kind === 'mortar') {
    const arcY = -Math.sin(pr.prog * Math.PI) * 38;
    ctx.translate(pr.x, pr.y + arcY);
    const scale = 1 + Math.sin(pr.prog * Math.PI) * 0.45;
    ctx.scale(scale, scale);
    ctx.fillStyle = '#ff6b42'; ctx.shadowColor = '#ff6b42'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(0, 0, 6.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff0a8'; ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.fill();
  } else if (pr.def.kind === 'icicle') {
    ctx.translate(pr.x, pr.y); ctx.rotate(ang);
    ctx.fillStyle = '#8ef5ff'; ctx.shadowColor = '#5ce6ff'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.moveTo(9, 0); ctx.lineTo(-5, -3.5); ctx.lineTo(-2, 0); ctx.lineTo(-5, 3.5); ctx.closePath(); ctx.fill();
  } else if (pr.def.kind === 'venom') {
    ctx.translate(pr.x, pr.y);
    ctx.fillStyle = '#52f09a'; ctx.shadowColor = '#52f09a'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d4ffe6'; ctx.beginPath(); ctx.arc(-1.5, -1.5, 1.8, 0, Math.PI * 2); ctx.fill();
  } else if (pr.def.kind === 'hive') {
    ctx.translate(pr.x, pr.y); ctx.rotate(ang);
    ctx.fillStyle = '#b4ff75'; ctx.strokeStyle = '#1f5e2c'; ctx.lineWidth = 1.2;
    ctx.shadowColor = '#52f09a'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-6, -5); ctx.lineTo(-3, 0); ctx.lineTo(-6, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (pr.def.kind === 'chrono') {
    // SSR 量子时空塌缩球
    ctx.translate(pr.x, pr.y); ctx.rotate(g.time * 12);
    ctx.strokeStyle = '#e08aff'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 1.5); ctx.stroke();
    ctx.fillStyle = '#5ce6ff'; ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
  } else if (pr.isSpark) {
    // 雷+毒【激化蔓生】追踪毒电弹
    ctx.translate(pr.x, pr.y);
    ctx.fillStyle = '#d5ff55'; ctx.shadowColor = '#d5ff55'; ctx.shadowBlur = 10;
    ctx.beginPath(); ctx.arc(0, 0, 4.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
