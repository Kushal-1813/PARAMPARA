import React from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../common/StatusBadge';

const HEALTH_BADGE = {
  healthy: { label: 'Healthy', cls: 'badge-success' },
  needs_attention: { label: 'Needs Attention', cls: 'badge-warning' },
  at_risk: { label: 'At Risk', cls: 'badge-danger' },
};

export function HealthList({ items = [] }) {
  if (items.length === 0) {
    return (
      <p className="card-description">
        No projects available yet. Assigned projects will report health here.
      </p>
    );
  }

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Project</th>
            <th>Status</th>
            <th>Progress</th>
            <th>Readiness</th>
            <th>Open Gaps / Bugs</th>
            <th>Health</th>
          </tr>
        </thead>
        <tbody>
          {items.map((p) => {
            const hb = HEALTH_BADGE[p.health] || HEALTH_BADGE.healthy;
            return (
              <tr key={p.id}>
                <td>
                  <Link to={`/projects/${p.id}`} className="inline-link">
                    <strong>{p.code}</strong> — {p.title}
                  </Link>
                </td>
                <td><StatusBadge value={p.status} /></td>
                <td style={{ minWidth: 110 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div className="progress-track" style={{ flex: 1 }}>
                      <div className="progress-fill" style={{ width: `${p.progress}%` }} />
                    </div>
                    <span className="form-hint">{p.progress}%</span>
                  </div>
                </td>
                <td>
                  {p.readinessScore !== null ? (
                    <strong>{p.readinessScore}/100</strong>
                  ) : (
                    <span className="form-hint">—</span>
                  )}
                </td>
                <td>
                  <span className="form-hint">
                    {p.openRisks} risk(s) · {p.openIssues} bug(s)
                  </span>
                </td>
                <td>
                  <span className={`badge ${hb.cls}`}>{hb.label}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
