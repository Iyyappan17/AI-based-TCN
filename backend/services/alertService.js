/**
 * Alert Service
 * Manages alert lifecycle, countdown timers, and auto-safe-mode
 */

const Log = require('../models/Log');
const defenseService = require('./defenseService');

class AlertService {
  constructor() {
    this.activeAlert = null;
    this.countdownTimer = null;
    this.COUNTDOWN_SECONDS = 30;
    this.io = null;
  }

  /**
   * Set Socket.io instance
   */
  setIO(io) {
    this.io = io;
  }

  /**
   * Create a new alert
   */
  async createAlert(anomalyResult) {
    // Don't create duplicate alerts
    if (this.activeAlert && !this.activeAlert.resolved) {
      return this.activeAlert;
    }

    this.activeAlert = {
      id: Date.now().toString(),
      timestamp: new Date(),
      severity: anomalyResult.severity,
      reasons: anomalyResult.reasons,
      confidence: anomalyResult.confidence,
      detectionMethod: anomalyResult.detectionMethod,
      resolved: false,
      resolvedBy: null,
      countdownStarted: true,
      secondsRemaining: this.COUNTDOWN_SECONDS
    };

    await Log.create({
      userRole: 'ai-engine',
      username: 'AI-ALERT-SYSTEM',
      action: 'CRITICAL ALERT CREATED',
      systemStatus: 'Alert',
      severity: 'critical',
      details: this.activeAlert
    });

    // Emit alert to admin and operator (NOT to hacker)
    if (this.io) {
      this.io.to('admin-room').emit('critical-alert', this.activeAlert);
      this.io.to('operator-room').emit('critical-alert', this.activeAlert);
    }

    // Start countdown
    this.startCountdown();

    // Simulate SMS notification
    this.sendSMSNotification(this.activeAlert);

    return this.activeAlert;
  }

  /**
   * Start 30-second countdown
   * If admin doesn't respond, AI takes over
   */
  startCountdown() {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
    }

    let secondsLeft = this.COUNTDOWN_SECONDS;

    this.countdownTimer = setInterval(async () => {
      secondsLeft--;

      if (this.activeAlert) {
        this.activeAlert.secondsRemaining = secondsLeft;
      }

      // Broadcast countdown tick
      if (this.io) {
        this.io.to('admin-room').emit('countdown-tick', { secondsRemaining: secondsLeft });
        this.io.to('operator-room').emit('countdown-tick', { secondsRemaining: secondsLeft });
      }

      // Timeout - AI takes control
      if (secondsLeft <= 0) {
        clearInterval(this.countdownTimer);
        this.countdownTimer = null;
        await this.autoSafeMode();
      }
    }, 1000);
  }

  /**
   * Admin acknowledges and activates safe mode
   */
  async adminAcknowledge(adminUsername) {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }

    if (this.activeAlert) {
      this.activeAlert.resolved = true;
      this.activeAlert.resolvedBy = adminUsername;
      this.activeAlert.resolvedAt = new Date();
    }

    // Activate safe mode
    await defenseService.activateSafeMode('admin', this.io);

    await Log.create({
      userRole: 'admin',
      username: adminUsername,
      action: 'ADMIN ACKNOWLEDGED ALERT - Safe Mode Activated',
      systemStatus: 'SafeMode',
      severity: 'info',
      details: { alert: this.activeAlert }
    });

    if (this.io) {
      this.io.to('admin-room').emit('alert-resolved', {
        resolvedBy: adminUsername,
        timestamp: new Date()
      });
      this.io.to('operator-room').emit('alert-resolved', {
        resolvedBy: adminUsername,
        timestamp: new Date()
      });
    }

    return { status: 'resolved', resolvedBy: adminUsername };
  }

  /**
   * Auto safe mode when countdown expires
   */
  async autoSafeMode() {
    if (this.activeAlert) {
      this.activeAlert.resolved = true;
      this.activeAlert.resolvedBy = 'AI-AUTO';
      this.activeAlert.resolvedAt = new Date();
    }

    await defenseService.activateSafeMode('AI-AUTO', this.io);

    await Log.create({
      userRole: 'ai-engine',
      username: 'AI-AUTO-DEFENSE',
      action: 'COUNTDOWN EXPIRED - AI Auto-Activated Safe Mode',
      systemStatus: 'SafeMode',
      severity: 'critical',
      details: { message: 'Admin did not respond within 30 seconds. AI took control.' }
    });

    if (this.io) {
      this.io.to('admin-room').emit('ai-auto-safe-mode', {
        message: 'AI Auto-Defense activated. Admin response timeout.',
        timestamp: new Date()
      });
      this.io.to('operator-room').emit('ai-auto-safe-mode', {
        message: 'AI Auto-Defense activated. System secured.',
        timestamp: new Date()
      });
    }

    console.log('🤖 AI AUTO-DEFENSE: Safe Mode activated after admin timeout.');
  }

  /**
   * Simulate SMS notification (Twilio mock)
   */
  sendSMSNotification(alert) {
    const smsMessage = `⚠️ SCADA ALERT: Water system anomaly detected.\nSeverity: ${alert.severity}\nReasons: ${alert.reasons.join('; ')}\nConfidence: ${(alert.confidence * 100).toFixed(1)}%\nImmediate action required.\n--- SCADA Smart Water System ---`;

    console.log('\n📩 ===== SIMULATED SMS NOTIFICATION =====');
    console.log(smsMessage);
    console.log('========================================\n');

    // Log SMS
    Log.create({
      userRole: 'system',
      username: 'SMS-SERVICE',
      action: 'SMS Notification Sent (Simulated)',
      systemStatus: 'Alert',
      severity: 'warning',
      details: { message: smsMessage }
    }).catch(err => console.error('SMS log error:', err));

    // Broadcast SMS to admin dashboard
    if (this.io) {
      this.io.to('admin-room').emit('sms-notification', {
        message: smsMessage,
        timestamp: new Date()
      });
    }
  }

  /**
   * Get active alert
   */
  getActiveAlert() {
    return this.activeAlert;
  }

  /**
   * Clear active alert
   */
  clearAlert() {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
    this.activeAlert = null;
  }

  /**
   * Emit hacker login alert to admin
   */
  emitHackerLoginAlert(hackerData) {
    if (this.io) {
      this.io.to('admin-room').emit('hacker-login-alert', {
        username: hackerData.username,
        userId: hackerData.userId,
        action: 'HACKER LOGIN DETECTED',
        timestamp: new Date().toISOString(),
        ip: hackerData.ip,
        message: 'Suspicious hacker activity detected'
      });

      // Also add to hacker activity list
      this.io.to('admin-room').emit('hacker-activity', {
        username: hackerData.username,
        action: 'Login Attempt',
        data: {
          ip: hackerData.ip,
          timestamp: new Date().toISOString()
        },
        timestamp: new Date()
      });
    }
  }
}

module.exports = new AlertService();
