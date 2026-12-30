import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../layouts/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export function RegisterPage() {
  const { register, isAuthenticated } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    jobTitle: '',
    department: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState([]);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setFieldErrors([]);

    if (form.password !== form.confirmPassword) {
      setError('Password and confirmation password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: 'incoming_dev',
        jobTitle: form.jobTitle.trim(),
        department: form.department.trim(),
      };
      const user = await register(payload);
      showToast(`Welcome to Parampara, ${user.name}!`, 'success');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err.message || 'Registration failed.');
      setFieldErrors(err.errors || []);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout>
      <h2 className="auth-card-title">Create your account</h2>
      <p className="auth-card-subtitle">Start browsing projects, tracking weekly tasks, and saving notes.</p>

      <form className="form-stack" style={{ marginTop: 22, gap: 14 }} onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="alert alert-danger" role="alert">
            <div>
              <div>{error}</div>
              {fieldErrors.length > 0 && (
                <ul style={{ margin: '6px 0 0', paddingLeft: 18 }}>
                  {fieldErrors.map((fe, idx) => (
                    <li key={`${fe.field}-${idx}`}>{fe.message}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        <div className="form-group">
          <label className="form-label" htmlFor="reg-name">
            Full name
          </label>
          <input
            id="reg-name"
            type="text"
            className="input"
            placeholder="e.g. Rohan Kulkarni"
            value={form.name}
            onChange={(e) => updateField('name', e.target.value)}
            required
          />
        </div>

        <div className="form-group">
          <label className="form-label" htmlFor="reg-email">
            Email address
          </label>
          <input
            id="reg-email"
            type="email"
            className="input"
            placeholder="name@example.com"
            value={form.email}
            onChange={(e) => updateField('email', e.target.value)}
            autoComplete="email"
            required
          />
        </div>

        <div className="grid-2" style={{ gap: 12 }}>
          <div className="form-group">
            <label className="form-label" htmlFor="reg-job">
              Role / Title (optional)
            </label>
            <input
              id="reg-job"
              type="text"
              className="input"
              placeholder="Student / Developer"
              value={form.jobTitle}
              onChange={(e) => updateField('jobTitle', e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="reg-dept">
              Department (optional)
            </label>
            <input
              id="reg-dept"
              type="text"
              className="input"
              placeholder="Computer Science"
              value={form.department}
              onChange={(e) => updateField('department', e.target.value)}
            />
          </div>
        </div>

        <div className="grid-2" style={{ gap: 12 }}>
          <div className="form-group">
            <label className="form-label" htmlFor="reg-password">
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              className="input"
              placeholder="Min 8 chars, A-z, 0-9"
              value={form.password}
              onChange={(e) => updateField('password', e.target.value)}
              autoComplete="new-password"
              required
            />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="reg-confirm">
              Confirm password
            </label>
            <input
              id="reg-confirm"
              type="password"
              className="input"
              placeholder="Re-enter password"
              value={form.confirmPassword}
              onChange={(e) => updateField('confirmPassword', e.target.value)}
              autoComplete="new-password"
              required
            />
          </div>
        </div>

        <button type="submit" className="btn btn-primary btn-block" style={{ marginTop: 4 }} disabled={submitting}>
          {submitting ? 'Creating account...' : 'Create account'}
        </button>

        <p style={{ textAlign: 'center', fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
          Already have an account?{' '}
          <Link to="/login" className="inline-link">
            Sign in
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
