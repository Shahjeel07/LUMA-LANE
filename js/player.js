/* ==========================================================================
   LUMA LANE — PLAYER & CAR RENDERER (player.js)
   Defines the 3 garage car themes, the futuristic top-down sports car vector
   drawing routine, and smooth 3-lane steering physics.
   ========================================================================== */

(function (global) {
  const CAR_CATALOG = [
    {
      id: 'electric-blue',
      name: 'SPECTRE // BLUE',
      shortName: 'Electric Blue',
      desc: 'Balanced twin-turbine electric interceptor.',
      cost: 0,
      primary: '#00d2ff',
      secondary: '#0066ff',
      bodyDark: '#0b1930',
      bodyMid: '#122c52',
      underglow: 'rgba(0, 210, 255, 0.72)',
      trailColor: '#00f5d4',
      headlight: 'rgba(180, 245, 255, 0.28)'
    },
    {
      id: 'neon-purple',
      name: 'VORTEX // VIOLET',
      shortName: 'Neon Purple',
      desc: 'High-voltage plasma chassis with violet core.',
      cost: 150,
      primary: '#c77dff',
      secondary: '#7b2cbf',
      bodyDark: '#190b2e',
      bodyMid: '#2d1352',
      underglow: 'rgba(175, 82, 255, 0.78)',
      trailColor: '#c77dff',
      headlight: 'rgba(225, 195, 255, 0.28)'
    },
    {
      id: 'cyber-pink',
      name: 'PULSE // CYBER',
      shortName: 'Cyber Pink',
      desc: 'Hyper-tuned nightrunner built for pure neon speed.',
      cost: 350,
      primary: '#ff2a85',
      secondary: '#ff0055',
      bodyDark: '#26081a',
      bodyMid: '#460f30',
      underglow: 'rgba(255, 42, 133, 0.78)',
      trailColor: '#ff70a6',
      headlight: 'rgba(255, 200, 230, 0.28)'
    }
  ];

  function getCarTheme(carId) {
    return CAR_CATALOG.find((c) => c.id === carId) || CAR_CATALOG[0];
  }

  /**
   * Draws the top-down futuristic sports car centered at (x, y).
   * Used in gameplay, main menu background, garage preview, and intro sequence.
   */
  function drawSleekCar(ctx, x, y, w, h, theme, opts = {}) {
    const {
      tilt = 0,
      pulse = 0,
      headlightLength = 190,
      headlightAlpha = 1,
      underglowAlpha = 1,
      bodyReveal = 1
    } = opts;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);

    const hw = w / 2;
    const hh = h / 2;

    // 1. Volumetric Headlight Beams (drawn beneath/ahead of nose)
    if (headlightAlpha > 0.01 && headlightLength > 0) {
      const leftLampX = -hw * 0.54;
      const rightLampX = hw * 0.54;
      const lampY = -hh + 6;

      [leftLampX, rightLampX].forEach((lx) => {
        const beamGrad = ctx.createLinearGradient(lx, lampY, lx, lampY - headlightLength);
        beamGrad.addColorStop(0, theme.headlight);
        beamGrad.addColorStop(0.55, 'rgba(180, 240, 255, 0.08)');
        beamGrad.addColorStop(1, 'rgba(180, 240, 255, 0)');

        ctx.save();
        ctx.globalAlpha = headlightAlpha;
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(lx - 4, lampY);
        ctx.lineTo(lx - 34, lampY - headlightLength);
        ctx.lineTo(lx + 34, lampY - headlightLength);
        ctx.lineTo(lx + 4, lampY);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      });
    }

    // 2. Animated Neon Underglow
    if (underglowAlpha > 0.01) {
      const glowRadius = Math.max(w, h) * (0.8 + Math.sin(pulse) * 0.06);
      const glowGrad = ctx.createRadialGradient(0, 4, w * 0.15, 0, 4, glowRadius);
      glowGrad.addColorStop(0, theme.underglow);
      glowGrad.addColorStop(0.55, theme.underglow.replace(/[\d.]+\)$/, '0.22)'));
      glowGrad.addColorStop(1, 'rgba(0,0,0,0)');

      ctx.save();
      ctx.globalAlpha = underglowAlpha;
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.ellipse(0, 4, hw * 1.45, hh * 1.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 3. Wheels (subtle dark slicks tucked into arches)
    ctx.fillStyle = '#070912';
    const wheelW = w * 0.14;
    const wheelH = h * 0.2;
    ctx.fillRect(-hw - 2, -hh * 0.62, wheelW, wheelH);
    ctx.fillRect(hw - wheelW + 2, -hh * 0.62, wheelW, wheelH);
    ctx.fillRect(-hw - 2, hh * 0.26, wheelW, wheelH);
    ctx.fillRect(hw - wheelW + 2, hh * 0.26, wheelW, wheelH);

    // 4. Main Aerodynamic Chassis Silhouette
    ctx.beginPath();
    ctx.moveTo(0, -hh); // Nose tip
    ctx.quadraticCurveTo(hw * 0.72, -hh * 0.92, hw * 0.92, -hh * 0.45);
    ctx.lineTo(hw, hh * 0.35);
    ctx.quadraticCurveTo(hw * 0.96, hh * 0.92, hw * 0.64, hh);
    ctx.lineTo(-hw * 0.64, hh);
    ctx.quadraticCurveTo(-hw * 0.96, hh * 0.92, -hw, hh * 0.35);
    ctx.lineTo(-hw * 0.92, -hh * 0.45);
    ctx.quadraticCurveTo(-hw * 0.72, -hh * 0.92, 0, -hh);
    ctx.closePath();

    // Silhouette base
    ctx.fillStyle = '#060812';
    ctx.fill();

    if (bodyReveal > 0.02) {
      ctx.save();
      ctx.globalAlpha = bodyReveal;

      const bodyGrad = ctx.createLinearGradient(0, -hh, 0, hh);
      bodyGrad.addColorStop(0, theme.bodyMid);
      bodyGrad.addColorStop(0.5, theme.bodyDark);
      bodyGrad.addColorStop(1, '#090d1c');
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // Glowing Neon Outline
      ctx.lineWidth = 2;
      ctx.strokeStyle = theme.primary;
      ctx.shadowColor = theme.primary;
      ctx.shadowBlur = 12;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Center Hood Racing Spine
      ctx.strokeStyle = theme.primary;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = bodyReveal * 0.75;
      ctx.beginPath();
      ctx.moveTo(0, -hh * 0.86);
      ctx.lineTo(0, -hh * 0.25);
      ctx.stroke();

      // Side Neon Trim Accents
      ctx.beginPath();
      ctx.moveTo(-hw * 0.68, -hh * 0.35);
      ctx.lineTo(-hw * 0.76, hh * 0.65);
      ctx.moveTo(hw * 0.68, -hh * 0.35);
      ctx.lineTo(hw * 0.76, hh * 0.65);
      ctx.stroke();

      // Cockpit / Tinted Glass Canopy
      ctx.globalAlpha = bodyReveal;
      ctx.beginPath();
      ctx.moveTo(0, -hh * 0.38);
      ctx.quadraticCurveTo(hw * 0.56, -hh * 0.28, hw * 0.58, hh * 0.16);
      ctx.lineTo(hw * 0.44, hh * 0.58);
      ctx.lineTo(-hw * 0.44, hh * 0.58);
      ctx.lineTo(-hw * 0.58, hh * 0.16);
      ctx.quadraticCurveTo(-hw * 0.56, -hh * 0.28, 0, -hh * 0.38);
      ctx.closePath();

      const glassGrad = ctx.createLinearGradient(0, -hh * 0.38, 0, hh * 0.58);
      glassGrad.addColorStop(0, '#1e355e');
      glassGrad.addColorStop(0.45, '#070b18');
      glassGrad.addColorStop(1, '#0d1833');
      ctx.fillStyle = glassGrad;
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(200, 235, 255, 0.35)';
      ctx.stroke();

      // Rear Neon Diffuser / Taillight Strip
      ctx.fillStyle = '#ff1e56';
      ctx.shadowColor = '#ff1e56';
      ctx.shadowBlur = 10;
      ctx.fillRect(-hw * 0.62, hh - 5, hw * 0.42, 3.5);
      ctx.fillRect(hw * 0.2, hh - 5, hw * 0.42, 3.5);
      ctx.shadowBlur = 0;

      ctx.restore();
    } else {
      // Subtle dark rim during early silhouette reveal
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = 'rgba(120, 180, 255, 0.25)';
      ctx.stroke();
    }

    // 5. Front Headlight LEDs
    if (headlightAlpha > 0.05) {
      ctx.save();
      ctx.globalAlpha = headlightAlpha;
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = theme.primary;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.ellipse(-hw * 0.54, -hh + 8, 5, 2.6, -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(hw * 0.54, -hh + 8, 5, 2.6, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  class Player {
    constructor() {
      this.lane = 1; // 0 = left, 1 = center, 2 = right
      this.x = 0;
      this.y = 0;
      this.width = 48;
      this.height = 88;
      this.tilt = 0;
      this.pulse = 0;
      this.trailTimer = 0;

      // Held steering direction for smooth continuous lane shifts
      this.heldDirection = 0; // -1, 0, 1
      this.holdRepeatTimer = 0;
    }

    reset(laneCenters, canvasHeight) {
      this.lane = 1;
      this.x = laneCenters[1];
      this.y = canvasHeight - Math.max(115, canvasHeight * 0.17);
      this.tilt = 0;
      this.heldDirection = 0;
      this.holdRepeatTimer = 0;
    }

    moveLeft() {
      if (this.lane > 0) {
        this.lane -= 1;
        global.LumaAudio.playLaneSwitch();
        return true;
      }
      return false;
    }

    moveRight() {
      if (this.lane < 2) {
        this.lane += 1;
        global.LumaAudio.playLaneSwitch();
        return true;
      }
      return false;
    }

    setHeldDirection(dir) {
      if (dir !== this.heldDirection) {
        this.heldDirection = dir;
        this.holdRepeatTimer = 0.19; // Hold threshold to continue across lanes
      }
    }

    update(dt, realDt, laneCenters, canvasHeight, theme) {
      this.pulse += realDt * 4.5;
      this.y = canvasHeight - Math.max(115, canvasHeight * 0.17);

      // Handle holding down left/right to glide across multiple lanes
      if (this.heldDirection !== 0) {
        this.holdRepeatTimer -= realDt;
        if (this.holdRepeatTimer <= 0) {
          if (this.heldDirection < 0) this.moveLeft();
          else if (this.heldDirection > 0) this.moveRight();
          this.holdRepeatTimer = 0.17;
        }
      }

      const targetX = laneCenters[this.lane];
      const diff = targetX - this.x;
      const lerpSpeed = Math.min(1, realDt * 15);
      this.x += diff * lerpSpeed;

      // Bank car slightly during lane changes
      const desiredTilt = Math.max(-0.22, Math.min(0.22, diff * 0.0024));
      this.tilt += (desiredTilt - this.tilt) * Math.min(1, realDt * 14);

      // Emit subtle neon exhaust sparks behind rear diffuser
      this.trailTimer += realDt;
      if (this.trailTimer >= 0.03) {
        this.trailTimer = 0;
        global.LumaEffects.spawnCarTrail(this.x, this.y + this.height * 0.48, theme.trailColor);
      }
    }

    getHitbox() {
      // Slightly forgiving hitbox (~74% width, ~78% height) for fair arcade dodging
      const w = this.width * 0.74;
      const h = this.height * 0.78;
      return {
        left: this.x - w / 2,
        right: this.x + w / 2,
        top: this.y - h / 2,
        bottom: this.y + h / 2
      };
    }

    draw(ctx, theme) {
      drawSleekCar(ctx, this.x, this.y, this.width, this.height, theme, {
        tilt: this.tilt,
        pulse: this.pulse,
        headlightLength: 210,
        headlightAlpha: 1,
        underglowAlpha: 1,
        bodyReveal: 1
      });
    }
  }

  global.LumaPlayer = {
    CAR_CATALOG,
    getCarTheme,
    drawSleekCar,
    Player
  };
})(window);
