/* ==========================================================================
   RADIO GRACIA Y PAZ — Ribbons 3D Engine (Tema Verde Cinético)
   Simulación física de cintas elásticas 3D + tipografía cinética de fondo
   ========================================================================== */
(function (global) {
  'use strict';

  class Ribbon3D {
    constructor(index, total, length = 52) {
      this.index = index;
      this.total = total;
      this.length = length;
      this.points = [];

      this.freq = 0.65 + index * 0.2;
      this.phase = (index / total) * Math.PI * 2;
      this.baseWidth = 14 + (index % 3) * 6;

      this.headX = 0;
      this.headY = 0;
      this.headZ = 0;
      this.headVx = 0;
      this.headVy = 0;
      this.headVz = 0;

      for (let i = 0; i < length; i++) {
        this.points.push({ x: 0, y: 0, z: 0, twist: 0 });
      }
    }

    update(time, w, h, mouse, audioMetrics) {
      const rx = w * 0.38;
      const ry = h * 0.32;
      const rz = 220;

      const t = time * this.freq + this.phase;
      let targetX = Math.sin(t) * rx + Math.cos(t * 0.5) * (rx * 0.3);
      let targetY = Math.cos(t * 0.8) * ry + Math.sin(t * 1.3) * (ry * 0.2);
      let targetZ = Math.sin(t * 1.2) * rz;

      if (mouse && mouse.active) {
        const influence = Math.max(0, 1 - (this.index / this.total) * 0.3);
        targetX += mouse.x * 0.75 * influence;
        targetY += mouse.y * 0.75 * influence;
      }

      const k = 0.08;
      const damp = 0.88;
      this.headVx = (this.headVx + (targetX - this.headX) * k) * damp;
      this.headVy = (this.headVy + (targetY - this.headY) * k) * damp;
      this.headVz = (this.headVz + (targetZ - this.headZ) * k) * damp;

      this.headX += this.headVx;
      this.headY += this.headVy;
      this.headZ += this.headVz;

      const audioBass = audioMetrics ? (audioMetrics.bass || 0) : 0;
      const audioEnergy = audioMetrics ? (audioMetrics.energy || 0) : 0;

      this.points[0].x = this.headX;
      this.points[0].y = this.headY;
      this.points[0].z = this.headZ;
      this.points[0].twist = time * 2.4 + audioEnergy * 3;

      for (let i = 1; i < this.length; i++) {
        const prev = this.points[i - 1];
        const curr = this.points[i];
        const ripple = Math.sin(i * 0.3 - time * 6) * (audioBass * 14);
        curr.x += (prev.x - curr.x) * 0.28 + ripple;
        curr.y += (prev.y - curr.y) * 0.28;
        curr.z += (prev.z - curr.z) * 0.28;
        curr.twist = prev.twist * 0.96 + 0.05;
      }
    }
  }

  class Ribbons3DEngine {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.width = 0;
      this.height = 0;
      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.ribbons = [];
      for (let i = 0; i < 5; i++) this.ribbons.push(new Ribbon3D(i, 5));

      this.mouse = { x: 0, y: 0, active: false };
      this.time = 0;
      this.audioMetrics = { bass: 0, energy: 0 };
      this.rafId = null;

      this.colorA = [0, 255, 102];
      this.colorB = [0, 229, 163];

      this.resize();
      window.addEventListener('resize', () => this.resize());
      window.addEventListener('pointermove', (e) => {
        this.mouse.x = e.clientX - this.width / 2;
        this.mouse.y = e.clientY - this.height / 2;
        this.mouse.active = true;
      });
      window.addEventListener('pointerleave', () => {
        this.mouse.active = false;
      });
    }

    resize() {
      this.width = window.innerWidth;
      this.height = window.innerHeight;
      this.canvas.width = this.width * this.dpr;
      this.canvas.height = this.height * this.dpr;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    setAudioMetrics(bass, energy) {
      this.audioMetrics.bass = bass;
      this.audioMetrics.energy = energy;
    }

    drawKineticTypography() {
      const ctx = this.ctx;
      const cy = this.height / 2;
      const fontSize = Math.max(42, Math.min(this.width * 0.085, 110));
      const skew = (this.mouse.active ? (this.mouse.x / this.width) * 0.12 : 0) + Math.sin(this.time * 0.7) * 0.03;

      ctx.save();
      ctx.font = `900 ${fontSize}px 'Syne', 'Inter', sans-serif`;
      const text = 'ON AIR 24/7';
      const textWidth = ctx.measureText(text).width;
      const totalTravel = this.width + textWidth;
      const speed = 95; // px por segundo
      const x = this.width + textWidth / 2 - ((this.time * speed) % totalTravel);

      ctx.translate(x, cy);
      ctx.transform(1, 0, skew, 1, 0, 0);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 1.25;
      ctx.strokeStyle = 'rgba(0, 255, 102, 0.11)';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
      ctx.fillText(text, 0, 0);
      ctx.strokeText(text, 0, 0);
      ctx.restore();
    }

    render() {
      const ctx = this.ctx;
      this.time += 0.016;

      ctx.clearRect(0, 0, this.width, this.height);
      this.drawKineticTypography();

      const cx = this.width / 2;
      const cy = this.height / 2;
      const fov = 560;

      for (const ribbon of this.ribbons) {
        ribbon.update(this.time, this.width, this.height, this.mouse, this.audioMetrics);

        for (let i = 1; i < ribbon.points.length; i++) {
          const p1 = ribbon.points[i - 1];
          const p2 = ribbon.points[i];
          const s1 = fov / (fov + p1.z + 280);
          const s2 = fov / (fov + p2.z + 280);
          if (s1 <= 0 || s2 <= 0) continue;

          const x1 = cx + p1.x * s1;
          const y1 = cy + p1.y * s1;
          const x2 = cx + p2.x * s2;
          const y2 = cy + p2.y * s2;

          const t = i / ribbon.points.length;
          const r = Math.round(this.colorA[0] * (1 - t) + this.colorB[0] * t);
          const g = Math.round(this.colorA[1] * (1 - t) + this.colorB[1] * t);
          const b = Math.round(this.colorA[2] * (1 - t) + this.colorB[2] * t);
          const alpha = (1 - t) * 0.42;

          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.lineWidth = Math.max(1.5, ribbon.baseWidth * (1 - t * 0.7) * s2 * Math.abs(Math.cos(p2.twist)));
          ctx.lineCap = 'round';
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${alpha})`;
          ctx.stroke();
        }
      }

      this.rafId = requestAnimationFrame(() => this.render());
    }

    start() {
      if (!this.rafId) this.render();
    }
  }

  global.Ribbons3DEngine = Ribbons3DEngine;
})(window);
