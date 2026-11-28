const express = require('express');
const router = express.Router();
const alertService = require('../services/alertService');
const defenseService = require('../services/defenseService');
const { verifyToken, adminOnly } = require('../middleware/auth');

// Get active alert
router.get('/active', verifyToken, (req, res) => {
  const alert = alertService.getActiveAlert();
  const defense = defenseService.getStatus();
  res.json({ success: true, alert, defense });
});

// Admin acknowledges alert and activates safe mode
router.post('/acknowledge', verifyToken, adminOnly, async (req, res) => {
  try {
    const result = await alertService.adminAcknowledge(req.user.username);
    res.json({ success: true, ...result });
  } catch (err) {
    console.error('Acknowledge alert error:', err);
    res.status(500).json({ error: 'Failed to acknowledge alert' });
  }
});

// Admin activates safe mode manually
router.post('/safe-mode', verifyToken, adminOnly, async (req, res) => {
  try {
    const result = await defenseService.activateSafeMode('admin');
    res.json({ success: true, ...result });
  } catch (err) {
    console.error('Safe mode error:', err);
    res.status(500).json({ error: 'Failed to activate safe mode' });
  }
});

// Admin deactivates safe mode
router.post('/deactivate-safe-mode', verifyToken, adminOnly, async (req, res) => {
  try {
    const result = await defenseService.deactivateSafeMode();
    alertService.clearAlert();
    res.json({ success: true, ...result });
  } catch (err) {
    console.error('Deactivate safe mode error:', err);
    res.status(500).json({ error: 'Failed to deactivate safe mode' });
  }
});

module.exports = router;
