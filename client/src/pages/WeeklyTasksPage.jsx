import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { projectService } from '../services/projectService';
import { taskService } from '../services/taskIssueService';
import { StatusBadge } from '../components/common/StatusBadge';
import { ProjectMetaStrip } from '../components/common/ProjectMetaStrip';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { IconSpark } from '../components/common/Icons';
import {
  AnimatedHeadline,
  CountUp,
  PageTransition,
  Reveal,
  TiltCard,
} from '../components/Animations';
import { BlurReveal, RippleButton, ScrollText } from '../components/ProAnimations';

const DEFAULT_WEEK_COUNT = 6;
const MAX_WEEKS = 52;

function getRefId(ref) {
  if (!ref) return '';
  if (typeof ref === 'string') return ref;
  return String(ref._id || ref.id || '');
}

function isUserOptedProject(project, user) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const userId = String(user.id || user._id || '');
  if (!userId) return false;
  if (getRefId(project.incomingDeveloper) === userId) return true;
  if (getRefId(project.outgoingDeveloper) === userId) return true;
  if (Array.isArray(project.members) && project.members.some((m) => getRefId(m?.user) === userId)) {
    return true;
  }
  return false;
}

export function WeeklyTasksPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [projects, setProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [projectsError, setProjectsError] = useState('');

  const [selectedProject, setSelectedProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [weekCount, setWeekCount] = useState(DEFAULT_WEEK_COUNT);
  const [activeWeek, setActiveWeek] = useState(null);

  const [manualForm, setManualForm] = useState({
    title: '',
    description: '',
    priority: 'medium',
  });
  const [savingTask, setSavingTask] = useState(false);
  const [togglingId, setTogglingId] = useState('');
  const [deletingId, setDeletingId] = useState('');

  const [aiLoading, setAiLoading] = useState(false);
  const [aiResult, setAiResult] = useState(null); // { weekNumber, summary, model, suggestions }
  const [aiError, setAiError] = useState('');
  const [addingAll, setAddingAll] = useState(false);
  const [addingSuggestionIdx, setAddingSuggestionIdx] = useState(-1);

  const loadOptedProjects = useCallback(async () => {
    setLoadingProjects(true);
    setProjectsError('');
    try {
      const res = await projectService.list({ limit: 50, sort: '-updatedAt' });
      const all = res?.data?.projects || [];
      setProjects(all.filter((p) => isUserOptedProject(p, user)));
    } catch (err) {
      setProjectsError(err.message || 'Could not load opted projects.');
    } finally {
      setLoadingProjects(false);
    }
  }, [user]);

  useEffect(() => {
    loadOptedProjects();
  }, [loadOptedProjects]);

  const loadProjectTasks = useCallback(
    async (projectId) => {
      setLoadingTasks(true);
      try {
        const res = await taskService.list(projectId);
        const list = res?.data?.tasks || [];
        setTasks(list);
        const highestWeek = list.reduce(
          (max, t) => (Number(t.weekNumber) > max ? Number(t.weekNumber) : max),
          0
        );
        setWeekCount((prev) => Math.max(prev, DEFAULT_WEEK_COUNT, highestWeek));
      } catch (err) {
        showToast(err.message || 'Could not load weekly tasks.', 'error');
      } finally {
        setLoadingTasks(false);
      }
    },
    [showToast]
  );

  const handleSelectProject = (project) => {
    setSelectedProject(project);
    setActiveWeek(null);
    setWeekCount(DEFAULT_WEEK_COUNT);
    setAiResult(null);
    setAiError('');
    setManualForm({ title: '', description: '', priority: 'medium' });
    loadProjectTasks(project._id);
  };

  const handleBackToProjects = () => {
    setSelectedProject(null);
    setActiveWeek(null);
    setTasks([]);
    setAiResult(null);
    setAiError('');
  };

  const handleSelectWeek = (wk) => {
    setActiveWeek(wk);
    setAiError('');
    setAiResult((prev) => (prev && prev.weekNumber === wk ? prev : null));
  };

  const handleAddWeek = () => {
    if (weekCount >= MAX_WEEKS) return;
    const next = weekCount + 1;
    setWeekCount(next);
    setActiveWeek(next);
    setAiResult(null);
    setAiError('');
  };

  const tasksByWeek = useMemo(() => {
    const map = new Map();
    tasks.forEach((t) => {
      const wk = Number(t.weekNumber) || 1;
      if (!map.has(wk)) map.set(wk, []);
      map.get(wk).push(t);
    });
    return map;
  }, [tasks]);

  const activeWeekTasks = activeWeek ? tasksByWeek.get(activeWeek) || [] : [];
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'completed').length;
  const weekOptions = useMemo(
    () => Array.from({ length: weekCount }, (_, idx) => idx + 1),
    [weekCount]
  );

  const handleAddManualTask = async (e) => {
    e.preventDefault();
    if (!selectedProject || !activeWeek) return;
    const title = manualForm.title.trim();
    if (title.length < 2) {
      showToast('Enter a task title (at least 2 characters).', 'error');
      return;
    }

    setSavingTask(true);
    try {
      const res = await taskService.create({
        project: selectedProject._id,
        weekNumber: activeWeek,
        source: 'manual',
        title,
        description: manualForm.description.trim(),
        priority: manualForm.priority,
        status: 'pending',
      });
      if (res?.data?.task) {
        setTasks((prev) => [...prev, res.data.task]);
      }
      setManualForm({ title: '', description: '', priority: 'medium' });
      showToast(`Task added to Week ${activeWeek}.`, 'success');
    } catch (err) {
      showToast(err.message || 'Could not add task.', 'error');
    } finally {
      setSavingTask(false);
    }
  };

  const handleToggleTask = async (task) => {
    setTogglingId(task._id);
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    try {
      const res = await taskService.update(task._id, { status: nextStatus });
      const updated = res?.data?.task || { ...task, status: nextStatus };
      setTasks((prev) => prev.map((t) => (t._id === task._id ? updated : t)));
      showToast(
        nextStatus === 'completed' ? 'Task marked complete.' : 'Task reopened as pending.',
        'info'
      );
    } catch (err) {
      showToast(err.message || 'Could not update task status.', 'error');
    } finally {
      setTogglingId('');
    }
  };

  const handleDeleteTask = async (task) => {
    setDeletingId(task._id);
    try {
      await taskService.remove(task._id);
      setTasks((prev) => prev.filter((t) => t._id !== task._id));
      showToast('Task removed.', 'info');
    } catch (err) {
      showToast(err.message || 'Could not remove task.', 'error');
    } finally {
      setDeletingId('');
    }
  };

  const handleGetAiSuggestions = async () => {
    if (!selectedProject || !activeWeek) return;
    setAiLoading(true);
    setAiError('');
    try {
      const res = await taskService.suggestWeekly(selectedProject._id, activeWeek);
      setAiResult({
        weekNumber: activeWeek,
        model: res?.data?.model || '',
        summary: res?.data?.summary || '',
        suggestions: res?.data?.suggestions || [],
      });
      if ((res?.data?.suggestions || []).length === 0) {
        setAiError('No additional tasks were suggested for this week.');
      }
    } catch (err) {
      setAiError(err.message || 'Could not generate AI task suggestions.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleAddSuggestion = async (suggestion, idx) => {
    if (!selectedProject || !activeWeek) return;
    setAddingSuggestionIdx(idx);
    try {
      const res = await taskService.create({
        project: selectedProject._id,
        weekNumber: activeWeek,
        source: 'ai',
        title: suggestion.title,
        description: suggestion.description || '',
        priority: suggestion.priority || 'medium',
        status: 'pending',
      });
      if (res?.data?.task) {
        setTasks((prev) => [...prev, res.data.task]);
      }
      setAiResult((prev) =>
        prev
          ? { ...prev, suggestions: prev.suggestions.filter((_, i) => i !== idx) }
          : null
      );
      showToast(`Added AI task to Week ${activeWeek}.`, 'success');
    } catch (err) {
      showToast(err.message || 'Could not save suggested task.', 'error');
    } finally {
      setAddingSuggestionIdx(-1);
    }
  };

  const handleAddAllSuggestions = async () => {
    if (!selectedProject || !activeWeek || !aiResult?.suggestions?.length) return;
    setAddingAll(true);
    try {
      const created = [];
      for (const s of aiResult.suggestions) {
        const res = await taskService.create({
          project: selectedProject._id,
          weekNumber: activeWeek,
          source: 'ai',
          title: s.title,
          description: s.description || '',
          priority: s.priority || 'medium',
          status: 'pending',
        });
        if (res?.data?.task) created.push(res.data.task);
      }
      setTasks((prev) => [...prev, ...created]);
      setAiResult((prev) => (prev ? { ...prev, suggestions: [] } : null));
      showToast(`Added ${created.length} AI suggestions to Week ${activeWeek}.`, 'success');
    } catch (err) {
      showToast(err.message || 'Could not add all suggestions.', 'error');
    } finally {
      setAddingAll(false);
    }
  };

  if (loadingProjects) return <LoadingSpinner label="Loading your opted projects..." />;

  /* ==========================
     VIEW 1: Opted Project Cards
     ========================== */
  if (!selectedProject) {
    return (
      <PageTransition>
        <div className="page-header">
          <div>
            <BlurReveal>
              <AnimatedHeadline text="Weekly Tasks" />
            </BlurReveal>
            <ScrollText
              text={
                user?.role === 'admin'
                  ? 'Select any project below to plan weekly milestones, log manual tasks, and generate AI-assisted next steps.'
                  : 'Select one of your opted projects to plan Week 1, Week 2, and beyond with manual tasks and AI recommendations.'
              }
            />
          </div>
          <Link to="/projects" className="btn btn-secondary btn-sm">
            Browse Repository
          </Link>
        </div>

        {projectsError && <div className="alert alert-danger">{projectsError}</div>}

        {projects.length === 0 ? (
          <div className="empty-state">
            <h3 className="empty-state-title">No Opted Projects Found</h3>
            <p className="empty-state-text">
              Adopt a project from the Project Repository to unlock your Week 1, Week 2, and AI-guided weekly task planner.
            </p>
            <Link to="/projects" className="btn btn-primary" style={{ marginTop: 8 }}>
              Explore &amp; Adopt Projects
            </Link>
          </div>
        ) : (
          <div className="grid-2">
            {projects.map((project, idx) => (
              <Reveal key={project._id} delay={(idx % 4) * 0.05}>
                <TiltCard className="card project-card" maxTilt={3}>
                  <ProjectMetaStrip
                    domain={project.domain || 'software'}
                    status={project.status}
                    startDate={project.startDate}
                    compact
                  />

                  <div>
                    <h2 style={{ fontSize: 18, fontWeight: 700, color: 'var(--text-primary)' }}>
                      {project.title}
                    </h2>
                    <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', marginTop: 6, lineHeight: 1.55 }}>
                      {project.description}
                    </p>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5 }}>
                      <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>Project Completion</span>
                      <strong style={{ color: 'var(--brand-primary)' }}>
                        <CountUp to={project.progress ?? 0} suffix="%" />
                      </strong>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${project.progress ?? 0}%` }} />
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingTop: 4 }}>
                    <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      Lead: {project.incomingDeveloper?.name || project.outgoingDeveloper?.name || 'Assigned Team'}
                    </span>
                    <RippleButton
                      className="btn btn-primary btn-sm"
                      onClick={() => handleSelectProject(project)}
                    >
                      Open Weekly Plan →
                    </RippleButton>
                  </div>
                </TiltCard>
              </Reveal>
            ))}
          </div>
        )}
      </PageTransition>
    );
  }

  /* =====================================
     VIEW 2: Week Cards + Active Week Panel
     ===================================== */
  return (
    <PageTransition>
      <div className="page-header">
        <div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={handleBackToProjects}
            style={{ paddingLeft: 0, marginBottom: 6 }}
          >
            ← Back to Opted Projects
          </button>
          <div style={{ marginBottom: 8 }}>
            <ProjectMetaStrip
              domain={selectedProject.domain || 'software'}
              status={selectedProject.status}
              startDate={selectedProject.startDate}
              yearLabel={selectedProject.yearLabel}
            />
          </div>
          <AnimatedHeadline text={selectedProject.title} />
          <p className="page-subheading">
            Select a week card below to type manual tasks or request AI suggestions based on prior progress.
          </p>
        </div>
        <Link to={`/projects/${selectedProject._id}`} className="btn btn-secondary btn-sm">
          Open Project Details
        </Link>
      </div>

      {/* Summary strip */}
      <div className="grid-3">
        <div className="stat-card">
          <span className="stat-label">Project Completion</span>
          <span className="stat-value">
            <CountUp to={selectedProject.progress ?? 0} suffix="%" />
          </span>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${selectedProject.progress ?? 0}%` }} />
          </div>
        </div>
        <div className="stat-card">
          <span className="stat-label">Weekly Tasks Completed</span>
          <span className="stat-value">
            {completedTasks} / {totalTasks}
          </span>
          <span className="stat-meta">Across {weekCount} planned weeks</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Selected Week</span>
          <span className="stat-value">{activeWeek ? `Week ${activeWeek}` : 'Select a week'}</span>
          <span className="stat-meta">
            {activeWeek
              ? `${activeWeekTasks.length} ${activeWeekTasks.length === 1 ? 'task' : 'tasks'} logged`
              : 'Click any week card below'}
          </span>
        </div>
      </div>

      {loadingTasks ? (
        <LoadingSpinner label="Loading weekly plan..." />
      ) : (
        <>
          <section className="detail-section">
            <div className="detail-section-header">
              <h2 className="detail-section-title">Project Weeks</h2>
              <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                Click a week card to view, add, or generate tasks
              </span>
            </div>

            <div className="weekly-card-grid">
              {weekOptions.map((wk) => {
                const weekList = tasksByWeek.get(wk) || [];
                const done = weekList.filter((t) => t.status === 'completed').length;
                const pct = weekList.length > 0 ? Math.round((done / weekList.length) * 100) : 0;
                const isSelected = activeWeek === wk;

                return (
                  <button
                    key={wk}
                    type="button"
                    className={`week-card ${isSelected ? 'active' : ''}`}
                    onClick={() => handleSelectWeek(wk)}
                    aria-pressed={isSelected}
                  >
                    <div className="week-card-head">
                      <span className="week-card-title">Week {wk}</span>
                      <span className={`badge ${weekList.length > 0 && done === weekList.length ? 'badge-success' : 'badge-neutral'}`}>
                        {pct}%
                      </span>
                    </div>
                    <div className="progress-track">
                      <div className="progress-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="week-card-meta">
                      <span>
                        {done} / {weekList.length} completed
                      </span>
                      <span style={{ color: 'var(--brand-primary)', fontWeight: 600 }}>
                        {isSelected ? 'Active' : 'Open →'}
                      </span>
                    </div>
                  </button>
                );
              })}

              {weekCount < MAX_WEEKS && (
                <button
                  type="button"
                  className="week-card week-card-add"
                  onClick={handleAddWeek}
                >
                  + Add Week {weekCount + 1}
                </button>
              )}
            </div>
          </section>

          {activeWeek && (
            <Reveal delay={0.04}>
              <section className="detail-section" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div className="detail-section-header" style={{ flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <h2 className="detail-section-title">Week {activeWeek} Plan</h2>
                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                      Add your own tasks manually or ask Gemini AI what to finish next based on previous completion.
                    </p>
                  </div>
                  <RippleButton
                    className="btn btn-primary"
                    onClick={handleGetAiSuggestions}
                    disabled={aiLoading}
                  >
                    <IconSpark />
                    {aiLoading ? 'Generating Suggestions...' : 'Get AI Suggestions'}
                  </RippleButton>
                </div>

                {/* AI Suggestions Panel */}
                {aiError && <div className="alert alert-danger">{aiError}</div>}

                {aiResult && aiResult.weekNumber === activeWeek && (
                  <div className="ai-suggestion-panel">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <div>
                        <strong style={{ fontSize: 14, color: 'var(--text-primary)' }}>
                          Gemini Suggestions for Week {activeWeek}
                        </strong>
                        {aiResult.summary && (
                          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                            {aiResult.summary}
                          </p>
                        )}
                      </div>
                      {aiResult.suggestions.length > 0 && (
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={handleAddAllSuggestions}
                          disabled={addingAll}
                        >
                          {addingAll ? 'Adding...' : `+ Add All (${aiResult.suggestions.length})`}
                        </button>
                      )}
                    </div>

                    {aiResult.suggestions.length === 0 ? (
                      <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                        All suggested tasks have been added to Week {activeWeek}.
                      </p>
                    ) : (
                      <div className="form-stack" style={{ gap: 10 }}>
                        {aiResult.suggestions.map((s, idx) => (
                          <div key={`${s.title}-${idx}`} className="ai-suggestion-item">
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                <strong style={{ fontSize: 13.5, color: 'var(--text-primary)' }}>{s.title}</strong>
                                <StatusBadge value={s.priority || 'medium'} />
                              </div>
                              {s.description && (
                                <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                                  {s.description}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              className="btn btn-primary btn-sm"
                              onClick={() => handleAddSuggestion(s, idx)}
                              disabled={addingSuggestionIdx === idx || addingAll}
                              style={{ flexShrink: 0 }}
                            >
                              {addingSuggestionIdx === idx ? 'Adding...' : '+ Add to Week'}
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Manual Task Form */}
                <form onSubmit={handleAddManualTask} className="section-preview form-stack" style={{ gap: 12 }}>
                  <div className="section-preview-title">Add Manual Task to Week {activeWeek}</div>
                  <div className="grid-2">
                    <div className="form-group">
                      <label className="form-label" htmlFor="weekly-task-title">
                        Task Title
                      </label>
                      <input
                        id="weekly-task-title"
                        className="input"
                        placeholder="e.g., Wire limit switches and verify homing sequence"
                        value={manualForm.title}
                        onChange={(e) => setManualForm((p) => ({ ...p, title: e.target.value }))}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label className="form-label" htmlFor="weekly-task-priority">
                        Priority
                      </label>
                      <select
                        id="weekly-task-priority"
                        className="select"
                        value={manualForm.priority}
                        onChange={(e) => setManualForm((p) => ({ ...p, priority: e.target.value }))}
                      >
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                        <option value="critical">Critical</option>
                      </select>
                    </div>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="weekly-task-desc">
                      Notes / Expected Outcome (optional)
                    </label>
                    <textarea
                      id="weekly-task-desc"
                      className="textarea"
                      rows={2}
                      placeholder="Describe what you need to build, test, or document this week..."
                      value={manualForm.description}
                      onChange={(e) => setManualForm((p) => ({ ...p, description: e.target.value }))}
                      style={{ minHeight: 68 }}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="submit" className="btn btn-primary" disabled={savingTask}>
                      {savingTask ? 'Saving...' : `Add Task to Week ${activeWeek}`}
                    </button>
                  </div>
                </form>

                {/* Active Week Task List */}
                <div className="form-stack" style={{ gap: 10 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <h3 style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                      Tasks for Week {activeWeek} ({activeWeekTasks.length})
                    </h3>
                  </div>

                  {activeWeekTasks.length === 0 ? (
                    <div className="empty-state" style={{ padding: 28 }}>
                      <p className="empty-state-title" style={{ fontSize: 14.5 }}>
                        No tasks added for Week {activeWeek} yet
                      </p>
                      <p className="empty-state-text">
                        Type a task in the form above or click &quot;Get AI Suggestions&quot; to generate next steps automatically.
                      </p>
                    </div>
                  ) : (
                    activeWeekTasks.map((task) => {
                      const done = task.status === 'completed';
                      return (
                        <div
                          key={task._id}
                          className={`week-task-item ${done ? 'completed' : ''}`}
                        >
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <span className="week-task-title">{task.title}</span>
                              <StatusBadge value={task.priority || 'medium'} />
                              {task.source === 'ai' && (
                                <span className="badge badge-info">AI Suggested</span>
                              )}
                            </div>
                            {task.description && (
                              <p className="week-task-desc">{task.description}</p>
                            )}
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                            <button
                              type="button"
                              className={`btn btn-sm ${done ? 'btn-secondary' : 'btn-primary'}`}
                              onClick={() => handleToggleTask(task)}
                              disabled={togglingId === task._id}
                            >
                              {togglingId === task._id
                                ? 'Saving...'
                                : done
                                ? 'Completed'
                                : 'Mark Complete'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDeleteTask(task)}
                              disabled={deletingId === task._id}
                            >
                              {deletingId === task._id ? 'Removing...' : 'Remove'}
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            </Reveal>
          )}
        </>
      )}
    </PageTransition>
  );
}
