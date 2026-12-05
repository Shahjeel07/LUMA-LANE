# LUMA LANE

**Studio:** Jeel's Development  
**Tagline:** *DRIVE THE LIGHT. BRING THE CITY ALIVE.*  
**Genre:** 2D Arcade / Endless Driving / Collect & Avoid

---

## Project Structure

```text
LUMA-LANE/
├── index.html          # Main HTML layout for intro, menus, HUD, and overlays
├── css/
│   └── style.css       # Neon dark-theme styling, glassmorphism, animations & responsive rules
├── js/
│   ├── storage.js      # Saves best score, total energy, unlocked cars & settings to localStorage
│   ├── audio.js        # Web Audio API synthesizer for music, engine hum, and sound effects
│   ├── effects.js      # Particle bursts, expanding rings, floating popups & screen shake
│   ├── player.js       # 3 car color themes, vector car drawing & 3-lane steering logic
│   ├── intro.js        # 6-scene cinematic opening sequence (~9 seconds) with Skip option
│   ├── game.js         # Core Canvas game loop, road, buildings, orbs, obstacles & progression
│   ├── ui.js           # Menu navigation, Garage preview, HUD updates, Settings & controls
│   └── main.js         # Connects all modules when the page loads
└── README.md           # Project guide & customization instructions
```

---

## How to Run Locally (VS Code Live Server)

1. Open the `LUMA-LANE` folder in **VS Code**.
2. Install or enable the **Live Server** extension by Ritwick Dey.
3. Right-click `index.html` and choose **Open with Live Server**.
4. The game will launch in your default browser!

---

## Controls

- **Desktop:** `Arrow Left` / `Arrow Right` or `A` / `D` to switch lanes; `P` or `Esc` to pause.
- **Mobile / Touch:** Tap the left or right side of the screen, or use the on-screen left/right arrow buttons.

---

## Beginner Customization Guide

- **Change the Car Design:** Open `js/player.js` and edit `drawSleekCar()`. You can adjust the chassis curves, canopy shape, taillights, or headlight beam length.
- **Change Car or UI Colors:**
  - Car themes live in `CAR_CATALOG` inside `js/player.js` (`primary`, `secondary`, `underglow`, `trailColor`).
  - Menu/UI neon palette variables live at the top of `css/style.css` under `:root`.
- **Change Sounds & Music:** Open `js/audio.js`. You can adjust the synthwave note frequencies in `startMusic()`, or change oscillator waveforms (`sine`, `triangle`, `sawtooth`) and frequencies in methods like `playCollectBlue()` and `playCollectGolden()`.
- **Add New Obstacles:** In `js/game.js`, look at `_spawnWave()` and `_drawObstacle()`. You can add new `type` values (for example `'moving-obstacle'` or `'laser-gate'`) and draw them with custom Canvas shapes.
- **Adjust Difficulty & Speed:** In `js/game.js`:
  - `this.minSpeed` (`350`) and `this.maxSpeed` (`760`) control starting and top speeds.
  - `this.score * 0.14` controls how fast speed ramps up.
  - `interval` inside `_update()` controls how often waves spawn.
