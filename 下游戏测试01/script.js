const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const startScreen = document.getElementById("startScreen");
const resultScreen = document.getElementById("resultScreen");
const startButton = document.getElementById("startButton");
const restartButton = document.getElementById("restartButton");
const healthFill = document.getElementById("healthFill");
const scoreText = document.getElementById("scoreText");
const resultTitle = document.getElementById("resultTitle");
const resultCopy = document.getElementById("resultCopy");
const resultKicker = document.getElementById("resultKicker");
const soundButton = document.getElementById("soundButton");

const DPR_LIMIT = 2;
const WORLD_WIDTH = 3800;
const GRAVITY = 1900;
const MOVE_SPEED = 365;
const JUMP_FORCE = 720;
const DASH_SPEED = 980;
const DASH_TIME = 0.18;
const DASH_COOLDOWN = 0.62;

let view = { width: 1280, height: 720, dpr: 1 };
let floorY = 610;
let cameraX = 0;
let lastTime = 0;
let state = "start";
let shake = 0;
let flash = 0;
let portalPulse = 0;

const input = {
  left: false,
  right: false,
  jump: false,
  jumpPressed: false,
  dash: false,
  dashPressed: false
};

const player = {
  x: 90,
  y: 0,
  width: 48,
  height: 92,
  vx: 0,
  vy: 0,
  facing: 1,
  health: 100,
  score: 0,
  onGround: false,
  dashTimer: 0,
  dashCooldown: 0,
  invulnerable: 0,
  lastSafeX: 90,
  lastSafeY: 0,
  afterimages: []
};

let platforms = [];
let crystals = [];
let drones = [];
let rain = [];
let fog = [];
let portal = {};
let particles = [];

const audioState = {
  context: null,
  master: null,
  musicGain: null,
  sfxGain: null,
  musicTimer: null,
  musicStep: 0,
  muted: false,
  unlocked: false
};

const skylineFar = [
  { x: 20, w: 120, h: 260, hue: "#122142" },
  { x: 210, w: 160, h: 340, hue: "#101b38" },
  { x: 430, w: 110, h: 230, hue: "#152449" },
  { x: 620, w: 190, h: 380, hue: "#0c1732" },
  { x: 900, w: 150, h: 300, hue: "#132143" },
  { x: 1140, w: 210, h: 410, hue: "#101c3c" }
];

const skylineMid = [
  { x: 0, w: 160, h: 320, sign: "KAI" },
  { x: 240, w: 130, h: 250, sign: "NEON" },
  { x: 450, w: 220, h: 420, sign: "88" },
  { x: 760, w: 150, h: 290, sign: "夜" },
  { x: 1000, w: 260, h: 460, sign: "CORE" },
  { x: 1350, w: 180, h: 330, sign: "VOLT" }
];

function resizeCanvas() {
  view.width = Math.max(320, window.innerWidth);
  view.height = Math.max(420, window.innerHeight);
  view.dpr = Math.min(DPR_LIMIT, window.devicePixelRatio || 1);
  canvas.width = Math.floor(view.width * view.dpr);
  canvas.height = Math.floor(view.height * view.dpr);
  canvas.style.width = `${view.width}px`;
  canvas.style.height = `${view.height}px`;
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  buildLevel();
}

function buildLevel() {
  floorY = view.height - 84;
  platforms = [
    { x: -120, y: floorY, w: 760, h: 42 },
    { x: 720, y: floorY - 95, w: 280, h: 30 },
    { x: 1110, y: floorY - 165, w: 270, h: 30 },
    { x: 1500, y: floorY - 85, w: 360, h: 30 },
    { x: 1980, y: floorY - 150, w: 280, h: 30 },
    { x: 2350, y: floorY - 230, w: 310, h: 30 },
    { x: 2800, y: floorY - 126, w: 360, h: 30 },
    { x: 3300, y: floorY - 75, w: 620, h: 42 }
  ];

  crystals = [
    { x: 430, y: floorY - 74, collected: false, glow: 0 },
    { x: 830, y: floorY - 150, collected: false, glow: 0 },
    { x: 1210, y: floorY - 220, collected: false, glow: 0 },
    { x: 1620, y: floorY - 138, collected: false, glow: 0 },
    { x: 2110, y: floorY - 205, collected: false, glow: 0 },
    { x: 2490, y: floorY - 285, collected: false, glow: 0 },
    { x: 2960, y: floorY - 182, collected: false, glow: 0 },
    { x: 3460, y: floorY - 130, collected: false, glow: 0 }
  ];

  drones = [
    { x: 945, y: floorY - 145, baseY: floorY - 145, patrol: 120, phase: 0, hitCooldown: 0 },
    { x: 1720, y: floorY - 145, baseY: floorY - 145, patrol: 170, phase: 1.9, hitCooldown: 0 },
    { x: 2570, y: floorY - 290, baseY: floorY - 290, patrol: 130, phase: 3.1, hitCooldown: 0 },
    { x: 3050, y: floorY - 190, baseY: floorY - 190, patrol: 160, phase: 4.4, hitCooldown: 0 }
  ];

  portal = { x: WORLD_WIDTH - 235, y: floorY - 178, w: 94, h: 156 };
  scoreText.textContent = `${player.score} / ${crystals.length}`;
  if (player.y > floorY) player.y = floorY - player.height;
}

function createWeather() {
  rain = Array.from({ length: 190 }, () => ({
    x: Math.random() * view.width,
    y: Math.random() * view.height,
    len: 12 + Math.random() * 24,
    speed: 560 + Math.random() * 520,
    drift: -130 - Math.random() * 80
  }));

  fog = Array.from({ length: 18 }, () => ({
    x: Math.random() * WORLD_WIDTH,
    y: view.height * (0.44 + Math.random() * 0.32),
    r: 80 + Math.random() * 190,
    speed: 8 + Math.random() * 18,
    alpha: 0.035 + Math.random() * 0.045
  }));
}

function resetGame() {
  player.x = 90;
  player.y = floorY - player.height;
  player.vx = 0;
  player.vy = 0;
  player.facing = 1;
  player.health = 100;
  player.score = 0;
  player.onGround = false;
  player.dashTimer = 0;
  player.dashCooldown = 0;
  player.invulnerable = 0;
  player.lastSafeX = player.x;
  player.lastSafeY = player.y;
  player.afterimages = [];
  particles = [];
  shake = 0;
  flash = 0;
  cameraX = 0;
  buildLevel();
  updateHud();
}

async function startGame() {
  await setupAudio();
  playStartSound();
  resetGame();
  state = "playing";
  startScreen.classList.add("hidden");
  resultScreen.classList.add("hidden");
}

function endGame(didWin) {
  if (state === "won" || state === "lost") return;
  state = didWin ? "won" : "lost";
  playMissionSound(didWin);
  resultKicker.textContent = didWin ? "MISSION COMPLETE" : "MISSION FAILED";
  resultTitle.textContent = didWin ? "任务完成" : "任务失败";
  resultCopy.textContent = didWin
    ? "城市核心已重新点亮，夜雨中的信号塔开始回应。"
    : "夜行者信号中断，核心仍被封锁。重新校准路线，再次出发。";
  resultScreen.classList.remove("hidden");
}

function updateHud() {
  healthFill.style.width = `${Math.max(0, player.health)}%`;
  scoreText.textContent = `${player.score} / ${crystals.length}`;
}

async function setupAudio() {
  if (audioState.unlocked) {
    if (audioState.context.state === "suspended") await audioState.context.resume();
    startMusic();
    return;
  }

  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) {
    soundButton.querySelector("strong").textContent = "N/A";
    return;
  }

  const context = new AudioContext();
  const master = context.createGain();
  const musicGain = context.createGain();
  const sfxGain = context.createGain();

  master.gain.value = audioState.muted ? 0 : 0.9;
  musicGain.gain.value = 0.36;
  sfxGain.gain.value = 0.5;
  musicGain.connect(master);
  sfxGain.connect(master);
  master.connect(context.destination);

  audioState.context = context;
  audioState.master = master;
  audioState.musicGain = musicGain;
  audioState.sfxGain = sfxGain;
  audioState.unlocked = true;
  if (context.state === "suspended") await context.resume();
  startMusic();
}

function setMuted(isMuted) {
  audioState.muted = isMuted;
  if (audioState.master) {
    audioState.master.gain.setTargetAtTime(isMuted ? 0 : 0.9, audioState.context.currentTime, 0.03);
  }
  soundButton.querySelector("strong").textContent = isMuted ? "OFF" : "ON";
}

function playTone(freq, duration, type = "sine", gain = 0.2, destination = audioState.sfxGain, bendTo = null) {
  if (!audioState.context || audioState.muted || audioState.context.state !== "running") return;
  const now = audioState.context.currentTime;
  const osc = audioState.context.createOscillator();
  const amp = audioState.context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (bendTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, bendTo), now + duration);
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(gain, now + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(amp);
  amp.connect(destination);
  osc.start(now);
  osc.stop(now + duration + 0.04);
}

function playNoise(duration = 0.18, gain = 0.18, filterFreq = 900, destination = audioState.sfxGain) {
  if (!audioState.context || audioState.muted || audioState.context.state !== "running") return;
  const context = audioState.context;
  const buffer = context.createBuffer(1, Math.floor(context.sampleRate * duration), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 1.8);
  }
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const amp = context.createGain();
  source.buffer = buffer;
  filter.type = "bandpass";
  filter.frequency.value = filterFreq;
  filter.Q.value = 1.8;
  amp.gain.value = gain;
  source.connect(filter);
  filter.connect(amp);
  amp.connect(destination);
  source.start();
}

function startMusic() {
  if (!audioState.context || audioState.musicTimer) return;
  const bass = [110, 110, 146.83, 164.81, 110, 220, 196, 146.83];
  const lead = [440, 523.25, 659.25, 783.99, 659.25, 523.25, 493.88, 587.33, 659.25, 880, 783.99, 659.25, 587.33, 523.25, 493.88, 440];
  const chord = [220, 261.63, 329.63, 392];

  audioState.musicTimer = setInterval(() => {
    if (audioState.muted) return;
    const step = audioState.musicStep % lead.length;
    if (step % 4 === 0) {
      playTone(bass[(step / 2) % bass.length], 0.28, "triangle", 0.09, audioState.musicGain);
      playTone(chord[(step / 4) % chord.length], 0.32, "sine", 0.035, audioState.musicGain);
    }
    playTone(lead[step], 0.11, "square", step % 2 === 0 ? 0.045 : 0.032, audioState.musicGain);
    if (step % 2 === 1) playNoise(0.035, 0.018, 5200, audioState.musicGain);
    if (step === 0 || step === 8) playTone(82.41, 0.09, "sine", 0.08, audioState.musicGain, 45);
    audioState.musicStep += 1;
  }, 150);
}

function playStartSound() {
  playTone(220, 0.12, "triangle", 0.16);
  setTimeout(() => playTone(440, 0.16, "triangle", 0.14), 90);
}

function playJumpSound() {
  playTone(320, 0.12, "square", 0.13, audioState.sfxGain, 620);
}

function playDashSound() {
  playTone(760, 0.16, "sawtooth", 0.16, audioState.sfxGain, 180);
  playNoise(0.17, 0.22, 1350);
}

function playCollectSound() {
  playTone(660, 0.08, "triangle", 0.13);
  setTimeout(() => playTone(990, 0.12, "triangle", 0.12), 55);
}

function playDamageSound() {
  playTone(170, 0.22, "sawtooth", 0.18, audioState.sfxGain, 75);
  playNoise(0.12, 0.18, 520);
}

function playMissionSound(didWin) {
  if (didWin) {
    [440, 554.37, 659.25, 880].forEach((freq, index) => {
      setTimeout(() => playTone(freq, 0.18, "triangle", 0.13), index * 90);
    });
  } else {
    playTone(196, 0.25, "sawtooth", 0.13, audioState.sfxGain, 92);
    setTimeout(() => playTone(98, 0.32, "sawtooth", 0.12), 130);
  }
}

function pressControl(name, value) {
  if (name === "left") input.left = value;
  if (name === "right") input.right = value;
  if (name === "jump") {
    if (value && !input.jump) input.jumpPressed = true;
    input.jump = value;
  }
  if (name === "dash") {
    if (value && !input.dash) input.dashPressed = true;
    input.dash = value;
  }
}

function handleKey(event, isDown) {
  const key = event.key.toLowerCase();
  if (["arrowleft", "arrowright", " ", "shift", "a", "d"].includes(key)) event.preventDefault();
  if (key === "a" || key === "arrowleft") pressControl("left", isDown);
  if (key === "d" || key === "arrowright") pressControl("right", isDown);
  if (key === " ") pressControl("jump", isDown);
  if (key === "shift") pressControl("dash", isDown);
}

function setupControls() {
  window.addEventListener("keydown", (event) => handleKey(event, true), { passive: false });
  window.addEventListener("keyup", (event) => handleKey(event, false), { passive: false });

  document.querySelectorAll("[data-control]").forEach((button) => {
    const control = button.dataset.control;
    const set = (value) => {
      pressControl(control, value);
      button.classList.toggle("is-pressed", value);
    };
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      set(true);
    });
    button.addEventListener("pointerup", () => set(false));
    button.addEventListener("pointercancel", () => set(false));
    button.addEventListener("pointerleave", () => set(false));
  });
}

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function spawnBurst(x, y, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 80 + Math.random() * 220;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.45 + Math.random() * 0.45,
      maxLife: 0.9,
      size: 2 + Math.random() * 4,
      color
    });
  }
}

function damagePlayer() {
  if (player.invulnerable > 0 || player.dashTimer > 0) return false;
  player.health -= 25;
  player.invulnerable = 1.05;
  shake = 0.32;
  flash = 0.22;
  playDamageSound();
  spawnBurst(player.x + player.width / 2, player.y + player.height / 2, "#ff4b5f", 18);
  updateHud();
  if (player.health <= 0) endGame(false);
  return true;
}

function respawnPlayer() {
  player.x = Math.max(30, player.lastSafeX);
  player.y = player.lastSafeY;
  player.vx = 0;
  player.vy = 0;
  player.dashTimer = 0;
  player.dashCooldown = Math.max(player.dashCooldown, 0.2);
  spawnBurst(player.x + player.width / 2, player.y + player.height, "#2ff7ff", 12);
}

function updatePlayer(dt) {
  const movingLeft = input.left && !input.right;
  const movingRight = input.right && !input.left;

  if (movingLeft) {
    player.vx = -MOVE_SPEED;
    player.facing = -1;
  } else if (movingRight) {
    player.vx = MOVE_SPEED;
    player.facing = 1;
  } else {
    player.vx *= Math.pow(0.0005, dt);
    if (Math.abs(player.vx) < 2) player.vx = 0;
  }

  if (input.jumpPressed && player.onGround) {
    player.vy = -JUMP_FORCE;
    player.onGround = false;
    playJumpSound();
    spawnBurst(player.x + player.width / 2, player.y + player.height, "#2ff7ff", 8);
  }

  if (input.dashPressed && player.dashCooldown <= 0) {
    player.dashTimer = DASH_TIME;
    player.dashCooldown = DASH_COOLDOWN;
    player.vx = player.facing * DASH_SPEED;
    playDashSound();
    spawnBurst(player.x + player.width / 2, player.y + player.height / 2, "#2ff7ff", 12);
  }

  if (player.dashTimer > 0) {
    player.dashTimer -= dt;
    player.vy *= 0.35;
    player.afterimages.push({
      x: player.x,
      y: player.y,
      facing: player.facing,
      life: 0.24
    });
  } else {
    player.vy += GRAVITY * dt;
  }

  player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  player.invulnerable = Math.max(0, player.invulnerable - dt);

  const previousY = player.y;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.x = Math.max(20, Math.min(WORLD_WIDTH - player.width - 30, player.x));
  player.onGround = false;

  const playerBox = { x: player.x, y: player.y, w: player.width, h: player.height };
  for (const platform of platforms) {
    const wasAbove = previousY + player.height <= platform.y + 8;
    if (rectsOverlap(playerBox, platform) && player.vy >= 0 && wasAbove) {
      player.y = platform.y - player.height;
      player.vy = 0;
      player.onGround = true;
      playerBox.y = player.y;
    }
  }

  if (player.onGround) {
    player.lastSafeX = player.x;
    player.lastSafeY = player.y;
  }

  if (player.y > view.height + 220) {
    damagePlayer();
    if (state === "playing") respawnPlayer();
  }

  player.afterimages.forEach((ghost) => {
    ghost.life -= dt;
  });
  player.afterimages = player.afterimages.filter((ghost) => ghost.life > 0);

  input.jumpPressed = false;
  input.dashPressed = false;
}

function updateWorld(dt) {
  portalPulse += dt;
  shake = Math.max(0, shake - dt);
  flash = Math.max(0, flash - dt);

  cameraX = Math.max(0, Math.min(WORLD_WIDTH - view.width, player.x - view.width * 0.36));

  for (const drop of rain) {
    drop.x += drop.drift * dt;
    drop.y += drop.speed * dt;
    if (drop.y > view.height + 40 || drop.x < -60) {
      drop.x = Math.random() * view.width + 60;
      drop.y = -40 - Math.random() * view.height * 0.4;
    }
  }

  for (const cloud of fog) {
    cloud.x += cloud.speed * dt;
    if (cloud.x - cameraX > view.width + cloud.r) cloud.x = cameraX - cloud.r - Math.random() * 260;
  }

  for (const drone of drones) {
    drone.phase += dt;
    drone.y = drone.baseY + Math.sin(drone.phase * 2.4) * 18;
    drone.drawX = drone.x + Math.sin(drone.phase * 1.25) * drone.patrol;
    drone.hitCooldown = Math.max(0, drone.hitCooldown - dt);
  }

  crystals.forEach((crystal) => {
    crystal.glow += dt;
    if (!crystal.collected) {
      const box = { x: crystal.x - 17, y: crystal.y - 24, w: 34, h: 48 };
      if (rectsOverlap({ x: player.x, y: player.y, w: player.width, h: player.height }, box)) {
        crystal.collected = true;
        player.score += 1;
        playCollectSound();
        spawnBurst(crystal.x, crystal.y, "#ffd166", 22);
        flash = Math.max(flash, 0.08);
        updateHud();
      }
    }
  });

  for (const drone of drones) {
    const droneBox = { x: drone.drawX - 33, y: drone.y - 23, w: 66, h: 46 };
    if (rectsOverlap({ x: player.x, y: player.y, w: player.width, h: player.height }, droneBox)) {
      damagePlayer();
      drone.hitCooldown = 0.8;
    }
  }

  const portalBox = { x: portal.x - 12, y: portal.y - 12, w: portal.w + 24, h: portal.h + 24 };
  if (rectsOverlap({ x: player.x, y: player.y, w: player.width, h: player.height }, portalBox)) {
    endGame(true);
  }

  particles.forEach((particle) => {
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 320 * dt;
  });
  particles = particles.filter((particle) => particle.life > 0);
}

function drawBackground() {
  const horizon = view.height * 0.68;
  const sky = ctx.createLinearGradient(0, 0, 0, view.height);
  sky.addColorStop(0, "#050819");
  sky.addColorStop(0.52, "#0c1632");
  sky.addColorStop(1, "#070a14");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, view.width, view.height);

  drawMoonGlow();
  drawSkyline(skylineFar, 0.15, horizon + 20, 0.5);
  drawSkyline(skylineMid, 0.34, horizon + 68, 1);
  drawNeonRails(horizon);
  drawFog();
}

function drawMoonGlow() {
  const glow = ctx.createRadialGradient(view.width * 0.7, view.height * 0.18, 20, view.width * 0.7, view.height * 0.18, view.width * 0.42);
  glow.addColorStop(0, "rgba(47,247,255,0.16)");
  glow.addColorStop(0.35, "rgba(182,92,255,0.07)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, view.width, view.height);
}

function drawSkyline(buildings, parallax, baseY, detail) {
  const offset = -(cameraX * parallax) % 1550;
  for (let repeat = -1; repeat < 4; repeat++) {
    for (const building of buildings) {
      const x = building.x + offset + repeat * 1550;
      const y = baseY - building.h;
      ctx.fillStyle = building.hue || "#101b38";
      ctx.fillRect(x, y, building.w, building.h);

      ctx.fillStyle = detail > 0.8 ? "rgba(47,247,255,0.16)" : "rgba(91,115,170,0.14)";
      const cols = Math.floor(building.w / 24);
      for (let c = 0; c < cols; c++) {
        for (let r = 0; r < building.h / 42; r++) {
          if ((c + r + repeat) % 3 !== 0) continue;
          ctx.fillRect(x + 12 + c * 24, y + 20 + r * 42, 8, 16);
        }
      }

      if (building.sign && detail > 0.8) {
        ctx.save();
        ctx.shadowBlur = 18;
        ctx.shadowColor = building.sign === "夜" ? "#ff3dd8" : "#2ff7ff";
        ctx.fillStyle = building.sign === "夜" ? "#ff3dd8" : "#2ff7ff";
        ctx.font = "700 22px Segoe UI, Microsoft YaHei, sans-serif";
        ctx.fillText(building.sign, x + 18, y + 58);
        ctx.restore();
      }
    }
  }
}

function drawNeonRails(horizon) {
  ctx.save();
  ctx.translate(-cameraX * 0.62, 0);
  ctx.strokeStyle = "rgba(47,247,255,0.32)";
  ctx.lineWidth = 3;
  ctx.shadowBlur = 18;
  ctx.shadowColor = "#2ff7ff";
  for (let i = -2; i < 10; i++) {
    const x = i * 520;
    ctx.beginPath();
    ctx.moveTo(x, horizon + 26);
    ctx.lineTo(x + 220, horizon - 40);
    ctx.lineTo(x + 620, horizon + 10);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFog() {
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (const cloud of fog) {
    const x = cloud.x - cameraX * 0.55;
    const gradient = ctx.createRadialGradient(x, cloud.y, 10, x, cloud.y, cloud.r);
    gradient.addColorStop(0, `rgba(128,190,220,${cloud.alpha})`);
    gradient.addColorStop(1, "rgba(128,190,220,0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(x, cloud.y, cloud.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlatforms() {
  for (const platform of platforms) {
    const x = platform.x - cameraX;
    if (x + platform.w < -60 || x > view.width + 60) continue;

    const gradient = ctx.createLinearGradient(0, platform.y, 0, platform.y + platform.h);
    gradient.addColorStop(0, "#253553");
    gradient.addColorStop(1, "#0b1020");
    ctx.fillStyle = gradient;
    ctx.fillRect(x, platform.y, platform.w, platform.h);

    ctx.save();
    ctx.shadowBlur = 20;
    ctx.shadowColor = "#2ff7ff";
    ctx.strokeStyle = "rgba(47,247,255,0.72)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, platform.y + 2);
    ctx.lineTo(x + platform.w, platform.y + 2);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "rgba(255,61,216,0.18)";
    for (let stripe = 14; stripe < platform.w; stripe += 62) {
      ctx.fillRect(x + stripe, platform.y + 8, 26, 3);
    }
  }
}

function drawCrystals() {
  for (const crystal of crystals) {
    if (crystal.collected) continue;
    const x = crystal.x - cameraX;
    const y = crystal.y + Math.sin(crystal.glow * 4) * 5;
    if (x < -60 || x > view.width + 60) continue;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(crystal.glow * 2) * 0.12);
    ctx.globalCompositeOperation = "screen";
    ctx.shadowBlur = 26;
    ctx.shadowColor = "#ffd166";
    ctx.fillStyle = "rgba(255,209,102,0.96)";
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.lineTo(17, -4);
    ctx.lineTo(8, 24);
    ctx.lineTo(-12, 22);
    ctx.lineTo(-18, -3);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.7)";
    ctx.stroke();
    ctx.restore();
  }
}

function drawDrones() {
  for (const drone of drones) {
    const x = (drone.drawX || drone.x) - cameraX;
    const y = drone.y;
    if (x < -90 || x > view.width + 90) continue;

    ctx.save();
    ctx.translate(x, y);
    ctx.shadowBlur = drone.hitCooldown > 0 ? 26 : 18;
    ctx.shadowColor = "#ff4b5f";
    ctx.fillStyle = "#151b2a";
    roundRect(-34, -19, 68, 38, 8);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,75,95,0.82)";
    ctx.stroke();

    ctx.fillStyle = "#ff4b5f";
    ctx.beginPath();
    ctx.arc(0, -2, 7 + Math.sin(portalPulse * 9) * 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255,75,95,0.48)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(-44, 0, 12, 0, Math.PI * 2);
    ctx.arc(44, 0, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawPortal() {
  const x = portal.x - cameraX + portal.w / 2;
  const y = portal.y + portal.h / 2;
  const pulse = 1 + Math.sin(portalPulse * 4) * 0.08;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(pulse, pulse);
  ctx.globalCompositeOperation = "screen";
  for (let i = 0; i < 3; i++) {
    ctx.rotate(portalPulse * (0.55 + i * 0.18));
    ctx.strokeStyle = i === 1 ? "rgba(255,61,216,0.62)" : "rgba(47,247,255,0.72)";
    ctx.lineWidth = 7 - i * 1.4;
    ctx.shadowBlur = 30;
    ctx.shadowColor = i === 1 ? "#ff3dd8" : "#2ff7ff";
    ctx.beginPath();
    ctx.ellipse(0, 0, portal.w * (0.38 + i * 0.08), portal.h * (0.5 - i * 0.03), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(47,247,255,0.09)";
  ctx.beginPath();
  ctx.ellipse(0, 0, portal.w * 0.42, portal.h * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawLegacyPlayerBody(x, y, alpha = 1, facing = player.facing) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const scaleX = player.width / 98;
  const scaleY = player.height / 154;
  ctx.translate(x + player.width / 2, y + 54 * scaleY);
  ctx.scale(facing * scaleX, scaleY);

  const walk = Math.sin(performance.now() * 0.012 + player.x * 0.04) * Math.min(1, Math.abs(player.vx) / MOVE_SPEED);
  const dashLean = player.dashTimer > 0 ? 4 : 0;

  function panel(fill, stroke = "rgba(255,255,255,0.82)", glow = 0) {
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.shadowBlur = glow;
    ctx.shadowColor = "#2ff7ff";
  }

  function limb(x1, y1, x2, y2, width, fill) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineWidth = width;
    ctx.strokeStyle = "rgba(10,14,22,0.95)";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.lineWidth = Math.max(2, width - 4);
    ctx.strokeStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(dashLean, 0);

  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = "rgba(47,247,255,0.18)";
  ctx.beginPath();
  ctx.ellipse(0, 50, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalCompositeOperation = "source-over";

  limb(-9, 28, -18 + walk * 3, 66, 10, "#f6f8f8");
  limb(11, 28, 20 - walk * 4, 66, 10, "#f6f8f8");
  limb(-18 + walk * 3, 66, -25 - walk * 8, 94, 8, "#f4f7f6");
  limb(20 - walk * 4, 66, 28 + walk * 8, 94, 8, "#f4f7f6");

  panel("#0d1018", "rgba(255,255,255,0.75)");
  roundRect(-28 - walk * 8, 91, 25, 8, 5);
  ctx.fill();
  ctx.stroke();
  roundRect(8 + walk * 8, 91, 28, 8, 5);
  ctx.fill();
  ctx.stroke();

  limb(-22, -14, -34 - walk * 4, 20, 9, "#f7faf9");
  limb(22, -14, 36 + walk * 4, 20, 9, "#f7faf9");
  limb(-34 - walk * 4, 20, -38 - walk * 5, 47, 8, "#f7faf9");
  limb(36 + walk * 4, 20, 42 + walk * 5, 47, 8, "#f7faf9");

  panel("#0b0d13", "rgba(255,255,255,0.6)");
  ctx.beginPath();
  ctx.arc(-23, -18, 10, 0, Math.PI * 2);
  ctx.arc(23, -18, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  panel("#f8fbfa", "rgba(255,255,255,0.92)", 8);
  ctx.beginPath();
  ctx.moveTo(-24, -24);
  ctx.lineTo(24, -24);
  ctx.lineTo(20, 16);
  ctx.quadraticCurveTo(0, 24, -20, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  panel("#0b0d13", "rgba(255,255,255,0.55)");
  ctx.beginPath();
  ctx.moveTo(-18, 17);
  ctx.lineTo(18, 17);
  ctx.lineTo(14, 43);
  ctx.quadraticCurveTo(0, 51, -14, 43);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  panel("#f7faf9", "rgba(255,255,255,0.88)");
  ctx.beginPath();
  ctx.moveTo(-15, -10);
  ctx.lineTo(15, -10);
  ctx.quadraticCurveTo(20, 3, 10, 10);
  ctx.lineTo(-10, 10);
  ctx.quadraticCurveTo(-20, 3, -15, -10);
  ctx.fill();
  ctx.stroke();

  panel("#0c0f15", "rgba(255,255,255,0.6)");
  ctx.beginPath();
  ctx.arc(0, 8, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.strokeStyle = "#2ff7ff";
  ctx.lineWidth = 1.6;
  ctx.shadowBlur = 12;
  ctx.shadowColor = "#2ff7ff";
  ctx.beginPath();
  ctx.moveTo(0, 15);
  ctx.lineTo(0, 38);
  ctx.moveTo(-8, 29);
  ctx.lineTo(8, 29);
  ctx.stroke();
  ctx.restore();

  panel("#0b0d13", "rgba(255,255,255,0.68)");
  ctx.beginPath();
  ctx.arc(-13, 31, 7, 0, Math.PI * 2);
  ctx.arc(14, 31, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  panel("#f8fbfa", "rgba(255,255,255,0.92)");
  roundRect(-28, -52, 34, 36, 12);
  ctx.fill();
  ctx.stroke();

  panel("#11141b", "rgba(255,255,255,0.72)");
  ctx.beginPath();
  ctx.moveTo(-18, -49);
  ctx.lineTo(6, -49);
  ctx.quadraticCurveTo(13, -31, 2, -20);
  ctx.lineTo(-18, -21);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.strokeStyle = "#a8fff8";
  ctx.lineWidth = 1.5;
  ctx.shadowBlur = 10;
  ctx.shadowColor = "#2ff7ff";
  ctx.beginPath();
  ctx.arc(-8, -37, 2, 0, Math.PI * 2);
  ctx.arc(1, -37, 2, 0, Math.PI * 2);
  ctx.moveTo(-10, -27);
  ctx.quadraticCurveTo(-3, -23, 4, -27);
  ctx.stroke();
  ctx.restore();

  panel("#f8fbfa", "rgba(255,255,255,0.84)");
  roundRect(-48 - walk * 5, 42, 20, 13, 5);
  ctx.fill();
  ctx.stroke();
  roundRect(34 + walk * 5, 42, 20, 13, 5);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = "rgba(12,15,22,0.8)";
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-46 + i * 5 - walk * 5, 54);
    ctx.lineTo(-46 + i * 5 - walk * 5, 64);
    ctx.moveTo(36 + i * 5 + walk * 5, 54);
    ctx.lineTo(36 + i * 5 + walk * 5, 64);
    ctx.stroke();
  }

  ctx.restore();
  ctx.restore();
}

function drawPlayer() {
  player.afterimages.forEach((ghost) => {
    drawRobotBody(ghost.x - cameraX, ghost.y, ghost.life * 1.35, ghost.facing);
  });

  if (player.invulnerable > 0 && Math.floor(player.invulnerable * 16) % 2 === 0) return;
  drawRobotBody(player.x - cameraX, player.y, 1);
}

function drawRobotBody(x, y, alpha = 1, facing = player.facing) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const scaleX = player.width / 62;
  const scaleY = player.height / 104;
  const speedRatio = Math.min(1, Math.abs(player.vx) / MOVE_SPEED);
  const motionClock = performance.now() * 0.018;
  const step = Math.sin(motionClock) * speedRatio;
  const bob = Math.abs(Math.cos(motionClock)) * 3 * speedRatio;
  const lean = player.dashTimer > 0 ? 10 : player.vx / MOVE_SPEED * 4;

  ctx.translate(x + player.width / 2, y + player.height);
  ctx.scale(facing * scaleX, scaleY);
  ctx.translate(lean, -bob);
  ctx.rotate((lean * Math.PI) / 560);

  function armorRect(x1, y1, w, h, r, fill = "#f8fbfa", stroke = "rgba(255,255,255,0.88)", glow = 0) {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.8;
    ctx.shadowBlur = glow;
    ctx.shadowColor = "#2ff7ff";
    roundRect(x1, y1, w, h, r);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function limb(points, width, fill = "#f7faf9") {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(4,6,12,0.96)";
    ctx.lineWidth = width + 4;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.stroke();
    ctx.strokeStyle = fill;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.stroke();
    ctx.restore();
  }

  function joint(x1, y1, r, fill = "#0b0d13") {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.strokeStyle = "rgba(255,255,255,0.62)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(x1, y1, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = player.dashTimer > 0 ? "rgba(47,247,255,0.32)" : "rgba(47,247,255,0.15)";
  ctx.beginPath();
  ctx.ellipse(0, -2, 28, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  if (player.dashTimer > 0) {
    const trail = ctx.createLinearGradient(-60, -58, -15, -58);
    trail.addColorStop(0, "rgba(47,247,255,0)");
    trail.addColorStop(1, "rgba(47,247,255,0.42)");
    ctx.fillStyle = trail;
    ctx.fillRect(-62, -80, 48, 48);
  }
  ctx.restore();

  const leftLeg = [[-11, -42], [-15 - step * 9, -23], [-20 - step * 14, -4]];
  const rightLeg = [[12, -42], [17 + step * 9, -23], [23 + step * 14, -4]];
  limb(leftLeg, 8);
  limb(rightLeg, 8);
  joint(leftLeg[1][0], leftLeg[1][1], 5);
  joint(rightLeg[1][0], rightLeg[1][1], 5);
  armorRect(leftLeg[2][0] - 9, -5, 25, 8, 5);
  armorRect(rightLeg[2][0] - 5, -5, 27, 8, 5);

  armorRect(-17, -47, 34, 19, 7, "#0b0d13", "rgba(255,255,255,0.58)");
  joint(-12, -40, 5);
  joint(12, -40, 5);

  armorRect(-21, -82, 42, 38, 8, "#f8fbfa", "rgba(255,255,255,0.92)", 5);
  armorRect(-14, -61, 28, 17, 5, "#0d1018", "rgba(255,255,255,0.48)");

  ctx.save();
  ctx.shadowBlur = 14;
  ctx.shadowColor = "#2ff7ff";
  ctx.fillStyle = "#10151f";
  ctx.beginPath();
  ctx.arc(0, -61, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.62)";
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = "#a8fff8";
  ctx.lineWidth = 1.7;
  ctx.shadowBlur = 12;
  ctx.shadowColor = "#2ff7ff";
  ctx.beginPath();
  ctx.moveTo(0, -53);
  ctx.lineTo(0, -36);
  ctx.moveTo(-8, -45);
  ctx.lineTo(8, -45);
  ctx.stroke();
  ctx.restore();

  const leftArm = [[-23, -76], [-31 + step * 8, -57], [-32 + step * 12, -34]];
  const rightArm = [[23, -76], [31 - step * 8, -57], [34 - step * 12, -34]];
  joint(-23, -76, 7);
  joint(23, -76, 7);
  limb(leftArm, 8);
  limb(rightArm, 8);
  joint(leftArm[1][0], leftArm[1][1], 4);
  joint(rightArm[1][0], rightArm[1][1], 4);
  armorRect(leftArm[2][0] - 8, leftArm[2][1] - 2, 17, 10, 5);
  armorRect(rightArm[2][0] - 8, rightArm[2][1] - 2, 17, 10, 5);

  ctx.save();
  ctx.strokeStyle = "rgba(6,8,13,0.82)";
  ctx.lineWidth = 1;
  for (let finger = 0; finger < 4; finger++) {
    ctx.beginPath();
    ctx.moveTo(leftArm[2][0] - 6 + finger * 4, leftArm[2][1] + 8);
    ctx.lineTo(leftArm[2][0] - 6 + finger * 4, leftArm[2][1] + 15);
    ctx.moveTo(rightArm[2][0] - 6 + finger * 4, rightArm[2][1] + 8);
    ctx.lineTo(rightArm[2][0] - 6 + finger * 4, rightArm[2][1] + 15);
    ctx.stroke();
  }
  ctx.restore();

  armorRect(-16, -104, 32, 27, 10, "#f8fbfa", "rgba(255,255,255,0.92)", 6);
  armorRect(-12, -101, 24, 22, 7, "#0d1018", "rgba(255,255,255,0.62)");

  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = "#a8fff8";
  ctx.shadowBlur = 12;
  ctx.shadowColor = "#2ff7ff";
  ctx.fillRect(-7, -93, 3, 2);
  ctx.fillRect(4, -93, 3, 2);
  ctx.strokeStyle = "#a8fff8";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-6, -85);
  ctx.quadraticCurveTo(0, -82, 6, -85);
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

function drawParticles() {
  ctx.save();
  ctx.globalCompositeOperation = "screen";
  for (const particle of particles) {
    const alpha = Math.max(0, particle.life / particle.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.color;
    ctx.shadowBlur = 18;
    ctx.shadowColor = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x - cameraX, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawRain() {
  ctx.save();
  ctx.strokeStyle = "rgba(166,220,255,0.38)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (const drop of rain) {
    ctx.moveTo(drop.x, drop.y);
    ctx.lineTo(drop.x + drop.drift * 0.035, drop.y + drop.len);
  }
  ctx.stroke();
  ctx.restore();
}

function drawForeground() {
  ctx.save();
  ctx.translate(-cameraX * 1.18, 0);
  ctx.fillStyle = "rgba(2,6,15,0.5)";
  for (let i = -2; i < 12; i++) {
    const x = i * 430;
    ctx.fillRect(x, floorY + 35, 360, view.height - floorY);
    ctx.fillStyle = "rgba(255,61,216,0.18)";
    ctx.fillRect(x + 42, floorY + 52, 95, 4);
    ctx.fillStyle = "rgba(2,6,15,0.5)";
  }
  ctx.restore();
}

function drawScreenEffects() {
  if (flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${flash * 0.5})`;
    ctx.fillRect(0, 0, view.width, view.height);
  }

  ctx.fillStyle = "rgba(0,0,0,0.16)";
  for (let y = 0; y < view.height; y += 6) {
    ctx.fillRect(0, y, view.width, 1);
  }
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function render() {
  ctx.save();
  if (shake > 0) {
    const amount = shake * 18;
    ctx.translate((Math.random() - 0.5) * amount, (Math.random() - 0.5) * amount);
  }

  drawBackground();
  drawPortal();
  drawPlatforms();
  drawCrystals();
  drawDrones();
  drawPlayer();
  drawParticles();
  drawForeground();
  drawRain();
  drawScreenEffects();
  ctx.restore();
}

function frame(time) {
  const dt = Math.min(0.033, (time - lastTime) / 1000 || 0);
  lastTime = time;
  if (state === "playing") {
    updatePlayer(dt);
    updateWorld(dt);
  } else {
    portalPulse += dt;
    rain.forEach((drop) => {
      drop.y += drop.speed * dt * 0.45;
      if (drop.y > view.height + 40) drop.y = -40;
    });
  }
  render();
  requestAnimationFrame(frame);
}

window.addEventListener("resize", () => {
  resizeCanvas();
  createWeather();
});

startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", startGame);
soundButton.addEventListener("click", async () => {
  await setupAudio();
  setMuted(!audioState.muted);
});

resizeCanvas();
createWeather();
setupControls();
resetGame();
requestAnimationFrame(frame);
