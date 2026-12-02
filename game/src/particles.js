// Particles and floating score text for RICOCHET RIOT.
//
// Two tiny pools with one job each: Particle bursts (explosions, sparks,
// bounce flashes) and FloatingText (score popups like "+400 RICOCHET!").
// Both are pure visuals: they never touch score, lives or spawning.

export class Particle {
  constructor(x, y, vx, vy, life, size, color) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.life = life;
    this.maxLife = life;
    this.size = size;
    this.color = color;
  }

  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.94;
    this.vy *= 0.94;
    this.life -= dt;
  }

  get dead() {
    return this.life <= 0;
  }

  get alpha() {
    return Math.max(0, this.life / this.maxLife);
  }
}

export class ParticlePool {
  constructor() {
    this.items = [];
  }

  /** Radial burst of n particles in one colour. */
  burst(x, y, color, n = 18, speed = 260) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      const v = speed * (0.4 + Math.random() * 0.8);
      this.items.push(
        new Particle(x, y, Math.cos(a) * v, Math.sin(a) * v, 0.5 + Math.random() * 0.4, 2 + Math.random() * 3, color),
      );
    }
  }

  /** A few sparks at a bounce point. */
  sparks(x, y, color, n = 6) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 60 + Math.random() * 140;
      this.items.push(new Particle(x, y, Math.cos(a) * v, Math.sin(a) * v, 0.25 + Math.random() * 0.2, 2, color));
    }
  }

  update(dt) {
    for (const p of this.items) p.update(dt);
    this.items = this.items.filter((p) => !p.dead);
  }
}

export class FloatingText {
  constructor(x, y, text, color, size = 16) {
    this.x = x;
    this.y = y;
    this.text = text;
    this.color = color;
    this.size = size;
    this.life = 1.1;
  }

  update(dt) {
    this.y -= 42 * dt;
    this.life -= dt;
  }

  get dead() {
    return this.life <= 0;
  }
}

export class FloatingTextPool {
  constructor() {
    this.items = [];
  }

  add(x, y, text, color, size) {
    this.items.push(new FloatingText(x, y, text, color, size));
  }

  update(dt) {
    for (const t of this.items) t.update(dt);
    this.items = this.items.filter((t) => !t.dead);
  }
}
