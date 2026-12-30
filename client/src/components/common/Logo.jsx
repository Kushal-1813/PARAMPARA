import React from 'react';

/**
 * Parampara wordmark logo — Baloo 2 bold with floating teardrop over "m".
 * Pass `size` to scale the whole wordmark cleanly in px.
 */
export function Logo({ light = false, size = 26, subtitle = false }) {
  return (
    <span className={`brand-logo-wrap ${light ? 'brand-logo-wrap--light' : ''}`}>
      <span
        className={`brand-logo ${light ? 'brand-logo--light' : ''}`}
        style={{ fontSize: size }}
        role="img"
        aria-label="Parampara"
      >
        <span className="brand-logo-part">para</span>
        <span className="brand-logo-m">
          m
          <svg className="brand-logo-drop" viewBox="0 0 44 58" aria-hidden="true">
            <path d="M22 0c14 20 22 28 22 38a22 20 0 0 1-44 0C0 28 8 20 22 0Z" />
          </svg>
        </span>
        <span className="brand-logo-part">para</span>
      </span>
      {subtitle && (
        <span className="brand-logo-sub">Project continuity</span>
      )}
    </span>
  );
}
