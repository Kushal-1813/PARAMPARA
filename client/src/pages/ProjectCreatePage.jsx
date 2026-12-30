import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { projectService } from '../services/projectService';
import { useToast } from '../context/ToastContext';
import { TeamMembersInput } from '../components/common/TeamMembersInput';

const EMPTY_PART = {
  name: '',
  category: 'electronic',
  quantity: 1,
  unitCost: 0,
  vendorName: '',
  purchaseUrl: '',
  notes: '',
};

export function ProjectCreatePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [developers, setDevelopers] = useState([]);
  const [form, setForm] = useState({
    title: '',
    code: '',
    domain: 'software',
    yearLabel: String(new Date().getFullYear()),
    description: '',
    objectives: '',
    codeDescription: '',
    upgradeIdeasText: '',
    startDate: new Date().toISOString().slice(0, 10),
    endDate: '',
    priority: 'medium',
    status: 'completed',
    progress: 70,
    technologiesText: '',
    repositoryUrl: '',
    outgoingDeveloper: user?.role === 'outgoing_dev' ? user.id : '',
    incomingDeveloper: '',
  });
  const [components, setComponents] = useState([]);
  const [teamMembers, setTeamMembers] = useState([user?.name || '', '']);
  const [draftPart, setDraftPart] = useState({ ...EMPTY_PART });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.role === 'admin') {
      projectService
        .listDevelopers()
        .then((res) => setDevelopers(res?.data?.developers || []))
        .catch(() => {});
    }
  }, [user?.role]);

  const update = (key, val) => setForm((p) => ({ ...p, [key]: val }));

  const addPart = () => {
    if (!draftPart.name.trim()) return;
    setComponents((prev) => [
      ...prev,
      {
        ...draftPart,
        name: draftPart.name.trim(),
        quantity: Number(draftPart.quantity) || 1,
        unitCost: Number(draftPart.unitCost) || 0,
      },
    ]);
    setDraftPart({ ...EMPTY_PART });
  };

  const removePart = (idx) => {
    setComponents((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const seen = new Set();
    const cleanedTeam = [];
    for (const raw of teamMembers) {
      const name = raw.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      cleanedTeam.push(name);
    }
    if (cleanedTeam.length < 2) {
      setError('Please enter at least 2 unique team member names.');
      return;
    }
    if (cleanedTeam.length > 4) {
      setError('A project can have at most 4 team members.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        title: form.title.trim(),
        code: form.code.trim().toUpperCase(),
        domain: form.domain,
        yearLabel: form.yearLabel.trim(),
        description: form.description.trim(),
        objectives: form.objectives.trim(),
        codeDescription: form.codeDescription.trim(),
        upgradeIdeas: form.upgradeIdeasText,
        components,
        teamMembers: cleanedTeam,
        startDate: form.startDate,
        endDate: form.endDate || null,
        priority: form.priority,
        status: form.status,
        progress: Number(form.progress) || 0,
        technologies: form.technologiesText,
        repositoryUrl: form.repositoryUrl.trim(),
        outgoingDeveloper: form.outgoingDeveloper || (user?.role === 'outgoing_dev' ? user.id : null),
        incomingDeveloper: form.incomingDeveloper || null,
      };
      const res = await projectService.create(payload);
      showToast('Project added to the shared library!', 'success');
      navigate(`/projects/${res.data.project._id}`);
    } catch (err) {
      setError(err.message || 'Could not create project.');
    } finally {
      setSubmitting(false);
    }
  };

  const isHardware = ['electronics', 'mechanical', 'iot_robotics'].includes(form.domain);

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-heading">Add Project to Library</h1>
          <p className="page-subheading">
            Share what you built — completion %, tech stack, code/build guide, parts purchased, and
            upgrade ideas so others can continue your work.
          </p>
        </div>
        <Link to="/projects" className="btn btn-secondary">
          Back to Library
        </Link>
      </div>

      <form className="form-stack" onSubmit={handleSubmit}>
        {error && <div className="alert alert-danger">{error}</div>}

        <section className="card form-stack">
          <h2 className="card-title">1. Basic Details</h2>
          <div className="grid-4">
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label" htmlFor="p-title">Project Title *</label>
              <input
                id="p-title"
                className="input"
                placeholder="e.g. Smart Weather Station"
                value={form.title}
                onChange={(e) => update('title', e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="p-code">Short Code *</label>
              <input
                id="p-code"
                className="input"
                placeholder="PRJ-101"
                value={form.code}
                onChange={(e) => update('code', e.target.value.toUpperCase())}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="p-year">Year</label>
              <input
                id="p-year"
                className="input"
                placeholder="2026"
                value={form.yearLabel}
                onChange={(e) => update('yearLabel', e.target.value)}
              />
            </div>
          </div>

          <div className="grid-4">
            <div className="form-group">
              <label className="form-label" htmlFor="p-domain">Domain *</label>
              <select
                id="p-domain"
                className="select"
                value={form.domain}
                onChange={(e) => update('domain', e.target.value)}
              >
                <option value="electronics">Electronics and Communication</option>
                <option value="software">Computer Science</option>
                <option value="mechanical">Mechanical</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="p-status">Status</label>
              <select
                id="p-status"
                className="select"
                value={form.status}
                onChange={(e) => update('status', e.target.value)}
              >
                <option value="completed">Completed</option>
                <option value="active">Active</option>
                <option value="handover_in_progress">Handover In Progress</option>
                <option value="planning">Planning</option>
                <option value="on_hold">On Hold</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="p-progress">How much completed (%) *</label>
              <input
                id="p-progress"
                type="number"
                min="0"
                max="100"
                className="input"
                value={form.progress}
                onChange={(e) => update('progress', e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="p-start">Start Date *</label>
              <input
                id="p-start"
                type="date"
                className="input"
                value={form.startDate}
                onChange={(e) => update('startDate', e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="p-desc">Short Summary *</label>
            <textarea
              id="p-desc"
              className="textarea"
              rows={2}
              placeholder="Briefly explain what this project builds or solves."
              value={form.description}
              onChange={(e) => update('description', e.target.value)}
              required
            />
          </div>

          <div className="grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="p-tech">Tech Stack / Tools Used (comma-separated)</label>
              <input
                id="p-tech"
                className="input"
                placeholder="ESP32, C++, React.js, MongoDB  OR  SolidWorks, Arduino"
                value={form.technologiesText}
                onChange={(e) => update('technologiesText', e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="p-repo">Code / CAD Repository URL</label>
              <input
                id="p-repo"
                type="url"
                className="input"
                placeholder="https://github.com/org/project"
                value={form.repositoryUrl}
                onChange={(e) => update('repositoryUrl', e.target.value)}
              />
            </div>
          </div>
        </section>

        <section className="card form-stack">
          <h2 className="card-title">2. Complete Code / Build Description</h2>
          <p className="card-description">
            Explain the folder structure, firmware/code flow, wiring or mechanical design, and how to run it.
          </p>
          <textarea
            className="textarea"
            rows={7}
            placeholder="Step-by-step description of how the code, circuits, or mechanical assembly works..."
            value={form.codeDescription}
            onChange={(e) => update('codeDescription', e.target.value)}
          />
        </section>

        <section className="card form-stack">
          <h2 className="card-title">3. What Can Be Upgraded / Features to Add Next</h2>
          <p className="card-description">Write one idea per line.</p>
          <textarea
            className="textarea"
            rows={4}
            placeholder={'Add solar panel charging\nBuild mobile push alerts\nDesign weatherproof enclosure'}
            value={form.upgradeIdeasText}
            onChange={(e) => update('upgradeIdeasText', e.target.value)}
          />
        </section>

        <section className="card form-stack">
          <div className="card-header" style={{ marginBottom: 0 }}>
            <div>
              <h2 className="card-title">
                4. Components &amp; Where Purchased {isHardware ? '(Recommended for Hardware)' : '(Optional)'}
              </h2>
              <p className="card-description">
                List electronics, mechanical parts, tools, or cloud services with store name, price, and buy link.
              </p>
            </div>
            <span className="badge badge-neutral">{components.length} added</span>
          </div>

          {components.length > 0 && (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Part Name</th>
                    <th>Type</th>
                    <th>Qty</th>
                    <th>Unit Cost</th>
                    <th>Bought From</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {components.map((c, idx) => (
                    <tr key={`${c.name}-${idx}`}>
                      <td><strong>{c.name}</strong></td>
                      <td>{c.category}</td>
                      <td>{c.quantity}</td>
                      <td>₹{c.unitCost}</td>
                      <td>{c.vendorName || '—'}</td>
                      <td>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => removePart(idx)}>
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="grid-3">
            <input
              className="input"
              placeholder="Component name (e.g. ESP32 DevKit)"
              value={draftPart.name}
              onChange={(e) => setDraftPart((p) => ({ ...p, name: e.target.value }))}
            />
            <select
              className="select"
              value={draftPart.category}
              onChange={(e) => setDraftPart((p) => ({ ...p, category: e.target.value }))}
            >
              <option value="electronic">Electronic</option>
              <option value="mechanical">Mechanical</option>
              <option value="sensor">Sensor</option>
              <option value="actuator">Motor / Actuator</option>
              <option value="tool">Tool / Material</option>
              <option value="software">Software / Cloud</option>
              <option value="other">Other</option>
            </select>
            <input
              className="input"
              placeholder="Store / Vendor (e.g. Robu.in, Local Shop)"
              value={draftPart.vendorName}
              onChange={(e) => setDraftPart((p) => ({ ...p, vendorName: e.target.value }))}
            />
          </div>
          <div className="grid-4">
            <input
              type="number"
              min="1"
              className="input"
              placeholder="Qty"
              value={draftPart.quantity}
              onChange={(e) => setDraftPart((p) => ({ ...p, quantity: e.target.value }))}
            />
            <input
              type="number"
              min="0"
              className="input"
              placeholder="Unit Cost (₹)"
              value={draftPart.unitCost}
              onChange={(e) => setDraftPart((p) => ({ ...p, unitCost: e.target.value }))}
            />
            <input
              className="input"
              placeholder="Purchase Link (https://...)"
              value={draftPart.purchaseUrl}
              onChange={(e) => setDraftPart((p) => ({ ...p, purchaseUrl: e.target.value }))}
            />
            <input
              className="input"
              placeholder="Specs / wiring tip"
              value={draftPart.notes}
              onChange={(e) => setDraftPart((p) => ({ ...p, notes: e.target.value }))}
            />
          </div>
          <div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={addPart}>
              + Add Part
            </button>
          </div>
        </section>

        <section className="card">
          <TeamMembersInput
            value={teamMembers}
            onChange={setTeamMembers}
            idPrefix="create-team-member"
          />
        </section>

        {user?.role === 'admin' && (
          <section className="card grid-2">
            <div className="form-group">
              <label className="form-label" htmlFor="p-out">Leaving Dev (hands over project)</label>
              <select
                id="p-out"
                className="select"
                value={form.outgoingDeveloper}
                onChange={(e) => update('outgoingDeveloper', e.target.value)}
              >
                <option value="">— Unassigned —</option>
                {developers.map((dev) => (
                  <option key={dev.id} value={dev.id}>
                    {dev.name} ({dev.email})
                  </option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="p-in">Joining Dev (takes over project)</label>
              <select
                id="p-in"
                className="select"
                value={form.incomingDeveloper}
                onChange={(e) => update('incomingDeveloper', e.target.value)}
              >
                <option value="">— Open for anyone —</option>
                {developers.map((dev) => (
                  <option key={dev.id} value={dev.id}>
                    {dev.name} ({dev.email})
                  </option>
                ))}
              </select>
            </div>
          </section>
        )}

        <div style={{ display: 'flex', gap: 10 }}>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving Project...' : 'Publish Project'}
          </button>
          <Link to="/projects" className="btn btn-secondary">
            Cancel
          </Link>
        </div>
      </form>
    </>
  );
}
