/* ══════════════════════════════════════════════════════════
   snakes.js  –  Photo-realistic Snake Renderer
   Style: Front-facing head, open mouth, hex scales,
          huge glossy eyes, dark body + stripe pattern.
   ══════════════════════════════════════════════════════════ */
"use strict";

/* ── Species Data ────────────────────────────────────────── */
const SPECIES = [
  {
    id:"mangrove",   name:"Mangrove Snake",    emoji:"🐍",
    tagline:"The Feared Boiga",               danger:4,
    bio:"Jet-black body, vivid yellow bands. A nocturnal rear-fanged beauty.",
    bodyDark:"#151510",   bodyMid:"#2a2a20",  stripe:"#f5d800",
    bellyDark:"#1a1a14",  mouthColor:"#e07878", mouthDark:"#b84848",
    eyeInner:"#0a0a08",   pupilColor:"#050505",
    headShape:"oval",
  },
  {
    id:"cobra",      name:"King Cobra",        emoji:"🫅",
    tagline:"The Hooded King",                danger:5,
    bio:"World's largest venomous snake. Raises a terrifying hood when threatened.",
    bodyDark:"#232b18",   bodyMid:"#3a4a28",  stripe:"#d4c050",
    bellyDark:"#2a3010",  mouthColor:"#e08868", mouthDark:"#c05a40",
    eyeInner:"#4a3800",   pupilColor:"#050505",
    headShape:"broad",    hooded:true,
    hoodOuter:"#2a3818",  hoodInner:"#d4c050",
  },
  {
    id:"mamba",      name:"Black Mamba",       emoji:"☠️",
    tagline:"Fastest Killer on Earth",        danger:5,
    bio:"Can reach 12 mph. Its venom kills within hours without treatment.",
    bodyDark:"#1e1e1a",   bodyMid:"#323228",  stripe:"#787868",
    bellyDark:"#28281e",  mouthColor:"#202018", mouthDark:"#101010",
    eyeInner:"#2a2a20",   pupilColor:"#050505",
    headShape:"coffin",
  },
  {
    id:"anaconda",   name:"Anaconda",          emoji:"💪",
    tagline:"World's Heaviest Snake",         danger:4,
    bio:"A constrictor that can exceed 250 lbs. Ambush hunter near water.",
    bodyDark:"#1e2a10",   bodyMid:"#344818",  stripe:"#8ab828",
    bellyDark:"#2a3210",  mouthColor:"#d88868", mouthDark:"#b06040",
    eyeInner:"#482800",   pupilColor:"#050505",
    headShape:"broad",    blotch:true,
  },
  {
    id:"krait",      name:"Banded Krait",      emoji:"⚡",
    tagline:"The Silent Night Killer",        danger:5,
    bio:"Alternating black & white bands. One of Asia's most venomous snakes.",
    bodyDark:"#101010",   bodyMid:"#202020",  stripe:"#f0f0e8",
    bellyDark:"#181818",  mouthColor:"#d07060", mouthDark:"#a04030",
    eyeInner:"#101010",   pupilColor:"#050505",
    headShape:"oval",
  },
  {
    id:"python",     name:"Reticulated Python",emoji:"🔱",
    tagline:"Longest Snake on Earth",        danger:4,
    bio:"Can exceed 25 feet. Complex golden reticulation pattern.",
    bodyDark:"#281800",   bodyMid:"#4a3010",  stripe:"#c89838",
    bellyDark:"#2a1c08",  mouthColor:"#d88060", mouthDark:"#b05030",
    eyeInner:"#603800",   pupilColor:"#050505",
    headShape:"python",   reticulated:true,
  },
];

/* ── Math helpers ────────────────────────────────────────── */
const lerp = (a,b,t) => a+(b-a)*t;
const clamp = (v,mn,mx) => Math.max(mn,Math.min(mx,v));

/* ══════════════════════════════════════════════════════════
   SnakeRenderer3D  –  main renderer
   ══════════════════════════════════════════════════════════ */
class SnakeRenderer3D {
  constructor(canvas, species) {
    this.canvas = canvas;
    this.ctx    = canvas.getContext("2d");
    this.sp     = species;
    this.anger  = 0;

    // Animation state
    this.breathe     = 0;
    this.tongueAmt   = 0;    // 0=in, 1=fully out
    this.tongueTimer = 0;
    this.blinkT      = 0;
    this.blinkDur    = 3;
    this.mouthOpen   = 0;    // 0=closed 1=fully open
    this.hoodOpen    = 0;    // cobra only
    this.bodyWave    = 0;
    this.shakeX = 0; this.shakeY = 0;
    this._raf = null;
  }

  start() {
    let last = 0;
    const loop = ts => {
      const dt = clamp((ts-last)/1000, 0, 0.05);
      last = ts;
      this._update(dt);
      this._draw();
      this._raf = requestAnimationFrame(loop);
    };
    this._raf = requestAnimationFrame(loop);
  }
  stop() { cancelAnimationFrame(this._raf); }

  triggerStrike() {
    this.shakeX = (Math.random()-.5)*24;
    this.shakeY = (Math.random()-.5)*12;
  }

  /* ── Update ─────────────────────────────────────────────── */
  _update(dt) {
    this.breathe  += dt * 0.9;
    this.bodyWave += dt * 1.2;
    this.shakeX   *= 0.78;
    this.shakeY   *= 0.78;

    // Tongue flick – more frantic when angry
    this.tongueTimer += dt;
    const flickEvery = lerp(2.5, 0.6, this.anger/100);
    if (this.tongueTimer > flickEvery) {
      this.tongueTimer = 0;
      this.tongueAmt = 1;
    }
    if (this.tongueAmt > 0) this.tongueAmt = Math.max(0, this.tongueAmt - dt*4);

    // Mouth opens with anger
    const targetMouth = clamp((this.anger - 30) / 60, 0, 1);
    this.mouthOpen += (targetMouth - this.mouthOpen) * dt * 2.5;

    // Hood (cobra)
    if (this.sp.hooded) {
      const targetHood = clamp((this.anger - 20) / 50, 0, 1);
      this.hoodOpen += (targetHood - this.hoodOpen) * dt * 2;
    }

    // Blink
    this.blinkT += dt;
    if (this.blinkT > this.blinkDur) { this.blinkT = 0; this.blinkDur = 2 + Math.random() * 4; }
  }

  /* ── Master draw ─────────────────────────────────────────── */
  _draw() {
    const {ctx, canvas: c} = this;
    const W = c.width, H = c.height;
    ctx.clearRect(0, 0, W, H);

    const breathScale = 1 + Math.sin(this.breathe) * 0.008;
    ctx.save();
    ctx.translate(W/2 + this.shakeX, H/2 + this.shakeY);
    ctx.scale(breathScale, breathScale);

    this._drawGlow(W, H);
    this._drawBodyBehind(W, H);      // dark body coils behind the head
    this._drawHead(W, H);            // front-facing head

    ctx.restore();
  }

  /* ── Ambient glow on ground ─────────────────────────────── */
  _drawGlow(W, H) {
    const ctx = this.ctx;
    const r = W * 0.4;
    const angerColor = `rgba(${lerp(30,180,this.anger/100)|0},${lerp(60,20,this.anger/100)|0},10,0.35)`;
    const g = ctx.createRadialGradient(0, H*0.15, 0, 0, H*0.15, r);
    g.addColorStop(0, angerColor);
    g.addColorStop(1, "transparent");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(0, H*0.15, r, r*0.5, 0, 0, Math.PI*2); ctx.fill();
  }

  /* ── Body mass visible behind the head ──────────────────── */
  _drawBodyBehind(W, H) {
    const ctx = this.ctx, sp = this.sp;
    const bw = W * 0.28;   // body half-width

    // Draw two thick body arcs curving left and right from behind head
    // forming a dramatic S-shaped frame
    const pts = [
      { side:-1, cx:-W*0.22, cy:H*0.05,  rx:W*0.18, ry:H*0.26, startA:Math.PI*0.55, endA:Math.PI*1.5 },
      { side: 1, cx: W*0.22, cy:H*0.05,  rx:W*0.18, ry:H*0.26, startA:Math.PI*(-0.5), endA:Math.PI*0.45 },
    ];

    pts.forEach(({side,cx,cy,rx,ry,startA,endA})=>{
      // Body segment: thick arc
      const segments = 40;
      const bodyThickness = W * 0.105;
      for (let i = segments; i >= 0; i--) {
        const t = i/segments;
        const a = lerp(startA, endA, t);
        const x = cx + rx*Math.cos(a);
        const y = cy + ry*Math.sin(a);
        const r = bodyThickness * (0.5 + 0.5*Math.sin(t*Math.PI));

        // 3D sphere gradient per segment
        const lx = x - r*0.38, ly = y - r*0.45;
        const g = ctx.createRadialGradient(lx,ly,0,x,y,r*1.1);
        g.addColorStop(0,   sp.bodyMid);
        g.addColorStop(0.5, sp.bodyDark);
        g.addColorStop(1,   "#080808");
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI*2);
        ctx.fillStyle = g; ctx.fill();

        // Stripe every few segments
        if (i % 5 === 0 && r > 5) {
          ctx.beginPath();
          ctx.arc(x, y, r*0.55, 0, Math.PI*2);
          ctx.fillStyle = sp.stripe;
          ctx.globalAlpha = 0.55;
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }

      // Hex scale texture on body
      this._hexScales(ctx, cx, cy, rx*0.85, ry*0.85, bodyThickness*0.55, sp.bodyDark);
    });
  }

  /* ── Front-facing head ───────────────────────────────────── */
  _drawHead(W, H) {
    const ctx = this.ctx, sp = this.sp;
    const headW = W * 0.36,  headH = W * 0.28;
    const hx = 0, hy = -H * 0.12;

    // ── cobra hood ───────────────────────────────────────────
    if (sp.hooded && this.hoodOpen > 0.01) {
      const hw = headW * 2.8 * this.hoodOpen;
      const hh = headH * 2.0 * this.hoodOpen;
      const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, hw);
      hg.addColorStop(0,   sp.hoodOuter || sp.bodyMid);
      hg.addColorStop(0.6, sp.hoodOuter || sp.bodyMid);
      hg.addColorStop(1,   "#050505");
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.ellipse(hx, hy, hw, hh, 0, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = sp.hoodInner || sp.stripe;
      ctx.lineWidth   = hw * 0.06; ctx.globalAlpha = 0.6;
      ctx.beginPath(); ctx.ellipse(hx, hy, hw*0.6, hh*0.6, 0, 0, Math.PI*2); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // ── OPEN MOUTH interior (drawn first, behind jaws) ───────
    if (this.mouthOpen > 0.02) {
      this._drawMouthInterior(ctx, sp, hx, hy, headW, headH);
    }

    // ── Upper jaw / head top ─────────────────────────────────
    ctx.save();
    const headClip = new Path2D();
    // Head shape depends on species
    if (sp.headShape==="coffin") {
      headClip.moveTo(hx, hy - headH*1.1);
      headClip.quadraticCurveTo(hx + headW*1.1, hy - headH*0.4, hx + headW*0.9, hy + headH*0.15);
      headClip.quadraticCurveTo(hx + headW*0.5, hy + headH*0.55, hx, hy + headH*0.5);
      headClip.quadraticCurveTo(hx - headW*0.5, hy + headH*0.55, hx - headW*0.9, hy + headH*0.15);
      headClip.quadraticCurveTo(hx - headW*1.1, hy - headH*0.4, hx, hy - headH*1.1);
      headClip.closePath();
    } else if (sp.headShape==="broad" || sp.headShape==="python") {
      headClip.ellipse(hx, hy - headH*0.1, headW*1.1, headH*1.1, 0, 0, Math.PI*2);
    } else {
      headClip.ellipse(hx, hy, headW, headH, 0, 0, Math.PI*2);
    }

    // Head base gradient (dark, 3D)
    const hg = ctx.createRadialGradient(hx-headW*0.3, hy-headH*0.4, 0, hx, hy, headW*1.3);
    hg.addColorStop(0,   sp.bodyMid);
    hg.addColorStop(0.5, sp.bodyDark);
    hg.addColorStop(1,   "#060606");

    ctx.fillStyle = hg;
    ctx.fill(headClip);

    // Yellow stripes on head (lateral bands)
    this._drawHeadStripes(ctx, sp, hx, hy, headW, headH);

    // Hex scale texture on head
    ctx.clip(headClip);
    this._hexScales(ctx, hx, hy, headW*0.9, headH*0.9, Math.min(headW, headH)*0.09, sp.bodyDark);
    ctx.restore();

    // ── Head shading overlay ─────────────────────────────────
    const shadeG = ctx.createRadialGradient(hx, hy-headH*0.5, 0, hx, hy, headW*1.2);
    shadeG.addColorStop(0, "rgba(255,255,255,0.07)");
    shadeG.addColorStop(0.6, "transparent");
    shadeG.addColorStop(1, "rgba(0,0,0,0.5)");
    ctx.fillStyle = shadeG;
    ctx.beginPath(); ctx.ellipse(hx, hy, headW*1.1, headH*1.1, 0, 0, Math.PI*2); ctx.fill();

    // ── Lower jaw ────────────────────────────────────────────
    this._drawLowerJaw(ctx, sp, hx, hy, headW, headH);

    // ── Nostrils ─────────────────────────────────────────────
    const nostY = hy - headH*0.15;
    ctx.fillStyle = "#050505";
    [[-headW*0.22, nostY],[headW*0.22, nostY]].forEach(([nx,ny])=>{
      ctx.beginPath(); ctx.ellipse(nx, ny, headW*0.05, headH*0.04, 0, 0, Math.PI*2); ctx.fill();
    });

    // ── EYES ─────────────────────────────────────────────────
    const eyeY = hy - headH * 0.18;
    this._drawEye(ctx, sp, -headW*0.55, eyeY, headW*0.20);
    this._drawEye(ctx, sp,  headW*0.55, eyeY, headW*0.20);

    // ── Tongue ───────────────────────────────────────────────
    if (this.tongueAmt > 0 && this.mouthOpen < 0.4) {
      this._drawTongue(ctx, hx, hy + headH*0.5, headW * 0.55, this.tongueAmt);
    }
  }

  /* ── Yellow/stripe bands on head ────────────────────────── */
  _drawHeadStripes(ctx, sp, hx, hy, hw, hh) {
    ctx.save();
    ctx.globalAlpha = 0.78;
    ctx.fillStyle = sp.stripe;

    // Two lateral bands running from behind eyes to snout edges
    // Left stripe
    ctx.beginPath();
    ctx.moveTo(hx - hw*0.15, hy - hh*0.95);
    ctx.quadraticCurveTo(hx - hw*0.6,  hy - hh*0.5,  hx - hw*0.9, hy + hh*0.1);
    ctx.quadraticCurveTo(hx - hw*0.95, hy + hh*0.3,  hx - hw*0.7, hy + hh*0.45);
    ctx.quadraticCurveTo(hx - hw*0.5,  hy + hh*0.0,  hx - hw*0.1, hy - hh*0.65);
    ctx.closePath(); ctx.fill();

    // Right stripe (mirror)
    ctx.beginPath();
    ctx.moveTo(hx + hw*0.15, hy - hh*0.95);
    ctx.quadraticCurveTo(hx + hw*0.6,  hy - hh*0.5,  hx + hw*0.9, hy + hh*0.1);
    ctx.quadraticCurveTo(hx + hw*0.95, hy + hh*0.3,  hx + hw*0.7, hy + hh*0.45);
    ctx.quadraticCurveTo(hx + hw*0.5,  hy + hh*0.0,  hx + hw*0.1, hy - hh*0.65);
    ctx.closePath(); ctx.fill();

    ctx.restore();
  }

  /* ── Mouth interior (pink gape when open) ───────────────── */
  _drawMouthInterior(ctx, sp, hx, hy, hw, hh) {
    const drop = this.mouthOpen * hh * 1.35;
    const mouthW = hw * 0.85 * this.mouthOpen;
    const mouthTop = hy + hh * 0.42;

    // Gape background
    const mg = ctx.createRadialGradient(hx, mouthTop + drop*0.3, 0, hx, mouthTop + drop*0.5, mouthW);
    mg.addColorStop(0, sp.mouthDark || "#9a4040");
    mg.addColorStop(0.5, sp.mouthColor || "#d07070");
    mg.addColorStop(1, "#c06060");
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.moveTo(hx - mouthW, mouthTop);
    ctx.quadraticCurveTo(hx, mouthTop - hh*0.1*this.mouthOpen, hx + mouthW, mouthTop);
    ctx.quadraticCurveTo(hx + mouthW*0.7, mouthTop + drop, hx, mouthTop + drop*1.1);
    ctx.quadraticCurveTo(hx - mouthW*0.7, mouthTop + drop, hx - mouthW, mouthTop);
    ctx.closePath(); ctx.fill();

    // Uvula / back of throat (darker center)
    ctx.beginPath();
    ctx.ellipse(hx, mouthTop + drop*0.7, mouthW*0.22, drop*0.22, 0, 0, Math.PI*2);
    ctx.fillStyle = sp.mouthDark || "#8a3030"; ctx.fill();

    // Upper palate ridge lines
    ctx.strokeStyle = "rgba(180,80,80,0.4)"; ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      const rx = mouthW * (0.15 + i * 0.2);
      ctx.beginPath();
      ctx.moveTo(hx - rx, mouthTop + drop*0.1);
      ctx.quadraticCurveTo(hx, mouthTop + drop*0.05, hx + rx, mouthTop + drop*0.1);
      ctx.stroke();
    }

    // Teeth (small white triangles along upper lip)
    if (this.mouthOpen > 0.3) {
      ctx.fillStyle = "rgba(240,235,220,0.9)";
      const toothCount = 6;
      for (let i = 0; i < toothCount; i++) {
        const tx = hx - mouthW*0.7 + (i/(toothCount-1)) * mouthW*1.4;
        const ty = mouthTop - 3;
        ctx.beginPath();
        ctx.moveTo(tx - 5, ty);
        ctx.lineTo(tx, ty + 9);
        ctx.lineTo(tx + 5, ty);
        ctx.closePath(); ctx.fill();
      }
    }

    // Tongue from inside mouth when open
    if (this.mouthOpen > 0.5 && this.tongueAmt > 0) {
      this._drawTongue(ctx, hx, mouthTop + drop*0.4, mouthW*0.5, this.tongueAmt);
    }
  }

  /* ── Lower jaw (drops with mouthOpen) ───────────────────── */
  _drawLowerJaw(ctx, sp, hx, hy, hw, hh) {
    const drop = this.mouthOpen * hh * 1.35;
    const jawW = hw * 0.82;
    const jawTop = hy + hh * 0.38;

    // Lower jaw shape
    const jg = ctx.createLinearGradient(hx, jawTop + drop, hx, jawTop + drop + hh*0.4);
    jg.addColorStop(0, sp.bodyMid);
    jg.addColorStop(1, "#050505");
    ctx.fillStyle = jg;
    ctx.beginPath();
    ctx.moveTo(hx - jawW,  jawTop + drop);
    ctx.quadraticCurveTo(hx - jawW*0.6, jawTop + drop + hh*0.5, hx, jawTop + drop + hh*0.55);
    ctx.quadraticCurveTo(hx + jawW*0.6, jawTop + drop + hh*0.5, hx + jawW, jawTop + drop);
    ctx.quadraticCurveTo(hx + jawW*0.5, jawTop + drop + hh*0.15, hx, jawTop + drop + hh*0.15);
    ctx.quadraticCurveTo(hx - jawW*0.5, jawTop + drop + hh*0.15, hx - jawW, jawTop + drop);
    ctx.closePath(); ctx.fill();

    // Jaw stripe
    ctx.fillStyle = sp.stripe; ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(hx - jawW*0.9, jawTop + drop + 4);
    ctx.quadraticCurveTo(hx, jawTop + drop - 4, hx + jawW*0.9, jawTop + drop + 4);
    ctx.quadraticCurveTo(hx, jawTop + drop + hh*0.18, hx - jawW*0.9, jawTop + drop + 4);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;

    // Chin scale shade
    const cg = ctx.createRadialGradient(hx, jawTop+drop+hh*0.3, 0, hx, jawTop+drop+hh*0.3, jawW);
    cg.addColorStop(0, "rgba(255,255,255,0.06)"); cg.addColorStop(1, "rgba(0,0,0,0.4)");
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(hx, jawTop+drop+hh*0.3, jawW, hh*0.3, 0, 0, Math.PI*2);
    ctx.fill();
  }

  /* ── Hexagonal scale texture ─────────────────────────────── */
  _hexScales(ctx, cx, cy, rw, rh, cellR, baseColor) {
    const cols = Math.ceil(rw / cellR) * 2 + 2;
    const rows = Math.ceil(rh / cellR) * 2 + 2;
    const hexW = cellR * 1.73, hexH = cellR * 1.5;
    ctx.strokeStyle = "rgba(0,0,0,0.28)";
    ctx.lineWidth   = 0.7;
    ctx.fillStyle   = "rgba(255,255,255,0.04)";

    for (let row = -rows; row <= rows; row++) {
      for (let col = -cols; col <= cols; col++) {
        const offX = (row % 2) * hexW * 0.5;
        const hx2 = cx + col * hexW + offX;
        const hy2 = cy + row * hexH;
        // Only draw if inside the ellipse
        if (((hx2-cx)/rw)**2 + ((hy2-cy)/rh)**2 > 1.1) continue;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
          const px = hx2 + Math.cos(a) * cellR * 0.88;
          const py = hy2 + Math.sin(a) * cellR * 0.88;
          i === 0 ? ctx.moveTo(px,py) : ctx.lineTo(px,py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
  }

  /* ── Giant glossy eye ───────────────────────────────────── */
  _drawEye(ctx, sp, ex, ey, er) {
    // Blink: sin squeeze vertically
    const blinkPhase = Math.sin(this.blinkT / this.blinkDur * Math.PI);
    const blink = (this.blinkT / this.blinkDur > 0.92) ? clamp(blinkPhase*6-5,0,1) : 0;
    const scaleY = 1 - blink * 0.95;

    ctx.save();
    ctx.translate(ex, ey);
    ctx.scale(1, scaleY);

    // Sclera outer glow
    const glow = ctx.createRadialGradient(0,0,er*0.6,0,0,er*1.7);
    glow.addColorStop(0,"rgba(80,80,60,0.0)");
    glow.addColorStop(1,"rgba(0,0,0,0.5)");
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, 0, er*1.7, 0, Math.PI*2); ctx.fill();

    // Sclera
    const sg = ctx.createRadialGradient(-er*0.2,-er*0.25,0,0,0,er);
    sg.addColorStop(0,"#d8d0b8"); sg.addColorStop(0.7,"#c0b898"); sg.addColorStop(1,"#808060");
    ctx.beginPath(); ctx.arc(0,0,er,0,Math.PI*2);
    ctx.fillStyle = sg; ctx.fill();

    // Iris
    const angerDilate = 1 + (this.anger/100)*0.35;
    const ir = er * 0.88;
    const ig = ctx.createRadialGradient(0,0,0,0,0,ir);
    ig.addColorStop(0,   sp.eyeInner);
    ig.addColorStop(0.5, sp.eyeInner);
    ig.addColorStop(0.9, "#030303");
    ig.addColorStop(1,   "#000000");
    ctx.beginPath(); ctx.arc(0,0,ir,0,Math.PI*2);
    ctx.fillStyle = ig; ctx.fill();

    // Pupil – round (most realistic snakes photographed have round-ish)
    const pr = ir * 0.58 * angerDilate;
    const pg = ctx.createRadialGradient(pr*0.1,pr*0.1,0,0,0,pr);
    pg.addColorStop(0,"#0a0a0a"); pg.addColorStop(1,"#000000");
    ctx.beginPath(); ctx.arc(0,0,pr,0,Math.PI*2);
    ctx.fillStyle = pg; ctx.fill();

    // ── Primary specular highlight (large, bright) ───────────
    ctx.beginPath();
    ctx.arc(-er*0.28, -er*0.30, er*0.30, 0, Math.PI*2);
    const sh1 = ctx.createRadialGradient(-er*0.28,-er*0.30,0,-er*0.28,-er*0.30,er*0.30);
    sh1.addColorStop(0,"rgba(255,255,255,0.95)");
    sh1.addColorStop(0.6,"rgba(255,255,255,0.60)");
    sh1.addColorStop(1,"rgba(255,255,255,0)");
    ctx.fillStyle = sh1; ctx.fill();

    // Secondary small specular
    ctx.beginPath(); ctx.arc(er*0.22, -er*0.38, er*0.11, 0, Math.PI*2);
    ctx.fillStyle = "rgba(255,255,255,0.65)"; ctx.fill();

    // Edge ring (cornea edge)
    ctx.beginPath(); ctx.arc(0,0,er,0,Math.PI*2);
    ctx.strokeStyle="rgba(0,0,0,0.8)"; ctx.lineWidth=er*0.08; ctx.stroke();

    ctx.restore();
  }

  /* ── Forked tongue ──────────────────────────────────────── */
  _drawTongue(ctx, tx, ty, len, amt) {
    if (amt <= 0) return;
    const fork = len * 0.45;
    ctx.save();
    ctx.globalAlpha = amt;
    ctx.strokeStyle = "#c41818"; ctx.lineWidth = Math.max(1.5, len*0.05); ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(tx,ty); ctx.lineTo(tx, ty+len*0.65); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx, ty+len*0.65);
    ctx.quadraticCurveTo(tx-fork*0.4, ty+len*0.65+fork*0.4, tx-fork, ty+len*0.65+fork); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(tx, ty+len*0.65);
    ctx.quadraticCurveTo(tx+fork*0.4, ty+len*0.65+fork*0.4, tx+fork, ty+len*0.65+fork); ctx.stroke();
    ctx.restore();
  }

  /* ── Static mini preview for selection card ─────────────── */
  static drawPreview(canvas, sp) {
    const ctx = canvas.getContext("2d"), W = canvas.width, H = canvas.height;
    ctx.clearRect(0,0,W,H);
    const cx = W/2, cy = H/2;
    const hw = W*0.35, hh = H*0.34;

    // Body arc left
    for (let i=20; i>=0; i--) {
      const t=i/20, a=Math.PI*0.6+t*Math.PI*0.8;
      const x=cx-W*0.25+Math.cos(a)*W*0.16, y=cy+H*0.05+Math.sin(a)*H*0.22;
      const r=W*0.085*(0.4+0.6*Math.sin(t*Math.PI));
      const g=ctx.createRadialGradient(x-r*0.3,y-r*0.4,0,x,y,r);
      g.addColorStop(0,sp.bodyMid); g.addColorStop(1,sp.bodyDark);
      ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fillStyle=g; ctx.fill();
    }
    // Body arc right
    for (let i=20; i>=0; i--) {
      const t=i/20, a=-Math.PI*0.2-t*Math.PI*0.8;
      const x=cx+W*0.25+Math.cos(a)*W*0.16, y=cy+H*0.05+Math.sin(a)*H*0.22;
      const r=W*0.085*(0.4+0.6*Math.sin(t*Math.PI));
      const g=ctx.createRadialGradient(x-r*0.3,y-r*0.4,0,x,y,r);
      g.addColorStop(0,sp.bodyMid); g.addColorStop(1,sp.bodyDark);
      ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fillStyle=g; ctx.fill();
    }

    // Head
    const hg=ctx.createRadialGradient(cx-hw*0.3,cy-hh*0.4,0,cx,cy,hw*1.2);
    hg.addColorStop(0,sp.bodyMid); hg.addColorStop(0.5,sp.bodyDark); hg.addColorStop(1,"#060606");
    ctx.fillStyle=hg;
    ctx.beginPath(); ctx.ellipse(cx,cy-hh*0.05,hw,hh,0,0,Math.PI*2); ctx.fill();

    // Stripes
    ctx.fillStyle=sp.stripe; ctx.globalAlpha=0.7;
    ctx.beginPath();
    ctx.moveTo(cx-hw*0.15,cy-hh*0.92);
    ctx.quadraticCurveTo(cx-hw*0.55,cy-hh*0.4,cx-hw*0.85,cy+hh*0.2);
    ctx.quadraticCurveTo(cx-hw*0.65,cy+hh*0.45,cx-hw*0.1,cy-hh*0.55);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx+hw*0.15,cy-hh*0.92);
    ctx.quadraticCurveTo(cx+hw*0.55,cy-hh*0.4,cx+hw*0.85,cy+hh*0.2);
    ctx.quadraticCurveTo(cx+hw*0.65,cy+hh*0.45,cx+hw*0.1,cy-hh*0.55);
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha=1;

    // Eyes
    [[-hw*0.52,-hh*0.15],[hw*0.52,-hh*0.15]].forEach(([ex,ey])=>{
      const er=hw*0.175;
      ctx.beginPath(); ctx.arc(cx+ex,cy+ey,er,0,Math.PI*2); ctx.fillStyle="#c0b898"; ctx.fill();
      ctx.beginPath(); ctx.arc(cx+ex,cy+ey,er*0.85,0,Math.PI*2);
      const ig=ctx.createRadialGradient(cx+ex,cy+ey,0,cx+ex,cy+ey,er*0.85);
      ig.addColorStop(0,sp.eyeInner); ig.addColorStop(1,"#000"); ctx.fillStyle=ig; ctx.fill();
      ctx.beginPath(); ctx.arc(cx+ex,cy+ey,er*0.5,0,Math.PI*2); ctx.fillStyle="#020202"; ctx.fill();
      ctx.beginPath(); ctx.arc(cx+ex-er*0.25,cy+ey-er*0.28,er*0.28,0,Math.PI*2);
      ctx.fillStyle="rgba(255,255,255,0.92)"; ctx.fill();
    });
  }
}

/* ── JumpingSnake – lunges from a corner ────────────────── */
class JumpingSnake {
  constructor(canvas, species, corner) {
    this.canvas = canvas; this.ctx = canvas.getContext("2d"); this.sp = species;
    this.corner = corner; this.t = 0; this.done = false;
  }
  update(dt) { this.t = Math.min(1, this.t + dt*1.5); if(this.t>=1) this.done=true; }
  draw() {
    const ctx=this.ctx, sp=this.sp, c=this.canvas, W=c.width, H=c.height;
    const corners=[[0,0],[W,0],[0,H],[W,H]];
    const [ox,oy]=corners[this.corner];
    const ease=this.t*this.t*(3-2*this.t);
    const x=lerp(ox, W/2, ease*0.82), y=lerp(oy, H/2, ease*0.82);
    const er=14+ease*Math.min(W,H)*0.30;
    const alpha=Math.min(1,this.t*3)*(1-Math.max(0,(this.t-0.72)*3.5));

    ctx.save(); ctx.globalAlpha=alpha; ctx.translate(x,y);
    // Glow
    const g=ctx.createRadialGradient(0,0,0,0,0,er*1.8);
    g.addColorStop(0,"rgba(255,30,0,0.45)"); g.addColorStop(1,"transparent");
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(0,0,er*1.8,0,Math.PI*2); ctx.fill();
    // Head
    const hg=ctx.createRadialGradient(-er*0.3,-er*0.4,0,0,0,er*1.2);
    hg.addColorStop(0,sp.bodyMid); hg.addColorStop(0.5,sp.bodyDark); hg.addColorStop(1,"#060606");
    ctx.fillStyle=hg; ctx.beginPath(); ctx.ellipse(0,0,er*1.3,er,0,0,Math.PI*2); ctx.fill();
    // Stripes
    ctx.fillStyle=sp.stripe; ctx.globalAlpha=0.6;
    [-0.5,0.5].forEach(s=>{
      ctx.beginPath();
      ctx.moveTo(er*s*0.4,  -er*0.95);
      ctx.quadraticCurveTo(er*s*0.85,-er*0.3,er*s*1.1, er*0.2);
      ctx.quadraticCurveTo(er*s*0.8,  er*0.4, er*s*0.15,-er*0.55);
      ctx.closePath(); ctx.fill();
    });
    ctx.globalAlpha=alpha;
    // Eyes
    [-0.58,0.58].forEach(s=>{
      const ew=er*0.22, ex=er*s, ey=-er*0.2;
      ctx.beginPath(); ctx.arc(ex,ey,ew,0,Math.PI*2); ctx.fillStyle="#c0b898"; ctx.fill();
      ctx.beginPath(); ctx.arc(ex,ey,ew*0.85,0,Math.PI*2); ctx.fillStyle=sp.eyeInner||"#050505"; ctx.fill();
      ctx.beginPath(); ctx.arc(ex,ey,ew*0.55,0,Math.PI*2); ctx.fillStyle="#020202"; ctx.fill();
      ctx.beginPath(); ctx.arc(ex-ew*0.28,ey-ew*0.3,ew*0.28,0,Math.PI*2); ctx.fillStyle="rgba(255,255,255,0.9)"; ctx.fill();
    });
    // Open mouth on jump
    ctx.fillStyle=sp.mouthColor||"#d07070";
    ctx.beginPath(); ctx.ellipse(0, er*0.65, er*0.65, er*0.45, 0, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle=sp.mouthDark||"#a04040";
    ctx.beginPath(); ctx.ellipse(0, er*0.9, er*0.22, er*0.18, 0, 0, Math.PI*2); ctx.fill();
    // Tongue
    ctx.strokeStyle="#c01818"; ctx.lineWidth=Math.max(1.5,er*0.07); ctx.lineCap="round";
    ctx.beginPath(); ctx.moveTo(0,er*1.0); ctx.lineTo(0,er*1.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0,er*1.5); ctx.lineTo(-er*0.4,er*1.9); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0,er*1.5); ctx.lineTo( er*0.4,er*1.9); ctx.stroke();
    ctx.restore();
  }
}
