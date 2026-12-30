import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { projectService } from '../services/projectService';
import { moduleService } from '../services/moduleService';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { StatusBadge } from '../components/common/StatusBadge';

const NODE_W = 196;
const NODE_H = 82;

export function DependencyMapPage() {
  const { user } = useAuth();
  const { showToast } = useToast();
  const svgRef = useRef(null);

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [modules, setModules] = useState([]);
  const [dependencies, setDependencies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [dragging, setDragging] = useState(null); // { id, offsetX, offsetY }

  const [modForm, setModForm] = useState({
    name: '',
    description: '',
    category: 'backend',
    technologies: '',
    status: 'in_progress',
    isCritical: false,
  });

  const [depForm, setDepForm] = useState({
    sourceModule: '',
    targetModule: '',
    relationshipType: 'depends_on',
    description: '',
    isCritical: false,
  });

  const canEdit = user?.role === 'admin' || user?.role === 'outgoing_dev';

  useEffect(() => {
    projectService
      .list({ limit: 50 })
      .then((res) => {
        const list = res?.data?.projects || [];
        setProjects(list);
        if (list.length > 0) setSelectedProjectId(list[0]._id);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const loadGraph = useCallback(async (projId) => {
    if (!projId) return;
    setError('');
    try {
      const res = await moduleService.getGraph(projId);
      setModules(res.data.modules || []);
      setDependencies(res.data.dependencies || []);
    } catch (err) {
      setError(err.message || 'Failed to load dependency graph.');
    }
  }, []);

  useEffect(() => {
    loadGraph(selectedProjectId);
  }, [selectedProjectId, loadGraph]);

  const handleAddModule = async (e) => {
    e.preventDefault();
    try {
      await moduleService.createModule({ ...modForm, project: selectedProjectId });
      setModForm({
        name: '',
        description: '',
        category: 'backend',
        technologies: '',
        status: 'in_progress',
        isCritical: false,
      });
      showToast('Module added to architecture map.', 'success');
      await loadGraph(selectedProjectId);
    } catch (err) {
      showToast(err.message || 'Could not add module.', 'error');
    }
  };

  const handleConnect = async (e) => {
    e.preventDefault();
    if (!depForm.sourceModule || !depForm.targetModule) return;
    try {
      await moduleService.createDependency({ ...depForm, project: selectedProjectId });
      setDepForm({
        sourceModule: '',
        targetModule: '',
        relationshipType: 'depends_on',
        description: '',
        isCritical: false,
      });
      showToast('Dependency connected.', 'success');
      await loadGraph(selectedProjectId);
    } catch (err) {
      showToast(err.message || 'Could not connect modules.', 'error');
    }
  };

  const handleDeleteModule = async (modId) => {
    try {
      await moduleService.deleteModule(modId);
      showToast('Module deleted.', 'success');
      await loadGraph(selectedProjectId);
    } catch (err) {
      showToast(err.message || 'Delete failed.', 'error');
    }
  };

  const handleDeleteDep = async (depId) => {
    try {
      await moduleService.deleteDependency(depId);
      showToast('Connection removed.', 'success');
      await loadGraph(selectedProjectId);
    } catch (err) {
      showToast(err.message || 'Remove failed.', 'error');
    }
  };

  // Drag handlers for native SVG module positioning
  const startDrag = (e, mod) => {
    if (!canEdit || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    setDragging({
      id: mod._id,
      offsetX: e.clientX - rect.left - (mod.position?.x || 60),
      offsetY: e.clientY - rect.top - (mod.position?.y || 60),
    });
  };

  const onDragMove = (e) => {
    if (!dragging || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = Math.max(12, Math.min(760, Math.round(e.clientX - rect.left - dragging.offsetX)));
    const y = Math.max(12, Math.min(390, Math.round(e.clientY - rect.top - dragging.offsetY)));
    setModules((prev) =>
      prev.map((m) => (m._id === dragging.id ? { ...m, position: { x, y } } : m))
    );
  };

  const stopDrag = async () => {
    if (!dragging) return;
    const moved = modules.find((m) => m._id === dragging.id);
    setDragging(null);
    if (moved) {
      try {
        await moduleService.updateModule(moved._id, { position: moved.position });
      } catch {
        // Silently ignore non-critical layout save errors
      }
    }
  };

  const moduleMap = new Map(modules.map((m) => [m._id, m]));

  if (loading) return <LoadingSpinner label="Loading architecture map..." />;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-heading">Architecture &amp; Dependency Map</h1>
          <p className="page-subheading">
            Interactive system diagram highlighting module ownership and critical dependencies.
            {canEdit ? ' Drag nodes to arrange layout.' : ''}
          </p>
        </div>
        <select
          className="select"
          style={{ minWidth: 240 }}
          value={selectedProjectId}
          onChange={(e) => setSelectedProjectId(e.target.value)}
        >
          {projects.map((p) => (
            <option key={p._id} value={p._id}>
              {p.code} — {p.title}
            </option>
          ))}
        </select>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card" style={{ padding: 14, overflowX: 'auto' }}>
        <svg
          ref={svgRef}
          width="980"
          height="490"
          viewBox="0 0 980 490"
          style={{
            width: '100%',
            minWidth: 720,
            background: '#f8fafc',
            borderRadius: 10,
            border: '1px solid var(--border-default)',
          }}
          onMouseMove={onDragMove}
          onMouseUp={stopDrag}
          onMouseLeave={stopDrag}
        >
          <defs>
            <marker id="arrow" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto">
              <path d="M0,0 L10,4 L0,8 Z" fill="#64748b" />
            </marker>
            <marker id="arrowCrit" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto">
              <path d="M0,0 L10,4 L0,8 Z" fill="#dc2626" />
            </marker>
          </defs>

          {dependencies.map((dep) => {
            const src = moduleMap.get(dep.sourceModule?._id || dep.sourceModule);
            const tgt = moduleMap.get(dep.targetModule?._id || dep.targetModule);
            if (!src || !tgt) return null;
            const x1 = (src.position?.x || 60) + NODE_W / 2;
            const y1 = (src.position?.y || 60) + NODE_H / 2;
            const x2 = (tgt.position?.x || 60) + NODE_W / 2;
            const y2 = (tgt.position?.y || 60) + NODE_H / 2;
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;
            return (
              <g key={dep._id}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={dep.isCritical ? '#dc2626' : '#64748b'}
                  strokeWidth={dep.isCritical ? 2.5 : 1.7}
                  strokeDasharray={dep.isCritical ? '0' : '5 3'}
                  markerEnd={dep.isCritical ? 'url(#arrowCrit)' : 'url(#arrow)'}
                />
                <rect x={mx - 44} y={my - 10} width="88" height="20" rx="6" fill="#ffffff" stroke="#e2e8f0" />
                <text
                  x={mx}
                  y={my + 4}
                  textAnchor="middle"
                  fontSize="10"
                  fill={dep.isCritical ? '#b91c1c' : '#475569'}
                  fontWeight="600"
                >
                  {dep.relationshipType.replace('_', ' ')}
                </text>
              </g>
            );
          })}

          {modules.map((mod) => {
            const x = mod.position?.x || 60;
            const y = mod.position?.y || 60;
            const isIncomplete = mod.status === 'incomplete' || mod.status === 'planned';
            const borderColor = mod.isCritical
              ? '#dc2626'
              : isIncomplete
                ? '#d97706'
                : mod.status === 'completed'
                  ? '#059669'
                  : '#1e6fd9';

            return (
              <g
                key={mod._id}
                transform={`translate(${x}, ${y})`}
                style={{ cursor: canEdit ? 'grab' : 'default' }}
                onMouseDown={(e) => startDrag(e, mod)}
              >
                <rect
                  width={NODE_W}
                  height={NODE_H}
                  rx="10"
                  fill="#ffffff"
                  stroke={borderColor}
                  strokeWidth={mod.isCritical || isIncomplete ? 2.2 : 1.5}
                />
                <text x="12" y="24" fontSize="13" fontWeight="700" fill="#0f172a">
                  {mod.name.length > 22 ? `${mod.name.slice(0, 22)}…` : mod.name}
                </text>
                <text x="12" y="42" fontSize="11" fill="#64748b">
                  {mod.category.toUpperCase()} · {mod.status.replace('_', ' ')}
                </text>
                <text x="12" y="62" fontSize="10.5" fill={mod.owner ? '#334155' : '#b45309'}>
                  Owner: {mod.owner?.name || 'Unassigned'}
                </text>
              </g>
            );
          })}

          {modules.length === 0 && (
            <text x="490" y="245" textAnchor="middle" fill="#64748b" fontSize="14">
              Add modules below to visualise your project architecture.
            </text>
          )}
        </svg>
      </div>

      {canEdit && selectedProjectId && (
        <div className="grid-2">
          <form className="card form-stack" onSubmit={handleAddModule}>
            <h2 className="card-title">Add Architecture Module</h2>
            <div className="grid-2">
              <input
                className="input"
                placeholder="Module name (e.g. Auth Service)"
                value={modForm.name}
                onChange={(e) => setModForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
              <select
                className="select"
                value={modForm.category}
                onChange={(e) => setModForm((p) => ({ ...p, category: e.target.value }))}
              >
                <option value="frontend">Frontend</option>
                <option value="backend">Backend</option>
                <option value="auth">Authentication</option>
                <option value="database">Database</option>
                <option value="ai">AI Service</option>
                <option value="notification">Notification</option>
                <option value="integration">Integration</option>
                <option value="infra">Infrastructure</option>
              </select>
            </div>
            <input
              className="input"
              placeholder="Technologies (comma-separated)"
              value={modForm.technologies}
              onChange={(e) => setModForm((p) => ({ ...p, technologies: e.target.value }))}
            />
            <div className="grid-2">
              <select
                className="select"
                value={modForm.status}
                onChange={(e) => setModForm((p) => ({ ...p, status: e.target.value }))}
              >
                <option value="completed">Completed</option>
                <option value="in_progress">In Progress</option>
                <option value="incomplete">Incomplete</option>
                <option value="planned">Planned</option>
              </select>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <input
                  type="checkbox"
                  className="checkbox"
                  checked={modForm.isCritical}
                  onChange={(e) => setModForm((p) => ({ ...p, isCritical: e.target.checked }))}
                />
                Critical module
              </label>
            </div>
            <button type="submit" className="btn btn-primary btn-sm">Add Module</button>
          </form>

          <form className="card form-stack" onSubmit={handleConnect}>
            <h2 className="card-title">Connect Modules</h2>
            <div className="grid-2">
              <select
                className="select"
                value={depForm.sourceModule}
                onChange={(e) => setDepForm((p) => ({ ...p, sourceModule: e.target.value }))}
                required
              >
                <option value="">Source module...</option>
                {modules.map((m) => (
                  <option key={m._id} value={m._id}>{m.name}</option>
                ))}
              </select>
              <select
                className="select"
                value={depForm.targetModule}
                onChange={(e) => setDepForm((p) => ({ ...p, targetModule: e.target.value }))}
                required
              >
                <option value="">Target module...</option>
                {modules.map((m) => (
                  <option key={m._id} value={m._id}>{m.name}</option>
                ))}
              </select>
            </div>
            <div className="grid-2">
              <select
                className="select"
                value={depForm.relationshipType}
                onChange={(e) => setDepForm((p) => ({ ...p, relationshipType: e.target.value }))}
              >
                <option value="depends_on">Depends On</option>
                <option value="calls_api">Calls API</option>
                <option value="reads_writes">Reads / Writes</option>
                <option value="authenticates_via">Authenticates Via</option>
                <option value="notifies">Notifies</option>
                <option value="deploys_with">Deploys With</option>
              </select>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
                <input
                  type="checkbox"
                  className="checkbox"
                  checked={depForm.isCritical}
                  onChange={(e) => setDepForm((p) => ({ ...p, isCritical: e.target.checked }))}
                />
                Critical dependency
              </label>
            </div>
            <input
              className="input"
              placeholder="Explain why this dependency matters..."
              value={depForm.description}
              onChange={(e) => setDepForm((p) => ({ ...p, description: e.target.value }))}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={modules.length < 2}>
              Connect Modules
            </button>
          </form>
        </div>
      )}

      <div className="grid-2">
        <section className="card">
          <h2 className="card-title" style={{ marginBottom: 12 }}>Modules ({modules.length})</h2>
          {modules.map((m) => (
            <div key={m._id} className="roadmap-item" style={{ marginBottom: 8 }}>
              <div>
                <div className="roadmap-item-title">
                  {m.name} {m.isCritical && <span className="badge badge-danger">Critical</span>}
                </div>
                <div className="roadmap-item-desc">{m.category} · {m.owner?.name || 'Unassigned'}</div>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <StatusBadge value={m.status === 'incomplete' ? 'open' : m.status === 'completed' ? 'completed' : 'in_progress'} />
                {canEdit && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDeleteModule(m._id)}>
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </section>

        <section className="card">
          <h2 className="card-title" style={{ marginBottom: 12 }}>Connections ({dependencies.length})</h2>
          {dependencies.map((d) => (
            <div key={d._id} className="roadmap-item" style={{ marginBottom: 8 }}>
              <div>
                <div className="roadmap-item-title">
                  {d.sourceModule?.name} → {d.targetModule?.name}
                </div>
                <div className="roadmap-item-desc">
                  {d.relationshipType.replace('_', ' ')} {d.description ? `· ${d.description}` : ''}
                </div>
              </div>
              {canEdit && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => handleDeleteDep(d._id)}>
                  Remove
                </button>
              )}
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
