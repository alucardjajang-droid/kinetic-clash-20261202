// Kinetic Clash: World Circuit — ai.js
// CPU opponent: 3 difficulty levels + boss scaling, and the Training Dojo
// dummy controller (STAND / GUARD / JUMP / CPU).
// One clear job: produce the same input object a keyboard would.
(function () {
  'use strict';
  var KC = window.KC || (window.KC = {});

  var LEVELS = {
    easy:   { react: 26, aggro: 0.35, block: 0.15, skill: 0.10, combo: 0.25, jump: 0.05, walkErr: 0.25 },
    normal: { react: 17, aggro: 0.55, block: 0.30, skill: 0.25, combo: 0.45, jump: 0.10, walkErr: 0.12 },
    hard:   { react: 11, aggro: 0.75, block: 0.45, skill: 0.40, combo: 0.65, jump: 0.15, walkErr: 0.05 },
    boss:   { react: 8,  aggro: 0.85, block: 0.55, skill: 0.55, combo: 0.80, jump: 0.18, walkErr: 0.02 },
  };

  function blankInput() {
    return {
      left: false, right: false, up: false, down: false, charge: false,
      punch: false, kick: false, launcher: false,
      skill1: false, skill2: false, skill3: false, skill4: false, ultra: false,
      pressedLeft: false, pressedRight: false, pressedUp: false,
      pressedPunch: false, pressedKick: false, pressedLauncher: false,
      pressedSkill1: false, pressedSkill2: false, pressedSkill3: false, pressedSkill4: false,
      pressedUltra: false,
    };
  }

  // Per-fighter AI brain, kept on the match so it survives rounds.
  KC.aiBrain = function (level) {
    return {
      level: level,
      params: LEVELS[level] || LEVELS.normal,
      thinkT: 0,
      plan: 'approach',
      planT: 0,
      lastX: 0,
    };
  };

  // Decide one tick of CPU input for `me` against `foe`.
  KC.aiInput = function (match, me, foe, brain) {
    var input = blankInput();
    var P = brain.params;
    var rng = match.rng;
    var dist = Math.abs(foe.x - me.x);
    var towardRight = foe.x > me.x;
    var busy = me.state === 'attack' || me.state === 'hitstun' || me.state === 'juggled' ||
      me.state === 'knockdown' || me.state === 'ko' || me.state === 'ultra' || me.state === 'dash';

    brain.thinkT--;
    if (brain.thinkT <= 0) {
      brain.thinkT = P.react + Math.floor(rng() * 8);
      // Pick a plan by distance and state.
      var roll = rng();
      if (foe.state === 'attack' && roll < P.block + 0.15) brain.plan = 'block';
      else if (dist > 260 && roll < 0.35) brain.plan = 'approach';
      else if (dist > 150 && roll < P.aggro) brain.plan = 'approach';
      else if (dist <= 150 && roll < P.aggro) brain.plan = 'attack';
      else if (roll < 0.12) brain.plan = 'retreat';
      else if (roll < 0.12 + P.jump) brain.plan = 'jumpin';
      else if (me.mana > 60 && roll < 0.2) brain.plan = 'charge';
      else brain.plan = 'approach';
      brain.planT = 20 + Math.floor(rng() * 30);
    }
    brain.planT--;
    if (brain.planT <= 0) brain.thinkT = 0;

    if (busy) return input;

    // Execute the plan.
    if (brain.plan === 'block') {
      if (towardRight) input.left = true; else input.right = true;
      if (rng() < 0.3) input.down = true; // low guard mix
      return input;
    }
    if (brain.plan === 'retreat') {
      if (towardRight) input.left = true; else input.right = true;
      return input;
    }
    if (brain.plan === 'charge') {
      input.charge = true;
      return input;
    }
    if (brain.plan === 'jumpin') {
      if (!me.airborne) input.pressedUp = true;
      if (towardRight) input.right = true; else input.left = true;
      if (me.airborne && dist < 140 && rng() < 0.4) input.pressedKick = true;
      return input;
    }
    // approach / attack
    if (dist > 110) {
      if (towardRight) input.right = true; else input.left = true;
      if (rng() < P.walkErr) { input.right = !input.right; input.left = !input.left; }
      // Long-range skill to close distance.
      if (dist > 200 && rng() < P.skill * 0.2) {
        var sk = pickSkill(me, rng, [1, 2]); // dash-type skills
        if (sk >= 0) pressSkill(input, sk);
      }
      return input;
    }
    // In range: strike.
    var r = rng();
    if (me.mana >= KC.MAX_MANA && r < 0.25) { input.pressedUltra = true; return input; }
    if (r < P.skill) {
      var s2 = pickSkill(me, rng, [0, 1, 2, 3]);
      if (s2 >= 0) { pressSkill(input, s2); return input; }
    }
    if (foe.airborne && r < 0.5) { input.pressedLauncher = true; return input; }
    // Chain: P -> K -> L, or single hits by combo chance.
    if (me.state === 'attack') {
      if (rng() < P.combo) {
        if (me.moveKind === 'strike' && me.move && me.move.damage <= 40) input.pressedKick = true;
        else if (rng() < 0.4) input.pressedLauncher = true;
      }
      return input;
    }
    if (r < 0.45) input.pressedPunch = true;
    else if (r < 0.75) input.pressedKick = true;
    else if (r < 0.85) input.pressedLauncher = true;
    else if (me.mana > 40) { var s3 = pickSkill(me, rng, [0, 2]); if (s3 >= 0) pressSkill(input, s3); }
    return input;
  };

  function pressSkill(input, idx) {
    input['pressedSkill' + (idx + 1)] = true;
    input['skill' + (idx + 1)] = true;
  }

  // Pick a ready, affordable skill from the preferred indices.
  function pickSkill(me, rng, prefer) {
    var ready = [];
    for (var i = 0; i < prefer.length; i++) {
      var idx = prefer[i];
      var sk = me.def.skills[idx];
      if (sk && me.mana >= sk.mp && me.cooldowns[idx] <= 0) ready.push(idx);
    }
    if (ready.length === 0) return -1;
    return ready[Math.floor(rng() * ready.length)];
  }

  // ---- Training dummy ----
  // Returns input for the dummy fighter by mode: STAND / GUARD / JUMP / CPU.
  KC.dummyInput = function (match, dummy, player, mode, brain) {
    var input = blankInput();
    var towardRight = player.x > dummy.x;
    if (mode === 'GUARD') {
      if (towardRight) input.left = true; else input.right = true;
      return input;
    }
    if (mode === 'JUMP') {
      if (!dummy.airborne && match.tick % 90 < 3) input.pressedUp = true;
      return input;
    }
    if (mode === 'CPU') {
      return KC.aiInput(match, dummy, player, brain);
    }
    return input; // STAND: do nothing
  };

  KC.blankInput = blankInput;
})();
