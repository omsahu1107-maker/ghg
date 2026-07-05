/* ============================================================
   audio.js – Web Audio API Sound Engine
   Procedurally generated sounds — no external files needed!
   ============================================================ */

"use strict";

const AudioEngine = (() => {
  let _ctx = null;   // AudioContext (created on first user gesture)
  let _masterGain;
  let _muted = false;
  let _ambientNode = null;

  /** Initialize audio context. Must be called after a user gesture. */
  function init() {
    if (_ctx) return;
    try {
      _ctx = new (window.AudioContext || window.webkitAudioContext)();
      _masterGain = _ctx.createGain();
      _masterGain.gain.value = 0.5;
      _masterGain.connect(_ctx.destination);
    } catch (e) {
      console.warn("Web Audio not supported:", e);
    }
  }

  function toggleMute() {
    _muted = !_muted;
    if (_masterGain) {
      _masterGain.gain.value = _muted ? 0 : 0.5;
    }
    return _muted;
  }

  // ── HISS SOUND ─────────────────────────────────────────────
  // Shaped white noise with a resonant filter → snake hiss
  function playHiss(intensity = 1.0) {
    if (!_ctx || _muted) return;
    const duration = 0.8 + intensity * 0.4;
    const bufferSize = _ctx.sampleRate * duration;
    const buffer = _ctx.createBuffer(1, bufferSize, _ctx.sampleRate);
    const data   = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.6;
    }
    const source = _ctx.createBufferSource();
    source.buffer = buffer;

    // Bandpass filter gives the hiss its "ssss" character
    const bpf = _ctx.createBiquadFilter();
    bpf.type = "bandpass";
    bpf.frequency.value = 3000 + intensity * 1000;
    bpf.Q.value = 0.8;

    const gain = _ctx.createGain();
    gain.gain.setValueAtTime(0, _ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.4 * intensity, _ctx.currentTime + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, _ctx.currentTime + duration);

    source.connect(bpf);
    bpf.connect(gain);
    gain.connect(_masterGain);
    source.start();
    source.stop(_ctx.currentTime + duration);
  }

  // ── RATTLE SOUND ───────────────────────────────────────────
  // Rapid clicks shaped as a rattlesnake rattle
  function playRattle() {
    if (!_ctx || _muted) return;
    const rattleCount = 12;
    for (let i = 0; i < rattleCount; i++) {
      const t = _ctx.currentTime + i * 0.04;
      const osc = _ctx.createOscillator();
      const env = _ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(1200, t);
      osc.frequency.exponentialRampToValueAtTime(400, t + 0.03);
      env.gain.setValueAtTime(0.12, t);
      env.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
      osc.connect(env);
      env.connect(_masterGain);
      osc.start(t);
      osc.stop(t + 0.04);
    }
  }

  // ── STRIKE THUD ────────────────────────────────────────────
  function playStrike() {
    if (!_ctx || _muted) return;
    // Low thud
    const osc  = _ctx.createOscillator();
    const gain = _ctx.createGain();
    osc.type   = "sine";
    osc.frequency.setValueAtTime(120, _ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(40, _ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.8, _ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, _ctx.currentTime + 0.25);
    osc.connect(gain);
    gain.connect(_masterGain);
    osc.start();
    osc.stop(_ctx.currentTime + 0.3);

    // Simultaneously a sharp crack
    setTimeout(() => playHiss(1.5), 50);
  }

  // ── JUMP-SCARE STING ───────────────────────────────────────
  function playJumpScare() {
    if (!_ctx || _muted) return;
    // Descending shriek
    const osc  = _ctx.createOscillator();
    const gain = _ctx.createGain();
    osc.type   = "sawtooth";
    osc.frequency.setValueAtTime(800, _ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(200, _ctx.currentTime + 0.5);
    gain.gain.setValueAtTime(0.9, _ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, _ctx.currentTime + 0.55);
    const dist = _ctx.createWaveShaper();
    dist.curve = _makeDistortionCurve(200);
    osc.connect(dist);
    dist.connect(gain);
    gain.connect(_masterGain);
    osc.start();
    osc.stop(_ctx.currentTime + 0.6);
  }

  // ── AMBIENT JUNGLE ─────────────────────────────────────────
  // Low rumble + soft cricket-like oscillators
  function startAmbient() {
    if (!_ctx || _muted || _ambientNode) return;
    // Low jungle rumble via filtered noise loop
    const bufSize = _ctx.sampleRate * 4;
    const buf     = _ctx.createBuffer(1, bufSize, _ctx.sampleRate);
    const data    = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1);
    const src = _ctx.createBufferSource();
    src.buffer = buf;
    src.loop   = true;

    const lpf  = _ctx.createBiquadFilter();
    lpf.type   = "lowpass";
    lpf.frequency.value = 200;

    const ambGain = _ctx.createGain();
    ambGain.gain.value = 0.06;

    src.connect(lpf);
    lpf.connect(ambGain);
    ambGain.connect(_masterGain);
    src.start();
    _ambientNode = src;

    // Cricket-like chirps (periodic LFO modulated oscillators)
    for (let c = 0; c < 3; c++) {
      _spawnCricket(c * 1.7);
    }
  }

  function _spawnCricket(delay) {
    if (!_ctx) return;
    const t0   = _ctx.currentTime + delay;
    const freq = 3000 + Math.random() * 2000;
    const osc  = _ctx.createOscillator();
    const lfo  = _ctx.createOscillator();
    const lfoG = _ctx.createGain();
    const envG = _ctx.createGain();
    osc.frequency.value  = freq;
    osc.type             = "sine";
    lfo.frequency.value  = 18 + Math.random() * 8;
    lfo.type             = "sine";
    lfoG.gain.value      = 0.04;
    envG.gain.setValueAtTime(0.0, t0);
    envG.gain.linearRampToValueAtTime(0.04, t0 + 0.05);
    envG.gain.linearRampToValueAtTime(0.04, t0 + 0.8);
    envG.gain.linearRampToValueAtTime(0.0, t0 + 1.0);
    lfo.connect(lfoG);
    lfoG.connect(osc.frequency);
    osc.connect(envG);
    envG.connect(_masterGain);
    lfo.start(t0); lfo.stop(t0 + 1.0);
    osc.start(t0); osc.stop(t0 + 1.0);
    // Repeat
    setTimeout(() => _spawnCricket(1 + Math.random() * 3), (delay + 2 + Math.random() * 4) * 1000);
  }

  function _makeDistortionCurve(amount) {
    const n = 256;
    const curve = new Float32Array(n);
    const k = amount;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      curve[i] = ((Math.PI + k) * x) / (Math.PI + k * Math.abs(x));
    }
    return curve;
  }

  return { init, toggleMute, playHiss, playRattle, playStrike, playJumpScare, startAmbient };
})();
