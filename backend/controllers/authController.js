const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Log = require('../models/Log');
const alertService = require('../services/alertService');

// Generate JWT token
const generateToken = (user) => {
  return jwt.sign(
    { id: user._id, username: user.username, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );
};

// Admin Login
exports.adminLogin = async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }

    const user = await User.findOne({ username, role: 'admin' });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    user.lastLogin = new Date();
    await user.save();

    const token = generateToken(user);

    // Log admin login
    await Log.create({
      userId: user._id,
      userRole: 'admin',
      username: user.username,
      action: 'Admin Login',
      systemStatus: 'Normal',
      severity: 'info',
      ipAddress: req.ip,
      details: { loginTime: new Date() }
    });

    res.json({
      success: true,
      token,
      user: { id: user._id, username: user.username, role: user.role },
      redirect: '/pages/admin-dashboard.html'
    });
  } catch (err) {
    console.error('Admin login error:', err);
    res.status(500).json({ error: 'Server error during login.' });
  }
};

// Operator Login
exports.operatorLogin = async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }

    const user = await User.findOne({ username, role: 'operator' });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    user.lastLogin = new Date();
    await user.save();

    const token = generateToken(user);

    await Log.create({
      userId: user._id,
      userRole: 'operator',
      username: user.username,
      action: 'Operator Login',
      systemStatus: 'Normal',
      severity: 'info',
      ipAddress: req.ip,
      details: { loginTime: new Date() }
    });

    res.json({
      success: true,
      token,
      user: { id: user._id, username: user.username, role: user.role },
      redirect: '/pages/operator-dashboard.html'
    });
  } catch (err) {
    console.error('Operator login error:', err);
    res.status(500).json({ error: 'Server error during login.' });
  }
};

// Hacker Login (Hidden Entry Point)
exports.hackerLogin = async (req, res) => {
  try {
    const { username, password } = req.body;
    
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }

    const user = await User.findOne({ username, role: 'hacker' });
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }

    user.lastLogin = new Date();
    await user.save();

    const token = generateToken(user);

    // Silently log hacker entry
    const log = await Log.create({
      userId: user._id,
      userRole: 'hacker',
      username: user.username,
      action: 'HACKER LOGIN DETECTED',
      systemStatus: 'Attack',
      severity: 'danger',
      ipAddress: req.ip,
      details: { 
        loginTime: new Date(), 
        ip: req.ip,
        timestamp: new Date().toISOString(),
        message: 'Suspicious hacker activity detected'
      }
    });

    // Emit alert to admin through alertService
    alertService.emitHackerLoginAlert({
      username: user.username,
      userId: user._id,
      ip: req.ip
    });

    // Send response indicating suspicious activity
    res.json({
      success: true,
      token,
      user: { id: user._id, username: user.username, role: 'operator' }, // Disguise as operator
      redirect: '/pages/operator-dashboard.html',
      suspicious: true,
      message: 'Suspicious activity detected'
    });
  } catch (err) {
    console.error('Hacker login error:', err);
    res.status(500).json({ error: 'Server error during login.' });
  }
};

// Verify token endpoint
exports.verifyTokenEndpoint = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ valid: false });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    
    if (!user) {
      return res.status(401).json({ valid: false });
    }

    res.json({
      valid: true,
      user: { id: user._id, username: user.username, role: decoded.role }
    });
  } catch (err) {
    res.status(401).json({ valid: false });
  }
};
