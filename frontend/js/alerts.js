/**
 * Alert System
 * Full-screen red flash, siren sound, countdown modal
 */

let sirenOscillator = null;
let sirenGain = null;
let audioCtx = null;
let sirenInterval = null;

/**
 * Create siren sound using Web Audio API
 */
function startSiren() {
  try {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }

    if (sirenOscillator) stopSiren();

    sirenGain = audioCtx.createGain();
    sirenGain.gain.value = 0.15;
    sirenGain.connect(audioCtx.destination);

    sirenOscillator = audioCtx.createOscillator();
    sirenOscillator.type = 'sawtooth';
    sirenOscillator.frequency.value = 440;
    sirenOscillator.connect(sirenGain);
    sirenOscillator.start();

    // Modulate frequency for siren effect
    let freqUp = true;
    sirenInterval = setInterval(() => {
      if (!sirenOscillator) return;
      const currentFreq = sirenOscillator.frequency.value;
      if (freqUp) {
        sirenOscillator.frequency.value = Math.min(currentFreq + 15, 880);
        if (currentFreq >= 870) freqUp = false;
      } else {
        sirenOscillator.frequency.value = Math.max(currentFreq - 15, 440);
        if (currentFreq <= 450) freqUp = true;
      }
    }, 50);
  } catch (err) {
    console.warn('Audio not available:', err);
  }
}

/**
 * Stop siren sound
 */
function stopSiren() {
  try {
    if (sirenInterval) {
      clearInterval(sirenInterval);
      sirenInterval = null;
    }
    if (sirenOscillator) {
      sirenOscillator.stop();
      sirenOscillator.disconnect();
      sirenOscillator = null;
    }
    if (sirenGain) {
      sirenGain.disconnect();
      sirenGain = null;
    }
  } catch (err) {
    // Silent fail
  }
}

/**
 * Show full-screen red flash alert
 */
function showAlertOverlay(alertData) {
  const overlay = document.getElementById('alert-overlay');
  const strobe = document.getElementById('strobe-effect');
  const reasonsEl = document.getElementById('alert-reasons');

  if (!overlay) return;

  // Populate reasons
  if (reasonsEl && alertData.reasons) {
    reasonsEl.innerHTML = alertData.reasons
      .map(r => `<p>⚡ ${r}</p>`)
      .join('');
  }

  // Show overlay
  overlay.classList.add('active');

  // Show strobe effect
  if (strobe) {
    strobe.style.display = 'block';
  }

  // Add red flash to body
  document.body.classList.add('red-flash');

  // Start siren
  startSiren();

  // Add blinking to all param cards
  document.querySelectorAll('.param-card').forEach(card => {
    card.classList.add('border-warning-blink');
  });
}

/**
 * Hide alert overlay
 */
function hideAlertOverlay() {
  const overlay = document.getElementById('alert-overlay');
  const strobe = document.getElementById('strobe-effect');

  if (overlay) overlay.classList.remove('active');
  if (strobe) strobe.style.display = 'none';

  document.body.classList.remove('red-flash');
  stopSiren();

  // Remove blinking from cards
  document.querySelectorAll('.param-card').forEach(card => {
    card.classList.remove('border-warning-blink');
  });
}

/**
 * Update countdown display
 */
function updateCountdown(seconds) {
  const countdownEl = document.getElementById('alert-countdown');
  const freezeCountdownEl = document.getElementById('freeze-countdown');

  if (countdownEl) {
    countdownEl.textContent = seconds;
    if (seconds <= 10) {
      countdownEl.style.color = '#ff0000';
      countdownEl.style.textShadow = '0 0 40px rgba(255, 0, 0, 0.8)';
    }
  }
  if (freezeCountdownEl) {
    freezeCountdownEl.textContent = seconds;
  }
}

/**
 * Show freeze overlay (operator)
 */
function showFreezeOverlay(alertData) {
  const overlay = document.getElementById('freeze-overlay');
  if (overlay) {
    overlay.classList.add('active');
  }

  // Also show the alert overlay with sound/light for operator
  showAlertOverlay(alertData);

  // Disable all inputs
  document.querySelectorAll('.param-input, .btn-primary, .btn-success, .btn-danger').forEach(el => {
    el.disabled = true;
  });
}

/**
 * Hide freeze overlay
 */
function hideFreezeOverlay() {
  const overlay = document.getElementById('freeze-overlay');
  if (overlay) {
    overlay.classList.remove('active');
  }

  hideAlertOverlay();

  // Re-enable inputs
  document.querySelectorAll('.param-input, .btn-primary, .btn-success, .btn-danger').forEach(el => {
    el.disabled = false;
  });
}

/**
 * Show toast notification
 */
function showToast(message, type = 'info', duration = 5000) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const icons = {
    info: 'ℹ️',
    success: '✅',
    warning: '⚠️',
    danger: '🚨',
    sms: '📩'
  };

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span class="icon">${icons[type] || 'ℹ️'}</span>
    <span class="message">${message}</span>
    <button class="close-btn" onclick="this.parentElement.remove()">✕</button>
  `;

  container.appendChild(toast);

  // Auto-remove after duration
  setTimeout(() => {
    if (toast.parentElement) {
      toast.style.animation = 'toastSlideIn 0.3s ease reverse';
      setTimeout(() => toast.remove(), 300);
    }
  }, duration);
}
