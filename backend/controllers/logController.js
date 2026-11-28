const Log = require('../models/Log');
const PDFDocument = require('pdfkit');

// Get all logs with optional filters
exports.getLogs = async (req, res) => {
  try {
    const { role, status, severity, limit = 100, page = 1 } = req.query;
    const filter = {};
    
    if (role) filter.userRole = role;
    if (status) filter.systemStatus = status;
    if (severity) filter.severity = severity;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const logs = await Log.find(filter)
      .sort({ timestamp: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Log.countDocuments(filter);

    res.json({
      success: true,
      logs,
      pagination: {
        total,
        page: parseInt(page),
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (err) {
    console.error('Get logs error:', err);
    res.status(500).json({ error: 'Failed to fetch logs' });
  }
};

// Clear all logs (admin only)
exports.clearLogs = async (req, res) => {
  try {
    await Log.deleteMany({});
    
    await Log.create({
      userRole: 'admin',
      username: req.user.username,
      action: 'ALL LOGS CLEARED',
      systemStatus: 'Normal',
      severity: 'warning'
    });

    res.json({ success: true, message: 'All logs cleared' });
  } catch (err) {
    console.error('Clear logs error:', err);
    res.status(500).json({ error: 'Failed to clear logs' });
  }
};

// Export logs as PDF
exports.exportPDF = async (req, res) => {
  try {
    const logs = await Log.find({}).sort({ timestamp: -1 }).limit(500);

    const doc = new PDFDocument({ margin: 40, size: 'A4' });
    
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=scada_logs_report.pdf');
    doc.pipe(res);

    // Title
    doc.fontSize(20).font('Helvetica-Bold')
      .text('SCADA Smart Water System - Security Logs Report', { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(10).font('Helvetica')
      .text(`Generated: ${new Date().toLocaleString()}`, { align: 'center' });
    doc.text(`Total Records: ${logs.length}`, { align: 'center' });
    doc.moveDown(1);

    // Horizontal line
    doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke();
    doc.moveDown(0.5);

    // Log entries
    for (const log of logs) {
      if (doc.y > 700) {
        doc.addPage();
      }

      const severityColors = {
        info: '#3498db',
        warning: '#f39c12',
        critical: '#e74c3c',
        danger: '#c0392b'
      };

      doc.fontSize(9).font('Helvetica-Bold')
        .fillColor(severityColors[log.severity] || '#333')
        .text(`[${log.severity?.toUpperCase()}] ${log.action}`, 40, doc.y, { width: 515 });
      
      doc.fontSize(8).font('Helvetica').fillColor('#555')
        .text(`  Time: ${new Date(log.timestamp).toLocaleString()} | Role: ${log.userRole} | User: ${log.username} | Status: ${log.systemStatus}`, { width: 515 });
      
      if (log.details && Object.keys(log.details).length > 0) {
        doc.fontSize(7).fillColor('#777')
          .text(`  Details: ${JSON.stringify(log.details).substring(0, 200)}`, { width: 515 });
      }

      doc.moveDown(0.3);
      doc.moveTo(40, doc.y).lineTo(555, doc.y).strokeColor('#ddd').stroke();
      doc.moveDown(0.3);
    }

    // Footer
    doc.moveDown(2);
    doc.fontSize(8).fillColor('#999')
      .text('AI-Based Secure SCADA Smart Water System with D3 Cyber Defense', { align: 'center' });
    doc.text('Confidential - For Authorized Personnel Only', { align: 'center' });

    doc.end();
  } catch (err) {
    console.error('PDF export error:', err);
    res.status(500).json({ error: 'Failed to export PDF' });
  }
};
