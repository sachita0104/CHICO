// =======================================================
// CHICO — PART 1: CORE GAME ENGINE (Sachita)
// Built with DOM selection, events, arrays, if/else & functions
// =======================================================

// 1. DOM SELECTION (same as Session 18)
const canvas = document.getElementById("game-canvas");
const ctx = canvas.getContext("2d");

const scoreEl = document.querySelector("#score");
const bestScoreEl = document.querySelector("#best-score");
const micFillEl = document.querySelector("#mic-meter-fill");
const startScreen = document.querySelector("#start-screen");
const gameoverScreen = document.querySelector("#gameover-screen");

const voiceBtn = document.querySelector("#btn-mode-voice");
const tapBtn = document.querySelector("#btn-mode-tap");
const startBtn = document.querySelector("#btn-start");
const restartBtn = document.querySelector("#btn-restart");

// 2. GAME STATE (variables + localStorage)
let gameState = "start"; // "start" | "playing" | "gameover"
let useVoiceMode = true;
let score = 0;
let bestScore = Number(localStorage.getItem("chico_best")) || 0;
bestScoreEl.textContent = bestScore;

// Player object (Santa)
const santa = {
  x: 110,
  y: 200,
  w: 36,
  h: 36,
  vy: 0,
  gravity: 0.45,
  jumpPower: -8.5
};

// Arrays to store moving chimneys, gifts, and snow particles
let chimneys = [];
let gifts = [];
let particles = [];
let frameCount = 0;

// 3. EVENT LISTENERS (DOM + keyboard + canvas tap)
voiceBtn.addEventListener("click", () => {
  useVoiceMode = true;
  voiceBtn.classList.add("active");
  tapBtn.classList.remove("active");
});

tapBtn.addEventListener("click", () => {
  useVoiceMode = false;
  tapBtn.classList.add("active");
  voiceBtn.classList.remove("active");
});

startBtn.addEventListener("click", startGame);
restartBtn.addEventListener("click", startGame);

window.addEventListener("keydown", (event) => {
  if (event.code === "Space" && gameState === "playing") {
    event.preventDefault(); // stops page scroll
    jumpSanta();
  }
});

canvas.addEventListener("click", () => {
  if (gameState === "playing" && !useVoiceMode) {
    jumpSanta();
  }
});

// 4. CORE ACTIONS
async function startGame() {
  if (useVoiceMode) {
    await initMic(); // Member 2's mic setup
  }

  // Reset state
  score = 0;
  frameCount = 0;
  chimneys = [];
  gifts = [];
  particles = [];
  santa.y = 200;
  santa.vy = 0;

  scoreEl.textContent = "0";
  startScreen.classList.add("hidden");
  gameoverScreen.classList.add("hidden");

  gameState = "playing";
  requestAnimationFrame(gameLoop);
}

function jumpSanta() {
  santa.vy = santa.jumpPower;
  playJump(); // Member 2's sound
}

function getRewardTier(points) {
  if (points >= 500) return { tier: "Santa's VIP", code: "CHICO50 (Free Gift Box!)" };
  if (points >= 250) return { tier: "Gift Collector", code: "CHICO20 (20% OFF)" };
  if (points >= 100) return { tier: "Chimney Jumper", code: "CHICO10 (10% OFF)" };
  return { tier: "Snowflake Starter", code: "Score 100+ to unlock a reward!" };
}

function endGame() {
  gameState = "gameover";
  playGameOver(); // Member 2's sound

  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem("chico_best", bestScore);
    bestScoreEl.textContent = bestScore;
  }

  const reward = getRewardTier(score);
  document.querySelector("#final-score").textContent = score;
  document.querySelector("#final-best").textContent = bestScore;
  document.querySelector("#reward-tier").textContent = reward.tier;
  document.querySelector("#reward-code").textContent = reward.code;

  gameoverScreen.classList.remove("hidden");
}

function isHit(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

// 5. MAIN LOOP (runs every frame while playing)
function gameLoop() {
  if (gameState !== "playing") return;
  frameCount++;

  // Voice trigger (with cooldown so 1 shout = 1 hop)
  if (useVoiceMode) {
    const vol = getMicVolume();
    micFillEl.style.width = Math.min(100, vol * 2) + "%";
    if (vol > 25 && santa.vy > 0) {
      jumpSanta();
    }
  }

  // Gravity & bounds check
  santa.vy += santa.gravity;
  santa.y += santa.vy;
  if (santa.y < 0 || santa.y + santa.h > canvas.height) {
    return endGame();
  }

  // Spawn chimney + gift pair
  if (frameCount % 100 === 0) {
    const gap = 135;
    const topHeight = 60 + Math.random() * 150;
    const bottomY = topHeight + gap;

    chimneys.push({ x: canvas.width, y: 0, w: 60, h: topHeight });
    chimneys.push({
      x: canvas.width,
      y: bottomY,
      w: 60,
      h: canvas.height - bottomY
    });

    const isSpecial = Math.random() < 0.3;
    gifts.push({
      x: canvas.width + 14,
      y: topHeight + gap / 2 - 12,
      w: isSpecial ? 26 : 20,
      h: isSpecial ? 26 : 20,
      special: isSpecial
    });
  }

  // Clear canvas
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Move & draw chimneys + check collision
  ctx.fillStyle = "#426B59";
  for (let i = chimneys.length - 1; i >= 0; i--) {
    const c = chimneys[i];
    c.x -= 3;
    ctx.fillRect(c.x, c.y, c.w, c.h);

    if (isHit(santa, c)) {
      return endGame();
    }
    if (c.x + c.w < 0) {
      chimneys.splice(i, 1);
    }
  }

  // Move, draw & collect gifts
  for (let i = gifts.length - 1; i >= 0; i--) {
    const g = gifts[i];
    g.x -= 3;
    ctx.fillStyle = g.special ? "#F4A261" : "#E85D04";
    ctx.fillRect(g.x, g.y, g.w, g.h);

    if (isHit(santa, g)) {
      if (g.special) {
        score += 30;
        playSpecialGift();
        spawnSnow(g.x, g.y); // Member 2's snow sprinkle
      } else {
        score += 10;
        playGift();
      }
      scoreEl.textContent = score;
      gifts.splice(i, 1);
      continue;
    }

    if (g.x + g.w < 0) {
      gifts.splice(i, 1);
    }
  }

  // Draw Santa placeholder
  ctx.fillStyle = "#EAF0F7";
  ctx.fillRect(santa.x, santa.y, santa.w, santa.h);

  // Draw snow particles (Member 2)
  updateAndDrawSnow();

  requestAnimationFrame(gameLoop);
}

// ============================================================================
// CHICO CAFE — SANTA'S COFFEE RUN (script.js)
// Audio, Mic & Snow FX// Basic JavaScript (Functions, Arrays, Loops, DOM Manipulation, Async/Await)
// ============================================================================

// --- 1. DOM ELEMENTS FROM index.html ---
const gameWorld = document.getElementById("game-world");
const voiceMeterFill = document.getElementById("voice-meter-fill");

// --- 2. SHARED STATE VARIABLES ---
let audioCtx = null;
let micStream = null;
let micAnalyser = null;
let micDataArray = null;
let micActive = false;

let roomNoiseThreshold = 18; // Ignores quiet background noise (0 to 100)
const LOUD_HO_THRESHOLD = 45; // Matches .meter-threshold-marker (45%) in style.css
let sfxMuted = false;

let snowParticles = []; // Array of active snow sprinkle DOM particles
let snowLoopRunning = false;

// --- 3. WEB AUDIO API HELPERS (NO MP3 FILES) ---
function getAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }

  // Resume audio after first user click/tap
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

// ============================================================================
// 4. MIC CONTROL — initMic() & getMicVolume()
// ============================================================================

// Call this when #btn-start-mic ("Play with Voice") is clicked.
// Optional: pass a room-noise slider id if you add an <input type="range">.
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

// Stops the microphone stream cleanly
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

// Optional helper to update room-noise threshold from code
function setNoiseThreshold(value) {
  roomNoiseThreshold = Number(value) || 18;
}

// Call this every frame inside the game loop.
// Updates #voice-meter-fill automatically and returns loudness (0 to 100).
// Returns 0 when below roomNoiseThreshold; >= 45 means "Loud HO!" super hop.
function getMicVolume() {
  if (!micActive || !micAnalyser || !micDataArray) {
    return 0;
  }

  micAnalyser.getByteTimeDomainData(micDataArray);

  let total = 0;
  for (let i = 0; i < micDataArray.length; i++) {
    // 128 is silence in byte time-domain audio data
    total += Math.abs(micDataArray[i] - 128);
  }

  const average = total / micDataArray.length;
  const volume = Math.min(100, Math.round(average * 4));

  // Update the HUD voice meter bar in index.html
  if (voiceMeterFill) {
    voiceMeterFill.style.width = volume + "%";
  }

  if (volume < roomNoiseThreshold) {
    return 0;
  }

  return volume;
}

// ============================================================================
// 5. SNOW SPRINKLE FX — spawnSnow(x, y) (DOM Particles inside #game-world)
// ============================================================================

// Call spawnSnow(x, y) when Santa collects a special gift (.collectible-mocha).
// x and y are coordinates inside #game-world (e.g. left and top of the gift).
function spawnSnow(x, y) {
  if (!gameWorld) return;

  const colors = ["#FFFFFF", "#DCEBE2", "#F3D97D", "#D4AF37"];

  for (let i = 0; i < 24; i++) {
    const angle = (Math.PI * 2 * i) / 24;
    const speed = 1.6 + Math.random() * 3.4;
    const size = 4 + Math.random() * 5;

    // Create a snowflake dot in the DOM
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

  // Start animating particles if the loop is not already running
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
    p.vy += 0.1; // Gentle gravity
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

// ============================================================================
// 6. SOUND EFFECTS — Generated in Code (Zero MP3s)
// ============================================================================

// Pass true for a "Loud HO!" boost jump, or leave empty for a regular hop
function playJump(isLoud) {
  const startFreq = isLoud ? 380 : 300;
  const endFreq = isLoud ? 620 : 480;

  playTone(startFreq, 0.12, "triangle", 0.15);
  setTimeout(function () {
    playTone(endFreq, 0.1, "triangle", 0.13);
  }, 55);
}

// Regular gift / coffee bean (.collectible-bean) pickup chime
function playGift() {
  playTone(660, 0.12, "sine", 0.15);
}

// Special gift (.collectible-mocha) sparkling holiday arpeggio
function playSpecialGift() {
  const notes = [523, 659, 784, 1046];
  notes.forEach(function (note, index) {
    setTimeout(function () {
      playTone(note, 0.14, "triangle", 0.15);
    }, index * 70);
  });
}

// Game over descending holiday melody
function playGameOver() {
  const notes = [659, 587, 523, 392];
  notes.forEach(function (note, index) {
    setTimeout(function () {
      playTone(note, 0.18, "triangle", 0.14);
    }, index * 110);
  });
}

// Optional mute toggle helper
function toggleMute() {
  sfxMuted = !sfxMuted;
  return sfxMuted;
}
