import React, { useCallback, useEffect, useState } from 'react';
import { handoverService } from '../services/handoverService';
import { StatusBadge } from '../components/common/StatusBadge';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { formatDateTime } from '../utils/formatters';

export function VersionHistoryPage() {
  const [handovers, setHandovers] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [versions, setVersions] = useState([]);
  const [fromVer, setFromVer] = useState('');
  const [toVer, setToVer] = useState('');
  const [comparison, setComparison] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  const loadVersions = useCallback(async (id) => {
    if (!id) return;
    setError('');
    setComparison(null);
    try {
      const res = await handoverService.getVersions(id);
      const list = res?.data?.versions || [];
      setVersions(list);
      if (list.length >= 2) {
        setToVer(String(list[0].versionNumber));
        setFromVer(String(list[1].versionNumber));
      } else if (list.length === 1) {
        setToVer(String(list[0].versionNumber));
        setFromVer(String(list[0].versionNumber));
      }
    } catch (err) {
      setError(err.message || 'Could not load version history.');
    }
  }, []);

  useEffect(() => {
    loadVersions(selectedId);
  }, [selectedId, loadVersions]);

  const handleCompare = async () => {
    if (!selectedId || !fromVer || !toVer) return;
    setError('');
    try {
      const res = await handoverService.compareVersions(selectedId, fromVer, toVer);
      setComparison(res.data);
    } catch (err) {
      setError(err.message || 'Comparison failed.');
    }
  };

  if (loading) return <LoadingSpinner label="Loading version history..." />;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-heading">Version History</h1>
          <p className="page-subheading">
            Immutable audit snapshots preserved for every submission, revision, approval, and rejection.
          </p>
        </div>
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
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {versions.length === 0 ? (
        <div className="empty-state">
          <h2 className="empty-state-title">No past versions yet</h2>
          <p className="empty-state-text">
            Snapshots are created automatically the first time a handover is submitted.
          </p>
        </div>
      ) : (
        <>
          <section className="card">
            <h2 className="card-title" style={{ marginBottom: 12 }}>Saved Versions ({versions.length})</h2>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Version</th>
                    <th>Status Transition</th>
                    <th>Updated By</th>
                    <th>Changed Sections</th>
                    <th>Date</th>
                    <th>Summary</th>
                  </tr>
                </thead>
                <tbody>
                  {versions.map((v) => (
                    <tr key={v._id}>
                      <td><strong>v{v.versionNumber}</strong></td>
                      <td>
                        {v.previousStatus ? `${v.previousStatus} → ` : ''}
                        <StatusBadge value={v.newStatus} />
                      </td>
                      <td>{v.updatedBy?.name || 'System'}</td>
                      <td>{v.changedSections?.length || 0} section(s)</td>
                      <td>{formatDateTime(v.createdAt)}</td>
                      <td style={{ color: 'var(--text-secondary)' }}>{v.changeSummary || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card form-stack">
            <div className="card-header" style={{ marginBottom: 0 }}>
              <h2 className="card-title">Compare Two Versions</h2>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <select className="select" value={fromVer} onChange={(e) => setFromVer(e.target.value)}>
                  {versions.map((v) => (
                    <option key={v._id} value={v.versionNumber}>From v{v.versionNumber}</option>
                  ))}
                </select>
                <select className="select" value={toVer} onChange={(e) => setToVer(e.target.value)}>
                  {versions.map((v) => (
                    <option key={v._id} value={v.versionNumber}>To v{v.versionNumber}</option>
                  ))}
                </select>
                <button type="button" className="btn btn-primary btn-sm" onClick={handleCompare}>
                  Compare
                </button>
              </div>
            </div>

            {comparison && (
              <>
                <div className="alert alert-info">
                  <span>
                    Found <strong>{comparison.changedCount}</strong> changed section(s) between{' '}
                    <strong>v{comparison.fromVersion.versionNumber}</strong> and{' '}
                    <strong>v{comparison.toVersion.versionNumber}</strong>.
                  </span>
                </div>
                {comparison.diffs
                  .filter((d) => d.changed)
                  .map((d) => (
                    <div key={d.key} className="section-preview form-stack" style={{ gap: 8 }}>
                      <div className="section-preview-title">{d.label}</div>
                      <div className="grid-2">
                        <div>
                          <span className="form-hint">v{comparison.fromVersion.versionNumber} (Before)</span>
                          <p className="section-preview-body" style={{ marginTop: 4 }}>
                            {d.before || 'Empty'}
                          </p>
                        </div>
                        <div>
                          <span className="form-hint">v{comparison.toVersion.versionNumber} (After)</span>
                          <p className="section-preview-body" style={{ marginTop: 4, color: 'var(--text-primary)' }}>
                            {d.after || 'Empty'}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
              </>
            )}
          </section>
        </>
      )}
    </>
  );
}
