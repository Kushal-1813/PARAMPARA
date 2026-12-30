import React from 'react';

const LABEL_MAP = {
  // Domains
  software: 'Computer Science',
  electronics: 'Electronics and Communication',
  mechanical: 'Mechanical',
  iot_robotics: 'Electronics and Communication',
  research: 'Computer Science',
  other: 'Engineering',
  // Project statuses
  planning: 'Planning',
  active: 'Active',
  handover_in_progress: 'Handover In Progress',
  completed: 'Completed',
  on_hold: 'On Hold',
  archived: 'Archived',
  // Handover statuses
  draft: 'Draft',
  submitted: 'Submitted',
  under_review: 'Under Review',
  clarification_requested: 'Clarification Requested',
  resubmitted: 'Resubmitted',
  accepted: 'Accepted',
  rejected: 'Rejected',
  // Priorities & severities
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
  // Tasks & issues
  pending: 'Pending',
  in_progress: 'In Progress',
  blocked: 'Blocked',
  open: 'Open',
  resolved: 'Resolved',
  wont_fix: "Won't Fix",
};

const TONE_MAP = {
  // Domains (neutral professional slate)
  software: 'badge-neutral',
  electronics: 'badge-neutral',
  mechanical: 'badge-neutral',
  iot_robotics: 'badge-neutral',
  research: 'badge-neutral',
  other: 'badge-neutral',
  // Positive / Complete (Emerald Green)
  completed: 'badge-success',
  accepted: 'badge-success',
  resolved: 'badge-success',
  // Active / Neutral (Slate)
  active: 'badge-neutral',
  handover_in_progress: 'badge-neutral',
  submitted: 'badge-neutral',
  under_review: 'badge-neutral',
  resubmitted: 'badge-neutral',
  in_progress: 'badge-neutral',
  draft: 'badge-neutral',
  planning: 'badge-neutral',
  archived: 'badge-neutral',
  low: 'badge-neutral',
  wont_fix: 'badge-neutral',
  // Attention / Critical / Error (Crimson Red)
  clarification_requested: 'badge-danger',
  pending: 'badge-neutral',
  on_hold: 'badge-danger',
  medium: 'badge-neutral',
  high: 'badge-danger',
  critical: 'badge-danger',
  rejected: 'badge-danger',
  blocked: 'badge-danger',
  open: 'badge-danger',
};

export function StatusBadge({ value }) {
  const tone = TONE_MAP[value] || 'badge-neutral';
  const label = LABEL_MAP[value] || value || 'Unknown';
  return <span className={`badge ${tone}`}>{label}</span>;
}
