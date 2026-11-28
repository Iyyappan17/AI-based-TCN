const mongoose = require('mongoose');
const EventEmitter = require('events');

// Shared event bus for real-time log streaming
const logEvents = new EventEmitter();
logEvents.setMaxListeners(20);

const logSchema = new mongoose.Schema({
  timestamp: {
    type: Date,
    default: Date.now
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  userRole: {
    type: String,
    enum: ['admin', 'operator', 'hacker', 'system', 'ai-engine'],
    required: true
  },
  username: {
    type: String,
    default: 'SYSTEM'
  },
  action: {
    type: String,
    required: true
  },
  systemStatus: {
    type: String,
    enum: ['Normal', 'Attack', 'SafeMode', 'Deception', 'Alert'],
    default: 'Normal'
  },
  details: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  ipAddress: {
    type: String,
    default: 'unknown'
  },
  severity: {
    type: String,
    enum: ['info', 'warning', 'critical', 'danger'],
    default: 'info'
  }
}, {
  timestamps: true
});

// Emit event after every new log is saved (for real-time streaming)
logSchema.post('save', function (doc) {
  logEvents.emit('new-log', doc.toObject());
});

// Index for efficient querying
logSchema.index({ timestamp: -1 });
logSchema.index({ userRole: 1, timestamp: -1 });
logSchema.index({ systemStatus: 1 });

const Log = mongoose.model('Log', logSchema);

module.exports = Log;
module.exports.logEvents = logEvents;
