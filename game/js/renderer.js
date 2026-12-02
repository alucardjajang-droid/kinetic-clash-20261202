// Kinetic Clash: World Circuit — renderer.js
// Canvas 2D drawing: arena backdrop + particles, illustrated sprite-frame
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

  // ---- Sprite frames ----
  // Each fighter has 8 pre-rendered illustrated poses in
  // assets/fighters/<id>/<pose>.png (transparent PNG, keyed from magenta).
  // prepareSprite measures the opaque content box and pre-renders a white
  // silhouette for the hit-flash. Only the content box is ever blitted,
  // bottom-centre anchored on the feet.
  KC.prepareSprite = function (img, wide) {
    var c = document.createElement('canvas');
    c.width = img.naturalWidth || img.width;
    c.height = img.naturalHeight || img.height;
    var g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    var box = { x: 0, y: 0, w: c.width, h: c.height };
    try {
      var d = g.getImageData(0, 0, c.width, c.height).data;
      var minx = c.width, miny = c.height, maxx = -1, maxy = -1;
      for (var y = 0; y < c.height; y++) {
        for (var x = 0; x < c.width; x++) {
          if (d[(y * c.width + x) * 4 + 3] > 12) {
            if (x < minx) minx = x;
            if (x > maxx) maxx = x;
            if (y < miny) miny = y;
            if (y > maxy) maxy = y;
          }
        }
      }
      if (maxx >= 0) box = { x: minx, y: miny, w: maxx - minx + 1, h: maxy - miny + 1 };
    } catch (e) {
      // Canvas tainted (should not happen for same-origin files): fall back
      // to the full image box.
    }
    var white = document.createElement('canvas');
    white.width = c.width;
    white.height = c.height;
    var wg = white.getContext('2d');
    wg.drawImage(img, 0, 0);
    wg.globalCompositeOperation = 'source-in';
    wg.fillStyle = '#ffffff';
    wg.fillRect(0, 0, white.width, white.height);
    return { img: img, x: box.x, y: box.y, w: box.w, h: box.h, wide: !!wide, white: white };
  };

  KC.SPRITE_POSES = ['idle', 'walk', 'punch', 'kick', 'launcher', 'guard', 'hit', 'ko'];

  // On-screen draw height (px) per pose. Standing poses are 235 px tall so
  // the sprite matches the 235 px hurtbox; the low guard stance is shorter;
  // KO is width-driven instead (lying body, ~250 px long).
  KC.POSE_HEIGHT = { idle: 235, walk: 235, punch: 235, kick: 235, launcher: 235, guard: 195, hit: 230, ko: 0 };
  KC.KO_WIDTH = 250;

  // Map a combat state (+ the move that is playing) to a sprite pose.
  KC.spritePoseFor = function (f) {
    var st = f.state;
    if (st === 'ko' || st === 'knockdown') return 'ko';
    if (st === 'hitstun' || st === 'juggled') return 'hit';
    if (st === 'block' || st === 'parry' || st === 'crouch') return 'guard';
    if (st === 'charge') return 'idle';
    if (st === 'walk' || st === 'dash') return 'walk';
    if (st === 'jump') return 'launcher';
    if (st === 'ultra') return 'launcher';
    if (st === 'attack') {
      var k = f.moveKey || '';
      if (k === 'punch' || k === 'crouchP' || k === 'airP') return 'punch';
      if (k === 'kick' || k === 'crouchK' || k === 'airK') return 'kick';
      if (k === 'launcher') return 'launcher';
      var kind = f.moveKind || 'strike';
      if (kind === 'launcher') return 'launcher';
      if (kind === 'pounce' || kind === 'ram' || kind === 'spring') return 'kick';
      if (kind === 'armor' || kind === 'parry') return 'guard';
      return 'punch';
    }
    return 'idle';
  };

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

    var pose = KC.spritePoseFor(f);
    var spr = null;
    var game = KC.game;
    if (game && game.assets && game.assets.sprites && game.assets.sprites[def.id]) {
      spr = game.assets.sprites[def.id][pose] || null;
    }
    if (spr) {
      var dh, dw, scale;
      if (spr.wide) {
        dw = KC.KO_WIDTH;
        scale = dw / spr.w;
        dh = spr.h * scale;
      } else {
        dh = KC.POSE_HEIGHT[pose] || 235;
        scale = dh / spr.h;
        dw = spr.w * scale;
      }
      // Gentle idle bob; the sprite rests on the floor (bottom = f.y).
      var bob = (pose === 'idle' || pose === 'walk') ? Math.sin(f.animT / 18) * 2 : 0;
      var img = (flash && spr.white) ? spr.white : spr.img;
      ctx.drawImage(img, spr.x, spr.y, spr.w, spr.h, -dw / 2, -dh + bob, dw, dh);
    } else {
      // Fallback if a sprite failed to load: a simple coloured silhouette
      // so the game never breaks.
      ctx.fillStyle = C.main;
      ctx.beginPath(); ctx.ellipse(0, -110, 34, 78, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.skin;
      ctx.beginPath(); ctx.arc(0, -212, 20, 0, Math.PI * 2); ctx.fill();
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
    var h = f.state === 'ko' ? 50 : (crouch ? 190 : 235);
    var top = f.state === 'ko' ? f.y - 46 : f.y - h;
    return { x: f.x - 34, y: top, w: 68, h: h };
  };
  KC.attackBox = function (f) {
    if (!f.move) return null;
    var mv = f.move;
    var reach = mv.range;
    var yTop = f.y - 210, yBot = f.y - 20;
    if (mv.height === 'low') { yTop = f.y - 70; yBot = f.y; }
    if (mv.height === 'high') { yTop = f.y - 240; yBot = f.y - 100; }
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
