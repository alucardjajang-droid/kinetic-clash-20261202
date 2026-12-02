// Kinetic Clash: World Circuit — combat.js
// Fixed-timestep (60 Hz) combat engine: physics, hitboxes, guard, juggle,
// mana/charge, skills, Rage Mode, Ultra, rounds, score and credits.
// One clear job: the rules. It never touches the DOM.
(function () {
  'use strict';
  var KC = window.KC || (window.KC = {});
  var W = KC.W, FLOOR = KC.FLOOR, GRAV = KC.GRAVITY;

  // ---- Fighter runtime state ----
  KC.createFighter = function (def, x, dir) {
    return {
      def: def, x: x, y: FLOOR, vx: 0, vy: 0, dir: dir,
      hp: def.hp, maxHp: def.hp, mana: 0,
      state: 'idle', stateT: 0, move: null, moveKind: null, moveKey: null, moveHitsLeft: 0, moveHitTick: 0,
      crouch: false, airborne: false, blocking: false, charging: false,
      rage: false, rageUltraUsed: false, parry: false, armor: 0,
      cooldowns: [0, 0, 0, 0], roundsWon: 0,
      comboHits: 0, comboTimer: 0, maxCombo: 0,
      juggleHits: 0, gravityScale: 1,
      hitstun: 0, blockstun: 0, invuln: 0, flash: 0, animT: 0,
      dashT: 0, dashDir: 0, lastTap: { left: -99, right: -99 }, tapCount: { left: 0, right: 0 },
      ultraT: 0, ultraHits: 0, vortexT: 0,
      walkSpeed: KC.WALK_SPEED * (0.85 + def.speed / 400),
    };
  };

  // ---- Match ----
  KC.createMatch = function (opts) {
    var p1def = KC.fighterById(opts.p1);
    var p2def = KC.fighterById(opts.p2);
    var match = {
      mode: opts.mode || 'versus',
      stage: opts.stage || 1,
      stageTotal: opts.stageTotal || 5,
      arena: KC.ARENAS[opts.arena || 0],
      arenaImg: opts.arenaImg || null,
      difficulty: opts.difficulty || 'normal',
      boss: !!opts.boss,
      p1: KC.createFighter(p1def, 420, 1),
      p2: KC.createFighter(p2def, 860, -1),
      timer: KC.ROUND_TIME * 60,
      timerInfinite: opts.mode === 'training',
      round: 1, roundsToWin: 2,
      phase: 'intro', phaseT: 0,
      score: opts.score || 0, credits: (opts.credits !== undefined ? opts.credits : 3),
      projectiles: [], traps: [],
      hitstop: 0, timeScale: 1, slowmoT: 0,
      announce: { text: 'ROUND 1', t: 0 },
      combo: { hits: 0, dmg: 0, t: 0 },
      winner: null, perfect: false, grade: null,
      showHitboxes: false, dummyMode: 'STAND', meterMode: 'NORMAL',
      seed: opts.seed || 7, rng: KC.rng(opts.seed || 7),
      over: false, stageClear: false, ladderComplete: false,
      timeLeft: KC.ROUND_TIME,
    };
    if (match.boss) { match.p2.maxHp = Math.round(p2def.hp * 1.15); match.p2.hp = match.p2.maxHp; }
    return match;
  };

  KC.resetRound = function (match) {
    match.p1 = KC.createFighter(match.p1.def, 420, 1);
    match.p2 = KC.createFighter(match.p2.def, 860, -1);
    if (match.boss) { match.p2.maxHp = Math.round(match.p2.def.hp * 1.15); match.p2.hp = match.p2.maxHp; }
    match.p1.roundsWon = match.p1RoundsWon || 0;
    match.p2.roundsWon = match.p2RoundsWon || 0;
    match.timer = KC.ROUND_TIME * 60;
    match.projectiles = []; match.traps = [];
    match.hitstop = 0; match.timeScale = 1; match.slowmoT = 0;
    match.combo = { hits: 0, dmg: 0, t: 0 };
    match.phase = 'intro'; match.phaseT = 0;
    match.announce = { text: 'ROUND ' + match.round, t: 0 };
    KC.audio.round();
  };

  function setAnnounce(match, text, dur) {
    match.announce = { text: text, t: dur || 70 };
    if (text === 'K.O.!' || text === 'FIGHT!' || text.indexOf('ROUND') === 0) KC.audio.announce(text);
  }

  // ---- Move start ----
  function startMove(f, move, kind, skillIndex) {
    f.move = move; f.moveKind = kind; f.state = 'attack'; f.stateT = 0;
    f.moveHitsLeft = move.hits || 1;
    f.moveHitTick = 0;
    f.skillIndex = (skillIndex === undefined ? -1 : skillIndex);
    if (kind === 'dashstrike' || kind === 'ram') { f.vx = f.dir * 13; f.dashT = 10; }
    if (kind === 'pounce') { f.vy = -13; f.vx = f.dir * 9; f.airborne = true; }
    if (kind === 'parry') { f.parry = true; }
    if (kind === 'armor') { f.armor = 30; }
    if (kind === 'vortex') { f.vortexT = move.active; }
    KC.audio.whoosh();
  }

  function startUltra(f) {
    f.state = 'ultra'; f.stateT = 0; f.ultraT = 0; f.ultraHits = 0;
    f.invuln = 90;
    KC.audio.ultra();
    KC.zoomPunch(1.18, 40);
  }

  // ---- Hit resolution ----
  function guarding(f, foe) {
    // Holding away from the foe while grounded and not attacking.
    if (f.state !== 'idle' && f.state !== 'walk' && f.state !== 'crouch' && f.state !== 'block') return null;
    var away = (foe.x > f.x && f.holdingLeft) || (foe.x < f.x && f.holdingRight);
    if (!away) return null;
    return f.crouch ? 'low' : 'high';
  }

  function resolveHit(match, atk, def, move, opts) {
    opts = opts || {};
    if (def.invuln > 0 || def.state === 'ko') return false;
    if (def.state === 'parry' && def.parry && !opts.unblockable) {
      // Parry counter: attacker eats a heavy stun, parry user answers.
      def.parry = false;
      atk.state = 'hitstun'; atk.stateT = 0; atk.hitstun = 40; atk.vx = -atk.dir * 4;
      applyDamage(match, def, atk, { damage: 110, launch: 8, hitstop: 9, height: 'mid' }, { counter: true });
      setAnnounce(match, 'COUNTER!', 50);
      return true;
    }
    var guard = guarding(def, atk);
    var blocked = false;
    if (guard && !opts.unblockable) {
      if (move.height === 'low' && guard === 'low') blocked = true;
      if ((move.height === 'mid' || move.height === 'high') && guard === 'high') blocked = true;
      if (move.height === 'mid' && guard === 'low') blocked = true; // low guard blocks mid
      if (opts.overhead && guard === 'low') blocked = false;
    }
    if (def.armor > 0 && !opts.unblockable) {
      def.armor = 0;
      KC.spawnSpark(def.x, def.y - 120, '#fbbf24', false);
      return false; // armored through, no damage
    }
    var rageMult = atk.rage ? KC.RAGE_DMG : 1;
    var scale = KC.powerScale(atk.def);
    var dmg = Math.round(move.damage * scale * rageMult);
    if (def.airborne || def.state === 'juggled') {
      // Juggle damage scaling, floor 35%.
      def.juggleHits++;
      var js = Math.max(0.35, 1 - 0.13 * (def.juggleHits - 1));
      dmg = Math.round(dmg * js);
      def.gravityScale = 1 + 0.18 * def.juggleHits;
    } else {
      def.juggleHits = 0; def.gravityScale = 1;
    }
    if (blocked) {
      var chip = (move.kind === 'skill' || opts.ultra) ? Math.round(dmg * 0.1) : 0;
      def.hp = Math.max(1, def.hp - chip);
      def.state = 'block'; def.stateT = 0; def.blockstun = move.height === 'low' ? 12 : 10;
      def.vx = (def.x < atk.x ? -1 : 1) * (move.push || 4);
      KC.spawnSpark(def.x + (def.x < atk.x ? 30 : -30) * def.dir, def.y - 130, '#93c5fd', false);
      KC.audio.block();
      return true;
    }
    // Clean hit.
    applyDamage(match, atk, def, move, opts, dmg);
    return true;
  }

  function applyDamage(match, atk, def, move, opts, dmg) {
    if (dmg === undefined) dmg = Math.round(move.damage * KC.powerScale(atk.def) * (atk.rage ? KC.RAGE_DMG : 1));
    def.hp = Math.max(0, def.hp - dmg);
    def.flash = 6;
    def.vx = (def.x < atk.x ? -1 : 1) * (move.push || 5);
    // Combo tracking on the attacker.
    atk.comboHits++;
    atk.comboTimer = 90;
    if (atk.comboHits > atk.maxCombo) atk.maxCombo = atk.comboHits;
    match.combo.hits = atk.comboHits;
    match.combo.dmg += dmg;
    match.combo.t = 90;
    // Score counts only the human player's damage.
    if (atk === match.p1) match.score += dmg * 2 + (atk.comboHits > 1 ? atk.comboHits * 15 : 0);
    // Mana.
    atk.mana = Math.min(KC.MAX_MANA, atk.mana + 6);
    def.mana = Math.min(KC.MAX_MANA, def.mana + 4);
    // Hitstop + shake + spark.
    match.hitstop = Math.max(match.hitstop, move.hitstop || 3);
    KC.shake(move.launch ? 9 : 5);
    KC.spawnSpark(def.x, def.y - 130, atk.def.colors.glow, !!move.launch);
    KC.audio.hit(!!move.launch);
    if (move.launch) KC.audio.launch();
    // Launch / juggle.
    if (move.launch) {
      def.state = 'juggled'; def.stateT = 0;
      def.vy = -move.launch * (def.gravityScale > 1 ? 1 / Math.sqrt(def.gravityScale) : 1);
      def.airborne = true;
      def.vx = (def.x < atk.x ? -1 : 1) * 3;
    } else if (def.state !== 'juggled') {
      def.state = 'hitstun'; def.stateT = 0;
      def.hitstun = 10 + Math.min(14, Math.round(dmg / 6));
      def.move = null; def.moveKey = null;
    }
    if (def.hp <= 0) {
      def.hp = 0;
      def.state = 'ko'; def.stateT = 0;
      match.timeScale = 0.22; match.slowmoT = 84;
      match.koPending = true; match.koT = 0;
      setAnnounce(match, 'K.O.!', 100);
      KC.audio.ko();
      KC.zoomPunch(1.25, 60);
    }
    // Rage check.
    if (def.hp > 0 && def.hp < def.maxHp * KC.RAGE_HP && !def.rage) {
      def.rage = true;
      setAnnounce(match, def.def.name + ' RAGE!', 60);
    }
  }

  // ---- Per-fighter step ----
  function stepFighter(match, f, foe, input) {
    var mv = f.move;
    f.animT++;
    if (f.flash > 0) f.flash--;
    if (f.invuln > 0) f.invuln--;
    if (f.armor > 0) f.armor--;
    for (var ci = 0; ci < 4; ci++) if (f.cooldowns[ci] > 0) f.cooldowns[ci] -= 1 / 60;
    if (f.comboTimer > 0) { f.comboTimer--; if (f.comboTimer === 0) f.comboHits = 0; }
    if (match.combo.t > 0) match.combo.t--;

    f.holdingLeft = !!input.left;
    f.holdingRight = !!input.right;

    // Auto-face the foe when grounded and free.
    if (!f.airborne && (f.state === 'idle' || f.state === 'walk' || f.state === 'crouch' || f.state === 'block')) {
      f.dir = foe.x >= f.x ? 1 : -1;
    }

    switch (f.state) {
      case 'idle': case 'walk': case 'crouch': case 'block': {
        f.crouch = !!input.down && !f.airborne;
        f.state = f.crouch ? 'crouch' : (input.left || input.right ? 'walk' : 'idle');
        // Movement (left/right are screen-relative; back = guard).
        var away = (foe.x > f.x && input.left) || (foe.x < f.x && input.right);
        f.blocking = away && !f.crouch ? true : (away && f.crouch);
        if (input.left || input.right) {
          var toward = (foe.x > f.x && input.right) || (foe.x < f.x && input.left);
          var sp = f.walkSpeed * (toward ? 1 : 0.55);
          f.x += (input.right ? sp : -sp);
          // Double-tap dash.
          if (input.pressedLeft || input.pressedRight) {
            var key = input.pressedLeft ? 'left' : 'right';
            var now = match.tick || 0;
            if (now - f.lastTap[key] < 14) {
              f.state = 'dash'; f.stateT = 0; f.dashDir = input.pressedLeft ? -1 : 1; f.dashT = 10;
            }
            f.lastTap[key] = now;
          }
        }
        if (input.pressedUp && !f.airborne) {
          f.vy = KC.JUMP_VY; f.airborne = true; f.state = 'jump'; f.stateT = 0;
        }
        if (input.charge && !f.airborne) {
          f.state = 'charge'; f.stateT = 0; f.charging = true;
          KC.audio.charge();
        }
        // Attacks.
        if (input.pressedPunch) tryAttack(match, f, foe, f.crouch ? 'crouchP' : 'punch');
        else if (input.pressedKick) tryAttack(match, f, foe, f.crouch ? 'crouchK' : 'kick');
        else if (input.pressedLauncher) tryAttack(match, f, foe, 'launcher');
        else if (input.pressedSkill1) trySkill(match, f, foe, 0);
        else if (input.pressedSkill2) trySkill(match, f, foe, 1);
        else if (input.pressedSkill3) trySkill(match, f, foe, 2);
        else if (input.pressedSkill4) trySkill(match, f, foe, 3);
        else if (input.pressedUltra) tryUltra(match, f, foe);
        break;
      }
      case 'dash': {
        f.x += f.dashDir * KC.DASH_SPEED;
        f.stateT++;
        if (f.stateT >= f.dashT) { f.state = 'idle'; f.stateT = 0; }
        break;
      }
      case 'charge': {
        f.mana = Math.min(KC.MAX_MANA, f.mana + KC.CHARGE_RATE);
        if (!input.charge || f.mana >= KC.MAX_MANA) { f.state = 'idle'; f.stateT = 0; f.charging = false; }
        break;
      }
      case 'jump': {
        if (input.pressedPunch) tryAttack(match, f, foe, 'airP');
        else if (input.pressedKick) tryAttack(match, f, foe, 'airK');
        if (!f.airborne) { f.state = 'idle'; f.stateT = 0; }
        break;
      }
      case 'attack': {
        f.stateT++;
        var m = f.move;
        if (m && f.stateT >= m.startup && f.stateT < m.startup + m.active) {
          // Multi-hit: one hit per spread tick.
          if (f.moveHitsLeft > 0 && f.moveHitTick <= 0) {
            f.moveHitTick = Math.max(1, Math.floor(m.active / (m.hits || 1)));
            f.moveHitsLeft--;
            attemptHit(match, f, foe, m);
            if (m.kind === 'projectile' || m.kind === 'toss') spawnProjectile(match, f, m);
            if (m.kind === 'trap') placeTrap(match, f, m);
          }
          f.moveHitTick--;
        }
        if (m && f.vortexT > 0) {
          f.vortexT--;
          var dx = f.x - foe.x;
          foe.x += Math.sign(dx) * 3;
          if (Math.abs(dx) < 120 && !foe.airborne) { foe.vy = -5; foe.airborne = true; foe.state = 'juggled'; foe.stateT = 0; }
        }
        var total = m ? m.startup + m.active + m.recovery : 10;
        if (f.stateT >= total) {
          // Chain cancel window: allow next basic attack immediately.
          f.state = 'idle'; f.stateT = 0; f.move = null; f.moveKind = null; f.moveKey = null; f.parry = false;
        } else if (f.stateT >= m.startup + m.active) {
          // Recovery: chain into P/K/L.
          if (input.pressedPunch) tryAttack(match, f, foe, 'punch', true);
          else if (input.pressedKick) tryAttack(match, f, foe, 'kick', true);
          else if (input.pressedLauncher) tryAttack(match, f, foe, 'launcher', true);
        }
        break;
      }
      case 'parry': {
        f.stateT++;
        if (f.stateT >= 40) { f.state = 'idle'; f.stateT = 0; f.parry = false; }
        break;
      }
      case 'ultra': {
        f.stateT++;
        f.ultraT++;
        if (f.ultraT === 24) setAnnounce(match, f.rage ? f.def.ultra.rageName : f.def.ultra.name, 80);
        if (f.ultraT > 26 && f.ultraT % 9 === 0 && f.ultraHits < 5) {
          f.ultraHits++;
          var last = f.ultraHits === 5;
          applyDamage(match, f, foe, { damage: last ? 120 : 55, launch: last ? 16 : 0, hitstop: last ? 12 : 6, height: 'mid', push: 6 }, { ultra: true, unblockable: true });
          foe.x = f.x + f.dir * 90;
        }
        if (f.ultraT >= 80) { f.state = 'idle'; f.stateT = 0; }
        break;
      }
      case 'hitstun': {
        f.stateT++;
        if (f.stateT >= f.hitstun) { f.state = 'idle'; f.stateT = 0; }
        break;
      }
      case 'block': {
        f.stateT++;
        if (f.blockstun > 0) { f.blockstun--; }
        else if (!f.blocking) { f.state = 'idle'; f.stateT = 0; }
        break;
      }
      case 'juggled': {
        f.stateT++;
        break;
      }
      case 'knockdown': {
        f.stateT++;
        if (f.stateT >= 30) { f.state = 'idle'; f.stateT = 0; f.invuln = 30; }
        break;
      }
      case 'ko': {
        f.stateT++;
        break;
      }
    }

    // Physics.
    if (f.airborne || f.vy !== 0) {
      f.y += f.vy;
      f.vy += GRAV * (f.state === 'juggled' ? f.gravityScale : 1);
      if (f.y >= FLOOR) {
        f.y = FLOOR; f.vy = 0; f.airborne = false;
        if (f.state === 'juggled') {
          f.state = 'knockdown'; f.stateT = 0; f.juggleHits = 0; f.gravityScale = 1;
          KC.spawnDust(f.x, FLOOR, 8);
        } else if (f.state === 'jump') { f.state = 'idle'; f.stateT = 0; }
      }
    }
    if (f.dashT > 0) { f.dashT--; }
    else if (f.state !== 'attack' || f.moveKind === 'dashstrike' || f.moveKind === 'ram') {
      f.x += f.vx;
      f.vx *= 0.8;
      if (Math.abs(f.vx) < 0.1) f.vx = 0;
    }
    f.x = KC.clamp(f.x, 60, W - 60);
    // Parry stance ends when the window passes.
    if (f.state === 'parry' && f.stateT > 33) f.parry = false;
  }

  function tryAttack(match, f, foe, key, chain) {
    var mv = f.def.moves[key];
    if (!mv) return;
    if (f.airborne && key !== 'airP' && key !== 'airK') return;
    if (!f.airborne && (key === 'airP' || key === 'airK')) return;
    startMove(f, Object.assign({}, mv, { kind: 'basic' }), key === 'launcher' ? 'launcher' : 'strike');
    f.move.kind = 'basic';
    f.moveKey = key;
  }

  function trySkill(match, f, foe, idx) {
    var sk = f.def.skills[idx];
    if (!sk) return;
    if (f.mana < sk.mp || f.cooldowns[idx] > 0) {
      if (f.mana < sk.mp) setAnnounce(match, 'NOT ENOUGH MANA', 30);
      return;
    }
    f.mana -= sk.mp;
    f.cooldowns[idx] = sk.cd;
    var mv = Object.assign({}, sk, { kind: 'skill' });
    if (sk.kind === 'parry') {
      f.state = 'parry'; f.stateT = 0; f.parry = true; f.move = mv; f.moveKind = 'parry'; f.moveKey = 'skill' + idx;
      return;
    }
    startMove(f, mv, sk.kind, idx);
    f.moveKey = 'skill' + idx;
  }

  function tryUltra(match, f, foe) {
    if (f.rage && !f.rageUltraUsed) {
      f.rageUltraUsed = true;
      startUltra(f);
      return;
    }
    if (f.mana >= KC.MAX_MANA) {
      f.mana = 0;
      startUltra(f);
    } else {
      setAnnounce(match, 'NEED 100 MANA', 30);
    }
  }

  function attemptHit(match, atk, def, move) {
    var ab = KC.attackBox(atk);
    var hb = KC.hurtBox(def);
    if (!ab) return;
    var overlap = ab.x < hb.x + hb.w && ab.x + ab.w > hb.x && ab.y < hb.y + hb.h && ab.y + ab.h > hb.y;
    if (!overlap) return;
    var opts = { overhead: move.kind === 'pounce' || atk.moveKind === 'pounce' };
    resolveHit(match, atk, def, Object.assign({}, move, { kind: move.kind || 'skill' }), opts);
  }

  function spawnProjectile(match, f, move) {
    var color = f.def.colors.glow;
    match.projectiles.push({
      x: f.x + f.dir * 60, y: f.y - 140, vx: f.dir * (move.speed || 8), vy: 0,
      r: 14, damage: move.damage, owner: f, color: color, kind: move.kind,
      bounces: move.kind === 'toss' ? 1 : 0, life: 240,
    });
    KC.audio.whoosh();
  }

  function placeTrap(match, f, move) {
    match.traps.push({ x: f.x + f.dir * 90, owner: f, damage: move.damage, def: f.def, life: 600 });
  }

  // ---- Projectiles & traps ----
  function stepProjectiles(match) {
    for (var i = match.projectiles.length - 1; i >= 0; i--) {
      var p = match.projectiles[i];
      p.x += p.vx; p.y += p.vy; p.life--;
      if (p.kind === 'toss') {
        p.vy += 0.5;
        if (p.y > match.p1.y - 60 && p.bounces > 0) { p.vy = -9; p.bounces--; }
      }
      var foe = p.owner === match.p1 ? match.p2 : match.p1;
      var hb = KC.hurtBox(foe);
      if (p.x > hb.x && p.x < hb.x + hb.w && p.y > hb.y && p.y < hb.y + hb.h) {
        resolveHit(match, p.owner, foe, { damage: p.damage, height: 'mid', launch: 0, push: 6, hitstop: 4, kind: 'skill' });
        match.projectiles.splice(i, 1);
        continue;
      }
      // Projectile clash.
      for (var j = 0; j < match.projectiles.length; j++) {
        if (j === i) continue;
        var q = match.projectiles[j];
        if (q.owner !== p.owner && Math.abs(q.x - p.x) < 24 && Math.abs(q.y - p.y) < 24) {
          KC.spawnSpark((p.x + q.x) / 2, p.y, '#ffffff', true);
          match.projectiles.splice(Math.max(i, j), 1);
          match.projectiles.splice(Math.min(i, j), 1);
          i = -1; break;
        }
      }
      if (i < 0) break;
      if (p.life <= 0 || p.x < -40 || p.x > W + 40 || p.y > KC.H + 40) match.projectiles.splice(i, 1);
    }
    for (var t = match.traps.length - 1; t >= 0; t--) {
      var tr = match.traps[t];
      tr.life--;
      var foe2 = tr.owner === match.p1 ? match.p2 : match.p1;
      if (!foe2.airborne && Math.abs(foe2.x - tr.x) < 44) {
        resolveHit(match, tr.owner, foe2, { damage: tr.damage, height: 'low', launch: 13, push: 8, hitstop: 6, kind: 'skill' });
        match.traps.splice(t, 1);
        continue;
      }
      if (tr.life <= 0) match.traps.splice(t, 1);
    }
  }

  // ---- Round / match flow ----
  function endRound(match) {
    var p1 = match.p1, p2 = match.p2;
    var winner = null, loser = null;
    if (p1.hp <= 0 && p2.hp <= 0) { winner = p1.hp === p2.hp ? null : (p1.hp > p2.hp ? p1 : p2); }
    else if (p1.hp <= 0) winner = p2;
    else if (p2.hp <= 0) winner = p1;
    else winner = p1.hp >= p2.hp ? p1 : p2; // timeout
    if (!winner) { // double KO: replay the round
      match.round = match.round;
      setAnnounce(match, 'DOUBLE K.O. — REPLAY', 80);
      match.phase = 'roundEnd'; match.phaseT = 90;
      match.replayRound = true;
      return;
    }
    loser = winner === p1 ? p2 : p1;
    winner.roundsWon++;
    match.p1RoundsWon = p1.roundsWon; match.p2RoundsWon = p2.roundsWon;
    match.perfect = winner.hp === winner.maxHp && winner === p1;
    if (winner === p1) {
      match.score += 1000;
      if (match.perfect) { match.score += 500; setAnnounce(match, 'PERFECT!', 80); }
      match.score += Math.max(0, Math.round(match.timeLeft)) * 20;
      match.score += winner.maxCombo * 50;
    }
    match.winner = winner;
    match.phase = 'roundEnd'; match.phaseT = 110;
    if (winner.roundsWon >= match.roundsToWin) {
      match.matchWinner = winner;
    }
  }

  function endMatch(match) {
    match.phase = 'matchEnd'; match.phaseT = 0;
    match.over = true;
    if (match.mode === 'ladder') {
      if (match.matchWinner === match.p1) {
        if (match.stage >= match.stageTotal) {
          match.ladderComplete = true;
          match.grade = gradeFor(match.score, true);
          var best = KC.loadBest();
          if (match.score > best.score) KC.saveBest({ score: match.score, grade: match.grade, stage: match.stage });
        } else {
          match.stageClear = true;
        }
      } else {
        match.credits--;
        if (match.credits <= 0) {
          match.grade = gradeFor(match.score, false);
          var best2 = KC.loadBest();
          if (match.score > best2.score) KC.saveBest({ score: match.score, grade: match.grade, stage: match.stage });
        } else {
          // Credits remain: the player may retry this same stage.
          match.retryStage = true;
        }
      }
    } else if (match.mode === 'versus') {
      match.grade = match.matchWinner === match.p1 ? 'WIN' : 'LOSE';
    }
  }

  function gradeFor(score, complete) {
    if (complete && score >= 20000) return 'S';
    if (score >= 14000) return 'A';
    if (score >= 8000) return 'B';
    return 'C';
  }

  // ---- Main step (one 60 Hz tick) ----
  KC.stepMatch = function (match, in1, in2) {
    match.tick = (match.tick || 0) + 1;
    if (match.announce.t > 0) match.announce.t--;
    KC.updateParticles();

    if (match.phase === 'intro') {
      match.phaseT++;
      if (match.phaseT === 1) setAnnounce(match, 'ROUND ' + match.round, 70);
      if (match.phaseT === 70) setAnnounce(match, 'FIGHT!', 50);
      if (match.phaseT >= 80) { match.phase = 'fight'; match.phaseT = 0; }
      return;
    }
    if (match.phase === 'roundEnd') {
      match.phaseT--;
      // Slow-mo release.
      if (match.slowmoT > 0) {
        match.slowmoT--;
        if (match.slowmoT === 0) match.timeScale = 1;
      }
      if (match.phaseT <= 0) {
        if (match.matchWinner) { endMatch(match); return; }
        if (match.replayRound) { match.replayRound = false; KC.resetRound(match); return; }
        match.round++;
        KC.resetRound(match);
      }
      return;
    }
    if (match.phase === 'matchEnd') { match.phaseT++; return; }

    // Fight phase.
    if (match.hitstop > 0) { match.hitstop--; return; }
    // KO slow-mo: the decisive blow plays at 0.22x for ~1.4s before the round ends.
    if (match.koPending) {
      match.koT++;
      if (match.slowmoT > 0) match.slowmoT--;
      if (match.slowmoT === 0) match.timeScale = 1;
      if (match.koT < 84) {
        // Step the world at quarter speed so the KO pose and particles settle.
        if (match.tick % 4 === 0) {
          stepFighter(match, match.p1, match.p2, { left: false, right: false, up: false, down: false });
          stepFighter(match, match.p2, match.p1, { left: false, right: false, up: false, down: false });
        }
        return;
      }
      match.koPending = false;
      endRound(match);
      return;
    }

    if (!match.timerInfinite) {
      match.timer--;
      match.timeLeft = Math.max(0, match.timer / 60);
      if (match.timer <= 0) { endRound(match); return; }
    }

    // Training: dummy + meter + regen.
    if (match.mode === 'training') {
      if (match.meterMode === 'AUTO') { match.p1.mana = KC.MAX_MANA; match.p2.mana = KC.MAX_MANA; }
      if (match.combo.t <= 0 && (match.p1.hp < match.p1.maxHp || match.p2.hp < match.p2.maxHp)) {
        match.p1.hp = Math.min(match.p1.maxHp, match.p1.hp + 4);
        match.p2.hp = Math.min(match.p2.maxHp, match.p2.hp + 4);
      }
    }

    stepFighter(match, match.p1, match.p2, in1);
    stepFighter(match, match.p2, match.p1, in2);
    stepProjectiles(match);

    // Body push-apart.
    var a = match.p1, b = match.p2;
    if (!a.airborne && !b.airborne) {
      var overlap = 56 - Math.abs(a.x - b.x);
      if (overlap > 0 && Math.abs(a.y - b.y) < 40) {
        var push = overlap / 2;
        if (a.x < b.x) { a.x -= push; b.x += push; } else { a.x += push; b.x -= push; }
        a.x = KC.clamp(a.x, 60, W - 60); b.x = KC.clamp(b.x, 60, W - 60);
      }
    }

    // KO check (the slow-mo path above handles a fresh KO first).
    if (!match.koPending && (a.hp <= 0 || b.hp <= 0)) { endRound(match); }
  };

  KC.gradeFor = gradeFor;
})();
