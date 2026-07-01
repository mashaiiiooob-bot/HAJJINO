import { getSocket } from '../services/socket.js';
import { AuthStore } from '../services/authStore.js';
import { toast } from '../components/Toast.js';
import { escapeHtml } from '../utils/format.js';
import { spawnParticles, animateCounter } from '../utils/effects.js';

export function renderGamePage(root) {
  let state = 'idle'; // idle | searching | starting | matched | finished
  let match = null; // { matchId, opponent, scores }
  let lastChoice = null;
  let roundFlash = null; // { guessedHand, hidden, correct, whoScored }
  let countdown = 3;
  let socket;

  function render() {
    root.innerHTML = `
      <div class="container page-pad">
        <div class="arena-wrap">${stateTemplate()}</div>
      </div>
    `;
    bindEvents();
    afterRenderEffects();
  }

  function afterRenderEffects() {
    root.querySelectorAll('.counter[data-target]').forEach((el) => {
      animateCounter(el, Number(el.dataset.target), { formatFn: (n) => Math.round(n).toLocaleString('fa-IR') });
    });
    if (state === 'finished' && match?.winnerId === AuthStore.user.id) {
      spawnParticles(root.querySelector('.result-burst'), 26, { className: 'celebrate-particle', burst: true });
    }
  }

  function isMyTurn() {
    return state === 'matched' && !lastChoice && !roundFlash;
  }

  function stateTemplate() {
    if (state === 'idle') {
      return `
        <div class="card arena-idle">
          <span class="empty-icon" aria-hidden="true">🤲</span>
          <h2>آماده بازی هستید؟</h2>
          <p class="hero-sub">حریف، توکن را در دست چپ یا راست پنهان می‌کند — حدس بزنید!</p>
          <button class="btn btn-primary btn-block" id="btn-find-match">یافتن حریف</button>
        </div>
      `;
    }
    if (state === 'searching') {
      return `
        <div class="card arena-idle">
          <div class="loader-ring" aria-hidden="true"></div>
          <p>در حال یافتن حریف…</p>
          <button class="btn btn-secondary" id="btn-cancel-queue">لغو</button>
        </div>
      `;
    }
    if (state === 'starting') {
      return `
        <div class="card arena-idle">
          <p class="turn-banner"><span class="pulse-dot pulse-ring"></span>حریف پیدا شد!</p>
          <span class="countdown-num" key="${countdown}">${countdown > 0 ? countdown : 'شروع!'}</span>
        </div>
      `;
    }
    if (state === 'matched') {
      const youScore = match.scores?.[AuthStore.user.id] || 0;
      const oppId = match.opponent.id;
      const oppScore = match.scores?.[oppId] || 0;
      const myTurn = isMyTurn();
      const flashingMe = roundFlash?.whoScored === 'me';
      const flashingOpp = roundFlash?.whoScored === 'opp';

      return `
        <div class="card match-card${myTurn ? ' your-turn' : ''}">
          <div class="match-players">
            <div class="match-player${myTurn ? ' active' : ''}">
              <span class="avatar">${escapeHtml(AuthStore.user.displayName[0])}</span>
              <span>${escapeHtml(AuthStore.user.displayName)}</span>
              <span class="match-score${flashingMe ? ' score-bump' : ''}">${youScore}</span>
            </div>
            <span class="match-vs">VS</span>
            <div class="match-player">
              <span class="avatar">${escapeHtml(match.opponent.displayName[0])}</span>
              <span>${escapeHtml(match.opponent.displayName)}</span>
              <span class="match-score${flashingOpp ? ' score-bump' : ''}">${oppScore}</span>
            </div>
          </div>

          ${myTurn ? `<p class="turn-banner"><span class="pulse-dot pulse-ring"></span>نوبت شماست — حدس بزنید!</p>` : ''}
          <p class="match-status" id="match-status">${roundFlash ? `توکن در دست ${roundFlash.hidden === 'left' ? 'چپ' : 'راست'} بود.` : 'دست چپ یا راست؟ توکن در یکی از دست‌هاست.'}</p>

          <div class="hand-choices">
            ${handButton('left', '✋ چپ')}
            ${handButton('right', '🤚 راست')}
          </div>
        </div>
      `;
    }
    if (state === 'finished') {
      const won = match.winnerId === AuthStore.user.id;
      return `
        <div class="card arena-idle result-burst">
          <span class="empty-icon result-icon ${won ? 'win' : ''}" aria-hidden="true">${won ? '🏆' : '😔'}</span>
          <h2>${won ? 'شما برنده شدید!' : 'باختید — دفعه بعد بهتر!'}</h2>
          ${
            won
              ? `<div class="gain-row">
                  <div class="gain-pill"><span class="gain-value gold counter" data-target="${match.coinGain || 0}">۰</span><span class="gain-label">سکه</span></div>
                  <div class="gain-pill"><span class="gain-value purple counter" data-target="${match.xpGain || 0}">۰</span><span class="gain-label">XP</span></div>
                </div>`
              : ''
          }
          <button class="btn btn-primary btn-block" id="btn-rematch">بازی دوباره</button>
        </div>
      `;
    }
    return '';
  }

  function handButton(hand, label) {
    const disabled = !!lastChoice || !!roundFlash;
    let cls = 'hand-btn';
    if (roundFlash?.guessedHand === hand) {
      cls += roundFlash.correct ? ' chosen correct' : ' chosen wrong';
    } else if (lastChoice === hand) {
      cls += ' chosen';
    }
    return `<button class="${cls}" data-hand="${hand}" ${disabled ? 'disabled' : ''}>${label}</button>`;
  }

  function bindEvents() {
    document.getElementById('btn-find-match')?.addEventListener('click', () => {
      socket = getSocket();
      attachSocketListeners();
      socket.emit('queue:join', { mode: 'classic', ranked: true });
      state = 'searching';
      render();
    });
    document.getElementById('btn-cancel-queue')?.addEventListener('click', () => {
      socket?.emit('queue:leave', { mode: 'classic', ranked: true });
      state = 'idle';
      render();
    });
    document.getElementById('btn-rematch')?.addEventListener('click', () => {
      state = 'idle';
      match = null;
      lastChoice = null;
      roundFlash = null;
      render();
    });
    root.querySelectorAll('.hand-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (lastChoice || roundFlash) return;
        lastChoice = btn.dataset.hand;
        socket.emit('match:round:play', { matchId: match.matchId, guess: lastChoice });
        render();
        const statusEl = document.getElementById('match-status');
        if (statusEl) statusEl.textContent = 'در انتظار حریف…';
      });
    });
  }

  function runStartingCountdown() {
    countdown = 3;
    render();
    const interval = setInterval(() => {
      countdown -= 1;
      if (countdown < 0) {
        clearInterval(interval);
        state = 'matched';
        render();
        return;
      }
      render();
    }, 550);
  }

  function attachSocketListeners() {
    socket.off('queue:matched');
    socket.off('match:round:result');
    socket.off('match:finished');
    socket.off('queue:error');
    socket.off('match:error');

    socket.on('queue:matched', ({ matchId, opponent }) => {
      match = { matchId, opponent, scores: {} };
      lastChoice = null;
      roundFlash = null;
      state = 'starting';
      runStartingCountdown();
    });

    socket.on('match:round:result', ({ hidden, scores }) => {
      const prevYou = match.scores?.[AuthStore.user.id] || 0;
      const prevOpp = match.scores?.[match.opponent.id] || 0;
      const newYou = scores[AuthStore.user.id] || 0;
      const newOpp = scores[match.opponent.id] || 0;
      roundFlash = {
        guessedHand: lastChoice,
        hidden,
        correct: lastChoice === hidden,
        whoScored: newYou > prevYou ? 'me' : newOpp > prevOpp ? 'opp' : null,
      };
      match.scores = scores;
      render();
      setTimeout(() => {
        roundFlash = null;
        lastChoice = null;
        render();
      }, 1200);
    });

    socket.on('match:finished', ({ winnerId, coinGain, xpGain, scores }) => {
      match = { ...match, winnerId, coinGain, xpGain, scores };
      state = 'finished';
      toast(winnerId === AuthStore.user.id ? 'پیروزی! 🎉' : 'باخت — دوباره تلاش کنید', winnerId === AuthStore.user.id ? 'win' : 'loss');
      render();
    });

    socket.on('queue:error', ({ message }) => toast(message, 'error'));
    socket.on('match:error', ({ message }) => toast(message, 'error'));
  }

  render();
}
