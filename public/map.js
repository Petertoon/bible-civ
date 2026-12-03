// map.js - draws a player's river valley in the tilted 2.5D (isometric) view,
// with buildings, work in progress, and dry-season colors.
// Pan: drag with mouse or one finger.  Zoom: mouse wheel, pinch, or the + / - buttons.
// Tap or click a tile to see what's there.

// createMapView() makes one map on one canvas. The home map and a friend's map
// (when visiting) are two separate copies.
const createMapView = () => {
  const TW = 64;    // tile width in pixels at zoom 1
  const TH = 32;    // tile height
  const LIFT = 10;  // how much each hill level rises

  const TERRAIN = {
    W: { name: 'River', top: '#3d7fb3', note: 'Fresh water for people and flocks. Nothing can be built on it.' },
    B: { name: 'Riverbank', top: '#a7b46a', note: 'Wet ground and reeds beside the water.' },
    F: { name: 'Fertile soil', top: '#7c9a3c', note: 'Rich ground near the river. Best for wheat and barley.' },
    G: { name: 'Grassland', top: '#9cb85a', note: 'Open pasture. Good for flocks, homes and buildings.' },
    H: { name: 'Hills', top: '#a89a63', note: 'Higher ground. Pasture for sheep and goats; hard to plow.' },
    S: { name: 'Stony ground', top: '#a39d90', note: 'Rocky ground. A source of stone for building.' },
  };
  const FEATURE = {
    T: { name: 'Tree', note: 'Wood for building and fires.' },
    O: { name: 'Olive tree', note: 'Olives for food and oil (used in a later update).' },
    U: { name: 'Bush', note: 'Brush and kindling.' },
    R: { name: 'Rock', note: 'Stone for building.' },
  };

  let canvas, ctx, map, onSelect;
  let game = null, season = 'rainy';
  let buildingAt = new Map(), jobAt = new Map(), herdAt = new Map(), peopleAt = new Map();
  let lived = new Set(); // shelters with a family living in them
  let placing = null; // function (x, y) -> true if the chosen building can go there
  let zoom = 1, offX = 0, offY = 0, dpr = 1, cw = 0, ch = 0;
  let selected = null;
  let centered = false;
  let needsDraw = false;
  const pointers = new Map();
  let drag = null;   // { x, y, offX, offY, moved }
  let pinch = null;  // { dist, zoom, cx, cy }

  // ---------- geometry ----------

  const iso = (x, y) => ({ sx: (x - y) * (TW / 2), sy: (x + y) * (TH / 2) });
  const toScreen = (sx, sy) => ({ px: sx * zoom + offX, py: sy * zoom + offY });
  const idx = (x, y) => y * map.w + x;
  const heightAt = (x, y) => (map.flooded ? 0 : Number(map.height[idx(x, y)]) || 0); // flat water in the Flood

  function pick(px, py) {
    const sx = (px - offX) / zoom;
    const syBase = (py - offY) / zoom;
    // Check the raised tiles first so hills are clickable on their tops.
    for (let lift = 2; lift >= 0; lift--) {
      const sy = syBase + lift * LIFT;
      const fx = (sx / (TW / 2) + sy / (TH / 2)) / 2;
      const fy = (sy / (TH / 2) - sx / (TW / 2)) / 2;
      const x = Math.floor(fx), y = Math.floor(fy);
      if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
      if (heightAt(x, y) === lift) return { x, y };
    }
    return null;
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const f = (c) => Math.max(0, Math.min(255, Math.round(c * amt)));
    const r = f(n >> 16), g = f((n >> 8) & 255), b = f(n & 255);
    return `rgb(${r},${g},${b})`;
  }

  function mix(hexA, hexB, a) {
    const p = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const A = p(hexA), B = p(hexB);
    return '#' + A.map((v, k) => Math.round(v * (1 - a) + B[k] * a).toString(16).padStart(2, '0')).join('');
  }
  const DRY = { G: 0.45, F: 0.3, H: 0.35, B: 0.25 };

  // Small, repeatable variation so the ground isn't flat color.
  const jitter = (x, y) => {
    const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
    return 0.94 + (s - Math.floor(s)) * 0.12;
  };

  // ---------- drawing ----------

  function diamond(px, py, w, h) {
    ctx.beginPath();
    ctx.moveTo(px, py - h / 2);
    ctx.lineTo(px + w / 2, py);
    ctx.lineTo(px, py + h / 2);
    ctx.lineTo(px - w / 2, py);
    ctx.closePath();
  }

  function drawTile(x, y) {
    const t = map.flooded ? 'W' : map.terrain[idx(x, y)]; // in the Flood the waters cover the valley
    const info = TERRAIN[t] || TERRAIN.G;
    const lvl = heightAt(x, y);
    const { sx, sy } = iso(x, y);
    const { px, py } = toScreen(sx, sy + TH / 2);
    const w = TW * zoom, h = TH * zoom, lift = lvl * LIFT * zoom;
    const top = py - lift;

    if (lift > 0) {
      // left and right sides of a raised tile
      ctx.fillStyle = shade(info.top, 0.62);
      ctx.beginPath();
      ctx.moveTo(px - w / 2, top); ctx.lineTo(px, top + h / 2);
      ctx.lineTo(px, py + h / 2); ctx.lineTo(px - w / 2, py); ctx.closePath(); ctx.fill();
      ctx.fillStyle = shade(info.top, 0.78);
      ctx.beginPath();
      ctx.moveTo(px + w / 2, top); ctx.lineTo(px, top + h / 2);
      ctx.lineTo(px, py + h / 2); ctx.lineTo(px + w / 2, py); ctx.closePath(); ctx.fill();
    }

    const base = season === 'dry' && DRY[t] ? mix(info.top, '#c8ae6e', DRY[t]) : info.top;
    diamond(px, top, w + 0.6, h + 0.6);
    ctx.fillStyle = shade(base, jitter(x, y));
    ctx.fill();

    if (t === 'W') {
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = Math.max(1, zoom);
      ctx.beginPath();
      ctx.moveTo(px - w * 0.18, top - h * 0.05);
      ctx.quadraticCurveTo(px, top - h * 0.18, px + w * 0.18, top - h * 0.05);
      ctx.stroke();
    }
    if (zoom > 0.8 && t !== 'W') {
      ctx.strokeStyle = 'rgba(0,0,0,0.06)';
      ctx.lineWidth = 1;
      diamond(px, top, w, h);
      ctx.stroke();
    }
    return { px, top, w, h };
  }

  function drawFeature(code, px, top, w, h) {
    const z = zoom;
    if (code === 'T') {
      ctx.fillStyle = '#6b4a2b';
      ctx.fillRect(px - 2 * z, top - 10 * z, 4 * z, 12 * z);
      ctx.fillStyle = '#2f6b33';
      ctx.beginPath(); ctx.ellipse(px, top - 18 * z, 11 * z, 13 * z, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3d8240';
      ctx.beginPath(); ctx.ellipse(px - 3 * z, top - 21 * z, 6 * z, 7 * z, 0, 0, Math.PI * 2); ctx.fill();
    } else if (code === 'O') {
      ctx.fillStyle = '#5e4a35';
      ctx.fillRect(px - 1.5 * z, top - 7 * z, 3 * z, 9 * z);
      ctx.fillStyle = '#7f9466';
      ctx.beginPath(); ctx.ellipse(px, top - 12 * z, 9 * z, 7 * z, 0, 0, Math.PI * 2); ctx.fill();
    } else if (code === 'U') {
      ctx.fillStyle = '#5d8a3a';
      ctx.beginPath(); ctx.ellipse(px, top - 3 * z, 7 * z, 4.5 * z, 0, 0, Math.PI * 2); ctx.fill();
    } else if (code === 'R') {
      ctx.fillStyle = '#8b867c';
      ctx.beginPath();
      ctx.moveTo(px - 8 * z, top + 1 * z); ctx.lineTo(px - 5 * z, top - 6 * z);
      ctx.lineTo(px + 2 * z, top - 8 * z); ctx.lineTo(px + 8 * z, top - 2 * z);
      ctx.lineTo(px + 6 * z, top + 2 * z); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#a7a297';
      ctx.beginPath();
      ctx.moveTo(px - 5 * z, top - 6 * z); ctx.lineTo(px + 2 * z, top - 8 * z);
      ctx.lineTo(px + 1 * z, top - 3 * z); ctx.closePath(); ctx.fill();
    }
  }

  // An isometric box: footprint k (0-1 of a tile), height hgt in pixels at zoom 1.
  function box(px, top, k, hgt, wall, roof) {
    const z = zoom, hw = (TW / 2) * k * z, hh = (TH / 2) * k * z, H = hgt * z;
    ctx.fillStyle = shade(wall, 0.75);
    ctx.beginPath();
    ctx.moveTo(px - hw, top); ctx.lineTo(px, top + hh); ctx.lineTo(px, top + hh - H); ctx.lineTo(px - hw, top - H);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(wall, 0.9);
    ctx.beginPath();
    ctx.moveTo(px + hw, top); ctx.lineTo(px, top + hh); ctx.lineTo(px, top + hh - H); ctx.lineTo(px + hw, top - H);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(px, top - hh - H); ctx.lineTo(px + hw, top - H); ctx.lineTo(px, top + hh - H); ctx.lineTo(px - hw, top - H);
    ctx.closePath(); ctx.fill();
  }

  // Rows across a field, from the left edge to the bottom edge of the diamond.
  function furrows(px, top, w, h, color, n, dash) {
    const L = [px - w * 0.45, top], T = [px, top - h * 0.45], B = [px, top + h * 0.45], R = [px + w * 0.45, top];
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, zoom * (dash ? 2 : 1.2));
    if (dash) ctx.setLineDash([2 * zoom, 3 * zoom]);
    for (let k = 1; k <= n; k++) {
      const a = k / (n + 1);
      ctx.beginPath();
      ctx.moveTo(L[0] + (T[0] - L[0]) * a, L[1] + (T[1] - L[1]) * a);
      ctx.lineTo(B[0] + (R[0] - B[0]) * a, B[1] + (R[1] - B[1]) * a);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  function drawField(b, px, top, w, h) {
    const stage = b.crop ? b.crop.stage : 'unplowed';
    const soil = { unplowed: '#a08c5c', plowed: '#6e4f2e', sown: '#6e4f2e', ripe: b.crop && b.crop.type === 'wheat' ? '#d2a32e' : '#e0c56a' }[stage];
    diamond(px, top, w * 0.9, h * 0.9);
    ctx.fillStyle = b.done ? soil : '#a08c5c';
    ctx.fill();
    if (!b.done) return;
    if (stage === 'plowed') furrows(px, top, w, h, 'rgba(255,240,200,0.3)', 5);
    if (stage === 'sown') { furrows(px, top, w, h, 'rgba(255,240,200,0.2)', 5); furrows(px, top, w, h, '#6fae3c', 5, true); }
    if (stage === 'ripe') furrows(px, top, w, h, 'rgba(120,80,10,0.35)', 6, true);
  }

  function drawAnimal(kind, px, py) {
    const z = zoom;
    if (kind === 'cow') { // bigger, brown and white, with horns
      ctx.fillStyle = '#7a4b2a'; ctx.beginPath(); ctx.ellipse(px, py, 6.5 * z, 4 * z, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#efe6d6'; ctx.beginPath(); ctx.ellipse(px - 1.5 * z, py - 0.5 * z, 2.2 * z, 1.6 * z, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#5a361d'; ctx.beginPath(); ctx.ellipse(px + 6 * z, py - 2 * z, 2.3 * z, 2 * z, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = Math.max(1, 0.8 * z);
      ctx.beginPath(); ctx.moveTo(px + 5.5 * z, py - 3.6 * z); ctx.lineTo(px + 4.5 * z, py - 5.5 * z); ctx.moveTo(px + 7 * z, py - 3.6 * z); ctx.lineTo(px + 8 * z, py - 5.5 * z); ctx.stroke();
      return;
    }
    ctx.fillStyle = kind === 'sheep' ? '#f4f1e8' : '#8a6440';
    ctx.beginPath(); ctx.ellipse(px, py, 4.5 * z, 3 * z, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = kind === 'sheep' ? '#3b3b3b' : '#4a3523';
    ctx.beginPath(); ctx.ellipse(px + 4 * z, py - 1.5 * z, 1.8 * z, 1.6 * z, 0, 0, Math.PI * 2); ctx.fill();
  }

  function drawHerd(list, px, top) {
    const spots = [[-8, -2], [6, -4], [-2, 3], [9, 2], [-10, 4], [2, -7]];
    list.forEach((kind, k) => drawAnimal(kind, px + spots[k][0] * zoom, top + spots[k][1] * zoom - 4 * zoom));
  }

  // A person (or a household) standing on a tile, with their name when zoomed in.
  function drawPeople(list, px, top) {
    const z = Math.max(zoom, 0.7);
    list.forEach((p, k) => {
      const x = px + (k - (list.length - 1) / 2) * 11 * z + 8 * z, y = top - 2 * z;
      const s = p.young ? 0.8 : 1;
      if (p.kind === 'team') { // a household: three small figures
        for (let i = -1; i <= 1; i++) figure(x + i * 4 * z, y + Math.abs(i) * z, 0.75 * s, i ? '#9a7b55' : '#7a5a3a');
      } else figure(x, y, s, p.sex === 'f' ? '#a06a8a' : '#5f7a9a');
      if (zoom >= 0.9) {
        ctx.font = `${Math.round(9 * z)}px system-ui, sans-serif`; ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,.55)';
        const label = p.kind === 'team' ? p.name.replace(/^House of /, '') : p.name;
        const tw = ctx.measureText(label).width;
        ctx.fillRect(x - tw / 2 - 2, y - 27 * z, tw + 4, 11 * z);
        ctx.fillStyle = p.working ? '#d9f99d' : '#fde68a';
        ctx.fillText(label, x, y - 18.5 * z);
        ctx.textAlign = 'start';
      }
    });
  }
  function figure(x, y, s, robe) {
    const z = Math.max(zoom, 0.7) * s;
    ctx.fillStyle = 'rgba(0,0,0,.25)';
    ctx.beginPath(); ctx.ellipse(x, y + 1 * z, 4 * z, 1.6 * z, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = robe;
    ctx.beginPath(); ctx.moveTo(x - 3.2 * z, y); ctx.lineTo(x - 2 * z, y - 9 * z); ctx.lineTo(x + 2 * z, y - 9 * z); ctx.lineTo(x + 3.2 * z, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c79a72';
    ctx.beginPath(); ctx.arc(x, y - 11 * z, 2.3 * z, 0, Math.PI * 2); ctx.fill();
  }

  function drawBuilding(type, px, top, w, h, b) {
    const z = zoom;
    if (type === 'field') { drawField(b, px, top, w, h); return; }
    if (type === 'shelter') {
      box(px, top, 0.62, 12, '#b89a6a', '#8f7a52');
      ctx.fillStyle = '#4a3523';
      ctx.fillRect(px + 4 * z, top + 1 * z - 9 * z, 4 * z, 7 * z);
      if (b && lived.has(b.id)) {
        // cooking-fire smoke from a home where a family lives
        ctx.fillStyle = 'rgba(235,235,235,0.75)';
        for (const [dx, dy, r] of [[-3, -24, 3], [-1, -30, 4], [2, -37, 5]]) {
          ctx.beginPath(); ctx.arc(px + dx * z, top + dy * z, r * z, 0, Math.PI * 2); ctx.fill();
        }
      }
    } else if (type === 'pen') {
      ctx.strokeStyle = '#6b4a2b';
      ctx.lineWidth = Math.max(1.5, 2 * z);
      const hw = w * 0.4, hh = h * 0.4;
      for (const lift of [3, 7]) {
        ctx.beginPath();
        ctx.moveTo(px, top - hh - lift * z); ctx.lineTo(px + hw, top - lift * z);
        ctx.lineTo(px, top + hh - lift * z); ctx.lineTo(px - hw, top - lift * z); ctx.closePath();
        ctx.stroke();
      }
      ctx.fillStyle = '#5a3d24';
      for (const [dx, dy] of [[0, -hh], [hw, 0], [0, hh], [-hw, 0]]) ctx.fillRect(px + dx - 1.5 * z, top + dy - 9 * z, 3 * z, 9 * z);
      if (b && b.done && (b.repair ?? 1) < 0.5) { // worn walls: a gap
        ctx.strokeStyle = '#8fb35a'; ctx.lineWidth = Math.max(2, 3 * z);
        ctx.beginPath(); ctx.moveTo(px + hw * 0.3, top - hh * 0.7 - 5 * z); ctx.lineTo(px + hw * 0.6, top - hh * 0.4 - 5 * z); ctx.stroke();
      }
    } else if (type === 'well') {
      ctx.fillStyle = '#8b867c';
      ctx.beginPath(); ctx.ellipse(px, top - 3 * z, 11 * z, 6 * z, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#a7a297';
      ctx.fillRect(px - 11 * z, top - 9 * z, 22 * z, 6 * z);
      ctx.beginPath(); ctx.ellipse(px, top - 9 * z, 11 * z, 6 * z, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2f6f9f';
      ctx.beginPath(); ctx.ellipse(px, top - 9 * z, 7 * z, 3.6 * z, 0, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'storehouse') {
      box(px, top, 0.8, 16, '#a88a5c', '#6f5a3a');
      ctx.fillStyle = '#4a3523';
      ctx.fillRect(px + 6 * z, top - 8 * z, 6 * z, 9 * z);
    } else if (type === 'tent') {
      // a dark goat-hair tent on poles
      ctx.fillStyle = '#3d3229';
      ctx.beginPath(); ctx.moveTo(px - 15 * z, top + 1 * z); ctx.lineTo(px - 9 * z, top - 13 * z); ctx.lineTo(px + 9 * z, top - 15 * z); ctx.lineTo(px + 15 * z, top - 1 * z); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#5b4a3c'; ctx.fillRect(px - 3 * z, top - 9 * z, 6 * z, 9 * z);
      if (b && lived.has(b.id)) { ctx.fillStyle = 'rgba(235,235,235,0.7)'; for (const [dx, dy, r] of [[10, -20, 3], [12, -26, 4]]) { ctx.beginPath(); ctx.arc(px + dx * z, top + dy * z, r * z, 0, Math.PI * 2); ctx.fill(); } }
    } else if (type === 'forge') {
      box(px, top, 0.45, 10, '#8a5a3a', '#6b4430');
      ctx.fillStyle = '#ff9a3c'; ctx.beginPath(); ctx.arc(px, top - 6 * z, 3 * z, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(80,80,80,.6)'; ctx.beginPath(); ctx.arc(px + 2 * z, top - 18 * z, 3.5 * z, 0, Math.PI * 2); ctx.fill();
    } else if (type === 'orchard') {
      // a few fig trees and a row of vines on stakes; fruit shows when ripe
      for (const [dx, dy, r] of [[-9, -3, 6], [8, -5, 6], [0, 4, 5]]) {
        ctx.fillStyle = '#6b4a2b'; ctx.fillRect(px + dx * z - 1 * z, top + dy * z - 8 * z, 2 * z, 8 * z);
        ctx.fillStyle = '#3f7d3a'; ctx.beginPath(); ctx.arc(px + dx * z, top + dy * z - 10 * z, r * z, 0, Math.PI * 2); ctx.fill();
        if (b && b.ripe) { ctx.fillStyle = '#7b3f8f'; for (const [fx, fy] of [[-2, -1], [2, 1], [0, -3]]) { ctx.beginPath(); ctx.arc(px + (dx + fx) * z, top + (dy + fy) * z - 10 * z, 1.4 * z, 0, Math.PI * 2); ctx.fill(); } }
      }
      if (b && b.repair !== undefined) { /* not used for orchards */ }
    } else if (type === 'ark') {
      // the ark: a long box-shaped hull with three stories, a roof and a door (Genesis 6:15–16)
      const L = w * 1.3, H = 26 * z, base = top + 2 * z;
      if (b && !b.done) {
        // still on the stocks: the keel and the ribs
        ctx.fillStyle = '#6b4a2b'; ctx.fillRect(px - L / 2, base - 3 * z, L, 3 * z);
        ctx.strokeStyle = '#8a6a3a'; ctx.lineWidth = Math.max(1, 1.6 * z);
        for (let i = 0; i <= 10; i++) { const x = px - L / 2 + (L * i) / 10; ctx.beginPath(); ctx.moveTo(x, base - 3 * z); ctx.lineTo(x, base - H); ctx.stroke(); }
        ctx.beginPath(); ctx.moveTo(px - L / 2, base - H); ctx.lineTo(px + L / 2, base - H); ctx.stroke();
        return;
      }
      ctx.fillStyle = '#4a3220'; // pitch-dark hull
      ctx.beginPath(); ctx.moveTo(px - L / 2, base - H); ctx.lineTo(px + L / 2, base - H); ctx.lineTo(px + L / 2 - 6 * z, base); ctx.lineTo(px - L / 2 + 6 * z, base); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = Math.max(1, 1.2 * z);
      for (const f of [0.33, 0.66]) { ctx.beginPath(); ctx.moveTo(px - L / 2 + 2 * z, base - H * f); ctx.lineTo(px + L / 2 - 2 * z, base - H * f); ctx.stroke(); }
      ctx.fillStyle = '#5c4029'; ctx.fillRect(px - L * 0.42, base - H - 7 * z, L * 0.84, 7 * z);           // roof
      ctx.fillStyle = '#e8d9a8'; ctx.fillRect(px - L * 0.42, base - H - 4 * z, L * 0.84, 1.5 * z);        // window a cubit below the roof
      ctx.fillStyle = '#2b1d12'; ctx.fillRect(px + L * 0.12, base - H * 0.66, 7 * z, H * 0.33);          // the door in the side
    } else if (type === 'pillar') {
      // a standing memorial stone (Genesis 35:20)
      ctx.fillStyle = '#8d877b'; ctx.fillRect(px - 3 * z, top - 16 * z, 6 * z, 16 * z);
      ctx.fillStyle = '#a8a294'; ctx.fillRect(px - 3 * z, top - 16 * z, 3 * z, 16 * z);
      ctx.fillStyle = '#6f6a60'; ctx.beginPath(); ctx.moveTo(px - 3 * z, top - 16 * z); ctx.lineTo(px, top - 19 * z); ctx.lineTo(px + 3 * z, top - 16 * z); ctx.fill();
    } else if (type === 'altar') {
      box(px, top, 0.32, 8, '#9a958a', '#b5b0a5');
      ctx.fillStyle = '#e8902f';
      ctx.beginPath();
      ctx.moveTo(px - 3 * z, top - 11 * z); ctx.quadraticCurveTo(px, top - 22 * z, px + 3 * z, top - 11 * z);
      ctx.closePath(); ctx.fill();
    }
  }

  function bar(px, top, p) {
    const z = Math.max(zoom, 0.6);
    const bw = 30 * z, bh = 5 * z, y = top - 30 * z;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(px - bw / 2 - 1, y - 1, bw + 2, bh + 2);
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(px - bw / 2, y, bw * p, bh);
  }

  function drawCamp(px, top) {
    // The family's starting camp: a simple tent and a flag.
    const z = zoom;
    ctx.fillStyle = '#d9c9a3';
    ctx.beginPath();
    ctx.moveTo(px - 14 * z, top + 2 * z); ctx.lineTo(px, top - 18 * z); ctx.lineTo(px + 14 * z, top + 2 * z);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#b8a47a';
    ctx.beginPath();
    ctx.moveTo(px, top - 18 * z); ctx.lineTo(px + 14 * z, top + 2 * z); ctx.lineTo(px + 4 * z, top + 4 * z);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5a3d24';
    ctx.beginPath();
    ctx.moveTo(px - 3 * z, top + 3 * z); ctx.lineTo(px, top - 6 * z); ctx.lineTo(px + 3 * z, top + 3 * z);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#4b3a28'; ctx.lineWidth = Math.max(1, 1.5 * z);
    ctx.beginPath(); ctx.moveTo(px + 16 * z, top + 2 * z); ctx.lineTo(px + 16 * z, top - 26 * z); ctx.stroke();
    ctx.fillStyle = '#7a1f2b';
    ctx.beginPath();
    ctx.moveTo(px + 16 * z, top - 26 * z); ctx.lineTo(px + 27 * z, top - 22 * z); ctx.lineTo(px + 16 * z, top - 18 * z);
    ctx.closePath(); ctx.fill();
  }

  function draw() {
    needsDraw = false;
    if (!ctx || !map) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--surface-2') || '#f3ead6';
    ctx.fillRect(0, 0, cw, ch);

    const margin = TW * zoom * 2;
    // Draw back to front so nearer things cover farther ones.
    for (let d = 0; d < map.w + map.h - 1; d++) {
      for (let x = Math.max(0, d - map.h + 1); x <= Math.min(d, map.w - 1); x++) {
        const y = d - x;
        const { sx, sy } = iso(x, y);
        const { px, py } = toScreen(sx, sy);
        if (px < -margin || px > cw + margin || py < -margin || py > ch + margin) continue;
        const tile = drawTile(x, y);
        const i = idx(x, y);
        const f = map.features[i];
        const b = buildingAt.get(i);
        const job = jobAt.get(i);
        if (placing) {
          // Darken spots where the building can't go, so the good spots stand out.
          const ok = placing(x, y);
          ctx.fillStyle = ok ? 'rgba(255,250,210,0.22)' : 'rgba(20,20,20,0.38)';
          diamond(tile.px, tile.top, tile.w + 0.6, tile.h + 0.6);
          ctx.fill();
        }
        if (map.flooded) {
          // only the ark is above the waters (Genesis 7:18)
          if (b && b.type === 'ark') drawBuilding(b.type, tile.px, tile.top, tile.w, tile.h, b);
        } else if (map.start && x === map.start.x && y === map.start.y) drawCamp(tile.px, tile.top);
        else if (b) {
          if (!b.done && b.type !== 'field' && b.type !== 'ark') ctx.globalAlpha = 0.45;
          drawBuilding(b.type, tile.px, tile.top, tile.w, tile.h, b);
          ctx.globalAlpha = 1;
        } else if (f && f !== '.') drawFeature(f, tile.px, tile.top, tile.w, tile.h);
        if (!map.flooded && herdAt.has(i)) drawHerd(herdAt.get(i), tile.px, tile.top);
        if (!map.flooded && peopleAt.has(i)) drawPeople(peopleAt.get(i), tile.px, tile.top);
        if (job) bar(tile.px, tile.top, job.progress);
        if (selected && selected.x === x && selected.y === y) {
          ctx.strokeStyle = '#f2c14e';
          ctx.lineWidth = Math.max(2, 2.5 * zoom);
          diamond(tile.px, tile.top, tile.w, tile.h);
          ctx.stroke();
        }
      }
    }
  }

  function redraw() {
    if (needsDraw) return;
    needsDraw = true;
    requestAnimationFrame(draw);
  }

  // ---------- view controls ----------

  function clampPan() {
    // Keep at least part of the valley on screen.
    const left = iso(0, map.h).sx * zoom, right = iso(map.w, 0).sx * zoom;
    const topY = 0, bottom = iso(map.w, map.h).sy * zoom;
    const pad = 80;
    offX = Math.min(cw - pad - left, Math.max(pad - right, offX));
    offY = Math.min(ch - pad - topY, Math.max(pad - bottom, offY));
  }

  function setZoom(z, cx = cw / 2, cy = ch / 2) {
    const nz = Math.max(0.35, Math.min(2.5, z));
    // keep the point under the cursor/fingers in place
    offX = cx - ((cx - offX) / zoom) * nz;
    offY = cy - ((cy - offY) / zoom) * nz;
    zoom = nz;
    clampPan();
    redraw();
  }

  function centerOn(x, y) {
    const { sx, sy } = iso(x, y);
    offX = cw / 2 - sx * zoom;
    offY = ch / 2 - (sy + TH / 2) * zoom;
    clampPan();
    redraw();
  }

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = window.devicePixelRatio || 1;
    cw = r.width; ch = r.height;
    if (cw === 0 || ch === 0) return; // map is hidden right now
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    if (!centered && map) {
      zoom = cw < 600 ? 0.75 : 1;
      centerOn(map.start.x, map.start.y);
      centered = true;
    }
    redraw();
  }

  // ---------- input ----------

  function local(e) {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function onDown(e) {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, local(e));
    if (pointers.size === 1) {
      const p = local(e);
      drag = { x: p.x, y: p.y, offX, offY, moved: false };
    } else if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { dist: Math.hypot(a.x - b.x, a.y - b.y), zoom };
      drag = null;
    }
  }

  function onMove(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, local(e));
    if (pinch && pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      setZoom(pinch.zoom * (dist / pinch.dist), (a.x + b.x) / 2, (a.y + b.y) / 2);
    } else if (drag) {
      const p = local(e);
      const dx = p.x - drag.x, dy = p.y - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true;
      if (drag.moved) {
        offX = drag.offX + dx;
        offY = drag.offY + dy;
        clampPan();
        redraw();
      }
    }
  }

  function onUp(e) {
    const p = local(e);
    if (drag && !drag.moved && pointers.size === 1) {
      selected = pick(p.x, p.y);
      redraw();
      if (onSelect) onSelect(selected ? describe(selected.x, selected.y) : null);
    }
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0) drag = null;
  }

  function onWheel(e) {
    e.preventDefault();
    const p = local(e);
    setZoom(zoom * (e.deltaY < 0 ? 1.12 : 1 / 1.12), p.x, p.y);
  }

  // ---------- public ----------

  function describe(x, y) {
    const i = idx(x, y);
    const t = TERRAIN[map.terrain[i]] || TERRAIN.G;
    const f = FEATURE[map.features[i]];
    const isCamp = map.start && map.start.x === x && map.start.y === y;
    return {
      x, y,
      terrainCode: map.terrain[i],
      featureCode: map.features[i],
      isCamp,
      building: buildingAt.get(i) || null,
      job: jobAt.get(i) || null,
      terrain: t.name,
      terrainNote: t.note,
      height: heightAt(x, y),
      feature: isCamp ? "Your family's camp" : f ? f.name : null,
      featureNote: isCamp ? 'Where your first family starts. Homes and fields go around here.' : f ? f.note : null,
    };
  }

  function mount(el, mapData, selectCallback) {
    canvas = el;
    ctx = canvas.getContext('2d');
    map = mapData;
    onSelect = selectCallback;
    cw = 0;
    selected = null;
    centered = false;
    if (!mount.wired) {
      canvas.addEventListener('pointerdown', onDown);
      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointerup', onUp);
      canvas.addEventListener('pointercancel', onUp);
      canvas.addEventListener('wheel', onWheel, { passive: false });
      new ResizeObserver(resize).observe(canvas);
      mount.wired = true;
    }
    resize();
  }

  function setGame(g, features) {
    game = g;
    if (features && map) map.features = features;
    season = g && g.calendar ? g.calendar.season : 'rainy';
    buildingAt = new Map();
    jobAt = new Map();
    if (g && map) {
      for (const b of g.buildings) buildingAt.set(idx(b.x, b.y), b);
      for (const j of g.jobs) jobAt.set(idx(j.x, j.y), j);
      lived = new Set((g.households || []).map((h) => h.home).filter((h) => h !== 'camp'));
      // Draw each herd where it is: at its pen, or grazing just in front of the camp.
      herdAt = new Map();
      for (const h of g.herds || []) {
        const kinds = [];
        for (let k = 0; k < Math.min(4, h.sheep); k++) kinds.push('sheep');
        for (let k = 0; k < Math.min(4, h.goats); k++) kinds.push('goat');
        for (let k = 0; k < Math.min(2, h.cattle || 0); k++) kinds.unshift('cow');
        if (!kinds.length) continue;
        if (h.id === 'camp') {
          if (!map.start) continue;
          const gx = Math.min(map.w - 1, map.start.x + 1), gy = Math.min(map.h - 1, map.start.y + 1);
          if (!buildingAt.has(idx(gx, gy))) herdAt.set(idx(gx, gy), kinds.slice(0, 5));
        } else {
          const b = g.buildings.find((k) => `b${k.id}` === h.id);
          if (b) herdAt.set(idx(b.x, b.y), kinds.slice(0, 6));
        }
      }
    }
    redraw();
  }

  function setPeople(list) {
    peopleAt = new Map();
    if (map) for (const p of list || []) {
      const i = idx(p.x, p.y);
      if (!peopleAt.has(i)) peopleAt.set(i, []);
      peopleAt.get(i).push(p);
    }
    redraw();
  }

  function setPlacing(fn) {
    placing = fn;
    redraw();
  }

  function clearSelection() {
    selected = null;
    redraw();
  }

  return {
    mount,
    setGame,
    setPlacing,
    setPeople,
    clearSelection,
    describe: (x, y) => describe(x, y),
    get map() { return map; },
    zoomIn: () => setZoom(zoom * 1.25),
    zoomOut: () => setZoom(zoom / 1.25),
    home: () => map && centerOn(map.start.x, map.start.y),
    redraw,
  };
};

const MapView = createMapView();
