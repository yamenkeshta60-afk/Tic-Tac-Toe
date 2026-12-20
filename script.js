'use strict';

const cells = [...document.querySelectorAll('.cell')];
const statusText = document.getElementById('gameStatus');
const turnIndicator = document.getElementById('turnIndicator');
const modeSelect = document.getElementById('gameMode');
const difficultySelect = document.getElementById('difficulty');
const themeSelect = document.getElementById('themeSelect');
const soundToggle = document.getElementById('soundToggle');
const soundIcon = document.getElementById('soundIcon');
const soundLabel = document.getElementById('soundLabel');
const xScoreCard = document.getElementById('xScoreCard');
const oScoreCard = document.getElementById('oScoreCard');

const winningCombos = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6]
];

const validThemes = [
  'midnight', 'ocean', 'royal',
  'sunset', 'emerald', 'ice'
];

const STORAGE_KEYS = {
  theme: 'gridplay-theme',
  scores: 'gridplay-scores',
  sound: 'gridplay-sound'
};

let board = Array(9).fill('');
let currentPlayer = 'X';
let gameOver = false;

let soundEnabled = localStorage.getItem(STORAGE_KEYS.sound) !== 'off';
let scores = loadScores();
let audioContext = null;
let computerTimer = null;

function loadScores() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.scores));

    if (
      saved &&
      Number.isFinite(saved.X) &&
      Number.isFinite(saved.O) &&
      Number.isFinite(saved.draws)
    ) {
      return {
        X: Math.max(0, saved.X),
        O: Math.max(0, saved.O),
        draws: Math.max(0, saved.draws)
      };
    }
  } catch (_) {}

  return { X: 0, O: 0, draws: 0 };
}

function saveScores() {
  try {
    localStorage.setItem(
      STORAGE_KEYS.scores,
      JSON.stringify(scores)
    );
  } catch (_) {}
}

function applyTheme(theme, save = true) {
  const selected = validThemes.includes(theme)
    ? theme
    : 'midnight';

  document.body.dataset.theme = selected;
  themeSelect.value = selected;

  const themeColors = {
    midnight: '#101321',
    ocean: '#071923',
    royal: '#171026',
    sunset: '#21131a',
    emerald: '#0d1c19',
    ice: '#101b2a'
  };

  document.querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', themeColors[selected]);

  if (save) {
    try {
      localStorage.setItem(STORAGE_KEYS.theme, selected);
    } catch (_) {}
  }
}

function updateSoundButton() {
  soundIcon.textContent = soundEnabled ? '♪' : '♫̸';
  soundLabel.textContent = soundEnabled ? 'Sound on' : 'Sound off';

  soundToggle.setAttribute(
    'aria-label',
    soundEnabled ? 'Mute sound' : 'Enable sound'
  );

  soundToggle.setAttribute(
    'aria-pressed',
    String(!soundEnabled)
  );
}

function playTone(frequency, duration = 0.11, type = 'sine') {
  if (!soundEnabled) return;

  try {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) return;

    audioContext ||= new AudioContextClass();

    if (audioContext.state === 'suspended') {
      audioContext.resume().catch(() => {});
    }

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const now = audioContext.currentTime;

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.11, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      now + duration
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start(now);
    oscillator.stop(now + duration);

  } catch (_) {
    // Audio is optional.
  }
}

function updateScoreboard() {
  document.getElementById('xScore').textContent = scores.X;
  document.getElementById('oScore').textContent = scores.O;
  document.getElementById('drawScore').textContent = scores.draws;
}

function setStatus(message, player = currentPlayer) {
  statusText.textContent = message;
  turnIndicator.textContent = player;

  turnIndicator.classList.toggle(
    'o-turn',
    player === 'O'
  );

  xScoreCard.classList.toggle(
    'active-score',
    !gameOver && player === 'X'
  );

  oScoreCard.classList.toggle(
    'active-score',
    !gameOver && player === 'O'
  );
}

function getWinner(state = board) {
  for (const combo of winningCombos) {
    const [a, b, c] = combo;

    if (
      state[a] &&
      state[a] === state[b] &&
      state[a] === state[c]
    ) {
      return {
        player: state[a],
        combo
      };
    }
  }

  return null;
}

function finishGame(result) {
  gameOver = true;

  cells.forEach(cell => {
    cell.disabled = true;
  });

  if (result) {
    result.combo.forEach(index => {
      cells[index].classList.add('winner');
    });

    scores[result.player]++;
    saveScores();
    updateScoreboard();

    const winnerName = result.player === 'X'
      ? (modeSelect.value === 'cpu' ? 'You' : 'Player 1')
      : (modeSelect.value === 'cpu' ? 'Computer' : 'Player 2');

    setStatus(`${winnerName} wins! Great game!`, result.player);

    playTone(660, 0.17, 'triangle');

    window.setTimeout(() => {
      playTone(880, 0.22, 'triangle');
    }, 130);

    return;
  }

  scores.draws++;
  saveScores();
  updateScoreboard();

  setStatus("It's a draw! Well played.");
  playTone(300, 0.2, 'triangle');
}

function placeMark(index, player) {
  board[index] = player;

  cells[index].textContent = player;

  cells[index].classList.add(
    player.toLowerCase()
  );

  cells[index].setAttribute(
    'aria-label',
    `${player} in square ${index + 1}`
  );

  cells[index].disabled = true;

  playTone(player === 'X' ? 520 : 390);
}

function makeMove(index) {
  if (!Number.isInteger(index) || index < 0 || index >= 9) return;
  if (gameOver || board[index]) return;

  if (
    modeSelect.value === 'cpu' &&
    currentPlayer === 'O'
  ) return;

  placeMark(index, currentPlayer);

  const result = getWinner();

  if (result) {
    return finishGame(result);
  }

  if (board.every(Boolean)) {
    return finishGame(null);
  }

  currentPlayer = currentPlayer === 'X' ? 'O' : 'X';

  if (
    modeSelect.value === 'cpu' &&
    currentPlayer === 'O'
  ) {
    cells.forEach(cell => {
      cell.disabled = true;
    });

    setStatus('Computer is thinking…', 'O');

    computerTimer = window.setTimeout(
      computerMove,
      420
    );

    return;
  }

  cells.forEach((cell, cellIndex) => {
    cell.disabled = Boolean(board[cellIndex]);
  });

  setStatus(
    modeSelect.value === 'cpu'
      ? 'Your turn — make a move!'
      : `${currentPlayer}'s turn — make a move!`,
    currentPlayer
  );
}

function computerMove() {
  computerTimer = null;

  if (
    gameOver ||
    modeSelect.value !== 'cpu' ||
    currentPlayer !== 'O'
  ) return;

  const move = findBestMove();

  if (move < 0) return;

  placeMark(move, 'O');

  const result = getWinner();

  if (result) {
    return finishGame(result);
  }

  if (board.every(Boolean)) {
    return finishGame(null);
  }

  currentPlayer = 'X';

  cells.forEach((cell, index) => {
    cell.disabled = Boolean(board[index]);
  });

  setStatus('Your turn — make a move!', 'X');
}

function availableMoves() {
  return board
    .map((value, index) => value ? -1 : index)
    .filter(index => index !== -1);
}

function findTacticalMove(player) {
  for (const index of availableMoves()) {
    board[index] = player;

    const wins = Boolean(getWinner());

    board[index] = '';

    if (wins) return index;
  }

  return -1;
}

function findBestMove() {
  const moves = availableMoves();

  if (!moves.length) return -1;

  if (difficultySelect.value === 'easy') {
    return moves[
      Math.floor(Math.random() * moves.length)
    ];
  }

  const winNow = findTacticalMove('O');

  if (winNow !== -1) return winNow;

  const blockNow = findTacticalMove('X');

  if (blockNow !== -1) return blockNow;

  if (
    difficultySelect.value === 'medium' &&
    Math.random() < 0.45
  ) {
    return getBestMinimaxMove(moves);
  }

  if (difficultySelect.value === 'medium') {
    return moves[
      Math.floor(Math.random() * moves.length)
    ];
  }

  return getBestMinimaxMove(moves);
}

function getBestMinimaxMove(moves) {
  let bestScore = -Infinity;
  let bestMoves = [];

  for (const index of moves) {
    board[index] = 'O';

    const score = minimax(board, 0, false);

    board[index] = '';

    if (score > bestScore) {
      bestScore = score;
      bestMoves = [index];
    } else if (score === bestScore) {
      bestMoves.push(index);
    }
  }

  return bestMoves[
    Math.floor(Math.random() * bestMoves.length)
  ] ?? -1;
}

function minimax(state, depth, maximizing) {
  const winner = getWinner(state);

  if (winner?.player === 'O') return 10 - depth;
  if (winner?.player === 'X') return depth - 10;
  if (state.every(Boolean)) return 0;

  let bestScore = maximizing
    ? -Infinity
    : Infinity;

  for (let index = 0; index < state.length; index++) {
    if (state[index]) continue;

    state[index] = maximizing ? 'O' : 'X';

    const score = minimax(
      state,
      depth + 1,
      !maximizing
    );

    state[index] = '';

    bestScore = maximizing
      ? Math.max(score, bestScore)
      : Math.min(score, bestScore);
  }

  return bestScore;
}

function newGame() {
  if (computerTimer !== null) {
    window.clearTimeout(computerTimer);
    computerTimer = null;
  }

  board = Array(9).fill('');
  currentPlayer = 'X';
  gameOver = false;

  cells.forEach((cell, index) => {
    cell.textContent = '';
    cell.disabled = false;

    cell.classList.remove(
      'x',
      'o',
      'winner'
    );

    cell.setAttribute(
      'aria-label',
      `Empty square ${index + 1}`
    );
  });

  setStatus(
    modeSelect.value === 'cpu'
      ? 'Your turn — make a move!'
      : "X's turn — make a move!",
    'X'
  );
}

// Cell events
cells.forEach((cell, index) => {
  cell.addEventListener('click', () => {
    makeMove(index);
  });
});

// New game
document.getElementById('newGame')
  .addEventListener('click', newGame);

// Change game mode
modeSelect.addEventListener('change', () => {
  document.getElementById('xName').textContent =
    modeSelect.value === 'cpu' ? 'YOU' : 'PLAYER 1';

  document.getElementById('oName').textContent =
    modeSelect.value === 'cpu' ? 'CPU' : 'PLAYER 2';

  difficultySelect.disabled =
    modeSelect.value === 'friend';

  newGame();
});

// Change difficulty
difficultySelect.addEventListener('change', newGame);

// Change theme
themeSelect.addEventListener('change', () => {
  applyTheme(themeSelect.value);
});

// Reset scores
document.getElementById('resetScores')
  .addEventListener('click', () => {
    scores = {
      X: 0,
      O: 0,
      draws: 0
    };

    saveScores();
    updateScoreboard();
    newGame();
  });

// Sound toggle
soundToggle.addEventListener('click', () => {
  soundEnabled = !soundEnabled;

  try {
    localStorage.setItem(
      STORAGE_KEYS.sound,
      soundEnabled ? 'on' : 'off'
    );
  } catch (_) {}

  updateSoundButton();

  if (soundEnabled) {
    playTone(520, 0.09);
  }
});

// Keyboard controls
document.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;

  const tag = event.target?.tagName;

  if (
    tag === 'INPUT' ||
    tag === 'SELECT' ||
    tag === 'TEXTAREA'
  ) return;

  if (/^[1-9]$/.test(event.key)) {
    const index = Number(event.key) - 1;

    if (!cells[index].disabled) {
      makeMove(index);
    }

  } else if (event.key.toLowerCase() === 'n') {
    newGame();

  } else if (event.key.toLowerCase() === 'm') {
    soundToggle.click();
  }
});

// Load saved settings
const savedTheme = (() => {
  try {
    return localStorage.getItem(STORAGE_KEYS.theme) || 'midnight';
  } catch (_) {
    return 'midnight';
  }
})();

applyTheme(savedTheme, false);

difficultySelect.disabled =
  modeSelect.value === 'friend';

updateSoundButton();
updateScoreboard();
newGame();