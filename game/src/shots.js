// Player shots for RICOCHET RIOT.
//
// A shot flies straight until it hits a wall or a mirror, then reflects
// and keeps flying. Each bounce raises its payoff: a kill by a shot that
// has bounced once pays x2, twice or more pays x3. Shots die after their
// third bounce, after 2.4 seconds, or when they hit an enemy. The trail
// positions are kept for the renderer so every shot leaves a neon streak.

import { ARENA, MIRRORS, mirrorHit, reflectWall, wallHit } from './arena.js';

export const SHOT_SPEED = 560;
export const SHOT_LIFETIME = 2.4;
export const MAX_BOUNCES = 3;

export class Shot {
  constructor(x, y, angle, kind = 'normal') {
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * SHOT_SPEED;
    this.vy = Math.sin(angle) * SHOT_SPEED;
    this.r = 4;
    this.kind = kind; // 'normal' | 'prism'
    this.bounces = 0;
    this.age = 0;
    this.dead = false;
    this.trail = [];
  }

  /** Payoff multiplier for a kill by this shot, by bounce count. */
  get payoff() {
    return this.bounces === 0 ? 1 : this.bounces === 1 ? 2 : 3;
  }

  update(dt, onBounce) {
    this.age += dt;
    if (this.age > SHOT_LIFETIME) {
      this.dead = true;
      return;
    }
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 14) this.trail.shift();

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Walls first: clamp position, mirror velocity, count the bounce.
    const wall = wallHit(this.x, this.y, this.r);
    if (wall) {
      const [vx, vy] = reflectWall(this.vx, this.vy, wall.nx, wall.ny);
      this.vx = vx;
      this.vy = vy;
      this.x = Math.max(ARENA.left + this.r, Math.min(ARENA.right - this.r, this.x));
      this.y = Math.max(ARENA.top + this.r, Math.min(ARENA.bottom - this.r, this.y));
      this.registerBounce(onBounce);
      return;
    }
    // Then the mirrors (only shots bounce off them).
    for (const seg of MIRRORS) {
      const hit = mirrorHit(this.x, this.y, this.r + 2, seg);
      if (hit) {
        const [vx, vy] = reflectWall(this.vx, this.vy, hit.nx, hit.ny);
        this.vx = vx;
        this.vy = vy;
        this.x = hit.cx + hit.nx * (this.r + 3);
        this.y = hit.cy + hit.ny * (this.r + 3);
        this.registerBounce(onBounce);
        return;
      }
    }
  }

  registerBounce(onBounce) {
    this.bounces += 1;
    if (this.bounces > MAX_BOUNCES) this.dead = true;
    if (onBounce) onBounce(this);
  }
}

/**
 * Fire one volley from the player. Prism power splits the volley into
 * three shots; overcharge adds speed. Returns the new shots.
 */
export function fireVolley(x, y, angle, power) {
  const shots = [];
  const spread = power.prism > 0 ? [-0.16, 0, 0.16] : [0];
  for (const off of spread) {
    const s = new Shot(x, y, angle + off, power.prism > 0 ? 'prism' : 'normal');
    if (power.overcharge > 0) {
      s.vx *= 1.35;
      s.vy *= 1.35;
    }
    shots.push(s);
  }
  return shots;
}
