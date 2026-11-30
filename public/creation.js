// creation.js - a short animated scene of the seven days of Genesis 1 (and 2:1-10),
// then "years later": the serpent and leaving the garden (Genesis 3).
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
    { title: 'The seventh day', ref: 'Genesis 2:1–3, 8–10', ch: 2, from: 1, to: 10, show: [2, 3, 8, 9, 10], draw: day7, seconds: 28 },
    { kicker: 'Years later', title: 'In the garden', ref: 'Genesis 3 · the Book of Jubilees (3:17) says seven years', ch: 3, from: 1, to: 21,
      show: [1, 6, 21], draw: fall, seconds: 22, dot: 'Years later' },
    { kicker: 'East of Eden', title: 'Sent out of the garden', ref: 'Genesis 3:22–24', ch: 3, from: 22, to: 24,
      show: [22, 23, 24], draw: eastOfEden, seconds: 27, dot: 'East of Eden' },
  ];
  const SCENE_SECONDS = 14;                 // most days; a day can set its own `seconds`
  const secs = () => DAYS[scene].seconds || SCENE_SECONDS;

  let root, canvas, ctx, w = 0, h = 0, dpr = 1;
  let scene = 0, start = 0, paused = false, pauseAt = 0, raf = 0, open = false;
  let verses = {};      // "1:3" -> text
  let onDone = null, onRead = null, onPrefs = null;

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
  function tree(x, y, s, grow, fruit, fruitColor = '#d8432f') {
    if (grow <= 0) return;
    const k = ease(grow);
    ctx.fillStyle = '#6b4a2b'; ctx.fillRect(x - 2 * s, y - 26 * s * k, 4 * s, 26 * s * k);
    circle(x, y - 30 * s * k, 15 * s * k, '#2f7d3a');
    circle(x - 9 * s * k, y - 24 * s * k, 10 * s * k, '#3b8f45');
    circle(x + 9 * s * k, y - 24 * s * k, 10 * s * k, '#3b8f45');
    if (fruit > 0) for (let i = 0; i < 4; i++) circle(x + (rnd(i + x) - 0.5) * 22 * s, y - (22 + rnd(i * 3 + x) * 14) * s, 2.4 * s * fruit, fruitColor);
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

  // God rested: a quiet evening over the garden. A river runs out of Eden
  // (Genesis 2:10), here as a waterfall and a river, and in the midst of the
  // garden stands the tree of the knowledge of good and evil (2:9).
  function day7(t) {
    garden(t, ramp(t, 2, 24), { labels: true });   // afternoon slowly turns to evening
    stars(30, ramp(t, 22, 28) * 0.7, t);
  }

  // The garden of Eden. k: 0 = afternoon, 1 = evening.
  // Returns where things stand so another scene can add people.
  function garden(t, k, opts = {}) {
    const s = Math.min(w, h) / 560;
    sky(mixColor('#79b2e0', '#e88f5a', k), mixColor('#f5e9c8', '#f8d68e', k), 0, h);
    const sy = mix(h * 0.3, h * 0.6, k);
    glow(w * 0.7, sy, 240 * s + 80, 'rgba(255,200,110,1)', 0.8); circle(w * 0.7, sy, 26, '#ffcf5a');

    // far hills
    land(h * 0.66, h * 0.1, mixColor('#7c9bb0', '#8a6f86', k), 0.4);

    // the cliff and the waterfall
    const cliffX = w * 0.26, top = h * 0.47, foot = h * 0.68;
    ctx.fillStyle = mixColor('#8d7b63', '#6d5a4c', k);
    ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0, top - h * 0.06); ctx.lineTo(w * 0.1, top - h * 0.09);
    ctx.lineTo(cliffX - w * 0.03, top - h * 0.02); ctx.lineTo(cliffX, top); ctx.lineTo(cliffX + w * 0.02, foot); ctx.lineTo(w * 0.2, h); ctx.closePath(); ctx.fill();
    ctx.fillStyle = mixColor('#6ea345', '#4b6b35', k); // grass on top of the cliff
    ctx.beginPath(); ctx.moveTo(0, top - h * 0.06); ctx.lineTo(w * 0.1, top - h * 0.09); ctx.lineTo(cliffX - w * 0.03, top - h * 0.02);
    ctx.lineTo(cliffX, top); ctx.lineTo(cliffX, top + 8); ctx.lineTo(0, top - h * 0.06 + 10); ctx.closePath(); ctx.fill();
    const S = Math.max(s * 2.1, Math.min(h * 0.008, w * 0.014));   // size of the two great trees
    // the tree of life, on top of the hill (Genesis 2:9)
    const L = S * 0.62;                          // the tree of life's size
    const lifeX = w * 0.13, lifeY = top - h * 0.07 + 4;
    glow(lifeX, lifeY - 30 * L, 70 * L, 'rgba(255,255,225,1)', 0.45 + Math.sin(t * 1.2 + 1) * 0.1);
    tree(lifeX, lifeY, L, 1, 1.1, '#fff6cf');
    const fallW = Math.max(18, w * 0.035), fx = cliffX - fallW * 0.2;
    const fg = ctx.createLinearGradient(0, top, 0, foot);
    fg.addColorStop(0, '#bfe3f5'); fg.addColorStop(1, '#e8f6fc');
    ctx.fillStyle = fg; ctx.fillRect(fx, top, fallW, foot - top);
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {                // streaks falling down the water
      const lx = fx + (i + 0.5) * fallW / 7;
      const off = ((t * 140 + rnd(i) * 300) % (foot - top));
      ctx.beginPath(); ctx.moveTo(lx, top + off); ctx.lineTo(lx, Math.min(foot, top + off + 26)); ctx.stroke();
    }

    // the garden ground
    ctx.fillStyle = mixColor('#6ea345', '#4f7337', k);
    ctx.beginPath(); ctx.moveTo(cliffX + w * 0.02, foot - 4);
    for (let x = cliffX; x <= w; x += 12) ctx.lineTo(x, foot - 4 - Math.sin(x / w * 5) * h * 0.012);
    ctx.lineTo(w, h); ctx.lineTo(w * 0.2, h); ctx.closePath(); ctx.fill();

    // the river, winding out toward us
    const river = new Path2D();
    river.moveTo(fx + fallW / 2, foot);
    river.bezierCurveTo(w * 0.42, h * 0.72, w * 0.2, h * 0.84, w * 0.46, h * 0.9);
    river.bezierCurveTo(w * 0.62, h * 0.95, w * 0.52, h * 1.0, w * 0.58, h * 1.05);
    ctx.lineCap = 'round';
    for (const [width, color] of [[fallW * 2.4, mixColor('#7f6a4a', '#5e4d3c', k)], [fallW * 1.9, mixColor('#3d8cc4', '#4a6e92', k)]]) {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(river);
    }
    ctx.setLineDash([10, 24]); ctx.lineDashOffset = -t * 40;   // ripples moving downstream
    ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 2; ctx.stroke(river);
    ctx.setLineDash([]);
    glow(fx + fallW / 2, foot, fallW * 3, 'rgba(255,255,255,1)', 0.55 + Math.sin(t * 3) * 0.1); // spray

    // "there went up a mist from the earth" (2:6)
    for (let i = 0; i < 5; i++) {
      const mx = cliffX + 40 + ((rnd(i) * w + t * 10 * (i % 2 ? 1 : -1)) % (w - cliffX) + (w - cliffX)) % (w - cliffX);
      glow(mx, foot + h * (0.05 + rnd(i + 4) * 0.2), 120 * s, 'rgba(255,255,255,1)', 0.12);
    }

    // trees of the garden
    for (const [fxr, sc] of [[0.36, 0.8], [0.9, 0.95], [0.97, 0.75], [0.48, 0.7]]) {
      const x = fxr * w; tree(x, foot + 6 * s + (fxr > 0.8 ? 10 : 0), s * sc, 1, 1);
    }
    // the tree of the knowledge of good and evil, in the midst of the garden
    const tx = w * 0.72, ty = h * 0.86;
    glow(tx, ty - 30 * S, 70 * S, 'rgba(255,236,170,1)', 0.4 + Math.sin(t * 1.5) * 0.08);
    tree(tx, ty, S, 1, 1.1, '#e8b23a');
    if (opts.labels) {
      tag('the tree of life', lifeX, lifeY + 40, ramp(t, 6, 8) * (1 - ramp(t, 12, 13.5)), w < 520);
      tag('the tree of the knowledge of good and evil', tx, ty - 48 * S, ramp(t, 14, 16) * (1 - ramp(t, 24, 26)), w < 520);
    }
    // flocks resting and birds heading home
    sheep(w * 0.4, h * 0.8, s, 0); sheep(w * 0.45, h * 0.82, s, 0);
    for (let i = 0; i < 3; i++) bird(w * (0.5 + i * 0.05) + t * 5, h * (0.16 + i * 0.03), s * 0.8, 0.3);
    return { s, S, L, tx, ty, lifeX, lifeY };
  }

  // A name tag over something in the picture, kept on screen.
  function tag(text, x, y, alpha, narrow) {
    if (alpha <= 0) return;
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.font = `${Math.round(13 + 2 * Math.min(w, h) / 560)}px Georgia, serif`; ctx.textAlign = 'center';
    let lines = [text];
    if (narrow && text.length > 20) { const cut = text.lastIndexOf(' ', Math.ceil(text.length / 2) + 3); lines = [text.slice(0, cut), text.slice(cut + 1)]; }
    const lw = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const lx = clamp(x, lw / 2 + 12, w - lw / 2 - 12), ly = Math.max(lines.length * 20 + 70, y - lines.length * 20);
    ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(lx - lw / 2 - 8, ly - 16, lw + 16, lines.length * 20 + 6);
    ctx.fillStyle = '#fff8e6'; lines.forEach((l, i) => ctx.fillText(l, lx, ly + i * 20));
    ctx.restore();
  }

  // The serpent, coiled around the trunk of the tree (x, y = foot of the trunk),
  // its head reaching out toward the woman.
  function serpent(x, y, S, t) {
    const body = '#8a9f2c', belly = '#e4d36a', edge = '#2f3a12', W = 1.7 * S;   // colors that stand out on bark and leaves
    const half = 2 * S;                                       // half the trunk's width
    ctx.save(); ctx.lineCap = 'round';
    // coils: bands crossing the front of the trunk, each a little higher
    const coils = [-2.5, -6.5, -10.5];   // the trunk shows below the leaves
    coils.forEach((cy, i) => {
      const y0 = y + cy * S, rise = 3 * S;
      // back of the coil peeking out at the sides
      ctx.strokeStyle = '#55661c'; ctx.lineWidth = W;
      ctx.beginPath(); ctx.moveTo(x - half - 0.4 * S, y0 - rise * 0.2); ctx.lineTo(x - half - 0.4 * S, y0 + rise * 0.3); ctx.stroke();
      // front of the coil (dark edge first, then the body)
      ctx.beginPath(); ctx.moveTo(x - half - 0.6 * S, y0 + rise * 0.5);
      ctx.quadraticCurveTo(x, y0 + rise * 0.15, x + half + 0.6 * S, y0 - rise * 0.5);
      ctx.strokeStyle = edge; ctx.lineWidth = W + 0.6 * S; ctx.stroke();
      ctx.strokeStyle = body; ctx.lineWidth = W; ctx.stroke();
      ctx.strokeStyle = belly; ctx.lineWidth = 0.5 * S; ctx.setLineDash([0.9 * S, 1.4 * S]);
      ctx.stroke(); ctx.setLineDash([]);
      if (i === 0) { // the tail tip at the bottom
        ctx.strokeStyle = body; ctx.lineWidth = W * 0.6;
        ctx.beginPath(); ctx.moveTo(x - half - 0.6 * S, y0 + rise * 0.5); ctx.quadraticCurveTo(x - half - 2.5 * S, y0 + 2.2 * S, x - half - 1 * S, y0 + 3.2 * S); ctx.stroke();
      }
    });
    // the neck rises from the top coil and leans out toward the woman
    const sway = Math.sin(t * 1.6) * 0.8 * S;
    const topY = y + coils[coils.length - 1] * S - 1.5 * S;
    const hx = x - 6.5 * S + sway, hy = y - 19 * S + Math.cos(t * 1.6) * 0.5 * S;
    ctx.beginPath(); ctx.moveTo(x + half + 0.6 * S, topY);
    ctx.bezierCurveTo(x + 3.5 * S, topY - 4 * S, x - 1 * S, hy + 2 * S, hx + 1.5 * S, hy);
    ctx.strokeStyle = edge; ctx.lineWidth = W + 0.6 * S; ctx.stroke();
    ctx.strokeStyle = body; ctx.lineWidth = W; ctx.stroke();
    ctx.strokeStyle = belly; ctx.lineWidth = 0.5 * S; ctx.setLineDash([0.9 * S, 1.4 * S]); ctx.stroke(); ctx.setLineDash([]);
    // head
    ctx.fillStyle = body; ctx.strokeStyle = edge; ctx.lineWidth = 0.3 * S;
    ctx.beginPath(); ctx.ellipse(hx, hy, 2.3 * S, 1.5 * S, -0.15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    circle(hx - 1 * S, hy - 0.5 * S, 0.4 * S, '#1d1d10');
    if (Math.sin(t * 5) > 0.3) { // flicking tongue
      ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 0.35 * S;
      ctx.beginPath(); ctx.moveTo(hx - 2.2 * S, hy + 0.2 * S); ctx.lineTo(hx - 3.6 * S, hy + 0.1 * S);
      ctx.moveTo(hx - 3.6 * S, hy + 0.1 * S); ctx.lineTo(hx - 4.2 * S, hy - 0.4 * S);
      ctx.moveTo(hx - 3.6 * S, hy + 0.1 * S); ctx.lineTo(hx - 4.2 * S, hy + 0.6 * S); ctx.stroke();
    }
    ctx.restore();
  }

  // Years later: the serpent, the fruit, coats of skins, and leaving the garden (Genesis 3).
  function fall(t) {
    const k = 0.12 + ramp(t, 9, 14) * 0.25 + ramp(t, 17, 26) * 0.35; // the day grows darker
    const g = garden(t, k);
    const { S, tx, ty } = g;
    const P = S * 0.55;                       // size of the people next to the great tree
    // 0-6 s the serpent speaks (3:1) · 6-12 she takes the fruit (3:6) · 12-18 coats of skins (3:21)
    // 18-22 they turn to go (the next scene shows them leaving)
    const coat = ramp(t, 13, 15);
    const robeA = mixColor('#e9dcc0', '#8a5a34', coat), robeE = mixColor('#efe3c9', '#9a6a40', coat);
    const out = ramp(t, 17, 23);
    const walk = out * w * 0.3;
    const bob = out > 0 && out < 1 ? Math.abs(Math.sin(t * 6)) * 1.2 * P : 0;
    ctx.save(); ctx.globalAlpha = 1 - ramp(t, 20, 22);
    const ax = tx + 15 * S + walk, ex = tx - 11 * S + walk;
    person(ex, ty - bob, P, robeE, '#4a2f1d', true);
    person(ax, ty - bob * 0.6, P * 1.05, robeA, '#3b2a1c', false);
    if (t > 7 && t < 13) circle(ex + 9 * P, ty - 26 * P, 2.2 * P, '#e8b23a');   // the fruit in her hand
    if (t > 9 && t < 13) circle(ax - 9 * P, ty - 26 * P, 2.2 * P, '#e8b23a');  // "and he did eat"
    ctx.restore();
    if (t < 16) { ctx.save(); ctx.globalAlpha = 1 - ramp(t, 13, 16); serpent(tx, ty, S, t); ctx.restore(); }
  }

  // A cherub: a tall figure made of light with great wings and no face drawn.
  function cherub(x, y, s, t, flip) {
    const H = 92 * s, flap = Math.sin(t * 1.4 + (flip ? 1 : 0)) * 0.06;
    glow(x, y - H * 0.55, H * 0.9, 'rgba(255,244,200,1)', 0.55);
    ctx.save(); ctx.translate(x, y); if (flip) ctx.scale(-1, 1);
    // wings: raised up behind, layered feathers
    for (const side of [-1, 1]) {
      ctx.save(); ctx.translate(side * 6 * s, -H * 0.72); ctx.rotate(side * (0.35 + flap));
      for (let f = 0; f < 4; f++) {
        ctx.fillStyle = `rgba(255,${246 - f * 8},${222 - f * 18},${0.85 - f * 0.12})`;
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(side * (26 + f * 6) * s, -(34 + f * 8) * s, side * (12 + f * 10) * s, -(70 + f * 6) * s);
        ctx.quadraticCurveTo(side * (6 + f * 4) * s, -(36 + f * 4) * s, 0, 8 * s);
        ctx.fill();
      }
      ctx.restore();
    }
    // the body: a long robe of light
    const g = ctx.createLinearGradient(0, -H, 0, 0);
    g.addColorStop(0, 'rgba(255,255,245,0.95)'); g.addColorStop(1, 'rgba(255,226,150,0.6)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-12 * s, 0); ctx.lineTo(-7 * s, -H * 0.78); ctx.lineTo(7 * s, -H * 0.78); ctx.lineTo(12 * s, 0); ctx.closePath(); ctx.fill();
    circle(0, -H * 0.86, 8 * s, 'rgba(255,255,240,0.95)');
    glow(0, -H * 0.86, 22 * s, 'rgba(255,250,220,1)', 0.8);
    ctx.restore();
  }

  // The flaming sword, turning every way.
  function flamingSword(x, y, L, t, alpha) {
    const a = t * 2.4;
    glow(x, y, L * 2.4, 'rgba(255,140,30,1)', 0.75 * alpha);
    ctx.save(); ctx.globalAlpha = alpha; ctx.lineCap = 'round';
    const dx = Math.cos(a) * L, dy = Math.sin(a) * L;
    ctx.strokeStyle = '#fff3c4'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - dx, y - dy); ctx.lineTo(x + dx, y + dy); ctx.stroke();
    // flames along the blade, flickering
    for (let i = 0; i <= 10; i++) {
      const k = i / 10 * 2 - 1, fl = 0.6 + 0.4 * Math.sin(t * 17 + i * 2.3);
      circle(x + dx * k, y + dy * k - 3 * fl, (4 + 3 * fl) * (1 - Math.abs(k) * 0.4), i % 2 ? 'rgba(255,170,40,.85)' : 'rgba(255,90,20,.75)');
    }
    // the trail it leaves as it turns
    ctx.strokeStyle = 'rgba(255,180,60,.25)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y, L, a - 0.9, a); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, L, a + Math.PI - 0.9, a + Math.PI); ctx.stroke();
    ctx.restore();
  }

  function thorns(x, y, s) {
    ctx.strokeStyle = '#5a4a2a'; ctx.lineWidth = 1.6 * s; ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + (i - 3) * 0.32, r = (12 + rnd(i + x) * 8) * s;
      ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.moveTo(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6); ctx.lineTo(x + Math.cos(a + 0.6) * r * 0.75, y + Math.sin(a + 0.6) * r * 0.75);
    }
    ctx.stroke();
    if (rnd(x) > 0.5) circle(x + 3 * s, y - 14 * s, 2.6 * s, '#9c6fb4'); // a thistle flower
  }

  // East of Eden: cherubims and a flaming sword keep the way of the tree of life,
  // and Adam and Eve walk out into the world (Genesis 3:22-24).
  function eastOfEden(t) {
    const s = Math.min(w, h) / 560;
    const dusk = ramp(t, 0, 24);
    sky(mixColor('#c58a6a', '#4a3a5e', dusk), mixColor('#f1c48c', '#c27a5a', dusk), 0, h);
    stars(40, ramp(t, 16, 27) * 0.6, t);
    const gx = w * 0.5, gy = h * 0.6;                // the way into the garden
    // the garden behind: a hill with the tree of life, and thick trees on either side of the way
    land(h * 0.54, h * 0.12, mixColor('#4f7a3a', '#2f4a2a', dusk * 0.7), 0.9);
    const lx = w * 0.32, ly = landY(lx, h * 0.54, h * 0.12, 0.9);
    glow(lx, ly - 28 * s, 75 * s, 'rgba(255,255,225,1)', 0.5);
    tree(lx, ly + 2, s * 1.5, 1, 1.1, '#fff6cf');
    // a waterfall far off
    const wx = w * 0.72, wy = landY(wx, h * 0.54, h * 0.12, 0.9);
    ctx.fillStyle = 'rgba(220,240,250,.8)'; ctx.fillRect(wx, wy - 2, 6 * s, gy - wy - 6);
    // the edge of the garden: rows of trees, leaving the way open in the middle
    const gap = 95 * s;
    for (let row = 2; row >= 0; row--) {   // back rows first
      for (let i = 0; i < 13; i++) {
        const x = (i + 0.5 + (row % 2 ? 0.5 : 0)) / 13 * w;
        if (Math.abs(x - gx) < gap) continue;
        const y = gy - row * 12 * s + rnd(i + row * 9) * 6 * s;
        const r = (26 + rnd(i * 3 + row) * 12) * s;
        ctx.fillStyle = '#5a3d24'; ctx.fillRect(x - 2 * s, y - r * 0.8, 4 * s, r * 0.8);
        circle(x, y - r * 1.2, r, mixColor(['#3b7d3c', '#2f6b34', '#285c2e'][row], '#22402a', dusk * 0.6));
        circle(x - r * 0.5, y - r * 0.9, r * 0.7, mixColor('#367a3a', '#26462c', dusk * 0.6));
      }
    }
    // outside the garden: harder ground and a path leading away
    ctx.fillStyle = mixColor('#a99868', '#5e5440', dusk);
    ctx.fillRect(0, gy, w, h - gy);
    ctx.fillStyle = mixColor('#d1bb86', '#7a6a4e', dusk);
    ctx.beginPath(); ctx.moveTo(gx - 22 * s, gy); ctx.lineTo(gx + 22 * s, gy); ctx.lineTo(w * 0.86, h); ctx.lineTo(w * 0.5, h); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 14; i++) {
      const x = rnd(i + 40) * w, y = gy + 20 * s + rnd(i + 60) * (h - gy);
      const onPath = x > mix(gx - 30 * s, w * 0.48, (y - gy) / (h - gy)) && x < mix(gx + 30 * s, w * 0.88, (y - gy) / (h - gy));
      if (!onPath) thorns(x, y, s * (0.6 + (y - gy) / (h - gy)));
    }
    // the cherubims on either side of the way, and the flaming sword between them
    const appear = ramp(t, 0.5, 4);
    ctx.save(); ctx.globalAlpha = appear;
    cherub(gx - 62 * s, gy + 6 * s, s * 1.3, t, false);
    cherub(gx + 62 * s, gy + 6 * s, s * 1.3, t, true);
    ctx.restore();
    flamingSword(gx, gy - 60 * s, 44 * s, t, ramp(t, 2.5, 5));
    // Adam and Eve walk away from the garden, down the path toward us
    const p = ramp(t, 6, 24);
    const px = mix(gx + 6 * s, w * 0.7, p), py = mix(gy + 18 * s, h * 0.97, p), sc = mix(0.55, 2.4, p) * s;
    const bob = p > 0 && p < 1 ? Math.abs(Math.sin(t * 5)) * 1.5 * sc : 0;
    ctx.save(); ctx.globalAlpha = ramp(t, 4, 6) * (1 - ramp(t, 24.5, 26.5));
    person(px - 11 * sc, py - bob, sc, '#9a6a40', '#4a2f1d', true);
    person(px + 11 * sc, py - bob * 0.6, sc * 1.05, '#8a5a34', '#3b2a1c', false);
    ctx.restore();
  }

  // ---------- running the scene ----------

  function now() { return (paused ? pauseAt : performance.now()) / 1000; }

  let lastFrame = 0;
  function frame() {
    if (!open) return;
    const d = DAYS[scene];
    // Reading aloud: wait for the voice to finish a verse before moving on.
    const real = performance.now() / 1000, dt = lastFrame ? Math.min(0.1, real - lastFrame) : 0;
    lastFrame = real;
    if (!paused && narrate() && Sound.speaking()) {
      const tt = now() - start, n = d.show.length;
      const shown = Math.min(n - 1, Math.floor(clamp(tt / secs(), 0, 0.999) * n));
      const slotEnd = ((shown + 1) / n) * secs();
      if (tt + dt >= slotEnd - 0.05) start += dt;
    }
    const t = now() - start;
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
    root.querySelector('.cr-bar i').style.width = `${clamp(t / secs()) * 100}%`;
    // show the verses one after another
    const lines = d.show.length;
    const which = Math.min(lines - 1, Math.floor(clamp(t / secs(), 0, 0.999) * lines));
    const vEl = root.querySelector('.cr-verse');
    if (vEl.dataset.k !== `${scene}-${which}`) {
      vEl.dataset.k = `${scene}-${which}`;
      const v = d.show[which];
      vEl.classList.remove('in'); void vEl.offsetWidth; vEl.classList.add('in');
      vEl.innerHTML = `<sup>${d.ch}:${v}</sup> ${esc(verses[`${d.ch}:${v}`] || '')}`;
      if (narrate() && !paused) Sound.speak(verses[`${d.ch}:${v}`] || '');
    }
    if (!paused && t >= secs()) {
      if (scene < DAYS.length - 1) go(scene + 1);
      else { pause(true); root.querySelector('.cr-finish').classList.remove('hidden'); }
    }
    raf = requestAnimationFrame(frame);
  }

  function esc(s) { return String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); }

  const narrate = () => typeof Sound !== 'undefined' && Sound.prefs.readAloud && Sound.canSpeak();

  function go(n) {
    scene = clamp(n, 0, DAYS.length - 1);
    start = now();
    if (typeof Sound !== 'undefined') { Sound.stopSpeaking(); Sound.creationScene(scene); }
    if (root) root.querySelector('.cr-verse').dataset.k = '';
    const d = DAYS[scene];
    root.querySelector('.cr-day').textContent = d.kicker || (scene === 0 ? 'Genesis 1' : `Day ${scene + 1} of 7`);
    root.querySelector('.cr-title').textContent = d.title;
    root.querySelector('.cr-ref').textContent = d.ref;
    root.querySelectorAll('.cr-dots button').forEach((b, i) => b.classList.toggle('on', i === scene));
    root.querySelector('.cr-finish').classList.toggle('hidden', true);
    root.querySelector('[data-cr=back]').disabled = scene === 0;
  }

  function pause(on) {
    if (on === paused) return;
    if (on) { pauseAt = performance.now(); paused = true; if (typeof Sound !== 'undefined') Sound.stopSpeaking(); }
    else { const was = now() - start; paused = false; start = now() - was; root.querySelector('.cr-verse').dataset.k = ''; }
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
        <div class="cr-top-btns">
          <button class="cr-skip" data-cr="sound" type="button" aria-label="Sound on or off">🔊</button>
          <button class="cr-skip" data-cr="read" type="button" aria-label="Read the verses aloud">🗣 Read aloud</button>
          <button class="cr-skip" data-cr="close" type="button">Skip ✕</button>
        </div>
      </div>
      <div class="cr-bottom">
        <p class="cr-verse"></p>
        <div class="cr-finish hidden">
          <p>“Therefore the LORD God sent him forth from the garden of Eden, to till the ground from whence he was taken.” <span>Genesis 3:23 · Your story begins here, east of Eden.</span></p>
          <button class="btn primary" data-cr="close" type="button">Continue</button>
        </div>
        <div class="cr-bar"><i></i></div>
        <div class="cr-ctrl">
          <button data-cr="back" type="button">‹ Back</button>
          <div class="cr-dots">${DAYS.map((d, i) => `<button data-day="${i}" aria-label="${d.dot || d.title}" class="${d.kicker ? 'later' : ''}"></button>`).join('')}</div>
          <button data-cr="pause" type="button">❚❚ Pause</button>
          <button data-cr="next" type="button">Next ›</button>
        </div>
        <button class="cr-read" data-cr="library" type="button">Read this day in the Library</button>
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
      if (act === 'library' && onRead) { const d = DAYS[scene]; close(true); onRead(d.ch, d.from, d.to); }
      if (act === 'sound' && onPrefs) onPrefs({ sound: !Sound.prefs.sound });
      if (act === 'read' && onPrefs) {
        const on = !Sound.prefs.readAloud;
        onPrefs({ readAloud: on });
        if (on) root.querySelector('.cr-verse').dataset.k = ''; // read the verse on screen now
      }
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
    for (const ch of [1, 2, 3]) {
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
    onPrefs = opts.onPrefs || null;
    showPrefs();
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
    if (typeof Sound !== 'undefined') { Sound.stopAmbient(); Sound.stopSpeaking(); }
    root.classList.add('hidden');
    document.body.style.overflow = '';
    const done = onDone; onDone = null;
    if (finished && done) done();
  }

  function showPrefs() {
    if (!root || typeof Sound === 'undefined') return;
    root.querySelector('[data-cr=sound]').textContent = Sound.prefs.sound ? '🔊' : '🔇';
    const r = root.querySelector('[data-cr=read]');
    r.classList.toggle('on', Sound.prefs.readAloud);
    r.classList.toggle('hidden', !Sound.canSpeak());
  }
  if (typeof Sound !== 'undefined') Sound.onChange(() => {
    showPrefs();
    if (open && Sound.prefs.sound) Sound.creationScene(scene);
  });

  return { play, close, isOpen: () => open };
})();
