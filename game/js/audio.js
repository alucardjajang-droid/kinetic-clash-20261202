// Kinetic Clash: World Circuit — audio.js
// All sound is synthesized live with the Web Audio API: no audio files, no network.
// One clear job: BGM per arena + hit/block/launch/KO SFX + announcer blips.
(function () {
  'use strict';
  var KC = window.KC || (window.KC = {});

  function AudioEngine() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.musicTimer = null;
    this.step = 0;
    this.bpm = 140;
    this.enabled = KC.loadAudio();
    this.noiseBuf = null;
  }

  AudioEngine.prototype.ensure = function () {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.enabled.music ? 0.16 : 0;
      this.musicGain.connect(this.master);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.enabled.sfx ? 0.5 : 0;
      this.sfxGain.connect(this.master);
      var len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      var d = this.noiseBuf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) { return false; }
  };

  AudioEngine.prototype.setEnabled = function (music, sfx) {
    this.enabled = { music: music, sfx: sfx };
    KC.saveAudio(this.enabled);
    if (this.musicGain) this.musicGain.gain.value = music ? 0.16 : 0;
    if (this.sfxGain) this.sfxGain.gain.value = sfx ? 0.5 : 0;
  };

  AudioEngine.prototype.tone = function (freq, dur, type, vol, slideTo, when) {
    if (!this.ctx || !this.enabled.sfx) return;
    var t = this.ctx.currentTime + (when || 0);
    var o = this.ctx.createOscillator();
    var g = this.ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(vol || 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.sfxGain);
    o.start(t); o.stop(t + dur + 0.02);
  };

  AudioEngine.prototype.noise = function (dur, vol, filterFreq, when) {
    if (!this.ctx || !this.enabled.sfx) return;
    var t = this.ctx.currentTime + (when || 0);
    var src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    var f = this.ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = filterFreq || 1200; f.Q.value = 0.8;
    var g = this.ctx.createGain();
    g.gain.setValueAtTime(vol || 0.3, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start(t); src.stop(t + dur + 0.02);
  };

  // ---- SFX ----
  AudioEngine.prototype.hit = function (heavy) {
    if (!this.ensure()) return;
    this.noise(heavy ? 0.16 : 0.09, heavy ? 0.5 : 0.32, heavy ? 700 : 1400);
    this.tone(heavy ? 140 : 220, 0.1, 'square', 0.22, 60);
  };
  AudioEngine.prototype.block = function () {
    if (!this.ensure()) return;
    this.tone(320, 0.07, 'triangle', 0.25, 180);
    this.noise(0.05, 0.15, 3200);
  };
  AudioEngine.prototype.launch = function () {
    if (!this.ensure()) return;
    this.tone(180, 0.28, 'sawtooth', 0.25, 720);
    this.noise(0.2, 0.2, 900);
  };
  AudioEngine.prototype.whoosh = function () {
    if (!this.ensure()) return;
    this.noise(0.12, 0.18, 2400);
  };
  AudioEngine.prototype.ko = function () {
    if (!this.ensure()) return;
    this.tone(90, 0.7, 'sawtooth', 0.4, 30);
    this.noise(0.5, 0.4, 300);
    this.tone(440, 0.15, 'square', 0.2, 880, 0.05);
  };
  AudioEngine.prototype.round = function () {
    if (!this.ensure()) return;
    this.tone(523, 0.12, 'square', 0.25);
    this.tone(784, 0.18, 'square', 0.25, 0, 0.12);
  };
  AudioEngine.prototype.select = function () {
    if (!this.ensure()) return;
    this.tone(660, 0.06, 'square', 0.18, 990);
  };
  AudioEngine.prototype.charge = function () {
    if (!this.ensure()) return;
    this.tone(120, 0.3, 'sine', 0.15, 480);
  };
  AudioEngine.prototype.ultra = function () {
    if (!this.ensure()) return;
    var self = this;
    [0, 0.12, 0.24, 0.36].forEach(function (dt, i) {
      self.tone(220 + i * 110, 0.14, 'sawtooth', 0.28, 880 + i * 220, dt);
    });
    this.noise(0.6, 0.3, 500, 0.1);
  };
  AudioEngine.prototype.announce = function (word) {
    if (!this.ensure()) return;
    // Short synth "voice": rising blip pattern, pitch varies by word.
    var base = word === 'K.O.!' ? 300 : word === 'FIGHT!' ? 520 : 440;
    this.tone(base, 0.1, 'square', 0.22, base * 1.5);
    this.tone(base * 1.5, 0.16, 'square', 0.22, base * 2, 0.1);
  };

  // ---- BGM: 8-step loop, bass + lead + hats, tempo per arena ----
  var BASS = [0, 0, 7, 0, 5, 0, 3, 2];       // scale degrees
  var LEAD = [12, 0, 10, 12, 14, 12, 10, 7];
  var SCALE = [0, 2, 3, 5, 7, 8, 10];         // minor scale semitones
  AudioEngine.prototype.noteFreq = function (degree, octave) {
    var deg = degree % 12;
    var oct = octave + Math.floor(degree / 12);
    var semi = SCALE[deg % 7] + 12 * Math.floor(deg / 7);
    return 110 * Math.pow(2, (semi + (oct - 2) * 12) / 12);
  };
  AudioEngine.prototype.musicStep = function () {
    if (!this.ctx || !this.enabled.music) return;
    var i = this.step % 8;
    var t = this.ctx.currentTime;
    var beat = 60 / this.bpm / 2;
    // Bass on beats 0,2,4,6
    if (i % 2 === 0) {
      var o = this.ctx.createOscillator(), g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = this.noteFreq(BASS[i], 1);
      g.gain.setValueAtTime(0.5, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + beat * 1.8);
      o.connect(g); g.connect(this.musicGain);
      o.start(t); o.stop(t + beat * 1.9);
    }
    // Lead sparkle
    if (LEAD[i] > 0 && i % 2 === 1) {
      var o2 = this.ctx.createOscillator(), g2 = this.ctx.createGain();
      o2.type = 'square';
      o2.frequency.value = this.noteFreq(LEAD[i], 3);
      g2.gain.setValueAtTime(0.07, t);
      g2.gain.exponentialRampToValueAtTime(0.001, t + beat);
      o2.connect(g2); g2.connect(this.musicGain);
      o2.start(t); o2.stop(t + beat);
    }
    // Hat tick
    var src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    var f = this.ctx.createBiquadFilter();
    f.type = 'highpass'; f.frequency.value = 6000;
    var g3 = this.ctx.createGain();
    g3.gain.setValueAtTime(i % 2 === 0 ? 0.12 : 0.05, t);
    g3.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    src.connect(f); f.connect(g3); g3.connect(this.musicGain);
    src.start(t); src.stop(t + 0.05);
    this.step++;
  };
  AudioEngine.prototype.startMusic = function (bpm) {
    if (!this.ensure()) return;
    this.stopMusic();
    this.bpm = bpm || 140;
    this.step = 0;
    var self = this;
    var beat = 60 / this.bpm / 2;
    this.musicTimer = setInterval(function () { self.musicStep(); }, beat * 1000);
  };
  AudioEngine.prototype.stopMusic = function () {
    if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
  };

  KC.audio = new AudioEngine();
})();
