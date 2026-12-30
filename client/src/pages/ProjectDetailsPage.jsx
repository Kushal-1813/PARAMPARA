import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { projectService } from '../services/projectService';
import { issueService, taskService } from '../services/taskIssueService';
import { StatusBadge } from '../components/common/StatusBadge';
import { ProjectMetaStrip } from '../components/common/ProjectMetaStrip';
import {
  IconAlert,
  IconCheckSquare,
  IconFileText,
  IconFolder,
  IconNetwork,
  IconSpark,
  IconUser,
  IconWallet,
} from '../components/common/Icons';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { AdoptProjectModal } from '../components/common/AdoptProjectModal';
import { ProjectAIChatBox } from '../components/ai/ProjectAIChatBox';
import { getInitials } from '../utils/formatters';
import { downloadProjectReport } from '../utils/exportProject';
import {
  AnimatedHeadline,
  CountUp,
  PageTransition,
  PopButton,
  Reveal,
} from '../components/Animations';

export function ProjectDetailsPage() {
  const { projectId } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [issues, setIssues] = useState([]);
  const [developers, setDevelopers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showAdoptModal, setShowAdoptModal] = useState(false);
  const [editSaving, setEditSaving] = useState(false);

  const [editForm, setEditForm] = useState({
    title: '',
    domain: 'software',
    yearLabel: '',
    description: '',
    objectives: '',
    codeDescription: '',
    upgradeIdeas: '',
    status: 'active',
    priority: 'medium',
    progress: 0,
    technologies: '',
    repositoryUrl: '',
  });

  const [assignForm, setAssignForm] = useState({ outgoingDeveloper: '', incomingDeveloper: '' });
  const [showAddPaper, setShowAddPaper] = useState(false);
  const [showAddPart, setShowAddPart] = useState(false);
  const [showAddUpgrade, setShowAddUpgrade] = useState(false);
  const [showAddIssue, setShowAddIssue] = useState(false);
  const [copiedGuide, setCopiedGuide] = useState(false);
  const [newUpgrade, setNewUpgrade] = useState('');
  const [newPaper, setNewPaper] = useState({
    title: '',
    authors: '',
    year: String(new Date().getFullYear()),
    venue: '',
    url: '',
    summary: '',
  });
  const [newPart, setNewPart] = useState({
    name: '',
    category: 'electronic',
    quantity: 1,
    unitCost: 0,
    vendorName: '',
    purchaseUrl: '',
    notes: '',
  });
  const [taskForm, setTaskForm] = useState({ title: '', status: 'pending', priority: 'medium', dueDate: '' });
  const [issueForm, setIssueForm] = useState({
    title: '',
    description: '',
    severity: 'medium',
    troubleshootingNotes: '',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const pRes = await projectService.getById(projectId);
      const p = pRes.data.project;
      setProject(p);
      setAssignForm({
        outgoingDeveloper: p.outgoingDeveloper?._id || '',
        incomingDeveloper: p.incomingDeveloper?._id || '',
      });

      const [tRes, iRes] = await Promise.allSettled([
        taskService.list(projectId),
        issueService.list(projectId),
      ]);
      setTasks(tRes.status === 'fulfilled' ? tRes.value?.data?.tasks || [] : []);
      setIssues(iRes.status === 'fulfilled' ? iRes.value?.data?.issues || [] : []);

      if (user?.role === 'admin') {
        const dRes = await projectService.listDevelopers();
        setDevelopers(dRes?.data?.developers || []);
      }
    } catch (err) {
      setError(err.message || 'Could not load project details.');
    } finally {
      setLoading(false);
    }
  }, [projectId, user?.role]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const isAdmin = user?.role === 'admin';
  const isLeaving = project?.outgoingDeveloper?._id === user?.id;
  const isJoining = project?.incomingDeveloper?._id === user?.id;
  const canEdit = isAdmin || isLeaving;

  const handleRemovePaper = async (idx) => {
    try {
      const next = (project.literatureSurvey || []).filter((_, i) => i !== idx);
      const res = await projectService.update(projectId, { literatureSurvey: next });
      setProject(res.data.project);
      showToast('Survey paper removed.', 'info');
    } catch (err) {
      showToast(err.message || 'Could not remove paper.', 'error');
    }
  };

  const handleRemovePart = async (idx) => {
    try {
      const next = (project.components || []).filter((_, i) => i !== idx);
      const res = await projectService.update(projectId, { components: next });
      setProject(res.data.project);
      showToast('Component removed.', 'info');
    } catch (err) {
      showToast(err.message || 'Could not remove component.', 'error');
    }
  };

  const handleRemoveEnhancement = async (idx) => {
    try {
      const next = (project.upgradeIdeas || []).filter((_, i) => i !== idx);
      const res = await projectService.update(projectId, { upgradeIdeas: next });
      setProject(res.data.project);
      showToast('Enhancement removed.', 'info');
    } catch (err) {
      showToast(err.message || 'Could not remove enhancement.', 'error');
    }
  };

  const handleDeleteTask = async (taskId) => {
    try {
      await taskService.remove(taskId);
      setTasks((prev) => prev.filter((t) => t._id !== taskId));
      showToast('Task removed.', 'info');
    } catch (err) {
      showToast(err.message || 'Could not remove task.', 'error');
    }
  };

  const handleDeleteIssue = async (issueId) => {
    try {
      await issueService.remove(issueId);
      setIssues((prev) => prev.filter((i) => i._id !== issueId));
      showToast('Issue removed.', 'info');
    } catch (err) {
      showToast(err.message || 'Could not remove issue.', 'error');
    }
  };

  const handleAssignSave = async () => {
    try {
      const res = await projectService.assignDevelopers(projectId, {
        outgoingDeveloper: assignForm.outgoingDeveloper || null,
        incomingDeveloper: assignForm.incomingDeveloper || null,
      });
      setProject(res.data.project);
      showToast('Project holders updated.', 'success');
    } catch (err) {
      showToast(err.message || 'Update failed.', 'error');
    }
  };

  const handleAddUpgrade = async (e) => {
    e.preventDefault();
    if (!newUpgrade.trim()) return;
    try {
      const res = await projectService.update(projectId, {
        upgradeIdeas: [...(project.upgradeIdeas || []), newUpgrade.trim()],
      });
      setProject(res.data.project);
      setNewUpgrade('');
      showToast('Upgrade idea added.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not add upgrade idea.', 'error');
    }
  };

  const handleAddPaper = async (e) => {
    e.preventDefault();
    if (!newPaper.title.trim()) return;
    try {
      const res = await projectService.update(projectId, {
        literatureSurvey: [
          ...(project.literatureSurvey || []),
          { ...newPaper, title: newPaper.title.trim() },
        ],
      });
      setProject(res.data.project);
      setNewPaper({ title: '', authors: '', year: String(new Date().getFullYear()), venue: '', url: '', summary: '' });
      showToast('Literature survey paper added.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not add paper.', 'error');
    }
  };

  const handleAddPart = async (e) => {
    e.preventDefault();
    if (!newPart.name.trim()) return;
    try {
      const res = await projectService.update(projectId, {
        components: [
          ...(project.components || []),
          {
            ...newPart,
            name: newPart.name.trim(),
            quantity: Number(newPart.quantity) || 1,
            unitCost: Number(newPart.unitCost) || 0,
          },
        ],
      });
      setProject(res.data.project);
      setNewPart({ name: '', category: 'electronic', quantity: 1, unitCost: 0, vendorName: '', purchaseUrl: '', notes: '' });
      showToast('Component added.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not add component.', 'error');
    }
  };

  const handleAddTask = async (e) => {
    e.preventDefault();
    if (!taskForm.title.trim()) return;
    try {
      const res = await taskService.create({ ...taskForm, project: projectId, dueDate: taskForm.dueDate || null });
      setTasks((prev) => [res.data.task, ...prev]);
      setTaskForm({ title: '', status: 'pending', priority: 'medium', dueDate: '' });
      showToast('Task added.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not add task.', 'error');
    }
  };

  const handleToggleTaskStatus = async (task) => {
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    try {
      const res = await taskService.update(task._id, { status: nextStatus });
      setTasks((prev) => prev.map((t) => (t._id === task._id ? res.data.task : t)));
    } catch (err) {
      showToast(err.message || 'Could not update task.', 'error');
    }
  };

  const handleAddIssue = async (e) => {
    e.preventDefault();
    try {
      const res = await issueService.create({ ...issueForm, project: projectId });
      setIssues((prev) => [res.data.issue, ...prev]);
      setIssueForm({ title: '', description: '', severity: 'medium', troubleshootingNotes: '' });
      showToast('Bug note added.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not add bug.', 'error');
    }
  };

  const openEditModal = () => {
    setEditForm({
      title: project.title || '',
      domain: project.domain || 'software',
      yearLabel: project.yearLabel || '',
      description: project.description || '',
      objectives: project.objectives || '',
      codeDescription: project.codeDescription || '',
      upgradeIdeas: (project.upgradeIdeas || []).join('\n'),
      status: project.status || 'active',
      priority: project.priority || 'medium',
      progress: project.progress ?? 0,
      technologies: (project.technologies || []).join(', '),
      repositoryUrl: project.repositoryUrl || '',
    });
    setShowEditModal(true);
  };

  const handleSaveProjectEdit = async (e) => {
    e.preventDefault();
    setEditSaving(true);
    try {
      const res = await projectService.update(projectId, {
        ...editForm,
        progress: Number(editForm.progress) || 0,
      });
      setProject(res.data.project);
      setShowEditModal(false);
      showToast('Project updated.', 'success');
    } catch (err) {
      showToast(err.message || 'Could not update project.', 'error');
    } finally {
      setEditSaving(false);
    }
  };

  const handleDeleteProject = async () => {
    try {
      await projectService.remove(projectId);
      showToast('Project deleted.', 'success');
      navigate('/projects');
    } catch (err) {
      showToast(err.message || 'Failed to delete project.', 'error');
    }
  };

  if (loading) return <LoadingSpinner label="Loading project details..." />;
  if (error) return <div className="alert alert-danger">{error}</div>;
  if (!project) return null;

  const totalCost = (project.components || []).reduce(
    (sum, c) => sum + (Number(c.unitCost) || 0) * (Number(c.quantity) || 1),
    0
  );
  const currentHolder = project.incomingDeveloper;
  const previousHolder = project.outgoingDeveloper;
  const neitherOpted = !currentHolder && !previousHolder;

  return (
    <PageTransition>
      {/* Hero Banner */}
      <header className="detail-hero">
        <div className="detail-hero-main">
          <div style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Link to="/projects" className="btn btn-secondary btn-sm">← All Projects</Link>
            <ProjectMetaStrip
              domain={project.domain || 'software'}
              status={project.status}
              startDate={project.startDate}
              yearLabel={project.yearLabel}
            />
          </div>
          <AnimatedHeadline text={project.title} />
          <div className="project-quick-links" style={{ marginTop: 14 }}>
            <Link to="/dependencies" className="quick-link-chip">
              <IconNetwork />
              <span>Dependency Map</span>
            </Link>
            <Link to="/project-ai" className="quick-link-chip">
              <IconSpark />
              <span>Project Assistant</span>
            </Link>
            <Link to="/weekly-tasks" className="quick-link-chip">
              <IconCheckSquare />
              <span>Weekly Tasks</span>
            </Link>
            <Link to="/expenses" className="quick-link-chip">
              <IconWallet />
              <span>Expenses</span>
            </Link>
          </div>
        </div>

        <div className="detail-hero-actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              downloadProjectReport(project, tasks, issues);
              showToast('Project report downloaded (.md).', 'success');
            }}
          >
            Export Report (.md)
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => window.print()}
          >
            Print / PDF
          </button>
          {!currentHolder && (
            <PopButton className="btn btn-primary" onClick={() => setShowAdoptModal(true)}>
              Adopt Project
            </PopButton>
          )}
          {canEdit && (
            <button type="button" className="btn btn-secondary" onClick={openEditModal}>
              Edit Details
            </button>
          )}
          {isAdmin && (
            <button type="button" className="btn btn-danger" onClick={() => setShowDeleteConfirm(true)}>
              Delete
            </button>
          )}
        </div>
      </header>

      {/* Top Metrics */}
      <Reveal>
        <div className="grid-4">
          <div className="stat-card">
            <span className="stat-label">Completed</span>
            <span className="stat-value"><CountUp to={project.progress} suffix="%" /></span>
            <div className="progress-track progress-track-lg">
              <div className="progress-fill" style={{ width: `${project.progress}%` }} />
            </div>
          </div>
          <div className="stat-card">
            <span className="stat-label">Survey Papers</span>
            <span className="stat-value"><CountUp to={project.literatureSurvey?.length || 0} /></span>
            <span className="stat-meta">Literature references</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Tools &amp; Parts</span>
            <span className="stat-value">
              <CountUp to={(project.technologies?.length || 0) + (project.components?.length || 0)} />
            </span>
            <span className="stat-meta">
              {totalCost > 0 ? `Est. ₹${totalCost.toLocaleString('en-IN')}` : 'No cost added'}
            </span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Upgrade Ideas</span>
            <span className="stat-value"><CountUp to={project.upgradeIdeas?.length || 0} /></span>
            <span className="stat-meta">Features to add next</span>
          </div>
        </div>
      </Reveal>

      {/* Team Members (2–4 mandatory) */}
      <Reveal delay={0.04}>
        <section className="detail-section">
          <div className="detail-section-header">
            <div>
              <h2 className="detail-section-title">
                Team Members ({project.teamMembers?.length || 0})
              </h2>
              <p className="detail-section-subtitle">
                Contributors assigned to this project (minimum 2, maximum 4).
              </p>
            </div>
          </div>

          {Array.isArray(project.teamMembers) && project.teamMembers.length > 0 ? (
            <div className="grid-4">
              {project.teamMembers.map((memberName, idx) => (
                <div
                  key={`${memberName}-${idx}`}
                  className="holder-tile"
                  style={{ display: 'flex', alignItems: 'center', gap: 12 }}
                >
                  <div className="avatar">{getInitials(memberName)}</div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {memberName}
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                      Member {idx + 1}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="card-description">No team members recorded yet.</p>
          )}
        </section>
      </Reveal>

      {/* Project Holders & Previous Holder Contact Card */}
      <Reveal delay={0.04}>
        <section className="detail-section">
          <div className="detail-section-header">
            <div className="detail-section-heading">
              <span className="section-icon-box" aria-hidden="true">
                <IconUser />
              </span>
              <div>
                <h2 className="detail-section-title">Project Holders &amp; Contact Details</h2>
                <p className="detail-section-subtitle">
                  Direct contact information for the current owner and previous project lead.
                </p>
              </div>
            </div>
            {!currentHolder && (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowAdoptModal(true)}>
                Adopt Project
              </button>
            )}
          </div>

          {neitherOpted ? (
            <div className="alert alert-warning">
              <strong>Unassigned — Select &quot;Adopt Project&quot; to register and take ownership.</strong>
            </div>
          ) : (
            <div className="holders-panel">
              {/* Current Holder Card */}
              <div className="contact-card contact-card--current">
                <div className="contact-card-head">
                  <div className="avatar avatar-lg" style={{ width: 46, height: 46, fontSize: 16 }}>
                    {getInitials(project.adoptionDetails?.fullName || currentHolder?.name || '?')}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <span className="contact-role-pill is-current">Current Owner</span>
                    <div className={currentHolder ? 'holder-tile-value' : 'project-holder-empty'}>
                      {project.adoptionDetails?.fullName || currentHolder?.name || 'Unassigned'}
                    </div>
                  </div>
                </div>

                {currentHolder && (
                  <div className="contact-rows">
                    <div className="contact-row">
                      <span className="contact-label">Email</span>
                      {project.adoptionDetails?.email || currentHolder?.email ? (
                        <a
                          href={`mailto:${project.adoptionDetails?.email || currentHolder?.email}`}
                          className="inline-link contact-value"
                        >
                          {project.adoptionDetails?.email || currentHolder?.email}
                        </a>
                      ) : (
                        <span className="contact-value">—</span>
                      )}
                    </div>
                    <div className="contact-row">
                      <span className="contact-label">Phone</span>
                      <span className="contact-value">
                        {project.adoptionDetails?.phone || currentHolder?.phone || 'Not shared'}
                      </span>
                    </div>
                    <div className="contact-row">
                      <span className="contact-label">College / Institution</span>
                      <span className="contact-value">
                        {project.adoptionDetails?.institution || currentHolder?.organization || '—'}
                      </span>
                    </div>
                    <div className="contact-row">
                      <span className="contact-label">Branch / Batch</span>
                      <span className="contact-value">
                        {[project.adoptionDetails?.department || currentHolder?.department, project.adoptionDetails?.yearOrBatch]
                          .filter(Boolean)
                          .join(' · ') || '—'}
                      </span>
                    </div>
                  </div>
                )}

                {project.adoptionDetails?.notes && (
                  <div className="contact-note">
                    <strong>Planned Work:</strong> {project.adoptionDetails.notes}
                  </div>
                )}
              </div>

              {/* Previous Holder Contact Details Card */}
              <div className="contact-card contact-card--previous">
                <div className="contact-card-head">
                  <div
                    className="avatar avatar-lg"
                    style={{
                      width: 46,
                      height: 46,
                      fontSize: 16,
                      background: 'var(--brand-secondary)',
                      color: '#ffffff',
                    }}
                  >
                    {getInitials(project.previousHolderContact?.fullName || previousHolder?.name || 'P')}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <span className="contact-role-pill is-previous">Previous Lead</span>
                    <div className="holder-tile-value">
                      {project.previousHolderContact?.fullName || previousHolder?.name || 'None'}
                    </div>
                  </div>
                </div>

                {(project.previousHolderContact?.email || previousHolder?.email) && (
                  <div className="contact-rows">
                    <div className="contact-row">
                      <span className="contact-label">Email</span>
                      <a
                        href={`mailto:${project.previousHolderContact?.email || previousHolder?.email}`}
                        className="inline-link contact-value"
                      >
                        {project.previousHolderContact?.email || previousHolder?.email}
                      </a>
                    </div>
                    <div className="contact-row">
                      <span className="contact-label">Phone</span>
                      <span className="contact-value">
                        {project.previousHolderContact?.phone || previousHolder?.phone || 'Not shared'}
                      </span>
                    </div>
                    <div className="contact-row">
                      <span className="contact-label">College / Institution</span>
                      <span className="contact-value">
                        {project.previousHolderContact?.institution || previousHolder?.organization || '—'}
                      </span>
                    </div>
                    <div className="contact-row">
                      <span className="contact-label">Branch / Department</span>
                      <span className="contact-value">
                        {project.previousHolderContact?.department || previousHolder?.department || '—'}
                      </span>
                    </div>
                  </div>
                )}

                {project.previousHolderContact?.availability && (
                  <div className="contact-note">
                    <strong>Best Time to Reach:</strong> {project.previousHolderContact.availability}
                  </div>
                )}
              </div>
            </div>
          )}

          {isAdmin && (
            <div className="detail-form-drawer">
              <div className="tech-stack-label">Update Assigned Holders</div>
              <div className="grid-3">
                <select
                  className="select"
                  value={assignForm.outgoingDeveloper}
                  onChange={(e) => setAssignForm((p) => ({ ...p, outgoingDeveloper: e.target.value }))}
                >
                  <option value="">Previous Lead: None</option>
                  {developers.map((d) => (
                    <option key={d.id} value={d.id}>{d.name} ({d.email})</option>
                  ))}
                </select>
                <select
                  className="select"
                  value={assignForm.incomingDeveloper}
                  onChange={(e) => setAssignForm((p) => ({ ...p, incomingDeveloper: e.target.value }))}
                >
                  <option value="">Current Owner: Unassigned</option>
                  {developers.map((d) => (
                    <option key={d.id} value={d.id}>{d.name} ({d.email})</option>
                  ))}
                </select>
                <button type="button" className="btn btn-primary btn-sm" onClick={handleAssignSave}>
                  Save Holders
                </button>
              </div>
            </div>
          )}
        </section>
      </Reveal>

      {/* Complete Summary */}
      <Reveal delay={0.05}>
        <section className="detail-section">
          <div className="detail-section-header">
            <div className="detail-section-heading">
              <span className="section-icon-box" aria-hidden="true">
                <IconFileText />
              </span>
              <div>
                <h2 className="detail-section-title">Complete Summary</h2>
                <p className="detail-section-subtitle">What this project does, its goal, and source repository.</p>
              </div>
            </div>
            {project.repositoryUrl && (
              <a href={project.repositoryUrl} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
                Open Repository ↗
              </a>
            )}
          </div>

          <p className="detail-summary-text">{project.description}</p>

          {project.objectives && (
            <div className="detail-goal-box">
              <span className="detail-goal-label">Primary Objective</span>
              <span className="detail-goal-text">{project.objectives}</span>
            </div>
          )}
        </section>
      </Reveal>

      {/* Literature Survey Papers */}
      <Reveal delay={0.05}>
        <section className="detail-section">
          <div className="detail-section-header">
            <div className="detail-section-heading">
              <span className="section-icon-box" aria-hidden="true">
                <IconFolder />
              </span>
              <div>
                <h2 className="detail-section-title">
                  Literature Survey Papers ({project.literatureSurvey?.length || 0})
                </h2>
                <p className="detail-section-subtitle">
                  Research papers, journals, and key takeaways supporting this project.
                </p>
              </div>
            </div>
            {canEdit && (
              <button
                type="button"
                className={`btn btn-sm ${showAddPaper ? 'btn-secondary' : 'btn-primary'}`}
                onClick={() => setShowAddPaper((prev) => !prev)}
              >
                {showAddPaper ? 'Close' : '+ Add Paper'}
              </button>
            )}
          </div>

          {canEdit && showAddPaper && (
            <form className="detail-form-drawer" onSubmit={(e) => { handleAddPaper(e); setShowAddPaper(false); }}>
              <div className="tech-stack-label">Add Reference Paper</div>
              <div className="grid-3">
                <input className="input" placeholder="Paper title" value={newPaper.title} onChange={(e) => setNewPaper((p) => ({ ...p, title: e.target.value }))} required />
                <input className="input" placeholder="Authors" value={newPaper.authors} onChange={(e) => setNewPaper((p) => ({ ...p, authors: e.target.value }))} />
                <input className="input" placeholder="Year (e.g. 2024)" value={newPaper.year} onChange={(e) => setNewPaper((p) => ({ ...p, year: e.target.value }))} />
              </div>
              <div className="grid-2">
                <input className="input" placeholder="Journal / Conference" value={newPaper.venue} onChange={(e) => setNewPaper((p) => ({ ...p, venue: e.target.value }))} />
                <input className="input" placeholder="Paper Link (https://...)" value={newPaper.url} onChange={(e) => setNewPaper((p) => ({ ...p, url: e.target.value }))} />
              </div>
              <textarea className="textarea" rows={2} placeholder="Short summary of findings..." value={newPaper.summary} onChange={(e) => setNewPaper((p) => ({ ...p, summary: e.target.value }))} />
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary btn-sm">Save Paper</button>
              </div>
            </form>
          )}

          {(project.literatureSurvey || []).length === 0 ? (
            <p className="card-description">No literature survey papers added yet.</p>
          ) : (
            <div className="paper-grid">
              {project.literatureSurvey.map((paper, idx) => (
                <article key={`${paper.title}-${idx}`} className="paper-card">
                  <div className="paper-card-header">
                    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, minWidth: 0 }}>
                      <span className="paper-index">{String(idx + 1).padStart(2, '0')}</span>
                      <div className="paper-card-title">{paper.title}</div>
                    </div>
                    {paper.year && <span className="badge badge-neutral">{paper.year}</span>}
                  </div>
                  {(paper.authors || paper.venue) && (
                    <div className="paper-card-meta">
                      {[paper.authors, paper.venue].filter(Boolean).join(' · ')}
                    </div>
                  )}
                  {paper.summary && <p className="paper-card-summary">{paper.summary}</p>}
                  <div className="paper-card-footer">
                    {paper.url ? (
                      <a href={paper.url} target="_blank" rel="noreferrer" className="inline-link" style={{ fontSize: 12.5 }}>
                        Read Paper ↗
                      </a>
                    ) : (
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>No external link</span>
                    )}
                    {canEdit && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleRemovePaper(idx)}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </Reveal>

      {/* Tools & Components Used */}
      <Reveal delay={0.05}>
        <section className="detail-section">
          <div className="detail-section-header">
            <div className="detail-section-heading">
              <span className="section-icon-box" aria-hidden="true">
                <IconWallet />
              </span>
              <div>
                <h2 className="detail-section-title">Tools &amp; Components Used</h2>
                <p className="detail-section-subtitle">
                  Software stack, hardware parts, quantities, and where each item was purchased.
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {totalCost > 0 && (
                <span className="badge badge-info" style={{ fontSize: 12.5, padding: '5px 11px' }}>
                  Est. Total: ₹{totalCost.toLocaleString('en-IN')}
                </span>
              )}
              {canEdit && (
                <button
                  type="button"
                  className={`btn btn-sm ${showAddPart ? 'btn-secondary' : 'btn-primary'}`}
                  onClick={() => setShowAddPart((prev) => !prev)}
                >
                  {showAddPart ? 'Close' : '+ Add Part'}
                </button>
              )}
            </div>
          </div>

          {canEdit && showAddPart && (
            <form className="detail-form-drawer" onSubmit={(e) => { handleAddPart(e); setShowAddPart(false); }}>
              <div className="tech-stack-label">Add Component or Tool</div>
              <div className="grid-3">
                <input className="input" placeholder="Part name" value={newPart.name} onChange={(e) => setNewPart((p) => ({ ...p, name: e.target.value }))} required />
                <select className="select" value={newPart.category} onChange={(e) => setNewPart((p) => ({ ...p, category: e.target.value }))}>
                  <option value="electronic">Electronic</option>
                  <option value="mechanical">Mechanical</option>
                  <option value="sensor">Sensor</option>
                  <option value="actuator">Motor / Actuator</option>
                  <option value="tool">Tool / Material</option>
                  <option value="software">Software / Cloud</option>
                </select>
                <input className="input" placeholder="Store / Vendor" value={newPart.vendorName} onChange={(e) => setNewPart((p) => ({ ...p, vendorName: e.target.value }))} />
              </div>
              <div className="grid-4">
                <input type="number" min="1" className="input" placeholder="Qty" value={newPart.quantity} onChange={(e) => setNewPart((p) => ({ ...p, quantity: e.target.value }))} />
                <input type="number" min="0" className="input" placeholder="Unit Cost (₹)" value={newPart.unitCost} onChange={(e) => setNewPart((p) => ({ ...p, unitCost: e.target.value }))} />
                <input className="input" placeholder="Purchase Link (https://...)" value={newPart.purchaseUrl} onChange={(e) => setNewPart((p) => ({ ...p, purchaseUrl: e.target.value }))} />
                <input className="input" placeholder="Specs / notes" value={newPart.notes} onChange={(e) => setNewPart((p) => ({ ...p, notes: e.target.value }))} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="submit" className="btn btn-primary btn-sm">Save Part</button>
              </div>
            </form>
          )}

          {(project.technologies || []).length > 0 && (
            <div className="tech-stack-block">
              <span className="tech-stack-label">Tech Stack &amp; Platforms</span>
              <div className="tag-list">
                {project.technologies.map((tech) => (
                  <span key={tech} className="badge badge-neutral" style={{ fontWeight: 600 }}>
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          )}

          {(project.components || []).length === 0 ? (
            <p className="card-description">No hardware components or purchase details listed yet.</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Component / Part</th>
                    <th>Type</th>
                    <th>Qty</th>
                    <th>Cost</th>
                    <th>Where Purchased</th>
                    <th>Specs / Notes</th>
                    {canEdit && <th style={{ textAlign: 'right' }}>Action</th>}
                  </tr>
                </thead>
                <tbody>
                  {project.components.map((c, idx) => (
                    <tr key={`${c.name}-${idx}`}>
                      <td><strong>{c.name}</strong></td>
                      <td><StatusBadge value={c.category} /></td>
                      <td>{c.quantity}</td>
                      <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>
                        {c.unitCost > 0 ? `₹${(c.unitCost * c.quantity).toLocaleString('en-IN')}` : 'Free'}
                      </td>
                      <td>
                        <div>{c.vendorName || '—'}</div>
                        {c.purchaseUrl && (
                          <a href={c.purchaseUrl} target="_blank" rel="noreferrer" className="inline-link" style={{ fontSize: 12 }}>
                            Store link ↗
                          </a>
                        )}
                      </td>
                      <td style={{ color: 'var(--text-secondary)' }}>{c.notes || '—'}</td>
                      {canEdit && (
                        <td style={{ textAlign: 'right' }}>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleRemovePart(idx)}
                          >
                            Remove
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </Reveal>

      {/* Complete Code & Build Description */}
      <Reveal delay={0.05}>
        <section className="detail-section">
          <div className="detail-section-header">
            <div className="detail-section-heading">
              <span className="section-icon-box" aria-hidden="true">
                <IconNetwork />
              </span>
              <div>
                <h2 className="detail-section-title">Complete Code &amp; Build Guide</h2>
                <p className="detail-section-subtitle">
                  Step-by-step explanation of the code, firmware, wiring, or mechanical design.
                </p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {project.codeDescription && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    navigator.clipboard?.writeText(project.codeDescription);
                    setCopiedGuide(true);
                    showToast('Build guide copied to clipboard.', 'info');
                    window.setTimeout(() => setCopiedGuide(false), 1800);
                  }}
                >
                  {copiedGuide ? 'Copied ✓' : 'Copy Guide'}
                </button>
              )}
              {canEdit && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={openEditModal}>
                  Edit Guide
                </button>
              )}
            </div>
          </div>

          {project.codeDescription ? (
            <div className="code-shell">
              <div className="code-shell-bar">
                <span className="code-shell-label">
                  <span className="code-shell-dots" aria-hidden="true">
                    <span /><span /><span />
                  </span>
                  build-guide.txt
                </span>
                <span style={{ fontSize: 11.5, color: '#94a3b8' }}>Technical Notes</span>
              </div>
              <pre className="mono-block">{project.codeDescription}</pre>
            </div>
          ) : (
            <p className="card-description">No detailed code or build guide added yet.</p>
          )}
        </section>
      </Reveal>

      {/* Proposed Enhancements */}
      <Reveal delay={0.05}>
        <section className="detail-section">
          <div className="detail-section-header">
            <div className="detail-section-heading">
              <span className="section-icon-box" aria-hidden="true">
                <IconSpark />
              </span>
              <div>
                <h2 className="detail-section-title">
                  Proposed Enhancements ({project.upgradeIdeas?.length || 0})
                </h2>
                <p className="detail-section-subtitle">
                  Recommended upgrades and new features ready for the next contributor.
                </p>
              </div>
            </div>
            {canEdit && (
              <button
                type="button"
                className={`btn btn-sm ${showAddUpgrade ? 'btn-secondary' : 'btn-primary'}`}
                onClick={() => setShowAddUpgrade((prev) => !prev)}
              >
                {showAddUpgrade ? 'Close' : '+ Add Enhancement'}
              </button>
            )}
          </div>

          {canEdit && showAddUpgrade && (
            <form className="detail-form-drawer" onSubmit={(e) => { handleAddUpgrade(e); setShowAddUpgrade(false); }}>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                <input
                  className="input"
                  style={{ flex: 1, minWidth: 220 }}
                  placeholder="Describe a proposed feature or improvement..."
                  value={newUpgrade}
                  onChange={(e) => setNewUpgrade(e.target.value)}
                  required
                />
                <button type="submit" className="btn btn-primary btn-sm">Save Enhancement</button>
              </div>
            </form>
          )}

          {(project.upgradeIdeas || []).length === 0 ? (
            <p className="card-description">No enhancements documented yet.</p>
          ) : (
            <div className="form-stack" style={{ gap: 10 }}>
              {project.upgradeIdeas.map((idea, idx) => (
                <div key={`${idea}-${idx}`} className="upgrade-item" style={{ justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <span className="upgrade-num">{String(idx + 1).padStart(2, '0')}</span>
                    <span>{idea}</span>
                  </div>
                  {canEdit && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() => handleRemoveEnhancement(idx)}
                      style={{ flexShrink: 0 }}
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </Reveal>

      {/* Tasks & Open Issues (clearly distinct blue vs red headers) */}
      <Reveal delay={0.05}>
        <div className="grid-2">
          <section className="detail-section">
            <div className="detail-section-header">
              <div className="detail-section-heading">
                <span className="section-icon-box" aria-hidden="true">
                  <IconCheckSquare />
                </span>
                <div>
                  <h2 className="detail-section-title">Tasks ({tasks.length})</h2>
                  <p className="detail-section-subtitle">Action items and milestones.</p>
                </div>
              </div>
              <Link to="/weekly-tasks" className="inline-link" style={{ fontSize: 12.5 }}>
                Weekly Plan →
              </Link>
            </div>

            <form style={{ display: 'flex', gap: 8 }} onSubmit={handleAddTask}>
              <input className="input" placeholder="Add a quick task..." value={taskForm.title} onChange={(e) => setTaskForm((p) => ({ ...p, title: e.target.value }))} required />
              <button type="submit" className="btn btn-primary btn-sm" style={{ flexShrink: 0 }}>Add</button>
            </form>

            {tasks.length === 0 ? (
              <p className="card-description">No tasks logged yet.</p>
            ) : (
              <div className="form-stack" style={{ gap: 8 }}>
                {tasks.map((t) => (
                  <div key={t._id} className={`detail-task-row ${t.status === 'completed' ? 'is-done' : ''}`}>
                    <span style={{ fontSize: 13.5, fontWeight: 500 }}>{t.title}</span>
                    <div className="card-action-group" style={{ flexShrink: 0 }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${t.status === 'completed' ? 'btn-secondary' : 'btn-primary'}`}
                        onClick={() => handleToggleTaskStatus(t)}
                      >
                        {t.status === 'completed' ? 'Completed' : 'Complete'}
                      </button>
                      {canEdit && (
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeleteTask(t._id)}>
                          Remove
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="detail-section">
            <div className="detail-section-header">
              <div className="detail-section-heading">
                <span className="section-icon-box is-danger" aria-hidden="true">
                  <IconAlert />
                </span>
                <div>
                  <h2 className="detail-section-title">
                    Open Issues ({issues.filter((i) => i.status !== 'resolved').length})
                  </h2>
                  <p className="detail-section-subtitle">Known bugs and troubleshooting notes.</p>
                </div>
              </div>
              <button
                type="button"
                className={`btn btn-sm ${showAddIssue ? 'btn-secondary' : 'btn-danger'}`}
                onClick={() => setShowAddIssue((prev) => !prev)}
              >
                {showAddIssue ? 'Close' : '+ Report Issue'}
              </button>
            </div>

            {showAddIssue && (
              <form className="detail-form-drawer" onSubmit={(e) => { handleAddIssue(e); setShowAddIssue(false); }}>
                <div className="grid-2">
                  <input className="input" placeholder="Issue title" value={issueForm.title} onChange={(e) => setIssueForm((p) => ({ ...p, title: e.target.value }))} required />
                  <select className="select" value={issueForm.severity} onChange={(e) => setIssueForm((p) => ({ ...p, severity: e.target.value }))}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <textarea className="textarea" rows={2} placeholder="Describe the issue and observed behavior..." value={issueForm.description} onChange={(e) => setIssueForm((p) => ({ ...p, description: e.target.value }))} required />
                <input className="input" placeholder="Resolution steps or workaround (optional)" value={issueForm.troubleshootingNotes} onChange={(e) => setIssueForm((p) => ({ ...p, troubleshootingNotes: e.target.value }))} />
                <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                  <button type="submit" className="btn btn-danger btn-sm">Submit Issue</button>
                </div>
              </form>
            )}

            {issues.length === 0 ? (
              <p className="card-description">No open issues reported.</p>
            ) : (
              <div className="form-stack" style={{ gap: 10 }}>
                {issues.map((issue) => (
                  <div key={issue._id} className="bug-card">
                    <div className="bug-card-header">
                      <strong style={{ fontSize: 13.5, color: 'var(--text-primary)' }}>{issue.title}</strong>
                      <div className="card-action-group">
                        <StatusBadge value={issue.severity} />
                        {canEdit && (
                          <button type="button" className="btn btn-danger btn-sm" onClick={() => handleDeleteIssue(issue._id)}>
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="paper-card-summary">{issue.description}</p>
                    {issue.troubleshootingNotes && (
                      <div className="contact-note" style={{ marginTop: 2 }}>
                        <strong>Workaround:</strong> {issue.troubleshootingNotes}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </Reveal>

      {/* Embedded Gemini Project Assistant for continuing development */}
      <Reveal>
        <ProjectAIChatBox project={project} />
      </Reveal>

      <ConfirmDialog
        open={showDeleteConfirm}
        title="Delete this project?"
        message={`This permanently removes "${project.title}" and its linked records.`}
        confirmLabel="Delete Project"
        onConfirm={handleDeleteProject}
        onCancel={() => setShowDeleteConfirm(false)}
      />

      <AdoptProjectModal
        open={showAdoptModal}
        project={project}
        onClose={() => setShowAdoptModal(false)}
        onSuccess={(updated) => setProject(updated)}
      />

      {showEditModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <form className="modal-card modal-card-lg form-stack" onSubmit={handleSaveProjectEdit}>
            <h3 className="card-title">Edit Project</h3>
            <div className="grid-3">
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label className="form-label">Title</label>
                <input className="input" value={editForm.title} onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label className="form-label">Department</label>
                <select className="select" value={editForm.domain} onChange={(e) => setEditForm((p) => ({ ...p, domain: e.target.value }))}>
                  <option value="electronics">Electronics and Communication</option>
                  <option value="software">Computer Science</option>
                  <option value="mechanical">Mechanical</option>
                </select>
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Short Summary</label>
              <textarea className="textarea" rows={2} value={editForm.description} onChange={(e) => setEditForm((p) => ({ ...p, description: e.target.value }))} required />
            </div>
            <div className="grid-3">
              <div className="form-group">
                <label className="form-label">Status</label>
                <select className="select" value={editForm.status} onChange={(e) => setEditForm((p) => ({ ...p, status: e.target.value }))}>
                  <option value="completed">Completed</option>
                  <option value="active">Active</option>
                  <option value="handover_in_progress">In Progress</option>
                  <option value="planning">Planning</option>
                  <option value="on_hold">On Hold</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Completed (%)</label>
                <input type="number" min="0" max="100" className="input" value={editForm.progress} onChange={(e) => setEditForm((p) => ({ ...p, progress: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Year</label>
                <input className="input" value={editForm.yearLabel} onChange={(e) => setEditForm((p) => ({ ...p, yearLabel: e.target.value }))} />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Tools / Tech Stack (comma-separated)</label>
              <input className="input" value={editForm.technologies} onChange={(e) => setEditForm((p) => ({ ...p, technologies: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">Complete Code / Build Description</label>
              <textarea className="textarea" rows={5} value={editForm.codeDescription} onChange={(e) => setEditForm((p) => ({ ...p, codeDescription: e.target.value }))} />
            </div>
            <div className="form-group">
              <label className="form-label">Upgrade Ideas (one per line)</label>
              <textarea className="textarea" rows={3} value={editForm.upgradeIdeas} onChange={(e) => setEditForm((p) => ({ ...p, upgradeIdeas: e.target.value }))} />
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setShowEditModal(false)} disabled={editSaving}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={editSaving}>{editSaving ? 'Saving...' : 'Save Changes'}</button>
            </div>
          </form>
        </div>
      )}
    </PageTransition>
  );
}
