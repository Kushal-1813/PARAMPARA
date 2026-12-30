import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { authService } from '../services/authService';
import { formatRoleLabel } from '../utils/formatters';
import { AnimatedHeadline, PageTransition, Reveal } from '../components/Animations';

export function SettingsPage() {
  const { user, updateUserState } = useAuth();
  const { theme, setTheme } = useTheme();
  const { showToast } = useToast();

  const [prefs, setPrefs] = useState({
    emailNotifications: Boolean(user?.preferences?.emailNotifications ?? true),
    compactTables: Boolean(user?.preferences?.compactTables ?? false),
  });
  const [savingPrefs, setSavingPrefs] = useState(false);

  const [pwdForm, setPwdForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [savingPwd, setSavingPwd] = useState(false);
  const [pwdError, setPwdError] = useState('');

  // Admin-only user management view
  const [usersList, setUsersList] = useState([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  useEffect(() => {
    if (user?.role !== 'admin') return;
    setLoadingUsers(true);
    authService
      .listUsers({ limit: 25 })
      .then((res) => setUsersList(res?.data?.users || []))
      .catch(() => {})
      .finally(() => setLoadingUsers(false));
  }, [user?.role]);

  const handleSavePrefs = async () => {
    setSavingPrefs(true);
    try {
      const response = await authService.updateProfile({ preferences: prefs });
      updateUserState(response.data.user);
      showToast('Preferences updated.', 'success');
    } catch (err) {
      showToast(err.message || 'Failed to update preferences.', 'error');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdError('');

    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setPwdError('New password and confirmation do not match.');
      return;
    }

    setSavingPwd(true);
    try {
      await authService.changePassword({
        currentPassword: pwdForm.currentPassword,
        newPassword: pwdForm.newPassword,
      });
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      showToast('Password updated securely.', 'success');
    } catch (err) {
      setPwdError(err.message || 'Failed to change password.');
    } finally {
      setSavingPwd(false);
    }
  };

  const handleToggleActive = async (targetUser) => {
    try {
      const res = await authService.updateUserAccess(targetUser.id, {
        isActive: !targetUser.isActive,
      });
      setUsersList((prev) =>
        prev.map((u) => (u.id === targetUser.id ? res.data.user : u))
      );
      showToast(
        `${targetUser.email} ${res.data.user.isActive ? 'reactivated' : 'deactivated'}.`,
        'success'
      );
    } catch (err) {
      showToast(err.message || 'Could not update user access.', 'error');
    }
  };

  return (
    <PageTransition>
      <div className="page-header">
        <div>
          <AnimatedHeadline text="Settings" />
          <p className="page-subheading">Appearance, workspace preferences, password security, and role access.</p>
        </div>
      </div>

      {/* Appearance — Light / Dark Mode Switcher */}
      <Reveal>
        <section className="detail-section">
          <div className="detail-section-header">
            <div>
              <h2 className="detail-section-title">Appearance</h2>
              <p className="detail-section-subtitle">
                Switch between Light and Dark mode. Your choice is saved to your account.
              </p>
            </div>
            <span className="badge badge-indigo">
              {theme === 'dark' ? 'Dark Mode' : 'Light Mode'}
            </span>
          </div>

          <div className="theme-grid">
            <button
              type="button"
              className={`theme-option ${theme === 'light' ? 'active' : ''}`}
              onClick={() => {
                setTheme('light');
                showToast('Switched to Light Mode.', 'info');
              }}
            >
              <div className="theme-preview light">
                <span />
                <span />
              </div>
              <strong>Light Mode</strong>
              <span className="form-hint">Clean bright workspace with crisp borders</span>
            </button>

            <button
              type="button"
              className={`theme-option ${theme === 'dark' ? 'active' : ''}`}
              onClick={() => {
                setTheme('dark');
                showToast('Switched to Dark Mode.', 'info');
              }}
            >
              <div className="theme-preview dark">
                <span />
                <span />
              </div>
              <strong>Dark Mode</strong>
              <span className="form-hint">Deep slate dark theme easy on the eyes</span>
            </button>
          </div>
        </section>
      </Reveal>

      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Workspace Preferences</h2>
              <p className="card-description">Stored in your MongoDB user document.</p>
            </div>
          </div>

          <div className="toggle-row">
            <div>
              <div className="toggle-title">Handover activity notifications</div>
              <div className="toggle-desc">Flag status transitions, clarification requests, and approvals.</div>
            </div>
            <input
              type="checkbox"
              className="checkbox"
              checked={prefs.emailNotifications}
              onChange={(e) => setPrefs((p) => ({ ...p, emailNotifications: e.target.checked }))}
            />
          </div>

          <div className="toggle-row">
            <div>
              <div className="toggle-title">Compact table density</div>
              <div className="toggle-desc">Show more rows per screen on project and handover listings.</div>
            </div>
            <input
              type="checkbox"
              className="checkbox"
              checked={prefs.compactTables}
              onChange={(e) => setPrefs((p) => ({ ...p, compactTables: e.target.checked }))}
            />
          </div>

          <div style={{ marginTop: 14 }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSavePrefs}
              disabled={savingPrefs}
            >
              {savingPrefs ? 'Saving...' : 'Save preferences'}
            </button>
          </div>
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Change Password</h2>
              <p className="card-description">Requires your current password before re-hashing with bcrypt.</p>
            </div>
          </div>

          <form className="form-stack" onSubmit={handleChangePassword}>
            {pwdError && <div className="alert alert-danger">{pwdError}</div>}

            <div className="form-group">
              <label className="form-label" htmlFor="pwd-current">
                Current password
              </label>
              <input
                id="pwd-current"
                type="password"
                className="input"
                value={pwdForm.currentPassword}
                onChange={(e) => setPwdForm((p) => ({ ...p, currentPassword: e.target.value }))}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="pwd-new">
                New password
              </label>
              <input
                id="pwd-new"
                type="password"
                className="input"
                placeholder="Min 8 chars, uppercase, lowercase, number"
                value={pwdForm.newPassword}
                onChange={(e) => setPwdForm((p) => ({ ...p, newPassword: e.target.value }))}
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="pwd-confirm">
                Confirm new password
              </label>
              <input
                id="pwd-confirm"
                type="password"
                className="input"
                value={pwdForm.confirmPassword}
                onChange={(e) => setPwdForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                required
              />
            </div>

            <div>
              <button type="submit" className="btn btn-primary" disabled={savingPwd}>
                {savingPwd ? 'Updating...' : 'Update password'}
              </button>
            </div>
          </form>
        </section>
      </div>

      {user?.role === 'admin' && (
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">User Access Management (Admin)</h2>
              <p className="card-description">Live accounts loaded from GET /api/users.</p>
            </div>
            <span className="badge badge-indigo">{usersList.length} accounts</span>
          </div>

          {loadingUsers ? (
            <p className="card-description">Loading user directory...</p>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {usersList.map((u) => (
                    <tr key={u.id}>
                      <td>{u.name}</td>
                      <td>{u.email}</td>
                      <td>
                        <span className="badge badge-neutral">{formatRoleLabel(u.role)}</span>
                      </td>
                      <td>
                        <span className={`badge ${u.isActive ? 'badge-success' : 'badge-danger'}`}>
                          {u.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          disabled={u.id === user.id}
                          onClick={() => handleToggleActive(u)}
                        >
                          {u.isActive ? 'Deactivate' : 'Reactivate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </PageTransition>
  );
}
