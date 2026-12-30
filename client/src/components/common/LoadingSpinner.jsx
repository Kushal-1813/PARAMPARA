import React from 'react';

export function LoadingSpinner({ label = 'Loading...', fullScreen = false }) {
  return (
    <div className={`spinner-wrap ${fullScreen ? 'spinner-fullscreen' : ''}`} role="status">
      <div className="spinner" />
      <span>{label}</span>
    </div>
  );
}
