/**
 * Operator Dashboard Controller
 * Real-time monitoring, parameter controls, alert response (active alerts with sound + light)
 */

// Auth check
if (!requireAuth(['operator', 'admin', 'hacker'])) {
  window.location.href = '/pages/operator-login.html';
}

// Display user info
const user = getUser();
if (user) {
  const nameEl = document.getElementById('user-name');
  if (nameEl) nameEl.textContent = user.username;
}

let isSystemLocked = false;

// Socket.io connection
const socket = io({
  auth: { token: getToken() }
});

// Section navigation
function showSection(section) {
  document.querySelectorAll('main > section').forEach(s => s.style.display = 'none');
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const sectionEl = document.getElementById(`section-${section}`);
  const navEl = document.getElementById(`nav-${section}`);

  if (sectionEl) sectionEl.style.display = 'block';
  if (navEl) navEl.classList.add('active');

  if (section === 'charts') initOperatorCharts();
}

// Safe ranges
const safeRanges = {
  pH: { min: 6.0, max: 8.5 },
  chlorine: { min: 0.5, max: 3.0 },
  tankLevel: { min: 10, max: 90 },
  pressure: { min: 30, max: 120 },
  temperature: { min: 10, max: 35 }
};

function getParamStatus(param, value) {
  const range = safeRanges[param];
  if (!range) return 'normal';
  if (value < range.min * 0.8 || value > range.max * 1.2) return 'danger';
  if (value < range.min || value > range.max) return 'warning';
  return 'normal';
}

function getBarPercent(param, value) {
  const range = safeRanges[param];
  if (!range) return 50;
  return Math.max(0, Math.min(100, ((value - range.min) / (range.max - range.min)) * 100));
}

// Update UI with SCADA data
function updateDashboard(data) {
  if (!data) return;

  updateParam('ph', 'pH', data.pH, 'pH', 2);
  updateParam('chlorine', 'chlorine', data.chlorine, 'ppm', 2);
  updateParam('tank', 'tankLevel', data.tankLevel, '%', 1);
  updateParam('pressure', 'pressure', data.pressure, 'PSI', 1);
  updateParam('temp', 'temperature', data.temperature, '°C', 1);

  // Pump
  const pumpToggle = document.getElementById('pump-toggle');
  const pumpLabel = document.getElementById('pump-label');
  if (pumpToggle && pumpLabel) {
    if (data.pumpStatus) {
      pumpToggle.classList.add('active');
      pumpLabel.textContent = 'RUNNING';
      pumpLabel.className = 'toggle-label on';
    } else {
      pumpToggle.classList.remove('active');
      pumpLabel.textContent = 'STOPPED';
      pumpLabel.className = 'toggle-label off';
    }
  }

  // System mode
  const badge = document.getElementById('system-mode-badge');
  const mode = data.systemMode || 'Normal';
  if (badge) {
    const modes = {
      'Normal': { text: '🟢 Normal', cls: 'normal' },
      'SafeMode': { text: '🔵 Safe Mode', cls: 'safe-mode' },
      'Attack': { text: '🔴 ATTACK', cls: 'attack' }
    };
    const m = modes[mode] || modes['Normal'];
    badge.textContent = m.text;
    badge.className = `mode-badge ${m.cls}`;
  }

  // Update charts
  updateAllCharts(data);
}

function updateParam(id, param, value, unit, decimals) {
  const valEl = document.getElementById(`val-${id}`);
  const barEl = document.getElementById(`bar-${id}`);
  const cardEl = document.getElementById(`card-${id}`);
  const status = getParamStatus(param, value);

  if (valEl) valEl.innerHTML = `${parseFloat(value).toFixed(decimals)}<span class="unit">${unit}</span>`;
  if (barEl) {
    barEl.style.width = `${getBarPercent(param, value)}%`;
    barEl.className = `param-bar-fill ${status}`;
  }
  if (cardEl) cardEl.className = `param-card ${status}`;
}

// ===== SOCKET.IO EVENTS =====
socket.on('connect', () => {
  const statusEl = document.getElementById('socket-status');
  if (statusEl) { statusEl.textContent = 'Connected'; statusEl.className = 'status-dot online'; }
  showToast('Connected to SCADA system', 'success', 3000);
  socket.emit('request-data');
});

socket.on('disconnect', () => {
  const statusEl = document.getElementById('socket-status');
  if (statusEl) { statusEl.textContent = 'Disconnected'; statusEl.className = 'status-dot alert'; }
  showToast('Connection lost!', 'danger');
});

socket.on('scada-update', (data) => {
  updateDashboard(data);
});

// CRITICAL ALERT — Active alert system for operator (sound + light effects)
socket.on('critical-alert', (alertData) => {
  isSystemLocked = true;
  showFreezeOverlay(alertData);
});

socket.on('attack-detected', (alertData) => {
  isSystemLocked = true;
  showToast('🚨 System anomaly detected! Controls locked.', 'danger', 15000);
});

socket.on('countdown-tick', (data) => {
  updateCountdown(data.secondsRemaining);
});

socket.on('alert-resolved', (data) => {
  isSystemLocked = false;
  hideFreezeOverlay();
  showToast(`✅ Alert resolved by ${data.resolvedBy}. Controls restored.`, 'success');
});

socket.on('safe-mode-activated', (data) => {
  isSystemLocked = true;
  hideFreezeOverlay();
  showToast(`🛡️ Safe Mode activated by ${data.triggeredBy}`, 'warning');
  if (data.safeData) updateDashboard(data.safeData);
});

socket.on('safe-mode-deactivated', () => {
  isSystemLocked = false;
  hideFreezeOverlay();
  showToast('✅ Normal operations resumed', 'success');
});

socket.on('ai-auto-safe-mode', (data) => {
  isSystemLocked = true;
  hideFreezeOverlay();
  showToast('🤖 AI Auto-Defense activated Safe Mode', 'warning');
});

socket.on('system-reset', () => {
  isSystemLocked = false;
  hideFreezeOverlay();
  showToast('🔄 System reset to normal', 'info');
});

socket.on('system-locked', (data) => {
  showToast(`🔒 ${data.message}`, 'warning');
});

socket.on('update-success', () => {
  showToast('✅ Parameters updated', 'success', 3000);
});

// ===== PARAMETER CONTROLS =====

// Form submit
const controlForm = document.getElementById('control-form');
if (controlForm) {
  controlForm.addEventListener('submit', (e) => {
    e.preventDefault();

    if (isSystemLocked) {
      showToast('🔒 System is locked. Cannot modify parameters.', 'danger');
      return;
    }

    const updates = {};
    const ph = document.getElementById('ctrl-ph').value;
    const chlorine = document.getElementById('ctrl-chlorine').value;
    const pressure = document.getElementById('ctrl-pressure').value;
    const tank = document.getElementById('ctrl-tank').value;

    if (ph) updates.pH = parseFloat(ph);
    if (chlorine) updates.chlorine = parseFloat(chlorine);
    if (pressure) updates.pressure = parseFloat(pressure);
    if (tank) updates.tankLevel = parseFloat(tank);

    if (Object.keys(updates).length === 0) {
      showToast('Please enter at least one parameter to update', 'warning');
      return;
    }

    socket.emit('update-scada', updates);
    showToast('⏳ Updating parameters...', 'info', 2000);

    // Clear form
    controlForm.reset();
  });
}

function setPump(status) {
  if (isSystemLocked) {
    showToast('🔒 System is locked. Cannot modify pump.', 'danger');
    return;
  }
  socket.emit('update-scada', { pumpStatus: status });
  showToast(`Pump ${status ? 'ON' : 'OFF'} command sent`, 'info', 2000);
}

// Initial section
showSection('monitoring');
