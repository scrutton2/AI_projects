const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const waveEl = document.getElementById('wave');
const livesEl = document.getElementById('lives');
const overlay = document.getElementById('overlay');
const titleEl = document.getElementById('title');
const eyebrowEl = document.getElementById('eyebrow');
const startButton = document.getElementById('startButton');

const keys = { left: false, right: false };
let player;
let invaders = [];
let bullets = [];
let enemyBullets = [];
let particles = [];
let barriers = [];
let score = 0;
let lives = 3;
let wave = 1;
let running = false;
let invaderDirection = 1;
let invaderStepTimer = 0;
let enemyShotTimer = 0;
let lastTime = 0;

function resetPlayer() {
  player = { x: 454, y: 578, width: 52, height: 28, speed: 330, cooldown: 0, invulnerable: 0 };
}

function makeInvaders() {
  invaders = [];
  const rows = 5;
  const cols = 11;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      invaders.push({ x: 132 + col * 64, y: 82 + row * 48, width: 38, height: 28, row, alive: true });
    }
  }
}

function makeBarriers() {
  barriers = [];
  for (let center = 0; center < 4; center++) {
    const ox = 126 + center * 214;
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 10; col++) {
        if ((row === 0 && (col < 2 || col > 7)) || (row === 4 && (col > 2 && col < 7))) continue;
        barriers.push({ x: ox + col * 10, y: 500 + row * 10, width: 10, height: 10, health: 3 });
      }
    }
  }
}

function startGame() {
  score = 0;
  lives = 3;
  wave = 1;
  bullets = [];
  enemyBullets = [];
  particles = [];
  resetPlayer();
  makeInvaders();
  makeBarriers();
  invaderDirection = 1;
  running = true;
  overlay.classList.add('hidden');
  updateHud();
}

function nextWave() {
  wave++;
  invaderDirection = 1;
  enemyBullets = [];
  makeInvaders();
  makeBarriers();
  updateHud();
}

function updateHud() {
  scoreEl.textContent = String(score).padStart(6, '0');
  waveEl.textContent = String(wave).padStart(2, '0');
  livesEl.textContent = lives;
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function shoot() {
  if (!running || player.cooldown > 0) return;
  bullets.push({ x: player.x + player.width / 2 - 2, y: player.y - 12, width: 4, height: 16, speed: 560 });
  player.cooldown = 0.28;
}

function enemyShoot() {
  const lowestByCol = {};
  invaders.forEach(invader => {
    if (!invader.alive) return;
    const col = Math.round((invader.x - 132) / 64);
    if (!lowestByCol[col] || invader.y > lowestByCol[col].y) lowestByCol[col] = invader;
  });
  const shooters = Object.values(lowestByCol);
  if (!shooters.length) return;
  const shooter = shooters[Math.floor(Math.random() * shooters.length)];
  enemyBullets.push({ x: shooter.x + shooter.width / 2 - 3, y: shooter.y + shooter.height, width: 6, height: 16, speed: 260 + wave * 18 });
}

function burst(x, y, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 30 + Math.random() * 110;
    particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 0.45 + Math.random() * 0.35, color });
  }
}

function loseLife() {
  if (player.invulnerable > 0) return;
  lives--;
  updateHud();
  burst(player.x + player.width / 2, player.y + player.height / 2, '#ff5d45', 24);
  if (lives <= 0) {
    running = false;
    eyebrowEl.textContent = 'SIGNAL LOST';
    titleEl.textContent = 'GAME OVER';
    startButton.textContent = 'TRY AGAIN';
    overlay.classList.remove('hidden');
  } else {
    player.invulnerable = 1.8;
    player.x = 454;
  }
}

function update(dt) {
  if (!running) {
    particles.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; });
    particles = particles.filter(p => p.life > 0);
    return;
  }

  if (keys.left) player.x -= player.speed * dt;
  if (keys.right) player.x += player.speed * dt;
  player.x = Math.max(28, Math.min(880, player.x));
  player.cooldown = Math.max(0, player.cooldown - dt);
  player.invulnerable = Math.max(0, player.invulnerable - dt);

  invaderStepTimer -= dt;
  if (invaderStepTimer <= 0) {
    let edgeHit = false;
    for (const invader of invaders) {
      if (!invader.alive) continue;
      invader.x += invaderDirection * 12;
      if (invader.x < 35 || invader.x + invader.width > 925) edgeHit = true;
    }
    if (edgeHit) {
      invaderDirection *= -1;
      for (const invader of invaders) {
        if (invader.alive) invader.y += 18;
      }
    }
    invaderStepTimer = Math.max(0.16, 0.62 - wave * 0.055);
  }

  enemyShotTimer -= dt;
  if (enemyShotTimer <= 0) {
    enemyShoot();
    enemyShotTimer = Math.max(0.38, 1.1 - wave * 0.07) * (0.75 + Math.random() * 0.5);
  }

  bullets.forEach(bullet => bullet.y -= bullet.speed * dt);
  enemyBullets.forEach(bullet => bullet.y += bullet.speed * dt);

  for (const bullet of bullets) {
    for (const invader of invaders) {
      if (invader.alive && rectsOverlap(bullet, invader)) {
        invader.alive = false;
        bullet.dead = true;
        score += (4 - invader.row) * 20;
        burst(invader.x + invader.width / 2, invader.y + invader.height / 2, '#9ce7b1');
        updateHud();
        break;
      }
    }
  }

  for (const bullet of [...bullets, ...enemyBullets]) {
    for (const block of barriers) {
      if (block.health > 0 && rectsOverlap(bullet, block)) {
        bullet.dead = true;
        block.health--;
        break;
      }
    }
  }

  for (const bullet of enemyBullets) {
    if (rectsOverlap(bullet, player)) {
      bullet.dead = true;
      loseLife();
    }
  }

  bullets = bullets.filter(bullet => !bullet.dead && bullet.y + bullet.height > 0);
  enemyBullets = enemyBullets.filter(bullet => !bullet.dead && bullet.y < canvas.height);

  for (const invader of invaders) {
    if (invader.alive && (invader.y + invader.height >= player.y || invader.x < 0 || invader.x + invader.width > canvas.width)) {
      lives = 0;
      loseLife();
      break;
    }
  }

  if (invaders.every(invader => !invader.alive)) nextWave();

  particles.forEach(particle => {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
  });
  particles = particles.filter(particle => particle.life > 0);
}

function drawInvader(invader) {
  const x = invader.x;
  const y = invader.y;
  ctx.fillStyle = invader.row === 0 ? '#ff9a78' : invader.row < 3 ? '#9ce7b1' : '#dce5de';
  ctx.fillRect(x + 8, y, 22, 4);
  ctx.fillRect(x + 4, y + 4, 30, 4);
  ctx.fillRect(x, y + 8, 38, 12);
  ctx.fillRect(x + 4, y + 20, 8, 4);
  ctx.fillRect(x + 26, y + 20, 8, 4);
  ctx.fillStyle = '#09110f';
  ctx.fillRect(x + 9, y + 10, 5, 5);
  ctx.fillRect(x + 24, y + 10, 5, 5);
}

function drawPlayer() {
  if (player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0) return;
  const x = player.x;
  const y = player.y;
  ctx.fillStyle = '#9ce7b1';
  ctx.fillRect(x + 23, y, 6, 8);
  ctx.fillRect(x + 18, y + 8, 16, 6);
  ctx.fillRect(x + 12, y + 14, 28, 8);
  ctx.fillRect(x, y + 22, 52, 6);
  ctx.fillStyle = '#09110f';
  ctx.fillRect(x + 24, y + 10, 4, 4);
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = 'rgba(220, 229, 222, 0.035)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= canvas.width; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
  }
  for (let y = 0; y <= canvas.height; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
  }

  invaders.forEach(invader => { if (invader.alive) drawInvader(invader); });
  if (player) drawPlayer();

  ctx.fillStyle = '#dce5de';
  bullets.forEach(bullet => ctx.fillRect(bullet.x, bullet.y, bullet.width, bullet.height));
  ctx.fillStyle = '#ff5d45';
  enemyBullets.forEach(bullet => {
    ctx.fillRect(bullet.x, bullet.y, bullet.width, bullet.height);
  });

  barriers.forEach(block => {
    if (block.health <= 0) return;
    ctx.fillStyle = block.health === 3 ? '#758f7f' : block.health === 2 ? '#52685b' : '#39483f';
    ctx.fillRect(block.x, block.y, block.width, block.height);
  });

  particles.forEach(particle => {
    ctx.globalAlpha = Math.max(0, particle.life * 2);
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x, particle.y, 3, 3);
  });
  ctx.globalAlpha = 1;

  ctx.fillStyle = 'rgba(220, 229, 222, 0.32)';
  ctx.fillRect(28, 628, 904, 1);
}

function loop(time) {
  const dt = Math.min((time - lastTime) / 1000 || 0, 0.033);
  lastTime = time;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener('keydown', event => {
  if (event.code === 'KeyA') { keys.left = true; event.preventDefault(); }
  if (event.code === 'KeyD') { keys.right = true; event.preventDefault(); }
  if (event.code === 'Space') { shoot(); event.preventDefault(); }
});

window.addEventListener('keyup', event => {
  if (event.code === 'KeyA') keys.left = false;
  if (event.code === 'KeyD') keys.right = false;
});

startButton.addEventListener('click', startGame);
resetPlayer();
makeInvaders();
makeBarriers();
updateHud();
requestAnimationFrame(loop);
