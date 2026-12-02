// Kinetic Clash: World Circuit — renderer.js
// Canvas 2D drawing: arena backdrop + particles, illustrated skeletal-rig
// fighters, hit sparks, aura, camera shake/zoom and the hitbox overlay.
// One clear job: everything the eye sees inside the fight canvas.
(function () {
  'use strict';
  var KC = window.KC || (window.KC = {});
  var W = KC.W, H = KC.H, FLOOR = KC.FLOOR;

  // ---- Camera ----
  KC.camera = { shake: 0, zoom: 1, zoomTarget: 1, zoomT: 0 };
  KC.shake = function (amount) { KC.camera.shake = Math.max(KC.camera.shake, amount); };
  KC.zoomPunch = function (scale, frames) {
    KC.camera.zoomTarget = scale; KC.camera.zoomT = frames;
  };

  // ---- Particles ----
  KC.particles = [];
  KC.spawnSpark = function (x, y, color, heavy) {
    var n = heavy ? 16 : 8;
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2, sp = 2 + Math.random() * (heavy ? 9 : 5);
      KC.particles.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1, life: heavy ? 22 : 13, max: heavy ? 22 : 13, color: color, size: heavy ? 5 : 3, grav: 0.25 });
    }
  };
  KC.spawnDust = function (x, y, n) {
    for (var i = 0; i < (n || 6); i++) {
      KC.particles.push({ x: x + (Math.random() - 0.5) * 60, y: y - Math.random() * 8, vx: (Math.random() - 0.5) * 1.5, vy: -0.4 - Math.random() * 0.6, life: 26, max: 26, color: '#d6c9a8', size: 3, grav: 0 });
    }
  };
  KC.updateParticles = function () {
    for (var i = KC.particles.length - 1; i >= 0; i--) {
      var p = KC.particles[i];
      p.x += p.vx; p.y += p.vy; p.vy += p.grav; p.life--;
      if (p.life <= 0) KC.particles.splice(i, 1);
    }
  };
  KC.drawParticles = function (ctx) {
    for (var i = 0; i < KC.particles.length; i++) {
      var p = KC.particles[i];
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  // ---- Arena backdrop ----
  var ambient = [];
  KC.initArenaAmbient = function (arena) {
    ambient = [];
    var count = arena.particle === 'rain' || arena.particle === 'storm' ? 90 : 60;
    for (var i = 0; i < count; i++) {
      ambient.push({ x: Math.random() * W, y: Math.random() * H, s: 0.5 + Math.random() * 1.5, ph: Math.random() * Math.PI * 2 });
    }
  };
  KC.drawArena = function (ctx, arenaImg, arena, time) {
    // Backdrop image, cover-fit.
    if (arenaImg && arenaImg.complete && arenaImg.naturalWidth > 0) {
      var iw = arenaImg.naturalWidth, ih = arenaImg.naturalHeight;
      var scale = Math.max(W / iw, H / ih);
      var dw = iw * scale, dh = ih * scale;
      ctx.drawImage(arenaImg, (W - dw) / 2, (H - dh) / 2, dw, dh);
    } else {
      var g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#1e293b'); g.addColorStop(1, '#0f172a');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    // Fog tint + floor band for readability.
    ctx.fillStyle = arena.fog; ctx.fillRect(0, 0, W, H);
    var fg = ctx.createLinearGradient(0, FLOOR - 90, 0, H);
    fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = fg; ctx.fillRect(0, FLOOR - 90, W, H - FLOOR + 90);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, FLOOR); ctx.lineTo(W, FLOOR); ctx.stroke();

    // Ambient particles per arena.
    ctx.save();
    if (arena.particle === 'rain' || arena.particle === 'storm') {
      ctx.strokeStyle = 'rgba(180,220,255,0.5)'; ctx.lineWidth = 1.5;
      for (var i = 0; i < ambient.length; i++) {
        var r = ambient[i];
        r.y += 9 * r.s; r.x -= 3 * r.s;
        if (r.y > H) { r.y = -10; r.x = Math.random() * (W + 100); }
        ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - 6, r.y + 16); ctx.stroke();
      }
      if (arena.particle === 'storm' && Math.random() < 0.012) {
        ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(0, 0, W, H);
      }
    } else if (arena.particle === 'dust') {
      ctx.fillStyle = 'rgba(245,200,120,0.55)';
      for (var j = 0; j < ambient.length; j++) {
        var d = ambient[j];
        d.x += Math.sin(time / 900 + d.ph) * 0.4; d.y -= 0.25 * d.s;
        if (d.y < 0) { d.y = H; d.x = Math.random() * W; }
        ctx.beginPath(); ctx.arc(d.x, d.y, d.s * 1.6, 0, Math.PI * 2); ctx.fill();
      }
    } else if (arena.particle === 'city') {
      for (var k = 0; k < ambient.length; k++) {
        var c = ambient[k];
        var tw = 0.35 + 0.65 * Math.abs(Math.sin(time / 700 + c.ph));
        ctx.globalAlpha = tw;
        ctx.fillStyle = k % 3 === 0 ? '#fde68a' : '#e0e7ff';
        ctx.fillRect(c.x, c.y, 2.5, 2.5);
      }
      ctx.globalAlpha = 1;
    } else if (arena.particle === 'stars') {
      for (var m = 0; m < ambient.length; m++) {
        var s = ambient[m];
        var tw2 = 0.3 + 0.7 * Math.abs(Math.sin(time / 800 + s.ph));
        ctx.globalAlpha = tw2;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(s.x, s.y, s.s, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  };

  // ---- Skeletal rig ----
  // Pose joints are computed in fighter-local space (dir applied by caller via ctx transform).
  function poseJoints(f) {
    var t = f.stateT;
    var idle = Math.sin(f.animT / 18) * 2;
    var j = {
      hipY: -96, shoulderY: -172, headY: -204, lean: 0,
      footF: { x: 24, y: 0 }, footB: { x: -24, y: 0 },
      kneeF: { x: 18, y: -48 }, kneeB: { x: -18, y: -48 },
      handF: { x: 26, y: -120 }, handB: { x: -22, y: -118 },
      elbowF: { x: 30, y: -150 }, elbowB: { x: -28, y: -148 },
      armReach: 0,
    };
    if (f.state === 'crouch' || f.crouch) {
      j.hipY = -68; j.shoulderY = -138; j.headY = -168; j.lean = 8;
      j.footF = { x: 30, y: 0 }; j.footB = { x: -26, y: 0 };
      j.kneeF = { x: 34, y: -34 }; j.kneeB = { x: -16, y: -36 };
      j.handF = { x: 24, y: -96 }; j.handB = { x: -20, y: -94 };
    } else if (f.state === 'walk') {
      var sw = Math.sin(f.animT / 7) * 14;
      j.footF = { x: 24 + sw, y: -Math.max(0, Math.cos(f.animT / 7)) * 6 };
      j.footB = { x: -24 - sw, y: -Math.max(0, -Math.cos(f.animT / 7)) * 6 };
      j.handF = { x: 26 - sw * 0.5, y: -120 }; j.handB = { x: -22 + sw * 0.5, y: -118 };
      j.hipY = -96 + idle * 0.4;
    } else if (f.state === 'jump' || f.airborne) {
      j.footF = { x: 20, y: -34 }; j.footB = { x: -18, y: -26 };
      j.kneeF = { x: 26, y: -60 }; j.kneeB = { x: -14, y: -56 };
      j.handF = { x: 30, y: -150 }; j.handB = { x: -26, y: -146 };
      j.hipY = -92;
    } else {
      j.hipY = -96 + idle; j.shoulderY = -172 + idle; j.headY = -204 + idle;
    }
    if (f.state === 'block') {
      j.handF = { x: 34, y: -168 }; j.handB = { x: 30, y: -140 };
      j.elbowF = { x: 26, y: -150 }; j.elbowB = { x: 20, y: -128 };
      j.lean = -6;
    }
    if (f.state === 'hitstun' || f.state === 'juggled') {
      j.lean = -16;
      j.handF = { x: 10, y: -190 }; j.handB = { x: -30, y: -186 };
      j.headY -= 6;
    }
    if (f.state === 'charge') {
      j.lean = 6; j.hipY = -88;
      j.handF = { x: 6, y: -130 }; j.handB = { x: -14, y: -128 };
    }
    if (f.state === 'parry') {
      j.handF = { x: 30, y: -150 }; j.handB = { x: 28, y: -128 };
      j.elbowF = { x: 18, y: -150 }; j.elbowB = { x: 16, y: -130 };
    }
    // Attack poses by move kind + phase.
    if (f.state === 'attack' && f.move) {
      var mv = f.move, phase = t < mv.startup ? 0 : (t < mv.startup + mv.active ? 1 : 2);
      var ext = phase === 1 ? 1 : (phase === 0 ? 0.35 : 0.15);
      var kind = f.moveKind || 'strike';
      if (kind === 'strike' || kind === 'dashstrike' || kind === 'launcher') {
        if (mv.height === 'low') {
          j.footF = { x: 26 + 66 * ext, y: -8 }; j.kneeF = { x: 34, y: -40 };
          j.lean = 10;
        } else if (kind === 'launcher') {
          j.handF = { x: 30 + 30 * ext, y: -196 - 26 * ext }; j.elbowF = { x: 34, y: -168 };
          j.lean = -10; j.hipY = -100;
        } else {
          j.handF = { x: 28 + 62 * ext, y: -142 }; j.elbowF = { x: 36, y: -150 };
          j.lean = 10; j.armReach = ext;
        }
      } else if (kind === 'projectile' || kind === 'breath' || kind === 'vortex') {
        j.handF = { x: 30 + 40 * ext, y: -150 }; j.handB = { x: 28 + 40 * ext, y: -132 };
        j.lean = 8;
      } else if (kind === 'pounce' || kind === 'ram') {
        j.lean = 14; j.footF = { x: 30, y: -20 }; j.handF = { x: 34, y: -160 };
      } else if (kind === 'armor') {
        j.handF = { x: 44, y: -150 }; j.handB = { x: -44, y: -150 }; j.lean = -8;
      } else if (kind === 'trap' || kind === 'spring') {
        j.hipY = -70; j.handF = { x: 40, y: -60 }; j.lean = 12;
        if (kind === 'spring') { j.footF = { x: 26 + 90 * ext, y: -10 }; j.kneeF = { x: 40, y: -40 }; }
      } else if (kind === 'toss') {
        j.handF = { x: 34, y: -190 - 20 * ext }; j.lean = -8;
      }
    }
    if (f.state === 'ko') {
      j.hipY = -20; j.shoulderY = -24; j.headY = -22; j.lean = 0;
      j.footF = { x: 70, y: -6 }; j.footB = { x: 60, y: -14 };
      j.kneeF = { x: 40, y: -12 }; j.kneeB = { x: 34, y: -16 };
      j.handF = { x: -50, y: -10 }; j.handB = { x: -70, y: -6 };
    }
    return j;
  }

  function limb(ctx, x1, y1, x2, y2, w, color) {
    ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }

  KC.drawFighter = function (ctx, f, time) {
    var def = f.def, C = def.colors;
    var flash = f.flash > 0;
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.dir, 1);
    if (f.state === 'ko') { /* lying: drawn flat, no mirror needed */ }
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(0, 2, 62, 10, 0, 0, Math.PI * 2); ctx.fill();

    // Rage / charge aura.
    if (f.rage || f.state === 'charge') {
      var pulse = 0.5 + 0.3 * Math.sin(time / 90);
      var aura = ctx.createRadialGradient(0, -110, 10, 0, -110, 150);
      var ac = f.state === 'charge' ? C.glow : '#ef4444';
      aura.addColorStop(0, ac); aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = f.state === 'charge' ? 0.35 + pulse * 0.2 : 0.3 + pulse * 0.25;
      ctx.fillStyle = aura;
      ctx.beginPath(); ctx.arc(0, -110, 150, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      if (f.rage) {
        ctx.fillStyle = '#ef4444';
        for (var fi = 0; fi < 5; fi++) {
          var fx = -50 + fi * 25 + Math.sin(time / 120 + fi * 2) * 6;
          var fh = 18 + 10 * Math.abs(Math.sin(time / 100 + fi));
          ctx.beginPath();
          ctx.moveTo(fx - 8, -8); ctx.lineTo(fx, -8 - fh); ctx.lineTo(fx + 8, -8); ctx.closePath(); ctx.fill();
        }
      }
    }

    var j = poseJoints(f);
    var hip = { x: 0, y: j.hipY };
    var shoulder = { x: j.lean, y: j.shoulderY };
    var head = { x: j.lean * 1.4, y: j.headY };
    var white = flash ? '#ffffff' : null;
    var main = white || C.main, dark = white || C.dark, accent = white || C.accent, skin = white || C.skin;

    // Back leg + arm first.
    limb(ctx, hip.x, hip.y, j.kneeB.x, j.kneeB.y, 15, dark);
    limb(ctx, j.kneeB.x, j.kneeB.y, j.footB.x, j.footB.y, 13, dark);
    limb(ctx, shoulder.x, shoulder.y, j.elbowB.x, j.elbowB.y, 13, dark);
    limb(ctx, j.elbowB.x, j.elbowB.y, j.handB.x, j.handB.y, 11, skin);
    // Torso.
    limb(ctx, hip.x, hip.y, shoulder.x, shoulder.y, 34, main);
    // Belt / trim.
    ctx.strokeStyle = white || C.trim; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(hip.x - 16, hip.y + 2); ctx.lineTo(hip.x + 16, hip.y + 2); ctx.stroke();
    // Chest emblem.
    ctx.fillStyle = accent;
    ctx.beginPath(); ctx.arc(shoulder.x, shoulder.y + 16, 7, 0, Math.PI * 2); ctx.fill();
    // Front leg + arm.
    limb(ctx, hip.x, hip.y, j.kneeF.x, j.kneeF.y, 16, main);
    limb(ctx, j.kneeF.x, j.kneeF.y, j.footF.x, j.footF.y, 14, accent);
    limb(ctx, shoulder.x, shoulder.y, j.elbowF.x, j.elbowF.y, 14, main);
    limb(ctx, j.elbowF.x, j.elbowF.y, j.handF.x, j.handF.y, 12, skin);
    // Gloves / bionic hand glow.
    ctx.fillStyle = white || C.glow;
    ctx.beginPath(); ctx.arc(j.handF.x, j.handF.y, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(j.handB.x, j.handB.y, 8, 0, Math.PI * 2); ctx.fill();

    // Head.
    ctx.fillStyle = skin;
    ctx.beginPath(); ctx.arc(head.x, head.y, 21, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(head.x, head.y, 21, 0, Math.PI * 2); ctx.stroke();
    // Eyes (fierce).
    ctx.fillStyle = '#111827';
    ctx.fillRect(head.x + 4, head.y - 5, 7, 3);
    // Prop / silhouette per fighter.
    ctx.fillStyle = white || C.dark;
    if (def.prop === 'gauntlet') {
      ctx.beginPath(); ctx.moveTo(head.x - 20, head.y - 8); ctx.lineTo(head.x - 2, head.y - 30); ctx.lineTo(head.x + 14, head.y - 26); ctx.lineTo(head.x + 20, head.y - 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = accent; ctx.fillRect(head.x - 20, head.y - 12, 40, 4);
    } else if (def.prop === 'bionic') {
      ctx.beginPath(); ctx.moveTo(head.x - 18, head.y - 10);
      for (var s = 0; s < 5; s++) ctx.lineTo(head.x - 16 + s * 8, head.y - 34 - (s % 2) * 8);
      ctx.lineTo(head.x + 18, head.y - 10); ctx.closePath(); ctx.fill();
    } else if (def.prop === 'ribbon') {
      ctx.strokeStyle = white || C.accent; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(head.x - 18, head.y - 14);
      ctx.quadraticCurveTo(head.x - 44, head.y - 30 + Math.sin(time / 200) * 6, head.x - 58, head.y - 6);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(head.x, head.y - 16, 20, Math.PI, 0); ctx.fillStyle = white || C.main; ctx.fill();
    } else if (def.prop === 'wok') {
      ctx.fillStyle = white || '#111827';
      ctx.beginPath(); ctx.arc(head.x - 4, head.y - 18, 16, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = white || '#f8fafc';
      ctx.fillRect(head.x - 20, head.y - 22, 34, 6);
      // Wok on the back shoulder.
      ctx.fillStyle = white || '#1f2937';
      ctx.beginPath(); ctx.ellipse(shoulder.x - 34, shoulder.y + 6, 26, 20, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = white || C.accent; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(shoulder.x - 34, shoulder.y + 6, 26, 20, -0.4, 0, Math.PI * 2); ctx.stroke();
    } else if (def.prop === 'goggles') {
      ctx.fillStyle = white || C.accent;
      ctx.beginPath(); ctx.arc(head.x + 2, head.y - 6, 8, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(head.x + 18, head.y - 6, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.beginPath(); ctx.arc(head.x + 2, head.y - 6, 4, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(head.x + 18, head.y - 6, 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = white || '#e5e7eb';
      ctx.beginPath(); ctx.moveTo(head.x - 20, head.y - 12);
      for (var g2 = 0; g2 < 4; g2++) ctx.lineTo(head.x - 14 + g2 * 10, head.y - 30 - (g2 % 2) * 7);
      ctx.lineTo(head.x + 20, head.y - 12); ctx.closePath(); ctx.fill();
    } else if (def.prop === 'cat') {
      ctx.fillStyle = white || C.main;
      ctx.beginPath(); ctx.moveTo(head.x - 18, head.y - 14); ctx.lineTo(head.x - 12, head.y - 36); ctx.lineTo(head.x - 2, head.y - 18); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(head.x + 4, head.y - 18); ctx.lineTo(head.x + 12, head.y - 36); ctx.lineTo(head.x + 18, head.y - 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = white || '#111827';
      ctx.fillRect(head.x + 2, head.y - 8, 16, 5);
      // Tail.
      ctx.strokeStyle = white || C.main; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hip.x - 14, hip.y + 6);
      ctx.quadraticCurveTo(hip.x - 60, hip.y - 10 + Math.sin(time / 160) * 10, hip.x - 52, hip.y - 60);
      ctx.stroke();
      // Belt.
      ctx.fillStyle = white || C.accent; ctx.fillRect(hip.x - 18, hip.y - 4, 36, 8);
    }
    ctx.restore();
  };

  // ---- Hitbox overlay (training) ----
  KC.drawHitboxes = function (ctx, fighters, projectiles) {
    ctx.save();
    ctx.lineWidth = 2;
    fighters.forEach(function (f) {
      var hb = KC.hurtBox(f);
      ctx.strokeStyle = '#22c55e';
      ctx.strokeRect(hb.x, hb.y, hb.w, hb.h);
      ctx.fillStyle = 'rgba(34,197,94,0.15)';
      ctx.fillRect(hb.x, hb.y, hb.w, hb.h);
      if (f.state === 'attack' && f.move) {
        var ab = KC.attackBox(f);
        if (ab) {
          ctx.strokeStyle = '#ef4444';
          ctx.strokeRect(ab.x, ab.y, ab.w, ab.h);
          ctx.fillStyle = 'rgba(239,68,68,0.25)';
          ctx.fillRect(ab.x, ab.y, ab.w, ab.h);
        }
      }
    });
    (projectiles || []).forEach(function (p) {
      ctx.strokeStyle = '#ef4444';
      ctx.strokeRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    });
    ctx.restore();
  };

  // Hurtbox / attack box in world space (shared with combat.js).
  KC.hurtBox = function (f) {
    var crouch = f.crouch || f.state === 'crouch';
    var h = f.state === 'ko' ? 50 : (crouch ? 150 : 215);
    var top = f.state === 'ko' ? f.y - 46 : f.y - h;
    return { x: f.x - 34, y: top, w: 68, h: h };
  };
  KC.attackBox = function (f) {
    if (!f.move) return null;
    var mv = f.move;
    var reach = mv.range;
    var yTop = f.y - 190, yBot = f.y - 20;
    if (mv.height === 'low') { yTop = f.y - 70; yBot = f.y; }
    if (mv.height === 'high') { yTop = f.y - 215; yBot = f.y - 90; }
    var x0 = f.dir === 1 ? f.x + 10 : f.x - 10 - reach;
    return { x: x0, y: yTop, w: reach, h: yBot - yTop };
  };

  // ---- Full fight frame ----
  KC.drawFight = function (ctx, match, time) {
    ctx.save();
    var cam = KC.camera;
    if (cam.zoomT > 0) { cam.zoomT--; if (cam.zoomT === 0) cam.zoomTarget = 1; }
    cam.zoom += (cam.zoomTarget - cam.zoom) * 0.15;
    var zx = W / 2, zy = H / 2;
    ctx.translate(zx, zy); ctx.scale(cam.zoom, cam.zoom); ctx.translate(-zx, -zy);
    if (cam.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * cam.shake, (Math.random() - 0.5) * cam.shake);
      cam.shake *= 0.86;
    }
    KC.drawArena(ctx, match.arenaImg, match.arena, time);
    // Traps on the floor.
    (match.traps || []).forEach(function (tr) {
      ctx.fillStyle = tr.def.colors.accent;
      ctx.beginPath(); ctx.arc(tr.x, FLOOR - 8, 12 + Math.sin(time / 150) * 2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(tr.x, FLOOR - 8, 16, 0, Math.PI * 2); ctx.stroke();
    });
    // Projectiles.
    (match.projectiles || []).forEach(function (p) {
      var pg = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.r + 10);
      pg.addColorStop(0, '#ffffff'); pg.addColorStop(0.4, p.color); pg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pg;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    });
    // Fighters: farther one first (both same plane; draw P2 first).
    KC.drawFighter(ctx, match.p2, time);
    KC.drawFighter(ctx, match.p1, time);
    KC.drawParticles(ctx);
    if (match.showHitboxes) KC.drawHitboxes(ctx, [match.p1, match.p2], match.projectiles);
    ctx.restore();
  };
})();
