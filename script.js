// ============================================================================
// CHICO CAFE — SANTA'S COFFEE RUN (script.js)
// Member 1: Audio, Mic & Snow FX
// Basic JavaScript (Functions, Arrays, Loops, DOM Manipulation, Async/Await)
// Matched to sachita0104/CHICO index.html & style.css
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