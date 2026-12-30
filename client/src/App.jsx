import React from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import { ScrollProgress } from './components/Animations';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute, RoleRoute } from './components/common/ProtectedRoute';
import { AppLayout } from './layouts/AppLayout';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ProjectCreatePage } from './pages/ProjectCreatePage';
import { ProjectDetailsPage } from './pages/ProjectDetailsPage';
import { WeeklyTasksPage } from './pages/WeeklyTasksPage';
import { HandoversPage } from './pages/HandoversPage';
import { HandoverCreatePage } from './pages/HandoverCreatePage';
import { HandoverDetailsPage } from './pages/HandoverDetailsPage';
import { KnowledgeGapPage } from './pages/KnowledgeGapPage';
import { DependencyMapPage } from './pages/DependencyMapPage';
import { ProjectAIChatPage } from './pages/ProjectAIChatPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { VersionHistoryPage } from './pages/VersionHistoryPage';
import { ActivityTimelinePage } from './pages/ActivityTimelinePage';

function AnimatedRoutes() {
  const location = useLocation();
  return (
    <AnimatePresence mode="wait">
      <Routes location={location} key={location.pathname}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/settings" element={<SettingsPage />} />

            {/* Projects */}
            <Route path="/projects" element={<ProjectsPage />} />
            <Route
              path="/projects/new"
              element={
                <RoleRoute allowedRoles={['admin', 'outgoing_dev']}>
                  <ProjectCreatePage />
                </RoleRoute>
              }
            />
            <Route path="/projects/:projectId" element={<ProjectDetailsPage />} />
            <Route path="/weekly-tasks" element={<WeeklyTasksPage />} />
            <Route path="/projects/:projectId/handovers/new" element={<HandoverCreatePage />} />
            <Route path="/handovers" element={<Navigate to="/projects" replace />} />
            <Route path="/handovers/:handoverId" element={<HandoverDetailsPage />} />
            <Route path="/risks" element={<KnowledgeGapPage />} />
            <Route path="/dependencies" element={<DependencyMapPage />} />
            <Route path="/project-ai" element={<ProjectAIChatPage />} />
            <Route path="/expenses" element={<ExpensesPage />} />
            <Route path="/resources" element={<Navigate to="/expenses" replace />} />
            <Route path="/assessments" element={<Navigate to="/expenses" replace />} />
            <Route path="/versions" element={<VersionHistoryPage />} />
            <Route path="/activities" element={<ActivityTimelinePage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AnimatePresence>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ToastProvider>
        <AuthProvider>
          <ThemeProvider>
            <ScrollProgress />
            <AnimatedRoutes />
          </ThemeProvider>
        </AuthProvider>
      </ToastProvider>
    </MotionConfig>
  );
}
