/* ==========================================================================
   LUMA LANE — AUDIO ENGINE (audio.js)
   Synthesizes all music and sound effects using the Web Audio API.
   Respects browser autoplay rules by initializing only after user interaction.
   ========================================================================== */

(function (global) {
  class LumaAudio {
    constructor() {
      this.ctx = null;
      this.unlocked = false;

      this.musicEnabled = true;
      this.sfxEnabled = true;
      this.musicVolume = 0.6;
      this.sfxVolume = 0.75;

      this.musicGain = null;
      this.sfxGain = null;

      // Looping music scheduler state
      this.musicTimer = null;
      this.isMusicPlaying = false;
      this.musicStep = 0;
      this.nextNoteTime = 0;

      // Engine hum nodes
      this.engineNodes = null;

      // Intro ambient drone nodes
      this.introNodes = null;
    }

    // Apply saved settings from localStorage
    applySettings(settings) {
      this.musicEnabled = Boolean(settings.musicEnabled);
      this.sfxEnabled = Boolean(settings.sfxEnabled);
      this.musicVolume = Number(settings.musicVolume);
      this.sfxVolume = Number(settings.sfxVolume);
      this._syncGains();

      if (!this.musicEnabled && this.isMusicPlaying) {
        this.stopMusic();
      } else if (this.musicEnabled && this.unlocked && !this.isMusicPlaying && !this.introNodes) {
        this.startMusic();
      }
    }

    // Must be called from a user click / keydown / touchstart event
    unlock() {
      if (!this.ctx) {
        const AudioCtx = global.AudioContext || global.webkitAudioContext;
        if (!AudioCtx) return false;

        this.ctx = new AudioCtx();
        this.musicGain = this.ctx.createGain();
        this.sfxGain = this.ctx.createGain();

        this.musicGain.connect(this.ctx.destination);
        this.sfxGain.connect(this.ctx.destination);
        this._syncGains();
      }

      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }

      this.unlocked = true;
      return true;
    }

    _syncGains() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const targetMusic = this.musicEnabled ? this.musicVolume * 0.42 : 0;
      const targetSfx = this.sfxEnabled ? this.sfxVolume * 0.85 : 0;
      this.musicGain.gain.setTargetAtTime(targetMusic, now, 0.04);
      this.sfxGain.gain.setTargetAtTime(targetSfx, now, 0.03);
    }

    _canPlaySfx() {
      return this.unlocked && this.ctx && this.sfxEnabled && this.sfxVolume > 0.01;
    }

    _canPlayMusic() {
      return this.unlocked && this.ctx && this.musicEnabled && this.musicVolume > 0.01;
    }

    /* ----------------------------------------------------------------------
       CINEMATIC INTRO SOUNDS
       ---------------------------------------------------------------------- */
    startIntroAmbient() {
      if (!this.unlocked || !this.ctx || this.introNodes) return;

      const now = this.ctx.currentTime;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.32, now + 1.8);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(140, now);
      filter.frequency.exponentialRampToValueAtTime(950, now + 5.0);

      // Deep futuristic bass drone
      const oscA = this.ctx.createOscillator();
      oscA.type = 'sawtooth';
      oscA.frequency.setValueAtTime(55, now); // A1

      const oscB = this.ctx.createOscillator();
      oscB.type = 'triangle';
      oscB.frequency.setValueAtTime(110.4, now); // slightly detuned octave

      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);

      oscA.start(now);
      oscB.start(now);

      this.introNodes = { oscA, oscB, gain, filter };
    }

    playIntroFlare() {
      if (!this._canPlaySfx()) return;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.55);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.9);
    }

    stopIntroAmbient() {
      if (!this.introNodes || !this.ctx) return;
      const { oscA, oscB, gain } = this.introNodes;
      const now = this.ctx.currentTime;
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(Math.max(0.001, gain.gain.value), now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
        oscA.stop(now + 0.6);
        oscB.stop(now + 0.6);
      } catch (_) {}
      this.introNodes = null;
    }

    playTransition() {
      if (!this._canPlaySfx()) return;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.38);

      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.48);
    }

    /* ----------------------------------------------------------------------
       BACKGROUND SYNTHWAVE MUSIC (SMOOTH LOOKAHEAD LOOP)
       ---------------------------------------------------------------------- */
    startMusic() {
      if (!this.unlocked || !this.ctx || !this.musicEnabled || this.isMusicPlaying) return;

      this.isMusicPlaying = true;
      this.musicStep = 0;
      this.nextNoteTime = this.ctx.currentTime + 0.05;

      // 16-step synthwave progression in A minor
      const bassNotes = [110, 110, 110, 110, 87.31, 87.31, 98, 98]; // A2, F2, G2
      const arpNotes = [
        440, 523.25, 659.25, 523.25,
        440, 523.25, 659.25, 783.99,
        349.23, 440, 523.25, 440,
        392, 493.88, 587.33, 493.88
      ];

      const scheduleAhead = 0.16;
      const stepDuration = 0.21; // ~142 BPM eighth notes

      this.musicTimer = setInterval(() => {
        if (!this.isMusicPlaying || !this._canPlayMusic()) return;

        while (this.nextNoteTime < this.ctx.currentTime + scheduleAhead) {
          const step = this.musicStep % 16;

          // Bass pulse every 2 steps
          if (step % 2 === 0) {
            const bassFreq = bassNotes[Math.floor(step / 2)];
            this._scheduleSynthNote(bassFreq, this.nextNoteTime, 0.34, 'sawtooth', 0.14, 420);
          }

          // Plucky futuristic arpeggio
          const arpFreq = arpNotes[step];
          this._scheduleSynthNote(arpFreq, this.nextNoteTime, 0.16, 'triangle', 0.08, 1900);

          this.nextNoteTime += stepDuration;
          this.musicStep++;
        }
      }, 45);
    }

    _scheduleSynthNote(freq, startTime, duration, type, volume, cutoff) {
      if (!this.ctx || !this.musicGain) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, startTime);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(cutoff, startTime);
      filter.frequency.exponentialRampToValueAtTime(Math.max(180, cutoff * 0.4), startTime + duration);

      gain.gain.setValueAtTime(0.001, startTime);
      gain.gain.linearRampToValueAtTime(volume, startTime + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);

      osc.start(startTime);
      osc.stop(startTime + duration + 0.02);
    }

    stopMusic() {
      this.isMusicPlaying = false;
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
    }

    /* ----------------------------------------------------------------------
       ELECTRIC CAR ENGINE HUM
       ---------------------------------------------------------------------- */
    startEngine() {
      if (!this.unlocked || !this.ctx || this.engineNodes) return;

      const now = this.ctx.currentTime;
      const oscMain = this.ctx.createOscillator();
      const oscHarm = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      oscMain.type = 'triangle';
      oscMain.frequency.setValueAtTime(78, now);

      oscHarm.type = 'sine';
      oscHarm.frequency.setValueAtTime(156, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(280, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(this.sfxEnabled ? 0.08 : 0, now + 0.25);

      oscMain.connect(filter);
      oscHarm.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);

      oscMain.start(now);
      oscHarm.start(now);

      this.engineNodes = { oscMain, oscHarm, filter, gain };
    }

    updateEngine(speedRatio, isPaused) {
      if (!this.engineNodes || !this.ctx) return;
      const now = this.ctx.currentTime;
      const clamped = Math.max(0, Math.min(1, speedRatio));
      const baseFreq = 78 + clamped * 66;
      const targetGain = isPaused || !this.sfxEnabled ? 0.0001 : 0.075 + clamped * 0.04;

      this.engineNodes.oscMain.frequency.setTargetAtTime(baseFreq, now, 0.06);
      this.engineNodes.oscHarm.frequency.setTargetAtTime(baseFreq * 2.02, now, 0.06);
      this.engineNodes.filter.frequency.setTargetAtTime(280 + clamped * 440, now, 0.08);
      this.engineNodes.gain.gain.setTargetAtTime(targetGain, now, 0.06);
    }

    stopEngine() {
      if (!this.engineNodes || !this.ctx) return;
      const { oscMain, oscHarm, gain } = this.engineNodes;
      const now = this.ctx.currentTime;
      try {
        gain.gain.setTargetAtTime(0.0001, now, 0.04);
        oscMain.stop(now + 0.15);
        oscHarm.stop(now + 0.15);
      } catch (_) {}
      this.engineNodes = null;
    }

    /* ----------------------------------------------------------------------
       GAMEPLAY & UI SOUND EFFECTS
       ---------------------------------------------------------------------- */
    playClick() {
      if (!this._canPlaySfx()) return;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(920, now + 0.055);

      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    playLaneSwitch() {
      if (!this._canPlaySfx()) return;
      const now = this.ctx.currentTime;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(260, now);
      osc.frequency.exponentialRampToValueAtTime(380, now + 0.07);

      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.09);
    }

    playCollectBlue() {
      if (!this._canPlaySfx()) return;
      const now = this.ctx.currentTime;

      const notes = [587.33, 880]; // D5 -> A5
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const t = now + idx * 0.045;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0.2, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.2);
      });
    }

    playCollectGolden() {
      if (!this._canPlaySfx()) return;
      const now = this.ctx.currentTime;

      const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      chord.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const t = now + idx * 0.045;

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0.22, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.38);
      });
    }

    playCityRestored() {
      if (!this._canPlaySfx()) return;
      const now = this.ctx.currentTime;

      const fanfare = [440, 554.37, 659.25, 880]; // A major shimmering lift
      fanfare.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const t = now + idx * 0.08;

        osc.type = 'sawtooth';
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(2200, t);

        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.16, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.7);
      });
    }

    playCollision() {
      if (!this._canPlaySfx()) return;
      const now = this.ctx.currentTime;

      // Low impact punch
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(36, now + 0.36);

      oscGain.gain.setValueAtTime(0.45, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

      osc.connect(oscGain);
      oscGain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.42);

      // Filtered noise burst for crunch
      const bufferSize = Math.floor(this.ctx.sampleRate * 0.28);
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(700, now);

      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.35, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(this.sfxGain);
      noise.start(now);
    }

    playGameOver() {
      if (!this._canPlaySfx()) return;
      const now = this.ctx.currentTime;

      const notes = [392, 349.23, 293.66, 220];
      notes.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        const t = now + idx * 0.14;

        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);

        gain.gain.setValueAtTime(0.2, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.26);

        osc.connect(gain);
        gain.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.28);
      });
    }
  }

  global.LumaAudio = new LumaAudio();
})(window);
