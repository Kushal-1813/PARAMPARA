import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { projectService } from '../services/projectService';
import { StatusBadge } from '../components/common/StatusBadge';
import { ProjectMetaStrip } from '../components/common/ProjectMetaStrip';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { AnimatedHeadline, PageTransition, Reveal, TiltCard } from '../components/Animations';

function formatINR(value) {
  return `₹${(Number(value) || 0).toLocaleString('en-IN')}`;
}

function getProjectCost(project) {
  return (project?.components || []).reduce(
    (sum, c) => sum + (Number(c.quantity) || 1) * (Number(c.unitCost) || 0),
    0
  );
}

function safeUrl(url) {
  if (!url) return '';
  const trimmed = String(url).trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : '';
}

function csvCell(val) {
  return `"${String(val ?? '').replace(/"/g, '""')}"`;
}

export function ExpensesPage() {
  const { showToast } = useToast();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedProject, setSelectedProject] = useState(null);

  useEffect(() => {
    let active = true;
    projectService
      .list({ limit: 50, sort: '-updatedAt' })
      .then((res) => {
        if (active) setProjects(res?.data?.projects || []);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load project expenses.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const grandTotal = useMemo(
    () => projects.reduce((sum, p) => sum + getProjectCost(p), 0),
    [projects]
  );

  const selectedItems = useMemo(() => {
    if (!selectedProject) return [];
    return (selectedProject.components || []).map((c, idx) => {
      const qty = Number(c.quantity) || 1;
      const unitCost = Number(c.unitCost) || 0;
      return {
        key: `${selectedProject._id}-${c._id || idx}`,
        name: c.name || 'Unnamed component',
        category: c.category || 'other',
        quantity: qty,
        unitCost,
        total: qty * unitCost,
        vendorName: (c.vendorName || '').trim(),
        purchaseUrl: safeUrl(c.purchaseUrl),
        notes: c.notes || '',
      };
    });
  }, [selectedProject]);

  const selectedTotal = useMemo(
    () => selectedItems.reduce((sum, item) => sum + item.total, 0),
    [selectedItems]
  );

  const selectedVendorCount = useMemo(() => {
    const set = new Set(selectedItems.map((i) => i.vendorName).filter(Boolean));
    return set.size;
  }, [selectedItems]);

  const handleExportProjectCsv = () => {
    if (!selectedProject || selectedItems.length === 0) {
      showToast('No components available to export.', 'error');
      return;
    }
    const headers = ['Component', 'Category', 'Quantity', 'Unit Cost (INR)', 'Total (INR)', 'Vendor', 'Purchase URL', 'Notes'];
    const lines = [
      headers.map(csvCell).join(','),
      ...selectedItems.map((i) =>
        [i.name, i.category, i.quantity, i.unitCost, i.total, i.vendorName, i.purchaseUrl, i.notes]
          .map(csvCell)
          .join(',')
      ),
      ['Overall Total', '', '', '', selectedTotal, '', '', ''].map(csvCell).join(','),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedProject.code.toLowerCase()}-expenses.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Exported ${selectedProject.code} expense sheet.`, 'success');
  };

  if (loading) return <LoadingSpinner label="Loading project expenses..." />;

  /* ==========================
     VIEW 1: Simple Project Cards
     ========================== */
  if (!selectedProject) {
    return (
      <PageTransition>
        <div className="page-header">
          <div>
            <AnimatedHeadline text="Project Expenses" />
            <p className="page-subheading">
              Select a project card to see its overall cost and each component&apos;s cost breakdown.
            </p>
          </div>
          <div className="badge badge-info" style={{ fontSize: 13, padding: '6px 12px' }}>
            Total across projects: {formatINR(grandTotal)}
          </div>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}

        {projects.length === 0 ? (
          <div className="empty-state">
            <h3 className="empty-state-title">No projects found</h3>
            <p className="empty-state-text">
              Add a project and its components to start tracking costs here.
            </p>
            <Link to="/projects" className="btn btn-primary" style={{ marginTop: 8 }}>
              Open Projects
            </Link>
          </div>
        ) : (
          <div className="grid-3">
            {projects.map((project, idx) => {
              const cost = getProjectCost(project);
              const count = (project.components || []).length;
              return (
                <Reveal key={project._id} delay={(idx % 3) * 0.04}>
                  <button
                    type="button"
                    onClick={() => setSelectedProject(project)}
                    style={{
                      width: '100%',
                      textAlign: 'left',
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                    }}
                  >
                    <TiltCard className="card project-card" style={{ height: '100%' }}>
                      <ProjectMetaStrip
                        domain={project.domain || 'software'}
                        startDate={project.startDate}
                        yearLabel={project.yearLabel}
                        compact
                      />

                      <h2 style={{ fontSize: 16.5, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3 }}>
                        {project.title}
                      </h2>

                      <div
                        style={{
                          marginTop: 'auto',
                          paddingTop: 12,
                          borderTop: '1px solid var(--border-default)',
                          display: 'flex',
                          alignItems: 'flex-end',
                          justifyContent: 'space-between',
                          gap: 8,
                        }}
                      >
                        <div>
                          <div style={{ fontSize: 11.5, color: 'var(--text-muted)', fontWeight: 500 }}>
                            Overall Cost
                          </div>
                          <div style={{ fontSize: 22, fontWeight: 700, color: 'var(--brand-primary)', letterSpacing: '-0.02em' }}>
                            {formatINR(cost)}
                          </div>
                        </div>
                        <span style={{ fontSize: 12.5, color: 'var(--text-secondary)', fontWeight: 500 }}>
                          {count} {count === 1 ? 'item' : 'items'} →
                        </span>
                      </div>
                    </TiltCard>
                  </button>
                </Reveal>
              );
            })}
          </div>
        )}
      </PageTransition>
    );
  }

  /* ============================================
     VIEW 2: Overall Cost First, Components Below
     ============================================ */
  return (
    <PageTransition>
      <div className="page-header">
        <div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setSelectedProject(null)}
            style={{ paddingLeft: 0, marginBottom: 6 }}
          >
            ← Back to Projects
          </button>
          <div style={{ marginBottom: 8 }}>
            <ProjectMetaStrip
              domain={selectedProject.domain || 'software'}
              status={selectedProject.status}
              startDate={selectedProject.startDate}
              yearLabel={selectedProject.yearLabel}
            />
          </div>
          <AnimatedHeadline text={selectedProject.title} />
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link to={`/projects/${selectedProject._id}`} className="btn btn-secondary btn-sm">
            Open Project Details
          </Link>
          {selectedItems.length > 0 && (
            <button type="button" className="btn btn-primary btn-sm" onClick={handleExportProjectCsv}>
              Export CSV
            </button>
          )}
        </div>
      </div>

      {/* 1. Overall Cost First */}
      <Reveal>
        <section
          className="card"
          style={{
            padding: '26px 28px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 20,
            flexWrap: 'wrap',
            borderColor: 'var(--success-border)',
            background: 'var(--brand-primary-soft)',
          }}
        >
          <div>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>
              Overall Project Cost
            </div>
            <div
              style={{
                fontSize: 40,
                fontWeight: 700,
                color: 'var(--brand-primary)',
                letterSpacing: '-0.03em',
                lineHeight: 1.15,
                marginTop: 4,
              }}
            >
              {formatINR(selectedTotal)}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 28, flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Components</div>
              <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>
                {selectedItems.length}
              </div>
            </div>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Vendors</div>
              <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>
                {selectedVendorCount}
              </div>
            </div>
          </div>
        </section>
      </Reveal>

      {/* 2. Each Component's Cost Below */}
      <Reveal delay={0.05}>
        <section className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div
            style={{
              padding: '16px 20px',
              borderBottom: '1px solid var(--border-default)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <h2 className="card-title">Component Cost Breakdown</h2>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              {selectedItems.length} {selectedItems.length === 1 ? 'item' : 'items'}
            </span>
          </div>

          {selectedItems.length === 0 ? (
            <div className="empty-state" style={{ border: 'none', padding: 36 }}>
              <h3 className="empty-state-title">No components added yet</h3>
              <p className="empty-state-text">
                Open this project&apos;s details page to add tools, sensors, parts, and their prices.
              </p>
              <Link to={`/projects/${selectedProject._id}`} className="btn btn-primary btn-sm" style={{ marginTop: 8 }}>
                Add Components
              </Link>
            </div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Component / Tool</th>
                    <th>Category</th>
                    <th>Qty × Unit Cost</th>
                    <th>Vendor</th>
                    <th style={{ textAlign: 'right' }}>Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedItems.map((item) => (
                    <tr key={item.key}>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{item.name}</div>
                        {item.notes && (
                          <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                            {item.notes}
                          </div>
                        )}
                      </td>
                      <td>
                        <StatusBadge value={item.category} />
                      </td>
                      <td style={{ color: 'var(--text-secondary)' }}>
                        {item.quantity} × {formatINR(item.unitCost)}
                      </td>
                      <td>
                        <div style={{ fontSize: 13, color: 'var(--text-primary)' }}>
                          {item.vendorName || '—'}
                        </div>
                        {item.purchaseUrl && (
                          <a
                            href={item.purchaseUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-link"
                            style={{ fontSize: 12 }}
                          >
                            Buy link ↗
                          </a>
                        )}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--text-primary)' }}>
                        {formatINR(item.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ background: 'var(--bg-subtle)' }}>
                    <td colSpan={4} style={{ fontWeight: 700, color: 'var(--text-primary)' }}>
                      Overall Cost
                    </td>
                    <td
                      style={{
                        textAlign: 'right',
                        fontWeight: 700,
                        fontSize: 15,
                        color: 'var(--brand-primary)',
                      }}
                    >
                      {formatINR(selectedTotal)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>
      </Reveal>
    </PageTransition>
  );
}
