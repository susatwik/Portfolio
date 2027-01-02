/* Desktop portrait rendering runs off the main thread. All particle
   coordinates, color/alpha equations and animation phases match script.js.
   The original main-thread renderer remains the compatibility fallback. */
'use strict';

const INTRO_TIMING = Object.freeze({
  ignition: 180,
  formationEnd: 1580,
  holdEnd: 2880,
  duration: 3400
});

function clamp01(v) { return Math.max(0, Math.min(1, v)); }
function smoothstep(v) { const t = clamp01(v); return t * t * (3 - 2 * t); }

class PortraitRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    if (!this.ctx) throw new Error('Worker canvas 2D context unavailable');
    this.particles = [];
    this.bounds = { width: 0, height: 0 };
  }
  setData({ data, colors, colorIndices, width, height, dpr }) {
    this.bounds = { width, height };
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const particles = new Array(colorIndices.length);
    let offset = 0;
    for (let i = 0; i < particles.length; i++) {
      particles[i] = {
          initX: data[offset++],
          initY: data[offset++],
          nameX: data[offset++],
          nameY: data[offset++],
          isNameCore: Boolean(data[offset++]),
          portraitX: data[offset++],
          portraitY: data[offset++],
          isAmbient: Boolean(data[offset++]),
          isEdge: Boolean(data[offset++]),
          lum: data[offset++],
          bulgeX: data[offset++],
          bulgeY: data[offset++],
          scatterX: data[offset++],
          scatterY: data[offset++],
          outerFalloff: data[offset++],
          alpha: data[offset++],
          size: data[offset++],
          depth: data[offset++],
          h1: data[offset++],
          h2: data[offset++],
          h3: data[offset++],
          h4: data[offset++],
          scrollStart: data[offset++],
          scrollEnd: data[offset++],
          color: colors[colorIndices[i]]
      };
    }
    this.particles = particles;
  }
    renderIntro(elapsed) {
      const ctx = this.ctx;
      const { width, height } = this.bounds;
      ctx.clearRect(0, 0, width, height);

      const N = this.particles.length;
      const COLOR_WHITE = '#FFFFFF';
      const COLOR_ICY = '#A8D2FF';
      const COLOR_BLUE_GLOW = '#79A9FF';
      const COLOR_SLATE = '#6A88AE';

      for (let i = 0; i < N; i++) {
        const pt = this.particles[i];
        let x, y, curColor, curAlpha, curSize;
        const driftX = Math.sin(elapsed * 0.0016 + pt.h1 * 6.28) * 12 * pt.depth;
        const driftY = Math.cos(elapsed * 0.0014 + pt.h2 * 6.28) * 10 * pt.depth;

        if (elapsed < INTRO_TIMING.ignition) {
          // Brief ignition. Move into the name formation immediately.
          const p = clamp01(elapsed / INTRO_TIMING.ignition);
          x = pt.initX + driftX;
          y = pt.initY + driftY;
          curColor = pt.h1 > 0.6 ? COLOR_WHITE : COLOR_ICY;
          curAlpha = p * (0.16 + pt.depth * 0.3);
          curSize = pt.size * (0.6 + 0.4 * pt.depth);
        } else if (elapsed < INTRO_TIMING.holdEnd) {
          // Slowly assemble every letter, then hold the fully formed name for 1.3s.
          const rawP = clamp01((elapsed - INTRO_TIMING.ignition) /
            (INTRO_TIMING.formationEnd - INTRO_TIMING.ignition));
          const eased = smoothstep(clamp01((rawP - pt.h1 * 0.18) / 0.82));
          if (pt.isNameCore) {
            x = pt.initX + (pt.nameX - pt.initX) * eased;
            y = pt.initY + (pt.nameY - pt.initY) * eased;
            curColor = pt.h2 > 0.35 ? COLOR_WHITE : COLOR_ICY;
            curAlpha = Math.min(1, 0.25 + eased * 0.75);
            curSize = pt.size * (0.85 + 0.2 * eased);
          } else {
            // Dim the background dots so the name remains readable.
            x = pt.initX + (pt.nameX - pt.initX) * (eased * 0.35) + driftX;
            y = pt.initY + (pt.nameY - pt.initY) * (eased * 0.35) + driftY;
            curColor = pt.h3 > 0.5 ? COLOR_BLUE_GLOW : COLOR_SLATE;
            curAlpha = Math.min(0.23, 0.07 + 0.13 * pt.depth);
            curSize = pt.size * (0.6 + 0.3 * pt.depth);
          }
        } else {
          // Skip the separate PORTFOLIO particle word and full-screen scatter.
          // Direct, fast convergence into the unchanged resting hero portrait.
          const rawP = clamp01((elapsed - INTRO_TIMING.holdEnd) /
            (INTRO_TIMING.duration - INTRO_TIMING.holdEnd));
          const delay = pt.h4 * 0.12;
          const localP = clamp01((rawP - delay) / (1 - delay));
          const eased = smoothstep(localP);
          const startX = pt.isNameCore ? pt.nameX : pt.initX + (pt.nameX - pt.initX) * 0.35 + driftX;
          const startY = pt.isNameCore ? pt.nameY : pt.initY + (pt.nameY - pt.initY) * 0.35 + driftY;
          const dx = pt.portraitX - startX;
          const dy = pt.portraitY - startY;
          const totalDist = Math.hypot(dx, dy);
          const perpX = -dy / (totalDist || 1);
          const perpY = dx / (totalDist || 1);
          const arcFactor = Math.sin(localP * Math.PI);
          const arc = arcFactor * (pt.h1 - 0.5) * Math.min(120, totalDist * 0.22);
          x = startX + dx * eased + perpX * arc;
          y = startY + dy * eased + perpY * arc;
          curColor = eased > 0.5 ? pt.color : (pt.isNameCore ? COLOR_WHITE : COLOR_BLUE_GLOW);
          const startAlpha = pt.isNameCore ? 1 : Math.min(0.23, 0.07 + 0.13 * pt.depth);
          curAlpha = startAlpha + (pt.alpha - startAlpha) * eased;
          const startSize = pt.size * (pt.isNameCore ? 1.05 : (0.6 + 0.3 * pt.depth));
          curSize = startSize + (pt.size - startSize) * eased;
        }

        ctx.fillStyle = curColor;
        ctx.globalAlpha = curAlpha;
        ctx.fillRect(x, y, curSize, curSize);
      }

      ctx.globalAlpha = 1;
    }


    render() {
      if (this.isIntro) return;
      const ctx = this.ctx;
      const { width, height } = this.bounds;
      const p = this.progress;
      ctx.clearRect(0, 0, width, height);

      const bulgeFactor = Math.sin(Math.min(1, p / 0.22) * Math.PI) * (1 - p);
      const isInteractive = this.pointerActive && p === 0;
      const radiusSq = 90 * 90;

      for (let i = 0; i < this.particles.length; i++) {
        const pt = this.particles[i];

        let x = pt.portraitX;
        let y = pt.portraitY;

        if (p > 0) {
          const t = Math.max(0, Math.min(1, (p - pt.scrollStart) / (pt.scrollEnd - pt.scrollStart)));
          const eased = smoothstep(t);
          x += pt.bulgeX * bulgeFactor + pt.scatterX * eased;
          y += pt.bulgeY * bulgeFactor + pt.scatterY * eased;
        }

        if (isInteractive) {
          const dx = x - this.pointerX;
          const dy = y - this.pointerY;
          const distSq = dx * dx + dy * dy;
          if (distSq < radiusSq) {
            const dist = Math.sqrt(Math.max(0.1, distSq));
            const force = (1 - dist / 90) * 14;
            x += (dx / dist) * force;
            y += (dy / dist) * force;
          }
        }

        const tScale = p > pt.scrollStart ? Math.min(1, (p - pt.scrollStart) / (pt.scrollEnd - pt.scrollStart)) : 0;
        const curSize = pt.size * (1 - 0.32 * tScale);
        const curAlpha = pt.alpha * (1 - (1 - pt.outerFalloff) * tScale * 0.75);

        ctx.fillStyle = pt.color;
        ctx.globalAlpha = curAlpha;
        ctx.fillRect(x, y, curSize, curSize);
      }

      ctx.globalAlpha = 1;
    }
}

let renderer;
self.onmessage = ({ data: message }) => {
  try {
    if (message.type === 'init') {
      renderer = new PortraitRenderer(message.canvas);
    } else if (message.type === 'data') {
      renderer.setData(message);
    } else if (message.type === 'frame') {
      if (message.mode === 'intro') {
        renderer.renderIntro(message.elapsed);
      } else {
        renderer.isIntro = false;
        renderer.progress = message.progress;
        renderer.pointerActive = message.pointerActive;
        renderer.pointerX = message.pointerX;
        renderer.pointerY = message.pointerY;
        renderer.render();
      }
      self.postMessage({ type: 'frame-complete' });
    }
  } catch (error) {
    self.postMessage({ type: 'error', message: String(error.message || error) });
  }
};
