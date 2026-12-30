import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { handoverService } from '../services/handoverService';
import { StatusBadge } from '../components/common/StatusBadge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { Pagination } from '../components/common/Pagination';
import { formatDateTime } from '../utils/formatters';

export function HandoversPage() {
  const [handovers, setHandovers] = useState([]);
  const [meta, setMeta] = useState(null);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadHandovers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await handoverService.list({ status, page, limit: 12 });
      setHandovers(res?.data?.handovers || []);
      setMeta(res?.meta || null);
    } catch (err) {
      setError(err.message || 'Could not load handovers.');
    } finally {
      setLoading(false);
    }
  }, [status, page]);

  useEffect(() => {
    loadHandovers();
  }, [loadHandovers]);

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-heading">Handovers</h1>
          <p className="page-subheading">
            Track structured documentation transitions across Draft, Review, Clarification, and Acceptance.
          </p>
        </div>
        <Link to="/projects" className="btn btn-secondary">
          Select Project to Start Handover
        </Link>
      </div>

      <div className="filter-bar">
        <select
          className="select"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="submitted">Submitted</option>
          <option value="under_review">Under Review</option>
          <option value="clarification_requested">Clarification Requested</option>
          <option value="resubmitted">Resubmitted</option>
          <option value="accepted">Accepted</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <LoadingSpinner label="Loading handovers..." />
      ) : handovers.length === 0 ? (
        <div className="empty-state">
          <h2 className="empty-state-title">No handovers yet</h2>
          <p className="empty-state-text">
            Open an assigned project and click &quot;New Handover&quot; to begin structured documentation.
          </p>
          <Link to="/projects" className="btn btn-primary" style={{ marginTop: 8 }}>
            Browse Projects
          </Link>
        </div>
      ) : (
        <>
          <div className="card">
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Handover Title</th>
                    <th>Project</th>
                    <th>Version</th>
                    <th>Status</th>
                    <th>Joining Dev</th>
                    <th>Updated</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {handovers.map((h) => (
                    <tr key={h._id}>
                      <td><strong>{h.title}</strong></td>
                      <td>
                        <Link to={`/projects/${h.project?._id}`} className="inline-link">
                          {h.project?.code} — {h.project?.title}
                        </Link>
                      </td>
                      <td>v{h.versionNumber}</td>
                      <td><StatusBadge value={h.status} /></td>
                      <td>{h.assignedTo?.name || 'Unassigned'}</td>
                      <td>{formatDateTime(h.updatedAt)}</td>
                      <td>
                        <Link to={`/handovers/${h._id}`} className="btn btn-secondary btn-sm">
                          Open
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <Pagination meta={meta} onPageChange={setPage} />
        </>
      )}
    </>
  );
}
