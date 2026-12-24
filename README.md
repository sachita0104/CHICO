# CHICO— Santa's Coffee Run

A 2D holiday arcade game built for **GAME-I-THON: Christmas Edition** (hosted by **B/STACK — BST Tech Club**), strictly following the 3-file constraint (`index.html`, `style.css`, and `script.js` with zero external assets).

## Features
- **Voice & Keyboard Controls:** Fly Santa using Web Audio API microphone volume detection (**Soft "ho"** for a low hop, **Loud "HO!"** for a high jump) or keyboard/tap controls (`Space`, `ArrowUp`, or click).
- **Spacing-Based Chimney Spawning:** Uses horizontal spacing checks (`CHIMNEY_SPACING = 285` in `script.js`) to prevent overhanging chimney caps from overlapping across viewport sizes.
- **Collectibles & Streaks:** Gather golden coffee beans (`+10`) and peppermint mocha cups (`+30` with snow-sprinkle particle effects). Reaching a **5+ streak** triggers **Caffeine Rush** speed and border effects.
- **Synthesized Audio:** Sound effects generated at runtime via the Web Audio API (no external MP3s).
- **Cafe Reward Tiers:** Unlocks voucher codes on game over based on score:
  - `40+`: `CHICO-HOHO10` (10% Off Holiday Treat)
  - `100+`: `CHICO-HOHO20` (20% Off Cafe Order)
  - `200+`: `CHICO-HOHO50` (Free Holiday Peppermint Mocha)

## Project Structure
- `index.html` — Viewport, HUD, start/game-over modals, SVG sprites, and `<script src="script.js" defer></script>`.
- `style.css` — Deduplicated 2D arcade layout, sky/ground layers, animations, and responsive scaling.
- `script.js` — Game loop, spacing-based obstacle spawning, collision detection, Web Audio SFX, mic meter, and `localStorage` best score/streak tracking.

## Running Locally
1. Open the project folder in **VS Code**.
2. Confirm `index.html` includes `<script src="script.js" defer></script>` before `</body>`.
3. Launch via **Go Live** (Live Server) or a local static server so microphone permissions (`getUserMedia`) and `AudioContext` work reliably.

## Controls
- **Voice Mode:** Allow microphone access when prompted; speak softly to hop or loudly to boost.
- **Keys / Tap Mode:** Press `Space` or `ArrowUp`, or click inside `#game-world`.