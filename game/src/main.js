// RICOCHET RIOT — Neon Bounce Arena. Game orchestration.
//
// The Game owns the state machine (title -> playing -> paused -> over),
// the player, the score/combo/lives rules, collisions, power-ups and the
// HUD. The heavy lifting lives in the modules beside it: arena geometry,
// shots, enemies + waves, particles, rendering, input and sound.
//
// Rules in one line: move with WASD/arrows, aim with the mouse, hold
// click or space to fire; shots bounce off walls and the twin mirrors,
// and a kill by a bounced shot pays x2 (once) or x3 (twice+). Chain
// kills within 3 seconds to raise the combo multiplier (max x5). Three
// cores: one hit costs a core and resets the combo. Clear a wave for a
// bonus and face a harder one. Splitters split. Darters telegraph, then
// dash. Prism splits your volley in three; overcharge makes it pierce
// fast. Game over shows the final score, wave, best combo and ricochet
// kill count.

import { ARENA } from './arena.js';
import { Enemy, WaveDirector } from './enemies.js';
import { Shot, fireVolley } from './shots.js';
import { FloatingTextPool, ParticlePool } from './particles.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { DEFAULT_SEED, makeHelpers, makeRng } from './random.js';
import { applyShotScene } from './demo.js';

const PLAYER_SPEED = 300;
const PLAYER_RADIUS = 13;
const FIRE_INTERVAL = 0.14;
const FIRE_INTERVAL_OVERCHARGE = 0.09;
const COMBO_WINDOW = 3;
const COMBO_MAX = 5;
const POWERUP_DROP_CHANCE = 0.12;
const POWERUP_TTL = 10;
const POWER_DURATION = 8;
const BEST_KEY = 'ricochet-riot-best';

const $ = (id) => document.getElementById(id);

export class Game {
  constructor() {
    const params = new URLSearchParams(window.location.search);
    const seed = Number(params.get('seed')) || DEFAULT_SEED;
    this.rng = makeRng(seed);
    this.helpers = makeHelpers(this.rng);
    this.EnemyClass = Enemy;
    this.shotModule = { Shot };

    this.canvas = $('game');
    this.renderer = new Renderer(this.canvas);
    this.input = new Input(this.canvas);
    this.sound = new SoundBank();
    this.director = new WaveDirector(this.helpers);
    this.particles = new ParticlePool();
    this.texts = new FloatingTextPool();

    this.state = 'title';
    this.time = 0;
    this.shake = 0;
    this.best = Number(window.localStorage.getItem(BEST_KEY) || 0);
    this.frozen = params.has('shot'); // staged screenshot: render, don't simulate
    this.resetRunState();
    this.wireButtons();
    this.showTitle();

    if (params.get('shot')) {
      applyShotScene(this, params.get('shot'));
    }

    this.last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (!this.frozen) this.update(dt);
      this.draw();
      this.input.endFrame();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  resetRunState() {
    this.score = 0;
    this.wave = 1;
    this.lives = 3;
    this.combo = 0;
    this.comboTimer = 0;
    this.bestCombo = 0;
    this.kills = 0;
    this.ricochetKills = 0;
    this.enemies = [];
    this.shots = [];
    this.powerUps = [];
    this.particles.items = [];
    this.texts.items = [];
    this.power = { prism: 0, overcharge: 0 };
    this.player = {
      x: ARENA.width / 2,
      y: ARENA.height / 2 + 60,
      aim: -Math.PI / 2,
      fireCooldown: 0,
      invulnerable: 0,
    };
    this.waveBreak = 0;
    this.shake = 0;
  }

  wireButtons() {
    $('btn-start').addEventListener('click', () => {
      this.sound.unlock();
      this.startRun();
    });
    $('btn-resume').addEventListener('click', () => this.togglePause(false));
    $('btn-restart').addEventListener('click', () => {
      this.sound.unlock();
      this.startRun();
    });
    this.canvas.addEventListener('mousedown', () => this.sound.unlock());
  }

  // ---- state changes ----

  showTitle() {
    this.state = 'title';
    $('screen-title').classList.remove('hidden');
    $('screen-over').classList.add('hidden');
    $('screen-pause').classList.add('hidden');
    $('hud').classList.add('hidden');
    $('hud-power').classList.add('hidden');
    $('title-best').textContent = this.best.toLocaleString('en-US');
  }

  startRun() {
    this.resetRunState();
    this.state = 'playing';
    $('screen-title').classList.add('hidden');
    $('screen-over').classList.add('hidden');
    $('screen-pause').classList.add('hidden');
    $('hud').classList.remove('hidden');
    this.director.startWave(1);
    this.showWaveBanner(1);
    this.syncHud();
  }

  endRun() {
    this.state = 'over';
    this.sound.gameOver();
    const isBest = this.score > this.best;
    if (isBest) {
      this.best = this.score;
      window.localStorage.setItem(BEST_KEY, String(this.best));
    }
    $('final-score').textContent = this.score.toLocaleString('en-US');
    $('final-wave').textContent = String(this.wave);
    $('final-combo').textContent = `×${Math.max(1, this.bestCombo)}`;
    $('final-ricochet').textContent = String(this.ricochetKills);
    $('new-best').classList.toggle('hidden', !isBest);
    $('screen-over').classList.remove('hidden');
    $('hud-power').classList.add('hidden');
    $('hud').classList.add('hidden');
  }

  togglePause(force) {
    if (this.state !== 'playing' && this.state !== 'paused') return;
    const toPause = force !== undefined ? force : this.state === 'playing';
    this.state = toPause ? 'paused' : 'playing';
    $('screen-pause').classList.toggle('hidden', !toPause);
  }

  showWaveBanner(n) {
    const banner = $('wave-banner');
    $('wave-banner-text').textContent = `WAVE ${n}`;
    banner.classList.remove('hidden');
    void banner.offsetWidth; // restart the CSS pop animation
    banner.style.animation = 'none';
    void banner.offsetWidth;
    banner.style.animation = '';
    window.setTimeout(() => banner.classList.add('hidden'), 1600);
  }

  showToast(text, ms = 1600) {
    const toast = $('toast');
    toast.textContent = text;
    toast.classList.remove('hidden');
    window.clearTimeout(this._toastTimer);
    this._toastTimer = window.setTimeout(() => toast.classList.add('hidden'), ms);
  }

  // ---- HUD ----

  get multiplier() {
    return Math.max(1, Math.min(COMBO_MAX, this.combo));
  }

  syncHud() {
    $('score-num').textContent = this.score.toLocaleString('en-US');
    $('wave-num').textContent = String(this.wave);
    $('combo-num').textContent = String(this.multiplier);
    $('combo-badge').classList.toggle('hidden', this.multiplier <= 1);
    const pips = $('lives-pips');
    pips.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const pip = document.createElement('span');
      pip.className = `pip${i < this.lives ? '' : ' lost'}`;
      pip.textContent = '◆';
      pips.appendChild(pip);
    }
    const active = [];
    if (this.power.prism > 0) active.push(`◈ PRISM ${Math.ceil(this.power.prism)}s`);
    if (this.power.overcharge > 0) active.push(`⚡ OVERCHARGE ${Math.ceil(this.power.overcharge)}s`);
    const powerEl = $('hud-power');
    powerEl.textContent = active.join('   ·   ');
    powerEl.classList.toggle('hidden', active.length === 0);
  }

  // ---- per-frame update ----

  update(dt) {
    this.time += dt;

    // Global keys, available in every state.
    if (this.input.wasPressed('m')) {
      const muted = this.sound.toggleMute();
      this.showToast(muted ? 'SOUND OFF' : 'SOUND ON', 900);
    }
    if (this.state === 'title' && (this.input.wasPressed('enter') || this.input.wasPressed('mouse'))) {
      this.sound.unlock();
      this.startRun();
      return;
    }
    if (this.state === 'over' && (this.input.wasPressed('r') || this.input.wasPressed('enter'))) {
      this.startRun();
      return;
    }
    if (this.input.wasPressed('p')) this.togglePause();
    if (this.state !== 'playing') return;

    // Timers.
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.power.prism > 0) this.power.prism -= dt;
    if (this.power.overcharge > 0) this.power.overcharge -= dt;
    if (this.player.invulnerable > 0) this.player.invulnerable -= dt;

    this.updatePlayer(dt);
    this.updateShots(dt);
    this.updateEnemies(dt);
    this.updatePowerUps(dt);
    this.particles.update(dt);
    this.texts.update(dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 30);
    this.checkWaveEnd(dt);
    this.syncHud();
  }

  updatePlayer(dt) {
    const p = this.player;
    const mv = this.input.moveVector();
    p.x += mv.x * PLAYER_SPEED * dt;
    p.y += mv.y * PLAYER_SPEED * dt;
    p.x = Math.max(ARENA.left + PLAYER_RADIUS, Math.min(ARENA.right - PLAYER_RADIUS, p.x));
    p.y = Math.max(ARENA.top + PLAYER_RADIUS, Math.min(ARENA.bottom - PLAYER_RADIUS, p.y));
    p.aim = Math.atan2(this.input.mouseY - p.y, this.input.mouseX - p.x);
    p.fireCooldown -= dt;
    if (this.input.firingHeld && p.fireCooldown <= 0) {
      const interval = this.power.overcharge > 0 ? FIRE_INTERVAL_OVERCHARGE : FIRE_INTERVAL;
      p.fireCooldown = interval;
      this.shots.push(...fireVolley(p.x, p.y, p.aim, this.power));
      this.sound.shoot();
    }
  }

  updateShots(dt) {
    for (const s of this.shots) {
      s.update(dt, (shot) => {
        this.sound.bounce(shot.bounces);
        this.particles.sparks(shot.x, shot.y, '#22e6ff', 5);
      });
    }
    this.shots = this.shots.filter((s) => !s.dead);
    // Shots vs enemies.
    for (const s of this.shots) {
      if (s.dead) continue;
      for (const e of this.enemies) {
        const dx = s.x - e.x;
        const dy = s.y - e.y;
        const rr = s.r + e.r;
        if (dx * dx + dy * dy > rr * rr) continue;
        s.dead = true;
        const killed = e.takeHit();
        this.particles.sparks(s.x, s.y, e.color, 6);
        if (killed) this.onEnemyKilled(e, s);
        break;
      }
    }
    this.shots = this.shots.filter((s) => !s.dead);
  }

  onEnemyKilled(e, shot) {
    this.kills += 1;
    const bounced = shot.bounces > 0;
    if (bounced) this.ricochetKills += 1;
    this.combo += 1;
    this.comboTimer = COMBO_WINDOW;
    this.bestCombo = Math.max(this.bestCombo, this.multiplier);
    const points = e.score * shot.payoff * this.multiplier;
    this.score += points;
    const label = bounced ? `+${points.toLocaleString('en-US')} RICOCHET!` : `+${points.toLocaleString('en-US')}`;
    this.texts.add(e.x, e.y - 14, label, bounced ? '#ffc233' : '#eaf6ff', bounced ? 18 : 15);
    this.particles.burst(e.x, e.y, e.color, e.type === 'splitter' ? 26 : 16, 280);
    if (e.type === 'splitter') this.sound.explode();
    else this.sound.pop(this.multiplier);
    if (e.type === 'splitter') {
      // Splitting is the risk of killing one: two drifters take its place.
      for (const off of [-14, 14]) {
        const child = new Enemy('drifter', e.x + off, e.y, this.helpers);
        child.speed = e.speed + 26;
        this.enemies.push(child);
      }
    }
    if (this.helpers.chance(POWERUP_DROP_CHANCE)) {
      this.powerUps.push({
        kind: this.helpers.pick(['prism', 'overcharge']),
        x: e.x,
        y: e.y,
        ttl: POWERUP_TTL,
      });
    }
    this.enemies = this.enemies.filter((other) => other !== e);
  }

  updateEnemies(dt) {
    for (const e of this.director.update(dt)) this.enemies.push(e);
    for (const e of this.enemies) e.update(dt, this.player, this.wave);
    // Enemy touches player: lose a core, combo resets, brief immunity.
    if (this.player.invulnerable <= 0) {
      for (const e of this.enemies) {
        const dx = this.player.x - e.x;
        const dy = this.player.y - e.y;
        const rr = PLAYER_RADIUS + e.r - 2;
        if (dx * dx + dy * dy > rr * rr) continue;
        this.lives -= 1;
        this.combo = 0;
        this.comboTimer = 0;
        this.player.invulnerable = 1.6;
        this.shake = 14;
        this.sound.hurt();
        this.particles.burst(this.player.x, this.player.y, '#ff3df0', 26, 320);
        this.enemies = this.enemies.filter((other) => other !== e);
        if (this.lives <= 0) {
          this.endRun();
          return;
        }
        break;
      }
    }
  }

  updatePowerUps(dt) {
    for (const p of this.powerUps) p.ttl -= dt;
    this.powerUps = this.powerUps.filter((p) => p.ttl > 0);
    for (const p of this.powerUps) {
      const dx = this.player.x - p.x;
      const dy = this.player.y - p.y;
      if (dx * dx + dy * dy > 26 * 26) continue;
      if (p.kind === 'prism') {
        this.power.prism = POWER_DURATION;
        this.showToast('◈ PRISM — TRIPLE SHOT!');
      } else {
        this.power.overcharge = POWER_DURATION;
        this.showToast('⚡ OVERCHARGE — RAPID FIRE!');
      }
      this.sound.power();
      this.particles.burst(p.x, p.y, '#ffc233', 12, 180);
      this.powerUps = this.powerUps.filter((other) => other !== p);
    }
  }

  checkWaveEnd(dt) {
    if (!this.director.done || this.enemies.length > 0) return;
    if (this.waveBreak <= 0) {
      const bonus = 250 * this.wave;
      this.score += bonus;
      this.texts.add(ARENA.width / 2, 200, `WAVE ${this.wave} CLEAR  +${bonus}`, '#ffc233', 22);
      this.sound.waveClear();
      this.waveBreak = 1.8;
    }
    this.waveBreak -= dt;
    if (this.waveBreak <= 0) {
      this.wave += 1;
      this.director.startWave(this.wave);
      this.showWaveBanner(this.wave);
    }
  }

  // ---- drawing ----

  draw() {
    const { ctx } = this.renderer;
    ctx.save();
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }
    this.renderer.drawBackground(this.time);
    this.renderer.drawMirrors(this.time);
    if (this.state !== 'title') {
      this.renderer.drawPowerUps(this.powerUps, this.time);
      this.renderer.drawShots(this.shots);
      this.renderer.drawEnemies(this.enemies, this.time);
      this.renderer.drawParticles(this.particles);
      this.renderer.drawFloatingTexts(this.texts);
      if (this.state === 'playing' || this.state === 'paused') {
        this.renderer.drawPlayer(this.player, this.time);
      }
    }
    ctx.restore();
  }
}

new Game();
