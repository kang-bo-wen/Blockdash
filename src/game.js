import './style.css';
import { sceneArt, overlapsCoral, paintBackdrop, paintObstacle, paintPickup } from './scenes.js';
import { lobbyPulse, playSound, saveSettings, setRunMusic, settings, startMusic, unlockMusicFilter } from './audio.js';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const ui = {
  hud: document.querySelector('#hud'), start: document.querySelector('#startPanel'), over: document.querySelector('#gameOverPanel'),
  score: document.querySelector('#score'), best: document.querySelector('#best'), countdown: document.querySelector('#countdown'),
  characterEntry: document.querySelector('#characterEntry'), characterFocus: document.querySelector('#characterFocus'),
  focusedName: document.querySelector('#focusedName'),
  final: document.querySelector('#finalScore'), newBest: document.querySelector('#newBest'), dash: document.querySelector('#dashText'),
  settings: document.querySelector('#settingsScreen'),
  boot: document.querySelector('#boot')
};

const difficulties = {
  normal: {
    gravity: 1680, brake: 1575, fallLimit: 505, spawnMin: .39, spawnMax: .66, clearance: .13,
    patterns: ['split', 'stairs', 'scatter', 'burst'], startSpeed: 435, maxSpeed: 605,
    acceleration: 4.2, opening: 1.05, recovery: .12, routeShift: .16, bestKey: 'blockdash-best-hard'
  },
  advanced: {
    gravity: 1850, brake: 1425, fallLimit: 535, spawnMin: .32, spawnMax: .54, clearance: .095,
    patterns: ['stairs', 'scatter', 'burst', 'pinch', 'pinch'], startSpeed: 530, maxSpeed: 745,
    acceleration: 5.5, opening: .9, recovery: .09, routeShift: .20, bestKey: 'blockdash-best-hard-v2'
  }
};
difficulties.hard = { ...difficulties.advanced, combat: true, bestKey: 'blockdash-best-combat' };
difficulties.sky = { ...difficulties.advanced, bestKey: 'blockdash-best-sky' };
difficulties.deep = { ...difficulties.advanced, bestKey: 'blockdash-best-deep' };
// Each pair gives the arrival offset in seconds and the side of the clear space.
const obstaclePatterns = {
  split: [[0, 1], [.12, -1]],
  stairs: [[0, 1], [.13, 1], [.27, 1]],
  scatter: [[0, 1], [.065, -1], [.23, -1]],
  burst: [[0, 1], [.06, -1], [.17, 1], [.245, -1]],
  pinch: [[0, 1], [.035, -1], [.18, -1]]
};
const characters = {
  gg: { name: 'GG', color: '#ffd84a', width: 32, height: 23, hp: 100, spike: 20, hit: 20, capacity: 3, chargeRate: 1, heal: 0, speed: 1, turn: 1 },
  kg: { name: 'KG', color: '#58aaff', width: 23, height: 23, hp: 80, spike: 30, hit: 30, capacity: 5, chargeRate: 1.5, heal: 10, speed: 1.15, turn: 1.3 },
  lg: { name: 'LG', color: '#77df87', width: 21, height: 36, hp: 200, spike: 10, hit: 40, capacity: 0, chargeRate: 0, heal: 0, speed: 1, turn: .78 }
};
const characterKeys = Object.keys(characters);
let characterIndex = 0;
let focusAmount = 0;
let characterFocused = false;
let swapTime = 0;
const SWAP_TIME = .29;
const BLOOD_DASH_COST = 10;
const BLOOD_DASH_COOLDOWN = 1.2;
const DASH_FREEZE_SECONDS = .09;
const CHARGE_FALL_FRACTION = .4;
const SPIKE_HEIGHT = 14;
const SPIKE_DAMAGE_INTERVAL = 1;
const IMPACT_SHAKE_DURATION = .24;
const COIN_REWARD = 5;
const COIN_POP_DURATION = .55;
const HEART_HEAL = 10;
const ENEMY_HP = 200;
const MISSILE_DAMAGE = 100;
const BLAST_RADIUS = 120;
const game = {
  mode: 'menu', time: 0, score: 0, best: 0, charges: 0, countdown: 0, difficulty: difficulties.normal,
  speed: 300, spawnTimer: 0, routeHeight: .5, lastPattern: '', coinTimer: 0, shake: 0, flash: 0,
  dashFreeze: 0, dashTimer: 0, dashCooldown: 0,
  obstacles: [], coins: [], hearts: [], notices: [], particles: [], trails: [], stars: [], lift: false,
  heartTimer: 0, enemy: null, bullets: [], missiles: [], blasts: []
};
const player = {
  x: 0, y: 0, vy: 0, width: 32, height: 23, fallDistance: 0, squash: 0,
  character: characters.gg, hp: characters.gg.hp, hurt: 0, impactShake: 0, nextSpikeHitAt: null, healthReveal: 0
};
const liftKeys = new Set();
let W = 0, H = 0, dpr = 1, floorY = 0, ceilingY = 0, verticalScale = 1, last = performance.now();
const app = document.querySelector('#app');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const city = document.createElement('canvas');
let scene = 'advanced';
let lobbyTime = 0;
let pilotTimer = 0;
let handoff = 0;
const HANDOFF_TIME = .85;
const COUNTDOWN_TIME = 3;
const autopilot = () => game.mode === 'menu' || game.mode === 'handoff';
const lobbyX = () => W * .765;
const runX = () => Math.max(90, W * .22);

function drawTitle() {
  const letters = {
    B: [30, 17, 17, 30, 17, 17, 30],
    L: [16, 16, 16, 16, 16, 16, 31],
    O: [14, 17, 17, 17, 17, 17, 14],
    C: [15, 16, 16, 16, 16, 16, 15],
    K: [17, 18, 20, 24, 20, 18, 17],
    D: [30, 17, 17, 17, 17, 17, 30],
    A: [14, 17, 17, 31, 17, 17, 17],
    S: [15, 16, 16, 14, 1, 1, 30],
    H: [17, 17, 17, 31, 17, 17, 17]
  };
  const art = document.querySelector('#titleArt').getContext('2d');
  for (const [word, y, color, shadow] of [['BLOCK', 0, '#f5efff', '#643c9b'], ['DASH', 8, '#70f6f1', '#375584']]) {
    for (const [index, letter] of [...word].entries()) {
      letters[letter].forEach((row, line) => {
        for (let col = 0; col < 5; col++) {
          if (!(row & (16 >> col))) continue;
          art.fillStyle = shadow;
          art.fillRect(index * 6 + col + 1, y + line + 1, 1, 1);
          art.fillStyle = color;
          art.fillRect(index * 6 + col, y + line, 1, 1);
        }
      });
    }
  }
}

function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  W = innerWidth; H = innerHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const previousCeiling = ceilingY;
  const previousHeight = floorY - ceilingY;
  const previousScale = verticalScale;
  const previousChargeDistance = chargeDistance();
  ceilingY = Math.max(96, H * .17); floorY = H - Math.max(38, H * .14);
  const arenaHeight = floorY - ceilingY;
  verticalScale = Math.max(.1, Math.min(1.2, arenaHeight / 490));
  sizePlayer();
  player.x = game.mode === 'menu' ? lobbyX() : runX();
  if (['playing', 'menu', 'handoff'].includes(game.mode) && previousHeight > 0) {
    const remapY = y => ceilingY + (y - previousCeiling) * arenaHeight / previousHeight;
    player.y = remapY(player.y);
    player.vy *= verticalScale / previousScale;
    player.fallDistance *= chargeDistance() / previousChargeDistance;
    for (const obstacle of game.obstacles) {
      obstacle.y = remapY(obstacle.y);
      obstacle.width *= verticalScale / previousScale;
      obstacle.height *= verticalScale / previousScale;
    }
    for (const item of [...game.coins, ...game.hearts, ...game.bullets, ...game.missiles, ...game.blasts, ...game.notices]) item.y = remapY(item.y);
    if (game.enemy) game.enemy.y = remapY(game.enemy.y);
    game.trails = [];
  } else {
    player.y = (ceilingY + floorY) / 2;
  }
  makeStars();
  buildCity();
}

function makeStars() {
  const count = Math.floor(W * H / 12500);
  game.stars = Array.from({ length: count }, (_, i) => ({ x: (i * 139.7) % W, y: ceilingY + ((i * 83.1) % Math.max(1, floorY - ceilingY)), a: .08 + (i % 5) * .025, s: i % 7 === 0 ? 2 : 1 }));
}

function prepareRound() {
  const selected = document.querySelector('input[name="difficulty"]:checked');
  game.difficulty = difficulties[selected.value];
  if (scene !== selected.value) {
    scene = selected.value;
    buildCity();
  }
  app.dataset.difficulty = selected.value;
  selectCharacter(characterKeys[characterIndex]);
  game.best = Number(localStorage.getItem(game.difficulty.bestKey)) || 0;
  game.countdown = 3; game.time = 0; game.score = 0; game.charges = 0;
  game.speed = game.difficulty.startSpeed * player.character.speed; game.spawnTimer = .18; game.coinTimer = .85;
  game.routeHeight = .5;
  game.lastPattern = '';
  game.obstacles = []; game.coins = []; game.particles = []; game.trails = [];
  game.hearts = []; game.notices = []; game.heartTimer = 5 + Math.random() * 2;
  game.enemy = null; game.bullets = []; game.missiles = []; game.blasts = [];
  game.dashFreeze = 0; game.dashTimer = 0; game.dashCooldown = 0; game.shake = 0; game.flash = 0;
  game.lift = liftKeys.size > 0;
  player.y = (ceilingY + floorY) / 2; player.vy = 0; player.fallDistance = 0; player.squash = 0;
  ui.dash.classList.remove('fire');
}

function startDemo() {
  game.mode = 'menu';
  prepareRound();
  player.x = lobbyX();
  game.lift = false;
  pilotTimer = 0;
  seedOpening();
}

function reset() {
  if (characterFocused) return;
  if (game.mode !== 'menu' && game.mode !== 'over') return;
  unlockMusicFilter();
  setRunMusic(true);
  app.style.removeProperty('--lobby-jolt-x');
  app.style.removeProperty('--lobby-jolt-y');
  const fromLobby = game.mode === 'menu';
  if (!fromLobby) {
    prepareRound();
    player.x = runX();
    seedOpening();
  }
  game.mode = 'handoff';
  game.countdown = COUNTDOWN_TIME;
  handoff = fromLobby && !reducedMotion.matches ? 0 : 1;
  game.dashFreeze = 0;
  pilotTimer = 0;
  app.dataset.scene = 'handoff';
  ui.start.inert = true;
  ui.over.classList.add('hidden');
  ui.hud.classList.add('hidden');
  ui.characterEntry.classList.add('hidden');
  ui.countdown.classList.remove('hidden');
  updateCountdown(COUNTDOWN_TIME);
}

function advanceHandoff(dt) {
  handoff = Math.min(1, handoff + dt / HANDOFF_TIME);
  const blend = handoff * handoff * (3 - 2 * handoff);
  const x = lobbyX() + (runX() - lobbyX()) * blend;
  const shift = x - player.x;
  for (const item of [...game.obstacles, ...game.coins, ...game.hearts, ...game.trails, ...game.particles, ...game.notices, ...game.bullets, ...game.missiles, ...game.blasts]) item.x += shift;
  if (game.enemy) game.enemy.x += shift;
  player.x = x;
  if (handoff === 1) ui.start.classList.add('hidden');
}

function takeControl() {
  game.mode = 'playing';
  game.score = 0;
  game.charges = 0;
  game.dashCooldown = 0;
  player.hp = player.character.hp;
  game.lift = liftKeys.size > 0;
  player.fallDistance = 0;
  app.dataset.scene = 'run';
  ui.countdown.classList.add('hidden');
  ui.hud.classList.remove('hidden');
  updateHud();
  playSound('go');
}

function sizePlayer() {
  const scale = Math.max(.58, verticalScale);
  player.width = player.character.width * scale;
  player.height = player.character.height * scale;
}

function selectCharacter(key) {
  const character = characters[key];
  player.character = character;
  player.hp = character.hp;
  player.hurt = 0;
  player.healthReveal = 0;
  player.impactShake = 0;
  player.nextSpikeHitAt = null;
  sizePlayer();
  ui.characterEntry.style.color = character.color;
  ui.focusedName.textContent = character.name;
  ui.characterFocus.style.setProperty('--character-color', character.color);
}

function openCharacterFocus(moveFocus = false) {
  if (characterFocused || game.mode !== 'menu' || ui.settings.open || app.inert) return;
  characterFocused = true;
  app.classList.add('selecting-character');
  ui.start.inert = true;
  document.querySelector('.topbar').inert = true;
  ui.characterEntry.inert = true;
  ui.characterFocus.inert = false;
  if (moveFocus) document.querySelector('#characterNext').focus({ preventScroll: true });
}

function closeCharacterFocus() {
  characterFocused = false;
  app.classList.remove('selecting-character');
  ui.start.inert = false;
  document.querySelector('.topbar').inert = false;
  ui.characterEntry.inert = false;
  ui.characterFocus.inert = true;
  ui.characterEntry.focus({ preventScroll: true });
}

function cycleCharacter(direction) {
  if (!characterFocused) return;
  characterIndex = (characterIndex + direction + characterKeys.length) % characterKeys.length;
  selectCharacter(characterKeys[characterIndex]);
  game.charges = 0;
  player.fallDistance = 0;
  pilotTimer = 0;
  swapTime = reducedMotion.matches ? 0 : SWAP_TIME;
}

function updateCountdown(seconds) {
  const label = String(seconds);
  if (ui.countdown.textContent === label) return;
  ui.countdown.textContent = label;
  ui.countdown.classList.remove('beat');
  void ui.countdown.offsetWidth;
  ui.countdown.classList.add('beat');
  playSound('tick');
}

function gameOver() {
  if (game.mode !== 'playing') return;
  game.mode = 'over'; game.lift = false; game.shake = 14; game.flash = 1;
  setRunMusic(false);
  burst(player.x, player.y, '#ff4f55', 32, 330);
  const previous = game.best; game.best = Math.max(game.best, Math.floor(game.score));
  localStorage.setItem(game.difficulty.bestKey, game.best);
  ui.final.textContent = Math.floor(game.score); ui.newBest.classList.toggle('hidden', game.best <= previous);
  setTimeout(() => {
    ui.hud.classList.add('hidden');
    ui.over.classList.remove('hidden');
    document.querySelector('#retryBtn').focus();
  }, 450);
  playSound('over');
}

function spawnObstacleGroup(x) {
  const { spawnMin, spawnMax, patterns, clearance, recovery, routeShift } = game.difficulty;
  const choices = Math.random() < .8 ? patterns.filter(pattern => pattern !== game.lastPattern) : patterns;
  const name = choices[Math.floor(Math.random() * choices.length)];
  game.lastPattern = name;
  const side = Math.random() < .5 ? -1 : 1;
  const top = ceilingY + SPIKE_HEIGHT + 2;
  const bottom = floorY - SPIKE_HEIGHT - 2;
  const height = bottom - top;
  const gap = Math.max(height * clearance, player.height * .85) + 5;
  const stairAway = name === 'stairs' && Math.random() < .5;
  let groupEnd = x;
  for (const [time, patternSide] of obstaclePatterns[name]) {
    const direction = side * patternSide;
    const edge = top + height * game.routeHeight + direction * gap;
    const available = direction < 0 ? edge - top : bottom - edge;
    if (available < 12) continue;
    const pinch = name === 'pinch' && time < .1;
    const blockHeight = pinch
      ? available * (.58 + Math.random() * .29)
      : Math.min(available, (30 + Math.random() * 92) * verticalScale);
    const width = (26 + Math.random() * 62 + (pinch ? 20 : 0)) * verticalScale;
    const blockX = x + game.speed * (time ? time + (Math.random() - .5) * .04 : 0);
    let position = Math.random() ** 2;
    if (pinch) position *= .16;
    if (name === 'stairs') {
      const step = time / .27;
      position = (stairAway ? step : 1 - step) * .68 + position * .17;
    }
    const y = edge + direction * (blockHeight / 2 + position * (available - blockHeight));
    const overlaps = game.obstacles.some(block =>
      blockX < block.x + block.width + 4 && blockX + width + 4 > block.x &&
      Math.abs(y - block.y) < (blockHeight + block.height) / 2 + 4
    );
    if (overlaps) continue;
    game.obstacles.push({ x: blockX, y, width, height: blockHeight, passed: false });
    groupEnd = Math.max(groupEnd, blockX + width);
  }

  const pause = Math.random() < recovery ? .17 + Math.random() * .26 : 0;
  const interval = Math.max(
    spawnMin + Math.random() * (spawnMax - spawnMin),
    (groupEnd - x + player.width + 12) / game.speed + .12
  ) + pause;
  // Limit how far consecutive openings shift, especially with little recovery time.
  const shift = Math.min(routeShift, interval * .31, 1.8 * (gap - player.height * .45) / Math.max(1, height));
  let target = .24 + Math.random() * .52;
  if (game.difficulty.routeShift === difficulties.advanced.routeShift) {
    const towardTop = Math.random() < game.routeHeight;
    target = towardTop ? .24 + Math.random() * .14 : .62 + Math.random() * .14;
  }
  game.routeHeight += Math.max(-shift, Math.min(shift, target - game.routeHeight));
  return interval;
}

function seedOpening() {
  const spawnEdge = W + 28;
  let x = Math.min(spawnEdge, player.x + game.speed * game.difficulty.opening);
  while (x < spawnEdge) {
    x += game.speed * spawnObstacleGroup(x);
  }
  game.spawnTimer = (x - spawnEdge) / game.speed;
}

function spawnPickup(items, r) {
  const y = ceilingY + 48 + Math.random() * Math.max(1, floorY - ceilingY - 96);
  const x = W + 30;
  const blocked = game.obstacles.some(o => x + r >= o.x && x - r <= o.x + o.width && Math.abs(y - o.y) <= o.height / 2 + r);
  const occupied = [...game.coins, ...game.hearts].some(item => Math.hypot(item.x - x, item.y - y) < item.r + r + 8);
  if (blocked || occupied) return false;
  items.push({ x, y, r, spin: Math.random() * Math.PI });
  return true;
}

function updatePickups(dt, halfWidth, halfHeight) {
  game.coinTimer -= dt;
  game.heartTimer -= dt;
  if (game.coinTimer <= 0) game.coinTimer = spawnPickup(game.coins, 13) ? .55 + Math.random() * .63 : .22;
  if (game.heartTimer <= 0) game.heartTimer = spawnPickup(game.hearts, 15) ? 5.5 + Math.random() * 3 : .48;

  for (const [items, heart] of [[game.coins, false], [game.hearts, true]]) {
    for (const item of items) {
      item.x -= game.speed * dt;
      item.spin += dt * 8;
      const dx = Math.max(0, Math.abs(item.x - player.x) - halfWidth);
      const dy = Math.max(0, Math.abs(item.y - player.y) - halfHeight);
      if (Math.hypot(dx, dy) >= item.r) continue;
      item.taken = true;
      const color = heart ? sceneArt[scene].heart : sceneArt[scene].coin;
      burst(item.x, item.y, color, heart ? 23 : 16, heart ? 215 : 190);
      burst(item.x, item.y, '#fff6dc', heart ? 9 : 7, 130);
      if (heart) {
        const healed = Math.min(HEART_HEAL, player.character.hp - player.hp);
        player.hp += healed;
        if (healed) player.healthReveal = 1;
        notice(healed ? `+${healed} HP` : 'FULL HP', color, item.x, item.y, .8, 'heart');
        runSound('heal');
      } else {
        game.score += COIN_REWARD;
        notice(`+${COIN_REWARD}`, color, item.x, item.y, .68, 'coin');
        updateHud();
        runSound('coin');
      }
    }
  }
  game.coins = game.coins.filter(item => item.x > -30 && !item.taken);
  game.hearts = game.hearts.filter(item => item.x > -30 && !item.taken);
}

function notice(text, color, x = player.x, y = player.y, duration = COIN_POP_DURATION, pickup) {
  game.notices.push({ text, color, x, y, life: duration, duration, pickup });
}

function canDash() {
  if (game.dashFreeze > 0 || game.dashTimer > 0) return false;
  if (game.mode !== 'playing' && !autopilot()) return false;
  return player.character.capacity
    ? game.charges > 0
    : player.hp > BLOOD_DASH_COST && game.dashCooldown <= 0;
}

function dash() {
  if (!canDash()) return;
  if (player.character.capacity) game.charges--;
  else player.hp -= BLOOD_DASH_COST;
  game.dashFreeze = DASH_FREEZE_SECONDS;
  ui.dash.classList.remove('fire');
  void ui.dash.offsetWidth;
  ui.dash.classList.add('fire');
  runSound('windup');
}

const dashDistance = () => Math.min(345, W * .33);

function shatterDashObstacles(distance) {
  const end = player.x + distance;
  let shattered = 0;
  game.obstacles = game.obstacles.filter(block => {
    const crossesFullWidth = block.x >= player.x && block.x + block.width <= end;
    const overlapsHeight = Math.abs(player.y - block.y) < block.height / 2 + player.height * .45;
    if (!crossesFullWidth || !overlapsHeight) return true;
    const x = Math.max(12, block.x + block.width / 2 - distance);
    burst(x, block.y, sceneArt[scene].debris, 16, 235);
    burst(x, block.y, sceneArt[scene].accent, 9, 175);
    shattered++;
    return false;
  });
  if (shattered) {
    game.score += shattered * 10;
    runSound('dashBreak');
  }
  return shattered;
}

function launchDash() {
  game.dashTimer = .31;
  if (!player.character.capacity) game.dashCooldown = BLOOD_DASH_COOLDOWN;
  player.vy = (game.lift ? player.vy : Math.max(0, player.vy)) * .28;
  player.squash = 1;
  const shift = dashDistance();
  const shattered = shatterDashObstacles(shift);
  game.shake = shattered ? 25 : 18;
  game.flash = shattered ? .86 : .68;
  for (const o of game.obstacles) o.x -= shift;
  for (const c of game.coins) c.x -= shift;
  for (const heart of game.hearts) heart.x -= shift;
  game.score += 8; updateHud();
  burst(player.x - 8, player.y, '#70f6f1', 18, 280);
  burst(player.x - 13, player.y, '#bd78fb', 9, 220);
  runSound('dash');
}

function runSound(name) {
  if (!autopilot()) playSound(name);
}

function flightStep(vy, lift, dt) {
  const { gravity, brake, fallLimit } = game.difficulty;
  if (lift) {
    const braking = brake * verticalScale * player.character.turn;
    const brakingTime = Math.min(dt, Math.max(0, vy) / braking);
    const afterBraking = vy - braking * brakingTime;
    const risingTime = dt - brakingTime;
    const velocity = Math.max(-340 * verticalScale, afterBraking - 1700 * verticalScale * player.character.turn * risingTime);
    const distance = (vy + afterBraking) / 2 * brakingTime + (afterBraking + velocity) / 2 * risingTime;
    return { distance, velocity };
  }
  const velocity = Math.min(fallLimit * verticalScale, vy + gravity * verticalScale * dt);
  return { velocity, distance: (vy + velocity) / 2 * dt };
}

function fireMissile() {
  if (game.mode !== 'playing' || !game.difficulty.combat || game.charges < 1 || game.dashFreeze > 0) return;
  game.charges--;
  game.missiles.push({ x: player.x + player.width / 2 + 12, y: player.y });
  burst(player.x + player.width / 2, player.y, '#ffd176', 8, 110);
  runSound('missile');
}

function explode(x, y, directHit) {
  const radius = BLAST_RADIUS * Math.max(.65, verticalScale);
  game.blasts.push({ x, y, radius, life: .43 });
  game.shake = Math.max(game.shake, 19);
  game.flash = Math.max(game.flash, .85);
  burst(x, y, '#ff9f57', 30, 345);
  burst(x, y, '#fff1a2', 20, 260);
  const enemy = game.enemy;
  if (enemy && enemy.hp > 0) {
    const distance = Math.hypot(enemy.x - x, enemy.y - y);
    const damage = directHit ? MISSILE_DAMAGE : Math.round(MISSILE_DAMAGE * Math.max(0, 1 - distance / radius));
    if (damage) {
      enemy.hp = Math.max(0, enemy.hp - damage);
      enemy.hurt = .35;
      notice(`−${damage}`, '#ffad84', enemy.x, enemy.y - 12);
      if (!enemy.hp) {
        burst(enemy.x, enemy.y, '#ff4f69', 35, 260);
        notice('ENEMY DOWN', '#ffad84', enemy.x, enemy.y, 1.15);
      }
    }
  }
  runSound('explosion');
}

function updateCombat(dt) {
  const size = 28 * Math.max(.68, verticalScale);
  const gap = Math.min(330, W * .31);
  if (!game.enemy) {
    game.enemy = { x: player.x + gap, y: (ceilingY + floorY) / 2, size, hp: ENEMY_HP, shot: 1.8, hurt: 0 };
  }
  const enemy = game.enemy;
  enemy.size = size;
  if (enemy.hp > 0) {
    const targetX = Math.max(player.x + 78, Math.min(W - size, player.x + gap));
    enemy.x += (targetX - enemy.x) * Math.min(1, dt * 3);
    const middle = (ceilingY + floorY) / 2;
    const hoverY = middle + Math.sin(game.time * 1.37) * (floorY - ceilingY) * .29;
    const nearby = game.obstacles.filter(block => block.x < enemy.x + 90 && block.x + block.width > enemy.x - size);
    const choices = [hoverY, player.y, ceilingY + (floorY - ceilingY) * .24, ceilingY + (floorY - ceilingY) * .76];
    const penalty = y => nearby.reduce((cost, block) =>
      cost + (Math.abs(block.y - y) < block.height / 2 + size ? 180 : 0), Math.abs(y - hoverY));
    const targetY = choices.reduce((best, y) => penalty(y) < penalty(best) ? y : best);
    const bound = SPIKE_HEIGHT + size;
    enemy.y += Math.max(-205 * dt, Math.min(205 * dt, (targetY - enemy.y) * dt * 4));
    enemy.y = Math.max(ceilingY + bound, Math.min(floorY - bound, enemy.y));
    enemy.hurt = Math.max(0, enemy.hurt - dt);
    enemy.shot -= dt;
    if (enemy.shot <= 0) {
      const angle = Math.atan2(player.y - enemy.y, player.x - enemy.x);
      game.bullets.push({ x: enemy.x - size / 2, y: enemy.y, vx: Math.cos(angle) * 405, vy: Math.sin(angle) * 405 });
      enemy.shot = 2.15 + Math.random() * .75;
      runSound('enemyShot');
    }
  }

  for (const shot of game.bullets) {
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    if (game.dashTimer <= 0 && Math.abs(shot.x - player.x) < player.width * .45 + 5 &&
        Math.abs(shot.y - player.y) < player.height * .45 + 5) {
      shot.spent = true;
      takeDamage(player.character.hit);
      if (game.mode === 'over') break;
    }
  }
  game.bullets = game.bullets.filter(shot => !shot.spent && shot.x > -30 && shot.y > ceilingY && shot.y < floorY);

  for (const missile of game.missiles) {
    const nextX = missile.x + 720 * dt;
    let hitX = Infinity;
    let obstacle;
    for (const block of game.obstacles) {
      if (block.destroyed || Math.abs(missile.y - block.y) > block.height / 2 + 8) continue;
      const near = block.x - 16;
      if (near <= nextX && block.x + block.width + 16 >= missile.x && near < hitX) {
        obstacle = block;
        hitX = near;
      }
    }
    const enemyEdge = enemy.x - size / 2 - 16;
    const directHit = enemy.hp > 0 && Math.abs(missile.y - enemy.y) <= size / 2 + 8 &&
      enemyEdge <= nextX && enemy.x + size / 2 + 16 >= missile.x && enemyEdge < hitX;
    if (directHit || obstacle) {
      missile.spent = true;
      if (!directHit) {
        obstacle.destroyed = true;
        burst(obstacle.x + obstacle.width / 2, obstacle.y, '#c6b5eb', 18, 220);
      }
      const centerX = directHit ? enemy.x : obstacle.x + obstacle.width / 2;
      explode(centerX, directHit ? enemy.y : missile.y, directHit);
    } else {
      missile.x = nextX;
    }
  }
  game.missiles = game.missiles.filter(missile => !missile.spent && missile.x < W + 70);
}

function update(dt) {
  if (game.dashFreeze > 0) {
    game.dashFreeze = Math.max(0, game.dashFreeze - dt);
    if (game.dashFreeze === 0) launchDash();
    return;
  }
  game.shake = Math.max(0, game.shake - dt * 28);
  game.flash = Math.max(0, game.flash - dt * 3.5);
  player.impactShake = Math.max(0, player.impactShake - dt);
  if (game.mode !== 'playing' && !autopilot()) { updateParticles(dt); return; }
  game.time += dt;
  const { startSpeed, maxSpeed, acceleration } = game.difficulty;
  const character = player.character;
  game.speed = Math.min(maxSpeed, startSpeed + game.time * acceleration) * character.speed;
  const flight = flightStep(player.vy, game.lift, dt);
  let fallStep = game.lift ? 0 : flight.distance;
  player.vy = flight.velocity;
  player.y += flight.distance;
  player.squash = Math.max(0, player.squash - dt * 5);
  game.dashTimer = Math.max(0, game.dashTimer - dt);
  game.dashCooldown = Math.max(0, game.dashCooldown - dt);
  player.hurt = Math.max(0, player.hurt - dt);
  player.healthReveal = Math.max(0, player.healthReveal - dt);

  const halfWidth = player.width * .45;
  const halfHeight = player.height * .45;
  const top = ceilingY + SPIKE_HEIGHT + halfHeight;
  const bottom = Math.max(top, floorY - SPIKE_HEIGHT - halfHeight);
  const onSpikes = player.y <= top || player.y >= bottom;
  if (onSpikes) {
    player.y = Math.max(top, Math.min(bottom, player.y));
    player.vy = 0;
    fallStep = 0;
    if (player.nextSpikeHitAt === null || game.time + 1e-9 >= player.nextSpikeHitAt) {
      player.nextSpikeHitAt = (player.nextSpikeHitAt ?? game.time) + SPIKE_DAMAGE_INTERVAL;
      takeDamage(character.spike);
      if (game.mode === 'over') return;
    }
  } else {
    player.nextSpikeHitAt = null;
  }

  const dashing = game.dashTimer > 0;
  const level = player.character.capacity ? game.charges : Number(canDash());
  const trailLife = dashing ? .28 : .13 + level * .048;
  game.trails.push({ x: player.x - player.width / 2, y: player.y, life: trailLife, max: trailLife, dash: dashing, level });
  if (game.trails.length > 36) game.trails.shift();
  for (const t of game.trails) t.life -= dt;

  game.spawnTimer -= dt;
  if (game.spawnTimer <= 0) {
    game.spawnTimer += spawnObstacleGroup(W + 28);
  }

  for (const o of game.obstacles) {
    o.x -= game.speed * dt;
    if (game.dashTimer <= 0 && !o.hit && overlapsObstacle(o, halfWidth, halfHeight)) {
      o.hit = true;
      takeDamage(character.hit);
      if (game.mode === 'over') return;
    }
    if (!o.passed && o.x + o.width < player.x - halfWidth) {
      o.passed = true;
      game.score += 10;
      updateHud();
      runSound('pass');
    }
  }
  if (fallStep > 0 && character.capacity) {
    const threshold = chargeDistance();
    player.fallDistance += fallStep;
    if (player.fallDistance >= threshold) {
      player.fallDistance -= threshold;
      const previous = game.charges;
      game.charges = Math.min(character.capacity, game.charges + 1);
      player.hp = Math.min(character.hp, player.hp + character.heal);
      if (game.charges > previous) {
        const full = game.charges === character.capacity;
        notice(full ? 'SUPER CHARGE' : `CHARGE LV.${game.charges}`, full ? '#ffd76a' : '#7df9fa',
          player.x + player.width, player.y, full ? 1.35 : .83);
        burst(player.x, player.y, full ? '#ffcb56' : '#82ffff', full ? 22 : 9, full ? 180 : 115);
        runSound(full ? 'superCharge' : 'charge');
      }
    }
  }
  updatePickups(dt, halfWidth, halfHeight);
  if (game.difficulty.combat) updateCombat(dt);
  game.obstacles = game.obstacles.filter(o => !o.destroyed && o.x + o.width > -60);

  updateParticles(dt);
}

function overlapsObstacle(obstacle, halfWidth, halfHeight) {
  const dx = Math.max(0, obstacle.x - player.x, player.x - obstacle.x - obstacle.width);
  const dy = Math.max(0, Math.abs(player.y - obstacle.y) - obstacle.height / 2);
  if (scene === 'deep') {
    return dx <= halfWidth && dy <= halfHeight &&
      overlapsCoral(obstacle, player.x, player.y, halfWidth, halfHeight);
  }
  if (player.character === characters.lg) {
    return (dx / halfWidth) ** 2 + (dy / halfHeight) ** 2 <= 1;
  }
  return dx <= halfWidth && dy <= halfHeight;
}

function takeDamage(amount) {
  if (!autopilot()) player.hp = Math.max(0, player.hp - amount);
  player.hurt = .32;
  player.healthReveal = 1.25;
  player.impactShake = IMPACT_SHAKE_DURATION;
  burst(player.x, player.y, '#ff646b', 14, 190);
  runSound('hurt');
  if (player.hp === 0) {
    gameOver();
  }
}
function updateParticles(dt) {
  for (const p of game.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .96; p.vy += 310 * dt; p.life -= dt; }
  game.particles = game.particles.filter(p => p.life > 0);
  for (const pop of game.notices) pop.life -= dt;
  game.notices = game.notices.filter(pop => pop.life > 0);
  for (const blast of game.blasts) blast.life -= dt;
  game.blasts = game.blasts.filter(blast => blast.life > 0);
}

function burst(x, y, color, count, power) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2, v = power * (.3 + Math.random() * .7);
    game.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: .25 + Math.random() * .45, max: .7, color, size: 2 + Math.random() * 5 });
  }
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  const demo = game.mode === 'menu';
  const focus = demo ? focusAmount : 0;
  const front = demo ? 1 - focus : game.mode === 'handoff' ? 1 - handoff : 0;
  const motion = settings.motion && !reducedMotion.matches;
  const beat = demo && motion ? lobbyPulse(lobbyTime) : 0;
  const frozen = game.dashFreeze > 0;
  const shake = frozen || !motion ? 0 : game.shake;
  const impact = frozen || !motion ? 0 : player.impactShake / IMPACT_SHAKE_DURATION;
  const phase = (1 - impact) * Math.PI * 7;
  const amplitude = Math.min(15, W * .025) * impact ** 2;
  const recoil = motion ? (game.dashTimer / .31) ** 2 * 17 : 0;
  const sx = -recoil - Math.cos(phase) * amplitude + Math.sin(lobbyTime * 58) * beat * 2.7 + (shake ? (Math.random() - .5) * shake : 0);
  const sy = Math.sin(phase + .6) * amplitude * .55 + Math.cos(lobbyTime * 47) * beat * 1.7 + (shake ? (Math.random() - .5) * shake * .6 : 0);
  const zoom = 1 + focus * (reducedMotion.matches ? .65 : 1.65);
  const screenX = (player.x + sx) * (1 - focus) + W * .5 * focus;
  const screenY = (player.y + sy) * (1 - focus) + H * .5 * focus;
  if (ui.dash.classList.contains('fire')) {
    const inset = SPIKE_HEIGHT + 28;
    const y = Math.max(ceilingY + inset, Math.min(floorY - inset, player.y));
    ui.dash.style.left = `${Math.round(screenX + (player.width * .85 + 20) * zoom)}px`;
    ui.dash.style.top = `${Math.round(screenY + (y - player.y) * zoom)}px`;
  }
  drawBackground(sx, sy, front, focus);
  ctx.save();
  ctx.translate(screenX - player.x * zoom, screenY - player.y * zoom);
  ctx.scale(zoom, zoom);
  drawBounds(); drawCoins(); drawHearts(); drawObstacles(); drawTrails(); drawCombat(); drawParticles(); drawNotices();
  if (motion && game.dashTimer > 0) drawDashStreaks();
  drawPlayer();
  if (player.healthReveal > 0 && game.mode === 'playing') {
    drawHealth(player.x, player.y - player.height / 2 - 12, player.hp / player.character.hp, Math.min(1, player.healthReveal * 3));
  }
  ctx.restore();
  if (front) {
    const shade = ctx.createLinearGradient(0, 0, W, 0);
    shade.addColorStop(0, '#0b091de8');
    shade.addColorStop(.43, '#0b091da8');
    shade.addColorStop(.67, '#0b091d00');
    ctx.globalAlpha = front;
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
  }
  if (demo) {
    app.style.setProperty('--lobby-jolt-x', `${Math.round(sx * .48)}px`);
    app.style.setProperty('--lobby-jolt-y', `${Math.round(sy * .48)}px`);
    ui.characterEntry.style.left = `${screenX}px`;
    ui.characterEntry.style.top = `${screenY}px`;
  }
  const flash = motion ? Math.max(game.flash * .1, impact ** 2 * .16) : 0;
  if (flash > 0) {
    const tint = impact > 0 || game.dashTimer <= 0 ? '255,79,85' : '60,239,255';
    ctx.fillStyle = `rgba(${tint},${flash})`;
    ctx.fillRect(0, 0, W, H);
  }
}

function updatePilot(dt) {
  pilotTimer -= dt;
  if (pilotTimer > 0 || game.dashFreeze > 0) return;
  pilotTimer = .09;
  const halfWidth = player.width * .45;
  const margin = player.height * .45 + SPIKE_HEIGHT + 8;
  const middle = (ceilingY + floorY) / 2;
  const target = middle + Math.sin(game.time * 1.35) * (floorY - ceilingY) * .19;
  const step = .055;
  const steps = 12;
  const dashAllowed = canDash() && (game.mode !== 'handoff' || game.countdown > .65);
  const shift = dashAllowed ? dashDistance() : 0;
  const nearby = game.obstacles.filter(block => !block.hit &&
    block.x + block.width >= player.x - halfWidth && block.x < player.x + game.speed * .8 + shift
  );
  const ordinary = planFlight(false);
  // Save a charge when steering alone can avoid the obstacles.
  if (dashAllowed && ordinary.danger > 0) {
    const boosted = planFlight(true);
    if (boosted.danger < ordinary.danger) {
      applyLift(boosted.lift);
      dash();
      return;
    }
  }
  applyLift(ordinary.lift);

  // Try short press/release sequences against the same flight integrator used by the player.
  function planFlight(boosted) {
    let best = { cost: Infinity, danger: Infinity, lift: game.lift };
    for (let mask = 0; mask < 64; mask++) {
      let y = player.y;
      let vy = player.vy;
      let held = game.lift;
      let danger = 0;
      let drift = 0;
      for (let i = 0; i < steps; i++) {
        const next = Boolean(mask & (1 << (i >> 1)));
        if (!next && held) vy = Math.max(0, vy);
        held = next;
        if (boosted && i === 0) vy *= .28;
        const movement = flightStep(vy, held, step);
        vy = movement.velocity;
        y += movement.distance;
        const t = (i + 1) * step;
        if (y < ceilingY + margin || y > floorY - margin) danger += 2;
        if (t >= (boosted ? .31 : game.dashTimer)) {
          for (const block of nearby) {
            const x = block.x - game.speed * t - (boosted ? shift : 0);
            if (x < player.x + halfWidth + 5 && x + block.width > player.x - halfWidth - 5 &&
                Math.abs(y - block.y) < block.height / 2 + player.height * .45 + 6) danger++;
          }
        }
        drift += Math.abs(y - target) * .08 + Math.abs(vy) * .002;
      }
      const cost = danger * 1300 + drift;
      if (cost < best.cost) best = { cost, danger, lift: Boolean(mask & 1) };
    }
    return best;
  }
}

function buildCity() {
  city.width = 360;
  city.height = Math.max(100, Math.round(360 * H / Math.max(W, 1)));
  const art = city.getContext('2d');
  const h = city.height;
  if (scene !== 'advanced') {
    paintBackdrop(art, scene, h);
    return;
  }
  const sky = art.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#0c0a1c');
  sky.addColorStop(.71, '#382043');
  sky.addColorStop(1, '#100c24');
  art.fillStyle = sky;
  art.fillRect(0, 0, 360, h);
  const noise = n => (Math.sin(n * 91.17) * 15019 % 1 + 1) % 1;
  art.fillStyle = '#ae73a7';
  for (let i = 0; i < 70; i++) art.fillRect(noise(i + 1) * 360 | 0, noise(i + 120) * h * .72 | 0, 1, 1);
  const radius = Math.min(35, h * .27);
  for (let row = -Math.floor(radius); row <= radius; row++) {
    if (row > 0 && row % 5 > 2) continue;
    const span = Math.floor(Math.sqrt(radius ** 2 - row ** 2));
    art.fillStyle = row < 0 ? '#ffaf83' : '#e45d99';
    art.fillRect(274 - span, Math.round(h * .42) + row, span * 2, 1);
  }
  for (let layer = 0; layer < 3; layer++) {
    for (let x = -8, i = 0; x < 360; i++) {
      const seed = i + layer * 140;
      const width = 9 + (noise(seed + 30) * 20 | 0);
      const roof = Math.round(h * (.55 + layer * .115 - noise(seed + 6) * .23));
      art.fillStyle = ['#372645', '#211b37', '#100e24'][layer];
      art.fillRect(x, roof, width, h - roof);
      if (noise(seed + 51) > .6) art.fillRect(x + 3, roof - 6, 1, 6);
      for (let y = roof + 4; y < h - 6; y += 5) {
        for (let col = x + 3; col < x + width - 2; col += 5) {
          const light = noise(col * 1.7 + y * 2.2);
          if (light < .76) continue;
          art.fillStyle = light > .95 ? '#b9709a' : '#495976';
          art.fillRect(col, y, 2, 1);
        }
      }
      x += width + (layer === 2 ? 4 : 2);
    }
  }
}

function drawBackground(sx, sy, front, focus) {
  ctx.imageSmoothingEnabled = false;
  const parallax = focus * .18;
  ctx.drawImage(city, -12 + sx * .35 - W * parallax * .65, -10 + sy * .35 - H * parallax * .5,
    W * (1 + parallax) + 24, H * (1 + parallax) + 20);
  ctx.fillStyle = `rgba(11,9,28,${(scene === 'advanced' ? .44 : .27) - front * .15})`;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(179,131,249,.12)'; ctx.lineWidth = 1;
  const grid = 48, offset = -(game.time * game.speed * .08) % grid;
  for (let x = offset; x < W; x += grid) { ctx.beginPath(); ctx.moveTo(x, ceilingY); ctx.lineTo(x, floorY); ctx.stroke(); }
  for (let y = ceilingY; y < floorY; y += grid) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  for (const s of game.stars) { ctx.globalAlpha = s.a; ctx.fillStyle = '#c9e7e8'; ctx.fillRect((s.x - game.time * game.speed * .035 + W * 4) % W, s.y, s.s, s.s); }
  ctx.globalAlpha = 1;
}

function drawBounds() {
  ctx.fillStyle = '#131023'; ctx.fillRect(0, 0, W, ceilingY); ctx.fillRect(0, floorY, W, H - floorY);
  ctx.strokeStyle = '#cf639b'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, ceilingY); ctx.lineTo(W, ceilingY); ctx.moveTo(0, floorY); ctx.lineTo(W, floorY); ctx.stroke();
  drawSpikes(ceilingY, floorY, game.time * game.speed);
}

function drawSpikes(top, bottom, distance) {
  const size = 18, offset = -distance % (size * 2);
  ctx.fillStyle = sceneArt[scene].rail;
  for (let x = offset - size * 2; x < W + size; x += size * 2) {
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + size / 2, top + SPIKE_HEIGHT); ctx.lineTo(x + size, top); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x, bottom); ctx.lineTo(x + size / 2, bottom - SPIKE_HEIGHT); ctx.lineTo(x + size, bottom); ctx.fill();
  }
}

function drawObstacles(obstacles = game.obstacles) {
  for (const o of obstacles) {
    if (scene !== 'advanced') {
      paintObstacle(ctx, scene, o);
      continue;
    }
    const top = o.y - o.height / 2;
    ctx.fillStyle = '#b6abd6';
    ctx.fillRect(o.x, top, o.width, o.height);
    ctx.fillStyle = '#6e578e';
    ctx.fillRect(o.x + o.width * .82, top, o.width * .18, o.height);
    ctx.fillStyle = '#f5e7ff';
    ctx.fillRect(o.x + o.width * .13, top + o.height * .12, o.width * .48, Math.max(1, o.height * .08));
    ctx.strokeStyle = '#090b0e';
    ctx.lineWidth = 2;
    ctx.strokeRect(o.x + 1, top + 1, o.width - 2, o.height - 2);
  }
}

function drawDashStreaks() {
  const age = 1 - game.dashTimer / .31;
  ctx.save();
  ctx.globalAlpha = (1 - age) ** 2 * .8;
  const rings = 2;
  for (let i = 0; i < rings; i++) {
    const radius = 10 + age * 48 + i * 12;
    ctx.strokeStyle = i ? '#bd78fb' : sceneArt[scene].accent;
    ctx.lineWidth = i ? 1 : 2;
    ctx.beginPath();
    ctx.ellipse(player.x - 17 - age * 105 - i * 22, player.y, radius * .38, radius, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 7; i++) {
    const y = player.y + (i - 3) * 13;
    if (y < ceilingY + 14 || y > floorY - 14) continue;
    const length = 24 + (i * 73 % 90);
    const x = player.x - player.width - length - age * 190;
    ctx.fillStyle = i % 2 ? '#bd78fb' : '#70f6f1';
    ctx.fillRect(Math.round(x), Math.round(y), length, 2);
  }
  ctx.restore();
}

function drawCoins(coins = game.coins) {
  for (const c of coins) {
    paintPickup(ctx, scene, c, false);
  }
}

function drawTrails() {
  for (const t of game.trails) {
    if (t.life <= 0) continue;
    const a = t.life / t.max;
    ctx.globalAlpha = a * (t.dash ? .55 : .16 + t.level * .10);
    ctx.fillStyle = t.dash ? '#3cefff' : t.level && t.level === player.character.capacity ? '#ffd76a' : t.level ? '#80faff' : player.character.color;
    const size = t.dash ? a : .48 + t.level * .1;
    const x = t.x - (1 - a) * (36 + t.level * 24);
    ctx.fillRect(x, t.y - player.height * size / 2, player.width * size, player.height * size);
    if (t.level > 1) ctx.fillRect(x - 12, t.y + Math.sin(t.x * .12 + a * 8) * 12, 4 + t.level * 3, 2);
  }
  ctx.globalAlpha = 1;
}

function drawPlayer() {
  if (game.mode === 'over') return;
  const stretch = Math.min(.16, Math.abs(player.vy) / 2500), squash = player.squash * .24;
  const ready = canDash();
  const hurt = player.hurt > 0 || player.nextSpikeHitAt !== null;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(Math.max(-.16, Math.min(.16, player.vy / 1800)));
  ctx.scale((1 + stretch + squash) * player.width, (1 - stretch + squash * .1) * player.height);
  const hover = game.mode === 'menu' && (characterFocused || ui.characterEntry.matches(':hover, :focus-visible'));
  const glow = ready ? '#ff263d' : game.dashTimer > 0 ? '#3cefff' : player.character.color;
  if (ready) {
    ctx.strokeStyle = '#ff5265';
    ctx.lineWidth = .045;
    ctx.shadowColor = glow;
    ctx.shadowBlur = 22;
    characterPath(ctx, player.character, .08);
    ctx.stroke();
  }
  const color = player.hurt > .19 ? '#ffe0e2' : player.character.color;
  const dashing = game.dashTimer > 0;
  const blinkPhase = (game.time + 1.1) % 3.6;
  const blinking = blinkPhase < .13 && !dashing;
  const gaze = Math.abs(player.vy) > 95 ? Math.sign(player.vy) : 0;
  paintCharacter(ctx, player.character, glow, hover ? 37 : ready ? 28 : 12, { color, hurt, dashing, blinking, gaze });
  ctx.restore();
  if (swapTime > 0 && characterFocused) drawCharacterSwap();
}

function drawCharacterSwap() {
  const progress = 1 - swapTime / SWAP_TIME;
  const reach = Math.max(player.width, player.height) * (.62 + progress * .8);
  ctx.save();
  ctx.globalAlpha = (1 - progress) * .9;
  ctx.strokeStyle = player.character.color;
  ctx.lineWidth = 1;
  ctx.strokeRect(player.x - reach, player.y - reach, reach * 2, reach * 2);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#70f6f1' : player.character.color;
    const direction = i % 2 ? 1 : -1;
    ctx.fillRect(player.x + direction * reach * (1 + i * .12), player.y + (i - 2.5) * 7, 4 + i % 3 * 3, 2);
  }
  ctx.restore();
}

function characterPath(context, character, padding = 0) {
  context.beginPath();
  if (character === characters.lg) {
    context.ellipse(0, 0, .5 + padding, .5 + padding, 0, 0, Math.PI * 2);
  } else {
    context.rect(-.5 - padding, -.5 - padding, 1 + 2 * padding, 1 + 2 * padding);
  }
}

function paintCharacter(context, character, glow, blur, {
  color = character.color, hurt = false, dashing = false, blinking = false, gaze = 0
} = {}) {
  context.shadowColor = glow;
  context.shadowBlur = blur;
  context.fillStyle = color;
  characterPath(context, character);
  context.fill();
  context.shadowBlur = 0;
  const fierce = character === characters.kg;
  const cheerful = character === characters.lg;
  const ink = '#11151b';

  context.strokeStyle = '#0c101e';
  context.lineWidth = .055;
  context.stroke();
  context.save();
  context.clip();
  facePixels(context, 1, 1, 14, 3, '#ffffff20');
  facePixels(context, 2, 1, 8, 1, '#ffffff72');
  facePixels(context, 2, 2, 3, 1, '#ffffff45');
  facePixels(context, 0, 12, 16, 4, '#12122b27');
  facePixels(context, 2, 14, 11, 2, '#12122b3f');
  facePixels(context, 14, 0, 2, 16, '#12122b50');
  facePixels(context, 12, 12, 2, 2, fierce ? '#88d7ff' : cheerful ? '#c9ffac' : '#fff3a0');
  context.restore();

  for (const left of [true, false]) {
    const x = left ? 3 : 9;
    if (hurt) {
      facePixels(context, x + (left ? 0 : 2), 5, 2, 1, ink);
      facePixels(context, x + 1, 6, 2, 1, ink);
      facePixels(context, x + (left ? 0 : 2), 7, 2, 1, ink);
      continue;
    }
    if (blinking) {
      facePixels(context, x, 7, 4, 1, ink);
      if (cheerful) facePixels(context, x + 1, 6, 2, 1, ink);
      continue;
    }
    const eyeHeight = !left && character === characters.gg ? 4 : 5;
    const eyeY = 9 - eyeHeight;
    facePixels(context, x, eyeY, 4, eyeHeight, '#f5f6f2');
    const pupilY = eyeY + 1 + gaze;
    facePixels(context, x + (dashing ? 2 : 1), pupilY, 2, 2, ink);
    if (fierce) {
      facePixels(context, x, left ? 3 : 4, 2, 1, ink);
      facePixels(context, x + 2, left ? 4 : 3, 2, 1, ink);
    } else if (cheerful) {
      facePixels(context, x + (left ? -1 : 3), 9, 2, 1, '#db897f');
    }
  }

  if (hurt) {
    facePixels(context, 6, 10, 5, 3, ink);
    facePixels(context, 7, 11, 3, 1, '#f5f6f2');
  } else if (dashing) {
    facePixels(context, 6, 10, 6, 2, ink);
    facePixels(context, 7, 12, 4, 1, ink);
    facePixels(context, 8, 10, 3, 1, '#f5f6f2');
  } else if (cheerful) {
    facePixels(context, 6, 10, 1, 1, ink);
    facePixels(context, 10, 10, 1, 1, ink);
    facePixels(context, 7, 11, 3, 1, ink);
  } else if (fierce) {
    facePixels(context, 7, 11, 4, 1, ink);
    facePixels(context, 11, 10, 1, 1, ink);
  } else {
    facePixels(context, 8, 10, 2, 2, ink);
  }
}

function facePixels(context, x, y, width, height, color) {
  context.fillStyle = color;
  context.fillRect(x / 16 - .5, y / 16 - .5, width / 16, height / 16);
}

function drawParticles() {
  for (const p of game.particles) { ctx.globalAlpha = Math.max(0, p.life / p.max); ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size); }
  ctx.globalAlpha = 1;
}

function drawNotices() {
  if (!game.notices.length) return;
  ctx.save();
  ctx.font = 'bold 15px Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#16130c';
  for (const pop of game.notices) {
    const progress = 1 - pop.life / pop.duration;
    if (pop.pickup && progress < .75) {
      const t = progress / .75;
      const radius = 9 + (1 - (1 - t) ** 2) * (pop.pickup === 'heart' ? 54 : 39);
      ctx.globalAlpha = (1 - t) ** 2;
      ctx.strokeStyle = pop.color;
      ctx.lineWidth = 3 - t * 2;
      ctx.beginPath();
      ctx.arc(pop.x, pop.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fff7df';
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4 + t * .25;
        const x = Math.round(pop.x + Math.cos(angle) * radius);
        const y = Math.round(pop.y + Math.sin(angle) * radius);
        ctx.fillRect(x - 2, y, 5, 1);
        ctx.fillRect(x, y - 2, 1, 5);
      }
      ctx.strokeStyle = '#16130c';
      ctx.lineWidth = 3;
    }
    ctx.font = pop.text === 'SUPER CHARGE' ? 'bold 22px Consolas, monospace' : 'bold 15px Consolas, monospace';
    ctx.fillStyle = pop.color;
    const x = Math.round(Math.min(W - ctx.measureText(pop.text).width - 10, pop.x + 14));
    const y = Math.round(Math.max(ceilingY + SPIKE_HEIGHT + 16, pop.y - 12 - progress * 34));
    ctx.globalAlpha = Math.min(1, pop.life / .18);
    ctx.strokeText(pop.text, x, y);
    ctx.fillText(pop.text, x, y);
  }
  ctx.restore();
}

function drawHealth(x, y, fraction, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  y = Math.max(ceilingY + 18, y);
  ctx.fillStyle = '#100c21';
  ctx.fillRect(x - 23, y - 1, 46, 7);
  ctx.fillStyle = '#63344f';
  ctx.fillRect(x - 22, y, 44, 5);
  ctx.fillStyle = '#ff759e';
  ctx.fillRect(x - 22, y, 44 * fraction, 5);
  ctx.restore();
}

function drawHearts() {
  for (const heart of game.hearts) {
    paintPickup(ctx, scene, heart, true);
  }
}

function drawCombat() {
  const enemy = game.enemy;
  if (enemy && enemy.hp > 0) {
    const half = enemy.size / 2;
    ctx.save();
    ctx.shadowBlur = 18;
    ctx.shadowColor = '#ff385a';
    ctx.fillStyle = enemy.hurt > .2 ? '#fff1ed' : enemy.shot < .35 ? '#ff956a' : '#fc476d';
    ctx.fillRect(enemy.x - half, enemy.y - half, enemy.size, enemy.size);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#38132b';
    ctx.fillRect(enemy.x - half + 4, enemy.y - 4, 6, 4);
    ctx.fillRect(enemy.x + 3, enemy.y - 4, 6, 4);
    ctx.fillRect(enemy.x - 5, enemy.y + 5, 10, 3);
    ctx.restore();
    drawHealth(enemy.x, enemy.y - half - 10, enemy.hp / ENEMY_HP);
  }
  for (const shot of game.bullets) {
    ctx.fillStyle = '#ff648e';
    ctx.fillRect(shot.x - 5, shot.y - 3, 10, 6);
    ctx.fillStyle = '#fff0aa';
    ctx.fillRect(shot.x - 4, shot.y - 1, 5, 2);
  }
  for (const missile of game.missiles) {
    ctx.fillStyle = '#fd745a';
    ctx.fillRect(missile.x - 25, missile.y - 3, 13, 6);
    ctx.fillStyle = '#ead9ff';
    ctx.fillRect(missile.x - 15, missile.y - 7, 28, 14);
    ctx.fillStyle = '#ffbf5c';
    ctx.fillRect(missile.x + 8, missile.y - 5, 9, 10);
  }
  for (const blast of game.blasts) {
    const progress = 1 - blast.life / .43;
    const radius = blast.radius * (.18 + progress * .82);
    ctx.save();
    ctx.globalAlpha = blast.life / .43;
    ctx.strokeStyle = '#ffb15e';
    ctx.lineWidth = 5 * (1 - progress) + 1;
    ctx.beginPath();
    ctx.arc(blast.x, blast.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
function updateHud() {
  ui.score.textContent = String(Math.floor(game.score)).padStart(4, '0'); ui.best.textContent = String(game.best).padStart(4, '0');
}

function chargeDistance() {
  const travel = floorY - ceilingY - 2 * SPIKE_HEIGHT - player.height * .9;
  return Math.max(1, travel * CHARGE_FALL_FRACTION / (player.character.chargeRate || 1));
}


function loop(now) {
  const elapsed = (now - last) / 1000;
  last = now;
  if (!document.hidden && !ui.settings.open) {
    const dt = Math.min(.033, elapsed);
    const target = characterFocused ? 1 : 0;
    focusAmount += (target - focusAmount) * (reducedMotion.matches ? 1 : 1 - Math.exp(-dt * 9));
    if (Math.abs(target - focusAmount) < .007) focusAmount = target;
    swapTime = Math.max(0, swapTime - dt);
    if (game.mode === 'menu') {
      lobbyTime += Math.min(.05, elapsed);
    }
    if (game.mode === 'handoff') advanceHandoff(elapsed);
    if (game.mode !== 'menu' || !reducedMotion.matches) {
      if (autopilot()) updatePilot(dt);
      update(dt);
    }
    if (game.mode === 'handoff') {
      game.countdown -= elapsed;
      if (game.countdown <= 0) takeControl();
      else updateCountdown(Math.ceil(game.countdown));
    }
  }
  draw();
  requestAnimationFrame(loop);
}

function syncLift() {
  if (game.mode !== 'playing') return;
  applyLift(liftKeys.size > 0);
}

function applyLift(lifted) {
  if (lifted === game.lift) return;
  game.lift = lifted;
  if (lifted) {
    player.fallDistance = 0;
  } else if (game.dashFreeze === 0) {
    player.vy = Math.max(0, player.vy);
  }
}

addEventListener('keydown', e => {
  if (ui.settings.open) return;
  if (characterFocused) {
    if (e.code === 'Escape') closeCharacterFocus();
    else if (e.code === 'ArrowLeft') cycleCharacter(-1);
    else if (e.code === 'ArrowRight') cycleCharacter(1);
    else return;
    e.preventDefault();
    return;
  }
  if (game.mode !== 'playing' && game.mode !== 'handoff') return;
  if (e.code === 'ArrowUp' || e.code === 'KeyW') {
    e.preventDefault();
    liftKeys.add(e.code);
    syncLift();
  }
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat && game.mode === 'playing') dash();
  }
  if (e.code === 'ArrowRight' && game.difficulty.combat) {
    e.preventDefault();
    if (!e.repeat) fireMissile();
  }
});
addEventListener('keyup', e => {
  if (liftKeys.delete(e.code)) syncLift();
});
addEventListener('blur', () => {
  liftKeys.clear();
  syncLift();
});
document.addEventListener('visibilitychange', () => {
  last = performance.now();
});

document.querySelector('#startBtn').addEventListener('click', reset); document.querySelector('#retryBtn').addEventListener('click', reset);
ui.characterEntry.addEventListener('click', () => openCharacterFocus(true));
document.querySelector('#characterBack').addEventListener('click', closeCharacterFocus);
document.querySelector('#characterPrev').addEventListener('click', () => cycleCharacter(-1));
document.querySelector('#characterNext').addEventListener('click', () => cycleCharacter(1));
app.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse' || characterFocused || game.mode !== 'menu' || focusAmount > .12 || ui.settings.open || app.inert) return;
  if (event.target.closest('button, label') && event.target !== ui.characterEntry) return;
  const radius = Math.max(46, player.width * 1.35, player.height * 1.35);
  if (Math.hypot(event.clientX - player.x, event.clientY - player.y) <= radius) openCharacterFocus(true);
});
document.querySelector('.difficulty').addEventListener('change', startDemo);
document.querySelector('#menuBtn').addEventListener('click', () => {
  startDemo();
  app.dataset.scene = 'lobby';
  ui.over.classList.add('hidden');
  ui.start.classList.remove('hidden');
  ui.start.inert = false;
  ui.characterEntry.classList.remove('hidden');
  document.querySelector('input[name="difficulty"]:checked').focus();
});
document.querySelector('#settingsBtn').addEventListener('click', () => {
  liftKeys.clear();
  syncLift();
  ui.settings.showModal();
});
document.querySelector('#settingsBack').addEventListener('click', () => ui.settings.close());
for (const [id, key] of [['musicVolume', 'music'], ['effectsVolume', 'effects']]) {
  const slider = document.getElementById(id);
  const output = slider.nextElementSibling;
  slider.value = settings[key];
  output.value = `${slider.value}%`;
  slider.addEventListener('input', () => {
    settings[key] = slider.valueAsNumber;
    output.value = `${slider.value}%`;
    saveSettings();
  });
}
const motionSetting = document.querySelector('#screenEffects');
motionSetting.checked = settings.motion;
motionSetting.addEventListener('change', () => {
  settings.motion = motionSetting.checked;
  saveSettings();
});

app.inert = true;
ui.boot.classList.add('running');
setTimeout(() => {
  ui.boot.classList.add('hidden');
  app.inert = false;
}, 3000);
const retryMusic = () => {
  removeEventListener('pointerdown', retryMusic, true);
  removeEventListener('keydown', retryMusic, true);
  if (game.mode === 'menu') startMusic().catch(() => {});
};
startMusic().catch(error => {
  if (error.name !== 'NotAllowedError') return;
  addEventListener('pointerdown', retryMusic, true);
  addEventListener('keydown', retryMusic, true);
});
ui.dash.addEventListener('animationend', () => ui.dash.classList.remove('fire'));
addEventListener('resize', resize);
resize();
drawTitle();
startDemo();
updateHud();
requestAnimationFrame(loop);
