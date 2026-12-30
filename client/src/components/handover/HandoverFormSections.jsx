import React, { useState } from 'react';

export const HANDOVER_GROUPS = [
  { id: 'overview', label: '1. Overview & Status' },
  { id: 'work', label: '2. Tasks & Bugs' },
  { id: 'architecture', label: '3. Architecture & DB' },
  { id: 'setup', label: '4. Setup & Deployment' },
  { id: 'decisions', label: '5. Decisions & Links' },
  { id: 'testing', label: '6. Testing & Notes' },
];

export const EMPTY_SECTIONS = {
  projectOverview: '',
  projectObjectives: '',
  currentDevelopmentStatus: '',
  completedTasksSummary: '',
  pendingTasksSummary: '',
  unresolvedBugsSummary: '',
  technicalArchitecture: '',
  technologiesAndFrameworks: [],
  databaseInformation: '',
  apiDocumentation: '',
  localSetupInstructions: '',
  environmentConfiguration: '',
  deploymentInstructions: '',
  knownLimitations: '',
  importantResources: [],
  technicalDecisions: [],
  recommendations: '',
  testingInstructions: '',
};

export function HandoverFormSections({ sections, onChange, readOnly = false }) {
  const [activeGroup, setActiveGroup] = useState('overview');
  const [techInput, setTechInput] = useState(
    Array.isArray(sections.technologiesAndFrameworks)
      ? sections.technologiesAndFrameworks.join(', ')
      : ''
  );

  const [newResource, setNewResource] = useState({ label: '', url: '', type: 'documentation' });
  const [newDecision, setNewDecision] = useState({ decision: '', rationale: '', impact: '' });

  const setField = (key, value) => {
    onChange({ ...sections, [key]: value });
  };

  const handleTechBlur = () => {
    const list = techInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setField('technologiesAndFrameworks', list);
  };

  const addResource = () => {
    if (!newResource.label.trim() || !newResource.url.trim()) return;
    setField('importantResources', [
      ...(sections.importantResources || []),
      {
        label: newResource.label.trim(),
        url: newResource.url.trim(),
        type: newResource.type,
      },
    ]);
    setNewResource({ label: '', url: '', type: 'documentation' });
  };

  const removeResource = (idx) => {
    setField(
      'importantResources',
      (sections.importantResources || []).filter((_, i) => i !== idx)
    );
  };

  const addDecision = () => {
    if (!newDecision.decision.trim()) return;
    setField('technicalDecisions', [
      ...(sections.technicalDecisions || []),
      {
        decision: newDecision.decision.trim(),
        rationale: newDecision.rationale.trim(),
        impact: newDecision.impact.trim(),
      },
    ]);
    setNewDecision({ decision: '', rationale: '', impact: '' });
  };

  const removeDecision = (idx) => {
    setField(
      'technicalDecisions',
      (sections.technicalDecisions || []).filter((_, i) => i !== idx)
    );
  };

  const renderTextArea = (key, label, placeholder, hint = '') => (
    <div className="form-group">
      <label className="form-label" htmlFor={`sec-${key}`}>
        {label}
      </label>
      {readOnly ? (
        <div className="section-preview">
          <p className="section-preview-body">
            {sections[key]?.trim() ? sections[key] : 'Not documented yet.'}
          </p>
        </div>
      ) : (
        <textarea
          id={`sec-${key}`}
          className="textarea"
          rows={4}
          placeholder={placeholder}
          value={sections[key] || ''}
          onChange={(e) => setField(key, e.target.value)}
        />
      )}
      {hint && <span className="form-hint">{hint}</span>}
    </div>
  );

  return (
    <div className="handover-layout">
      <aside className="handover-nav" aria-label="Handover sections">
        {HANDOVER_GROUPS.map((g) => (
          <button
            key={g.id}
            type="button"
            className={`tab-btn ${activeGroup === g.id ? 'active' : ''}`}
            style={{ textAlign: 'left', width: '100%' }}
            onClick={() => setActiveGroup(g.id)}
          >
            {g.label}
          </button>
        ))}
      </aside>

      <div className="card form-stack">
        {activeGroup === 'overview' && (
          <>
            {renderTextArea(
              'projectOverview',
              '1. Project Overview',
              'Explain what the project does, who uses it, and its business context.'
            )}
            {renderTextArea(
              'projectObjectives',
              '2. Project Objectives',
              'List the primary goals and success criteria for this application.'
            )}
            {renderTextArea(
              'currentDevelopmentStatus',
              '3. Current Development Status',
              'Describe which milestone/sprint the codebase is currently in and what is deployed.'
            )}
          </>
        )}

        {activeGroup === 'work' && (
          <>
            {renderTextArea(
              'completedTasksSummary',
              '4. Completed Tasks Summary',
              'Summarise completed modules, features, and milestones (also tracked in project tasks).'
            )}
            {renderTextArea(
              'pendingTasksSummary',
              '5. Pending Tasks Summary',
              'Describe remaining work, priorities, and what the incoming developer should pick up first.'
            )}
            {renderTextArea(
              'unresolvedBugsSummary',
              '6. Unresolved Bugs & Workarounds',
              'Document known open bugs, affected modules, and any temporary troubleshooting steps.'
            )}
          </>
        )}

        {activeGroup === 'architecture' && (
          <>
            {renderTextArea(
              'technicalArchitecture',
              '7. Technical Architecture',
              'Explain frontend/backend flow, key services, middleware, and module responsibilities.'
            )}
            <div className="form-group">
              <label className="form-label" htmlFor="sec-tech">
                8. Technologies &amp; Frameworks
              </label>
              {readOnly ? (
                <div className="tag-list">
                  {(sections.technologiesAndFrameworks || []).length > 0 ? (
                    sections.technologiesAndFrameworks.map((t) => (
                      <span key={t} className="badge badge-neutral">
                        {t}
                      </span>
                    ))
                  ) : (
                    <span className="form-hint">No technologies listed.</span>
                  )}
                </div>
              ) : (
                <input
                  id="sec-tech"
                  className="input"
                  placeholder="MongoDB, Express.js, React.js, Node.js, Vite"
                  value={techInput}
                  onChange={(e) => setTechInput(e.target.value)}
                  onBlur={handleTechBlur}
                />
              )}
              <span className="form-hint">Separate items with commas.</span>
            </div>
            {renderTextArea(
              'databaseInformation',
              '9. Database Information',
              'Document MongoDB collections, key indexes, relationships, and backup notes (never include passwords).'
            )}
            {renderTextArea(
              'apiDocumentation',
              '10. API Documentation',
              'Outline major REST route groups, auth headers/cookies, and sample request/response shapes.'
            )}
          </>
        )}

        {activeGroup === 'setup' && (
          <>
            {renderTextArea(
              'localSetupInstructions',
              '11. Local Setup Instructions',
              'Step-by-step commands to install dependencies, seed data, and start frontend & backend.'
            )}
            <div className="alert alert-warning">
              <span>
                <strong>Security reminder:</strong> Document only environment variable <em>names</em>{' '}
                and placeholder examples. Never paste real passwords, JWT secrets, or API keys.
              </span>
            </div>
            {renderTextArea(
              'environmentConfiguration',
              '12. Environment Configuration (Placeholders Only)',
              'Example: MONGODB_URI=mongodb+srv://<user>:<password>@cluster/parampara'
            )}
            {renderTextArea(
              'deploymentInstructions',
              '13. Deployment Instructions',
              'Document build commands, hosting platform steps, environment configs, and rollback process.'
            )}
            {renderTextArea(
              'knownLimitations',
              '14. Known Limitations',
              'List performance bottlenecks, technical debt, or unsupported edge cases.'
            )}
          </>
        )}

        {activeGroup === 'decisions' && (
          <>
            <div className="form-group">
              <label className="form-label">15. Important Resources &amp; Links</label>
              {(sections.importantResources || []).map((res, idx) => (
                <div key={`${res.url}-${idx}`} className="roadmap-item">
                  <div>
                    <div className="roadmap-item-title">{res.label}</div>
                    <a
                      href={res.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-link"
                      style={{ fontSize: 12.5 }}
                    >
                      {res.url}
                    </a>
                  </div>
                  {!readOnly && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => removeResource(idx)}
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
              {!readOnly && (
                <div className="grid-3" style={{ gap: 8 }}>
                  <input
                    className="input"
                    placeholder="Label (e.g. API Spec)"
                    value={newResource.label}
                    onChange={(e) => setNewResource((p) => ({ ...p, label: e.target.value }))}
                  />
                  <input
                    className="input"
                    placeholder="https://..."
                    value={newResource.url}
                    onChange={(e) => setNewResource((p) => ({ ...p, url: e.target.value }))}
                  />
                  <button type="button" className="btn btn-secondary" onClick={addResource}>
                    Add Link
                  </button>
                </div>
              )}
            </div>

            <div className="divider" />

            <div className="form-group">
              <label className="form-label">16. Technical Decisions</label>
              {(sections.technicalDecisions || []).map((dec, idx) => (
                <div key={`${dec.decision}-${idx}`} className="section-preview">
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                    <div className="section-preview-title">{dec.decision}</div>
                    {!readOnly && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => removeDecision(idx)}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  {dec.rationale && <p className="section-preview-body">Rationale: {dec.rationale}</p>}
                  {dec.impact && <p className="form-hint">Impact: {dec.impact}</p>}
                </div>
              ))}
              {!readOnly && (
                <div className="form-stack" style={{ gap: 8 }}>
                  <input
                    className="input"
                    placeholder="Decision (e.g. HTTP-only cookies for JWT)"
                    value={newDecision.decision}
                    onChange={(e) => setNewDecision((p) => ({ ...p, decision: e.target.value }))}
                  />
                  <div className="grid-2" style={{ gap: 8 }}>
                    <input
                      className="input"
                      placeholder="Rationale / why chosen"
                      value={newDecision.rationale}
                      onChange={(e) => setNewDecision((p) => ({ ...p, rationale: e.target.value }))}
                    />
                    <input
                      className="input"
                      placeholder="Impact / trade-offs"
                      value={newDecision.impact}
                      onChange={(e) => setNewDecision((p) => ({ ...p, impact: e.target.value }))}
                    />
                  </div>
                  <div>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={addDecision}>
                      Add Technical Decision
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {activeGroup === 'testing' && (
          <>
            {renderTextArea(
              'recommendations',
              '17. Recommendations for the Incoming Developer',
              'Share onboarding tips, risky modules to approach carefully, and suggested first-week tasks.'
            )}
            {renderTextArea(
              'testingInstructions',
              '18. Testing Instructions & QA Notes',
              'List test commands, key test suites, manual smoke test steps, and known coverage gaps.'
            )}
          </>
        )}
      </div>
    </div>
  );
}
