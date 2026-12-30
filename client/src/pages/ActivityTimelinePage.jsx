import React, { useCallback, useEffect, useState } from 'react';
import { activityService } from '../services/activityService';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { Pagination } from '../components/common/Pagination';
import { formatDateTime, formatRoleLabel } from '../utils/formatters';

export function ActivityTimelinePage() {
  const [activities, setActivities] = useState([]);
  const [meta, setMeta] = useState(null);
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadActivities = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await activityService.list({ entityType, page, limit: 20 });
      setActivities(res?.data?.activities || []);
      setMeta(res?.meta || null);
    } catch (err) {
      setError(err.message || 'Could not load activity log.');
    } finally {
      setLoading(false);
    }
  }, [entityType, page]);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-heading">Activity Log</h1>
          <p className="page-subheading">
            Chronological record of project updates, adoptions, weekly tasks, and account changes.
          </p>
        </div>
        <select
          className="select"
          style={{ minWidth: 180 }}
          value={entityType}
          onChange={(e) => {
            setEntityType(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Activity Types</option>
          <option value="project">Projects</option>
          <option value="task">Tasks</option>
          <option value="issue">Issues</option>
          <option value="module">Architecture Modules</option>
          <option value="dependency">Dependencies</option>
          <option value="handover">Handovers</option>
          <option value="user">Users</option>
        </select>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <LoadingSpinner label="Loading activity timeline..." />
      ) : activities.length === 0 ? (
        <div className="empty-state">
          <h2 className="empty-state-title">No activities recorded yet</h2>
          <p className="empty-state-text">
            Actions across projects, tasks, issues, and user profiles will appear chronologically here.
          </p>
        </div>
      ) : (
        <>
          <section className="card form-stack" style={{ gap: 10 }}>
            {activities.map((act) => (
              <div key={act._id} className="roadmap-item">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                    <span className="badge badge-indigo">{act.entityType}</span>
                    <span className="project-code">{act.action}</span>
                    {act.project?.title && <span className="badge badge-neutral">{act.project.title}</span>}
                  </div>
                  <div className="roadmap-item-title">{act.summary}</div>
                  <div className="roadmap-item-desc">
                    {act.actor?.name || 'System'} ({formatRoleLabel(act.actor?.role)}) ·{' '}
                    {formatDateTime(act.createdAt)}
                  </div>
                </div>
              </div>
            ))}
          </section>
          <Pagination meta={meta} onPageChange={setPage} />
        </>
      )}
    </>
  );
}
