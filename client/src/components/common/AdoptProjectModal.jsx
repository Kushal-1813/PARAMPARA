import React, { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { projectService } from '../../services/projectService';
import { TeamMembersInput } from './TeamMembersInput';

function normalizeLocalTeam(list) {
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    const cleaned = String(raw || '').trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }
  return out;
}

export function AdoptProjectModal({ open, project, onClose, onSuccess }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    institution: '',
    department: '',
    yearOrBatch: '',
    notes: '',
  });
  const [teamMembers, setTeamMembers] = useState(['', '']);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setForm({
      fullName: user?.name || '',
      email: user?.email || '',
      phone: user?.phone || '',
      institution: user?.organization || '',
      department: user?.department || '',
      yearOrBatch: String(new Date().getFullYear()),
      notes: '',
    });
    setTeamMembers([user?.name || '', '']);
  }, [open, user]);

  if (!open || !project) return null;

  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const cleanedTeam = normalizeLocalTeam(teamMembers);
    if (cleanedTeam.length < 2) {
      setError('Please enter at least 2 unique team member names.');
      return;
    }
    if (cleanedTeam.length > 4) {
      setError('A project can have at most 4 team members.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await projectService.adopt(project._id, {
        ...form,
        teamMembers: cleanedTeam,
      });
      showToast(res.message || `Registered for "${project.title}"!`, 'success');
      onSuccess(res.data.project);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not complete registration.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="adopt-modal-title">
      <form className="modal-card modal-card-lg form-stack" onSubmit={handleSubmit}>
        <div className="detail-section-header">
          <div>
            <h3 id="adopt-modal-title" className="card-title">
              Adopt &amp; Register for {project.title}
            </h3>
            <p className="card-description">
              Enter your contact details, college information, and 2–4 team members to claim this project.
            </p>
          </div>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}

        <div className="grid-2">
          <div className="form-group">
            <label className="form-label" htmlFor="adopt-name">Full Name *</label>
            <input
              id="adopt-name"
              className="input"
              placeholder="Your full name"
              value={form.fullName}
              onChange={(e) => update('fullName', e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="adopt-email">Email / Gmail *</label>
            <input
              id="adopt-email"
              type="email"
              className="input"
              placeholder="you@gmail.com"
              value={form.email}
              onChange={(e) => update('email', e.target.value)}
              required
            />
          </div>
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label className="form-label" htmlFor="adopt-phone">Phone Number *</label>
            <input
              id="adopt-phone"
              type="tel"
              className="input"
              placeholder="+91 98765 43210"
              value={form.phone}
              onChange={(e) => update('phone', e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="adopt-batch">Year / Batch</label>
            <input
              id="adopt-batch"
              className="input"
              placeholder="e.g. 2026 / 3rd Year"
              value={form.yearOrBatch}
              onChange={(e) => update('yearOrBatch', e.target.value)}
            />
          </div>
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label className="form-label" htmlFor="adopt-college">College / Institution *</label>
            <input
              id="adopt-college"
              className="input"
              placeholder="Enter college or organization name"
              value={form.institution}
              onChange={(e) => update('institution', e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="adopt-dept">Department / Branch</label>
            <input
              id="adopt-dept"
              className="input"
              placeholder="e.g. Computer Science / Mechanical"
              value={form.department}
              onChange={(e) => update('department', e.target.value)}
            />
          </div>
        </div>

        <TeamMembersInput
          value={teamMembers}
          onChange={setTeamMembers}
          idPrefix="adopt-team-member"
        />

        <div className="form-group">
          <label className="form-label" htmlFor="adopt-notes">Planned Upgrades / Notes (optional)</label>
          <textarea
            id="adopt-notes"
            className="textarea"
            rows={2}
            placeholder="Briefly mention what features or improvements you plan to add..."
            value={form.notes}
            onChange={(e) => update('notes', e.target.value)}
          />
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Submitting...' : 'Confirm & Adopt Project'}
          </button>
        </div>
      </form>
    </div>
  );
}
