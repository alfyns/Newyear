/* =====================================================================
   നീയും ഞാനും · A Moonlight Short Film for Rosemary (2027)
   60fps procedural Moon, starfield, shooting stars, fireworks,
   interactive B&W→Colour reveal, Web Audio ambient pad & choreography.
   ===================================================================== */

(() => {
  'use strict';

  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));
  const R = Math.random;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const sky = $('#sky');
  const fx = $('#fx');
  const sCtx = sky.getContext('2d');
  const fCtx = fx.getContext('2d');

  let W = 0, H = 0, DPR = 1;
  let px = 0, py = 0, tx = 0, ty = 0; // smoothed pointer parallax
  let scrollP = 0, targetScrollP = 0;
  let moonPhase = 0.22, targetPhase = 0.22;
  let moonVis = 1, targetMoonVis = 1;
  let flash = 0; // soft ambient sky flash on big fireworks
  let stars = [];
  let bokeh = [];
  let fireflies = [];
  let butterflies = [];
  let fairyDust = [];
  let meteors = [];
  let rockets = [];
  let sparks = [];
  let lastDustAt = 0;
  let nextMeteorAt = 2400;
  let started = false;
  let celebrateTimer = null;

  /* -------------------------------------------------------------------
     Procedural Photorealistic Moon Texture (Offscreen Canvas)
     Layered maria (lunar seas) + soft craters with subtle rim lighting
     ------------------------------------------------------------------- */
  const MOON_RES = 512;
  const moonTex = document.createElement('canvas');
  moonTex.width = MOON_RES;
  moonTex.height = MOON_RES;

  const phaseBuf = document.createElement('canvas');
  phaseBuf.width = MOON_RES;
  phaseBuf.height = MOON_RES;

  function buildMoonTexture() {
    const c = moonTex.getContext('2d');
    const cx = MOON_RES / 2, cy = MOON_RES / 2, r = MOON_RES * 0.46;
    c.clearRect(0, 0, MOON_RES, MOON_RES);

    c.save();
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.clip();

    // Base warm alabaster-ivory lunar sphere gradient
    const base = c.createRadialGradient(cx - r * 0.28, cy - r * 0.28, r * 0.08, cx, cy, r * 1.05);
    base.addColorStop(0, '#fffdf5');
    base.addColorStop(0.5, '#f2e8cf');
    base.addColorStop(0.84, '#d9ccb0');
    base.addColorStop(1, '#afa084');
    c.fillStyle = base;
    c.fillRect(0, 0, MOON_RES, MOON_RES);

    // Deterministic seeded PRNG so the moon always looks cohesive
    let seed = 2027;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    // Maria (large soft basaltic seas)
    const maria = [
      [-0.32, -0.22, 0.34, 0.16],
      [-0.08, -0.34, 0.22, 0.13],
      [0.24, -0.18, 0.26, 0.15],
      [0.34, 0.12, 0.20, 0.14],
      [-0.22, 0.24, 0.28, 0.12],
      [0.06, 0.36, 0.18, 0.10],
      [-0.46, 0.02, 0.19, 0.11],
      [0.14, -0.02, 0.17, 0.12],
    ];
    for (const [mx, my, mr, op] of maria) {
      const gx = cx + mx * r, gy = cy + my * r, gr = mr * r;
      const g = c.createRadialGradient(gx, gy, gr * 0.1, gx, gy, gr);
      g.addColorStop(0, `rgba(116, 108, 92, ${op})`);
      g.addColorStop(0.6, `rgba(128, 118, 100, ${op * 0.55})`);
      g.addColorStop(1, 'rgba(128, 118, 100, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.ellipse(gx, gy, gr, gr * (0.72 + rand() * 0.45), rand() * Math.PI, 0, Math.PI * 2);
      c.fill();
    }

    // Layered soft craters with sunlit rims
    for (let i = 0; i < 65; i++) {
      const ang = rand() * Math.PI * 2;
      const dist = Math.sqrt(rand()) * r * 0.92;
      const x = cx + Math.cos(ang) * dist;
      const y = cy + Math.sin(ang) * dist;
      const cr = (0.014 + Math.pow(rand(), 2.2) * 0.095) * r;

      const cg = c.createRadialGradient(x + cr * 0.2, y + cr * 0.2, cr * 0.1, x, y, cr);
      cg.addColorStop(0, 'rgba(98, 90, 78, 0.14)');
      cg.addColorStop(0.75, 'rgba(116, 106, 90, 0.09)');
      cg.addColorStop(0.92, 'rgba(255, 251, 238, 0.16)');
      cg.addColorStop(1, 'rgba(255, 251, 238, 0)');
      c.fillStyle = cg;
      c.beginPath();
      c.arc(x, y, cr, 0, Math.PI * 2);
      c.fill();
    }

    // Subtle organic surface dust
    for (let i = 0; i < 1200; i++) {
      const x = cx + (rand() * 2 - 1) * r;
      const y = cy + (rand() * 2 - 1) * r;
      c.fillStyle = rand() > 0.5 ? 'rgba(255,252,240,0.06)' : 'rgba(90,82,68,0.05)';
      c.fillRect(x, y, 2, 2);
    }

    // Limb darkening for true 3D spherical volume
    const limb = c.createRadialGradient(cx - r * 0.18, cy - r * 0.18, r * 0.52, cx, cy, r);
    limb.addColorStop(0, 'rgba(0,0,0,0)');
    limb.addColorStop(0.84, 'rgba(24, 28, 48, 0.12)');
    limb.addColorStop(1, 'rgba(12, 16, 36, 0.42)');
    c.fillStyle = limb;
    c.fillRect(0, 0, MOON_RES, MOON_RES);

    c.restore();
  }
  buildMoonTexture();

  // Renders lit lunar phase (cached — only redraws when phase visibly changes!)
  let lastMoonPhaseDrawn = -1;
  function renderMoonPhase(phase) {
    const p = clamp(phase, 0.08, 1);
    if (Math.abs(p - lastMoonPhaseDrawn) < 0.008) return;
    lastMoonPhaseDrawn = p;
    const c = phaseBuf.getContext('2d');
    const cx = MOON_RES / 2, cy = MOON_RES / 2, r = MOON_RES * 0.46;
    c.clearRect(0, 0, MOON_RES, MOON_RES);

    c.drawImage(moonTex, 0, 0);

    if (p < 0.992) {
      // Soft shadow mask carving the crescent/gibbous phase terminator
      c.save();
      c.beginPath();
      c.arc(cx, cy, r + 1, 0, Math.PI * 2);
      c.clip();

      // Earthshine dark side overlay (delicate deep indigo night tint)
      const k = 1 - p; // 0 = full, 1 = dark
      const offsetX = -r * (0.28 + (1 - k) * 1.65);
      const shadowR = r * (0.98 + k * 0.15);

      c.globalCompositeOperation = 'source-atop';
      const sg = c.createRadialGradient(cx + offsetX, cy - r * 0.05, shadowR * 0.65, cx + offsetX, cy - r * 0.05, shadowR * 1.18);
      sg.addColorStop(0, 'rgba(5, 9, 24, 0.88)');
      sg.addColorStop(0.75, 'rgba(7, 13, 34, 0.80)');
      sg.addColorStop(1, 'rgba(7, 13, 34, 0)');
      c.fillStyle = sg;
      c.beginPath();
      c.arc(cx + offsetX, cy - r * 0.05, shadowR * 1.18, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }

  /* -------------------------------------------------------------------
     Canvas Resize & Population
     ------------------------------------------------------------------- */
  function resize() {
    const isMob = window.innerWidth <= 640;
    DPR = Math.min(window.devicePixelRatio || 1, isMob ? 1.25 : 1.5);
    W = window.innerWidth;
    H = window.innerHeight;
    for (const cv of [sky, fx]) {
      cv.width = Math.floor(W * DPR);
      cv.height = Math.floor(H * DPR);
      cv.getContext('2d').setTransform(DPR, 0, 0, DPR, 0, 0);
    }

    const starCap = isMob ? 85 : 145;
    const starCount = Math.min(starCap, Math.floor((W * H) / (isMob ? 4200 : 7500)));
    stars = Array.from({ length: starCount }, () => {
      const layer = R();
      const isHero = R() > 0.94;
      return {
        x: R() * W,
        y: R() * H,
        r: isHero ? 1.45 + R() * 0.9 : 0.45 + layer * 1.15,
        depth: 0.25 + layer * 0.75,
        phase: R() * Math.PI * 2,
        speed: 0.0007 + R() * 0.0016,
        hue: R() > 0.78 ? '#cfe0ff' : R() > 0.88 ? '#ffecc4' : '#ffffff',
        hero: isHero,
      };
    });

    const bokehCount = isMob ? 8 : 14;
    bokeh = Array.from({ length: bokehCount }, () => ({
      x: R() * W,
      y: R() * H,
      r: 1.6 + R() * 3.6,
      vy: -(0.1 + R() * 0.2),
      vx: (R() - 0.5) * 0.1,
      alpha: 0.07 + R() * 0.16,
      phase: R() * Math.PI * 2,
      warm: R() > 0.4,
    }));

    // Quiet fireflies meandering near edges
    const ffCount = isMob ? 4 : 6;
    fireflies = Array.from({ length: ffCount }, () => ({
      cx: R() < 0.5 ? R() * W * 0.34 : W - R() * W * 0.34,
      cy: R() * H,
      rx: 24 + R() * 52,
      ry: 18 + R() * 38,
      spd: 0.00035 + R() * 0.00045,
      phase: R() * Math.PI * 2,
      pulse: R() * Math.PI * 2,
      r: 1.5 + R() * 1.1,
    }));
  }

  /* -------------------------------------------------------------------
     Fairy-Tale Glowing Butterflies & Stardust Helper
     ------------------------------------------------------------------- */
  const BF_COLORS = {
    gold: { w1: 'rgba(255, 244, 206, 0.88)', w2: 'rgba(241, 198, 118, 0.62)', glow: 'rgba(255, 224, 148, 0.45)', dust: '#ffe4a3' },
    rose: { w1: 'rgba(255, 224, 236, 0.88)', w2: 'rgba(222, 126, 162, 0.62)', glow: 'rgba(232, 134, 170, 0.45)', dust: '#f7b9d0' },
    ivory: { w1: 'rgba(255, 252, 244, 0.84)', w2: 'rgba(182, 206, 242, 0.56)', glow: 'rgba(210, 226, 255, 0.40)', dust: '#eef4ff' },
  };

  function makeButterfly(x, y, tone = 'gold', couple = false, ephemeral = false) {
    return {
      x, y,
      vx: (R() - 0.5) * 0.9,
      vy: -(0.35 + R() * 0.55),
      scale: ephemeral ? 0.68 + R() * 0.32 : (couple ? 0.92 : 0.72 + R() * 0.28),
      flap: R() * Math.PI * 2,
      flapSpd: 0.16 + R() * 0.08,
      driftPhase: R() * Math.PI * 2,
      tone,
      pal: BF_COLORS[tone] || BF_COLORS.gold,
      couple,
      ephemeral,
      life: 1,
      angle: 0,
    };
  }

  function spawnFairyDust(x, y, color = '#ffe8b8', size = 2.6) {
    if (REDUCED || fairyDust.length > 90) return;
    fairyDust.push({
      x, y,
      vx: (R() - 0.5) * 0.65,
      vy: -(0.2 + R() * 0.55),
      life: 1,
      decay: 0.016 + R() * 0.018,
      size: size * (0.7 + R() * 0.6),
      color,
      star: R() > 0.45,
    });
  }

  function drawButterfly(ctx, bf) {
    const wing = Math.abs(Math.sin(bf.flap)); // silky 3D wing-beat compression
    const open = 0.18 + wing * 0.82;
    const s = bf.scale * 11.5;

    ctx.save();
    ctx.translate(bf.x, bf.y);
    ctx.rotate(bf.angle);
    ctx.globalAlpha = clamp(bf.life, 0, 1) * (bf.ephemeral ? 0.92 : 0.78);

    // Soft fairy halo around body
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * 2.1);
    g.addColorStop(0, bf.pal.glow);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, s * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Left & right scalloped wings (forewing + hindwing)
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side * open, 1);

      const wg = ctx.createLinearGradient(0, -s, s * 1.4, s);
      wg.addColorStop(0, bf.pal.w1);
      wg.addColorStop(1, bf.pal.w2);
      ctx.fillStyle = wg;

      // Upper forewing
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.1);
      ctx.bezierCurveTo(s * 0.5, -s * 1.15, s * 1.65, -s * 0.95, s * 1.25, -s * 0.05);
      ctx.bezierCurveTo(s * 0.95, s * 0.28, s * 0.35, s * 0.2, 0, s * 0.08);
      ctx.closePath();
      ctx.fill();

      // Lower hindwing
      ctx.beginPath();
      ctx.moveTo(0, s * 0.05);
      ctx.bezierCurveTo(s * 0.45, s * 0.15, s * 1.05, s * 0.55, s * 0.72, s * 1.02);
      ctx.bezierCurveTo(s * 0.38, s * 1.18, s * 0.08, s * 0.72, 0, s * 0.28);
      ctx.closePath();
      ctx.fill();

      ctx.restore();
    }

    // Tiny luminous body
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    ctx.ellipse(0, 0.5, s * 0.09, s * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function spawnCoupleButterflies(cx, cy) {
    if (REDUCED || butterflies.length > 9) return;
    butterflies.push(makeButterfly(cx - 14, cy, 'gold', false, true));
    butterflies.push(makeButterfly(cx + 14, cy + 8, 'rose', false, true));
    for (let i = 0; i < 10; i++) {
      spawnFairyDust(cx + (R() - 0.5) * 40, cy + (R() - 0.5) * 28, i % 2 ? '#ffe4a3' : '#f7b9d0', 3.2);
    }
  }
  resize();
  addEventListener('resize', resize);

  /* -------------------------------------------------------------------
     Shooting Stars & Multi-Stage Cinematic Fireworks
     ------------------------------------------------------------------- */
  function spawnMeteor() {
    if (REDUCED) return;
    const fromRight = R() > 0.35;
    const speed = 7 + R() * 5;
    const angle = fromRight ? Math.PI * (0.76 + R() * 0.12) : Math.PI * (0.12 + R() * 0.12);
    meteors.push({
      x: fromRight ? W * (0.35 + R() * 0.65) : W * (R() * 0.55),
      y: H * (0.04 + R() * 0.28),
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 1,
      len: 85 + R() * 95,
    });
  }

  const FW_PALETTES = [
    ['#fff6da', '#f3ca78', '#d99a3c'], // champagne gold
    ['#ffe7ee', '#e36e95', '#b93764'], // rosemary rose
    ['#eef5ff', '#9dbbf0', '#6d8fd1'], // moonlight blue
    ['#fff9ea', '#f5ecd4', '#f1cc7e'], // warm ivory
  ];

  function launchFirework(targetX, targetY, playAudio = true) {
    if (REDUCED) return;
    const pal = FW_PALETTES[(R() * FW_PALETTES.length) | 0];
    const startX = clamp(targetX + (R() - 0.5) * 140, W * 0.08, W * 0.92);
    rockets.push({
      x: startX,
      y: H + 10,
      tx: targetX,
      ty: targetY,
      vx: (targetX - startX) * 0.032,
      vy: -(Math.hypot(targetX - startX, H - targetY) * 0.022 + 5.2),
      pal,
      playAudio,
      trail: [],
    });
  }

  function burstAt(x, y, pal = null, power = 1, playAudio = true) {
    const colors = pal || FW_PALETTES[(R() * FW_PALETTES.length) | 0];
    const count = Math.floor((REDUCED ? 20 : 68) * power);
    flash = Math.min(0.24, flash + 0.09 * power);

    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (R() - 0.5) * 0.14;
      const spd = (1.6 + R() * 4.4) * power;
      sparks.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 1,
        decay: 0.0085 + R() * 0.011,
        size: 1.4 + R() * 1.7,
        color: colors[(R() * colors.length) | 0],
        twinkle: R() > 0.45,
        prevX: x,
        prevY: y,
      });
    }

    // Inner bright core ring
    for (let i = 0; i < 16; i++) {
      const a = R() * Math.PI * 2;
      const spd = 0.6 + R() * 1.4;
      sparks.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.85,
        decay: 0.02 + R() * 0.014,
        size: 2.2,
        color: '#fffaf0',
        twinkle: false,
        prevX: x,
        prevY: y,
      });
    }

    if (playAudio) {
      playChime(392 + R() * 440, 1.5, 0, 0.04);
      playPop();
    }
  }

  /* -------------------------------------------------------------------
     Audio Engine: Full-Screen Spotify Lyrics → Blends smoothly into
     the moonlit background as you scroll! Plays ONLY 19.2s → 71.5s.
     ------------------------------------------------------------------- */
  const bgMusic = $('#bgMusic');
  const spotifyBg = $('#spotifyBg');
  const lyricsViewport = $('#lyricsViewport');
  const lyricsList = $('#lyricsList');
  const lyricsProgress = $('#lyricsProgress');
  const lyricsPlayBtn = $('#lyricsPlayBtn');
  const mpCur = $('#mpCur');
  const mpDur = $('#mpDur');

  const SONG_START = 19.2;
  const SONG_END = 71.5;
  const SONG_LEN = SONG_END - SONG_START;
  const SONG_VOL = 0.64;

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  if (mpDur) mpDur.textContent = fmtTime(SONG_LEN);

  const SONG_LYRICS = [
    [19.2, 24.4, 'If we had one day on earth'],
    [24.4, 29.0, 'Who would you spend it with?'],
    [29.0, 34.0, 'If you could choose who wanted to kiss'],
    [34.0, 38.4, 'Who would that be?'],
    [38.4, 42.0, 'I wanna believe'],
    [42.0, 45.4, 'If tomorrow was not guaranteed'],
    [45.4, 48.0, 'Minutes to spare'],
    [48.0, 50.4, 'If I could choose'],
    [50.4, 55.4, 'I would spend every minute with you'],
    [55.4, 59.2, 'With you'],
    [59.2, 63.0, 'With you'],
    [63.0, 66.6, 'With you'],
    [66.6, 71.5, "I'd spend it with you"],
  ];

  // Build interactive Spotify-style lyric lines
  const lyricNodes = [];
  if (lyricsList) {
    SONG_LYRICS.forEach(([startAt, , text]) => {
      const p = document.createElement('p');
      p.className = 'lyric-line';
      p.setAttribute('role', 'listitem');
      p.textContent = text;
      p.addEventListener('click', () => {
        if (!bgMusic) return;
        isMuted = false;
        audioBtn.classList.remove('muted');
        audioBtn.setAttribute('aria-pressed', 'true');
        initAudio();
        try { bgMusic.currentTime = startAt; } catch { }
        bgMusic.play().then(() => {
          usingSong = true;
          document.body.classList.add('song-playing');
          fadeSong(SONG_VOL, 600);
          syncLyricsUI();
        }).catch(() => { });
      });
      lyricsList.appendChild(p);
      lyricNodes.push(p);
    });
  }

  let audioCtx = null;
  let masterGain = null;
  let padTimer = null;
  let isMuted = false;
  let usingSong = false;
  let songFadeTimer = null;
  let activeLyricIdx = -1;
  let loopingOut = false;

  // Smoothly center active lyric inside the fixed Spotify backdrop using GPU transform
  function centerActiveLyric(idx) {
    if (!lyricsList || !lyricsViewport || !lyricNodes.length) return;
    const safeIdx = clamp(idx < 0 ? 0 : idx, 0, lyricNodes.length - 1);
    const node = lyricNodes[safeIdx];
    const centerY = lyricsViewport.clientHeight * 0.44;
    const nodeMid = node.offsetTop + node.offsetHeight * 0.5;
    const shift = centerY - nodeMid;
    lyricsList.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
  }

  // Smoothly blend Spotify lyrics from foreground → subtle moonlit background (dirty-checked, zero blur!)
  let lastBlendY = -1;
  let lastFocusState = null;
  function updateLyricsBlend() {
    if (!spotifyBg) return;
    const sy = window.scrollY;
    if (Math.abs(sy - lastBlendY) < 2) return;
    lastBlendY = sy;
    const b = clamp(sy / (H * 0.72), 0, 1);
    const op = lerp(1.0, 0.15, b);
    const wash = lerp(0.86, 0.0, b);
    spotifyBg.style.setProperty('--lb-op', op.toFixed(3));
    spotifyBg.style.setProperty('--lb-wash', wash.toFixed(3));
    const focused = b < 0.22;
    if (focused !== lastFocusState) {
      lastFocusState = focused;
      document.body.classList.toggle('lyrics-focus', focused);
    }
  }
  addEventListener('resize', () => {
    lastBlendY = -1;
    centerActiveLyric(activeLyricIdx);
  });

  let lastPctStr = '';
  let lastSecStr = '';
  function syncLyricsUI() {
    if (!bgMusic) return;
    const t = bgMusic.currentTime;
    const rel = clamp(t - SONG_START, 0, SONG_LEN);

    // Dirty-checked progress bar & timecode (zero wasted layout writes!)
    if (lyricsProgress) {
      const pctStr = `${((rel / SONG_LEN) * 100).toFixed(1)}%`;
      if (pctStr !== lastPctStr) {
        lastPctStr = pctStr;
        lyricsProgress.style.width = pctStr;
      }
    }
    if (mpCur) {
      const secStr = fmtTime(rel);
      if (secStr !== lastSecStr) {
        lastSecStr = secStr;
        mpCur.textContent = secStr;
      }
    }

    // Find active line index
    let idx = -1;
    for (let i = 0; i < SONG_LYRICS.length; i++) {
      if (t >= SONG_LYRICS[i][0] && t < SONG_LYRICS[i][1]) {
        idx = i;
        break;
      }
    }

    if (idx !== activeLyricIdx) {
      activeLyricIdx = idx;
      lyricNodes.forEach((node, i) => {
        node.classList.toggle('active', i === idx);
        node.classList.toggle('past', idx >= 0 && i < idx);
      });
      centerActiveLyric(idx);
    }

    // Gently fade out at 69.7s and seamlessly loop back to 19.2s
    if (usingSong && !bgMusic.paused && !isMuted) {
      if (t >= SONG_END - 1.8 && !loopingOut) {
        loopingOut = true;
        fadeSong(0.02, 1700);
      }
      if (t >= SONG_END) {
        loopingOut = false;
        activeLyricIdx = -1;
        bgMusic.currentTime = SONG_START;
        bgMusic.volume = 0;
        fadeSong(SONG_VOL, 1600);
      }
    }
  }

  if (bgMusic) {
    bgMusic.addEventListener('timeupdate', syncLyricsUI);
    bgMusic.addEventListener('ended', () => {
      loopingOut = false;
      activeLyricIdx = -1;
      bgMusic.currentTime = SONG_START;
      if (!isMuted) {
        bgMusic.volume = 0;
        bgMusic.play().then(() => fadeSong(SONG_VOL, 1600)).catch(() => { });
      }
    });
  }

  function fadeSong(toVol, ms = 1600) {
    if (!bgMusic) return;
    clearInterval(songFadeTimer);
    const steps = 24;
    const stepTime = ms / steps;
    const startVol = bgMusic.volume;
    let i = 0;
    songFadeTimer = setInterval(() => {
      i++;
      const t = i / steps;
      bgMusic.volume = clamp(lerp(startVol, toVol, t), 0, 1);
      if (i >= steps) {
        clearInterval(songFadeTimer);
        if (toVol === 0 && isMuted) bgMusic.pause();
      }
    }, stepTime);
  }

  function seekToStartThenPlay() {
    if (bgMusic.currentTime < SONG_START || bgMusic.currentTime >= SONG_END) {
      try {
        bgMusic.currentTime = SONG_START;
      } catch {
        bgMusic.addEventListener('loadedmetadata', () => {
          bgMusic.currentTime = SONG_START;
        }, { once: true });
      }
    }
    loopingOut = false;
    bgMusic.volume = 0;
    const p = bgMusic.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        usingSong = true;
        document.body.classList.add('song-playing');
        clearInterval(padTimer);
        fadeSong(SONG_VOL, 1800);
        centerActiveLyric(0);
        syncLyricsUI();
      }).catch(() => {
        usingSong = false;
        document.body.classList.remove('song-playing');
        if (!isMuted) startMoonPad();
      });
    }
  }

  function tryPlaySong() {
    if (!bgMusic || isMuted) return;
    if (bgMusic.readyState >= 1) {
      seekToStartThenPlay();
    } else {
      bgMusic.addEventListener('loadedmetadata', seekToStartThenPlay, { once: true });
      bgMusic.load();
    }
  }

  function initAudio() {
    if (!audioCtx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AC();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = isMuted ? 0 : 0.72;
        masterGain.connect(audioCtx.destination);
      } catch (e) {
        audioCtx = null;
      }
    }
    if (!usingSong && !isMuted) {
      tryPlaySong();
    }
  }

  function startMoonPad() {
    if (!audioCtx || usingSong) return;
    const chords = [
      [174.61, 220.00, 261.63, 329.63],
      [146.83, 220.00, 261.63, 329.63],
      [116.54, 174.61, 220.00, 293.66],
      [130.81, 196.00, 220.00, 329.63],
    ];
    let idx = 0;
    const playChord = () => {
      if (!audioCtx || isMuted || usingSong) return;
      const now = audioCtx.currentTime;
      const notes = chords[idx++ % chords.length];
      notes.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const filt = audioCtx.createBiquadFilter();
        const g = audioCtx.createGain();
        osc.type = i === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        filt.type = 'lowpass';
        filt.frequency.setValueAtTime(620, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(i === 0 ? 0.032 : 0.012, now + 2.2);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 6.6);
        osc.connect(filt).connect(g).connect(masterGain);
        osc.start(now);
        osc.stop(now + 6.8);
      });
    };
    playChord();
    clearInterval(padTimer);
    padTimer = setInterval(playChord, 5800);
  }

  function playChime(freq, dur = 1.8, delay = 0, vol = 0.045) {
    if (!audioCtx || isMuted) return;
    const now = audioCtx.currentTime + delay;
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(usingSong ? vol * 0.35 : vol, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g).connect(masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  function playPop() {
    if (!audioCtx || isMuted) return;
    const now = audioCtx.currentTime;
    const bufLen = Math.floor(audioCtx.sampleRate * 0.22);
    const buf = audioCtx.createBuffer(1, bufLen, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      data[i] = (R() * 2 - 1) * Math.exp(-i / (bufLen * 0.25));
    }
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    const filt = audioCtx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 340 + R() * 260;
    filt.Q.value = 0.9;
    const g = audioCtx.createGain();
    g.gain.value = 0.045;
    src.connect(filt).connect(g).connect(masterGain);
    src.start(now);
  }

  const audioBtn = $('#audioToggle');
  function toggleAudioPlayback() {
    isMuted = !isMuted;
    audioBtn.classList.toggle('muted', isMuted);
    audioBtn.setAttribute('aria-pressed', String(!isMuted));

    if (isMuted) {
      document.body.classList.remove('song-playing');
      if (usingSong) fadeSong(0, 500);
      if (masterGain && audioCtx) {
        masterGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.2);
      }
    } else {
      initAudio();
      if (usingSong && bgMusic) {
        bgMusic.play().then(() => {
          document.body.classList.add('song-playing');
          fadeSong(SONG_VOL, 900);
          syncLyricsUI();
        }).catch(() => { });
      }
      if (masterGain && audioCtx) {
        masterGain.gain.setTargetAtTime(0.72, audioCtx.currentTime, 0.2);
      }
    }
  }
  audioBtn.addEventListener('click', toggleAudioPlayback);
  if (lyricsPlayBtn) lyricsPlayBtn.addEventListener('click', toggleAudioPlayback);

  /* -------------------------------------------------------------------
     Main 60fps Atmospheric Render Loop
     ------------------------------------------------------------------- */
  let lastT = 0;
  function render(t) {
    const dt = Math.min(48, t - lastT || 16);
    lastT = t;

    // Smooth calm camera/pointer parallax
    px = lerp(px, tx, 0.045);
    py = lerp(py, ty, 0.045);
    const docMax = Math.max(1, document.documentElement.scrollHeight - H);
    targetScrollP = clamp(window.scrollY / docMax, 0, 1);
    scrollP = lerp(scrollP, targetScrollP, 0.05);
    moonPhase = lerp(moonPhase, targetPhase, 0.03);
    moonVis = lerp(moonVis, targetMoonVis, 0.04);

    // ---- SKY CANVAS ----
    sCtx.clearRect(0, 0, W, H);

    // Subtle soft ambient sky flash from fireworks
    if (flash > 0.004) {
      sCtx.fillStyle = `rgba(255, 232, 200, ${flash * 0.22})`;
      sCtx.fillRect(0, 0, W, H);
      flash *= 0.92;
    }

    // Soft celestial nebula wash
    const neb = sCtx.createRadialGradient(
      W * (0.72 - scrollP * 0.35) + px * 18,
      H * (0.2 + Math.sin(scrollP * Math.PI) * 0.14) + py * 14,
      10,
      W * 0.5,
      H * 0.4,
      Math.max(W, H) * 0.78
    );
    neb.addColorStop(0, 'rgba(62, 92, 168, 0.16)');
    neb.addColorStop(0.5, 'rgba(84, 34, 68, 0.05)');
    neb.addColorStop(1, 'rgba(0, 0, 0, 0)');
    sCtx.fillStyle = neb;
    sCtx.fillRect(0, 0, W, H);

    // Parallax twinkling starfield + hero diffraction spikes
    for (const st of stars) {
      const tw = 0.42 + 0.58 * Math.sin(t * st.speed + st.phase);
      const sx = ((st.x + px * st.depth * 22) % W + W) % W;
      const sy = ((st.y - window.scrollY * st.depth * 0.12 + py * st.depth * 14) % H + H) % H;
      sCtx.globalAlpha = tw * (0.55 + st.depth * 0.45);
      sCtx.fillStyle = st.hue;
      sCtx.beginPath();
      sCtx.arc(sx, sy, st.r, 0, Math.PI * 2);
      sCtx.fill();

      if (st.hero && tw > 0.68) {
        const spLen = st.r * 5.2 * tw;
        sCtx.globalAlpha = (tw - 0.55) * 0.65;
        sCtx.strokeStyle = st.hue;
        sCtx.lineWidth = 0.8;
        sCtx.beginPath();
        sCtx.moveTo(sx - spLen, sy);
        sCtx.lineTo(sx + spLen, sy);
        sCtx.moveTo(sx, sy - spLen);
        sCtx.lineTo(sx, sy + spLen);
        sCtx.stroke();
      }
    }
    sCtx.globalAlpha = 1;

    // Shooting stars
    if (t > nextMeteorAt) {
      spawnMeteor();
      nextMeteorAt = t + 4800 + R() * 6200;
    }
    meteors = meteors.filter(m => {
      m.x += m.vx;
      m.y += m.vy;
      m.life -= 0.018;
      if (m.life <= 0) return false;
      const norm = Math.hypot(m.vx, m.vy) || 1;
      const txEnd = m.x - (m.vx / norm) * m.len * m.life;
      const tyEnd = m.y - (m.vy / norm) * m.len * m.life;
      const mg = sCtx.createLinearGradient(m.x, m.y, txEnd, tyEnd);
      mg.addColorStop(0, `rgba(255, 250, 232, ${m.life})`);
      mg.addColorStop(0.4, `rgba(180, 206, 255, ${m.life * 0.45})`);
      mg.addColorStop(1, 'rgba(180, 206, 255, 0)');
      sCtx.strokeStyle = mg;
      sCtx.lineWidth = 1.6;
      sCtx.beginPath();
      sCtx.moveTo(m.x, m.y);
      sCtx.lineTo(txEnd, tyEnd);
      sCtx.stroke();
      return true;
    });

    // Procedural floating Moon (orbits across the sky & yields gracefully to Scene 3's giant full moon!)
    const mRadius = Math.min(W, H) * (0.095 + scrollP * 0.04);
    const mX = W * (0.82 - Math.sin(scrollP * Math.PI * 0.9) * 0.24) + px * 16;
    const mY = H * (0.17 + Math.sin(scrollP * Math.PI) * 0.06) + py * 12;

    if (moonVis > 0.02) {
      sCtx.save();
      sCtx.globalAlpha = moonVis;

      // Soft outer corona
      const corona = sCtx.createRadialGradient(mX, mY, mRadius * 0.72, mX, mY, mRadius * 3.8);
      corona.addColorStop(0, 'rgba(245, 236, 212, 0.34)');
      corona.addColorStop(0.32, 'rgba(140, 170, 224, 0.12)');
      corona.addColorStop(1, 'rgba(140, 170, 224, 0)');
      sCtx.fillStyle = corona;
      sCtx.beginPath();
      sCtx.arc(mX, mY, mRadius * 3.8, 0, Math.PI * 2);
      sCtx.fill();

      // Detailed lunar disc with live phase
      renderMoonPhase(moonPhase);
      const drawSize = mRadius * 2.18;
      sCtx.drawImage(phaseBuf, mX - drawSize / 2, mY - drawSize / 2, drawSize, drawSize);
      sCtx.restore();
    }

    // ---- FX CANVAS (Bokeh + Rockets + Fireworks) ----
    fCtx.clearRect(0, 0, W, H);

    // Calm ambient floating moon-dust bokeh orbs
    for (const b of bokeh) {
      b.x += b.vx;
      b.y += b.vy * (dt / 16);
      if (b.y < -12) { b.y = H + 12; b.x = R() * W; }
      if (b.x < -12) b.x = W + 12;
      if (b.x > W + 12) b.x = -12;
      const pulse = 0.55 + 0.45 * Math.sin(t * 0.0014 + b.phase);
      const bg = fCtx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r * 2.4);
      const rgb = b.warm ? '245, 224, 172' : '168, 198, 248';
      bg.addColorStop(0, `rgba(${rgb}, ${b.alpha * pulse})`);
      bg.addColorStop(1, `rgba(${rgb}, 0)`);
      fCtx.fillStyle = bg;
      fCtx.beginPath();
      fCtx.arc(b.x, b.y, b.r * 2.4, 0, Math.PI * 2);
      fCtx.fill();
    }

    // Fireworks rockets ascending with comet tails
    fCtx.globalCompositeOperation = 'lighter';
    rockets = rockets.filter(rk => {
      rk.trail.push({ x: rk.x, y: rk.y });
      if (rk.trail.length > 9) rk.trail.shift();
      rk.x += rk.vx;
      rk.y += rk.vy;
      rk.vy += 0.065;

      for (let i = 0; i < rk.trail.length; i++) {
        const pt = rk.trail[i];
        const a = (i / rk.trail.length) * 0.65;
        fCtx.fillStyle = `rgba(255, 232, 180, ${a})`;
        fCtx.beginPath();
        fCtx.arc(pt.x, pt.y, 1.5 * (i / rk.trail.length), 0, Math.PI * 2);
        fCtx.fill();
      }
      if (rk.vy >= -0.6 || rk.y <= rk.ty) {
        burstAt(rk.x, rk.y, rk.pal, 1, rk.playAudio);
        return false;
      }
      return true;
    });

    // Firework willow sparks with silky velocity streak trails
    sparks = sparks.filter(sp => {
      sp.prevX = sp.x;
      sp.prevY = sp.y;
      sp.x += sp.vx;
      sp.y += sp.vy;
      sp.vx *= 0.978;
      sp.vy = sp.vy * 0.978 + 0.042;
      sp.life -= sp.decay;
      if (sp.life <= 0) return false;

      const alpha = sp.twinkle && R() > 0.72 ? sp.life * 0.35 : sp.life;
      fCtx.globalAlpha = clamp(alpha, 0, 1);
      fCtx.strokeStyle = sp.color;
      fCtx.lineWidth = sp.size;
      fCtx.lineCap = 'round';
      fCtx.beginPath();
      fCtx.moveTo(sp.prevX, sp.prevY);
      fCtx.lineTo(sp.x, sp.y);
      fCtx.stroke();
      return true;
    });
    fCtx.globalAlpha = 1;
    fCtx.globalCompositeOperation = 'source-over';

    // Dreamy wandering meadow fireflies
    if (!REDUCED && started) {
      for (const ff of fireflies) {
        const fxP = ff.cx + Math.sin(t * ff.spd + ff.phase) * ff.rx;
        const fyP = ff.cy + Math.sin(t * ff.spd * 2 + ff.phase) * ff.ry;
        const glow = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 0.0022 + ff.pulse), 2);
        const fg = fCtx.createRadialGradient(fxP, fyP, 0, fxP, fyP, ff.r * 5.2);
        fg.addColorStop(0, `rgba(255, 244, 198, ${glow * 0.85})`);
        fg.addColorStop(0.35, `rgba(241, 206, 122, ${glow * 0.35})`);
        fg.addColorStop(1, 'rgba(241, 206, 122, 0)');
        fCtx.fillStyle = fg;
        fCtx.beginPath();
        fCtx.arc(fxP, fyP, ff.r * 5.2, 0, Math.PI * 2);
        fCtx.fill();
      }
    }

    // Fairy-tale butterflies (with dancing couple pair gently swirling around!)
    if (!REDUCED) {
      let cA = null, cB = null;
      butterflies.forEach(b => {
        if (b.couple) {
          if (!cA) cA = b;
          else if (!cB) cB = b;
        }
      });

      butterflies = butterflies.filter(bf => {
        bf.flap += bf.flapSpd;
        bf.driftPhase += 0.014;

        if (bf.couple && cA && cB) {
          // Gentle romantic couple orbit: always find each other!
          const partner = bf === cA ? cB : cA;
          const baseDx = Math.sin(bf.driftPhase * 0.8) * 1.1;
          const baseDy = Math.cos(bf.driftPhase * 1.15) * 0.65 - 0.14;
          const dxP = partner.x - bf.x;
          const dyP = partner.y - bf.y;
          const dist = Math.hypot(dxP, dyP) || 1;
          const pull = dist > 78 ? 0.016 : dist < 30 ? -0.02 : 0;
          bf.vx = lerp(bf.vx, baseDx + (dxP / dist) * pull * dist * 0.25, 0.04);
          bf.vy = lerp(bf.vy, baseDy + (dyP / dist) * pull * dist * 0.25, 0.04);
          bf.x += bf.vx;
          bf.y += bf.vy;
          // Wrap gently around edges
          if (bf.x < -60) bf.x = W + 40;
          if (bf.x > W + 60) bf.x = -40;
          if (bf.y < -60) bf.y = H + 30;
          if (bf.y > H + 60) bf.y = -30;
        } else if (bf.ephemeral) {
          bf.x += Math.sin(bf.driftPhase * 2.2) * 1.1 + bf.vx;
          bf.y += bf.vy - 0.25;
          bf.life -= 0.0042;
        } else {
          bf.x += Math.sin(bf.driftPhase * 1.1) * 0.72 + bf.vx * 0.35;
          bf.y += Math.cos(bf.driftPhase * 0.9) * 0.48 - 0.12;
          if (bf.x < -50) bf.x = W + 40;
          if (bf.x > W + 50) bf.x = -40;
          if (bf.y < -50) bf.y = H + 30;
          if (bf.y > H + 50) bf.y = -30;
        }

        bf.angle = lerp(bf.angle, Math.sin(bf.driftPhase * 1.5) * 0.28 + bf.vx * 0.12, 0.08);

        // Occasional delicate wing stardust mote
        if (R() > 0.88 && started) {
          spawnFairyDust(bf.x, bf.y + 4, bf.pal.dust, 2.0);
        }

        drawButterfly(fCtx, bf);
        return bf.life > 0;
      });

      // Tiny fairy-dust 4-point star sparkles
      fairyDust = fairyDust.filter(d => {
        d.x += d.vx;
        d.y += d.vy;
        d.life -= d.decay;
        if (d.life <= 0) return false;
        fCtx.save();
        fCtx.globalAlpha = clamp(d.life, 0, 1);
        fCtx.fillStyle = d.color;
        if (d.star) {
          const s = d.size * d.life;
          fCtx.translate(d.x, d.y);
          fCtx.beginPath();
          fCtx.moveTo(0, -s * 1.8);
          fCtx.lineTo(s * 0.45, -s * 0.45);
          fCtx.lineTo(s * 1.8, 0);
          fCtx.lineTo(s * 0.45, s * 0.45);
          fCtx.lineTo(0, s * 1.8);
          fCtx.lineTo(-s * 0.45, s * 0.45);
          fCtx.lineTo(-s * 1.8, 0);
          fCtx.lineTo(-s * 0.45, -s * 0.45);
          fCtx.closePath();
          fCtx.fill();
        } else {
          fCtx.beginPath();
          fCtx.arc(d.x, d.y, d.size * 0.65 * d.life, 0, Math.PI * 2);
          fCtx.fill();
        }
        fCtx.restore();
        return true;
      });
    }

    if (!document.hidden) {
      updatePhotoReveals();
      updateCameraMotion();
      updateLyricsBlend();
      if (usingSong && bgMusic && !bgMusic.paused) syncLyricsUI();
    }

    if (!document.hidden) {
      requestAnimationFrame(render);
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      lastT = performance.now();
      requestAnimationFrame(render);
    }
  });
  requestAnimationFrame(render);

  /* -------------------------------------------------------------------
     "Nammal" Climax Touch Awakening (Photo C)
     Warm golden-rose moon bloom, expanding ripple, constellation arc,
     drifting sparks, shooting star & hidden love-note reveal!
     ------------------------------------------------------------------- */
  const posterScene = $('#scene-3');
  const nammalParticles = $('#nammalParticles');
  const nammalCaption = $('#nammalCaption');
  let nammalAwake = false;
  let nammalChimed = false;
  let nammalSparkTimer = null;

  function spawnNammalSpark(xPct, yPct) {
    if (!nammalParticles || REDUCED) return;
    const sp = document.createElement('i');
    sp.className = 'n-spark';
    const sz = 4 + R() * 7;
    sp.style.width = `${sz}px`;
    sp.style.height = `${sz}px`;
    sp.style.left = `${xPct + (R() - 0.5) * 26}%`;
    sp.style.top = `${yPct + (R() - 0.5) * 18}%`;
    sp.style.setProperty('--sx', `${(R() - 0.5) * 120}px`);
    sp.style.setProperty('--sy', `${-(90 + R() * 140)}px`);
    sp.style.setProperty('--sd', `${2.4 + R() * 1.8}s`);
    nammalParticles.appendChild(sp);
    setTimeout(() => sp.remove(), 4400);
  }

  function setNammalState(active, xPct = 50, yPct = 42) {
    if (!posterScene) return;
    nammalAwake = active;
    posterScene.classList.toggle('awakened', active);

    if (active) {
      if (nammalCaption) {
        nammalCaption.innerHTML = '<em>“Nammal”</em> — always my favourite view. I love you, Rosemary.';
      }
      if (!nammalChimed) {
        nammalChimed = true;
        initAudio();
        [392, 493.88, 587.33, 783.99, 987.77].forEach((f, i) => playChime(f, 2.4, i * 0.12, 0.032));
        spawnMeteor();
        for (let i = 0; i < 12; i++) spawnNammalSpark(xPct, yPct);
        // Release a glowing couple of fairy-tale butterflies right in front of the Full Moon!
        if (posterScene) {
          const pb = posterScene.getBoundingClientRect();
          spawnCoupleButterflies(pb.left + pb.width * 0.5, pb.top + pb.height * 0.48);
        }
      }
      clearInterval(nammalSparkTimer);
      nammalSparkTimer = setInterval(() => {
        spawnNammalSpark(25 + R() * 50, 28 + R() * 48);
      }, 280);
    } else {
      clearInterval(nammalSparkTimer);
      nammalChimed = false;
      if (nammalCaption) {
        nammalCaption.innerHTML = '<em>“The moon is beautiful, isn’t it?”</em> — Touch us to awaken the moon.';
      }
    }
  }

  /* -------------------------------------------------------------------
     Interactive Photo Reveal (STRICTLY B&W until cursor hover/touch!)
     + Smooth inertia spotlight + creative full-bloom climax on "Nammal"
     ------------------------------------------------------------------- */
  const photoCards = $$('.photo-card');
  photoCards.forEach(card => {
    const isPoster = card.classList.contains('poster-figure');
    card._rad = 0;
    card._cx = 50;
    card._cy = 36;
    card._tx = 50;
    card._ty = 36;
    card._touching = false;
    card._toggled = false; // enables clean tap-to-reveal on mobile touchscreens!

    const updatePointer = (e) => {
      const b = card.getBoundingClientRect();
      const xPct = clamp(((e.clientX - b.left) / b.width) * 100, 0, 100);
      const yPct = clamp(((e.clientY - b.top) / b.height) * 100, 0, 100);
      const wasActive = card._touching || card._toggled;
      card._touching = true;
      card._tx = xPct;
      card._ty = yPct;
      card.classList.add('touching');
      card.style.setProperty('--mx', `${xPct}%`);
      card.style.setProperty('--my', `${yPct}%`);

      if (isPoster) {
        if (!wasActive) setNammalState(true, xPct, yPct);
        else if (R() > 0.72) spawnNammalSpark(xPct, yPct);
      } else if (!REDUCED && e.pointerType === 'mouse') {
        // Gentle tilt only for desktop mouse pointers
        const nx = (xPct - 50) / 50;
        const ny = (yPct - 50) / 50;
        card.style.transform = `rotateX(${-ny * 3}deg) rotateY(${nx * 3}deg)`;
      }
    };

    const resetPointer = (e) => {
      if (e && e.pointerType === 'touch') {
        // On phones, keep colour/moon-awakening revealed after a tap until tapped again!
        card._touching = false;
        if (!card._toggled) {
          card.classList.remove('touching');
          if (isPoster) setNammalState(false);
        }
        return;
      }
      card._touching = false;
      card.classList.remove('touching');
      if (isPoster) {
        setNammalState(false);
      } else {
        card.style.transform = '';
      }
    };

    card.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse') updatePointer(e);
    });
    card.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse' || e.buttons > 0 || card._touching) updatePointer(e);
    });
    card.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch') {
        const b = card.getBoundingClientRect();
        const xPct = clamp(((e.clientX - b.left) / b.width) * 100, 0, 100);
        const yPct = clamp(((e.clientY - b.top) / b.height) * 100, 0, 100);
        card._toggled = !card._toggled;
        card._tx = xPct;
        card._ty = yPct;
        card.classList.toggle('touching', card._toggled);
        if (isPoster) {
          setNammalState(card._toggled, xPct, yPct);
        }
      } else {
        updatePointer(e);
      }
    });
    card.addEventListener('pointerleave', resetPointer);
    card.addEventListener('pointerup', resetPointer);
    card.addEventListener('pointercancel', resetPointer);
  });

  function updatePhotoReveals() {
    for (const card of photoCards) {
      const isPoster = card.classList.contains('poster-figure');
      const isLit = card._touching || card._toggled;
      const target = isLit ? (isPoster ? 155 : (card._toggled && !card._touching ? 155 : 34)) : 0;

      const prevRad = card._rad;
      const prevCx = card._cx;
      const prevCy = card._cy;
      const rate = isPoster && isLit ? 0.055 : (isLit ? 0.14 : 0.085);
      card._rad = lerp(card._rad, target, rate);
      card._cx = lerp(card._cx, card._tx, 0.18);
      card._cy = lerp(card._cy, card._ty, 0.18);

      // Snap cleanly so idle cards incur zero CSS writes
      if (Math.abs(card._rad - target) < 0.12) card._rad = target;
      if (Math.abs(card._cx - card._tx) < 0.12) card._cx = card._tx;
      if (Math.abs(card._cy - card._ty) < 0.12) card._cy = card._ty;

      if (Math.abs(card._rad - prevRad) > 0.05) card.style.setProperty('--rad', `${card._rad.toFixed(1)}%`);
      if (Math.abs(card._cx - prevCx) > 0.05) card.style.setProperty('--x', `${card._cx.toFixed(1)}%`);
      if (Math.abs(card._cy - prevCy) > 0.05) card.style.setProperty('--y', `${card._cy.toFixed(1)}%`);
    }
  }

  /* -------------------------------------------------------------------
     Subtle, calm camera depth (dirty-checked — zero wasted DOM writes!)
     ------------------------------------------------------------------- */
  const heroContent = $('.hero-content');
  const heroSec = $('#hero');
  const posterMoon = $('.poster-moon');
  const posterSecEl = $('#scene-3');
  let lastCamY = -1;

  function updateCameraMotion() {
    if (REDUCED) return;
    const sy = window.scrollY;
    if (Math.abs(sy - lastCamY) < 2) return;
    lastCamY = sy;

    if (heroContent && heroSec) {
      const b = heroSec.getBoundingClientRect();
      if (b.bottom > 0 && b.top < H) {
        const k = clamp(-b.top / (H * 0.9), 0, 1);
        heroContent.style.transform = `translate3d(0, ${(k * -28).toFixed(1)}px, 0)`;
        heroContent.style.opacity = `${(1 - k * 0.9).toFixed(3)}`;
      }
    }

    if (posterMoon && posterSecEl) {
      const b = posterSecEl.getBoundingClientRect();
      if (b.bottom > 0 && b.top < H) {
        const prog = clamp((b.top + b.height * 0.5 - H * 0.5) / H, -1, 1);
        posterMoon.style.setProperty('--moon-py', `${(prog * 22).toFixed(1)}px`);
      }
    }
  }

  /* -------------------------------------------------------------------
     Scene Observer & Chapter Rail Synchronization
     ------------------------------------------------------------------- */
  const scenes = $$('.scene');
  const railDots = $$('.rail-dot');

  const sceneIO = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('on');
        const id = entry.target.id;
        railDots.forEach(d => d.classList.toggle('active', d.dataset.scene === id));

        // Morph the Moon phase smoothly as the story progresses
        const ph = parseFloat(entry.target.dataset.phase);
        if (!Number.isNaN(ph)) targetPhase = ph;
        // Fade sky moon gently during Scene 3 where the giant full moon sits behind Photo C
        targetMoonVis = id === 'scene-3' ? 0.0 : 1.0;
      }
    });
  }, { threshold: 0.34 });

  /* -------------------------------------------------------------------
     Opening Curtain ("Yes, it is") & Replay Film
     ------------------------------------------------------------------- */
  const intro = $('#intro');
  document.body.classList.add('locked');

  function startFilm() {
    if (started) return;
    started = true;
    initAudio();
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => { });
    }
    playChime(587.33, 2.2, 0.05, 0.016);

    document.body.classList.remove('locked');
    document.body.classList.add('playing');
    intro.classList.add('go');

    scenes.forEach(sc => sceneIO.observe(sc));
    $('#lyrics-open').classList.add('on');
    scrollTo({ top: 0, behavior: 'instant' });
    updateLyricsBlend();
    centerActiveLyric(0);

    // Subtle welcome spark
    setTimeout(() => spawnMeteor(), 1600);
  }

  $('#start').addEventListener('click', startFilm);

  $('#replay').addEventListener('click', () => {
    scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => {
      started = false;
      document.body.classList.remove('playing', 'lyrics-focus');
      document.body.classList.add('locked');
      intro.classList.remove('go');
    }, 650);
  });

  /* -------------------------------------------------------------------
     Live Countdown to Midnight Jan 1, 2027 + Finale Fireworks
     ------------------------------------------------------------------- */
  const targetMidnight = new Date('2027-01-01T00:00:00+05:30').getTime();
  const fallbackLocal = new Date(2027, 0, 1).getTime();
  const endTime = Number.isFinite(targetMidnight) ? targetMidnight : fallbackLocal;
  const countEl = $('#count');
  const headEl = $('#head');
  const subheadEl = $('#subhead');
  const showLabel = $('#showLabel');
  let reachedMidnight = Date.now() >= endTime;

  function renderCountdown(secs) {
    const d = Math.floor(secs / 86400);
    const h = Math.floor((secs % 86400) / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    const parts = [
      ['Days', d],
      ['Hours', h],
      ['Min', m],
      ['Sec', s],
    ];
    countEl.innerHTML = parts
      .map(([lbl, val]) => `<div class="count-unit"><b class="count-num">${String(val).padStart(2, '0')}</b><span class="count-lbl">${lbl}</span></div>`)
      .join('');
  }

  function triggerCelebration(scrollInto = true) {
    headEl.textContent = 'Happy New Year 2027, Rosemary!';
    headEl.classList.add('celebrating');
    subheadEl.textContent = 'May this year hold every joy you deserve — and I’ll be right beside you under every moon.';
    showLabel.textContent = 'Replay fireworks';
    targetPhase = 1.0;

    if (scrollInto) {
      $('#countdown').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    clearInterval(celebrateTimer);
    let shots = 0;
    // Opening grand salvo
    launchFirework(W * 0.3, H * 0.28, true);
    setTimeout(() => launchFirework(W * 0.7, H * 0.25, true), 260);
    setTimeout(() => launchFirework(W * 0.5, H * 0.2, true), 520);

    celebrateTimer = setInterval(() => {
      launchFirework(W * (0.14 + R() * 0.72), H * (0.14 + R() * 0.36), true);
      if (++shots >= 18) clearInterval(celebrateTimer);
    }, 520);
  }

  if (reachedMidnight) {
    headEl.textContent = 'Happy New Year 2027, Rosemary!';
    headEl.classList.add('celebrating');
    subheadEl.textContent = 'Welcome to 2027, my love — under our full moon.';
    showLabel.textContent = 'Celebrate again';
  }

  function tick() {
    const secs = Math.max(0, Math.floor((endTime - Date.now()) / 1000));
    renderCountdown(secs);
    if (secs === 0 && !reachedMidnight) {
      reachedMidnight = true;
      if (!started) startFilm();
      triggerCelebration(true);
    }
  }
  tick();
  setInterval(tick, 1000);

  $('#show').addEventListener('click', () => {
    initAudio();
    triggerCelebration(false);
  });

  /* -------------------------------------------------------------------
     3D Wax-Sealed Letter Card
     ------------------------------------------------------------------- */
  const letterCard = $('.card');
  function toggleLetter() {
    initAudio();
    const isOpen = letterCard.classList.toggle('f');
    letterCard.setAttribute('aria-expanded', String(isOpen));
    if (isOpen) {
      [523.25, 659.25, 783.99].forEach((f, i) => playChime(f, 1.9, i * 0.12, 0.035));
    } else {
      playChime(392, 1.1, 0, 0.025);
    }
  }
  letterCard.addEventListener('click', toggleLetter);
  letterCard.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleLetter();
    }
  });

  /* -------------------------------------------------------------------
     Sky Lantern Wish Release (persisted in localStorage)
     ------------------------------------------------------------------- */
  const WISH_KEY = 'rosemary_alfy_2027_wishes_v2';
  try { localStorage.removeItem('rosemary_alfy_2027_wishes'); } catch { }
  const wishForm = $('#wishForm');
  const wishInput = $('#wishInput');
  const lanternLayer = $('#lanternLayer');
  const wishArchive = $('#wishArchive');
  const toastEl = $('#toast');
  let toastTimer = null;

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2800);
  }

  function loadWishes() {
    try {
      const saved = JSON.parse(localStorage.getItem(WISH_KEY) || '[]');
      return Array.isArray(saved) ? saved.slice(-6) : [];
    } catch {
      return [];
    }
  }

  function renderWishArchive(list) {
    if (!list.length) {
      wishArchive.innerHTML = '';
      return;
    }
    wishArchive.innerHTML = list
      .map(w => `<span class="wish-chip">✦ ${escapeHtml(w)}</span>`)
      .join('');
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  }

  function releaseLantern(text) {
    const lan = document.createElement('div');
    lan.className = 'lan';
    lan.textContent = text;
    lan.style.left = `${clamp(18 + R() * (W - 134), 16, Math.max(16, W - 116))}px`;
    lan.style.setProperty('--dur', `${10 + R() * 3.5}s`);
    lan.style.setProperty('--swayA', `${(R() - 0.5) * 90}px`);
    lan.style.setProperty('--swayB', `${(R() - 0.5) * 110}px`);
    lan.style.setProperty('--swayC', `${(R() - 0.5) * 90}px`);
    lanternLayer.appendChild(lan);
    setTimeout(() => lan.remove(), 14500);
  }

  const initialWishes = loadWishes();
  renderWishArchive(initialWishes);

  wishForm.addEventListener('submit', e => {
    e.preventDefault();
    initAudio();
    const text = wishInput.value.trim() || 'Nammal, ennum';
    releaseLantern(text);
    wishInput.value = '';

    // Save locally so Rosemary sees her wishes when she returns
    const updated = [...loadWishes(), text].slice(-6);
    try { localStorage.setItem(WISH_KEY, JSON.stringify(updated)); } catch { }
    renderWishArchive(updated);

    // Companion shimmer burst & warm chime
    [523.25, 659.25, 987.77].forEach((f, i) => playChime(f, 2.2, i * 0.14, 0.036));
    burstAt(W * 0.5, H * 0.42, FW_PALETTES[0], 0.72, false);
    showToast('Your wish is drifting toward the moon');
  });

  /* -------------------------------------------------------------------
     Pointer Parallax & Click-Anywhere Fireworks
     ------------------------------------------------------------------- */
  addEventListener('pointermove', e => {
    tx = e.clientX / W - 0.5;
    ty = e.clientY / H - 0.5;
    // Whisper-soft fairy-dust sparkle trail following cursor
    if (started && !REDUCED) {
      const now = performance.now();
      if (now - lastDustAt > 140) {
        lastDustAt = now;
        const tone = R() > 0.5 ? '#ffe8b8' : R() > 0.4 ? '#f7b9d0' : '#fffdf4';
        spawnFairyDust(e.clientX + (R() - 0.5) * 10, e.clientY + (R() - 0.5) * 10, tone, 2.0);
      }
    }
  });

  addEventListener('click', e => {
    if (!started) return;
    if (e.target.closest('button, input, a, .card, .photo-card, #intro, .mini-player, .lyric-line')) return;
    initAudio();
    burstAt(e.clientX, e.clientY, null, 0.95, true);
  });
})();
