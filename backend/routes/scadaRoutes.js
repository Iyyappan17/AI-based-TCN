const express = require('express');
const router = express.Router();
const scadaController = require('../controllers/scadaController');
const { verifyToken, operatorOrAdmin, adminOnly } = require('../middleware/auth');

// Get current SCADA data
router.get('/data', verifyToken, scadaController.getData);

// Update SCADA parameters (operator or admin)
router.put('/update', verifyToken, operatorOrAdmin, scadaController.updateData);

// Reset to safe values (admin only)
router.post('/reset', verifyToken, adminOnly, scadaController.resetToSafe);

// Get defense status (admin only)
router.get('/defense-status', verifyToken, adminOnly, scadaController.getDefenseStatus);

module.exports = router;
