/* ==========================================================================
   LUMA LANE — CORE GAME ENGINE (game.js)
   Manages the Canvas game loop, delta-time movement, scrolling neon road,
   roadside city buildings, orb/obstacle spawning, collisions, and progression.
   ========================================================================== */

(function (global) {
  class LumaGame {
    constructor(canvas, uiCallbacks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.ui = uiCallbacks;

      this.width = window.innerWidth;
      this.height = window.innerHeight;

      this.mode = 'menu'; // 'menu' | 'playing' | 'paused' | 'dying' | 'gameover'
      this.rafId = null;
      this.lastTime = 0;

      // Road layout
      this.roadLeft = 0;
      this.roadWidth = 360;
      this.laneWidth = 120;
      this.laneCenters = [0, 0, 0];
      this.roadOffset = 0;

      // Player
      this.player = new global.LumaPlayer.Player();
      this.selectedCarId = 'electric-blue';

      // World objects
      this.items = []; // Orbs and obstacles
      this.buildings = [];
      this.spawnTimer = 0;
      this.lastObstacleWave = [];

      // Run stats & progression
      this.score = 0;
      this.displayScore = 0;
      this.energy = 0;
      this.cityLevel = 0;
      this.cityBrightness = 0; // Smoothly lerps up as sectors are restored
      this.speed = 350;
      this.minSpeed = 350;
      this.maxSpeed = 760;

      // Slow-motion effect (golden orb)
      this.slowMoTimer = 0;
      this.timeScale = 1;

      // Crash aftermath delay before showing Game Over overlay
      this.deathTimer = 0;

      // Global animation clock
      this.clock = 0;

      this._resize();
      this._initBuildings();
      global.LumaEffects.initAmbientMotes(this.width, this.height, 36);
    }

    _resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = window.innerWidth;
      this.height = window.innerHeight;

      this.canvas.width = this.width * dpr;
      this.canvas.height = this.height * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Responsive 3-lane road sizing
      if (this.width < 520) {
        this.roadWidth = Math.max(230, this.width * 0.78);
      } else {
        this.roadWidth = Math.min(410, this.width * 0.52);
      }

      this.roadLeft = (this.width - this.roadWidth) / 2;
      this.laneWidth = this.roadWidth / 3;
      this.laneCenters = [
        this.roadLeft + this.laneWidth * 0.5,
        this.roadLeft + this.laneWidth * 1.5,
        this.roadLeft + this.laneWidth * 2.5
      ];

      // Keep car scaled nicely on very narrow mobile screens
      const scale = Math.min(1, this.laneWidth / 105);
      this.player.width = Math.round(48 * Math.max(0.8, scale));
      this.player.height = Math.round(88 * Math.max(0.8, scale));

      if (this.mode === 'menu') {
        this.player.x = this.laneCenters[1];
        this.player.y = this.height * 0.72;
      } else {
        this.player.x = this.laneCenters[this.player.lane];
        this.player.y = this.height - Math.max(115, this.height * 0.17);
      }
    }

    handleResize() {
      this._resize();
      this._initBuildings();
      global.LumaEffects.initAmbientMotes(this.width, this.height, 36);
    }

    setSelectedCar(carId) {
      this.selectedCarId = carId;
    }

    // Generate scrolling futuristic buildings along both roadsides
    _initBuildings() {
      this.buildings = [];
      const colors = ['#00d2ff', '#00f5d4', '#9d4edd', '#ff2a85'];
      const slotHeight = 145;
      const countPerSide = Math.ceil(this.height / slotHeight) + 3;

      for (let side of [-1, 1]) {
        for (let i = 0; i < countPerSide; i++) {
          this.buildings.push({
            side,
            y: i * slotHeight - 120,
            h: 98 + Math.random() * 34,
            w: 65 + Math.random() * 75,
            inset: 14 + Math.random() * 14,
            accent: colors[(i + (side > 0 ? 1 : 0)) % colors.length],
            rows: 3 + Math.floor(Math.random() * 4),
            cols: 2 + Math.floor(Math.random() * 3),
            unlockSector: 1 + ((i + (side > 0 ? 2 : 0)) % 5),
            seed: Math.random()
          });
        }
      }
    }

    startLoop() {
      if (this.rafId) return;
      this.lastTime = performance.now();

      const tick = (now) => {
        const realDt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
        this.lastTime = now;

        this._update(realDt);
        this._draw();

        this.rafId = requestAnimationFrame(tick);
      };

      this.rafId = requestAnimationFrame(tick);
    }

    enterMenuMode() {
      this.mode = 'menu';
      this.items = [];
      this.cityBrightness = 0.45; // Subtle inviting neon glow on main menu
      this.cityLevel = 2;
      this.speed = 165;
      this.player.lane = 1;
      this.player.tilt = 0;
      this.player.x = this.laneCenters[1];
      this.player.y = this.height * 0.72;
      global.LumaEffects.resetRunEffects();
      global.LumaAudio.stopEngine();
    }

    startNewRun(carId) {
      this.selectedCarId = carId || this.selectedCarId;
      this.mode = 'playing';
      this.items = [];
      this.spawnTimer = 0.4;
      this.lastObstacleWave = [];

      this.score = 0;
      this.displayScore = 0;
      this.energy = 0;
      this.cityLevel = 0;
      this.cityBrightness = 0;
      this.speed = this.minSpeed;
      this.slowMoTimer = 0;
      this.timeScale = 1;
      this.deathTimer = 0;

      this.player.reset(this.laneCenters, this.height);
      global.LumaEffects.resetRunEffects();
      global.LumaAudio.startEngine();
      this._notifyHud(true);
    }

    pause() {
      if (this.mode !== 'playing') return false;
      this.mode = 'paused';
      this.player.setHeldDirection(0);
      global.LumaAudio.updateEngine(0, true);
      return true;
    }

    resume() {
      if (this.mode !== 'paused') return false;
      this.mode = 'playing';
      this.lastTime = performance.now();
      return true;
    }

    steerLeft() {
      if (this.mode === 'playing') {
        this.player.moveLeft();
      }
    }

    steerRight() {
      if (this.mode === 'playing') {
        this.player.moveRight();
      }
    }

    setSteerHold(dir) {
      if (this.mode === 'playing') {
        this.player.setHeldDirection(dir);
      } else {
        this.player.setHeldDirection(0);
      }
    }

    /* ----------------------------------------------------------------------
       UPDATE LOOP
       ---------------------------------------------------------------------- */
    _update(realDt) {
      this.clock += realDt;

      if (this.mode === 'menu') {
        // Gentle attract mode cruising
        const dt = realDt;
        this.roadOffset = (this.roadOffset + this.speed * dt) % 80;
        this._updateBuildings(dt, this.speed);
        this.player.pulse += dt * 3.5;
        this.player.x = this.laneCenters[1] + Math.sin(this.clock * 0.8) * 10;
        this.player.y = this.height * 0.72;
        global.LumaEffects.update(dt, realDt, this.width, this.height, 0.5);
        return;
      }

      if (this.mode === 'paused' || this.mode === 'gameover') {
        return;
      }

      if (this.mode === 'dying') {
        // Short collision aftermath before displaying Game Over overlay
        this.deathTimer -= realDt;
        global.LumaEffects.update(realDt * 0.25, realDt, this.width, this.height, 0.2);
        if (this.deathTimer <= 0) {
          this.mode = 'gameover';
          global.LumaAudio.playGameOver();
          if (this.ui && typeof this.ui.onGameOver === 'function') {
            this.ui.onGameOver(Math.floor(this.score), this.energy, this.cityLevel);
          }
        }
        return;
      }

      // Active gameplay: handle golden orb slow-motion time scale
      if (this.slowMoTimer > 0) {
        this.slowMoTimer = Math.max(0, this.slowMoTimer - realDt);
        this.timeScale = 0.44;
      } else {
        this.timeScale += (1 - this.timeScale) * Math.min(1, realDt * 8);
      }

      const dt = realDt * this.timeScale;
      const theme = global.LumaPlayer.getCarTheme(this.selectedCarId);

      // Gradual fair speed increase based on score
      this.speed = Math.min(this.maxSpeed, this.minSpeed + this.score * 0.14);
      const speedRatio = (this.speed - this.minSpeed) / (this.maxSpeed - this.minSpeed);
      global.LumaAudio.updateEngine(speedRatio, false);

      // Score ticks up steadily with distance driven
      this.score += (this.speed * 0.052) * dt;
      this.displayScore += (this.score - this.displayScore) * Math.min(1, realDt * 14);

      // Smoothly illuminate city toward current restored level
      const targetBrightness = Math.min(1, this.cityLevel * 0.22);
      this.cityBrightness += (targetBrightness - this.cityBrightness) * Math.min(1, realDt * 2.5);

      // Scroll road & roadside buildings
      this.roadOffset = (this.roadOffset + this.speed * dt) % 80;
      this._updateBuildings(dt, this.speed);

      // Update player
      this.player.update(dt, realDt, this.laneCenters, this.height, theme);

      // Spawn orbs & obstacles
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this._spawnWave();
        const interval = Math.max(0.47, 0.94 - speedRatio * 0.42);
        this.spawnTimer = interval + Math.random() * 0.16;
      }

      // Move & check collisions for orbs and obstacles
      this._updateItems(dt, realDt);

      // Update particles & rings
      global.LumaEffects.update(dt, realDt, this.width, this.height, 0.9 + speedRatio * 0.8);

      // Update HUD values
      this._notifyHud(false);
    }

    _updateBuildings(dt, scrollSpeed) {
      const parallaxSpeed = scrollSpeed * 0.88;
      const maxY = this.height + 160;
      for (let i = 0; i < this.buildings.length; i++) {
        const b = this.buildings[i];
        b.y += parallaxSpeed * dt;
        if (b.y > maxY) {
          b.y -= (Math.ceil(this.height / 145) + 3) * 145;
        }
      }
    }

    _spawnWave() {
      const lanes = [0, 1, 2];
      // Decide wave pattern:
      // 46% obstacle(s) + optional orb in safe lane, 54% energy orb(s)
      const roll = Math.random();

      if (roll < 0.48) {
        // Choose 1 obstacle (or 2 obstacles once player has some score, always leaving >=1 lane open)
        const allowDouble = this.score > 180 && Math.random() < 0.34;
        const obstacleCount = allowDouble ? 2 : 1;

        // Shuffle lanes
        const shuffled = lanes.slice().sort(() => Math.random() - 0.5);
        const blocked = shuffled.slice(0, obstacleCount);
        const safeLane = shuffled[obstacleCount];

        // Avoid blocking the exact single safe lane from previous wave if double-blocking
        if (
          obstacleCount === 2 &&
          this.lastObstacleWave.length === 2 &&
          !this.lastObstacleWave.includes(safeLane)
        ) {
          // Keep it simple and fair: convert to 1 obstacle instead
          blocked.pop();
        }

        blocked.forEach((laneIdx) => {
          this.items.push({
            type: 'obstacle',
            lane: laneIdx,
            x: this.laneCenters[laneIdx],
            y: -70,
            radius: Math.min(28, this.laneWidth * 0.25),
            pulse: Math.random() * Math.PI * 2
          });
        });

        // Frequently place a rewarding orb in the open safe lane!
        if (Math.random() < 0.65) {
          const isGolden = Math.random() < 0.14;
          this.items.push({
            type: isGolden ? 'golden' : 'blue',
            lane: safeLane,
            x: this.laneCenters[safeLane],
            y: -70,
            radius: isGolden ? 19 : 16,
            pulse: Math.random() * Math.PI * 2
          });
        }

        this.lastObstacleWave = blocked;
      } else {
        // Pure energy orb wave (1 or 2 orbs)
        const laneIdx = Math.floor(Math.random() * 3);
        const isGolden = Math.random() < 0.16;
        this.items.push({
          type: isGolden ? 'golden' : 'blue',
          lane: laneIdx,
          x: this.laneCenters[laneIdx],
          y: -55,
          radius: isGolden ? 19 : 16,
          pulse: Math.random() * Math.PI * 2
        });
        this.lastObstacleWave = [];
      }
    }

    _updateItems(dt, realDt) {
      const hitbox = this.player.getHitbox();

      for (let i = this.items.length - 1; i >= 0; i--) {
        const item = this.items[i];
        item.y += this.speed * dt;
        item.x = this.laneCenters[item.lane];
        item.pulse += realDt * 5.2;

        // Remove items off bottom of screen
        if (item.y > this.height + 90) {
          this.items.splice(i, 1);
          continue;
        }

        // Collision check between item circle/box and player hitbox
        const pad = item.type === 'obstacle' ? item.radius * 0.78 : item.radius * 1.15;
        const hit =
          item.x + pad > hitbox.left &&
          item.x - pad < hitbox.right &&
          item.y + pad > hitbox.top &&
          item.y - pad < hitbox.bottom;

        if (!hit) continue;

        if (item.type === 'obstacle') {
          this._handleCrash();
          return;
        } else {
          this._handleOrbCollect(item);
          this.items.splice(i, 1);
        }
      }
    }

    _handleOrbCollect(item) {
      const isGolden = item.type === 'golden';
      const energyGain = isGolden ? 30 : 10;
      const scoreGain = isGolden ? 120 : 30;

      this.energy += energyGain;
      this.score += scoreGain;

      if (isGolden) {
        this.slowMoTimer = 0.55; // Brief slow-motion surge
        global.LumaAudio.playCollectGolden();
        global.LumaEffects.spawnOrbBurst(item.x, item.y, '#ffd166', true);
        global.LumaEffects.spawnPopup(item.x, item.y - 16, `+${energyGain} GOLDEN!`, '#ffd166');
        global.LumaEffects.triggerFlash('#ffd166', 0.14);
      } else {
        global.LumaAudio.playCollectBlue();
        global.LumaEffects.spawnOrbBurst(item.x, item.y, '#00d2ff', false);
        global.LumaEffects.spawnPopup(item.x, item.y - 14, `+${energyGain}`, '#00f5d4');
      }

      // Check every 100 energy points for City Restoration milestone
      const newLevel = Math.floor(this.energy / 100);
      if (newLevel > this.cityLevel) {
        this.cityLevel = newLevel;
        global.LumaAudio.playCityRestored();
        global.LumaEffects.triggerFlash('#00f5d4', 0.16);
        if (this.ui && typeof this.ui.onCityRestored === 'function') {
          this.ui.onCityRestored(this.cityLevel);
        }
      }

      this._notifyHud(true);
    }

    _handleCrash() {
      this.mode = 'dying';
      this.deathTimer = 0.58;
      this.player.setHeldDirection(0);

      global.LumaAudio.stopEngine();
      global.LumaAudio.playCollision();

      global.LumaEffects.triggerShake(16, 0.48);
      global.LumaEffects.triggerFlash('#ff1e56', 0.45);
      global.LumaEffects.spawnCrashBurst(this.player.x, this.player.y);
    }

    _notifyHud(popValues) {
      if (!this.ui || typeof this.ui.onHudUpdate !== 'function') return;
      const kmh = Math.round(110 + ((this.speed - this.minSpeed) / (this.maxSpeed - this.minSpeed)) * 150);
      this.ui.onHudUpdate({
        score: Math.round(this.displayScore),
        energy: this.energy,
        kmh,
        sector: this.cityLevel,
        sectorProgress: this.energy % 100,
        popValues
      });
    }

    /* ----------------------------------------------------------------------
       RENDERING
       ---------------------------------------------------------------------- */
    _draw() {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;

      const shake = global.LumaEffects.getShakeOffset();

      ctx.save();
      ctx.translate(shake.x, shake.y);

      // 1. Dynamic City Sky / Backdrop (brightens with City Restoration)
      this._drawBackground(ctx, w, h);

      // 2. Animated Roadside City Buildings
      this._drawBuildings(ctx);

      // 3. Ambient Floating Energy Particles
      global.LumaEffects.drawAmbient(ctx);

      // 4. Neon 3-Lane Road
      this._drawRoad(ctx, h);

      // 5. Energy Orbs & Dark Obstacles
      this._drawItems(ctx);

      // 6. Player Car (hidden after crash burst begins)
      if (this.mode !== 'dying' && this.mode !== 'gameover') {
        const theme = global.LumaPlayer.getCarTheme(this.selectedCarId);
        this.player.draw(ctx, theme);
      }

      // 7. Sparks, Rings, Popups, Screen Flash
      global.LumaEffects.drawEffects(ctx, w, h);

      // 8. Subtle Slow-Motion Golden Vignette
      if (this.slowMoTimer > 0 && this.mode === 'playing') {
        const vGrad = ctx.createRadialGradient(w / 2, h / 2, w * 0.22, w / 2, h / 2, w * 0.72);
        vGrad.addColorStop(0, 'rgba(255, 209, 102, 0)');
        vGrad.addColorStop(1, 'rgba(255, 190, 60, 0.16)');
        ctx.fillStyle = vGrad;
        ctx.fillRect(0, 0, w, h);
      }

      ctx.restore();
    }

    _drawBackground(ctx, w, h) {
      const b = this.cityBrightness;
      const grad = ctx.createLinearGradient(0, 0, 0, h);

      // Transitions from deep dark night (#04060f) to vibrant neon twilight
      const topR = Math.round(4 + b * 18);
      const topG = Math.round(6 + b * 14);
      const topB = Math.round(15 + b * 48);

      const botR = Math.round(7 + b * 24);
      const botG = Math.round(10 + b * 20);
      const botB = Math.round(24 + b * 54);

      grad.addColorStop(0, `rgb(${topR}, ${topG}, ${topB})`);
      grad.addColorStop(1, `rgb(${botR}, ${botG}, ${botB})`);

      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Atmospheric horizon glow behind road as city restores
      if (b > 0.04) {
        const glow = ctx.createRadialGradient(w / 2, h * 0.25, 20, w / 2, h * 0.25, w * 0.65);
        glow.addColorStop(0, `rgba(0, 210, 255, ${0.14 * b})`);
        glow.addColorStop(0.5, `rgba(157, 78, 221, ${0.1 * b})`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);
      }
    }

    _drawBuildings(ctx) {
      const roadRight = this.roadLeft + this.roadWidth;

      for (let i = 0; i < this.buildings.length; i++) {
        const b = this.buildings[i];
        const bx = b.side < 0 ? this.roadLeft - b.inset - b.w : roadRight + b.inset;

        // Skip off-screen buildings on ultra-narrow viewports
        if (bx + b.w < -10 || bx > this.width + 10) continue;

        const isRestored = this.cityLevel >= b.unlockSector;
        const glowLevel = isRestored ? 1 : Math.max(0.08, this.cityBrightness * 0.35);

        // Building structure
        ctx.save();
        ctx.fillStyle = isRestored ? '#0d1530' : '#080b18';
        ctx.strokeStyle = isRestored ? b.accent : 'rgba(90, 110, 160, 0.2)';
        ctx.lineWidth = isRestored ? 1.5 : 1;

        if (isRestored) {
          ctx.shadowColor = b.accent;
          ctx.shadowBlur = 12;
        }
        ctx.fillRect(bx, b.y, b.w, b.h);
        ctx.strokeRect(bx, b.y, b.w, b.h);
        ctx.shadowBlur = 0;

        // Neon rooftop trim strip on road-facing edge
        const edgeX = b.side < 0 ? bx + b.w - 3 : bx;
        ctx.fillStyle = isRestored ? b.accent : 'rgba(60, 80, 130, 0.25)';
        ctx.fillRect(edgeX, b.y + 4, 3, b.h - 8);

        // Building windows grid
        const padX = 10;
        const padY = 12;
        const winW = Math.max(5, (b.w - padX * 2 - (b.cols - 1) * 6) / b.cols);
        const winH = Math.max(5, (b.h - padY * 2 - (b.rows - 1) * 7) / b.rows);

        for (let r = 0; r < b.rows; r++) {
          for (let c = 0; c < b.cols; c++) {
            const hash = ((r * 7 + c * 13 + Math.floor(b.seed * 100)) % 10) / 10;
            const lit = isRestored ? hash > 0.22 : hash > 0.86;
            if (!lit) continue;

            ctx.fillStyle = isRestored
              ? (hash > 0.72 ? '#ffffff' : b.accent)
              : 'rgba(110, 140, 210, 0.25)';
            ctx.globalAlpha = isRestored ? 0.55 + 0.3 * Math.sin(this.clock * 2 + hash * 6) : glowLevel;
            ctx.fillRect(bx + padX + c * (winW + 6), b.y + padY + r * (winH + 7), winW, winH);
          }
        }

        ctx.restore();
      }
    }

    _drawRoad(ctx, h) {
      const left = this.roadLeft;
      const right = left + this.roadWidth;

      // Asphalt Surface
      const asphalt = ctx.createLinearGradient(left, 0, right, 0);
      asphalt.addColorStop(0, '#090d1e');
      asphalt.addColorStop(0.5, '#101733');
      asphalt.addColorStop(1, '#090d1e');
      ctx.fillStyle = asphalt;
      ctx.fillRect(left, 0, this.roadWidth, h);

      // Subtle scrolling speed grid lines across asphalt
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 210, 255, 0.05)';
      ctx.lineWidth = 1;
      for (let y = (this.roadOffset % 80) - 80; y < h; y += 80) {
        ctx.beginPath();
        ctx.moveTo(left, y);
        ctx.lineTo(right, y);
        ctx.stroke();
      }
      ctx.restore();

      // Dashed Lane Dividers (3 lanes -> 2 divider lines)
      ctx.save();
      ctx.strokeStyle = 'rgba(0, 210, 255, 0.42)';
      ctx.shadowColor = '#00d2ff';
      ctx.shadowBlur = 8;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([34, 46]);
      ctx.lineDashOffset = -this.roadOffset;

      [left + this.laneWidth, left + this.laneWidth * 2].forEach((lx) => {
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx, h);
        ctx.stroke();
      });
      ctx.setLineDash([]);
      ctx.restore();

      // Glowing Neon Curbs (Left: Electric Blue, Right: Cyber Pink/Violet)
      ctx.save();
      ctx.lineWidth = 4;

      ctx.strokeStyle = '#00d2ff';
      ctx.shadowColor = '#00d2ff';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(left, 0);
      ctx.lineTo(left, h);
      ctx.stroke();

      ctx.strokeStyle = '#ff2a85';
      ctx.shadowColor = '#ff2a85';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(right, 0);
      ctx.lineTo(right, h);
      ctx.stroke();
      ctx.restore();
    }

    _drawItems(ctx) {
      for (let i = 0; i < this.items.length; i++) {
        const item = this.items[i];
        if (item.type === 'blue') {
          this._drawEnergyOrb(ctx, item, false);
        } else if (item.type === 'golden') {
          this._drawEnergyOrb(ctx, item, true);
        } else {
          this._drawObstacle(ctx, item);
        }
      }
    }

    _drawEnergyOrb(ctx, orb, isGolden) {
      const pulseScale = 1 + Math.sin(orb.pulse) * 0.12;
      const r = orb.radius * pulseScale;
      const mainColor = isGolden ? '#ffd166' : '#00d2ff';
      const innerColor = isGolden ? '#fff8db' : '#d8fbff';

      ctx.save();
      ctx.translate(orb.x, orb.y);

      // Outer animated bloom
      const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 2.1);
      aura.addColorStop(0, innerColor);
      aura.addColorStop(0.35, mainColor);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
      ctx.fill();

      // Rotating energy ring
      ctx.rotate(orb.pulse * (isGolden ? 0.9 : 0.5));
      ctx.strokeStyle = mainColor;
      ctx.lineWidth = 2;
      ctx.shadowColor = mainColor;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.92, 0, Math.PI * 1.45);
      ctx.stroke();

      // Golden orb special sparkling 4-point star & orbiting sparkles
      if (isGolden) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        for (let p = 0; p < 8; p++) {
          const rad = p % 2 === 0 ? r * 0.85 : r * 0.28;
          const ang = (p * Math.PI) / 4;
          if (p === 0) ctx.moveTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
          else ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
        }
        ctx.closePath();
        ctx.fill();

        for (let s = 0; s < 3; s++) {
          const ang = orb.pulse * 1.4 + (s * Math.PI * 2) / 3;
          const sx = Math.cos(ang) * (r * 1.35);
          const sy = Math.sin(ang) * (r * 1.35);
          ctx.fillStyle = '#fff3b0';
          ctx.beginPath();
          ctx.arc(sx, sy, 2.3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Bright glowing core
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.44, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    _drawObstacle(ctx, obs) {
      const w = obs.radius * 2.15;
      const h = obs.radius * 1.35;
      const pulse = 0.65 + 0.35 * Math.sin(obs.pulse * 1.5);

      ctx.save();
      ctx.translate(obs.x, obs.y);

      // Ominous dark-crimson ground aura
      const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, w * 0.9);
      aura.addColorStop(0, `rgba(255, 30, 86, ${0.35 * pulse})`);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.9, 0, Math.PI * 2);
      ctx.fill();

      // Corrupted dark energy barrier block
      const hw = w / 2;
      const hh = h / 2;
      ctx.beginPath();
      ctx.moveTo(-hw + 8, -hh);
      ctx.lineTo(hw - 8, -hh);
      ctx.lineTo(hw, 0);
      ctx.lineTo(hw - 8, hh);
      ctx.lineTo(-hw + 8, hh);
      ctx.lineTo(-hw, 0);
      ctx.closePath();

      const darkGrad = ctx.createLinearGradient(0, -hh, 0, hh);
      darkGrad.addColorStop(0, '#230b2e');
      darkGrad.addColorStop(0.5, '#110617');
      darkGrad.addColorStop(1, '#2b091c');
      ctx.fillStyle = darkGrad;
      ctx.fill();

      ctx.lineWidth = 2.4;
      ctx.strokeStyle = '#ff1e56';
      ctx.shadowColor = '#ff1e56';
      ctx.shadowBlur = 14 * pulse;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Inner hazard X / core energy crackle
      ctx.strokeStyle = `rgba(255, 65, 115, ${0.85 * pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-hw * 0.45, -hh * 0.45);
      ctx.lineTo(hw * 0.45, hh * 0.45);
      ctx.moveTo(hw * 0.45, -hh * 0.45);
      ctx.lineTo(-hw * 0.45, hh * 0.45);
      ctx.stroke();

      ctx.restore();
    }
  }

  global.LumaGame = LumaGame;
})(window);
