import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { authService } from '../services/authService';
import { formatDateTime, formatRoleLabel, getInitials } from '../utils/formatters';

const BRANCH_OPTIONS = [
  'Electronics and Communication',
  'Computer Science',
  'Mechanical',
  'Information Science',
  'Electrical and Electronics',
  'Civil Engineering',
  'Other',
];

const GRAD_YEARS = Array.from({ length: 13 }, (_, idx) => String(2030 - idx));

export function ProfilePage() {
  const { user, updateUserState } = useAuth();
  const { showToast } = useToast();

  const [form, setForm] = useState({
    name: user?.name || '',
    organization: user?.organization || '',
    graduationYear: user?.graduationYear || '',
    department: user?.department || '',
    jobTitle: user?.jobTitle || '',
    interestsText: Array.isArray(user?.fieldsOfInterest) ? user.fieldsOfInterest.join(', ') : '',
    bio: user?.bio || '',
    skillsText: Array.isArray(user?.skills) ? user.skills.join(', ') : '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const skills = form.skillsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const fieldsOfInterest = form.interestsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const response = await authService.updateProfile({
        name: form.name.trim(),
        organization: form.organization.trim(),
        graduationYear: form.graduationYear.trim(),
        department: form.department.trim(),
        jobTitle: form.jobTitle.trim(),
        fieldsOfInterest,
        bio: form.bio.trim(),
        skills,
      });

      updateUserState(response.data.user);
      showToast('Profile saved.', 'success');
    } catch (err) {
      setError(err.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-heading">Profile</h1>
          <p className="page-subheading">Your academic background, fields of interest, and contact details.</p>
        </div>
      </div>

      <div className="grid-3">
        <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div className="avatar avatar-lg">{getInitials(user?.name)}</div>
            <div style={{ minWidth: 0 }}>
              <h2 className="card-title">{user?.name}</h2>
              <p className="card-description" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {user?.email}
              </p>
              <div style={{ marginTop: 6 }}>
                <span className="badge badge-neutral">{formatRoleLabel(user?.role)}</span>
              </div>
            </div>
          </div>

          <div className="divider" />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
            <div>
              <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', fontWeight: 600 }}>
                College / Institution
              </div>
              <strong style={{ color: 'var(--text-primary)' }}>{user?.organization || 'Not specified'}</strong>
            </div>
            <div>
              <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', fontWeight: 600 }}>
                Academic Branch
              </div>
              <strong style={{ color: 'var(--text-primary)' }}>{user?.department || 'Not specified'}</strong>
            </div>
            <div>
              <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', fontWeight: 600 }}>
                Year of Graduation
              </div>
              <strong style={{ color: 'var(--text-primary)' }}>{user?.graduationYear || 'Not specified'}</strong>
            </div>
            <div>
              <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', fontWeight: 600 }}>
                Member Since
              </div>
              <strong style={{ color: 'var(--text-primary)' }}>{formatDateTime(user?.createdAt)}</strong>
            </div>
          </div>

          {user?.fieldsOfInterest?.length > 0 && (
            <div>
              <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', fontWeight: 600, marginBottom: 6 }}>
                Fields of Interest
              </div>
              <div className="tag-list">
                {user.fieldsOfInterest.map((topic) => (
                  <span key={topic} className="badge badge-info">
                    {topic}
                  </span>
                ))}
              </div>
            </div>
          )}

          {user?.skills?.length > 0 && (
            <div>
              <div style={{ fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-muted)', fontWeight: 600, marginBottom: 6 }}>
                Technical Skills
              </div>
              <div className="tag-list">
                {user.skills.map((skill) => (
                  <span key={skill} className="badge badge-neutral">
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="card" style={{ gridColumn: 'span 2' }}>
          <div className="card-header">
            <div>
              <h2 className="card-title">Edit Profile Details</h2>
              <p className="card-description">Keep your college details, branch, and interests up to date.</p>
            </div>
          </div>

          <form className="form-stack" onSubmit={handleSubmit}>
            {error && <div className="alert alert-danger">{error}</div>}

            <div className="grid-2" style={{ gap: 14 }}>
              <div className="form-group">
                <label className="form-label" htmlFor="prof-name">
                  Full name
                </label>
                <input
                  id="prof-name"
                  className="input"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  required
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="prof-job">
                  Role / Title
                </label>
                <input
                  id="prof-job"
                  className="input"
                  placeholder="Student / Developer"
                  value={form.jobTitle}
                  onChange={(e) => setForm((p) => ({ ...p, jobTitle: e.target.value }))}
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prof-college">
                College or Institution
              </label>
              <input
                id="prof-college"
                className="input"
                placeholder="Enter your college or institution name"
                value={form.organization}
                onChange={(e) => setForm((p) => ({ ...p, organization: e.target.value }))}
              />
            </div>

            <div className="grid-2" style={{ gap: 14 }}>
              <div className="form-group">
                <label className="form-label" htmlFor="prof-dept">
                  Academic Branch / Department
                </label>
                <select
                  id="prof-dept"
                  className="select"
                  value={form.department}
                  onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                >
                  <option value="">Select branch</option>
                  {BRANCH_OPTIONS.map((branch) => (
                    <option key={branch} value={branch}>
                      {branch}
                    </option>
                  ))}
                  {form.department && !BRANCH_OPTIONS.includes(form.department) && (
                    <option value={form.department}>{form.department}</option>
                  )}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="prof-year">
                  Year of Graduation
                </label>
                <select
                  id="prof-year"
                  className="select"
                  value={form.graduationYear}
                  onChange={(e) => setForm((p) => ({ ...p, graduationYear: e.target.value }))}
                >
                  <option value="">Select year</option>
                  {GRAD_YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prof-interests">
                Fields of interest (comma-separated)
              </label>
              <input
                id="prof-interests"
                className="input"
                placeholder="Embedded Systems, Web Development, Robotics"
                value={form.interestsText}
                onChange={(e) => setForm((p) => ({ ...p, interestsText: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prof-skills">
                Technical skills (comma-separated)
              </label>
              <input
                id="prof-skills"
                className="input"
                placeholder="MongoDB, Express.js, React.js, ESP32"
                value={form.skillsText}
                onChange={(e) => setForm((p) => ({ ...p, skillsText: e.target.value }))}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prof-bio">
                Short bio
              </label>
              <textarea
                id="prof-bio"
                className="textarea"
                placeholder="Share what kinds of projects you enjoy building..."
                value={form.bio}
                onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
              />
            </div>

            <div>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving changes...' : 'Save profile'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </>
  );
}
