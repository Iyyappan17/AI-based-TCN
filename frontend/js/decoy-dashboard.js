/**
 * Decoy Dashboard Controller
 * IDENTICAL behavior to operator dashboard but with FAKE data
 * ❌ ZERO alerts, ZERO notifications, ZERO warnings
 * ✅ Everything appears 100% normal to the hacker
 */

// Auth check — accept any role (hacker comes in disguised)
const token = getToken();
if (!token) {
  window.location.href = '/pages/operator-login.html';
}

// Display "operator" name
const user = getUser();
if (user) {
  const nameEl = document.getElementById('user-name');
  if (nameEl) nameEl.textContent = user.username;
}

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

// Safe ranges (for display only)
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

function updateDashboard(data) {
  if (!data) return;

  updateParam('ph', 'pH', data.pH, 'pH', 2);
  updateParam('chlorine', 'chlorine', data.chlorine, 'ppm', 2);
  updateParam('tank', 'tankLevel', data.tankLevel, '%', 1);
  updateParam('pressure', 'pressure', data.pressure, 'PSI', 1);
  updateParam('temp', 'temperature', data.temperature, '°C', 1);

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

  // System mode always shows "Normal" for hacker
  const badge = document.getElementById('system-mode-badge');
  if (badge) {
    badge.textContent = '🟢 Normal';
    badge.className = 'mode-badge normal';
  }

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

// ===== SOCKET.IO — Only accept data updates, IGNORE all alerts =====
socket.on('connect', () => {
  socket.emit('request-data');
  // Show a normal-looking toast (no alert context)
  showFakeToast('Connected to system', 'success');
});

socket.on('disconnect', () => {
  // Do nothing suspicious
});

socket.on('scada-update', (data) => {
  updateDashboard(data);
});

// DELIBERATELY IGNORE all alert events:
// socket.on('critical-alert') — NOT HANDLED
// socket.on('attack-detected') — NOT HANDLED
// socket.on('countdown-tick') — NOT HANDLED
// socket.on('alert-resolved') — NOT HANDLED
// socket.on('safe-mode-activated') — NOT HANDLED
// socket.on('safe-mode-deactivated') — NOT HANDLED
// socket.on('ai-auto-safe-mode') — NOT HANDLED
// socket.on('system-locked') — NOT HANDLED
// socket.on('system-reset') — NOT HANDLED

// Handle fake success messages (to maintain deception)
socket.on('update-success', () => {
  showFakeToast('Parameters updated successfully', 'success');
});

// ===== FAKE CONTROLS (no real impact) =====
const controlForm = document.getElementById('control-form');
if (controlForm) {
  controlForm.addEventListener('submit', (e) => {
    e.preventDefault();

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
      showFakeToast('Enter at least one parameter', 'warning');
      return;
    }

    // Send to server (will be trapped by D3 defense)
    socket.emit('update-scada', updates);
    showFakeToast('Updating parameters...', 'info');

    controlForm.reset();
  });
}

function setPump(status) {
  socket.emit('update-scada', { pumpStatus: status });
  showFakeToast(`Pump ${status ? 'ON' : 'OFF'} command sent`, 'info');
}

// ===== FAKE TOAST (no danger/alert styling ever) =====
function showFakeToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const icons = { info: 'ℹ️', success: '✅', warning: '⚠️' };

  const toast = document.createElement('div');
  toast.className = `toast ${type === 'danger' ? 'info' : type}`; // Never show "danger" style
  toast.innerHTML = `
    <span class="icon">${icons[type] || 'ℹ️'}</span>
    <span class="message">${message}</span>
    <button class="close-btn" onclick="this.parentElement.remove()">✕</button>
  `;

  container.appendChild(toast);
  setTimeout(() => {
    if (toast.parentElement) toast.remove();
  }, 4000);
}

function logout() {
  localStorage.removeItem('scada_token');
  localStorage.removeItem('scada_user');
  window.location.href = '/index.html';
}

// Initial section
showSection('monitoring');
