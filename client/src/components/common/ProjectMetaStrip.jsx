import React from 'react';
import {
  formatDepartmentLabel,
  formatStartDate,
  formatStatusLabel,
} from '../../utils/formatters';

/**
 * Editorial typographic metadata rail replacing repetitive rounded pill badges.
 * Displays full department name, status indicator dot, and project start date.
 */
export function ProjectMetaStrip({
  domain,
  status,
  startDate,
  yearLabel,
  compact = false,
}) {
  const deptLabel = formatDepartmentLabel(domain);
  const statusLabel = status ? formatStatusLabel(status) : '';
  const startedLabel = formatStartDate(startDate, yearLabel);
  const statusTone =
    status === 'completed'
      ? 'is-complete'
      : status === 'on_hold'
        ? 'is-alert'
        : 'is-active';

  return (
    <div className={`meta-strip ${compact ? 'meta-strip--compact' : ''}`}>
      <div className="meta-strip-cell meta-strip-dept">
        {!compact && <span className="meta-strip-kicker">Department</span>}
        <span className="meta-strip-value">{deptLabel}</span>
      </div>

      {status && (
        <div className="meta-strip-cell">
          {!compact && <span className="meta-strip-kicker">Status</span>}
          <span className={`meta-strip-status ${statusTone}`}>
            <span className="meta-strip-dot" aria-hidden="true" />
            {statusLabel}
          </span>
        </div>
      )}

      {startedLabel && (
        <div className="meta-strip-cell">
          {!compact && <span className="meta-strip-kicker">Started</span>}
          <span className="meta-strip-year">{compact ? `Started ${startedLabel}` : startedLabel}</span>
        </div>
      )}
    </div>
  );
}
