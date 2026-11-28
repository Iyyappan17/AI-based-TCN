/**
 * Defense Service
 * Handles system lockdown, safe mode activation, and value restoration
 */

const ScadaData = require('../models/ScadaData');
const Log = require('../models/Log');

class DefenseService {
  constructor() {
    this.isLocked = false;
    this.isSafeMode = false;
    this.attackDetected = false;
    this.hackerSessions = new Map(); // Track hacker sessions for deception
    this.activeAlert = null;
  }

  /**
   * Activate defense when anomaly is detected
   */
  async activateDefense(anomalyResult, io) {
    this.attackDetected = true;

    await Log.create({
      userRole: 'ai-engine',
      username: 'D3-DEFENSE',
      action: 'DEFENSE ACTIVATED',
      systemStatus: 'Attack',
      severity: 'critical',
      details: {
        reasons: anomalyResult.reasons,
        confidence: anomalyResult.confidence,
        severity: anomalyResult.severity
      }
    });

    // Notify admin and operator dashboards
    if (io) {
      io.to('admin-room').emit('attack-detected', {
        timestamp: new Date(),
        severity: anomalyResult.severity,
        reasons: anomalyResult.reasons,
        confidence: anomalyResult.confidence
      });

      io.to('operator-room').emit('attack-detected', {
        timestamp: new Date(),
        severity: anomalyResult.severity,
        reasons: anomalyResult.reasons,
        confidence: anomalyResult.confidence
      });
    }

    return { status: 'defense-activated', anomaly: anomalyResult };
  }

  /**
   * Activate Safe Mode - lock system and restore safe values
   */
  async activateSafeMode(triggeredBy = 'system', io = null) {
    this.isSafeMode = true;
    this.isLocked = true;

    const safeDefaults = ScadaData.getSafeDefaults();
    
    // Update real SCADA data to safe values
    await ScadaData.findOneAndUpdate(
      { isDecoy: false },
      { ...safeDefaults, modifiedBy: `SafeMode-${triggeredBy}` },
      { upsert: true, new: true }
    );

    await Log.create({
      userRole: triggeredBy === 'admin' ? 'admin' : 'ai-engine',
      username: triggeredBy,
      action: 'SAFE MODE ACTIVATED',
      systemStatus: 'SafeMode',
      severity: 'critical',
      details: { safeValues: safeDefaults, triggeredBy }
    });

    // Broadcast safe mode to all (except hacker)
    if (io) {
      const safeData = await ScadaData.findOne({ isDecoy: false });
      io.to('admin-room').emit('safe-mode-activated', {
        triggeredBy,
        timestamp: new Date(),
        safeData
      });
      io.to('operator-room').emit('safe-mode-activated', {
        triggeredBy,
        timestamp: new Date(),
        safeData
      });
    }

    return { status: 'safe-mode-active', safeValues: safeDefaults };
  }

  /**
   * Deactivate Safe Mode and return to normal
   */
  async deactivateSafeMode(io = null) {
    this.isSafeMode = false;
    this.isLocked = false;
    this.attackDetected = false;

    await ScadaData.findOneAndUpdate(
      { isDecoy: false },
      { systemMode: 'Normal' }
    );

    await Log.create({
      userRole: 'admin',
      username: 'ADMIN',
      action: 'SAFE MODE DEACTIVATED - Normal operations resumed',
      systemStatus: 'Normal',
      severity: 'info'
    });

    if (io) {
      io.to('admin-room').emit('safe-mode-deactivated', { timestamp: new Date() });
      io.to('operator-room').emit('safe-mode-deactivated', { timestamp: new Date() });
    }

    return { status: 'normal-mode' };
  }

  /**
   * Register a hacker session for deception tracking
   */
  registerHackerSession(socketId, userId) {
    this.hackerSessions.set(socketId, {
      userId,
      startTime: Date.now(),
      redirectedToDecoy: false,
      actions: []
    });
  }

  /**
   * Mark hacker as redirected to decoy
   */
  redirectToDecoy(socketId) {
    const session = this.hackerSessions.get(socketId);
    if (session) {
      session.redirectedToDecoy = true;
      session.redirectTime = Date.now();
    }
  }

  /**
   * Log hacker action in decoy
   */
  logHackerAction(socketId, action) {
    const session = this.hackerSessions.get(socketId);
    if (session) {
      session.actions.push({
        action,
        timestamp: Date.now()
      });
    }
  }

  /**
   * Get defense status
   */
  getStatus() {
    return {
      isLocked: this.isLocked,
      isSafeMode: this.isSafeMode,
      attackDetected: this.attackDetected,
      activeHackerSessions: this.hackerSessions.size,
      activeAlert: this.activeAlert
    };
  }

  /**
   * Reset defense state
   */
  reset() {
    this.isLocked = false;
    this.isSafeMode = false;
    this.attackDetected = false;
    this.activeAlert = null;
  }
}

module.exports = new DefenseService();
