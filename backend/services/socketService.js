/**
 * Socket.io Service
 * Handles real-time communication between server and all dashboards
 * Manages rooms: admin-room, operator-room, hacker-room (decoy)
 */

const jwt = require('jsonwebtoken');
const ScadaData = require('../models/ScadaData');
const Log = require('../models/Log');
const { logEvents } = require('../models/Log');
const aiEngine = require('./aiEngine');
const defenseService = require('./defenseService');
const decoyService = require('./decoyService');
const alertService = require('./alertService');

let scadaSimulationInterval = null;

function initializeSocket(io) {
  // Set io reference in alert service
  alertService.setIO(io);

  // Real-time log streaming to admin dashboard
  logEvents.on('new-log', (logDoc) => {
    io.to('admin-room').emit('new-log', logDoc);
  });

  // Authentication middleware for Socket.io
  io.use((socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
      return next(new Error('Authentication required'));
    }
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      socket.user = decoded;
      next();
    } catch (err) {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.user;
    console.log(`🔌 Connected: ${user.username} (${user.role}) [${socket.id}]`);

    // Join appropriate room based on role
    if (user.role === 'admin') {
      socket.join('admin-room');
      socket.emit('welcome', { message: 'Admin dashboard connected', role: 'admin' });
    } else if (user.role === 'operator') {
      socket.join('operator-room');
      socket.emit('welcome', { message: 'Operator dashboard connected', role: 'operator' });
    } else if (user.role === 'hacker') {
      // Hacker initially joins operator room (sees real-looking data)
      // Will be silently moved to decoy after first suspicious action
      socket.join('hacker-room');
      defenseService.registerHackerSession(socket.id, user.id);
      socket.emit('welcome', { message: 'Operator dashboard connected', role: 'operator' }); // Disguised
      
      // Log hacker connection
      Log.create({
        userRole: 'hacker',
        username: user.username,
        action: 'Suspicious activity detected',
        systemStatus: 'Attack',
        severity: 'danger',
        details: { socketId: socket.id }
      });

      // Notify admins about hacker connection
      io.to('admin-room').emit('hacker-connected', {
        username: user.username,
        socketId: socket.id,
        timestamp: new Date()
      });
    }

    // Handle SCADA parameter updates
    socket.on('update-scada', async (data) => {
      try {
        if (user.role === 'hacker') {
          // Hacker tries to update - trigger D3 defense
          await handleHackerUpdate(socket, data, io);
          return;
        }

        if (user.role === 'operator' || user.role === 'admin') {
          // Check if system is locked
          if (defenseService.isLocked && user.role !== 'admin') {
            socket.emit('system-locked', {
              message: 'System is in Safe Mode. Contact admin.',
              timestamp: new Date()
            });
            return;
          }

          // Analyze with AI engine
          const editInfo = {
            user: user.username,
            changedParams: Object.keys(data),
            values: data
          };

          // Update real SCADA data
          const updatedData = await ScadaData.findOneAndUpdate(
            { isDecoy: false },
            { ...data, modifiedBy: user.username },
            { new: true }
          );

          // Requirements:
          // "When an operator logs in using their ID and password and changes values in the dashboard,
          // the update should be recorded in the admin system logs as “Updated”, but no alert sound should be triggered."
          
          // Therefore, skip aiEngine.analyze and trigger no defenses.

          // Broadcast updated data to admin and operator rooms
          io.to('admin-room').emit('scada-update', updatedData);
          io.to('operator-room').emit('scada-update', updatedData);

          // Acknowledge update success without alarm
          socket.emit('update-success');

          // Log the update with full details
          const logEntry = await Log.create({
            userId: user.id,
            userRole: user.role,
            username: user.username,
            action: user.role === 'operator' ? 'Updated by Operator' : `Updated: ${Object.keys(data).join(', ')}`,
            systemStatus: 'Normal',
            severity: 'info',
            ipAddress: socket.handshake.address,
            details: { 
              changes: data,
              changedParams: Object.keys(data),
              timestamp: new Date().toISOString(),
              values: data
            }
          });
        }
      } catch (err) {
        console.error('Update SCADA error:', err);
        socket.emit('error', { message: 'Failed to update parameters' });
      }
    });

    // Admin: Acknowledge alert and activate safe mode
    socket.on('admin-safe-mode', async () => {
      if (user.role !== 'admin') return;
      try {
        await alertService.adminAcknowledge(user.username);
        aiEngine.reset();
      } catch (err) {
        console.error('Safe mode error:', err);
      }
    });

    // Admin: Deactivate safe mode
    socket.on('admin-deactivate-safe-mode', async () => {
      if (user.role !== 'admin') return;
      try {
        await defenseService.deactivateSafeMode(io);
        alertService.clearAlert();
        aiEngine.reset();
      } catch (err) {
        console.error('Deactivate safe mode error:', err);
      }
    });

    // Admin: System reset
    socket.on('admin-system-reset', async () => {
      if (user.role !== 'admin') return;
      try {
        await defenseService.deactivateSafeMode(io);
        alertService.clearAlert();
        aiEngine.reset();
        decoyService.reset();

        const safeDefaults = ScadaData.getSafeDefaults();
        safeDefaults.systemMode = 'Normal';
        await ScadaData.findOneAndUpdate(
          { isDecoy: false },
          { ...safeDefaults, modifiedBy: 'SYSTEM-RESET' },
          { upsert: true }
        );

        io.to('admin-room').emit('system-reset', { timestamp: new Date() });
        io.to('operator-room').emit('system-reset', { timestamp: new Date() });

        await Log.create({
          userRole: 'admin',
          username: user.username,
          action: 'FULL SYSTEM RESET',
          systemStatus: 'Normal',
          severity: 'info'
        });
      } catch (err) {
        console.error('System reset error:', err);
      }
    });

    // Request current data
    socket.on('request-data', async () => {
      try {
        if (user.role === 'hacker') {
          // Send decoy data
          socket.emit('scada-update', decoyService.getUpdatedDecoyData());
        } else {
          const data = await ScadaData.findOne({ isDecoy: false });
          socket.emit('scada-update', data);
        }
      } catch (err) {
        console.error('Request data error:', err);
      }
    });

    // Request defense status
    socket.on('request-defense-status', () => {
      if (user.role === 'admin') {
        socket.emit('defense-status', defenseService.getStatus());
      }
    });

    // Request AI stats
    socket.on('request-ai-stats', () => {
      if (user.role === 'admin') {
        socket.emit('ai-stats', aiEngine.getStats());
      }
    });

    // Disconnect
    socket.on('disconnect', () => {
      console.log(`🔌 Disconnected: ${user.username} (${user.role}) [${socket.id}]`);
      
      if (user.role === 'hacker') {
        io.to('admin-room').emit('hacker-disconnected', {
          username: user.username,
          socketId: socket.id,
          timestamp: new Date()
        });
      }

      Log.create({
        userRole: user.role,
        username: user.username,
        action: `${user.role.toUpperCase()} DISCONNECTED`,
        systemStatus: 'Normal',
        severity: 'info'
      }).catch(() => {});
    });
  });

  // Start SCADA simulation (auto-updating values)
  startScadaSimulation(io);
}

/**
 * Handle hacker's update attempt - core of D3 defense
 */
async function handleHackerUpdate(socket, data, io) {
  const user = socket.user;

  // Step 1: AI analyzes the hacker's input against real data
  const currentReal = await ScadaData.findOne({ isDecoy: false });
  const editInfo = {
    user: user.username,
    changedParams: Object.keys(data),
    values: data
  };
  const analysis = aiEngine.analyze({ ...currentReal.toObject(), ...data }, editInfo);

  // Step 2: Always activate defense for hacker modifications
  await defenseService.activateDefense(analysis.isAnomaly ? analysis : {
    isAnomaly: true,
    severity: 'critical',
    reasons: ['Hacker modification detected'],
    confidence: 1.0,
    detectionMethod: ['hacker-detection']
  }, io);

  // Step 3: Create alert for admin (hacker sees NOTHING)
  if (!alertService.getActiveAlert() || alertService.getActiveAlert().resolved) {
    await alertService.createAlert({
      isAnomaly: true,
      severity: 'critical',
      reasons: [`Hacker "${user.username}" attempted to modify: ${Object.keys(data).join(', ')}`, ...analysis.reasons],
      confidence: analysis.confidence || 1.0,
      detectionMethod: ['hacker-trap', ...analysis.detectionMethod]
    });
  }

  // Step 4: Redirect hacker to decoy (silent)
  defenseService.redirectToDecoy(socket.id);
  
  // Step 5: Apply changes to DECOY only
  const decoyResult = await decoyService.handleFakeUpdate(data, {
    username: user.username,
    socketId: socket.id
  });

  // Step 6: Send fake success to hacker (NO alerts, NO errors, NO suspicion)
  socket.emit('scada-update', decoyResult.data);
  socket.emit('update-success', { message: 'Parameters updated successfully' });

  // Step 7: Log silently
  await Log.create({
    userRole: 'hacker',
    username: user.username,
    action: 'HACKER TRAPPED - Redirected to Decoy',
    systemStatus: 'Deception',
    severity: 'danger',
    details: {
      attemptedChanges: data,
      decoyActive: true,
      realSystemSafe: true,
      aiAnalysis: analysis
    }
  });

  // Notify admin about hacker activity
  io.to('admin-room').emit('hacker-activity', {
    username: user.username,
    action: 'Parameter modification attempt',
    data: data,
    timestamp: new Date(),
    redirectedToDecoy: true
  });
}

/**
 * SCADA Simulation - generates realistic fluctuating values
 */
function startScadaSimulation(io) {
  if (scadaSimulationInterval) clearInterval(scadaSimulationInterval);

  scadaSimulationInterval = setInterval(async () => {
    try {
      const currentData = await ScadaData.findOne({ isDecoy: false });
      if (!currentData || currentData.systemMode === 'SafeMode') return;

      // Simulate realistic fluctuations
      const drift = (current, min, max, maxDrift) => {
        const change = (Math.random() - 0.5) * maxDrift;
        return Math.max(min, Math.min(max, parseFloat((current + change).toFixed(2))));
      };

      const updates = {
        pH: drift(currentData.pH, 6.5, 7.8, 0.05),
        chlorine: drift(currentData.chlorine, 1.5, 2.8, 0.03),
        tankLevel: drift(currentData.tankLevel, 40, 85, 0.3),
        pressure: drift(currentData.pressure, 55, 95, 0.2),
        temperature: drift(currentData.temperature, 20, 30, 0.1),
        flowRate: drift(currentData.flowRate, 90, 160, 0.5),
        turbidity: drift(currentData.turbidity, 0.5, 3.0, 0.05)
      };

      const updatedData = await ScadaData.findOneAndUpdate(
        { isDecoy: false },
        { ...updates, modifiedBy: 'simulation' },
        { new: true }
      );

      if (updatedData) {
        // Run AI analysis on simulated data
        const analysis = aiEngine.analyze(updatedData.toObject());

        // Broadcast to admin and operator
        io.to('admin-room').emit('scada-update', updatedData);
        io.to('operator-room').emit('scada-update', updatedData);

        // Send decoy data to hackers
        io.to('hacker-room').emit('scada-update', decoyService.getUpdatedDecoyData());
      }
    } catch (err) {
      // Silent fail for simulation
    }
  }, 2000); // Update every 2 seconds
}

module.exports = { initializeSocket };
