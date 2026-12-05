/* ==========================================================================
   LUMA LANE — VISUAL EFFECTS MODULE (effects.js)
   Manages particles, expanding energy rings, floating popups, screen shake,
   and slow-motion visual feedback.
   ========================================================================== */

(function (global) {
  class EffectsManager {
    constructor() {
      this.particles = [];
      this.rings = [];
      this.popups = [];
      this.ambientMotes = [];

      // Screen shake state
      this.shakeTime = 0;
      this.shakeDuration = 0;
      this.shakeMagnitude = 0;

      // Full-screen color flash (collision or golden surge)
      this.flashAlpha = 0;
      this.flashColor = '#ffffff';
    }

    initAmbientMotes(width, height, count = 34) {
      this.ambientMotes = [];
      const colors = ['#00d2ff', '#00f5d4', '#9d4edd', '#ff2a85'];
      for (let i = 0; i < count; i++) {
        this.ambientMotes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          radius: 1 + Math.random() * 2.2,
          speedY: 18 + Math.random() * 38,
          driftX: (Math.random() - 0.5) * 18,
          alpha: 0.25 + Math.random() * 0.55,
          color: colors[i % colors.length],
          phase: Math.random() * Math.PI * 2
        });
      }
    }

    resetRunEffects() {
      this.particles = [];
      this.rings = [];
      this.popups = [];
      this.shakeTime = 0;
      this.flashAlpha = 0;
    }

    triggerShake(magnitude = 14, duration = 0.45) {
      this.shakeMagnitude = magnitude;
      this.shakeDuration = duration;
      this.shakeTime = duration;
    }

    triggerFlash(color, alpha = 0.35) {
      this.flashColor = color;
      this.flashAlpha = alpha;
    }

    // Spawn expanding concentric rings + glowing particle burst on orb pickup
    spawnOrbBurst(x, y, color, isGolden = false) {
      const ringCount = isGolden ? 3 : 2;
      for (let i = 0; i < ringCount; i++) {
        this.rings.push({
          x,
          y,
          radius: 10 + i * 8,
          maxRadius: isGolden ? 105 + i * 24 : 68 + i * 18,
          alpha: 0.9,
          lineWidth: isGolden ? 3.5 : 2.5,
          color
        });
      }

      const particleCount = isGolden ? 26 : 14;
      for (let i = 0; i < particleCount; i++) {
        const angle = (Math.PI * 2 * i) / particleCount + (Math.random() - 0.5) * 0.4;
        const speed = (isGolden ? 140 : 90) + Math.random() * 140;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: (isGolden ? 3.2 : 2.4) + Math.random() * 2.2,
          life: 0,
          maxLife: 0.38 + Math.random() * 0.28,
          color: i % 3 === 0 ? '#ffffff' : color
        });
      }
    }

    // Explosion sparks on obstacle collision
    spawnCrashBurst(x, y) {
      this.rings.push({
        x,
        y,
        radius: 14,
        maxRadius: 135,
        alpha: 0.95,
        lineWidth: 4,
        color: '#ff2a85'
      });

      const colors = ['#ff1e56', '#ff9e00', '#9d4edd', '#ffffff'];
      for (let i = 0; i < 36; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 70 + Math.random() * 280;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          radius: 2.5 + Math.random() * 3.5,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.35,
          color: colors[i % colors.length]
        });
      }
    }

    // Trailing exhaust / neon spark behind player car
    spawnCarTrail(x, y, color) {
      if (this.particles.length > 180) return; // Cap for steady 60fps
      this.particles.push({
        x: x + (Math.random() - 0.5) * 16,
        y,
        vx: (Math.random() - 0.5) * 18,
        vy: 90 + Math.random() * 60,
        radius: 1.8 + Math.random() * 1.8,
        life: 0,
        maxLife: 0.25 + Math.random() * 0.14,
        color
      });
    }

    spawnPopup(x, y, text, color) {
      this.popups.push({
        x,
        y,
        text,
        color,
        life: 0,
        maxLife: 0.85
      });
    }

    update(dt, realDt, width, height, roadSpeedFactor = 1) {
      // Ambient motes drift gently
      for (let i = 0; i < this.ambientMotes.length; i++) {
        const m = this.ambientMotes[i];
        m.phase += realDt * 2.2;
        m.y += m.speedY * roadSpeedFactor * dt;
        m.x += Math.sin(m.phase) * m.driftX * realDt;
        if (m.y > height + 10) {
          m.y = -10;
          m.x = Math.random() * width;
        }
        if (m.x < -10) m.x = width + 10;
        if (m.x > width + 10) m.x = -10;
      }

      // Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += realDt;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * realDt;
        p.y += p.vy * realDt;
        p.vx *= 0.96;
        p.vy *= 0.96;
      }

      // Expanding rings
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.radius += (r.maxRadius - r.radius) * Math.min(1, realDt * 11);
        r.alpha -= realDt * 2.1;
        if (r.alpha <= 0.02) {
          this.rings.splice(i, 1);
        }
      }

      // Floating text popups
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pop = this.popups[i];
        pop.life += realDt;
        pop.y -= 48 * realDt;
        if (pop.life >= pop.maxLife) {
          this.popups.splice(i, 1);
        }
      }

      // Screen shake decay (uses real time so slow-mo doesn't stretch shake oddly)
      if (this.shakeTime > 0) {
        this.shakeTime = Math.max(0, this.shakeTime - realDt);
      }

      if (this.flashAlpha > 0) {
        this.flashAlpha = Math.max(0, this.flashAlpha - realDt * 1.4);
      }
    }

    getShakeOffset() {
      if (this.shakeTime <= 0 || this.shakeDuration <= 0) {
        return { x: 0, y: 0 };
      }
      const progress = this.shakeTime / this.shakeDuration;
      const strength = this.shakeMagnitude * progress;
      return {
        x: (Math.random() * 2 - 1) * strength,
        y: (Math.random() * 2 - 1) * strength
      };
    }

    drawAmbient(ctx) {
      ctx.save();
      for (let i = 0; i < this.ambientMotes.length; i++) {
        const m = this.ambientMotes[i];
        ctx.globalAlpha = m.alpha * (0.65 + 0.35 * Math.sin(m.phase));
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawEffects(ctx, width, height) {
      ctx.save();

      // Draw expanding shockwave rings
      for (let i = 0; i < this.rings.length; i++) {
        const r = this.rings[i];
        ctx.globalAlpha = Math.max(0, r.alpha);
        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.lineWidth;
        ctx.shadowColor = r.color;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Draw particles
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const ratio = 1 - p.life / p.maxLife;
        ctx.globalAlpha = ratio;
        ctx.fillStyle = p.color;
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(0.5, p.radius * ratio), 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw floating text popups
      ctx.shadowBlur = 12;
      ctx.textAlign = 'center';
      ctx.font = '800 18px Orbitron, Segoe UI, sans-serif';
      for (let i = 0; i < this.popups.length; i++) {
        const pop = this.popups[i];
        const alpha = 1 - pop.life / pop.maxLife;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = pop.color;
        ctx.shadowColor = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
      }

      // Screen flash overlay
      if (this.flashAlpha > 0) {
        ctx.shadowBlur = 0;
        ctx.globalAlpha = this.flashAlpha;
        ctx.fillStyle = this.flashColor;
        ctx.fillRect(0, 0, width, height);
      }

      ctx.restore();
    }
  }

  global.LumaEffects = new EffectsManager();
})(window);
