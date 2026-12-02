// Kinetic Clash: World Circuit — config.js
// Constants, arena metadata, keybinds and localStorage records.
// One clear job: everything the other modules read as data.
(function () {
  'use strict';
  var KC = window.KC || (window.KC = {});

  // ---- Canvas & physics (fixed 60 Hz tick) ----
  KC.W = 1280;
  KC.H = 720;
  KC.FLOOR = 618;            // ground line (feet y)
  KC.GRAVITY = 0.85;         // px per tick^2
  KC.WALK_SPEED = 4.6;
  KC.DASH_SPEED = 11;
  KC.JUMP_VY = -16.5;
  KC.ROUND_TIME = 60;        // seconds per round (training: infinite)
  KC.MAX_MANA = 100;
  KC.CHARGE_RATE = 0.47;     // mana per tick while holding Charge (~28/s)
  KC.RAGE_HP = 0.25;         // rage below 25% HP
  KC.RAGE_DMG = 1.15;

  // ---- Arenas (5 stages, ladder order) ----
  KC.ARENAS = [
    { id: 'shibuya',   name: 'Shibuya Rain Crossing',  city: 'Tokyo, Japan',      img: 'assets/arenas/shibuya.jpg',   bpm: 144, particle: 'rain',  accent: '#22d3ee', fog: 'rgba(34,211,238,0.10)' },
    { id: 'colosseum', name: 'Colosseum Sunset',       city: 'Rome, Italy',       img: 'assets/arenas/colosseum.jpg', bpm: 136, particle: 'dust',  accent: '#f59e0b', fog: 'rgba(245,158,11,0.10)' },
    { id: 'manhattan', name: 'Manhattan Sky Rooftop',  city: 'New York, USA',     img: 'assets/arenas/manhattan.jpg', bpm: 148, particle: 'city',  accent: '#a78bfa', fog: 'rgba(167,139,250,0.10)' },
    { id: 'monas',     name: 'Monas Midnight Neon',    city: 'Jakarta, Indonesia', img: 'assets/arenas/monas.jpg',     bpm: 142, particle: 'storm', accent: '#34d399', fog: 'rgba(52,211,153,0.10)' },
    { id: 'orbital',   name: 'Orbital Dojo Station',   city: 'Low Earth Orbit',   img: 'assets/arenas/orbital.jpg',   bpm: 162, particle: 'stars', accent: '#f472b6', fog: 'rgba(244,114,182,0.10)' },
  ];

  // ---- Ladder (5 stages, final = boss) ----
  KC.LADDER = [
    { arena: 0, cpu: 'kenjiro', difficulty: 'easy' },
    { arena: 1, cpu: 'valeria', difficulty: 'normal' },
    { arena: 2, cpu: 'ironwok', difficulty: 'normal' },
    { arena: 3, cpu: 'sprocket', difficulty: 'hard' },
    { arena: 4, cpu: 'ginger', difficulty: 'boss' },
  ];

  // ---- Default keybinds (WASD + JKL) ----
  KC.DEFAULT_KEYS = {
    left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS',
    punch: 'KeyJ', kick: 'KeyK', launcher: 'KeyL', charge: 'KeyH',
    skill1: 'KeyU', skill2: 'KeyI', skill3: 'KeyO', skill4: 'KeyP',
    ultra: 'KeyN', pause: 'Escape',
  };
  KC.KEY_LABELS = {
    left: 'Move Left', right: 'Move Right', up: 'Jump', down: 'Crouch',
    punch: 'Punch (P)', kick: 'Kick (K)', launcher: 'Launcher (L)', charge: 'Charge Mana',
    skill1: 'Skill 1', skill2: 'Skill 2', skill3: 'Skill 3', skill4: 'Skill 4',
    ultra: 'Ultra / Rage Ultra', pause: 'Pause / Menu',
  };
  KC.ALT_PRESET = {
    left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown',
    punch: 'KeyZ', kick: 'KeyX', launcher: 'KeyC', charge: 'Space',
    skill1: 'KeyA', skill2: 'KeyS', skill3: 'KeyD', skill4: 'KeyF',
    ultra: 'KeyV', pause: 'Escape',
  };

  // ---- localStorage (guarded: file:// can throw in some browsers) ----
  KC.store = {
    get: function (key, fallback) {
      try {
        var v = window.localStorage.getItem('kinetic-clash:' + key);
        return v === null ? fallback : JSON.parse(v);
      } catch (e) { return fallback; }
    },
    set: function (key, value) {
      try { window.localStorage.setItem('kinetic-clash:' + key, JSON.stringify(value)); } catch (e) { /* offline-safe */ }
    },
  };
  KC.loadKeys = function () {
    var saved = KC.store.get('keys', null);
    if (!saved) return Object.assign({}, KC.DEFAULT_KEYS);
    var out = Object.assign({}, KC.DEFAULT_KEYS);
    for (var k in out) if (typeof saved[k] === 'string') out[k] = saved[k];
    return out;
  };
  KC.saveKeys = function (keys) { KC.store.set('keys', keys); };
  KC.loadBest = function () { return KC.store.get('best', { score: 0, grade: '-', stage: 0 }); };
  KC.saveBest = function (best) { KC.store.set('best', best); };
  KC.loadAudio = function () { return KC.store.get('audio', { music: true, sfx: true }); };
  KC.saveAudio = function (a) { KC.store.set('audio', a); };

  // ---- Deterministic RNG (mulberry32) for shot staging & AI jitter ----
  KC.rng = function (seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // ---- Small helpers ----
  KC.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  KC.lerp = function (a, b, t) { return a + (b - a) * t; };
  KC.keyName = function (code) {
    if (!code) return '—';
    if (code.indexOf('Key') === 0) return code.slice(3);
    if (code.indexOf('Digit') === 0) return code.slice(5);
    if (code.indexOf('Arrow') === 0) return code.slice(5) + ' ←→↑↓'[0] + '';
    var map = { Space: 'SPACE', Escape: 'ESC', ShiftLeft: 'SHIFT', ShiftRight: 'SHIFT', ControlLeft: 'CTRL', AltLeft: 'ALT' };
    return map[code] || code;
  };
})();
