const express = require('express');
const router = express.Router();
const logController = require('../controllers/logController');
const { verifyToken, adminOnly } = require('../middleware/auth');

// Get logs (admin only)
router.get('/', verifyToken, adminOnly, logController.getLogs);

// Clear logs (admin only)
router.delete('/clear', verifyToken, adminOnly, logController.clearLogs);

// Export logs as PDF (admin only) — supports token via query param for new-tab opens
router.get('/export/pdf', (req, res, next) => {
  if (req.query.token && !req.headers.authorization) {
    req.headers.authorization = `Bearer ${req.query.token}`;
  }
  next();
}, verifyToken, adminOnly, logController.exportPDF);

module.exports = router;
