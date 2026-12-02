// Kinetic Clash: World Circuit — fighters.js
// The roster: 6 original fighters, their stats, visual rig and full moveset.
// One clear job: data + move definitions. The engine in combat.js reads these.
(function () {
  'use strict';
  var KC = window.KC || (window.KC = {});

  // Move shape: {startup, active, recovery, damage, range, height:'high'|'mid'|'low',
  //   launch (vertical impulse, 0 = none), push, hitstop, airOk}
  // Skill shape: {name, mp, cd, kind, desc, + move fields}
  // kinds: strike | dashstrike | projectile | launcher | parry | trap | vortex |
  //        breath | pounce | armor | ram | toss | spring
  KC.FIGHTERS = [
    {
      id: 'satria', name: 'SATRIA VEX', title: 'Neo-Silat Striker', country: 'Indonesia',
      archetype: 'All-Rounder / Electric Launcher',
      power: 80, speed: 85, tech: 85, hp: 1000,
      colors: { main: '#1f2937', dark: '#0b1220', accent: '#fbbf24', trim: '#f59e0b', skin: '#c68b5e', glow: '#fde047' },
      prop: 'gauntlet',
      desc: 'Silat striker with lightning gloves. Balanced, electric launchers, tricky counter stance.',
      moves: {
        punch:    { startup: 5,  active: 3, recovery: 7,  damage: 34, range: 74,  height: 'mid', launch: 0,    push: 3, hitstop: 3 },
        kick:     { startup: 8,  active: 4, recovery: 11, damage: 52, range: 96,  height: 'mid', launch: 0,    push: 6, hitstop: 4 },
        launcher: { startup: 12, active: 4, recovery: 16, damage: 66, range: 82,  height: 'mid', launch: 15,   push: 8, hitstop: 9 },
        crouchP:  { startup: 5,  active: 3, recovery: 7,  damage: 30, range: 70,  height: 'mid', launch: 0,    push: 3, hitstop: 3 },
        crouchK:  { startup: 9,  active: 4, recovery: 13, damage: 48, range: 98,  height: 'low', launch: 0,    push: 6, hitstop: 4 },
        airP:     { startup: 4,  active: 6, recovery: 8,  damage: 36, range: 76,  height: 'high', launch: 0,   push: 3, hitstop: 3 },
        airK:     { startup: 6,  active: 6, recovery: 10, damage: 54, range: 92,  height: 'high', launch: 0,   push: 5, hitstop: 4 },
      },
      skills: [
        { name: 'Volt Jab Rush',       mp: 15, cd: 3.0, kind: 'dashstrike', hits: 3, startup: 6, active: 9, recovery: 12, damage: 26, range: 120, height: 'mid', launch: 0, push: 4, hitstop: 3, desc: '3 quick lightning punches rushing forward.' },
        { name: 'Thunder Step',        mp: 20, cd: 4.0, kind: 'dashstrike', hits: 1, startup: 8, active: 5, recovery: 14, damage: 78, range: 190, height: 'mid', launch: 0, push: 12, hitstop: 6, desc: 'Long elbow dash that pierces light projectiles.' },
        { name: 'Electric Garuda Upper', mp: 25, cd: 5.5, kind: 'launcher', hits: 1, startup: 10, active: 5, recovery: 18, damage: 84, range: 88, height: 'mid', launch: 17, push: 6, hitstop: 9, desc: 'Lightning uppercut. Big juggle starter.' },
        { name: 'Silat Counter Stance', mp: 30, cd: 7.5, kind: 'parry', hits: 1, startup: 2, active: 33, recovery: 14, damage: 110, range: 90, height: 'mid', launch: 8, push: 10, hitstop: 9, desc: '0.55s parry stance. On hit, answers with a heavy stun.' },
      ],
      ultra: { name: 'GARUDA OVERDRIVE', rageName: 'APOCALYPSE VOLT BARRAGE', desc: 'Seven lightning strikes ending in a sky slam.' },
    },
    {
      id: 'kenjiro', name: 'KENJIRO KUROGANE', title: 'Cyber-Brawler', country: 'Japan',
      archetype: 'Rushdown / High-Speed Mixup',
      power: 82, speed: 95, tech: 75, hp: 960,
      colors: { main: '#1e3a5f', dark: '#0a1626', accent: '#ef4444', trim: '#f87171', skin: '#d9a066', glow: '#f87171' },
      prop: 'bionic',
      desc: 'Fastest fists on the circuit. Bionic arm, relentless pressure, plus frames.',
      moves: {
        punch:    { startup: 4,  active: 3, recovery: 6,  damage: 30, range: 72,  height: 'mid', launch: 0,    push: 2, hitstop: 3 },
        kick:     { startup: 7,  active: 4, recovery: 10, damage: 48, range: 94,  height: 'mid', launch: 0,    push: 5, hitstop: 4 },
        launcher: { startup: 11, active: 4, recovery: 15, damage: 62, range: 80,  height: 'mid', launch: 14,   push: 7, hitstop: 9 },
        crouchP:  { startup: 4,  active: 3, recovery: 6,  damage: 27, range: 68,  height: 'mid', launch: 0,    push: 2, hitstop: 3 },
        crouchK:  { startup: 8,  active: 4, recovery: 12, damage: 44, range: 96,  height: 'low', launch: 0,    push: 5, hitstop: 4 },
        airP:     { startup: 4,  active: 6, recovery: 7,  damage: 32, range: 74,  height: 'high', launch: 0,   push: 2, hitstop: 3 },
        airK:     { startup: 5,  active: 6, recovery: 9,  damage: 50, range: 90,  height: 'high', launch: 0,   push: 4, hitstop: 4 },
      },
      skills: [
        { name: 'Crimson Knuckle',     mp: 15, cd: 2.5, kind: 'strike', hits: 1, startup: 5, active: 3, recovery: 8, damage: 58, range: 88, height: 'mid', launch: 0, push: 8, hitstop: 4, desc: 'Fast bionic punch, plus frames on hit.' },
        { name: 'Overclock Dash Kick', mp: 20, cd: 4.0, kind: 'dashstrike', hits: 1, startup: 7, active: 6, recovery: 13, damage: 82, range: 200, height: 'mid', launch: 0, push: 12, hitstop: 6, desc: 'Flying kick lunge from far away.' },
        { name: 'Piston Rising Knee',  mp: 25, cd: 5.0, kind: 'launcher', hits: 1, startup: 9, active: 5, recovery: 16, damage: 80, range: 84, height: 'mid', launch: 16, push: 6, hitstop: 9, desc: 'Vertical anti-air knee. Launcher.' },
        { name: 'Bionic Ground Slam',  mp: 35, cd: 8.0, kind: 'strike', hits: 1, startup: 14, active: 5, recovery: 20, damage: 96, range: 150, height: 'low', launch: 12, push: 10, hitstop: 9, desc: 'Shockwave slam. Hits low, pops the foe up.' },
      ],
      ultra: { name: 'REDLINE ANNIHILATION', rageName: 'ZERO-LIMIT OVERHEAT', desc: 'Blitz dash, then a steam-burst bionic barrage.' },
    },
    {
      id: 'valeria', name: 'VALERIA ROSSI', title: 'Aero-Gladiator', country: 'Italy',
      archetype: 'Spacing / Counter & Air Juggle',
      power: 76, speed: 88, tech: 94, hp: 980,
      colors: { main: '#f8fafc', dark: '#1e3a8a', accent: '#22d3ee', trim: '#38bdf8', skin: '#e8b48c', glow: '#67e8f9' },
      prop: 'ribbon',
      desc: 'Wind gladiator. Best spacing tools, best anti-air, tornado control.',
      moves: {
        punch:    { startup: 5,  active: 3, recovery: 7,  damage: 32, range: 76,  height: 'mid', launch: 0,    push: 3, hitstop: 3 },
        kick:     { startup: 8,  active: 4, recovery: 11, damage: 50, range: 104, height: 'mid', launch: 0,    push: 6, hitstop: 4 },
        launcher: { startup: 12, active: 4, recovery: 16, damage: 64, range: 84,  height: 'mid', launch: 15,   push: 8, hitstop: 9 },
        crouchP:  { startup: 5,  active: 3, recovery: 7,  damage: 28, range: 72,  height: 'mid', launch: 0,    push: 3, hitstop: 3 },
        crouchK:  { startup: 9,  active: 4, recovery: 13, damage: 46, range: 102, height: 'low', launch: 0,    push: 6, hitstop: 4 },
        airP:     { startup: 4,  active: 6, recovery: 8,  damage: 34, range: 78,  height: 'high', launch: 0,   push: 3, hitstop: 3 },
        airK:     { startup: 6,  active: 6, recovery: 10, damage: 52, range: 98,  height: 'high', launch: 0,   push: 5, hitstop: 4 },
      },
      skills: [
        { name: 'Gale Crescent',  mp: 15, cd: 3.2, kind: 'projectile', hits: 1, startup: 9, active: 4, recovery: 14, damage: 56, range: 999, height: 'mid', launch: 0, push: 6, hitstop: 4, speed: 9, desc: 'Mid-range wind crescent projectile.' },
        { name: 'Cyclone Heel',   mp: 20, cd: 4.2, kind: 'dashstrike', hits: 2, startup: 8, active: 8, recovery: 14, damage: 34, range: 150, height: 'mid', launch: 0, push: 8, hitstop: 4, desc: 'Long spinning heel kick, two hits.' },
        { name: 'Updraft Flip Kick', mp: 25, cd: 5.2, kind: 'launcher', hits: 1, startup: 10, active: 5, recovery: 17, damage: 82, range: 86, height: 'mid', launch: 17, push: 6, hitstop: 9, desc: 'Best anti-air launcher in the game.' },
        { name: 'Tempest Vortex', mp: 35, cd: 8.0, kind: 'vortex', hits: 1, startup: 12, active: 30, recovery: 18, damage: 70, range: 320, height: 'mid', launch: 10, push: 0, hitstop: 6, desc: 'Wind vortex pulls the foe in and holds them airborne.' },
      ],
      ultra: { name: 'COLOSSEUM TYPHOON', rageName: 'VALKYRIE HURRICANE', desc: 'Giant tornado lifts the foe, meteor kick slams them down.' },
    },
    {
      id: 'ironwok', name: 'CHEF IRON WOK', title: 'Kung-Fu Street Chef', country: 'Hong Kong',
      archetype: 'Heavy Bruiser / High Hitstop',
      power: 96, speed: 65, tech: 74, hp: 1120,
      colors: { main: '#dc2626', dark: '#7f1d1d', accent: '#fb923c', trim: '#fde68a', skin: '#e0a878', glow: '#fb923c' },
      prop: 'wok',
      desc: 'A chef who fights with a giant steel wok. Slow, huge damage, absurd hitstop.',
      moves: {
        punch:    { startup: 7,  active: 4, recovery: 10, damage: 44, range: 82,  height: 'mid', launch: 0,    push: 5, hitstop: 4 },
        kick:     { startup: 10, active: 5, recovery: 14, damage: 66, range: 100, height: 'mid', launch: 0,    push: 8, hitstop: 6 },
        launcher: { startup: 14, active: 5, recovery: 19, damage: 82, range: 90,  height: 'mid', launch: 15,   push: 10, hitstop: 9 },
        crouchP:  { startup: 7,  active: 4, recovery: 10, damage: 40, range: 78,  height: 'mid', launch: 0,    push: 5, hitstop: 4 },
        crouchK:  { startup: 11, active: 5, recovery: 15, damage: 60, range: 102, height: 'low', launch: 0,    push: 8, hitstop: 6 },
        airP:     { startup: 6,  active: 6, recovery: 10, damage: 42, range: 80,  height: 'high', launch: 0,   push: 5, hitstop: 4 },
        airK:     { startup: 8,  active: 6, recovery: 12, damage: 64, range: 96,  height: 'high', launch: 0,   push: 7, hitstop: 6 },
      },
      skills: [
        { name: 'Blazing Dumpling Toss', mp: 15, cd: 3.0, kind: 'toss', hits: 1, startup: 10, active: 4, recovery: 15, damage: 60, range: 999, height: 'mid', launch: 0, push: 6, hitstop: 4, speed: 7, desc: 'Exploding dumpling that bounces once.' },
        { name: 'Wok-Hei Flame Breath', mp: 20, cd: 4.5, kind: 'breath', hits: 3, startup: 9, active: 12, recovery: 16, damage: 24, range: 150, height: 'mid', launch: 0, push: 5, hitstop: 3, desc: 'Multi-hit wok-fire blast, close to mid range.' },
        { name: 'Pan-Flip Uppercut',    mp: 25, cd: 5.5, kind: 'launcher', hits: 1, startup: 12, active: 5, recovery: 19, damage: 92, range: 94, height: 'mid', launch: 17, push: 8, hitstop: 12, desc: 'Wok uppercut with super-heavy hitstop. Launcher.' },
        { name: 'Iron Lid Slam',        mp: 35, cd: 8.5, kind: 'armor', hits: 1, startup: 16, active: 6, recovery: 20, damage: 104, range: 170, height: 'mid', launch: 12, push: 12, hitstop: 9, desc: 'Heavy leap slamming the wok down. Brief armor, shockwave.' },
      ],
      ultra: { name: 'FIVE-STAR WOK INFERNO', rageName: 'GRAND BANQUET FLAMBÉ', desc: 'Toss the foe into a giant wok, stir-fry them mid-air, final smash.' },
    },
    {
      id: 'sprocket', name: 'DR. SPROCKET', title: 'Mad Scrap-Tech Scientist', country: 'Germany',
      archetype: 'Trickster / Gadget Zoner',
      power: 72, speed: 76, tech: 98, hp: 950,
      colors: { main: '#a8a29e', dark: '#292524', accent: '#4ade80', trim: '#a3e635', skin: '#e5c39a', glow: '#4ade80' },
      prop: 'goggles',
      desc: 'Gadget zoner. Plasma bolts, spring boots, traps — never fight him fair.',
      moves: {
        punch:    { startup: 6,  active: 3, recovery: 8,  damage: 30, range: 74,  height: 'mid', launch: 0,    push: 3, hitstop: 3 },
        kick:     { startup: 9,  active: 4, recovery: 12, damage: 48, range: 98,  height: 'mid', launch: 0,    push: 6, hitstop: 4 },
        launcher: { startup: 13, active: 4, recovery: 17, damage: 62, range: 82,  height: 'mid', launch: 15,   push: 8, hitstop: 9 },
        crouchP:  { startup: 6,  active: 3, recovery: 8,  damage: 27, range: 70,  height: 'mid', launch: 0,    push: 3, hitstop: 3 },
        crouchK:  { startup: 10, active: 4, recovery: 14, damage: 44, range: 100, height: 'low', launch: 0,    push: 6, hitstop: 4 },
        airP:     { startup: 5,  active: 6, recovery: 9,  damage: 32, range: 76,  height: 'high', launch: 0,   push: 3, hitstop: 3 },
        airK:     { startup: 7,  active: 6, recovery: 11, damage: 50, range: 94,  height: 'high', launch: 0,   push: 5, hitstop: 4 },
      },
      skills: [
        { name: 'Haywire Plasma Bolt', mp: 15, cd: 2.8, kind: 'projectile', hits: 1, startup: 8, active: 4, recovery: 13, damage: 54, range: 999, height: 'mid', launch: 0, push: 6, hitstop: 4, speed: 8, desc: 'Wobbling green plasma ball.' },
        { name: 'Spring-Loaded Boot',  mp: 20, cd: 4.2, kind: 'spring', hits: 1, startup: 11, active: 5, recovery: 15, damage: 76, range: 260, height: 'mid', launch: 13, push: 8, hitstop: 6, desc: 'Spring boot extends from far away. Surprise launcher.' },
        { name: 'Turbine Jet Ram',     mp: 25, cd: 5.5, kind: 'ram', hits: 1, startup: 9, active: 8, recovery: 16, damage: 84, range: 240, height: 'mid', launch: 8, push: 12, hitstop: 6, desc: 'Back turbine ignites, rocket-ram forward.' },
        { name: 'Tesla Coil Trap',     mp: 35, cd: 8.5, kind: 'trap', hits: 1, startup: 10, active: 4, recovery: 14, damage: 80, range: 90, height: 'low', launch: 13, push: 8, hitstop: 6, desc: 'Mini floor coil that zaps and launches on touch.' },
      ],
      ultra: { name: 'EUREKA OVERLOAD', rageName: 'MEGA-PROTOTYPE MK.99', desc: 'Green plasma lasers and a scrap-machine explosion.' },
    },
    {
      id: 'ginger', name: 'CAPTAIN GINGER', title: 'Giant Buff Orange Cat', country: 'Unknown',
      archetype: 'Chaotic Beast / Grappler-Brawler',
      power: 94, speed: 84, tech: 70, hp: 1080,
      colors: { main: '#ea580c', dark: '#7c2d12', accent: '#fde047', trim: '#fbbf24', skin: '#fb923c', glow: '#fde047' },
      prop: 'cat',
      desc: 'A giant muscular orange cat in shades with a wrestling belt. Pure chaos.',
      moves: {
        punch:    { startup: 6,  active: 4, recovery: 9,  damage: 40, range: 80,  height: 'mid', launch: 0,    push: 5, hitstop: 4 },
        kick:     { startup: 9,  active: 4, recovery: 13, damage: 62, range: 98,  height: 'mid', launch: 0,    push: 7, hitstop: 6 },
        launcher: { startup: 13, active: 5, recovery: 18, damage: 78, range: 86,  height: 'mid', launch: 15,   push: 9, hitstop: 9 },
        crouchP:  { startup: 6,  active: 4, recovery: 9,  damage: 36, range: 76,  height: 'mid', launch: 0,    push: 5, hitstop: 4 },
        crouchK:  { startup: 10, active: 4, recovery: 14, damage: 56, range: 100, height: 'low', launch: 0,    push: 7, hitstop: 6 },
        airP:     { startup: 5,  active: 6, recovery: 9,  damage: 38, range: 78,  height: 'high', launch: 0,   push: 5, hitstop: 4 },
        airK:     { startup: 7,  active: 6, recovery: 11, damage: 60, range: 94,  height: 'high', launch: 0,   push: 6, hitstop: 6 },
      },
      skills: [
        { name: 'Fury Scratch Flurry',      mp: 15, cd: 2.8, kind: 'strike', hits: 4, startup: 6, active: 10, recovery: 12, damage: 18, range: 92, height: 'mid', launch: 0, push: 3, hitstop: 3, desc: '4 lightning-fast claw slashes.' },
        { name: 'Apex Cat Pounce',          mp: 20, cd: 4.5, kind: 'pounce', hits: 1, startup: 10, active: 8, recovery: 15, damage: 86, range: 260, height: 'high', launch: 0, push: 10, hitstop: 6, desc: 'Arcing pounce from far away. Hits overhead.' },
        { name: 'Suplex Upper Paw',         mp: 25, cd: 5.5, kind: 'launcher', hits: 1, startup: 11, active: 5, recovery: 17, damage: 88, range: 88, height: 'mid', launch: 17, push: 8, hitstop: 9, desc: 'Hard under-claw that throws the foe sky-high.' },
        { name: 'Championship Belly Bounce', mp: 35, cd: 8.0, kind: 'armor', hits: 1, startup: 14, active: 6, recovery: 18, damage: 100, range: 150, height: 'mid', launch: 12, push: 12, hitstop: 9, desc: 'Armored belt pose that bounces the foe to the wall.' },
      ],
      ultra: { name: '3AM APEX ZOOMIES', rageName: 'ULTIMATE CATNIP SUPLEX', desc: 'Light-speed zig-zag slams, finished by a giant wrestling slam.' },
    },
  ];

  KC.fighterById = function (id) {
    for (var i = 0; i < KC.FIGHTERS.length; i++) if (KC.FIGHTERS[i].id === id) return KC.FIGHTERS[i];
    return KC.FIGHTERS[0];
  };
  // Damage scaled by the fighter's power stat (80..96 -> 0.94..1.06).
  KC.powerScale = function (def) { return 0.8 + def.power / 400; };
})();
