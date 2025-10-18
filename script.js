const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const hpEl = document.getElementById("hp");
const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const menu = document.getElementById("menu");
const startBtn = document.getElementById("startBtn");

let w, h, player, bullets, enemies, score, best, running;
let coins = 0;
let xpBank = Number(localStorage.getItem("neon_xpBank") || 0);

let perm = {
    power: Number(localStorage.getItem("neon_permPower") || 0),
    fire: Number(localStorage.getItem("neon_permFire") || 0),
    ult: Number(localStorage.getItem("neon_permUlt") || 0),

    mint: Number(localStorage.getItem("neon_permMint") || 0),
    scholar: Number(localStorage.getItem("neon_permScholar") || 0),
};

let runUp = {
    power: 0,
    fire: 0,
    ult: 0,
};

const baseCostRun = {
    power: 50,
    fire: 60,
    ult: 50,
};
const baseCostPerm = {
    mint: 120,
    scholar: 180,
};

let runSeconds = 0;
let bestTime = Number(localStorage.getItem("neon_bestTime") || 0);
let tick30 = 0;

let paused = false;
let autoFire = false;

let enemyShots = [];

const coinsEl = document.getElementById("coins");
const xpBankEl = document.getElementById("xpBank");
const timerEl = document.getElementById("timer");
const bestTimeEl = document.getElementById("bestTime");
const levelsEl = document.getElementById("levels");

const PauseMenu = document.getElementById("pauseMenu");
const autoFireState = document.getElementById("autoFireState");
document.getElementById("btnResume").onclick = () => setPaused(false);
document.getElementById("btnRestart").onclick = () => {
  paused = false;
  PauseMenu.classList.add("hidden");
  menu.style.display = "none";
  startGame();
};

document.getElementById("btnToggleFire").onclick = () => toggleAutoFire();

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

const runBar = document.getElementById("runUpgrades");
const costPower = document.getElementById("costPower");
const costFire = document.getElementById("costFire");
const costUlt = document.getElementById("costUlt")
document.getElementById("buyPower").onclick = () => buyRunUpgrade("power");
document.getElementById("buyFire").onclick = () => buyRunUpgrade("fire");
document.getElementById("buyUlt").onclick = () => buyRunUpgrade("ult");

tabPlay?.addEventListener("click", () => setTab("play"));
tabShop?.addEventListener("click", () => setTab("shop"));
function setTab(name){
    if(!tabPlay) return;
    if(name === "play"){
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

const clamp = (v, a, b) => Math.max(a, Math.min(b,v));
const rnd = (a, b) => Math.random() * (b - a) + a;
function fmtTime(s) {
    const m = Math.floor(s/60), ss=Math.floor(s%60);
    return `${String(m).padStart(2,"0")}:${String(ss).padStart(2,"0")}`;
}


function resize() {
    canvas.width = w = innerWidth;
    canvas.height = h = innerHeight;
}


function timeStep30() {
    return Math.floor(runSeconds / 30);
}


function hpMult() {
    return Math.pow(1.09, timeStep30());
}
function coinMult() {
    return Math.pow(1.12, timeStep30());
}
function xpTimeMult() {
    return Math.pow(1.06, timeStep30());
}


function mintMultiplier() {
    const L = perm.mint;
    const base = Math.min(L, 10) * 0.06 + Math.max(0, L-10) * 0.03;
    return 1 + base;
}
function scholarMultiplier() {
    const L = perm.scholar;
    const base = Math.min(L, 12) * 0.05 + Math.max(0, L-12) * 0.025;
    return 1 + base;
}

function runCost(kind) {
    const base = baseCostRun[kind];
    const level = runUp[kind];
    return Math.ceil(base * Math.pow(1.5, level) * Math.pow(1.03, timeStep30()));
}
function refreshRunCosts() {
    costPower.textContent = runCost("power");
    costFire.textContent = runCost("fire");
    costUlt.textContent = runCost("ult");
}
function buyRunUpgrade(kind) {
    const c = runCost(kind);
    if(coins < c) return;
    coins -= c;
    runUp[kind] += 1;
    coinsEl.textContent = coins;
    levelsEl.textContent = `Pwr r${runUp.power}(+p${perm.power}) | FR r${runUp.fire}(+p${perm.fire})`;
    refreshRunCosts();
}

function permCostMint(){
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
    if(xpBank < c) return;
    xpBank -= c;
    perm.mint += 1;
    localStorage.setItem("neon_xpBank", xpBank);
    localStorage.setItem("neon_permMint", perm.mint);
    refreshShopUI();
    xpBankEl.textContent = xpBank;
}
function buyScholar() {
    const c = permCostScholar();
    if(xpBank < c) return;
    xpBank -= c;
    perm.scholar += 1;
    localStorage.setItem("neon_xpBank", xpBank);
    localStorage.setItem("neon_permScholar", perm.scholar);
    refreshShopUI();
    xpBankEl.textContent = xpBank;
}




addEventListener("resize", resize);
resize();

class Player {
    constructor() {
        this.x = w / 2;
        this.y = h / 2;
        this.r = 15;
        this.hp = 100;
        this.speed = 300;
    }
    move(dt, keys) {
        let dx = 0, dy = 0;
        if(keys["w"] || keys["arrowup"]) dy -= 1;
        if(keys["s"] || keys["arrowdown"]) dy += 1;
        if(keys["a"] || keys["arrowleft"]) dx -= 1;
        if(keys["d"] || keys["arrowright"]) dx += 1;
        const len = Math.hypot(dx, dy) || 1;
        this.x += (dx / len) * this.speed * dt;
        this.y += (dy / len) * this.speed * dt;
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

class EnemyCircle {
    constructor() {
        const edge = Math.floor(Math.random() * 4);
        if(edge === 0) {
            this.x = Math.random() * w;
            this.y = -20;
        }
        else if(edge === 1) {
            this.x = w + 20;
            this.y = Math.random() * h;
        }
        else if(edge === 2) {
            this.x = Math.random() * w;
            this.y = h + 20;    
        }
        else {
            this.x = -20;
            this.y = Math.random() * h;
        }
        this.type = "circle";
        this.r = 12;
        this.baseHP = 2;
        this.baseCoins = 1;
        this.speed = 120;
        this.hp = Math.ceil(this.baseHP * hpMult() * (1 + 0.07 * (perm.power + runUp.power)));
    }
    update(dt) {
        const dx = player.x - this.x, dy = player.y - this.y;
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
        if(edge === 0) {
            this.x = Math.random() * w;
            this.y = -24;
        }
        else if(edge === 1) {
            this.x = w + 24;
            this.y = Math.random() * h;
        }
        else if(edge === 2) {
            this.x = Math.random() * w;
            this.y = h + 24;    
        }
        else {
            this.x = -24;
            this.y = Math.random() * h;
        }
        this.type = "square";
        this.r = 16;
        this.baseHP = 4;
        this.baseCoins = 3;
        this.speed = 85;
        this.hp = Math.ceil(this.baseHP * hpMult() * (1 + 0.07 * (perm.power + runUp.power)));
    }
    update(dt) {
        const dx = player.x - this.x, dy = player.y - this.y;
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
        if(edge === 0) {
            this.x = Math.random() * w;
            this.y = -22;
        }
        else if(edge === 1) {
            this.x = w + 22;
            this.y = Math.random() * h;
        }
        else if(edge === 2) {
            this.x = Math.random() * w;
            this.y = h + 22;    
        }
        else {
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
        this.hp = Math.ceil(this.baseHP * hpMult() * (1 + 0.07 * (perm.power + runUp.power)));
    }
    update(dt) {
        const dx = player.x - this.x, dy = player.y - this.y;
        const d = Math.hypot(dx, dy) || 1;
        const diff = d - this.kite;

        const dir = diff > 10 ? 1 : diff < -10 ? -1 : 0;
        this.x += (dx / d) * this.speed * dt * dir;
        this.y += (dy / d) * this.speed * dt * dir;

        this.shootT -= dt;
        if(this.shootT <= 0) {
            this.shootT = rnd(1.6, 2.0);
            const angle = Math.atan2(player.y - this.y, player.x - this.x);
            enemyShots.push({x: this.x, y: this.y, vx: Math.cos(angle) * 360, vy: Math.sin(angle) * 360, r: 4, dmg: 8});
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
    }
}


function spawnEnemy() {
    const roll = Math.random();
    if(roll < 0.5) enemies.push(new EnemyCircle());
    else if(roll < 0.8) enemies.push(new EnemySquare());
    else enemies.push(new EnemyTriangle());
}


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


function currentDamage() {
    return 1 + perm.power + runUp.power;
}


const keys = {};
addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  keys[k] = true;

  if (k === "escape") setPaused(!paused); 
  if (k === "p") setPaused(!paused);
  if (k === "f") toggleAutoFire();
  if (k === "1") buyRunUpgrade("power");
  if (k === "2") buyRunUpgrade("fire");
  if (k === "3") buyRunUpgrade("ult");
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


addEventListener("keyup", e => keys[e.key.toLowerCase()] = false);

let mouse = {
    x: w / 2, y: h / 2, down: false
};
addEventListener("mousemove", e => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
});
addEventListener("mousedown", () => mouse.down = true);
addEventListener("mouseup", () => mouse.down = false);

function startGame() {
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

    coinsEl.textContent = coins;
    xpBankEl.textContent = xpBank;
    bestTimeEl.textContent = fmtTime(bestTime);
    levelsEl.textContent = `pwr r${runUp.power}(+p${perm.power}) | FR r${runUp.fire}(+p${perm.fire})`;
    runBar.classList.remove("hidden")
    refreshRunCosts();

    setTab("play");
    menu.style.display = "none";
    loop(performance.now());
}

let lastTime = 0, fireCooldown = 0, spawnTimer = 0;
function loop(t) {
    if(!running) return;
    const dt = Math.min(0.033, (t - lastTime) / 1000 || 0.016);
    if(paused) {
        requestAnimationFrame(loop);
        return;
    }
    if(!paused) {
        runSeconds += dt;
        tick30 += dt;
        if(tick30 >= 30) {
            tick30 -= 30;

            const xps = Math.floor(1 * scholarMultiplier());
            xpBank += xps;
            xpBankEl.textContent = xpBank;
        }
        timerEl.textContent = fmtTime(runSeconds);
    }
    lastTime = t;

    player.move(dt, keys);
    const baseCD = 0.20;
    const cd = Math.max(0.06, baseCD - 0.01 * perm.fire - 0.02 * runUp.fire);
    if((mouse.down || autoFire) && fireCooldown <= 0) {
        const angle = Math.atan2(mouse.y - player.y, mouse.x - player.x);
        bullets.push(new Bullet(player.x, player.y, angle));
        fireCooldown = cd;
    }
    fireCooldown -= dt;
    spawnTimer -= dt;
    if(spawnTimer <= 0) {
        spawnEnemy();

        const k = timeStep30();
        const base = 0.9 - Math.min(0.55, 0.03 * k);
        spawnTimer = Math.max(0.25, base);
    }

    /* Update Bullets */
    for(let i = bullets.length - 1; i >= 0; i--) {
        const b = bullets[i];
        b.update(dt);
        if(b.life <= 0) bullets.splice(i, 1);
    }

    /* Update enemies and check collisions */
    for(let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        e.update(dt);
        for(let j = bullets.length - 1; j >= 0; j--) {
            const b = bullets[j];
            const dx = e.x - b.x, dy = e.y - b.y;
            if(dx * dx + dy * dy < (e.r + b.r) ** 2) {
                e.hp -= currentDamage();
                bullets.splice(j, 1);
                if(e.hp <= 0) {
                    const mC = coinMult() * mintMultiplier();
                    const mX = xpTimeMult() * scholarMultiplier();
                    const coinBase = e.baseCoins || 1;
                    const cc = Math.floor(coinBase * mC);
                    coins += cc;
                    coinsEl.textContent = coins;


                    const xpk = Math.floor(cc * 0.5 * mX);
                    xpBank += xpk;
                    xpBankEl.textContent = xpBank;

                    enemies.splice(i, 1);
                    score += 10;
                    break;
                }
            }
        }
        const dx = e.x - player.x, dy = e.y - player.y;
        if(dx * dx + dy * dy < (e.r + player.r) ** 2) {
            player.hp -= 10;
            enemies.splice(i, 1);
        }
    }
    /* Update enemy shots */
    for(let i = enemyShots.length - 1; i >= 0; i--) {
        const s = enemyShots[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        if(s.x < -20 || s.x > w + 20 || s.y < -20 || s.y > h + 20) {
            enemyShots.splice(i, 1);
            continue;
        }
        const dx = s.x - player.x, dy = s.y - player.y;
        if(dx * dx + dy * dy < (s.r + player.r) ** 2) {
            player.hp -= s.dmg;
            enemyShots.splice(i, 1);
        }
    }
    /* Render */
    ctx.fillStyle = "rgba(0, 0, 0, 0.3)";
    ctx.fillRect(0, 0, w, h);

    player.draw();
    bullets.forEach(b => b.draw());
    enemies.forEach(e => e.draw());

    ctx.fillStyle = "#85d1ff";
    for (const s of enemyShots) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
    }
    
    hpEl.textContent = Math.max(0, Math.ceil(player.hp));
    scoreEl.textContent = score;

    if(player.hp <= 0) endGame();
    else requestAnimationFrame(loop);
}

function endGame(restarting = false) {
    running = false;
    
    if(runSeconds > bestTime) {
        bestTime = Math.floor(runSeconds);
        localStorage.setItem("neon_bestTime", bestTime);
    }

    localStorage.setItem("neon_xpBank", xpBank);

    best = Math.max(score, Number(localStorage.getItem("neon_best") || 0));
    localStorage.setItem("neon_best", best);

    runBar.classList.add("hidden");
    PauseMenu.classList.add("hidden");
    menu.style.display = "flex"
    menu.innerHTML = `
        <h1>${restarting ? "Restarting..." : "Game Over!"}</h1>
        <p>Score: ${score}</p><br>
           Coins: ${coins}<br>
           Time: ${fmtTime(runSeconds)} (Best ${fmtTime(bestTime)})<br>
           XP Banked: ${xpBank}
        </p>
        <div id="menuTabs">
            <button id="tabPlay" class="active">Play</button>
            <button id="tabShop">Shop</button>
        </div>
        <div id="shopPanel" class="hidden">
            <h2>Permanent Upgrades (XP)</h2>
            <p>XP Bank: <b id="xpBankMenu">0</b></p>
        <div class="shopRow">
            <div><b>Mint Mastery</b><br>Increase coin gains.
                <div>Level: <b id="lvlMint">0</b></div></div>
            <button id="buyMint">Buy (<span id="costMint">120</span> XP)</button>
        </div>
        <div class="shopRow">
            <div><b>Scholar's Seal</b><br>Increase XP gains.
                <div>Level: <b id="lvlScholar">0</b></div></div>
            <button id="buyScholar">Buy (<span id="costScholar">180</span> XP)</button>
        </div>
        </div>
        <button id="restartNow">Play Again</button>
    `;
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

    (document.getElementById("xpBankMenu")).textContent = xpBank;
    refreshShopUI();

    bestTimeEl.textContent = fmtTime(bestTime);
    xpBankEl.textContent = xpBank;
    refreshShopUI();
}

startBtn.onclick = startGame;
bestEl.textContent = localStorage.getItem("neon_best") || 0;