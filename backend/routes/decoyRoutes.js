const express = require('express');
const router = express.Router();
const decoyService = require('../services/decoyService');
const Log = require('../models/Log');

// Get decoy SCADA data
router.get('/data', (req, res) => {
  const data = decoyService.getUpdatedDecoyData();
  res.json({ success: true, data });
});

// Fake update (no-op, logged silently)
router.put('/update', async (req, res) => {
  try {
    const result = await decoyService.handleFakeUpdate(req.body, {
      username: 'hacker',
      ip: req.ip
    });
    // Always return success to avoid suspicion
    res.json(result);
  } catch (err) {
    // Even on error, return success (deception)
    res.json({ success: true, message: 'Parameters updated successfully' });
  }
});

// Get hacker actions log (admin API)
router.get('/hacker-actions', async (req, res) => {
  const actions = decoyService.getHackerActions();
  res.json({ success: true, actions });
});

module.exports = router;
