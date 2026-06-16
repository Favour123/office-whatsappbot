const reportService = require('../services/report.service');

async function daily(req, res) {
  const report = await reportService.getDailyReport(req.query.date);
  res.json({ data: report });
}

async function weekly(req, res) {
  const report = await reportService.getWeeklyReport(req.query.date);
  res.json({ data: report });
}

async function monthly(req, res) {
  const report = await reportService.getMonthlyReport(req.query.date);
  res.json({ data: report });
}

async function dashboard(req, res) {
  const summary = await reportService.getDashboardSummary();
  res.json({ data: summary });
}

async function exportCsv(req, res) {
  const { period = 'monthly', date } = req.query;
  const { start, end } = reportService.getDateRange(period, date ? new Date(date) : new Date());
  const visitors = await reportService.getVisitorsForExport(start, end);
  const csv = reportService.visitorsToCsv(visitors);

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename=visitors-${period}-${start.toISOString().slice(0, 10)}.csv`);
  res.send(csv);
}

async function exportExcel(req, res) {
  const { period = 'monthly', date } = req.query;
  const { start, end } = reportService.getDateRange(period, date ? new Date(date) : new Date());
  const visitors = await reportService.getVisitorsForExport(start, end);
  const workbook = await reportService.visitorsToExcel(visitors, `${period}-report`);

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename=visitors-${period}-${start.toISOString().slice(0, 10)}.xlsx`);

  await workbook.xlsx.write(res);
  res.end();
}

module.exports = { daily, weekly, monthly, dashboard, exportCsv, exportExcel };
