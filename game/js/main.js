// Kinetic Clash: World Circuit — main.js
// Boot, asset preload, keyboard/mouse input, the 60 Hz fixed-timestep loop,
// the screen state machine, and the ?shot= staging used for screenshots.
// One clear job: conduct everything. It owns no rules and no drawing.
(function () {
  'use strict';
  var KC = window.KC || (window.KC = {});

  var game = {
    keys: KC.loadKeys(),
    screen: 'title',
    match: null,
    attract: null,
    brainP2: null,
    brainDummy: null,
    paused: false,
    frozen: false,
    assets: { arenas: {}, portraits: {}, sprites: {} },
    mode: 'ladder',
    lastPick: { p1: 'satria', p2: 'kenjiro', arena: 0, diff: 'normal' },
    stage: 1, score: 0, credits: 3,
    held: {},           // code -> true while down
    pressed: {},        // action -> true on the tick it was pressed
    pendingPress: {},   // action -> true (mouse buttons inject one tick)
    endShown: false,
  };
  KC.game = game;

  // ---- Assets ----
  function loadImage(src) {
    return new Promise(function (resolve) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }
  game.loadAssets = function () {
    var jobs = [];
    KC.ARENAS.forEach(function (a) {
      jobs.push(loadImage(a.img).then(function (img) { game.assets.arenas[a.id] = img; }));
    });
    KC.FIGHTERS.forEach(function (f) {
      jobs.push(loadImage('assets/portraits/' + f.id + '.jpg').then(function (img) { game.assets.portraits[f.id] = img; }));
      // Illustrated sprite poses: one PNG per combat state.
      game.assets.sprites[f.id] = {};
      KC.SPRITE_POSES.forEach(function (pose) {
        jobs.push(loadImage('assets/fighters/' + f.id + '/' + pose + '.png').then(function (img) {
          game.assets.sprites[f.id][pose] = img ? KC.prepareSprite(img, pose === 'ko') : null;
        }));
      });
    });
    return Promise.all(jobs);
  };

  // ---- Match builders ----
  game.buildMatch = function (opts) {
    var m = KC.createMatch(opts);
    m.arenaImg = game.assets.arenas[m.arena.id] || null;
    KC.initArenaAmbient(m.arena);
    return m;
  };

  game.startLadder = function (p1Id) {
    game.mode = 'ladder';
    game.stage = 1; game.score = 0; game.credits = 3;
    game.lastPick.p1 = p1Id;
    game.startStage(1);
  };

  game.startStage = function (stage) {
    game.stage = stage;
    var step = KC.LADDER[stage - 1];
    game.lastPick.p2 = step.cpu;
    game.match = game.buildMatch({
      mode: 'ladder', stage: stage, stageTotal: KC.LADDER.length,
      arena: step.arena, p1: game.lastPick.p1, p2: step.cpu,
      difficulty: step.difficulty, boss: stage === KC.LADDER.length,
      score: game.score, credits: game.credits,
    });
    game.brainP2 = KC.aiBrain(step.difficulty);
    game.endShown = false;
    game.paused = false;
    game.screen = 'fight';
    KC.UI.showScreen('fight');
    KC.audio.startMusic(game.match.arena.bpm);
    KC.UI.updateHUD(game.match);
  };

  game.startVersus = function (p1Id, p2Id, arenaIdx, diff) {
    game.mode = 'versus';
    game.lastPick = { p1: p1Id, p2: p2Id, arena: arenaIdx, diff: diff };
    game.match = game.buildMatch({
      mode: 'versus', p1: p1Id, p2: p2Id, arena: arenaIdx, difficulty: diff, score: 0, credits: 0,
    });
    game.brainP2 = KC.aiBrain(diff);
    game.endShown = false; game.paused = false; game.screen = 'fight';
    KC.UI.showScreen('fight');
    KC.audio.startMusic(game.match.arena.bpm);
  };

  game.startTraining = function (p1Id, p2Id) {
    game.mode = 'training';
    game.lastPick = { p1: p1Id, p2: p2Id, arena: 3, diff: 'normal' };
    game.match = game.buildMatch({
      mode: 'training', p1: p1Id, p2: p2Id, arena: 3, difficulty: 'normal', score: 0, credits: 0,
    });
    game.match.dummyMode = 'STAND';
    game.match.meterMode = 'NORMAL';
    game.brainDummy = KC.aiBrain('normal');
    game.endShown = false; game.paused = false; game.screen = 'fight';
    KC.UI.showScreen('fight');
    KC.audio.startMusic(game.match.arena.bpm);
  };

  game.nextStage = function () {
    game.score = game.match.score;
    game.credits = game.match.credits;
    game.startStage(game.stage + 1);
  };

  game.retryStage = function () {
    // Retry the same stage, keeping the score and credits earned so far.
    game.score = game.match.score;
    game.credits = game.match.credits;
    game.startStage(game.stage);
  };

  game.retryLast = function () {
    if (game.mode === 'ladder') game.startLadder(game.lastPick.p1);
    else if (game.mode === 'versus') game.startVersus(game.lastPick.p1, game.lastPick.p2, game.lastPick.arena, game.lastPick.diff);
    else game.startTraining(game.lastPick.p1, game.lastPick.p2);
  };

  game.quitToTitle = function () {
    game.match = null;
    game.paused = false;
    game.screen = 'title';
    KC.audio.stopMusic();
    KC.UI.showScreen('title');
    game.buildAttract();
  };

  game.togglePause = function () {
    if (game.screen !== 'fight' || !game.match) return;
    game.paused = !game.paused;
    document.getElementById('pause-overlay').style.display = game.paused ? 'flex' : 'none';
  };

  // ---- Training toolbar actions ----
  game.cycleDummy = function () {
    if (!game.match || game.mode !== 'training') return;
    var modes = ['STAND', 'GUARD', 'JUMP', 'CPU'];
    var i = modes.indexOf(game.match.dummyMode);
    game.match.dummyMode = modes[(i + 1) % modes.length];
    KC.audio.select();
  };
  game.toggleMeter = function () {
    if (!game.match || game.mode !== 'training') return;
    game.match.meterMode = game.match.meterMode === 'AUTO' ? 'NORMAL' : 'AUTO';
    KC.audio.select();
  };
  game.toggleHitbox = function () {
    if (!game.match) return;
    game.match.showHitboxes = !game.match.showHitboxes;
    KC.audio.select();
  };
  game.resetPositions = function () {
    if (!game.match) return;
    var m = game.match;
    var r1 = m.p1.roundsWon, r2 = m.p2.roundsWon;
    var hp1 = m.p1.hp, hp2 = m.p2.hp, mana1 = m.p1.mana, mana2 = m.p2.mana;
    m.p1 = KC.createFighter(m.p1.def, 420, 1);
    m.p2 = KC.createFighter(m.p2.def, 860, -1);
    m.p1.roundsWon = r1; m.p2.roundsWon = r2;
    m.p1.hp = hp1; m.p2.hp = hp2; m.p1.mana = mana1; m.p2.mana = mana2;
    m.projectiles = []; m.traps = [];
    m.phase = 'fight'; m.phaseT = 0;
    KC.audio.select();
  };

  // ---- Attract mode (AI vs AI behind the title/select screens) ----
  game.buildAttract = function () {
    game.attract = game.buildMatch({
      mode: 'versus', p1: 'satria', p2: 'ginger', arena: 0, difficulty: 'normal', score: 0, credits: 0,
    });
    game.attract.phase = 'fight';
    game.brainA1 = KC.aiBrain('normal');
    game.brainA2 = KC.aiBrain('hard');
  };

  // ---- Input ----
  game.actionForCode = function (code) {
    for (var a in game.keys) if (game.keys[a] === code) return a;
    return null;
  };
  game.pressAction = function (action) {
    game.pendingPress[action] = true;
  };
  game.buildInput = function () {
    var k = game.keys;
    var held = function (code) { return !!game.held[code]; };
    var pr = function (action) { return !!game.pressed[action] || !!game.pendingPress[action]; };
    return {
      left: held(k.left), right: held(k.right), up: held(k.up), down: held(k.down),
      charge: held(k.charge),
      punch: held(k.punch), kick: held(k.kick), launcher: held(k.launcher),
      skill1: held(k.skill1), skill2: held(k.skill2), skill3: held(k.skill3), skill4: held(k.skill4),
      ultra: held(k.ultra),
      pressedLeft: pr('left'), pressedRight: pr('right'), pressedUp: pr('up'),
      pressedPunch: pr('punch'), pressedKick: pr('kick'), pressedLauncher: pr('launcher'),
      pressedSkill1: pr('skill1'), pressedSkill2: pr('skill2'),
      pressedSkill3: pr('skill3'), pressedSkill4: pr('skill4'),
      pressedUltra: pr('ultra'),
    };
  };
  game.clearPressed = function () {
    game.pressed = {};
    game.pendingPress = {};
  };

  function onKeyDown(e) {
    if (KC.UI.keyCapture) {
      if (KC.UI.captureKey(e.code)) { e.preventDefault(); return; }
    }
    var action = game.actionForCode(e.code);
    if (action === 'pause') {
      if (!e.repeat) game.togglePause();
      e.preventDefault();
      return;
    }
    if (action) {
      if (game.screen === 'fight') {
        if (!e.repeat && !game.held[e.code]) game.pressed[action] = true;
        game.held[e.code] = true;
      }
      if (e.code === 'Space' || e.code.indexOf('Arrow') === 0) e.preventDefault();
    }
    if (e.code === 'Enter' && game.screen === 'title') {
      KC.audio.ensure();
      KC.UI.openSelect('ladder');
    }
  }
  function onKeyUp(e) {
    game.held[e.code] = false;
  }

  // ---- Main loop (fixed timestep) ----
  var canvas, ctx;
  var last = 0, acc = 0;
  var STEP = 1000 / 60;

  function frame(now) {
    if (game.frozen) return;
    requestAnimationFrame(frame);
    if (!last) last = now;
    var dt = now - last;
    last = now;
    if (dt > 250) dt = 250;
    acc += dt;
    var steps = 0;
    while (acc >= STEP && steps < 5) {
      tick();
      acc -= STEP;
      steps++;
    }
    render(now);
    game.clearPressed();
  }

  function tick() {
    if (game.screen === 'fight' && game.match && !game.paused) {
      var m = game.match;
      var in1 = game.buildInput();
      var in2;
      if (m.mode === 'training') in2 = KC.dummyInput(m, m.p2, m.p1, m.dummyMode, game.brainDummy);
      else in2 = KC.aiInput(m, m.p2, m.p1, game.brainP2);
      KC.stepMatch(m, in1, in2);
      if (m.phase === 'matchEnd' && !game.endShown) {
        game.endShown = true;
        // Small beat before the result screen.
        setTimeout(function () {
          if (m.mode === 'ladder' && m.stageClear) KC.UI.showStageClear(m);
          else if (m.mode === 'ladder' && m.retryStage) KC.UI.showGameOver(m, 'STAGE FAILED — credits tersisa ' + m.credits + '. Retry this stage?');
          else KC.UI.showGameOver(m);
          game.screen = m.mode === 'ladder' && m.stageClear ? 'stage' : 'gameover';
        }, 900);
      }
      KC.UI.updateHUD(m);
    } else if ((game.screen === 'title' || game.screen === 'select') && game.attract) {
      var a = game.attract;
      if (a.phase === 'fight') {
        KC.stepMatch(a, KC.aiInput(a, a.p1, a.p2, game.brainA1), KC.aiInput(a, a.p2, a.p1, game.brainA2));
        if (a.phase === 'matchEnd') {
          game.buildAttract();
        }
      }
    }
  }

  function render(now) {
    if (!ctx) return;
    ctx.clearRect(0, 0, KC.W, KC.H);
    if ((game.screen === 'fight' || game.screen === 'stage' || game.screen === 'gameover') && game.match) {
      KC.drawFight(ctx, game.match, now);
    } else if (game.attract) {
      KC.drawFight(ctx, game.attract, now);
    }
  }

  // ---- ?shot= staging: real gameplay, frozen on one frame ----
  game.stageShot = function (name, seed) {
    var s = seed || 7;
    if (name === 'select') {
      KC.UI.openSelect('ladder');
      game.buildAttract();
      for (var i = 0; i < 60 * 4; i++) {
        var a = game.attract;
        KC.stepMatch(a, KC.aiInput(a, a.p1, a.p2, game.brainA1), KC.aiInput(a, a.p2, a.p1, game.brainA2));
      }
      return;
    }
    if (name === 'fight') {
      game.mode = 'ladder';
      game.match = game.buildMatch({ mode: 'ladder', stage: 1, stageTotal: 5, arena: 0, p1: 'satria', p2: 'kenjiro', difficulty: 'easy', score: 0, credits: 3, seed: s });
      game.brainP2 = KC.aiBrain('easy');
      var brain1 = KC.aiBrain('normal');
      game.screen = 'fight';
      KC.UI.showScreen('fight');
      var m = game.match;
      for (var t = 0; t < 60 * 14 && m.phase !== 'matchEnd'; t++) {
        KC.stepMatch(m, KC.aiInput(m, m.p1, m.p2, brain1), KC.aiInput(m, m.p2, m.p1, game.brainP2));
        if (m.phase === 'fight' && m.combo.hits >= 3 && m.score > 300) break;
      }
      // Settle: step with blank inputs until no hit-flash and no Ultra is still
      // landing hits, so both fighters show their true colors. Each hit refreshes
      // the 90-tick combo window, so the combo counter stays up.
      for (var t5 = 0; t5 < 110 && m.phase === 'fight'; t5++) {
        if (m.p1.flash === 0 && m.p2.flash === 0 && m.p1.state !== 'ultra' && m.p2.state !== 'ultra' && m.hitstop === 0) break;
        KC.stepMatch(m, KC.blankInput(), KC.blankInput());
      }
      KC.UI.updateHUD(m);
      return;
    }
    if (name === 'training') {
      game.mode = 'training';
      game.match = game.buildMatch({ mode: 'training', p1: 'satria', p2: 'ginger', arena: 3, difficulty: 'normal', score: 0, credits: 0, seed: s });
      game.match.dummyMode = 'GUARD';
      game.match.meterMode = 'AUTO';
      game.match.showHitboxes = true;
      game.brainDummy = KC.aiBrain('normal');
      var brainT = KC.aiBrain('hard');
      game.screen = 'fight';
      KC.UI.showScreen('fight');
      var mt = game.match;
      for (var t2 = 0; t2 < 60 * 12 && mt.phase !== 'matchEnd'; t2++) {
        KC.stepMatch(mt, KC.aiInput(mt, mt.p1, mt.p2, brainT), KC.dummyInput(mt, mt.p2, mt.p1, 'GUARD', game.brainDummy));
        if (mt.phase === 'fight' && mt.combo.hits >= 2) break;
      }
      // Same settle as fight staging: clear hit-flash and any running Ultra.
      for (var t6 = 0; t6 < 110 && mt.phase === 'fight'; t6++) {
        if (mt.p1.flash === 0 && mt.p2.flash === 0 && mt.p1.state !== 'ultra' && mt.p2.state !== 'ultra' && mt.hitstop === 0) break;
        KC.stepMatch(mt, KC.blankInput(), KC.blankInput());
      }
      KC.UI.updateHUD(mt);
      return;
    }
    if (name === 'gameover') {
      game.mode = 'ladder';
      game.match = game.buildMatch({ mode: 'ladder', stage: 1, stageTotal: 5, arena: 0, p1: 'satria', p2: 'ginger', difficulty: 'boss', score: 1240, credits: 1, seed: s });
      game.brainP2 = KC.aiBrain('boss');
      game.screen = 'fight';
      KC.UI.showScreen('fight');
      var mg = game.match;
      // P1 stands still while the boss finishes the job: a fast, honest game over.
      for (var t3 = 0; t3 < 60 * 240 && !mg.over; t3++) {
        KC.stepMatch(mg, KC.blankInput(), KC.aiInput(mg, mg.p2, mg.p1, game.brainP2));
        if (mg.phase === 'matchEnd') break;
      }
      KC.UI.updateHUD(mg);
      KC.UI.showGameOver(mg, 'Out of credits. The circuit waits for your return.');
      game.screen = 'gameover';
      return;
    }
    // Default: title.
    game.buildAttract();
    for (var t4 = 0; t4 < 60 * 4; t4++) {
      var at = game.attract;
      KC.stepMatch(at, KC.aiInput(at, at.p1, at.p2, game.brainA1), KC.aiInput(at, at.p2, at.p1, game.brainA2));
    }
  };

  // ---- Boot ----
  game.boot = function () {
    canvas = document.getElementById('game-canvas');
    ctx = canvas.getContext('2d');
    window.addEventListener('error', function (e) {
      var d = document.getElementById('js-error');
      if (d) { d.textContent = 'JS ERROR: ' + e.message; d.style.display = 'block'; }
    });
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    document.addEventListener('pointerdown', function () { KC.audio.ensure(); }, { once: true });
    KC.UI.init(game);
    var params = new URLSearchParams(window.location.search);
    var shot = params.get('shot');
    var seed = parseInt(params.get('seed') || '7', 10);
    game.loadAssets().then(function () {
      KC.UI.showScreen('title');
      if (shot) {
        game.stageShot(shot, seed);
        game.frozen = true;
        render(performance.now());
        if (game.screen === 'fight' && game.match) KC.UI.updateHUD(game.match);
        document.title = 'KINETIC CLASH — shot:' + shot;
        return;
      }
      game.buildAttract();
      requestAnimationFrame(frame);
    });
  };

  document.addEventListener('DOMContentLoaded', game.boot);
})();
