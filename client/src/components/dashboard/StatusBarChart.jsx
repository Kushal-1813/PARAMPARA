import React from 'react';

const STATUS_META = {
  draft: { label: 'Draft', color: '#94a3b8' },
  submitted: { label: 'Submitted', color: '#3b82f6' },
  under_review: { label: 'Under Review', color: '#1e6fd9' },
  clarification_requested: { label: 'Clarification', color: '#f59e0b' },
  resubmitted: { label: 'Resubmitted', color: '#0ea5a4' },
  accepted: { label: 'Accepted', color: '#10b981' },
  rejected: { label: 'Rejected', color: '#ef4444' },
};

export function StatusBarChart({ data = [] }) {
  const maxCount = Math.max(1, ...data.map((d) => d.count));
  const total = data.reduce((sum, d) => sum + d.count, 0);

  if (total === 0) {
    return (
      <div className="empty-state" style={{ border: 'none', padding: '24px 12px' }}>
        <p className="empty-state-text">
          No handovers recorded yet. Status distribution will appear here once handovers are created.
        </p>
      </div>
    );
  }

  return (
    <div className="form-stack" style={{ gap: 11 }}>
      {data.map((row) => {
        const meta = STATUS_META[row.status] || { label: row.status, color: '#64748b' };
        const widthPct = Math.round((row.count / maxCount) * 100);
        return (
          <div key={row.status} className="chart-row">
            <div className="chart-label">{meta.label}</div>
            <div className="chart-track">
              <div
                className="chart-bar"
                style={{
                  width: row.count > 0 ? `${Math.max(widthPct, 4)}%` : '0%',
                  backgroundColor: meta.color,
                }}
              />
            </div>
            <div className="chart-count">{row.count}</div>
          </div>
        );
      })}
    </div>
  );
}
