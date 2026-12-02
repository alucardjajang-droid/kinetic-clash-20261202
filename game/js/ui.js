// Kinetic Clash: World Circuit — ui.js
// All DOM screens and the live HUD: title, fighter select, fight HUD,
// Training Dojo toolbar, move list, custom keybinds, stage clear & game over.
// One clear job: the interface around the canvas. It never runs combat.
(function () {
  'use strict';
  var KC = window.KC || (window.KC = {});

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  var UI = {
    game: null,
    selectMode: 'ladder',
    selP1: 'satria', selP2: 'kenjiro', selArena: 0, selDiff: 'normal',
    lastHud: {},
    keyCapture: null,
  };

  UI.init = function (game) {
    UI.game = game;
    // Title buttons.
    $('btn-ladder').addEventListener('click', function () { KC.audio.ensure(); KC.audio.select(); UI.openSelect('ladder'); });
    $('btn-versus').addEventListener('click', function () { KC.audio.ensure(); KC.audio.select(); UI.openSelect('versus'); });
    $('btn-training').addEventListener('click', function () { KC.audio.ensure(); KC.audio.select(); UI.openSelect('training'); });
    $('btn-keys-title').addEventListener('click', function () { UI.openKeys(); });
    $('btn-sound').addEventListener('click', function () { UI.toggleSound(); });
    // Select screen.
    $('btn-select-back').addEventListener('click', function () { KC.audio.select(); UI.showScreen('title'); });
    $('btn-select-fight').addEventListener('click', function () { KC.audio.select(); UI.confirmSelect(); });
    // Fight screen.
    $('btn-pause').addEventListener('click', function () { UI.game.togglePause(); });
    $('btn-quit-fight').addEventListener('click', function () { UI.game.quitToTitle(); });
    $('btn-resume').addEventListener('click', function () { UI.game.togglePause(); });
    $('btn-moves-fight').addEventListener('click', function () { UI.openMoves(UI.game.match ? UI.game.match.p1.def : KC.FIGHTERS[0]); });
    // Training toolbar.
    $('tb-dummy').addEventListener('click', function () { UI.game.cycleDummy(); });
    $('tb-meter').addEventListener('click', function () { UI.game.toggleMeter(); });
    $('tb-hitbox').addEventListener('click', function () { UI.game.toggleHitbox(); });
    $('tb-reset').addEventListener('click', function () { UI.game.resetPositions(); });
    $('tb-moves').addEventListener('click', function () { UI.openMoves(UI.game.match.p1.def); });
    // Game over / stage clear.
    $('btn-go-retry').addEventListener('click', function () { KC.audio.select(); if (UI.game.match && UI.game.match.retryStage) UI.game.retryStage(); else UI.game.retryLast(); });
    $('btn-go-menu').addEventListener('click', function () { KC.audio.select(); UI.game.quitToTitle(); });
    $('btn-stage-next').addEventListener('click', function () { KC.audio.select(); UI.game.nextStage(); });
    $('btn-stage-menu').addEventListener('click', function () { KC.audio.select(); UI.game.quitToTitle(); });
    // Modals.
    $('modal-moves-close').addEventListener('click', function () { UI.closeModal('modal-moves'); });
    $('modal-keys-close').addEventListener('click', function () { UI.closeModal('modal-keys'); });
    $('btn-keys-default').addEventListener('click', function () { UI.game.keys = Object.assign({}, KC.DEFAULT_KEYS); KC.saveKeys(UI.game.keys); UI.renderKeys(); });
    $('btn-keys-alt').addEventListener('click', function () { UI.game.keys = Object.assign({}, KC.ALT_PRESET); KC.saveKeys(UI.game.keys); UI.renderKeys(); });
    // Skill bar buttons (mouse support).
    var bar = $('skill-bar');
    bar.addEventListener('pointerdown', function (ev) {
      var b = ev.target.closest('[data-act]');
      if (!b) return;
      UI.game.pressAction(b.getAttribute('data-act'));
    });
    UI.updateSoundButton();
    UI.renderBest();
  };

  UI.showScreen = function (name) {
    ['title', 'select', 'fight', 'stage', 'gameover'].forEach(function (n) {
      var s = $('screen-' + n);
      if (s) s.classList.toggle('active', n === name);
    });
    if (name === 'title') UI.renderBest();
  };

  UI.renderBest = function () {
    var best = KC.loadBest();
    var b = $('title-best');
    if (b) b.textContent = best.score > 0 ? 'BEST SCORE ' + best.score.toLocaleString('en-US') + '  ·  GRADE ' + best.grade : 'NO LADDER RUN YET — GOOD LUCK, CHALLENGER';
  };

  // ---- Fighter select ----
  UI.openSelect = function (mode) {
    UI.selectMode = mode;
    $('select-title').textContent = mode === 'ladder' ? 'ARCADE LADDER — CHOOSE YOUR FIGHTER' :
      mode === 'versus' ? 'VERSUS CPU — CHOOSE YOUR FIGHTER' : 'TRAINING DOJO — CHOOSE YOUR FIGHTER';
    $('select-sub').textContent = mode === 'ladder' ? '5 stages. One credit per loss. Beat the boss in orbit.' :
      mode === 'versus' ? 'Pick your fighter, your rival, the arena and the difficulty.' :
      'Infinite timer. HP regenerates. Master every combo in the dojo.';
    $('versus-options').style.display = mode === 'versus' ? 'flex' : 'none';
    $('training-note').style.display = mode === 'training' ? 'block' : 'none';
    UI.buildFighterGrid($('fighter-grid'), 'p1');
    if (mode === 'versus') {
      UI.buildFighterGrid($('cpu-grid'), 'p2');
      UI.buildArenaRow();
      UI.buildDiffRow();
    }
    UI.showScreen('select');
  };

  UI.fighterCard = function (f, selected, onPick) {
    var card = el('button', 'fighter-card' + (selected ? ' selected' : ''));
    card.type = 'button';
    var img = el('img', 'fighter-portrait');
    img.src = 'assets/portraits/' + f.id + '.jpg';
    img.alt = f.name;
    card.appendChild(img);
    card.appendChild(el('div', 'fighter-name', f.name));
    card.appendChild(el('div', 'fighter-title', f.title + ' · ' + f.country));
    var stats = el('div', 'fighter-stats');
    [['POW', f.power], ['SPD', f.speed], ['TEC', f.tech]].forEach(function (s) {
      var row = el('div', 'stat-row');
      row.appendChild(el('span', 'stat-label', s[0]));
      var bar = el('div', 'stat-bar');
      var fill = el('div', 'stat-fill');
      fill.style.width = s[1] + '%';
      bar.appendChild(fill);
      row.appendChild(bar);
      row.appendChild(el('span', 'stat-num', String(s[1])));
      stats.appendChild(row);
    });
    card.appendChild(stats);
    card.appendChild(el('div', 'fighter-hp', 'HP ' + f.hp + '  ·  ' + f.archetype));
    card.addEventListener('click', function () { KC.audio.select(); onPick(f.id); });
    return card;
  };

  UI.buildFighterGrid = function (container, side) {
    container.innerHTML = '';
    var self = this;
    KC.FIGHTERS.forEach(function (f) {
      var selected = side === 'p1' ? UI.selP1 === f.id : UI.selP2 === f.id;
      container.appendChild(UI.fighterCard(f, selected, function (id) {
        if (side === 'p1') UI.selP1 = id; else UI.selP2 = id;
        if (UI.selP1 === UI.selP2) { // never mirror-match in versus
          if (side === 'p1') UI.selP2 = KC.FIGHTERS[(KC.FIGHTERS.indexOf(f) + 1) % KC.FIGHTERS.length].id;
          else UI.selP1 = KC.FIGHTERS[(KC.FIGHTERS.indexOf(f) + 1) % KC.FIGHTERS.length].id;
        }
        UI.buildFighterGrid($('fighter-grid'), 'p1');
        if (UI.selectMode === 'versus') UI.buildFighterGrid($('cpu-grid'), 'p2');
      }));
    });
  };

  UI.buildArenaRow = function () {
    var row = $('arena-row');
    row.innerHTML = '';
    KC.ARENAS.forEach(function (a, i) {
      var b = el('button', 'arena-chip' + (UI.selArena === i ? ' selected' : ''), a.name);
      b.type = 'button';
      b.addEventListener('click', function () { KC.audio.select(); UI.selArena = i; UI.buildArenaRow(); });
      row.appendChild(b);
    });
  };

  UI.buildDiffRow = function () {
    var row = $('diff-row');
    row.innerHTML = '';
    ['easy', 'normal', 'hard'].forEach(function (d) {
      var b = el('button', 'diff-chip' + (UI.selDiff === d ? ' selected' : ''), d.toUpperCase());
      b.type = 'button';
      b.addEventListener('click', function () { KC.audio.select(); UI.selDiff = d; UI.buildDiffRow(); });
      row.appendChild(b);
    });
  };

  UI.confirmSelect = function () {
    var g = UI.game;
    if (UI.selectMode === 'ladder') g.startLadder(UI.selP1);
    else if (UI.selectMode === 'versus') g.startVersus(UI.selP1, UI.selP2, UI.selArena, UI.selDiff);
    else g.startTraining(UI.selP1, UI.selP2);
  };

  // ---- HUD ----
  function setBar(node, pct, key) {
    var v = Math.max(0, Math.min(100, pct));
    if (UI.lastHud[key] !== v) { node.style.width = v + '%'; UI.lastHud[key] = v; }
  }
  function setText(node, text, key) {
    if (UI.lastHud[key] !== text) { node.textContent = text; UI.lastHud[key] = text; }
  }

  UI.updateHUD = function (match) {
    if (!match) return;
    var p1 = match.p1, p2 = match.p2;
    setBar($('hp-p1'), p1.hp / p1.maxHp * 100, 'hp1');
    setBar($('hp-p2'), p2.hp / p2.maxHp * 100, 'hp2');
    setBar($('mana-p1'), p1.mana, 'm1');
    setBar($('mana-p2'), p2.mana, 'm2');
    setText($('hpnum-p1'), Math.ceil(p1.hp) + ' / ' + p1.maxHp, 'hpn1');
    setText($('hpnum-p2'), Math.ceil(p2.hp) + ' / ' + p2.maxHp, 'hpn2');
    setText($('name-p1'), p1.def.name, 'n1');
    setText($('name-p2'), p2.def.name, 'n2');
    setText($('timer'), match.timerInfinite ? '∞' : String(Math.ceil(match.timeLeft)), 'tm');
    setText($('score'), match.score.toLocaleString('en-US'), 'sc');
    var stageTxt = match.mode === 'ladder' ? 'STAGE ' + match.stage + ' / ' + match.stageTotal :
      match.mode === 'versus' ? match.arena.name.toUpperCase() : 'TRAINING DOJO';
    setText($('stage-badge'), stageTxt, 'stg');
    var credTxt = match.mode === 'ladder' ? 'CREDITS ' + '★'.repeat(match.credits) + '☆'.repeat(Math.max(0, 3 - match.credits)) :
      match.mode === 'versus' ? 'VERSUS CPU · ' + match.difficulty.toUpperCase() : 'DUMMY: ' + match.dummyMode;
    setText($('credits-badge'), credTxt, 'cr');
    // Round stars.
    var s1 = '', s2 = '';
    for (var i = 0; i < match.roundsToWin; i++) {
      s1 += i < p1.roundsWon ? '★' : '☆';
      s2 += i < p2.roundsWon ? '★' : '☆';
    }
    setText($('stars-p1'), s1, 'st1');
    setText($('stars-p2'), s2, 'st2');
    // Portraits.
    var img1 = $('portrait-p1'), img2 = $('portrait-p2');
    var src1 = 'assets/portraits/' + p1.def.id + '.jpg';
    var src2 = 'assets/portraits/' + p2.def.id + '.jpg';
    if (img1.getAttribute('src') !== src1) img1.setAttribute('src', src1);
    if (img2.getAttribute('src') !== src2) img2.setAttribute('src', src2);
    $('hud-p1').classList.toggle('rage', !!p1.rage);
    $('hud-p2').classList.toggle('rage', !!p2.rage);
    // Announce.
    var ann = $('announce');
    if (match.announce.t > 0) {
      if (UI.lastHud.ann !== match.announce.text) {
        ann.textContent = match.announce.text;
        ann.classList.remove('pop'); void ann.offsetWidth; ann.classList.add('pop');
        UI.lastHud.ann = match.announce.text;
      }
      ann.style.opacity = '1';
    } else {
      ann.style.opacity = '0';
      UI.lastHud.ann = '';
    }
    // Combo counter.
    var combo = $('combo');
    if (match.combo.t > 0 && match.combo.hits >= 2) {
      combo.textContent = match.combo.hits + ' HITS  ·  ' + match.combo.dmg + ' DMG';
      combo.style.opacity = '1';
    } else combo.style.opacity = '0';
    // Training toolbar.
    $('training-toolbar').style.display = match.mode === 'training' ? 'flex' : 'none';
    if (match.mode === 'training') {
      setText($('tb-dummy'), 'DUMMY: ' + match.dummyMode, 'tbd');
      setText($('tb-meter'), 'METER: ' + (match.meterMode === 'AUTO' ? 'ON' : 'OFF'), 'tbm');
      setText($('tb-hitbox'), 'HITBOX: ' + (match.showHitboxes ? 'ON' : 'OFF'), 'tbh');
    }
    // Skill bar.
    UI.updateSkillBar(match);
  };

  UI.updateSkillBar = function (match) {
    var p1 = match.p1;
    var defs = [
      { act: 'punch', label: 'P', sub: 'PUNCH', key: 'punch', ready: true, cd: 0 },
      { act: 'kick', label: 'K', sub: 'KICK', key: 'kick', ready: true, cd: 0 },
      { act: 'launcher', label: 'L', sub: 'LAUNCH', key: 'launcher', ready: true, cd: 0 },
      { act: 'charge', label: 'H', sub: 'CHARGE', key: 'charge', ready: true, cd: 0 },
    ];
    p1.def.skills.forEach(function (sk, i) {
      defs.push({ act: 'skill' + (i + 1), label: 'S' + (i + 1), sub: sk.name, key: 'skill' + (i + 1), ready: p1.mana >= sk.mp && p1.cooldowns[i] <= 0, cd: p1.cooldowns[i], mp: sk.mp });
    });
    defs.push({ act: 'ultra', label: 'ULTRA', sub: p1.rage ? p1.def.ultra.rageName : p1.def.ultra.name, key: 'ultra', ready: p1.mana >= KC.MAX_MANA || (p1.rage && !p1.rageUltraUsed), cd: 0, ultra: true });
    var bar = $('skill-bar');
    if (bar.children.length !== defs.length) {
      bar.innerHTML = '';
      defs.forEach(function (d) {
        var b = el('button', 'skill-btn' + (d.ultra ? ' ultra-btn' : ''));
        b.type = 'button';
        b.setAttribute('data-act', d.act);
        b.appendChild(el('span', 'skill-key', ''));
        b.appendChild(el('span', 'skill-label', ''));
        b.appendChild(el('span', 'skill-sub', ''));
        b.appendChild(el('span', 'skill-cd', ''));
        bar.appendChild(b);
      });
    }
    var keys = UI.game.keys;
    for (var i = 0; i < defs.length; i++) {
      var d = defs[i], b = bar.children[i];
      b.querySelector('.skill-key').textContent = KC.keyName(keys[d.key]);
      b.querySelector('.skill-label').textContent = d.label;
      b.querySelector('.skill-sub').textContent = d.sub;
      var cd = b.querySelector('.skill-cd');
      cd.textContent = d.cd > 0 ? d.cd.toFixed(1) : (d.mp && p1.mana < d.mp ? d.mp + ' MP' : '');
      b.classList.toggle('ready', !!d.ready);
      b.classList.toggle('cooling', d.cd > 0);
      b.classList.toggle('rage-ready', !!d.ultra && p1.rage);
    }
  };

  // ---- Move list modal ----
  UI.openMoves = function (def) {
    var body = $('moves-body');
    body.innerHTML = '';
    body.appendChild(el('h3', '', def.name + ' — ' + def.title));
    body.appendChild(el('p', 'moves-desc', def.desc));
    var keys = UI.game.keys;
    function row(action, keysTxt, desc) {
      var r = el('div', 'move-row');
      r.appendChild(el('span', 'move-keys', keysTxt));
      r.appendChild(el('span', 'move-name', action));
      r.appendChild(el('span', 'move-desc', desc));
      body.appendChild(r);
    }
    row('Punch', KC.keyName(keys.punch), 'Fast jab, 5f startup. Chains into Kick.');
    row('Kick', KC.keyName(keys.kick), 'Mid-range kick. Chains into Launcher.');
    row('Launcher', KC.keyName(keys.launcher), 'Heavy uppercut. Launches the foe for juggles.');
    row('Crouch + Punch', KC.keyName(keys.down) + ' + ' + KC.keyName(keys.punch), 'Quick crouch jab.');
    row('Crouch + Kick', KC.keyName(keys.down) + ' + ' + KC.keyName(keys.kick), 'Low sweep. Must be blocked low.');
    row('Jump + Punch / Kick', KC.keyName(keys.up) + ' + ' + KC.keyName(keys.punch) + ' / ' + KC.keyName(keys.kick), 'Jump-in overhead.');
    row('Charge Mana', 'Hold ' + KC.keyName(keys.charge), '+28 MP per second. Risky: counter-hit if struck.');
    row('Guard High', 'Hold Back', 'Blocks high and mid attacks.');
    row('Guard Low', 'Hold Back + ' + KC.keyName(keys.down), 'Blocks low and mid attacks.');
    row('Dash / Backdash', 'Double-tap ' + KC.keyName(keys.left) + ' / ' + KC.keyName(keys.right), 'Burst of speed.');
    def.skills.forEach(function (sk, i) {
      row(sk.name + '  (' + sk.mp + ' MP · ' + sk.cd.toFixed(1) + 's)', KC.keyName(keys['skill' + (i + 1)]), sk.desc);
    });
    row((def.ultra ? def.ultra.name : 'ULTRA') + '  (100 MP)', KC.keyName(keys.ultra), def.ultra ? def.ultra.desc : '');
    row('Rage Ultra', KC.keyName(keys.ultra) + ' at HP < 25%', 'Free once per round while in Rage. Super armor, cinematic freeze.');
    UI.openModal('modal-moves');
  };

  // ---- Keybind modal ----
  UI.openKeys = function () {
    UI.renderKeys();
    UI.openModal('modal-keys');
  };
  UI.renderKeys = function () {
    var list = $('keys-list');
    list.innerHTML = '';
    var keys = UI.game.keys;
    Object.keys(KC.DEFAULT_KEYS).forEach(function (action) {
      var row = el('div', 'key-row');
      row.appendChild(el('span', 'key-action', KC.KEY_LABELS[action]));
      var b = el('button', 'key-btn', KC.keyName(keys[action]));
      b.type = 'button';
      b.addEventListener('click', function () {
        UI.keyCapture = action;
        b.textContent = 'PRESS A KEY…';
        b.classList.add('capturing');
      });
      row.appendChild(b);
      list.appendChild(row);
    });
    var hint = el('p', 'keys-hint', 'Click a button, then press any key. Saved automatically to this browser.');
    list.appendChild(hint);
  };
  UI.captureKey = function (code) {
    if (!UI.keyCapture) return false;
    var action = UI.keyCapture;
    UI.keyCapture = null;
    UI.game.keys[action] = code;
    KC.saveKeys(UI.game.keys);
    UI.renderKeys();
    return true;
  };

  UI.openModal = function (id) { $(id).classList.add('open'); };
  UI.closeModal = function (id) { $(id).classList.remove('open'); };
  UI.toggleSound = function () {
    var a = KC.loadAudio();
    var next = { music: !a.music, sfx: !a.sfx };
    // Toggle both together for one-button simplicity; fine for arcade.
    KC.audio.setEnabled(next.music, next.sfx);
    UI.updateSoundButton();
  };
  UI.updateSoundButton = function () {
    var a = KC.loadAudio();
    var b = $('btn-sound');
    if (b) b.textContent = (a.music || a.sfx) ? 'SOUND: ON' : 'SOUND: OFF';
  };

  // ---- Stage clear / game over ----
  UI.showStageClear = function (match) {
    setText($('stage-clear-title'), 'STAGE ' + match.stage + ' CLEAR!', 'sct');
    $('stage-clear-info').textContent =
      match.arena.name + ' conquered. Score ' + match.score.toLocaleString('en-US') +
      ' · Credits left ' + match.credits + ' · Next: ' + KC.ARENAS[match.stage].name + ' (' + KC.ARENAS[match.stage].city + ')';
    UI.showScreen('stage');
  };
  UI.showGameOver = function (match, reason) {
    var title = $('go-title');
    if (match.ladderComplete) {
      title.textContent = 'WORLD CIRCUIT CHAMPION!';
      $('go-sub').textContent = 'All 5 stages cleared. The circuit is yours, ' + match.p1.def.name + '.';
    } else if (match.mode === 'ladder') {
      if (match.retryStage) {
        title.textContent = 'STAGE FAILED';
        $('go-sub').textContent = reason || ('Credits left ' + match.credits + ' — retry this stage.');
      } else {
        title.textContent = 'GAME OVER';
        $('go-sub').textContent = reason || 'Out of credits. The circuit waits for your return.';
      }
    } else if (match.mode === 'versus') {
      title.textContent = match.matchWinner === match.p1 ? 'YOU WIN!' : 'YOU LOSE';
      $('go-sub').textContent = match.matchWinner === match.p1 ? match.p1.def.name + ' takes the bout.' : match.p2.def.name + ' takes the bout.';
    } else {
      title.textContent = 'TRAINING COMPLETE';
      $('go-sub').textContent = 'Back to the dojo anytime.';
    }
    $('go-score').textContent = match.score.toLocaleString('en-US');
    $('go-grade').textContent = 'GRADE ' + (match.grade || '—');
    var best = KC.loadBest();
    $('go-best').textContent = 'BEST ' + best.score.toLocaleString('en-US') + ' · GRADE ' + best.grade;
    $('btn-go-retry').textContent = match.mode === 'ladder' ? (match.retryStage ? 'RETRY STAGE' : 'RETRY LADDER') : match.mode === 'versus' ? 'REMATCH' : 'BACK TO DOJO';
    UI.showScreen('gameover');
  };

  KC.UI = UI;
})();
