/* ══════════════════════════════════════════════════════
   game.js – App Controller (Talking-Tom Snake)
   Screen management, anger system, interaction,
   jump-attack, sounds.
   ══════════════════════════════════════════════════════ */
"use strict";

/* ── State ────────────────────────────────────────────── */
let currentSpecies = null;
let renderer       = null;
let anger          = 0;     // 0-100
let angerTimer     = 0;     // time since last interaction
let jumpActive     = false;
let jumpers        = [];
let jumpRAF        = null;
let jumpCtx        = null;
let lastJumpTime   = -30;
let reactionTimer  = 0;

const CALM_RATE    = 8;   // anger drop per second when untouched
const ANGER_MSGS   = [
  ["😎 So calm…","😴 Sleeping…","🌿 At peace…"],
  ["👀 It noticed you…","😐 Stay still…","🐍 Eyes open…"],
  ["😤 Getting annoyed!","⚠️ Back off!","😠 Don't push it!"],
  ["🔥 VERY ANGRY!","😡 You're asking for it!","💢 STOP!"],
  ["☠️ FULL RAGE!","💀 RUN!","🚨 IT'S GOING TO ATTACK!"]
];

/* ── Init ─────────────────────────────────────────────── */
window.addEventListener("DOMContentLoaded", () => {
  buildSelectionCards();
  spawnFireflies(18);
  bindGlobalEvents();
});

/* ── Build selection cards ─────────────────────────────── */
function buildSelectionCards() {
  const grid = document.getElementById("species-grid");
  SPECIES.forEach(sp => {
    const card = document.createElement("div");
    card.className = "species-card";
    card.innerHTML = `
      <canvas class="card-preview" width="240" height="160"></canvas>
      <div class="card-name">${sp.emoji} ${sp.name}</div>
      <div class="card-tagline">${sp.tagline}</div>
      <div class="card-danger">${"🔴".repeat(sp.danger)}${"⚫".repeat(5-sp.danger)}</div>
      <div class="card-bio">${sp.bio}</div>
      <button class="card-select-btn">SELECT THIS SNAKE →</button>
    `;
    // Draw mini 3D preview
    const previewCanvas = card.querySelector(".card-preview");
    setTimeout(() => SnakeRenderer3D.drawPreview(previewCanvas, sp), 50);

    card.querySelector(".card-select-btn").addEventListener("click", () => selectSnake(sp));
    card.addEventListener("click", () => selectSnake(sp));
    grid.appendChild(card);
  });
}

/* ── Select a snake → switch screens ────────────────────── */
function selectSnake(sp) {
  currentSpecies = sp;
  AudioEngine.init();

  // Show main screen
  document.getElementById("screen-select").classList.add("hidden");
  const mainScreen = document.getElementById("screen-main");
  mainScreen.classList.remove("hidden");

  // Fill info panel
  document.getElementById("snake-name-badge").textContent = `${sp.emoji} ${sp.name}`;
  document.getElementById("snake-tagline").textContent    = sp.tagline;
  document.getElementById("danger-stars").innerHTML       = "🔴".repeat(sp.danger) + "⚫".repeat(5-sp.danger);
  document.getElementById("snake-bio").textContent        = sp.bio;

  // Setup main canvas
  const canvas = document.getElementById("snake-canvas");
  sizeMainCanvas(canvas);

  // Start renderer
  if (renderer) renderer.stop();
  renderer = new SnakeRenderer3D(canvas, sp);
  renderer.start();

  // Setup jump overlay canvas
  const jCanvas = document.getElementById("jump-canvas");
  jCanvas.width  = window.innerWidth;
  jCanvas.height = window.innerHeight;
  jumpCtx = jCanvas.getContext("2d");

  // Start anger loop
  anger = 0;
  startAngerLoop();
  AudioEngine.startAmbient();
}

function sizeMainCanvas(canvas) {
  const size = Math.min(window.innerWidth * 0.58, window.innerHeight * 0.72, 560);
  canvas.width  = size;
  canvas.height = size;
}

/* ── Anger loop ─────────────────────────────────────────── */
let angerRAF = null;
let angerLast = 0;
function startAngerLoop() {
  cancelAnimationFrame(angerRAF);
  angerLast = performance.now();
  const loop = (ts) => {
    const dt = Math.min((ts - angerLast)/1000, 0.05);
    angerLast = ts;

    // Calm down over time
    angerTimer += dt;
    if (angerTimer > 1.5) {
      anger = Math.max(0, anger - CALM_RATE * dt);
    }

    // Reaction text timer
    if (reactionTimer > 0) {
      reactionTimer -= dt;
      if (reactionTimer <= 0) hideReaction();
    }

    // Sync renderer anger
    if (renderer) renderer.anger = anger;

    updateHUD();
    angerRAF = requestAnimationFrame(loop);
  };
  angerRAF = requestAnimationFrame(loop);
}

/* ── Disturb snake ──────────────────────────────────────── */
function disturb(amount = 18) {
  if (!renderer) return;
  angerTimer = 0;
  anger = Math.min(100, anger + amount);

  // Audio
  AudioEngine.init();
  if (anger > 70)      AudioEngine.playHiss(1.5);
  else if (anger > 40) AudioEngine.playHiss(0.8);

  // Show reaction text
  const tier = Math.floor(anger / 25);
  const msgs = ANGER_MSGS[Math.min(4, tier)];
  showReaction(msgs[Math.floor(Math.random() * msgs.length)]);

  // Strike at high anger
  if (anger > 60 && renderer) renderer.triggerStrike();

  // Screen shake at very high anger
  if (anger > 75) {
    document.body.classList.remove("shake");
    void document.body.offsetWidth;
    document.body.classList.add("shake");
    document.body.addEventListener("animationend", () => document.body.classList.remove("shake"), { once: true });
    if (navigator.vibrate) navigator.vibrate([100, 30, 100]);
  }

  // RAGE MODE
  if (anger >= 95) triggerRageAttack();
}

/* ── Pet the snake (calm it) ────────────────────────────── */
function pet() {
  anger = Math.max(0, anger - 25);
  angerTimer = 0;
  showReaction("😌 Settling down…");
  AudioEngine.init();
}

/* ── RAGE ATTACK – snakes lunge at camera ────────────────── */
function triggerRageAttack() {
  const now = performance.now() / 1000;
  if (now - lastJumpTime < 4) return; // cooldown
  lastJumpTime = now;

  AudioEngine.playStrike();
  AudioEngine.playJumpScare();

  // Screen flash
  document.body.classList.add("red-flash");
  setTimeout(() => document.body.classList.remove("red-flash"), 400);

  // Screen crack
  const crack = document.getElementById("crack-overlay");
  crack.classList.remove("hidden");
  setTimeout(() => crack.classList.add("hidden"), 800);

  // Spawn jumping snake heads from all 4 corners
  const jCanvas = document.getElementById("jump-canvas");
  jCanvas.width  = window.innerWidth;
  jCanvas.height = window.innerHeight;
  document.getElementById("jump-overlay").classList.remove("hidden");

  // Pick random OTHER species for the attacking heads (more terrifying variety)
  const others = SPECIES.filter(s => s.id !== currentSpecies?.id);
  jumpers = [0, 1, 2, 3].map(corner => {
    const sp = others[Math.floor(Math.random() * others.length)];
    return new JumpingSnake(jCanvas, sp, corner);
  });
  jumpActive = true;

  // Big screen shake
  document.body.classList.remove("shake");
  void document.body.offsetWidth;
  document.body.classList.add("shake");
  document.body.addEventListener("animationend", () => document.body.classList.remove("shake"), { once: true });
  if (navigator.vibrate) navigator.vibrate([200, 50, 200, 50, 200]);

  showReaction("🚨 ATTACK!");

  // Run attack animation loop
  cancelAnimationFrame(jumpRAF);
  let jLast = performance.now();
  function jumpLoop(ts) {
    const dt = Math.min((ts - jLast)/1000, 0.05);
    jLast = ts;
    jumpCtx.clearRect(0, 0, jCanvas.width, jCanvas.height);
    jumpers.forEach(j => { j.update(dt); j.draw(); });
    if (jumpers.every(j => j.done)) {
      jumpActive = false;
      document.getElementById("jump-overlay").classList.add("hidden");
      return;
    }
    jumpRAF = requestAnimationFrame(jumpLoop);
  }
  jumpRAF = requestAnimationFrame(jumpLoop);

  // Drop anger slightly after attack
  setTimeout(() => { anger = Math.max(0, anger - 35); }, 2000);
}

/* ── HUD update ────────────────────────────────────────── */
function updateHUD() {
  const fill  = document.getElementById("anger-fill");
  const label = document.getElementById("anger-label");
  const pct   = document.getElementById("anger-pct");

  fill.style.width = anger + "%";
  pct.textContent  = Math.round(anger) + "%";

  if      (anger < 25) { label.textContent = "😴 CALM";    label.style.color = "#39ff14"; }
  else if (anger < 50) { label.textContent = "👀 ALERT";   label.style.color = "#ffd700"; }
  else if (anger < 75) { label.textContent = "😠 ANGRY";   label.style.color = "#ff8800"; }
  else if (anger < 95) { label.textContent = "🔥 FURIOUS"; label.style.color = "#ff4400"; }
  else                 { label.textContent = "☠️ RAGING!"; label.style.color = "#ff0000"; }
}

/* ── Reaction text ─────────────────────────────────────── */
function showReaction(msg) {
  const el = document.getElementById("reaction-text");
  el.textContent = msg;
  el.classList.remove("show");
  void el.offsetWidth;
  el.classList.add("show");
  reactionTimer = 2;
}
function hideReaction() {
  document.getElementById("reaction-text").classList.remove("show");
}

/* ── Fireflies ─────────────────────────────────────────── */
function spawnFireflies(n) {
  const c = document.getElementById("fireflies");
  c.innerHTML = "";
  for (let i = 0; i < n; i++) {
    const el = document.createElement("div");
    el.className = "ff";
    el.style.left = Math.random() * 100 + "vw";
    el.style.top  = Math.random() * 100 + "vh";
    const r = () => (Math.random() * 100 - 50) + "px";
    el.style.setProperty("--dx1", r()); el.style.setProperty("--dy1", r());
    el.style.setProperty("--dx2", r()); el.style.setProperty("--dy2", r());
    el.style.setProperty("--dur",  (6 + Math.random()*10) + "s");
    el.style.setProperty("--del",  (Math.random()*8) + "s");
    c.appendChild(el);
  }
}

/* ── Events ────────────────────────────────────────────── */
function bindGlobalEvents() {
  // Main canvas interactions
  window.addEventListener("click", e => {
    if (!renderer) return;
    const canvas = document.getElementById("snake-canvas");
    const rect   = canvas.getBoundingClientRect();
    // Only disturb if clicking on/near the snake canvas
    const cx = rect.left + rect.width/2, cy = rect.top + rect.height/2;
    const dist = Math.hypot(e.clientX - cx, e.clientY - cy);
    if (dist < rect.width * 0.6) disturb(22);
  });

  document.getElementById("snake-canvas")?.addEventListener("touchstart", e => {
    disturb(22);
    e.preventDefault();
  }, { passive: false });

  document.getElementById("btn-pet")?.addEventListener("click", e => {
    e.stopPropagation(); pet();
  });
  document.getElementById("btn-poke")?.addEventListener("click", e => {
    e.stopPropagation(); disturb(30);
    AudioEngine.playRattle();
  });
  document.getElementById("btn-mute")?.addEventListener("click", e => {
    e.stopPropagation();
    AudioEngine.init();
    const muted = AudioEngine.toggleMute();
    e.currentTarget.textContent = muted ? "🔇" : "🔊";
  });
  document.getElementById("btn-back")?.addEventListener("click", () => {
    if (renderer) { renderer.stop(); renderer = null; }
    cancelAnimationFrame(angerRAF);
    cancelAnimationFrame(jumpRAF);
    document.getElementById("screen-main").classList.add("hidden");
    document.getElementById("screen-select").classList.remove("hidden");
  });

  // Mouse movement over canvas → mild disturbance
  let mouseMoveThrottle = 0;
  document.getElementById("snake-canvas")?.addEventListener("mousemove", () => {
    if (!renderer) return;
    mouseMoveThrottle++;
    if (mouseMoveThrottle % 15 === 0) disturb(4);
  });

  window.addEventListener("resize", () => {
    if (!renderer) return;
    const canvas = document.getElementById("snake-canvas");
    sizeMainCanvas(canvas);
  });

  // Re-bind canvas events after selection (dynamic canvas)
  document.addEventListener("click", e => {
    const canvas = document.getElementById("snake-canvas");
    if (!canvas || !renderer) return;
    if (e.target === canvas) disturb(22);
  });
}
