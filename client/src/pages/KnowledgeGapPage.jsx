import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { handoverService } from '../services/handoverService';
import { StatusBadge } from '../components/common/StatusBadge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { formatDateTime } from '../utils/formatters';

export function KnowledgeGapPage() {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [handovers, setHandovers] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [risks, setRisks] = useState([]);
  const [filterStatus, setFilterStatus] = useState('all');
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');

  const [resolvingRisk, setResolvingRisk] = useState(null);
  const [resolutionNote, setResolutionNote] = useState('');

  useEffect(() => {
    handoverService
      .list({ limit: 50 })
      .then((res) => {
        const list = res?.data?.handovers || [];
        setHandovers(list);
        if (list.length > 0) setSelectedId(list[0]._id);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const loadRisks = useCallback(async (id, notify = false) => {
    if (!id) return;
    setScanning(true);
    setError('');
    try {
      const res = await handoverService.getRisks(id);
      setRisks(res?.data?.risks || []);
      if (notify) showToast('Knowledge gap scan completed.', 'success');
    } catch (err) {
      setError(err.message || 'Could not load knowledge gaps.');
    } finally {
      setScanning(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (selectedId) loadRisks(selectedId, false);
  }, [selectedId, loadRisks]);

  const canResolve = user?.role === 'admin' || user?.role === 'outgoing_dev';

  const handleUpdateRisk = async (riskId, nextStatus, note = '') => {
    try {
      const res = await handoverService.updateRiskStatus(selectedId, riskId, {
        status: nextStatus,
        resolutionNote: note,
      });
      setRisks(res.data.risks || []);
      setResolvingRisk(null);
      setResolutionNote('');
      showToast(`Risk marked as ${nextStatus}.`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to update risk status.', 'error');
    }
  };

  const visibleRisks = risks.filter((r) =>
    filterStatus === 'all' ? true : r.status === filterStatus
  );

  const openCount = risks.filter((r) => r.status === 'open').length;
  const criticalCount = risks.filter((r) => r.status === 'open' && r.severity === 'critical').length;
  const resolvedCount = risks.filter((r) => r.status === 'resolved').length;

  if (loading) return <LoadingSpinner label="Loading knowledge gap workspace..." />;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-heading">Missing Info</h1>
          <p className="page-subheading">
            Spot missing setup steps, security warnings, and unexplained bugs before handing over.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <select
            className="select"
            style={{ minWidth: 260 }}
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            {handovers.length === 0 && <option value="">No handovers available</option>}
            {handovers.map((h) => (
              <option key={h._id} value={h._id}>
                {h.project?.code} — {h.title}
              </option>
            ))}
          </select>
          {selectedId && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={scanning}
              onClick={() => loadRisks(selectedId, true)}
            >
              {scanning ? 'Scanning...' : 'Re-scan Gaps'}
            </button>
          )}
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {!selectedId ? (
        <div className="empty-state">
          <h2 className="empty-state-title">No handovers available</h2>
          <p className="empty-state-text">Create a handover inside a project to detect knowledge gaps.</p>
          <Link to="/projects" className="btn btn-primary">Go to Projects</Link>
        </div>
      ) : (
        <>
          <div className="grid-3">
            <div className="stat-card">
              <span className="stat-label">Open Risks</span>
              <span className="stat-value">{openCount}</span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Critical Open</span>
              <span className="stat-value" style={{ color: criticalCount > 0 ? 'var(--danger)' : 'var(--success)' }}>
                {criticalCount}
              </span>
            </div>
            <div className="stat-card">
              <span className="stat-label">Resolved</span>
              <span className="stat-value" style={{ color: 'var(--success)' }}>{resolvedCount}</span>
            </div>
          </div>

          <div className="tabs">
            {['all', 'open', 'resolved'].map((st) => (
              <button
                key={st}
                type="button"
                className={`tab-btn ${filterStatus === st ? 'active' : ''}`}
                onClick={() => setFilterStatus(st)}
              >
                {st.charAt(0).toUpperCase() + st.slice(1)}
              </button>
            ))}
          </div>

          {visibleRisks.length === 0 ? (
            <div className="empty-state">
              <h2 className="empty-state-title">No matching risks found</h2>
              <p className="empty-state-text">
                {openCount === 0
                  ? 'Great — no missing info or open risks found!'
                  : 'Try switching the status filter above.'}
              </p>
            </div>
          ) : (
            <div className="form-stack" style={{ gap: 12 }}>
              {visibleRisks.map((risk) => (
                <article key={risk._id} className="card form-stack" style={{ gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 6 }}>
                        <StatusBadge value={risk.severity} />
                        <span className="badge badge-neutral">
                          {risk.source === 'deterministic' ? 'Auto Check' : 'AI Tip'}
                        </span>
                        <span className={`badge ${risk.status === 'resolved' ? 'badge-success' : 'badge-warning'}`}>
                          {risk.status}
                        </span>
                      </div>
                      <h2 className="card-title">{risk.title}</h2>
                    </div>

                    {canResolve && (
                      <div>
                        {risk.status === 'open' ? (
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => {
                              setResolvingRisk(risk);
                              setResolutionNote('');
                            }}
                          >
                            Mark Resolved
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => handleUpdateRisk(risk._id, 'open')}
                          >
                            Reopen
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <p className="card-description">{risk.description}</p>
                  <p style={{ fontSize: 13 }}>
                    <strong>Suggested action:</strong> {risk.suggestedAction}
                  </p>
                  {risk.status === 'resolved' && (
                    <div className="alert alert-success">
                      <span>
                        Resolved {risk.resolvedAt ? `on ${formatDateTime(risk.resolvedAt)}` : ''}
                        {risk.resolutionNote ? ` — ${risk.resolutionNote}` : ''}
                      </span>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {resolvingRisk && (
        <div className="modal-backdrop" role="dialog" aria-modal="true">
          <div className="modal-card">
            <h3 className="card-title">Resolve Knowledge Gap</h3>
            <p className="card-description" style={{ marginTop: 6 }}>{resolvingRisk.title}</p>
            <textarea
              className="textarea"
              style={{ marginTop: 12 }}
              placeholder="Optional note explaining how this gap was addressed..."
              value={resolutionNote}
              onChange={(e) => setResolutionNote(e.target.value)}
            />
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setResolvingRisk(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleUpdateRisk(resolvingRisk._id, 'resolved', resolutionNote)}
              >
                Confirm Resolved
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
