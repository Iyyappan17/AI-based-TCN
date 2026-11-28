const ScadaData = require('../models/ScadaData');
const Log = require('../models/Log');
const aiEngine = require('../services/aiEngine');
const defenseService = require('../services/defenseService');

// Get current SCADA data
exports.getData = async (req, res) => {
  try {
    let data = await ScadaData.findOne({ isDecoy: false });
    if (!data) {
      data = await ScadaData.create({
        ...ScadaData.getSafeDefaults(),
        systemMode: 'Normal',
        isDecoy: false,
        modifiedBy: 'system-init'
      });
    }
    res.json({ success: true, data });
  } catch (err) {
    console.error('Get SCADA data error:', err);
    res.status(500).json({ error: 'Failed to fetch SCADA data' });
  }
};

// Update SCADA parameters
exports.updateData = async (req, res) => {
  try {
    const allowedFields = ['pH', 'chlorine', 'tankLevel', 'pressure', 'temperature', 'pumpStatus', 'flowRate', 'turbidity'];
    const updates = {};
    
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No valid parameters to update' });
    }

    // Check if system is locked
    if (defenseService.isLocked && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'System is in Safe Mode. Contact administrator.' });
    }

    updates.modifiedBy = req.user.username;

    const data = await ScadaData.findOneAndUpdate(
      { isDecoy: false },
      updates,
      { new: true }
    );

    // AI analysis
    const editInfo = {
      user: req.user.username,
      changedParams: Object.keys(updates),
      values: updates
    };
    const analysis = aiEngine.analyze(data.toObject(), editInfo);

    await Log.create({
      userRole: req.user.role,
      username: req.user.username,
      action: `Parameters updated: ${Object.keys(updates).join(', ')}`,
      systemStatus: analysis.isAnomaly ? 'Attack' : 'Normal',
      severity: analysis.isAnomaly ? 'warning' : 'info',
      details: { updates, analysis }
    });

    res.json({ success: true, data, analysis });
  } catch (err) {
    console.error('Update SCADA data error:', err);
    res.status(500).json({ error: 'Failed to update SCADA data' });
  }
};

// Reset to safe mode values
exports.resetToSafe = async (req, res) => {
  try {
    const safeDefaults = ScadaData.getSafeDefaults();
    const data = await ScadaData.findOneAndUpdate(
      { isDecoy: false },
      { ...safeDefaults, modifiedBy: req.user.username },
      { new: true, upsert: true }
    );

    await Log.create({
      userRole: 'admin',
      username: req.user.username,
      action: 'SYSTEM RESET TO SAFE VALUES',
      systemStatus: 'SafeMode',
      severity: 'info',
      details: { safeValues: safeDefaults }
    });

    res.json({ success: true, data, message: 'System reset to safe values' });
  } catch (err) {
    console.error('Reset error:', err);
    res.status(500).json({ error: 'Failed to reset system' });
  }
};

// Get defense status
exports.getDefenseStatus = async (req, res) => {
  try {
    const status = defenseService.getStatus();
    const aiStats = aiEngine.getStats();
    res.json({ success: true, defense: status, ai: aiStats });
  } catch (err) {
    res.status(500).json({ error: 'Failed to get defense status' });
  }
};
