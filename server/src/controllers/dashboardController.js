const { Project } = require('../models/Project');
const { Handover, HANDOVER_STATUSES } = require('../models/Handover');
const { ProjectTask } = require('../models/ProjectTask');
const { ProjectIssue } = require('../models/ProjectIssue');
const { AssessmentAttempt } = require('../models/AssessmentAttempt');
const { ActivityLog } = require('../models/ActivityLog');
const { buildAccessibleProjectFilter } = require('../middleware/projectAccess');
const { getDbStatus } = require('../config/db');
const { env } = require('../config/env');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');

const PENDING_HANDOVER_STATUSES = [
  'draft',
  'submitted',
  'under_review',
  'clarification_requested',
  'resubmitted',
];

function buildStatusChart(handovers = []) {
  const counts = {};
  for (const status of HANDOVER_STATUSES) {
    counts[status] = 0;
  }
  for (const h of handovers) {
    if (counts[h.status] !== undefined) {
      counts[h.status] += 1;
    }
  }
  return HANDOVER_STATUSES.map((status) => ({
    status,
    count: counts[status],
  }));
}

function computeAverageScore(values = []) {
  const valid = values.filter((n) => typeof n === 'number' && !Number.isNaN(n));
  if (valid.length === 0) return 0;
  return Math.round(valid.reduce((sum, n) => sum + n, 0) / valid.length);
}

function buildProjectHealth(projects = [], handovers = [], issues = [], tasks = []) {
  return projects.slice(0, 8).map((p) => {
    const pid = p._id.toString();
    const pHandovers = handovers.filter((h) => h.project.toString() === pid);
    const latestHandover = pHandovers.sort(
      (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt)
    )[0];
    const openIssues = issues.filter(
      (i) => i.project.toString() === pid && i.status !== 'resolved' && i.status !== 'wont_fix'
    );
    const criticalIssues = openIssues.filter(
      (i) => i.severity === 'critical' || i.severity === 'high'
    ).length;
    const openRisks = (latestHandover?.knowledgeGaps || []).filter(
      (g) => g.status === 'open'
    ).length;
    const pendingTasks = tasks.filter(
      (t) => t.project.toString() === pid && t.status !== 'completed'
    ).length;

    let health = 'healthy';
    if (criticalIssues > 0 || openRisks >= 4) {
      health = 'at_risk';
    } else if (openIssues.length > 0 || openRisks > 0 || (latestHandover && (latestHandover.readinessScore?.overall || 0) < 60)) {
      health = 'needs_attention';
    }

    return {
      id: p._id,
      code: p.code,
      title: p.title,
      status: p.status,
      priority: p.priority,
      progress: p.progress || 0,
      readinessScore: latestHandover?.readinessScore?.overall ?? null,
      handoverStatus: latestHandover?.status || null,
      openIssues: openIssues.length,
      openRisks,
      pendingTasks,
      health,
      endDate: p.endDate || null,
    };
  });
}

const getDashboardSummary = asyncHandler(async (req, res) => {
  const user = req.user;
  const projectFilter = buildAccessibleProjectFilter(user);

  const projects = await Project.find(projectFilter)
    .select('title code domain status priority progress startDate endDate outgoingDeveloper incomingDeveloper members')
    .sort({ updatedAt: -1 })
    .lean();

  const uid = user._id.toString();
  const myProjects =
    user.role === 'admin'
      ? projects
      : projects.filter(
          (p) =>
            p.incomingDeveloper?.toString() === uid ||
            p.outgoingDeveloper?.toString() === uid ||
            (p.members || []).some((m) => m.user?.toString() === uid)
        );

  const projectIds = projects.map((p) => p._id);

  const activityFilter =
    user.role === 'admin'
      ? {}
      : { $or: [{ project: { $in: projectIds } }, { actor: user._id }] };

  const attemptFilter =
    user.role === 'incoming_dev'
      ? { user: user._id }
      : { project: { $in: projectIds } };

  const [handovers, tasks, issues, recentActivities, attempts] = await Promise.all([
    Handover.find({ project: { $in: projectIds } })
      .select('project title status versionNumber readinessScore knowledgeGaps updatedAt')
      .lean(),
    ProjectTask.find({ project: { $in: projectIds } })
      .populate('project', 'code title')
      .lean(),
    ProjectIssue.find({ project: { $in: projectIds } })
      .select('project status severity')
      .lean(),
    ActivityLog.find(activityFilter)
      .populate('actor', 'name role')
      .populate('project', 'code title')
      .sort({ createdAt: -1 })
      .limit(8)
      .lean(),
    AssessmentAttempt.find(attemptFilter)
      .select('scorePercentage passed submittedAt project')
      .sort({ submittedAt: -1 })
      .lean(),
  ]);

  const activeProjects = projects.filter(
    (p) => p.status === 'active' || p.status === 'handover_in_progress'
  ).length;
  const completedProjects = projects.filter((p) => p.status === 'completed').length;

  const pendingHandovers = handovers.filter((h) =>
    PENDING_HANDOVER_STATUSES.includes(h.status)
  ).length;
  const acceptedHandovers = handovers.filter((h) => h.status === 'accepted').length;
  const rejectedHandovers = handovers.filter((h) => h.status === 'rejected').length;

  const scoredHandovers = handovers.filter(
    (h) => typeof h.readinessScore?.overall === 'number' && h.readinessScore.overall > 0
  );
  const averageReadinessScore = computeAverageScore(
    scoredHandovers.map((h) => h.readinessScore.overall)
  );

  const openRisksCount = handovers.reduce(
    (sum, h) => sum + (h.knowledgeGaps || []).filter((g) => g.status === 'open').length,
    0
  );
  const openIssuesCount = issues.filter(
    (i) => i.status !== 'resolved' && i.status !== 'wont_fix'
  ).length;

  const now = new Date();
  const upcomingDeadlines = [
    ...projects
      .filter((p) => p.endDate && p.status !== 'completed' && new Date(p.endDate) >= new Date(now.getTime() - 7 * 86400000))
      .map((p) => ({
        id: `proj-${p._id}`,
        type: 'project',
        title: p.title,
        projectId: p._id,
        projectCode: p.code,
        dueDate: p.endDate,
        priority: p.priority,
      })),
    ...tasks
      .filter((t) => t.dueDate && t.status !== 'completed' && new Date(t.dueDate) >= new Date(now.getTime() - 7 * 86400000))
      .map((t) => ({
        id: `task-${t._id}`,
        type: 'task',
        title: t.title,
        projectId: t.project?._id || t.project,
        projectCode: t.project?.code || '',
        dueDate: t.dueDate,
        priority: t.priority,
      })),
  ]
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .slice(0, 6);

  const averageAssessmentScore = computeAverageScore(attempts.map((a) => a.scorePercentage));
  const passedAttempts = attempts.filter((a) => a.passed).length;

  return sendSuccess(res, {
    message: 'Dashboard summary loaded from MongoDB.',
    data: {
      role: user.role,
      kpis: {
        totalProjects: projects.length,
        activeProjects,
        completedProjects,
        totalHandovers: handovers.length,
        pendingHandovers,
        acceptedHandovers,
        rejectedHandovers,
        averageReadinessScore,
        openRisksCount,
        openIssuesCount,
        totalAttempts: attempts.length,
        passedAttempts,
        averageAssessmentScore,
      },
      handoverStatusChart: buildStatusChart(handovers),
      projectHealth: buildProjectHealth(projects, handovers, issues, tasks),
      myProjects: myProjects.map((p) => ({
        id: p._id,
        code: p.code,
        title: p.title,
        domain: p.domain || 'software',
        status: p.status,
        progress: p.progress ?? 0,
      })),
      upcomingDeadlines,
      recentActivities,
      system: {
        database: getDbStatus(),
        databaseName: env.mongodbDbName,
        aiConfigured: Boolean(env.geminiApiKey && !env.geminiApiKey.includes('your_gemini')),
      },
    },
  });
});

module.exports = {
  getDashboardSummary,
  buildStatusChart,
  computeAverageScore,
  buildProjectHealth,
};
