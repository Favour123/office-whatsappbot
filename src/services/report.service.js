const ExcelJS = require('exceljs');
const VisitorRequest = require('../models/VisitorRequest');
const { REQUEST_STATUS } = require('../utils/constants');

function getDateRange(period, referenceDate = new Date()) {
  const end = new Date(referenceDate);
  end.setHours(23, 59, 59, 999);

  const start = new Date(referenceDate);
  start.setHours(0, 0, 0, 0);

  if (period === 'daily') {
    return { start, end };
  }

  if (period === 'weekly') {
    const day = start.getDay();
    const diff = day === 0 ? 6 : day - 1;
    start.setDate(start.getDate() - diff);
    return { start, end };
  }

  if (period === 'monthly') {
    start.setDate(1);
    end.setMonth(end.getMonth() + 1, 0);
    end.setHours(23, 59, 59, 999);
    return { start, end };
  }

  throw new Error('Invalid period. Use daily, weekly, or monthly.');
}

async function aggregateStats(start, end) {
  const match = { createdAt: { $gte: start, $lte: end } };

  const [total, approved, rejected, waiting, rescheduled, pending, withAppointment] = await Promise.all([
    VisitorRequest.countDocuments(match),
    VisitorRequest.countDocuments({ ...match, requestStatus: REQUEST_STATUS.APPROVED }),
    VisitorRequest.countDocuments({ ...match, requestStatus: REQUEST_STATUS.REJECTED }),
    VisitorRequest.countDocuments({ ...match, requestStatus: REQUEST_STATUS.WAITING }),
    VisitorRequest.countDocuments({ ...match, requestStatus: REQUEST_STATUS.RESCHEDULED }),
    VisitorRequest.countDocuments({ ...match, requestStatus: REQUEST_STATUS.PENDING_REVIEW }),
    VisitorRequest.countDocuments({ ...match, appointmentStatus: true }),
  ]);

  const approvalRate = total > 0 ? Math.round((approved / total) * 10000) / 100 : 0;

  return {
    totalVisitors: total,
    approved,
    rejected,
    waiting,
    rescheduled,
    pendingReview: pending,
    withAppointment,
    withoutAppointment: total - withAppointment,
    approvalRate,
    periodStart: start,
    periodEnd: end,
  };
}

async function getDailyReport(date) {
  const { start, end } = getDateRange('daily', date ? new Date(date) : new Date());
  return aggregateStats(start, end);
}

async function getWeeklyReport(date) {
  const { start, end } = getDateRange('weekly', date ? new Date(date) : new Date());
  return aggregateStats(start, end);
}

async function getMonthlyReport(date) {
  const ref = date ? new Date(date) : new Date();
  const { start, end } = getDateRange('monthly', ref);
  const stats = await aggregateStats(start, end);

  const dailyBreakdown = await VisitorRequest.aggregate([
    { $match: { createdAt: { $gte: start, $lte: end } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        count: { $sum: 1 },
        approved: {
          $sum: { $cond: [{ $eq: ['$requestStatus', REQUEST_STATUS.APPROVED] }, 1, 0] },
        },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  return { ...stats, dailyBreakdown, trends: dailyBreakdown };
}

async function getDashboardSummary() {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  monthStart.setHours(0, 0, 0, 0);

  const [monthlyStats, pendingCount, dailyBreakdown] = await Promise.all([
    aggregateStats(monthStart, now),
    VisitorRequest.countDocuments({ requestStatus: REQUEST_STATUS.PENDING_REVIEW }),
    VisitorRequest.aggregate([
      { $match: { createdAt: { $gte: monthStart, $lte: now } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          count: { $sum: 1 },
          approved: {
            $sum: { $cond: [{ $eq: ['$requestStatus', REQUEST_STATUS.APPROVED] }, 1, 0] },
          },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  return {
    totalVisitors: monthlyStats.totalVisitors,
    approvedVisitors: monthlyStats.approved,
    rejectedVisitors: monthlyStats.rejected,
    waitingRequests: monthlyStats.waiting + pendingCount,
    pendingReview: pendingCount,
    monthlyTrends: dailyBreakdown,
    approvalRate: monthlyStats.approvalRate,
  };
}

async function getVisitorsForExport(start, end) {
  return VisitorRequest.find({ createdAt: { $gte: start, $lte: end } })
    .sort({ createdAt: -1 })
    .populate('reviewedBy', 'name email');
}

function visitorsToCsv(visitors) {
  const headers = [
    'Visitor ID',
    'Full Name',
    'Phone Number',
    'Organization',
    'Purpose of Visit',
    'Person To See',
    'Appointment Status',
    'Request Status',
    'Office Comment',
    'Date Created',
    'Date Reviewed',
    'Reviewed By',
  ];

  const rows = visitors.map((v) => [
    v.visitorId,
    v.fullName,
    v.phoneNumber,
    v.organization,
    v.purposeOfVisit,
    v.personToSee,
    v.appointmentStatus ? 'Yes' : 'No',
    v.requestStatus,
    v.officeComment || '',
    v.createdAt?.toISOString() || '',
    v.dateReviewed?.toISOString() || '',
    v.reviewedBy?.name || '',
  ]);

  const escape = (val) => `"${String(val).replace(/"/g, '""')}"`;
  return [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
}

async function visitorsToExcel(visitors, sheetName = 'Visitors') {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(sheetName);

  sheet.columns = [
    { header: 'Visitor ID', key: 'visitorId', width: 20 },
    { header: 'Full Name', key: 'fullName', width: 25 },
    { header: 'Phone Number', key: 'phoneNumber', width: 18 },
    { header: 'Organization', key: 'organization', width: 25 },
    { header: 'Purpose of Visit', key: 'purposeOfVisit', width: 30 },
    { header: 'Person To See', key: 'personToSee', width: 20 },
    { header: 'Appointment Status', key: 'appointmentStatus', width: 18 },
    { header: 'Request Status', key: 'requestStatus', width: 18 },
    { header: 'Office Comment', key: 'officeComment', width: 30 },
    { header: 'Date Created', key: 'dateCreated', width: 22 },
    { header: 'Date Reviewed', key: 'dateReviewed', width: 22 },
    { header: 'Reviewed By', key: 'reviewedBy', width: 20 },
  ];

  sheet.getRow(1).font = { bold: true };

  visitors.forEach((v) => {
    sheet.addRow({
      visitorId: v.visitorId,
      fullName: v.fullName,
      phoneNumber: v.phoneNumber,
      organization: v.organization,
      purposeOfVisit: v.purposeOfVisit,
      personToSee: v.personToSee,
      appointmentStatus: v.appointmentStatus ? 'Yes' : 'No',
      requestStatus: v.requestStatus,
      officeComment: v.officeComment || '',
      dateCreated: v.createdAt?.toISOString() || '',
      dateReviewed: v.dateReviewed?.toISOString() || '',
      reviewedBy: v.reviewedBy?.name || '',
    });
  });

  return workbook;
}

module.exports = {
  getDailyReport,
  getWeeklyReport,
  getMonthlyReport,
  getDashboardSummary,
  getVisitorsForExport,
  visitorsToCsv,
  visitorsToExcel,
  getDateRange,
};
