/* ==========================================================================
   LUMA LANE — UI & MENU CONTROLLER (ui.js)
   Handles screen transitions, HUD updates, garage previews, settings controls,
   keyboard/touch input binding, and modal overlays.
   ========================================================================== */

(function (global) {
  class UIManager {
    constructor(game, intro) {
      this.game = game;
      this.intro = intro;
      this.data = global.LumaStorage.loadData();

      // Garage preview animation state
      this.previewCarId = this.data.selectedCar;
      this.garageRaf = null;
      this.garageClock = 0;

      // City restored toast timeout
      this.bannerTimer = null;

      // Remember settings before quick-mute on HUD
      this.preMute = null;

      this._cacheElements();
      this._bindEvents();
      this.refreshAllViews();
    }

    _cacheElements() {
      this.screens = {
        intro: document.getElementById('intro-screen'),
        menu: document.getElementById('menu-screen'),
        garage: document.getElementById('garage-screen'),
        howto: document.getElementById('howto-screen'),
        settings: document.getElementById('settings-screen'),
        hud: document.getElementById('hud-screen'),
        pause: document.getElementById('pause-screen'),
        gameover: document.getElementById('gameover-screen')
      };

      // Intro
      this.btnSkipIntro = document.getElementById('btn-skip-intro');
      this.audioHint = document.getElementById('audio-unlock-hint');

      // Menu
      this.menuBestScore = document.getElementById('menu-best-score');
      this.menuTotalEnergy = document.getElementById('menu-total-energy');
      this.btnPlay = document.getElementById('btn-play');
      this.btnGarage = document.getElementById('btn-garage');
      this.btnHowto = document.getElementById('btn-howto');
      this.btnSettings = document.getElementById('btn-settings');

      // Garage
      this.garageCanvas = document.getElementById('garage-canvas');
      this.garageCtx = this.garageCanvas.getContext('2d');
      this.garageBalance = document.getElementById('garage-energy-balance');
      this.garageCarName = document.getElementById('garage-car-name');
      this.garageCarDesc = document.getElementById('garage-car-desc');
      this.garageCarList = document.getElementById('garage-car-list');
      this.btnGarageAction = document.getElementById('btn-garage-action');
      this.btnGarageBack = document.getElementById('btn-garage-back');

      // How to play
      this.btnHowtoBack = document.getElementById('btn-howto-back');
      this.btnHowtoPlay = document.getElementById('btn-howto-play');

      // Settings
      this.toggleMusic = document.getElementById('toggle-music');
      this.toggleSfx = document.getElementById('toggle-sfx');
      this.sliderMusicVol = document.getElementById('slider-music-vol');
      this.sliderSfxVol = document.getElementById('slider-sfx-vol');
      this.valMusicVol = document.getElementById('val-music-vol');
      this.valSfxVol = document.getElementById('val-sfx-vol');
      this.btnFullscreen = document.getElementById('btn-fullscreen');
      this.btnReplayIntro = document.getElementById('btn-replay-intro');
      this.btnResetProgress = document.getElementById('btn-reset-progress');
      this.resetConfirmBar = document.getElementById('reset-confirm-bar');
      this.btnResetConfirm = document.getElementById('btn-reset-confirm');
      this.btnResetCancel = document.getElementById('btn-reset-cancel');
      this.btnSettingsBack = document.getElementById('btn-settings-back');

      // HUD
      this.hudScore = document.getElementById('hud-score');
      this.hudEnergy = document.getElementById('hud-energy');
      this.hudSpeed = document.getElementById('hud-speed');
      this.hudSector = document.getElementById('hud-sector');
      this.hudSectorPct = document.getElementById('hud-sector-pct');
      this.hudSectorBar = document.getElementById('hud-sector-bar');
      this.btnHudSound = document.getElementById('btn-hud-sound');
      this.iconSoundOn = document.getElementById('icon-sound-on');
      this.iconSoundOff = document.getElementById('icon-sound-off');
      this.btnHudPause = document.getElementById('btn-hud-pause');
      this.cityBanner = document.getElementById('city-restored-banner');
      this.cityBannerTitle = document.getElementById('city-banner-title');
      this.btnTouchLeft = document.getElementById('btn-touch-left');
      this.btnTouchRight = document.getElementById('btn-touch-right');

      // Pause & Game Over
      this.btnResume = document.getElementById('btn-resume');
      this.btnRestartPause = document.getElementById('btn-restart-pause');
      this.btnMenuPause = document.getElementById('btn-menu-pause');

      this.gameoverBadge = document.getElementById('gameover-badge');
      this.goFinalScore = document.getElementById('go-final-score');
      this.goBestScore = document.getElementById('go-best-score');
      this.goRunEnergy = document.getElementById('go-run-energy');
      this.goTotalEnergy = document.getElementById('go-total-energy');
      this.btnPlayAgain = document.getElementById('btn-play-again');
      this.btnMenuGameover = document.getElementById('btn-menu-gameover');
    }

    _bindEvents() {
      // Intro controls
      this.btnSkipIntro.addEventListener('click', () => {
        this._unlockAudio();
        global.LumaAudio.playClick();
        this.intro.finish(true);
      });

      this.audioHint.addEventListener('click', () => {
        this._unlockAudio(true);
      });

      // Main Menu
      this.btnPlay.addEventListener('click', () => this._startGame());
      this.btnGarage.addEventListener('click', () => this._openGarage());
      this.btnHowto.addEventListener('click', () => {
        global.LumaAudio.playClick();
        this.showScreen('howto');
      });
      this.btnSettings.addEventListener('click', () => {
        global.LumaAudio.playClick();
        this.resetConfirmBar.classList.add('hidden');
        this.showScreen('settings');
      });

      // Garage
      this.btnGarageAction.addEventListener('click', () => this._handleGarageAction());
      this.btnGarageBack.addEventListener('click', () => {
        global.LumaAudio.playClick();
        this._stopGaragePreview();
        this.showScreen('menu');
      });

      // How to play
      this.btnHowtoBack.addEventListener('click', () => {
        global.LumaAudio.playClick();
        this.showScreen('menu');
      });
      this.btnHowtoPlay.addEventListener('click', () => this._startGame());

      // Settings
      this.toggleMusic.addEventListener('click', () => {
        this._unlockAudio();
        global.LumaAudio.playClick();
        this.data = global.LumaStorage.updateSettings({
          musicEnabled: !this.data.settings.musicEnabled
        });
        this.preMute = null;
        this._syncAudioAndSettingsUI();
      });

      this.toggleSfx.addEventListener('click', () => {
        this._unlockAudio();
        this.data = global.LumaStorage.updateSettings({
          sfxEnabled: !this.data.settings.sfxEnabled
        });
        this.preMute = null;
        this._syncAudioAndSettingsUI();
        global.LumaAudio.playClick();
      });

      this.sliderMusicVol.addEventListener('input', (e) => {
        this._unlockAudio();
        const val = Number(e.target.value) / 100;
        this.data = global.LumaStorage.updateSettings({ musicVolume: val });
        this._syncAudioAndSettingsUI();
      });

      this.sliderSfxVol.addEventListener('input', (e) => {
        this._unlockAudio();
        const val = Number(e.target.value) / 100;
        this.data = global.LumaStorage.updateSettings({ sfxVolume: val });
        this._syncAudioAndSettingsUI();
      });

      this.btnFullscreen.addEventListener('click', () => {
        global.LumaAudio.playClick();
        this._toggleFullscreen();
      });

      this.btnReplayIntro.addEventListener('click', () => {
        global.LumaAudio.playClick();
        this.showScreen('intro');
        this.intro.start();
      });

      this.btnResetProgress.addEventListener('click', () => {
        global.LumaAudio.playClick();
        this.resetConfirmBar.classList.remove('hidden');
      });

      this.btnResetCancel.addEventListener('click', () => {
        global.LumaAudio.playClick();
        this.resetConfirmBar.classList.add('hidden');
      });

      this.btnResetConfirm.addEventListener('click', () => {
        global.LumaAudio.playClick();
        this.data = global.LumaStorage.resetProgress();
        this.previewCarId = this.data.selectedCar;
        this.game.setSelectedCar(this.data.selectedCar);
        this.resetConfirmBar.classList.add('hidden');
        this.refreshAllViews();
      });

      this.btnSettingsBack.addEventListener('click', () => {
        global.LumaAudio.playClick();
        this.showScreen('menu');
      });

      // HUD Controls
      this.btnHudPause.addEventListener('click', () => {
        global.LumaAudio.playClick();
        this._pauseGame();
      });

      this.btnHudSound.addEventListener('click', () => {
        this._unlockAudio();
        this._toggleHudMute();
        global.LumaAudio.playClick();
      });

      // Pause Menu
      this.btnResume.addEventListener('click', () => {
        global.LumaAudio.playClick();
        this._resumeGame();
      });

      this.btnRestartPause.addEventListener('click', () => this._startGame());

      this.btnMenuPause.addEventListener('click', () => {
        global.LumaAudio.playClick();
        this._returnToMenu();
      });

      // Game Over Menu
      this.btnPlayAgain.addEventListener('click', () => this._startGame());
      this.btnMenuGameover.addEventListener('click', () => {
        global.LumaAudio.playClick();
        this._returnToMenu();
      });

      // Desktop Keyboard Controls
      this._bindKeyboardControls();

      // Mobile Touch & Button Controls
      this._bindTouchControls();
    }

    _unlockAudio(isIntroHintClick = false) {
      const wasUnlocked = global.LumaAudio.unlocked;
      global.LumaAudio.unlock();
      global.LumaAudio.applySettings(this.data.settings);
      this.audioHint.classList.add('hidden');

      if (!wasUnlocked) {
        if (this.intro.running && !isIntroHintClick) {
          global.LumaAudio.startIntroAmbient();
        } else if (this.intro.running && isIntroHintClick) {
          global.LumaAudio.startIntroAmbient();
        } else if (!this.intro.running && this.data.settings.musicEnabled) {
          global.LumaAudio.startMusic();
        }
      }
    }

    _bindKeyboardControls() {
      const activeKeys = new Set();

      window.addEventListener('keydown', (e) => {
        // Unlock audio on first keypress
        if (!global.LumaAudio.unlocked) {
          this._unlockAudio();
        }

        const key = e.key.toLowerCase();

        // Pause toggle during gameplay
        if (key === 'escape' || key === 'p') {
          if (this.game.mode === 'playing') {
            this._pauseGame();
          } else if (this.game.mode === 'paused') {
            this._resumeGame();
          }
          return;
        }

        if (this.game.mode !== 'playing') return;

        if (key === 'arrowleft' || key === 'a') {
          e.preventDefault();
          if (!activeKeys.has('left')) {
            activeKeys.add('left');
            this.game.steerLeft();
            this.game.setSteerHold(-1);
          }
        } else if (key === 'arrowright' || key === 'd') {
          e.preventDefault();
          if (!activeKeys.has('right')) {
            activeKeys.add('right');
            this.game.steerRight();
            this.game.setSteerHold(1);
          }
        }
      });

      window.addEventListener('keyup', (e) => {
        const key = e.key.toLowerCase();
        if (key === 'arrowleft' || key === 'a') {
          activeKeys.delete('left');
          this.game.setSteerHold(activeKeys.has('right') ? 1 : 0);
        } else if (key === 'arrowright' || key === 'd') {
          activeKeys.delete('right');
          this.game.setSteerHold(activeKeys.has('left') ? -1 : 0);
        }
      });
    }

    _bindTouchControls() {
      const bindButtonHold = (btn, dir) => {
        const start = (e) => {
          e.preventDefault();
          e.stopPropagation();
          this._unlockAudio();
          btn.classList.add('is-pressed');
          if (dir < 0) this.game.steerLeft();
          else this.game.steerRight();
          this.game.setSteerHold(dir);
        };

        const end = (e) => {
          e.preventDefault();
          btn.classList.remove('is-pressed');
          this.game.setSteerHold(0);
        };

        btn.addEventListener('pointerdown', start);
        btn.addEventListener('pointerup', end);
        btn.addEventListener('pointercancel', end);
        btn.addEventListener('pointerleave', end);
      };

      bindButtonHold(this.btnTouchLeft, -1);
      bindButtonHold(this.btnTouchRight, 1);

      // Also allow tapping anywhere on left or right half of the game canvas
      this.game.canvas.addEventListener('pointerdown', (e) => {
        this._unlockAudio();
        if (this.game.mode !== 'playing') return;

        if (e.clientX < window.innerWidth / 2) {
          this.game.steerLeft();
          this.game.setSteerHold(-1);
        } else {
          this.game.steerRight();
          this.game.setSteerHold(1);
        }
      });

      window.addEventListener('pointerup', () => {
        if (this.game.mode === 'playing') {
          this.game.setSteerHold(0);
        }
      });
    }

    /* ----------------------------------------------------------------------
       SCREEN NAVIGATION
       ---------------------------------------------------------------------- */
    showScreen(name) {
      Object.entries(this.screens).forEach(([key, el]) => {
        if (key === name) {
          el.classList.add('screen--active');
        } else {
          el.classList.remove('screen--active');
        }
      });
    }

    showOverlay(overlayName) {
      this.screens[overlayName].classList.add('screen--active');
    }

    hideOverlay(overlayName) {
      this.screens[overlayName].classList.remove('screen--active');
    }

    onIntroComplete() {
      this.showScreen('menu');
      this.game.enterMenuMode();
      this.refreshAllViews();
      if (global.LumaAudio.unlocked && this.data.settings.musicEnabled) {
        global.LumaAudio.startMusic();
      }
    }

    _startGame() {
      this._unlockAudio();
      global.LumaAudio.playClick();
      this.hideOverlay('pause');
      this.hideOverlay('gameover');
      this.cityBanner.classList.remove('city-banner--visible');
      this.showScreen('hud');
      this.game.startNewRun(this.data.selectedCar);
      if (this.data.settings.musicEnabled) {
        global.LumaAudio.startMusic();
      }
    }

    _pauseGame() {
      if (this.game.pause()) {
        this.showOverlay('pause');
      }
    }

    _resumeGame() {
      if (this.game.resume()) {
        this.hideOverlay('pause');
      }
    }

    _returnToMenu() {
      this.hideOverlay('pause');
      this.hideOverlay('gameover');
      this.game.enterMenuMode();
      this.refreshAllViews();
      this.showScreen('menu');
    }

    /* ----------------------------------------------------------------------
       GARAGE LOGIC & LIVE CAR PREVIEW
       ---------------------------------------------------------------------- */
    _openGarage() {
      global.LumaAudio.playClick();
      this.data = global.LumaStorage.loadData();
      this.previewCarId = this.data.selectedCar;
      this.showScreen('garage');
      this._renderGarage();
      this._startGaragePreview();
    }

    _renderGarage() {
      this.garageBalance.textContent = this.data.totalEnergy.toLocaleString();
      const catalog = global.LumaPlayer.CAR_CATALOG;
      this.garageCarList.innerHTML = '';

      catalog.forEach((car) => {
        const unlocked = this.data.unlockedCars.includes(car.id);
        const equipped = this.data.selectedCar === car.id;
        const inspected = this.previewCarId === car.id;

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `car-option${inspected ? ' car-option--selected' : ''}`;

        let badgeHtml = '';
        if (equipped) {
          badgeHtml = '<span class="car-badge car-badge--equipped">EQUIPPED</span>';
        } else if (unlocked) {
          badgeHtml = '<span class="car-badge">UNLOCKED</span>';
        } else {
          badgeHtml = `<span class="car-badge car-badge--locked">${car.cost} ENERGY</span>`;
        }

        btn.innerHTML = `
          <div class="car-swatch-group">
            <span class="car-swatch" style="background: linear-gradient(135deg, ${car.primary}, ${car.secondary}); color: ${car.primary};"></span>
            <div>
              <div class="car-option-title">${car.name}</div>
              <div class="car-option-sub">${car.shortName}</div>
            </div>
          </div>
          ${badgeHtml}
        `;

        btn.addEventListener('click', () => {
          global.LumaAudio.playClick();
          this.previewCarId = car.id;
          this._renderGarage();
        });

        this.garageCarList.appendChild(btn);
      });

      // Update preview metadata & action button
      const current = global.LumaPlayer.getCarTheme(this.previewCarId);
      const isUnlocked = this.data.unlockedCars.includes(current.id);
      const isEquipped = this.data.selectedCar === current.id;

      this.garageCarName.textContent = current.name;
      this.garageCarDesc.textContent = current.desc;

      if (isEquipped) {
        this.btnGarageAction.textContent = 'EQUIPPED';
        this.btnGarageAction.disabled = true;
      } else if (isUnlocked) {
        this.btnGarageAction.textContent = 'EQUIP VEHICLE';
        this.btnGarageAction.disabled = false;
      } else {
        const canAfford = this.data.totalEnergy >= current.cost;
        this.btnGarageAction.textContent = canAfford
          ? `UNLOCK (${current.cost} ENERGY)`
          : `NEED ${current.cost} ENERGY`;
        this.btnGarageAction.disabled = !canAfford;
      }
    }

    _handleGarageAction() {
      const car = global.LumaPlayer.getCarTheme(this.previewCarId);
      const isUnlocked = this.data.unlockedCars.includes(car.id);

      if (isUnlocked) {
        global.LumaAudio.playClick();
        this.data = global.LumaStorage.selectCar(car.id);
      } else {
        const result = global.LumaStorage.unlockCar(car.id, car.cost);
        if (!result.success) return;
        this.data = result.data;
        global.LumaAudio.playCityRestored();
      }

      this.game.setSelectedCar(this.data.selectedCar);
      this.refreshAllViews();
      this._renderGarage();
    }

    _startGaragePreview() {
      this._stopGaragePreview();
      let last = performance.now();

      const renderPreview = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;
        this.garageClock += dt;

        const ctx = this.garageCtx;
        const w = this.garageCanvas.width;
        const h = this.garageCanvas.height;

        ctx.clearRect(0, 0, w, h);

        // Subtle circular showroom floor grid
        const theme = global.LumaPlayer.getCarTheme(this.previewCarId);
        const floorGrad = ctx.createRadialGradient(w / 2, h * 0.56, 12, w / 2, h * 0.56, 120);
        floorGrad.addColorStop(0, theme.underglow.replace(/[\d.]+\)$/, '0.28)'));
        floorGrad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = floorGrad;
        ctx.fillRect(0, 0, w, h);

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(w / 2, h * 0.62, 92, 34, 0, 0, Math.PI * 2);
        ctx.stroke();

        global.LumaPlayer.drawSleekCar(ctx, w / 2, h * 0.57, 74, 136, theme, {
          tilt: Math.sin(this.garageClock * 1.4) * 0.05,
          pulse: this.garageClock * 4.5,
          headlightLength: 105,
          headlightAlpha: 0.85,
          underglowAlpha: 1,
          bodyReveal: 1
        });

        this.garageRaf = requestAnimationFrame(renderPreview);
      };

      this.garageRaf = requestAnimationFrame(renderPreview);
    }

    _stopGaragePreview() {
      if (this.garageRaf) {
        cancelAnimationFrame(this.garageRaf);
        this.garageRaf = null;
      }
    }

    /* ----------------------------------------------------------------------
       HUD, SETTINGS & GAME OVER CALLBACKS
       ---------------------------------------------------------------------- */
    refreshAllViews() {
      this.data = global.LumaStorage.loadData();
      this.menuBestScore.textContent = this.data.bestScore.toLocaleString();
      this.menuTotalEnergy.textContent = this.data.totalEnergy.toLocaleString();
      this.game.setSelectedCar(this.data.selectedCar);
      this._syncAudioAndSettingsUI();
    }

    _syncAudioAndSettingsUI() {
      const s = this.data.settings;
      global.LumaAudio.applySettings(s);

      this.toggleMusic.setAttribute('aria-checked', String(s.musicEnabled));
      this.toggleSfx.setAttribute('aria-checked', String(s.sfxEnabled));

      const musicPct = Math.round(s.musicVolume * 100);
      const sfxPct = Math.round(s.sfxVolume * 100);
      this.sliderMusicVol.value = musicPct;
      this.sliderSfxVol.value = sfxPct;
      this.valMusicVol.textContent = `${musicPct}%`;
      this.valSfxVol.textContent = `${sfxPct}%`;

      const anySoundOn = s.musicEnabled || s.sfxEnabled;
      this.iconSoundOn.classList.toggle('hidden', !anySoundOn);
      this.iconSoundOff.classList.toggle('hidden', anySoundOn);
    }

    _toggleHudMute() {
      const s = this.data.settings;
      const anyOn = s.musicEnabled || s.sfxEnabled;
      if (anyOn) {
        this.preMute = { musicEnabled: s.musicEnabled, sfxEnabled: s.sfxEnabled };
        this.data = global.LumaStorage.updateSettings({
          musicEnabled: false,
          sfxEnabled: false
        });
      } else {
        const restore = this.preMute || { musicEnabled: true, sfxEnabled: true };
        this.data = global.LumaStorage.updateSettings(restore);
      }
      this._syncAudioAndSettingsUI();
    }

    _toggleFullscreen() {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
      } else {
        document.exitFullscreen().catch(() => {});
      }
    }

    onHudUpdate({ score, energy, kmh, sector, sectorProgress, popValues }) {
      this.hudScore.textContent = score.toLocaleString();
      this.hudEnergy.textContent = energy.toLocaleString();
      this.hudSpeed.innerHTML = `${kmh} <small>KM/H</small>`;
      this.hudSector.textContent = `CITY SECTOR ${sector}`;
      this.hudSectorPct.textContent = `${sectorProgress} / 100`;
      this.hudSectorBar.style.width = `${sectorProgress}%`;

      if (popValues) {
        this.hudEnergy.classList.add('pop');
        setTimeout(() => this.hudEnergy.classList.remove('pop'), 150);
      }
    }

    onCityRestored(sector) {
      this.cityBannerTitle.textContent = `CITY RESTORED — SECTOR ${sector}`;
      this.cityBanner.classList.add('city-banner--visible');

      if (this.bannerTimer) clearTimeout(this.bannerTimer);
      this.bannerTimer = setTimeout(() => {
        this.cityBanner.classList.remove('city-banner--visible');
      }, 2400);
    }

    onGameOver(finalScore, runEnergy) {
      const result = global.LumaStorage.recordRunResult(finalScore, runEnergy);
      this.data = result.data;

      this.gameoverBadge.textContent = result.isNewBest ? 'NEW HIGH SCORE!' : 'ENERGY LINK SEVERED';
      this.goFinalScore.textContent = finalScore.toLocaleString();
      this.goBestScore.textContent = this.data.bestScore.toLocaleString();
      this.goRunEnergy.textContent = runEnergy.toLocaleString();
      this.goTotalEnergy.textContent = this.data.totalEnergy.toLocaleString();

      this.menuBestScore.textContent = this.data.bestScore.toLocaleString();
      this.menuTotalEnergy.textContent = this.data.totalEnergy.toLocaleString();

      this.showOverlay('gameover');
    }
  }

  global.LumaUI = UIManager;
})(window);
