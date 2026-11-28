/**
 * Decoy Service
 * Generates fake but realistic SCADA data for the deception system
 * All hacker interactions are logged but have ZERO impact on the real system
 */

const Log = require('../models/Log');

class DecoyService {
  constructor() {
    this.decoyData = this.generateRealisticData();
    this.hackerActions = [];
    this.isActive = false;
  }

  /**
   * Generate realistic-looking fake SCADA data
   */
  generateRealisticData() {
    return {
      pH: this.randomInRange(6.8, 7.4),
      chlorine: this.randomInRange(1.8, 2.5),
      tankLevel: this.randomInRange(55, 75),
      pressure: this.randomInRange(65, 85),
      temperature: this.randomInRange(22, 28),
      pumpStatus: true,
      flowRate: this.randomInRange(100, 140),
      turbidity: this.randomInRange(0.8, 2.0),
      systemMode: 'Normal',
      isDecoy: true,
      timestamp: new Date()
    };
  }

  getUpdatedDecoyData() {
    // Make target the current value, but we need to ensure it doesn't wander infinitely.
    // If we just use the current value without bounds, the hacker will see it perfectly normal.
    if (!this.targetData) {
      this.targetData = { ...this.decoyData };
    }

    const drift = (current, target, maxDrift) => {
      // Pull value slightly towards the target
      const pull = (target - current) * 0.1;
      const change = (Math.random() - 0.5) * maxDrift + pull;
      return Math.max(0, parseFloat((current + change).toFixed(2)));
    };

    this.decoyData.pH = drift(this.decoyData.pH, this.targetData.pH, 0.1);
    this.decoyData.chlorine = drift(this.decoyData.chlorine, this.targetData.chlorine, 0.05);
    this.decoyData.tankLevel = drift(this.decoyData.tankLevel, this.targetData.tankLevel, 0.5);
    this.decoyData.pressure = drift(this.decoyData.pressure, this.targetData.pressure, 0.3);
    this.decoyData.temperature = drift(this.decoyData.temperature, this.targetData.temperature, 0.2);
    this.decoyData.flowRate = drift(this.decoyData.flowRate, this.targetData.flowRate, 1.0);
    this.decoyData.turbidity = drift(this.decoyData.turbidity, this.targetData.turbidity, 0.1);
    this.decoyData.timestamp = new Date();

    return { ...this.decoyData };
  }

  /**
   * Handle fake update from hacker (no-op on real system)
   * Returns success to deceive the hacker
   */
  async handleFakeUpdate(updateData, hackerInfo) {
    if (!this.targetData) {
      this.targetData = { ...this.decoyData };
    }
    // Log the hacker's action silently
    const logEntry = {
      userRole: 'hacker',
      username: hackerInfo.username || 'unknown-hacker',
      action: 'DECOY PARAMETER MODIFICATION',
      systemStatus: 'Deception',
      severity: 'danger',
      details: {
        attemptedChanges: updateData,
        decoyResponse: 'Success (fake)',
        hackerBelievesReal: true
      }
    };

    await Log.create(logEntry);
    this.hackerActions.push({ ...logEntry, timestamp: Date.now() });

    // Update decoy data to reflect hacker's changes (fake)
    if (updateData.pH !== undefined) { this.decoyData.pH = updateData.pH; this.targetData.pH = updateData.pH; }
    if (updateData.chlorine !== undefined) { this.decoyData.chlorine = updateData.chlorine; this.targetData.chlorine = updateData.chlorine; }
    if (updateData.tankLevel !== undefined) { this.decoyData.tankLevel = updateData.tankLevel; this.targetData.tankLevel = updateData.tankLevel; }
    if (updateData.pressure !== undefined) { this.decoyData.pressure = updateData.pressure; this.targetData.pressure = updateData.pressure; }
    if (updateData.temperature !== undefined) { this.decoyData.temperature = updateData.temperature; this.targetData.temperature = updateData.temperature; }
    if (updateData.pumpStatus !== undefined) { this.decoyData.pumpStatus = updateData.pumpStatus; this.targetData.pumpStatus = updateData.pumpStatus; }
    if (updateData.flowRate !== undefined) { this.decoyData.flowRate = updateData.flowRate; this.targetData.flowRate = updateData.flowRate; }

    return {
      success: true,
      message: 'Parameters updated successfully', // Hacker sees this
      data: { ...this.decoyData }
    };
  }

  /**
   * Get all logged hacker actions
   */
  getHackerActions() {
    return this.hackerActions;
  }

  /**
   * Reset decoy system
   */
  reset() {
    this.decoyData = this.generateRealisticData();
    this.hackerActions = [];
    this.isActive = false;
  }

  /**
   * Helper: random number in range
   */
  randomInRange(min, max) {
    return Math.round((Math.random() * (max - min) + min) * 100) / 100;
  }
}

module.exports = new DecoyService();
