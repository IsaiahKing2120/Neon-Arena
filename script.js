/* ===== Canvas & core DOM refs ===== */
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const hpEl = document.getElementById("hp");
const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const menu = document.getElementById("menu");
const startBtn = document.getElementById("startBtn");

// Dash + debug HUD refs
const dashStateEl = document.getElementById("dashState");
const debugHUD = document.getElementById("debugHUD");

// Boss bar (top)
const bossBar = document.getElementById("bossBar");
const bossFill = document.getElementById("bossFill");

/* ===== Global game state ===== */
let w, h, player, bullets, enemies, score, best, running;

// Economy (coins = run-only, xpBank = persistent)
let coins = 0;
let xpBank = Number(localStorage.getItem("neon_xpBank") || 0);

// Permanent upgrades (saved)
let perm = {
  power: Number(localStorage.getItem("neon_permPower") || 0),
  fire: Number(localStorage.getItem("neon_permFire") || 0),
  ult: Number(localStorage.getItem("neon_permUlt") || 0),

  // economy permanents
  mint: Number(localStorage.getItem("neon_permMint") || 0),
  scholar: Number(localStorage.getItem("neon_permScholar") || 0),
};

// Run-only upgrades (reset each game)
let runUp = { power: 0, fire: 0, ult: 0 };

// In-run costs (coins) + permanent costs (XP)
const baseCostRun = { power: 50, fire: 60, ult: 50 };
const baseCostPerm = { mint: 120, scholar: 180 };

/* ===== Timers & meta ===== */
let runSeconds = 0;
let bestTime = Number(localStorage.getItem("neon_bestTime") || 0);
let tick30 = 0; // survival XP ticker

/* ===== Flow & input toggles ===== */
let paused = false;
let autoFire = false;

/* ===== Enemy bullets ===== */
let enemyShots = [];

/* ===== Particles + camera shake ===== */
let particles = [];
const shake = { t: 0, mag: 0 };

/* ===== Ultimate (Nova / Overclock) ===== */
let ultChoice = localStorage.getItem("neon_ultChoice") || "nova";
let ultCharge = 0,
  ultMax = 100,
  overclockT = 0;

/* ===== Boss & spawn controls ===== */
let boss = null;
let lastMinute = 0;
let maxEnemiesBase = 12;

// ==== DASH & i-frames ====
let dashT = 0;
let dashCD = 0;
const dashDur = 0.14;
const dashCDMax = 1.75;
const dashBoost = 3.2;
let iFrames = 0;

// remember last move dir for dash when standing still
let lastMoveDir = { x: 1, y: 0 };

// ==== DEBUG TOGGLE ====
let debugOn = false;

/* ===== Difficulty / spawn helpers ===== */
// Steps every 30s of survival
function timeStep30() {
  return Math.floor(runSeconds / 30);
}

// Enemy cap grows slowly over time (hard ceiling)
function currentEnemyCap() {
  const k = timeStep30();
  return Math.min(30, maxEnemiesBase + Math.floor(k * 1.5));
}

function spawnAllowed() {
  return enemies.length + (boss ? 1 : 0) < currentEnemyCap();
}

/* ===== Ultimate helpers ===== */
function addUltCharge(v) {
  ultCharge = Math.min(ultMax, ultCharge + v);
}
function resetUlt() {
  ultCharge = 0;
}

function castNova() {
  // radial nuke, scales with perm/run ult
  const dmg = 20 + 5 * (perm?.ult || 0) + 8 * (runUp?.ult || 0);
  const range = 220;
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    const dx = e.x - player.x,
      dy = e.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d <= range) {
      e.hp -= dmg;
      // no removal here; death handled in the main collision loop
    }
  }
  spawnBurst(player.x, player.y, "#00ffc6", 40, 120, 380);
  screenShake(10, 0.35);
}

function castOverclock() {
  overclockT = 4.0;
  screenShake(6, 0.25);
}

function tryCastUlt() {
  if (ultCharge < ultMax) return;
  (ultChoice === "nova" ? castNova : castOverclock)();
  resetUlt();
}

/* =====  shake + particles ===== */
function screenShake(m = 6, t = 0.18) {
  shake.mag = Math.max(shake.mag, m);
  shake.t = Math.max(shake.t, t);
}

function spawnBurst(x, y, color = "#00ffc6", n = 12, sMin = 60, sMax = 220) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2,
      s = sMin + Math.random() * (sMax - sMin);
    particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.25 + Math.random() * 0.6,
      color,
      r: 2 + Math.random() * 2,
    });
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.985;
    p.vy *= 0.985;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function drawParticles(ctx) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/* ===== HUD / menus ===== */
const coinsEl = document.getElementById("coins");
const xpBankEl = document.getElementById("xpBank");
const timerEl = document.getElementById("timer");
const bestTimeEl = document.getElementById("bestTime");
// levelsEl still used;
const levelsEl = document.getElementById("levels");

/* Pause overlay */
const PauseMenu = document.getElementById("pauseMenu");
const autoFireState = document.getElementById("autoFireState");
document.getElementById("btnResume").onclick = () => setPaused(false);
document.getElementById("btnRestart").onclick = () => {
  paused = false;
  PauseMenu.classList.add("hidden");
  // fade out main menu before starting
  menu.classList.add("fade-out");
  setTimeout(() => {
    menu.style.display = "none";
  }, 350);
  startGame();
};
document.getElementById("btnToggleFire").onclick = () => toggleAutoFire();

/* Start menu tabs + shop */
const tabPlay = document.getElementById("tabPlay");
const tabShop = document.getElementById("tabShop");
const shopPanel = document.getElementById("shopPanel");

const xpBankMenu = document.getElementById("xpBankMenu");
const lvlMint = document.getElementById("lvlMint");
const lvlScholar = document.getElementById("lvlScholar");
const costMint = document.getElementById("costMint");
const costScholar = document.getElementById("costScholar");
document.getElementById("buyMint").onclick = buyMint;
document.getElementById("buyScholar").onclick = buyScholar;

/* In-run upgrade bar (coins) */
const runBar = document.getElementById("runUpgrades");
const costPower = document.getElementById("costPower");
const costFire = document.getElementById("costFire");
const costUlt = document.getElementById("costUlt");
document.getElementById("buyPower").onclick = () => buyRunUpgrade("power");
document.getElementById("buyFire").onclick = () => buyRunUpgrade("fire");
document.getElementById("buyUlt").onclick = () => buyRunUpgrade("ult");

/* Start menu tab logic */
tabPlay?.addEventListener("click", () => setTab("play"));
tabShop?.addEventListener("click", () => setTab("shop"));

function setTab(name) {
  if (!tabPlay) return;
  if (name === "play") {
    tabPlay.classList.add("active");
    tabShop.classList.remove("active");
    shopPanel.classList.add("hidden");
  } else {
    tabPlay.classList.remove("active");
    tabShop.classList.add("active");
    shopPanel.classList.remove("hidden");
    refreshShopUI();
  }
}

/* ===== Small utilities ===== */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => Math.random() * (b - a) + a;
function fmtTime(s) {
  const m = Math.floor(s / 60),
    ss = Math.floor(s % 60);
  return `${String(m).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
}

/* ===== Resize ===== */
function resize() {
  canvas.width = w = innerWidth;
  canvas.height = h = innerHeight;
}
addEventListener("resize", resize);
resize();

/* ===== Scaling math (HP/coins/XP over time) ===== */
function hpMult() {
  return Math.pow(1.09, timeStep30());
}
function coinMult() {
  return Math.pow(1.12, timeStep30());
}
function xpTimeMult() {
  return Math.pow(1.06, timeStep30());
}

/* Permanent multipliers with softcaps */
function mintMultiplier() {
  const L = perm.mint;
  const base = Math.min(L, 10) * 0.06 + Math.max(0, L - 10) * 0.03;
  return 1 + base;
}
function scholarMultiplier() {
  const L = perm.scholar;
  const base = Math.min(L, 12) * 0.05 + Math.max(0, L - 12) * 0.025;
  return 1 + base;
}

/* ===== Run shop (coin costs) ===== */
function runCost(kind) {
  const base = baseCostRun[kind];
  const level = runUp[kind];
  return Math.ceil(
    base * Math.pow(1.5, level) * Math.pow(1.03, timeStep30())
  );
}

function refreshRunCosts() {
  costPower.textContent = runCost("power");
  costFire.textContent = runCost("fire");
  costUlt.textContent = runCost("ult");
}

function buyRunUpgrade(kind) {
  const c = runCost(kind);
  if (coins < c) return;
  coins -= c;
  runUp[kind] += 1;
  coinsEl.textContent = coins;
  levelsEl.textContent = `Pwr r${runUp.power}(+p${perm.power}) | FR r${runUp.fire}(+p${perm.fire})`;
  refreshRunCosts();
}

/* ===== Permanent shop (XP costs) ===== */
function permCostMint() {
  return Math.ceil(baseCostPerm.mint * Math.pow(1.5, perm.mint));
}
function permCostScholar() {
  return Math.ceil(baseCostPerm.scholar * Math.pow(1.5, perm.scholar));
}

function refreshShopUI() {
  xpBankMenu.textContent = xpBank;
  lvlMint.textContent = perm.mint;
  lvlScholar.textContent = perm.scholar;
  costMint.textContent = permCostMint();
  costScholar.textContent = permCostScholar();
}

function buyMint() {
  const c = permCostMint();
  if (xpBank < c) return;
  xpBank -= c;
  perm.mint += 1;
  localStorage.setItem("neon_xpBank", xpBank);
  localStorage.setItem("neon_permMint", perm.mint);
  refreshShopUI();
  xpBankEl.textContent = xpBank;
}

function buyScholar() {
  const c = permCostScholar();
  if (xpBank < c) return;
  xpBank -= c;
  perm.scholar += 1;
  localStorage.setItem("neon_xpBank", xpBank);
  localStorage.setItem("neon_permScholar", perm.scholar);
  refreshShopUI();
  xpBankEl.textContent = xpBank;
}

function tryDash() {
  if (dashCD > 0 || dashT > 0) return;

  let dx = 0,
    dy = 0;
  if (keys["w"] || keys["arrowup"]) dy -= 1;
  if (keys["s"] || keys["arrowdown"]) dy += 1;
  if (keys["a"] || keys["arrowleft"]) dx -= 1;
  if (keys["d"] || keys["arrowright"]) dx += 1;

  if (dx === 0 && dy === 0) {
    dx = lastMoveDir.x;
    dy = lastMoveDir.y;
  }
  const len = Math.hypot(dx, dy) || 1;
  lastMoveDir = {
    x: dx / len,
    y: dy / len,
  };

  dashT = dashDur;
  dashCD = dashCDMax;
  iFrames = Math.max(iFrames, dashDur + 0.06); // small buffer after dash
  spawnBurst(player.x, player.y, "#00ffc6", 24, 200, 380);
  screenShake(8, 0.2);
  updateDashHUD();
}

/* ===== Player ===== */
class Player {
  constructor() {
    this.x = w / 2;
    this.y = h / 2;
    this.r = 15;
    this.hp = 100;
    this.speed = 300;
  }
  move(dt, keys) {
    let dx = 0,
      dy = 0;
    if (keys["w"] || keys["arrowup"]) dy -= 1;
    if (keys["s"] || keys["arrowdown"]) dy += 1;
    if (keys["a"] || keys["arrowleft"]) dx -= 1;
    if (keys["d"] || keys["arrowright"]) dx += 1;

    const len = Math.hypot(dx, dy) || 1;
    const boost = dashT > 0 ? dashBoost : 1;
    this.x += (dx / len) * this.speed * boost * dt;
    this.y += (dy / len) * this.speed * boost * dt;

    if (dx !== 0 || dy !== 0) {
      lastMoveDir = { x: dx / len, y: dy / len };
    }

    this.x = Math.max(this.r, Math.min(w - this.r, this.x));
    this.y = Math.max(this.r, Math.min(h - this.r, this.y));
  }
  draw() {
    ctx.fillStyle = "#00ffc6";
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/* ===== Enemies ===== */
class EnemyCircle {
  constructor() {
    // spawn from a random edge
    const edge = Math.floor(Math.random() * 4);
    if (edge === 0) {
      this.x = Math.random() * w;
      this.y = -20;
    } else if (edge === 1) {
      this.x = w + 20;
      this.y = Math.random() * h;
    } else if (edge === 2) {
      this.x = Math.random() * w;
      this.y = h + 20;
    } else {
      this.x = -20;
      this.y = Math.random() * h;
    }
    this.type = "circle";
    this.r = 12;
    this.baseHP = 2;
    this.baseCoins = 1;
    this.speed = 120;
    this.hp = Math.ceil(
      this.baseHP * hpMult() * (1 + 0.07 * (perm.power + runUp.power))
    );
  }
  update(dt) {
    const dx = player.x - this.x,
      dy = player.y - this.y;
    const d = Math.hypot(dx, dy) || 1;
    this.x += (dx / d) * this.speed * dt;
    this.y += (dy / d) * this.speed * dt;
  }
  draw() {
    ctx.fillStyle = "#ff2d6f";
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

class EnemySquare {
  constructor() {
    const edge = Math.floor(Math.random() * 4);
    if (edge === 0) {
      this.x = Math.random() * w;
      this.y = -24;
    } else if (edge === 1) {
      this.x = w + 24;
      this.y = Math.random() * h;
    } else if (edge === 2) {
      this.x = Math.random() * w;
      this.y = h + 24;
    } else {
      this.x = -24;
      this.y = Math.random() * h;
    }
    this.type = "square";
    this.r = 16;
    this.baseHP = 4;
    this.baseCoins = 3;
    this.speed = 85;
    this.hp = Math.ceil(
      this.baseHP * hpMult() * (1 + 0.07 * (perm.power + runUp.power))
    );
  }
  update(dt) {
    const dx = player.x - this.x,
      dy = player.y - this.y;
    const d = Math.hypot(dx, dy) || 1;
    this.x += (dx / d) * this.speed * dt;
    this.y += (dy / d) * this.speed * dt;
  }
  draw() {
    ctx.fillStyle = "#ffa242";
    ctx.fillRect(this.x - this.r, this.y - this.r, this.r * 2, this.r * 2);
  }
}

class EnemyTriangle {
  constructor() {
    const edge = Math.floor(Math.random() * 4);
    if (edge === 0) {
      this.x = Math.random() * w;
      this.y = -22;
    } else if (edge === 1) {
      this.x = w + 22;
      this.y = Math.random() * h;
    } else if (edge === 2) {
      this.x = Math.random() * w;
      this.y = h + 22;
    } else {
      this.x = -22;
      this.y = Math.random() * h;
    }
    this.type = "triangle";
    this.r = 12;
    this.baseHP = 1;
    this.baseCoins = 2;
    this.speed = 110;
    this.shootT = rnd(1.66, 2.0);
    this.kite = rnd(220, 280);
    this.hp = Math.ceil(
      this.baseHP * hpMult() * (1 + 0.07 * (perm.power + runUp.power))
    );
    this.teleT = 0;
    this.teleAim = null;
  }
  update(dt) {
    // maintain distance band (kite)
    const dx = player.x - this.x,
      dy = player.y - this.y;
    const d = Math.hypot(dx, dy) || 1;
    const diff = d - this.kite;
    const dir = diff > 10 ? 1 : diff < -10 ? -1 : 0;
    this.x += (dx / d) * this.speed * dt * dir;
    this.y += (dy / d) * this.speed * dt * dir;

    if (this.teleT && this.teleT > 0) {
      this.teleT -= dt;
      if (this.teleT <= 0 && this.teleAim) {
        const ang = Math.atan2(
          this.teleAim.y - this.y,
          this.teleAim.x - this.x
        );
        enemyShots.push({
          x: this.x,
          y: this.y,
          vx: Math.cos(ang) * 360,
          vy: Math.sin(ang) * 360,
          r: 4,
          dmg: 8,
        });
        this.teleT = 0;
        this.teleAim = null;
      }
    }

    // shoot on a timer
    this.shootT -= dt;
    if (this.shootT <= 0) {
      this.shootT = rnd(1.6, 2.0);
      const angle = Math.atan2(player.y - this.y, player.x - this.x);
      enemyShots.push({
        x: this.x,
        y: this.y,
        vx: Math.cos(angle) * 360,
        vy: Math.sin(angle) * 360,
        r: 4,
        dmg: 8,
      });
    }
  }
  draw() {
    ctx.fillStyle = "#85d1ff";
    ctx.beginPath();
    ctx.moveTo(this.x, this.y - this.r);
    ctx.lineTo(this.x + this.r, this.y + this.r);
    ctx.lineTo(this.x - this.r, this.y + this.r);
    ctx.closePath();
    ctx.fill();

    // (optional) telegraph line if charging a shot target
    if (this.teleAim) {
      ctx.strokeStyle = "#85d1ffb3";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(this.x, this.y);
      ctx.lineTo(this.teleAim.x, this.teleAim.y);
      ctx.stroke();
      ctx.lineWidth = 1;
    }
  }
}

/* ===== Boss ===== */
class BossSquare {
  constructor() {
    this.type = "boss";
    this.r = 36;

    // spawn in from an edge
    const edge = Math.floor(Math.random() * 4);
    if (edge === 0) {
      this.x = Math.random() * w;
      this.y = -60;
    } else if (edge === 1) {
      this.x = w + 60;
      this.y = Math.random() * h;
    } else if (edge === 2) {
      this.x = Math.random() * w;
      this.y = h + 60;
    } else {
      this.x = -60;
      this.y = Math.random() * h;
    }

    const minutes = Math.max(1, Math.floor(runSeconds / 60) + 1);
    const baseHP = 80;
    this.hp = Math.ceil(baseHP * Math.pow(1.25, minutes - 1));
    this.hpMax = this.hp;
    this.speed = 95;
    this.attackT = 2.0;
    // bossFill width is initialized in spawnBoss()
  }
  update(dt) {
    // pursuit
    const dx = player.x - this.x,
      dy = player.y - this.y,
      d = Math.hypot(dx, dy) || 1;
    this.x += (dx / d) * this.speed * dt;
    this.y += (dy / d) * this.speed * dt;

    // radial fan attack
    this.attackT -= dt;
    if (this.attackT <= 0) {
      this.attackT = 2.8;
      const shots = 14;
      for (let i = 0; i < shots; i++) {
        const a = (i / shots) * Math.PI * 2;
        enemyShots.push({
          x: this.x,
          y: this.y,
          vx: Math.cos(a) * 260,
          vy: Math.sin(a) * 260,
          r: 5,
          dmg: 14,
        });
      }
      spawnBurst(this.x, this.y, "#ffa242", 36, 180, 360);
      screenShake(12, 0.35);
    }
  }
  draw() {
    ctx.fillStyle = "#ffa242";
    ctx.fillRect(this.x - this.r, this.y - this.r, this.r * 2, this.r * 2);
  }
}

function affixElite(e) {
  e.elite = true;

  const which = Math.floor(Math.random() * 4);
  if (which === 0) {
    e.speed *= 1.35;
    e.affix = "Hasty";
  } else if (which === 1) {
    e.hp = Math.ceil(e.hp * 1.8);
    e.affix = "Bulky";
  } else if (which === 2) {
    e.affix = "Splitter";
  } else {
    e.affix = "Volatile";
  }
  e.coinBonus = 2.0;
}

function spawnBoss() {
  if (boss) return;
  boss = new BossSquare();
  bossBar.style.display = "block";
  bossFill.style.width = "100%";
}

/* ===== Enemy spawner ===== */
function spawnEnemy() {
  const roll = Math.random();
  let e;
  if (roll < 0.5) e = new EnemyCircle();
  else if (roll < 0.8) e = new EnemySquare();
  else e = new EnemyTriangle();

  const eliteChance = Math.min(0.35, 0.1 + 0.02 * timeStep30());
  if (Math.random() < eliteChance) affixElite(e);

  enemies.push(e);
}

/* ===== Bullets ===== */
class Bullet {
  constructor(x, y, angle) {
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * 600;
    this.vy = Math.sin(angle) * 600;
    this.r = 4;
    this.life = 2;
  }
  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
  }
  draw() {
    ctx.fillStyle = "#00ffc6";
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Player bullet damage (includes perm + run)
function currentDamage() {
  return 1 + perm.power + runUp.power;
}

/* ===== Input ===== */
const keys = {};
addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  keys[k] = true;

  if (k === "escape") setPaused(!paused);
  if (k === "p") setPaused(!paused);
  if (k === "f") toggleAutoFire();

  // run upgrade hotkeys
  if (k === "1") buyRunUpgrade("power");
  if (k === "2") buyRunUpgrade("fire");
  if (k === "3") buyRunUpgrade("ult");

  // ultimate
  if (k === "q") tryCastUlt();
  // Dash (Shift)
  if (k === "shift") tryDash();
  // Debug toggle (` backtick)
  if (e.key === "`") {
    debugOn = !debugOn;
    debugHUD.classList.toggle("hidden", !debugOn);
  }
});

function setPaused(v) {
  paused = v;
  PauseMenu.classList.toggle("hidden", !paused);
  autoFireState.textContent = autoFire ? "on" : "off";
}

function toggleAutoFire() {
  autoFire = !autoFire;
  autoFireState.textContent = autoFire ? "on" : "off";
}

addEventListener("keyup", (e) => (keys[e.key.toLowerCase()] = false));

// Mouse aim/shoot
let mouse = { x: w / 2, y: h / 2, down: false };
addEventListener("mousemove", (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
});
addEventListener("mousedown", () => (mouse.down = true));
addEventListener("mouseup", () => (mouse.down = false));

/* ===== Game flow ===== */
function startGame() {
  // reset run state
  player = new Player();
  bullets = [];
  enemies = [];
  score = 0;
  running = true;
  coins = 0;
  runUp.power = runUp.fire = runUp.ult = 0;
  runSeconds = 0;
  tick30 = 0;
  paused = false;
  autoFire = false;
  enemyShots = [];
  boss = null;
  lastMinute = 0;
  bossBar.style.display = "none";
  bossFill.style.width = "0%";

  // HUD boot
  coinsEl.textContent = coins;
  xpBankEl.textContent = xpBank;
  bestTimeEl.textContent = fmtTime(bestTime);
  levelsEl.textContent = `pwr r${runUp.power}(+p${perm.power}) | FR r${runUp.fire}(+p${perm.fire})`;
  runBar.classList.remove("hidden");
  refreshRunCosts();

  // start from Play tab
  setTab("play");

  // hide menu 
  menu.style.display = "none";

  // start loop
  loop(performance.now());
}

/* ===== Dash HUD ===== */
function updateDashHUD() {
  if (!dashStateEl) return;
  if (dashT > 0) {
    dashStateEl.textContent = "Dashing";
  } else if (dashCD > 0) {
    dashStateEl.textContent = `CD ${dashCD.toFixed(1)}s`;
  } else {
    dashStateEl.textContent = "Ready";
  }
}

/* ===== Main loop ===== */
let lastTime = 0,
  fireCooldown = 0,
  spawnTimer = 0;

function loop(t) {
  if (!running) return;

  // timestep (clamped)
  const dt = Math.min(0.033, (t - lastTime) / 1000 || 0.016);
  lastTime = t;

  // pause check
  if (paused) {
    requestAnimationFrame(loop);
    return;
  }

  // --- UPDATE ---

  // player movement (dash handled inside move)
  player.move(dt, keys);

  // firing 
  const baseCD = 0.2;
  let cd = Math.max(0.06, baseCD - 0.01 * perm.fire - 0.02 * runUp.fire);
  if (overclockT > 0) cd *= 0.5;
  if ((mouse.down || autoFire) && fireCooldown <= 0) {
    const angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
    bullets.push(new Bullet(player.x, player.y, angle));
    fireCooldown = cd;
  }
  fireCooldown -= dt;

  // bullets update
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.update(dt);
    if (b.life <= 0) bullets.splice(i, 1);
  }

  // enemies update + bullet→enemy collision + on-death rewards
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    e.update(dt);

    // bullet hits enemy
    for (let j = bullets.length - 1; j >= 0; j--) {
      const b = bullets[j];
      const dx = e.x - b.x,
        dy = e.y - b.y;
      if (dx * dx + dy * dy < (e.r + b.r) ** 2) {
        e.hp -= currentDamage();
        bullets.splice(j, 1);
        if (e.hp <= 0) {
          // reward
          const mC = coinMult() * mintMultiplier();
          const mX = xpTimeMult() * scholarMultiplier();
          const coinBase = e.baseCoins || 1;
          const eliteMult = e.elite ? e.coinBonus || 2.0 : 1;
          const c = Math.floor(coinBase * mC * eliteMult);

          coins += c;
          coinsEl.textContent = coins;
          xpBank += Math.floor(c * 0.5 * mX);
          xpBankEl.textContent = xpBank;

          const burstColor =
            e.type === "square"
              ? "#ffa242"
              : e.type === "triangle"
              ? "#85d1ff"
              : "#ff2d6f";
          spawnBurst(e.x, e.y, burstColor, 18, 80, 260);
          screenShake(e.elite ? 9 : 7, e.elite ? 0.26 : 0.22);
          addUltCharge(12);

          if (e.elite && e.affix === "Splitter") {
            for (let k = 0; k < 2; k++) {
              const m = new EnemyCircle();
              m.r = 9;
              m.hp = Math.max(1, Math.floor((e.baseHP || 2) * 0.8));
              m.speed *= 1.25;
              m.baseCoins = Math.max(1, Math.floor(coinBase * 0.5));
              m.x = e.x + (Math.random() * 24 - 12); // fixed
              m.y = e.y + (Math.random() * 24 - 12);
              enemies.push(m);
            }
          }
          if (e.elite && e.affix === "Volatile") {
            const shots = 10;
            for (let k = 0; k < shots; k++) {
              const a = (k / shots) * Math.PI * 2;
              enemyShots.push({
                x: e.x,
                y: e.y,
                vx: Math.cos(a) * 220,
                vy: Math.sin(a) * 220,
                r: 4,
                dmg: 8,
              });
            }
          }

          enemies.splice(i, 1);
          score += 10;
          break;
        }
      }
    }

    // enemy touches player (contact damage)
    const dx = e.x - player.x,
      dy = e.y - player.y;
    if (dx * dx + dy * dy < (e.r + player.r) ** 2) {
      if (iFrames <= 0) {
        player.hp -= 10;
      }
      enemies.splice(i, 1);
    }
  }

  // enemy shots (triangle/boss) + hit player
  for (let i = enemyShots.length - 1; i >= 0; i--) {
    const s = enemyShots[i];
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    // cull offscreen
    if (s.x < -20 || s.x > w + 20 || s.y < -20 || s.y > h + 20) {
      enemyShots.splice(i, 1);
      continue;
    }
    // hit player
    const dx = s.x - player.x,
      dy = s.y - player.y;
    if (dx * dx + dy * dy < (s.r + player.r) ** 2) {
      if (iFrames <= 0) {
        player.hp -= s.dmg;
      }
      enemyShots.splice(i, 1);
    }
  }

  if (debugOn) {
    const cap = currentEnemyCap();
    debugHUD.textContent =
      `dt: ${dt.toFixed(3)}\n` +
      `Enemies: ${enemies.length} / ${cap} boss:${boss ? 1 : 0}\n` +
      `Bullets: ${bullets.length} eShots:${enemyShots.length}\n` +
      `time: ${fmtTime(runSeconds)} k:${timeStep30()})\n` +
      `dash: ${
        dashT > 0 ? "active" : dashCD > 0 ? `CD ${dashCD.toFixed(1)}s` : "ready"
      } iF:${iFrames.toFixed(2)}\n` +
      `ult: ${Math.round((100 * ultCharge) / ultMax)}% over:${overclockT.toFixed(
        1
      )}s`;
  }

  // boss update (if up)
  if (boss) {
    boss.update(dt);
    // future: when boss takes damage, update bossFill width here
  }

  // timers (overclock & ult passive), run clock
  if (overclockT > 0) overclockT = Math.max(0, overclockT - dt);
  addUltCharge(dt * (ultMax / 6)); // passive ult (~6s to full; tweak)
  runSeconds += dt;

  if (dashT > 0) dashT = Math.max(0, dashT - dt);
  if (dashCD > 0) dashCD = Math.max(0, dashCD - dt);
  if (iFrames > 0) iFrames = Math.max(0, iFrames - dt);
  updateDashHUD();

  // particles update (last in update)
  updateParticles(dt);

  // boss/minute check + spawning with cap
  const minNow = Math.floor(runSeconds / 60);
  if (minNow > lastMinute) {
    lastMinute = minNow;
    spawnBoss();
  }

  spawnTimer -= dt;
  if (spawnTimer <= 0 && spawnAllowed() && !boss) {
    spawnEnemy();
    const k = timeStep30();
    const base = 0.9 - Math.min(0.45, 0.02 * k);
    spawnTimer = Math.max(0.35, base + Math.random() * 0.25);
  }

  // --- RENDER ---

  // soft trail background
  ctx.fillStyle = "rgba(0,0,0,0.30)";
  ctx.fillRect(0, 0, w, h);

  ctx.save();

  // camera shake
  if (shake.t > 0) {
    shake.t = Math.max(0, shake.t - dt);
    const s = shake.mag * (shake.t / Math.max(0.001, shake.t + 0.001));
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }

  // world
  player.draw();
  bullets.forEach((b) => b.draw());
  enemies.forEach((e) => e.draw());
  if (boss) boss.draw();

  // enemy shots
  ctx.fillStyle = "#85d1ff";
  for (const s of enemyShots) {
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // particles overlay
  drawParticles(ctx);

  ctx.restore();

  // HUD numbers
  hpEl.textContent = Math.max(0, Math.ceil(player.hp));
  scoreEl.textContent = score;
  timerEl.textContent = fmtTime(runSeconds);

  // end or continue
  if (player.hp <= 0) endGame();
  else requestAnimationFrame(loop);
}

/* ===== End game screen ===== */
function endGame(restarting = false) {
  running = false;

  // best time
  if (runSeconds > bestTime) {
    bestTime = Math.floor(runSeconds);
    localStorage.setItem("neon_bestTime", bestTime);
  }

  // persist XP bank
  localStorage.setItem("neon_xpBank", xpBank);

  // best score
  best = Math.max(score, Number(localStorage.getItem("neon_best") || 0));
  localStorage.setItem("neon_best", best);

  // UI swap
  runBar.classList.add("hidden");
  PauseMenu.classList.add("hidden");
  menu.style.display = "flex";
  menu.innerHTML = `
    <h1>${restarting ? "Restarting..." : "Game Over!"}</h1>
    <p>
      Score: ${score}<br>
      Coins: ${coins}<br>
      Time: ${fmtTime(runSeconds)} (Best ${fmtTime(bestTime)})<br>
      XP Banked: ${xpBank}
    </p>
    <div id="menuTabs">
      <button id="tabPlay" class="tab active">Play</button>
      <button id="tabShop" class="tab">Shop</button>
    </div>
    <div id="shopPanel" class="hidden">
      <h2>Permanent Upgrades (XP)</h2>
      <p>XP Bank: <b id="xpBankMenu">0</b></p>
      <div class="shopRow">
        <div><b>Mint Mastery</b><br>Increase coin gains.
          <div>Level: <b id="lvlMint">0</b></div>
        </div>
        <button id="buyMint">Buy (<span id="costMint">120</span> XP)</button>
      </div>
      <div class="shopRow">
        <div><b>Scholar's Seal</b><br>Increase XP gains.
          <div>Level: <b id="lvlScholar">0</b></div>
        </div>
        <button id="buyScholar">Buy (<span id="costScholar">180</span> XP)</button>
      </div>
    </div>
    <button id="restartNow">Play Again</button>
  `;

  // rebind menu actions
  document.getElementById("restartNow").onclick = startGame;
  const _tabPlay = document.getElementById("tabPlay");
  const _tabShop = document.getElementById("tabShop");
  const _shopPanel = document.getElementById("shopPanel");

  _tabPlay.addEventListener("click", () => {
    _tabPlay.classList.add("active");
    _tabShop.classList.remove("active");
    _shopPanel.classList.add("hidden");
  });
  _tabShop.addEventListener("click", () => {
    _tabPlay.classList.remove("active");
    _tabShop.classList.add("active");
    _shopPanel.classList.remove("hidden");
    refreshShopUI();
  });

  document.getElementById("buyMint").onclick = buyMint;
  document.getElementById("buyScholar").onclick = buyScholar;

  document.getElementById("xpBankMenu").textContent = xpBank;
  refreshShopUI();

  // keep static HUD in sync
  bestTimeEl.textContent = fmtTime(bestTime);
  xpBankEl.textContent = xpBank;
  refreshShopUI();
}

/* ===== Boot ===== */
startBtn.onclick = startGame;
bestEl.textContent = localStorage.getItem("neon_best") || 0;
