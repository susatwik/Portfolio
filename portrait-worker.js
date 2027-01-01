/* Desktop portrait rendering runs off the main thread. All particle
   coordinates, color/alpha equations and animation phases match script.js.
   The original main-thread renderer remains the compatibility fallback. */
'use strict';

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
  setData({ data, colors, colorIndices, width, height, dpr, titleSettleY, titleCenterY }) {
    this.bounds = { width, height };
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.titleSettleY = titleSettleY;
    this.titleCenterY = titleCenterY;
    const particles = new Array(colorIndices.length);
    let offset = 0;
    for (let i = 0; i < particles.length; i++) {
      particles[i] = {
          initX: data[offset++],
          initY: data[offset++],
          nameX: data[offset++],
          nameY: data[offset++],
          isNameCore: Boolean(data[offset++]),
          burstX: data[offset++],
          burstY: data[offset++],
          titleX: data[offset++],
          titleY: data[offset++],
          isTitleCore: Boolean(data[offset++]),
          flowX: data[offset++],
          flowY: data[offset++],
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

      const titleSettleY = this.titleSettleY;
      const titleCenterY = this.titleCenterY;
      const centerX = width * 0.5;
      const centerY = height * 0.48;

      const N = this.particles.length;

      // Color tokens for zero-allocation rendering
      const COLOR_WHITE = '#FFFFFF';
      const COLOR_PEARL = '#F4F7FC';
      const COLOR_ICY = '#A8D2FF';
      const COLOR_ELECTRIC = '#4F8CFF';
      const COLOR_BLUE_GLOW = '#79A9FF';
      const COLOR_SLATE = '#6A88AE';

      for (let i = 0; i < N; i++) {
        const pt = this.particles[i];
        let x, y, curColor, curAlpha, curSize;

        // Subtle ambient harmonic drift across all phases
        const driftX = Math.sin(elapsed * 0.0016 + pt.h1 * 6.28) * 12 * pt.depth;
        const driftY = Math.cos(elapsed * 0.0014 + pt.h2 * 6.28) * 10 * pt.depth;

        if (elapsed < 400) {
          // PHASE 0: 0–400ms — Full Viewport Ignition (edge-to-edge glowing starry field)
          const p = clamp01(elapsed / 400);
          x = pt.initX + driftX;
          y = pt.initY + driftY;
          curColor = pt.h1 > 0.6 ? COLOR_PEARL : (pt.h2 > 0.4 ? COLOR_ICY : COLOR_BLUE_GLOW);
          curAlpha = Math.min(0.85, p * (0.22 + pt.depth * 0.5));
          curSize = pt.size * (0.6 + 0.4 * pt.depth);

        } else if (elapsed < 1500) {
          // PHASE 1: 400–1,500ms — "SUSATWIK MANURI" forms & holds; ambient fills entire screen
          const rawP = clamp01((elapsed - 400) / 750);
          const localP = clamp01((rawP - pt.h1 * 0.18) / 0.82);
          const eased = smoothstep(localP);

          if (pt.isNameCore) {
            x = pt.initX + (pt.nameX - pt.initX) * eased;
            y = pt.initY + (pt.nameY - pt.initY) * eased;
            curColor = pt.h2 > 0.35 ? COLOR_WHITE : COLOR_ICY;
            curAlpha = Math.min(0.98, 0.2 + eased * 0.78);
            curSize = pt.size * (0.85 + 0.2 * eased);
          } else {
            // Ambient particles distributed edge-to-edge and top-to-bottom
            x = pt.initX + (pt.nameX - pt.initX) * (eased * 0.35) + driftX;
            y = pt.initY + (pt.nameY - pt.initY) * (eased * 0.35) + driftY;
            curColor = pt.h3 > 0.5 ? COLOR_ICY : (pt.h4 > 0.5 ? COLOR_BLUE_GLOW : COLOR_SLATE);
            curAlpha = Math.min(0.65, 0.25 + 0.35 * pt.depth);
            curSize = pt.size * (0.6 + 0.3 * pt.depth);
          }

        } else if (elapsed < 2150) {
          // PHASE 2: 1,500–2,150ms — Fluid Kinetic Dissolution across full viewport
          const rawP = clamp01((elapsed - 1500) / 650);
          const localP = clamp01((rawP - pt.h2 * 0.20) / 0.80);
          const eased = smoothstep(localP);

          if (pt.isNameCore) {
            x = pt.nameX + (pt.burstX - pt.nameX) * eased + driftX * 0.5;
            y = pt.nameY + (pt.burstY - pt.nameY) * eased + driftY * 0.5;
            curColor = pt.h1 > 0.4 ? COLOR_PEARL : COLOR_ICY;
            curAlpha = Math.max(0.35, (1 - eased * 0.4) * 0.95);
            curSize = pt.size * (1 - 0.2 * eased);
          } else {
            x = pt.nameX + (pt.burstX - pt.nameX) * (eased * 0.5) + driftX;
            y = pt.nameY + (pt.burstY - pt.nameY) * (eased * 0.5) + driftY;
            curColor = pt.h2 > 0.5 ? COLOR_BLUE_GLOW : COLOR_SLATE;
            curAlpha = Math.min(0.70, 0.3 + 0.3 * pt.depth);
            curSize = pt.size * (0.6 + 0.3 * pt.depth);
          }

        } else if (elapsed < 3300) {
          // PHASE 3: 2,150–3,300ms — "PORTFOLIO" forms & holds; full screen particles live
          const rawP = clamp01((elapsed - 2150) / 750);
          const localP = clamp01((rawP - pt.h3 * 0.18) / 0.82);
          const eased = smoothstep(localP);

          if (pt.isTitleCore) {
            x = pt.burstX + (pt.titleX - pt.burstX) * eased;
            y = pt.burstY + (pt.titleY - pt.burstY) * eased;
            curColor = pt.h3 > 0.3 ? COLOR_WHITE : (pt.h4 > 0.5 ? COLOR_PEARL : COLOR_ICY);
            curAlpha = Math.min(0.98, 0.3 + eased * 0.68);
            curSize = pt.size * (0.88 + 0.18 * eased);
          } else {
            x = pt.burstX + (pt.titleX - pt.burstX) * (eased * 0.4) + driftX;
            y = pt.burstY + (pt.titleY - pt.burstY) * (eased * 0.4) + driftY;
            curColor = pt.h1 > 0.5 ? COLOR_BLUE_GLOW : (pt.h2 > 0.5 ? COLOR_ICY : COLOR_SLATE);
            curAlpha = Math.min(0.65, 0.25 + 0.35 * pt.depth);
            curSize = pt.size * (0.6 + 0.3 * pt.depth);
          }

        } else if (elapsed < 4000) {
          // PHASE 4: 3,300–4,000ms — Dynamic Full-Screen Flow across the entire viewport
          const p = clamp01((elapsed - 3300) / 700);
          const eased = smoothstep(p);
          const titleShiftY = (titleSettleY - titleCenterY) * eased;

          const startX = pt.titleX;
          const startY = pt.titleY + (pt.isTitleCore ? titleShiftY : 0);

          x = startX + (pt.flowX - startX) * eased + driftX;
          y = startY + (pt.flowY - startY) * eased + driftY;

          if (pt.isTitleCore) {
            curColor = eased < 0.6 ? COLOR_PEARL : (pt.h1 > 0.4 ? COLOR_WHITE : COLOR_ICY);
            curAlpha = Math.max(0.4, 0.95 - eased * 0.35);
            curSize = pt.size * (1 - 0.15 * eased);
          } else {
            curColor = pt.h2 > 0.45 ? COLOR_ELECTRIC : (pt.h3 > 0.5 ? COLOR_ICY : COLOR_BLUE_GLOW);
            curAlpha = Math.min(0.85, 0.35 + 0.45 * eased * pt.depth);
            curSize = pt.size * (0.7 + 0.3 * pt.depth);
          }

        } else {
          // PHASE 5 & 6: 4,000–5,800ms — Inward Convergence along curved streamlines & Grand Hold
          const pReconstruct = clamp01((elapsed - 4000) / 1250);
          const distFromCenter = Math.hypot(pt.flowX - centerX, pt.flowY - centerY);
          const maxDist = Math.max(width, height) * 0.7;
          // Stagger arrival naturally by distance and particle seed
          const delay = (pt.h4 * 0.16) + (distFromCenter / maxDist) * 0.12;
          const localP = clamp01((pReconstruct - delay) / (1 - delay));

          // Cinematic smoothstep easing
          const eased = smoothstep(localP);

          if (localP < 1) {
            // Trajectory in flight along curved streamlines
            const dx = pt.portraitX - pt.flowX;
            const dy = pt.portraitY - pt.flowY;
            const totalDist = Math.hypot(dx, dy);

            // Perpendicular vector for spiral streamline curvature
            const perpX = -dy / (totalDist || 1);
            const perpY = dx / (totalDist || 1);

            // Arc peaks in mid-flight and settles to 0 upon reaching target
            const arcFactor = Math.sin(localP * Math.PI) * (1 - localP * 0.25);
            const arc = arcFactor * (pt.h1 - 0.5) * Math.min(240, totalDist * 0.42);

            x = pt.flowX + dx * eased + perpX * arc;
            y = pt.flowY + dy * eased + perpY * arc;

            // Smooth crossfade from energetic cyan/blue glow to authentic portrait tone
            if (eased > 0.7) {
              curColor = pt.color;
              curAlpha = Math.max(0.25, pt.alpha * (0.6 + 0.4 * eased));
              curSize = pt.size * (0.8 + 0.2 * eased);
            } else {
              curColor = pt.isEdge ? COLOR_ICY : (pt.lum > 0.5 ? COLOR_PEARL : COLOR_ELECTRIC);
              curAlpha = Math.max(0.3, 0.85 * (1 - eased * 0.2));
              curSize = pt.size * (0.75 + 0.25 * pt.depth);
            }
          } else {
            // Arrived and Holding: Exact portrait position!
            // Subtle breathing luminescence
            const breathe = Math.sin(elapsed * 0.002 + pt.h1 * 3.14) * 0.05;
            x = pt.portraitX;
            y = pt.portraitY;
            curColor = pt.color;
            curAlpha = Math.min(1, Math.max(0.18, pt.alpha + breathe));
            curSize = pt.size;
          }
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
