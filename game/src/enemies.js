// Enemies and the wave director for RICOCHET RIOT.
//
// Three enemy kinds, each with one clear behaviour:
//   drifter  — magenta diamond, drifts toward the player, slow and steady.
//   darter   — amber triangle, hovers, then dashes at the player in a burst.
//   splitter — cyan hexagon, armoured (2 hits); on death it splits into
//              two drifters, so killing one can double the trouble.
//
// The WaveDirector owns the spawn queue: wave N fields 4 + 2N enemies,
// spawned at the edges on a timer, with speed and darter/splitter share
// rising every wave. A wave ends when the queue is empty and every enemy
// is dead; the game then pays a clear bonus and opens the next wave.

import { ARENA, clampInside } from './arena.js';

export const ENEMY_TYPES = {
  drifter: { hp: 1, speed: 62, radius: 14, score: 100, color: '#ff3df0' },
  darter: { hp: 1, speed: 58, radius: 12, score: 150, color: '#ffc233' },
  splitter: { hp: 2, speed: 46, radius: 18, score: 200, color: '#22e6ff' },
};

let nextId = 1;

export class Enemy {
  constructor(type, x, y, helpers) {
    this.id = nextId++;
    this.type = type;
    const spec = ENEMY_TYPES[type];
    this.hp = spec.hp;
    this.maxHp = spec.hp;
    this.speed = spec.speed;
    this.r = spec.radius;
    this.score = spec.score;
    this.color = spec.color;
    this.x = x;
    this.y = y;
    this.helpers = helpers;
    // Darter state: hover, telegraph, dash.
    this.state = 'chase';
    this.stateT = helpers.range(0.4, 1.2);
    this.dashVx = 0;
    this.dashVy = 0;
    this.angle = 0;
    this.spin = helpers.range(-1.2, 1.2);
    this.flash = 0;
  }

  update(dt, player, wave) {
    this.angle += this.spin * dt;
    if (this.flash > 0) this.flash -= dt;
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / dist;
    const uy = dy / dist;
    const speed = this.speed + wave * 4;

    if (this.type === 'darter') {
      this.stateT -= dt;
      if (this.state === 'chase') {
        this.x += ux * speed * dt;
        this.y += uy * speed * dt;
        if (this.stateT <= 0) {
          this.state = 'telegraph';
          this.stateT = 0.45;
        }
      } else if (this.state === 'telegraph') {
        // Hold still and glow: the readable warning before the dash.
        if (this.stateT <= 0) {
          this.state = 'dash';
          this.stateT = 0.55;
          this.dashVx = ux * speed * 4.6;
          this.dashVy = uy * speed * 4.6;
        }
      } else {
        this.x += this.dashVx * dt;
        this.y += this.dashVy * dt;
        if (this.stateT <= 0) {
          this.state = 'chase';
          this.stateT = this.helpers.range(0.9, 1.7);
        }
      }
    } else {
      this.x += ux * speed * dt;
      this.y += uy * speed * dt;
    }
    const clamped = clampInside(this.x, this.y, this.r);
    this.x = clamped.x;
    this.y = clamped.y;
  }

  /** Returns true when this hit kills the enemy. */
  takeHit() {
    this.hp -= 1;
    this.flash = 0.12;
    return this.hp <= 0;
  }
}

export class WaveDirector {
  constructor(helpers) {
    this.helpers = helpers;
    this.wave = 0;
    this.queue = [];
    this.spawnT = 0;
    this.active = false;
  }

  /** Build wave n's queue and start spawning. */
  startWave(n) {
    this.wave = n;
    const count = 4 + 2 * n;
    this.queue = [];
    for (let i = 0; i < count; i++) {
      const roll = this.helpers.rng();
      let type = 'drifter';
      if (n >= 2 && roll < 0.22 + n * 0.02) type = 'darter';
      if (n >= 3 && roll < 0.12 + n * 0.015) type = 'splitter';
      this.queue.push(type);
    }
    // Shuffle the queue with the seeded stream so the order is fixed per seed.
    for (let i = this.queue.length - 1; i > 0; i--) {
      const j = Math.floor(this.helpers.rng() * (i + 1));
      [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]];
    }
    this.spawnT = 0.4;
    this.active = true;
  }

  /** Spawn due enemies at the arena edges. Returns the new enemies. */
  update(dt) {
    const spawned = [];
    if (!this.active || this.queue.length === 0) return spawned;
    this.spawnT -= dt;
    if (this.spawnT <= 0) {
      const type = this.queue.shift();
      spawned.push(new Enemy(type, ...this.edgeSpawn(), this.helpers));
      this.spawnT = Math.max(0.35, 1.05 - this.wave * 0.06);
    }
    return spawned;
  }

  edgeSpawn() {
    const side = this.helpers.int(0, 3);
    const m = 30;
    if (side === 0) return [this.helpers.range(ARENA.left + m, ARENA.right - m), ARENA.top + m];
    if (side === 1) return [this.helpers.range(ARENA.left + m, ARENA.right - m), ARENA.bottom - m];
    if (side === 2) return [ARENA.left + m, this.helpers.range(ARENA.top + m, ARENA.bottom - m)];
    return [ARENA.right - m, this.helpers.range(ARENA.top + m, ARENA.bottom - m)];
  }

  get done() {
    return this.active && this.queue.length === 0;
  }
}
