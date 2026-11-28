const mongoose = require('mongoose');

const scadaDataSchema = new mongoose.Schema({
  pH: {
    type: Number,
    default: 7.0,
    min: 0,
    max: 14
  },
  chlorine: {
    type: Number,
    default: 2.0,
    min: 0,
    max: 10
  },
  tankLevel: {
    type: Number,
    default: 65,
    min: 0,
    max: 100
  },
  pressure: {
    type: Number,
    default: 75,
    min: 0,
    max: 200
  },
  temperature: {
    type: Number,
    default: 25,
    min: 0,
    max: 100
  },
  pumpStatus: {
    type: Boolean,
    default: true
  },
  flowRate: {
    type: Number,
    default: 120,
    min: 0,
    max: 500
  },
  turbidity: {
    type: Number,
    default: 1.5,
    min: 0,
    max: 100
  },
  systemMode: {
    type: String,
    enum: ['Normal', 'SafeMode', 'Attack', 'Maintenance'],
    default: 'Normal'
  },
  modifiedBy: {
    type: String,
    default: 'system'
  },
  isDecoy: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

// Safe default values
scadaDataSchema.statics.getSafeDefaults = function() {
  return {
    pH: 7.0,
    chlorine: 2.0,
    tankLevel: 65,
    pressure: 75,
    temperature: 25,
    pumpStatus: false,
    flowRate: 120,
    turbidity: 1.5,
    systemMode: 'SafeMode'
  };
};

module.exports = mongoose.model('ScadaData', scadaDataSchema);
