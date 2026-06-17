// 这个小游戏只使用原生 JavaScript。
// 主要思路：用数组保存植物、子弹、小怪和掉落阳光，再用 requestAnimationFrame 不断刷新位置。

const ROWS = 6;
const COLS = 9;

const INITIAL_SUN = 100;
const SUN_GAIN = 25;
const SUN_DROP_INTERVAL = 2500;
const SUN_LIFETIME = 5000;

const PLANT_SHOOT_INTERVAL = 900;
const BULLET_SPEED = 380;

const MONSTER_HEALTH = 100;
const MONSTER_SPEED = 18;
const MONSTER_SPAWN_INTERVAL = 2200;
const SCORE_PER_MONSTER = 10;

// 三种植物的配置集中写在这里，讲解时可以很直观看到它们的差异。
const PLANT_TYPES = {
  leaf: {
    name: "小叶守卫",
    cost: 50,
    className: "plant-leaf",
    bulletClass: "",
    bulletDamage: 25,
    shotCount: 1,
    slowDuration: 0
  },
  frost: {
    name: "冰芽守卫",
    cost: 75,
    className: "plant-frost",
    bulletClass: "bullet-ice",
    bulletDamage: 20,
    shotCount: 1,
    slowDuration: 1800
  },
  twin: {
    name: "双芽守卫",
    cost: 100,
    className: "plant-twin",
    bulletClass: "",
    bulletDamage: 22,
    shotCount: 2,
    slowDuration: 0
  }
};

const board = document.querySelector("#gameBoard");
const startButton = document.querySelector("#startButton");
const restartButton = document.querySelector("#restartButton");
const sunCount = document.querySelector("#sunCount");
const scoreCount = document.querySelector("#scoreCount");
const costCount = document.querySelector("#costCount");
const hintText = document.querySelector("#hintText");
const gameOverPanel = document.querySelector("#gameOverPanel");
const plantButtons = document.querySelectorAll(".plant-card");

let sun = INITIAL_SUN;
let score = 0;
let isPlaying = false;
let lastFrameTime = 0;
let selectedPlantType = "leaf";

let plants = [];
let bullets = [];
let monsters = [];
let fallingSuns = [];

let sunDropTimer = null;
let shootTimer = null;
let monsterTimer = null;
let musicTimer = null;
let animationId = null;

let audioContext = null;
let musicStep = 0;

// 创建固定的 6 行 x 9 列草地格子。
function createBoard() {
  board.innerHTML = "";

  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      const cell = document.createElement("button");
      cell.className = "cell";
      cell.type = "button";
      cell.dataset.row = row;
      cell.dataset.col = col;
      cell.setAttribute("aria-label", `第 ${row + 1} 行，第 ${col + 1} 列草地`);
      cell.addEventListener("click", () => plantOnCell(row, col, cell));
      board.appendChild(cell);
    }
  }
}

// 根据当前阳光、分数和选择的植物刷新顶部显示。
function updateStatus() {
  sunCount.textContent = sun;
  scoreCount.textContent = score;
  costCount.textContent = PLANT_TYPES[selectedPlantType].cost;
}

// 选择要种植的植物。
function selectPlant(type) {
  selectedPlantType = type;

  plantButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.plant === type);
  });

  const plantConfig = PLANT_TYPES[type];
  showHint(`已选择：${plantConfig.name}，需要 ${plantConfig.cost} 阳光。`);
  updateStatus();
}

// 在某个格子里种下当前选中的植物。
function plantOnCell(row, col, cell) {
  if (!isPlaying) {
    showHint("请先点击“开始游戏”。");
    markCellBlocked(cell);
    return;
  }

  const plantConfig = PLANT_TYPES[selectedPlantType];
  const hasPlant = plants.some((plant) => plant.row === row && plant.col === col);
  if (hasPlant) {
    showHint("这个格子已经有守卫了。");
    markCellBlocked(cell);
    return;
  }

  if (sun < plantConfig.cost) {
    showHint(`阳光不足，种植 ${plantConfig.name} 需要 ${plantConfig.cost} 阳光。`);
    markCellBlocked(cell);
    return;
  }

  sun -= plantConfig.cost;
  updateStatus();
  showHint(`种下了 ${plantConfig.name}！`);

  const plantElement = document.createElement("div");
  plantElement.className = `plant ${plantConfig.className}`;
  plantElement.innerHTML = `
    <div class="plant-face">
      <span class="plant-eye left"></span>
      <span class="plant-eye right"></span>
      <span class="plant-mouth"></span>
    </div>
    <span class="plant-stem"></span>
  `;
  cell.appendChild(plantElement);

  plants.push({
    row,
    col,
    type: selectedPlantType,
    element: plantElement
  });
}

// 轻微抖动格子，用来提示“这里不能种”。
function markCellBlocked(cell) {
  cell.classList.remove("blocked");
  window.setTimeout(() => cell.classList.add("blocked"), 0);
  window.setTimeout(() => cell.classList.remove("blocked"), 240);
}

function showHint(message) {
  hintText.textContent = message;
}

// 开始或重新开始游戏时，恢复所有初始数据。
function resetGame() {
  stopTimers();
  sun = INITIAL_SUN;
  score = 0;
  isPlaying = false;
  lastFrameTime = 0;
  selectedPlantType = "leaf";
  plants = [];
  bullets = [];
  monsters = [];
  fallingSuns = [];
  gameOverPanel.hidden = true;
  startButton.disabled = false;
  startButton.textContent = "开始游戏";
  createBoard();
  selectPlant(selectedPlantType);
  showHint("点击“开始游戏”后，阳光会从上方掉落，5 秒内点击即可拾取。");
  updateStatus();
}

function startGame() {
  if (isPlaying) {
    return;
  }

  isPlaying = true;
  startButton.disabled = true;
  startButton.textContent = "进行中";
  showHint("点击掉落阳光拾取，再选择植物种到空格子里。");

  startMusic();
  createFallingSun();
  sunDropTimer = window.setInterval(createFallingSun, SUN_DROP_INTERVAL);
  shootTimer = window.setInterval(shootFromPlants, PLANT_SHOOT_INTERVAL);
  monsterTimer = window.setInterval(createMonster, MONSTER_SPAWN_INTERVAL);
  animationId = window.requestAnimationFrame(gameLoop);
}

// 阳光从棋盘上方掉落，玩家必须点击拾取。
function createFallingSun() {
  if (!isPlaying) {
    return;
  }

  const token = document.createElement("button");
  const maxLeft = Math.max(board.clientWidth - 44, 0);
  const left = Math.random() * maxLeft;
  const fallDistance = board.clientHeight + 72;

  token.className = "sun-token";
  token.type = "button";
  token.style.left = `${left}px`;
  token.style.setProperty("--fall-distance", `${fallDistance}px`);
  token.setAttribute("aria-label", `拾取 ${SUN_GAIN} 阳光`);
  board.appendChild(token);

  const sunDrop = {
    element: token,
    timeoutId: null
  };

  token.addEventListener("click", (event) => {
    event.stopPropagation();
    collectSun(sunDrop);
  });

  sunDrop.timeoutId = window.setTimeout(() => removeSun(sunDrop), SUN_LIFETIME);
  fallingSuns.push(sunDrop);
}

function collectSun(sunDrop) {
  sun += SUN_GAIN;
  updateStatus();
  showHint(`拾取了 ${SUN_GAIN} 阳光！`);
  removeSun(sunDrop);
}

function removeSun(sunDrop) {
  window.clearTimeout(sunDrop.timeoutId);
  sunDrop.element.remove();
  fallingSuns = fallingSuns.filter((item) => item !== sunDrop);
}

// 每株植物按自己的类型发射子弹。
function shootFromPlants() {
  plants.forEach((plant) => {
    const plantConfig = PLANT_TYPES[plant.type];

    if (plantConfig.shotCount === 2) {
      createBullet(plant, -7);
      createBullet(plant, 7);
      return;
    }

    createBullet(plant, 0);
  });
}

function createBullet(plant, yOffset) {
  const plantConfig = PLANT_TYPES[plant.type];
  const position = getCellCenter(plant.row, plant.col);
  const bulletElement = document.createElement("div");
  bulletElement.className = `bullet ${plantConfig.bulletClass}`.trim();
  board.appendChild(bulletElement);

  const bullet = {
    row: plant.row,
    x: position.x + position.cellWidth * 0.2,
    y: position.y + yOffset,
    damage: plantConfig.bulletDamage,
    slowDuration: plantConfig.slowDuration,
    element: bulletElement
  };

  bullets.push(bullet);
  placeBullet(bullet);
}

// 从右侧随机一行生成原创小怪。
function createMonster() {
  const row = Math.floor(Math.random() * ROWS);
  const position = getCellCenter(row, COLS - 1);
  const monsterElement = document.createElement("div");
  monsterElement.className = "monster";
  monsterElement.innerHTML = `
    <div class="health-bar"><div class="health-fill"></div></div>
    <span class="monster-eye left"></span>
    <span class="monster-eye right"></span>
    <span class="monster-mouth"></span>
    <span class="monster-arm left"></span>
    <span class="monster-arm right"></span>
    <span class="monster-foot left"></span>
    <span class="monster-foot right"></span>
  `;
  board.appendChild(monsterElement);

  const boardWidth = board.clientWidth;
  const monster = {
    row,
    x: boardWidth + 18,
    y: position.y,
    health: MONSTER_HEALTH,
    slowedUntil: 0,
    element: monsterElement,
    healthFill: monsterElement.querySelector(".health-fill")
  };

  monsters.push(monster);
  placeMonster(monster);
}

// 动画循环：计算时间差，再移动子弹和小怪。
function gameLoop(currentTime) {
  if (!isPlaying) {
    return;
  }

  if (!lastFrameTime) {
    lastFrameTime = currentTime;
  }

  const deltaSeconds = (currentTime - lastFrameTime) / 1000;
  lastFrameTime = currentTime;

  moveBullets(deltaSeconds);
  moveMonsters(deltaSeconds, currentTime);
  checkCollisions(currentTime);

  animationId = window.requestAnimationFrame(gameLoop);
}

function moveBullets(deltaSeconds) {
  const boardWidth = board.clientWidth;

  bullets.forEach((bullet) => {
    bullet.x += BULLET_SPEED * deltaSeconds;
    placeBullet(bullet);
  });

  bullets = bullets.filter((bullet) => {
    const stillOnBoard = bullet.x < boardWidth + 30;
    if (!stillOnBoard) {
      bullet.element.remove();
    }
    return stillOnBoard;
  });
}

function moveMonsters(deltaSeconds, currentTime) {
  monsters.forEach((monster) => {
    const isSlowed = monster.slowedUntil > currentTime;
    const speed = isSlowed ? MONSTER_SPEED * 0.45 : MONSTER_SPEED;

    monster.element.classList.toggle("slowed", isSlowed);
    monster.x -= speed * deltaSeconds;
    placeMonster(monster);

    if (monster.x <= 0) {
      endGame();
    }
  });
}

// 判断同一行的子弹和小怪是否碰撞。
function checkCollisions(currentTime) {
  const hitDistance = Math.max(28, board.clientWidth / COLS * 0.36);

  bullets.forEach((bullet) => {
    if (bullet.hasHit) {
      return;
    }

    const target = monsters.find((monster) => {
      const sameRow = monster.row === bullet.row;
      const closeEnough = Math.abs(monster.x - bullet.x) < hitDistance;
      return sameRow && closeEnough;
    });

    if (!target) {
      return;
    }

    bullet.hasHit = true;
    bullet.element.remove();
    target.health -= bullet.damage;
    target.healthFill.style.width = `${Math.max(target.health, 0)}%`;
    playHitSound();
    showHitEffect(target.element);

    if (bullet.slowDuration > 0) {
      target.slowedUntil = currentTime + bullet.slowDuration;
    }

    if (target.health <= 0) {
      score += SCORE_PER_MONSTER;
      updateStatus();
      target.isDead = true;
      target.element.remove();
    }
  });

  bullets = bullets.filter((bullet) => !bullet.hasHit);
  monsters = monsters.filter((monster) => !monster.isDead);
}

function showHitEffect(element) {
  element.classList.remove("hit");
  window.setTimeout(() => element.classList.add("hit"), 0);
  window.setTimeout(() => element.classList.remove("hit"), 160);
}

function endGame() {
  isPlaying = false;
  stopTimers();
  showHint("游戏失败，可以点击重新开始。");
  gameOverPanel.hidden = false;
}

function stopTimers() {
  window.clearInterval(sunDropTimer);
  window.clearInterval(shootTimer);
  window.clearInterval(monsterTimer);
  window.clearInterval(musicTimer);
  window.cancelAnimationFrame(animationId);

  fallingSuns.forEach((sunDrop) => {
    window.clearTimeout(sunDrop.timeoutId);
    sunDrop.element.remove();
  });
  fallingSuns = [];
}

// 浏览器通常要求用户先点击页面，才能播放声音；开始按钮正好满足这个条件。
function ensureAudio() {
  if (!audioContext) {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
  }

  if (audioContext.state === "suspended") {
    audioContext.resume();
  }
}

// 用 Web Audio 生成轻快的循环背景音乐，避免额外引入音乐文件。
function startMusic() {
  ensureAudio();
  musicStep = 0;
  playMusicNote();
  musicTimer = window.setInterval(playMusicNote, 360);
}

function playMusicNote() {
  if (!audioContext || !isPlaying) {
    return;
  }

  const melody = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46, 880, 698.46];
  const bass = [261.63, 329.63, 392, 329.63];
  const note = melody[musicStep % melody.length];
  const bassNote = bass[musicStep % bass.length];

  playTone(note, 0.11, 0.045, "triangle");

  if (musicStep % 2 === 0) {
    playTone(bassNote, 0.16, 0.025, "sine");
  }

  musicStep += 1;
}

// 子弹命中小怪时播放短促的打击音效。
function playHitSound() {
  ensureAudio();
  playTone(150, 0.055, 0.13, "square");
  window.setTimeout(() => playTone(95, 0.075, 0.1, "sawtooth"), 35);
}

function playTone(frequency, duration, volume, type) {
  if (!audioContext) {
    return;
  }

  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  const now = audioContext.currentTime;

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start(now);
  oscillator.stop(now + duration + 0.03);
}

// 计算某个格子的中心点，让植物、子弹和小怪都能对齐到行列。
function getCellCenter(row, col) {
  const cellWidth = board.clientWidth / COLS;
  const cellHeight = board.clientHeight / ROWS;

  return {
    x: col * cellWidth + cellWidth / 2,
    y: row * cellHeight + cellHeight / 2,
    cellWidth,
    cellHeight
  };
}

function placeBullet(bullet) {
  bullet.element.style.left = `${bullet.x}px`;
  bullet.element.style.top = `${bullet.y}px`;
  bullet.element.style.transform = "translate(-50%, -50%)";
}

function placeMonster(monster) {
  monster.element.style.left = `${monster.x}px`;
  monster.element.style.top = `${monster.y}px`;
  monster.element.style.transform = "translate(-50%, -50%)";
}

startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", resetGame);
plantButtons.forEach((button) => {
  button.addEventListener("click", () => selectPlant(button.dataset.plant));
});

resetGame();
