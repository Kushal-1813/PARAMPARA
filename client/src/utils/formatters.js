export function formatDepartmentLabel(domain) {
  switch (domain) {
    case 'electronics':
    case 'iot_robotics':
      return 'Electronics and Communication';
    case 'software':
    case 'research':
      return 'Computer Science';
    case 'mechanical':
      return 'Mechanical';
    default:
      return 'Engineering';
  }
}

export function formatStatusLabel(status) {
  switch (status) {
    case 'completed':
      return 'Completed';
    case 'active':
      return 'Active';
    case 'handover_in_progress':
      return 'In Progress';
    case 'planning':
      return 'Planning';
    case 'on_hold':
      return 'On Hold';
    case 'archived':
      return 'Archived';
    default:
      return status || 'Active';
  }
}

export function formatStartDate(startDate, fallbackYear = '') {
  if (startDate) {
    const date = new Date(startDate);
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
    }
  }
  return fallbackYear || '';
}

export function formatRoleLabel(role) {
  switch (role) {
    case 'admin':
      return 'Administrator';
    case 'outgoing_dev':
      return 'Previous Lead';
    case 'incoming_dev':
      return 'Project Contributor';
    default:
      return role || 'User';
  }
}

export function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function formatDateTime(value) {
  if (!value) return 'Never';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
