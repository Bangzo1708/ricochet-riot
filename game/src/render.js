// Canvas rendering for RICOCHET RIOT.
//
// One function per drawable: the neon grid background, the twin mirrors,
// the player core with its aim line, shots with their trails, the three
// enemy kinds, power-ups, particles and floating score text. Nothing here
// changes game state; it only reads it. Colours are the same palette as
// style.css so the canvas and the DOM HUD read as one game.

import { ARENA, MIRRORS } from './arena.js';

const TAU = Math.PI * 2;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  drawBackground(time) {
    const { ctx } = this;
    const g = ctx.createRadialGradient(480, 260, 60, 480, 300, 620);
    g.addColorStop(0, '#0a1730');
    g.addColorStop(1, '#050914');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);

    // Faint perspective grid, slowly drifting for a living backdrop.
    ctx.strokeStyle = 'rgba(34, 230, 255, 0.07)';
    ctx.lineWidth = 1;
    const off = (time * 12) % 40;
    ctx.beginPath();
    for (let x = ARENA.left + off; x <= ARENA.right; x += 40) {
      ctx.moveTo(x, ARENA.top);
      ctx.lineTo(x, ARENA.bottom);
    }
    for (let y = ARENA.top + off; y <= ARENA.bottom; y += 40) {
      ctx.moveTo(ARENA.left, y);
      ctx.lineTo(ARENA.right, y);
    }
    ctx.stroke();

    // Arena border.
    ctx.strokeStyle = 'rgba(34, 230, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(ARENA.left, ARENA.top, ARENA.right - ARENA.left, ARENA.bottom - ARENA.top);
  }

  drawMirrors(time) {
    const { ctx } = this;
    const pulse = 0.55 + 0.25 * Math.sin(time * 3);
    ctx.save();
    ctx.lineCap = 'round';
    for (const seg of MIRRORS) {
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.25 + pulse * 0.3})`;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(34, 230, 255, ${pulse})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawPlayer(player, time) {
    const { ctx } = this;
    const blink = player.invulnerable > 0 && Math.floor(time * 14) % 2 === 0;
    if (blink) return; // invulnerability flicker: the readable reason you survived
    ctx.save();
    ctx.translate(player.x, player.y);

    // Aim line toward the mouse.
    ctx.strokeStyle = 'rgba(34, 230, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(player.aim) * 44, Math.sin(player.aim) * 44);
    ctx.stroke();
    ctx.setLineDash([]);

    // Outer ring + core.
    ctx.rotate(time * 1.5);
    ctx.strokeStyle = '#22e6ff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, TAU);
    ctx.stroke();
    ctx.rotate(-time * 1.5);
    const core = ctx.createRadialGradient(0, 0, 1, 0, 0, 11);
    core.addColorStop(0, '#ffffff');
    core.addColorStop(0.5, '#7df9ff');
    core.addColorStop(1, '#0e7ea6');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, TAU);
    ctx.fill();
    // Gun barrel toward the aim.
    ctx.rotate(player.aim);
    ctx.fillStyle = '#22e6ff';
    ctx.fillRect(8, -2.5, 14, 5);
    ctx.restore();
  }

  drawShots(shots) {
    const { ctx } = this;
    for (const s of shots) {
      // Neon trail.
      ctx.strokeStyle = s.kind === 'prism' ? 'rgba(255, 61, 240, 0.55)' : 'rgba(34, 230, 255, 0.45)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      const trail = s.trail;
      if (trail.length > 0) {
        ctx.moveTo(trail[0].x, trail[0].y);
        for (const p of trail) ctx.lineTo(p.x, p.y);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
      }
      // Head: brighter and bigger the more it has bounced.
      ctx.fillStyle = s.bounces > 0 ? '#ffc233' : '#aef7ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 4 + s.bounces, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2, 0, TAU);
      ctx.fill();
    }
  }

  drawEnemies(enemies, time) {
    const { ctx } = this;
    for (const e of enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      const flash = e.flash > 0;
      const body = flash ? '#ffffff' : e.color;
      ctx.fillStyle = body;
      ctx.strokeStyle = body;
      ctx.lineWidth = 2;
      if (e.type === 'drifter') {
        ctx.rotate(e.angle);
        ctx.beginPath();
        ctx.moveTo(0, -e.r);
        ctx.lineTo(e.r * 0.8, 0);
        ctx.lineTo(0, e.r);
        ctx.lineTo(-e.r * 0.8, 0);
        ctx.closePath();
        ctx.fill();
      } else if (e.type === 'darter') {
        ctx.rotate(Math.atan2(0, 1) + e.angle * 0.2);
        const telegraph = e.state === 'telegraph';
        const r = telegraph ? e.r * (1.25 + 0.1 * Math.sin(time * 30)) : e.r;
        ctx.globalAlpha = telegraph ? 0.65 + 0.35 * Math.sin(time * 30) : 1;
        ctx.beginPath();
        ctx.moveTo(r, 0);
        ctx.lineTo(-r * 0.8, r * 0.7);
        ctx.lineTo(-r * 0.8, -r * 0.7);
        ctx.closePath();
        ctx.fill();
      } else {
        // splitter: hexagon with an inner ring showing its 2 HP.
        ctx.rotate(e.angle * 0.6);
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * TAU;
          const px = Math.cos(a) * e.r;
          const py = Math.sin(a) * e.r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, e.hp === 2 ? 7 : 3.5, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawPowerUps(powerUps, time) {
    const { ctx } = this;
    for (const p of powerUps) {
      const bob = Math.sin(time * 4 + p.x) * 3;
      ctx.save();
      ctx.translate(p.x, p.y + bob);
      ctx.strokeStyle = p.kind === 'prism' ? '#ff3df0' : '#ffc233';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = p.kind === 'prism' ? '#ff3df0' : '#ffc233';
      ctx.font = 'bold 15px "Segoe UI", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.kind === 'prism' ? '◈' : '⚡', 0, 1);
      ctx.restore();
    }
  }

  drawParticles(pool) {
    const { ctx } = this;
    for (const p of pool.items) {
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawFloatingTexts(pool) {
    const { ctx } = this;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const t of pool.items) {
      ctx.globalAlpha = Math.min(1, t.life);
      ctx.font = `800 ${t.size}px "Segoe UI", Arial, sans-serif`;
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }
}
