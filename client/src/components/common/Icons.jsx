import React from 'react';

const baseProps = {
  width: 17,
  height: 17,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.9,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
};

export const IconDashboard = () => (
  <svg {...baseProps}>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
  </svg>
);

export const IconFolder = () => (
  <svg {...baseProps}>
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
  </svg>
);

export const IconTransfer = () => (
  <svg {...baseProps}>
    <path d="M7 7h11l-3-3" />
    <path d="M17 17H6l3 3" />
  </svg>
);

export const IconFileText = () => (
  <svg {...baseProps}>
    <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6Z" />
    <path d="M14 3v6h6M8 13h8M8 17h5" />
  </svg>
);

export const IconNetwork = () => (
  <svg {...baseProps}>
    <circle cx="6" cy="12" r="2.5" />
    <circle cx="18" cy="6" r="2.5" />
    <circle cx="18" cy="18" r="2.5" />
    <path d="M8.3 10.9 15.7 7.1M8.3 13.1l7.4 3.8" />
  </svg>
);

export const IconCheckSquare = () => (
  <svg {...baseProps}>
    <rect x="3" y="3" width="18" height="18" rx="3" />
    <path d="m8.5 12.2 2.4 2.4 4.8-5.1" />
  </svg>
);

export const IconSpark = () => (
  <svg {...baseProps}>
    <path d="m12 3 1.9 5.3L19 10l-5.1 1.7L12 17l-1.9-5.3L5 10l5.1-1.7L12 3Z" />
  </svg>
);

export const IconAward = () => (
  <svg {...baseProps}>
    <circle cx="12" cy="9" r="5" />
    <path d="m9 13.5-1.5 7 4.5-2.5 4.5 2.5-1.5-7" />
  </svg>
);

export const IconAlert = () => (
  <svg {...baseProps}>
    <path d="m12 3 9 16H3l9-16Z" />
    <path d="M12 9v4M12 16h.01" />
  </svg>
);

export const IconHistory = () => (
  <svg {...baseProps}>
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
    <path d="M3 3v5h5M12 7v5l3 2" />
  </svg>
);

export const IconActivity = () => (
  <svg {...baseProps}>
    <path d="M3 12h4l3-7 4 14 3-7h4" />
  </svg>
);

export const IconUser = () => (
  <svg {...baseProps}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 20a8 8 0 0 1 16 0" />
  </svg>
);

export const IconSettings = () => (
  <svg {...baseProps}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1-1.8 1.8-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V20h-2.5v-.2a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1-1.8-1.8.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H4v-2.5h.2a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1 1.8-1.8.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V4h2.5v.2a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1 1.8 1.8-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H20v2.5h-.2a1.6 1.6 0 0 0-1.5 1Z" />
  </svg>
);

export const IconLogout = () => (
  <svg {...baseProps}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="m16 17 5-5-5-5M21 12H9" />
  </svg>
);

export const IconMenu = () => (
  <svg {...baseProps}>
    <path d="M4 6h16M4 12h16M4 18h16" />
  </svg>
);

export const IconPackage = () => (
  <svg {...baseProps}>
    <path d="M16.5 9.4 7.5 4.21" />
    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
    <path d="m3.27 6.96 8.73 5.05 8.73-5.05M12 22.08V12" />
  </svg>
);

export const IconWallet = () => (
  <svg {...baseProps}>
    <path d="M20 7H4a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2Z" />
    <path d="M2 10h20" />
    <path d="M6 15h4" />
  </svg>
);
