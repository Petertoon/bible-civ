// sound.js - sound effects, Creation music, and reading verses aloud.
// Every sound is made in code with the browser's Web Audio (no sound files).
// Reading aloud uses the device's own built-in voice (speech synthesis).
// Browsers only allow sound after the player taps or clicks something once,
// so nothing plays until then.

const Sound = (() => {
  let ac = null, master = null, noiseBuf = null;
  const prefs = { sound: true, volume: 70, readAloud: false };
  const listeners = new Set();

  // ---------- setup ----------

  function ctx() {
    if (ac) return ac;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = prefs.sound ? prefs.volume / 100 : 0;
    master.connect(ac.destination);
    // one second of white noise, reused for wind, water, chopping and rustling
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ac;
  }

  // The first tap anywhere unlocks sound.
  function unlock() {
    const c = ctx();
    if (c && c.state === 'suspended') c.resume();
  }
  ['pointerdown', 'keydown', 'touchend'].forEach((ev) => document.addEventListener(ev, unlock, { passive: true }));

  function ready() {
    if (!prefs.sound) return null;
    const c = ctx();
    if (!c || c.state !== 'running') return null;
    return c;
  }

  function set(p) {
    if (typeof p.sound === 'boolean') prefs.sound = p.sound;
    if (Number.isFinite(p.volume)) prefs.volume = Math.max(0, Math.min(100, p.volume));
    if (typeof p.readAloud === 'boolean') prefs.readAloud = p.readAloud;
    if (master) master.gain.setTargetAtTime(prefs.sound ? prefs.volume / 100 : 0, ac.currentTime, 0.05);
    if (!prefs.sound) stopAmbient();
    if (!prefs.readAloud) stopSpeaking();
    listeners.forEach((fn) => fn(prefs));
  }

  // ---------- building blocks ----------

  // A note: oscillator with a quick attack and a decay.
  function tone(freq, { type = 'sine', at = 0, dur = 0.4, vol = 0.25, attack = 0.01, to = null, dest = null } = {}) {
    const c = ready(); if (!c) return;
    const t = c.currentTime + at;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest || master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  // A burst of filtered noise (knocks, chops, swishes, splashes).
  function noise({ at = 0, dur = 0.15, vol = 0.3, filter = 'bandpass', freq = 1000, q = 1, to = null, attack = 0.005 } = {}) {
    const c = ready(); if (!c) return;
    const t = c.currentTime + at;
    const src = c.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = filter; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    if (to) f.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.05);
  }

  // A "baa": a buzzy tone through a voice-like filter, with a wobble.
  function bleat(base, at = 0) {
    const c = ready(); if (!c) return;
    const t = c.currentTime + at, dur = 0.55;
    const o = c.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(base, t); o.frequency.linearRampToValueAtTime(base * 0.92, t + dur);
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 22; lg.gain.value = base * 0.06;
    lfo.connect(lg).connect(o.frequency);
    const f1 = c.createBiquadFilter(); f1.type = 'bandpass'; f1.frequency.value = 900; f1.Q.value = 4;
    const f2 = c.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 2400; f2.Q.value = 6;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.06);
    g.gain.setValueAtTime(0.5, t + dur * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f1).connect(g); o.connect(f2).connect(g); g.connect(master);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  }

  const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI note number to pitch

  // ---------- the game's sounds ----------

  const FX = {
    chop() { for (let i = 0; i < 3; i++) { noise({ at: i * 0.32, dur: 0.12, vol: 0.5, freq: 700, q: 2 }); tone(140, { at: i * 0.32, dur: 0.09, vol: 0.3, type: 'triangle', to: 90 }); } },
    stone() { for (let i = 0; i < 3; i++) { noise({ at: i * 0.28, dur: 0.07, vol: 0.45, freq: 2600, q: 3 }); tone(900, { at: i * 0.28, dur: 0.06, vol: 0.12, type: 'square', to: 600 }); } },
    hammer() { for (let i = 0; i < 3; i++) { tone(220, { at: i * 0.22, dur: 0.1, vol: 0.4, type: 'triangle', to: 120 }); noise({ at: i * 0.22, dur: 0.05, vol: 0.3, freq: 1800, q: 2 }); } },
    built() { [72, 76, 79, 84].forEach((n, i) => tone(NOTE(n), { at: i * 0.1, dur: 0.9, vol: 0.18, type: 'triangle' })); },
    swish() { noise({ dur: 0.45, vol: 0.25, filter: 'bandpass', freq: 600, to: 2500, q: 0.8, attack: 0.08 }); },
    sow() { for (let i = 0; i < 6; i++) noise({ at: i * 0.07, dur: 0.05, vol: 0.15, freq: 3500 + i * 200, q: 4 }); },
    harvest() { noise({ dur: 0.6, vol: 0.25, freq: 1800, q: 0.7, attack: 0.1 }); [67, 71, 74].forEach((n, i) => tone(NOTE(n), { at: 0.35 + i * 0.12, dur: 0.7, vol: 0.15, type: 'triangle' })); },
    snip() { noise({ dur: 0.05, vol: 0.35, freq: 5000, q: 5 }); noise({ at: 0.15, dur: 0.05, vol: 0.35, freq: 5200, q: 5 }); },
    sheep() { bleat(330); },
    goat() { bleat(470); },
    birth() { [79, 83, 86, 91].forEach((n, i) => tone(NOTE(n), { at: i * 0.12, dur: 1.2, vol: 0.12 })); },
    offer() { [55, 62, 67, 71].forEach((n) => tone(NOTE(n), { dur: 2.2, vol: 0.09, attack: 0.4, type: 'triangle' })); },
    story() { [60, 64, 67, 72, 76].forEach((n, i) => tone(NOTE(n), { at: i * 0.13, dur: 1.6, vol: 0.13, type: 'triangle' })); },
    correct() { [72, 76, 79].forEach((n, i) => tone(NOTE(n), { at: i * 0.11, dur: 0.6, vol: 0.18, type: 'triangle' })); },
    wrong() { tone(NOTE(55), { dur: 0.35, vol: 0.15, type: 'triangle' }); tone(NOTE(52), { at: 0.2, dur: 0.5, vol: 0.15, type: 'triangle' }); },
    tap() { tone(NOTE(84), { dur: 0.08, vol: 0.06 }); },
    error() { tone(150, { dur: 0.25, vol: 0.2, type: 'triangle', to: 100 }); },
    wolf() { // a distant howl
      const c = ready(); if (!c) return;
      const t = c.currentTime, o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(380, t); o.frequency.linearRampToValueAtTime(620, t + 0.5); o.frequency.linearRampToValueAtTime(560, t + 1.4); o.frequency.linearRampToValueAtTime(420, t + 1.9);
      lfo.frequency.value = 5; lg.gain.value = 8; lfo.connect(lg).connect(o.frequency);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.3); g.gain.setValueAtTime(0.12, t + 1.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 2);
      o.connect(g).connect(master); o.start(t); lfo.start(t); o.stop(t + 2.1); lfo.stop(t + 2.1);
    },
    friend() { [76, 81].forEach((n, i) => tone(NOTE(n), { at: i * 0.15, dur: 0.8, vol: 0.14 })); },
  };

  function play(name) { if (FX[name]) FX[name](); }

  // ---------- Creation music and nature sounds ----------

  // A soft chord for each day, plus water, birds or animals where they belong.
  const SCENES = [
    { chord: [38, 45, 50], water: 0.15 },            // darkness over the deep, then light
    { chord: [43, 50, 55, 59], water: 0.35 },        // the waters divided
    { chord: [45, 52, 57, 61], water: 0.2, birds: 0 },
    { chord: [41, 48, 53, 57, 64] },                 // sun, moon and stars
    { chord: [43, 50, 55, 62], water: 0.3, birds: 1 },
    { chord: [45, 52, 57, 64], birds: 0.5, sheep: true },
    { chord: [38, 45, 50, 54, 57], water: 0.55, birds: 0.6 }, // the garden and the waterfall
    { chord: [40, 47, 52, 55], water: 0.4, birds: 0.2 },      // years later
    { chord: [38, 45, 50, 53], water: 0.25 },                 // east of Eden: wind at dusk
    // v0.22: the Flood (Genesis 7–9)
    { chord: [43, 50, 55, 59], birds: 0.3, sheep: true },     // the animals come two by two
    { chord: [38, 45, 48, 53], water: 0.7 },                  // the rain begins
    { chord: [36, 43, 48, 51], water: 1 },                    // the waters prevail
    { chord: [38, 45, 50, 53], water: 0.6 },                  // God remembered Noah: a wind
    { chord: [40, 47, 52, 55], water: 0.35 },                 // the mountains of Ararat
    { chord: [43, 50, 55, 59, 62], water: 0.2, birds: 0.6 },  // the raven and the dove
    { chord: [45, 52, 57, 61], birds: 0.5, sheep: true },     // go forth of the ark
    { chord: [41, 48, 53, 57, 60, 64], birds: 0.4 },          // the bow in the cloud
  ];
  let amb = null;

  function stopAmbient() {
    if (!amb) return;
    const a = amb; amb = null;
    const t = ac.currentTime;
    a.gain.gain.cancelScheduledValues(t);
    a.gain.gain.setTargetAtTime(0.0001, t, 0.4);
    clearInterval(a.timer);
    setTimeout(() => a.nodes.forEach((n) => { try { n.stop(); } catch (e) { /* already stopped */ } }), 2500);
  }

  function creationScene(i) {
    stopAmbient();
    const c = ready(); if (!c) return;
    const sc = SCENES[i] || SCENES[0];
    const gain = c.createGain(); gain.gain.value = 0.0001; gain.connect(master);
    gain.gain.setTargetAtTime(1, c.currentTime, 1.2);
    const nodes = [];
    // the chord: two slightly detuned soft tones per note, through a low filter
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1200; lp.connect(gain);
    sc.chord.forEach((n) => [-4, 4].forEach((cents) => {
      const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = NOTE(n + 12); o.detune.value = cents;
      const g = c.createGain(); g.gain.value = 0.035; o.connect(g).connect(lp); o.start(); nodes.push(o);
    }));
    // water: noise through a low filter, gently swelling
    if (sc.water) {
      const src = c.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
      const g = c.createGain(); g.gain.value = sc.water * 0.25;
      const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.15; lg.gain.value = sc.water * 0.08;
      lfo.connect(lg).connect(g.gain);
      src.connect(f).connect(g).connect(gain); src.start(); lfo.start(); nodes.push(src, lfo);
    }
    const a = { gain, nodes, timer: null };
    // now and then: a bird call or a sheep
    if (sc.birds || sc.sheep) {
      a.timer = setInterval(() => {
        if (amb !== a) return;
        if (sc.birds && Math.random() < sc.birds) {
          const b = 2000 + Math.random() * 1500;
          for (let k = 0; k < 2 + Math.floor(Math.random() * 3); k++) tone(b, { at: k * 0.12, dur: 0.1, vol: 0.05, to: b * 1.3 });
        }
        if (sc.sheep && Math.random() < 0.35) (Math.random() < 0.5 ? FX.sheep : FX.goat)();
      }, 1800);
    }
    amb = a;
  }

  // ---------- reading aloud ----------

  const synth = window.speechSynthesis;
  let voice = null;
  function pickVoice() {
    if (!synth) return;
    const vs = synth.getVoices().filter((v) => /^en/i.test(v.lang));
    voice = vs.find((v) => /en-US/i.test(v.lang) && /natural|google|samantha|aria|jenny|guy/i.test(v.name))
      || vs.find((v) => /en-US/i.test(v.lang)) || vs[0] || null;
  }
  if (synth) { pickVoice(); synth.onvoiceschanged = pickVoice; }

  let speakingNow = false, current = null;
  function quiet() { // stop the voice without running the old "finished" callbacks
    if (current) { current.onend = null; current.onerror = null; current = null; }
    if (synth) synth.cancel();
  }
  // Reads text aloud. onEnd runs when it finishes (or right away if it can't speak).
  function speak(text, onEnd) {
    if (!synth || !text) { if (onEnd) onEnd(); return false; }
    quiet();
    // Speak "LORD" as "Lord", and drop verse numbers in brackets.
    const clean = String(text).replace(/\bLORD\b/g, 'Lord').replace(/\bGOD\b/g, 'God').replace(/\[[^\]]*\]/g, '');
    const u = new SpeechSynthesisUtterance(clean);
    if (voice) u.voice = voice;
    u.rate = 0.92; u.pitch = 1;
    u.volume = Math.max(0.2, prefs.volume / 100);
    speakingNow = true;
    const done = () => { speakingNow = false; if (onEnd) { const f = onEnd; onEnd = null; f(); } };
    u.onend = done; u.onerror = done;
    current = u;
    synth.speak(u);
    return true;
  }
  let queueId = 0;
  function stopSpeaking() { queueId++; quiet(); speakingNow = false; }

  // Reads a list of texts one after another (long chapters work better in pieces).
  // onItem(i) runs as each one starts; onEnd() when all are done or stopped.
  function speakList(texts, onItem, onEnd) {
    stopSpeaking();
    const id = queueId;
    let i = 0;
    const next = () => {
      if (id !== queueId) { if (onEnd) onEnd(); return; }
      if (i >= texts.length) { if (onEnd) onEnd(); return; }
      if (onItem) onItem(i);
      const k = i++;
      speak(texts[k], () => setTimeout(next, 150));
      speakingNow = true;
    };
    next();
  }

  return {
    play, set, prefs, creationScene, stopAmbient,
    speak, speakList, stopSpeaking,
    speaking: () => speakingNow,
    canSpeak: () => !!synth,
    onChange: (fn) => listeners.add(fn),
  };
})();
