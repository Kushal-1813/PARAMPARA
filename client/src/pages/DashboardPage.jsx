import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { dashboardService } from '../services/dashboardService';
import { projectService } from '../services/projectService';
import { ProjectMetaStrip } from '../components/common/ProjectMetaStrip';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import {
  AnimatedHeadline,
  CountUp,
  PageTransition,
  Reveal,
  TiltCard,
} from '../components/Animations';

export function DashboardPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [myProjects, setMyProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // iOS-style selection mode state
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const canDelete = user?.role === 'admin';

  useEffect(() => {
    let active = true;
    dashboardService
      .getSummary()
      .then((res) => {
        if (active) setMyProjects(res?.data?.myProjects || []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load your projects.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const toggleSelectMode = () => {
    setSelectMode((prev) => !prev);
    setSelectedIds([]);
  };

  const toggleProjectSelection = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === myProjects.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(myProjects.map((p) => p.id));
    }
  };

  const handleConfirmDelete = async () => {
    if (selectedIds.length === 0) return;
    setDeleting(true);
    const idsToDelete = [...selectedIds];
    try {
      await Promise.all(idsToDelete.map((id) => projectService.remove(id)));
      setMyProjects((prev) => prev.filter((p) => !idsToDelete.includes(p.id)));
      showToast(
        idsToDelete.length === 1
          ? 'Project deleted.'
          : `${idsToDelete.length} projects deleted.`,
        'success'
      );
      setSelectedIds([]);
      setSelectMode(false);
      setConfirmOpen(false);
    } catch (err) {
      showToast(err.message || 'Could not delete selected project(s).', 'error');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading your projects..." />;

  const avgCompletion =
    myProjects.length > 0
      ? Math.round(
          myProjects.reduce((sum, p) => sum + (Number(p.progress) || 0), 0) / myProjects.length
        )
      : 0;

  const selectedProjects = myProjects.filter((p) => selectedIds.includes(p.id));
  const deleteMessage =
    selectedProjects.length === 1
      ? `Permanently delete "${selectedProjects[0].title}" along with its linked tasks, issues, and records? This cannot be undone.`
      : `Permanently delete ${selectedProjects.length} selected projects along with their linked tasks, issues, and records? This cannot be undone.`;

  return (
    <PageTransition>
      <div className="page-header">
        <div>
          <AnimatedHeadline text={`Welcome, ${user?.name || 'Member'}`} />
          <p className="page-subheading">
            Assigned projects and individual completion status.
          </p>
        </div>
        <Link to="/projects" className="btn btn-primary btn-sm">
          Browse Projects
        </Link>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="grid-2">
        <Reveal delay={0.05}>
          <TiltCard className="stat-card">
            <span className="stat-label">Assigned Projects</span>
            <span className="stat-value" style={{ fontSize: 34 }}>
              <CountUp to={myProjects.length} />
            </span>
            <span className="stat-meta">
              {myProjects.length === 1 ? '1 active assignment' : `${myProjects.length} active assignments`}
            </span>
          </TiltCard>
        </Reveal>

        <Reveal delay={0.12}>
          <TiltCard className="stat-card">
            <span className="stat-label">Average Completion</span>
            <span className="stat-value" style={{ fontSize: 34 }}>
              <CountUp to={avgCompletion} suffix="%" />
            </span>
            <div className="progress-track progress-track-lg" style={{ marginTop: 4 }}>
              <div className="progress-fill" style={{ width: `${avgCompletion}%` }} />
            </div>
          </TiltCard>
        </Reveal>
      </div>

      <Reveal delay={0.16}>
        <section className="detail-section">
          <div className="detail-section-header">
            <h2 className="detail-section-title">My Projects ({myProjects.length})</h2>
            {canDelete && myProjects.length > 0 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {selectMode && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={toggleSelectAll}
                  >
                    {selectedIds.length === myProjects.length ? 'Clear All' : 'Select All'}
                  </button>
                )}
                <button
                  type="button"
                  className={`btn btn-sm ${selectMode ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={toggleSelectMode}
                >
                  {selectMode ? 'Done' : 'Select'}
                </button>
              </div>
            )}
          </div>

          {myProjects.length === 0 ? (
            <div className="empty-state" style={{ border: 'none', padding: 32 }}>
              <h3 className="empty-state-title">No Projects Assigned</h3>
              <p className="empty-state-text">
                Open the Project Repository and select &quot;Adopt Project&quot; to register and begin.
              </p>
              <Link to="/projects" className="btn btn-primary" style={{ marginTop: 8 }}>
                Explore Projects
              </Link>
            </div>
          ) : (
            <div className="form-stack" style={{ gap: 12 }}>
              {myProjects.map((project, idx) => {
                const isSelected = selectedIds.includes(project.id);
                const rowContent = (
                  <>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minWidth: 200 }}>
                        <strong style={{ fontSize: 15.5, color: 'var(--text-primary)' }}>
                          {project.title}
                        </strong>
                        <ProjectMetaStrip
                          domain={project.domain || 'software'}
                          status={project.status}
                          startDate={project.startDate}
                          compact
                        />
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <strong style={{ fontSize: 16, color: 'var(--brand-primary)' }}>
                          <CountUp to={project.progress} suffix="%" />
                        </strong>
                      </div>
                    </div>

                    <div className="progress-track progress-track-lg">
                      <div className="progress-fill" style={{ width: `${project.progress}%` }} />
                    </div>
                  </>
                );

                return (
                  <Reveal key={project.id} delay={idx * 0.05}>
                    {selectMode ? (
                      <div
                        role="checkbox"
                        aria-checked={isSelected}
                        tabIndex={0}
                        onClick={() => toggleProjectSelection(project.id)}
                        onKeyDown={(e) => {
                          if (e.key === ' ' || e.key === 'Enter') {
                            e.preventDefault();
                            toggleProjectSelection(project.id);
                          }
                        }}
                        className={`section-preview ios-select-row ${isSelected ? 'is-selected' : ''}`}
                      >
                        <span className={`ios-check-circle ${isSelected ? 'checked' : ''}`} aria-hidden="true">
                          {isSelected ? '✓' : ''}
                        </span>
                        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
                          {rowContent}
                        </div>
                      </div>
                    ) : (
                      <Link
                        to={`/projects/${project.id}`}
                        className="section-preview"
                        style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 10,
                          background: 'var(--bg-surface)',
                        }}
                      >
                        {rowContent}
                      </Link>
                    )}
                  </Reveal>
                );
              })}
            </div>
          )}
        </section>
      </Reveal>

      {/* iOS-style floating Delete overlay pinned to viewport via portal */}
      {selectMode &&
        selectedIds.length > 0 &&
        createPortal(
          <div className="ios-action-bar" role="region" aria-label="Selected projects actions">
            <span className="ios-action-count">
              {selectedIds.length} {selectedIds.length === 1 ? 'project' : 'projects'} selected
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedIds([])}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => setConfirmOpen(true)}
              >
                Delete ({selectedIds.length})
              </button>
            </div>
          </div>,
          document.body
        )}

      <ConfirmDialog
        open={confirmOpen}
        title={selectedProjects.length === 1 ? 'Delete project?' : `Delete ${selectedProjects.length} projects?`}
        message={deleteMessage}
        confirmLabel={selectedProjects.length === 1 ? 'Delete' : `Delete ${selectedProjects.length}`}
        cancelLabel="Cancel"
        variant="danger"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => !deleting && setConfirmOpen(false)}
      />
    </PageTransition>
  );
}
