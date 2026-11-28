/**
 * AI-Based Secure SCADA Smart Water System
 * Main Server Entry Point
 */

require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');
const net = require('net');

// Import routes
const authRoutes = require('./backend/routes/authRoutes');
const scadaRoutes = require('./backend/routes/scadaRoutes');
const alertRoutes = require('./backend/routes/alertRoutes');
const logRoutes = require('./backend/routes/logRoutes');
const decoyRoutes = require('./backend/routes/decoyRoutes');

// Import socket service
const { initializeSocket } = require('./backend/services/socketService');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE']
  }
});

// Middleware
app.use(cors());
app.use(helmet({
  contentSecurityPolicy: false, // Allow inline scripts for dashboard
  crossOriginEmbedderPolicy: false
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend files
app.use(express.static(path.join(__dirname, 'frontend')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/scada', scadaRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/logs', logRoutes);
app.use('/api/decoy', decoyRoutes);

// Root redirect
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'frontend', 'index.html'));
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', uptime: process.uptime(), timestamp: new Date() });
});

// Connect to MongoDB and start server
const BASE_PORT = parseInt(process.env.PORT, 10) || 3000;
const MAX_PORT_RETRIES = 10;
const { MongoMemoryServer } = require('mongodb-memory-server');
const seed = require('./backend/seed');

let mongoServer;

/**
 * Check if a port is available
 */
function isPortAvailable(port) {
  return new Promise((resolve) => {
    const tester = net.createServer()
      .once('error', () => resolve(false))
      .once('listening', () => {
        tester.close(() => resolve(true));
      })
      .listen(port);
  });
}

/**
 * Find the first available port starting from basePort
 */
async function findAvailablePort(basePort, maxRetries) {
  for (let i = 0; i < maxRetries; i++) {
    const port = basePort + i;
    if (await isPortAvailable(port)) {
      return port;
    }
    console.log(`⚠️  Port ${port} is already in use, trying ${port + 1}...`);
  }
  throw new Error(`No available port found in range ${basePort}-${basePort + maxRetries - 1}`);
}

async function startServer() {
  try {
    console.log('⏳ Starting in-memory MongoDB server...');
    mongoServer = await MongoMemoryServer.create();
    const MONGODB_URI = mongoServer.getUri();

    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to In-Memory MongoDB');

    // Auto-seed the database
    await seed.autoSeed();

    // Initialize Socket.io
    initializeSocket(io);
    console.log('🔌 Socket.io initialized');

    // Find an available port (avoids EADDRINUSE crash)
    const PORT = await findAvailablePort(BASE_PORT, MAX_PORT_RETRIES);

    server.listen(PORT, () => {
      console.log(`\n🚀 ====================================`);
      console.log(`   SCADA Smart Water System Running`);
      console.log(`   http://localhost:${PORT}`);
      console.log(`   ====================================`);
      console.log(`\n📊 Admin Dashboard:    http://localhost:${PORT}/pages/admin-login.html`);
      console.log(`⚙️  Operator Dashboard: http://localhost:${PORT}/pages/operator-login.html`);
      console.log(`🕵️  Hacker Entry:       http://localhost:${PORT}/pages/hacker-login.html`);
      console.log(`\n🛡️  D3 Defense System: ACTIVE`);
      console.log(`🤖 AI Engine: ONLINE`);
      console.log(`📡 Real-Time Socket: READY\n`);
    });

    // Handle server-level errors (fallback safety net)
    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.error(`❌ Port ${PORT} is already in use. Please stop the other process or set a different PORT in .env`);
      } else {
        console.error('❌ Server error:', err);
      }
      process.exit(1);
    });

  } catch (err) {
    console.error('❌ Server startup error:', err);
    process.exit(1);
  }
}

startServer();

// Graceful shutdown for both SIGINT (Ctrl+C) and SIGTERM
async function gracefulShutdown(signal) {
  console.log(`\n🛑 Received ${signal}. Shutting down gracefully...`);
  try {
    await mongoose.connection.close();
    if (mongoServer) {
      await mongoServer.stop();
    }
    server.close();
  } catch (err) {
    console.error('Error during shutdown:', err);
  }
  process.exit(0);
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

// Catch uncaught errors to prevent silent crashes
process.on('uncaughtException', (err) => {
  console.error('❌ Uncaught Exception:', err);
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  console.error('❌ Unhandled Rejection:', reason);
  process.exit(1);
});

module.exports = { app, server, io };
