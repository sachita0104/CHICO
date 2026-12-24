// ============================================================================
// CHICO CAFE — SANTA'S COFFEE RUN (script.js)
// ============================================================================

// --- 1. DOM ELEMENTS FROM index.html ---
const gameWorld = document.getElementById("game-world");
const santaEl = document.getElementById("santa-player");
const obstaclesLayer = document.querySelector(".obstacles-layer");
const collectiblesLayer = document.querySelector(".collectibles-layer");

const startScreen = document.getElementById("start-screen");
const gameoverModal = document.getElementById("gameover-modal");
const btnStartMic = document.getElementById("btn-start-mic");
const btnStartKeys = document.getElementById("btn-start-keys");
const btnRestart = document.getElementById("btn-restart");

const scoreEl = document.getElementById("score-value");
const streakEl = document.getElementById("streak-value");
const voiceMeterFill = document.getElementById("voice-meter-fill");

const finalScoreEl = document.getElementById("final-score");
const bestStreakEl = document.getElementById("best-streak");
const rewardTitleEl = document.getElementById("reward-title");
const rewardCodeEl = document.getElementById("reward-code");

// Save original HTML elements as templates so we keep the team's exact SVGs
const chimneyTemplate = obstaclesLayer
  ? obstaclesLayer.querySelector(".chimney-pair").cloneNode(true)
  : null;
const beanTemplate = collectiblesLayer
  ? collectiblesLayer.querySelector(".collectible-bean").cloneNode(true)
  : null;
const mochaTemplate = collectiblesLayer
  ? collectiblesLayer.querySelector(".collectible-mocha").cloneNode(true)
  : null;

// --- 2. GAME SETTINGS & VARIABLES ---
const WORLD_WIDTH = 900;
const PLAYABLE_HEIGHT = 546; // 600px viewport minus 54px .ground-snow
const SANTA_X = 115;
const SANTA_W = 84;
const SANTA_H = 72;
const CHIMNEY_W = 78;

let gameRunning = false;
let controlMode = "keys"; // "voice" or "keys"
let animationId = null;

let score = 0;
let streak = 0;
let bestStreak = 0;
let frameCount = 0;
let gameSpeed = 3.6;

let santaY = 235;
let santaVelocity = 0;
let voiceJumpCooldown = 0;

let chimneys = [];
let collectibles = [];

// --- 3. START & RESTART FUNCTIONS ---
function resetGame() {
  score = 0;
  streak = 0;
  frameCount = 0;
  gameSpeed = 3.6;
  santaY = 235;
  santaVelocity = 0;
  voiceJumpCooldown = 0;

  // Clear old chimneys and collectibles from the DOM
  if (obstaclesLayer) obstaclesLayer.innerHTML = "";
  if (collectiblesLayer) collectiblesLayer.innerHTML = "";
  chimneys = [];
  collectibles = [];

  // Reset Santa position and classes
  if (santaEl) {
    santaEl.style.top = santaY + "px";
    santaEl.classList.remove("santa-boost", "santa-dive");
    santaEl.classList.add("santa-fly");
  }

  // Turn off Caffeine Rush until streak reaches 5
  if (gameWorld) {
    gameWorld.classList.remove("caffeine-rush");
  }

  updateHUD();
}

async function startGame(mode) {
  controlMode = mode;

  if (mode === "voice") {
    await initMic();
  }

  resetGame();
  gameRunning = true;

  if (startScreen) startScreen.classList.add("hidden");
  if (gameoverModal) gameoverModal.classList.add("hidden");

  // Spawn first chimney and collectible right away
  spawnChimneyPair(WORLD_WIDTH + 40);
  spawnCollectible(WORLD_WIDTH + 220);

  if (animationId) cancelAnimationFrame(animationId);
  gameLoop();
}

function endGame() {
  gameRunning = false;
  if (animationId) cancelAnimationFrame(animationId);

  playGameOver();

  if (streak > bestStreak) {
    bestStreak = streak;
  }

  // Update Game Over modal numbers
  if (finalScoreEl) finalScoreEl.textContent = score;
  if (bestStreakEl) bestStreakEl.textContent = bestStreak;

  // Unlock Chico Cafe reward tier based on score
  let rewardName = "10% Off Holiday Hot Cocoa";
  let rewardCode = "CHICO-SNOW10";

  if (score >= 40) {
    rewardName = "Free Holiday Peppermint Mocha";
    rewardCode = "CHICO-HOHO26";
  } else if (score >= 20) {
    rewardName = "Free Espresso Boost Add-On";
    rewardCode = "CHICO-FIZZ20";
  }

  if (rewardTitleEl) rewardTitleEl.textContent = rewardName;
  if (rewardCodeEl) rewardCodeEl.textContent = rewardCode;

  if (gameoverModal) gameoverModal.classList.remove("hidden");
}

function updateHUD() {
  if (scoreEl) scoreEl.textContent = score;
  if (streakEl) streakEl.textContent = streak;

  // Turn on Caffeine Rush visual effect at 5+ chimney streak
  if (gameWorld) {
    if (streak >= 5) {
      gameWorld.classList.add("caffeine-rush");
    } else {
      gameWorld.classList.remove("caffeine-rush");
    }
  }
}

// --- 4. SANTA HOP / BOOST ---
function hopSanta(isLoud) {
  if (!gameRunning) return;

  // Loud HO! gives a stronger boost than a soft ho
  santaVelocity = isLoud ? -8.6 : -6.6;
  playJump(isLoud);

  if (santaEl) {
    santaEl.classList.remove("santa-fly", "santa-dive");
    santaEl.classList.add("santa-boost");
  }
}

// --- 5. SPAWN CHIMNEYS & COLLECTIBLES ---
function spawnChimneyPair(startX) {
  if (!obstaclesLayer || !chimneyTemplate) return;

  const gapHeight = 190;
  const minTop = 70;
  const maxTop = PLAYABLE_HEIGHT - gapHeight - 90;
  const topHeight = Math.floor(minTop + Math.random() * (maxTop - minTop));
  const bottomHeight = PLAYABLE_HEIGHT - gapHeight - topHeight;

  const pairEl = chimneyTemplate.cloneNode(true);
  pairEl.style.left = startX + "px";

  const topCol = pairEl.querySelector(".chimney-top");
  const bottomCol = pairEl.querySelector(".chimney-bottom");
  if (topCol) topCol.style.height = topHeight + "px";
  if (bottomCol) bottomCol.style.height = bottomHeight + "px";

  obstaclesLayer.appendChild(pairEl);

  chimneys.push({
    el: pairEl,
    x: startX,
    topHeight: topHeight,
    bottomY: PLAYABLE_HEIGHT - bottomHeight,
    passed: false
  });
}

function spawnCollectible(startX) {
  if (!collectiblesLayer) return;

  // 35% chance for Special Gift (.collectible-mocha), 65% for Bean (.collectible-bean)
  const isSpecial = Math.random() < 0.35;
  const template = isSpecial ? mochaTemplate : beanTemplate;
  if (!template) return;

  const size = isSpecial ? 44 : 38;
  const y = Math.floor(85 + Math.random() * (PLAYABLE_HEIGHT - 190));

  const itemEl = template.cloneNode(true);
  itemEl.style.left = startX + "px";
  itemEl.style.top = y + "px";

  collectiblesLayer.appendChild(itemEl);

  collectibles.push({
    el: itemEl,
    x: startX,
    y: y,
    size: size,
    isSpecial: isSpecial
  });
}

// --- 6. MAIN GAME LOOP ---
function gameLoop() {
  if (!gameRunning) return;

  frameCount++;
  if (voiceJumpCooldown > 0) voiceJumpCooldown--;

  // Speed up slightly as score grows
  gameSpeed = Math.min(6.2, 3.6 + score * 0.03);

  // Check mic volume in Voice Mode
  if (controlMode === "voice") {
    const vol = getMicVolume();
    if (vol > 0 && voiceJumpCooldown === 0) {
      const isLoud = vol >= LOUD_HO_THRESHOLD;
      hopSanta(isLoud);
      voiceJumpCooldown = 14;
    }
  }

  // Gravity & Santa vertical movement
  santaVelocity += 0.34;
  santaY += santaVelocity;

  // Keep Santa from flying above the top edge
  if (santaY < 8) {
    santaY = 8;
    santaVelocity = 0;
  }

  // Update Santa position and tilt class
  if (santaEl) {
    santaEl.style.top = santaY + "px";
    if (santaVelocity > 3.2) {
      santaEl.classList.remove("santa-boost", "santa-fly");
      santaEl.classList.add("santa-dive");
    } else if (santaVelocity > -1) {
      santaEl.classList.remove("santa-boost", "santa-dive");
      santaEl.classList.add("santa-fly");
    }
  }

  // Check if Santa hit the snowy ground
  if (santaY + SANTA_H >= PLAYABLE_HEIGHT) {
    endGame();
    return;
  }

  // Spawn new chimneys and collectibles on intervals
  if (frameCount % 105 === 0) {
    spawnChimneyPair(WORLD_WIDTH + 30);
  }
  if (frameCount % 140 === 0) {
    spawnCollectible(WORLD_WIDTH + 90);
  }

  // Forgiving Santa hitbox
  const santaLeft = SANTA_X + 14;
  const santaRight = SANTA_X + SANTA_W - 14;
  const santaTop = santaY + 12;
  const santaBottom = santaY + SANTA_H - 10;

  // Move chimneys & check collisions / streak
  for (let i = chimneys.length - 1; i >= 0; i--) {
    const c = chimneys[i];
    c.x -= gameSpeed;
    c.el.style.left = c.x + "px";

    // Award streak + score when Santa clears the chimney
    if (!c.passed && c.x + CHIMNEY_W < SANTA_X) {
      c.passed = true;
      streak++;
      if (streak > bestStreak) bestStreak = streak;
      score += 1;
      updateHUD();
    }

    // Check collision with top or bottom chimney
    const hitX = santaRight > c.x + 6 && santaLeft < c.x + CHIMNEY_W - 6;
    const hitTop = santaTop < c.topHeight;
    const hitBottom = santaBottom > c.bottomY;

    if (hitX && (hitTop || hitBottom)) {
      endGame();
      return;
    }

    // Remove off-screen chimney
    if (c.x + CHIMNEY_W < -40) {
      c.el.remove();
      chimneys.splice(i, 1);
    }
  }

  // Move collectibles & check pickup
  for (let i = collectibles.length - 1; i >= 0; i--) {
    const item = collectibles[i];
    item.x -= gameSpeed;
    item.el.style.left = item.x + "px";

    const hitX = santaRight > item.x && santaLeft < item.x + item.size;
    const hitY = santaBottom > item.y && santaTop < item.y + item.size;

    if (hitX && hitY) {
      if (item.isSpecial) {
        score += 5;
        spawnSnow(item.x + item.size / 2, item.y + item.size / 2);
        playSpecialGift();
      } else {
        score += 2;
        playGift();
      }

      item.el.remove();
      collectibles.splice(i, 1);
      updateHUD();
      continue;
    }

    if (item.x + item.size < -40) {
      item.el.remove();
      collectibles.splice(i, 1);
    }
  }

  animationId = requestAnimationFrame(gameLoop);
}

// --- 7. BUTTON, KEYBOARD & TAP EVENT LISTENERS ---
if (btnStartMic) {
  btnStartMic.addEventListener("click", function () {
    startGame("voice");
  });
}

if (btnStartKeys) {
  btnStartKeys.addEventListener("click", function () {
    startGame("keys");
  });
}

if (btnRestart) {
  btnRestart.addEventListener("click", function () {
    startGame(controlMode);
  });
}

if (gameWorld) {
  gameWorld.addEventListener("pointerdown", function () {
    if (gameRunning) {
      hopSanta(false);
    }
  });
}

window.addEventListener("keydown", function (event) {
  if (event.code === "Space" || event.code === "ArrowUp") {
    if (gameRunning) {
      event.preventDefault();
      hopSanta(event.code === "ArrowUp");
    }
  }
});

// ============================================================================
// PART 2 — MEMBER 1: AUDIO, MIC & SNOW FX
// ============================================================================

let audioCtx = null;
let micStream = null;
let micAnalyser = null;
let micDataArray = null;
let micActive = false;

let roomNoiseThreshold = 18; // Ignores quiet background noise (0 to 100)
const LOUD_HO_THRESHOLD = 45; // Matches .meter-threshold-marker (45%) in style.css
let sfxMuted = false;

let snowParticles = [];
let snowLoopRunning = false;

function getAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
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

  gain.gain.setValueAtTime(volume || 0.15, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start();
  osc.stop(ctx.currentTime + duration);
}

// 1. MIC CONTROL
async function initMic(sliderId) {
  if (sliderId) {
    const slider = document.getElementById(sliderId);
    if (slider) {
      roomNoiseThreshold = Number(slider.value) || 18;
      slider.addEventListener("input", function () {
        roomNoiseThreshold = Number(slider.value) || 18;
      });
    }
  }

  const ctx = getAudioContext();
  if (!ctx || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    micActive = false;
    return false;
  }

  try {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const source = ctx.createMediaStreamSource(micStream);

    micAnalyser = ctx.createAnalyser();
    micAnalyser.fftSize = 256;
    source.connect(micAnalyser);

    micDataArray = new Uint8Array(micAnalyser.fftSize);
    micActive = true;
    return true;
  } catch (error) {
    micActive = false;
    return false;
  }
}

function stopMic() {
  if (micStream) {
    micStream.getTracks().forEach(function (track) {
      track.stop();
    });
    micStream = null;
  }
  micAnalyser = null;
  micDataArray = null;
  micActive = false;

  if (voiceMeterFill) {
    voiceMeterFill.style.width = "0%";
  }
}

function getMicVolume() {
  if (!micActive || !micAnalyser || !micDataArray) {
    return 0;
  }

  micAnalyser.getByteTimeDomainData(micDataArray);

  let total = 0;
  for (let i = 0; i < micDataArray.length; i++) {
    total += Math.abs(micDataArray[i] - 128);
  }

  const average = total / micDataArray.length;
  const volume = Math.min(100, Math.round(average * 4));

  if (voiceMeterFill) {
    voiceMeterFill.style.width = volume + "%";
  }

  if (volume < roomNoiseThreshold) {
    return 0;
  }
  return volume;
}

// 2. SNOW SPRINKLE FX (DOM Particles inside #game-world)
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
    dot.style.boxShadow = "0 0 6px " + colors[i % colors.length];
    dot.style.pointerEvents = "none";
    dot.style.zIndex = "15";

    gameWorld.appendChild(dot);

    snowParticles.push({
      el: dot,
      x: x,
      y: y,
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

  if (snowParticles.length > 0) {
    requestAnimationFrame(animateSnowParticles);
  } else {
    snowLoopRunning = false;
  }
}

// 3. SOUND EFFECTS (Generated in code — zero MP3s)
function playJump(isLoud) {
  const startFreq = isLoud ? 380 : 300;
  const endFreq = isLoud ? 620 : 480;

  playTone(startFreq, 0.12, "triangle", 0.15);
  setTimeout(function () {
    playTone(endFreq, 0.1, "triangle", 0.13);
  }, 55);
}

function playGift() {
  playTone(660, 0.12, "sine", 0.15);
}

function playSpecialGift() {
  const notes = [523, 659, 784, 1046];
  notes.forEach(function (note, index) {
    setTimeout(function () {
      playTone(note, 0.14, "triangle", 0.15);
    }, index * 70);
  });
}

function playGameOver() {
  const notes = [659, 587, 523, 392];
  notes.forEach(function (note, index) {
    setTimeout(function () {
      playTone(note, 0.18, "triangle", 0.14);
    }, index * 110);
  });
}

function toggleMute() {
  sfxMuted = !sfxMuted;
  return sfxMuted;
}
