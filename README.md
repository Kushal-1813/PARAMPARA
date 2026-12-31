<<<<<<< HEAD

project link: https://parampara-1.onrender.com

# Parampara

> **Project continuity — From Developer to Developer, Without Losing Knowledge.**

Parampara is a full-stack **MERN** web application for documenting, tracking, and passing engineering projects forward across **Electronics and Communication**, **Computer Science**, and **Mechanical** domains.

---

## 1. Problem Statement

When teams complete a project or transition ownership, critical engineering knowledge is often scattered across chats, personal notes, spreadsheets, and individual laptops. New contributors struggle to know:

- How much of the project is already complete and when it started.
- Who previously worked on it (team members and contact details).
- Which technologies, tools, hardware parts, and vendors were used — and how much everything costs.
- What research papers informed the design.
- How the code, firmware, or mechanical build works end to end.
- What tasks remain for each week and which bugs or upgrades should come next.

Parampara brings all of this together in one structured, MongoDB-backed workspace.

---

## 2. Features & User Workflows

- **Authentication & Role-Based Access**:
  - Registration (defaults to Contributor), sign-in, sign-out, bcrypt password hashing (12 salt rounds), HTTP-only JWT cookies, rate limiting, `helmet`, CORS allowlist, and role checks (`admin` / *Administrator*, `outgoing_dev` / *Previous Lead*, `incoming_dev` / *Project Contributor*).
- **Blurred 2-Step Onboarding & Structured Profile**:
  - After registering, new users see a blurred full-screen onboarding flow asking for their **college or institution**, **year of graduation**, **academic branch**, and **fields of interest**, followed by a live **project search box** to explore matching projects right away.
  - All details are stored in MongoDB (`users`) and can be viewed and edited anytime on the **Profile** page.
- **Dashboard (`My Projects`)**:
  - Shows assigned project count, average completion percentage, and individual progress bars.
  - Includes an **iOS-style `Select` mode** for Administrators with circular checkboxes and a fixed floating **Delete** overlay bar at the bottom of the screen (with confirmation dialog).
    <img width="1917" height="875" alt="image" src="https://github.com/user-attachments/assets/018ec27e-32ab-43de-8af1-906387cf5628" />

- **Project Repository**:
  - Multi-domain projects categorized cleanly as **Electronics and Communication**, **Computer Science**, and **Mechanical**.
  - Animated metadata strip displaying **Department**, **Status**, and **Started** date.
  - Filter tabs (`All`, `Available to Adopt`, `Assigned`, `Saved`), live search, department/status filters, sorting, persistent bookmarks, and **full-card click-to-open**.
  - **Mandatory Team Members (2–4)**: Every project enforces 2 to 4 unique team member names during creation and adoption, validated on both frontend and backend.
  - **Adopt Project Registration**: Collects contact details, college/institution, branch, batch, mandatory 2–4 team members, and planned work.
- **Redesigned Project Details**:
  - Highlighted quick-link chips (**Dependency Map**, **Project Assistant**, **Weekly Tasks**, **Expenses**).
  - Distinct sections with icon headers and collapsible `+ Add` drawers: **Team Members**, **Project Holders & Contact Details** (clickable `mailto:` email & availability note), **Complete Summary** (with Primary Objective & repository link), **Literature Survey Papers**, **Tools & Components Used** (tech stack + parts table + estimated cost in ₹ INR), **Complete Code & Build Guide** (dark code shell + **Copy Guide** button), **Proposed Enhancements**, **Tasks**, **Open Issues** (Crimson Red accent), and an embedded **Gemini Project Assistant**.
  - **Export Report (`.md`)** and **Print / Save PDF** support.
- **Weekly Tasks Planner (`/weekly-tasks`)**:
  - Displays cards for opted projects; clicking a project opens **Week 1 – Week 6** cards (with **+ Add Week** up to 52).
  - Users can add manual tasks per week, mark tasks complete, remove tasks, and click **Get AI Suggestions** (`POST /api/tasks/suggest`) for Gemini-powered recommendations based on prior completed/pending tasks, open issues, and enhancements.
- **Expenses (`/expenses`)**:
  - Shows project cards with overall cost in **₹ INR**; clicking a card displays the **Overall Project Cost** first and every component's itemized cost (`Qty × Unit Cost`, vendor, buy link) below, with **Export CSV**.
- **Version History, Activity Log & Settings**:
  - Immutable handover snapshots with section-level diffs, chronological activity timeline, and MongoDB-persisted **Light / Dark mode** toggle.

---

## 3. Technologies Used

- **MongoDB** (with Mongoose ODM) — database name: `parampara`
- **Express.js** (Node.js runtime) — modular REST API architecture
- **React.js** (Vite, React Router, Context API) — native CSS design system aligned to the Parampara logo (**Deep Navy / Slate**, **Parampara Blue `#1E6FD9`**, **Crimson Red `#DC2626`**)
- **Framer Motion** — page transitions, smooth sliding tabs, grounded card hovers, and `prefers-reduced-motion` support
- **Google Gemini API** (backend-only, optional) — Project Assistant Q&A and Weekly Task suggestions (`gemini-3.5-flash-lite`)

---

## 4. Application Architecture

```text
PARAMPARA/
├── client/                  # React + Vite frontend
│   └── src/
│       ├── components/      # Logo, ProjectMetaStrip, TeamMembersInput, OnboardingModal, AdoptProjectModal, ProjectAIChatBox, Animations
│       ├── context/         # AuthContext, ThemeContext, ToastContext
│       ├── layouts/         # AppLayout (sidebar + topbar + onboarding), AuthLayout
│       ├── pages/           # Dashboard, Projects, ProjectCreate, ProjectDetails, WeeklyTasks, Expenses, DependencyMap, ProjectAIChat, VersionHistory, ActivityTimeline, Profile, Settings, Login, Register
│       ├── services/        # Centralized fetch API wrappers (HTTP-only cookie credentials)
│       ├── styles/          # variables.css, global.css, layout.css, components.css, animations.css
│       └── utils/           # formatters, exportProject, dataReveal
└── server/                  # Express + Mongoose backend
    └── src/
        ├── config/          # env loader & MongoDB connection
        ├── controllers/     # Auth, User, Project, Task, Issue, Module, Dependency, Handover, AI, Assessment, Activity, Dashboard
        ├── middleware/      # JWT auth, RBAC, projectAccess, error handler, ObjectId validation
        ├── models/          # 14 Mongoose schemas stored in MongoDB database "parampara"
        ├── routes/          # REST API routes under /api/*
        ├── services/        # Gemini integration, RAG chunking, secret scanner, readiness scoring, versioning, activity logging
        ├── tests/           # Node.js built-in test runner suite (33 tests)
        ├── utils/           # seedData, AppError, asyncHandler, apiResponse
        └── validators/      # Request payload validation & sanitization
```

### Core API Groups
| Base Path | Purpose |
|---|---|
| `/api/health` | Service, database, and Gemini configuration status |
| `/api/auth` | Register, login, logout, session restore (`/me`), password change |
| `/api/users` | Profile updates (including onboarding fields), bookmarks, admin user list |
| `/api/projects` | CRUD, department/status/search filtering, developer assignment, adopt registration |
| `/api/tasks` | Project & weekly tasks (`weekNumber`, `source`), Gemini weekly suggestions (`/suggest`) |
| `/api/issues` | Issue tracking with severity & workaround notes |
| `/api/modules` & `/api/dependencies` | Architecture map nodes and directed links |
| `/api/handovers` | Structured handover workflow, scoring, gap checks, version history diffs |
| `/api/ai` | Project-isolated Gemini Q&A and conversation history |
| `/api/activities` | Chronological audit log |
| `/api/dashboard` | User-scoped dashboard summary (`myProjects` & completion) |

---

## 5. Setup & Installation

### Prerequisites
- **Node.js** 18+
- **MongoDB Atlas URI** or local MongoDB (or `MONGODB_URI=memory` in development via `mongodb-memory-server`)

### Install & Configure
```powershell
# 1. Install dependencies for both server and client
npm run install:all

# 2. Copy example env file (never commit server/.env)
Copy-Item server\.env.example server\.env

# 3. Edit server/.env:
#    - MONGODB_URI (Atlas URI, local mongod, or "memory" for dev-only quick start)
#    - JWT_SECRET (minimum 32 random characters)
#    - SEED_DEFAULT_PASSWORD (e.g. Parampara@123 for local demo seeding)
#    - Optional: GEMINI_API_KEY and GEMINI_MODEL=gemini-3.5-flash-lite
```

### Run the Application
```powershell
# Seed demo accounts & 6 multi-department projects (when using persistent MongoDB / Atlas)
npm run seed

# Start Express backend (serves API + built client/dist on http://localhost:5000)
npm run start:server

# Run frontend Vite dev server on http://127.0.0.1:5173 (proxies /api -> localhost:5000)
npm run dev:client

# Build frontend production bundle
npm run build:client
```

### Local Demo Accounts (seeded when `AUTO_SEED_DEMO=true` or `npm run seed`)
| Role | Email | Password |
|---|---|---|
| Administrator | `admin@parampara.dev` | Value of `SEED_DEFAULT_PASSWORD` |
| Previous Lead | `outgoing@parampara.dev` | Value of `SEED_DEFAULT_PASSWORD` |
| Project Contributor | `incoming@parampara.dev` | Value of `SEED_DEFAULT_PASSWORD` |

---

## 6. Testing & Verification

```powershell
npm --prefix server test
npm --prefix client run build
```

- **Backend tests (`npm --prefix server test`)**: **33/33 passing** covering auth validation, password hashing, JWT signing, RBAC & project scoping, project & component sanitization, **mandatory 2–4 team members validation**, handover state machine, secret scanning, missing-key Gemini `503` guard, completeness/readiness scoring, RAG chunking, dependency self-loop prevention, assessment grading, and dashboard aggregations.
- **Frontend build (`npm --prefix client run build`)**: Clean production build with Vite (`533 modules`).

---

## 7. Security Considerations

- Passwords hashed with `bcryptjs` (12 salt rounds); `passwordHash` excluded via `select: false`.
- JWT tokens issued via `httpOnly`, `sameSite` cookies (not `localStorage`).
- `GEMINI_API_KEY`, `JWT_SECRET`, and `MONGODB_URI` remain strictly on the backend.
- `.env` and `server/.env` are excluded from version control via `.gitignore`.
- External URLs (`repositoryUrl`, `purchaseUrl`, paper `url`) are validated to allow only `http://` or `https://`.
- Secret scanner flags credential-like strings without reproducing raw values.

---

## 8. Known Limitations

- **Embedded development MongoDB (`MONGODB_URI=memory`)**: Resets data on server restart; use MongoDB Atlas or local `mongod` for persistent production storage.
- **External Gemini API availability**: Live requests depend on Google's Gemini endpoint capacity; temporary `503` high-demand errors are surfaced cleanly without fabricating answers.
- **Production bundle size**: Vite displays an informational >500 kB chunk warning; route-based lazy loading can split it in a future pass.
- **GitHub submission checklist**: Add screenshots inside `screenshots/` and complete Section 9 with your genuine **Code0 VS Code Extension** sessions before publishing.

---

## 9. AI-Assisted Development Experience – Code0

> **Before submitting to Frigga Cloud Labs:** Install and use the [Code0 VS Code Extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0) and replace/verify each entry below with **your genuine 3–5 sessions**, describing the exact task, how Code0 helped, what you independently verified, and the outcome.

1. **Architecture & Schema Planning**
   - *Task*: Structured the MERN folder layout, Mongoose models, and REST API routes.
   - *How Code0 helped*: *[Describe how Code0 assisted during your session]*
   - *Independently verified*: Reviewed schemas, enums, indexes, and role checks (`admin`, `outgoing_dev`, `incoming_dev`).
   - *Outcome*: Maintainable `routes → controllers → services → models` backend connected to a modular React frontend.

2. **Project Repository, Mandatory Team Members & Adoption Flow**
   - *Task*: Built department categorization, 2–4 mandatory team members validation, and project adoption registration.
   - *How Code0 helped*: *[Describe how Code0 assisted during your session]*
   - *Independently verified*: Verified unit tests and live API rejections for 1-member and 5-member payloads.
   - *Outcome*: End-to-end persistence and validation in MongoDB.

3. **Weekly Tasks & Gemini Suggestions Integration**
   - *Task*: Added week-by-week planning (`Week 1..N`) with manual CRUD and backend-only Gemini recommendations.
   - *How Code0 helped*: *[Describe how Code0 assisted during your session]*
   - *Independently verified*: Tested CRUD (`POST`, `PUT`, `DELETE`) and clean error handling when Gemini is unavailable or under high demand.
   - *Outcome*: Reliable weekly task tracking grounded in project data.

4. **Debugging, Onboarding & UI Refinement**
   - *Task*: Built the blurred 2-step onboarding overlay, structured profile persistence, iOS-style selection overlay (`createPortal`), and Expenses breakdown view.
   - *How Code0 helped*: *[Describe how Code0 assisted during your session]*
   - *Independently verified*: Verified live registration/onboarding persistence, 33/33 backend tests, and production `vite build`.
   - *Outcome*: Clean, responsive, human-crafted UI aligned to the Parampara brand logo.
=======
# PARAMPARA
AI-Powered Project Handover and Knowledge Continuity Platform
>>>>>>> 53a03ae996209c94f334b0757759acf1087d0a18
