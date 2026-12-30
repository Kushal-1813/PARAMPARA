import React from 'react';
import { Logo } from '../components/common/Logo';

export function AuthLayout({ children }) {
  return (
    <div className="auth-shell">
      <aside className="auth-brand-panel">
        <div>
          <Logo size={42} subtitle />
        </div>

        <div className="auth-brand-content">
          <h1 className="auth-hero-title">
            Good project work shouldn&apos;t disappear when someone moves on.
          </h1>
        </div>

        <div className="auth-brand-footer">
          <span>Parampara</span>
          <span>From developer to developer</span>
        </div>
      </aside>

      <main className="auth-form-panel">
        <div className="auth-card">
          <div className="auth-mobile-logo">
            <Logo size={34} subtitle />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
