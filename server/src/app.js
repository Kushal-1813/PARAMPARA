const path = require('path');
const fs = require('fs');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');

const { env } = require('./config/env');
const { getDbStatus } = require('./config/db');
const { apiLimiter } = require('./middleware/rateLimiters');
const { notFound, errorHandler } = require('./middleware/errorMiddleware');
const { sendSuccess } = require('./utils/apiResponse');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const projectRoutes = require('./routes/projectRoutes');
const handoverRoutes = require('./routes/handoverRoutes');
const taskRoutes = require('./routes/taskRoutes');
const issueRoutes = require('./routes/issueRoutes');
const moduleRoutes = require('./routes/moduleRoutes');
const dependencyRoutes = require('./routes/dependencyRoutes');
const aiRoutes = require('./routes/aiRoutes');
const assessmentRoutes = require('./routes/assessmentRoutes');
const activityRoutes = require('./routes/activityRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');

const app = express();

// Security & transport middleware
app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);
const allowedOrigins = [
  env.clientUrl,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
].filter(Boolean);
app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      return cb(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());

if (env.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}

app.use('/api', apiLimiter);

// Health endpoint for diagnostics and readiness probes
app.get('/api/health', (_req, res) => {
  sendSuccess(res, {
    message: 'PARAMPARA API is operational.',
    data: {
      service: 'PARAMPARA API',
      tagline: 'From Developer to Developer, Without Losing Knowledge.',
      environment: env.nodeEnv,
      database: getDbStatus(),
      databaseName: env.mongodbDbName,
      aiConfigured: Boolean(env.geminiApiKey && !env.geminiApiKey.includes('your_gemini')),
      timestamp: new Date().toISOString(),
    },
  });
});

// Phase 2 & 3 API routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/handovers', handoverRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/issues', issueRoutes);
app.use('/api/modules', moduleRoutes);
app.use('/api/dependencies', dependencyRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/assessments', assessmentRoutes);
app.use('/api/activities', activityRoutes);
app.use('/api/dashboard', dashboardRoutes);

// Serve built React frontend (client/dist) so a single Express server can host the full app
const clientDistPath = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDistPath)) {
  app.use(express.static(clientDistPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    return res.sendFile(path.join(clientDistPath, 'index.html'));
  });
}

// Centralised 404 and error handling
app.use(notFound);
app.use(errorHandler);

module.exports = app;
