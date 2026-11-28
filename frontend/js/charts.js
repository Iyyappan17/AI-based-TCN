/**
 * Chart.js Configuration & Real-Time Charts
 * Multi-line auto-updating charts for SCADA monitoring
 */

// Chart color palette
const CHART_COLORS = {
  blue: { border: '#00d4ff', bg: 'rgba(0, 212, 255, 0.1)' },
  green: { border: '#00ff88', bg: 'rgba(0, 255, 136, 0.1)' },
  red: { border: '#ff3355', bg: 'rgba(255, 51, 85, 0.1)' },
  amber: { border: '#ffaa00', bg: 'rgba(255, 170, 0, 0.1)' },
  purple: { border: '#aa55ff', bg: 'rgba(170, 85, 255, 0.1)' },
  cyan: { border: '#00ffcc', bg: 'rgba(0, 255, 204, 0.1)' }
};

// Max data points to show (auto-scroll window)
const MAX_POINTS = 30;

// Global chart instances
const charts = {};

// Common chart options
function getChartOptions(title = '') {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: {
      duration: 600,
      easing: 'easeInOutQuart'
    },
    interaction: {
      intersect: false,
      mode: 'index'
    },
    plugins: {
      legend: {
        display: true,
        position: 'top',
        labels: {
          color: '#9ca3af',
          font: { family: "'Inter', sans-serif", size: 11 },
          padding: 16,
          usePointStyle: true,
          pointStyleWidth: 10
        }
      },
      tooltip: {
        backgroundColor: 'rgba(10, 14, 23, 0.95)',
        titleColor: '#e5e7eb',
        bodyColor: '#9ca3af',
        borderColor: 'rgba(255,255,255,0.1)',
        borderWidth: 1,
        padding: 12,
        titleFont: { family: "'Inter', sans-serif", weight: '600' },
        bodyFont: { family: "'JetBrains Mono', monospace", size: 12 },
        cornerRadius: 8
      }
    },
    scales: {
      x: {
        grid: { color: 'rgba(255,255,255,0.03)', drawBorder: false },
        ticks: {
          color: '#6b7280',
          font: { family: "'JetBrains Mono', monospace", size: 9 },
          maxRotation: 0,
          maxTicksLimit: 8
        }
      },
      y: {
        grid: { color: 'rgba(255,255,255,0.03)', drawBorder: false },
        ticks: {
          color: '#6b7280',
          font: { family: "'JetBrains Mono', monospace", size: 10 },
          padding: 8
        }
      }
    }
  };
}

// Create a dataset config
function createDataset(label, color, data = []) {
  return {
    label,
    data,
    borderColor: color.border,
    backgroundColor: color.bg,
    borderWidth: 2,
    pointRadius: 0,
    pointHoverRadius: 4,
    pointHoverBackgroundColor: color.border,
    tension: 0.4,
    fill: true
  };
}

// Initialize pH & Chlorine chart
function initPhChlorineChart(canvasId) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return null;

  const options = getChartOptions();
  options.scales.y.min = 0;
  options.scales.y.max = 14;

  charts.phChlorine = new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        createDataset('pH Level', CHART_COLORS.blue),
        createDataset('Chlorine (ppm)', CHART_COLORS.green)
      ]
    },
    options
  });

  return charts.phChlorine;
}

// Initialize Pressure & Temperature chart
function initPressureTempChart(canvasId) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return null;

  const options = getChartOptions();

  charts.pressureTemp = new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        createDataset('Pressure (PSI)', CHART_COLORS.red),
        createDataset('Temperature (°C)', CHART_COLORS.amber)
      ]
    },
    options
  });

  return charts.pressureTemp;
}

// Initialize Tank & Flow chart
function initTankFlowChart(canvasId) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return null;

  const options = getChartOptions();

  charts.tankFlow = new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        createDataset('Tank Level (%)', CHART_COLORS.cyan),
        createDataset('Flow Rate (L/min)', CHART_COLORS.purple)
      ]
    },
    options
  });

  return charts.tankFlow;
}

// Initialize Turbidity chart
function initTurbidityChart(canvasId) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return null;

  const options = getChartOptions();
  options.scales.y.min = 0;
  options.scales.y.max = 10;

  charts.turbidity = new Chart(ctx, {
    type: 'line',
    data: {
      labels: [],
      datasets: [
        createDataset('Turbidity (NTU)', CHART_COLORS.amber)
      ]
    },
    options
  });

  return charts.turbidity;
}

// Update chart with new data point
function updateChart(chart, label, values) {
  if (!chart) return;

  chart.data.labels.push(label);
  
  values.forEach((value, index) => {
    if (chart.data.datasets[index]) {
      chart.data.datasets[index].data.push(value);
    }
  });

  // Auto-scroll: remove old data points
  if (chart.data.labels.length > MAX_POINTS) {
    chart.data.labels.shift();
    chart.data.datasets.forEach(ds => ds.data.shift());
  }

  chart.update('none'); // 'none' mode for performance
}

// Get time label
function getTimeLabel() {
  const now = new Date();
  return now.toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });
}

// Update all charts with SCADA data
function updateAllCharts(data) {
  const label = getTimeLabel();

  if (charts.phChlorine) {
    updateChart(charts.phChlorine, label, [data.pH, data.chlorine]);
  }
  if (charts.pressureTemp) {
    updateChart(charts.pressureTemp, label, [data.pressure, data.temperature]);
  }
  if (charts.tankFlow) {
    updateChart(charts.tankFlow, label, [data.tankLevel, data.flowRate]);
  }
  if (charts.turbidity) {
    updateChart(charts.turbidity, label, [data.turbidity]);
  }
}

// Initialize all charts for admin
function initAdminCharts() {
  initPhChlorineChart('chart-ph-chlorine');
  initPressureTempChart('chart-pressure-temp');
  initTankFlowChart('chart-tank-flow');
  initTurbidityChart('chart-turbidity');
}

// Initialize charts for operator/decoy
function initOperatorCharts() {
  initPhChlorineChart('chart-ph-chlorine');
  initPressureTempChart('chart-pressure-temp');
}
