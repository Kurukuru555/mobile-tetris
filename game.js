(() => {
  'use strict';

  // --- Constants ---
  const COLS = 10;
  const ROWS = 20;
  const HIDDEN_ROWS = 2;
  const TOTAL_ROWS = ROWS + HIDDEN_ROWS;
  const LOCK_DELAY_MS = 500;
  const MAX_LOCK_MOVES = 15;
  const BEST_SCORE_KEY = 'neon_tetris_best_score_v1';

  const COLORS = {
    I: '#22d3ee', // Cyan
    O: '#facc15', // Yellow
    T: '#c084fc', // Purple
    S: '#4ade80', // Green
    Z: '#fb7185', // Red/Pink
    J: '#60a5fa', // Blue
    L: '#fb923c', // Orange
  };

  // Tetromino base matrices (4x4 or 3x3)
  const SHAPES = {
    I: [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
    O: [
      [1, 1],
      [1, 1],
    ],
    T: [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    S: [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0],
    ],
    Z: [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0],
    ],
    J: [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
    L: [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0],
    ],
  };

  // SRS Wall Kick Data (JLSTZ)
  const KICKS_JLSTZ = {
    '0>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '1>0': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    '1>2': [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
    '2>1': [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
    '2>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
    '3>2': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '3>0': [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
    '0>3': [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  };

  // SRS Wall Kick Data (I)
  const KICKS_I = {
    '0>1': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
    '1>0': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
    '1>2': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
    '2>1': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
    '2>3': [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
    '3>2': [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
    '3>0': [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
    '0>3': [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
  };

  // --- DOM Elements ---
  const boardWrapper = document.getElementById('board-wrapper');
  const boardCanvas = document.getElementById('board-canvas');
  const ctx = boardCanvas.getContext('2d');

  const holdCanvas = document.getElementById('hold-canvas');
  const holdCtx = holdCanvas.getContext('2d');
  const holdBox = document.getElementById('hold-tap');

  const nextCanvas = document.getElementById('next-canvas');
  const nextCtx = nextCanvas.getContext('2d');

  const scoreEl = document.getElementById('score');
  const levelEl = document.getElementById('level');
  const linesEl = document.getElementById('lines');
  const bestEl = document.getElementById('best-score');
  const floatingTextEl = document.getElementById('floating-text');

  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlay-title');
  const overlaySubtitle = document.getElementById('overlay-subtitle');
  const overlayScoreBox = document.getElementById('overlay-score-box');
  const finalScoreEl = document.getElementById('final-score');
  const finalBestEl = document.getElementById('final-best');
  const btnStart = document.getElementById('btn-start');
  const btnRestart = document.getElementById('btn-restart');
  const btnPause = document.getElementById('btn-pause');
  const btnSound = document.getElementById('btn-sound');

  // --- Web Audio Synthesizer (Zero External Assets) ---
  let audioCtx = null;
  let soundEnabled = true;

  function ensureAudio() {
    if (!soundEnabled) return null;
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioCtx = new AudioContextClass();
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = 'sine', volume = 0.08, endFreq = null) {
    const ac = ensureAudio();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  const sfx = {
    move: () => playTone(260, 0.035, 'triangle', 0.05),
    rotate: () => playTone(420, 0.05, 'sine', 0.07, 560),
    softDrop: () => playTone(180, 0.025, 'triangle', 0.04),
    hardDrop: () => playTone(160, 0.09, 'sawtooth', 0.08, 60),
    hold: () => playTone(340, 0.06, 'sine', 0.06, 480),
    clear: (count) => {
      const notes = count >= 4 ? [523, 659, 784, 1046] : [440, 554, 659];
      notes.forEach((n, i) => {
        setTimeout(() => playTone(n, 0.14, 'triangle', 0.1), i * 55);
      });
    },
    gameOver: () => {
      [330, 293, 246, 196].forEach((n, i) => {
        setTimeout(() => playTone(n, 0.18, 'sawtooth', 0.08), i * 110);
      });
    },
  };

  function vibrate(ms) {
    if (navigator.vibrate) {
      try {
        navigator.vibrate(ms);
      } catch (_) {}
    }
  }

  // --- Game State ---
  let board = [];
  let bag = [];
  let queue = [];
  let current = null;
  let holdType = null;
  let holdUsed = false;

  let score = 0;
  let bestScore = Number(localStorage.getItem(BEST_SCORE_KEY) || 0);
  let lines = 0;
  let level = 1;
  let combo = -1;
  let backToBack = false;

  let state = 'idle'; // 'idle' | 'playing' | 'paused' | 'gameover'
  let cellSize = 24;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  let lastTime = 0;
  let dropAccumulator = 0;
  let lockTimer = 0;
  let lockMoves = 0;
  let clearingRows = [];
  let clearAnimTimer = 0;
  let particles = [];
  let floatTimeout = null;

  // --- Helpers ---
  function createEmptyBoard() {
    return Array.from({ length: TOTAL_ROWS }, () => Array(COLS).fill(null));
  }

  function cloneMatrix(m) {
    return m.map((row) => row.slice());
  }

  function rotateMatrixCW(m) {
    const n = m.length;
    const res = Array.from({ length: n }, () => Array(n).fill(0));
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        res[c][n - 1 - r] = m[r][c];
      }
    }
    return res;
  }

  function rotateMatrixCCW(m) {
    const n = m.length;
    const res = Array.from({ length: n }, () => Array(n).fill(0));
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        res[n - 1 - c][r] = m[r][c];
      }
    }
    return res;
  }

  function refillBag() {
    const types = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
    for (let i = types.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [types[i], types[j]] = [types[j], types[i]];
    }
    bag.push(...types);
  }

  function nextFromBag() {
    if (bag.length === 0) refillBag();
    return bag.shift();
  }

  function ensureQueue() {
    while (queue.length < 4) {
      queue.push(nextFromBag());
    }
  }

  function getDropInterval(lv) {
    // Classic-feeling speed curve (ms per row)
    return Math.max(70, Math.round(1000 * Math.pow(0.84, lv - 1)));
  }

  function collides(matrix, x, y) {
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (!matrix[r][c]) continue;
        const nx = x + c;
        const ny = y + r;
        if (nx < 0 || nx >= COLS || ny >= TOTAL_ROWS) return true;
        if (ny >= 0 && board[ny][nx]) return true;
      }
    }
    return false;
  }

  function spawnPiece(type = null) {
    ensureQueue();
    const pieceType = type || queue.shift();
    ensureQueue();

    const matrix = cloneMatrix(SHAPES[pieceType]);
    const x = Math.floor((COLS - matrix[0].length) / 2);
    const y = pieceType === 'I' ? HIDDEN_ROWS - 1 : HIDDEN_ROWS - 2;

    current = {
      type: pieceType,
      matrix,
      x,
      y,
      rotation: 0,
    };

    lockTimer = 0;
    lockMoves = 0;
    dropAccumulator = 0;

    if (collides(current.matrix, current.x, current.y)) {
      triggerGameOver();
    }
    drawSideCanvases();
  }

  function getGhostY() {
    if (!current) return 0;
    let gy = current.y;
    while (!collides(current.matrix, current.x, gy + 1)) {
      gy++;
    }
    return gy;
  }

  function isGrounded() {
    return current ? collides(current.matrix, current.x, current.y + 1) : false;
  }

  function resetLockIfMoving() {
    if (isGrounded() && lockMoves < MAX_LOCK_MOVES) {
      lockTimer = 0;
      lockMoves++;
    }
  }

  // --- Player Actions ---
  function moveHorizontal(dx) {
    if (state !== 'playing' || !current || clearingRows.length > 0) return false;
    if (!collides(current.matrix, current.x + dx, current.y)) {
      current.x += dx;
      resetLockIfMoving();
      sfx.move();
      return true;
    }
    return false;
  }

  function softDrop() {
    if (state !== 'playing' || !current || clearingRows.length > 0) return false;
    if (!collides(current.matrix, current.x, current.y + 1)) {
      current.y += 1;
      score += 1;
      dropAccumulator = 0;
      updateHUD();
      sfx.softDrop();
      return true;
    }
    return false;
  }

  function hardDrop() {
    if (state !== 'playing' || !current || clearingRows.length > 0) return;
    let dropped = 0;
    while (!collides(current.matrix, current.x, current.y + 1)) {
      current.y += 1;
      dropped++;
    }
    score += dropped * 2;
    updateHUD();
    sfx.hardDrop();
    vibrate(14);

    // Subtle board thump
    boardCanvas.classList.remove('shake');
    void boardCanvas.offsetWidth;
    boardCanvas.classList.add('shake');
    setTimeout(() => boardCanvas.classList.remove('shake'), 75);

    lockCurrentPiece();
  }

  function rotate(dir) {
    if (state !== 'playing' || !current || clearingRows.length > 0) return false;
    if (current.type === 'O') return true;

    const oldRot = current.rotation;
    const newRot = (oldRot + (dir > 0 ? 1 : 3)) % 4;
    const rotated = dir > 0 ? rotateMatrixCW(current.matrix) : rotateMatrixCCW(current.matrix);

    const key = `${oldRot}>${newRot}`;
    const kicks = current.type === 'I' ? KICKS_I[key] : KICKS_JLSTZ[key];

    for (const [kx, ky] of kicks) {
      if (!collides(rotated, current.x + kx, current.y + ky)) {
        current.matrix = rotated;
        current.x += kx;
        current.y += ky;
        current.rotation = newRot;
        resetLockIfMoving();
        sfx.rotate();
        return true;
      }
    }
    return false;
  }

  function holdPiece() {
    if (state !== 'playing' || !current || holdUsed || clearingRows.length > 0) return;
    const prevHold = holdType;
    holdType = current.type;
    holdUsed = true;
    holdBox.classList.add('locked');
    sfx.hold();
    vibrate(10);

    if (prevHold) {
      spawnPiece(prevHold);
    } else {
      spawnPiece();
    }
  }

  function lockCurrentPiece() {
    if (!current) return;
    let lockedAboveVisible = true;
    for (let r = 0; r < current.matrix.length; r++) {
      for (let c = 0; c < current.matrix[r].length; c++) {
        if (!current.matrix[r][c]) continue;
        const bx = current.x + c;
        const by = current.y + r;
        if (by >= HIDDEN_ROWS) lockedAboveVisible = false;
        if (by >= 0 && by < TOTAL_ROWS && bx >= 0 && bx < COLS) {
          board[by][bx] = current.type;
        }
      }
    }

    current = null;
    holdUsed = false;
    holdBox.classList.remove('locked');

    if (lockedAboveVisible) {
      triggerGameOver();
      return;
    }

    // Check full lines
    const full = [];
    for (let r = 0; r < TOTAL_ROWS; r++) {
      if (board[r].every((cell) => cell !== null)) {
        full.push(r);
      }
    }

    if (full.length > 0) {
      clearingRows = full;
      clearAnimTimer = 180;
      spawnLineParticles(full);
      sfx.clear(full.length);
      vibrate(full.length >= 4 ? [20, 30, 35] : 18);
    } else {
      combo = -1;
      spawnPiece();
    }
  }

  function finishLineClear() {
    const count = clearingRows.length;
    // Remove rows from bottom to top
    const rowSet = new Set(clearingRows);
    const remaining = board.filter((_, idx) => !rowSet.has(idx));
    while (remaining.length < TOTAL_ROWS) {
      remaining.unshift(Array(COLS).fill(null));
    }
    board = remaining;
    clearingRows = [];

    // Scoring
    const basePoints = [0, 100, 300, 500, 800][count] || 800;
    const isDifficult = count === 4;
    const isB2B = isDifficult && backToBack;
    let gained = basePoints * level;
    if (isB2B) {
      gained = Math.round(gained * 1.5);
    }
    backToBack = isDifficult;

    combo++;
    if (combo > 0) {
      gained += 50 * combo * level;
    }

    score += gained;
    lines += count;
    level = Math.floor(lines / 10) + 1;

    if (count === 4) {
      showFloatingText(isB2B ? 'TETRIS! +B2B' : 'TETRIS!');
    } else if (count === 3) {
      showFloatingText('TRIPLE!');
    } else if (count === 2) {
      showFloatingText('DOUBLE!');
    } else if (combo > 0) {
      showFloatingText(`${combo + 1} COMBO!`);
    }

    updateHUD();
    spawnPiece();
  }

  function spawnLineParticles(rows) {
    for (const r of rows) {
      const visibleRow = r - HIDDEN_ROWS;
      if (visibleRow < 0) continue;
      for (let c = 0; c < COLS; c++) {
        const type = board[r][c];
        const color = COLORS[type] || '#38bdf8';
        for (let i = 0; i < 2; i++) {
          particles.push({
            x: (c + 0.5) * cellSize,
            y: (visibleRow + 0.5) * cellSize,
            vx: (Math.random() - 0.5) * 4.5,
            vy: (Math.random() - 0.8) * 4.5,
            size: Math.random() * 4 + 2.5,
            color,
            life: 1,
          });
        }
      }
    }
  }

  function showFloatingText(text) {
    floatingTextEl.textContent = text;
    floatingTextEl.classList.remove('show');
    void floatingTextEl.offsetWidth;
    floatingTextEl.classList.add('show');
    clearTimeout(floatTimeout);
    floatTimeout = setTimeout(() => {
      floatingTextEl.classList.remove('show');
    }, 850);
  }

  function updateHUD() {
    scoreEl.textContent = score.toLocaleString();
    levelEl.textContent = String(level);
    linesEl.textContent = String(lines);
    if (score > bestScore) {
      bestScore = score;
      localStorage.setItem(BEST_SCORE_KEY, String(bestScore));
    }
    bestEl.textContent = bestScore.toLocaleString();
  }

  // --- Lifecycle ---
  function startNewGame() {
    ensureAudio();
    board = createEmptyBoard();
    bag = [];
    queue = [];
    holdType = null;
    holdUsed = false;
    holdBox.classList.remove('locked');
    score = 0;
    lines = 0;
    level = 1;
    combo = -1;
    backToBack = false;
    clearingRows = [];
    particles = [];
    state = 'playing';

    updateHUD();
    hideOverlay();
    spawnPiece();
    drawSideCanvases();
    lastTime = performance.now();
  }

  function togglePause() {
    if (state === 'playing') {
      state = 'paused';
      showOverlay('PAUSED', 'タップしてゲームを再開', false, true);
    } else if (state === 'paused') {
      state = 'playing';
      hideOverlay();
      lastTime = performance.now();
    }
  }

  function triggerGameOver() {
    state = 'gameover';
    sfx.gameOver();
    vibrate([40, 40, 80]);
    updateHUD();
    finalScoreEl.textContent = score.toLocaleString();
    finalBestEl.textContent = bestScore.toLocaleString();
    showOverlay('GAME OVER', 'もう一度チャレンジしよう！', true, false);
  }

  function showOverlay(title, subtitle, showScores, isPause) {
    overlayTitle.textContent = title;
    overlaySubtitle.textContent = subtitle;
    overlayScoreBox.classList.toggle('hidden', !showScores);
    btnStart.textContent = isPause ? 'RESUME' : (state === 'gameover' ? 'PLAY AGAIN' : 'START');
    btnRestart.classList.toggle('hidden', !isPause);
    overlay.classList.remove('hidden');
  }

  function hideOverlay() {
    overlay.classList.add('hidden');
  }

  // --- Responsive Canvas Sizing ---
  function resizeBoard() {
    const rect = boardWrapper.getBoundingClientRect();
    const maxW = Math.floor(rect.width);
    const maxH = Math.floor(rect.height);
    if (maxW <= 0 || maxH <= 0) return;

    cellSize = Math.max(12, Math.floor(Math.min(maxW / COLS, maxH / ROWS)));
    const cssW = cellSize * COLS;
    const cssH = cellSize * ROWS;

    dpr = Math.min(window.devicePixelRatio || 1, 2);
    boardCanvas.style.width = `${cssW}px`;
    boardCanvas.style.height = `${cssH}px`;
    boardCanvas.width = Math.round(cssW * dpr);
    boardCanvas.height = Math.round(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Side canvases crispness
    setupMiniCanvas(holdCanvas, holdCtx, 72, 72);
    setupMiniCanvas(nextCanvas, nextCtx, 72, 196);
    drawSideCanvases();
  }

  function setupMiniCanvas(canvas, context, w, h) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // --- Rendering ---
  function drawBlock(context, x, y, size, color, alpha = 1) {
    context.save();
    context.globalAlpha = alpha;
    const pad = 1;
    const bx = x + pad;
    const by = y + pad;
    const bs = size - pad * 2;
    const radius = Math.max(2, size * 0.16);

    // Base rounded rect
    roundRect(context, bx, by, bs, bs, radius);
    context.fillStyle = color;
    context.fill();

    // Top-left gloss highlight
    const grad = context.createLinearGradient(bx, by, bx, by + bs);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.08)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.32)');
    roundRect(context, bx, by, bs, bs, radius);
    context.fillStyle = grad;
    context.fill();

    // Crisp inner border
    context.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    context.lineWidth = 1;
    context.stroke();
    context.restore();
  }

  function drawGhostBlock(context, x, y, size, color) {
    context.save();
    const pad = 2;
    const bx = x + pad;
    const by = y + pad;
    const bs = size - pad * 2;
    const radius = Math.max(2, size * 0.16);

    roundRect(context, bx, by, bs, bs, radius);
    context.fillStyle = color;
    context.globalAlpha = 0.16;
    context.fill();

    context.globalAlpha = 0.55;
    context.strokeStyle = color;
    context.lineWidth = 1.5;
    context.stroke();
    context.restore();
  }

  function roundRect(context, x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawMiniPiece(context, type, centerX, centerY, blockSize) {
    if (!type) return;
    const m = SHAPES[type];
    // Compute tight bounding box
    let minR = m.length, maxR = -1, minC = m[0].length, maxC = -1;
    for (let r = 0; r < m.length; r++) {
      for (let c = 0; c < m[r].length; c++) {
        if (m[r][c]) {
          if (r < minR) minR = r;
          if (r > maxR) maxR = r;
          if (c < minC) minC = c;
          if (c > maxC) maxC = c;
        }
      }
    }
    const pieceW = (maxC - minC + 1) * blockSize;
    const pieceH = (maxR - minR + 1) * blockSize;
    const startX = centerX - pieceW / 2;
    const startY = centerY - pieceH / 2;

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (m[r][c]) {
          drawBlock(
            context,
            startX + (c - minC) * blockSize,
            startY + (r - minR) * blockSize,
            blockSize,
            COLORS[type]
          );
        }
      }
    }
  }

  function drawSideCanvases() {
    // Hold
    holdCtx.clearRect(0, 0, 72, 72);
    if (holdType) {
      drawMiniPiece(holdCtx, holdType, 36, 36, 14);
    }

    // Next (3 pieces)
    nextCtx.clearRect(0, 0, 72, 196);
    const previewCount = Math.min(3, queue.length);
    for (let i = 0; i < previewCount; i++) {
      drawMiniPiece(nextCtx, queue[i], 36, 34 + i * 62, 13.5);
    }
  }

  function renderBoard() {
    const w = COLS * cellSize;
    const h = ROWS * cellSize;
    ctx.clearRect(0, 0, w, h);

    // Subtle grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let c = 1; c < COLS; c++) {
      ctx.beginPath();
      ctx.moveTo(c * cellSize + 0.5, 0);
      ctx.lineTo(c * cellSize + 0.5, h);
      ctx.stroke();
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * cellSize + 0.5);
      ctx.lineTo(w, r * cellSize + 0.5);
      ctx.stroke();
    }

    // Locked blocks
    const clearingSet = new Set(clearingRows);
    for (let r = HIDDEN_ROWS; r < TOTAL_ROWS; r++) {
      const vr = r - HIDDEN_ROWS;
      const isClearing = clearingSet.has(r);
      for (let c = 0; c < COLS; c++) {
        const cell = board[r][c];
        if (!cell) continue;
        if (isClearing) {
          ctx.fillStyle = '#ffffff';
          ctx.globalAlpha = Math.max(0.2, clearAnimTimer / 180);
          ctx.fillRect(c * cellSize + 1, vr * cellSize + 1, cellSize - 2, cellSize - 2);
          ctx.globalAlpha = 1;
        } else {
          drawBlock(ctx, c * cellSize, vr * cellSize, cellSize, COLORS[cell]);
        }
      }
    }

    // Ghost & Current piece
    if (current && clearingRows.length === 0) {
      const ghostY = getGhostY();
      const color = COLORS[current.type];

      for (let r = 0; r < current.matrix.length; r++) {
        for (let c = 0; c < current.matrix[r].length; c++) {
          if (!current.matrix[r][c]) continue;
          const gx = current.x + c;
          const gy = ghostY + r - HIDDEN_ROWS;
          if (gy >= 0) {
            drawGhostBlock(ctx, gx * cellSize, gy * cellSize, cellSize, color);
          }
        }
      }

      for (let r = 0; r < current.matrix.length; r++) {
        for (let c = 0; c < current.matrix[r].length; c++) {
          if (!current.matrix[r][c]) continue;
          const px = current.x + c;
          const py = current.y + r - HIDDEN_ROWS;
          if (py >= 0) {
            drawBlock(ctx, px * cellSize, py * cellSize, cellSize, color);
          }
        }
      }
    }

    // Particles
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      ctx.restore();
    }
  }

  // --- Main Loop ---
  function loop(now) {
    const dt = Math.min(50, now - lastTime || 16);
    lastTime = now;

    if (state === 'playing') {
      if (clearingRows.length > 0) {
        clearAnimTimer -= dt;
        if (clearAnimTimer <= 0) {
          finishLineClear();
        }
      } else if (current) {
        const interval = getDropInterval(level);
        dropAccumulator += dt;
        if (dropAccumulator >= interval) {
          dropAccumulator -= interval;
          if (!collides(current.matrix, current.x, current.y + 1)) {
            current.y += 1;
            lockTimer = 0;
          }
        }

        if (isGrounded()) {
          lockTimer += dt;
          if (lockTimer >= LOCK_DELAY_MS) {
            lockCurrentPiece();
          }
        } else {
          lockTimer = 0;
        }
      }
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.16;
      p.life -= dt / 420;
      if (p.life <= 0) particles.splice(i, 1);
    }

    renderBoard();
    requestAnimationFrame(loop);
  }

  // --- Touch & Pointer Controls for On-Screen Buttons (with DAS/ARR Repeat) ---
  const repeatTimers = new Map();

  function triggerAction(action) {
    ensureAudio();
    switch (action) {
      case 'left': moveHorizontal(-1); break;
      case 'right': moveHorizontal(1); break;
      case 'down': softDrop(); break;
      case 'rotateCW': rotate(1); break;
      case 'rotateCCW': rotate(-1); break;
      case 'hardDrop': hardDrop(); break;
      case 'hold': holdPiece(); break;
    }
  }

  function startButtonRepeat(btn, action) {
    stopButtonRepeat(btn);
    btn.classList.add('pressed');
    triggerAction(action);

    if (action === 'left' || action === 'right' || action === 'down') {
      const das = action === 'down' ? 70 : 150;
      const arr = action === 'down' ? 45 : 55;
      const timeoutId = setTimeout(() => {
        const intervalId = setInterval(() => {
          if (state === 'playing') triggerAction(action);
        }, arr);
        repeatTimers.set(btn, { intervalId });
      }, das);
      repeatTimers.set(btn, { timeoutId });
    }
  }

  function stopButtonRepeat(btn) {
    btn.classList.remove('pressed');
    const entry = repeatTimers.get(btn);
    if (!entry) return;
    if (entry.timeoutId) clearTimeout(entry.timeoutId);
    if (entry.intervalId) clearInterval(entry.intervalId);
    repeatTimers.delete(btn);
  }

  document.querySelectorAll('.ctrl-btn').forEach((btn) => {
    const action = btn.dataset.action;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      btn.setPointerCapture?.(e.pointerId);
      startButtonRepeat(btn, action);
    });
    const endHandler = (e) => {
      e.preventDefault();
      stopButtonRepeat(btn);
    };
    btn.addEventListener('pointerup', endHandler);
    btn.addEventListener('pointercancel', endHandler);
    btn.addEventListener('lostpointercapture', endHandler);
  });

  // Tap Hold Box directly
  holdBox.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    triggerAction('hold');
  });

  // --- Direct Touch Gestures on Board Canvas ---
  let touchStartX = 0;
  let touchStartY = 0;
  let touchLastX = 0;
  let touchLastY = 0;
  let touchStartTime = 0;
  let gestureMoved = false;
  let activePointerId = null;

  boardCanvas.addEventListener('pointerdown', (e) => {
    if (state !== 'playing') return;
    e.preventDefault();
    ensureAudio();
    activePointerId = e.pointerId;
    boardCanvas.setPointerCapture?.(e.pointerId);
    touchStartX = touchLastX = e.clientX;
    touchStartY = touchLastY = e.clientY;
    touchStartTime = performance.now();
    gestureMoved = false;
  });

  boardCanvas.addEventListener('pointermove', (e) => {
    if (state !== 'playing' || e.pointerId !== activePointerId) return;
    e.preventDefault();
    const stepX = Math.max(22, cellSize * 0.95);
    const stepY = Math.max(22, cellSize * 0.9);

    const dx = e.clientX - touchLastX;
    const dy = e.clientY - touchLastY;

    if (Math.abs(dx) >= stepX) {
      const steps = Math.trunc(dx / stepX);
      for (let i = 0; i < Math.abs(steps); i++) {
        moveHorizontal(steps > 0 ? 1 : -1);
      }
      touchLastX += steps * stepX;
      gestureMoved = true;
    }

    if (dy >= stepY) {
      const steps = Math.trunc(dy / stepY);
      for (let i = 0; i < steps; i++) {
        softDrop();
      }
      touchLastY += steps * stepY;
      gestureMoved = true;
    }
  });

  boardCanvas.addEventListener('pointerup', (e) => {
    if (e.pointerId !== activePointerId) return;
    e.preventDefault();
    activePointerId = null;
    if (state !== 'playing') return;

    const totalDx = e.clientX - touchStartX;
    const totalDy = e.clientY - touchStartY;
    const elapsed = performance.now() - touchStartTime;

    // Quick downward flick -> Hard Drop
    if (totalDy > 65 && totalDy > Math.abs(totalDx) * 1.6 && elapsed < 240) {
      hardDrop();
      return;
    }

    // Short tap -> Rotate CW
    if (!gestureMoved && Math.hypot(totalDx, totalDy) < 14 && elapsed < 260) {
      rotate(1);
    }
  });

  boardCanvas.addEventListener('pointercancel', () => {
    activePointerId = null;
  });

  // --- Keyboard Controls (Desktop Support) ---
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (state === 'playing' || state === 'paused') togglePause();
      return;
    }
    if (state !== 'playing') {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (state === 'paused') togglePause();
        else startNewGame();
      }
      return;
    }

    switch (e.key) {
      case 'ArrowLeft':
      case 'a':
      case 'A':
        e.preventDefault();
        moveHorizontal(-1);
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        e.preventDefault();
        moveHorizontal(1);
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        e.preventDefault();
        softDrop();
        break;
      case 'ArrowUp':
      case 'x':
      case 'X':
        e.preventDefault();
        rotate(1);
        break;
      case 'z':
      case 'Z':
        e.preventDefault();
        rotate(-1);
        break;
      case ' ':
        e.preventDefault();
        hardDrop();
        break;
      case 'c':
      case 'C':
      case 'Shift':
        e.preventDefault();
        holdPiece();
        break;
    }
  });

  // --- UI Buttons ---
  btnStart.addEventListener('click', () => {
    if (state === 'paused') {
      togglePause();
    } else {
      startNewGame();
    }
  });

  btnRestart.addEventListener('click', () => {
    startNewGame();
  });

  btnPause.addEventListener('click', () => {
    if (state === 'playing' || state === 'paused') {
      togglePause();
    }
  });

  btnSound.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    btnSound.textContent = soundEnabled ? '🔊' : '🔇';
    if (soundEnabled) ensureAudio();
  });

  // Pause automatically when switching tabs/apps on phone
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && state === 'playing') {
      togglePause();
    }
  });

  window.addEventListener('resize', resizeBoard);

  // --- Init ---
  board = createEmptyBoard();
  updateHUD();
  resizeBoard();
  requestAnimationFrame(loop);

  // --- PWA Service Worker Registration ---
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
