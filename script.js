
const gameWorld = document.getElementById("game-world");
const santaEl = document.getElementById("santa-player");
const obstaclesLayer = document.querySelector(".obstacles-layer");
const collectiblesLayer = document.querySelector(".collectibles-layer");

const scoreEl = document.getElementById("score-value");
const streakEl = document.getElementById("streak-value");
const voiceMeterFill = document.getElementById("voice-meter-fill");

const startScreen = document.getElementById("start-screen");
const gameoverModal = document.getElementById("gameover-modal");
const finalScoreEl = document.getElementById("final-score");
const bestStreakEl = document.getElementById("best-streak");
const rewardTitleEl = document.getElementById("reward-title");
const rewardCodeEl = document.getElementById("reward-code");

const startMicBtn = document.getElementById("btn-start-mic");
const startKeysBtn = document.getElementById("btn-start-keys");
const restartBtn = document.getElementById("btn-restart");
const switchVoiceBtn = document.getElementById("btn-switch-voice");
const switchKeysBtn = document.getElementById("btn-switch-keys");
const returnMenuBtn = document.getElementById("btn-return-menu");

let audioCtx = null;
let micStream = null;
let micAnalyser = null;
let micDataArray = null;
let micActive = false;

const roomNoiseThreshold = 18;
const LOUD_HO_THRESHOLD = 45;
const sfxMuted = false;

let snowParticles = [];
let snowLoopRunning = false;

const WORLD_WIDTH = 900;
const WORLD_HEIGHT = 600;
const GROUND_HEIGHT = 54;
const CHIMNEY_WIDTH = 78;
const CHIMNEY_SPACING = 285;

let gameState = "start";
let useVoiceMode = false;
let animFrameId = null;

let score = 0;
let streak = 0;
let bestStreak = Number(localStorage.getItem("chico_best_streak")) || 0;
let bestScore = Number(localStorage.getItem("chico_best")) || 0;
let frameCount = 0;
let lastVoiceHopFrame = -25;

const santa = {
  x: 115,
  y: 235,
  w: 64,
  h: 56,
  vy: 0,
  gravity: 0.42,
  softJump: -7.6,
  loudJump: -10.4
};

let chimneyPairs = [];
let collectibles = [];

function getWorldWidth() {
  return gameWorld && gameWorld.clientWidth ? gameWorld.clientWidth : WORLD_WIDTH;
}

function getPlayableBottom() {
  const h = gameWorld && gameWorld.clientHeight ? gameWorld.clientHeight : WORLD_HEIGHT;
  return h - GROUND_HEIGHT;
}

function getAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) audioCtx = new AudioContextClass();
  }
  if (audioCtx && audioCtx.state === "suspended") {
    audioCtx.resume().catch(function () {});
  }
  return audioCtx;
}

function playTone(frequency, duration, waveType, volume) {
  if (sfxMuted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = waveType || "sine";
  osc.frequency.value = frequency;

  gain.gain.setValueAtTime(volume || 0.14, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + duration);
}

function playJump(isLoud) {
  playTone(isLoud ? 380 : 300, 0.12, "triangle", 0.15);
  setTimeout(function () {
    playTone(isLoud ? 620 : 480, 0.1, "triangle", 0.13);
  }, 55);
}

function playGift() { playTone(660, 0.12, "sine", 0.15); }

function playSpecialGift() {
  [523, 659, 784, 1046].forEach(function (note, idx) {
    setTimeout(function () { playTone(note, 0.14, "triangle", 0.15); }, idx * 70);
  });
}

function playGameOver() {
  [659, 587, 523, 392].forEach(function (note, idx) {
    setTimeout(function () { playTone(note, 0.18, "triangle", 0.14); }, idx * 110);
  });
}

async function initMic() {
  const ctx = getAudioContext();
  if (!ctx || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return false;
  try {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const source = ctx.createMediaStreamSource(micStream);
    micAnalyser = ctx.createAnalyser();
    micAnalyser.fftSize = 256;
    source.connect(micAnalyser);
    micDataArray = new Uint8Array(micAnalyser.fftSize);
    micActive = true;
    return true;
  } catch (err) {
    console.warn("Mic unavailable:", err);
    micActive = false;
    return false;
  }
}

function stopMic() {
  if (micStream) {
    micStream.getTracks().forEach(function (t) { t.stop(); });
    micStream = null;
  }
  micAnalyser = null;
  micDataArray = null;
  micActive = false;
  if (voiceMeterFill) voiceMeterFill.style.width = "0%";
}

function getMicVolume() {
  if (!micActive || !micAnalyser || !micDataArray) return 0;
  micAnalyser.getByteTimeDomainData(micDataArray);
  let total = 0;
  for (let i = 0; i < micDataArray.length; i++) {
    total += Math.abs(micDataArray[i] - 128);
  }
  const volume = Math.min(100, Math.round((total / micDataArray.length) * 4));
  if (voiceMeterFill) voiceMeterFill.style.width = volume + "%";
  return volume < roomNoiseThreshold ? 0 : volume;
}

function spawnSnow(x, y) {
  if (!gameWorld) return;
  const colors = ["#FFFFFF", "#DCEBE2", "#F3D97D", "#D4AF37"];
  for (let i = 0; i < 24; i++) {
    const angle = (Math.PI * 2 * i) / 24;
    const speed = 1.6 + Math.random() * 3.4;
    const size = 4 + Math.random() * 5;
    const dot = document.createElement("div");
    dot.style.position = "absolute";
    dot.style.left = x + "px";
    dot.style.top = y + "px";
    dot.style.width = size + "px";
    dot.style.height = size + "px";
    dot.style.borderRadius = "50%";
    dot.style.backgroundColor = colors[i % colors.length];
    dot.style.pointerEvents = "none";
    dot.style.zIndex = "15";
    gameWorld.appendChild(dot);

    snowParticles.push({
      el: dot, x: x, y: y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.8,
      life: 45
    });
  }
  if (!snowLoopRunning) {
    snowLoopRunning = true;
    animateSnowParticles();
  }
}

function animateSnowParticles() {
  for (let i = snowParticles.length - 1; i >= 0; i--) {
    const p = snowParticles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.1;
    p.life--;
    if (p.life <= 0) {
      p.el.remove();
      snowParticles.splice(i, 1);
      continue;
    }
    p.el.style.left = p.x + "px";
    p.el.style.top = p.y + "px";
    p.el.style.opacity = String(p.life / 45);
  }
  if (snowParticles.length > 0) requestAnimationFrame(animateSnowParticles);
  else snowLoopRunning = false;
}

function clearEntities() {
  if (obstaclesLayer) obstaclesLayer.innerHTML = "";
  if (collectiblesLayer) collectiblesLayer.innerHTML = "";
  chimneyPairs = [];
  collectibles = [];
}

function canSpawnChimney() {
  if (chimneyPairs.length === 0) return true;
  const lastPair = chimneyPairs[chimneyPairs.length - 1];
  return lastPair.x <= getWorldWidth() - CHIMNEY_SPACING;
}

function createChimneyElement(topH, bottomH, leftX, zIndex) {
  const pair = document.createElement("div");
  pair.className = "chimney-pair";
  pair.style.left = leftX + "px";
  pair.style.zIndex = String(zIndex);

  const topEl = document.createElement("div");
  topEl.className = "chimney-top";
  topEl.style.height = topH + "px";
  topEl.innerHTML = '<div class="chimney-brick-body"></div><div class="chimney-cap"><div class="chimney-gold-trim"></div><div class="chimney-snow"></div></div>';

  const bottomEl = document.createElement("div");
  bottomEl.className = "chimney-bottom";
  bottomEl.style.height = bottomH + "px";
  bottomEl.innerHTML = '<div class="chimney-cap"><div class="chimney-snow"></div><div class="chimney-gold-trim"></div></div><div class="chimney-brick-body"></div>';

  pair.appendChild(topEl);
  pair.appendChild(bottomEl);
  obstaclesLayer.appendChild(pair);
  return pair;
}

function createCollectibleElement(isSpecial, leftX, topY) {
  const el = document.createElement("div");
  el.className = isSpecial ? "collectible-mocha" : "collectible-bean";
  el.style.left = leftX + "px";
  el.style.top = topY + "px";
  el.innerHTML = isSpecial
    ? '<svg viewBox="0 0 44 48" class="collectible-svg"><path d="M12,18 C12,11 18,9 22,10 C25,5 32,9 32,18 Z" fill="#FFFFFF" stroke="#231107" stroke-width="2.2" /><polygon points="11,18 33,18 29,42 15,42" fill="#C41E3A" stroke="#231107" stroke-width="2.4" /><rect x="9.5" y="16" width="25" height="4.5" rx="2" fill="#D4AF37" stroke="#231107" stroke-width="2" /></svg>'
    : '<svg viewBox="0 0 40 40" class="collectible-svg"><g transform="rotate(-24 20 20)"><ellipse cx="20" cy="20" rx="11" ry="15" fill="#D4AF37" stroke="#231107" stroke-width="2.6" /><path d="M20,6 C15,14 25,26 20,34" fill="none" stroke="#231107" stroke-width="2.6" /></g></svg>';
  collectiblesLayer.appendChild(el);
  return el;
}

function spawnWave() {
  if (!obstaclesLayer || !collectiblesLayer) return;
  const playableBottom = getPlayableBottom();
  const worldWidth = getWorldWidth();
  const gap = 165;
  const minTop = 75;
  const maxTop = playableBottom - gap - 85;
  const topH = Math.round(minTop + Math.random() * Math.max(40, maxTop - minTop));
  const bottomH = Math.max(60, playableBottom - topH - gap);
  const spawnX = worldWidth + 24;
  const zIndex = chimneyPairs.length % 2 === 0 ? 4 : 3;

  const el = createChimneyElement(topH, bottomH, spawnX, zIndex);
  chimneyPairs.push({
    el: el, x: spawnX, w: CHIMNEY_WIDTH,
    topH: topH, bottomY: playableBottom - bottomH, bottomH: bottomH,
    passed: false
  });

  const isSpecial = Math.random() < 0.3;
  const giftY = topH + gap / 2 - 22;
  const giftX = spawnX + 18;
  const giftEl = createCollectibleElement(isSpecial, giftX, giftY);
  collectibles.push({ el: giftEl, x: giftX, y: giftY, w: 40, h: 40, special: isSpecial });
}

async function startGame(voiceMode) {
  if (animFrameId) {
    cancelAnimationFrame(animFrameId);
    animFrameId = null;
  }

  useVoiceMode = Boolean(voiceMode);
  if (useVoiceMode) {
    const ok = await initMic();
    if (!ok) useVoiceMode = false;
  } else {
    stopMic();
  }

  clearEntities();
  score = 0;
  streak = 0;
  frameCount = 0;
  lastVoiceHopFrame = -25;
  santa.y = 235;
  santa.vy = 0;

  if (scoreEl) scoreEl.textContent = "0";
  if (streakEl) streakEl.textContent = "0";
  if (gameWorld) gameWorld.classList.remove("caffeine-rush");

  if (santaEl) {
    santaEl.style.left = santa.x + "px";
    santaEl.style.top = santa.y + "px";
    santaEl.className = "santa-playing santa-fly";
  }

  if (startScreen) startScreen.classList.add("hidden");
  if (gameoverModal) gameoverModal.classList.add("hidden");

  gameState = "playing";
  spawnWave();
  animFrameId = requestAnimationFrame(gameLoop);
}

function jumpSanta(isLoud) {
  santa.vy = isLoud ? santa.loudJump : santa.softJump;
  if (santaEl) {
    santaEl.classList.remove("santa-fly", "santa-dive", "santa-boost");
    santaEl.classList.add("santa-playing", isLoud ? "santa-boost" : "santa-fly");
  }
  playJump(Boolean(isLoud));
}

function getRewardTier(points) {
  if (points >= 200) return { title: "Free Holiday Peppermint Mocha", code: "CHICO-HOHO50" };
  if (points >= 100) return { title: "20% Off Cafe Order", code: "CHICO-HOHO20" };
  if (points >= 40) return { title: "10% Off Holiday Treat", code: "CHICO-HOHO10" };
  return { title: "Score 40+ to Unlock a Voucher", code: "CHICO-RUN" };
}

function endGame() {
  if (gameState === "gameover") return;
  gameState = "gameover";

  if (animFrameId) {
    cancelAnimationFrame(animFrameId);
    animFrameId = null;
  }
  stopMic();
  playGameOver();

  if (score > bestScore) { bestScore = score; localStorage.setItem("chico_best", String(bestScore)); }
  if (streak > bestStreak) { bestStreak = streak; localStorage.setItem("chico_best_streak", String(bestStreak)); }

  const reward = getRewardTier(score);
  if (finalScoreEl) finalScoreEl.textContent = String(score);
  if (bestStreakEl) bestStreakEl.textContent = String(bestStreak);
  if (rewardTitleEl) rewardTitleEl.textContent = reward.title;
  if (rewardCodeEl) rewardCodeEl.textContent = reward.code;

  if (santaEl) {
    santaEl.classList.remove("santa-fly", "santa-boost");
    santaEl.classList.add("santa-playing", "santa-dive");
  }
  if (gameoverModal) gameoverModal.classList.remove("hidden");
}

function rectsOverlap(ax, ay, aw, ah, bx, by, bw, bh) {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}

function gameLoop() {
  if (gameState !== "playing") return;
  frameCount++;

  if (useVoiceMode) {
    const vol = getMicVolume();
    if (vol > 0 && santa.vy > -1 && frameCount - lastVoiceHopFrame > 14) {
      lastVoiceHopFrame = frameCount;
      jumpSanta(vol >= LOUD_HO_THRESHOLD);
    }
  }

  santa.vy += santa.gravity;
  santa.y += santa.vy;
  const playableBottom = getPlayableBottom();

  if (santaEl) {
    santaEl.style.top = santa.y + "px";
    if (santa.vy > 5.5 && !santaEl.classList.contains("santa-boost")) {
      santaEl.classList.remove("santa-fly");
      santaEl.classList.add("santa-dive");
    }
  }

  if (santa.y < 0 || santa.y + santa.h >= playableBottom) {
    endGame();
    return;
  }

  if (canSpawnChimney()) spawnWave();
  const speed = streak >= 5 ? 4.4 : 3.2;

  for (let i = chimneyPairs.length - 1; i >= 0; i--) {
    const pair = chimneyPairs[i];
    pair.x -= speed;
    pair.el.style.left = pair.x + "px";

    const hitTop = rectsOverlap(santa.x + 8, santa.y + 6, santa.w - 16, santa.h - 10, pair.x, 0, pair.w, pair.topH);
    const hitBottom = rectsOverlap(santa.x + 8, santa.y + 6, santa.w - 16, santa.h - 10, pair.x, pair.bottomY, pair.w, pair.bottomH);
    if (hitTop || hitBottom) { endGame(); return; }

    if (!pair.passed && pair.x + pair.w < santa.x) {
      pair.passed = true;
      score += 5;
      streak += 1;
      if (scoreEl) scoreEl.textContent = String(score);
      if (streakEl) streakEl.textContent = String(streak);
      if (gameWorld) gameWorld.classList.toggle("caffeine-rush", streak >= 5);
    }

    if (pair.x + pair.w < -140) { pair.el.remove(); chimneyPairs.splice(i, 1); }
  }

  for (let i = collectibles.length - 1; i >= 0; i--) {
    const item = collectibles[i];
    item.x -= speed;
    item.el.style.left = item.x + "px";

    if (rectsOverlap(santa.x, santa.y, santa.w, santa.h, item.x, item.y, item.w, item.h)) {
      if (item.special) { score += 30; streak += 2; playSpecialGift(); spawnSnow(item.x + 20, item.y + 20); }
      else { score += 10; streak += 1; playGift(); }
      if (scoreEl) scoreEl.textContent = String(score);
      if (streakEl) streakEl.textContent = String(streak);
      if (gameWorld) gameWorld.classList.toggle("caffeine-rush", streak >= 5);
      item.el.remove();
      collectibles.splice(i, 1);
      continue;
    }

    if (item.x + item.w < -100) { item.el.remove(); collectibles.splice(i, 1); }
  }

  animFrameId = requestAnimationFrame(gameLoop);
}

if (startMicBtn) startMicBtn.addEventListener("click", function () { startGame(true); });
if (startKeysBtn) startKeysBtn.addEventListener("click", function () { startGame(false); });
if (restartBtn) restartBtn.addEventListener("click", function () { startGame(useVoiceMode); });
if (switchVoiceBtn) switchVoiceBtn.addEventListener("click", function () { startGame(true); });
if (switchKeysBtn) switchKeysBtn.addEventListener("click", function () { startGame(false); });

if (returnMenuBtn) {
  returnMenuBtn.addEventListener("click", function () {
    if (animFrameId) { cancelAnimationFrame(animFrameId); animFrameId = null; }
    stopMic();
    clearEntities();
    gameState = "start";
    if (gameoverModal) gameoverModal.classList.add("hidden");
    if (startScreen) startScreen.classList.remove("hidden");
  });
}

window.addEventListener("keydown", function (event) {
  if ((event.code === "Space" || event.code === "ArrowUp") && gameState === "playing") {
    event.preventDefault();
    jumpSanta(false);
  }
});

if (gameWorld) {
  gameWorld.addEventListener("click", function (event) {
    if (event.target.closest("button")) return;
    if (gameState === "playing" && !useVoiceMode) jumpSanta(false);
  });
}

// === AUTO-SCALE FOR MOBILE & DESKTOP ===
function resizeGameWorld() {
  const world = document.getElementById("game-world");
  if (!world) return;

  const scale = Math.min(
    window.innerWidth / 900,
    window.innerHeight / 600,
    1 // never stretch bigger than 900x600 on desktop
  );

  world.style.transform = `scale(${scale})`;
}

window.addEventListener("resize", resizeGameWorld);
window.addEventListener("orientationchange", resizeGameWorld);
resizeGameWorld();

// === INSTANT TOUCH JUMP ===
const gameArea = document.getElementById("game-world");
if (gameArea) {
  gameArea.addEventListener("pointerdown", (e) => {
    // Don't trigger a jump when tapping UI buttons
    if (e.target.closest("button")) return;
    e.preventDefault();
    if (typeof jump === "function") jump();
  }, { passive: false });
}