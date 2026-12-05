/* ==========================================================================
   LUMA LANE — CINEMATIC INTRODUCTION (intro.js)
   Renders the 6-scene animated intro (~9 seconds) before the main menu.
   ========================================================================== */

(function (global) {
  class CinematicIntro {
    constructor(canvas, onComplete) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.onComplete = onComplete;

      this.running = false;
      this.elapsed = 0;
      this.duration = 9.0; // ~9 seconds total
      this.rafId = null;
      this.lastTime = 0;

      this.particles = [];
      this.flarePlayed = false;
      this.transitionPlayed = false;
    }

    _resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.width = w;
      this.height = h;
    }

    _initParticles() {
      this.particles = [];
      const colors = ['#00d2ff', '#00f5d4', '#9d4edd', '#ff2a85'];
      for (let i = 0; i < 65; i++) {
        this.particles.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          r: 0.8 + Math.random() * 2.2,
          vy: -12 - Math.random() * 28,
          vx: (Math.random() - 0.5) * 14,
          delay: Math.random() * 1.1,
          color: colors[i % colors.length],
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    start() {
      this.stop();
      this._resize();
      this._initParticles();

      this.running = true;
      this.elapsed = 0;
      this.flarePlayed = false;
      this.transitionPlayed = false;
      this.lastTime = performance.now();

      if (global.LumaAudio.unlocked) {
        global.LumaAudio.stopMusic();
        global.LumaAudio.startIntroAmbient();
      }

      const loop = (now) => {
        if (!this.running) return;
        const dt = Math.min(0.05, (now - this.lastTime) / 1000);
        this.lastTime = now;
        this.elapsed += dt;

        this._update(dt);
        this._draw();

        if (this.elapsed >= this.duration) {
          this.finish(false);
          return;
        }
        this.rafId = requestAnimationFrame(loop);
      };

      this.rafId = requestAnimationFrame(loop);
    }

    stop() {
      this.running = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    finish(skipped) {
      if (!this.running) return;
      this.stop();
      global.LumaAudio.stopIntroAmbient();
      if (!skipped) {
        global.LumaAudio.playTransition();
      }
      if (typeof this.onComplete === 'function') {
        this.onComplete();
      }
    }

    _update(dt) {
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        p.phase += dt * 2.5;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.y < -10) {
          p.y = this.height + 10;
          p.x = Math.random() * this.width;
        }
      }

      // Trigger headlight flare audio cue at Scene 3 flare moment
      if (!this.flarePlayed && this.elapsed >= 3.65) {
        this.flarePlayed = true;
        global.LumaAudio.playIntroFlare();
      }

      // Trigger transition audio cue entering Scene 6
      if (!this.transitionPlayed && this.elapsed >= 8.2) {
        this.transitionPlayed = true;
        global.LumaAudio.playTransition();
      }
    }

    _clamp01(v) {
      return Math.max(0, Math.min(1, v));
    }

    _easeOutCubic(t) {
      const c = this._clamp01(t);
      return 1 - Math.pow(1 - c, 3);
    }

    _draw() {
      const ctx = this.ctx;
      const w = this.width;
      const h = this.height;
      const t = this.elapsed;

      // Scene 1 base: Pure black void transitioning slightly to deep midnight
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, w, h);

      // Subtle camera zoom during Scene 3 car reveal (3.0s -> 5.0s)
      const zoomProgress = this._easeOutCubic((t - 3.0) / 2.2);
      const cameraScale = t < 5.0 ? 1 + zoomProgress * 0.08 : 1.08 - this._easeOutCubic((t - 5.0) / 1.5) * 0.08;

      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(cameraScale, cameraScale);
      ctx.translate(-w / 2, -h / 2);

      // SCENE 1 (0.0s+): Slowly appearing tiny glowing particles
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const fade = this._clamp01((t - p.delay) / 0.8);
        if (fade <= 0) continue;
        ctx.save();
        ctx.globalAlpha = fade * (0.4 + 0.4 * Math.sin(p.phase));
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // SCENE 2 (1.4s+): Neon road draws itself upward from bottom + purple/blue light beams
      if (t >= 1.4) {
        const roadGrow = this._easeOutCubic((t - 1.4) / 1.4);
        const beamAlpha = this._clamp01((t - 1.6) / 0.9) * (1 - this._clamp01((t - 5.0) / 0.8) * 0.45);
        const roadW = Math.min(340, w * 0.62);
        const roadLeft = (w - roadW) / 2;
        const roadRight = roadLeft + roadW;
        const drawTop = h * (1 - roadGrow);

        // Purple and blue vertical light beams
        ctx.save();
        ctx.globalAlpha = beamAlpha * 0.45;
        const leftBeam = ctx.createLinearGradient(roadLeft, h, roadLeft, 0);
        leftBeam.addColorStop(0, '#7b2cbf');
        leftBeam.addColorStop(0.6, '#00d2ff');
        leftBeam.addColorStop(1, 'transparent');
        ctx.fillStyle = leftBeam;
        ctx.fillRect(roadLeft - 36, drawTop, 42, h - drawTop);

        const rightBeam = ctx.createLinearGradient(roadRight, h, roadRight, 0);
        rightBeam.addColorStop(0, '#00d2ff');
        rightBeam.addColorStop(0.6, '#9d4edd');
        rightBeam.addColorStop(1, 'transparent');
        ctx.fillStyle = rightBeam;
        ctx.fillRect(roadRight - 6, drawTop, 42, h - drawTop);
        ctx.restore();

        // Dark asphalt surface
        ctx.save();
        const roadGrad = ctx.createLinearGradient(0, drawTop, 0, h);
        roadGrad.addColorStop(0, 'rgba(10, 14, 34, 0.2)');
        roadGrad.addColorStop(0.3, 'rgba(12, 16, 36, 0.92)');
        roadGrad.addColorStop(1, 'rgba(8, 11, 24, 0.98)');
        ctx.fillStyle = roadGrad;
        ctx.fillRect(roadLeft, drawTop, roadW, h - drawTop);

        // Glowing neon road borders drawing upward
        ctx.strokeStyle = '#00d2ff';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#00d2ff';
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.moveTo(roadLeft, h);
        ctx.lineTo(roadLeft, drawTop);
        ctx.moveTo(roadRight, h);
        ctx.lineTo(roadRight, drawTop);
        ctx.stroke();

        // Animated scrolling dashed lane dividers (3 lanes)
        const dashOffset = (t * 260) % 64;
        ctx.strokeStyle = 'rgba(157, 78, 221, 0.7)';
        ctx.shadowColor = '#9d4edd';
        ctx.shadowBlur = 10;
        ctx.lineWidth = 2;
        ctx.setLineDash([28, 36]);
        ctx.lineDashOffset = -dashOffset;
        [roadLeft + roadW / 3, roadLeft + (roadW * 2) / 3].forEach((lx) => {
          ctx.beginPath();
          ctx.moveTo(lx, h);
          ctx.lineTo(lx, Math.max(drawTop, 0));
          ctx.stroke();
        });
        ctx.setLineDash([]);
        ctx.restore();
      }

      // SCENE 3 (3.0s+): Futuristic sports car silhouette -> light reveal + headlight flare
      if (t >= 2.95) {
        const carAppear = this._clamp01((t - 2.95) / 0.6);
        const lightReveal = this._easeOutCubic((t - 3.35) / 1.1);
        const flareFactor = this._clamp01((t - 3.65) / 0.35);
        const carDimForTitle = 1 - this._clamp01((t - 4.9) / 0.7) * 0.55;

        const carX = w / 2;
        const carY = h * 0.64;
        const theme = global.LumaPlayer.getCarTheme('electric-blue');

        ctx.save();
        ctx.globalAlpha = carAppear * carDimForTitle;
        global.LumaPlayer.drawSleekCar(ctx, carX, carY, 64, 118, theme, {
          pulse: t * 5,
          headlightLength: 260 * flareFactor,
          headlightAlpha: flareFactor,
          underglowAlpha: lightReveal,
          bodyReveal: lightReveal
        });

        // Cinematic Lens Flare across headlights
        if (t >= 3.65 && t <= 5.4) {
          const flarePeak = Math.sin(this._clamp01((t - 3.65) / 1.4) * Math.PI);
          ctx.save();
          ctx.globalAlpha = flarePeak * 0.9 * carDimForTitle;
          const flareY = carY - 50;
          const flareGrad = ctx.createLinearGradient(carX - 240, flareY, carX + 240, flareY);
          flareGrad.addColorStop(0, 'transparent');
          flareGrad.addColorStop(0.45, 'rgba(0, 210, 255, 0.85)');
          flareGrad.addColorStop(0.5, '#ffffff');
          flareGrad.addColorStop(0.55, 'rgba(0, 210, 255, 0.85)');
          flareGrad.addColorStop(1, 'transparent');
          ctx.fillStyle = flareGrad;
          ctx.fillRect(carX - 240, flareY - 2, 480, 4);

          const halo = ctx.createRadialGradient(carX, flareY, 2, carX, flareY, 95);
          halo.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
          halo.addColorStop(0.35, 'rgba(0, 210, 255, 0.32)');
          halo.addColorStop(1, 'transparent');
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(carX, flareY, 95, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      ctx.restore(); // End camera zoom transform

      // SCENE 4 (4.8s+): Title LUMA LANE letter reveal + glowing line + tagline
      if (t >= 4.8 && t < 7.1) {
        const titleFadeOut = 1 - this._clamp01((t - 6.55) / 0.45);
        const titleStr = 'LUMA LANE';
        const fontSize = Math.min(64, Math.max(34, w * 0.085));

        ctx.save();
        ctx.globalAlpha = titleFadeOut;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `900 ${fontSize}px Orbitron, Segoe UI, sans-serif`;

        const centerY = h * 0.34;
        const letterSpacing = fontSize * 0.72;
        const totalW = (titleStr.length - 1) * letterSpacing;
        const startX = w / 2 - totalW / 2;

        for (let i = 0; i < titleStr.length; i++) {
          const char = titleStr[i];
          if (char === ' ') continue;
          const charProg = this._easeOutCubic((t - (4.8 + i * 0.06)) / 0.38);
          if (charProg <= 0) continue;

          const cx = startX + i * letterSpacing;
          const cy = centerY + (1 - charProg) * 16;
          ctx.save();
          ctx.globalAlpha = charProg * titleFadeOut;
          ctx.fillStyle = i >= 5 ? '#00f5d4' : '#ffffff';
          ctx.shadowColor = i >= 5 ? '#ff2a85' : '#00d2ff';
          ctx.shadowBlur = 22;
          ctx.fillText(char, cx, cy);
          ctx.restore();
        }

        // Glowing line below title
        const lineProg = this._easeOutCubic((t - 5.25) / 0.55);
        if (lineProg > 0) {
          const lineW = Math.min(360, w * 0.68) * lineProg;
          const lineY = centerY + fontSize * 0.68;
          const lineGrad = ctx.createLinearGradient(w / 2 - lineW / 2, lineY, w / 2 + lineW / 2, lineY);
          lineGrad.addColorStop(0, 'transparent');
          lineGrad.addColorStop(0.25, '#00d2ff');
          lineGrad.addColorStop(0.5, '#ffffff');
          lineGrad.addColorStop(0.75, '#ff2a85');
          lineGrad.addColorStop(1, 'transparent');

          ctx.strokeStyle = lineGrad;
          ctx.lineWidth = 3;
          ctx.shadowColor = '#00d2ff';
          ctx.shadowBlur = 14;
          ctx.beginPath();
          ctx.moveTo(w / 2 - lineW / 2, lineY);
          ctx.lineTo(w / 2 + lineW / 2, lineY);
          ctx.stroke();
        }

        // Tagline reveal
        const tagProg = this._easeOutCubic((t - 5.55) / 0.6);
        if (tagProg > 0) {
          ctx.globalAlpha = tagProg * titleFadeOut;
          ctx.font = `600 ${Math.min(18, Math.max(12, w * 0.025))}px Rajdhani, Segoe UI, sans-serif`;
          ctx.fillStyle = '#c8d6f5';
          ctx.shadowBlur = 0;
          ctx.fillText('DRIVE THE LIGHT. BRING THE CITY ALIVE.', w / 2, centerY + fontSize * 1.18);
        }

        ctx.restore();
      }

      // SCENE 5 (6.85s+): CREATED BY / JEEL'S DEVELOPMENT
      if (t >= 6.85) {
        const inProg = this._easeOutCubic((t - 6.85) / 0.5);
        const outProg = 1 - this._clamp01((t - 8.2) / 0.65);
        const alpha = inProg * outProg;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.font = '700 13px Orbitron, Segoe UI, sans-serif';
        ctx.fillStyle = '#00f5d4';
        ctx.fillText('CREATED BY', w / 2, h * 0.44);

        const studioSize = Math.min(34, Math.max(20, w * 0.045));
        ctx.font = `800 ${studioSize}px Orbitron, Segoe UI, sans-serif`;
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = '#9d4edd';
        ctx.shadowBlur = 24 + Math.sin(t * 7) * 6;
        ctx.fillText("JEEL'S DEVELOPMENT", w / 2, h * 0.51);
        ctx.restore();
      }

      // SCENE 6 (8.2s -> 9.0s): Smooth fade out to Main Menu
      if (t >= 8.2) {
        const fade = this._clamp01((t - 8.2) / 0.8);
        ctx.save();
        ctx.fillStyle = `rgba(5, 7, 17, ${fade})`;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
      }
    }
  }

  global.LumaIntro = CinematicIntro;
})(window);
