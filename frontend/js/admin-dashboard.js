/**
 * Admin Dashboard Controller
 * Real-time SCADA monitoring, alert handling, log management
 */

// Auth check
if (!requireAuth(['admin'])) {
  window.location.href = '/pages/admin-login.html';
}

// Display user info
const user = getUser();
if (user) {
  const nameEl = document.getElementById('user-name');
  const avatarEl = document.getElementById('user-avatar');
  if (nameEl) nameEl.textContent = user.username;
  if (avatarEl) avatarEl.textContent = user.username.charAt(0).toUpperCase();
}

// Socket.io connection
const socket = io({
  auth: { token: getToken() }
});

// Section navigation
let currentSection = 'monitoring';
function showSection(section) {
  document.querySelectorAll('main > section').forEach(s => s.style.display = 'none');
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

  const sectionEl = document.getElementById(`section-${section}`);
  const navEl = document.getElementById(`nav-${section}`);

  if (sectionEl) sectionEl.style.display = 'block';
  if (navEl) navEl.classList.add('active');

  currentSection = section;

  // Load section-specific data
  if (section === 'logs') refreshLogs();
  if (section === 'charts') initAdminCharts();
  if (section === 'defense') requestDefenseStatus();
}

// Safe ranges for UI status
const safeRanges = {
  pH: { min: 6.0, max: 8.5 },
  chlorine: { min: 0.5, max: 3.0 },
  tankLevel: { min: 10, max: 90 },
  pressure: { min: 30, max: 120 },
  temperature: { min: 10, max: 35 },
  flowRate: { min: 50, max: 300 },
  turbidity: { min: 0, max: 4 }
};

// Get status class for a parameter value
function getParamStatus(param, value) {
  const range = safeRanges[param];
  if (!range) return 'normal';
  if (value < range.min * 0.8 || value > range.max * 1.2) return 'danger';
  if (value < range.min || value > range.max) return 'warning';
  return 'normal';
}

// Calculate bar percentage
function getBarPercent(param, value) {
  const range = safeRanges[param];
  if (!range) return 50;
  const total = range.max - range.min;
  const pct = ((value - range.min) / total) * 100;
  return Math.max(0, Math.min(100, pct));
}

// Update UI with SCADA data
function updateDashboard(data) {
  if (!data) return;

  // pH
  updateParamCard('ph', 'pH', data.pH, 'pH', 2);
  // Chlorine
  updateParamCard('chlorine', 'chlorine', data.chlorine, 'ppm', 2);
  // Tank Level
  updateParamCard('tank', 'tankLevel', data.tankLevel, '%', 1);
  // Pressure
  updateParamCard('pressure', 'pressure', data.pressure, 'PSI', 1);
  // Temperature
  updateParamCard('temp', 'temperature', data.temperature, '°C', 1);
  // Flow Rate
  updateParamCard('flow', 'flowRate', data.flowRate, 'L/min', 0);
  // Turbidity
  updateParamCard('turbidity', 'turbidity', data.turbidity, 'NTU', 2);

  // Pump status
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
  updateSystemMode(data.systemMode || 'Normal');

  // Update charts
  updateAllCharts(data);
}

function updateParamCard(id, param, value, unit, decimals) {
  const valEl = document.getElementById(`val-${id}`);
  const barEl = document.getElementById(`bar-${id}`);
  const cardEl = document.getElementById(`card-${id}`);
  const status = getParamStatus(param, value);

  if (valEl) {
    valEl.innerHTML = `${parseFloat(value).toFixed(decimals)}<span class="unit">${unit}</span>`;
  }
  if (barEl) {
    barEl.style.width = `${getBarPercent(param, value)}%`;
    barEl.className = `param-bar-fill ${status}`;
  }
  if (cardEl) {
    cardEl.className = `param-card ${status}`;
  }
}

function updateSystemMode(mode) {
  const badge = document.getElementById('system-mode-badge');
  if (!badge) return;

  const modes = {
    'Normal': { text: '🟢 Normal', class: 'normal' },
    'SafeMode': { text: '🔵 Safe Mode', class: 'safe-mode' },
    'Attack': { text: '🔴 ATTACK', class: 'attack' },
    'Maintenance': { text: '🟡 Maintenance', class: 'safe-mode' }
  };

  const m = modes[mode] || modes['Normal'];
  badge.textContent = m.text;
  badge.className = `mode-badge ${m.class}`;
}

// ===== SOCKET.IO EVENT HANDLERS =====
socket.on('connect', () => {
  const statusEl = document.getElementById('socket-status');
  if (statusEl) {
    statusEl.textContent = 'Connected';
    statusEl.className = 'status-dot online';
  }
  showToast('Connected to SCADA system', 'success', 3000);
  socket.emit('request-data');
});

socket.on('disconnect', () => {
  const statusEl = document.getElementById('socket-status');
  if (statusEl) {
    statusEl.textContent = 'Disconnected';
    statusEl.className = 'status-dot alert';
  }
  showToast('Connection lost! Attempting to reconnect...', 'danger');
});

socket.on('scada-update', (data) => {
  updateDashboard(data);
});

socket.on('attack-detected', (data) => {
  showToast(`🚨 Attack detected! Severity: ${data.severity}`, 'danger', 10000);
  updateSystemMode('Attack');
});

socket.on('hacker-login-alert', (data) => {
  // Show prominent alert for hacker login
  showToast(`🚨 HACKER LOGIN DETECTED: ${data.username} from ${data.ip}`, 'critical', 15000);
  addHackerActivity(`⚠️ HACKER LOGIN: ${data.username}`);
  
  // Auto-switch to hacker activity view
  if (currentSection !== 'hacker') {
    showSection('hacker');
  }
});

socket.on('critical-alert', (alertData) => {
  showAlertOverlay(alertData);
});

socket.on('countdown-tick', (data) => {
  updateCountdown(data.secondsRemaining);
});

socket.on('alert-resolved', (data) => {
  hideAlertOverlay();
  showToast(`✅ Alert resolved by ${data.resolvedBy}`, 'success');
});

socket.on('safe-mode-activated', (data) => {
  hideAlertOverlay();
  updateSystemMode('SafeMode');
  showToast(`🛡️ Safe Mode activated by ${data.triggeredBy}`, 'warning');
  if (data.safeData) updateDashboard(data.safeData);
});

socket.on('safe-mode-deactivated', () => {
  updateSystemMode('Normal');
  showToast('✅ Safe Mode deactivated. Normal operations resumed.', 'success');
});

socket.on('ai-auto-safe-mode', (data) => {
  hideAlertOverlay();
  updateSystemMode('SafeMode');
  showToast('🤖 AI Auto-Defense activated Safe Mode', 'warning');
});

socket.on('system-reset', () => {
  updateSystemMode('Normal');
  hideAlertOverlay();
  showToast('🔄 System has been reset to normal', 'info');
});

socket.on('hacker-connected', (data) => {
  showToast(`🕵️ Suspicious activity detected: "${data.username}" logged in!`, 'danger', 10000);
  addHackerActivity(`Suspicious activity detected: "${data.username}" logged in`);
});

socket.on('hacker-disconnected', (data) => {
  showToast(`🕵️ Hacker "${data.username}" disconnected`, 'warning');
  addHackerActivity(`Hacker "${data.username}" disconnected`);
});

socket.on('hacker-activity', (data) => {
  showToast(`🕵️ Hacker action: ${data.action}`, 'danger', 8000);
  addHackerActivity(`${data.username}: ${data.action} — ${JSON.stringify(data.data)}`);
});

socket.on('sms-notification', (data) => {
  addNotification('📩 SMS Alert Sent', data.message, 'sms');
  showToast('📩 SMS notification sent to administrators', 'sms', 6000);
});

socket.on('defense-status', (data) => {
  updateDefensePanel(data);
});

socket.on('ai-stats', (data) => {
  updateAIStats(data);
});

// ===== ADMIN ACTIONS =====

function activateSafeMode() {
  socket.emit('admin-safe-mode');
  hideAlertOverlay();
}

function manualSafeMode() {
  if (confirm('Activate Safe Mode? This will lock the system and restore safe values.')) {
    socket.emit('admin-safe-mode');
  }
}

function deactivateSafeMode() {
  if (confirm('Deactivate Safe Mode and return to normal operations?')) {
    socket.emit('admin-deactivate-safe-mode');
  }
}

function systemReset() {
  if (confirm('Reset entire system? This will clear all alerts and restore defaults.')) {
    socket.emit('admin-system-reset');
  }
}

// ===== DEFENSE PANEL =====

function requestDefenseStatus() {
  socket.emit('request-defense-status');
  socket.emit('request-ai-stats');
}

function updateDefensePanel(data) {
  if (data.defense) {
    const det = document.getElementById('defense-detection');
    const dec = document.getElementById('defense-deception');
    const def = document.getElementById('defense-defense');

    if (det) {
      det.textContent = 'ACTIVE';
      det.className = 'defense-status active';
    }
    if (dec) {
      det.textContent = data.defense.activeHackerSessions > 0 ? 'ENGAGED' : 'STANDBY';
      dec.className = `defense-status ${data.defense.activeHackerSessions > 0 ? 'triggered' : 'standby'}`;
    }
    if (def) {
      def.textContent = data.defense.isSafeMode ? 'LOCKED' : 'STANDBY';
      def.className = `defense-status ${data.defense.isSafeMode ? 'triggered' : 'standby'}`;
    }
  }
}

function updateAIStats(data) {
  const bufferEl = document.getElementById('ai-buffer');
  const anomaliesEl = document.getElementById('ai-anomalies');
  const consecutiveEl = document.getElementById('ai-consecutive');

  if (bufferEl) bufferEl.textContent = data.bufferSize || 0;
  if (anomaliesEl) anomaliesEl.textContent = data.totalAnomalies || 0;
  if (consecutiveEl) consecutiveEl.textContent = data.consecutiveAnomalies || 0;
}

// ===== HACKER ACTIVITY =====

function addHackerActivity(message) {
  const list = document.getElementById('hacker-activity-list');
  if (!list) return;

  // Remove "no activity" placeholder
  const placeholder = list.querySelector('p');
  if (placeholder) placeholder.remove();

  const item = document.createElement('div');
  item.className = 'hacker-activity-item';
  item.innerHTML = `
    <span class="time">${new Date().toLocaleTimeString()}</span>
    <span class="action">🔴 ${message}</span>
  `;

  list.insertBefore(item, list.firstChild);

  // Limit to 50 items
  while (list.children.length > 50) {
    list.removeChild(list.lastChild);
  }
}

// ===== NOTIFICATIONS =====

function addNotification(title, desc, type = 'info') {
  const container = document.getElementById('notification-items');
  if (!container) return;

  // Remove placeholder
  const placeholder = container.querySelector('p');
  if (placeholder) placeholder.remove();

  const icons = { info: 'ℹ️', warning: '⚠️', danger: '🚨', sms: '📩', success: '✅' };

  const item = document.createElement('div');
  item.className = 'notification-item';
  item.innerHTML = `
    <span class="notif-icon">${icons[type] || 'ℹ️'}</span>
    <div class="notif-content">
      <div class="title">${title}</div>
      <div class="desc">${desc}</div>
    </div>
    <span class="notif-time">${new Date().toLocaleTimeString()}</span>
  `;

  container.insertBefore(item, container.firstChild);
}

function clearNotifications() {
  const container = document.getElementById('notification-items');
  if (!container) return;
  container.innerHTML = '<p style="color:var(--text-muted); font-size:0.85rem;">No notifications yet.</p>';
  showToast('Alerts cleared', 'success');
}

// ===== LOG MANAGEMENT =====

let logCurrentPage = 1;
let logPageSize = 50;
let logTotalPages = 1;
let logTotalCount = 0;
let logAutoRefreshEnabled = true;
let logAutoRefreshInterval = null;
let logSearchTimeout = null;

function getLogFilters() {
  const role = document.getElementById('filter-role')?.value || '';
  const severity = document.getElementById('filter-severity')?.value || '';
  const status = document.getElementById('filter-status')?.value || '';
  const search = document.getElementById('log-search-input')?.value?.trim() || '';
  return { role, severity, status, search };
}

async function refreshLogs() {
  try {
    const filters = getLogFilters();
    let url = `/api/logs?limit=${logPageSize}&page=${logCurrentPage}&_t=${Date.now()}`;
    if (filters.role) url += `&role=${filters.role}`;
    if (filters.severity) url += `&severity=${filters.severity}`;
    if (filters.status) url += `&status=${filters.status}`;

    const res = await apiFetch(url);
    const data = await res.json();

    const tbody = document.getElementById('log-table-body');
    if (!tbody || !data.logs) return;

    // Apply client-side text search filter
    let logs = data.logs;
    if (filters.search) {
      const q = filters.search.toLowerCase();
      logs = logs.filter(l =>
        (l.action && l.action.toLowerCase().includes(q)) ||
        (l.username && l.username.toLowerCase().includes(q)) ||
        (l.userRole && l.userRole.toLowerCase().includes(q))
      );
    }

    // Update pagination state
    logTotalCount = data.pagination?.total || 0;
    logTotalPages = data.pagination?.pages || 1;
    updatePaginationUI();

    // Update stats
    updateLogStats(data.logs);

    if (logs.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:var(--text-muted); padding: 40px 16px;"><div style="font-size:2rem; margin-bottom:8px;">📭</div>No logs found matching your filters.</td></tr>';
      return;
    }

    const roleIcons = {
      admin: '🛡️', operator: '⚙️', hacker: '🕵️', system: '🖥️', 'ai-engine': '🤖'
    };
    const statusClasses = {
      Normal: 'normal', SafeMode: 'safe-mode', Attack: 'attack', Deception: 'attack', Alert: 'attack'
    };

    tbody.innerHTML = logs.map((log, idx) => {
      const hasDetails = log.details && Object.keys(log.details).length > 0;
      const detailsJson = hasDetails ? JSON.stringify(log.details, null, 2) : '';
      const rowId = `log-row-${idx}`;
      return `
        <tr class="log-row ${log.severity === 'danger' || log.severity === 'critical' ? 'log-row-alert' : ''}" onclick="${hasDetails ? `toggleLogDetail('${rowId}')` : ''}">
          <td class="log-expand-cell">${hasDetails ? '<span class="log-expand-icon" id="icon-' + rowId + '">▶</span>' : ''}</td>
          <td style="font-family:var(--font-mono);font-size:0.75rem; white-space:nowrap;">${new Date(log.timestamp).toLocaleString()}</td>
          <td><span class="role-badge role-${log.userRole}">${roleIcons[log.userRole] || '👤'} ${log.userRole}</span></td>
          <td style="font-family:var(--font-mono); font-size:0.8rem;">${log.username}</td>
          <td class="log-action-cell" title="${escapeHtml(log.action)}">${escapeHtml(log.action)}</td>
          <td><span class="mode-badge ${statusClasses[log.systemStatus] || 'normal'}" style="font-size:0.7rem;padding:3px 8px;">${log.systemStatus}</span></td>
          <td><span class="severity-badge ${log.severity}">${log.severity}</span></td>
        </tr>
        ${hasDetails ? `<tr class="log-detail-row" id="${rowId}" style="display:none;">
          <td colspan="7">
            <div class="log-detail-content">
              <div class="log-detail-label">📋 Event Details</div>
              <pre class="log-detail-pre">${escapeHtml(detailsJson)}</pre>
            </div>
          </td>
        </tr>` : ''}
      `;
    }).join('');

  } catch (err) {
    console.error('Load logs error:', err);
    showToast('Failed to load logs', 'danger');
  }
}

function escapeHtml(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function toggleLogDetail(rowId) {
  const detailRow = document.getElementById(rowId);
  const icon = document.getElementById('icon-' + rowId);
  if (!detailRow) return;
  const isVisible = detailRow.style.display !== 'none';
  detailRow.style.display = isVisible ? 'none' : 'table-row';
  if (icon) icon.textContent = isVisible ? '▶' : '▼';
}

function updateLogStats(logs) {
  if (!logs) return;
  const counts = { info: 0, warning: 0, critical: 0, danger: 0 };
  logs.forEach(l => { if (counts[l.severity] !== undefined) counts[l.severity]++; });
  const totalEl = document.getElementById('stat-total-count');
  const infoEl = document.getElementById('stat-info-count');
  const warnEl = document.getElementById('stat-warning-count');
  const critEl = document.getElementById('stat-critical-count');
  const dangEl = document.getElementById('stat-danger-count');
  if (totalEl) animateCounter(totalEl, logTotalCount);
  if (infoEl) animateCounter(infoEl, counts.info);
  if (warnEl) animateCounter(warnEl, counts.warning);
  if (critEl) animateCounter(critEl, counts.critical);
  if (dangEl) animateCounter(dangEl, counts.danger);
}

function animateCounter(el, target) {
  const current = parseInt(el.textContent) || 0;
  if (current === target) return;
  const diff = target - current;
  const steps = Math.min(Math.abs(diff), 15);
  const increment = diff / steps;
  let step = 0;
  const timer = setInterval(() => {
    step++;
    if (step >= steps) {
      el.textContent = target;
      clearInterval(timer);
    } else {
      el.textContent = Math.round(current + increment * step);
    }
  }, 30);
}

function updatePaginationUI() {
  const info = document.getElementById('pagination-info');
  const page = document.getElementById('pagination-page');
  const prev = document.getElementById('btn-prev-page');
  const next = document.getElementById('btn-next-page');
  const start = (logCurrentPage - 1) * logPageSize + 1;
  const end = Math.min(logCurrentPage * logPageSize, logTotalCount);
  if (info) info.textContent = logTotalCount > 0 ? `Showing ${start}–${end} of ${logTotalCount} logs` : 'No logs';
  if (page) page.textContent = `Page ${logCurrentPage} of ${logTotalPages}`;
  if (prev) prev.disabled = logCurrentPage <= 1;
  if (next) next.disabled = logCurrentPage >= logTotalPages;
}

function prevLogPage() {
  if (logCurrentPage > 1) { logCurrentPage--; refreshLogs(); }
}
function nextLogPage() {
  if (logCurrentPage < logTotalPages) { logCurrentPage++; refreshLogs(); }
}
function changePageSize() {
  logPageSize = parseInt(document.getElementById('page-size-select')?.value || 50);
  logCurrentPage = 1;
  refreshLogs();
}

function resetLogFilters() {
  const role = document.getElementById('filter-role');
  const sev = document.getElementById('filter-severity');
  const stat = document.getElementById('filter-status');
  const search = document.getElementById('log-search-input');
  if (role) role.value = '';
  if (sev) sev.value = '';
  if (stat) stat.value = '';
  if (search) search.value = '';
  logCurrentPage = 1;
  refreshLogs();
  showToast('Filters reset', 'info', 2000);
}

function debounceLogSearch() {
  clearTimeout(logSearchTimeout);
  logSearchTimeout = setTimeout(() => {
    logCurrentPage = 1;
    refreshLogs();
  }, 350);
}

function toggleAutoRefresh() {
  logAutoRefreshEnabled = !logAutoRefreshEnabled;
  const dot = document.getElementById('auto-refresh-dot');
  const label = document.getElementById('auto-refresh-label');
  const toggle = document.getElementById('auto-refresh-toggle');
  if (logAutoRefreshEnabled) {
    startLogAutoRefresh();
    if (dot) dot.classList.add('active');
    if (label) label.textContent = 'Live';
    if (toggle) toggle.classList.add('active');
    showToast('Live log updates enabled', 'success', 2000);
  } else {
    stopLogAutoRefresh();
    if (dot) dot.classList.remove('active');
    if (label) label.textContent = 'Paused';
    if (toggle) toggle.classList.remove('active');
    showToast('Live log updates paused', 'info', 2000);
  }
}

function startLogAutoRefresh() {
  stopLogAutoRefresh();
  logAutoRefreshInterval = setInterval(() => {
    if (currentSection === 'logs') refreshLogs();
  }, 5000);
}

function stopLogAutoRefresh() {
  if (logAutoRefreshInterval) {
    clearInterval(logAutoRefreshInterval);
    logAutoRefreshInterval = null;
  }
}

// Real-time log push from server
socket.on('new-log', (log) => {
  if (currentSection === 'logs') {
    refreshLogs();
  }
  // Flash the nav item if not on logs section
  if (currentSection !== 'logs') {
    const navLogs = document.getElementById('nav-logs');
    if (navLogs && !navLogs.classList.contains('has-new')) {
      navLogs.classList.add('has-new');
      setTimeout(() => navLogs.classList.remove('has-new'), 3000);
    }
  }
});

async function clearLogs() {
  if (!confirm('Clear all system logs? This cannot be undone.')) return;
  try {
    const res = await apiFetch('/api/logs/clear', { method: 'DELETE' });
    const data = await res.json();
    if (res.ok && data.success) {
      showToast('Logs cleared successfully', 'success');
      refreshLogs();
    } else {
      showToast(data.error || 'Failed to clear logs', 'danger');
    }
  } catch (err) {
    console.error('Clear logs error:', err);
    showToast('Error clearing logs', 'danger');
  }
}

function downloadLogsPDF() {
  const token = getToken();
  window.open(`/api/logs/export/pdf?token=${token}`, '_blank');
}

function printLogs() {
  window.print();
}

// Start auto-refresh on load
startLogAutoRefresh();
document.getElementById('auto-refresh-dot')?.classList.add('active');
document.getElementById('auto-refresh-toggle')?.classList.add('active');

// ===== INITIAL LOAD =====
showSection('monitoring');
