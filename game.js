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
    G: '#64748b', // Garbage Gray
  };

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

  const bestBox = document.getElementById('best-box');
  const oppBox = document.getElementById('opp-box');
  const oppCanvas = document.getElementById('opp-canvas');
  const oppCtx = oppCanvas.getContext('2d');
  const oppRecordEl = document.getElementById('opp-record');

  const garbageMeter = document.getElementById('garbage-meter');
  const garbageFill = document.getElementById('garbage-fill');

  const scoreEl = document.getElementById('score');
  const levelEl = document.getElementById('level');
  const linesEl = document.getElementById('lines');
  const bestEl = document.getElementById('best-score');
  const floatingTextEl = document.getElementById('floating-text');
  const countdownTextEl = document.getElementById('countdown-text');

  const overlay = document.getElementById('overlay');
  const overlayTitle = document.getElementById('overlay-title');
  const overlaySubtitle = document.getElementById('overlay-subtitle');
  const overlayScoreBox = document.getElementById('overlay-score-box');
  const finalRow1Label = document.getElementById('final-row1-label');
  const finalRow2Label = document.getElementById('final-row2-label');
  const finalScoreEl = document.getElementById('final-score');
  const finalBestEl = document.getElementById('final-best');

  const btnStart = document.getElementById('btn-start');
  const btnVsOpen = document.getElementById('btn-vs-open');
  const btnVsTop = document.getElementById('btn-vs-top');
  const btnRematch = document.getElementById('btn-rematch');
  const btnRestart = document.getElementById('btn-restart');
  const btnLeaveVs = document.getElementById('btn-leave-vs');
  const btnPause = document.getElementById('btn-pause');
  const btnBgm = document.getElementById('btn-bgm');
  const btnSound = document.getElementById('btn-sound');

  // VS Lobby Modal Elements
  const vsModal = document.getElementById('vs-modal');
  const btnVsClose = document.getElementById('btn-vs-close');
  const vsViewMenu = document.getElementById('vs-view-menu');
  const vsViewWait = document.getElementById('vs-view-wait');
  const btnCreateRoom = document.getElementById('btn-create-room');
  const inputRoomCode = document.getElementById('input-room-code');
  const btnJoinRoom = document.getElementById('btn-join-room');
  const displayRoomCode = document.getElementById('display-room-code');
  const btnCopyLink = document.getElementById('btn-copy-link');
  const btnShareLink = document.getElementById('btn-share-link');
  const btnCancelRoom = document.getElementById('btn-cancel-room');
  const vsStatusEl = document.getElementById('vs-status');

  // --- Web Audio Synthesizer & Retro BGM ---
  let audioCtx = null;
  let soundEnabled = true;
  let bgmEnabled = true;

  function ensureAudio(ignoreSfxMute = false) {
    if (!ignoreSfxMute && !soundEnabled) return null;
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

  const bgm = window.RetroBGM ? new window.RetroBGM(() => ensureAudio(true)) : null;

  function updateBgmTempo() {
    if (!bgm) return;
    let danger = false;
    for (let r = HIDDEN_ROWS; r < HIDDEN_ROWS + 6; r++) {
      if (board[r] && board[r].some((cell) => cell !== null)) {
        danger = true;
        break;
      }
    }
    bgm.setTempoByLevel(level, danger);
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
    move: () => playTone(320, 0.032, 'square', 0.06, 280),
    rotate: () => playTone(460, 0.055, 'square', 0.08, 680),
    softDrop: () => playTone(210, 0.025, 'triangle', 0.07),
    lock: () => playTone(150, 0.055, 'triangle', 0.11, 85),
    hardDrop: () => {
      playTone(190, 0.09, 'sawtooth', 0.12, 55);
      playTone(95, 0.07, 'triangle', 0.13, 45);
    },
    hold: () => {
      playTone(392, 0.05, 'square', 0.07, 523);
      setTimeout(() => playTone(523, 0.06, 'square', 0.07, 659), 45);
    },
    attack: () => {
      playTone(520, 0.08, 'square', 0.1, 780);
      setTimeout(() => playTone(780, 0.12, 'square', 0.1, 1046), 70);
    },
    offset: () => {
      playTone(660, 0.06, 'triangle', 0.11, 990);
      setTimeout(() => playTone(990, 0.09, 'sine', 0.1, 1320), 50);
    },
    garbage: () => playTone(115, 0.18, 'sawtooth', 0.13, 48),
    beep: (high = false) => playTone(high ? 880 : 440, high ? 0.24 : 0.11, 'square', 0.1),
    levelUp: () => {
      [523, 659, 784, 1046, 1318].forEach((n, i) => {
        setTimeout(() => playTone(n, 0.11, 'square', 0.09), i * 55);
      });
    },
    clear: (count, comboCount = 0) => {
      const pitchMult = Math.pow(1.06, Math.min(8, Math.max(0, comboCount)));
      const notes = count >= 4
        ? [523, 659, 784, 1046, 1318, 1568]
        : count === 3
          ? [440, 554, 659, 880]
          : count === 2
            ? [440, 554, 659]
            : [440, 659];
      notes.forEach((n, i) => {
        setTimeout(() => playTone(n * pitchMult, 0.13, 'square', 0.095), i * 48);
      });
    },
    win: () => {
      [523, 659, 784, 1046, 784, 1046].forEach((n, i) => {
        setTimeout(() => playTone(n, i === 5 ? 0.3 : 0.12, 'square', 0.11), i * 85);
      });
    },
    gameOver: () => {
      [330, 293, 246, 196, 146].forEach((n, i) => {
        setTimeout(() => playTone(n, 0.18, 'sawtooth', 0.1), i * 115);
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
  let mode = 'solo'; // 'solo' | 'vs'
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

  // VS Battle State
  let pendingGarbage = 0;
  let myWins = 0;
  let oppWins = 0;
  let oppGridStr = '.'.repeat(COLS * ROWS);
  let localRematch = false;
  let remoteRematch = false;
  let lastSyncTime = 0;
  let countdownTimers = [];
  let currentInviteUrl = '';

  let state = 'idle'; // 'idle' | 'countdown' | 'playing' | 'paused' | 'gameover'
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

  // --- Multiplayer Client ---
  const mp = new window.MultiplayerClient({
    onStatus: (msg) => setVsStatus(msg, false),
    onError: (msg) => {
      setVsStatus(msg, true);
      showVsMenuView();
    },
    onRoomReady: (code, inviteUrl) => {
      currentInviteUrl = inviteUrl;
      displayRoomCode.textContent = code;
      vsViewMenu.classList.add('hidden');
      vsViewWait.classList.remove('hidden');
      if (navigator.share) {
        btnShareLink.classList.remove('hidden');
      }
      setVsStatus('相手を待っています...', false);
    },
    onConnected: ({ isHost }) => {
      closeVsModal();
      enterVsMode();
      if (isHost) {
        mp.send({ type: 'start' });
        startVsCountdown();
      } else {
        showOverlay('CONNECTED!', '対戦開始を待っています...', false, 'wait');
      }
    },
    onMessage: (data) => handleMultiplayerMessage(data),
    onDisconnect: (reason) => {
      if (mode === 'vs') {
        clearCountdownTimers();
        bgm?.stop();
        state = 'gameover';
        showOverlay('DISCONNECTED', reason || '相手との接続が切れました', false, 'vs-disconnected');
      }
    },
  });

  function handleMultiplayerMessage(data) {
    switch (data.type) {
      case 'start':
        if (mode !== 'vs') enterVsMode();
        startVsCountdown();
        break;

      case 'state':
        if (typeof data.grid === 'string' && data.grid.length === COLS * ROWS) {
          oppGridStr = data.grid;
          drawOpponentBoard();
        }
        break;

      case 'attack': {
        const count = Number(data.lines) || 0;
        if (count > 0 && state === 'playing') {
          pendingGarbage = Math.min(20, pendingGarbage + count);
          updateGarbageMeter();
          sfx.garbage();
          vibrate(20);
        }
        break;
      }

      case 'ko':
        if (mode === 'vs' && (state === 'playing' || state === 'countdown')) {
          clearCountdownTimers();
          bgm?.stop();
          state = 'gameover';
          myWins++;
          updateOppRecord();
          sfx.win();
          vibrate([25, 40, 25, 40, 60]);
          showVsResult(true);
        }
        break;

      case 'rematch':
        remoteRematch = true;
        if (localRematch) {
          if (mp.isHost) {
            mp.send({ type: 'start' });
            startVsCountdown();
          }
        } else {
          overlaySubtitle.textContent = '相手が再戦を希望しています！';
        }
        break;
    }
  }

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

  // --- Garbage Mechanics ---
  function updateGarbageMeter() {
    const pct = Math.min(100, (pendingGarbage / 12) * 100);
    garbageFill.style.height = `${pct}%`;
  }

  function applyPendingGarbage() {
    if (pendingGarbage <= 0) return;
    const count = Math.min(pendingGarbage, 12);
    pendingGarbage -= count;
    updateGarbageMeter();

    const holeCol = Math.floor(Math.random() * COLS);
    board.splice(0, count);
    for (let i = 0; i < count; i++) {
      const row = Array(COLS).fill('G');
      row[holeCol] = null;
      board.push(row);
    }

    sfx.garbage();
    vibrate(25);
    boardCanvas.classList.remove('shake');
    void boardCanvas.offsetWidth;
    boardCanvas.classList.add('shake');
    setTimeout(() => boardCanvas.classList.remove('shake'), 90);
  }

  function encodeBoardSnapshot() {
    // Copy visible 20 rows + current piece for live opponent view
    const temp = [];
    for (let r = HIDDEN_ROWS; r < TOTAL_ROWS; r++) {
      temp.push(board[r].slice());
    }
    if (current) {
      for (let r = 0; r < current.matrix.length; r++) {
        for (let c = 0; c < current.matrix[r].length; c++) {
          if (!current.matrix[r][c]) continue;
          const vx = current.x + c;
          const vy = current.y + r - HIDDEN_ROWS;
          if (vy >= 0 && vy < ROWS && vx >= 0 && vx < COLS) {
            temp[vy][vx] = current.type;
          }
        }
      }
    }
    let out = '';
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        out += temp[r][c] || '.';
      }
    }
    return out;
  }

  function sendBoardSnapshot(force = false) {
    if (mode !== 'vs' || !mp.connected) return;
    const now = performance.now();
    if (!force && now - lastSyncTime < 280) return;
    lastSyncTime = now;
    mp.send({
      type: 'state',
      grid: encodeBoardSnapshot(),
    });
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
      sfx.clear(full.length, combo + 1);
      vibrate(full.length >= 4 ? [20, 30, 35] : 18);
    } else {
      sfx.lock();
      combo = -1;
      if (mode === 'vs' && pendingGarbage > 0) {
        applyPendingGarbage();
      }
      updateBgmTempo();
      sendBoardSnapshot(true);
      spawnPiece();
    }
  }

  function finishLineClear() {
    const count = clearingRows.length;
    const rowSet = new Set(clearingRows);
    const remaining = board.filter((_, idx) => !rowSet.has(idx));
    while (remaining.length < TOTAL_ROWS) {
      remaining.unshift(Array(COLS).fill(null));
    }
    board = remaining;
    clearingRows = [];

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
    const prevLevel = level;
    level = Math.floor(lines / 10) + 1;
    if (level > prevLevel) {
      setTimeout(() => sfx.levelUp(), 180);
    }

    // VS Attack & Offset calculation
    let label = '';
    if (mode === 'vs') {
      const baseAttack = [0, 0, 1, 2, 4][count] || 4;
      const b2bBonus = isB2B ? 1 : 0;
      const comboBonus = combo >= 5 ? 3 : combo >= 3 ? 2 : combo >= 1 ? 1 : 0;
      const totalAttack = baseAttack + b2bBonus + comboBonus;

      if (totalAttack > 0) {
        const offset = Math.min(pendingGarbage, totalAttack);
        pendingGarbage -= offset;
        updateGarbageMeter();

        const sendCount = totalAttack - offset;
        if (sendCount > 0) {
          mp.send({ type: 'attack', lines: sendCount });
          sfx.attack();
          label = count === 4 ? `TETRIS! +${sendCount}` : `ATTACK +${sendCount}!`;
        } else if (offset > 0) {
          sfx.offset();
          label = `OFFSET -${offset}!`;
        }
      }
    }

    if (!label) {
      if (count === 4) {
        label = isB2B ? 'TETRIS! +B2B' : 'TETRIS!';
      } else if (count === 3) {
        label = 'TRIPLE!';
      } else if (count === 2) {
        label = 'DOUBLE!';
      } else if (combo > 0) {
        label = `${combo + 1} COMBO!`;
      }
    }
    if (label) showFloatingText(label);

    updateHUD();
    updateBgmTempo();
    sendBoardSnapshot(true);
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
    if (mode === 'solo' && score > bestScore) {
      bestScore = score;
      localStorage.setItem(BEST_SCORE_KEY, String(bestScore));
    }
    bestEl.textContent = bestScore.toLocaleString();
  }

  function updateOppRecord() {
    oppRecordEl.textContent = `${myWins} - ${oppWins}`;
  }

  // --- Mode & Lifecycle ---
  function resetPlayState() {
    board = createEmptyBoard();
    bag = [];
    queue = [];
    current = null;
    holdType = null;
    holdUsed = false;
    holdBox.classList.remove('locked');
    score = 0;
    lines = 0;
    level = 1;
    combo = -1;
    backToBack = false;
    pendingGarbage = 0;
    updateGarbageMeter();
    clearingRows = [];
    particles = [];
    oppGridStr = '.'.repeat(COLS * ROWS);
    drawOpponentBoard();
    updateHUD();
    drawSideCanvases();
  }

  function startSoloGame() {
    ensureAudio();
    mode = 'solo';
    bestBox.classList.remove('hidden');
    oppBox.classList.add('hidden');
    garbageMeter.classList.add('hidden');
    btnVsTop.classList.remove('active');
    btnPause.textContent = '⏸';
    resizeBoard();

    resetPlayState();
    state = 'playing';
    hideOverlay();
    spawnPiece();
    updateBgmTempo();
    bgm?.start();
    lastTime = performance.now();
  }

  function enterVsMode() {
    mode = 'vs';
    myWins = 0;
    oppWins = 0;
    updateOppRecord();
    bestBox.classList.add('hidden');
    oppBox.classList.remove('hidden');
    garbageMeter.classList.remove('hidden');
    btnVsTop.classList.add('active');
    btnPause.textContent = '🚪';
    resizeBoard();
    resetPlayState();
  }

  function leaveVsMode() {
    clearCountdownTimers();
    bgm?.stop();
    mp.disconnect(true);
    mode = 'solo';
    state = 'idle';
    bestBox.classList.remove('hidden');
    oppBox.classList.add('hidden');
    garbageMeter.classList.add('hidden');
    btnVsTop.classList.remove('active');
    btnPause.textContent = '⏸';
    resizeBoard();
    resetPlayState();

    // Clean ?room= param from URL
    const url = new URL(window.location.href);
    if (url.searchParams.has('room')) {
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    }

    showOverlay('NEON TETRIS', 'タップ＆スワイプ、または下のボタンで操作', false, 'idle');
  }

  function clearCountdownTimers() {
    countdownTimers.forEach((id) => clearTimeout(id));
    countdownTimers = [];
    countdownTextEl.classList.add('hidden');
  }

  function startVsCountdown() {
    ensureAudio();
    clearCountdownTimers();
    localRematch = false;
    remoteRematch = false;
    resetPlayState();
    hideOverlay();
    state = 'countdown';

    const steps = ['3', '2', '1', 'GO!'];
    steps.forEach((text, i) => {
      const id = setTimeout(() => {
        countdownTextEl.textContent = text;
        countdownTextEl.classList.remove('hidden');
        sfx.beep(i === 3);
        if (i === 3) {
          state = 'playing';
          spawnPiece();
          updateBgmTempo();
          bgm?.start();
          sendBoardSnapshot(true);
          lastTime = performance.now();
          const hideId = setTimeout(() => {
            countdownTextEl.classList.add('hidden');
          }, 550);
          countdownTimers.push(hideId);
        }
      }, i * 850);
      countdownTimers.push(id);
    });
  }

  function togglePause() {
    if (mode === 'vs') {
      if (state === 'playing' || state === 'countdown') {
        if (confirm('通信対戦を終了してソロモードに戻りますか？')) {
          leaveVsMode();
        }
      } else {
        leaveVsMode();
      }
      return;
    }

    if (state === 'playing') {
      state = 'paused';
      bgm?.stop();
      showOverlay('PAUSED', 'タップしてゲームを再開', false, 'paused');
    } else if (state === 'paused') {
      state = 'playing';
      hideOverlay();
      bgm?.start();
      lastTime = performance.now();
    }
  }

  function triggerGameOver() {
    state = 'gameover';
    bgm?.stop();
    sfx.gameOver();
    vibrate([40, 40, 80]);
    updateHUD();

    if (mode === 'vs') {
      oppWins++;
      updateOppRecord();
      mp.send({ type: 'ko' });
      showVsResult(false);
    } else {
      finalRow1Label.textContent = 'SCORE';
      finalRow2Label.textContent = 'BEST';
      finalScoreEl.textContent = score.toLocaleString();
      finalBestEl.textContent = bestScore.toLocaleString();
      showOverlay('GAME OVER', 'もう一度チャレンジしよう！', true, 'gameover');
    }
  }

  function showVsResult(didWin) {
    localRematch = false;
    remoteRematch = false;
    btnRematch.textContent = 'もう一戦（リマッチ）';
    btnRematch.disabled = false;

    finalRow1Label.textContent = '対戦成績';
    finalRow2Label.textContent = 'SCORE';
    finalScoreEl.textContent = `${myWins} 勝 - ${oppWins} 敗`;
    finalBestEl.textContent = score.toLocaleString();

    showOverlay(
      didWin ? 'YOU WIN!' : 'YOU LOSE',
      didWin ? '見事勝利！もう一戦しますか？' : '惜しい！リベンジしよう！',
      true,
      'vs-result'
    );
  }

  function showOverlay(title, subtitle, showScores, kind) {
    overlayTitle.textContent = title;
    overlaySubtitle.textContent = subtitle;
    overlayScoreBox.classList.toggle('hidden', !showScores);

    // Reset all action buttons
    btnStart.classList.add('hidden');
    btnVsOpen.classList.add('hidden');
    btnRematch.classList.add('hidden');
    btnRestart.classList.add('hidden');
    btnLeaveVs.classList.add('hidden');

    if (kind === 'idle') {
      btnStart.textContent = 'SOLO START';
      btnStart.classList.remove('hidden');
      btnVsOpen.classList.remove('hidden');
    } else if (kind === 'paused') {
      btnStart.textContent = 'RESUME';
      btnStart.classList.remove('hidden');
      btnRestart.classList.remove('hidden');
    } else if (kind === 'gameover') {
      btnStart.textContent = 'PLAY AGAIN';
      btnStart.classList.remove('hidden');
      btnVsOpen.classList.remove('hidden');
    } else if (kind === 'vs-result') {
      btnRematch.classList.remove('hidden');
      btnLeaveVs.classList.remove('hidden');
    } else if (kind === 'vs-disconnected') {
      btnLeaveVs.classList.remove('hidden');
    } else if (kind === 'wait') {
      btnLeaveVs.classList.remove('hidden');
    }

    overlay.classList.remove('hidden');
  }

  function hideOverlay() {
    overlay.classList.add('hidden');
  }

  // --- VS Lobby Modal ---
  function setVsStatus(msg, isError) {
    vsStatusEl.textContent = msg || '';
    vsStatusEl.classList.toggle('error', Boolean(isError));
  }

  function showVsMenuView() {
    vsViewMenu.classList.remove('hidden');
    vsViewWait.classList.add('hidden');
  }

  function openVsModal() {
    if (mode === 'vs' && mp.connected) {
      if (confirm('現在の対戦を終了してロビーを開きますか？')) {
        leaveVsMode();
      } else {
        return;
      }
    }
    if (state === 'playing') togglePause();
    showVsMenuView();
    setVsStatus('', false);
    vsModal.classList.remove('hidden');
  }

  function closeVsModal() {
    vsModal.classList.add('hidden');
  }

  // --- Responsive Canvas Sizing ---
  function resizeBoard() {
    const rect = boardWrapper.getBoundingClientRect();
    const meterReserve = mode === 'vs' ? 12 : 0;
    const maxW = Math.floor(rect.width - meterReserve);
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

    setupMiniCanvas(holdCanvas, holdCtx, 72, 72);
    setupMiniCanvas(nextCanvas, nextCtx, 72, 196);
    setupMiniCanvas(oppCanvas, oppCtx, 60, 120);
    drawSideCanvases();
    drawOpponentBoard();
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

    roundRect(context, bx, by, bs, bs, radius);
    context.fillStyle = color;
    context.fill();

    const grad = context.createLinearGradient(bx, by, bx, by + bs);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
    grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.08)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0.32)');
    roundRect(context, bx, by, bs, bs, radius);
    context.fillStyle = grad;
    context.fill();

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
    holdCtx.clearRect(0, 0, 72, 72);
    if (holdType) {
      drawMiniPiece(holdCtx, holdType, 36, 36, 14);
    }

    nextCtx.clearRect(0, 0, 72, 196);
    const previewCount = Math.min(3, queue.length);
    for (let i = 0; i < previewCount; i++) {
      drawMiniPiece(nextCtx, queue[i], 36, 34 + i * 62, 13.5);
    }
  }

  function drawOpponentBoard() {
    oppCtx.clearRect(0, 0, 60, 120);
    const cell = 6;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = oppGridStr[r * COLS + c];
        if (!ch || ch === '.') continue;
        oppCtx.fillStyle = COLORS[ch] || '#94a3b8';
        oppCtx.fillRect(c * cell + 0.5, r * cell + 0.5, cell - 1, cell - 1);
      }
    }
  }

  function renderBoard() {
    const w = COLS * cellSize;
    const h = ROWS * cellSize;
    ctx.clearRect(0, 0, w, h);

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

        sendBoardSnapshot(false);
      }
    }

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

  // --- Touch & Pointer Controls ---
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

    if (totalDy > 65 && totalDy > Math.abs(totalDx) * 1.6 && elapsed < 240) {
      hardDrop();
      return;
    }

    if (!gestureMoved && Math.hypot(totalDx, totalDy) < 14 && elapsed < 260) {
      rotate(1);
    }
  });

  boardCanvas.addEventListener('pointercancel', () => {
    activePointerId = null;
  });

  // --- Keyboard Controls ---
  window.addEventListener('keydown', (e) => {
    if (!vsModal.classList.contains('hidden')) return;

    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
      if (state === 'playing' || state === 'paused') togglePause();
      return;
    }
    if (state !== 'playing') {
      if ((e.key === 'Enter' || e.key === ' ') && mode === 'solo') {
        e.preventDefault();
        if (state === 'paused') togglePause();
        else startSoloGame();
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
      startSoloGame();
    }
  });

  btnRestart.addEventListener('click', () => {
    startSoloGame();
  });

  btnPause.addEventListener('click', () => {
    if (mode === 'vs' || state === 'playing' || state === 'paused') {
      togglePause();
    }
  });

  btnBgm.addEventListener('click', () => {
    bgmEnabled = !bgmEnabled;
    btnBgm.style.opacity = bgmEnabled ? '1' : '0.45';
    bgm?.setEnabled(bgmEnabled);
    if (bgmEnabled && state === 'playing') {
      ensureAudio(true);
      bgm?.start();
    }
  });

  btnSound.addEventListener('click', () => {
    soundEnabled = !soundEnabled;
    btnSound.textContent = soundEnabled ? '🔊' : '🔇';
    if (soundEnabled) ensureAudio();
  });

  btnVsOpen.addEventListener('click', openVsModal);
  btnVsTop.addEventListener('click', openVsModal);

  btnVsClose.addEventListener('click', () => {
    if (!mp.connected) mp.disconnect(true);
    closeVsModal();
  });

  btnCreateRoom.addEventListener('click', () => {
    ensureAudio();
    mp.createRoom();
  });

  btnJoinRoom.addEventListener('click', () => {
    ensureAudio();
    mp.joinRoom(inputRoomCode.value);
  });

  inputRoomCode.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      ensureAudio();
      mp.joinRoom(inputRoomCode.value);
    }
  });

  btnCancelRoom.addEventListener('click', () => {
    mp.disconnect(true);
    showVsMenuView();
    setVsStatus('', false);
  });

  btnCopyLink.addEventListener('click', async () => {
    if (!currentInviteUrl) return;
    try {
      await navigator.clipboard.writeText(currentInviteUrl);
      setVsStatus('招待URLをコピーしました！', false);
    } catch (_) {
      setVsStatus('URLコピーに失敗しました。コードを手動で伝えてください。', true);
    }
  });

  btnShareLink.addEventListener('click', async () => {
    if (!navigator.share || !currentInviteUrl) return;
    try {
      await navigator.share({
        title: 'NEON TETRIS 通信対戦',
        text: `NEON TETRISで対戦しよう！ルームコード: ${mp.roomCode}`,
        url: currentInviteUrl,
      });
    } catch (_) {}
  });

  btnRematch.addEventListener('click', () => {
    if (localRematch) return;
    localRematch = true;
    btnRematch.textContent = '相手の準備待ち...';
    btnRematch.disabled = true;
    mp.send({ type: 'rematch' });
    if (remoteRematch && mp.isHost) {
      mp.send({ type: 'start' });
      startVsCountdown();
    }
  });

  btnLeaveVs.addEventListener('click', leaveVsMode);

  // Only auto-pause in Solo mode
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && mode === 'solo' && state === 'playing') {
      togglePause();
    }
  });

  window.addEventListener('resize', resizeBoard);

  // --- Init ---
  board = createEmptyBoard();
  updateHUD();
  resizeBoard();
  requestAnimationFrame(loop);

  // Auto-join if opened via ?room=XXXX invite URL
  const initialRoom = new URLSearchParams(window.location.search).get('room');
  if (initialRoom) {
    inputRoomCode.value = initialRoom.toUpperCase();
    openVsModal();
    setTimeout(() => mp.joinRoom(initialRoom), 350);
  }

  // --- PWA Service Worker Registration ---
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    });
  }
})();
