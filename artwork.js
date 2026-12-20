(function () {
  const PHI = (1 + Math.sqrt(5)) / 2;

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function hash(n) {
    const x = Math.sin(n * 127.1) * 43758.5453;
    return x - Math.floor(x);
  }

  function density(x, y, t, nodes) {
    let value = 0;
    value += 0.16 * Math.sin(x * 8.4 + t * 0.11) * Math.cos(y * 6.6 - t * 0.08);
    value += 0.1 * Math.sin((x + y) * 11.0 - t * 0.06);
    const cx = x - 0.5;
    const cy = y - 0.5;
    value += 0.28 * Math.exp(-(cx * cx + cy * cy) / 0.07);

    for (let i = 0; i < nodes.length; i += 1) {
      const node = nodes[i];
      const dx = x - node.x;
      const dy = y - node.y;
      const sigma = node.sigma;
      value += node.amp * Math.exp(-(dx * dx + dy * dy) / (2 * sigma * sigma));
      // A faint second shell, like a class-average halo.
      const r = Math.sqrt(dx * dx + dy * dy);
      value += 0.08 * Math.exp(-((r - 0.09) * (r - 0.09)) / 0.0018);
    }
    return value;
  }

  function contourSegments(grid, cols, rows, level) {
    const segments = [];
    for (let y = 0; y < rows - 1; y += 1) {
      for (let x = 0; x < cols - 1; x += 1) {
        const v0 = grid[y * cols + x];
        const v1 = grid[y * cols + x + 1];
        const v2 = grid[(y + 1) * cols + x + 1];
        const v3 = grid[(y + 1) * cols + x];
        let idx = 0;
        if (v0 > level) idx |= 1;
        if (v1 > level) idx |= 2;
        if (v2 > level) idx |= 4;
        if (v3 > level) idx |= 8;
        if (idx === 0 || idx === 15) continue;

        const lerpEdge = (a, b) => {
          const d = b - a;
          if (Math.abs(d) < 1e-6) return 0.5;
          return clamp((level - a) / d, 0, 1);
        };

        const top = { x: x + lerpEdge(v0, v1), y: y };
        const right = { x: x + 1, y: y + lerpEdge(v1, v2) };
        const bottom = { x: x + lerpEdge(v3, v2), y: y + 1 };
        const left = { x: x, y: y + lerpEdge(v0, v3) };

        const pair = (a, b) => segments.push(a, b);
        switch (idx) {
          case 1:
          case 14:
            pair(left, top);
            break;
          case 2:
          case 13:
            pair(top, right);
            break;
          case 3:
          case 12:
            pair(left, right);
            break;
          case 4:
          case 11:
            pair(right, bottom);
            break;
          case 6:
          case 9:
            pair(top, bottom);
            break;
          case 7:
          case 8:
            pair(left, bottom);
            break;
          case 5:
            pair(left, top);
            pair(right, bottom);
            break;
          case 10:
            pair(top, right);
            pair(left, bottom);
            break;
          default:
            break;
        }
      }
    }
    return segments;
  }

  function mount(canvas, readState) {
    const ctx = canvas.getContext("2d");
    let raf = 0;
    let running = true;
    let lastStatic = 0;
    const cols = 52;
    const rows = 52;
    const grid = new Float32Array(cols * rows);

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.max(1, Math.round(rect.width * dpr));
      const height = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      return { width, height, dpr };
    }

    function draw(nowMs) {
      const state = readState();
      const { width, height } = resize();
      const reduced = state.reducedMotion;
      const t = reduced ? 0.8 : nowMs / 1000;
      const progress = clamp(state.progress, 0, 1);
      const theme = state.theme === "folio" ? "folio" : "plate";

      const ink = theme === "folio" ? "28, 25, 21" : "242, 236, 225";
      const gold = theme === "folio" ? "138, 109, 59" : "201, 169, 110";
      const ice = theme === "folio" ? "62, 86, 96" : "168, 198, 212";
      const bg = theme === "folio" ? "#f3eee4" : "#0b0c0e";

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const pad = Math.min(width, height) * 0.04;
      const size = Math.min(width - pad * 2, height - pad * 2);
      const ox = (width - size) / 2;
      const oy = (height - size) / 2;
      const cx = ox + size / 2;
      const cy = oy + size / 2;

      // Plate hairline.
      ctx.strokeStyle = `rgba(${gold}, 0.55)`;
      ctx.lineWidth = Math.max(1, size * 0.003);
      ctx.strokeRect(ox + 0.5, oy + 0.5, size - 1, size - 1);

      ctx.strokeStyle = `rgba(${ice}, 0.28)`;
      ctx.lineWidth = 1;
      ctx.strokeRect(ox + size * 0.035, oy + size * 0.035, size * 0.93, size * 0.93);

      // Coordinate ticks.
      ctx.strokeStyle = `rgba(${ice}, 0.4)`;
      ctx.beginPath();
      for (let i = 0; i <= 16; i += 1) {
        const p = ox + (size * i) / 16;
        const q = oy + (size * i) / 16;
        const tick = i % 4 === 0 ? size * 0.028 : size * 0.014;
        ctx.moveTo(p, oy);
        ctx.lineTo(p, oy + tick);
        ctx.moveTo(p, oy + size);
        ctx.lineTo(p, oy + size - tick);
        ctx.moveTo(ox, q);
        ctx.lineTo(ox + tick, q);
        ctx.moveTo(ox + size, q);
        ctx.lineTo(ox + size - tick, q);
      }
      ctx.stroke();

      // Golden-ratio folio.
      const rectH = size * 0.62;
      const rectW = Math.min(size * 0.86, rectH * PHI);
      const rx = cx - rectW / 2;
      const ry = cy - rectH / 2;
      ctx.strokeStyle = `rgba(${gold}, 0.42)`;
      ctx.lineWidth = Math.max(1, size * 0.0024);
      ctx.strokeRect(rx, ry, rectW, rectH);
      ctx.beginPath();
      ctx.moveTo(rx + rectH, ry);
      ctx.lineTo(rx + rectH, ry + rectH);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, rectH * 0.5, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${gold}, 0.28)`;
      ctx.stroke();

      // Diffraction rings, slowly turning.
      const spin = reduced ? 0 : t * 0.035;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(spin);
      const rings = [0.18, 0.26, 0.34, 0.42];
      rings.forEach((radius, index) => {
        ctx.beginPath();
        ctx.ellipse(0, 0, size * radius, size * radius * (0.985 + index * 0.004), 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${ice}, ${0.16 + index * 0.03})`;
        ctx.lineWidth = index === 2 ? Math.max(1.2, size * 0.003) : 1;
        ctx.stroke();
      });
      // Broken outer ring, like a Fourier peak.
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.455, 0.2, 1.15);
      ctx.strokeStyle = `rgba(${ice}, 0.34)`;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.455, 2.4, 3.5);
      ctx.stroke();
      ctx.restore();

      const spread = lerp(0.27, 0.045, ease(progress));
      const nodes = [
        { x: 0.5 - spread, y: 0.515, sigma: 0.075, amp: 0.72, label: "NYC" },
        { x: 0.5 + spread, y: 0.485, sigma: 0.075, amp: 0.72, label: "VIE" },
      ];

      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          const nx = x / (cols - 1);
          const ny = y / (rows - 1);
          grid[y * cols + x] = density(nx, ny, t, nodes);
        }
      }

      const levels = [0.34, 0.48, 0.62, 0.78];
      levels.forEach((level, index) => {
        const segments = contourSegments(grid, cols, rows, level);
        ctx.beginPath();
        for (let i = 0; i < segments.length; i += 2) {
          const a = segments[i];
          const b = segments[i + 1];
          ctx.moveTo(ox + (a.x / (cols - 1)) * size, oy + (a.y / (rows - 1)) * size);
          ctx.lineTo(ox + (b.x / (cols - 1)) * size, oy + (b.y / (rows - 1)) * size);
        }
        ctx.strokeStyle = `rgba(${ice}, ${0.22 + index * 0.08})`;
        ctx.lineWidth = index === levels.length - 1 ? Math.max(1.15, size * 0.0028) : 1;
        ctx.stroke();
      });

      // Connecting hairline and nodes.
      const left = nodes[0];
      const right = nodes[1];
      const lx = ox + left.x * size;
      const ly = oy + left.y * size;
      const rxn = ox + right.x * size;
      const ryn = oy + right.y * size;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(rxn, ryn);
      ctx.strokeStyle = `rgba(${gold}, 0.55)`;
      ctx.lineWidth = 1;
      ctx.stroke();

      nodes.forEach((node) => {
        const x = ox + node.x * size;
        const y = oy + node.y * size;
        ctx.beginPath();
        ctx.arc(x, y, size * 0.028, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${ice}, 0.55)`;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(x, y, size * 0.012, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${ink}, 0.95)`;
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y, size * 0.005, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${gold}, 0.95)`;
        ctx.fill();

        ctx.fillStyle = `rgba(${ink}, 0.72)`;
        ctx.font = `${Math.max(9, size * 0.032)}px "JetBrains Mono", monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "bottom";
        ctx.fillText(node.label, x, y - size * 0.04);
      });

      // Scale bar and resolution.
      const barW = size * 0.16;
      const barX = ox + size * 0.08;
      const barY = oy + size * 0.9;
      ctx.strokeStyle = `rgba(${ink}, 0.7)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(barX, barY);
      ctx.lineTo(barX + barW, barY);
      ctx.moveTo(barX, barY - size * 0.012);
      ctx.lineTo(barX, barY + size * 0.012);
      ctx.moveTo(barX + barW, barY - size * 0.012);
      ctx.lineTo(barX + barW, barY + size * 0.012);
      ctx.stroke();

      ctx.fillStyle = `rgba(${ink}, 0.62)`;
      ctx.font = `${Math.max(8, size * 0.028)}px "JetBrains Mono", monospace`;
      ctx.textAlign = "left";
      ctx.textBaseline = "bottom";
      ctx.fillText("50 Å", barX, barY - size * 0.02);
      ctx.fillStyle = `rgba(${gold}, 0.8)`;
      ctx.fillText("6800 km", barX, barY + size * 0.055);

      ctx.textAlign = "right";
      ctx.textBaseline = "top";
      ctx.fillStyle = `rgba(${gold}, 0.86)`;
      ctx.fillText("2.4 Å", ox + size * 0.92, oy + size * 0.07);

      ctx.textAlign = "left";
      ctx.fillStyle = `rgba(${ice}, 0.7)`;
      ctx.fillText("F(hkl)", ox + size * 0.08, oy + size * 0.07);

      // Quiet specimen index, stable across frames.
      ctx.fillStyle = `rgba(${ink}, 0.28)`;
      for (let i = 0; i < 18; i += 1) {
        const px = ox + size * (0.12 + hash(i + 3) * 0.76);
        const py = oy + size * (0.16 + hash(i + 19) * 0.68);
        ctx.fillRect(px, py, 1, 1);
      }
    }

    function lerp(a, b, t) {
      return a + (b - a) * t;
    }

    function ease(t) {
      return t * t * (3 - 2 * t);
    }

    function frame(now) {
      if (!running) return;
      const state = readState();
      if (state.reducedMotion) {
        if (now - lastStatic > 1000) {
          draw(now);
          lastStatic = now;
        }
        raf = window.setTimeout(() => frame(performance.now()), 1000);
        return;
      }
      draw(now);
      raf = window.requestAnimationFrame(frame);
    }

    function onResize() {
      draw(performance.now());
    }

    window.addEventListener("resize", onResize);
    draw(performance.now());
    frame(performance.now());

    return {
      redraw() {
        draw(performance.now());
      },
      stop() {
        running = false;
        window.cancelAnimationFrame(raf);
        window.clearTimeout(raf);
        window.removeEventListener("resize", onResize);
      },
    };
  }

  window.ViennaArtwork = { mount };
})();
