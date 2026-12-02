// Staged scenes for screenshots (the same ?shot= pattern the kit's
// starter uses: ?shot=start | play | over, with ?seed=N).
//
// Every scene is built from the game's real state and rendered by the
// game's real draw code — no mockups, no separate art. `play` stages a
// busy mid-wave moment (wave 3, score on the board, combo live, shots
// mid-flight, a prism power-up on the field); `over` stages the game-over
// screen with a final score; `start` leaves the title screen up.

import { ENEMY_TYPES } from './enemies.js';

export function applyShotScene(game, shot) {
  if (shot === 'start') {
    game.showTitle();
    return;
  }
  if (shot === 'play') {
    game.startRun();
    // Mid-wave-3 action, staged with fixed (seeded) placements.
    game.state = 'playing';
    game.wave = 3;
    game.score = 12450;
    game.combo = 3;
    game.comboTimer = 2.4;
    game.bestCombo = 3;
    game.lives = 3;
    game.ricochetKills = 7;
    game.kills = 21;
    game.director.startWave(3);
    game.director.queue = [];
    const h = game.helpers;
    const spots = [
      ['drifter', 210, 170],
      ['darter', 760, 150],
      ['splitter', 700, 420],
      ['drifter', 300, 470],
      ['darter', 520, 130],
      ['drifter', 830, 330],
      ['splitter', 150, 330],
      ['darter', 620, 500],
    ];
    for (const [type, x, y] of spots) {
      game.enemies.push(new game.EnemyClass(type, x, y, h));
    }
    // A volley already in flight, one of them bounced (gold head).
    const { Shot } = game.shotModule;
    const s1 = new Shot(480, 330, -0.9);
    s1.bounces = 1;
    s1.trail = [
      { x: 480, y: 470 }, { x: 480, y: 430 }, { x: 480, y: 390 }, { x: 480, y: 355 },
    ];
    const s2 = new Shot(430, 300, -2.2);
    s2.trail = [{ x: 380, y: 330 }, { x: 400, y: 318 }, { x: 415, y: 308 }];
    const s3 = new Shot(560, 380, 0.5, 'prism');
    s3.bounces = 2;
    s3.trail = [{ x: 640, y: 430 }, { x: 610, y: 410 }, { x: 585, y: 395 }];
    game.shots.push(s1, s2, s3);
    // A prism pickup waiting on the field, and one burst of sparks.
    game.powerUps.push({ kind: 'prism', x: 700, y: 240, ttl: 12 });
    game.particles.burst(300, 200, ENEMY_TYPES.drifter.color, 14, 200);
    game.texts.add(300, 190, '+400 RICOCHET!', '#ffc233', 17);
    game.texts.add(700, 420, '+150', '#eaf6ff', 15);
    game.player.x = 480;
    game.player.y = 380;
    game.player.aim = -0.9;
    game.power.prism = 4.5;
    // The startRun banner said WAVE 1; the staged wave is 3 — hide it so
    // the shot never shows two different wave numbers at once.
    document.getElementById('wave-banner').classList.add('hidden');
    game.syncHud();
    return;
  }
  if (shot === 'play2') {
    game.startRun();
    // Late-game surge: wave 5, one core left, max combo, overcharge live.
    game.state = 'playing';
    game.wave = 5;
    game.score = 31200;
    game.combo = 5;
    game.comboTimer = 2.8;
    game.bestCombo = 5;
    game.lives = 1;
    game.ricochetKills = 16;
    game.kills = 47;
    game.director.startWave(5);
    game.director.queue = [];
    const h2 = game.helpers;
    const spots2 = [
      ['splitter', 250, 180],
      ['splitter', 720, 180],
      ['darter', 480, 120],
      ['darter', 180, 420],
      ['darter', 800, 460],
      ['drifter', 380, 520],
      ['drifter', 620, 520],
      ['splitter', 480, 300],
    ];
    for (const [type, x, y] of spots2) {
      game.enemies.push(new game.EnemyClass(type, x, y, h2));
    }
    const { Shot: Shot2 } = game.shotModule;
    const a = new Shot2(470, 360, -1.4);
    a.bounces = 2;
    a.trail = [{ x: 470, y: 480 }, { x: 470, y: 440 }, { x: 470, y: 400 }];
    const b = new Shot2(520, 350, -0.4, 'prism');
    b.trail = [{ x: 600, y: 380 }, { x: 560, y: 368 }, { x: 540, y: 358 }];
    game.shots.push(a, b);
    game.powerUps.push({ kind: 'overcharge', x: 250, y: 300, ttl: 12 });
    game.particles.burst(480, 300, ENEMY_TYPES.splitter.color, 20, 240);
    game.texts.add(480, 280, '+600 RICOCHET!', '#ffc233', 18);
    game.player.x = 480;
    game.player.y = 400;
    game.player.aim = -1.4;
    game.power.overcharge = 5.5;
    document.getElementById('wave-banner').classList.add('hidden');
    game.syncHud();
    return;
  }
  if (shot === 'over') {
    game.startRun();
    game.state = 'playing';
    game.score = 24800;
    game.wave = 7;
    game.bestCombo = 5;
    game.combo = 5;
    game.kills = 64;
    game.ricochetKills = 19;
    game.lives = 0;
    game.endRun(true);
    return;
  }
}
