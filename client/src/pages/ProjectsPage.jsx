import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { projectService } from '../services/projectService';
import { ProjectMetaStrip } from '../components/common/ProjectMetaStrip';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { Pagination } from '../components/common/Pagination';
import { AdoptProjectModal } from '../components/common/AdoptProjectModal';
import {
  AnimatedHeadline,
  CountUp,
  PageTransition,
  PopButton,
  Reveal,
  TiltCard,
} from '../components/Animations';
import { BlurReveal, RippleButton, SlidingTabs } from '../components/ProAnimations';

export function ProjectsPage() {
  const { user, updateUserState } = useAuth();
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [adoptTarget, setAdoptTarget] = useState(null);
  const [availability, setAvailability] = useState('all'); // 'all' | 'open' | 'adopted' | 'saved'

  const [filters, setFilters] = useState({
    search: '',
    domain: '',
    status: '',
    sort: '-createdAt',
    page: 1,
  });

  const canCreate = user?.role === 'admin' || user?.role === 'outgoing_dev';

  const loadProjects = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await projectService.list({ ...filters, limit: 12 });
      setProjects(res?.data?.projects || []);
      setMeta(res?.meta || null);
    } catch (err) {
      setError(err.message || 'Could not load projects.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const timer = window.setTimeout(loadProjects, 180);
    return () => window.clearTimeout(timer);
  }, [loadProjects]);

  const updateFilter = (key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      page: key === 'page' ? value : 1,
    }));
  };

  const bookmarkedIds = new Set(user?.bookmarkedProjects || []);

  const handleToggleBookmark = async (projectId) => {
    try {
      const res = await projectService.toggleBookmark(projectId);
      if (res?.data?.user) {
        updateUserState(res.data.user);
      }
    } catch {
      // Non-critical toggle error
    }
  };

  const visibleProjects = projects.filter((p) => {
    if (availability === 'open') return !p.incomingDeveloper;
    if (availability === 'adopted') return Boolean(p.incomingDeveloper);
    if (availability === 'saved') return bookmarkedIds.has(p._id);
    return true;
  });

  return (
    <PageTransition>
      <div className="page-header" style={{ alignItems: 'center', marginBottom: -6 }}>
        <BlurReveal>
          <AnimatedHeadline text="Project Repository" />
        </BlurReveal>
        {canCreate && (
          <Link to="/projects/new">
            <RippleButton className="btn btn-primary">+ Add Project</RippleButton>
          </Link>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <SlidingTabs
          active={availability}
          onChange={setAvailability}
          tabs={[
            { value: 'all', label: `All (${projects.length})` },
            { value: 'open', label: `Available to Adopt (${projects.filter((p) => !p.incomingDeveloper).length})` },
            { value: 'adopted', label: `Assigned (${projects.filter((p) => Boolean(p.incomingDeveloper)).length})` },
            { value: 'saved', label: `Saved (${projects.filter((p) => bookmarkedIds.has(p._id)).length})` },
          ]}
        />

        <div className="filter-bar">
        <input
          className="input"
          placeholder="Search projects, tools, parts, or survey papers..."
          value={filters.search}
          onChange={(e) => updateFilter('search', e.target.value)}
        />
        <select
          className="select"
          value={filters.domain}
          onChange={(e) => updateFilter('domain', e.target.value)}
        >
          <option value="">All Departments</option>
          <option value="electronics">Electronics and Communication</option>
          <option value="software">Computer Science</option>
          <option value="mechanical">Mechanical</option>
        </select>
        <select
          className="select"
          value={filters.status}
          onChange={(e) => updateFilter('status', e.target.value)}
        >
          <option value="">All Statuses</option>
          <option value="completed">Completed</option>
          <option value="active">Active</option>
          <option value="handover_in_progress">In Progress</option>
          <option value="planning">Planning</option>
          <option value="on_hold">On Hold</option>
        </select>
        <select
          className="select"
          value={filters.sort}
          onChange={(e) => updateFilter('sort', e.target.value)}
        >
          <option value="-createdAt">Newest First</option>
          <option value="-progress">Most Completed</option>
          <option value="title">Title (A–Z)</option>
        </select>
      </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <LoadingSpinner label="Loading projects..." />
      ) : visibleProjects.length === 0 ? (
        <div className="empty-state">
          <h2 className="empty-state-title">No matching projects found</h2>
          <p className="empty-state-text">
            Adjust your filters or add a new project to the repository.
          </p>
          {canCreate && (
            <Link to="/projects/new" className="btn btn-primary">
              + Add Project
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="project-grid">
            {visibleProjects.map((project, idx) => {
              const currentHolder = project.incomingDeveloper?.name || '';
              const previousHolder = project.outgoingDeveloper?.name || '';
              const neitherOpted = !currentHolder && !previousHolder;
              const isSaved = bookmarkedIds.has(project._id);

              return (
                <Reveal key={project._id} delay={(idx % 2) * 0.08}>
                  <TiltCard
                    className="project-summary-card"
                    style={{ cursor: 'pointer' }}
                    role="link"
                    tabIndex={0}
                    aria-label={`Open ${project.title}`}
                    onClick={(e) => {
                      if (e.target.closest('button, a')) return;
                      navigate(`/projects/${project._id}`);
                    }}
                    onKeyDown={(e) => {
                      if (e.target.closest('button, a')) return;
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(`/projects/${project._id}`);
                      }
                    }}
                  >
                    <div className="project-card-top">
                      <ProjectMetaStrip
                        domain={project.domain || 'software'}
                        startDate={project.startDate}
                        yearLabel={project.yearLabel}
                        compact
                      />
                      <span className="project-card-progress-text">
                        <CountUp to={project.progress} suffix="% completed" />
                      </span>
                    </div>

                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                        <h2 className="project-card-title">{project.title}</h2>
                        <button
                          type="button"
                          className={`btn btn-sm ${isSaved ? 'btn-primary' : 'btn-secondary'}`}
                          onClick={() => handleToggleBookmark(project._id)}
                          aria-label={isSaved ? 'Remove bookmark' : 'Save project'}
                          title={isSaved ? 'Saved' : 'Save project'}
                        >
                          {isSaved ? 'Saved' : 'Save'}
                        </button>
                      </div>
                      <div className="progress-track progress-track-lg" style={{ marginTop: 10 }}>
                        <div
                          className="progress-fill"
                          style={{ width: `${project.progress}%` }}
                        />
                      </div>
                    </div>

                    <div className="project-holders-box">
                      {neitherOpted ? (
                        <span className="project-holder-empty">Unassigned</span>
                      ) : (
                        <>
                          <div className="project-holder-row">
                            <span className="project-holder-label">Current Holder</span>
                            <span
                              className={
                                currentHolder ? 'project-holder-name' : 'project-holder-empty'
                              }
                            >
                              {currentHolder || 'Unassigned'}
                            </span>
                          </div>
                          <div className="project-holder-row">
                            <span className="project-holder-label">Previous Holder</span>
                            <span className="project-holder-name">
                              {previousHolder || 'None'}
                            </span>
                          </div>
                        </>
                      )}
                      {Array.isArray(project.teamMembers) && project.teamMembers.length > 0 && (
                        <div className="project-holder-row" style={{ marginTop: 4 }}>
                          <span className="project-holder-label">Team ({project.teamMembers.length})</span>
                          <span className="project-holder-name" style={{ fontWeight: 500 }}>
                            {project.teamMembers.join(', ')}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="project-card-footer">
                      <span className="project-card-meta">
                        {project.literatureSurvey?.length || 0} papers ·{' '}
                        {(project.technologies?.length || 0) + (project.components?.length || 0)}{' '}
                        tools/parts
                      </span>
                      <div className="card-action-group">
                        {!currentHolder && (
                          <PopButton
                            className="btn btn-secondary btn-sm"
                            onClick={() => setAdoptTarget(project)}
                          >
                            Adopt Project
                          </PopButton>
                        )}
                        <Link to={`/projects/${project._id}`} className="btn btn-primary btn-sm">
                          Open Project →
                        </Link>
                      </div>
                    </div>
                  </TiltCard>
                </Reveal>
              );
            })}
          </div>

          <Pagination meta={meta} onPageChange={(page) => updateFilter('page', page)} />

          <AdoptProjectModal
            open={Boolean(adoptTarget)}
            project={adoptTarget}
            onClose={() => setAdoptTarget(null)}
            onSuccess={(updated) =>
              setProjects((prev) => prev.map((p) => (p._id === updated._id ? updated : p)))
            }
          />
        </>
      )}
    </PageTransition>
  );
}
