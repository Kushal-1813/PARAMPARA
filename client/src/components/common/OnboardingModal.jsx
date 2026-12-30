import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { authService } from '../../services/authService';
import { projectService } from '../../services/projectService';
import { Logo } from './Logo';
import { ProjectMetaStrip } from './ProjectMetaStrip';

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

const INTEREST_OPTIONS = [
  'Embedded Systems',
  'IoT & Sensors',
  'Web Development',
  'Artificial Intelligence',
  'Robotics & Control',
  'CAD & Prototyping',
  'Signal Processing',
  'Data Science',
  'Cloud & DevOps',
  'Automation',
];

export function OnboardingModal() {
  const { user, updateUserState } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const shouldShow = Boolean(user && user.onboardingCompleted === false);

  const [step, setStep] = useState(1); // 1: Profile details, 2: Project search
  const [form, setForm] = useState({
    organization: '',
    graduationYear: '',
    department: '',
  });
  const [interests, setInterests] = useState([]);
  const [customInterest, setCustomInterest] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Step 2 live project search
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (!shouldShow) return;
    setForm({
      organization: user?.organization || '',
      graduationYear: user?.graduationYear || String(new Date().getFullYear()),
      department: user?.department || '',
    });
    setInterests(Array.isArray(user?.fieldsOfInterest) ? user.fieldsOfInterest : []);
  }, [shouldShow, user]);

  useEffect(() => {
    if (!shouldShow || step !== 2) return;
    let active = true;
    const timer = window.setTimeout(() => {
      setSearching(true);
      projectService
        .list({ search: searchQuery.trim(), limit: 6, sort: '-progress' })
        .then((res) => {
          if (active) setSearchResults(res?.data?.projects || []);
        })
        .catch(() => {
          if (active) setSearchResults([]);
        })
        .finally(() => {
          if (active) setSearching(false);
        });
    }, 180);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [shouldShow, step, searchQuery]);

  // Prevent background scrolling while blurred overlay is active
  useEffect(() => {
    if (!shouldShow) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [shouldShow]);

  if (!shouldShow) return null;

  const toggleInterest = (topic) => {
    setInterests((prev) =>
      prev.includes(topic) ? prev.filter((item) => item !== topic) : [...prev, topic]
    );
  };

  const addCustomInterest = () => {
    const trimmed = customInterest.trim();
    if (!trimmed) return;
    if (!interests.some((i) => i.toLowerCase() === trimmed.toLowerCase())) {
      setInterests((prev) => [...prev, trimmed].slice(0, 12));
    }
    setCustomInterest('');
  };

  const handleSaveStepOne = async (e) => {
    e.preventDefault();
    setError('');

    if (form.organization.trim().length < 2) {
      setError('Please enter the name of your college or institution.');
      return;
    }
    if (!form.graduationYear) {
      setError('Please select your year of graduation.');
      return;
    }
    if (!form.department) {
      setError('Please select your academic branch or department.');
      return;
    }
    if (interests.length === 0) {
      setError('Please choose at least one field of interest.');
      return;
    }

    setSaving(true);
    try {
      const res = await authService.updateProfile({
        organization: form.organization.trim(),
        graduationYear: form.graduationYear,
        department: form.department,
        fieldsOfInterest: interests,
      });
      if (res?.data?.user) {
        updateUserState(res.data.user);
      }
      setStep(2);
    } catch (err) {
      setError(err.message || 'Could not save your details.');
    } finally {
      setSaving(false);
    }
  };

  const handleFinish = async (targetPath = '') => {
    setSaving(true);
    setError('');
    try {
      const res = await authService.updateProfile({
        organization: form.organization.trim(),
        graduationYear: form.graduationYear,
        department: form.department,
        fieldsOfInterest: interests,
        onboardingCompleted: true,
      });
      if (res?.data?.user) {
        updateUserState(res.data.user);
      }
      showToast('Your profile is ready. Welcome to Parampara!', 'success');
      if (targetPath) navigate(targetPath);
    } catch (err) {
      setError(err.message || 'Could not complete setup.');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="onboarding-backdrop" role="dialog" aria-modal="true" aria-labelledby="onboarding-title">
      <div className="onboarding-card">
        <div className="onboarding-header">
          <Logo size={28} />
          <div className="onboarding-steps" aria-label={`Step ${step} of 2`}>
            <span className={`onboarding-step-pill ${step === 1 ? 'active' : 'done'}`}>
              1. Your Profile
            </span>
            <span className={`onboarding-step-pill ${step === 2 ? 'active' : ''}`}>
              2. Find Projects
            </span>
          </div>
        </div>

        {step === 1 ? (
          <form className="form-stack" onSubmit={handleSaveStepOne} noValidate>
            <div>
              <h2 id="onboarding-title" className="onboarding-title">
                Complete your academic profile
              </h2>
              <p className="onboarding-subtitle">
                Tell us a bit about your background so we can organize your profile and help you discover relevant projects.
              </p>
            </div>

            {error && <div className="alert alert-danger">{error}</div>}

            <div className="form-group">
              <label className="form-label" htmlFor="onb-college">
                Which college or institution do you attend?
              </label>
              <input
                id="onb-college"
                className="input"
                placeholder="e.g. BMS Institute of Technology & Management"
                value={form.organization}
                onChange={(e) => setForm((p) => ({ ...p, organization: e.target.value }))}
                required
              />
            </div>

            <div className="grid-2" style={{ gap: 14 }}>
              <div className="form-group">
                <label className="form-label" htmlFor="onb-year">
                  What is your year of graduation?
                </label>
                <select
                  id="onb-year"
                  className="select"
                  value={form.graduationYear}
                  onChange={(e) => setForm((p) => ({ ...p, graduationYear: e.target.value }))}
                  required
                >
                  <option value="">Select year</option>
                  {GRAD_YEARS.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="onb-branch">
                  Which branch or department are you in?
                </label>
                <select
                  id="onb-branch"
                  className="select"
                  value={form.department}
                  onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                  required
                >
                  <option value="">Select branch</option>
                  {BRANCH_OPTIONS.map((branch) => (
                    <option key={branch} value={branch}>
                      {branch}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">
                Which fields interest you most?
              </label>
              <div className="interest-chip-grid">
                {INTEREST_OPTIONS.map((topic) => {
                  const selected = interests.includes(topic);
                  return (
                    <button
                      key={topic}
                      type="button"
                      className={`interest-chip ${selected ? 'selected' : ''}`}
                      onClick={() => toggleInterest(topic)}
                    >
                      {selected ? '✓ ' : ''}
                      {topic}
                    </button>
                  );
                })}
                {interests
                  .filter((topic) => !INTEREST_OPTIONS.includes(topic))
                  .map((custom) => (
                    <button
                      key={custom}
                      type="button"
                      className="interest-chip selected"
                      onClick={() => toggleInterest(custom)}
                    >
                      ✓ {custom}
                    </button>
                  ))}
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
                <input
                  className="input"
                  placeholder="Add another interest (optional)"
                  value={customInterest}
                  onChange={(e) => setCustomInterest(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addCustomInterest();
                    }
                  }}
                />
                <button type="button" className="btn btn-secondary btn-sm" onClick={addCustomInterest} style={{ flexShrink: 0 }}>
                  Add
                </button>
              </div>
            </div>

            <div className="onboarding-footer">
              <span className="form-hint">
                Saved directly to your profile. You can update these anytime.
              </span>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save & Continue →'}
              </button>
            </div>
          </form>
        ) : (
          <div className="form-stack">
            <div>
              <h2 id="onboarding-title" className="onboarding-title">
                Search for a project to explore
              </h2>
              <p className="onboarding-subtitle">
                Look up projects by title, technology, component, or department — or head straight to your dashboard.
              </p>
            </div>

            {error && <div className="alert alert-danger">{error}</div>}

            <div className="form-group">
              <label className="form-label" htmlFor="onb-search">
                Search projects
              </label>
              <input
                id="onb-search"
                className="input"
                placeholder="Try searching ESP32, robotics, billing, CNC, or sensors..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
              />
            </div>

            <div className="onboarding-results">
              {searching ? (
                <div style={{ padding: 20, textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
                  Searching projects...
                </div>
              ) : searchResults.length === 0 ? (
                <div style={{ padding: 20, textAlign: 'center', fontSize: 13, color: 'var(--text-muted)' }}>
                  No projects match &ldquo;{searchQuery}&rdquo;. Try another keyword or open your dashboard.
                </div>
              ) : (
                searchResults.map((proj) => (
                  <button
                    key={proj._id}
                    type="button"
                    className="onboarding-result-row"
                    onClick={() => handleFinish(`/projects/${proj._id}`)}
                    disabled={saving}
                  >
                    <div style={{ minWidth: 0, textAlign: 'left', flex: 1 }}>
                      <div style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--text-primary)' }}>
                        {proj.title}
                      </div>
                      <div style={{ marginTop: 4 }}>
                        <ProjectMetaStrip
                          domain={proj.domain || 'software'}
                          startDate={proj.startDate}
                          compact
                        />
                      </div>
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--brand-primary)', flexShrink: 0 }}>
                      {proj.progress ?? 0}% →
                    </span>
                  </button>
                ))
              )}
            </div>

            <div className="onboarding-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setStep(1)}
                disabled={saving}
              >
                ← Back
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => handleFinish('')}
                disabled={saving}
              >
                {saving ? 'Finishing...' : 'Go to Dashboard'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
