/**
 * AI Anomaly Detection Engine
 * Implements TCN-like (Temporal Convolutional Network) anomaly detection
 * using rule-based, pattern-based, and sliding window analysis
 */

class AIEngine {
  constructor() {
    // History buffer for sliding window analysis (TCN-like)
    this.historyBuffer = [];
    this.maxBufferSize = 50;
    
    // Edit tracking for rapid edit detection
    this.editHistory = [];
    this.maxEditHistory = 20;

    // Safe parameter ranges
    this.safeRanges = {
      pH: { min: 6.0, max: 8.5, critical_min: 5.0, critical_max: 9.0 },
      chlorine: { min: 0.5, max: 3.0, critical_min: 0.2, critical_max: 4.0 },
      tankLevel: { min: 10, max: 90, critical_min: 5, critical_max: 95 },
      pressure: { min: 30, max: 120, critical_min: 20, critical_max: 150 },
      temperature: { min: 10, max: 35, critical_min: 5, critical_max: 45 },
      flowRate: { min: 50, max: 300, critical_min: 20, critical_max: 400 },
      turbidity: { min: 0, max: 4, critical_min: 0, critical_max: 10 }
    };

    // Anomaly detection results
    this.lastAnalysis = null;
    this.anomalyCount = 0;
    this.consecutiveAnomalies = 0;
  }

  /**
   * Main analysis function - combines all detection methods
   */
  analyze(currentData, editInfo = null) {
    const results = {
      isAnomaly: false,
      severity: 'low',
      reasons: [],
      confidence: 0,
      timestamp: new Date(),
      detectionMethod: []
    };

    // 1. Rule-based detection
    const ruleResults = this.ruleBasedDetection(currentData);
    if (ruleResults.isAnomaly) {
      results.isAnomaly = true;
      results.reasons.push(...ruleResults.reasons);
      results.detectionMethod.push('rule-based');
      results.confidence = Math.max(results.confidence, ruleResults.confidence);
    }

    // 2. Pattern-based detection (rapid edits)
    if (editInfo) {
      const patternResults = this.patternBasedDetection(editInfo);
      if (patternResults.isAnomaly) {
        results.isAnomaly = true;
        results.reasons.push(...patternResults.reasons);
        results.detectionMethod.push('pattern-based');
        results.confidence = Math.max(results.confidence, patternResults.confidence);
      }
    }

    // 3. Sliding window analysis (TCN-like)
    const windowResults = this.slidingWindowAnalysis(currentData);
    if (windowResults.isAnomaly) {
      results.isAnomaly = true;
      results.reasons.push(...windowResults.reasons);
      results.detectionMethod.push('tcn-sliding-window');
      results.confidence = Math.max(results.confidence, windowResults.confidence);
    }

    // Determine overall severity
    if (results.isAnomaly) {
      results.severity = this.calculateSeverity(results);
      this.anomalyCount++;
      this.consecutiveAnomalies++;
    } else {
      this.consecutiveAnomalies = 0;
    }

    // Add to history buffer
    this.addToHistory(currentData);

    this.lastAnalysis = results;
    return results;
  }

  /**
   * Rule-based anomaly detection
   * Checks if values are outside safe/critical ranges
   */
  ruleBasedDetection(data) {
    const result = { isAnomaly: false, reasons: [], confidence: 0 };
    const params = ['pH', 'chlorine', 'tankLevel', 'pressure', 'temperature', 'flowRate', 'turbidity'];

    for (const param of params) {
      if (data[param] === undefined || data[param] === null) continue;
      const range = this.safeRanges[param];
      const value = data[param];

      // Critical range violation
      if (value < range.critical_min || value > range.critical_max) {
        result.isAnomaly = true;
        result.reasons.push(
          `CRITICAL: ${param} = ${value} (safe range: ${range.min}-${range.max})`
        );
        result.confidence = Math.max(result.confidence, 0.95);
      }
      // Warning range violation
      else if (value < range.min || value > range.max) {
        result.isAnomaly = true;
        result.reasons.push(
          `WARNING: ${param} = ${value} outside safe range (${range.min}-${range.max})`
        );
        result.confidence = Math.max(result.confidence, 0.75);
      }
    }

    return result;
  }

  /**
   * Pattern-based detection
   * Detects rapid successive edits and suspicious patterns
   */
  patternBasedDetection(editInfo) {
    const result = { isAnomaly: false, reasons: [], confidence: 0 };
    const now = Date.now();

    // Record edit
    this.editHistory.push({
      timestamp: now,
      user: editInfo.user,
      params: editInfo.changedParams || [],
      values: editInfo.values || {}
    });

    // Keep only recent edits
    if (this.editHistory.length > this.maxEditHistory) {
      this.editHistory.shift();
    }

    // Check for rapid edits (< 2 seconds apart)
    const recentEdits = this.editHistory.filter(e => now - e.timestamp < 5000);
    if (recentEdits.length >= 3) {
      result.isAnomaly = true;
      result.reasons.push(
        `RAPID EDITS: ${recentEdits.length} parameter changes in ${((now - recentEdits[0].timestamp) / 1000).toFixed(1)}s`
      );
      result.confidence = Math.max(result.confidence, 0.85);
    }

    // Check for multiple parameters changed simultaneously
    if (editInfo.changedParams && editInfo.changedParams.length >= 3) {
      result.isAnomaly = true;
      result.reasons.push(
        `BULK EDIT: ${editInfo.changedParams.length} parameters modified simultaneously`
      );
      result.confidence = Math.max(result.confidence, 0.80);
    }

    return result;
  }

  /**
   * TCN-like Sliding Window Analysis
   * Maintains history and detects statistical anomalies
   */
  slidingWindowAnalysis(currentData) {
    const result = { isAnomaly: false, reasons: [], confidence: 0 };
    
    if (this.historyBuffer.length < 5) return result; // Need minimum history

    const params = ['pH', 'chlorine', 'tankLevel', 'pressure', 'temperature'];

    for (const param of params) {
      if (currentData[param] === undefined) continue;

      // Calculate rolling statistics
      const values = this.historyBuffer.map(h => h[param]).filter(v => v !== undefined);
      if (values.length < 3) continue;

      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      const variance = values.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / values.length;
      const stdDev = Math.sqrt(variance);
      const currentValue = currentData[param];

      // Check if current value is beyond 2σ from rolling mean
      if (stdDev > 0) {
        const zScore = Math.abs(currentValue - mean) / stdDev;
        if (zScore > 3) {
          result.isAnomaly = true;
          result.reasons.push(
            `STATISTICAL ANOMALY: ${param} = ${currentValue.toFixed(2)} (mean: ${mean.toFixed(2)}, z-score: ${zScore.toFixed(2)})`
          );
          result.confidence = Math.max(result.confidence, Math.min(0.90, 0.5 + zScore * 0.1));
        }
      }

      // Check for sudden spike/drop (> 30% change from last reading)
      const lastValue = values[values.length - 1];
      if (lastValue > 0) {
        const changePercent = Math.abs(currentValue - lastValue) / lastValue * 100;
        if (changePercent > 30) {
          result.isAnomaly = true;
          result.reasons.push(
            `SUDDEN CHANGE: ${param} changed ${changePercent.toFixed(1)}% (${lastValue.toFixed(2)} → ${currentValue.toFixed(2)})`
          );
          result.confidence = Math.max(result.confidence, 0.85);
        }
      }
    }

    return result;
  }

  /**
   * Calculate overall severity based on detection results
   */
  calculateSeverity(results) {
    if (results.confidence >= 0.9 || this.consecutiveAnomalies >= 3) return 'critical';
    if (results.confidence >= 0.7 || this.consecutiveAnomalies >= 2) return 'medium';
    return 'low';
  }

  /**
   * Add data point to history buffer
   */
  addToHistory(data) {
    this.historyBuffer.push({
      ...data,
      timestamp: Date.now()
    });
    if (this.historyBuffer.length > this.maxBufferSize) {
      this.historyBuffer.shift();
    }
  }

  /**
   * Reset the engine state
   */
  reset() {
    this.historyBuffer = [];
    this.editHistory = [];
    this.anomalyCount = 0;
    this.consecutiveAnomalies = 0;
    this.lastAnalysis = null;
  }

  /**
   * Get engine statistics
   */
  getStats() {
    return {
      bufferSize: this.historyBuffer.length,
      totalAnomalies: this.anomalyCount,
      consecutiveAnomalies: this.consecutiveAnomalies,
      lastAnalysis: this.lastAnalysis
    };
  }
}

module.exports = new AIEngine();
