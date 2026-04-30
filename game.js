const STARTING_POINTS = 2000000;
const WIN_GOAL_POINTS = 100000000;
const ROLL_INTERVAL = 10000;
const BET_AMOUNTS = [10000, 50000, 100000, 500000];
const JACKPOT_CHANCE = 0.003;
const JACKPOT_AMOUNT = 1000000;

let gameState = {
  points: STARTING_POINTS,
  bestScore: parseInt(localStorage.getItem('diceFortuneBest')) || 0,
  activeBets: [],
  history: [],
  soundEnabled: true,
  gameRunning: false,
  rollTimer: null,
  timerStart: 0,
  streak: 0,
  multiplier: 1
};

let audioCtx = null;
let bgMusicInterval = null;
let bgMusicPlaying = false;

const melody = [
  { note: 261.63, duration: 0.5 },
  { note: 329.63, duration: 0.5 },
  { note: 392.00, duration: 0.5 },
  { note: 349.23, duration: 0.5 },
  { note: 293.66, duration: 0.5 },
  { note: 349.23, duration: 0.5 },
  { note: 392.00, duration: 0.5 },
  { note: 329.63, duration: 0.5 }
];

let melodyIndex = 0;

function playBgNote() {
  if (!bgMusicPlaying || !gameState.soundEnabled || !audioCtx) return;
  
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  
  osc.type = 'sine';
  osc.frequency.setValueAtTime(melody[melodyIndex].note, audioCtx.currentTime);
  
  gain.gain.setValueAtTime(0, audioCtx.currentTime);
  gain.gain.linearRampToValueAtTime(0.05, audioCtx.currentTime + 0.05);
  gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + melody[melodyIndex].duration * 0.9);
  
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  
  osc.start(audioCtx.currentTime);
  osc.stop(audioCtx.currentTime + melody[melodyIndex].duration);
  
  melodyIndex = (melodyIndex + 1) % melody.length;
}

function startBgMusic() {
  if (bgMusicPlaying) return;
  bgMusicPlaying = true;
  melodyIndex = 0;
  const intervalMs = 600;
  bgMusicInterval = setInterval(playBgNote, intervalMs);
  playBgNote();
}

function stopBgMusic() {
  bgMusicPlaying = false;
  if (bgMusicInterval) {
    clearInterval(bgMusicInterval);
    bgMusicInterval = null;
  }
}

function toggleBgMusic() {
  if (bgMusicPlaying) {
    stopBgMusic();
  } else {
    startBgMusic();
  }
  return bgMusicPlaying;
}

function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
}

function playSound(type) {
  if (!gameState.soundEnabled || !audioCtx) return;
  
  const oscillator = audioCtx.createOscillator();
  const gainNode = audioCtx.createGain();
  
  oscillator.connect(gainNode);
  gainNode.connect(audioCtx.destination);
  
  if (type === 'win') {
    oscillator.frequency.setValueAtTime(523.25, audioCtx.currentTime);
    oscillator.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.1);
    oscillator.frequency.setValueAtTime(783.99, audioCtx.currentTime + 0.2);
    gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
    oscillator.start(audioCtx.currentTime);
    oscillator.stop(audioCtx.currentTime + 0.4);
  } else if (type === 'lose') {
    oscillator.frequency.setValueAtTime(200, audioCtx.currentTime);
    oscillator.frequency.setValueAtTime(150, audioCtx.currentTime + 0.15);
    gainNode.gain.setValueAtTime(0.3, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
    oscillator.start(audioCtx.currentTime);
    oscillator.stop(audioCtx.currentTime + 0.3);
  } else if (type === 'bet') {
    oscillator.frequency.setValueAtTime(800, audioCtx.currentTime);
    gainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
    oscillator.start(audioCtx.currentTime);
    oscillator.stop(audioCtx.currentTime + 0.1);
  } else if (type === 'jackpot') {
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, audioCtx.currentTime);
    oscillator.frequency.setValueAtTime(1108, audioCtx.currentTime + 0.1);
    oscillator.frequency.setValueAtTime(1318, audioCtx.currentTime + 0.2);
    oscillator.frequency.setValueAtTime(1760, audioCtx.currentTime + 0.3);
    gainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
    oscillator.start(audioCtx.currentTime);
    oscillator.stop(audioCtx.currentTime + 0.5);
  }
}

function formatNumber(num) {
  return num.toLocaleString('es-ES');
}

function updateDisplay() {
  document.getElementById('points').textContent = formatNumber(gameState.points);
  document.getElementById('best-score').textContent = formatNumber(gameState.bestScore);
  
  document.querySelectorAll('.bet-btn').forEach(btn => {
    const amount = parseInt(btn.dataset.amount);
    btn.disabled = amount > gameState.points;
  });
}

function updateBetsList() {
  const betsList = document.getElementById('bets-list');
  betsList.innerHTML = '';
  
  gameState.activeBets.forEach((bet, index) => {
    const chip = document.createElement('div');
    chip.className = 'bet-chip';
    chip.innerHTML = `
      <span>${bet.type} (${formatNumber(bet.amount)})</span>
      <span class="remove" data-index="${index}">×</span>
    `;
    betsList.appendChild(chip);
  });
  
  document.querySelectorAll('.bet-chip .remove').forEach(btn => {
    btn.addEventListener('click', () => {
      const index = parseInt(btn.dataset.index);
      const bet = gameState.activeBets[index];
      gameState.points += bet.amount;
      gameState.activeBets.splice(index, 1);
      updateDisplay();
      updateBetsList();
    });
  });
  
  const totalBet = gameState.activeBets.reduce((sum, bet) => sum + bet.amount, 0);
  document.getElementById('total-bet').textContent = `Total: ${formatNumber(totalBet)}`;
}

function addBet(type, amount) {
  if (amount > gameState.points) return;
  
  gameState.points -= amount;
  gameState.activeBets.push({ type, amount });
  
  playSound('bet');
  updateDisplay();
  updateBetsList();
}

function getDicePattern(value) {
  const patterns = {
    1: ['center'],
    2: ['top-left', 'bottom-right'],
    3: ['top-left', 'center', 'bottom-right'],
    4: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
    5: ['top-left', 'top-right', 'center', 'bottom-left', 'bottom-right'],
    6: ['top-left', 'top-right', 'bottom-left', 'bottom-right']
  };
  return patterns[value] || [];
}

function setDiceValue(diceEl, value) {
  const dots = diceEl.querySelectorAll('.dot');
  dots.forEach(dot => dot.classList.remove('visible'));
  
  const pattern = getDicePattern(value);
  pattern.forEach(pos => {
    const dot = diceEl.querySelector(`.dot.${pos}`);
    if (dot) dot.classList.add('visible');
  });
}

function rollDice() {
  const dice1 = document.getElementById('dice1');
  const dice2 = document.getElementById('dice2');
  
  dice1.classList.add('rolling');
  dice2.classList.add('rolling');
  
  let rollCount = 0;
  const rollInterval = setInterval(() => {
    setDiceValue(dice1, Math.floor(Math.random() * 6) + 1);
    setDiceValue(dice2, Math.floor(Math.random() * 6) + 1);
    rollCount++;
    
    if (rollCount >= 10) {
      clearInterval(rollInterval);
      finishRoll();
    }
  }, 100);
}

function finishRoll() {
  const dice1 = document.getElementById('dice1');
  const dice2 = document.getElementById('dice2');
  
  const die1Value = Math.floor(Math.random() * 6) + 1;
  const die2Value = Math.floor(Math.random() * 6) + 1;
  const sum = die1Value + die2Value;
  
  dice1.classList.remove('rolling');
  dice2.classList.remove('rolling');
  
  setDiceValue(dice1, die1Value);
  setDiceValue(dice2, die2Value);
  
  const isPar = sum % 2 === 0;
  const isPequeno = sum >= 1 && sum <= 6;
  
  const actualType = isPar ? 'par' : 'impar';
  const rangeType = isPequeno ? 'pequeno' : 'grande';
  
  processResult(actualType, rangeType, sum);
}

function showResultPopup(won, amount) {
  const popup = document.getElementById('result-popup');
  
  popup.classList.remove('win', 'lose', 'neutral');
  
  if (gameState.activeBets.length === 0) {
    popup.textContent = 'SIN APUESTAS';
    popup.classList.add('neutral');
  } else if (won) {
    popup.textContent = `GANASTE +${formatNumber(amount)}`;
    popup.classList.add('win');
  } else {
    popup.textContent = `PERDISTE -${formatNumber(amount)}`;
    popup.classList.add('lose');
  }
  
  popup.classList.add('show');
  
  setTimeout(() => {
    popup.classList.remove('show');
  }, 2000);
}

function showJackpot() {
  const display = document.getElementById('jackpot-display');
  display.textContent = `🎉 JACKPOT! +${formatNumber(JACKPOT_AMOUNT)}`;
  display.style.animation = 'none';
  setTimeout(() => display.style.animation = 'jackpotFlash 0.5s ease-out', 10);
  setTimeout(() => display.textContent = '', 3000);
  playSound('jackpot');
}

function createConfetti() {
  const colors = ['#00ff00', '#00cc00', '#88ff00', '#ffff00', '#ffd700'];
  for (let i = 0; i < 20; i++) {
    const confetti = document.createElement('div');
    confetti.className = 'confetti';
    confetti.style.left = Math.random() * 100 + 'vw';
    confetti.style.background = colors[Math.floor(Math.random() * colors.length)];
    confetti.style.animationDuration = (Math.random() * 1 + 1) + 's';
    confetti.style.transform = `rotate(${Math.random() * 360}deg)`;
    document.body.appendChild(confetti);
    setTimeout(() => confetti.remove(), 2000);
  }
}

function updateStreakDisplay() {
  const streakEl = document.getElementById('streak-display');
  const multEl = document.getElementById('multiplier-display');
  
  const streakText = gameState.streak >= 4 ? `⭐ Racha: ${gameState.streak}` : `🔥 Racha: ${gameState.streak}`;
  streakEl.textContent = streakText;
  streakEl.classList.toggle('active', gameState.streak >= 2);
  streakEl.classList.toggle('special', gameState.streak >= 4);
  
  multEl.textContent = `x${gameState.multiplier}`;
  multEl.className = '';
  if (gameState.multiplier === 1.5) multEl.classList.add('x15');
  else if (gameState.multiplier === 2) multEl.classList.add('x2');
  else if (gameState.multiplier >= 3) multEl.classList.add('x3');
}

function processResult(actualPar, actualRange, sum) {
  const betOptions = document.querySelectorAll('.bet-option');
  
  let totalWon = 0;
  let totalLost = 0;
  let hasWins = false;
  
  gameState.activeBets.forEach((bet) => {
    const won = (bet.type === actualPar) || (bet.type === actualRange);
    
    if (won) {
      const winAmount = bet.amount * 2 * gameState.multiplier;
      gameState.points += winAmount;
      totalWon += winAmount;
      hasWins = true;
    } else {
      totalLost += bet.amount;
    }
  });
  
  if (hasWins) {
    gameState.streak++;
    if (gameState.streak >= 6) {
      gameState.multiplier = 3;
    } else if (gameState.streak >= 4) {
      gameState.multiplier = 2;
    } else if (gameState.streak >= 2) {
      gameState.multiplier = 1.5;
    }
    playSound('win');
  } else {
    gameState.streak = 0;
    gameState.multiplier = 1;
    if (gameState.activeBets.length > 0) {
      playSound('lose');
    }
  }
  
  const netChange = totalWon - totalLost;
  
  if (gameState.activeBets.length > 0) {
    showResultPopup(hasWins, Math.abs(netChange));
  }
  
  if (Math.random() < JACKPOT_CHANCE) {
    gameState.points += JACKPOT_AMOUNT;
    showJackpot();
  }
  
  if (hasWins) {
    createConfetti();
  } else if (gameState.activeBets.length > 0) {
    document.body.classList.add('shake');
    setTimeout(() => document.body.classList.remove('shake'), 300);
  }
  
  updateStreakDisplay();
  
  gameState.activeBets = [];
  
  betOptions.forEach(opt => {
    const type = opt.dataset.type;
    if (type === actualPar || type === actualRange) {
      opt.classList.add('winner');
      setTimeout(() => opt.classList.remove('winner'), 1000);
    } else {
      opt.classList.add('loser');
      setTimeout(() => opt.classList.remove('loser'), 1000);
    }
  });
  
  gameState.history.unshift({ sum, won: hasWins });
  if (gameState.history.length > 3) {
    gameState.history.pop();
  }
  
  updateHistoryDisplay();
  updateDisplay();
  updateBetsList();
  
  if (gameState.points >= WIN_GOAL_POINTS) {
    endGame(true);
  } else if (gameState.points <= 0) {
    endGame(false);
  }
}

function updateHistoryDisplay() {
  for (let i = 0; i < 3; i++) {
    const el = document.getElementById(`hist-${i + 1}`);
    if (gameState.history[i]) {
      el.textContent = gameState.history[i].sum;
      el.className = 'history-item ' + (gameState.history[i].won ? 'win' : 'lose');
    } else {
      el.textContent = '-';
      el.className = 'history-item';
    }
  }
}

function startGame() {
  gameState.gameRunning = true;
  document.getElementById('instructions-modal').classList.add('hidden');
  
  gameState.timerStart = Date.now();
  gameState.rollTimer = setInterval(() => {
    rollDice();
    gameState.timerStart = Date.now();
  }, ROLL_INTERVAL);
  
  setTimeout(rollDice, 1000);
  updateTimerBar();
}

function updateTimerBar() {
  if (!gameState.gameRunning) return;
  
  const elapsed = Date.now() - gameState.timerStart;
  const progress = 1 - (elapsed / ROLL_INTERVAL);
  
  document.getElementById('timer-fill').style.transform = `scaleX(${Math.max(0, progress)})`;
  
  if (progress <= 0) {
    gameState.timerStart = Date.now();
  }
  
  requestAnimationFrame(updateTimerBar);
}

function endGame(won) {
  gameState.gameRunning = false;
  
  if (gameState.rollTimer) {
    clearInterval(gameState.rollTimer);
  }
  
  if (won) {
    document.getElementById('gameover-title').textContent = '¡Ganaste!';
    document.getElementById('gameover-title').classList.add('win');
    document.getElementById('gameover-message').textContent = '¡Alcanzaste 100,000,000 puntos!';
    playSound('win');
  } else {
    document.getElementById('gameover-title').textContent = 'Perdiste la casa';
    document.getElementById('gameover-title').classList.remove('win');
    document.getElementById('gameover-message').textContent = 'Te quedaste sin puntos.';
    playSound('lose');
  }
  
  if (gameState.points > gameState.bestScore) {
    gameState.bestScore = gameState.points;
    localStorage.setItem('diceFortuneBest', gameState.bestScore);
  }
  
  document.getElementById('final-score').textContent = formatNumber(gameState.points);
  document.getElementById('gameover-modal').classList.remove('hidden');
}

function restartGame() {
  gameState.points = STARTING_POINTS;
  gameState.activeBets = [];
  gameState.history = [];
  gameState.streak = 0;
  gameState.multiplier = 1;
  
  document.getElementById('gameover-modal').classList.add('hidden');
  
  const dice1 = document.getElementById('dice1');
  const dice2 = document.getElementById('dice2');
  setDiceValue(dice1, 1);
  setDiceValue(dice2, 1);
  
  updateDisplay();
  updateBetsList();
  updateHistoryDisplay();
  updateStreakDisplay();
  
  startGame();
}

document.getElementById('start-btn').addEventListener('click', () => {
  initAudio();
  startGame();
  if (gameState.soundEnabled) startBgMusic();
});

document.getElementById('restart-btn').addEventListener('click', () => {
  if (gameState.soundEnabled) startBgMusic();
  restartGame();
});

document.getElementById('sound-toggle').addEventListener('click', () => {
  gameState.soundEnabled = !gameState.soundEnabled;
  const btn = document.getElementById('sound-toggle');
  if (gameState.soundEnabled) {
    btn.textContent = '🎵';
    btn.classList.remove('sound-off');
    startBgMusic();
  } else {
    btn.textContent = '🔇';
    btn.classList.add('sound-off');
    stopBgMusic();
  }
});

document.getElementById('best-score-btn').addEventListener('click', () => {
  document.getElementById('bestscore-value').textContent = formatNumber(gameState.bestScore);
  document.getElementById('bestscore-modal').classList.remove('hidden');
});

document.getElementById('close-bestscore').addEventListener('click', () => {
  document.getElementById('bestscore-modal').classList.add('hidden');
});

document.querySelectorAll('.bet-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const amount = parseInt(btn.dataset.amount);
    const parent = btn.closest('.bet-option');
    const type = parent.dataset.type;
    addBet(type, amount);
  });
});

document.querySelectorAll('.bet-all').forEach(btn => {
  btn.addEventListener('click', () => {
    const amount = gameState.points;
    if (amount <= 0) return;
    
    const type = btn.dataset.type;
    
    gameState.points -= amount;
    gameState.activeBets.push({ type, amount });
    
    playSound('bet');
    updateDisplay();
    updateBetsList();
  });
});

updateDisplay();
updateStreakDisplay();
document.getElementById('best-score').textContent = formatNumber(gameState.bestScore);