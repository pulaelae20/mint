(() => {
  'use strict';

  // =========================================================================
  // Config (แก้ข้อความ LINE / เรื่อง / ข้อความลับได้ง่ายๆ ตรงนี้)
  // =========================================================================
  const LINE_MESSAGE = 'ตกลง! เป็นแฟนกันนะ';
  const LINE_URL = `https://line.me/R/msg/text/?${encodeURIComponent(LINE_MESSAGE)}`;

  // ขั้นตอนที่ 1: ทีละ 1 หน้าต่อ 1 ประโยค (แก้ข้อความได้ง่ายๆ ที่นี่)
  const storySentences = [
    'จะปีใหม่แล้ว',
    'ภูแลขอขอบคุณพี่มิ้น',
    'ที่ดูแล',
    'ให้คำแนะนำ',
    'และอะไรหลายๆอย่างเป็นอย่างดี',
    'ถึงบางทีภูแลจะดื้อไปบ้าง',
    'พูดแรงไปบ้าง',
    'แต่ภูแลก็รักนะะ',
    'ภูแลขอโทษที่ทำอะไรหลายๆอย่างไม่ดี',
    'แต่ที่ใจที่มีพี่มิ้นเป็นพี่นะะะ',
    'และนี้คือของขวัญปีใหม่จากภูแล',
  ];

  // ขั้นตอนที่ 2: ข้อความลับใต้บัตรขูด
  const SCRATCH_MESSAGE = 'แค่อยากจะบอกว่า....';
  const SCRATCH_REVEAL_RATIO = 0.38;

  // ลำดับเวลาการแสดงผลในฉากที่ 3 (วินาที นับตั้งแต่เข้าฉากขอเป็นแฟน)
  const TIMELINE = {
    BLOOM_DONE: 5.8,       // 1. ช่อดอกไม้ก่อตัวและบานเต็มที่
    SHOW_MESSAGE: 6.1,     // 2. ขึ้นข้อความ "เป็นแฟนกันนะ"
    SHOW_YES: 7.35,        // 3. แสดงปุ่ม YES
    SHOW_NO: 8.1,          // 4. แสดงปุ่ม NO
  };

  // พฤติกรรมปุ่ม NO (หนีในกรอบปลอดภัย ไม่ย่อ/ไม่ขยาย YES)
  const NO_FLEE_DEBOUNCE_MS = 150;
  // ข้อความที่วนเปลี่ยนบนปุ่ม NO ทุกครั้งที่หนี (แก้ได้ที่นี่)
  const NO_LABELS = ['NO'];

  // เพลงพื้นหลัง: เพลงรัก - Three Man Down (อ้างอิง http://www.youtube.com/watch?v=CzsmdST83GE)
  // ใช้ไฟล์ท้องถิ่น music.mp3 ที่อยู่โฟลเดอร์เดียวกับ index.html
  const MUSIC_VOLUME = 0.45;

  // =========================================================================
  // DOM Elements
  // =========================================================================
  const bgCanvas = document.getElementById('bgCanvas');
  const bgCtx = bgCanvas.getContext('2d');
  const safeProbe = document.getElementById('safeProbe');
  const app = document.getElementById('app');

  // Step 1
  const stepWords = document.getElementById('stepWords');
  const wordsStage = document.querySelector('.words-stage');
  const sentenceText = document.getElementById('sentenceText');
  const sentenceCounter = document.getElementById('sentenceCounter');
  const prevSentence = document.getElementById('prevSentence');
  const nextSentence = document.getElementById('nextSentence');
  const stepDots = document.getElementById('stepDots');
  const scrollHint = document.getElementById('scrollHint');
  const scrollHintLabel = document.getElementById('scrollHintLabel');

  // Step 2
  const stepScratch = document.getElementById('stepScratch');
  const scratchCard = document.getElementById('scratchCard');
  const scratchCanvas = document.getElementById('scratchCanvas');
  const sCtx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  const scratchBurst = document.getElementById('scratchBurst');
  const scratchTip = document.getElementById('scratchTip');
  const secretText = document.getElementById('secretText');

  // Step 3 (ช่อดอกกุหลาบเดิม)
  const stepAsk = document.getElementById('stepAsk');
  const bouquetWrap = document.getElementById('bouquetWrap');
  const bouquetCanvas = document.getElementById('bouquetCanvas');
  const bCtx = bouquetCanvas.getContext('2d');
  const fxCanvas = document.getElementById('fxCanvas');
  const fxCtx = fxCanvas.getContext('2d');

  const loveMessage = document.getElementById('loveMessage');
  const yesBtn = document.getElementById('yesBtn');
  const noBtn = document.getElementById('noBtn');
  const noLabel = noBtn.querySelector('.btn-label');
  const celebration = document.getElementById('celebration');

  // เพลงพื้นหลัง
  const bgMusic = document.getElementById('bgMusic');
  const musicToggle = document.getElementById('musicToggle');
  const musicState = musicToggle.querySelector('.music-state');

  // Offscreen pixel buffer สำหรับสไตล์ Pixel / Particle Sparkle Art
  const PW = 160;
  const PH = 160;
  const pixelCanvas = document.createElement('canvas');
  pixelCanvas.width = PW;
  pixelCanvas.height = PH;
  const pCtx = pixelCanvas.getContext('2d');
  const imgData = pCtx.createImageData(PW, PH);
  const imgBytes = imgData.data;
  const zBuf = new Float32Array(PW * PH);

  // Offscreen bloom buffer สำหรับแสงฟุ้งนุ่มๆ รอบช่อ
  const bloomCanvas = document.createElement('canvas');
  bloomCanvas.width = 96;
  bloomCanvas.height = 96;
  const bloomCtx = bloomCanvas.getContext('2d');

  // =========================================================================
  // State
  // =========================================================================
  const state = {
    phase: 'words', // 'words' | 'scratch' | 'ask'
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    safe: { top: 16, right: 14, bottom: 26, left: 14 },
    bWidth: 360,
    bHeight: 360,
    startTime: performance.now(),
    bouquetStart: 0,
    elapsed: 0,
    messageShown: false,
    yesShown: false,
    noShown: false,
    accepted: false,
    noFlees: 0,
    noFleeActive: false,
    noPos: { x: 0, y: 0 },
    lastNoFlee: 0,
    auraLit: false,
    sentenceIndex: 0,
    targetProgress: 0,  // ระยะที่รับจาก wheel / touchmove / snap
    smoothProgress: 0,  // ระยะที่ลอยตามแบบ exponential lerp ทุกเฟรม
    sentenceProgress: 0,
    wordsFinishing: false,
    scratchRevealed: false,
    musicOn: false,
    musicBlocked: false,
    musicUserMuted: false,
    musicUnavailable: false,
  };

  // =========================================================================
  // Utilities
  // =========================================================================
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  // Deterministic PRNG เพื่อให้ช่อดอกไม้คงรูปสวยงามทุกครั้งที่เปิด
  let seed = 14022026;
  const sRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const rand = (min, max) => min + Math.random() * (max - min);

  // =========================================================================
  // Resize & Canvas Setup
  // =========================================================================
  function updateSafeArea() {
    const cs = getComputedStyle(safeProbe);
    state.safe = {
      top: parseFloat(cs.paddingTop) || 16,
      right: parseFloat(cs.paddingRight) || 14,
      bottom: parseFloat(cs.paddingBottom) || 26,
      left: parseFloat(cs.paddingLeft) || 14,
    };
  }

  function resizeBouquet() {
    const rect = bouquetWrap.getBoundingClientRect();
    state.bWidth = Math.max(200, Math.round(rect.width || Math.min(state.width * 0.9, 360)));
    state.bHeight = Math.max(200, Math.round(rect.height || state.bWidth));
    bouquetCanvas.width = Math.floor(state.bWidth * state.dpr);
    bouquetCanvas.height = Math.floor(state.bHeight * state.dpr);
    bCtx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
  }

  function resize() {
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);
    updateSafeArea();

    bgCanvas.width = Math.floor(state.width * state.dpr);
    bgCanvas.height = Math.floor(state.height * state.dpr);
    bgCanvas.style.width = `${state.width}px`;
    bgCanvas.style.height = `${state.height}px`;
    bgCtx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    fxCanvas.width = Math.floor(state.width * state.dpr);
    fxCanvas.height = Math.floor(state.height * state.dpr);
    fxCanvas.style.width = `${state.width}px`;
    fxCanvas.style.height = `${state.height}px`;
    fxCtx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    // ช่อดอกกุหลาบทำงานเฉพาะฉากที่ 3 (ไม่ให้ไปชน scroll/scratch ของฉากก่อนหน้า)
    if (state.phase === 'ask') {
      resizeBouquet();
      if (state.noFleeActive) clampNoPosition();
    } else if (state.phase === 'scratch' && !state.scratchRevealed) {
      initScratchCanvas();
    }

    seedStarfield();
  }

  // =========================================================================
  // Starfield Background (ดาวและประกายแสง 4 แฉกเหมือนคลิปตัวอย่าง)
  // =========================================================================
  let bgStars = [];
  let bgGlints = [];

  function seedStarfield() {
    const area = state.width * state.height;
    const starCount = clamp(Math.floor(area / 1200), 150, 320);
    const glintCount = clamp(Math.floor(area / 5200), 34, 78);

    bgStars = Array.from({ length: starCount }, () => ({
      x: Math.random() * state.width,
      y: Math.random() * state.height,
      r: rand(0.45, 1.55),
      base: rand(0.18, 0.85),
      speed: rand(0.7, 2.2),
      phase: rand(0, Math.PI * 2),
      tint: Math.random() < 0.18 ? '#fff1d4' : Math.random() < 0.35 ? '#eef4ff' : '#ffffff',
    }));

    bgGlints = Array.from({ length: glintCount }, () => ({
      x: Math.random() * state.width,
      y: Math.random() * state.height,
      size: rand(5, 15.5),
      speed: rand(0.55, 1.6),
      phase: rand(0, Math.PI * 2),
      maxAlpha: rand(0.38, 0.95),
      tint: Math.random() < 0.22 ? '#ffefd2' : '#ffffff',
      rot: Math.random() < 0.16 ? Math.PI / 4 : 0, // ส่วนใหญ่ตั้งตรงเหมือนคลิป
    }));
  }

  // วาดประกายแสง 4 แฉกแบบคม (Cross Starlight Glint)
  function drawSharpGlint(ctx, x, y, size, alpha, color, rot = 0) {
    if (alpha <= 0.02 || size <= 0.5) return;
    ctx.save();
    ctx.translate(x, y);
    if (rot !== 0) ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;

    const w = Math.max(0.55, size * 0.085);
    // แฉกตั้ง
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.quadraticCurveTo(w, 0, 0, size);
    ctx.quadraticCurveTo(-w, 0, 0, -size);
    ctx.closePath();
    ctx.fill();

    // แฉกนอน
    ctx.beginPath();
    ctx.moveTo(-size * 0.92, 0);
    ctx.quadraticCurveTo(0, w, size * 0.92, 0);
    ctx.quadraticCurveTo(0, -w, -size * 0.92, 0);
    ctx.closePath();
    ctx.fill();

    // แกนสว่างตรงกลาง
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(0.75, size * 0.115), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function renderBackground(sec) {
    bgCtx.fillStyle = '#000000';
    bgCtx.fillRect(0, 0, state.width, state.height);

    // ดาวจุดเล็กๆ ทั่วจอ
    for (let i = 0; i < bgStars.length; i++) {
      const s = bgStars[i];
      const tw = 0.5 + 0.5 * Math.sin(sec * s.speed + s.phase);
      const a = clamp(s.base * (0.3 + tw * 0.9), 0.05, 1);
      bgCtx.globalAlpha = a;
      bgCtx.fillStyle = s.tint;
      bgCtx.beginPath();
      bgCtx.arc(s.x, s.y, s.r * (0.85 + tw * 0.25), 0, Math.PI * 2);
      bgCtx.fill();
    }
    bgCtx.globalAlpha = 1;

    // ประกายแสง 4 แฉกวิบวับ
    for (let i = 0; i < bgGlints.length; i++) {
      const g = bgGlints[i];
      const wave = 0.5 + 0.5 * Math.sin(sec * g.speed + g.phase);
      const sharp = Math.pow(wave, 2.2);
      const alpha = g.maxAlpha * (0.1 + sharp * 0.9);
      const sz = g.size * (0.48 + sharp * 0.72);
      drawSharpGlint(bgCtx, g.x, g.y, sz, alpha, g.tint, g.rot);
    }
  }

  // =========================================================================
  // 3D Bouquet Data Generation (Paper, Bow, Stems, Leaves, 19 Spiral Roses)
  // =========================================================================
  const WRAP_POINTS = [];       // กระดาษห่อสีขาวเงินมีรอยยับพับแบบ 3D
  const PAPER_RIM_ANCHORS = []; // จุดยึดประกายแสงตามขอบกระดาษ
  const BOW_POINTS = [];        // โบว์สีแชมเปญทอง-เงิน
  const BOW_ANCHORS = [];
  const STEM_LINES = [];        // ก้านดอกที่จะพุ่งขึ้นช่วงเริ่มต้น
  const LEAF_POINTS = [];       // ใบไม้เขียวเข้มแทรกใต้ดอกไม้
  const ROSES = [];             // ดอกกุหลาบ 3D แบบกลีบซ้อนวนเกลียว
  const HALO_DUST = [];         // ละอองดาวฟุ้งลอยรอบช่อ

  // Transform helpers
  function rotX(x, y, z, c, s) {
    return [x, y * c - z * s, y * s + z * c];
  }
  function rotY(x, y, z, c, s) {
    return [x * c + z * s, y, -x * s + z * c];
  }
  function rotZ(x, y, z, c, s) {
    return [x * c - y * s, x * s + y * c, z];
  }

  function buildPaperGeometry() {
    const waistY = -0.34;

    // 1) กระโปรงกระดาษบานด้านล่าง (Flared Ruffled Skirt)
    const rowsSkirt = 38;
    const colsSkirt = 132;
    for (let j = 0; j < rowsSkirt; j++) {
      const v = j / (rowsSkirt - 1); // 0 = ล่างสุด, 1 = เอว
      const yBase = lerp(-0.92, waistY, v);
      const flare = Math.pow(1 - v, 1.18);
      for (let i = 0; i < colsSkirt; i++) {
        const u = i / colsSkirt;
        const th = u * Math.PI * 2;
        const pleat =
          0.065 * Math.sin(th * 8 + v * 2.2) +
          0.032 * Math.cos(th * 15 - v * 3.1) +
          0.018 * Math.sin(th * 23);
        const rx = (0.18 + 0.25 * flare) + pleat * (0.45 + 0.9 * flare);
        const rz = (0.14 + 0.21 * flare) + pleat * (0.38 + 0.8 * flare);
        const x = Math.sin(th) * rx;
        const z = Math.cos(th) * rz;
        const y = yBase + (1 - v) * 0.038 * Math.cos(th * 7);

        // Normal approx for faceted paper shading
        const nx = Math.sin(th) + Math.cos(th * 8 + v * 2.2) * 0.42;
        const ny = -0.22;
        const nz = Math.cos(th) - Math.sin(th * 8 + v * 2.2) * 0.42;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        const edgeBoost = v < 0.08 ? 1.0 : 0.0;
        const noise = sRand();

        WRAP_POINTS.push({
          x, y, z,
          nx: nx / nLen, ny: ny / nLen, nz: nz / nLen,
          edge: edgeBoost,
          layer: 0,
          noise,
          phase: sRand() * Math.PI * 2,
          tone: 0.78 + 0.22 * (1 - v * 0.35),
        });
      }
    }

    // 2) กระดาษห่อด้านบนคลี่เป็นปีกสีขาวเงิน (Wide Sculpted Origami Wings)
    const rowsTop = 44;
    const colsTop = 160;
    for (let j = 0; j < rowsTop; j++) {
      const v = j / (rowsTop - 1); // 0 = เอว, 1 = ขอบบน
      for (let i = 0; i < colsTop; i++) {
        const u = i / colsTop;
        const th = u * Math.PI * 2;
        const sinT = Math.sin(th);
        const cosT = Math.cos(th);

        // ทรงปีกบานออกด้านข้างซ้าย-ขวาเด่นชัด เหมือนช่อในคลิป
        const sideWing = Math.pow(Math.abs(sinT), 1.35);
        const frontDip = clamp(cosT, 0, 1); // ด้านหน้าต่ำลงเล็กน้อยให้เห็นดอก
        const backLift = clamp(-cosT, 0, 1); // ด้านหลังสูงโอบดอกไม้

        const foldA = Math.sin(th * 7 + v * 1.4);
        const foldB = Math.cos(th * 13 - v * 2.1);
        const crinkle = (foldA * 0.068 + foldB * 0.028) * Math.pow(v, 0.85);

        const topY = 0.06 + sideWing * 0.20 + backLift * 0.16 - frontDip * 0.14;
        const y = lerp(waistY, topY, Math.pow(v, 0.92)) + Math.sin(th * 6) * 0.028 * v;

        const rBaseX = lerp(0.18, 1.03 + sideWing * 0.16, Math.pow(v, 0.82));
        const rBaseZ = lerp(0.14, 0.56 + backLift * 0.12 - frontDip * 0.04, Math.pow(v, 0.86));

        const x = sinT * (rBaseX + crinkle * 1.08);
        const z = cosT * (rBaseZ + crinkle * 0.95);

        const nSlope = 0.45 * foldA + 0.22 * foldB;
        const nx = sinT * 0.72 + cosT * nSlope;
        const ny = 0.34 - v * 0.12;
        const nz = cosT * 0.78 - sinT * nSlope;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        const isEdge = v > 0.93 ? 1.0 : 0.0;

        WRAP_POINTS.push({
          x, y, z,
          nx: nx / nLen, ny: ny / nLen, nz: nz / nLen,
          edge: isEdge,
          layer: 1,
          noise: sRand(),
          phase: sRand() * Math.PI * 2,
          tone: 0.88 + 0.14 * v,
        });

        // บันทึกจุดขอบกระดาษไว้ใส่ประกายแสง 4 แฉก
        if (j === rowsTop - 1 && i % 10 === 0) {
          PAPER_RIM_ANCHORS.push({ x, y, z, size: 7 + sRand() * 7, phase: sRand() * Math.PI * 2 });
        }
      }
    }

    // 3) กระดาษแก้ว/ทิชชู่ชั้นในสีเงินประกาย (Inner Translucent Ruffle)
    const rowsIn = 22;
    const colsIn = 104;
    for (let j = 0; j < rowsIn; j++) {
      const v = j / (rowsIn - 1);
      for (let i = 0; i < colsIn; i++) {
        const th = (i / colsIn) * Math.PI * 2;
        const sinT = Math.sin(th);
        const cosT = Math.cos(th);
        const pleat = Math.sin(th * 11 - v * 1.5) * 0.045 * v;
        const topY = 0.14 + Math.abs(sinT) * 0.08 + clamp(-cosT, 0, 1) * 0.12 - clamp(cosT, 0, 1) * 0.08;
        const y = lerp(waistY + 0.04, topY, v);
        const rx = lerp(0.18, 0.84, Math.pow(v, 0.9)) + pleat;
        const rz = lerp(0.15, 0.50, Math.pow(v, 0.9)) + pleat * 0.8;
        const x = sinT * rx;
        const z = cosT * rz;

        WRAP_POINTS.push({
          x, y, z,
          nx: sinT * 0.65, ny: 0.45, nz: cosT * 0.65,
          edge: v > 0.9 ? 0.9 : 0,
          layer: 2,
          noise: sRand(),
          phase: sRand() * Math.PI * 2,
          tone: 0.96,
        });
      }
    }
  }

  function buildBowGeometry() {
    const waistY = -0.35;

    // 1) สายริบบิ้นคาดเอวรอบ 360°
    for (let j = 0; j < 7; j++) {
      const v = j / 6;
      const y = waistY + lerp(-0.042, 0.042, v);
      for (let i = 0; i < 88; i++) {
        const th = (i / 88) * Math.PI * 2;
        const rx = 0.228;
        const rz = 0.185;
        BOW_POINTS.push({
          x: Math.sin(th) * rx,
          y,
          z: Math.cos(th) * rz,
          edge: (j === 0 || j === 6) ? 1 : 0,
          noise: sRand(),
          phase: sRand() * Math.PI * 2,
          shade: 0.78 + 0.26 * Math.sin(v * Math.PI),
        });
      }
    }

    // 2) ปมโบว์ตรงกลาง (Center Knot)
    for (let j = 0; j < 10; j++) {
      const v = (j / 9) * 2 - 1;
      for (let i = 0; i < 12; i++) {
        const u = (i / 11) * 2 - 1;
        const x = u * 0.068;
        const y = waistY + v * 0.056;
        const z = 0.195 + Math.cos(u * 1.2) * Math.cos(v * 1.2) * 0.048;
        BOW_POINTS.push({
          x, y, z,
          edge: 0,
          noise: sRand(),
          phase: sRand() * Math.PI * 2,
          shade: 0.95 + 0.15 * Math.cos(u * 1.4),
        });
      }
    }
    BOW_ANCHORS.push({ x: 0, y: waistY, z: 0.26, size: 11, phase: 0.4 });

    // 3) หูโบว์ซ้าย-ขวา (Plump 3D Loops)
    for (const side of [-1, 1]) {
      for (let i = 0; i < 38; i++) {
        const t = i / 37;
        const ang = t * Math.PI * 2;
        // Loop shape fanning sideways
        const cx = side * (0.16 + 0.12 * Math.sin(ang));
        const cy = waistY + 0.02 + 0.095 * Math.sin(ang) * Math.cos(ang * 0.5) * 1.5;
        const cz = 0.21 + 0.06 * Math.sin(ang) - 0.03 * Math.cos(ang);
        for (let j = 0; j < 7; j++) {
          const w = (j / 6) * 2 - 1;
          const x = cx * (0.5 + 0.5 * (1 - Math.cos(ang)) * 0.5 + 0.35);
          const y = cy + w * 0.038 * (0.45 + 0.7 * Math.abs(Math.sin(ang * 0.5)));
          const z = cz + Math.cos(ang) * 0.015;
          BOW_POINTS.push({
            x, y, z,
            edge: (j === 0 || j === 6) ? 0.85 : 0,
            noise: sRand(),
            phase: sRand() * Math.PI * 2,
            shade: 0.84 + 0.24 * Math.sin(t * Math.PI),
          });
        }
      }
      BOW_ANCHORS.push({ x: side * 0.24, y: waistY + 0.05, z: 0.24, size: 8, phase: side > 0 ? 1.5 : 3.2 });
    }

    // 4) หางโบว์พลิ้วสองข้าง (Fluttering Tails)
    for (const side of [-1, 1]) {
      const lenSteps = 44;
      for (let i = 0; i < lenSteps; i++) {
        const t = i / (lenSteps - 1);
        const cx = side * (0.045 + t * 0.22 + Math.sin(t * 4.2) * 0.035);
        const cy = waistY - 0.02 - t * 0.44;
        const cz = 0.215 + t * 0.145 + Math.sin(t * 3.1 + side) * 0.025;
        const halfW = lerp(0.026, 0.040, t);
        for (let j = 0; j < 6; j++) {
          const w = (j / 5) * 2 - 1;
          BOW_POINTS.push({
            x: cx + w * halfW,
            y: cy + w * 0.008,
            z: cz + Math.cos(w * 1.4) * 0.01,
            edge: (j === 0 || j === 5 || t > 0.94) ? 0.75 : 0,
            noise: sRand(),
            phase: sRand() * Math.PI * 2,
            shade: 0.88 - t * 0.14 + 0.14 * Math.cos(t * 8),
          });
        }
      }
    }
  }

  function buildRoseDome() {
    // จัดเรียงช่อกุหลาบ 19 ดอกเป็นทรงโดมพุ่มแน่นสวยเหมือนในคลิป
    const layout = [];

    // 1. ยอดกลาง
    layout.push({ x: 0.0, y: 0.62, z: 0.0, tiltX: 0.12, tiltZ: 0.0, scale: 1.06, delay: 0.0 });

    // 2. วงใน 6 ดอก
    for (let i = 0; i < 6; i++) {
      const th = (i / 6) * Math.PI * 2 + 0.22;
      layout.push({
        x: Math.sin(th) * 0.34,
        y: 0.51,
        z: Math.cos(th) * 0.30,
        tiltX: Math.cos(th) * 0.48,
        tiltZ: -Math.sin(th) * 0.48,
        scale: 0.98 + (i % 2) * 0.05,
        delay: 0.06 + (i % 3) * 0.03,
      });
    }

    // 3. วงนอก 12 ดอก (บานเต็มพุ่มเหนือขอบกระดาษ)
    for (let i = 0; i < 12; i++) {
      const th = (i / 12) * Math.PI * 2;
      const wave = (i % 2 === 0 ? 0.03 : -0.02);
      layout.push({
        x: Math.sin(th) * 0.66,
        y: 0.29 + wave,
        z: Math.cos(th) * 0.52,
        tiltX: Math.cos(th) * 0.86,
        tiltZ: -Math.sin(th) * 0.82,
        scale: 0.90 + (i % 3) * 0.04,
        delay: 0.12 + (i % 4) * 0.025,
      });
    }

    const GOLDEN_ANGLE = 2.399963229728653;
    const petalCount = 21;

    layout.forEach((cfg, rIdx) => {
      // ก้านดอกพุ่งจากเอวช่อขึ้นไปยังดอก (เหมือนช่วง 00:00 - 00:01)
      STEM_LINES.push({
        sx: cfg.x * 0.12,
        sy: -0.34,
        sz: cfg.z * 0.12,
        ex: cfg.x * 0.96,
        ey: cfg.y - 0.06,
        ez: cfg.z * 0.96,
        delay: rIdx * 0.018,
      });

      // พิกัด local ของดอกกุหลาบแต่ละดอก (เตรียมจุดกลีบไว้คำนวณแบบเร็วมาก)
      const petals = [];
      const twistBase = sRand() * Math.PI * 2;
      const tintShift = (sRand() - 0.5) * 20;

      for (let p = 0; p < petalCount; p++) {
        const pn = p / (petalCount - 1); // 0 = ใจกลาง, 1 = กลีบนอกสุด
        const ang = twistBase + p * GOLDEN_ANGLE;
        const pts = [];
        // จุดสุ่มหนาแน่นขึ้นบนขอบกลีบเพื่อความฟุ้งละมุน
        const uSteps = 6;
        const vSteps = 5;
        for (let vi = 0; vi < vSteps; vi++) {
          const v = (vi + 0.15) / vSteps; // 0 = ฐานกลีบ, 1 = ปลายกลีบ
          for (let ui = 0; ui < uSteps; ui++) {
            const u = (ui / (uSteps - 1)) * 2 - 1; // -1..1
            pts.push({
              u,
              v,
              j: (sRand() - 0.5) * 0.08,
              noise: sRand(),
            });
          }
        }
        petals.push({
          pn,
          ang,
          cosA: Math.cos(ang),
          sinA: Math.sin(ang),
          pts,
        });
      }

      // เตรียมเมทริกซ์หมุนตามมุมเอียงของดอกไม้
      const cxT = Math.cos(cfg.tiltX);
      const sxT = Math.sin(cfg.tiltX);
      const czT = Math.cos(cfg.tiltZ);
      const szT = Math.sin(cfg.tiltZ);

      ROSES.push({
        x: cfg.x,
        y: cfg.y,
        z: cfg.z,
        cxT, sxT, czT, szT,
        scale: cfg.scale,
        delay: cfg.delay,
        tintShift,
        petals,
        sparkPhase: sRand() * Math.PI * 2,
      });

      // สร้างใบเขียวเข้มรอบใต้ดอกไม้
      for (let lf = 0; lf < 2; lf++) {
        const lAng = Math.atan2(cfg.x, cfg.z) + (lf === 0 ? -0.55 : 0.55) + (sRand() - 0.5) * 0.35;
        const lDist = 0.15 + sRand() * 0.08;
        const lx0 = cfg.x + Math.sin(lAng) * lDist * 0.45;
        const ly0 = cfg.y - 0.09 - sRand() * 0.04;
        const lz0 = cfg.z + Math.cos(lAng) * lDist * 0.45;
        for (let k = 0; k < 20; k++) {
          const t = k / 19;
          const halfW = Math.sin(t * Math.PI) * 0.075;
          for (let w = -1; w <= 1; w++) {
            const px = lx0 + Math.sin(lAng) * t * 0.24 + Math.cos(lAng) * w * halfW;
            const py = ly0 + Math.sin(t * Math.PI) * 0.04 - t * 0.08;
            const pz = lz0 + Math.cos(lAng) * t * 0.24 - Math.sin(lAng) * w * halfW;
            LEAF_POINTS.push({
              x: px, y: py, z: pz,
              shade: 0.55 + t * 0.45 - Math.abs(w) * 0.12,
              noise: sRand(),
              delay: cfg.delay,
            });
          }
        }
      }
    });
  }

  function buildHaloDust() {
    for (let i = 0; i < 120; i++) {
      const ang = sRand() * Math.PI * 2;
      const dist = 0.28 + sRand() * 1.05;
      HALO_DUST.push({
        baseX: Math.sin(ang) * dist,
        baseY: -0.45 + sRand() * 1.45,
        baseZ: Math.cos(ang) * dist * 0.72,
        speed: 0.35 + sRand() * 0.9,
        riseSpeed: 0.05 + sRand() * 0.16,
        phase: sRand() * Math.PI * 2,
        size: 0.8 + sRand() * 1.9,
        isGlint: sRand() < 0.32,
        tint: sRand() < 0.3 ? '#fff0cf' : (sRand() < 0.65 ? '#ffffff' : '#ffd5e2'),
      });
    }
  }

  // สร้างโมเดล 3D ครั้งเดียวตอนโหลด
  buildPaperGeometry();
  buildBowGeometry();
  buildRoseDome();
  buildHaloDust();

  // =========================================================================
  // Pixel Rasterizer with Z-Buffer (Crisp Pixel/Sparkle Art)
  // =========================================================================
  function clearBuffers() {
    imgBytes.fill(0);
    zBuf.fill(-9999);
  }

  function plotPixel(ix, iy, z, r, g, b, a = 255) {
    if (ix < 0 || ix >= PW || iy < 0 || iy >= PH) return;
    const idx = iy * PW + ix;
    if (z < zBuf[idx]) return;
    zBuf[idx] = z;
    const o = idx * 4;
    imgBytes[o] = r > 255 ? 255 : (r < 0 ? 0 : r);
    imgBytes[o + 1] = g > 255 ? 255 : (g < 0 ? 0 : g);
    imgBytes[o + 2] = b > 255 ? 255 : (b < 0 ? 0 : b);
    imgBytes[o + 3] = a;
  }

  function plotSplat(sx, sy, z, r, g, b, big = false) {
    const ix = sx | 0;
    const iy = sy | 0;
    plotPixel(ix, iy, z, r, g, b, 255);
    if (big) {
      plotPixel(ix + 1, iy, z - 0.002, r, g, b, 255);
      plotPixel(ix, iy + 1, z - 0.002, r, g, b, 255);
      plotPixel(ix + 1, iy + 1, z - 0.004, (r * 0.94) | 0, (g * 0.94) | 0, (b * 0.94) | 0, 255);
    }
  }

  function renderBouquet(sec) {
    const W = state.bWidth;
    const H = state.bHeight;
    bCtx.clearRect(0, 0, W, H);

    // -----------------------------------------------------------------------
    // Animation Curves (เทียบช่วง 00:00 - 00:11 ของคลิปตัวอย่าง)
    // -----------------------------------------------------------------------
    const wrapIn = smoothstep(0.0, 1.35, sec);          // กระดาษห่อก่อตัวขึ้นก่อน
    const stemGrow = smoothstep(0.08, 1.55, sec);       // ก้านดอกพุ่งขึ้นจากโบว์
    const leafIn = smoothstep(0.95, 2.5, sec);          // ใบเขียวเผยตัว
    const roseReveal = smoothstep(0.8, 2.1, sec);       // ดอกตูมเริ่มผุดขึ้น
    const bloomGlobal = easeInOutCubic(smoothstep(1.35, TIMELINE.BLOOM_DONE, sec)); // กลีบค่อยๆ บาน

    // เปิดออร่าด้านหลังเบาๆ เมื่อเริ่มบาน
    if (!state.auraLit && sec > 1.2) {
      state.auraLit = true;
      bouquetWrap.classList.add('lit');
    }

    // มุมหมุนรอบแกน Y แบบนุ่มนวล (turn(t)) + เอียงนิดๆ เหมือนในคลิป
    let yaw;
    if (sec < TIMELINE.BLOOM_DONE) {
      const p = sec / TIMELINE.BLOOM_DONE;
      yaw = -0.34 + easeInOutCubic(p) * 0.85 + Math.sin(sec * 0.85) * 0.12;
    } else {
      // หลังจากบานเต็มที่ ค่อยๆ หมุน/เอียงชมช่ออย่างละมุนต่อเนื่อง
      const dt = sec - TIMELINE.BLOOM_DONE;
      yaw = 0.51 + Math.sin(dt * 0.42 + 0.25) * 0.78 + dt * 0.08;
    }
    const pitch = 0.36 + 0.06 * Math.sin(sec * 0.55); // ก้มมุมกล้องให้เห็นช่อกุหลาบชัด
    const roll = 0.03 * Math.sin(sec * 0.65);         // เอียงช่อเบาๆ

    const cY = Math.cos(yaw), sY = Math.sin(yaw);
    const cP = Math.cos(pitch), sP = Math.sin(pitch);
    const cR = Math.cos(roll), sR = Math.sin(roll);

    // Camera projection params
    const camZ = 4.4;
    const fov = PW * 1.18;
    const cx = PW * 0.5;
    const cy = PH * 0.55;
    const yShift = lerp(0.08, -0.02, bloomGlobal);

    // Project helper
    const proj = (x, y, z) => {
      // 1) Yaw (Y-axis)
      let x1 = x * cY + z * sY;
      let z1 = -x * sY + z * cY;
      let y1 = y + yShift;
      // 2) Pitch (X-axis)
      let y2 = y1 * cP - z1 * sP;
      let z2 = y1 * sP + z1 * cP;
      // 3) Roll (Z-axis)
      let x3 = x1 * cR - y2 * sR;
      let y3 = x1 * sR + y2 * cR;

      const persp = fov / (camZ - z2);
      return [cx + x3 * persp, cy - y3 * persp, z2];
    };

    // Light direction (soft upper-front-left studio highlight)
    const lx = -0.35, ly = 0.68, lz = 0.64;

    clearBuffers();

    // -----------------------------------------------------------------------
    // 1. Wrapping Paper (กระดาษสีขาว/เงินประกายพับรอยยับ)
    // -----------------------------------------------------------------------
    if (wrapIn > 0.01) {
      const wrapScale = lerp(0.76, 1.0, easeOutCubic(wrapIn));
      for (let i = 0; i < WRAP_POINTS.length; i++) {
        const p = WRAP_POINTS[i];
        // ค่อยๆ ก่อตัวจากเอวขยายออกไป
        if (wrapIn < 0.99 && p.noise > wrapIn * 1.18) continue;

        const [sx, sy, sz] = proj(p.x * wrapScale, p.y * wrapScale, p.z * wrapScale);
        // Rotate normal for directional shading
        const nx1 = p.nx * cY + p.nz * sY;
        const nz1 = -p.nx * sY + p.nz * cY;
        const ny2 = p.ny * cP - nz1 * sP;
        const nz2 = p.ny * sP + nz1 * cP;

        const ndl = Math.abs(nx1 * lx + ny2 * ly + nz2 * lz);
        const rim = Math.pow(1 - Math.abs(nz2), 1.6);
        const shimmer = Math.sin(sec * 5.2 + p.phase) > 0.935 ? 1 : 0;

        let lum = (0.36 + 0.56 * ndl + 0.16 * rim) * p.tone;
        if (p.layer === 2) lum += 0.08;
        if (p.edge > 0.5) lum += 0.18;
        if (shimmer) lum += 0.42;

        // ขาวเงินนวล อมชมพู-ครีมอ่อนนิดๆ ตรงกลาง
        const r = clamp((lum * 246 + p.noise * 12) | 0, 0, 255);
        const g = clamp((lum * 243 + p.noise * 10) | 0, 0, 255);
        const b = clamp((lum * 248 + p.noise * 14) | 0, 0, 255);

        const big = (p.edge > 0.5 || (i & 1) === 0);
        plotSplat(sx, sy, sz - (p.layer === 2 ? 0.01 : 0), r, g, b, big);
      }
    }

    // -----------------------------------------------------------------------
    // 2. Golden-Champagne Ribbon Bow (โบว์ผูกเอวช่อ)
    // -----------------------------------------------------------------------
    if (wrapIn > 0.15) {
      const bowIn = smoothstep(0.15, 1.45, sec);
      for (let i = 0; i < BOW_POINTS.length; i++) {
        const p = BOW_POINTS[i];
        if (bowIn < 0.99 && p.noise > bowIn * 1.15) continue;

        const [sx, sy, sz] = proj(p.x, p.y, p.z);
        const glint = Math.sin(sec * 6.0 + p.phase) > 0.92 ? 0.45 : 0;
        const bLum = p.shade + (p.edge > 0 ? 0.12 : 0) + glint;

        const r = clamp((bLum * 238) | 0, 0, 255);
        const g = clamp((bLum * 204) | 0, 0, 255);
        const b = clamp((bLum * 168) | 0, 0, 255);
        plotSplat(sx, sy, sz + 0.008, r, g, b, true);
      }
    }

    // -----------------------------------------------------------------------
    // 3. Stems shooting upward (ช่วง 00:00 - 00:01)
    // -----------------------------------------------------------------------
    const stemFade = 1 - smoothstep(2.2, 4.0, sec) * 0.45;
    if (stemGrow > 0.02 && stemFade > 0.05) {
      for (let i = 0; i < STEM_LINES.length; i++) {
        const st = STEM_LINES[i];
        const local = clamp((stemGrow - st.delay * 0.65) / 0.85, 0, 1);
        if (local <= 0) continue;
        const steps = 18;
        for (let k = 0; k <= steps; k++) {
          const t = (k / steps) * local;
          const px = lerp(st.sx, st.ex, t);
          const py = lerp(st.sy, st.ey, t);
          const pz = lerp(st.sz, st.ez, t);
          const [sx, sy, sz] = proj(px, py, pz);
          // ปลายก้านเรืองแสงทองขาวเหมือนคลิปวินาทีที่ 00:00
          const tip = k >= steps - 2 && local < 0.98;
          if (tip) {
            plotSplat(sx, sy, sz, 255, 240, 200, true);
          } else {
            const gCol = (62 + 80 * t) | 0;
            const rCol = (48 + 70 * t) | 0;
            const bCol = (42 + 45 * t) | 0;
            plotPixel(sx | 0, sy | 0, sz, rCol, gCol, bCol, 255);
          }
        }
      }
    }

    // -----------------------------------------------------------------------
    // 4. Deep Emerald Leaves (ใบเขียวเข้มรองใต้กุหลาบ)
    // -----------------------------------------------------------------------
    if (leafIn > 0.01) {
      for (let i = 0; i < LEAF_POINTS.length; i++) {
        const lf = LEAF_POINTS[i];
        const local = smoothstep(0.0, 0.85, leafIn - lf.delay * 0.5);
        if (local <= 0 || (local < 0.99 && lf.noise > local * 1.1)) continue;
        const [sx, sy, sz] = proj(lf.x, lf.y, lf.z);
        const glint = Math.sin(sec * 4.5 + i * 0.37) > 0.975 ? 90 : 0;
        const r = clamp((28 * lf.shade + glint) | 0, 0, 255);
        const g = clamp((86 * lf.shade + glint) | 0, 0, 255);
        const b = clamp((52 * lf.shade + glint * 0.9) | 0, 0, 255);
        plotSplat(sx, sy, sz, r, g, b, (i % 3 === 0));
      }
    }

    // -----------------------------------------------------------------------
    // 5. 19 Spiral 3D Red Roses (กลีบค่อยๆ บานออกเป็นชั้นวนเกลียว)
    // -----------------------------------------------------------------------
    const roseSparkleAnchors = [];
    if (roseReveal > 0.01) {
      for (let rIdx = 0; rIdx < ROSES.length; rIdx++) {
        const rose = ROSES[rIdx];
        const localReveal = smoothstep(0.0, 0.72, roseReveal - rose.delay * 0.9);
        if (localReveal <= 0.01) continue;

        const localBloom = easeInOutCubic(clamp((bloomGlobal - rose.delay * 0.48) / 0.82, 0, 1));
        const budScale = rose.scale * lerp(0.55, 1.0, easeOutCubic(localReveal)) * lerp(0.68, 1.08, localBloom);

        // Anchor สำหรับประกายแสง 4 แฉกบนดอกกุหลาบ
        if (localReveal > 0.55) {
          const [ax, ay, az] = proj(rose.x, rose.y + 0.08 * budScale, rose.z);
          roseSparkleAnchors.push({ x: ax, y: ay, z: az, phase: rose.sparkPhase, bloom: localBloom });
        }

        for (let p = 0; p < rose.petals.length; p++) {
          const pt = rose.petals[p];
          const pn = pt.pn; // 0 = ด้านในสุด, 1 = ด้านนอกสุด

          // กลีบนอกค่อยๆ เปิดกว้างเมื่อ bloom เพิ่มจาก 0 -> 1
          const openAngle = lerp(
            0.14 + pn * 0.34,   // ตอนตูม: กลีบหุบตั้งชิดเข้าหากัน
            0.24 + pn * 1.18,   // ตอนบาน: กลีบนอกแผ่บานสวยงามเป็นเกลียว
            localBloom
          );
          const radialBase = lerp(0.025 + pn * 0.058, 0.03 + pn * 0.145, localBloom) * budScale;
          const petalW = (0.046 + pn * 0.068) * budScale * lerp(0.75, 1.08, localBloom);
          const petalH = (0.082 + pn * 0.095) * budScale * lerp(0.95, 1.05, localBloom);

          const sinOpen = Math.sin(openAngle);
          const cosOpen = Math.cos(openAngle);

          for (let k = 0; k < pt.pts.length; k++) {
            const s = pt.pts[k];
            const u = s.u;
            const v = s.v;

            // รูปทรงกลีบกุหลาบโค้งเว้าและม้วนขอบบน
            const wCurve = Math.sin(Math.pow(v, 0.72) * Math.PI * 0.88);
            const widthOffset = u * petalW * (0.28 + 0.86 * wCurve);
            const cup = (1 - u * u) * 0.022 * budScale;
            const curlOut = Math.pow(v, 2.3) * lerp(-0.015, 0.052 + pn * 0.035, localBloom) * budScale;

            // Local petal coords relative to rose center
            const rad = radialBase + v * petalH * sinOpen + curlOut - cup;
            const pyLocal = (v * petalH * cosOpen) - 0.04 * budScale - Math.pow(v, 2.8) * 0.028 * localBloom * budScale;

            // Rotate by petal spiral angle around rose Y axis
            let lxP = pt.sinA * rad + pt.cosA * widthOffset;
            let lzP = pt.cosA * rad - pt.sinA * widthOffset;
            let lyP = pyLocal;

            // Tilt whole rose to hug the bouquet dome
            let ty1 = lyP * rose.cxT - lzP * rose.sxT;
            let tz1 = lyP * rose.sxT + lzP * rose.cxT;
            let tx2 = lxP * rose.czT - ty1 * rose.szT;
            let ty2 = lxP * rose.szT + ty1 * rose.czT;

            const wx = rose.x + tx2;
            const wy = rose.y + ty2;
            const wz = rose.z + tz1;

            const [sx, sy, sz] = proj(wx, wy, wz);

            // สีไล่เฉดกุหลาบกำมะหยี่: ในลึกแดงเข้ม -> กลางแดงทับทิม -> ขอบชมพูเรืองขาววิบวับ
            const rimLight = Math.pow(v, 1.85);
            const coreDark = 0.28 + 0.72 * Math.pow(pn, 0.58);
            const sideHighlight = 0.85 + 0.25 * Math.cos(pt.ang - yaw);
            const sparkleHit = Math.sin(sec * 6.5 + s.noise * 40 + rIdx) > 0.968;

            let rr = (76 + 158 * coreDark + 68 * rimLight + rose.tintShift * 0.6) * sideHighlight;
            let gg = (10 + 26 * pn + 132 * Math.pow(rimLight, 1.45) + 32 * coreDark * rimLight) * sideHighlight;
            let bb = (26 + 38 * pn + 148 * Math.pow(rimLight, 1.65) + 28 * coreDark * rimLight) * sideHighlight;

            // ขอบกลีบเรืองชมพู-ขาวเหมือนในคลิป
            if (v > 0.82) {
              const lip = (v - 0.82) / 0.18;
              rr += lip * 48;
              gg += lip * 88;
              bb += lip * 96;
            }
            if (sparkleHit) {
              rr = 255;
              gg = 242;
              bb = 248;
            }

            plotSplat(
              sx,
              sy,
              sz,
              clamp(rr | 0, 0, 255),
              clamp(gg | 0, 0, 255),
              clamp(bb | 0, 0, 255),
              (v > 0.35 || pn > 0.35)
            );
          }
        }
      }
    }

    // Put rasterized pixels onto offscreen pixelCanvas
    pCtx.putImageData(imgData, 0, 0);

    // -----------------------------------------------------------------------
    // Composite: 1) Soft Additive Glow Pass  2) Crisp Pixel Art Pass
    // -----------------------------------------------------------------------
    // สร้างแสงฟุ้งนุ่มๆ จากภาพช่อดอกไม้ (Bloom)
    bloomCtx.clearRect(0, 0, bloomCanvas.width, bloomCanvas.height);
    bloomCtx.drawImage(pixelCanvas, 0, 0, bloomCanvas.width, bloomCanvas.height);

    bCtx.save();
    bCtx.globalCompositeOperation = 'lighter';
    bCtx.filter = 'blur(9px)';
    bCtx.globalAlpha = 0.56;
    bCtx.drawImage(bloomCanvas, 0, 0, W, H);
    bCtx.filter = 'blur(3px)';
    bCtx.globalAlpha = 0.28;
    bCtx.drawImage(bloomCanvas, 0, 0, W, H);
    bCtx.restore();

    // วาดตัวช่อดอกไม้แบบคม Pixel/Sparkle Art
    bCtx.save();
    bCtx.imageSmoothingEnabled = false;
    bCtx.drawImage(pixelCanvas, 0, 0, W, H);
    bCtx.restore();

    // -----------------------------------------------------------------------
    // 6. High-Res Sharp 4-Point Sparkles clinging to Bouquet & Floating Dust
    // -----------------------------------------------------------------------
    const toScreenX = (px) => (px / PW) * W;
    const toScreenY = (py) => (py / PH) * H;

    // ละอองดาวฟุ้งลอยขึ้นรอบช่อ
    const dustBoost = lerp(1.35, 0.9, bloomGlobal);
    for (let i = 0; i < HALO_DUST.length; i++) {
      const d = HALO_DUST[i];
      const rise = ((d.baseY + sec * d.riseSpeed) % 1.85) - 0.85;
      const swayX = d.baseX + Math.sin(sec * d.speed + d.phase) * 0.08;
      const swayZ = d.baseZ + Math.cos(sec * d.speed * 0.85 + d.phase) * 0.08;
      const [sx, sy] = proj(swayX, rise, swayZ);
      const x = toScreenX(sx);
      const y = toScreenY(sy);

      const wave = 0.5 + 0.5 * Math.sin(sec * (2.2 + d.speed) + d.phase);
      const alpha = clamp(Math.pow(wave, 1.8) * 0.85 * dustBoost, 0, 0.95);
      if (alpha < 0.08) continue;

      if (d.isGlint) {
        drawSharpGlint(bCtx, x, y, (d.size * 3.8 + 1.5) * (W / 360), alpha, d.tint);
      } else {
        bCtx.globalAlpha = alpha;
        bCtx.fillStyle = d.tint;
        const r = Math.max(0.8, d.size * (W / 360) * 0.82);
        bCtx.fillRect(x - r * 0.5, y - r * 0.5, r, r);
      }
    }
    bCtx.globalAlpha = 1;

    // ประกายแสงบนขอบกระดาษห่อ
    if (wrapIn > 0.35) {
      for (let i = 0; i < PAPER_RIM_ANCHORS.length; i++) {
        const a = PAPER_RIM_ANCHORS[i];
        const [sx, sy, sz] = proj(a.x, a.y, a.z);
        if (sz < -0.45) continue;
        const tw = Math.pow(0.5 + 0.5 * Math.sin(sec * 2.6 + a.phase), 3.0);
        if (tw < 0.2) continue;
        drawSharpGlint(
          bCtx,
          toScreenX(sx),
          toScreenY(sy),
          a.size * tw * (W / 360),
          tw * 0.92 * wrapIn,
          '#ffffff'
        );
      }
    }

    // ประกายแสงบนโบว์ทองเงิน
    if (wrapIn > 0.4) {
      for (let i = 0; i < BOW_ANCHORS.length; i++) {
        const a = BOW_ANCHORS[i];
        const [sx, sy, sz] = proj(a.x, a.y, a.z);
        if (sz < -0.1) continue;
        const tw = Math.pow(0.5 + 0.5 * Math.sin(sec * 3.1 + a.phase), 2.4);
        drawSharpGlint(
          bCtx,
          toScreenX(sx),
          toScreenY(sy),
          a.size * (0.45 + 0.65 * tw) * (W / 360),
          (0.25 + 0.72 * tw) * wrapIn,
          '#fff2d6'
        );
      }
    }

    // ประกายแสงบนดอกกุหลาบด้านหน้า
    for (let i = 0; i < roseSparkleAnchors.length; i++) {
      const a = roseSparkleAnchors[i];
      if (a.z < -0.15) continue;
      const tw = Math.pow(0.5 + 0.5 * Math.sin(sec * 2.8 + a.phase), 3.6);
      if (tw < 0.22) continue;
      drawSharpGlint(
        bCtx,
        toScreenX(a.x),
        toScreenY(a.y),
        (5.5 + 7.5 * tw) * (W / 360),
        tw * 0.88,
        i % 3 === 0 ? '#ffe9f0' : '#ffffff'
      );
    }
  }

  // =========================================================================
  // เพลงพื้นหลัง (autoplay unlock บนมือถือ + ปุ่มเปิด/ปิด + จัดการ error)
  // =========================================================================
  function updateMusicUI() {
    const on = state.musicOn && !state.musicUnavailable;
    musicToggle.classList.toggle('is-on', on);
    musicToggle.classList.toggle('is-off', !on);
    musicToggle.setAttribute('aria-pressed', String(on));
    musicToggle.setAttribute('aria-label', on ? 'ปิดเพลง' : 'เปิดเพลง');
    musicState.textContent = on ? 'ON' : 'OFF';
  }

  function tryPlayMusic() {
    if (state.musicUnavailable || state.musicUserMuted) return;
    bgMusic.volume = MUSIC_VOLUME;
    try {
      const promise = bgMusic.play();
      if (promise && typeof promise.then === 'function') {
        promise.then(() => {
          state.musicOn = true;
          state.musicBlocked = false;
          updateMusicUI();
        }).catch(() => {
          // เบราว์เซอร์บล็อก autoplay -> รอ pointerdown/touchstart ครั้งแรก
          state.musicOn = false;
          state.musicBlocked = true;
          updateMusicUI();
        });
      } else {
        state.musicOn = true;
        state.musicBlocked = false;
        updateMusicUI();
      }
    } catch (_) {
      state.musicOn = false;
      state.musicBlocked = true;
      updateMusicUI();
    }
  }

  function unlockMusicOnGesture(e) {
    if (state.musicOn || state.musicUserMuted || state.musicUnavailable) return;
    if (e.target && e.target.closest && e.target.closest('#musicToggle')) return;
    tryPlayMusic();
  }

  function onMusicToggleClick(e) {
    e.preventDefault();
    e.stopPropagation();
    if (state.musicUnavailable) return;
    if (state.musicOn) {
      state.musicUserMuted = true;
      state.musicOn = false;
      bgMusic.pause();
      updateMusicUI();
    } else {
      state.musicUserMuted = false;
      tryPlayMusic();
    }
  }

  function handleMusicUnavailable() {
    if (state.musicUnavailable) return;
    state.musicUnavailable = true;
    state.musicOn = false;
    musicToggle.classList.add('is-unavailable');
    musicToggle.setAttribute('aria-hidden', 'true');
    musicToggle.setAttribute('tabindex', '-1');
    updateMusicUI();
  }

  function initMusic() {
    // error อาจเกิดก่อน script ทำงาน (preload="auto") -> ตรวจทั้ง event และสถานะปัจจุบัน
    bgMusic.addEventListener('error', handleMusicUnavailable, { once: true });
    if (bgMusic.error || bgMusic.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
      handleMusicUnavailable();
    }
    musicToggle.addEventListener('click', onMusicToggleClick);

    // พยายามเล่นทันทีที่เข้าเว็บ
    tryPlayMusic();

    // ถ้า autoplay ถูกบล็อก ให้เริ่มเมื่อมี pointerdown/touchstart ครั้งแรก
    // (ใช้ capture + passive เพื่อไม่ไปรบกวนการแตะเปลี่ยนประโยค/ขูดบัตร)
    window.addEventListener('pointerdown', unlockMusicOnGesture, { capture: true, passive: true });
    window.addEventListener('touchstart', unlockMusicOnGesture, { capture: true, passive: true });
  }

  // =========================================================================
  // Phase Controller: 3 ขั้นตอน (words -> scratch -> ask)
  // =========================================================================
  function setActiveStep(stepEl) {
    [stepWords, stepScratch, stepAsk].forEach((el) => el.classList.toggle('active', el === stepEl));
    app.dataset.phase = state.phase;
  }

  function enterScratch() {
    if (state.phase === 'scratch') return;
    state.phase = 'scratch';
    state.wordsFinishing = false;
    setActiveStep(stepScratch);
    void stepScratch.offsetWidth;
    initScratchCanvas();
  }

  function enterAsk() {
    if (state.phase === 'ask') return;
    state.phase = 'ask';
    setActiveStep(stepAsk);

    // เริ่มนับเวลาช่อดอกกุหลาบใหม่ตั้งแต่เข้าฉากที่ 3 (ไม่ให้ชน scroll/scratch)
    state.bouquetStart = performance.now();
    state.auraLit = false;
    state.messageShown = false;
    state.yesShown = false;
    state.noShown = false;
    state.accepted = false;
    state.noFlees = 0;
    state.noFleeActive = false;
    state.noPos = { x: 0, y: 0 };
    state.lastNoFlee = 0;

    bouquetWrap.classList.remove('lit');
    loveMessage.classList.remove('show');
    yesBtn.classList.remove('show');
    noBtn.classList.remove('show', 'fleeing');
    yesBtn.setAttribute('aria-hidden', 'true');
    yesBtn.setAttribute('tabindex', '-1');
    noBtn.setAttribute('aria-hidden', 'true');
    noBtn.setAttribute('tabindex', '-1');
    noBtn.style.left = '';
    noBtn.style.top = '';
    noBtn.style.width = '';
    noBtn.style.height = '';
    noBtn.style.opacity = '';
    noLabel.textContent = NO_LABELS[0];
    yesBtn.style.marginBottom = '';

    void stepAsk.offsetWidth; // บังคับ layout ก่อนวัดขนาด canvas ของช่อดอกไม้
    resizeBouquet();
  }

  // =========================================================================
  // Step 1: Scroll-linked Blur Reveal (ทีละ 1 หน้าต่อ 1 ประโยค)
  // targetProgress <- อินพุต | smoothProgress <- exponential lerp ทุกเฟรม
  // =========================================================================
  const SCRUB = {
    REVEAL_END: 0.55,      // 0.0 -> 0.55: เผยข้อความ (--reveal 0.12->1, --blur 12px->0, --lift 24px->0)
    HOLD_END: 0.85,        // 0.55 -> 0.85: ค้างชัดเต็มที่ให้อ่าน
    EXIT_END: 1.0,         // 0.85 -> 1.0: เบลอ/จางหายก่อนสลับประโยค
    LAST_EXIT_START: 0.94, // ประโยคสุดท้ายค้างชัดนานกว่าปกติ
    LAST_EXIT_END: 1.10,   // เลื่อนเกินจุดนี้หลังประโยคสุดท้าย -> ขั้นตอนที่ 2
    WHEEL_RANGE: 850,      // px ต่อ 1 ประโยค (สะสม deltaY ทีละนิด)
    WHEEL_MAX_STEP: 0.18,
    WHEEL_COMMIT: 0.32,    // ระยะสะสม wheel ก่อนตัดสินใจข้ามประโยค
    DRAG_RANGE: 250,       // px ต่อ 1 ประโยคตอนลากนิ้ว
    DRAG_COMMIT: 0.42,     // ระยะลากนิ้วก่อนตัดสินใจข้ามประโยค (~105px)
    SHARP_POS: 0.6,        // ตำแหน่งชัดเต็มที่ (กลางช่วง hold 0.55 -> 0.85)
    LERP_RATE: 13,         // อัตรา exponential lerp (target -> smooth)
  };

  const maxScrubPos = storySentences.length - 1 + SCRUB.LAST_EXIT_END;

  function renderSentence(index) {
    sentenceText.textContent = storySentences[index];
    sentenceCounter.textContent = `${index + 1} / ${storySentences.length}`;
    prevSentence.disabled = index === 0;
    scrollHintLabel.textContent = index === storySentences.length - 1
      ? 'Scroll or tap to continue ♡'
      : 'Scroll or tap to continue';
    Array.from(stepDots.children).forEach((dot, i) => dot.classList.toggle('active', i === index));
    stepWords.dataset.sentence = String(index);
  }

  // แปลง progress ของประโยคปัจจุบันเป็นตัวแปร CSS --reveal / --blur / --lift
  function applyRevealVars(progress, isLast) {
    let reveal;
    let blur;
    let lift;

    if (isLast && progress > SCRUB.LAST_EXIT_START) {
      const e = smoothstep(SCRUB.LAST_EXIT_START, SCRUB.LAST_EXIT_END, progress);
      reveal = lerp(1, 0, e);
      blur = lerp(0, 14, e);
      lift = lerp(0, -22, e);
    } else {
      const r = smoothstep(0, SCRUB.REVEAL_END, clamp(progress, 0, 1));
      reveal = lerp(0.12, 1, r);
      blur = lerp(12, 0, r);
      lift = lerp(24, 0, r);
      // 0.55 -> 0.85 (และจนถึง LAST_EXIT_START): ค้างชัดเต็มที่
      if (!isLast && progress >= SCRUB.HOLD_END) {
        const e = smoothstep(SCRUB.HOLD_END, SCRUB.EXIT_END, progress);
        reveal = lerp(1, 0.12, e);
        blur = lerp(0, 12, e);
        lift = lerp(0, -20, e);
      }
    }

    sentenceText.style.setProperty('--reveal', reveal.toFixed(3));
    sentenceText.style.setProperty('--blur', `${blur.toFixed(2)}px`);
    sentenceText.style.setProperty('--lift', `${lift.toFixed(2)}px`);
  }

  // อัปเดตทุกเฟรม: smoothProgress ไล่ตาม targetProgress แบบ exponential lerp
  function updateWordsReveal(dt) {
    if (state.phase !== 'words') return;
    state.targetProgress = clamp(state.targetProgress, 0, maxScrubPos);
    const alpha = 1 - Math.exp(-SCRUB.LERP_RATE * dt);
    state.smoothProgress += (state.targetProgress - state.smoothProgress) * alpha;
    if (Math.abs(state.targetProgress - state.smoothProgress) < 0.0005) {
      state.smoothProgress = state.targetProgress;
    }

    let idx = Math.floor(state.smoothProgress);
    let prog = state.smoothProgress - idx;
    if (idx >= storySentences.length) {
      idx = storySentences.length - 1;
      prog = SCRUB.LAST_EXIT_END;
    }
    if (idx !== state.sentenceIndex) {
      state.sentenceIndex = idx;
      renderSentence(idx);
    }
    state.sentenceProgress = prog;
    applyRevealVars(prog, idx === storySentences.length - 1);

    // เบลอออกจนสุดของประโยคสุดท้ายแล้วค่อยเข้าสู่ขั้นตอนที่ 2
    if (idx === storySentences.length - 1 && prog >= SCRUB.LAST_EXIT_END - 0.02) {
      finishWords();
    }
  }

  function buildStory() {
    stepDots.textContent = '';
    storySentences.forEach((_, i) => {
      const dot = document.createElement('span');
      dot.className = 'step-dot' + (i === 0 ? ' active' : '');
      stepDots.appendChild(dot);
    });
    state.sentenceIndex = 0;
    state.wordsFinishing = false;
    state.targetProgress = SCRUB.SHARP_POS;
    state.smoothProgress = SCRUB.SHARP_POS; // ประโยคแรกขึ้นมาชัดเจนทันที
    renderSentence(0);
    applyRevealVars(SCRUB.SHARP_POS, storySentences.length === 1);
  }

  function finishWords() {
    if (state.phase !== 'words' || state.wordsFinishing) return;
    state.wordsFinishing = true;
    state.targetProgress = maxScrubPos;
    applyRevealVars(SCRUB.LAST_EXIT_END, true);
    setTimeout(() => {
      if (state.phase === 'words') enterScratch();
    }, 220);
  }

  // ตั้งระยะเป้าหมาย (wheel / touchmove / snap / ปุ่ม) ให้ lerp ไล่ตามเอง
  function setTargetProgress(pos) {
    if (state.phase !== 'words' || state.wordsFinishing) return;
    state.targetProgress = clamp(pos, 0, maxScrubPos);
  }

  function snapTo(targetPos) {
    setTargetProgress(targetPos);
  }

  // ตัดสินใจหลังปล่อยนิ้ว: ถ้าลากไม่ถึงเกณฑ์เด้งกลับไปชัดที่ตำแหน่งเดิม
  function snapDecisionFromDrag(startIdx, moved) {
    const idx = clamp(Math.floor(state.targetProgress), 0, storySentences.length - 1);
    const isLast = idx === storySentences.length - 1;
    if (isLast && state.targetProgress - idx >= 1.0) {
      finishWords();
      return;
    }
    let targetIdx = startIdx;
    if (moved >= SCRUB.DRAG_COMMIT) targetIdx = Math.min(storySentences.length - 1, startIdx + 1);
    else if (moved <= -SCRUB.DRAG_COMMIT) targetIdx = Math.max(0, startIdx - 1);
    snapTo(targetIdx + SCRUB.SHARP_POS);
  }

  // ตัดสินใจหลังหยุดหมุน wheel: ใช้ระยะสะสมเพื่อไม่ให้หมุนทีเดียวข้ามทั้งประโยค
  function snapDecisionFromWheel(startPos, dir) {
    const idx = clamp(Math.floor(state.targetProgress), 0, storySentences.length - 1);
    const isLast = idx === storySentences.length - 1;
    // ประโยคสุดท้าย: ต้องเลื่อนเลยจุดที่ค้างชัดไปอีกนิดจึงเข้าขั้นตอนที่ 2
    if (isLast && state.targetProgress - idx >= 1.0) {
      finishWords();
      return;
    }
    const moved = state.targetProgress - startPos;
    const startIdx = Math.floor(startPos);
    if (dir > 0 && moved >= SCRUB.WHEEL_COMMIT) {
      snapTo((isLast ? idx : Math.min(storySentences.length - 1, startIdx + 1)) + SCRUB.SHARP_POS);
    } else if (dir < 0 && moved <= -SCRUB.WHEEL_COMMIT) {
      snapTo(Math.max(0, startIdx - 1) + SCRUB.SHARP_POS);
    } else {
      snapTo(idx + SCRUB.SHARP_POS);
    }
  }

  function jumpToSentence(delta) {
    if (state.phase !== 'words' || state.wordsFinishing) return;
    const target = clamp(state.sentenceIndex + delta, 0, storySentences.length - 1);
    snapTo(target + SCRUB.SHARP_POS);
  }

  // =========================================================================
  // Step 2: ขูดบัตรลุ้นข้อความลับ
  // =========================================================================
  let scratchW = 320;
  let scratchH = 200;
  let scratchStrokes = 0;
  let scratchDrawing = false;
  let scratchLastPt = null;

  function initScratchCanvas() {
    const rect = scratchCard.getBoundingClientRect();
    scratchW = Math.max(240, Math.round(rect.width || 320));
    scratchH = Math.max(150, Math.round(rect.height || scratchW * 0.625));

    scratchCanvas.width = Math.floor(scratchW * state.dpr);
    scratchCanvas.height = Math.floor(scratchH * state.dpr);
    sCtx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    // ฟอยล์เงินเงา + ละอองประกาย
    const grad = sCtx.createLinearGradient(0, 0, scratchW, scratchH);
    grad.addColorStop(0, '#c0c0c0');
    grad.addColorStop(0.3, '#d8d8d8');
    grad.addColorStop(0.5, '#b8b8b8');
    grad.addColorStop(0.7, '#d2d2d2');
    grad.addColorStop(1, '#c0c0c0');
    sCtx.globalCompositeOperation = 'source-over';
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, scratchW, scratchH);

    for (let i = 0; i < Math.floor((scratchW * scratchH) / 160); i++) {
      sCtx.fillStyle = `rgba(255,255,255,${(Math.random() * 0.3).toFixed(3)})`;
      sCtx.fillRect(Math.random() * scratchW, Math.random() * scratchH, Math.random() * 3 + 1, 1);
    }

    sCtx.textAlign = 'center';
    sCtx.textBaseline = 'middle';
    sCtx.fillStyle = '#7c7c84';
    sCtx.font = `600 ${Math.round(clamp(scratchW * 0.045, 14, 20))}px Mali, sans-serif`;
    sCtx.fillText('Scratch here!', scratchW / 2, scratchH / 2 - 10);
    sCtx.fillStyle = '#94949c';
    sCtx.font = `500 ${Math.round(clamp(scratchW * 0.032, 11, 14))}px Mali, sans-serif`;
    sCtx.fillText('✦ ขูดเพื่อดูข้อความลับ ✦', scratchW / 2, scratchH / 2 + 16);

    scratchCanvas.style.opacity = '1';
    scratchCanvas.style.display = '';
    scratchStrokes = 0;
    scratchDrawing = false;
    scratchLastPt = null;
  }

  function getScratchPoint(e) {
    const rect = scratchCanvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const src = e.touches && e.touches.length ? e.touches[0] : e;
    if (src.clientX == null || src.clientY == null) return null;
    return {
      x: ((src.clientX - rect.left) / rect.width) * scratchW,
      y: ((src.clientY - rect.top) / rect.height) * scratchH,
    };
  }

  function scratchTo(pt) {
    if (!pt || state.scratchRevealed) return;
    const radius = clamp(scratchW * 0.075, 22, 34);
    sCtx.globalCompositeOperation = 'destination-out';
    sCtx.lineCap = 'round';
    sCtx.lineJoin = 'round';
    sCtx.lineWidth = radius * 2;
    if (scratchLastPt) {
      sCtx.beginPath();
      sCtx.moveTo(scratchLastPt.x, scratchLastPt.y);
      sCtx.lineTo(pt.x, pt.y);
      sCtx.stroke();
    }
    sCtx.beginPath();
    sCtx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
    sCtx.fill();
    scratchLastPt = pt;

    scratchStrokes += 1;
    if (scratchStrokes % 6 === 0) checkScratchProgress();
  }

  function checkScratchProgress() {
    if (state.scratchRevealed) return;
    const cw = scratchCanvas.width;
    const ch = scratchCanvas.height;
    const data = sCtx.getImageData(0, 0, cw, ch).data;
    const step = Math.max(4, Math.floor(Math.min(cw, ch) / 60));
    let cleared = 0;
    let sampled = 0;
    for (let y = 0; y < ch; y += step) {
      for (let x = 0; x < cw; x += step) {
        sampled += 1;
        if (data[(y * cw + x) * 4 + 3] < 128) cleared += 1;
      }
    }
    if (sampled && cleared / sampled >= SCRATCH_REVEAL_RATIO) revealScratch();
  }

  function spawnScratchBurst() {
    scratchBurst.textContent = '';
    for (let i = 0; i < 10; i++) {
      const heart = document.createElement('span');
      heart.className = 'burst-heart';
      heart.textContent = i % 2 === 0 ? '💖' : '✦';
      const ang = (i / 10) * Math.PI * 2;
      const dist = rand(60, 130);
      heart.style.setProperty('--bx', `${(Math.cos(ang) * dist).toFixed(1)}px`);
      heart.style.setProperty('--by', `${(Math.sin(ang) * dist).toFixed(1)}px`);
      heart.style.animationDelay = `${(i * 0.025).toFixed(3)}s`;
      scratchBurst.appendChild(heart);
    }
  }

  function revealScratch() {
    if (state.scratchRevealed) return;
    state.scratchRevealed = true;
    scratchDrawing = false;
    scratchCanvas.style.opacity = '0';
    scratchCard.classList.add('revealed');
    scratchTip.textContent = `✦ ${SCRATCH_MESSAGE} ✦`;
    spawnScratchBurst();
    setTimeout(() => {
      if (state.phase === 'scratch') enterAsk();
    }, 1650);
  }

  function onScratchStart(e) {
    if (state.scratchRevealed) return;
    e.preventDefault();
    scratchDrawing = true;
    scratchLastPt = null;
    scratchTo(getScratchPoint(e));
  }

  function onScratchMove(e) {
    if (!scratchDrawing || state.scratchRevealed) return;
    e.preventDefault();
    scratchTo(getScratchPoint(e));
  }

  function onScratchEnd() {
    scratchDrawing = false;
    scratchLastPt = null;
    if (!state.scratchRevealed) checkScratchProgress();
  }

  // =========================================================================
  // Step 3: ลำดับการปรากฏ ดอกไม้ -> "เป็นแฟนกันนะ" -> YES -> NO
  // =========================================================================
  function revealMessage() {
    if (state.messageShown) return;
    state.messageShown = true;
    loveMessage.classList.add('show');
    spawnDomSparkles(loveMessage, 16, ['#ffffff', '#ffd6e4', '#fff0cf']);
  }

  function revealYes() {
    if (state.yesShown) return;
    state.yesShown = true;
    yesBtn.classList.add('show');
    yesBtn.removeAttribute('aria-hidden');
    yesBtn.removeAttribute('tabindex');
    spawnDomSparkles(yesBtn, 8, ['#ffffff', '#ffc4d9']);
  }

  function revealNo() {
    if (state.noShown) return;
    state.noShown = true;
    noBtn.classList.add('show');
    noBtn.removeAttribute('aria-hidden');
    noBtn.removeAttribute('tabindex');
  }

  function checkSequence(sec) {
    if (!state.messageShown && sec >= TIMELINE.SHOW_MESSAGE) revealMessage();
    if (!state.yesShown && sec >= TIMELINE.SHOW_YES) revealYes();
    if (!state.noShown && sec >= TIMELINE.SHOW_NO) revealNo();
  }

  function spawnDomSparkles(el, count, colors) {
    const rect = el.getBoundingClientRect();
    if (!rect.width) return;
    for (let i = 0; i < count; i++) {
      const sp = document.createElement('span');
      sp.className = 'sparkle-burst';
      sp.textContent = i % 3 === 0 ? '✦' : (i % 3 === 1 ? '✧' : '·');
      sp.style.left = `${rect.left + rand(4, rect.width - 4)}px`;
      sp.style.top = `${rect.top + rand(2, rect.height - 2)}px`;
      sp.style.color = colors[i % colors.length];
      sp.style.fontSize = `${rand(10, 22)}px`;
      sp.style.setProperty('--dx', `${rand(-46, 46)}px`);
      sp.style.setProperty('--dy', `${rand(-54, -12)}px`);
      sp.style.setProperty('--rot', `${rand(-45, 45)}deg`);
      sp.style.setProperty('--dur', `${rand(1.0, 1.8)}s`);
      sp.style.setProperty('--delay', `${rand(0, 0.35)}s`);
      document.body.appendChild(sp);
      setTimeout(() => sp.remove(), 2400);
    }
  }

  // =========================================================================
  // ปุ่ม NO หนี within safe frame (รองรับ hover / touch / click)
  // =========================================================================
  function clampNoPosition() {
    if (!state.noFleeActive) return;
    const w = noBtn.offsetWidth;
    const h = noBtn.offsetHeight;
    const minX = state.safe.left;
    const maxX = Math.max(minX, state.width - state.safe.right - w);
    const minY = state.safe.top;
    const maxY = Math.max(minY, state.height - state.safe.bottom - h);
    state.noPos.x = clamp(state.noPos.x, minX, maxX);
    state.noPos.y = clamp(state.noPos.y, minY, maxY);
    noBtn.style.left = `${Math.round(state.noPos.x)}px`;
    noBtn.style.top = `${Math.round(state.noPos.y)}px`;
  }

  function rectsOverlap(a, b, pad = 10) {
    return !(
      a.right + pad < b.left ||
      a.left - pad > b.right ||
      a.bottom + pad < b.top ||
      a.top - pad > b.bottom
    );
  }

  function fleeNo() {
    if (!state.noShown || state.accepted) return;
    const now = performance.now();
    if (now - state.lastNoFlee < NO_FLEE_DEBOUNCE_MS) return;
    state.lastNoFlee = now;
    state.noFlees += 1;

    // เก็บตำแหน่งเดิมก่อนเปลี่ยนข้อความ แล้ววนข้อความตาม NO_LABELS ทุกครั้งที่หนี
    const startRect = state.noFleeActive ? null : noBtn.getBoundingClientRect();
    noLabel.textContent = NO_LABELS[state.noFlees % NO_LABELS.length];
    if (state.noFleeActive) noBtn.style.width = ''; // ให้ปุ่มปรับกว้างตามข้อความใหม่

    // ใช้ offsetWidth/offsetHeight เพื่อไม่ให้ขนาดถูกย่อตาม transform ตอนปุ่มกำลังปรากฏ
    const w = noBtn.offsetWidth || 112;
    const h = noBtn.offsetHeight || 42;
    if (!state.noFleeActive) {
      const r = startRect;
      state.noPos = { x: r.left, y: r.top };
      noBtn.style.width = `${w}px`;
      noBtn.style.height = `${h}px`;
      // ล็อกตำแหน่งเดิมก่อนสลับเป็น position: fixed ไม่ให้กระโดดไปที่ (0,0)
      noBtn.style.left = `${r.left}px`;
      noBtn.style.top = `${r.top}px`;
      noBtn.classList.add('fleeing');
      void noBtn.offsetWidth;
      state.noFleeActive = true;
    }

    const minX = state.safe.left;
    const maxX = Math.max(minX, state.width - state.safe.right - w);
    const minY = state.safe.top;
    const maxY = Math.max(minY, state.height - state.safe.bottom - h);
    const yesRect = yesBtn.getBoundingClientRect();

    let best = { x: state.noPos.x, y: state.noPos.y };
    let bestScore = -Infinity;
    for (let i = 0; i < 24; i++) {
      const x = rand(minX, maxX);
      const y = rand(minY, maxY);
      const dist = Math.hypot(x - state.noPos.x, y - state.noPos.y);
      const candidate = { left: x, right: x + w, top: y, bottom: y + h };
      const score = dist - (rectsOverlap(candidate, yesRect, 12) ? 1000 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = { x, y };
      }
      if (dist > 170 && score >= 0) break;
    }

    state.noPos = best;
    noBtn.style.left = `${Math.round(best.x)}px`;
    noBtn.style.top = `${Math.round(best.y)}px`;
    spawnDomSparkles(noBtn, 4, ['#ffffff', '#ffd0de']);
  }

  // =========================================================================
  // ปุ่ม YES: คงเอฟเฟกต์ฉลอง + เปิด LINE พร้อมข้อความเหมือนเดิม
  // =========================================================================
  function onYesClick(e) {
    e.preventDefault();
    if (!state.yesShown || state.accepted) return;
    state.accepted = true;

    yesBtn.style.pointerEvents = 'none';
    noBtn.style.pointerEvents = 'none';

    celebration.classList.add('active');
    celebration.setAttribute('aria-hidden', 'false');
    launchCelebration();

    // เปิดแอป LINE พร้อมข้อความเตรียมส่งอัตโนมัติ
    setTimeout(() => {
      window.location.href = LINE_URL;
    }, 1250);
  }

  // =========================================================================
  // Celebration FX (Hearts + 4-Point Sparkles)
  // =========================================================================
  let fxParticles = [];
  let fxActive = false;
  let fxStart = 0;

  function launchCelebration() {
    fxParticles = [];
    fxActive = true;
    fxStart = performance.now();

    const cx = state.width * 0.5;
    const cy = state.height * 0.48;
    spawnFxBurst(cx, cy, 42, 'spark');
    spawnFxBurst(cx, cy - 20, 26, 'heart');

    setTimeout(() => {
      if (!fxActive) return;
      spawnFxBurst(state.width * 0.28, state.height * 0.36, 22, 'spark');
      spawnFxBurst(state.width * 0.72, state.height * 0.36, 22, 'spark');
      spawnFxBurst(cx, state.height * 0.3, 18, 'heart');
    }, 200);
  }

  function spawnFxBurst(x, y, count, type) {
    const palette = type === 'heart'
      ? ['#ff5f92', '#ff8cb4', '#ffc7da', '#ff3b73']
      : ['#ffffff', '#fff0cf', '#ffd3e4', '#ffe49e'];

    for (let i = 0; i < count; i++) {
      const ang = rand(0, Math.PI * 2);
      const spd = type === 'heart' ? rand(1.6, 5.2) : rand(2.2, 6.8);
      fxParticles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - rand(1.2, 3.0),
        g: type === 'heart' ? 0.045 : 0.06,
        drag: 0.98,
        life: 1,
        decay: rand(0.008, 0.017),
        size: type === 'heart' ? rand(10, 18) : rand(4, 10),
        color: palette[Math.floor(rand(0, palette.length))],
        type,
        rot: rand(-0.4, 0.4),
        rotSpd: rand(-0.04, 0.04),
      });
    }
  }

  function drawHeart(ctx, x, y, size, rot, color, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = size * 0.7;
    const s = size * 0.5;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.35);
    ctx.bezierCurveTo(0, -s * 0.2, -s, -s * 0.2, -s, s * 0.35);
    ctx.bezierCurveTo(-s, s * 0.9, -s * 0.2, s * 1.1, 0, s * 1.45);
    ctx.bezierCurveTo(s * 0.2, s * 1.1, s, s * 0.9, s, s * 0.35);
    ctx.bezierCurveTo(s, -s * 0.2, 0, -s * 0.2, 0, s * 0.35);
    ctx.fill();
    ctx.restore();
  }

  function renderFx(now) {
    fxCtx.clearRect(0, 0, state.width, state.height);
    if (!fxActive) return;

    for (let i = fxParticles.length - 1; i >= 0; i--) {
      const p = fxParticles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.vy += p.g;
      p.rot += p.rotSpd;
      p.life -= p.decay;

      if (p.life <= 0) {
        fxParticles.splice(i, 1);
        continue;
      }

      if (p.type === 'heart') {
        drawHeart(fxCtx, p.x, p.y, p.size, p.rot, p.color, p.life);
      } else {
        drawSharpGlint(fxCtx, p.x, p.y, p.size, p.life, p.color, p.rot);
      }
    }

    if (now - fxStart > 2200 && fxParticles.length === 0) {
      fxActive = false;
    }
  }

  // =========================================================================
  // Main Loop & Events
  // =========================================================================
  let lastTickTime = performance.now();

  function tick(now) {
    const sec = (now - state.startTime) * 0.001;
    state.elapsed = sec;
    const dt = Math.min(0.25, Math.max(0, (now - lastTickTime) * 0.001));
    lastTickTime = now;

    // Step 1: exponential lerp ให้ตัวแปร --reveal / --blur / --lift ไล่ตามระยะเลื่อน
    updateWordsReveal(dt);

    // ท้องฟ้าดาวอยู่ได้ทุกฉาก
    renderBackground(sec);

    // ช่อดอกกุหลาบเดิมทำงานเฉพาะเมื่อเข้าสู่ฉากที่ 3 เท่านั้น
    if (state.phase === 'ask') {
      const askSec = (now - state.bouquetStart) * 0.001;
      renderBouquet(askSec);
      checkSequence(askSec);
    }

    renderFx(now);
    requestAnimationFrame(tick);
  }

  function bindEvents() {
    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(resize, 90);
    });

    // Step 1: Scroll-linked blur reveal (wheel / touch drag / แตะ / ปุ่ม / คีย์บอร์ด)
    let wheelIdleTimer = 0;
    let wheelGestureStart = 0;
    let wheelGestureDir = 0;
    stepWords.addEventListener('wheel', (e) => {
      if (state.phase !== 'words' || state.wordsFinishing) return;
      e.preventDefault();
      const delta = clamp(e.deltaY / SCRUB.WHEEL_RANGE, -SCRUB.WHEEL_MAX_STEP, SCRUB.WHEEL_MAX_STEP);
      if (!delta) return;
      if (!wheelGestureDir) wheelGestureStart = state.targetProgress;
      wheelGestureDir = delta > 0 ? 1 : -1;
      setTargetProgress(state.targetProgress + delta);
      clearTimeout(wheelIdleTimer);
      wheelIdleTimer = setTimeout(() => {
        const dir = wheelGestureDir;
        wheelGestureDir = 0;
        if (state.phase === 'words' && !state.wordsFinishing) snapDecisionFromWheel(wheelGestureStart, dir);
      }, 220);
    }, { passive: false });

    let dragActive = false;
    let dragStartY = 0;
    let dragStartPos = 0;
    let dragStartIdx = 0;
    let dragMoved = false;
    let ignoreClickUntil = 0;

    stepWords.addEventListener('touchstart', (e) => {
      if (state.phase !== 'words' || state.wordsFinishing || !e.touches.length) return;
      if (e.target.closest('.words-nav')) return;
      clearTimeout(wheelIdleTimer);
      wheelGestureDir = 0;
      dragActive = true;
      dragMoved = false;
      dragStartY = e.touches[0].clientY;
      dragStartPos = state.targetProgress;
      dragStartIdx = clamp(Math.floor(state.targetProgress), 0, storySentences.length - 1);
    }, { passive: true });

    stepWords.addEventListener('touchmove', (e) => {
      if (!dragActive || state.phase !== 'words' || state.wordsFinishing || !e.touches.length) return;
      const dy = e.touches[0].clientY - dragStartY;
      if (Math.abs(dy) > 6) dragMoved = true;
      setTargetProgress(dragStartPos - dy / SCRUB.DRAG_RANGE);
    }, { passive: true });

    stepWords.addEventListener('touchend', () => {
      if (!dragActive) return;
      dragActive = false;
      if (state.phase !== 'words' || state.wordsFinishing) return;
      if (!dragMoved) {
        ignoreClickUntil = performance.now() + 400;
        jumpToSentence(1);
      } else {
        snapDecisionFromDrag(dragStartIdx, state.targetProgress - dragStartPos);
      }
    }, { passive: true });
    stepWords.addEventListener('touchcancel', () => {
      if (!dragActive) return;
      dragActive = false;
      if (state.phase === 'words' && !state.wordsFinishing) {
        snapDecisionFromDrag(dragStartIdx, state.targetProgress - dragStartPos);
      }
    }, { passive: true });

    wordsStage.addEventListener('click', (e) => {
      if (state.phase !== 'words' || state.wordsFinishing || e.target.closest('.words-nav')) return;
      if (performance.now() < ignoreClickUntil) return;
      jumpToSentence(1);
    });
    prevSentence.addEventListener('click', (e) => {
      e.stopPropagation();
      jumpToSentence(-1);
    });
    nextSentence.addEventListener('click', (e) => {
      e.stopPropagation();
      jumpToSentence(1);
    });
    window.addEventListener('keydown', (e) => {
      if (state.phase !== 'words' || state.wordsFinishing || e.target.closest('button')) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
        e.preventDefault();
        jumpToSentence(1);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        jumpToSentence(-1);
      }
    });

    // Step 2 (pointer รองรับทั้งเมาส์และนิ้ว / fallback สำหรับเบราว์เซอร์เก่า)
    if (window.PointerEvent) {
      scratchCanvas.addEventListener('pointerdown', (e) => {
        if (scratchCanvas.setPointerCapture) scratchCanvas.setPointerCapture(e.pointerId);
        onScratchStart(e);
      });
      scratchCanvas.addEventListener('pointermove', onScratchMove);
      scratchCanvas.addEventListener('pointerup', onScratchEnd);
      scratchCanvas.addEventListener('pointercancel', onScratchEnd);
    } else {
      scratchCanvas.addEventListener('touchstart', onScratchStart, { passive: false });
      scratchCanvas.addEventListener('touchmove', onScratchMove, { passive: false });
      scratchCanvas.addEventListener('touchend', onScratchEnd);
      scratchCanvas.addEventListener('mousedown', onScratchStart);
      window.addEventListener('mousemove', onScratchMove);
      window.addEventListener('mouseup', onScratchEnd);
    }

    // Step 3: NO หนีเมื่อ hover / แตะ / กด
    noBtn.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') fleeNo();
    });
    noBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      fleeNo();
    });
    noBtn.addEventListener('touchstart', (e) => {
      e.preventDefault();
      fleeNo();
    }, { passive: false });
    noBtn.addEventListener('click', (e) => {
      e.preventDefault();
      fleeNo();
    });
    yesBtn.addEventListener('click', onYesClick);
  }

  function init() {
    secretText.textContent = SCRATCH_MESSAGE;
    buildStory();
    resize();
    bindEvents();
    initMusic();
    requestAnimationFrame(tick);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
