const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');
const authController = require('../controllers/authController');

// Rate limiting for login endpoints (brute-force protection)
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // Max 10 attempts per window
  message: { error: 'Too many login attempts. Please try again after 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false
});

// Admin login
router.post('/admin-login', loginLimiter, authController.adminLogin);

// Operator login
router.post('/operator-login', loginLimiter, authController.operatorLogin);

// Hacker login (hidden endpoint)
router.post('/hacker-login', loginLimiter, authController.hackerLogin);

// Verify token
router.get('/verify', authController.verifyTokenEndpoint);

module.exports = router;
