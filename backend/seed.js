/**
 * Database Seed Script
 * Creates default users and initial SCADA data
 */

require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const ScadaData = require('./models/ScadaData');
const Log = require('./models/Log');

async function seed() {
  try {
    // Rely on existing mongoose connection from server.js
    console.log('📦 Connected to MongoDB');

    // Clear existing data
    await User.deleteMany({});
    await ScadaData.deleteMany({});
    console.log('🗑  Cleared existing data');

    // Create Admin user
    const admin = await User.create({
      username: 'admin',
      password: 'admin123',
      role: 'admin'
    });
    console.log(`✅ Admin created: ${admin.username} / admin123`);

    // Create Operator user
    const operator = await User.create({
      username: 'operator',
      password: 'oper123',
      role: 'operator'
    });
    console.log(`✅ Operator created: ${operator.username} / oper123`);

    // Create Hacker user
    const hacker = await User.create({
      username: 'hacker',
      password: 'ScadaHack2026!',
      role: 'hacker'
    });
    console.log(`✅ Hacker created: ${hacker.username} / ScadaHack2026!`);

    // Initialize SCADA data with safe defaults
    const scadaData = await ScadaData.create({
      pH: 7.0,
      chlorine: 2.0,
      tankLevel: 65,
      pressure: 75,
      temperature: 25,
      pumpStatus: true,
      flowRate: 120,
      turbidity: 1.5,
      systemMode: 'Normal',
      isDecoy: false,
      modifiedBy: 'system-seed'
    });
    console.log('✅ SCADA data initialized with safe defaults');

    // Create initial log
    await Log.create({
      userRole: 'system',
      username: 'SEED',
      action: 'System initialized with default configuration',
      systemStatus: 'Normal',
      severity: 'info',
      details: { users: ['admin', 'operator', 'hacker'], scadaDefaults: true }
    });
    console.log('✅ Initial log created');

    console.log('\n🚀 Seed completed successfully!');
    console.log('\n--- Login Credentials ---');
    console.log('Admin:    admin / admin123');
    console.log('Operator: operator / oper123');
    console.log('Hacker:   hacker / ScadaHack2026! (via /pages/hacker-login.html)');

  } catch (err) {
    console.error('❌ Seed error:', err);
    throw err;
  }
}

module.exports = { autoSeed: seed };
