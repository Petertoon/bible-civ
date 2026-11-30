// creation.js - a short animated scene of the seven days of Genesis 1 (and 2:1-3).
// Plays once before a new game begins, and any time from the Library or the story strip.
// Drawn on a canvas with simple shapes: no pictures to download.

const Creation = (() => {
  // Which verses each day covers, and which ones show on screen.
  const DAYS = [
    { title: 'In the beginning', ref: 'Genesis 1:1–5', ch: 1, from: 1, to: 5, show: [1, 3], draw: day1 },
    { title: 'The second day', ref: 'Genesis 1:6–8', ch: 1, from: 6, to: 8, show: [6, 8], draw: day2 },
    { title: 'The third day', ref: 'Genesis 1:9–13', ch: 1, from: 9, to: 13, show: [9, 12], draw: day3 },
    { title: 'The fourth day', ref: 'Genesis 1:14–19', ch: 1, from: 14, to: 19, show: [16], draw: day4 },
    { title: 'The fifth day', ref: 'Genesis 1:20–23', ch: 1, from: 20, to: 23, show: [20, 21], draw: day5 },
    { title: 'The sixth day', ref: 'Genesis 1:24–31', ch: 1, from: 24, to: 31, show: [24, 27, 31], draw: day6 },
    { title: 'The seventh day', ref: 'Genesis 2:1–3', ch: 2, from: 1, to: 3, show: [2, 3], draw: day7 },
  ];
  const SCENE_SECONDS = 14;

  let root, canvas, ctx, w = 0, h = 0, dpr = 1;
  let scene = 0, start = 0, paused = false, pauseAt = 0, raf = 0, open = false;
  let verses = {};      // "1:3" -> text
  let onDone = null, onRead = null;

  // ---------- helpers ----------
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const ramp = (t, a, b) => ease((t - a) / (b - a)); // 0 before a, 1 after b
  const mix = (a, b, k) => a + (b - a) * k;
  function mixColor(c1, c2, k) {
    const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    const [a, b] = [p(c1), p(c2)];
    return `rgb(${a.map((v, i) => Math.round(mix(v, b[i], k))).join(',')})`;
  }
  // A fixed "random" so stars and plants stay in the same place every frame.
  const rnd = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  function sky(top, bottom, y0 = 0, y1 = h) {
    const g = ctx.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, top); g.addColorStop(1, bottom);
    ctx.fillStyle = g; ctx.fillRect(0, y0, w, y1 - y0);
  }
  function waves(y, color, amp, speed, t, alpha = 1) {
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 8) ctx.lineTo(x, y + Math.sin(x / 40 + t * speed) * amp + Math.sin(x / 17 - t * speed * 1.3) * amp * 0.4);
    ctx.lineTo(w, h); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  function circle(x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  function glow(x, y, r, color, alpha) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, color.replace(/,\s*[\d.]+\)$/, ',0)')); // fade to the same color, not to gray
    ctx.save(); ctx.globalAlpha = alpha; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
  }
  function land(baseY, rise, color, seed = 1) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 10) {
      const hill = Math.sin(x / w * Math.PI * 1.2 + seed) * 0.5 + Math.sin(x / w * Math.PI * 3 + seed * 2) * 0.2;
      ctx.lineTo(x, baseY - rise * (0.6 + hill * 0.5));
    }
    ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
  }
  function landY(x, baseY, rise, seed = 1) {
    const hill = Math.sin(x / w * Math.PI * 1.2 + seed) * 0.5 + Math.sin(x / w * Math.PI * 3 + seed * 2) * 0.2;
    return baseY - rise * (0.6 + hill * 0.5);
  }
  function tree(x, y, s, grow, fruit) {
    if (grow <= 0) return;
    const k = ease(grow);
    ctx.fillStyle = '#6b4a2b'; ctx.fillRect(x - 2 * s, y - 26 * s * k, 4 * s, 26 * s * k);
    circle(x, y - 30 * s * k, 15 * s * k, '#2f7d3a');
    circle(x - 9 * s * k, y - 24 * s * k, 10 * s * k, '#3b8f45');
    circle(x + 9 * s * k, y - 24 * s * k, 10 * s * k, '#3b8f45');
    if (fruit > 0) for (let i = 0; i < 4; i++) circle(x + (rnd(i + x) - 0.5) * 22 * s, y - (22 + rnd(i * 3 + x) * 14) * s, 2.4 * s * fruit, '#d8432f');
  }
  function grass(x, y, s, grow) {
    if (grow <= 0) return;
    ctx.strokeStyle = '#4f9a3a'; ctx.lineWidth = 2 * s; ctx.beginPath();
    for (let i = -2; i <= 2; i++) { ctx.moveTo(x + i * 3 * s, y); ctx.lineTo(x + i * 5 * s, y - 12 * s * ease(grow) * (1 - Math.abs(i) * 0.15)); }
    ctx.stroke();
  }
  function bird(x, y, s, t) {
    const flap = Math.sin(t * 9) * 6 * s;
    ctx.strokeStyle = '#2b2b33'; ctx.lineWidth = 2.2 * s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 10 * s, y - flap); ctx.quadraticCurveTo(x - 4 * s, y - 2 * s, x, y);
    ctx.quadraticCurveTo(x + 4 * s, y - 2 * s, x + 10 * s, y - flap); ctx.stroke();
  }
  function fish(x, y, s, color, dir = 1) {
    ctx.save(); ctx.translate(x, y); ctx.scale(dir, 1); ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(0, 0, 14 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-12 * s, 0); ctx.lineTo(-22 * s, -7 * s); ctx.lineTo(-22 * s, 7 * s); ctx.closePath(); ctx.fill();
    circle(8 * s, -1.5 * s, 1.3 * s, '#fff'); ctx.restore();
  }
  function whale(x, y, s) {
    ctx.save(); ctx.translate(x, y); ctx.fillStyle = '#28506e';
    ctx.beginPath(); ctx.ellipse(0, 0, 70 * s, 22 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-62 * s, -4 * s); ctx.lineTo(-95 * s, -24 * s); ctx.lineTo(-88 * s, 2 * s); ctx.lineTo(-95 * s, 22 * s); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9fb8c8'; ctx.beginPath(); ctx.ellipse(10 * s, 10 * s, 48 * s, 9 * s, 0, 0, Math.PI); ctx.fill();
    circle(45 * s, -4 * s, 2.4 * s, '#fff'); ctx.restore();
  }
  function sheep(x, y, s, t) {
    const step = Math.sin(t * 6) * 2 * s;
    ctx.fillStyle = '#3a3a3a'; ctx.fillRect(x - 8 * s, y - 6 * s, 2.5 * s, 8 * s + step); ctx.fillRect(x + 6 * s, y - 6 * s, 2.5 * s, 8 * s - step);
    for (const [dx, dy, r] of [[-6, -12, 7], [0, -14, 8], [6, -12, 7], [0, -9, 8]]) circle(x + dx * s, y + dy * s, r * s, '#f3efe4');
    ctx.fillStyle = '#3a3a3a'; ctx.beginPath(); ctx.ellipse(x + 13 * s, y - 13 * s, 4.5 * s, 3.5 * s, 0.3, 0, Math.PI * 2); ctx.fill();
  }
  function cow(x, y, s, t) {
    const step = Math.sin(t * 5) * 2 * s;
    ctx.fillStyle = '#7a4b2a';
    for (const [dx, k] of [[-14, 1], [-8, -1], [8, 1], [14, -1]]) ctx.fillRect(x + dx * s, y - 10 * s, 3 * s, 10 * s + step * k);
    ctx.beginPath(); ctx.ellipse(x, y - 16 * s, 20 * s, 10 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + 22 * s, y - 20 * s, 7 * s, 5.5 * s, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 1.6 * s; ctx.beginPath(); ctx.moveTo(x + 20 * s, y - 25 * s); ctx.lineTo(x + 17 * s, y - 30 * s);
    ctx.moveTo(x + 25 * s, y - 25 * s); ctx.lineTo(x + 28 * s, y - 30 * s); ctx.stroke();
  }
  function deer(x, y, s, t) {
    const step = Math.sin(t * 7) * 2.5 * s;
    ctx.fillStyle = '#a0683a';
    ctx.fillRect(x - 10 * s, y - 12 * s, 2 * s, 12 * s + step); ctx.fillRect(x + 8 * s, y - 12 * s, 2 * s, 12 * s - step);
    ctx.beginPath(); ctx.ellipse(x, y - 15 * s, 13 * s, 6 * s, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(x + 10 * s, y - 27 * s, 3.5 * s, 12 * s);
    ctx.beginPath(); ctx.ellipse(x + 14 * s, y - 28 * s, 5 * s, 3.2 * s, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 1.5 * s; ctx.beginPath();
    ctx.moveTo(x + 12 * s, y - 31 * s); ctx.lineTo(x + 9 * s, y - 39 * s); ctx.lineTo(x + 5 * s, y - 41 * s); ctx.moveTo(x + 10 * s, y - 36 * s); ctx.lineTo(x + 14 * s, y - 40 * s); ctx.stroke();
  }
  // The man and the woman: simple, faceless figures in soft light.
  function person(x, y, s, robe, hair, long) {
    ctx.fillStyle = robe;
    ctx.beginPath(); ctx.moveTo(x - 9 * s, y); ctx.lineTo(x - 6 * s, y - 34 * s); ctx.lineTo(x + 6 * s, y - 34 * s); ctx.lineTo(x + 9 * s, y); ctx.closePath(); ctx.fill();
    circle(x, y - 41 * s, 7 * s, '#c79a72');
    ctx.fillStyle = hair; ctx.beginPath(); ctx.arc(x, y - 43 * s, 7.4 * s, Math.PI, 0); ctx.fill();
    if (long) ctx.fillRect(x - 7.4 * s, y - 43 * s, 3 * s, 16 * s), ctx.fillRect(x + 4.4 * s, y - 43 * s, 3 * s, 16 * s);
  }
  function stars(n, alpha, t) {
    for (let i = 0; i < n; i++) {
      const tw = 0.6 + 0.4 * Math.sin(t * 2 + i);
      ctx.globalAlpha = alpha * tw;
      circle(rnd(i) * w, rnd(i + 99) * h * 0.6, 0.6 + rnd(i + 7) * 1.4, '#fffbe8');
    }
    ctx.globalAlpha = 1;
  }

  // ---------- the seven days ----------

  // "darkness was upon the face of the deep... Let there be light"
  function day1(t) {
    ctx.fillStyle = '#05060a'; ctx.fillRect(0, 0, w, h);
    waves(h * 0.72, '#0b1420', 4, 0.6, t);
    // the Spirit moving on the waters: a faint shimmer gliding across
    const sx = ((t * 0.08) % 1.3 - 0.15) * w;
    glow(sx, h * 0.72, h * 0.25, 'rgba(180,200,255,0.5)', 0.25 * (1 - ramp(t, 4, 6)));
    const light = ramp(t, 3, 7);
    glow(w / 2, h * 0.38, Math.max(w, h) * (0.15 + light * 0.9), 'rgba(255,244,214,1)', light);
    // "divided the light from the darkness": day on one side, night on the other
    const split = ramp(t, 9, 12);
    if (split > 0) {
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, 'rgba(255,236,190,0)'); g.addColorStop(0.5, 'rgba(255,236,190,0)');
      g.addColorStop(0.62, `rgba(8,10,25,${0.85 * split})`); g.addColorStop(1, `rgba(5,6,15,${0.95 * split})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
  }

  // "Let there be a firmament in the midst of the waters"
  function day2(t) {
    const k = ramp(t, 1.5, 9);
    ctx.fillStyle = '#16324a'; ctx.fillRect(0, 0, w, h);
    const topEnd = mix(h * 0.5, h * 0.16, k), seaTop = mix(h * 0.5, h * 0.66, k);
    sky('#7fb6e2', '#cfe7f5', topEnd, seaTop);
    // waters above
    ctx.fillStyle = '#2b5d84'; ctx.beginPath(); ctx.moveTo(0, 0);
    for (let x = 0; x <= w; x += 8) ctx.lineTo(x, topEnd + Math.sin(x / 50 + t) * 5);
    ctx.lineTo(w, 0); ctx.closePath(); ctx.fill();
    // waters below
    waves(seaTop, '#245a86', 5, 1, t); waves(seaTop + 14, '#1d4b72', 4, 1.4, t, 0.8);
  }

  // dry land, then grass, herbs and fruit trees
  function day3(t) {
    sky('#86bfe8', '#e6f2f7', 0, h * 0.66);
    waves(h * 0.66, '#2a6a96', 4, 1, t);
    const rise = ramp(t, 1, 5);
    const base = h * 0.78;
    land(mix(h + 40, base, rise), h * 0.18, mixColor('#8a7650', '#6ea345', ramp(t, 5, 8)), 1.3);
    const grow = (i) => (t - 6 - rnd(i) * 3) / 2.5;
    for (let i = 0; i < 26; i++) { const x = rnd(i + 50) * w; grass(x, landY(x, base, h * 0.18, 1.3) + 6, Math.min(w, h) / 600, grow(i)); }
    for (let i = 0; i < 9; i++) {
      const x = (0.08 + i * 0.105 + rnd(i) * 0.04) * w;
      tree(x, landY(x, base, h * 0.18, 1.3) + 8, Math.min(w, h) / 520 * (0.8 + rnd(i + 3) * 0.5), (t - 8 - rnd(i + 20) * 2) / 2.5, ramp(t, 11.5, 13));
    }
  }

  // sun, moon and stars: "for signs, and for seasons, and for days, and years"
  function day4(t) {
    const cycle = (t / SCENE_SECONDS) * 1.5;           // 0-1 the sun crosses the sky, then night
    const daylight = cycle < 1 ? clamp(Math.sin(Math.PI * cycle) * 1.6) : 0;
    sky(mixColor('#0a1030', '#5fa6dc', daylight), mixColor('#22284a', '#f6d9a8', daylight), 0, h);
    stars(90, 1 - daylight, t);
    const cx = w / 2, cy = h * 0.7, R = Math.min(w * 0.42, h * 0.55);
    if (cycle < 1) {
      const a = Math.PI * (1 - cycle);
      const sx = cx + Math.cos(a) * R, sy = cy - Math.sin(a) * R;
      glow(sx, sy, 90, 'rgba(255,220,120,1)', 0.8 * daylight + 0.2); circle(sx, sy, 22, '#ffd34d');
    }
    if (cycle > 0.85) {
      const m = clamp((cycle - 0.85) / 0.65), a = Math.PI * (1 - m * 0.6);
      const mx = cx + Math.cos(a) * R * 0.9, my = cy - Math.sin(a) * R * 0.9;
      ctx.globalAlpha = 1 - daylight;
      circle(mx, my, 16, '#f3f0dc'); circle(mx + 7, my - 4, 14, mixColor('#0a1030', '#5fa6dc', daylight));
      ctx.globalAlpha = 1;
    }
    land(h * 0.8, h * 0.14, mixColor('#1b2a1a', '#6ea345', daylight), 1.3);
  }

  // fish, the great whales, and birds
  function day5(t) {
    sky('#7db7e6', '#e9f3f8', 0, h * 0.45);
    sky('#2d74a6', '#123a5c', h * 0.45, h);
    waves(h * 0.45, '#3683b8', 4, 1.2, t, 0.9);
    const s = Math.min(w, h) / 600;
    const fishIn = ramp(t, 1, 3);
    for (let i = 0; i < 12; i++) {
      const dir = i % 2 ? 1 : -1, sp = 30 + rnd(i) * 40;
      let x = ((rnd(i + 5) * w + dir * t * sp * s) % (w + 80)); if (x < -40) x += w + 80;
      ctx.globalAlpha = fishIn;
      fish(x, h * (0.55 + rnd(i + 9) * 0.38), s * (0.8 + rnd(i) * 0.6), ['#f2a541', '#e86f51', '#7dd3c0', '#f5e663'][i % 4], dir);
    }
    ctx.globalAlpha = ramp(t, 4, 6);
    whale(mix(-150 * s, w + 150 * s, clamp((t - 4) / 11)), h * 0.72, s * 1.2);
    ctx.globalAlpha = 1;
    for (let i = 0; i < 9; i++) {
      const bt = t - 6 - i * 0.4; if (bt < 0) continue;
      bird(-30 + bt * (60 + rnd(i) * 30) * s, h * (0.1 + rnd(i + 3) * 0.22) + Math.sin(bt + i) * 8, s * (0.9 + rnd(i) * 0.5), t + i);
    }
  }

  // cattle, creeping things, beasts, then man and woman "in his own image"
  function day6(t) {
    sky('#8cc2ea', '#f4ecd2', 0, h);
    land(h * 0.8, h * 0.12, '#6ea345', 1.3);
    const s = Math.min(w, h) / 560;
    const ground = (x) => landY(x, h * 0.8, h * 0.12, 1.3) + 14 * s;
    for (let i = 0; i < 5; i++) { const x = (0.06 + i * 0.22) * w; tree(x, ground(x) - 6 * s, s * 0.9, 1, 1); }
    const walk = (i, delay, speed) => { const k = t - delay; return k < 0 ? null : clamp(-0.1 + k * speed, -0.1, 0.25 + i * 0.12); };
    const herd = [[sheep, 1, 0.09], [sheep, 1.6, 0.09], [cow, 2.4, 0.07], [deer, 3.2, 0.11], [sheep, 3.8, 0.08]];
    herd.forEach(([fn, d, sp], i) => { const p = walk(i, d, sp); if (p === null) return; const x = p * w; fn(x, ground(x), s, t); });
    // the man and the woman
    const appear = ramp(t, 7, 10);
    if (appear > 0) {
      const x = w * 0.72;
      glow(x, ground(x) - 30 * s, 160 * s, 'rgba(255,246,210,1)', 0.7 * appear);
      ctx.globalAlpha = appear;
      person(x - 14 * s, ground(x - 14 * s), s * 1.25, '#e9dcc0', '#3b2a1c', false);
      person(x + 14 * s, ground(x + 14 * s), s * 1.2, '#efe3c9', '#4a2f1d', true);
      ctx.globalAlpha = 1;
    }
    // "behold, it was very good"
    glow(w / 2, h * 0.2, Math.max(w, h), 'rgba(255,240,200,1)', 0.25 * ramp(t, 11, 14));
  }

  // God rested: a quiet evening over everything that was made
  function day7(t) {
    const k = ramp(t, 0, 10);
    sky(mixColor('#79b2e0', '#e88f5a', k), mixColor('#f5e9c8', '#f8d68e', k), 0, h * 0.7);
    const sy = mix(h * 0.42, h * 0.66, k);
    glow(w * 0.62, sy, 220, 'rgba(255,200,110,1)', 0.8); circle(w * 0.62, sy, 26, '#ffcf5a');
    waves(h * 0.7, mixColor('#2a6a96', '#7a5a7a', k), 3, 0.5, t);
    land(h * 0.84, h * 0.12, mixColor('#6ea345', '#4b6b35', k), 2.1);
    const s = Math.min(w, h) / 560;
    for (let i = 0; i < 6; i++) { const x = (0.05 + i * 0.18) * w; tree(x, landY(x, h * 0.84, h * 0.12, 2.1) + 10 * s, s * 0.85, 1, 1); }
    // still flocks resting
    sheep(w * 0.3, landY(w * 0.3, h * 0.84, h * 0.12, 2.1) + 14 * s, s, 0); sheep(w * 0.36, landY(w * 0.36, h * 0.84, h * 0.12, 2.1) + 16 * s, s, 0);
    for (let i = 0; i < 3; i++) bird(w * (0.2 + i * 0.06) + t * 6, h * (0.2 + i * 0.03), s * 0.8, 0.3);
    stars(30, ramp(t, 9, 14) * 0.7, t);
  }

  // ---------- running the scene ----------

  function now() { return (paused ? pauseAt : performance.now()) / 1000; }

  function frame() {
    if (!open) return;
    const t = now() - start;
    const d = DAYS[scene];
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // On tall phone screens the words and buttons cover the bottom, so draw the
    // scene in the part above them and stretch its bottom edge down underneath.
    const full = h;
    const panel = root.querySelector('.cr-bottom').offsetHeight;
    const stage = Math.max(full * 0.55, Math.min(full, full - panel + 90));
    h = stage;
    ctx.clearRect(0, 0, w, full);
    d.draw(Math.max(0, t));
    h = full;
    if (stage < full) ctx.drawImage(canvas, 0, Math.floor((stage - 2) * dpr), canvas.width, 2 * dpr, 0, stage - 1, w, full - stage + 1);
    // the progress bar
    root.querySelector('.cr-bar i').style.width = `${clamp(t / SCENE_SECONDS) * 100}%`;
    // show the verses one after another
    const lines = d.show.length;
    const which = Math.min(lines - 1, Math.floor(clamp(t / SCENE_SECONDS, 0, 0.999) * lines));
    const vEl = root.querySelector('.cr-verse');
    if (vEl.dataset.k !== `${scene}-${which}`) {
      vEl.dataset.k = `${scene}-${which}`;
      const v = d.show[which];
      vEl.classList.remove('in'); void vEl.offsetWidth; vEl.classList.add('in');
      vEl.innerHTML = `<sup>${d.ch}:${v}</sup> ${esc(verses[`${d.ch}:${v}`] || '')}`;
    }
    if (!paused && t >= SCENE_SECONDS) {
      if (scene < DAYS.length - 1) go(scene + 1);
      else { pause(true); root.querySelector('.cr-finish').classList.remove('hidden'); }
    }
    raf = requestAnimationFrame(frame);
  }

  function esc(s) { return String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); }

  function go(n) {
    scene = clamp(n, 0, DAYS.length - 1);
    start = now();
    const d = DAYS[scene];
    root.querySelector('.cr-day').textContent = scene === 0 ? 'Genesis 1' : `Day ${scene + 1} of 7`;
    root.querySelector('.cr-title').textContent = d.title;
    root.querySelector('.cr-ref').textContent = d.ref;
    root.querySelectorAll('.cr-dots button').forEach((b, i) => b.classList.toggle('on', i === scene));
    root.querySelector('.cr-finish').classList.toggle('hidden', true);
    root.querySelector('[data-cr=back]').disabled = scene === 0;
  }

  function pause(on) {
    if (on === paused) return;
    if (on) { pauseAt = performance.now(); paused = true; }
    else { const was = now() - start; paused = false; start = now() - was; }
    root.querySelector('[data-cr=pause]').textContent = paused ? '▶ Play' : '❚❚ Pause';
  }

  function resize() {
    dpr = window.devicePixelRatio || 1;
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  }

  function build() {
    root = document.createElement('div');
    root.className = 'creation hidden';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'The Creation, Genesis 1');
    root.innerHTML = `
      <canvas></canvas>
      <div class="cr-top">
        <div><div class="cr-day"></div><div class="cr-title"></div><div class="cr-ref"></div></div>
        <button class="cr-skip" data-cr="close" type="button">Skip ✕</button>
      </div>
      <div class="cr-bottom">
        <p class="cr-verse"></p>
        <div class="cr-finish hidden">
          <p>“And God saw every thing that he had made, and, behold, it was very good.” <span>Genesis 1:31</span></p>
          <button class="btn primary" data-cr="close" type="button">Continue</button>
        </div>
        <div class="cr-bar"><i></i></div>
        <div class="cr-ctrl">
          <button data-cr="back" type="button">‹ Back</button>
          <div class="cr-dots">${DAYS.map((d, i) => `<button data-day="${i}" aria-label="${d.title}"></button>`).join('')}</div>
          <button data-cr="pause" type="button">❚❚ Pause</button>
          <button data-cr="next" type="button">Next ›</button>
        </div>
        <button class="cr-read" data-cr="read" type="button">Read this day in the Library</button>
      </div>`;
    document.body.appendChild(root);
    canvas = root.querySelector('canvas');
    ctx = canvas.getContext('2d');
    new ResizeObserver(resize).observe(canvas);
    root.addEventListener('click', (e) => {
      const day = e.target.closest('[data-day]');
      if (day) { go(Number(day.dataset.day)); return; }
      const b = e.target.closest('[data-cr]');
      if (!b) return;
      const act = b.dataset.cr;
      if (act === 'next') { if (scene < DAYS.length - 1) go(scene + 1); else { pause(true); root.querySelector('.cr-finish').classList.remove('hidden'); } }
      if (act === 'back') go(scene - 1);
      if (act === 'pause') pause(!paused);
      if (act === 'close') close(true);
      if (act === 'read' && onRead) { const d = DAYS[scene]; close(true); onRead(d.ch, d.from, d.to); }
    });
    document.addEventListener('keydown', (e) => {
      if (!open) return;
      if (e.key === 'Escape') close(true);
      if (e.key === 'ArrowRight') go(scene + 1);
      if (e.key === 'ArrowLeft') go(scene - 1);
      if (e.key === ' ') { e.preventDefault(); pause(!paused); }
    });
  }

  // Load the verse text in the player's Bible version (KJV or WEB).
  async function loadVerses(version) {
    verses = {};
    for (const ch of [1, 2]) {
      try {
        const r = await fetch(`/api/bible/${version || 'KJV'}/${ch}`, { credentials: 'same-origin' });
        if (!r.ok) continue;
        const c = await r.json();
        for (const [v, text] of c.verses) verses[`${ch}:${v}`] = text;
      } catch (e) { /* the pictures still play without words */ }
    }
  }

  async function play(opts = {}) {
    if (!root) build();
    if (open) return;
    onDone = opts.onDone || null;
    onRead = opts.onRead || null;
    open = true;
    root.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    resize();
    paused = false;
    root.querySelector('[data-cr=pause]').textContent = '❚❚ Pause';
    root.querySelector('.cr-verse').dataset.k = '';
    await loadVerses(opts.version);
    go(0);
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
  }

  function close(finished) {
    if (!open) return;
    open = false;
    cancelAnimationFrame(raf);
    root.classList.add('hidden');
    document.body.style.overflow = '';
    const done = onDone; onDone = null;
    if (finished && done) done();
  }

  return { play, close, isOpen: () => open };
})();
